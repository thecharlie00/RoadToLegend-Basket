(function (root) {
  'use strict';
  // Carrera+ · Bloque 1: Dinastías (ideas 1–10 del informe 44). Amplía Familia y Dinastías (family.js): el relevo
  // generacional ya existía; aquí se añade lo que hace que una saga se sienta como tal.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const { clamp } = Plus;
  // Genes heredables: [id, atributos que suben, de dónde vienen]. +2 por atributo, para siempre en esa generación.
  const GENES = {
    scorer: ['tiroMedia', 'tiroTriple'], vision: ['pase', 'vision'], wingspan: ['rebDef', 'tapon'], winner: ['clutch', 'liderazgo'],
    hops: ['salto', 'mate'], motor: ['resistencia', 'velocidad'], lefty: ['manejo', 'bandeja'], iron: ['durabilidad', 'fuerza'], wall: ['defExterior', 'defInterior'], ice: ['tiroLibre', 'clutch']
  };
  const SURPRISE = ['hops', 'motor', 'lefty', 'iron', 'ice'];
  const RANKS = [[0, 'r0'], [60, 'r1'], [150, 'r2'], [300, 'r3'], [550, 'r4'], [900, 'r5']];
  const FOCUS = { shoot: ['tiroCerca', 'tiroMedia', 'tiroTriple'], inside: ['poste', 'mate', 'rebOf'], play: ['pase', 'vision', 'manejo'], defense: ['defExterior', 'robo', 'tapon'], athletic: ['velocidad', 'salto', 'resistencia'], mind: ['lectura', 'clutch', 'liderazgo'] };

  const fam = state => (CAA.Family ? CAA.Family.ensure(state) : (state.family || { legends: [], generation: 1 }));
  function legendScore(l) { return Math.round((l.titles || 0) * 30 + (l.awards || 0) * 12 + (l.seasons || 0) * 3 + ((l.totals && l.totals.pts) || 0) / 200 + Math.max(0, (l.peak || 0) - 60) * 1.5); }
  function currentScore(state) {
    const c = Plus.life(state).counters || {}, p = state.player, t = (p && p.career && p.career.totals) || {};
    return Math.round((c.titles || 0) * 30 + ((c.mvps || 0) + (c.allStarWins || 0)) * 12 + (state.history || []).length * 3 + (t.pts || 0) / 200 + Math.max(0, ((c.ovr || (p ? p.ovr : 0)) || 0) - 60) * 1.5 + (c.cups || 0) * 10);
  }
  function score(state) { return fam(state).legends.reduce((s, l) => s + legendScore(l), 0) + currentScore(state); }
  function rankOf(sc) { let r = RANKS[0], next = null; for (let i = 0; i < RANKS.length; i++) if (sc >= RANKS[i][0]) { r = RANKS[i]; next = RANKS[i + 1] || null; } return { id: r[1], min: r[0], next: next ? next[0] : null }; }
  function lastLegend(state) { const L = fam(state).legends; return L.length ? L[L.length - 1] : null; }
  function bestLegendPts(state) { return fam(state).legends.reduce((m, l) => Math.max(m, (l.totals && l.totals.pts) || 0), 0); }
  function log(D, state, k, v) { D.log.push(Object.assign({ k, y: state.year, w: state.week }, v || {})); if (D.log.length > 12) D.log.shift(); Plus.news(state, 'dyn.' + k, v); }
  function genesFor(state, legend) {
    const r = Plus.rng(state, 'genes:' + fam(state).generation), gp = Math.max(1, (legend.totals && legend.totals.gp) || 1), t = legend.totals || {};
    const w = { scorer: (t.pts || 0) / gp, vision: ((t.ast || 0) / gp) * 2.2, wingspan: ((t.reb || 0) / gp) * 1.6, winner: (legend.titles || 0) * 4 + 1, wall: 2 };
    const ranked = Object.keys(w).sort((a, b) => w[b] - w[a]);
    const out = [ranked[0], ranked[1]];
    if (r.float() < 0.25) { const s = SURPRISE.filter(g => !out.includes(g)); out.push(s[r.int(0, s.length - 1)]); }
    return out;
  }

  Plus.register({
    id: 'dyn',
    ensure(D) {
      for (const k of ['genes', 'trophies', 'jerseys', 'log']) if (!Array.isArray(D[k])) D[k] = [];
      if (!D.flags || typeof D.flags !== 'object') D.flags = {};
      if (!D.seen || typeof D.seen !== 'object') D.seen = {};
      if (!D.mentor || typeof D.mentor !== 'object') D.mentor = { focus: null, year: null, acc: {}, gained: {} };
      for (const k of ['pressure', 'streak', 'lastFame', 'bad']) if (!Number.isFinite(D[k])) D[k] = 0;
    },
    week(D, state) {
      const life = Plus.life(state), p = state.player, legend = lastLegend(state);
      D.lastFame = life.fame || 0;
      D.pressure = Math.max(0, D.pressure - 0.4);
      // Mentor: el padre o la madre retirada entrena la faceta elegida (poco a poco, tope de +3 por atributo y temporada).
      const M = D.mentor;
      if (p && legend && M.focus && M.year === state.year && FOCUS[M.focus]) for (const a of FOCUS[M.focus]) {
        M.acc[a] = (M.acc[a] || 0) + 0.12; M.gained[a] = M.gained[a] || 0;
        if (M.acc[a] >= 1 && M.gained[a] < 3 && p.attrs[a] < 99) { p.attrs[a]++; M.acc[a] -= 1; M.gained[a]++; }
      }
      // Club de la familia: jugar donde jugó tu saga se nota en la grada.
      const famClub = fam(state).legends.some(l => l.lastClub === state.clubId);
      D.familyClub = famClub;
      if (famClub && state.week % 6 === 0) Plus.effects(state, { fans: 1 });
      if (famClub && state.week % 4 === 0 && p) Plus.effects(state, { morale: 1 });
    },
    game(D, state, ctx) {
      const e = ctx.entry, legend = lastLegend(state), gen = fam(state).generation;
      if (!e || e.dnp || !state.player) return;
      // Presión del apellido: se espera más de quien viene de una leyenda.
      const expPts = Math.round(6 + D.pressure / 8);
      if (D.pressure > 5) {
        if (e.pts >= expPts + 5) { D.pressure = Math.max(0, D.pressure - 2); D.bad = 0; Plus.effects(state, { fame: 1 }); }
        else if (e.pts < expPts) { D.bad++; if (D.bad >= 3) { D.bad = 0; Plus.effects(state, { morale: -1 }); log(D, state, 'pressureBad', { n: expPts }); } }
      }
      // Sucesos de dinastía.
      if (legend && !D.flags.vsOld && e.opp === legend.lastClubName && state.clubId !== legend.lastClub) { D.flags.vsOld = state.year; Plus.effects(state, { morale: 2 }); log(D, state, 'vsOld', { club: e.opp }); }
      if (gen >= 3 && e.home && D.flags.stands !== state.year) { D.flags.stands = state.year; log(D, state, 'stands', {}); }
      const best = bestLegendPts(state), t = state.player.career.totals || {};
      if (best > 0 && !D.flags.record && (t.pts || 0) > best) { D.flags.record = state.year; Plus.effects(state, { fame: 3 }); log(D, state, 'record', { n: best }); }
    },
    season(D, state) {
      const c = Plus.life(state).counters || {}, gen = fam(state).generation;
      const kinds = [['titles', 'title'], ['cups', 'cup'], ['euros', 'euro'], ['supercups', 'super'], ['mvps', 'mvp'], ['allStarWins', 'allstar'], ['medals', 'medal']];
      let titled = false;
      for (const [ck, k] of kinds) {
        const now = c[ck] || 0, before = D.seen[ck] || 0;
        for (let i = before; i < now; i++) D.trophies.push({ g: gen, y: state.year - 1, k, who: state.player ? state.player.name : (state.coach ? state.coach.name : '') });
        if (ck === 'titles' && now > before) titled = true;
        D.seen[ck] = now;
      }
      if (D.trophies.length > 80) D.trophies.splice(0, D.trophies.length - 80);
      if (titled && !D.flags['gen' + gen + 'title'] && gen > 1) { D.flags['gen' + gen + 'title'] = state.year; log(D, state, 'sagaTitle', { g: gen }); }
      // Dinastía de club: tres títulos seguidos. Prestigio para los tuyos, los rivales se refuerzan contra ti.
      D.streak = titled ? D.streak + 1 : 0;
      const was = !!D.dynasty;
      D.dynasty = D.streak >= 3;
      if (D.dynasty && !was) {
        log(D, state, 'clubDynasty', { n: D.streak });
        Plus.effects(state, { fame: 5 });
        if (state.coach) state.coach.trust = clamp((state.coach.trust || 60) + 6, 0, 100);
      }
      if (state.season && state.season.clubs) {
        const rivals = state.season.clubs.filter(x => x.id !== state.clubId).sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 3);
        for (const r of rivals) { if (D.dynasty) r.plusTeam = { defExterior: 2, defInterior: 2, lectura: 1 }; else delete r.plusTeam; }
      }
    },
    event(D, state, name, d) {
      if (name === 'retire' && d.legend) {
        const l = d.legend;
        if ((l.seasons || 0) >= 6 && (l.titles || 0) >= 1 && l.number != null && !D.jerseys.some(j => j.club === l.lastClub && j.name === l.name)) { D.jerseys.push({ name: l.name, number: l.number, club: l.lastClub, clubName: l.lastClubName, y: state.year }); log(D, state, 'jersey', { name: l.name, n: l.number, club: l.lastClubName }); }
      }
      if (name === 'heir' && d.legend) {
        const l = d.legend, f = fam(state), p = state.player;
        // Hereda apellido, parte de la fama, los genes y la presión de la leyenda.
        if (p && f.surname && !String(p.name).endsWith(' ' + f.surname)) p.name = String(p.name).split(' ')[0] + ' ' + f.surname;
        const life = Plus.life(state);
        life.fame = clamp(Math.max(life.fame || 0, Math.round((D.lastFame || 0) * 0.3)), 0, 100);
        D.genes = genesFor(state, l);
        D.pressure = clamp(Math.round(legendScore(l) / 5), 0, 70);
        D.mentor = { focus: null, year: null, acc: {}, gained: {} };
        D.flags = {}; D.bad = 0; D.seen = {};
        log(D, state, 'heir', { name: p ? p.name : '', legend: l.name, g: f.generation });
      }
    },
    mods(D, state) {
      const pl = {}, tm = {};
      if (state.player) for (const g of D.genes) for (const a of GENES[g] || []) pl[a] = (pl[a] || 0) + 2;
      if (state.player && D.mentor.focus && D.mentor.year === state.year && lastLegend(state)) for (const a of FOCUS[D.mentor.focus] || []) pl[a] = (pl[a] || 0) + 1;
      if (D.flags.stands === state.year && state.player) pl.clutch = (pl.clutch || 0) + 1;
      if (D.dynasty) { tm.liderazgo = 1; tm.clutch = 1; }
      if (D.familyClub) tm.liderazgo = (tm.liderazgo || 0) + 1;
      return { player: pl, team: tm };
    },
    ops: {
      mentor(D, state, cfg) {
        if (!lastLegend(state) || !state.player) throw new Error('no mentor available');
        if (!FOCUS[cfg.focus]) throw new Error('unknown focus');
        if (D.mentor.year === state.year && D.mentor.focus) throw new Error('mentor already chosen this season');
        D.mentor = { focus: cfg.focus, year: state.year, acc: {}, gained: {} };
        return { focus: cfg.focus };
      }
    },
    view(D, state) {
      const f = fam(state), sc = score(state), rk = rankOf(sc), legend = lastLegend(state), p = state.player;
      const tree = f.legends.map((l, i) => ({ k: 'dyn.treeRow', v: { g: l.generation || i + 1, name: l.name, seasons: l.seasons || 0, titles: l.titles || 0, club: l.lastClubName || '', coach: l.becameCoach ? 1 : 0 } }));
      tree.push({ k: 'dyn.treeNow', v: { g: f.generation, name: p ? p.name : (state.coach ? state.coach.name : ''), seasons: (state.history || []).length } });
      const cards = [
        { k: 'dyn.score', tr: { rank: 'dyn.rank' }, v: { n: sc, rank: rk.id }, bar: rk.next ? { v: sc - rk.min, max: rk.next - rk.min } : null, rows: [{ k: 'dyn.rankNow', v: { rank: rk.id } }].concat(rk.next ? [{ k: 'dyn.rankNext', v: { n: rk.next - sc } }] : []) },
        { k: 'dyn.tree', list: tree }
      ];
      if (D.genes.length) cards.push({ k: 'dyn.genes', tr: { g: 'dyn.g', a: 'attr' }, list: D.genes.map(g => ({ k: 'dyn.gene', v: { g, a: (GENES[g] || []).join(','), n: 2 } })) });
      if (D.pressure > 5) cards.push({ k: 'dyn.pressure', tr: { lvl: 'dyn.lvl' }, v: { lvl: D.pressure > 40 ? 'hi' : D.pressure > 20 ? 'mid' : 'lo', n: Math.round(6 + D.pressure / 8) } });
      if (legend && p) {
        const chosen = D.mentor.year === state.year ? D.mentor.focus : null;
        cards.push({ k: 'dyn.mentor', tr: { focus: 'dyn.focus' }, v: { name: legend.name }, s: chosen ? 'dyn.mentorOn' : 'dyn.mentorPick', sv: { focus: chosen || '' }, acts: chosen ? [] : Object.keys(FOCUS).map(fk => ({ op: 'dyn.mentor', a: { focus: fk }, k: 'dyn.focus.' + fk })) });
      }
      cards.push({ k: 'dyn.trophies', tr: { k: 'dyn.tk' }, v: { n: D.trophies.length }, list: D.trophies.slice(-12).reverse().map(t => ({ k: 'dyn.trophy', v: t })) });
      const clubRows = [{ k: D.dynasty ? 'dyn.isDynasty' : 'dyn.streak', v: { n: D.streak } }];
      if (D.familyClub) clubRows.push({ k: 'dyn.familyClub', v: {} });
      for (const j of D.jerseys) clubRows.push({ k: 'dyn.jerseyRow', v: { name: j.name, n: j.number, club: j.clubName || '' } });
      cards.push({ k: 'dyn.club', rows: clubRows });
      if (D.log.length) cards.push({ k: 'dyn.log', list: D.log.slice().reverse().map(e => ({ k: 'n.dyn.' + e.k, v: e })) });
      return cards;
    }
  });
  CAA.PlusDynasty = { GENES, FOCUS, RANKS, score, rankOf, legendScore, genesFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusDynasty;
})(typeof globalThis !== 'undefined' ? globalThis : this);
