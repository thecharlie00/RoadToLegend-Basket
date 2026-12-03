// Capturas rápidas de pantallas concretas a 360 px para revisar el diseño.
// Uso: node tools/ui_shots.mjs <carpeta> <modo player|coach> <pestaña> [pestaña…]
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { launchBrowser, pathToFileURL } from './browser-env.mjs';
import { newCareer, openFolds } from './smoke-helpers.mjs';

const [outDir, mode = 'player', ...tabs] = process.argv.slice(2);
const out = resolve(outDir || 'data/qa/shots'); mkdirSync(out, { recursive: true });
const browser = await launchBrowser();
const page = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.addInitScript(() => { try { localStorage.setItem('caa.tutorialDone', '1'); } catch (_) {} });
await page.goto(pathToFileURL(resolve('dist/index.html')).href); await page.waitForFunction(() => globalThis.CAA_APP);
await newCareer(page, { mode, seed: 'shots-' + mode });
for (let i = 0; i < 4; i++) { const b = page.locator('[data-action="career-play"]').first(); if (await b.count()) { await b.click(); await page.waitForFunction(() => !CAA_APP.state.busy, null, { timeout: 30000 }).catch(() => {}); } const ev = page.locator('[data-action="life-event"]').first(); if (await ev.count()) { await ev.click(); await page.waitForFunction(() => !CAA_APP.state.busy).catch(() => {}); } }
for (const tab of tabs) {
  // Como un usuario: pestaña principal y, si hace falta, la fila o el mosaico que lleva a la pantalla.
  const go = async sel => { const l = page.locator(sel).first(); if (await l.count() && await l.isVisible().catch(() => false)) { await l.click(); await page.waitForFunction(() => !CAA_APP.state.busy).catch(() => {}); return true; } return false; };
  if (!(await go(`#tab-${tab}`))) { if (!(await go(`[data-tab="${tab}"]`))) { await go('#tab-life'); if (!(await go(`[data-tab="${tab}"]`))) { await go('#tab-more'); await go(`[data-tab="${tab}"]`); } } }
  await page.waitForFunction(() => !CAA_APP.state.busy).catch(() => {});
  if (process.env.OPEN) await openFolds(page);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${mode}-${tab}.png`, fullPage: true });
  const h = await page.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.scrollWidth > innerWidth + 1, CAA_APP.state.tab]);
  console.log(mode, tab, 'height', h[0], h[1] ? 'OVERFLOW' : '', 'at', h[2]);
}
console.log(errs.length ? 'ERRORS\n' + errs.join('\n') : 'no errors');
await browser.close();
