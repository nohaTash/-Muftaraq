import type { AuthoredCatalog, IngestedMeta } from '../../src/data/knowledge/ingestedCatalog'

export const originId = 'FNJAN-KAYF-TAFHAM-NAFSAK'
export const firstId = 'ALHANOUF-SITT-SHAKHSIYAT-SAMMA'
export const secondId = 'SHAY-KAYF-TAQUL-LA'
export const mediaPath = (id: string) => `/media/${id}/${id}-fixture-v1/MA-${id}`
const fixtureText = (en: string) => ({ ar: en, en })

export function authoredFixture(contentId: string, rights: IngestedMeta['rights'], title = `Synthetic R2 video ${contentId}`): IngestedMeta {
  return {
    contentId, versionId: `${contentId}-fixture-v1`, rights, title: fixtureText(title),
    description: fixtureText('Synthetic motion test media'),
    program: { id: 'PRG-R2-TEST', title: fixtureText('Fixture program'), categoryIds: ['media'], tone: 'blue' },
    audio: { url: `/video/ingested/${contentId}.mp4`, durationMs: 18000, video: { width: 320, height: 180 } },
    license: { name: 'Synthetic test fixture', url: 'https://example.test/fixture',
      author: fixtureText('Test fixture'), sourceTitle: 'Synthetic motion', sourceUrl: 'https://example.test/fixture' },
  }
}

export function videoScenario(): AuthoredCatalog {
  const origin = authoredFixture(originId, 'cleared', 'Fixture Axis 14 origin')
  origin.title.ar = 'فيديو اختباري للمحور الرابع عشر'
  const first = authoredFixture(firstId, 'cleared', 'Fixture first destination')
  const second = authoredFixture(secondId, 'cleared', 'Fixture second destination')
  const chapter = `${originId}-fixture-chapter-14`
  // Short synthetic playback coordinates. The adapter unit test covers the full authored coordinates.
  origin.deeper = [first, second].map((target, i) => ({
    id: ['DD-FNJAN-TOXIC', 'DD-FNJAN-SAY-NO'][i], startMs: 6800, endMs: 15000,
    targetContentId: target.contentId, targetVersionId: target.versionId, targetStartMs: [2000, 4000][i],
    contextSegmentId: chapter, topic: fixtureText('Synthetic choice'), reason: fixtureText('Test the independent destination'),
  }))
  first.deeper = [{ id: 'DD-ALHANOUF-SAY-NO', startMs: 9000, endMs: 12000,
    targetContentId: second.contentId, targetVersionId: second.versionId, targetStartMs: 1000,
    topic: fixtureText('Synthetic exploration link'), reason: fixtureText('Test one DeepDive without a second option') }]
  return { entries: [origin, first, second], sections: { [originId]: [
    { id: `${originId}-fixture-intro`, startMs: 0, endMs: 7000 }, { id: chapter, startMs: 7000, endMs: 18000 },
  ] }, chapters: { [chapter]: { title: fixtureText('Axis 14 fixture chapter') } } }
}
