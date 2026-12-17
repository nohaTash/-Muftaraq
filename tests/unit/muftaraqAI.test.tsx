import { render, screen, fireEvent, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { routes } from '@/routes/router'
import { usePreferences } from '@/stores/preferencesStore'
import { contextFor, endpoint } from '@/features/studio/ai/muftaraqAI'

beforeEach(() => {
  usePreferences.setState({ locale: 'en' })
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function () { this.open = true }
    HTMLDialogElement.prototype.close = function () { this.open = false }
  }
})
afterEach(() => vi.unstubAllGlobals())

async function openChat() {
  const router = createMemoryRouter(routes, { initialEntries: ['/studio/WS-DEMO/content'] })
  render(<RouterProvider router={router} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Muftaraq AI' }))
  return screen.getByRole('dialog', { name: 'Muftaraq AI' })
}

it('grounds the chat in the real listener requests of the workspace', () => {
  const context = contextFor('WS-DEMO', 'en')
  expect(context.listenerRequests).toHaveLength(8)
  const counts = context.listenerRequests.map((r) => r.requests)
  expect(counts).toEqual([...counts].sort((a, b) => b - a))
  expect(contextFor('WS-001', 'en').listenerRequests).toHaveLength(0)
})

it('says it is not connected while the AI endpoint is missing', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('Not found', { status: 404 })))
  await openChat()
  fireEvent.click(screen.getByRole('button', { name: 'Suggest an episode idea for me' }))
  expect(await screen.findByText(/not connected yet/)).toBeInTheDocument()
  expect(screen.getByText('Suggest an episode idea for me')).toBeInTheDocument()
})

it('shows the reply once the endpoint answers', async () => {
  const fetch = vi.fn(async () => Response.json({ text: 'Try an episode on exam stress.' }))
  vi.stubGlobal('fetch', fetch)
  await openChat()
  fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'Any idea?' } })
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  expect(await screen.findByText('Try an episode on exam stress.')).toBeInTheDocument()
  const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toBe(endpoint)
  const body = JSON.parse(String(init.body))
  expect(body.messages).toEqual([{ role: 'user', text: 'Any idea?' }])
  expect(body.context.listenerRequests).toHaveLength(8)
})

it('settings show real local counts, preferences and the AI status', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('Not found', { status: 404 })))
  const router = createMemoryRouter(routes, { initialEntries: ['/studio/WS-DEMO/settings'] })
  render(<RouterProvider router={router} />)
  expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
  const workspace = screen.getByRole('heading', { name: 'Workspace' }).closest('section')!
  expect(within(workspace).getByText('Demo workspace — fictional data')).toBeInTheDocument()
  expect(await screen.findByText('Not connected yet')).toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('Dark'))
  expect(usePreferences.getState().theme).toBe('dark')
  usePreferences.setState({ theme: 'system' })
})
