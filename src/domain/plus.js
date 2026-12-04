(function (root) {
  'use strict';
  // Carrera+ (informe 44): el motor común de las 100 mejoras. Cada bloque (dinastías, partido, entrenamiento, club,
  // competiciones, vida, mascota, estética, ritmo y accesibilidad) se registra aquí con:
  //   ensure(P, state)          → su parte de state.plus (datos simples, serializables)
  //   week(P, state, ctx)       → paso de semana (ctx.act: lo que hiciste; ctx.won/entry: tu último partido)
  //   game(P, state, ctx)       → tras cada partido tuyo (ctx.entry de StatsBook, ctx.won, ctx.mine)
  //   season(P, state, ctx)     → cierre de temporada
  //   event(P, state, name, d)  → sucesos puntuales (relevo generacional, título, fichaje…)
  //   mods(P, state)            → { player: {atributo: +n}, team: {atributo: +n} } para el próximo partido
  //   ops: { nombre: fn }       → acciones del jugador (Career.plusOp)
  //   view(P, state)            → tarjetas para la interfaz (todas con claves de texto, sin cadenas fijas)
  // Todo es determinista (semilla de la partida), sin azar de pago ni dinero real, y funciona sin conexión.
  const CAA = root.CAA = root.CAA || {};
  const RNG = CAA.RNG || (typeof require === 'function' ? require('../core/rng.js') : null);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const BLOCKS = [];
  const MOD_CAP = 6; // tope por atributo de todo Carrera+ junto (como el equipamiento, rendimientos decrecientes)

  function register(block) { if (!BLOCKS.some(b => b.id === block.id)) BLOCKS.push(block); return block; }
  function ensure(state) {
    if (!state.plus || typeof state.plus !== 'object') state.plus = { v: 1 };
    const P = state.plus;
    for (const b of BLOCKS) { if (!P[b.id] || typeof P[b.id] !== 'object') P[b.id] = {}; if (b.ensure) b.ensure(P[b.id], state, P); }
    return P;
  }
  function rng(state, tag) { return RNG.create(state.seed + ':plus:' + state.year + ':' + state.week + ':' + tag); }
  function life(state) { return CAA.Content ? CAA.Content.ensureLife(state) : (state.life || (state.life = { counters: {}, cash: 0, fame: 0 })); }
  function club(state) { return state.season && state.season.clubsById ? state.season.clubsById[state.clubId] : null; }
  function news(state, k, v) { if (Array.isArray(state.inbox)) state.inbox.push({ type: 'plus', week: state.week, detail: Object.assign({ k }, v || {}) }); }
  function effects(state, fx) { if (CAA.Content && fx) CAA.Content.applyEffects(state, fx); }
  function each(fn) { for (const b of BLOCKS) { try { fn(b); } catch (e) { if (typeof process !== 'undefined' && process.env && process.env.PLUS_STRICT) throw e; } } }
  // Suma de modificadores con tope por atributo; se guardan en el jugador y en el club para el motor de partido.
  function applyMods(state) {
    const P = ensure(state), pl = {}, tm = {};
    each(b => { if (!b.mods) return; const m = b.mods(P[b.id], state, P) || {}; for (const [k, v] of Object.entries(m.player || {})) pl[k] = (pl[k] || 0) + v; for (const [k, v] of Object.entries(m.team || {})) tm[k] = (tm[k] || 0) + v; });
    const cap = o => { const r = {}; for (const [k, v] of Object.entries(o)) { const c = Math.round(clamp(v, -MOD_CAP, MOD_CAP)); if (c) r[k] = c; } return r; };
    if (state.player) state.player.plusAttrs = cap(pl);
    const c = club(state); if (c) c.plusTeam = cap(tm);
    return { player: cap(pl), team: cap(tm) };
  }
  function week(state, ctx) { const P = ensure(state); each(b => b.week && b.week(P[b.id], state, ctx || {}, P)); applyMods(state); }
  function game(state, ctx) { const P = ensure(state); each(b => b.game && b.game(P[b.id], state, ctx || {}, P)); }
  function season(state, ctx) { const P = ensure(state); each(b => b.season && b.season(P[b.id], state, ctx || {}, P)); }
  function event(state, name, data) { const P = ensure(state); each(b => b.event && b.event(P[b.id], state, name, data || {}, P)); applyMods(state); }
  function op(state, config = {}) {
    const P = ensure(state), [bid, name] = String(config.op || '').split('.');
    const b = BLOCKS.find(x => x.id === bid);
    if (!b || !b.ops || typeof b.ops[name] !== 'function') throw new Error('unknown plus op');
    const out = b.ops[name](P[bid], state, config, P);
    applyMods(state);
    return out == null ? { ok: true } : out;
  }
  function view(state) {
    const P = ensure(state), out = [];
    each(b => { if (b.view) { const cards = (b.view(P[b.id], state, P) || []).filter(Boolean); if (cards.length) out.push({ id: b.id, cards }); } });
    return { blocks: out, mods: { player: state.player ? state.player.plusAttrs || {} : {}, team: (club(state) || {}).plusTeam || {} } };
  }
  function validate(plus) { return plus == null || (typeof plus === 'object' && !Array.isArray(plus)); }
  CAA.Plus = { BLOCKS, MOD_CAP, register, ensure, rng, life, club, news, effects, clamp, applyMods, week, game, season, event, op, view, validate };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.Plus;
})(typeof globalThis !== 'undefined' ? globalThis : this);
