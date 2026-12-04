(function (root) {
  'use strict';
  // Carrera+ · Bloque 7: Mascota (ideas 66–75 del informe 44). La mascota 5.6 (pet.js) ya vive en tiempo real con
  // trucos, vestidor, paseos y concursos local/comarcal/nacional. Aquí: una segunda mascota con relación entre ambas,
  // camadas, mascota oficial del club, minijuegos, diario, chequeos del veterinario, piezas de temporada (pet.js),
  // envejecimiento visible y truco de abuelo (pet.js y petvox.js) y el recuerdo de las mascotas en la dinastía.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const Pet = CAA.Pet || (typeof require === 'function' ? require('./pet.js') : null);
  const { clamp } = Plus;
  const SECOND = ['dog', 'cat', 'bunny', 'hamster', 'turtle', 'fish'];
  const GAMES = { catch: { trait: 'act', energy: 15 }, agility: { trait: 'cur', energy: 20 } };
  const VET_COST = 250;
  const NAMES = ['Bote', 'Rebote', 'Triple', 'Tapón', 'Mate', 'Pívot', 'Base', 'Alero', 'Zona', 'Gancho', 'Bandeja', 'Swish'];
  function log(Q, state, k, v) { Q.log.push(Object.assign({ k, y: state.year, w: state.week }, v || {})); if (Q.log.length > 10) Q.log.shift(); }
  const pet = state => state.pet && state.pet.v === 2 ? state.pet : null;

  Plus.register({
    id: 'pet',
    ensure(Q) {
      if (!Q.second || typeof Q.second !== 'object') Q.second = null;
      for (const k of ['litter', 'diary', 'memorial', 'log']) if (!Array.isArray(Q[k])) Q[k] = [];
      if (!Q.best || typeof Q.best !== 'object') Q.best = {};
      Q.mascot = !!Q.mascot;
      for (const k of ['vetYear', 'gameDay']) if (!Number.isFinite(Q[k])) Q[k] = -1;
    },
    week(Q, state, ctx) {
      const P = pet(state); if (!P) return;
      // Segunda mascota: la amistad entre las dos crece y anima a la principal.
      if (Q.second) { Q.second.f = clamp(Q.second.f + (P.happiness >= 50 ? 4 : 1), 0, 100); Q.second.age++; if (Q.second.f >= 50) P.fun = clamp(P.fun + 3, 0, 100); }
      // Diario: una línea por semana según cómo está.
      const ex = Pet.expr(Pet.peek(P, P.t || 0));
      Q.diary.push({ y: state.year, w: state.week, ex, need: (Pet.need(P)[0]) || null }); if (Q.diary.length > 8) Q.diary.shift();
      // Mascota del club: en los partidos de casa anima a la grada si está contenta.
      if (Q.mascot && ctx.entry && ctx.entry.home && P.happiness >= 55) { Plus.effects(state, state.week % 3 === 0 ? { fans: 1 } : {}); }
    },
    event(Q, state, name, d) {
      if (name === 'heir' || name === 'retire') {
        const P = pet(state); if (!P || name !== 'heir') return;
        const gen = (state.family && state.family.generation) || 1;
        if (!Q.memorial.some(m => m.name === P.name && m.g === gen - 1)) Q.memorial.push({ name: P.name, species: P.species, g: gen - 1, age: Math.round((P.ageWeeks || 0) / 34) });
        if (Q.second) Q.memorial.push({ name: Q.second.name, species: Q.second.species, g: gen - 1, age: Math.round(Q.second.age / 34) });
      }
    },
    mods(Q, state) {
      const P = pet(state); if (!P || !Q.mascot) return {};
      const nx = CAA.PlusMatch ? CAA.PlusMatch.next(state) : null;
      return nx && nx.home && P.happiness >= 55 ? { team: { clutch: 1 } } : {};
    },
    ops: {
      adopt2(Q, state, c) {
        const P = pet(state); if (!P) throw new Error('adopt your first pet first');
        if (Q.second) throw new Error('already has a second pet');
        if (!SECOND.includes(c.species)) throw new Error('unknown species');
        const name = String(c.name || '').replace(/[<>]/g, '').trim().slice(0, 20) || NAMES[Plus.rng(state, 'p2n').int(0, NAMES.length - 1)];
        Q.second = { species: c.species, name, f: 30, age: 0, coat: 'nat' };
        log(Q, state, 'adopt2', { name, s: c.species });
        return Q.second;
      },
      litter(Q, state) {
        const P = pet(state); if (!P || !Q.second) throw new Error('two pets needed');
        if (Q.second.species !== P.species) throw new Error('same species needed');
        if (Q.second.f < 70) throw new Error('they are not close enough yet');
        if (Pet.stageOf(P) === 'baby' || Pet.stageOf(P) === 'young' || Q.second.age < 34) throw new Error('they are too young');
        if (Q.litter.length) throw new Error('there is already a litter');
        const r = Plus.rng(state, 'litter'), n = 2 + r.int(0, 1), coats = Pet.COATS.filter(x => !x.lock).map(x => x.id);
        for (let i = 0; i < n; i++) Q.litter.push({ name: NAMES[r.int(0, NAMES.length - 1)] + ' ' + (i + 1), species: P.species, coat: r.float() < 0.5 ? P.coat : coats[r.int(0, coats.length - 1)] });
        log(Q, state, 'litter', { n });
        return { n };
      },
      giveAway(Q, state, c) { const i = Q.litter.findIndex(x => x.name === c.name); if (i < 0) throw new Error('unknown puppy'); Q.litter.splice(i, 1); Plus.effects(state, { fans: 1 }); log(Q, state, 'gave', { name: c.name }); },
      keep(Q, state, c) {
        const i = Q.litter.findIndex(x => x.name === c.name); if (i < 0) throw new Error('unknown puppy');
        const pup = Q.litter.splice(i, 1)[0];
        if (Q.second) Q.memorial.push({ name: Q.second.name, species: Q.second.species, g: (state.family && state.family.generation) || 1, age: Math.round(Q.second.age / 34), retired: true });
        Q.second = { species: pup.species, name: pup.name, f: 60, age: 0, coat: pup.coat };
        Q.litter = []; log(Q, state, 'kept', { name: pup.name });
      },
      mascot(Q, state, c) { if (!pet(state)) throw new Error('no pet'); Q.mascot = !!c.on; },
      game(Q, state, c) {
        const P = pet(state), G = GAMES[c.id]; if (!P) throw new Error('no pet'); if (!G) throw new Error('unknown game');
        const day = Pet.dayKey(c.now || P.t || 1);
        if (Q.gameDay === day) throw new Error('already played today');
        if (P.energy < G.energy) throw new Error('pet is too tired');
        const r = Plus.rng(state, 'pg' + day + c.id), sc = Math.round(30 + (P.pers[G.trait] || 0.5) * 40 + P.bond * 0.2 + r.int(0, 20));
        P.energy = clamp(P.energy - G.energy, 0, 100); P.fun = clamp(P.fun + 15, 0, 100);
        Q.gameDay = day; const best = Q.best[c.id] || 0; if (sc > best) Q.best[c.id] = sc;
        const life = Plus.life(state); life.style = (life.style || 0) + Math.round(sc / 25); if (sc >= 80) P.inv.treats = (P.inv.treats || 0) + 1;
        return { score: sc, best: Q.best[c.id] };
      },
      vet(Q, state) {
        const P = pet(state); if (!P) throw new Error('no pet'); if (Q.vetYear === state.year) throw new Error('checkup already done this season');
        const life = Plus.life(state); if ((life.cash || 0) < VET_COST) throw new Error('not enough cash');
        life.cash -= VET_COST; Q.vetYear = state.year; P.bond = clamp(P.bond + 2, 0, 100);
        const tip = Pet.need(P)[0] || (P.shine < 0.5 ? 'brush' : 'ok');
        log(Q, state, 'vet', { tip });
        return { tip };
      }
    },
    view(Q, state) {
      const P = pet(state), cards = [];
      if (!P) return [{ k: 'pet.none', v: {} }];
      cards.push({ k: 'pet.second', tr: { s: 'pet.sp' }, v: Q.second ? { name: Q.second.name, s: Q.second.species, f: Math.round(Q.second.f) } : {}, s: Q.second ? 'pet.secondOn' : 'pet.secondNo', sv: Q.second ? { main: P.name, f: Math.round(Q.second.f) } : {}, bar: Q.second ? { v: Q.second.f, max: 100 } : null, acts: Q.second ? (Q.second.species === P.species && !Q.litter.length ? [{ op: 'pet.litter', a: {}, k: 'pet.litterGo', dis: Q.second.f < 70 }] : []) : SECOND.map(s => ({ op: 'pet.adopt2', a: { species: s }, k: 'pet.adoptS', tr: { s: 'pet.sp' }, v: { s } })) });
      if (Q.litter.length) cards.push({ k: 'pet.litter', v: { n: Q.litter.length }, list: Q.litter.map(p => ({ k: 'pet.pup', v: p })), acts: Q.litter.flatMap(p => [{ op: 'pet.keep', a: { name: p.name }, k: 'pet.keepGo', v: { name: p.name } }, { op: 'pet.giveAway', a: { name: p.name }, k: 'pet.giveGo', v: { name: p.name } }]) });
      cards.push({ k: 'pet.mascot', v: { name: P.name }, acts: [{ op: 'pet.mascot', a: { on: !Q.mascot }, k: Q.mascot ? 'pet.mascotOff' : 'pet.mascotOn', on: Q.mascot }] });
      cards.push({ k: 'pet.games', v: {}, list: Object.keys(GAMES).map(g => ({ k: 'pet.bestRow', tr: { g: 'pet.g' }, v: { g, n: Q.best[g] || 0 } })), acts: Object.keys(GAMES).map(g => ({ op: 'pet.game', a: { id: g }, k: 'pet.g.' + g, dis: P.energy < GAMES[g].energy })) });
      cards.push({ k: 'pet.vet', v: { n: VET_COST }, s: Q.vetYear === state.year ? 'pet.vetDone' : null, acts: Q.vetYear === state.year ? [] : [{ op: 'pet.vet', a: {}, k: 'pet.vetGo', dis: (Plus.life(state).cash || 0) < VET_COST }] });
      cards.push({ k: 'pet.aging', tr: { st: 'pet.stage' }, v: { name: P.name, st: Pet.stageOf(P) }, s: Pet.stageOf(P) === 'senior' ? 'pet.agingSenior' : 'pet.agingYoung' });
      if (Q.diary.length) cards.push({ k: 'pet.diary', v: { name: P.name }, list: Q.diary.slice().reverse().map(d => ({ k: 'pet.day.' + d.ex, v: { name: P.name, w: d.w } })) });
      if (Q.memorial.length) cards.push({ k: 'pet.memorial', v: {}, list: Q.memorial.map(m => ({ k: 'pet.memRow', tr: { s: 'pet.sp' }, v: { name: m.name, s: m.species, g: m.g, age: m.age } })) });
      if (Q.log.length) cards.push({ k: 'pet.log', v: {}, list: Q.log.slice().reverse().map(x => ({ k: 'pet.ev.' + x.k, tr: { s: 'pet.sp', tip: 'pet.tip' }, v: x })) });
      return cards;
    }
  });
  CAA.PlusPet = { SECOND, GAMES, VET_COST };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusPet;
})(typeof globalThis !== 'undefined' ? globalThis : this);
