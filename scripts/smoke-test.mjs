import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'http://localhost:8200'
const SHOTS = 'C:\\Users\\mikus\\AppData\\Local\\Temp\\claude\\c--Users-mikus-OneDrive-Dokumente-Agentic-Workflow\\2e9a83e2-aa63-43ad-b8ca-9a820cc62f9b\\scratchpad\\paideia-shots'
fs.mkdirSync(SHOTS, { recursive: true })

const issues = []
function logIssue(page, kind, msg) { issues.push({ page, kind, msg }); console.log(`  ! [${page}] ${kind}: ${msg}`) }

let n = 0
async function shot(page, name) {
  n++
  await page.screenshot({ path: path.join(SHOTS, `${String(n).padStart(2, '0')}-${name}.png`), fullPage: true }).catch((e) => logIssue(name, 'screenshot-fail', String(e)))
}

async function withConsole(page, label) {
  page.on('console', (m) => { if (m.type() === 'error') logIssue(label, 'console.error', m.text().slice(0, 300)) })
  page.on('pageerror', (e) => logIssue(label, 'pageerror', String(e).slice(0, 300)))
}

async function main() {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })

  for (const vp of [{ name: 'desktop', w: 1440, h: 900 }, { name: 'mobile', w: 390, h: 844 }]) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, permissions: ['microphone'] })
    const page = await ctx.newPage()
    await withConsole(page, `public-${vp.name}`)
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(2500)
    await shot(page, `landing-${vp.name}`)

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 2))
    await page.waitForTimeout(600)
    await shot(page, `landing-mid-${vp.name}`)

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(300)
    await shot(page, `landing-footer-${vp.name}`)
    await ctx.close()
  }

  // ── Auth flow: register -> logged-in state ──
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ['microphone'] })
  const page = await ctx.newPage()
  await withConsole(page, 'auth')
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.click('#accountBtn')
  await page.waitForTimeout(400)
  await shot(page, 'auth-login-tab')

  await page.click('.auth-tab[data-tab="signup"]')
  await page.waitForTimeout(200)
  await shot(page, 'auth-signup-tab')
  const email = `paideia-audit-${Date.now()}@example.com`
  await page.fill('#authName', 'Audit Bot')
  await page.fill('#authEmail', email)
  await page.fill('#authPassword', 'testpassword123')
  await page.click('#authSubmit')
  await page.waitForTimeout(2000)
  await shot(page, 'auth-after-signup')
  const msg = await page.locator('#authMsg').textContent().catch(() => '')
  const loggedIn = await page.locator('#authLoggedIn').isVisible().catch(() => false)
  console.log('Signup result — message:', msg, '| logged in overlay visible:', loggedIn)
  const tokenStored = await page.evaluate(() => localStorage.getItem('paideia_token'))
  if (tokenStored) console.log('✓ Session token stored after signup')
  else logIssue('auth', 'error', 'Kein paideia_token nach Signup in localStorage — Auth-Backend evtl. nicht erreichbar')

  // ── Voice overlay open/close, fallback text works? ──
  await page.click('.vo-close, body').catch(() => {})
  await page.keyboard.press('Escape').catch(() => {})
  await page.waitForTimeout(200)
  await page.click('text=Jetzt mit Amara sprechen').catch(() => {})
  await page.waitForTimeout(1500)
  await shot(page, 'voice-overlay-open')
  const fallbackVisible = await page.locator('#voFallback').isVisible().catch(() => false)
  console.log('Voice overlay: text-fallback visible (no STT in headless Chromium):', fallbackVisible)
  if (fallbackVisible) {
    await page.fill('#voInput', 'Erklär mir Photosynthese.')
    await page.click('text=Senden')
    await page.waitForTimeout(3000)
    await shot(page, 'voice-overlay-after-message')
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)

  // ── Community Wall: nur lesend testen (GET + UI-Zustand) — bewusst KEIN
  // echtes Erstellen/Liken hier, das würde bei jedem Testlauf dauerhaft
  // sichtbaren Test-Content in die öffentliche Wall schreiben. Der
  // Schreib-Pfad wurde einmalig manuell gegen die echte Instanz verifiziert
  // (siehe PR-Historie) — hier reicht ein Lesbarkeits-/Regressions-Check.
  await page.click('text=Stimmen').catch(() => {})
  await page.waitForTimeout(1200)
  await shot(page, 'community-wall-logged-in') // Test-Account ist zu diesem Zeitpunkt eingeloggt (siehe Signup oben)
  const reviewsApiOk = await page.evaluate(async (url) => {
    try { const r = await fetch(url); const d = await r.json(); return d.ok === true && Array.isArray(d.reviews); }
    catch { return false; }
  }, 'https://n8n.halovisionai.cloud/webhook/paideia-reviews')
  if (reviewsApiOk) console.log('✓ Reviews-API antwortet mit gültiger Liste')
  else logIssue('community', 'error', 'GET paideia-reviews lieferte keine gültige { ok:true, reviews:[] } Antwort')
  const composerUnlocked = await page.locator('#reviewForm').isVisible().catch(() => false)
  if (!composerUnlocked) logIssue('community', 'error', 'Composer sollte im eingeloggten Zustand entsperrt sein (#reviewForm nicht sichtbar)')

  await ctx.close()
  await browser.close()

  fs.writeFileSync(path.join(SHOTS, '..', 'paideia-audit-issues.json'), JSON.stringify(issues, null, 2))
  console.log(`\n=== DONE: ${issues.length} issues logged, ${n} screenshots ===`)
}

main().catch((e) => { console.error(e); process.exit(1) })
