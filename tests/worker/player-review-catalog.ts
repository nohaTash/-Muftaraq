import { seedContents as teamContents, seedCategories, seedPrograms as teamPrograms, validateCatalog as validate } from '../../src/data/knowledge/teamReviewCatalog'
import { mediaRoute } from '../../src/data/knowledge/mediaRoute'
import type { BranchClip, ForkOption } from '../../src/types/branching'
import type { Content } from '../../src/types/media'
import { syntheticAsset, syntheticText } from '../fixtures/branching'
import media from './player-review-media.json' with { type: 'json' }

function localFixture(identity: typeof media.origin, title: Content['title'], video = false): Content {
  const { contentId: id, versionId, mediaId, durationMs } = identity
  return {
    id, versionId, title, type: 'traditional', origin: 'real', programId: 'PRG-LOCAL-R2-TEST',
    description: syntheticText('مواد اصطناعية للتحقق المحلي فقط.', 'Synthetic media for local verification only.'),
    audio: {
      ...syntheticAsset(mediaId, durationMs),
      url: mediaRoute(identity),
      ...(video && { video: { width: 320, height: 180 } }),
    },
    segments: [{ id: `${id}-whole`, contentId: id, index: 0, startMs: 0, endMs: durationMs, title }],
  }
}

const origin = localFixture(media.origin, syntheticText('إشارة صوتية اختبارية', 'Local R2 synthetic audio'))
const video = localFixture(media.video, syntheticText('فيديو اختباري', 'Local R2 synthetic video'), true)
const missing = localFixture(media.missing, syntheticText('فيديو اختباري مفقود', 'Local R2 missing video'), true)
const licensed = teamContents.find(content => content.id === 'CC-WMEG-01')!

function clip(id: string, content: Content, startMs: number, endMs: number): BranchClip {
  const asset = content.audio!
  return {
    id, title: content.title, media: asset, startMs, endMs,
    source: { contentId: content.id, versionId: content.versionId, mediaId: asset.id },
  }
}

function option(id: string, title: Content['title'], path: ForkOption['path']): ForkOption {
  return { id, title, path, purpose: syntheticText('تحقق تقني محلي', 'Local technical verification') }
}

origin.type = 'interactive'
origin.branchGraph = {
  contentId: origin.id, versionId: origin.versionId,
  forks: [{
    id: 'local-r2-fork', segmentId: origin.segments[0].id, atMs: 1500, defaultChoice: 'continue', decisionSeconds: null,
    context: syntheticText('اختبار محلي للتفرّع', 'Local R2 branching exercise'),
    options: [
      option('local-r2-return', syntheticText('فيديو ثم صوت وعودة', 'Video then audio and return'), {
        kind: 'return', returnAtMs: 6200, clips: [clip('local-r2-video', video, 2200, 5600), clip('local-r2-licensed', licensed, 5000, 7000)],
      }),
      option('local-r2-end', syntheticText('النهاية في الفيديو', 'Finish in video'), {
        kind: 'divergent', clips: [clip('local-r2-video-end', video, 7800, 10100)],
      }),
      option('local-r2-recover', syntheticText('فيديو غير متاح', 'Open missing video'), {
        kind: 'return', returnAtMs: 4300, clips: [clip('local-r2-absent', missing, 3000, 5100)],
      }),
    ],
  }],
}

export { seedCategories }
export const seedPrograms: typeof teamPrograms = [...teamPrograms, {
  id: 'PRG-LOCAL-R2-TEST', workspaceId: 'WS-001', categoryIds: ['media'], tone: 'blue', origin: 'fictional',
  title: syntheticText('مواد اختبار محلية', 'Local R2 test fixtures'),
}]
export const seedContents = [...teamContents, origin, video, missing]
export const validateCatalog = (contents = seedContents, programs = seedPrograms, categories = seedCategories) =>
  validate(contents, programs, categories)
