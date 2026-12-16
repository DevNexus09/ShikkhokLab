import { lazy, type ComponentType, type ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { PageCrashed } from '@/components/layout/PageCrashed'
import { ProtectedRoute } from '@/components/layout/ProtectedRoute'
import { RootLayout } from '@/components/layout/RootLayout'

/** Code-split each page; pages use named exports. */
function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  const Page = lazy(() => load().then((m) => ({ default: m[name] as ComponentType })))
  return <Page />
}

type RouteDef = [path: string, title: string, element: ReactNode]

const toRoute = ([path, title, element]: RouteDef) => ({
  path,
  handle: { title },
  element,
})

const publicRoutes: RouteDef[] = [
  ['/', 'Check, Practise, Prove', page(() => import('@/pages/LandingPage'), 'LandingPage')],
  ['/login', 'Log in', page(() => import('@/pages/LoginPage'), 'LoginPage')],
  ['/signup', 'Sign up', page(() => import('@/pages/SignupPage'), 'SignupPage')],
  ['/privacy', 'Privacy notice', page(() => import('@/pages/PrivacyPage'), 'PrivacyPage')],
  ['*', 'Page not found', page(() => import('@/pages/NotFoundPage'), 'NotFoundPage')],
]

const onboardingRoute: RouteDef = [
  '/onboarding',
  'Set up',
  page(() => import('@/pages/OnboardingPage'), 'OnboardingPage'),
]

/** Full-screen, outside the app shell. */
const classroomRoute: RouteDef = [
  '/app/practise/session/:id',
  'Classroom simulator',
  page(() => import('@/pages/ClassroomPage'), 'ClassroomPage'),
]

const adminRoute: RouteDef = [
  '/app/admin',
  'Admin console',
  page(() => import('@/pages/AdminPage'), 'AdminPage'),
]

const appRoutes: RouteDef[] = [
  ['/app', 'Home', page(() => import('@/pages/TeacherHomePage'), 'TeacherHomePage')],
  ['/app/check', 'Check', page(() => import('@/pages/CheckListPage'), 'CheckListPage')],
  [
    '/app/check/new',
    'New check',
    page(() => import('@/pages/NewDiagnosticPage'), 'NewDiagnosticPage'),
  ],
  [
    '/app/check/:testId',
    'Check results',
    page(() => import('@/pages/CheckResultsPage'), 'CheckResultsPage'),
  ],
  ['/app/practise', 'Practise', page(() => import('@/pages/PractiseHubPage'), 'PractiseHubPage')],
  [
    '/app/practise/feedback/:id',
    'Coach feedback',
    page(() => import('@/pages/CoachFeedbackPage'), 'CoachFeedbackPage'),
  ],
  [
    '/app/reteach/:testId',
    'Reteach pack',
    page(() => import('@/pages/ReteachPage'), 'ReteachPage'),
  ],
  ['/app/prove', 'Re-checks', page(() => import('@/pages/ProveListPage'), 'ProveListPage')],
  [
    '/app/prove/:testId',
    'Before and after',
    page(() => import('@/pages/ProveResultsPage'), 'ProveResultsPage'),
  ],
  ['/app/bank', 'Misconception bank', page(() => import('@/pages/BankListPage'), 'BankListPage')],
  ['/app/bank/:id', 'Bank entry', page(() => import('@/pages/BankEntryPage'), 'BankEntryPage')],
  [
    '/app/dashboard',
    'My progress',
    page(() => import('@/pages/TeacherDashboardPage'), 'TeacherDashboardPage'),
  ],
  ['/app/mentor', 'Mentor inbox', page(() => import('@/pages/MentorInboxPage'), 'MentorInboxPage')],
  [
    '/app/mentor/review/:sessionId',
    'Mentor review',
    page(() => import('@/pages/MentorReviewPage'), 'MentorReviewPage'),
  ],
  [
    '/app/principal',
    'School overview',
    page(() => import('@/pages/PrincipalDashboardPage'), 'PrincipalDashboardPage'),
  ],
  ['/app/settings', 'Settings', page(() => import('@/pages/SettingsPage'), 'SettingsPage')],
]

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <PageCrashed />,
    children: [
      {
        element: <ProtectedRoute />,
        children: [
          { element: <AppShell />, children: appRoutes.map(toRoute) },
          toRoute(classroomRoute),
        ],
      },
      { element: <ProtectedRoute beforeOnboarding />, children: [toRoute(onboardingRoute)] },
      { element: <ProtectedRoute platformAdmin />, children: [toRoute(adminRoute)] },
      ...publicRoutes.map(toRoute),
    ],
  },
])
