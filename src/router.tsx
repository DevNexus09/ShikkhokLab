import type { ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { PlaceholderPage } from '@/pages/PlaceholderPage'
import { SettingsPage } from '@/pages/SettingsPage'

const routes: [path: string, title: string, element?: ReactNode][] = [
  ['/', 'Landing'],
  ['/login', 'Login'],
  ['/onboarding', 'Onboarding'],
  ['/app', 'Teacher Home'],
  ['/app/find', 'Class Tests'],
  ['/app/find/new', 'New Diagnostic'],
  ['/app/find/:testId', 'Find Results'],
  ['/app/practise', 'Practice Hub'],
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
  ['*', '404 Not Found'],
]

export const router = createBrowserRouter(
  routes.map(([path, title, element]) => ({
    path,
    element: element ?? <PlaceholderPage title={title} />,
  })),
)
