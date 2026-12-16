import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { HTTP_MODE } from '../playwright.config'
import { expectNoSeriousA11yIssues } from './a11y'
import { PASSWORD, enterCode, newPerson, onboard, signUp } from './people'
import {
  expectNoHorizontalScroll,
  lastEmailToken,
  lastSmsCode,
  signInAs,
  trackConsoleErrors,
  waitForContent,
} from './session'

test('a teacher signs up, sets up a class, imports names and signs out', async ({ page }) => {
  const errors = trackConsoleErrors(page)
  const person = newPerson()

  await signUp(page, person, 'Working teacher')
  await onboard(page)
  await expect(page).toHaveURL(/\/app$/)
  await waitForContent(page)
  await expectNoHorizontalScroll(page)

  await page.goto('/app/check/new')
  await page.getByRole('button', { name: 'Next: print sheet' }).click()
  await expect(page.getByRole('button', { name: /^Print/ }).first()).toBeVisible()

  await page.goto('/app/settings')
  await page.getByRole('button', { name: 'Import names for Class 7 · Section A' }).click()
  await page.getByLabel('CSV file').setInputFiles({
    name: 'class.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('roll,name,name_bn\n1,Rina Akter,রিনা আক্তার\n2,Tomal Hossain,\n'),
  })
  await expect(page.getByText('2 rows look good')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save 2 students' })).toBeEnabled()
  await expectNoSeriousA11yIssues(page)
  await page.getByRole('button', { name: 'Save 2 students' }).click()
  await expect(page.getByText('2 students saved')).toBeVisible()
  expect(errors).toEqual([])

  await page.locator('#account').getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('a file with mistakes shows them and cannot be saved', async ({ page }) => {
  await signInAs(page, 'teacher')
  await page.goto('/app/settings')
  await page
    .getByRole('button', { name: /Import names for/ })
    .first()
    .click()

  await page.getByLabel('CSV file').setInputFiles({
    name: 'class.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('roll,name\n1,Rina\n2,\n'),
  })

  await expect(page.getByText('1 of 2 rows need fixing')).toBeVisible()
  await expect(page.getByText('Line 3: Name is missing.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled()
})

test('an admin can cancel an invitation', async ({ page }) => {
  const { phone } = newPerson()
  await signInAs(page, 'principal')
  await page.goto('/app/settings')
  await page.getByLabel('Their mobile number').fill(phone)
  await page.getByRole('button', { name: 'Send invitation' }).click()

  await page
    .getByRole('button', { name: new RegExp(`Cancel the invitation for .*${phone}`) })
    .click()

  await expect(page.getByText('Invitation cancelled')).toBeVisible()
  await expect(page.getByRole('button', { name: new RegExp(phone) })).toHaveCount(0)
})

test.describe('on the real API', () => {
  test.skip(!HTTP_MODE, 'the mock keeps nothing and lets everyone in')

  test('pages need sign-in, then open where the person was going', async ({ page }) => {
    const person = newPerson()
    await signUp(page, person, 'Working teacher')
    await onboard(page)
    await page.context().clearCookies()

    await page.goto('/app/bank')
    await expect(page).toHaveURL(/\/login$/)
    await page.getByLabel('Email').fill(person.email)
    await page.getByLabel('Password').fill('wrong-password')
    await page.getByRole('button', { name: 'Log in', exact: true }).click()
    await expect(page.getByRole('alert')).toHaveText('That email or password is not right.')
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Log in', exact: true }).click()

    await expect(page).toHaveURL(/\/app\/bank$/)
  })

  test('log in with a code by SMS', async ({ page }) => {
    const person = newPerson()
    await signUp(page, person, 'Mentor')
    const first = lastSmsCode(`+88${person.phone}`)
    await page.context().clearCookies()

    await page.goto('/login')
    await page.getByRole('button', { name: 'Log in with a code by SMS' }).click()
    await page.getByLabel('Mobile number').fill(person.phone)
    await page.getByRole('button', { name: 'Send me a code' }).click()
    await expect.poll(() => lastSmsCode(`+88${person.phone}`)).not.toBe(first)
    await enterCode(page, person.phone)

    await expect(page).toHaveURL(/\/onboarding$/)
  })

  test('settings are still there after a reload', async ({ page }) => {
    const person = newPerson()
    await signUp(page, person, 'Working teacher')
    await onboard(page)
    await page.goto('/app/settings')
    const byRoll = page.getByRole('switch', { name: 'Show roll numbers instead of names' })

    await page.getByLabel('Subject').fill('Science')
    await page.getByRole('button', { name: 'Save profile' }).click()
    await expect(page.getByText('Profile saved')).toBeVisible()
    const saved = page.waitForResponse('**/me/preferences')
    await byRoll.click()
    await saved
    await page.reload()
    await expect(page.getByText('so you can use it to set a new password')).toBeVisible()
    await page.goto(`/app/settings#verify=${lastEmailToken(person.email)}`)
    await expect(page.getByText('Email confirmed')).toBeVisible()

    await expect(page.getByLabel('Subject')).toHaveValue('Science')
    await expect(byRoll).toBeChecked()
  })

  test('an admin invites a mentor, who joins and is given a teacher', async ({ page, browser }) => {
    const errors = trackConsoleErrors(page)
    const mentor = newPerson()
    await signUp(page, newPerson(), 'Working teacher')
    await onboard(page)
    await page.goto('/app/settings')
    await page.getByLabel('Their mobile number').fill(mentor.phone)
    await page.getByLabel('Their role').selectOption({ label: 'Mentor' })
    await page.getByRole('button', { name: 'Send invitation' }).click()
    await expect(page.getByText(`+88${mentor.phone}`)).toBeVisible()
    await expectNoSeriousA11yIssues(page)

    const other = await browser.newContext()
    const theirs = await other.newPage()
    await signUp(theirs, mentor, 'Mentor')
    await expect(theirs.getByRole('heading', { name: 'You are invited' })).toBeVisible()
    await expectNoSeriousA11yIssues(theirs)
    await theirs.getByRole('button', { name: 'Join Shyamoli Model School' }).click()
    await theirs.getByRole('link', { name: 'Go to my lab now' }).click()
    await expect(theirs).toHaveURL(/\/app\/mentor$/)
    await other.close()

    await page.reload()
    await page.getByLabel('Mentor for Nadia Islam').selectOption({ label: 'Nadia Islam' })
    await expect(page.getByText('Mentor updated for Nadia Islam')).toBeVisible()
    await expectNoHorizontalScroll(page)
    expect(errors).toEqual([])
  })

  for (const [label, paths] of [
    ['Working teacher', ['/app', '/app/check', '/app/check/new', '/app/practise', '/app/prove']],
    ['New teacher / B.Ed student', ['/app', '/app/practise', '/app/dashboard', '/app/settings']],
    ['Mentor', ['/app/mentor', '/app/bank/FR-01', '/app/settings']],
    ['Principal', ['/app/principal', '/app/settings']],
  ] as const) {
    test(`a new school's pages work while empty: ${label}`, async ({ page }) => {
      const errors = trackConsoleErrors(page)
      await signUp(page, newPerson(), label)
      await onboard(page)

      for (const path of paths) {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
        await waitForContent(page)
        await expect(page.getByText('Could not load')).toHaveCount(0)
        await expectNoHorizontalScroll(page)
        await expectNoSeriousA11yIssues(page)
      }
      expect(errors).toEqual([])
    })
  }

  test('a principal never sees a student name on any page', async ({ page }) => {
    const seed = new URL('../backend/fixtures/seed/sections.json', import.meta.url)
    const sections = JSON.parse(readFileSync(seed, 'utf8')) as { students: { name: string }[] }[]
    const names = sections.flatMap((s) => s.students.map((st) => st.name))
    expect(names.length).toBeGreaterThan(50)
    await signInAs(page, 'principal')

    for (const path of [
      '/app',
      '/app/principal',
      '/app/settings',
      '/app/check',
      '/app/check/t-7a-fractions',
      '/app/prove/t-7a-fractions',
      '/app/reteach/t-7a-fractions',
      '/app/practise/feedback/ps-04',
      '/app/mentor',
      '/app/bank/FR-01',
    ]) {
      await page.goto(path)
      await expect(page.locator('#main')).toBeVisible()
      await page.waitForLoadState('networkidle')
      const html = await page.content()
      expect(
        names.filter((n) => html.includes(n)),
        path,
      ).toEqual([])
    }
  })
})
