import { expect, test } from '@playwright/test'
import { expectNoSeriousA11yIssues } from './a11y'
import {
  expectNoHorizontalScroll,
  signInAs,
  trackConsoleErrors,
  waitForContent,
  type DemoRole,
} from './session'

const TEST = 't-7a-fractions'

/** The 8-minute demo path from DemoTour.tsx, minus the Sathi step (tested below). */
const STEPS: { name: string; path: string; role?: DemoRole }[] = [
  { name: 'Check results', path: `/app/check/${TEST}` },
  { name: 'Practise hub', path: `/app/practise?fromTest=${TEST}` },
  { name: 'Classroom', path: '/app/practise/session/new' },
  { name: 'Coach feedback', path: '/app/practise/feedback/s-new' },
  { name: 'Reteach pack', path: `/app/reteach/${TEST}` },
  { name: 'Prove', path: `/app/prove/${TEST}` },
  { name: 'Principal dashboard', path: '/app/principal', role: 'principal' },
]

for (const step of STEPS) {
  test(`${step.name} loads without errors`, async ({ page }) => {
    await signInAs(page, step.role ?? 'teacher')
    const errors = trackConsoleErrors(page)

    await page.goto(step.path)

    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await waitForContent(page)
    await expect(page.getByText('Could not load this page')).toHaveCount(0)
    await expectNoHorizontalScroll(page)
    await expectNoSeriousA11yIssues(page)
    expect(errors).toEqual([])
  })
}

test('Sathi opens from the top bar and answers a suggested question', async ({ page }) => {
  await signInAs(page, 'teacher')
  await page.goto('/app')

  await page.getByRole('button', { name: 'Shikkhok Sathi' }).click()
  const chat = page.getByRole('dialog')
  await expect(chat).toBeVisible()
  await chat.getByRole('region', { name: 'Try asking' }).getByRole('button').first().click()

  // The question and Sathi's scripted answer both appear in the conversation list.
  const conversation = chat.getByRole('list', { name: 'Conversation with Sathi' })
  await expect(conversation.getByRole('listitem')).toHaveCount(2, { timeout: 10_000 })
})

test('?demoError=1 shows the error state with a retry button', async ({ page }) => {
  test.skip(process.env.E2E_API_MODE === 'http', '?demoError only applies to the offline mock')
  await page.goto('/app/check?demoError=1')

  await expect(page.getByText('Could not load this page')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})
