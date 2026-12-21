export type Source = { title: string; source_ref: string; year?: number; authors?: string[]; data_type: string }
export type Reply = { text: string; sources?: Source[]; status?: string }
import { DEMO_WORKSPACE_ID } from '@/data/seed/studioDemo'
import { loadDemo } from '../intelligence/model'

export type ChatMessage = { role: 'user' | 'assistant'; text: string; sources?: Source[]; status?: string }
export type AIContext = {
  /** What listeners asked for, with how much your episodes already covered it. */
  listenerRequests: { topic: string; requests: number; coveredMinutes: number }[]
}

export class NotConnectedError extends Error {}

export const endpoint = '/api/muftaraq-ai'

/** Listener requests of a workspace, most requested first (only the demo workspace has data today). */
export function contextFor(workspace: string, locale: 'ar' | 'en'): AIContext {
  if (workspace !== DEMO_WORKSPACE_ID) return { listenerRequests: [] }
  const data = loadDemo(workspace)
  return {
    listenerRequests: data.gaps
      .map((g) => ({ topic: g.name[locale], requests: data.sessions.filter((s) => s.requestId === g.id).length, coveredMinutes: g.minutes }))
      .sort((a, b) => b.requests - a.requests),
  }
}

export async function askMuftaraqAI(
  input: { sessionId: string; workspace: string; locale: 'ar' | 'en'; messages: ChatMessage[]; context: AIContext },
  signal?: AbortSignal,
): Promise<Reply> {
  let response: Response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new NotConnectedError()
  }
  if ([404, 405, 501].includes(response.status) || !response.headers.get('content-type')?.includes('application/json')) {
    throw new NotConnectedError()
  }
  if (!response.ok) throw new Error(String(response.status))
  const body = (await response.json()) as Reply
  if (typeof body.text !== 'string' || !body.text.trim()) throw new Error('Empty reply')
  return body
}

/** Whether the AI endpoint exists (for the settings page). */
export async function isMuftaraqAIConnected(signal?: AbortSignal): Promise<boolean> {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ping: true }),
      signal,
    })
    return response.ok && !!response.headers.get('content-type')?.includes('application/json')
  } catch {
    return false
  }
}
