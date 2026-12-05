import type { ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { BankEntryPage } from '@/pages/BankEntryPage'
import { BankListPage } from '@/pages/BankListPage'
import { ClassroomPage } from '@/pages/ClassroomPage'
import { FindListPage } from '@/pages/FindListPage'
import { FindResultsPage } from '@/pages/FindResultsPage'
import { LandingPage } from '@/pages/LandingPage'
import { LoginPage } from '@/pages/LoginPage'
import { MentorInboxPage } from '@/pages/MentorInboxPage'
import { MentorReviewPage } from '@/pages/MentorReviewPage'
import { NewDiagnosticPage } from '@/pages/NewDiagnosticPage'
import { OnboardingPage } from '@/pages/OnboardingPage'
import { PractiseHubPage } from '@/pages/PractiseHubPage'
import { PrincipalDashboardPage } from '@/pages/PrincipalDashboardPage'
import { PlaceholderPage } from '@/pages/PlaceholderPage'
import { ProveListPage } from '@/pages/ProveListPage'
import { ProveResultsPage } from '@/pages/ProveResultsPage'
import { ReteachPage } from '@/pages/ReteachPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { TeacherDashboardPage } from '@/pages/TeacherDashboardPage'
import { TeacherHomePage } from '@/pages/TeacherHomePage'

type RouteDef = [path: string, title: string, element?: ReactNode]

const toRoute = ([path, title, element]: RouteDef) => ({
  path,
  element: element ?? <PlaceholderPage title={title} />,
})

const publicRoutes: RouteDef[] = [
  ['/', 'Landing', <LandingPage />],
  ['/login', 'Login', <LoginPage />],
  ['/onboarding', 'Onboarding', <OnboardingPage />],
  // Full-screen, outside the app shell
  ['/app/practise/session/:id', 'Classroom Simulator', <ClassroomPage />],
  ['*', '404 Not Found'],
]

const appRoutes: RouteDef[] = [
  ['/app', 'Teacher Home', <TeacherHomePage />],
  ['/app/find', 'Class Tests', <FindListPage />],
  ['/app/find/new', 'New Diagnostic', <NewDiagnosticPage />],
  ['/app/find/:testId', 'Find Results', <FindResultsPage />],
  ['/app/practise', 'Practice Hub', <PractiseHubPage />],
  ['/app/practise/feedback/:id', 'Coach Feedback'],
  ['/app/reteach/:testId', 'Reteach Pack', <ReteachPage />],
  ['/app/prove', 'Re-checks', <ProveListPage />],
  ['/app/prove/:testId', 'Before / After Results', <ProveResultsPage />],
  ['/app/bank', 'Misconception Bank', <BankListPage />],
  ['/app/bank/:id', 'Bank Entry', <BankEntryPage />],
  ['/app/dashboard', 'Teacher Dashboard', <TeacherDashboardPage />],
  ['/app/mentor', 'Mentor Inbox', <MentorInboxPage />],
  ['/app/mentor/review/:sessionId', 'Mentor Review', <MentorReviewPage />],
  ['/app/principal', 'Principal Dashboard', <PrincipalDashboardPage />],
  ['/app/settings', 'Settings', <SettingsPage />],
]

export const router = createBrowserRouter([
  { element: <AppShell />, children: appRoutes.map(toRoute) },
  ...publicRoutes.map(toRoute),
])
