import { expect, it } from 'vitest'
import type { AuthoredCatalog, IngestedMeta } from '@/data/knowledge/ingestedCatalog'
import { prepareVideos } from '../../local-r2/catalog'
import { verifyVideoObject } from '../../local-r2/verification'

const contentId = 'ALHANOUF-SITT-SHAKHSIYAT-SAMMA'
const versionId = `${contentId}-fixture-v1`
const key = `video/${contentId}.mp4`
const text = { ar: 'Fixture', en: 'Fixture' }
const entry: IngestedMeta = { contentId, versionId, rights: 'cleared', title: text, description: text,
  program: { id: 'fixture', title: text, tone: 'blue', categoryIds: [] },
  audio: { url: `/${key.replace('video/', 'video/ingested/')}`, durationMs: 18000, video: { width: 320, height: 180 } },
  license: { name: 'fixture', url: 'https://example.test/license', sourceUrl: 'https://example.test/source', sourceTitle: 'fixture', author: text } }
const object = { size: 200, etag: 'strong-2', httpEtag: '"strong-2"', contentType: 'video/mp4' as const }
const expected = { contentId, file: key, bytes: 200, sha256: 'a'.repeat(64), durationMs: 18000, transcribedAudioSha256: 'b'.repeat(64) }
const receipt = { contentId, versionId, mediaId: `MA-${contentId}`, key, httpEtag: object.httpEtag, sha256: expected.sha256,
  bytes: 200, width: 320, height: 180, durationMs: 18000 }
const verification = { manifest: new Map([[contentId, expected]]), uploads: new Map([[contentId, receipt]]) }

it('pins byte length and MIME, and verifies a separate upload checksum and media identity', () => {
  expect(verifyVideoObject(entry, key, object, expected, receipt)).toBeUndefined()
  expect(verifyVideoObject(entry, key, { ...object, size: 201 }, expected, receipt)).toContain('manifest')
  expect(verifyVideoObject(entry, key, { ...object, contentType: 'application/octet-stream' }, expected, receipt)).toContain('manifest')
  for (const wrong of [{ sha256: object.etag }, { httpEtag: '"different"' }, { width: 640 }, { versionId: 'stale' }]) {
    expect(verifyVideoObject(entry, key, object, expected, { ...receipt, ...wrong })).toContain('verified upload record pending')
  }
})

it('never publishes a verified but uncleared fixture or a cleared fixture without an upload record', async () => {
  const catalog: AuthoredCatalog = { entries: [entry], sections: {}, chapters: {} }
  const inspect = async (path: string) => path === key ? object : null
  const ready = await prepareVideos(catalog, inspect, verification)
  expect([...ready.allowlist]).toEqual([[`/media/${contentId}/${versionId}/MA-${contentId}`, { key, contentType: 'video/mp4' }]])
  expect((await prepareVideos(catalog, inspect)).allowlist.size).toBe(0)
  const blocked = await prepareVideos({ ...catalog, entries: [{ ...entry, rights: 'unconfirmed' }] }, inspect, verification)
  expect(blocked.allowlist.size).toBe(0)
  expect(blocked.status[0]).toContain('rights clearance pending')
  const dive = { id: 'fixture-dive', topic: text, reason: text, startMs: 4400, endMs: 6400,
    targetContentId: 'SHAY-KAYF-TAQUL-LA', targetStartMs: 3500 }
  const withLink = { ...catalog, entries: [{ ...entry, deeper: [dive] }] }
  const awaitingPolicy = await prepareVideos(withLink, inspect, verification)
  expect(awaitingPolicy.projected.entries[0].deeper).toEqual([{ ...dive, interactive: false }])
  const policyApproved = await prepareVideos(withLink, inspect, { ...verification, branchingApproved: new Map([[contentId, versionId]]) })
  expect(policyApproved.projected.entries[0].deeper).toEqual([dive])
})
