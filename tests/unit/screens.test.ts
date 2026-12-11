import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { screens } from '@/data/screens'

/** Keeps src/data/screens.ts in sync with the approved CSV registries. */
const readCsv = (name: string) =>
  readFileSync(resolve(process.cwd(), 'docs/spec', name), 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(','))

describe('screen registry', () => {
  it('matches every screen ID and primary route in Screen_Registry.csv', () => {
    const rows = readCsv('Screen_Registry.csv')
    expect(rows).toHaveLength(14)
    for (const [id, , route] of rows) {
      expect(screens[id as keyof typeof screens]?.route, id).toBe(route)
    }
  })

  it('links each screen to the features listed in Requirements_Traceability.csv', () => {
    const expected = new Map<string, Set<string>>()
    for (const [feature, , screenList] of readCsv('Requirements_Traceability.csv')) {
      for (const id of screenList.split(';')) {
        if (!expected.has(id)) expected.set(id, new Set())
        expected.get(id)!.add(feature)
      }
    }
    for (const screen of Object.values(screens)) {
      expect(new Set(screen.features), screen.id).toEqual(expected.get(screen.id) ?? new Set())
    }
  })
})
