import type { Page } from '@playwright/test'

/** Pictures of the pages exactly as the browser prints them. */
export async function photographPrintedSheets(page: Page): Promise<Buffer[]> {
  const window = page.viewportSize()
  await page.setViewportSize({ width: 900, height: 1200 }) // wide enough for a whole page
  await page.emulateMedia({ media: 'print' })
  const sheets = page.locator('.print-root .sheet-paper')
  const photos: Buffer[] = []
  for (const sheet of await sheets.all()) photos.push(await sheet.screenshot())
  await page.emulateMedia({ media: 'screen' })
  if (window) await page.setViewportSize(window)
  return photos
}

export const asFiles = (photos: Buffer[]) =>
  photos.map((buffer, i) => ({ name: `sheet-${i + 1}.png`, mimeType: 'image/png', buffer }))
