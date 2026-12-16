/** Fails when the first page load needs too much JavaScript. Usage: check-budget.mjs BUILD_FOLDER */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const MAX_KB = 250
const folder = process.argv[2] ?? 'dist'
const html = readFileSync(join(folder, 'index.html'), 'utf8')
const files = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1])
const kb = files.reduce((sum, f) => sum + gzipSync(readFileSync(join(folder, f))).length / 1024, 0)

console.log(
  `Initial JavaScript: ${kb.toFixed(0)} KB gzipped in ${files.length} files (max ${MAX_KB})`,
)
if (files.length === 0) throw new Error('No scripts found in index.html')
if (kb > MAX_KB) throw new Error('Too much JavaScript before the first page shows.')
// Charts are big and only some pages have them: they must stay out of the first load.
if (files.some((f) => f.includes('charts')))
  throw new Error('The chart library loads on every page.')
