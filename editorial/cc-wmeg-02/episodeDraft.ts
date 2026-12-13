import type { EpisodeDraft } from './draftTypes'

const contentId = 'CC-WMEG-02'
const sourceVersionId = 'CC-WMEG-02-v1'
const reviewVersionId = 'CC-WMEG-02-v2-review'
const mediaId = 'MA-CC-WMEG-02'
const durationMs = 1_494_613
const bilingual = (ar: string, en: string) => ({ ar, en })
const evidence = (startMs: number, endMs: number, ...cueNumbers: number[]) => ({
  startMs, endMs, cueIds: cueNumbers.map((number) => `cue-${String(number).padStart(4, '0')}`),
})
const chapter = (
  index: number, id: string, title: ReturnType<typeof bilingual>, topic: ReturnType<typeof bilingual>,
  startMs: number, endMs: number, proof: ReturnType<typeof evidence>,
): EpisodeDraft['segments'][number] => ({
  id, index, contentId, versionId: reviewVersionId, title, topic, startMs, endMs, durationMs: endMs - startMs,
  evidence: proof, reviewStatus: 'editorial-draft',
})

const segments = [
  chapter(0, 'WMEG02-C-INTRO', bilingual('من بداية التطوع إلى أدوار التحرير', 'From first edits to editorial roles'),
    bilingual('بداية المساهمة', 'Getting involved'), 0, 113_400, evidence(33_320, 105_940, 8, 12, 16, 17, 18)),
  chapter(1, 'WMEG02-C-PRACTICE', bilingual('الصور والقوالب واللغة في العمل التحريري', 'Images, templates and language in editorial work'),
    bilingual('ممارسات المساهمة', 'Editorial practices'), 113_400, 350_870, evidence(125_330, 304_430, 22, 28, 32, 35, 36, 50, 51)),
  chapter(2, 'WMEG02-C-REVISION', bilingual('كيف يُكتشف التخريب وتُستعاد المقالة؟', 'Spotting vandalism and restoring articles'),
    bilingual('مراجعة التعديلات', 'Revision review'), 350_870, 421_130, evidence(355_490, 403_360, 57, 58, 59, 60, 62)),
  chapter(3, 'WMEG02-C-COMMUNITY', bilingual('قيادة مبادرات وتصميم صفحات المجتمع', 'Design and community contributions'),
    bilingual('مساهمات يعتز بها الضيف', 'Selected contributions'), 421_130, 636_250, evidence(454_860, 608_880, 72, 75, 79, 80, 99)),
  chapter(4, 'WMEG02-C-NEXT', bilingual('خطط لتنظيم فعاليات والمشاركة في التصوير', 'Plans for organizing events and contributing photographs'),
    bilingual('تنظيم المجتمع', 'Community organizing'), 636_250, 745_710, evidence(644_910, 726_470, 104, 105, 108, 117, 119, 123)),
  chapter(5, 'WMEG02-C-PROJECTS', bilingual('الموسوعة والمشاريع الشقيقة', 'The encyclopedia and its sister projects'),
    bilingual('مشاريع ويكيميديا', 'Wikimedia projects'), 745_710, 839_680, evidence(763_670, 825_580, 130, 132, 133, 135, 138)),
  chapter(6, 'WMEG02-C-TRUST', bilingual('الموثوقية والتحقق من المصادر', 'Reliability and checking sources'),
    bilingual('جودة المراجع', 'Source quality'), 839_680, 943_960, evidence(844_400, 910_160, 142, 145, 147, 149, 153)),
  chapter(7, 'WMEG02-C-PHONE', bilingual('من قارئ إلى مساهم باستخدام الهاتف', 'From reader to contributor using a phone'),
    bilingual('المشاركة من الهاتف', 'Mobile participation'), 943_960, 1_159_260, evidence(965_120, 1_132_290, 164, 170, 176, 177, 179, 189, 194)),
  chapter(8, 'WMEG02-C-AI', bilingual('الذكاء الاصطناعي والتحقق البشري', 'AI and human verification'),
    bilingual('مراجعة الأدوات الآلية', 'Reviewing automated work'), 1_159_260, durationMs,
    evidence(1_159_260, 1_482_840, 199, 201, 204, 211, 217, 233, 244, 252)),
]

type Candidate = EpisodeDraft['knowledge'][number]
function candidate(
  id: string, kind: Candidate['kind'], segment: number, title: Candidate['title'], text: Candidate['text'],
  proof: ReturnType<typeof evidence>, transcriptExcerpt: string,
): Candidate {
  return {
    id, kind, contentId, sourceVersionId, segmentId: segments[segment].id, segmentVersionId: reviewVersionId,
    title, text, ...proof, transcriptExcerpt, treatment: 'paraphrase', reviewStatus: 'candidate-unreviewed',
  }
}

const knowledge = [
  candidate('WMEG02-K-VISUALS', 'example', 1, bilingual('تعريب الرسوم والخرائط', 'Localizing diagrams and maps'),
    bilingual('يصف الحوار إعداد الرسوم التوضيحية للمقالات العلمية وتعديل الصور أو الخرائط لتظهر بالعربية.',
      'The conversation describes creating diagrams for science articles and adapting images or maps into Arabic.'),
    evidence(161_360, 177_280, 28, 29), "الرسومات التوضحية مثلا للمقالات العلمية"),
  candidate('WMEG02-K-MOBILE-LAYOUT', 'idea', 1, bilingual('تكييف صفحات التحرير للهاتف', 'Making editing pages work on phones'),
    bilingual('يربط الحوار صيانة القوالب والصفحات بوضوح عرضها للمساهمين على الشاشات الصغيرة.',
      'The conversation connects template and page maintenance with legibility for contributors on small screens.'),
    evidence(192_350, 230_790, 31, 32, 33, 35), 'تتكيف مع الشاشت'),
  candidate('WMEG02-K-ENGINEERING', 'example', 1, bilingual('إثراء المحتوى الهندسي', 'Expanding engineering coverage'),
    bilingual('يورد الحوار مبادرة تحريرية لإثراء محتوى الهندسة والعلم والتقنية.',
      'The conversation gives an example of an editing initiative to expand engineering, science and technology coverage.'),
    evidence(231_610, 244_710, 36), 'المحتوى الهندسي والعلم والتقني'),
  candidate('WMEG02-K-TERMS', 'idea', 1, bilingual('اختيار المصطلح العلمي العربي', 'Choosing Arabic scientific terms'),
    bilingual('يناقش الحوار تفضيل مصطلح عربي مناسب على النقل الصوتي الحرفي عند تحرير المقالات.',
      'The discussion describes favoring a suitable Arabic term over phonetic transliteration when editing articles.'),
    evidence(292_570, 304_430, 50, 51), 'بنختار عادة المستلحات العربية الفصيحة'),
  candidate('WMEG02-K-VANDALISM', 'concept', 2, bilingual('التخريب واسترجاع النسخة', 'Vandalism and revision restoration'),
    bilingual('تتضمن الأمثلة حذف فقرة موثقة أو إضافة معلومات خاطئة، ويتناول الحوار استعادة النسخة السابقة.',
      'Examples include deleting sourced text and adding incorrect information. The discussion describes restoring the previous revision.'),
    evidence(367_620, 389_520, 58, 59, 60), 'يشيل مثلا نص من مقالة'),
  candidate('WMEG02-K-DESIGN', 'example', 3, bilingual('تصميم شعار لمناسبة تحريرية', 'Designing a logo for an editing event'),
    bilingual('تذكر الحلقة تصميم شعار لمناسبة مرتبطة بويكيبيديا العربية ضمن مساهمات العمل التطوعي.',
      'The episode mentions designing a logo for an Arabic Wikipedia event as an example of volunteer contribution.'),
    evidence(461_260, 506_600, 73, 74, 80), 'تصميم شعار'),
  candidate('WMEG02-K-COMMUNITY', 'idea', 4, bilingual('التنظيم والتوعية كمساهمة', 'Organizing and outreach as contributions'),
    bilingual('تتضمن الخطط تنظيم فعاليات تحريرية والتعريف بويكيبيديا والمشاريع الشقيقة.',
      'The plans include organizing editing events and introducing people to Wikipedia and its sister projects.'),
    evidence(644_910, 675_010, 104, 105, 108, 109, 110), 'لازم ننشر الوعي'),
  candidate('WMEG02-K-WIKIDATA', 'concept', 5, bilingual('ويكي بيانات كقاعدة بيانات', 'Wikidata as a database'),
    bilingual('يميز الحوار بين الموسوعة ومشروعات أخرى في المنظومة، ويذكر ويكي بيانات مثالًا على قاعدة بيانات.',
      'The conversation distinguishes the encyclopedia from other Wikimedia projects and identifies Wikidata as a database.'),
    evidence(779_330, 795_660, 132, 133), 'وكي بيانات ودا قعدت بيانات'),
  candidate('WMEG02-K-CHECKABILITY', 'concept', 6, bilingual('إمكانية الوصول إلى المرجع', 'Ability to retrieve a reference'),
    bilingual('يعرض الحوار إمكانية الوصول إلى المرجع والتحقق منه ضمن معايير اختيار المصدر.',
      'The conversation presents the ability to retrieve and verify a reference as a consideration when selecting sources.'),
    evidence(874_100, 892_950, 147, 148, 149, 150), 'اوصل لي و اتحقق منه كويس'),
  candidate('WMEG02-K-COMMONS', 'example', 7, bilingual('توثيق موقع بالصورة في كومنز', 'Documenting a place on Commons'),
    bilingual('يعرض الحوار مثال تصوير موقع أثناء زيارته ورفع الصورة إلى كومنز لاستخدامها في سياق مقالة.',
      'The conversation gives the example of photographing a site during a visit and uploading the image to Commons for use in an article.'),
    evidence(1_030_180, 1_048_530, 176, 177, 178, 179), 'تصورها وترفعها على كومونز'),
  candidate('WMEG02-K-AI-REFERENCES', 'idea', 8, bilingual('مخاطر المراجع المولّدة', 'Risks of generated references'),
    bilingual('يناقش الحوار احتمال تقديم أدوات الذكاء الاصطناعي معلومات أو مراجع خاطئة، ويربط ذلك بضرورة التحقق.',
      'The conversation discusses AI tools producing incorrect information or references and connects this to verification.'),
    evidence(1_172_780, 1_194_320, 200, 201, 202, 203, 204), 'ممكن يولد لي مراجع غلط'),
  candidate('WMEG02-K-AI-EDIT', 'example', 8, bilingual('مراجعة ترجمة مولّدة', 'Reviewing a generated translation'),
    bilingual('يصف الحوار مراجعة الترجمة ومصادرها كلمةً كلمة قبل استخدامها في التحرير.',
      'The conversation describes checking a generated translation and its sources closely before editing with it.'),
    evidence(1_356_400, 1_374_970, 231, 232, 233, 234, 235), 'وحدة وحدة وحرف وحرف'),
]

const range = (
  id: string, title: Candidate['title'], purpose: Candidate['title'], contextNote: Candidate['title'],
  proof: ReturnType<typeof evidence>, returnAtMs: number,
): EpisodeDraft['forks'][number]['options'][number] => ({
  id, sourceContentId: contentId, sourceVersionId, mediaId, title, purpose, contextNote, ...proof,
  durationMs: proof.endMs - proof.startMs, returnAtMs,
})

const participationForkMs = 231_100
const verificationForkMs = 1_159_000

export const episodeDraft = {
  contentId, sourceVersionId, reviewVersionId, mediaId, durationMs,
  publicationStatus: 'editorial-draft',
  segments,
  knowledge,
  forks: [
    {
      id: 'WMEG02-F-PARTICIPATION', contentId, versionId: reviewVersionId,
      segmentId: segments[1].id, atMs: participationForkMs, defaultChoice: 'continue', reviewStatus: 'editorial-draft',
      context: bilingual('بعد تحسين الصفحات للهاتف، كيف يمكن أن تتوسع المشاركة؟ استمع إلى مثال في التصوير أو في تنظيم الفعاليات.',
        'Beyond making pages work on phones, how can people take part? Hear an example from photography or event organizing.'),
      evidence: evidence(192_350, 230_790, 31, 32, 33, 35),
      options: [
        range('WMEG02-O-COMMONS',
          bilingual('تصوير موقع ورفع صورته إلى كومنز', 'Photographing a site for Commons'),
          bilingual('استبق مثالًا عن توثيق موقع أثناء زيارته. يعود المشغّل إلى هذا الموضع، ويُسمع المثال لاحقًا في سياقه الأصلي.',
            'Preview the example of documenting a site during a visit. Playback returns here and the example still plays in its original place.'),
          bilingual('يبدأ من المثال بعد ذكر التصوير الحر، وينتهي قبل انتقال الحوار إلى إضافة الصورة والمساهمة بالهاتف.',
            'Starts at the concrete example after free photography is mentioned and ends before the conversation turns to adding the image and editing by phone.'),
          evidence(1_034_900, 1_048_530, 177, 178, 179), participationForkMs),
        range('WMEG02-O-ORGANIZING',
          bilingual('تنظيم فعاليات التحرير والتوعية', 'Organizing editing and outreach events'),
          bilingual('استبق جزء الخطط المستقبلية لتسمع أمثلة على التنظيم والتوعية، ثم عد إلى التسلسل الأصلي.',
            'Preview the future plans for organizing and outreach, then return to the original sequence.'),
          bilingual('يبدأ من جواب الخطط وينتهي قبل التحول إلى فعاليات التصوير.',
            'Starts with the answer about future plans and ends before the conversation turns to photography events.'),
          evidence(645_050, 683_650, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113), participationForkMs),
      ],
    },
    {
      id: 'WMEG02-F-VERIFICATION', contentId, versionId: reviewVersionId,
      segmentId: segments[7].id, atMs: verificationForkMs, defaultChoice: 'continue', reviewStatus: 'editorial-draft',
      context: bilingual('بعد الحديث عن الانتقال من قارئ إلى مساهم، ما الذي يجعل المساهمة قابلة للتحقق؟ اختر مثالًا عن المراجع أو عن مراجعة الترجمة.',
        'What makes a contribution verifiable? After the discussion about becoming a contributor, hear an example about checking references or reviewing a translation.'),
      evidence: evidence(1_121_990, 1_158_630, 193, 194, 196, 198),
      options: [
        range('WMEG02-O-CHECKABILITY',
          bilingual('استعادة مثال المرجع القابل للتحقق', 'Revisiting a verifiable reference'),
          bilingual('أعد سماع شرح الوصول إلى المصدر والتحقق منه، قبل متابعة سؤال الذكاء الاصطناعي.',
            'Revisit how to retrieve and verify a source before continuing to the question about AI.'),
          bilingual('الفرع إعادة استماع معلنة لمثال سابق عن جودة المراجع.',
            'This option explicitly revisits an earlier example about source quality.'),
          evidence(874_100, 892_950, 147, 148, 149, 150), verificationForkMs),
        range('WMEG02-O-AI-EDIT',
          bilingual('استباق مثال مراجعة ترجمة مولّدة', 'Previewing a generated translation review'),
          bilingual('اسمع كيف تُراجع الترجمة ومراجعها بعد التوليد. يعود المشغّل ثم يرد المثال مجددًا ضمن الحوار.',
            'Hear how the translation and its references are checked after generation. Playback returns here and the example still appears in the full discussion.'),
          bilingual('يدخل عند شرح إعادة قراءة الترجمة وينتهي قبل انتقال الحوار إلى أسماء القوالب.',
            'Starts with the explanation of rechecking the translation and ends before the discussion of template names.'),
          evidence(1_356_400, 1_374_970, 231, 232, 233, 234, 235), verificationForkMs),
      ],
    },
  ],
} satisfies EpisodeDraft
