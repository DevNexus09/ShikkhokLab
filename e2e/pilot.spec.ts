import { expect, test } from '@playwright/test'
import { HTTP_MODE } from '../playwright.config'
import { expectNoSeriousA11yIssues } from './a11y'
import { expectNoHorizontalScroll, signInAs, trackConsoleErrors } from './session'

// A 1x1 picture: enough to be opened, shown and sent.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

test('a teacher sends a note with a picture they have seen', async ({ page }) => {
  await signInAs(page, 'teacher')
  const errors = trackConsoleErrors(page)
  await page.goto('/app')
  await page.getByRole('button', { name: 'Send feedback' }).click()
  const send = page.getByRole('button', { name: 'Send', exact: true })
  await expect(send).toBeDisabled()

  await page.getByLabel('What happened?').fill('The chart is hard to read.')
  await page
    .getByLabel('Screenshot (optional)')
    .setInputFiles({ name: 'screen.png', mimeType: 'image/png', buffer: PNG })
  await expect(page.getByAltText('The picture that will be sent')).toBeVisible()
  await expectNoHorizontalScroll(page)
  await expectNoSeriousA11yIssues(page)
  await send.click()

  await expect(page.getByText('Thank you. We have your note.')).toBeVisible()
  await expect(send).toBeHidden()
  expect(errors).toEqual([])
})

test('a school agrees to quality checks, and takes it back', async ({ page }, { project }) => {
  test.skip(HTTP_MODE && project.name === 'mobile', 'both sizes would change the same school')
  await signInAs(page, 'principal')
  await page.goto('/app/settings')
  await page.getByLabel('Who signed the quality-check consent form?').fill('Md. Kamrul Hasan')
  await page.getByRole('button', { name: 'Agree for our school' }).click()
  await expect(page.getByText('Agreed by Md. Kamrul Hasan.')).toBeVisible()

  await page.getByRole('button', { name: 'Withdraw', exact: true }).click()
  await expect(page.getByText('This cannot be undone')).toBeVisible()
  await expectNoSeriousA11yIssues(page)
  await page.getByRole('button', { name: 'Withdraw and delete' }).click()

  await expect(page.getByRole('button', { name: 'Agree for our school' })).toBeVisible()
})

test('roll numbers replace names in the results', async ({ page }) => {
  test.skip(HTTP_MODE, 'other tests use this teacher: tests/integration/test_preferences.py')
  await signInAs(page, 'teacher')
  await page.goto('/app/check/t-7a-fractions')
  await expect(page.getByRole('tab', { name: 'By student' })).toBeVisible()
  expect(await page.locator('main').innerHTML()).toContain('Rina Akter')

  await page.goto('/app/settings')
  await page.getByRole('switch', { name: 'Show roll numbers instead of names' }).click()
  await page.evaluate(() => {
    window.history.pushState({}, '', '/app/check/t-7a-fractions')
    window.dispatchEvent(new PopStateEvent('popstate')) // a reload would reset the demo
  })

  await expect(page.getByRole('tab', { name: 'By student' })).toBeVisible()
  const results = await page.locator('main').innerHTML()
  expect(results).not.toContain('Rina Akter')
  expect(results).toContain('Roll 7')
})

test('an admin removes a colleague', async ({ page }) => {
  test.skip(HTTP_MODE, 'it would take the teacher from every other test: test_leaving.py')
  await signInAs(page, 'principal')
  await page.goto('/app/settings')
  await page.getByRole('button', { name: 'Remove Ashish Roy from the school' }).click()
  await page.getByLabel('Who takes over their classes?').selectOption({ index: 1 })
  await expectNoSeriousA11yIssues(page)
  await expectNoHorizontalScroll(page)
  await page.getByRole('button', { name: 'Remove from the school' }).click()
  await expect(page.getByText('Ashish Roy was removed')).toBeVisible()
  await expect(page.getByRole('button', { name: /Remove Ashish Roy/ })).toBeHidden()
})
