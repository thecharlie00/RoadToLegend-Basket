(function (root) {
  'use strict';
  // Carrera+ · Bloque 2: Partido (ideas 11–25 del informe 44). El motor de partido no cambia: lo que decides aquí llega
  // como modificadores del próximo partido (con el tope conjunto de Carrera+) y lo que pasa en el partido se lee
  // después (rachas, finales ajustados, prórrogas, duelos). El directo ya tenía tiempos muertos y faltas tácticas.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const SETPLAYS = { horns: ['poste', 'pase'], floppy: ['tiroTriple', 'tiroMedia'], elevator: ['tiroTriple', 'velocidad'], lob: ['mate', 'salto'] };
  const SCHEMES = { man: { defExterior: 1 }, zone23: { defInterior: 2, defExterior: -1 }, zone32: { defExterior: 1, defInterior: 1, rebDef: -1 }, press: { robo: 2, resistencia: -1 } };
  const STYLES = ['fast', 'slow', 'inside', 'three'];
  const COUNTER = { fast: 'man', slow: 'press', inside: 'zone23', three: 'zone32' };
  const TALKS = { motivate: { team: { liderazgo: 1, clutch: 1 } }, tactical: { team: { lectura: 2 } }, calm: { player: { tiroLibre: 1, clutch: 1 } } };
  const FOULS = ['safe', 'normal', 'aggressive'];
  const SPECIALS = ['tribute', 'farewell', 'charity'];
  function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function styleOf(club) { return club ? STYLES[hash(club.name || club.id) % STYLES.length] : null; }
  function gameAt(state, round) {
    const s = state.season; if (!s || !s.schedule || round < 0 || round >= s.schedule.length) return null;
    const g = (s.schedule[round].games || []).find(x => x.home === state.clubId || x.away === state.clubId);
    if (!g) return null;
    const home = g.home === state.clubId, opp = s.clubsById[home ? g.away : g.home];
    return { home, opp, round };
  }
  function next(state) { return state.season && !state.season.playoffs ? gameAt(state, state.season.round) : null; }
  function prev(state) { return state.season && !state.season.playoffs ? gameAt(state, state.season.round - 1) : null; }
  function derby(state, opp) {
    const me = Plus.club(state); if (!me || !opp) return false;
    const city = n => String(n || '').split(' ')[0].toLowerCase();
    if (city(me.name) && city(me.name) === city(opp.name)) return true;
    const top = (state.season.clubs || []).slice().sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 2).map(c => c.id);
    return top.includes(me.id) && top.includes(opp.id);
  }
  function atmosphere(state) {
    const s = state.season; if (!s) return 'normal';
    if (s.playoffs) return 'boiling';
    const n = next(state); if (!n) return 'normal';
    const late = s.round > s.schedule.length * 0.8, me = Plus.club(state);
    if (n.opp && derby(state, n.opp)) return n.home ? 'boiling' : 'hostile';
    if (late && me && s.clubs) { const tbl = s.clubs.slice().sort((a, b) => b.wins - a.wins); const idx = tbl.findIndex(c => c.id === me.id); if (idx > tbl.length * 0.6) return 'flat'; }
    return 'normal';
  }
  const congested = state => !!state.season && !state.season.playoffs && state.week % 6 === 5;
  function seasonAvg(state) { const st = state.player && state.player.stats; return st && st.gp ? st.pts / st.gp : 10; }
  function log(M, state, k, v) { M.log.push(Object.assign({ k, y: state.year, w: state.week }, v || {})); if (M.log.length > 10) M.log.shift(); }

  Plus.register({
    id: 'match',
    ensure(M) {
      if (!SETPLAYS[M.setplay]) M.setplay = null;
      if (!M.mastery || typeof M.mastery !== 'object') M.mastery = {};
      if (!SCHEMES[M.scheme]) M.scheme = 'man';
      if (!FOULS.includes(M.fouls)) M.fouls = 'normal';
      if (!TALKS[M.talk]) M.talk = null;
      if (!['accept', 'challenge'].includes(M.policy)) M.policy = 'accept';
      if (!M.streak || typeof M.streak !== 'object') M.streak = { hot: 0, cold: 0 };
      for (const k of ['thrillers', 'log']) if (!Array.isArray(M[k])) M[k] = [];
      if (!M.duels || typeof M.duels !== 'object') M.duels = {};
      M.dose = !!M.dose; M.mineOnly = !!M.mineOnly;
      if (!M.special || typeof M.special !== 'object') M.special = null;
      for (const k of ['ot', 'thrill']) if (!Number.isFinite(M[k])) M[k] = 0;
    },
    week(M, state, ctx) {
      // Partido especial: homenaje, despedida de una leyenda o benéfico (uno de cada ~16 semanas).
      if (!M.special && state.season && !state.season.playoffs && Plus.rng(state, 'special').float() < 0.06) { const k = SPECIALS[Plus.rng(state, 'specialk').int(0, 2)]; M.special = { k, w: state.week }; log(M, state, 'special', { s: k }); Plus.news(state, 'match.special', { s: k }); }
      // Semana apretada: dosificar resta en el partido pero ahorra carga; no hacerlo la sube.
      if (congested(state) && state.player) { const p = state.player; p.load = Math.max(0, Math.min(100, (p.load || 0) + (M.dose ? -10 : 8))); }
    },
    game(M, state, ctx) {
      const e = ctx.entry, mine = ctx.mine; if (!e) return;
      M.talk = null;
      if (M.setplay) M.mastery[M.setplay] = Math.min(100, (M.mastery[M.setplay] || 0) + 6);
      const margin = e.score[0] - e.score[1];
      if (Math.abs(margin) <= 3) {
        M.thrill++; M.thrillers.push({ opp: e.opp, us: e.score[0], them: e.score[1], won: e.won ? 1 : 0, y: e.y, w: e.w }); if (M.thrillers.length > 8) M.thrillers.shift();
        if (e.won) { Plus.effects(state, { fame: 1 }); Plus.news(state, 'match.thriller', { opp: e.opp, us: e.score[0], them: e.score[1] }); }
      }
      if (mine && (mine.events || []).some(ev => ev.period > 4)) { M.ot++; log(M, state, 'ot', { opp: e.opp }); if (state.player) state.player.load = Math.min(100, (state.player.load || 0) + 6); }
      // Rachas: tu partido frente a tu media de la temporada.
      if (state.player && !e.dnp) {
        const avg = seasonAvg(state);
        if (e.pts >= avg + 6) { M.streak.hot++; M.streak.cold = 0; } else if (e.pts <= avg - 6) { M.streak.cold++; M.streak.hot = 0; } else { M.streak.hot = Math.max(0, M.streak.hot - 1); M.streak.cold = Math.max(0, M.streak.cold - 1); }
        if (M.streak.hot === 3) Plus.news(state, 'match.hot', {});
        // Duelo con la estrella rival (máximo anotador del otro equipo).
        if (mine) {
          const me = mine.teams.findIndex(t => t.id === state.clubId), opp = mine.teams[1 - me];
          const star = (opp.players || []).filter(p => p.stats).sort((a, b) => (b.stats.pts || 0) - (a.stats.pts || 0))[0];
          if (star) { const d = M.duels[star.name] || (M.duels[star.name] = { w: 0, l: 0, club: opp.name }); if (e.pts >= star.stats.pts) d.w++; else d.l++; const names = Object.keys(M.duels); if (names.length > 12) delete M.duels[names[0]]; }
        }
        if (M.fouls === 'aggressive' && Plus.rng(state, 'fouls').float() < 0.2) { Plus.effects(state, { morale: -1 }); log(M, state, 'foulTrouble', {}); }
      }
      // Revisión arbitral (si la política es pedirla): en partidos ajustados sale bien o mal.
      if (M.policy === 'challenge' && Math.abs(margin) <= 5) { const ok = Plus.rng(state, 'replay').float() < 0.55; Plus.effects(state, { morale: ok ? 1 : -1 }); log(M, state, ok ? 'replayOk' : 'replayBad', { opp: e.opp }); }
      if (M.special && M.special.w < state.week) { if (M.special.k === 'charity') Plus.effects(state, { fame: 2, fans: 1 }); M.special = null; }
    },
    mods(M, state) {
      const pl = {}, tm = {}, add = (o, m, k = 1) => { for (const [a, v] of Object.entries(m || {})) o[a] = (o[a] || 0) + v * k; };
      if (M.setplay) { const [a, b] = SETPLAYS[M.setplay]; tm[a] = (tm[a] || 0) + 1 + ((M.mastery[M.setplay] || 0) >= 50 ? 1 : 0); tm[b] = (tm[b] || 0) + 1; }
      add(tm, SCHEMES[M.scheme]);
      const n = next(state), st = n && styleOf(n.opp);
      if (st && COUNTER[st] === M.scheme) tm.lectura = (tm.lectura || 0) + 1;
      if (state.player) { if (M.fouls === 'aggressive') add(pl, { robo: 1, tapon: 1 }); if (M.fouls === 'safe') add(pl, { defExterior: -1 }); }
      if (M.talk) { add(tm, TALKS[M.talk].team); if (state.player) add(pl, TALKS[M.talk].player); }
      if (state.player) {
        if (M.streak.hot >= 2) add(pl, { tiroMedia: M.streak.hot >= 3 ? 2 : 1, tiroTriple: M.streak.hot >= 3 ? 2 : 1, clutch: 1 });
        if (M.streak.cold >= 2) add(pl, { tiroMedia: -1, tiroTriple: -1 });
        const pv = prev(state);
        if (n && pv && !n.home && !pv.home) add(pl, { resistencia: -2, velocidad: -1 });
        if (congested(state) && M.dose) add(pl, { tiroMedia: -1, resistencia: 2 });
      }
      const atm = atmosphere(state);
      if (atm === 'boiling') tm.clutch = (tm.clutch || 0) + 1; else if (atm === 'hostile') tm.clutch = (tm.clutch || 0) - 1; else if (atm === 'flat') tm.liderazgo = (tm.liderazgo || 0) - 1;
      if (M.policy === 'challenge') tm.lectura = (tm.lectura || 0) + 1;
      if (M.special && M.special.k !== 'charity') tm.liderazgo = (tm.liderazgo || 0) + 1;
      return { player: pl, team: tm };
    },
    ops: {
      setplay(M, s, c) { if (c.id && !SETPLAYS[c.id]) throw new Error('unknown set play'); M.setplay = c.id || null; },
      scheme(M, s, c) { if (!SCHEMES[c.id]) throw new Error('unknown scheme'); M.scheme = c.id; },
      fouls(M, s, c) { if (!FOULS.includes(c.id)) throw new Error('unknown foul plan'); M.fouls = c.id; },
      talk(M, s, c) { if (!TALKS[c.id]) throw new Error('unknown talk'); M.talk = c.id; },
      policy(M, s, c) { if (!['accept', 'challenge'].includes(c.id)) throw new Error('unknown policy'); M.policy = c.id; },
      dose(M, s, c) { M.dose = !!c.on; },
      mineOnly(M, s, c) { M.mineOnly = !!c.on; }
    },
    view(M, state) {
      const n = next(state), st = n && styleOf(n.opp), atm = atmosphere(state), pv = prev(state);
      const cards = [];
      const opt = (op, ids, cur, pre) => ids.map(id => ({ op, a: { id }, k: pre + id, on: cur === id }));
      cards.push({ k: 'match.next', tr: { st: 'match.style', atm: 'match.atm' }, v: { opp: n && n.opp ? n.opp.name : '—', st: st || '', atm }, rows: [
        n ? { k: n.home ? 'match.home' : 'match.away', v: {} } : null,
        st ? { k: 'match.counter', tr: { sc: 'match.scheme' }, v: { sc: COUNTER[st] } } : null,
        n && pv && !n.home && !pv.home ? { k: 'match.travel', v: {} } : null,
        M.special ? { k: 'match.specialRow', tr: { s: 'match.sp' }, v: { s: M.special.k } } : null
      ].filter(Boolean) });
      cards.push({ k: 'match.plays', tr: { id: 'match.play' }, v: {}, s: M.setplay ? 'match.mastery' : null, sv: { n: Math.round(M.mastery[M.setplay] || 0), id: M.setplay || '' }, bar: M.setplay ? { v: M.mastery[M.setplay] || 0, max: 100 } : null, acts: opt('match.setplay', Object.keys(SETPLAYS), M.setplay, 'match.play.') });
      cards.push({ k: 'match.defense', v: {}, acts: opt('match.scheme', Object.keys(SCHEMES), M.scheme, 'match.scheme.') });
      cards.push({ k: 'match.talkCard', v: {}, s: M.talk ? 'match.talkSet' : null, sv: { id: M.talk || '' }, tr: { id: 'match.talk' }, acts: opt('match.talk', Object.keys(TALKS), M.talk, 'match.talk.') });
      if (state.player) cards.push({ k: 'match.foulsCard', v: {}, acts: opt('match.fouls', FOULS, M.fouls, 'match.foul.') });
      if (state.player) cards.push({ k: 'match.form', v: {}, rows: [{ k: M.streak.hot >= 2 ? 'match.hotRow' : M.streak.cold >= 2 ? 'match.coldRow' : 'match.evenRow', v: { n: Math.max(M.streak.hot, M.streak.cold) } }] });
      if (congested(state)) cards.push({ k: 'match.congested', v: {}, acts: [{ op: 'match.dose', a: { on: true }, k: 'match.doseOn', on: M.dose }, { op: 'match.dose', a: { on: false }, k: 'match.doseOff', on: !M.dose }] });
      cards.push({ k: 'match.replay', v: {}, acts: opt('match.policy', ['accept', 'challenge'], M.policy, 'match.pol.') });
      cards.push({ k: 'match.mine', v: {}, acts: [{ op: 'match.mineOnly', a: { on: !M.mineOnly }, k: M.mineOnly ? 'match.mineOff' : 'match.mineOn', on: M.mineOnly }] });
      if (M.thrillers.length || M.ot) cards.push({ k: 'match.thrillers', v: { n: M.thrill, ot: M.ot }, list: M.thrillers.slice().reverse().map(x => ({ k: x.won ? 'match.thrWon' : 'match.thrLost', v: x })) });
      const duels = Object.entries(M.duels);
      if (duels.length) cards.push({ k: 'match.duels', v: {}, list: duels.slice(-8).reverse().map(([name, d]) => ({ k: 'match.duel', v: { name, w: d.w, l: d.l, club: d.club } })) });
      if (M.log.length) cards.push({ k: 'match.log', v: {}, list: M.log.slice().reverse().map(x => ({ k: 'match.ev.' + x.k, tr: { s: 'match.sp' }, v: x })) });
      return cards;
    }
  });
  CAA.PlusMatch = { SETPLAYS, SCHEMES, STYLES, COUNTER, TALKS, styleOf, atmosphere, next, derby };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusMatch;
})(typeof globalThis !== 'undefined' ? globalThis : this);
