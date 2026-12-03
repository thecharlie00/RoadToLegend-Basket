// Ayudas compartidas por la batería del navegador y la auditoría de interfaz.
export async function click(page, action) { if (!(await page.locator(`[data-action="${action}"]`).first().isVisible().catch(() => false))) await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await page.locator(`[data-action="${action}"]`).click(); await page.waitForFunction(() => !CAA_APP.state.busy); }
export const screen = page => page.evaluate(() => CAA_APP.state.screen);
export async function enterGame(page) {
  if (await screen(page) === 'lang') await click(page, 'boot-lang"][data-locale="es');
  if (await screen(page) === 'menu') { if (await page.locator('[data-action="boot-continue"]').count()) await click(page, 'boot-continue'); else await page.locator('[data-action="boot-open"][data-target="more"]').click(); }
}
export async function tab(page, name) {
  await enterGame(page);
  // Como un usuario: la pestaña directa o, si no está a la vista, MÁS, YO o Ajustes (donde vive el laboratorio).
  for (const via of ['#tab-more', '#tab-life', '[data-tab="settings"]']) {
    if (await page.locator(`[data-tab="${name}"]`).count()) break;
    await page.locator(via).first().click().catch(() => {}); await page.waitForFunction(() => !CAA_APP.state.busy).catch(() => {});
    if (via === '#tab-life' && !(await page.locator(`[data-tab="${name}"]`).count())) { await page.locator('#tab-more').click(); await page.waitForFunction(() => !CAA_APP.state.busy).catch(() => {}); }
  }
  await page.locator(`[data-tab="${name}"]`).first().click();
  await openFolds(page);
}
// La interfaz pliega lo secundario: las pruebas abren los desplegables para llegar a los botones.
export async function openFolds(page) {
  await page.waitForFunction(() => !window.CAA_APP || !CAA_APP.state.busy).catch(() => {});
  await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
}
export async function reload(page) { await page.reload(); await page.waitForFunction(() => globalThis.CAA_APP); await enterGame(page); }
// Recorre portada → modos → asistente por pasos, como un usuario.
export async function newCareer(page, o = {}) {
  if (await screen(page) === 'lang') await click(page, 'boot-lang"][data-locale="es');
  if (await screen(page) === 'game') await page.locator('[data-action="boot-menu"]').first().click();
  await click(page, 'boot-new');
  // Eras y retos viven en «Más modos» para que la primera pantalla no agobie.
  const moreModes = page.locator('details.mode-more');
  if (await moreModes.count() && !(await moreModes.evaluate(d => d.open))) await moreModes.locator('summary').click();
  // Masculino o femenino se elige en la pantalla de modos.
  await page.locator(`[data-action="mode-gender"][data-gender="${o.gender || 'm'}"]`).click(); await page.waitForFunction(() => !CAA_APP.state.busy);
  await page.locator(`[data-action="boot-mode"][data-mode="${o.mode || 'player'}"]`).click(); await page.waitForFunction(() => !CAA_APP.state.busy);
  // Modo Épocas: menú propio (década, año exacto y tipo de carrera) antes del asistente.
  if (o.eraYear) {
    await page.locator('#era-decade').selectOption(String(Math.floor(o.eraYear / 10) * 10) + 's'); await page.waitForFunction(() => !CAA_APP.state.busy);
    await page.locator('#era-year').selectOption(String(o.eraYear)); await page.waitForFunction(() => !CAA_APP.state.busy);
    await page.locator('[data-action="era-start"]').click(); await page.waitForFunction(() => !CAA_APP.state.busy);
  }
  if (o.name) await page.locator('#career-name').fill(o.name);
  if (o.nationality) await page.locator('#career-nationality').selectOption(o.nationality);
  const set = async (field, value) => { await page.locator(`[data-action="wiz-set"][data-field="${field}"][data-value="${value}"]`).click(); await page.waitForFunction(() => !CAA_APP.state.busy && !CAA_APP.state.career.clubsLoading); };
  while (!(await page.locator('[data-action="career-create"]').count())) {
    if (o.archetype && await page.locator('[data-field="archetype"]').count()) {
      // Los perfiles dependen de la posición: si el arquetipo pedido no existe en el puesto actual,
      // el jugador tendría que cambiar de posición, así que hacemos lo mismo que haría él.
      const available = await page.evaluate(a => CAA.Player.profilesFor(CAA_APP.state.career.pos).some(p => p.archetype === a), o.archetype);
      if (!available) await set('pos', await page.evaluate(a => CAA.Player.POSITIONS.find(p => CAA.Player.profilesFor(p).some(x => x.archetype === a)), o.archetype));
      await set('archetype', o.archetype);
    }
    if (o.handedness && await page.locator('[data-field="handedness"]').count()) await set('handedness', o.handedness);
    await click(page, 'wiz-next');
  }
  if (o.route) await set('route', o.route);
  if (o.leagueId) { const lc = await page.evaluate(id => CAA.Season.LEAGUES[id].country, o.leagueId); if (await page.locator('#career-country').inputValue() !== lc) { await page.locator('#career-country').selectOption(lc); await page.waitForFunction(() => !CAA_APP.state.busy && !CAA_APP.state.career.clubsLoading); } await page.locator('#career-league').selectOption(o.leagueId); await page.waitForFunction(id => CAA_APP.state.career.clubsRoute === 'world:' + id && !CAA_APP.state.career.clubsLoading, o.leagueId); }
  await page.waitForFunction(() => CAA_APP.state.career.clubs.length > 0 && !CAA_APP.state.career.clubsLoading);
  if (o.clubId) await set('clubId', o.clubId);
  if (o.seed) { await page.locator('details summary').first().click(); await page.locator('#career-seed').fill(o.seed); }
  await click(page, 'career-create');
  if (await page.locator('[data-action="confirm-yes"]').count()) await click(page, 'confirm-yes');
  await page.waitForFunction(() => CAA_APP.state.screen === 'game' && CAA_APP.state.career.state && CAA_APP.state.saveState !== 'saving');
  // La Jugada Maestra tiene su propio escenario; en el resto se apaga para que «Simular» avance siempre.
  if (!o.jm) await page.evaluate(async () => { const c = CAA_APP.state.career; if (c.summary && c.summary.jm && c.summary.jm.on) { const btn = document.createElement('button'); btn.dataset.action = 'world-op'; btn.dataset.op = 'jm-toggle'; btn.hidden = true; document.getElementById('app').appendChild(btn); btn.click(); } });
  await page.waitForFunction(() => !CAA_APP.state.busy && !(CAA_APP.state.career.summary && CAA_APP.state.career.summary.jm && CAA_APP.state.career.summary.jm.on) || CAA_APP.state.career.summary.jm.on === undefined, null, { timeout: 15000 }).catch(() => {});
  // Sin almacenamiento el tutorial no puede recordarse como visto: se salta como haría el jugador.
  if (!o.keepTutorial && await page.locator('#coach').count()) await click(page, 'coach-skip');
}
