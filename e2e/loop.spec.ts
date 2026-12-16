import { expect, test, type Page } from '@playwright/test'
import { HTTP_MODE } from '../playwright.config'
import { expectNoSeriousA11yIssues } from './a11y'
import { newPerson, onboard, signUp } from './people'
import { expectNoHorizontalScroll, signInAs, trackConsoleErrors, waitForContent } from './session'
import { asFiles, photographPrintedSheets } from './sheets'

async function expectGoodPage(page: Page): Promise<void> {
  await waitForContent(page)
  await expectNoSeriousA11yIssues(page)
  await expectNoHorizontalScroll(page)
}

test('in the demo, a pack is written and a re-check ends at before and after', async ({ page }) => {
  test.skip(HTTP_MODE, 'the real loop is tested below')
  const errors = trackConsoleErrors(page)
  await signInAs(page, 'teacher')
  await page.goto('/app/reteach/t-7a-decimals')
  await page.getByRole('button', { name: 'Write the pack' }).click()
  await expect(page.getByRole('heading', { name: /^Reteach pack: 7A/ })).toBeVisible()
  await expectGoodPage(page)

  await page.goto('/app/check/t-7a-decimals')
  await page.getByRole('link', { name: 'Re-check' }).click()
  await page.getByRole('button', { name: 'Upload results' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Re-check' })).toBeVisible()
  await page.getByRole('button', { name: /Use sample batch/ }).click()
  await page.getByRole('button', { name: 'Read sheets' }).click()

  await expect(page).toHaveURL(/\/app\/prove\/t-7a-fractions$/, { timeout: 15_000 })
  expect(errors).toEqual([])
})

test('check, reteach, practise, share, review, re-check and prove, on real data', async ({
  page,
  browser,
}) => {
  test.skip(!HTTP_MODE, 'needs the real API')
  test.setTimeout(180_000)
  const errors = trackConsoleErrors(page)
  const mentor = newPerson()
  const other = await browser.newContext({ viewport: page.viewportSize() })
  const theirs = await other.newPage()

  await test.step('a teacher and their mentor join', async () => {
    await signUp(page, newPerson(), 'Working teacher')
    await onboard(page)
    await page.goto('/app/settings')
    await page.getByLabel('Their mobile number').fill(mentor.phone)
    await page.getByLabel('Their role').selectOption({ label: 'Mentor' })
    await page.getByRole('button', { name: 'Send invitation' }).click()
    await expect(page.getByText(`+88${mentor.phone}`)).toBeVisible()
    await signUp(theirs, mentor, 'Mentor')
    await theirs.getByRole('button', { name: 'Join Shyamoli Model School' }).click()
    await theirs.getByRole('link', { name: 'Go to my lab now' }).click()
    await page.reload()
    await page.getByLabel('Mentor for Nadia Islam').selectOption({ label: 'Nadia Islam' })
    await expect(page.getByText('Mentor updated for Nadia Islam')).toBeVisible()
  })

  async function printAndRead(): Promise<void> {
    await expect(page.getByText('A4 preview of the first copy')).toBeVisible()
    const photos = await photographPrintedSheets(page)
    await page.getByRole('button', { name: 'Next: upload photos' }).click()
    await page.getByTestId('photos').setInputFiles(asFiles(photos))
    await expect(page.getByText('3 sheets ready')).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: 'Read sheets' }).click()
  }

  let testId = ''
  await test.step('Check', async () => {
    await page.goto('/app/check/new')
    await page.getByRole('button', { name: 'Next: print sheet' }).click()
    await printAndRead()
    await expect(page).toHaveURL(/\/app\/check\/t-\w+$/, { timeout: 30_000 })
    testId = page.url().split('/').at(-1)!
  })

  await test.step('Reteach', async () => {
    await page.getByRole('link', { name: 'Reteach pack' }).click()
    await expectGoodPage(page)
    await page.getByRole('button', { name: 'Write the pack' }).click()
    await expect(page.getByRole('heading', { name: /^Reteach pack: 7A/ })).toBeVisible({
      timeout: 30_000,
    })
    await expectGoodPage(page)
    await page.getByRole('button', { name: 'Edit plan' }).click()
    await page.getByLabel('Step title').first().fill('My own warm up')
    await page.getByRole('button', { name: 'Done editing' }).click()
    await expect(page.getByText('Plan saved')).toBeVisible()
    await page.reload()
    await page.getByRole('tab', { name: 'Lesson plan' }).click()
    await expect(page.getByRole('heading', { name: 'My own warm up' })).toBeVisible()
  })

  await test.step('Practise and share', async () => {
    await page.goto(`/app/practise?fromTest=${testId}`)
    await page.getByRole('radio', { name: 'Text' }).check({ force: true })
    await page.getByRole('button', { name: 'Enter classroom' }).click()
    await page.getByLabel('Say something to the class').fill('সাব্বির, রুটিটা দেখো।')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByRole('article', { name: /^Sabbir/ })).not.toContainText('Listening', {
      timeout: 15_000,
    })
    await page.getByRole('button', { name: /^End/ }).click()
    await page.getByRole('button', { name: 'End and get feedback' }).click()
    await page.getByRole('button', { name: 'Share with mentor' }).click({ timeout: 40_000 })
    const dialog = page.getByRole('dialog', { name: 'Share with your mentor' })
    await dialog.getByLabel(/Note for your mentor/).fill('Was I too quick?')
    await expectNoSeriousA11yIssues(page)
    await dialog.getByRole('button', { name: 'Share' }).click()
    await expect(page.getByText('Shared with mentor')).toBeVisible()
  })

  await test.step('Mentor review', async () => {
    await theirs.goto('/app/mentor')
    await expect(theirs.getByText('Was I too quick?')).toBeVisible()
    await theirs.getByRole('main').getByRole('link', { name: 'Nadia Islam' }).click()
    await expect(theirs.getByText(/Coach score/)).toBeVisible()
    const openSheet = theirs.getByRole('button', { name: 'Score this session' })
    if (theirs.viewportSize()!.width < 1024) await openSheet.click()
    const fours = theirs.getByRole('radio', { name: /^4/ })
    await expect(fours).toHaveCount(5)
    for (const four of await fours.all()) await four.locator('xpath=..').click() // its label
    await theirs.getByRole('button', { name: 'Submit review' }).click()
    await expect(theirs.getByText('Review sent')).toBeVisible()
  })

  await test.step('Re-check and prove', async () => {
    await page.goto(`/app/prove?test=${testId}`)
    const dialog = page.getByRole('dialog', { name: 'Create a re-check' })
    await dialog.getByRole('button', { name: 'Next' }).click()
    await dialog.getByRole('button', { name: 'Create and print' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Re-check' })).toBeVisible()
    await printAndRead()
    await expect(page).toHaveURL(new RegExp(`/app/prove/${testId}$`), { timeout: 30_000 })
    await expect(page.getByText('3 students')).toBeVisible()
    await expectGoodPage(page)
  })

  await test.step('Home, notices and Sathi know about it', async () => {
    await page.goto('/app')
    await expect(page.getByRole('link', { name: /Prove.*Results in/s })).toBeVisible()
    await expectGoodPage(page)
    if (page.viewportSize()!.width >= 768) {
      await page.getByRole('button', { name: /^Notifications/ }).click()
      const notice = page.getByRole('button', { name: /reviewed your practice session/ })
      await notice.click()
      await expect(notice).toHaveCount(0)
      await page.keyboard.press('Escape')
    }
    await page.getByRole('button', { name: 'Shikkhok Sathi' }).first().click()
    const chat = page.getByRole('dialog', { name: 'Shikkhok Sathi' })
    await chat.getByRole('button', { name: 'What went wrong most in my last test?' }).click()
    await expect(chat.getByText(/Here is what I looked up/)).toBeVisible({ timeout: 15_000 })
    await expect(chat.getByRole('link', { name: /Class tests/ })).toBeVisible()
    await expectNoSeriousA11yIssues(page)
  })

  await other.close()
  expect(errors).toEqual([])
})
