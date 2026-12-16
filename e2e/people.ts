import { expect, type Page } from '@playwright/test'
import { HTTP_MODE } from '../playwright.config'
import { expectNoSeriousA11yIssues } from './a11y'
import { lastSmsCode } from './session'

export const PASSWORD = 'a-long-enough-pass'

export interface Person {
  phone: string
  email: string
}

/** A new person each run, so the specs can be repeated on the same database. */
export function newPerson(): Person {
  const digits = String(Math.floor(Math.random() * 1e8)).padStart(8, '0')
  return { phone: `017${digits}`, email: `t${digits}@school.edu.bd` }
}

export async function enterCode(page: Page, phone: string): Promise<void> {
  const code = page.getByLabel('Code from the SMS')
  await expect(code).toBeVisible()
  if (HTTP_MODE) await expect.poll(() => lastSmsCode(`+88${phone}`)).toBeDefined()
  await code.fill(HTTP_MODE ? (lastSmsCode(`+88${phone}`) ?? '') : '123456')
  await page.getByRole('button', { name: 'Continue' }).click()
}

export async function signUp(page: Page, person: Person, role: string): Promise<void> {
  await page.goto('/signup')
  await page.getByLabel('Full name').fill('Nadia Islam')
  await page.getByLabel('Email').fill(person.email)
  await page.getByLabel('Mobile number').fill(person.phone)
  await page.getByLabel('School').fill('Shyamoli Model School')
  await page.getByLabel('I am a').selectOption({ label: role })
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Create account' }).click()
  await enterCode(page, person.phone)
  await expect(page).toHaveURL(/\/onboarding$/)
}

export async function onboard(page: Page): Promise<void> {
  const next = page.getByRole('button', { name: 'Next' })
  await page.getByLabel('School name').fill('Shyamoli Model School')
  await next.click()
  await page.getByLabel('Number of students').fill('3')
  await page.getByRole('button', { name: 'Add class' }).click()
  await page.getByLabel(/consent form/).fill('Head Teacher')
  await expectNoSeriousA11yIssues(page)
  await next.click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('link', { name: 'Go to my lab now' }).click()
}
