import { useEffect, useState, type ReactNode } from 'react'
import { Building2, HardDrive, Monitor, Moon, SlidersHorizontal, Sparkles, Sun } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useT } from '@/hooks/useT'
import { usePreferences, type ThemePreference } from '@/stores/preferencesStore'
import type { Locale } from '@/locales/types'
import { useStudioLocation } from '@/layouts/studio/useStudioLocation'
import { useLanguage } from '@/features/studio/connect/ProfileForm'
import { readDirectory } from '@/features/studio/connect/directory'
import { useStudioProjects } from '@/features/studio/production/useStudioProjects'
import { useStudioMediaAssets } from '@/features/studio/mediaLibrary/useStudioMediaAssets'
import { isMuftaraqAIConnected } from '@/features/studio/ai/muftaraqAI'

/** Studio settings: only what works today, all stored on this device. Team and permissions need sign-in. */
export default function StudioSettingsPage() {
  const tr = useT()
  const { t, locale } = useLanguage()
  const { workspaceId, workspace } = useStudioLocation()
  const theme = usePreferences((s) => s.theme)
  const setTheme = usePreferences((s) => s.setTheme)
  const setLocale = usePreferences((s) => s.setLocale)
  const { projects } = useStudioProjects(workspaceId)
  const { assets } = useStudioMediaAssets(workspaceId)
  const [directory] = useState(() => readDirectory(workspaceId))
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null)
  const [ai, setAI] = useState<boolean | null>(null)

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setStorage({ usage: e.usage ?? 0, quota: e.quota ?? 0 })).catch(() => {})
    const controller = new AbortController()
    void isMuftaraqAIConnected(controller.signal).then((ok) => { if (!controller.signal.aborted) setAI(ok) })
    return () => controller.abort()
  }, [])

  const number = (n: number) => n.toLocaleString(locale === 'ar' ? 'ar-SA-u-nu-latn' : 'en')
  const megabytes = (bytes: number) => {
    const mb = bytes / 1024 / 1024
    return mb >= 1024
      ? number(Math.round((mb / 1024) * 10) / 10) + ' ' + t('GB', 'غ.ب')
      : number(Math.round(mb * 10) / 10) + ' ' + t('MB', 'م.ب')
  }
  const counts: [string, number][] = [
    [t('Episodes', 'الحلقات'), projects.length],
    [t('Media files', 'ملفات الوسائط'), assets.length],
    [t('Saved guests', 'الضيوف المحفوظون'), directory.shortlist.length],
    [t('Invitations', 'الدعوات'), directory.invitations.length],
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tr('screen.ST-06.title')} description={tr('screen.ST-06.purpose')} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card icon={<Building2 />} title={t('Workspace', 'مساحة العمل')}>
          <dl className="grid gap-3 sm:grid-cols-2">
            <Item label={t('Name', 'الاسم')}>{workspace?.name[locale] ?? workspaceId}</Item>
            <Item label={t('Type', 'النوع')}>{workspace ? tr(`studio.workspaceType.${workspace.type}`) : '—'}</Item>
          </dl>
          {workspace?.demo && <p className="text-small text-ink-muted">{tr('studio.demoFictional')}</p>}
        </Card>

        <Card icon={<SlidersHorizontal />} title={t('Preferences', 'التفضيلات')}>
          <SegmentedControl<Locale>
            legend={tr('pref.language')}
            value={locale}
            onChange={setLocale}
            options={[{ value: 'ar', label: tr('pref.language.ar') }, { value: 'en', label: tr('pref.language.en') }]}
          />
          <SegmentedControl<ThemePreference>
            legend={tr('pref.theme')}
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'system', label: tr('pref.theme.system'), icon: <Monitor aria-hidden="true" /> },
              { value: 'light', label: tr('pref.theme.light'), icon: <Sun aria-hidden="true" /> },
              { value: 'dark', label: tr('pref.theme.dark'), icon: <Moon aria-hidden="true" /> },
            ]}
          />
        </Card>

        <Card icon={<HardDrive />} title={t('Your data on this device', 'بياناتك على هذا الجهاز')}>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {counts.map(([label, n]) => (
              <div key={label} className="rounded-sm bg-elevated p-3">
                <dt className="text-caption text-ink-muted">{label}</dt>
                <dd className="text-h4 font-semibold tabular-nums">{number(n)}</dd>
              </div>
            ))}
          </dl>
          {storage && storage.quota > 0 && (
            <div className="grid gap-1.5">
              <p className="text-small">
                {t('Browser storage used:', 'المساحة المستخدمة من المتصفح:')} <bdi className="font-semibold tabular-nums">{megabytes(storage.usage)}</bdi> {t('of', 'من')} <bdi className="tabular-nums">{megabytes(storage.quota)}</bdi>
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-elevated" aria-hidden="true">
                <div className="brand-path h-full rounded-full" style={{ width: Math.max(1, Math.min(100, (storage.usage / storage.quota) * 100)) + '%' }} />
              </div>
            </div>
          )}
          <p className="rounded-sm border border-warning/30 bg-warning/10 p-3 text-small text-ink">
            {t('Everything is saved in this browser only, not on a server. Clearing the browser data deletes it.', 'كل شي محفوظ في هذا المتصفح بس، مو في سيرفر. لو مسحتي بيانات المتصفح تنحذف.')}
          </p>
        </Card>

        <Card icon={<Sparkles />} title={t('Muftaraq AI', 'مُفترق AI')}>
          <p className="flex items-center gap-2 text-body" role="status">
            <span aria-hidden="true" className={'size-2.5 rounded-full ' + (ai ? 'bg-success' : ai === false ? 'bg-line-strong' : 'bg-elevated')} />
            {ai === null ? t('Checking…', 'جارٍ التحقق…') : ai ? t('Connected', 'مربوط') : t('Not connected yet', 'ما انربط للحين')}
          </p>
          <p className="text-small text-ink-muted">
            {t('The assistant in the episode library that suggests episode ideas from your listeners’ requests.', 'المساعد اللي في مكتبة الحلقات، يقترح أفكار حلقات من طلبات مستمعينك.')}
          </p>
        </Card>
      </div>

      <p className="text-small text-ink-muted">{t('Team members and permissions will come once sign-in is added.', 'الفريق والصلاحيات بتجي لما ينضاف تسجيل الدخول.')}</p>
    </div>
  )
}

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="grid content-start gap-4 rounded-md border border-line bg-surface p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-h4 font-semibold">
        <span aria-hidden="true" className="grid size-8 place-items-center rounded-sm bg-accent-soft text-accent-ink [&_svg]:size-4">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-caption text-ink-muted">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}
