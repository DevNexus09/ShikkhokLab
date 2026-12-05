import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { PageHeader } from '@/components/ui/PageHeader'
import { useLanguage } from '@/context/useLanguage'
import { AccountSection, PrivacySection } from '@/features/settings/AccountSection'
import { NotificationsSection, PreferencesSection } from '@/features/settings/PreferencesSection'
import { ProfileSection } from '@/features/settings/ProfileSection'

const toc = [
  ['profile', 'Profile'],
  ['preferences', 'Language and practice'],
  ['notifications', 'Notifications'],
  ['privacy', 'Privacy and data'],
  ['account', 'Account'],
]

export function SettingsPage() {
  const { t } = useLanguage()
  return (
    <div>
      <PageHeader
        breadcrumbs={
          <Breadcrumbs
            items={[{ label: t('nav.home'), to: '/app' }, { label: t('nav.settings') }]}
          />
        }
        title={t('page.settings')}
        subtitle="Your profile, language, notifications and privacy."
      />
      <div className="mt-8 lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-10">
        <nav aria-label="Settings sections" className="hidden lg:block">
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
        <div className="max-w-3xl min-w-0 space-y-6 [&>*]:scroll-mt-6">
          <ProfileSection />
          <PreferencesSection />
          <NotificationsSection />
          <PrivacySection />
          <AccountSection />
        </div>
      </div>
    </div>
  )
}
