import type { ProductionStage, ProjectPriority } from '@/types/studio'

export const DEMO_WORKSPACE_ID = 'WS-DEMO'

export const demoProductionProjects: {
  id: string
  title: { ar: string; en: string }
  description: { ar: string; en: string }
  stage: ProductionStage
  priority: ProjectPriority
  updatedDaysAgo: number
  dueDaysFromNow: number | null
}[] = [
  {
    id: 'demo-project-oral-history',
    title: { ar: 'سلسلة حكايات من الذاكرة', en: 'Stories from Memory series' },
    description: { ar: 'مشروع خيالي لتوثيق حكايات مجتمعية بموافقة أصحابها.', en: 'Fictional project documenting community stories with participant consent.' },
    stage: 'research',
    priority: 'high',
    updatedDaysAgo: 1,
    dueDaysFromNow: 8,
  },
  {
    id: 'demo-project-craft',
    title: { ar: 'أصوات الحِرف', en: 'Voices of Craft' },
    description: { ar: 'تصور تجريبي لحلقات عن الحِرف وأساليب نقل الخبرة.', en: 'A sample series concept about crafts and how expertise is passed on.' },
    stage: 'script',
    priority: 'normal',
    updatedDaysAgo: 3,
    dueDaysFromNow: 14,
  },
  {
    id: 'demo-project-science',
    title: { ar: 'العلم في حياتنا اليومية', en: 'Science in Everyday Life' },
    description: { ar: 'مخطط إنتاج افتراضي لمحتوى علمي مبسط.', en: 'A fictional production outline for accessible science content.' },
    stage: 'recording',
    priority: 'normal',
    updatedDaysAgo: 2,
    dueDaysFromNow: 3,
  },
  {
    id: 'demo-project-city',
    title: { ar: 'ذاكرة المدينة', en: 'The City Remembers' },
    description: { ar: 'مشروع توضيحي يستخدم مواد أرشيفية افتراضية.', en: 'An illustrative project using fictional archive material.' },
    stage: 'editing',
    priority: 'high',
    updatedDaysAgo: 5,
    dueDaysFromNow: -1,
  },
  {
    id: 'demo-project-learning',
    title: { ar: 'كيف نتعلم؟', en: 'How Do We Learn?' },
    description: { ar: 'فكرة تجريبية عن عادات التعلم والتذكر.', en: 'A sample idea about learning habits and memory.' },
    stage: 'review',
    priority: 'high',
    updatedDaysAgo: 0,
    dueDaysFromNow: 2,
  },
  {
    id: 'demo-project-media',
    title: { ar: 'تحولات الإعلام المحلي', en: 'Local Media in Transition' },
    description: { ar: 'تصور تعليمي خيالي لمسار تطور وسائل الإعلام.', en: 'A fictional educational outline tracing changes in media.' },
    stage: 'idea',
    priority: 'low',
    updatedDaysAgo: 7,
    dueDaysFromNow: null,
  },
  {
    id: 'demo-project-archives',
    title: { ar: 'أرشيف مفتوح للجميع', en: 'An Archive for Everyone' },
    description: { ar: 'نموذج لإعادة توظيف مواد متاحة الحقوق بعد التحقق منها.', en: 'A sample plan for repurposing rights-cleared materials after review.' },
    stage: 'publishing',
    priority: 'normal',
    updatedDaysAgo: 4,
    dueDaysFromNow: 1,
  },
  {
    id: 'demo-project-dialogue',
    title: { ar: 'حوارات المعرفة', en: 'Knowledge Dialogues' },
    description: { ar: 'سيناريو تجريبي لسلسلة مقابلات خيالية.', en: 'A fictional scenario for an interview series.' },
    stage: 'distribution',
    priority: 'low',
    updatedDaysAgo: 10,
    dueDaysFromNow: null,
  },
]
