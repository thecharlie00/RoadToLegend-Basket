(function (root) {
  'use strict';
  // Carrera+ · Bloque 5: Competiciones (ideas 46–55 del informe 44). Ya existían la copa nacional (cup.js), el torneo de
  // verano (world.js), los concursos del All-Star jugables (minijuegos de triples y mates), las selecciones con
  // Campeonato continental, Mundial y Juegos de Verano (national.js) y los ascensos y descensos (playoffs.js). Aquí se
  // añaden la competición europea fuera del Modo Épocas, la Supercopa, la gira de pretemporada, el partido de
  // novatos, la liga de verano y el circuito 3×3, más el palmarés de torneos que lo reúne todo.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const Season = CAA.Season || (typeof require === 'function' ? require('./season.js') : null);
  const Player = CAA.Player || (typeof require === 'function' ? require('./player.js') : null);
  const { clamp } = Plus;
  const EURO_WEEKS = [4, 8, 12, 16, 20, 24], EURO_SEMI = 28, EURO_FINAL = 30;
  const TOURS = { asia: { fans: 2, fame: 2, cash: 3000 }, america: { fans: 1, fame: 2, cash: 2500 }, europe: { fans: 1, fame: 1, cash: 1500 } };
  const summer = state => state.week <= 2;
  function strength(club) { if (!club) return 60; const top = club.roster.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 8); return top.reduce((s, p) => s + p.ovr, 0) / Math.max(1, top.length) + Object.values(club.plusTeam || {}).reduce((s, v) => s + v, 0) * 0.3; }
  function win(state, tag, my, opp, home) { const p = 1 / (1 + Math.exp(-((my + (home ? 2 : -2)) - opp) / 5)); return Plus.rng(state, tag).float() < p; }
  function score(state, tag, won) { const r = Plus.rng(state, tag + 's'), a = 70 + r.int(0, 25), d = 1 + r.int(0, 14); return won ? [a + d, a] : [a, a + d]; }
  function euroRivals(state, mine) {
    const leagues = Object.values(Season.LEAGUES).filter(l => l.region === 'EU' && l.level === 1 && l.gender === (Season.LEAGUES[state.season.leagueId] || {}).gender && l.id !== state.season.leagueId);
    const r = Plus.rng(state, 'eurogroup'), out = [];
    while (out.length < 3 && leagues.length) {
      const L = leagues.splice(r.int(0, leagues.length - 1), 1)[0], cat = Season.clubCatalog(L.id);
      const i = r.int(0, Math.min(3, cat.length - 1));
      if (cat[i]) out.push({ name: cat[i].name, r: Math.round(mine - 3 + r.int(0, 7)), w: 0, l: 0 });
    }
    return out;
  }

  Plus.register({
    id: 'comps',
    ensure(K) {
      if (!K.euro || typeof K.euro !== 'object') K.euro = null;
      if (!Array.isArray(K.log)) K.log = [];
      if (!K.seen || typeof K.seen !== 'object') K.seen = {};
      if (!K.x3 || typeof K.x3 !== 'object') K.x3 = { y: -1, pts: 0, events: [] };
      for (const k of ['tourYear', 'summerYear', 'superYear', 'rookieYear', 'qualSuper']) if (!Number.isFinite(K[k])) K[k] = -1;
    },
    week(K, state, ctx) {
      const club = Plus.club(state), lc = Plus.life(state).counters, L = Season.LEAGUES[state.season.leagueId] || {};
      if (!club) return;
      const my = strength(club);
      // Competición europea: se clasifica un club de primera división europea que esté entre los 4 mejores de su liga.
      if (state.week === 1 && (!K.euro || K.euro.y !== state.year) && L.region === 'EU' && L.level === 1) {
        const rank = state.season.clubs.slice().sort((a, b) => (b.rating || 0) - (a.rating || 0)).findIndex(c => c.id === club.id);
        if (rank >= 0 && rank < 4) { K.euro = { y: state.year, tier: rank < 2 ? 'el' : 'ec', group: euroRivals(state, my), me: { w: 0, l: 0 }, games: [], stage: 'group' }; Plus.news(state, 'comps.euroIn', { tier: K.euro.tier }); }
      }
      const E = K.euro;
      if (E && E.y === state.year && E.stage !== 'done') {
        const md = EURO_WEEKS.indexOf(state.week);
        if (md >= 0 && E.stage === 'group') {
          const opp = E.group[md % 3], home = md < 3, ok = win(state, 'euro' + md, my, opp.r, home), sc = score(state, 'euro' + md, ok);
          E.games.push({ opp: opp.name, us: sc[0], them: sc[1], won: ok ? 1 : 0 });
          if (ok) { E.me.w++; opp.l++; Plus.effects(state, { fame: 1 }); } else { E.me.l++; opp.w++; }
          for (const o of E.group) if (o !== opp) { if (Plus.rng(state, 'eo' + md + o.name).float() < 0.5) o.w++; else o.l++; }
          if (state.player) state.player.load = Math.min(100, (state.player.load || 0) + 4);
          if (md === 5) { const tbl = E.group.map(o => ({ name: o.name, w: o.w })).concat([{ name: club.name, w: E.me.w, me: true }]).sort((a, b) => b.w - a.w); E.stage = tbl.findIndex(x => x.me) < 2 ? 'semi' : 'done'; if (E.stage === 'done') { E.result = 'group'; Plus.news(state, 'comps.euroOut', {}); } }
        } else if (state.week === EURO_SEMI && E.stage === 'semi') {
          const ok = win(state, 'eurosemi', my, my + 2, false), sc = score(state, 'eurosemi', ok); E.games.push({ opp: '—', us: sc[0], them: sc[1], won: ok ? 1 : 0, ko: 'semi' });
          E.stage = ok ? 'final' : 'done'; if (!ok) E.result = 'semi';
        } else if (state.week === EURO_FINAL && E.stage === 'final') {
          const ok = win(state, 'eurofinal', my, my + 3, false), sc = score(state, 'eurofinal', ok); E.games.push({ opp: '—', us: sc[0], them: sc[1], won: ok ? 1 : 0, ko: 'final' });
          E.stage = 'done'; E.result = ok ? 'champion' : 'final';
          if (ok) { lc.euros = (lc.euros || 0) + 1; Plus.effects(state, { fame: 6 }); Plus.news(state, 'comps.euroWin', { tier: E.tier }); K.log.push({ k: 'euro', tier: E.tier, y: state.year }); }
        }
      }
      // Supercopa: al empezar la temporada, si ganaste liga o copa la anterior.
      if (state.week === 1 && K.qualSuper === state.year && K.superYear !== state.year) {
        K.superYear = state.year;
        const opp = state.season.clubs.filter(c => c.id !== club.id).sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
        const ok = win(state, 'super', my, strength(opp), false), sc = score(state, 'super', ok);
        K.log.push({ k: ok ? 'superWin' : 'superLost', opp: opp.name, us: sc[0], them: sc[1], y: state.year });
        if (ok) { lc.supercups = (lc.supercups || 0) + 1; Plus.effects(state, { fame: 2 }); }
        Plus.news(state, ok ? 'comps.superWin' : 'comps.superLost', { opp: opp.name, us: sc[0], them: sc[1] });
      }
      // Partido de novatos (en el parón del All-Star).
      const len = state.season.schedule ? state.season.schedule.length : 34, p = state.player;
      if (p && !state.season.playoffs && state.season.round === Math.floor(len / 2) && K.rookieYear !== state.year && (p.career.seasons || 0) <= 2 && p.age <= 23 && p.ovr >= 55) {
        K.rookieYear = state.year;
        const r = Plus.rng(state, 'rookie'), pts = Math.round(p.ovr / 5 + r.int(0, 12)), mvp = pts >= 20;
        if (mvp) { lc.rookieMvp = (lc.rookieMvp || 0) + 1; Plus.effects(state, { fame: 3 }); } else Plus.effects(state, { fame: 1 });
        K.log.push({ k: mvp ? 'rookieMvp' : 'rookie', n: pts, y: state.year });
        Plus.news(state, mvp ? 'comps.rookieMvp' : 'comps.rookie', { n: pts });
      }
    },
    season(K, state) {
      const c = Plus.life(state).counters || {};
      const titled = (c.titles || 0) > (K.seen.titles || 0) || (c.cups || 0) > (K.seen.cups || 0);
      K.seen = { titles: c.titles || 0, cups: c.cups || 0 };
      if (titled) K.qualSuper = state.year; // la Supercopa se juega en la semana 1 de la temporada que empieza
      if (K.log.length > 30) K.log.splice(0, K.log.length - 30);
    },
    ops: {
      tour(K, state, c) {
        if (!summer(state)) throw new Error('tours only in the summer'); if (K.tourYear === state.year) throw new Error('tour already done this summer');
        const T = TOURS[c.id]; if (!T) throw new Error('unknown tour');
        K.tourYear = state.year; Plus.effects(state, { fans: T.fans, fame: T.fame });
        if (state.mode === 'coach' && state.clubFin) state.clubFin.cash += T.cash * 20; else Plus.effects(state, { cash: T.cash });
        const club = Plus.club(state); if (club) for (const p of club.roster) p.load = Math.min(100, (p.load || 0) + 10);
        K.log.push({ k: 'tour', dest: c.id, y: state.year });
        return { dest: c.id };
      },
      summer(K, state) {
        if (!summer(state)) throw new Error('summer league only in the summer'); if (K.summerYear === state.year) throw new Error('summer league already played');
        const club = Plus.club(state), r = Plus.rng(state, 'sl');
        const grow = p => { const ks = ['tiroMedia', 'manejo', 'pase', 'defExterior', 'lectura', 'velocidad']; for (let i = 0; i < 2; i++) { const k = ks[r.int(0, ks.length - 1)]; if (p.attrs[k] < 99 && p.ovr < p.potential) p.attrs[k]++; } p.ovr = Player.ovr(p.attrs, p.pos); };
        if (state.player) { if (state.player.age > 24) throw new Error('summer league is for young players'); grow(state.player); state.player.coachTrust = clamp((state.player.coachTrust || 50) + 5, 0, 100); Plus.effects(state, { fame: 1 }); }
        else if (club) club.roster.filter(p => p.age <= 23).forEach(grow);
        K.summerYear = state.year; K.log.push({ k: 'summer', y: state.year });
        return { ok: true };
      },
      x3(K, state) {
        const p = state.player; if (!p) throw new Error('only for players'); if (!summer(state)) throw new Error('3x3 only in the summer');
        if (K.x3.y === state.year) throw new Error('3x3 circuit already played');
        const r = Plus.rng(state, 'x3'), events = [];
        let pts = 0, cash = 0;
        for (let i = 0; i < 3; i++) { const roll = p.ovr + r.int(0, 18), place = roll >= 88 ? 1 : roll >= 80 ? 2 : roll >= 72 ? 3 : roll >= 64 ? 5 : 8; const pp = { 1: 100, 2: 60, 3: 30, 5: 10, 8: 2 }[place]; pts += pp; cash += { 1: 1500, 2: 800, 3: 300 }[place] || 0; events.push(place); if (place <= 3) Plus.effects(state, { fame: 1 }); }
        Plus.effects(state, { cash }); K.x3 = { y: state.year, pts, events, cash };
        const lc = Plus.life(state).counters; if (events.includes(1)) lc.x3Wins = (lc.x3Wins || 0) + 1;
        return K.x3;
      }
    },
    view(K, state) {
      const cards = [], E = K.euro, lc = Plus.life(state).counters, club = Plus.club(state);
      if (E && E.y === state.year) {
        const tbl = E.group.map(o => ({ name: o.name, w: o.w, l: o.l })).concat(club ? [{ name: club.name, w: E.me.w, l: E.me.l }] : []).sort((a, b) => b.w - a.w);
        cards.push({ k: 'comps.euro', tr: { tier: 'comps.tier', st: 'comps.stage' }, v: { tier: E.tier, st: E.result || E.stage }, rows: tbl.map((x, i) => ({ k: 'comps.euroRow', v: { i: i + 1, name: x.name, w: x.w, l: x.l } })), list: E.games.slice().reverse().map(g => ({ k: g.won ? 'comps.gWon' : 'comps.gLost', v: g })) });
      } else cards.push({ k: 'comps.euroNo', v: {} });
      const sum = summer(state);
      cards.push({ k: 'comps.tour', v: {}, s: K.tourYear === state.year ? 'comps.tourDone' : sum ? null : 'comps.summerOnly', acts: sum && K.tourYear !== state.year ? Object.keys(TOURS).map(id => ({ op: 'comps.tour', a: { id }, k: 'comps.dest.' + id })) : [] });
      const young = state.player ? state.player.age <= 24 : true;
      cards.push({ k: 'comps.summer', v: {}, s: K.summerYear === state.year ? 'comps.summerDone' : !sum ? 'comps.summerOnly' : !young ? 'comps.tooOld' : null, acts: sum && young && K.summerYear !== state.year ? [{ op: 'comps.summer', a: {}, k: 'comps.summerGo' }] : [] });
      if (state.player) cards.push({ k: 'comps.x3', v: { pts: K.x3.y === state.year ? K.x3.pts : 0 }, s: K.x3.y === state.year ? 'comps.x3Done' : !sum ? 'comps.summerOnly' : null, sv: { a: (K.x3.events || []).join(' · '), cash: K.x3.cash || 0 }, acts: sum && K.x3.y !== state.year ? [{ op: 'comps.x3', a: {}, k: 'comps.x3Go' }] : [] });
      cards.push({ k: 'comps.palmares', v: {}, rows: [['cups', 'comps.pCups'], ['supercups', 'comps.pSuper'], ['euros', 'comps.pEuro'], ['allStarWins', 'comps.pAllStar'], ['rookieMvp', 'comps.pRookie'], ['x3Wins', 'comps.pX3'], ['medals', 'comps.pMedals']].map(([c, k]) => ({ k, v: { n: lc[c] || 0 } })) });
      if (K.log.length) cards.push({ k: 'comps.log', v: {}, list: K.log.slice().reverse().slice(0, 10).map(x => ({ k: 'comps.ev.' + x.k, tr: { tier: 'comps.tier', dest: 'comps.dest' }, v: x })) });
      return cards;
    }
  });
  CAA.PlusComps = { EURO_WEEKS, TOURS, strength };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusComps;
})(typeof globalThis !== 'undefined' ? globalThis : this);
