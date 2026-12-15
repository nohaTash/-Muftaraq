import { ingestedContents, ingestedPrograms, withChapterTitles } from '@/data/knowledge/ingestedCatalog'
import type { Category, Content, ContentSegment, Program } from '@/types/media'

/**
 * Demo catalog.
 *
 * REAL, LICENSED AUDIO (AUD-08 partially resolved):
 * - CC-WMEG-02: episode 2 of the podcast of the Egypt Wikimedians User Group,
 *   CC BY-SA 4.0, from Wikimedia Commons. We only extracted the audio track (mono MP3).
 *   Its segments are neutral time-based parts: their titles must come from someone
 *   who listened (or a transcript) — we do not invent what is said.
 *
 * FICTIONAL RECORDS (Master Specification ch.17): programs/episode titles from the spec.
 * They have NO audio and cannot be played (no fake playback, no test signal).
 *
 * Workspace ownership of programs is our assumption (spec doesn't state it).
 */

export const seedCategories: Category[] = [
  { id: 'learning', title: { ar: 'التعلّم', en: 'Learning' } },
  { id: 'psychology', title: { ar: 'علم النفس', en: 'Psychology' } },
  { id: 'technology-ai', title: { ar: 'التقنية والذكاء الاصطناعي', en: 'Technology & AI' } },
  { id: 'business', title: { ar: 'الأعمال', en: 'Business' } },
  { id: 'media', title: { ar: 'الإعلام', en: 'Media' } },
  { id: 'history', title: { ar: 'التاريخ', en: 'History' } },
  { id: 'knowledge', title: { ar: 'المعرفة الحرة', en: 'Free knowledge' } },
]

const basePrograms: Program[] = [
  {
    id: 'PRG-WMEG',
    workspaceId: 'WS-001',
    title: { ar: 'بودكاست مجموعة مستخدمي ويكيميديا في مصر', en: 'Egypt Wikimedians User Group Podcast' },
    categoryIds: ['knowledge', 'media'],
    tone: 'blue',
    origin: 'real',
  },
  {
    id: 'PRG-AFAQ',
    workspaceId: 'WS-001',
    title: { ar: 'آفاق', en: 'Afaq' },
    categoryIds: ['learning', 'psychology'],
    tone: 'violet',
    origin: 'fictional',
  },
  {
    id: 'PRG-TAHAWULAT',
    workspaceId: 'WS-002',
    title: { ar: 'تحوّلات', en: 'Tahawulat' },
    categoryIds: ['technology-ai', 'business'],
    tone: 'violet',
    origin: 'fictional',
  },
  {
    id: 'PRG-MEDIA-MEMORY',
    workspaceId: 'WS-002',
    title: { ar: 'ذاكرة الإعلام', en: 'Media Memory' },
    categoryIds: ['media', 'history'],
    tone: 'rose',
    origin: 'fictional',
  },
]

/** Programs of real episodes added through the knowledge pipeline are appended. */
export const seedPrograms: Program[] = [...basePrograms, ...ingestedPrograms(basePrograms)]

const MIN = 60_000

/** Exact duration of the extracted MP3 (measured: 1494.613 s). */
const WMEG_02_DURATION_MS = 1_494_613

/** Five neutral parts (~5 min each). Titles to be replaced after listening review. */
const wmeg02Segments: ContentSegment[] = [0, 1, 2, 3, 4].map((i) => ({
  id: `CC-WMEG-02-S${i + 1}`,
  contentId: 'CC-WMEG-02',
  index: i,
  startMs: i * 5 * MIN,
  endMs: i === 4 ? WMEG_02_DURATION_MS : (i + 1) * 5 * MIN,
  title: { ar: `الجزء ${i + 1}`, en: `Part ${i + 1}` },
}))

const fictional = (
  id: string,
  programId: string,
  type: Content['type'],
  title: Content['title'],
  description: Content['description'],
): Content => ({ id, versionId: `${id}-v1`, programId, type, title, description, audio: null, segments: [], origin: 'fictional' })

const baseContents: Content[] = [
  {
    id: 'CC-WMEG-02',
    versionId: 'CC-WMEG-02-v1',
    programId: 'PRG-WMEG',
    type: 'traditional',
    language: 'ar',
    // Date it joined MUFTARAQ (first commit of its audio), not the original publication date.
    platformPublishedAt: '2026-12-11T14:51:13+03:00',
    title: {
      ar: 'الحلقة الثانية مع سيف الدين',
      en: 'Episode 2 with Seif El-Din',
    },
    description: {
      ar: 'الحلقة الثانية من بودكاست مجموعة مستخدمي ويكيميديا في مصر، مع سيف الدين.',
      en: 'Second episode of the podcast of the Egypt Wikimedians User Group, with Seif El-Din.',
    },
    audio: {
      id: 'MA-CC-WMEG-02',
      url: '/audio/cc/wikimedia-egypt-podcast-ep02.mp3',
      kind: 'licensed',
      durationMs: WMEG_02_DURATION_MS,
      license: {
        name: 'CC BY-SA 4.0',
        url: 'https://creativecommons.org/licenses/by-sa/4.0/',
        author: { ar: 'ولاء، مجموعة مستخدمي ويكيميديا في مصر', en: 'ولاء (Walaa), Egypt Wikimedians User Group' },
        sourceTitle: 'بودكاست مجموعة مستخدمي ويكيميديا في مصر الحلقة الثانية مع سيف الدين.webm',
        sourceUrl:
          'https://commons.wikimedia.org/wiki/File:%D8%A8%D9%88%D8%AF%D9%83%D8%A7%D8%B3%D8%AA_%D9%85%D8%AC%D9%85%D9%88%D8%B9%D8%A9_%D9%85%D8%B3%D8%AA%D8%AE%D8%AF%D9%85%D9%8A_%D9%88%D9%8A%D9%83%D9%8A%D9%85%D9%8A%D8%AF%D9%8A%D8%A7_%D9%81%D9%8A_%D9%85%D8%B5%D8%B1_%D8%A7%D9%84%D8%AD%D9%84%D9%82%D8%A9_%D8%A7%D9%84%D8%AB%D8%A7%D9%86%D9%8A%D8%A9_%D9%85%D8%B9_%D8%B3%D9%8A%D9%81_%D8%A7%D9%84%D8%AF%D9%8A%D9%86.webm',
        changes: {
          ar: 'استُخرج الصوت فقط من الفيديو (MP3 أحادي) وقُسّم زمنيًا إلى أجزاء. المحتوى نفسه لم يُعدَّل.',
          en: 'Audio track extracted from the video (mono MP3) and split into timed parts. Content itself unchanged.',
        },
      },
    },
    segments: wmeg02Segments,
    origin: 'real',
  },
  fictional(
    'EP-001',
    'PRG-AFAQ',
    'interactive',
    { ar: 'كيف يتعلم الدماغ؟', en: 'How Does the Brain Learn?' },
    {
      ar: 'حلقة عن تكوّن الذاكرة والانتباه والنسيان، وما يجعل التعلّم يدوم.',
      en: 'An episode on memory formation, attention and forgetting, and what makes learning last.',
    },
  ),
  fictional(
    'EP-002',
    'PRG-AFAQ',
    'traditional',
    { ar: 'لماذا ننسى؟', en: 'Why Do We Forget?' },
    { ar: 'حلقة عن أسباب النسيان وطرق مقاومته.', en: 'An episode on why we forget and how to resist it.' },
  ),
  fictional(
    'EP-003',
    'PRG-TAHAWULAT',
    'interactive',
    { ar: 'الذكاء الاصطناعي ومستقبل العمل', en: 'AI and the Future of Work' },
    { ar: 'حلقة عن أثر الذكاء الاصطناعي في الوظائف والمهارات.', en: 'An episode on how AI affects jobs and skills.' },
  ),
  fictional(
    'EP-004',
    'PRG-TAHAWULAT',
    'branching-story',
    { ar: 'مدينة الغد', en: 'City of Tomorrow' },
    { ar: 'قصة متفرعة تتغير نهايتها حسب اختياراتك.', en: 'A branching story whose ending follows your choices.' },
  ),
  fictional(
    'EP-005',
    'PRG-MEDIA-MEMORY',
    'archive',
    { ar: 'كيف تغيّر الإعلام', en: 'How Media Changed' },
    { ar: 'مادة أرشيفية عن تحوّلات الإعلام عبر العقود.', en: 'Archive material on how media changed over the decades.' },
  ),
  fictional(
    'EP-006',
    'PRG-MEDIA-MEMORY',
    'repurposed',
    { ar: 'من الورق إلى الرقمي', en: 'From Print to Digital' },
    { ar: 'محتوى مُعاد توظيفه عن انتقال الصحافة إلى الرقمي.', en: 'Repurposed content on journalism’s move to digital.' },
  ),
]

/** Real episodes added through scripts/knowledge are appended (see src/data/knowledge). */
export const seedContents: Content[] = withChapterTitles([...baseContents, ...ingestedContents(baseContents)])

/**
 * Integrity checks (spec ch.10/17: validate references, timing and rights).
 * Returns a list of problems; empty = valid.
 */
export function validateCatalog(contents = seedContents, programs = seedPrograms, categories = seedCategories) {
  const problems: string[] = []
  const programIds = new Set(programs.map((p) => p.id))
  const categoryIds = new Set(categories.map((c) => c.id))
  const seen = new Set<string>()
  for (const p of programs) {
    for (const c of p.categoryIds) if (!categoryIds.has(c)) problems.push(`${p.id}: unknown category ${c}`)
  }
  for (const c of contents) {
    if (seen.has(c.id)) problems.push(`${c.id}: duplicate id`)
    seen.add(c.id)
    if (!programIds.has(c.programId)) problems.push(`${c.id}: unknown program ${c.programId}`)
    if (c.audio) {
      const l = c.audio.license
      // Unconfirmed-rights media (local testing only) must still name its owner; public licence links may be absent.
      const unconfirmed = c.audio.rights === 'unconfirmed'
      if (!l.name || !l.author.ar || (!unconfirmed && (!l.url || !l.sourceUrl))) problems.push(`${c.id}: incomplete licence/attribution`)
      if (c.origin === 'fictional') problems.push(`${c.id}: fictional content must not have real audio`)
    }
    if (c.audio && c.segments.length > 0) {
      const sorted = c.segments.toSorted((a, b) => a.startMs - b.startMs)
      if (sorted[0].startMs !== 0) problems.push(`${c.id}: first segment must start at 0`)
      sorted.forEach((s, i) => {
        if (s.contentId !== c.id) problems.push(`${s.id}: wrong contentId`)
        if (s.endMs <= s.startMs) problems.push(`${s.id}: empty or negative segment`)
        if (i > 0 && s.startMs !== sorted[i - 1].endMs) problems.push(`${s.id}: gap/overlap with previous segment`)
      })
      if (sorted.at(-1)!.endMs !== c.audio.durationMs) problems.push(`${c.id}: segments do not end at audio duration`)
    }
    if (!c.audio && c.segments.length > 0) problems.push(`${c.id}: segments without audio`)
  }
  return problems
}
