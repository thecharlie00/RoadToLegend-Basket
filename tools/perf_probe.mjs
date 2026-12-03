// Sonda de rendimiento: tiempo de acciones típicas, guardado y tareas largas en reposo por pantalla (360 px).
import { launchBrowser, pathToFileURL } from './browser-env.mjs';
import { resolve } from 'node:path';
import { newCareer, tab, click } from './smoke-helpers.mjs';
const b = await launchBrowser(); const ctx = await b.newContext({ viewport: { width: 360, height: 800 } }); const page = await ctx.newPage();
await page.addInitScript(() => { try { localStorage.setItem('caa.tutorialDone', '1'); } catch (_) {} globalThis.__lt = []; try { new PerformanceObserver(l => { for (const e of l.getEntries()) globalThis.__lt.push([performance.now(), e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (_) {} });
await page.goto(pathToFileURL(resolve('dist/index.html')).href); await page.waitForFunction(() => globalThis.CAA_APP);
const out = {};
let t0 = Date.now(); await newCareer(page, { seed: 'perf' }); out.newCareer = Date.now() - t0;
const idle = async (name, ms = 2500) => { await page.waitForTimeout(300); const r = await page.evaluate(ms => new Promise(res => { const a = performance.now(); setTimeout(() => { const L = globalThis.__lt.filter(x => x[0] > a); res({ n: L.length, sum: Math.round(L.reduce((s, x) => s + x[1], 0)), max: Math.round(Math.max(0, ...L.map(x => x[1]))) }); }, ms); }), ms); out['idle:' + name] = r; };
await idle('home');
for (let i = 0; i < 3; i++) { const a = Date.now(); const btn = page.locator('[data-action="career-week"], [data-action="career-play"]').first(); if (!(await btn.count())) break; await btn.click(); await page.waitForFunction(() => !CAA_APP.state.busy, null, { timeout: 60000 }); out['week' + i] = Date.now() - a; const ev = page.locator('[data-action="life-event"]').first(); if (await ev.count()) { await ev.click(); await page.waitForFunction(() => !CAA_APP.state.busy); } }
for (const tb of ['life', 'league', 'more', 'gear', 'offcourt']) { const a = Date.now(); await tab(page, tb); out['tab:' + tb] = Date.now() - a; await idle(tb); }
out.persist = await page.evaluate(async () => { const a = performance.now(); await CAA_APP.persistCareer(); return Math.round(performance.now() - a); });
out.stateBytes = await page.evaluate(() => JSON.stringify(CAA_APP.state.career.state).length);
console.log(JSON.stringify(out, null, 1));
await b.close();
