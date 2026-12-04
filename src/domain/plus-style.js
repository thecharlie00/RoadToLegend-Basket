(function (root) {
  'use strict';
  // Carrera+ · Bloque 8: Personalización y estética (ideas 76–85 del informe 44). Ya existían el aspecto (piel, pelo,
  // barba, celebración), el vestidor con equipamiento visible y la repetición del partido. Aquí: celebraciones
  // combinadas, tatuajes y peinados de época que se desbloquean, camisetas retro coleccionables, la pista de casa
  // (minijuegos), cromos de tu carrera, temas de la interfaz, cámara del directo, jugada de la semana y modo cine.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const Gear = CAA.Gear || (typeof require === 'function' ? require('./gear.js') : null);
  const TATTOOS = { star: { gp: 50 }, band: { gp: 120 }, sleeve: { seasons: 5 } };
  const ERA_HAIR = { mullet: { seasons: 2 }, flattop: { seasons: 4 }, jheri: { seasons: 6 }, retroafro: { fame: 50 } };
  const COURTS = ['classic', 'night', 'blue', 'street'];
  const THEMES = ['classic', 'night', 'retro'];
  const CAMS = ['broadcast', 'baseline', 'high'];
  const RARITY = { season: 'c', record: 'r', allstar: 'r', title: 'e', mvp: 'l', euro: 'e', heir: 'r' };
  const done = (state, req) => { const c = Plus.life(state).counters || {}, p = state.player, gp = p && p.career && p.career.totals ? p.career.totals.gp || 0 : 0; return (!req.gp || gp >= req.gp) && (!req.seasons || (state.history || []).length >= req.seasons) && (!req.fame || (Plus.life(state).fame || 0) >= req.fame); };
  function card(S, state, k, v) { S.cards.push(Object.assign({ k, r: RARITY[k] || 'c', y: state.year }, v || {})); if (S.cards.length > 60) S.cards.shift(); }

  Plus.register({
    id: 'style',
    ensure(S) {
      if (!Array.isArray(S.combo)) S.combo = [];
      if (!TATTOOS[S.tattoo]) S.tattoo = null;
      for (const k of ['jerseys', 'cards', 'potw', 'finals']) if (!Array.isArray(S[k])) S[k] = [];
      if (!COURTS.includes(S.court)) S.court = 'classic';
      if (!THEMES.includes(S.theme)) S.theme = 'classic';
      if (!CAMS.includes(S.cam)) S.cam = 'broadcast';
      if (!S.seen || typeof S.seen !== 'object') S.seen = {};
    },
    game(S, state, ctx) {
      const e = ctx.entry, mine = ctx.mine; if (!e) return;
      // Camiseta retro: ganar a un club real puede darte su camiseta clásica (uno de cada ocho).
      if (e.won && !S.jerseys.some(j => j.club === e.opp) && Plus.rng(state, 'retro').float() < 0.125) { S.jerseys.push({ club: e.opp, y: state.year }); Plus.news(state, 'style.retro', { club: e.opp }); }
      // Jugada de la semana: tu mejor acción del partido (mate, triple, tapón o robo).
      if (mine && state.player) {
        const pid = state.player.id, evs = mine.events || [];
        const late = x => (x.period || 1) >= 4 ? 1 : 0;
        const plays = evs.filter(x => x.player === pid && ((x.type === 'shot' && x.made) || x.type === 'block')).map(x => ({ x, k: x.type === 'block' ? 'block' : x.points === 3 ? 'three' : x.zone === 'restricted' && (x.p || 0) < 0.55 ? 'dunk' : null })).filter(o => o.k);
        const best = plays.sort((a, b) => (late(b.x) - late(a.x)) || ((a.x.p || 1) - (b.x.p || 1)))[0];
        if (best) { S.potw.push({ k: best.k, q: best.x.period || 1, opp: e.opp, y: e.y, w: e.w }); if (S.potw.length > 8) S.potw.shift(); }
      }
      if (state.player && (e.pts || 0) >= 30 && !S.seen['pts30-' + state.year]) { S.seen['pts30-' + state.year] = 1; card(S, state, 'record', { n: e.pts, opp: e.opp }); }
    },
    season(S, state) {
      const c = Plus.life(state).counters || {}, y = state.year - 1;
      card(S, state, 'season', { n: y });
      for (const [ck, k] of [['titles', 'title'], ['mvps', 'mvp'], ['allStarWins', 'allstar'], ['euros', 'euro']]) { const now = c[ck] || 0; if (now > (S.seen[ck] || 0)) card(S, state, k, { n: y }); S.seen[ck] = now; }
      // Modo cine: si ganaste la final, se guarda la repetición (la última, para no engordar el guardado).
      const lm = state.lastMatch;
      if ((c.titles || 0) > (S.seen.finalTitles || 0) && lm && lm.events && lm.events.length < 1200) { S.finals.push({ y, replay: JSON.parse(JSON.stringify(lm)) }); while (S.finals.length > 1) S.finals.shift(); /* solo la última: cada repetición pesa ~160 KB en el guardado */ }
      S.seen.finalTitles = c.titles || 0;
    },
    event(S, state, name) { if (name === 'heir') card(S, state, 'heir', { n: state.year }); },
    ops: {
      combo(S, state, c) { const L = Gear.LOOK.celebration; const a = (c.ids || []).filter(x => L.includes(x)).slice(0, 2); if (c.ids && c.ids.length && a.length !== 2) throw new Error('pick two celebrations'); S.combo = a; },
      tattoo(S, state, c) { if (c.id === 'none') { S.tattoo = null; return; } const T = TATTOOS[c.id]; if (!T) throw new Error('unknown tattoo'); if (!done(state, T)) throw new Error('tattoo locked'); S.tattoo = c.id; },
      hair(S, state, c) {
        const H = ERA_HAIR[c.id]; if (!H) throw new Error('unknown hair'); if (!done(state, H)) throw new Error('hair locked');
        const life = Plus.life(state); if (!life.look) throw new Error('no look'); life.look.hair = c.id;
      },
      court(S, state, c) { if (!COURTS.includes(c.id)) throw new Error('unknown court'); S.court = c.id; },
      theme(S, state, c) { if (!THEMES.includes(c.id)) throw new Error('unknown theme'); S.theme = c.id; },
      cam(S, state, c) { if (!CAMS.includes(c.id)) throw new Error('unknown camera'); S.cam = c.id; },
      watch(S, state, c) { const f = S.finals[c.i | 0]; if (!f) throw new Error('unknown final'); state.lastMatch = JSON.parse(JSON.stringify(f.replay)); return { y: f.y }; }
    },
    view(S, state) {
      const cards = [], L = Gear.LOOK.celebration;
      cards.push({ k: 'style.combo', tr: { a: 'style.cel', b: 'style.cel' }, v: {}, s: S.combo.length === 2 ? 'style.comboOn' : 'style.comboOff', sv: { a: S.combo[0] || '', b: S.combo[1] || '' }, acts: [['point', 'flex'], ['shimmy', 'crown'], ['goggles', 'salute'], ['silence', 'heart'], ['archer', 'point']].map(([a, b]) => ({ op: 'style.combo', a: { ids: [a, b] }, k: 'style.comboAct', tr: { a: 'style.cel', b: 'style.cel' }, v: { a, b }, on: S.combo[0] === a && S.combo[1] === b })).concat(S.combo.length ? [{ op: 'style.combo', a: { ids: [] }, k: 'style.comboNone' }] : []) });
      if (state.player) {
        cards.push({ k: 'style.tattoo', v: {}, acts: Object.keys(TATTOOS).map(id => ({ op: 'style.tattoo', a: { id }, k: done(state, TATTOOS[id]) ? 'style.tat.' + id : 'style.locked', tr: { x: 'style.tat' }, v: { x: id, req: TATTOOS[id].gp || TATTOOS[id].seasons }, on: S.tattoo === id, dis: !done(state, TATTOOS[id]) })).concat(S.tattoo ? [{ op: 'style.tattoo', a: { id: 'none' }, k: 'style.tatNone' }] : []) });
        cards.push({ k: 'style.hair', v: {}, acts: Object.keys(ERA_HAIR).map(id => ({ op: 'style.hair', a: { id }, k: done(state, ERA_HAIR[id]) ? 'style.h.' + id : 'style.lockedH', tr: { x: 'style.h' }, v: { x: id }, dis: !done(state, ERA_HAIR[id]) })) });
      }
      cards.push({ k: 'style.jerseys', v: { n: S.jerseys.length }, list: S.jerseys.slice(-10).reverse().map(j => ({ k: 'style.jerseyRow', v: j })) });
      cards.push({ k: 'style.court', v: {}, acts: COURTS.map(id => ({ op: 'style.court', a: { id }, k: 'style.ct.' + id, on: S.court === id })) });
      const byR = r => S.cards.filter(x => x.r === r).length;
      cards.push({ k: 'style.cards', v: { n: S.cards.length, c: byR('c'), r: byR('r'), e: byR('e'), l: byR('l') }, list: S.cards.slice(-10).reverse().map(x => ({ k: 'style.card.' + x.k, tr: { r: 'style.rar' }, v: x })) });
      cards.push({ k: 'style.theme', v: {}, acts: THEMES.map(id => ({ op: 'style.theme', a: { id }, k: 'style.th.' + id, on: S.theme === id })) });
      cards.push({ k: 'style.cam', v: {}, acts: CAMS.map(id => ({ op: 'style.cam', a: { id }, k: 'style.cm.' + id, on: S.cam === id })) });
      if (S.potw.length) cards.push({ k: 'style.potw', v: {}, list: S.potw.slice().reverse().map(x => ({ k: 'style.play.' + x.k, v: x })) });
      cards.push({ k: 'style.cinema', v: { n: S.finals.length }, acts: S.finals.map((f, i) => ({ op: 'style.watch', a: { i }, k: 'style.watchGo', v: { y: f.y } })) });
      return cards;
    }
  });
  CAA.PlusStyle = { TATTOOS, ERA_HAIR, COURTS, THEMES, CAMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusStyle;
})(typeof globalThis !== 'undefined' ? globalThis : this);
