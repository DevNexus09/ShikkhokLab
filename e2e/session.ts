import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import { API_LOG, HTTP_MODE } from '../playwright.config'

export type DemoRole = 'teacher' | 'newTeacher' | 'mentor' | 'principal'

/** Opens pages as the demo school's user with this role. */
export async function signInAs(page: Page, role: DemoRole): Promise<void> {
  if (!HTTP_MODE) {
    await page.addInitScript((r) => localStorage.setItem('shikkhok-lab.role', r), role)
    return
  }
  // Shares its cookies with the page.
  const res = await page.request.post('/api/v1/auth/demo', { data: { role } })
  expect(res.ok(), await res.text()).toBe(true)
}

/** The last code sent to a phone (+880…). The local API writes SMS to its log. */
export function lastSmsCode(phone: string): string | undefined {
  const sent = [...readFileSync(API_LOG, 'utf8').matchAll(/SMS to (\+\d+): .*?code: (\d{6})/g)]
  return sent.filter((m) => m[1] === phone).at(-1)?.[2]
}

/** The token in the last "confirm your email" link sent to an address. */
export function lastEmailToken(email: string): string | undefined {
  const sent = [...readFileSync(API_LOG, 'utf8').matchAll(/Email to (\S+?): .*?#verify=(\w+)/g)]
  return sent.filter((m) => m[1] === email).at(-1)?.[2]
}

/** Waits until loading skeletons are gone, so checks see real content, not placeholders. */
export async function waitForContent(page: Page): Promise<void> {
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 10_000 })
  await expect(page.locator('.animate-pulse.bg-muted-200')).toHaveCount(0, { timeout: 10_000 })
}

export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()))
  page.on('pageerror', (err) => errors.push(err.message))
  return errors
}

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'page is wider than the viewport').toBeLessThanOrEqual(0)
}
