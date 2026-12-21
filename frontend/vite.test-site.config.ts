// Builds the website for a TEST address inside a folder, e.g. https://anjalee.edusl.net/dio
// (used by scripts/package-test.py). The source files are never edited: the few fixed
// addresses are changed while building. The real website (dio.lk) uses vite.config.ts.
import { mergeConfig, type Plugin } from 'vite'
import main from './vite.config'

const folder = process.env.SITE_FOLDER ?? '/dio'

/** [file, text to find, replacement]. A build stops when one of these is no longer found. */
const EDITS: [string, string, string][] = [
  ['src/app/router.tsx', '\n])\n', `\n], { basename: '${folder}' })\n`],
  ['src/lib/api.ts', "fetch('/sanctum/csrf-cookie'", `fetch('${folder}/sanctum/csrf-cookie'`],
  ['src/pages/HomePage.tsx', "'/icon-512.png'", `'${folder}/icon-512.png'`],
]

/** Plain links (downloads, links inside articles, "open in new tab") get the folder when used. */
const LINKS = `
for (const type of ['pointerdown', 'click'])
  document.addEventListener(type, (e) => {
    const a = e.target instanceof Element ? e.target.closest('a[href^="/"]') : null
    const to = a?.getAttribute('href') ?? ''
    if (a && !to.startsWith('//') && to !== '${folder}' && !to.startsWith('${folder}/') && !to.startsWith('${folder}?')) a.setAttribute('href', '${folder}' + to)
  }, true)
`

function inFolder(): Plugin {
  const done = new Set<string>()
  return {
    name: 'site-in-folder',
    enforce: 'pre',
    transform(code, id) {
      const file = id.replaceAll('\\', '/').split('?')[0]!
      if (!file.includes('/src/') || file.includes('/node_modules/') || !/\.tsx?$/.test(file)) return null
      let out = code.replaceAll(/(["'`])\/brand\//g, `$1${folder}/brand/`)
      for (const [path, from, to] of EDITS) {
        if (!file.endsWith(`/${path}`)) continue
        out = out.replaceAll('\r\n', '\n')
        if (!out.includes(from)) this.error(`${path}: "${from}" not found — update vite.test-site.config.ts`)
        out = out.replace(from, () => to)
        done.add(path)
      }
      if (file.endsWith('/src/main.tsx')) out += LINKS
      return out === code ? null : { code: out, map: null }
    },
    buildEnd(error) {
      if (!error && done.size !== EDITS.length) this.error('A file that must change for the folder was not built')
    },
  }
}

export default mergeConfig(main, {
  base: `${folder}/`,
  plugins: [inFolder()],
  define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(`${folder}/api/v1`) },
  build: { outDir: process.env.SITE_OUT, emptyOutDir: true },
})
