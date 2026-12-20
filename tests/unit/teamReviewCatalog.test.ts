import { describe, expect, it } from 'vitest'
import { projectTeamReviewCatalog } from '@/data/knowledge/projectTeamReviewCatalog'
import { mediaRoute } from '@/data/knowledge/mediaRoute'
import identities from '@/data/knowledge/team-review-identities.json'
import { seedContents, validateCatalog } from '@/data/seed/catalog'
import { teamMediaAllowlist } from '../../worker/team-media'
import type { Content } from '@/types/media'

describe('the team-review catalog and media allowlist', () => {
  it('changes only the two approved media URLs and gives each legacy URL the same object', () => {
    const projected = projectTeamReviewCatalog(seedContents)
    expect(validateCatalog(projected)).toEqual([])
    expect(teamMediaAllowlist.size).toBe(identities.length * 2)

    for (const [index, original] of seedContents.entries()) {
      const identity = identities.find(entry => entry.contentId === original.id)
      if (identity && original.audio) {
        const path = mediaRoute(identity)
        const target = teamMediaAllowlist.get(path)
        expect(target).toMatchObject({ contentType: 'audio/mpeg' })
        expect(teamMediaAllowlist.get(identity.legacyPath)).toBe(target)
        expect(projected[index]).toEqual({ ...original, audio: { ...original.audio, url: path } })
      } else {
        expect(projected[index]).toEqual(original)
      }
    }
  })

  it('rejects a missing mapping, mismatched legacy URL, or unconfirmed media rights', () => {
    const [identity] = identities
    const change = (edit: (content: Content) => Content) => seedContents.map(content => content.id === identity.contentId ? edit(content) : content)
    expect(() => projectTeamReviewCatalog(seedContents.filter(content => content.id !== identity.contentId))).toThrow(/no catalog asset/)
    expect(() => projectTeamReviewCatalog(change(content => ({ ...content, audio: { ...content.audio!, url: '/other.mp3' } })))).toThrow(/source URL/)
    expect(() => projectTeamReviewCatalog(change(content => ({ ...content, audio: { ...content.audio!, rights: 'unconfirmed' } })))).toThrow(/rights/)
  })

  it('projects cross-content clips while preserving their exact authored coordinates and identity', () => {
    const [origin, target] = identities
    const asset = seedContents.find(content => content.id === target.contentId)!.audio!
    const text = { ar: 'اختبار', en: 'Test fixture' }
    const source = { contentId: target.contentId, versionId: target.versionId, mediaId: target.mediaId }
    const clip = { id: 'technical-clip', title: text, source, media: asset, startMs: 7250, endMs: 10500 }
    const fork = { id: 'technical-fork', atMs: 4500, segmentId: 'fixture-segment', defaultChoice: 'continue' as const, context: text,
      options: [{ id: 'technical-option', title: text, purpose: text, path: { kind: 'return' as const, returnAtMs: 5200, clips: [clip] } }] }
    const graph = { contentId: origin.contentId, versionId: origin.versionId, forks: [fork] }
    const contents = seedContents.map(content => content.id === origin.contentId ? { ...content, branchGraph: graph } : content)
    const projected = projectTeamReviewCatalog(contents).find(content => content.id === origin.contentId)!

    expect(projected.branchGraph).toEqual({ ...graph, forks: [{ ...fork, options: [{ ...fork.options[0],
      path: { ...fork.options[0].path, clips: [{ ...clip, media: { ...asset, url: mediaRoute(source) } }] } }] }] })
  })
})
