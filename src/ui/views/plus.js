(function (root) {
  'use strict';
  // Carrera+ (informe 44): una pantalla para las 100 mejoras, agrupadas por bloques (dinastía, partido, entrenamiento…).
  // Cada bloque del motor (src/domain/plus-*.js) describe sus tarjetas con claves de texto y datos; aquí se pintan
  // todas igual: título, subtítulo, filas, barra de progreso, lista y acciones. Así cada idea nueva no necesita una
  // vista propia y la interfaz se mantiene coherente.
  // Vista de app.js: lo compartido (estado, traductor, otras vistas…) llega en `ui`.
  const CAA = root.CAA = root.CAA || {};
  CAA.UIViews = CAA.UIViews || {};
  CAA.UIViews.plus = function (ui) {
    const { esc, hasCareer, state, t } = ui;
    const ICON = { dyn: '🌳', match: '🏀', train: '💪', club: '🏟', comps: '🏆', life: '🏠', pet: '🐾', style: '🎨', meta: '📅', a11y: '♿' };
    // Traduce los valores enumerados de una tarjeta (rango, foco, gen, atributo…) antes de interpolar.
    function vars(v, tr) {
      const o = Object.assign({}, v || {});
      for (const [name, pre] of Object.entries(tr || {})) {
        if (o[name] == null || o[name] === '') continue;
        o[name] = pre === 'attr' ? String(o[name]).split(',').map(a => t('attr.' + a)).join(', ') : t('plus.' + pre + '.' + o[name]);
      }
      for (const [k, x] of Object.entries(o)) if (typeof x === 'number') o[k] = x.toLocaleString(CAA.I18N.getLocale());
      return o;
    }
    const has = k => !CAA.I18N.has || CAA.I18N.has(k);
    function card(c, bid) {
      const tr = c.tr || {}, v = vars(c.v, tr);
      const title = t('plus.' + c.k + '.t', v), sub = c.s ? t('plus.' + c.s, vars(c.sv, tr)) : has('plus.' + c.k + '.d') ? t('plus.' + c.k + '.d', v) : '';
      const rows = (c.rows || []).map(r => `<li>${esc(t('plus.' + r.k, vars(r.v, r.tr || tr)))}</li>`).join('');
      const bar = c.bar && c.bar.max > 0 ? `<span class="track plus-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${c.bar.max}" aria-valuenow="${Math.round(c.bar.v)}"><i style="width:${Math.max(0, Math.min(100, Math.round(c.bar.v / c.bar.max * 100)))}%"></i></span>` : '';
      const list = (c.list || []).map(r => `<li>${esc(t('plus.' + r.k, vars(r.v, r.tr || tr)))}</li>`).join('');
      const acts = (c.acts || []).map(a => a.ui ? `<button class="small-btn" data-action="${esc(a.ui)}">${esc(t('plus.' + a.k, vars(a.v, a.tr || tr)))}</button>` : `<button class="small-btn${a.on ? ' primary' : ''}" data-action="plus-op" data-op="${esc(a.op)}" data-args="${esc(JSON.stringify(a.a || {}))}" ${a.dis ? 'disabled' : ''} aria-pressed="${a.on ? 'true' : 'false'}">${esc(t('plus.' + a.k, vars(a.v, a.tr || tr)))}</button>`).join('');
      return `<section class="card plus-card${c.tone ? ' tone-' + c.tone : ''}" data-card="${esc(c.k)}"><h3>${esc(title)}</h3>${sub ? `<p class="muted small">${esc(sub)}</p>` : ''}${bar}${rows ? `<ul class="plus-rows">${rows}</ul>` : ''}${list ? `<ul class="news plus-list">${list}</ul>` : ''}${acts ? `<div class="plus-acts">${acts}</div>` : ''}</section>`;
    }
    function renderPlus() {
      if (!hasCareer()) return ui.renderHome();
      const P = state.career.summary.plus;
      if (!P || !P.blocks.length) return `<section class="card"><p class="muted">${t('plus.empty')}</p></section>`;
      const sel = P.blocks.some(b => b.id === state.plusBlock) ? state.plusBlock : P.blocks[0].id;
      const tabs = `<div class="pick-grid three plus-tabs" role="group" aria-label="${t('plus.title')}">${P.blocks.map(b => `<button class="pick" data-action="plus-block" data-block="${b.id}" aria-pressed="${b.id === sel}"><b>${ICON[b.id] || '•'} ${t('plus.block.' + b.id)}</b></button>`).join('')}</div>`;
      const mods = Object.entries(P.mods.player || {}).concat(Object.entries(P.mods.team || {}).map(([k, v]) => ['team:' + k, v]));
      const modLine = mods.length ? `<p class="small plus-mods">${t('plus.mods')} ${mods.map(([k, v]) => `<span class="chip">${esc(k.startsWith('team:') ? '👥 ' + t('attr.' + k.slice(5)) : t('attr.' + k))} ${v > 0 ? '+' : ''}${v}</span>`).join('')}</p>` : '';
      const block = P.blocks.find(b => b.id === sel);
      return `<section class="card plus-head"><h3>${t('plus.title')}</h3><p class="muted small">${t('plus.desc')}</p>${tabs}${modLine}</section>${block.cards.map(c => card(c, block.id)).join('')}`;
    }
    return { renderPlus };
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
