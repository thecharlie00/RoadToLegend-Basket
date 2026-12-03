// Auditoría de interfaz: recorre cada pantalla en modo jugador y entrenador a 360 px, mide la carga
// visual (tarjetas, botones, altura, textos pequeños, objetivos táctiles) y pulsa cada botón anotando
// errores. Uso: node tools/ui_audit.mjs [carpeta de salida]. No forma parte de la batería; sirve para revisar.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { launchBrowser, pathToFileURL } from './browser-env.mjs';
import { enterGame, openFolds, newCareer } from './smoke-helpers.mjs';

const out = resolve(process.argv[2] || 'data/qa/audit');
mkdirSync(out, { recursive: true });
const url = pathToFileURL(resolve('dist/index.html')).href;
const TABS = ['career', 'life', 'talents', 'gear', 'league', 'movements', 'more', 'editor', 'market', 'club', 'shop', 'look', 'national', 'moments', 'history', 'guide', 'world', 'save', 'settings', 'jugada'];
const SKIP = /^(boot-|career-delete|save-delete|save-import|save-export|career-export|career-import|sim-season|store-update|rate-|pgs-|ads-|reset|settings-reset|confirm-|coach-replay|toggle-audio|audio-test|lab-|match-)/;
const browser = await launchBrowser();
const report = { date: new Date().toISOString(), modes: {} };

async function goTab(page, name) {
  await page.evaluate(n => { const s = CAA_APP.state; s.jmPanel = null; s.practice = null; if (s.screen !== 'game') s.screen = 'game'; s.tab = n; }, name);
  // Un clic en una pestaña real para que la app vuelva a pintar.
  const real = page.locator(`[data-tab="${name}"]`).first();
  if (await real.count() && await real.isVisible().catch(() => false)) await real.click().catch(() => {});
  else await page.locator('#tab-more, [data-tab="more"]').first().click().catch(() => {}).then(() => page.locator(`[data-tab="${name}"]`).first().click().catch(() => {}));
  await openFolds(page);
  return page.evaluate(() => CAA_APP.state.tab);
}
async function metrics(page) {
  return page.evaluate(() => {
    const main = document.querySelector('main') || document.body, W = innerWidth;
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const buttons = [...main.querySelectorAll('button, [role=button], a[href], select, input')].filter(vis);
    const small = [...main.querySelectorAll('*')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && vis(e) && parseFloat(getComputedStyle(e).fontSize) < 11.5).length;
    const tiny = buttons.filter(b => { const r = b.getBoundingClientRect(); return r.height < 32 || r.width < 32; }).map(b => (b.dataset.action || b.dataset.tab || b.textContent.trim()).slice(0, 30));
    const wide = [...main.querySelectorAll('*')].filter(e => vis(e) && e.getBoundingClientRect().right > W + 1).map(e => e.className || e.tagName).slice(0, 5);
    return { height: Math.round(main.scrollHeight), cards: main.querySelectorAll('.card').length, details: main.querySelectorAll('details').length, buttons: buttons.length, headings: main.querySelectorAll('h2,h3,h4').length, smallText: small, tinyTargets: tiny.slice(0, 12), tinyCount: tiny.length, overflow: document.documentElement.scrollWidth > W + 1, wide, words: (main.innerText || '').split(/\s+/).length };
  });
}
const MODES = process.argv[3] ? [process.argv[3]] : ['player', 'coach'];
for (const mode of MODES) {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push({ where: page.__where || '', message: e.message }));
  page.on('console', m => { if (m.type() === 'error') errs.push({ where: page.__where || '', message: m.text() }); });
  await page.addInitScript(() => { try { localStorage.setItem('caa.tutorialDone', '1'); } catch (_) {} });
  await page.goto(url); await page.waitForFunction(() => globalThis.CAA_APP);
  await newCareer(page, { mode, seed: 'audit-' + mode });
  for (let i = 0; i < 4; i++) { await page.evaluate(() => CAA_APP.state.tab = 'career'); await page.locator('[data-tab="career"]').first().click().catch(() => {}); const b = page.locator('[data-action="career-play"]').first(); if (await b.count()) { await b.click(); await page.waitForFunction(() => !CAA_APP.state.busy, null, { timeout: 30000 }).catch(() => {}); } const ev = page.locator('[data-action="life-event"]').first(); if (await ev.count()) { await ev.click().catch(() => {}); await page.waitForFunction(() => !CAA_APP.state.busy).catch(() => {}); } }
  const res = report.modes[mode] = { tabs: {}, failures: [], errors: errs };
  for (const name of TABS) {
    const at = await goTab(page, name);
    if (at !== name) { res.tabs[name] = { missing: true }; continue; }
    page.__where = name;
    const m = await metrics(page);
    res.tabs[name] = m;
    await page.screenshot({ path: `${out}/${mode}-${name}.png`, fullPage: true }).catch(() => {});
    // Barrido de botones de la pantalla.
    const targets = await page.evaluate(skip => [...document.querySelectorAll('main [data-action]')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && !b.disabled && !new RegExp(skip).test(b.dataset.action); }).map(b => ({ action: b.dataset.action, sel: '[data-action="' + b.dataset.action + '"]' + Object.entries(b.dataset).filter(([k]) => k !== 'action').map(([k, v]) => `[data-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${String(v).replace(/"/g, '\\"')}"]`).join('') })), SKIP.source);
    const seen = new Set();
    if (process.env.NOSWEEP) targets.length = 0;
    for (const tg of targets) {
      if (seen.has(tg.sel) || seen.size > 25) continue; seen.add(tg.sel);
      if (!(await page.locator(tg.sel).first().isVisible().catch(() => false))) await goTab(page, name);
      const el = page.locator(tg.sel).first();
      if (!(await el.count()) || !(await el.isVisible().catch(() => false))) continue;
      const before = errs.length;
      page.__where = name + ' → ' + tg.sel;
      await el.click({ timeout: 4000 }).catch(e => res.failures.push({ tab: name, sel: tg.sel, why: 'click: ' + e.message.split('\n')[0] }));
      await page.waitForFunction(() => !CAA_APP.state.busy, null, { timeout: 15000 }).catch(() => res.failures.push({ tab: name, sel: tg.sel, why: 'stuck busy' }));
      const msg = await page.evaluate(() => CAA_APP.state.messageError ? CAA_APP.state.message : null);
      if (msg) { res.failures.push({ tab: name, sel: tg.sel, why: 'error: ' + msg }); await page.evaluate(() => { CAA_APP.state.message = ''; CAA_APP.state.messageError = false; }); }
      if (errs.length > before) res.failures.push({ tab: name, sel: tg.sel, why: 'js: ' + errs.slice(before).map(e => e.message).join(' | ') });
      // Salir de cualquier pantalla a la que haya llevado el botón.
      await page.keyboard.press('Escape').catch(() => {});
      const scr = await page.evaluate(() => CAA_APP.state.screen);
      if (scr !== 'game') { await page.reload(); await page.waitForFunction(() => globalThis.CAA_APP); await enterGame(page); }
    }
  }
  await context.close();
}
await browser.close();
writeFileSync(`${out}/audit-${MODES.join('-')}.json`, JSON.stringify(report, null, 2));
for (const [mode, r] of Object.entries(report.modes)) {
  console.log('== ' + mode);
  for (const [k, m] of Object.entries(r.tabs)) console.log(k.padEnd(10), m.missing ? 'missing' : `h=${m.height} cards=${m.cards} det=${m.details} btn=${m.buttons} words=${m.words} small=${m.smallText} tiny=${m.tinyCount}${m.overflow ? ' OVERFLOW ' + m.wide.join(',') : ''}`);
  for (const f of r.failures) console.log('  FAIL', f.tab, f.sel, f.why);
  for (const e of r.errors.slice(0, 20)) console.log('  ERR', e.where, e.message.slice(0, 160));
}
