#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence directory}"
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"

# Use the browser provisioned by the preview worker; no browser is left running after capture.
/usr/bin/time -p node --input-type=module <<'NODE'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR
const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
let browser
let exitCode = 0
const transient = error => Object.assign(error, { exitCode: 75 })
try {
  let chromium, config
  try {
    ;({ chromium } = require('playwright'))
    config = await import('node:fs/promises').then(fs => fs.readFile(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8')).then(JSON.parse)
  } catch (error) {
    throw transient(error)
  }
  const parsedUrl = new URL(url)
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) throw new Error('CAPTURE_URL must use HTTP or HTTPS.')
  if (process.platform === 'linux') {
    const { readFile } = await import('node:fs/promises')
    process.env.DISPLAY ||= ':' + (await readFile(join(runtime, 'display'), 'utf8')).trim()
  }
  mkdirSync(output, { recursive: true })
  browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }).catch(error => { throw transient(error) })
  for (const [name, width, height] of [['desktop', 1280, 800], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } }).catch(error => { throw transient(error) })
    page.setDefaultTimeout(30000)
    const pageErrors = []
    page.on('pageerror', error => pageErrors.push(error.message))
    let response
    try {
      response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
    } catch (error) {
      await page.close().catch(() => {})
      throw transient(error)
    }
    if (!response?.ok()) {
      await page.close().catch(() => {})
      const status = response?.status()
      const isTemporary = !status || [408, 429, 500, 502, 503, 504].includes(status)
      throw Object.assign(new Error(`Preview navigation returned HTTP ${status ?? 'no response'}`), { exitCode: isTemporary ? 75 : 1 })
    }
    try {
      await page.locator('body').waitFor({ state: 'visible' })
      await page.waitForFunction(() => document.readyState !== 'loading' && document.body && document.body.innerText.trim().length + document.body.children.length > 0)
      await page.evaluate(() => document.fonts?.ready)
    } catch (error) {
      await page.close().catch(() => {})
      if (error.name === 'TimeoutError') throw new Error(`Rendered content did not become ready for ${name}: ${error.message}`)
      throw error
    }
    try {
      await page.screenshot({ path: join(output, `final-${name}.png`), fullPage: false, timeout: 30000 })
    } catch (error) {
      await page.close().catch(() => {})
      throw transient(error)
    }
    await page.close()
    if (pageErrors.length) throw new Error(`Page rendering error (${name}): ${pageErrors.join('; ')}`)
    console.log(`Saved ${name} screenshot (${width}x${height}) to ${join(output, `final-${name}.png`)}`)
  }
} catch (error) {
  console.error(error)
  exitCode = error.exitCode || 1
} finally {
  if (browser) {
    try { await browser.close() } catch (error) { console.error(error); exitCode ||= 75 }
  }
}
process.exitCode = exitCode
NODE
