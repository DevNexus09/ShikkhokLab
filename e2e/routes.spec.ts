import { execFileSync } from 'node:child_process'
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { HTTP_MODE } from '../playwright.config'
import { expectNoSeriousA11yIssues } from './a11y'
import {
  expectNoHorizontalScroll,
  signInAs,
  trackConsoleErrors,
  waitForContent,
  type DemoRole,
} from './session'

/** An address for every route in src/router.tsx, and who opens it. The first test checks the list. */
const ROUTES: Record<string, { open?: string; role?: DemoRole; elsewhere?: string }> = {
  '/': {},
  '/login': {},
  '/signup': {},
  '/privacy': {},
  '/onboarding': { elsewhere: 'account.spec.ts: demo users are set up already' },
  '/app': { role: 'teacher' },
  '/app/check': { role: 'teacher' },
  '/app/check/new': { role: 'teacher' },
  '/app/check/:testId': { elsewhere: 'demo-path.spec.ts' },
  '/app/practise': { elsewhere: 'demo-path.spec.ts' },
  '/app/practise/session/:id': { elsewhere: 'demo-path.spec.ts' },
  '/app/practise/feedback/:id': { elsewhere: 'demo-path.spec.ts' },
  '/app/reteach/:testId': { elsewhere: 'demo-path.spec.ts' },
  '/app/prove': { role: 'teacher' },
  '/app/prove/:testId': { elsewhere: 'demo-path.spec.ts' },
  '/app/bank': { role: 'teacher' },
  '/app/bank/:id': { open: '/app/bank/FR-01', role: 'teacher' },
  '/app/dashboard': { role: 'teacher' },
  '/app/mentor': { role: 'mentor' },
  '/app/mentor/review/:sessionId': { open: '/app/mentor/review/ps-04', role: 'mentor' },
  '/app/principal': { elsewhere: 'demo-path.spec.ts' },
  '/app/settings': { role: 'principal' },
  '/app/admin': { elsewhere: 'the last test here' },
  '*': { open: '/no-such-page' },
}

test('every route is checked', () => {
  const router = readFileSync(new URL('../src/router.tsx', import.meta.url), 'utf8')
  const paths = [...router.matchAll(/^\s*\[?'(\/[^']*|\*)'/gm)].map((m) => m[1])
  expect(paths.sort()).toEqual(Object.keys(ROUTES).sort())
})

for (const [route, { open = route, role, elsewhere }] of Object.entries(ROUTES)) {
  if (elsewhere) continue
  test(`${route} has no serious accessibility problem`, async ({ page }) => {
    if (role) await signInAs(page, role)
    const errors = trackConsoleErrors(page)

    await page.goto(open)

    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
    await waitForContent(page)
    await expect(page.getByText('Could not load this page')).toHaveCount(0)
    await expectNoHorizontalScroll(page)
    await expectNoSeriousA11yIssues(page)
    expect(errors).toEqual([])
  })
}

test('only our own staff can open the admin console', async ({ page }) => {
  await signInAs(page, 'principal')
  await page.goto('/app/admin')
  await expect(page).toHaveURL(/\/app(\/principal)?$/)
  test.skip(!HTTP_MODE, 'the offline demo has no staff')

  const admin = (command: string) =>
    execFileSync('uv', ['run', 'python', '-m', 'app.jobs.schools', command, 'tch-ashish'], {
      cwd: 'backend',
      env: { ...process.env, ENV: 'ci', LLM_MODE: 'fake' },
    })
  const address = admin('add-admin').toString()
  const secret = /secret=([A-Z2-7]+)/.exec(address)?.[1] ?? ''
  try {
    await signInAs(page, 'teacher')
    const errors = trackConsoleErrors(page)
    await page.goto('/app/admin')
    await expect(page.getByText('Type your code')).toBeVisible()
    await expectNoSeriousA11yIssues(page)
    await page.getByLabel('6-digit code').fill(authenticatorCode(secret))
    await page.getByRole('button', { name: 'Open the console' }).click()
    await expect(page.getByText('Show users').first()).toBeVisible()
    errors.length = 0 // the browser logs the refusal before the code
    for (const [view, content] of [
      ['Schools', 'Show users'],
      ['Pilot', /sample school is not counted|finished a full loop/],
      ['Feedback', /^Done \(/],
      ['Jobs', 'Failed jobs'],
      ['AI spend', /By school|Nothing spent/],
    ] as const) {
      await page.getByText(view, { exact: true }).click()
      await expect(page.getByText(content).first()).toBeVisible()
      await expectNoHorizontalScroll(page)
      await expectNoSeriousA11yIssues(page)
    }
    await page.getByText('Schools', { exact: true }).click()
    await page.getByRole('button', { name: 'Show users' }).first().click()
    await expect(page.getByText('School admin').first()).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    admin('remove-admin')
  }
})

/** What an authenticator app shows now (RFC 6238). */
function authenticatorCode(secret: string): string {
  const bits = [...secret]
    .map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'))
    .join('')
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)))
  const step = Buffer.alloc(8)
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)))
  const digest = createHmac('sha1', key).update(step).digest()
  const code = digest.readUInt32BE(digest[19] & 15) & 0x7fffffff
  return String(code % 1_000_000).padStart(6, '0')
}
