import type { BranchClip, BranchGraph } from '../../src/types/branching'
import type { Content, MediaAsset } from '../../src/types/media'

export const syntheticText = (ar: string, en: string) => ({ ar, en })

export function syntheticAsset(id: string, durationMs: number): MediaAsset {
  return {
    id, kind: 'licensed', url: `/test-branch-audio/${id}.wav`, durationMs,
    license: {
      name: 'Synthetic test fixture',
      url: '/test-branch-fixture/license',
      sourceTitle: 'Generated signal in the browser test',
      sourceUrl: '/test-branch-fixture/source',
      author: syntheticText('إشارة اختبار', 'Test signal'),
      changes: syntheticText('مادة اختبار معزولة', 'Isolated test fixture'),
    },
  }
}

function clip(id: string, startMs: number, endMs: number): BranchClip {
  return { id, title: syntheticText(`مقطع اختباري ${id}`, `Synthetic clip ${id}`), media: syntheticAsset('clips', 7000), startMs, endMs }
}

export function branchingFixture() {
  const id = 'TEST-BRANCH'
  const graph: BranchGraph = {
    contentId: id,
    versionId: 'TEST-BRANCH-v1',
    forks: [
      {
        id: 'fork-a', atMs: 1250, segmentId: 'original-1', defaultChoice: 'continue',
        context: syntheticText('السياق الاختباري الأول', 'First synthetic decision'),
        options: [
          {
            id: 'return-a', title: syntheticText('فرع اختباري مع عودة', 'Synthetic return option'),
            purpose: syntheticText('اختبار عودة مؤلّفة', 'Exercise an authored return'),
            path: { kind: 'return', returnAtMs: 3300, clips: [clip('r1', 0, 1450), clip('r2', 2000, 3150)] },
          },
          {
            id: 'diverge-a', title: syntheticText('فرع اختباري متباين', 'Synthetic divergent option'),
            purpose: syntheticText('اختبار نهاية مستقلة', 'Exercise an independent ending'),
            path: { kind: 'divergent', clips: [clip('d1', 3900, 5600)] },
          },
        ],
      },
      {
        id: 'fork-b', atMs: 6500, segmentId: 'original-2', defaultChoice: { optionId: 'return-b' },
        context: syntheticText('السياق الاختباري الثاني', 'Second synthetic decision'),
        options: [
          {
            id: 'return-b', title: syntheticText('العودة الاختبارية الثانية', 'Second synthetic return'),
            purpose: syntheticText('اختبار مهلة بخيار مؤلف', 'Exercise an authored choice on timeout'),
            path: { kind: 'return', returnAtMs: 9000, clips: [clip('r3', 0, 1350)] },
          },
          {
            id: 'diverge-b', title: syntheticText('النهاية الاختبارية الثانية', 'Second synthetic ending'),
            purpose: syntheticText('اختبار مسار متباين آخر', 'Exercise another divergent path'),
            path: { kind: 'divergent', clips: [clip('d2', 3900, 5600)] },
          },
        ],
      },
    ],
  }
  const content: Content = {
    id, versionId: graph.versionId, programId: 'PRG-WMEG', origin: 'real', type: 'interactive',
    title: syntheticText('حلقة تفرّع اصطناعية للاختبار', 'Synthetic branching fixture'),
    description: syntheticText('إشارة صوتية اصطناعية معزولة للاختبارات فقط.', 'Isolated synthetic audio signal for tests only.'),
    audio: syntheticAsset('original', 13000),
    mediaAssets: [syntheticAsset('clips', 7000)],
    segments: [
      { id: 'original-1', contentId: id, index: 0, startMs: 0, endMs: 4500, title: syntheticText('الجزء الاختباري الأول', 'Synthetic segment one') },
      { id: 'original-2', contentId: id, index: 1, startMs: 4500, endMs: 13000, title: syntheticText('الجزء الاختباري الثاني', 'Synthetic segment two') },
    ],
    branchGraph: graph,
  }
  return { content, graph, fork: graph.forks[0] }
}
