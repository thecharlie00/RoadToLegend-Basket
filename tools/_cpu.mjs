import { launchBrowser, pathToFileURL } from './browser-env.mjs';
import { resolve } from 'node:path';
import { newCareer, tab } from './smoke-helpers.mjs';
const b = await launchBrowser(); const ctx = await b.newContext({ viewport: { width: 360, height: 800 } }); const page = await ctx.newPage();
await page.addInitScript(() => { try { localStorage.setItem('caa.tutorialDone', '1'); } catch (_) {} });
await page.goto(pathToFileURL(resolve('dist/index.html')).href); await page.waitForFunction(() => globalThis.CAA_APP);
await newCareer(page, { seed: 'perf' });
const cdp = await ctx.newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
const steps = process.argv.slice(2);
await cdp.send('Profiler.start');
const t0 = Date.now();
for (const s of steps) { if (s.startsWith('#') || s.startsWith('[')) await page.locator(s).first().click(); else await tab(page, s); await page.waitForFunction(() => !CAA_APP.state.busy); }
await page.waitForTimeout(1500);
const { profile } = await cdp.send('Profiler.stop');
console.log('wall', Date.now() - t0);
const self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n]));
const dt = profile.timeDeltas; const counts = new Map();
profile.samples.forEach((id, i) => counts.set(id, (counts.get(id) || 0) + (dt[i] || 0)));
for (const [id, us] of counts) { const n = byId.get(id), f = n.callFrame, k = (f.functionName || '(anon)') + ' ' + f.url.split('/').pop().slice(0, 20) + ':' + f.lineNumber; self.set(k, (self.get(k) || 0) + us); }
console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => (v / 1000).toFixed(0).padStart(6) + ' ' + k).join('\n'));
await b.close();
