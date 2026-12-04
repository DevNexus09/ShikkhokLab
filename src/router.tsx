import { createBrowserRouter } from 'react-router-dom'
import { PlaceholderPage } from '@/pages/PlaceholderPage'

const routes: [path: string, title: string][] = [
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
  ['/app/settings', 'Settings'],
  ['*', '404 Not Found'],
]

export const router = createBrowserRouter(
  routes.map(([path, title]) => ({ path, element: <PlaceholderPage title={title} /> })),
)
