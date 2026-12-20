/**
 * Route registry — the only place URL strings are written.
 * Components call these helpers instead of typing '/app/home' by hand.
 */
export const DEFAULT_WORKSPACE_ID = 'WS-001'

export type StudioSection =
  | 'overview'
  | 'content'
  | 'production'
  | 'connect'
  | 'research'
  | 'branches'
  | 'analytics'
  | 'opportunities'
  | 'archive'
  | 'settings'

export const paths = {
  root: '/',
  welcome: '/auth/welcome',
  app: {
    home: '/app/home',
    explore: '/app/explore',
    ai: '/app/ai',
    knowledge: '/app/knowledge',
    knowledgeTab: (tab: 'map' | 'library' | 'journey' | 'deferred') => `/app/knowledge?tab=${tab}`,
    profile: '/app/profile',
    player: '/app/player',
    content: (contentId: string) => `/app/content/${encodeURIComponent(contentId)}`,
    summary: (sessionId: string) => `/app/summary/${encodeURIComponent(sessionId)}`,
  },
  studio: {
    root: '/studio',
    section: (workspaceId: string, section: StudioSection) =>
      `/studio/${encodeURIComponent(workspaceId)}/${section}`,
  },
} as const
