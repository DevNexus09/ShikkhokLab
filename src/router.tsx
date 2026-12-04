import type { ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { FindListPage } from '@/pages/FindListPage'
import { FindResultsPage } from '@/pages/FindResultsPage'
import { LandingPage } from '@/pages/LandingPage'
import { LoginPage } from '@/pages/LoginPage'
import { NewDiagnosticPage } from '@/pages/NewDiagnosticPage'
import { OnboardingPage } from '@/pages/OnboardingPage'
import { PractiseHubPage } from '@/pages/PractiseHubPage'
import { PlaceholderPage } from '@/pages/PlaceholderPage'
import { SettingsPage } from '@/pages/SettingsPage'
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
  ['*', '404 Not Found'],
]

const appRoutes: RouteDef[] = [
  ['/app', 'Teacher Home', <TeacherHomePage />],
  ['/app/find', 'Class Tests', <FindListPage />],
  ['/app/find/new', 'New Diagnostic', <NewDiagnosticPage />],
  ['/app/find/:testId', 'Find Results', <FindResultsPage />],
  ['/app/practise', 'Practice Hub', <PractiseHubPage />],
  ['/app/practise/session/:id', 'Classroom Simulator'],
  ['/app/practise/feedback/:id', 'Coach Feedback'],
  ['/app/reteach/:testId', 'Reteach Pack'],
  ['/app/prove', 'Re-checks'],
  ['/app/prove/:testId', 'Before / After Results'],
  ['/app/bank', 'Misconception Bank'],
  ['/app/bank/:id', 'Bank Entry'],
  ['/app/dashboard', 'Teacher Dashboard'],
  ['/app/mentor', 'Mentor Inbox'],
  ['/app/mentor/review/:sessionId', 'Mentor Review'],
  ['/app/principal', 'Principal Dashboard'],
  ['/app/settings', 'Settings', <SettingsPage />],
]

export const router = createBrowserRouter([
  { element: <AppShell />, children: appRoutes.map(toRoute) },
  ...publicRoutes.map(toRoute),
])
