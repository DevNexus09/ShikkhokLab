import {
  BookOpenText,
  ChartLine,
  House,
  Inbox,
  type LucideIcon,
  Presentation,
  School,
  ScanSearch,
  Settings,
  TrendingUp,
} from 'lucide-react'
import type { TKey } from '@/lib/i18n'
import type { Crumb, Role } from '@/types'

export interface NavItem {
  to: string
  label: TKey
  /** Shorter label for the mobile tab bar. */
  short?: TKey
  icon: LucideIcon
}

const home: NavItem = { to: '/app', label: 'nav.home', icon: House }
const check: NavItem = { to: '/app/check', label: 'nav.check', icon: ScanSearch }
const practise: NavItem = { to: '/app/practise', label: 'nav.practise', icon: Presentation }
const prove: NavItem = { to: '/app/prove', label: 'nav.prove', icon: TrendingUp }
const bank: NavItem = {
  to: '/app/bank',
  label: 'nav.bank',
  short: 'nav.bankShort',
  icon: BookOpenText,
}
const progress: NavItem = {
  to: '/app/dashboard',
  label: 'nav.progress',
  short: 'nav.progressShort',
  icon: ChartLine,
}
const mentor: NavItem = {
  to: '/app/mentor',
  label: 'nav.mentorInbox',
  short: 'nav.mentor',
  icon: Inbox,
}
const principal: NavItem = {
  to: '/app/principal',
  label: 'nav.schoolDashboard',
  short: 'nav.dashboard',
  icon: School,
}
const settings: NavItem = { to: '/app/settings', label: 'nav.settings', icon: Settings }

export const NAV: Record<Role, NavItem[]> = {
  teacher: [home, check, practise, prove, bank, progress, settings],
  newTeacher: [home, practise, bank, progress, settings],
  mentor: [mentor, bank, settings],
  principal: [principal, settings],
}

const sections: Record<string, TKey> = {
  check: 'nav.check',
  practise: 'nav.practise',
  prove: 'nav.prove',
  reteach: 'page.reteach',
  bank: 'nav.bank',
  dashboard: 'nav.progress',
  mentor: 'nav.mentorInbox',
  principal: 'nav.schoolDashboard',
  settings: 'nav.settings',
}

const details: Record<string, TKey> = {
  'check/new': 'page.checkNew',
  check: 'page.checkResults',
  'practise/session': 'page.session',
  'practise/feedback': 'page.feedback',
  prove: 'page.proveResults',
  bank: 'page.bankEntry',
  'mentor/review': 'page.mentorReview',
}

/** Breadcrumbs for an /app path: role home > section > detail page. */
export function crumbsFor(pathname: string, role: Role, t: (key: TKey) => string): Crumb[] {
  const root = NAV[role][0]
  const [, , section, sub] = pathname.split('/')
  const crumbs: Crumb[] = [{ label: t(root.label), to: root.to }]
  const sectionTo = `/app/${section}`
  if (section && section !== 'reteach' && sections[section] && sectionTo !== root.to) {
    crumbs.push({ label: t(sections[section]), to: sectionTo })
  }
  const detail = sub && (details[`${section}/${sub}`] ?? details[section])
  if (detail) crumbs.push({ label: t(detail) })
  if (section === 'reteach') crumbs.push({ label: t('page.reteach') })
  return crumbs
}
