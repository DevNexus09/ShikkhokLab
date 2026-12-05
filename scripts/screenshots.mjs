// Responsive audit: screenshots every route at 4 widths into ./screenshots and flags
// horizontal overflow, small tap targets and small text (mobile only).
// Usage: npm run build && npm run screenshots
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const PORT = 4173
const BASE = `http://localhost:${PORT}`
const WIDTHS = [375, 768, 1024, 1440]
const ROUTES = [
  '/',
  '/login',
  '/onboarding',
  '/app',
  '/app/find',
  '/app/find/new',
  '/app/find/t-7a-fractions',
  '/app/practise',
  '/app/practise/session/new',
  '/app/practise/feedback/ps-03',
  '/app/practise/feedback/s-new',
  '/app/reteach/t-7a-fractions',
  '/app/prove',
  '/app/prove/t-7a-fractions',
  '/app/bank',
  '/app/bank/FR-01',
  '/app/dashboard',
  '/app/mentor',
  '/app/mentor/review/ps-02',
  '/app/principal',
  '/app/settings',
  '/app/find?demoError=1',
  '/no-such-page',
]

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
  stdio: 'ignore',
})
await new Promise((r) => setTimeout(r, 1500))

const browser = await chromium.launch()
await mkdir('screenshots', { recursive: true })
const problems = []

try {
  for (const width of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    for (const route of ROUTES) {
      await page.goto(BASE + route, { waitUntil: 'networkidle' })
      await page.waitForTimeout(1200) // mock API delay is 300 to 900 ms
      const name = route.replace(/[/?=]+/g, '_').replace(/^_|_$/g, '') || 'landing'
      await page.screenshot({ path: `screenshots/${name}@${width}.png`, fullPage: true })

      const r = await page.evaluate((mobile) => {
        const out = {
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          poking: [],
          small: [],
          tiny: [],
        }
        // html/body use overflow-x: clip, which hides overflow from scrollWidth; so also find
        // elements that stick out of the viewport and are not inside their own scroll/clip box.
        const clipped = (el) => {
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement)
            if (getComputedStyle(p).overflowX !== 'visible') return true
          return false
        }
        for (const el of document.querySelectorAll('body *')) {
          const b = el.getBoundingClientRect()
          if (
            b.width &&
            b.right > window.innerWidth + 1 &&
            !clipped(el) &&
            getComputedStyle(el).position !== 'fixed'
          )
            out.poking.push(
              `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} +${Math.round(b.right - window.innerWidth)}px`,
            )
        }
        if (!mobile) return out
        const visible = (el) => {
          const b = el.getBoundingClientRect()
          return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden'
        }
        const label = (el) =>
          `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}"`
        // Inline links inside running text are exempt (WCAG 2.5.8).
        for (const el of document.querySelectorAll(
          'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab]',
        )) {
          if (!visible(el) || el.closest('p, li > span, .sr-only') || el.matches('[role=switch]'))
            continue
          if (el.matches('input[type=checkbox], input[type=radio]') && el.closest('label')) continue
          const b = el.getBoundingClientRect()
          if (b.width < 44 || b.height < 44)
            out.small.push(`${label(el)} ${Math.round(b.width)}x${Math.round(b.height)}`)
        }
        for (const el of document.querySelectorAll('body *')) {
          if (el.closest('svg, .recharts-wrapper, [aria-hidden=true], .sr-only')) continue
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
          if (own && visible(el) && parseFloat(getComputedStyle(el).fontSize) < 14)
            out.tiny.push(label(el))
        }
        return out
      }, width === 375)

      if (r.overflow > 0) problems.push(`${route} @${width}: horizontal overflow ${r.overflow}px`)
      for (const s of r.poking.slice(0, 5))
        problems.push(`${route} @${width}: overflow element ${s}`)
      for (const s of r.small) problems.push(`${route} @${width}: small target ${s}`)
      for (const s of r.tiny) problems.push(`${route} @${width}: text under 14px ${s}`)
    }
    await page.close()
  }
} finally {
  await browser.close()
  server.kill()
}

console.log(problems.length ? problems.join('\n') : 'No problems found.')
console.log(`\n${ROUTES.length * WIDTHS.length} screenshots in ./screenshots`)
process.exitCode = problems.some((p) => p.includes('overflow')) ? 1 : 0
