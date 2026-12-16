import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { PageHeader } from '@/components/ui/PageHeader'
import { useRole } from '@/context/useRole'
import { useLanguage } from '@/context/useLanguage'
import { AccountSection } from '@/features/settings/AccountSection'
import { ClassesSection } from '@/features/settings/ClassesSection'
import { NotificationsSection, PreferencesSection } from '@/features/settings/PreferencesSection'
import { PrivacySection } from '@/features/settings/PrivacySection'
import { ProfileSection } from '@/features/settings/ProfileSection'
import { TeamSection } from '@/features/settings/TeamSection'

const toc = [
  ['profile', 'Profile'],
  ['classes', 'Your classes'],
  ['team', "Your school's team"],
  ['preferences', 'Language and practice'],
  ['notifications', 'Notifications'],
  ['privacy', 'Privacy and data'],
  ['account', 'Account'],
]

export function SettingsPage() {
  const { t } = useLanguage()
  const { account, role } = useRole()
  const teaches = role === 'teacher' || role === 'newTeacher'
  const hidden = [!teaches && 'classes', !account?.isAdmin && 'team']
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
            {toc
              .filter(([id]) => !hidden.includes(id))
              .map(([id, label]) => (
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
          {teaches && <ClassesSection />}
          {account?.isAdmin && <TeamSection />}
          <PreferencesSection />
          <NotificationsSection />
          <PrivacySection />
          <AccountSection />
        </div>
      </div>
    </div>
  )
}
