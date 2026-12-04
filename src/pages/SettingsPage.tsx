import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { Badge } from '@/components/ui/Badge'
import { LanguageToggle } from '@/components/ui/LanguageToggle'
import { PageHeader } from '@/components/ui/PageHeader'
import { useLanguage } from '@/context/useLanguage'
import { ActionsSection } from '@/features/styleguide/ActionsSection'
import { FeedbackSection } from '@/features/styleguide/FeedbackSection'
import { FormsSection } from '@/features/styleguide/FormsSection'
import { FoundationsSection } from '@/features/styleguide/FoundationsSection'
import { LanguageSection } from '@/features/styleguide/LanguageSection'
import { NavigationSection } from '@/features/styleguide/NavigationSection'
import { OverlaysSection } from '@/features/styleguide/OverlaysSection'

const toc = [
  ['foundations', 'Foundations'],
  ['actions', 'Buttons, badges, avatars'],
  ['forms', 'Form controls'],
  ['feedback', 'Cards, stats, feedback'],
  ['navigation', 'Navigation'],
  ['overlays', 'Overlays'],
  ['language', 'Language'],
]

// shortcut: temporary styleguide; replace with real settings once the UI kit is signed off
export function SettingsPage() {
  const { t } = useLanguage()
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <PageHeader
        breadcrumbs={
          <Breadcrumbs
            items={[{ label: t('nav.home'), to: '/app' }, { label: t('nav.settings') }]}
          />
        }
        title={
          <span className="flex flex-wrap items-center gap-2">
            {t('page.settings')} <Badge tone="accent">Styleguide</Badge>
          </span>
        }
        subtitle="Every component in every variant, for review at 375, 768 and 1280px."
        actions={<LanguageToggle />}
      />
      <div className="mt-8 lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-10">
        <nav aria-label="Styleguide sections" className="hidden lg:block">
          <ul className="sticky top-6 space-y-1 text-sm">
            {toc.map(([id, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="block rounded-md px-3 py-2 text-muted-700 hover:bg-white hover:text-primary-700"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0 space-y-12">
          <FoundationsSection />
          <ActionsSection />
          <FormsSection />
          <FeedbackSection />
          <NavigationSection />
          <OverlaysSection />
          <LanguageSection />
        </div>
      </div>
    </main>
  )
}
