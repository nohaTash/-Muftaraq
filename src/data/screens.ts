import type { ScreenId, ScreenMeta } from '@/types/screen'

/**
 * Screen registry — mirrors docs/spec/Screen_Registry.csv and the feature
 * mapping in Requirements_Traceability.csv. `phase` is our proposed build phase.
 */
export const screens: Record<ScreenId, ScreenMeta> = {
  'APP-01': { id: 'APP-01', route: '/app/home', features: [], phase: '02' },
  'APP-02': { id: 'APP-02', route: '/app/content/:contentId', features: ['F04'], phase: '02' },
  'APP-03': { id: 'APP-03', route: '/app/player', features: ['F02', 'F03', 'F05', 'F06', 'F08', 'F14'], phase: '02' },
  'APP-04': { id: 'APP-04', route: '/app/summary/:sessionId', features: ['F12'], phase: '04' },
  'APP-05': { id: 'APP-05', route: '/app/explore', features: ['F01', 'F04', 'F07', 'F11', 'F15'], phase: '05' },
  'APP-06': { id: 'APP-06', route: '/app/ai', features: ['F06', 'F07', 'F09', 'F10', 'F15'], phase: '05' },
  'APP-07': { id: 'APP-07', route: '/app/knowledge', features: ['F05', 'F07', 'F13', 'F14', 'F15', 'F16'], phase: '04' },
  'APP-08': { id: 'APP-08', route: '/app/profile', features: [], phase: '10' },
  'ST-01': { id: 'ST-01', route: '/studio/:workspaceId/overview', features: [], phase: '06' },
  'ST-02': { id: 'ST-02', route: '/studio/:workspaceId/content', features: ['F08', 'F11', 'F20', 'F23'], phase: '06' },
  'ST-03': { id: 'ST-03', route: '/studio/:workspaceId/analytics', features: ['F19', 'F21'], phase: '08' },
  'ST-04': { id: 'ST-04', route: '/studio/:workspaceId/opportunities', features: ['F17', 'F18', 'F20', 'F24'], phase: '09' },
  'ST-05': { id: 'ST-05', route: '/studio/:workspaceId/archive', features: ['F20', 'F22', 'F23', 'F24'], phase: '09' },
  'ST-06': { id: 'ST-06', route: '/studio/:workspaceId/settings', features: [], phase: '10' },
}
