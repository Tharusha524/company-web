import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { vi } from 'vitest'
import { NotFoundPage } from './NotFoundPage'

function renderAt(path: string, redirectTo?: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      redirectTo
        ? new Response(JSON.stringify({ data: { to: redirectTo, status: 301 } }), { status: 200 })
        : new Response(JSON.stringify({ message: 'Not found' }), { status: 404 }),
    ),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/products/new-name" element={<h1>New product page</h1>} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('NotFoundPage', () => {
  it('shows a heading and helpful links', async () => {
    renderAt('/missing')

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('This page has moved or does not exist')
    expect(screen.getByRole('link', { name: 'Go to homepage' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Contact us' })).toHaveAttribute('href', '/contact')
  })

  it('tells search engines not to index it', () => {
    renderAt('/missing')

    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
  })

  it('follows a redirect for an old address', async () => {
    renderAt('/old-product', '/products/new-name')

    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('New product page'))
  })
})
