import { expect, test, type Page } from '@playwright/test'
import { HTTP_MODE } from '../playwright.config'
import { expectNoSeriousA11yIssues } from './a11y'
import { newPerson, onboard, signUp } from './people'
import { asFiles, photographPrintedSheets } from './sheets'
import { expectNoHorizontalScroll, signInAs, trackConsoleErrors, waitForContent } from './session'

async function newCheck(page: Page): Promise<void> {
  await page.goto('/app/check/new')
  await page.getByRole('button', { name: 'Next: print sheet' }).click()
  await expect(page.getByText('A4 preview of the first copy')).toBeVisible()
}

test('the demo class goes from print to results with the sample batch', async ({ page }) => {
  test.skip(HTTP_MODE, 'the sample batch is only in the offline demo')
  const errors = trackConsoleErrors(page)
  await signInAs(page, 'teacher')
  await newCheck(page)
  await expectNoSeriousA11yIssues(page)
  await expectNoHorizontalScroll(page)

  await page.getByRole('button', { name: 'Next: upload photos' }).click()
  await page.getByRole('button', { name: /Use sample batch/ }).click()
  await expect(page.getByText('40 sheets ready')).toBeVisible()
  await page.getByRole('button', { name: 'Read sheets' }).click()

  await expect(page).toHaveURL(/\/app\/check\/t-7a-fractions$/, { timeout: 15_000 })
  await waitForContent(page)
  const before = await page.getByRole('button', { name: /Accept read 1/ }).count()
  await page
    .getByRole('button', { name: /Accept read 1/ })
    .first()
    .click()
  await expect(page.getByRole('button', { name: /Accept read 1/ })).toHaveCount(before - 1)
  expect(errors).toEqual([])
})

test('printed sheets, photographed, become results that can be corrected', async ({ page }) => {
  test.skip(!HTTP_MODE, 'needs the real reading pipeline')
  test.slow()
  const errors = trackConsoleErrors(page)
  await signUp(page, newPerson(), 'Working teacher')
  await onboard(page)
  await newCheck(page)
  await expectNoSeriousA11yIssues(page)

  // Three copies were printed. The third one's code gets covered, as by a thumb.
  const [first, second] = await photographPrintedSheets(page)
  await page.evaluate(() =>
    document
      .querySelectorAll('.print-root .sheet-paper:nth-child(3) > svg')
      .forEach((svg, i) => i === 4 && svg.remove()),
  )
  const third = (await photographPrintedSheets(page))[2]
  await page.getByRole('button', { name: 'Next: upload photos' }).click()
  await page.getByTestId('photos').setInputFiles(asFiles([first, second, third]))
  await expect(page.getByText('3 sheets ready')).toBeVisible({ timeout: 15_000 })
  await expectNoSeriousA11yIssues(page)
  await page.getByRole('button', { name: 'Read sheets' }).click()

  // Two are read; the third asks whose it is.
  await expect(page).toHaveURL(/\/app\/check\/t-\w+$/, { timeout: 20_000 })
  await expect(page.getByText('1 photo needs you')).toBeVisible()
  await expect(page.getByText('1 of 3 students have no sheet here yet.')).toBeVisible()
  await expectNoSeriousA11yIssues(page)
  await expectNoHorizontalScroll(page)
  await page.getByLabel('Whose sheet is photo 1?').selectOption({ label: '3. Roll 3' })
  await page.getByRole('button', { name: 'Read this sheet' }).click()
  await expect(page.getByText('3 sheets read')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('1 photo needs you')).toHaveCount(0)

  // One answer was unclear: its photo is shown, and the teacher settles it.
  const photo = page.getByAltText(/Photo of Roll 1's answer to question 3/)
  await expect(photo).toBeVisible()
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(100)
  await page.getByRole('button', { name: 'Type correct answer' }).click()
  await page.getByLabel('Correct answer').fill('১/৪')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('All answers checked.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('All answers checked.')).toBeVisible()
  expect(errors).toEqual([])

  await page.goto('/app')
  await expect(page.getByText('Here is what your last check found.')).toBeVisible()
})

test('photos added while offline are sent when the connection returns', async ({
  page,
  context,
}) => {
  test.skip(!HTTP_MODE, 'the demo sends nothing')
  await signUp(page, newPerson(), 'Working teacher')
  await onboard(page)
  await newCheck(page)
  const [first] = await photographPrintedSheets(page)
  await page.getByRole('button', { name: 'Next: upload photos' }).click()
  await waitForContent(page)

  await context.setOffline(true)
  await page.getByTestId('photos').setInputFiles(asFiles([first]))
  await expect(page.getByText(/sending 1/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Read sheets' })).toBeDisabled()
  await context.setOffline(false)

  await expect(page.getByText('1 sheet ready')).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Read sheets' })).toBeEnabled()
})
