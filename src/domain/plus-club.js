(function (root) {
  'use strict';
  // Carrera+ · Bloque 4: Entrenador y club (ideas 36–45 del informe 44). Ya existían las finanzas del club con
  // pabellón e instalaciones (arena, entrenamiento, cantera, servicio médico), el objetivo de la directiva, el mercado
  // y el cuerpo técnico (asistente, fisio, ojeador) y la copa juvenil. Aquí: cantera con promesas, informes de ojeo
  // con margen de error, reparto del presupuesto, efectos de las instalaciones, staff ampliado, confianza de la junta y
  // ultimátums, filosofía, cesiones, estadísticas avanzadas (también para el jugador) y simulador de rotaciones.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const Player = CAA.Player || (typeof require === 'function' ? require('./player.js') : null);
  const { clamp } = Plus;
  const BUDGETS = { balanced: { academy: 1, dev: 0.1, medical: 0 }, signings: { academy: 0.7, dev: 0, medical: 0, market: 1 }, academy: { academy: 1.6, dev: 0.05, medical: 0 }, infrastructure: { academy: 1, dev: 0.15, medical: 6 } };
  const STAFF = { psych: { cost: 90000, team: { clutch: 1 } }, shooting: { cost: 120000, team: { tiroTriple: 1, tiroMedia: 1 } }, analyst: { cost: 100000, team: { lectura: 1 } } };
  const PHILOSOPHY = { run: { velocidad: 1, aceleracion: 1 }, defense: { defExterior: 1, defInterior: 1 }, academy: {}, stars: { liderazgo: 1, clutch: 1 } };
  const ROTATIONS = { short: { liderazgo: 1, resistencia: -1 }, normal: {}, deep: { resistencia: 1, clutch: -1 } };
  const POS = ['PG', 'SG', 'SF', 'PF', 'C'];
  const coachOnly = state => { if (state.mode !== 'coach' || !state.coach) throw new Error('only for coaches'); };
  const fin = state => state.clubFin || null;
  function prospect(state, i) {
    const r = Plus.rng(state, 'prospect:' + i), fac = fin(state) ? fin(state).fac.youth || 1 : 1;
    const pos = POS[r.int(0, 4)], age = 15 + r.int(0, 2), ovr = 34 + r.int(0, 10) + fac * 2, pot = clamp(ovr + 18 + r.int(0, 22) + fac * 2, 55, 95);
    const club = Plus.club(state), nat = (state.coach && state.coach.nationality) || (club && club.roster[0] && club.roster[0].nationality) || 'ES';
    const seed = state.seed + ':academy:' + state.year + ':' + i;
    const p = Player.createPlayer({ seed, pos, age, quality: ovr, nationality: nat });
    return { id: 'acad-' + state.year + '-' + i, seed, name: p.name, pos, age, ovr, pot, nat, acc: 0 };
  }
  function advanced(state) {
    const book = state.life && state.life.book;
    const games = (book && book.log) || [];
    const yr = games.filter(g => g.y === state.year && !g.dnp && g.min);
    if (!yr.length) return null;
    const sum = k => yr.reduce((s, g) => s + (g[k] || 0), 0), n = yr.length;
    const fga = sum('fga'), fgm = sum('fgm'), tpm = sum('tpm');
    const efg = fga ? (fgm + 0.5 * tpm) / fga : 0, ts = fga ? sum('pts') / (2 * fga) : 0;
    const val = (sum('pts') + sum('reb') + sum('ast') + sum('stl') + sum('blk') - (fga - fgm)) / n;
    const pm = yr.reduce((s, g) => s + (g.score[0] - g.score[1]), 0) / n;
    const usage = sum('min') ? (fga * 1.0) / (sum('min') / 48) : 0;
    return { n, efg: Math.round(efg * 1000) / 10, ts: Math.round(ts * 1000) / 10, val: Math.round(val * 10) / 10, pm: Math.round(pm * 10) / 10, usage: Math.round(usage * 10) / 10 };
  }
  function rotation(state, mode) {
    const club = Plus.club(state); if (!club) return [];
    const team = CAA.Season ? CAA.Season.clubToMatchTeam(club) : null;
    const players = team ? team.players : club.roster.map(p => ({ id: p.id, name: p.name, starter: false }));
    const spread = mode === 'short' ? [34, 34, 33, 33, 32, 24, 22, 18, 10, 0] : mode === 'deep' ? [28, 28, 27, 27, 26, 22, 22, 20, 20, 20] : [32, 31, 31, 30, 30, 22, 20, 18, 16, 10];
    const ord = players.slice().sort((a, b) => (b.starter - a.starter) || ((club.roster.find(x => x.id === b.id) || {}).ovr - (club.roster.find(x => x.id === a.id) || {}).ovr));
    let left = 240;
    return ord.slice(0, 10).map((p, i) => { const m = Math.min(left, spread[i] || 0); left -= m; return { name: p.name, min: m, starter: !!p.starter }; });
  }

  Plus.register({
    id: 'club',
    ensure(C) {
      if (!Array.isArray(C.academy)) C.academy = [];
      if (!Array.isArray(C.loans)) C.loans = [];
      if (!BUDGETS[C.budget]) C.budget = 'balanced';
      if (!C.staff || typeof C.staff !== 'object') C.staff = {};
      if (!PHILOSOPHY[C.philo]) C.philo = null;
      if (!ROTATIONS[C.rot]) C.rot = 'normal';
      if (!Number.isFinite(C.conf)) C.conf = 60;
      if (!C.ult || typeof C.ult !== 'object') C.ult = null;
      if (!C.report || typeof C.report !== 'object') C.report = null;
      for (const k of ['academyYear', 'philoYear', 'reportWeek']) if (!Number.isFinite(C[k])) C[k] = -1;
    },
    week(C, state, ctx) {
      if (state.mode !== 'coach' || !state.coach) return;
      const B = BUDGETS[C.budget], f = fin(state), club = Plus.club(state);
      // Cantera: cuatro promesas por temporada; crecen cada semana según instalaciones, presupuesto y filosofía.
      if (C.academyYear !== state.year) { C.academyYear = state.year; C.academy = C.academy.filter(p => p.age < 18).map(p => Object.assign(p, { age: p.age + 1 })); while (C.academy.length < 4) C.academy.push(prospect(state, C.academy.length + Math.round(Plus.rng(state, 'acn').float() * 1000))); }
      const speed = 0.2 * B.academy * (1 + ((f && f.fac.youth) || 1) * 0.15) * (C.philo === 'academy' ? 1.3 : 1);
      for (const p of C.academy) { p.acc += speed; while (p.acc >= 1 && p.ovr < p.pot) { p.ovr++; p.acc -= 1; } }
      // Presupuesto: desarrollo extra de los jóvenes de la plantilla y servicio médico.
      if (club) for (const p of club.roster) { if (B.dev && p.age <= 22 && p.ovr < p.potential && Plus.rng(state, 'dev' + p.id).float() < B.dev) { const ks = Object.keys(p.attrs); const k = ks[Plus.rng(state, 'devk' + p.id).int(0, ks.length - 1)]; if (p.attrs[k] < 99) { p.attrs[k]++; p.ovr = Player.ovr(p.attrs, p.pos); } } if (B.medical) p.load = Math.max(0, (p.load || 0) - B.medical); }
      // Staff ampliado: se paga cada semana de la caja del club.
      const weeks = Math.max(1, (state.season && state.season.schedule ? state.season.schedule.length : 34));
      for (const [k, on] of Object.entries(C.staff)) if (on && f) { f.cash -= Math.round(STAFF[k].cost / weeks); if (k === 'psych' && state.week % 3 === 0) state.coach.morale = clamp((state.coach.morale || 70) + 1, 0, 100); }
      // Confianza de la junta: resultados frente al objetivo; ultimátum si cae por debajo de 25.
      if (club && ctx.entry) {
        const obj = f && f.objective ? f.objective.target : 8, rank = state.season && state.season.clubs ? state.season.clubs.slice().sort((a, b) => (b.wins - b.losses) - (a.wins - a.losses)).findIndex(c => c.id === club.id) + 1 : obj;
        C.conf = clamp(C.conf + (ctx.entry.won ? 1.5 : -1.5) + (rank <= obj ? 0.5 : -0.8), 0, 100);
        if (C.ult) { C.ult.left--; if (ctx.entry.won) C.ult.won++; if (C.ult.won >= C.ult.need) { Plus.news(state, 'club.ultOk', {}); state.coach.trust = clamp((state.coach.trust || 60) + 15, 0, 100); C.conf = 55; C.ult = null; } else if (C.ult.left <= 0) { Plus.news(state, 'club.ultFail', {}); state.coach.trust = clamp((state.coach.trust || 60) - 15, 0, 100); C.conf = 35; C.ult = null; } }
        else if (C.conf < 25) { C.ult = { need: 3, won: 0, left: 5 }; Plus.news(state, 'club.ultimatum', { n: 3, m: 5 }); }
      }
    },
    season(C, state) {
      // Vuelven los cedidos (con lo que crecieron fuera).
      const club = Plus.club(state);
      const back = C.loans.filter(l => l.back <= state.year);
      for (const l of back) { if (club && !club.roster.some(p => p.id === l.player.id)) club.roster.push(l.player); Plus.news(state, 'club.loanBack', { name: l.player.name, ovr: l.player.ovr }); }
      C.loans = C.loans.filter(l => l.back > state.year);
    },
    game(C, state) {
      // Los cedidos juegan minutos en su club y crecen más rápido.
      for (const l of C.loans) { const p = l.player; if (p.ovr >= p.potential) continue; const ks = Object.keys(p.attrs); const k = ks[Plus.rng(state, 'loan' + p.id).int(0, ks.length - 1)]; if (p.attrs[k] < 99 && Plus.rng(state, 'loanp' + p.id).float() < 0.35) { p.attrs[k]++; p.ovr = Player.ovr(p.attrs, p.pos); } }
    },
    mods(C, state) {
      if (state.mode !== 'coach') return {};
      const tm = {}, add = m => { for (const [k, v] of Object.entries(m || {})) tm[k] = (tm[k] || 0) + v; };
      const f = fin(state);
      if (f) { if (f.fac.training >= 3) add({ resistencia: 1 }); if (f.fac.medical >= 3) add({ durabilidad: 1 }); }
      for (const [k, on] of Object.entries(C.staff)) if (on) add(STAFF[k].team);
      if (C.philo) add(PHILOSOPHY[C.philo]);
      add(ROTATIONS[C.rot]);
      return { team: tm };
    },
    ops: {
      budget(C, state, c) { coachOnly(state); if (!BUDGETS[c.id]) throw new Error('unknown budget'); C.budget = c.id; },
      staff(C, state, c) { coachOnly(state); if (!STAFF[c.id]) throw new Error('unknown staff'); C.staff[c.id] = !C.staff[c.id]; },
      philosophy(C, state, c) { coachOnly(state); if (!PHILOSOPHY[c.id]) throw new Error('unknown philosophy'); if (C.philoYear === state.year && C.philo) throw new Error('philosophy already set this season'); C.philo = c.id; C.philoYear = state.year; },
      rotation(C, state, c) { coachOnly(state); if (!ROTATIONS[c.id]) throw new Error('unknown rotation'); C.rot = c.id; },
      promote(C, state, c) {
        coachOnly(state); const i = C.academy.findIndex(p => p.id === c.id); if (i < 0) throw new Error('unknown prospect');
        const a = C.academy[i], club = Plus.club(state); if (a.age < 16) throw new Error('too young');
        const p = Player.createPlayer({ seed: a.seed, pos: a.pos, age: Math.max(17, a.age), quality: a.ovr, nationality: a.nat, name: a.name });
        p.potential = Math.max(p.potential, a.pot); p.id = 'p-' + a.id; p.academy = true;
        if (CAA.Contracts) try { p.contract = CAA.Contracts.offerForPlayer(p, club, Plus.rng(state, 'acc' + a.id), CAA.Contracts.NA_ECONOMY_2026_27); } catch (_) {}
        club.roster.push(p); C.academy.splice(i, 1);
        Plus.news(state, 'club.promoted', { name: p.name, ovr: p.ovr });
        if (C.philo === 'academy') state.coach.trust = clamp((state.coach.trust || 60) + 2, 0, 100);
        return { id: p.id };
      },
      release(C, state, c) { coachOnly(state); C.academy = C.academy.filter(p => p.id !== c.id); },
      loan(C, state, c) {
        coachOnly(state); const club = Plus.club(state), p = club.roster.find(x => x.id === c.id);
        if (!p) throw new Error('unknown player'); if (p.age > 21) throw new Error('only young players can be loaned');
        if (club.roster.length <= 10) throw new Error('roster too short');
        const to = state.season.clubs.filter(x => x.id !== club.id); const dest = to[Plus.rng(state, 'loanto' + p.id).int(0, to.length - 1)];
        club.roster = club.roster.filter(x => x.id !== p.id); if (Array.isArray(club.starters)) club.starters = club.starters.filter(id => id !== p.id);
        C.loans.push({ player: p, club: dest.name, back: state.year + 1 });
        return { club: dest.name };
      },
      scout(C, state, c) {
        coachOnly(state); if (C.reportWeek === state.year * 100 + state.week) throw new Error('report already done this week');
        const lvl = state.mkt && state.mkt.staff ? state.mkt.staff.scout || 0 : 0, err = [9, 6, 4, 2][Math.min(3, lvl)];
        const nx = CAA.PlusMatch ? CAA.PlusMatch.next(state) : null; if (!nx || !nx.opp) throw new Error('no opponent to scout');
        const best = nx.opp.roster.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 3), r = Plus.rng(state, 'scout');
        C.report = { opp: nx.opp.name, err, y: state.year, w: state.week, rows: best.map(p => { const off = r.int(-err, err); return { name: p.name, pos: p.pos, lo: p.ovr + off - err, hi: p.ovr + off + err }; }) };
        C.reportWeek = state.year * 100 + state.week;
        return C.report;
      }
    },
    view(C, state) {
      const cards = [], adv = advanced(state);
      if (adv) cards.push({ k: 'club.adv', v: { n: adv.n }, rows: [{ k: 'club.efg', v: { n: adv.efg } }, { k: 'club.ts', v: { n: adv.ts } }, { k: 'club.val', v: { n: adv.val } }, { k: 'club.pm', v: { n: (adv.pm > 0 ? '+' : '') + adv.pm } }, { k: 'club.usage', v: { n: adv.usage } }] });
      if (state.mode !== 'coach' || !state.coach) { if (Plus.club(state)) cards.push({ k: 'club.rotation', v: {}, list: rotation(state, 'normal').map(r => ({ k: r.starter ? 'club.rotS' : 'club.rotB', v: r })) }); return cards; }
      const opt = (op, ids, cur, pre) => ids.map(id => ({ op, a: { id }, k: pre + id, on: cur === id }));
      cards.push({ k: 'club.academy', v: { n: C.academy.length }, list: C.academy.map(p => ({ k: 'club.prospect', v: p })), acts: C.academy.flatMap(p => [{ op: 'club.promote', a: { id: p.id }, k: 'club.promote', v: { name: p.name }, dis: p.age < 16 }]) });
      const lvl = state.mkt && state.mkt.staff ? state.mkt.staff.scout || 0 : 0, done = C.reportWeek === state.year * 100 + state.week;
      cards.push({ k: 'club.scout', v: { lvl, err: [9, 6, 4, 2][Math.min(3, lvl)] }, s: C.report ? 'club.reportOf' : null, sv: C.report ? { opp: C.report.opp, err: C.report.err } : {}, list: C.report ? C.report.rows.map(r => ({ k: 'club.reportRow', v: r })) : [], acts: done ? [] : [{ op: 'club.scout', a: {}, k: 'club.scoutGo' }] });
      cards.push({ k: 'club.budget', v: {}, tr: { id: 'club.b' }, s: 'club.budgetNow', sv: { id: C.budget }, acts: opt('club.budget', Object.keys(BUDGETS), C.budget, 'club.b.') });
      const f = fin(state);
      if (f) cards.push({ k: 'club.fac', v: {}, rows: [{ k: 'club.facTraining', v: { n: f.fac.training, on: f.fac.training >= 3 ? 1 : 0 } }, { k: 'club.facMedical', v: { n: f.fac.medical } }, { k: 'club.facYouth', v: { n: f.fac.youth } }] });
      cards.push({ k: 'club.staff', v: {}, acts: Object.keys(STAFF).map(k => ({ op: 'club.staff', a: { id: k }, k: 'club.st.' + k, v: { n: STAFF[k].cost }, on: !!C.staff[k] })) });
      cards.push({ k: 'club.board', v: { n: Math.round(C.conf) }, bar: { v: C.conf, max: 100 }, rows: C.ult ? [{ k: 'club.ultRow', v: { won: C.ult.won, need: C.ult.need, left: C.ult.left } }] : [] });
      cards.push({ k: 'club.philo', v: {}, tr: { id: 'club.ph' }, s: C.philo ? 'club.philoNow' : 'club.philoPick', sv: { id: C.philo || '' }, acts: C.philoYear === state.year && C.philo ? [] : opt('club.philosophy', Object.keys(PHILOSOPHY), C.philo, 'club.ph.') });
      const club = Plus.club(state), young = club ? club.roster.filter(p => p.age <= 21) : [];
      cards.push({ k: 'club.loans', v: { n: C.loans.length }, list: C.loans.map(l => ({ k: 'club.loanRow', v: { name: l.player.name, club: l.club, ovr: l.player.ovr, y: l.back } })), acts: young.slice(0, 4).map(p => ({ op: 'club.loan', a: { id: p.id }, k: 'club.loanGo', v: { name: p.name }, dis: club.roster.length <= 10 })) });
      cards.push({ k: 'club.rotation', v: {}, tr: { id: 'club.rot' }, list: rotation(state, C.rot).map(r => ({ k: r.starter ? 'club.rotS' : 'club.rotB', v: r })), acts: opt('club.rotation', Object.keys(ROTATIONS), C.rot, 'club.rot.') });
      return cards;
    }
  });
  CAA.PlusClub = { BUDGETS, STAFF, PHILOSOPHY, ROTATIONS, advanced, rotation };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusClub;
})(typeof globalThis !== 'undefined' ? globalThis : this);
