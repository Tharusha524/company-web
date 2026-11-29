import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Quote, Redo2, Undo2, Unlink } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'

/**
 * Rich text editor (TipTap). Produces clean semantic HTML: headings, paragraphs,
 * lists, links, quotes. The server sanitizes it again with an allowlist on save.
 */
export function RichTextEditor({ value, onChange, label, id }: { value: string; onChange: (html: string) => void; label: string; id: string }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        codeBlock: false,
        link: { openOnClick: false, autolink: true, protocols: ['http', 'https', 'mailto', 'tel'], HTMLAttributes: { rel: 'noopener noreferrer' } },
      }),
    ],
    content: value || '',
    editorProps: {
      attributes: {
        id,
        'aria-label': label,
        role: 'textbox',
        'aria-multiline': 'true',
        class: 'prose max-w-none min-h-56 px-4 py-3 focus:outline-none prose-headings:font-display prose-headings:text-navy-800 prose-a:text-teal-700',
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  })

  // Load new content when switching between items (not on every keystroke).
  useEffect(() => {
    if (editor && value !== editor.getHTML() && !editor.isFocused) editor.commands.setContent(value || '', { emitUpdate: false })
  }, [editor, value])

  if (!editor) return null

  const btn = (active: boolean, onClick: () => void, title: string, icon: ReactNode) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`grid size-8 place-items-center rounded-md transition ${active ? 'bg-navy-800 text-white' : 'text-navy-800 hover:bg-surface'}`}
    >
      {icon}
    </button>
  )

  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('Link address (https://…)', previous ?? 'https://')
    if (url === null) return
    if (url === '' || url === 'https://') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    if (!/^(https?:|mailto:|tel:|\/)/.test(url)) {
      window.alert('Please use a link starting with https://, mailto:, tel: or /')
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  const ic = 'size-4'
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-white focus-within:border-teal-600 focus-within:ring-4 focus-within:ring-teal-500/15">
      <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap gap-0.5 border-b border-line bg-surface/60 p-1.5">
        {btn(editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), 'Heading', <Heading2 className={ic} />)}
        {btn(editor.isActive('heading', { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run(), 'Sub-heading', <Heading3 className={ic} />)}
        {btn(editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), 'Bold', <Bold className={ic} />)}
        {btn(editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), 'Italic', <Italic className={ic} />)}
        {btn(editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), 'Bullet list', <List className={ic} />)}
        {btn(editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run(), 'Numbered list', <ListOrdered className={ic} />)}
        {btn(editor.isActive('blockquote'), () => editor.chain().focus().toggleBlockquote().run(), 'Quote', <Quote className={ic} />)}
        {btn(editor.isActive('link'), setLink, 'Add link', <Link2 className={ic} />)}
        {editor.isActive('link') && btn(false, () => editor.chain().focus().unsetLink().run(), 'Remove link', <Unlink className={ic} />)}
        <span className="mx-1 w-px bg-line" aria-hidden="true" />
        {btn(false, () => editor.chain().focus().undo().run(), 'Undo', <Undo2 className={ic} />)}
        {btn(false, () => editor.chain().focus().redo().run(), 'Redo', <Redo2 className={ic} />)}
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}
