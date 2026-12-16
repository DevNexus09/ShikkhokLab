import { expect, test, type Page } from '@playwright/test'
import { HTTP_MODE } from '../playwright.config'
import { expectNoSeriousA11yIssues } from './a11y'
import { expectNoHorizontalScroll, signInAs, trackConsoleErrors } from './session'

// A made-up microphone that beeps. Permission is still asked for, and refused unless a test grants it.
test.use({ launchOptions: { args: ['--use-fake-device-for-media-stream'] } })

async function enterClassroom(page: Page, mode: 'Text' | 'Voice'): Promise<void> {
  await signInAs(page, 'teacher')
  await page.goto('/app/practise?fromTest=t-7a-fractions')
  await page.getByRole('radio', { name: mode }).check({ force: true })
  await page.getByRole('button', { name: 'Enter classroom' }).click()
}

async function say(page: Page, text: string): Promise<void> {
  await page.getByLabel('Say something to the class').fill(text)
  await page.getByRole('button', { name: 'Send', exact: true }).click()
}

const transcript = (page: Page) => page.getByRole('list', { name: 'Lesson transcript' })

async function openTranscript(page: Page): Promise<void> {
  await expect(page.getByLabel('Say something to the class')).toBeVisible()
  const button = page.getByRole('button', { name: /^Transcript \(/ }).first()
  if (await button.isVisible()) await button.click()
}

test('a typed lesson ends on the feedback page with marks', async ({ page }) => {
  const errors = trackConsoleErrors(page)
  await enterClassroom(page, 'Text')

  await say(page, 'সাব্বির, রুটিটা দেখো।')
  const sabbir = page.getByRole('article', { name: /^Sabbir/ })
  await expect(sabbir).toContainText('wavering', { timeout: 15_000 })
  await expectNoHorizontalScroll(page)
  await expectNoSeriousA11yIssues(page)

  await page.getByRole('button', { name: /^End/ }).click()
  await page.getByRole('button', { name: 'End and get feedback' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Coach feedback' })).toBeVisible({
    timeout: 30_000,
  })
  await expect(page.getByText('Checking for understanding').first()).toBeVisible()
  expect(errors).toEqual([])
})

test('a reload goes on with the same lesson', async ({ page }) => {
  test.skip(!HTTP_MODE, 'the offline demo keeps nothing')
  await enterClassroom(page, 'Text')
  await say(page, 'রাফি, তুমি বলো।')
  const rafi = page.getByRole('article', { name: /^Rafi/ })
  await expect(rafi).not.toContainText('Listening', { timeout: 15_000 })

  await page.reload()

  await openTranscript(page)
  await expect(transcript(page).last()).toContainText('রাফি, তুমি বলো।')
})

test.describe('with the microphone', () => {
  test.skip(!HTTP_MODE, 'the offline demo never opens the microphone')

  test('a spoken line reaches the class', async ({ page, context }) => {
    await context.grantPermissions(['microphone'])
    await enterClassroom(page, 'Voice')
    await expect(page.getByText(/Google turns your voice into text/)).toBeVisible()
    await expectNoSeriousA11yIssues(page)
    await page.getByRole('button', { name: 'Use the microphone' }).click()

    await page.getByRole('button', { name: 'Speak' }).click()
    await expect(page.getByText('আজ আমরা')).toBeVisible() // what is heard so far
    await page.getByRole('button', { name: 'Stop and send' }).click()

    await openTranscript(page)
    await expect(transcript(page).last()).toContainText('কোনটা বড়?', { timeout: 15_000 })
  })

  test('a refused microphone offers typing instead', async ({ page }) => {
    await enterClassroom(page, 'Voice')
    await page.getByRole('button', { name: 'Use the microphone' }).click()
    await expect(page.getByRole('alert')).toContainText('We cannot use the microphone')

    await page.getByRole('button', { name: 'Type instead' }).click()

    await expect(page.getByLabel('Say something to the class')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Speak' })).toHaveCount(0)
  })
})
