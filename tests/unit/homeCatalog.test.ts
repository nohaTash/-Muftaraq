import { recentlyPublished } from '@/features/home/homeCatalog'
import { catalogRepository, normalizeCatalogQuery } from '@/services/repositories/catalogRepository'

describe('Home catalog discovery', () => {
  it('normalizes vocalization, tatweel, and letter case', () => {
    expect(normalizeCatalogQuery('  كَيْــفَ  ')).toBe('كيف')
    expect(normalizeCatalogQuery('  AFAQ  ')).toBe('afaq')
  })

  it('finds titles, program names, and descriptions in either language', () => {
    expect(catalogRepository.searchContents('كَيْفَ يَتَعَلَّمُ الدِّمَاغ؟').map((item) => item.id)).toEqual(['EP-001'])
    expect(catalogRepository.searchContents('Tahawulat').map((item) => item.id)).toEqual(['EP-003', 'EP-004'])
    expect(catalogRepository.searchContents('الصحافة إلى الرقمي').map((item) => item.id)).toEqual(['EP-006'])
    expect(catalogRepository.searchContents('FORMATION').map((item) => item.id)).toEqual(['EP-001'])
  })

  it('combines category and keyword filters without changing the catalog', () => {
    expect(catalogRepository.searchContents('formation', 'media')).toEqual([])
    expect(catalogRepository.searchContents('formation', 'learning').map((item) => item.id)).toEqual(['EP-001'])
    expect(catalogRepository.searchContents('', 'learning').map((item) => item.id)).toEqual(['EP-001', 'EP-002'])
    expect(catalogRepository.searchContents('')).toEqual(catalogRepository.listContents())
  })

  it('omits undated episodes from Recently Added and orders verified platform dates', () => {
    const contents = catalogRepository.listContents()
    // Only real episodes carry the date they joined MUFTARAQ; demo records stay out of Recently Added.
    const recent = recentlyPublished(contents)
    expect(recent.length).toBeGreaterThan(0)
    expect(recent.every((content) => content.origin === 'real' && Number.isFinite(Date.parse(content.platformPublishedAt!)))).toBe(true)
    expect(recent.map((content) => Date.parse(content.platformPublishedAt!))).toEqual(recent.map((content) => Date.parse(content.platformPublishedAt!)).toSorted((a, b) => b - a))
    const dated = [
      { ...contents[0], platformPublishedAt: '2026-12-08T10:00:00Z' },
      { ...contents[1], platformPublishedAt: '2026-12-09T10:00:00Z' },
      { ...contents[2], platformPublishedAt: 'unknown' },
      contents[3],
    ]
    expect(recentlyPublished(dated)).toEqual([dated[1], dated[0]])
    expect(dated[0].id).toBe('CC-WMEG-02')
  })
})
