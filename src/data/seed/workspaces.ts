/**
 * FICTIONAL demo workspaces (Master Specification ch.17).
 * Seed data lives apart from UI. In a later phase it moves into IndexedDB
 * behind a repository layer; for now it is a read-only constant.
 */
export interface Workspace {
  id: string
  type: 'creator' | 'enterprise'
  name: { ar: string; en: string }
  demo?: boolean
}

export const seedWorkspaces: Workspace[] = [
  { id: 'WS-001', type: 'creator', name: { ar: 'آفاق المعرفة', en: 'Afaq Al-Maarifa' } },
  { id: 'WS-002', type: 'enterprise', name: { ar: 'مدار ميديا', en: 'Madar Media' } },
  { id: 'WS-DEMO', type: 'enterprise', name: { ar: 'نموذج تجريبي — بيانات خيالية', en: 'Demo workspace — fictional data' }, demo: true },
]

export const findWorkspace = (id: string | undefined) => seedWorkspaces.find((w) => w.id === id)
