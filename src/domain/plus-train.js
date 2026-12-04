(function (root) {
  'use strict';
  // Carrera+ · Bloque 3: Entrenamiento y progreso (ideas 26–35 del informe 44). Ya existían el entrenamiento semanal
  // (botón Entrenar con foco), la práctica, los minijuegos, la carga/fatiga y el declive por edad. Aquí se añade la
  // rutina que lo rodea: plan por bloques, campus, forma, dieta y sueño, compañero, vídeo, segunda juventud,
  // cambio de posición, medallas de rol y récords personales. Todo progreso respeta el potencial.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const Player = CAA.Player || (typeof require === 'function' ? require('./player.js') : null);
  const { clamp } = Plus;
  // Planes semanales: atributos que trabaja, carga que suma y forma que da o quita.
  const PLANS = {
    balanced: { attrs: ['tiroMedia', 'pase', 'defExterior', 'resistencia'], load: 0, form: 0 },
    shooting: { attrs: ['tiroCerca', 'tiroMedia', 'tiroTriple', 'tiroLibre'], load: 3, form: -1 },
    physical: { attrs: ['velocidad', 'aceleracion', 'salto', 'fuerza'], load: 8, form: -3 },
    tactical: { attrs: ['lectura', 'vision', 'defExterior', 'defInterior'], load: 1, form: 0 },
    recovery: { attrs: [], load: -12, form: 6 }
  };
  const CAMPS = { shoot: ['tiroTriple', 'tiroMedia'], big: ['poste', 'rebOf'], guard: ['manejo', 'pase'], athletic: ['salto', 'velocidad'] };
  const CAMP_COST = 3000;
  const DIETS = { normal: 0, athlete: 150 }, SLEEPS = ['normal', 'strict'];
  const POS = ['PG', 'SG', 'SF', 'PF', 'C'];
  const BADGES = { stopper: ['robo', 'defExterior'], sixth: ['clutch'], sniper: ['tiroTriple'], glass: ['rebDef', 'rebOf'], floor: ['pase', 'vision'], iron: ['resistencia', 'durabilidad'] };
  const WEAK = { three: 'tiroTriple', finishing: 'bandeja', boards: 'rebDef', playmaking: 'pase', freeThrows: 'tiroLibre' };
  const PB_KEYS = ['pts', 'reb', 'ast', 'stl', 'blk', 'tpm'];

  // Crecer poco a poco: acumula fracciones y sube un punto entero, sin pasar del potencial.
  function grow(T, p, attr, amt) {
    if (!p || p.attrs[attr] == null) return false;
    T.acc[attr] = (T.acc[attr] || 0) + amt;
    if (T.acc[attr] < 1) return false;
    T.acc[attr] -= 1;
    if (p.attrs[attr] >= 99 || (p.potential && p.ovr >= p.potential)) return false;
    p.attrs[attr]++; p.ovr = Player.ovr(p.attrs, p.pos);
    return true;
  }
  function perGame(p, k) { const st = p && p.stats; return st && st.gp ? (st[k] || 0) / st.gp : 0; }
  function badgesFor(state, T) {
    const p = state.player, st = p && p.stats; if (!st || !st.gp || st.gp < 8) return [];
    const out = [], g = st.gp;
    if (((st.stl || 0) + (st.blk || 0)) / g >= 2.2) out.push('stopper');
    if ((st.min || 0) / g < 24 && (st.pts || 0) / g >= 10) out.push('sixth');
    const s3 = T && T.s3 && T.s3.y === state.year ? T.s3 : { m: 0, a: 0 };
    if (s3.a / g >= 3 && s3.m / Math.max(1, s3.a) >= 0.4) out.push('sniper');
    if ((st.reb || 0) / g >= 8) out.push('glass');
    if ((st.ast || 0) / g >= 6) out.push('floor');
    const sched = state.season && state.season.schedule ? state.season.round : 0;
    if (sched >= 10 && g >= sched * 0.95) out.push('iron');
    return out.slice(0, 3);
  }
  function care(T) { return clamp(40 + (T.diet === 'athlete' ? 25 : 0) + (T.sleep === 'strict' ? 20 : 0) + Math.min(15, T.restWeeks * 1.5), 0, 100); }

  Plus.register({
    id: 'train',
    ensure(T) {
      if (!PLANS[T.plan]) T.plan = 'balanced';
      if (!T.acc || typeof T.acc !== 'object') T.acc = {};
      if (!Number.isFinite(T.form)) T.form = 60;
      if (!DIETS.hasOwnProperty(T.diet)) T.diet = 'normal';
      if (!SLEEPS.includes(T.sleep)) T.sleep = 'normal';
      if (!T.chem || typeof T.chem !== 'object') T.chem = {};
      if (!T.pb || typeof T.pb !== 'object') T.pb = {};
      for (const k of ['restWeeks', 'campYear', 'partnerWeek', 'posYear', 'posWeeks', 'videoWeeks']) if (!Number.isFinite(T[k])) T[k] = k === 'campYear' || k === 'posYear' || k === 'partnerWeek' ? -1 : 0;
      if (!Array.isArray(T.badges)) T.badges = [];
      if (!T.video || typeof T.video !== 'object') T.video = null;
      T.youth = !!T.youth;
    },
    week(T, state, ctx) {
      const p = state.player, act = (ctx.act && ctx.act.type) || 'play', plan = PLANS[T.plan];
      // Forma: sube con descanso y plan suave; baja con carga, partidos y planes duros. Picos ≥ 80, baches < 30.
      T.form = clamp(T.form + plan.form + (act === 'rest' ? 6 : act === 'train' ? -3 : -1) + (T.sleep === 'strict' ? 1 : 0) + (T.diet === 'athlete' ? 1 : 0), 0, 100);
      T.restWeeks = act === 'rest' || T.plan === 'recovery' ? T.restWeeks + 1 : Math.max(0, T.restWeeks - 0.25);
      const life = Plus.life(state);
      if (T.diet === 'athlete') { if ((life.cash || 0) >= DIETS.athlete) life.cash -= DIETS.athlete; else T.diet = 'normal'; }
      if (T.sleep === 'strict' && state.week % 4 === 0 && p) Plus.effects(state, { morale: -1 });
      if (!p) return;
      p.load = clamp((p.load || 0) + plan.load, 0, 100);
      for (const a of plan.attrs) grow(T, p, a, 0.18);
      // Vídeo: el plan de corrección dura 3 semanas.
      if (T.video && T.video.plan && T.videoWeeks > 0) { grow(T, p, WEAK[T.video.weak], 0.35); T.videoWeeks--; if (!T.videoWeeks) T.video = null; }
      if (T.posWeeks > 0) T.posWeeks--;
      // Segunda juventud: a partir de los 30, con el cuerpo cuidado.
      if (!T.youth && p.age >= 30 && care(T) >= 70) { T.youth = true; Plus.news(state, 'train.youth', {}); }
      if (T.youth && care(T) < 55) T.youth = false;
      T.badges = badgesFor(state, T);
    },
    game(T, state, ctx) {
      const e = ctx.entry; if (!e || e.dnp || !state.player) return;
      if (!T.s3 || T.s3.y !== state.year) T.s3 = { y: state.year, m: 0, a: 0 };
      T.s3.m += e.tpm || 0; T.s3.a += e.tpa || 0;
      // Récords personales en un partido.
      for (const k of PB_KEYS) { const v = e[k] || 0; if (v > 0 && v > ((T.pb[k] && T.pb[k].v) || 0)) { const first = !T.pb[k]; T.pb[k] = { v, opp: e.opp, y: e.y, w: e.w }; if (!first && v >= 5) Plus.news(state, 'train.pb', { stat: k, n: v, opp: e.opp }); } }
      // Análisis de vídeo: una debilidad del partido, con plan de corrección si lo aceptas.
      if (!T.video || !T.video.plan) {
        let weak = null;
        if ((e.tpa || 0) >= 4 && (e.tpm || 0) / e.tpa < 0.25) weak = 'three';
        else if ((e.fga || 0) >= 8 && (e.fgm || 0) / e.fga < 0.35) weak = 'finishing';
        else if (['PF', 'C'].includes(String(state.player.pos).split('/')[0]) && (e.reb || 0) < 4 && (e.min || 0) >= 20) weak = 'boards';
        else if (['PG'].includes(String(state.player.pos).split('/')[0]) && (e.ast || 0) < 3 && (e.min || 0) >= 20) weak = 'playmaking';
        if (weak) T.video = { weak, opp: e.opp, plan: false };
      }
    },
    mods(T, state) {
      const pl = {}, tm = {}, add = (o, a, v) => { o[a] = (o[a] || 0) + v; };
      const target = state.player ? pl : tm;
      if (T.form >= 80) { add(target, 'velocidad', 1); add(target, 'resistencia', 1); } else if (T.form < 30) { add(target, 'velocidad', -1); add(target, 'resistencia', -1); }
      if (!state.player) { for (const a of (PLANS[T.plan].attrs || []).slice(0, 2)) add(tm, a, 1); return { team: tm }; }
      if (T.diet === 'athlete') add(pl, 'durabilidad', 1);
      if (T.sleep === 'strict') add(pl, 'resistencia', 1);
      if (T.youth) { add(pl, 'velocidad', 1); add(pl, 'resistencia', 1); }
      if (T.posWeeks > 0) add(pl, 'lectura', -1);
      for (const b of T.badges) for (const a of BADGES[b] || []) add(pl, a, 1);
      const chems = Object.values(T.chem); if (chems.length && chems.reduce((s, v) => s + v, 0) / chems.length >= 60) add(tm, 'pase', 1);
      return { player: pl, team: tm };
    },
    ops: {
      plan(T, s, c) { if (!PLANS[c.id]) throw new Error('unknown plan'); T.plan = c.id; },
      diet(T, s, c) { if (!DIETS.hasOwnProperty(c.id)) throw new Error('unknown diet'); T.diet = c.id; },
      sleep(T, s, c) { if (!SLEEPS.includes(c.id)) throw new Error('unknown sleep plan'); T.sleep = c.id; },
      campus(T, state, c) {
        const p = state.player; if (!p) throw new Error('only for players');
        if (!CAMPS[c.id]) throw new Error('unknown campus');
        if (state.week > 2) throw new Error('campus only in the summer');
        if (T.campYear === state.year) throw new Error('campus already done this summer');
        const life = Plus.life(state); if ((life.cash || 0) < CAMP_COST) throw new Error('not enough cash');
        life.cash -= CAMP_COST; T.campYear = state.year;
        const up = []; for (const a of CAMPS[c.id]) if (p.attrs[a] < 99) { p.attrs[a]++; up.push(a); }
        p.ovr = Player.ovr(p.attrs, p.pos); life.xp = (life.xp || 0) + 40;
        return { up };
      },
      partner(T, state, c) {
        const p = state.player, club = Plus.club(state); if (!p || !club) throw new Error('only for players');
        if (T.partnerWeek === state.year * 100 + state.week) throw new Error('already trained with a teammate this week');
        const mate = club.roster.find(x => x.id === c.id && x.id !== p.id); if (!mate) throw new Error('unknown teammate');
        T.partnerWeek = state.year * 100 + state.week;
        T.chem[mate.id] = clamp((T.chem[mate.id] || 30) + 12, 0, 100);
        const ids = Object.keys(T.chem); if (ids.length > 6) delete T.chem[ids[0]];
        grow(T, p, 'lectura', 0.3);
        return { chem: T.chem[mate.id] };
      },
      video(T, state) { if (!T.video) throw new Error('no video to review'); T.video.plan = true; T.videoWeeks = 3; },
      position(T, state, c) {
        const p = state.player; if (!p) throw new Error('only for players');
        if (!POS.includes(c.pos)) throw new Error('unknown position');
        if (T.posYear >= 0 && state.year - T.posYear < 2) throw new Error('position changed recently');
        if (String(p.pos).split('/')[0] === c.pos) throw new Error('already in that position');
        p.pos = c.pos; p.ovr = Player.ovr(p.attrs, p.pos); T.posYear = state.year; T.posWeeks = 8;
        Plus.news(state, 'train.position', { pos: c.pos });
        return { pos: c.pos, ovr: p.ovr };
      }
    },
    view(T, state) {
      const p = state.player, club = Plus.club(state), cards = [];
      const opt = (op, ids, cur, pre) => ids.map(id => ({ op, a: { id }, k: pre + id, on: cur === id }));
      cards.push({ k: 'train.plan', tr: { id: 'train.p' }, v: {}, sv: { id: T.plan }, s: 'train.planNow', acts: opt('train.plan', Object.keys(PLANS), T.plan, 'train.p.') });
      cards.push({ k: 'train.form', v: { n: Math.round(T.form) }, bar: { v: T.form, max: 100 }, rows: [{ k: T.form >= 80 ? 'train.peak' : T.form < 30 ? 'train.slump' : 'train.formOk', v: {} }] });
      if (!p) return cards;
      const summer = state.week <= 2, done = T.campYear === state.year;
      cards.push({ k: 'train.campus', v: { n: CAMP_COST }, s: done ? 'train.campDone' : summer ? null : 'train.campWait', acts: summer && !done ? Object.keys(CAMPS).map(id => ({ op: 'train.campus', a: { id }, k: 'train.camp.' + id, dis: (Plus.life(state).cash || 0) < CAMP_COST })) : [] });
      cards.push({ k: 'train.body', v: { n: care(T) }, bar: { v: care(T), max: 100 }, rows: [{ k: T.youth ? 'train.youthOn' : p.age >= 30 ? 'train.youthHint' : 'train.careHint', v: { age: p.age } }], acts: opt('train.diet', Object.keys(DIETS), T.diet, 'train.diet.').concat(opt('train.sleep', SLEEPS, T.sleep, 'train.sleep.')) });
      if (club) {
        const mates = club.roster.filter(x => x.id !== p.id).sort((a, b) => b.ovr - a.ovr).slice(0, 5);
        const usedNow = T.partnerWeek === state.year * 100 + state.week;
        cards.push({ k: 'train.partner', v: {}, s: usedNow ? 'train.partnerDone' : null, list: Object.entries(T.chem).map(([id, v]) => { const m = club.roster.find(x => x.id === id); return m ? { k: 'train.chemRow', v: { name: m.name, n: Math.round(v) } } : null; }).filter(Boolean), acts: usedNow ? [] : mates.map(m => ({ op: 'train.partner', a: { id: m.id }, k: 'train.with', v: { name: m.name } })) });
      }
      if (T.video) cards.push({ k: 'train.video', tr: { weak: 'train.weak' }, v: { weak: T.video.weak, opp: T.video.opp }, s: T.video.plan ? 'train.videoOn' : null, sv: { n: T.videoWeeks }, acts: T.video.plan ? [] : [{ op: 'train.video', a: {}, k: 'train.videoGo' }] });
      const canPos = !(T.posYear >= 0 && state.year - T.posYear < 2);
      cards.push({ k: 'train.pos', v: { pos: String(p.pos).split('/')[0] }, s: canPos ? null : 'train.posWait', acts: canPos ? POS.filter(x => x !== String(p.pos).split('/')[0]).map(x => ({ op: 'train.position', a: { pos: x }, k: 'train.toPos', v: { pos: x } })) : [] });
      cards.push({ k: 'train.badges', tr: { b: 'train.badge' }, v: { n: T.badges.length }, list: T.badges.map(b => ({ k: 'train.badgeRow', v: { b, a: BADGES[b].join(',') }, tr: { b: 'train.badge', a: 'attr' } })) });
      cards.push({ k: 'train.pbs', tr: { stat: 'train.stat' }, list: PB_KEYS.filter(k => T.pb[k]).map(k => ({ k: 'train.pbRow', v: { stat: k, n: T.pb[k].v, opp: T.pb[k].opp, y: T.pb[k].y } })) });
      return cards;
    }
  });
  CAA.PlusTrain = { PLANS, CAMPS, BADGES, WEAK, badgesFor, care };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusTrain;
})(typeof globalThis !== 'undefined' ? globalThis : this);
