(function (root) {
  'use strict';
  // Carrera+ · Bloque 9: Ritmo y retención (ideas 86–95 del informe 44). Ya existían los logros, la Temporada Viva
  // (foco de jornada y crónicas) y los recordatorios locales opcionales de Android. Aquí: calendario de eventos de la
  // temporada, logros ocultos con pistas, récords históricos de la liga, desafíos de carrera, modo hardcore, recompensa
  // por días seguidos (generosa), resumen anual, comparación con las leyendas del club y diario del vestuario.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const { clamp } = Plus;
  // Calendario de la temporada (semana de juego ≈ mes): Navidad, Año Nuevo, partido de primavera y despedida.
  const EVENTS = [{ id: 'christmas', w: 15, fx: { fame: 1, fans: 1 } }, { id: 'newyear', w: 17, fx: { morale: 2 } }, { id: 'spring', w: 26, fx: { fans: 1 } }, { id: 'finale', w: 33, fx: { fame: 1 } }];
  // Logros ocultos: condición sobre tu último partido o tu carrera. La pista no dice cuál es.
  const SECRETS = {
    s33: (s, e) => e && e.pts === 33, oneUp: (s, e) => e && e.won && e.score[0] - e.score[1] === 1, triple10: (s, e) => e && (e.tpm || 0) >= 7,
    zero: (s, e) => e && !e.dnp && e.pts === 0 && e.won, twoPets: s => !!(s.plus && s.plus.pet && s.plus.pet.second), house: s => !!(s.plus && s.plus.life && s.plus.life.house === 'mansion'),
    globetrotter: s => !!(s.plus && s.plus.comps && s.plus.comps.tourYear >= 0) && !!(s.plus.life && s.plus.life.vacYear >= 0), saga: s => !!(s.family && s.family.generation >= 3)
  };
  const CHALLENGES = { oneClub: { need: 5 }, ironman: { need: 1 }, scorer: { need: 1 } };
  const LOCKER = ['prank', 'music', 'birthday', 'cards', 'speech', 'food', 'rookie', 'video'];
  function hash(s) { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // Récord histórico de la liga y leyenda del club: valores de diseño (ficticios), estables por liga y club.
  function leagueRecord(leagueId) { const h = hash(leagueId); return { game: 44 + (h % 14), season: 24 + ((h >> 4) % 8) }; }
  function clubLegend(state, club) {
    const h = hash(club.id || club.name), nat = (club.roster[0] && club.roster[0].nationality) || 'ES';
    const name = CAA.Names ? CAA.Names.generateName('legend:' + club.id, nat, (state.player && state.player.gender === 'women') ? 'f' : 'm').full : 'Leyenda';
    return { name, pts: 3000 + (h % 9000), seasons: 8 + (h >> 5) % 9 };
  }
  const dayNum = t => Math.floor(t / 86400000);

  Plus.register({
    id: 'meta',
    ensure(M) {
      if (!M.done || typeof M.done !== 'object') M.done = {};
      if (!M.secrets || typeof M.secrets !== 'object') M.secrets = {};
      if (!M.records || typeof M.records !== 'object') M.records = {};
      if (!CHALLENGES[M.challenge]) M.challenge = null;
      if (!M.chal || typeof M.chal !== 'object') M.chal = { start: null, clubs: [], rests: 0, ok: 0 };
      M.hardcore = !!M.hardcore;
      if (!M.streak || typeof M.streak !== 'object') M.streak = { n: 0, last: null, best: 0 };
      for (const k of ['wrapped', 'locker']) if (!Array.isArray(M[k])) M[k] = [];
      if (!M.season || typeof M.season !== 'object') M.season = { y: null, gp: 0, pts: 0, w: 0, l: 0, best: 0, cash0: 0 };
    },
    week(M, state, ctx) {
      const club = Plus.club(state); if (!club) return;
      // Eventos del calendario (una vez por temporada).
      for (const ev of EVENTS) if (state.week === ev.w && M.done[ev.id] !== state.year) { M.done[ev.id] = state.year; Plus.effects(state, state.player ? ev.fx : Object.assign({}, ev.fx, { morale: 0 })); Plus.news(state, 'meta.ev.' + ev.id, {}); }
      // Desafío de carrera.
      if (M.challenge && state.player) { if (!M.chal.clubs.includes(club.id)) M.chal.clubs.push(club.id); if (ctx.act && ctx.act.type === 'rest') M.chal.rests++; }
      // Diario del vestuario: una anécdota cada dos semanas con nombres de tus compañeros.
      if (state.week % 2 === 0 && club.roster.length > 2) { const r = Plus.rng(state, 'locker'), a = club.roster[r.int(0, club.roster.length - 1)], b = club.roster[r.int(0, club.roster.length - 1)]; M.locker.push({ k: LOCKER[r.int(0, LOCKER.length - 1)], a: a.name, b: b.name === a.name ? club.name : b.name, w: state.week }); if (M.locker.length > 8) M.locker.shift(); }
      // Logros ocultos de carrera.
      for (const [id, fn] of Object.entries(SECRETS)) if (!M.secrets[id] && fn(state, null)) { M.secrets[id] = state.year; Plus.effects(state, { style: 10 }); Plus.news(state, 'meta.secret', {}); }
      if (M.hardcore && state.player) state.player.load = Math.min(100, (state.player.load || 0) + 3);
    },
    game(M, state, ctx) {
      const e = ctx.entry; if (!e) return;
      if (M.season.y !== state.year) M.season = { y: state.year, gp: 0, pts: 0, w: 0, l: 0, best: 0, cash0: Plus.life(state).cash || 0 };
      M.season.gp++; if (e.won) M.season.w++; else M.season.l++;
      if (state.player && !e.dnp) { M.season.pts += e.pts || 0; if ((e.pts || 0) > M.season.best) M.season.best = e.pts || 0; }
      for (const [id, fn] of Object.entries(SECRETS)) if (!M.secrets[id] && fn(state, e)) { M.secrets[id] = state.year; Plus.effects(state, { style: 10 }); Plus.news(state, 'meta.secret', {}); }
      // Récords históricos de la liga (partido).
      if (state.player && !e.dnp) { const lid = state.season.leagueId, rec = leagueRecord(lid), mine = M.records[lid] || (M.records[lid] = { game: 0, season: 0 }); if ((e.pts || 0) > mine.game) { mine.game = e.pts; if (e.pts > rec.game) Plus.news(state, 'meta.leagueRecord', { n: e.pts }); } }
    },
    season(M, state) {
      const y = state.year - 1, life = Plus.life(state), c = life.counters || {}, S = M.season;
      if (S.y === y && S.gp) {
        M.wrapped.push({ y, gp: S.gp, w: S.w, l: S.l, ppg: state.player ? Math.round(S.pts / Math.max(1, S.gp) * 10) / 10 : null, best: S.best, cash: Math.round((life.cash || 0) - S.cash0), titles: c.titles || 0 });
        if (M.wrapped.length > 10) M.wrapped.shift();
        if (state.player) { const lid = (state.history[state.history.length - 1] || {}).leagueId || state.season.leagueId, mine = M.records[lid] || (M.records[lid] = { game: 0, season: 0 }), avg = S.pts / Math.max(1, S.gp); if (avg > mine.season) mine.season = Math.round(avg * 10) / 10; }
      }
      // Desafíos: se cumplen al cerrar temporada.
      if (M.challenge && state.player) {
        let ok = false;
        if (M.challenge === 'oneClub') ok = M.chal.clubs.length <= 1 && (state.history || []).length >= CHALLENGES.oneClub.need;
        if (M.challenge === 'ironman') ok = M.chal.rests === 0 && S.gp >= 10;
        if (M.challenge === 'scorer') ok = S.gp >= 10 && S.pts / S.gp >= 20;
        if (ok && !M.chal.done) { M.chal.done = state.year; Plus.effects(state, { fame: 5, style: 30 }); Plus.news(state, 'meta.challengeDone', { c: M.challenge }); }
        M.chal.rests = 0;
      }
    },
    mods(M, state) { return M.hardcore && state.player ? { player: { durabilidad: -1 } } : {}; },
    ops: {
      checkin(M, state, c) {
        const now = Number(c.now) || 0; if (!now) throw new Error('no clock');
        const d = dayNum(now), last = M.streak.last;
        if (last === d) throw new Error('already collected today');
        // Generosa: un día perdido resta uno a la racha, no la pone a cero.
        M.streak.n = last == null ? 1 : d === last + 1 ? M.streak.n + 1 : Math.max(1, M.streak.n - (d - last - 1) + 1);
        M.streak.last = d; M.streak.best = Math.max(M.streak.best, M.streak.n);
        const reward = Math.min(20, 3 + M.streak.n);
        Plus.effects(state, { style: reward });
        return { n: M.streak.n, reward };
      },
      challenge(M, state, c) { if (!state.player) throw new Error('only for players'); if (!CHALLENGES[c.id]) throw new Error('unknown challenge'); if (M.challenge) throw new Error('challenge already chosen'); M.challenge = c.id; M.chal = { start: state.year, clubs: [], rests: 0, ok: 0 }; },
      hardcore(M, state) { if ((state.history || []).length > 0 || state.week > 1) throw new Error('hardcore only at the start'); M.hardcore = true; }
    },
    view(M, state, P) {
      const cards = [], club = Plus.club(state), lid = state.season.leagueId, rec = leagueRecord(lid), mine = M.records[lid] || { game: 0, season: 0 };
      cards.push({ k: 'meta.daily', v: { n: M.streak.n, best: M.streak.best }, acts: [{ op: 'meta.checkin', a: {}, k: 'meta.collect' }] });
      cards.push({ k: 'meta.calendar', v: {}, list: EVENTS.map(ev => ({ k: M.done[ev.id] === state.year ? 'meta.calDone' : 'meta.calNext', tr: { id: 'meta.evn' }, v: { id: ev.id, w: ev.w } })) });
      cards.push({ k: 'meta.secrets', v: { n: Object.keys(M.secrets).length, total: Object.keys(SECRETS).length }, list: Object.keys(SECRETS).map(id => ({ k: M.secrets[id] ? 'meta.sec.' + id : 'meta.hint.' + id, v: { y: M.secrets[id] || '' } })) });
      if (state.player) cards.push({ k: 'meta.records', v: {}, rows: [{ k: 'meta.recGame', v: { mine: mine.game, rec: rec.game } }, { k: 'meta.recSeason', v: { mine: mine.season, rec: rec.season } }] });
      if (state.player) cards.push({ k: 'meta.challenge', tr: { c: 'meta.ch' }, v: {}, s: M.challenge ? (M.chal.done ? 'meta.chDone' : 'meta.chOn') : 'meta.chPick', sv: { c: M.challenge || '' }, acts: M.challenge ? [] : Object.keys(CHALLENGES).map(id => ({ op: 'meta.challenge', a: { id }, k: 'meta.ch.' + id })) });
      const canHC = (state.history || []).length === 0 && state.week <= 1;
      cards.push({ k: 'meta.hardcore', v: {}, s: M.hardcore ? 'meta.hcOn' : canHC ? 'meta.hcCan' : 'meta.hcLate', acts: !M.hardcore && canHC ? [{ op: 'meta.hardcore', a: {}, k: 'meta.hcGo' }] : [] });
      const w = M.wrapped[M.wrapped.length - 1];
      if (w) cards.push({ k: 'meta.wrapped', v: { y: w.y }, rows: [{ k: 'meta.wGames', v: w }].concat(w.ppg != null ? [{ k: 'meta.wPpg', v: w }] : []).concat([{ k: 'meta.wCash', v: w }]) });
      if (club && state.player) { const lg = clubLegend(state, club), t = state.player.career.totals || {}; cards.push({ k: 'meta.legend', v: { club: club.name, name: lg.name }, rows: [{ k: 'meta.legRow', v: { name: lg.name, pts: lg.pts, seasons: lg.seasons } }, { k: 'meta.legMe', v: { pts: t.pts || 0, pct: Math.min(100, Math.round((t.pts || 0) / lg.pts * 100)) } }], bar: { v: Math.min(lg.pts, t.pts || 0), max: lg.pts } }); }
      if (M.locker.length) cards.push({ k: 'meta.locker', v: {}, list: M.locker.slice().reverse().map(x => ({ k: 'meta.lk.' + x.k, v: x })) });
      return cards;
    }
  });
  CAA.PlusMeta = { EVENTS, SECRETS, CHALLENGES, leagueRecord, clubLegend };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusMeta;
})(typeof globalThis !== 'undefined' ? globalThis : this);
