(function (root) {
  'use strict';
  // Carrera+ · Bloque 6: Vida y relaciones (ideas 56–65 del informe 44). Ya existían el agente (estrella, familiar o
  // tú mismo, con comisión), la pareja y los hijos (family.js), el patrocinio y los rumores en la red social. Aquí:
  // lealtad del agente con posible traición, citas con tu pareja, amigos de la infancia que piden favores, exigencias
  // del patrocinador, línea de ropa, reputación por ciudad, casa propia, vacaciones, rumores de fichaje con respuesta
  // y el documental de tu carrera.
  const CAA = root.CAA = root.CAA || {};
  const Plus = CAA.Plus || (typeof require === 'function' ? require('./plus.js') : null);
  const { clamp } = Plus;
  const HOUSES = { flat: { cost: 40000, load: 1, morale: 0 }, house: { cost: 150000, load: 2, morale: 1 }, mansion: { cost: 600000, load: 3, morale: 2 } };
  const VACATIONS = { beach: { cost: 2500, morale: 5 }, mountain: { cost: 2000, morale: 4 }, hometown: { cost: 500, morale: 3 } };
  const FAVORS = ['tickets', 'loan', 'charity', 'shirt'];
  const BRAND_COST = 20000;
  const cityOf = name => String(name || '').split(' ').filter(w => w.length > 2 && !/^(CB|BC|FC|CD|SD|AS|SL|Basket|Baloncesto|Club|Real)$/i.test(w))[0] || String(name || '').split(' ')[0] || '—';
  function friendNames(state) { const nat = state.player ? state.player.nationality : 'ES'; const N = CAA.Names; return [0, 1, 2].map(i => N ? N.generateName(state.seed + ':friend:' + i, nat, i === 1 ? 'f' : 'm').first : 'Amigo ' + (i + 1)); }
  function log(L, state, k, v) { L.log.push(Object.assign({ k, y: state.year, w: state.week }, v || {})); if (L.log.length > 12) L.log.shift(); }

  Plus.register({
    id: 'life',
    ensure(L, state) {
      if (!Number.isFinite(L.agentLoyal)) L.agentLoyal = 70;
      if (!Array.isArray(L.friends)) L.friends = state.player ? friendNames(state).map(n => ({ name: n, f: 60 })) : [];
      if (!L.favor || typeof L.favor !== 'object') L.favor = null;
      if (!L.demand || typeof L.demand !== 'object') L.demand = null;
      if (!L.brand || typeof L.brand !== 'object') L.brand = null;
      if (!L.rep || typeof L.rep !== 'object') L.rep = {};
      if (!HOUSES[L.house]) L.house = null;
      if (!L.rumor || typeof L.rumor !== 'object') L.rumor = null;
      if (!Array.isArray(L.docs)) L.docs = [];
      if (!Array.isArray(L.log)) L.log = [];
      for (const k of ['dateWeek', 'vacYear', 'lastClub']) if (L[k] == null) L[k] = k === 'lastClub' ? null : -1;
    },
    week(L, state, ctx) {
      const life = Plus.life(state), p = state.player, club = Plus.club(state), r = k => Plus.rng(state, 'life:' + k);
      if (!club) return;
      // Reputación por ciudad: sube con victorias en tu ciudad; si te marchas, la antigua te lo recuerda.
      const city = cityOf(club.name);
      if (L.lastClub && L.lastClub !== club.id && L.lastCity && L.lastCity !== city) { L.rep[L.lastCity] = clamp((L.rep[L.lastCity] || 0) - 15, -50, 50); log(L, state, 'leftCity', { city: L.lastCity }); }
      L.lastClub = club.id; L.lastCity = city;
      if (ctx.entry) L.rep[city] = clamp((L.rep[city] || 0) + (ctx.entry.won ? 0.8 : -0.3), -50, 50);
      const cities = Object.keys(L.rep); if (cities.length > 10) delete L.rep[cities[0]];
      // Casa: descanso y moral.
      if (L.house && p) { p.load = Math.max(0, (p.load || 0) - HOUSES[L.house].load); if (HOUSES[L.house].morale && state.week % 4 === 0) Plus.effects(state, { morale: HOUSES[L.house].morale }); }
      // Línea de ropa: ventas semanales según tu fama.
      if (L.brand) { const sales = Math.round((life.fame || 0) * 12 * (1 + L.brand.lines * 0.15)); life.cash = (life.cash || 0) + sales; L.brand.total += sales; }
      if (!p) return;
      // Agente: la lealtad baja si le ignoras; muy baja puede traicionarte (se queda una parte del dinero).
      if (life.agent && life.agent !== 'self') {
        L.agentLoyal = clamp(L.agentLoyal - (life.agent === 'star' ? 0.8 : 0.3), 0, 100);
        if (L.agentLoyal < 20 && r('betray').float() < 0.15) { const loss = Math.round((life.cash || 0) * 0.08); life.cash -= loss; L.agentLoyal = 45; log(L, state, 'betray', { n: loss }); Plus.news(state, 'life.betray', { n: loss }); }
      }
      // Amigos de la infancia: de vez en cuando piden un favor.
      if (!L.favor && L.friends.length && r('favor').float() < 0.1) { const f = L.friends[r('favorw').int(0, L.friends.length - 1)]; L.favor = { name: f.name, k: FAVORS[r('favork').int(0, FAVORS.length - 1)], cost: [300, 1500, 800, 0][r('favorc').int(0, 3)] }; }
      // Patrocinador: cada 8 semanas, una exigencia.
      if (life.sponsor && !L.demand && state.week % 8 === 4) L.demand = r('dem').float() < 0.5 ? { k: 'event' } : { k: 'perf', need: 12, left: 4, sum: 0 };
      if (L.demand && L.demand.k === 'perf' && ctx.entry && !ctx.entry.dnp) {
        L.demand.sum += ctx.entry.pts || 0; L.demand.left--;
        if (L.demand.left <= 0) { const ok = L.demand.sum / 4 >= L.demand.need; Plus.effects(state, ok ? { cash: 2000 } : { cash: -1500, fame: -1 }); log(L, state, ok ? 'sponsorOk' : 'sponsorBad', {}); L.demand = null; }
      }
      // Rumor de fichaje cuando destacas.
      if (!L.rumor && p.ovr >= 70 && r('rumor').float() < 0.08) { const others = state.season.clubs.filter(c => c.id !== club.id).sort((a, b) => (b.rating || 0) - (a.rating || 0)); const big = others[r('rumorc').int(0, Math.min(3, others.length - 1))]; if (big) L.rumor = { club: big.name, w: state.week }; }
      if (L.rumor && state.week - L.rumor.w > 3) L.rumor = null;
    },
    event(L, state, name, d) {
      if (name === 'retire' && d.legend) {
        const l = d.legend, t = l.totals || {};
        const doc = { name: l.name, y: state.year, seasons: l.seasons || 0, titles: l.titles || 0, pts: t.pts || 0, club: l.lastClubName || '', ch: [] };
        doc.ch.push({ k: 'origin' }, { k: 'rise', n: Math.round((t.pts || 0) / Math.max(1, t.gp || 1) * 10) / 10 });
        if (doc.titles) doc.ch.push({ k: 'glory', n: doc.titles });
        doc.ch.push({ k: 'goodbye', club: doc.club });
        L.docs.push(doc); if (L.docs.length > 6) L.docs.shift();
        Plus.news(state, 'life.doc', { name: l.name });
      }
    },
    mods(L, state) {
      const club = Plus.club(state); if (!club || !state.player) return {};
      const rep = L.rep[cityOf(club.name)] || 0, pl = {};
      if (rep >= 30) pl.liderazgo = 1;
      if (rep <= -20) pl.clutch = -1;
      return { player: pl };
    },
    ops: {
      agentTalk(L, state) { const life = Plus.life(state); if (!life.agent || life.agent === 'self') throw new Error('no agent'); if ((life.cash || 0) < 500) throw new Error('not enough cash'); life.cash -= 500; L.agentLoyal = clamp(L.agentLoyal + 20, 0, 100); },
      agentFire(L, state) { const life = Plus.life(state); if (!life.agent || life.agent === 'self') throw new Error('no agent'); life.agent = 'self'; L.agentLoyal = 70; log(L, state, 'fired', {}); },
      date(L, state) {
        const f = state.family; if (!f || !f.partner) throw new Error('no partner');
        if (L.dateWeek === state.year * 100 + state.week) throw new Error('already had a date this week');
        const life = Plus.life(state); if ((life.cash || 0) < 200) throw new Error('not enough cash');
        life.cash -= 200; f.partner.happiness = clamp((f.partner.happiness || 60) + 8, 0, 100); Plus.effects(state, { morale: 1 }); L.dateWeek = state.year * 100 + state.week;
      },
      favor(L, state, c) {
        if (!L.favor) throw new Error('no favor pending');
        const fr = L.friends.find(x => x.name === L.favor.name), life = Plus.life(state);
        if (c.yes) { if ((life.cash || 0) < L.favor.cost) throw new Error('not enough cash'); life.cash -= L.favor.cost; if (fr) fr.f = clamp(fr.f + 15, 0, 100); Plus.effects(state, { morale: 1 }); log(L, state, 'favorYes', { name: L.favor.name }); }
        else { if (fr) fr.f = clamp(fr.f - 12, 0, 100); log(L, state, 'favorNo', { name: L.favor.name }); }
        L.favor = null;
      },
      sponsorEvent(L, state) { if (!L.demand || L.demand.k !== 'event') throw new Error('no sponsor event'); Plus.effects(state, { cash: 1500, fame: 1, morale: -1 }); if (state.player) state.player.load = Math.min(100, (state.player.load || 0) + 5); log(L, state, 'sponsorEvent', {}); L.demand = null; },
      sponsorSkip(L, state) { if (!L.demand || L.demand.k !== 'event') throw new Error('no sponsor event'); Plus.effects(state, { cash: -1000 }); log(L, state, 'sponsorBad', {}); L.demand = null; },
      brand(L, state) {
        const life = Plus.life(state);
        if (L.brand) { if ((life.cash || 0) < 8000) throw new Error('not enough cash'); life.cash -= 8000; L.brand.lines++; return { lines: L.brand.lines }; }
        if ((life.fame || 0) < 40) throw new Error('not famous enough'); if ((life.cash || 0) < BRAND_COST) throw new Error('not enough cash');
        life.cash -= BRAND_COST; L.brand = { y: state.year, lines: 1, total: 0 }; Plus.news(state, 'life.brand', {}); return { lines: 1 };
      },
      house(L, state, c) {
        const H = HOUSES[c.id]; if (!H) throw new Error('unknown house');
        const order = Object.keys(HOUSES); if (L.house && order.indexOf(c.id) <= order.indexOf(L.house)) throw new Error('you already have a better house');
        const life = Plus.life(state); if ((life.cash || 0) < H.cost) throw new Error('not enough cash');
        life.cash -= H.cost; L.house = c.id; log(L, state, 'house', { h: c.id });
      },
      vacation(L, state, c) {
        const V = VACATIONS[c.id]; if (!V) throw new Error('unknown destination'); if (state.week > 2) throw new Error('vacations only in the summer'); if (L.vacYear === state.year) throw new Error('vacation already taken');
        const life = Plus.life(state); if ((life.cash || 0) < V.cost) throw new Error('not enough cash');
        life.cash -= V.cost; Plus.effects(state, { morale: V.morale }); if (state.family && state.family.partner) state.family.partner.happiness = clamp(state.family.partner.happiness + 10, 0, 100);
        L.vacYear = state.year; log(L, state, 'vacation', { dest: c.id });
      },
      rumor(L, state, c) {
        if (!L.rumor || !state.player) throw new Error('no rumor');
        const p = state.player;
        if (c.id === 'deny') { p.coachTrust = clamp((p.coachTrust || 50) + 3, 0, 100); Plus.effects(state, { fans: 1 }); }
        else { p.coachTrust = clamp((p.coachTrust || 50) - 5, 0, 100); Plus.effects(state, { fame: 2 }); }
        log(L, state, c.id === 'deny' ? 'rumorDeny' : 'rumorFlirt', { club: L.rumor.club }); L.rumor = null;
      }
    },
    view(L, state) {
      const life = Plus.life(state), cards = [], p = state.player;
      if (p && life.agent && life.agent !== 'self') cards.push({ k: 'life.agent', tr: { a: 'life.ag' }, v: { a: life.agent, n: Math.round(L.agentLoyal) }, bar: { v: L.agentLoyal, max: 100 }, acts: [{ op: 'life.agentTalk', a: {}, k: 'life.agentTalk', dis: (life.cash || 0) < 500 }, { op: 'life.agentFire', a: {}, k: 'life.agentFire' }] });
      const f = state.family;
      if (f && f.partner) cards.push({ k: 'life.partner', v: { name: f.partner.name, n: Math.round(f.partner.happiness) }, bar: { v: f.partner.happiness, max: 100 }, acts: [{ op: 'life.date', a: {}, k: 'life.dateGo', dis: L.dateWeek === state.year * 100 + state.week || (life.cash || 0) < 200 }] });
      if (L.friends.length) cards.push({ k: 'life.friends', v: {}, list: L.friends.map(x => ({ k: 'life.friendRow', v: { name: x.name, n: Math.round(x.f) } })), s: L.favor ? 'life.favorAsk' : null, sv: L.favor ? { name: L.favor.name, f: L.favor.k, n: L.favor.cost } : {}, tr: { f: 'life.fv' }, acts: L.favor ? [{ op: 'life.favor', a: { yes: true }, k: 'life.favorYes', v: { n: L.favor.cost } }, { op: 'life.favor', a: { yes: false }, k: 'life.favorNo' }] : [] });
      if (life.sponsor) cards.push({ k: 'life.sponsor', v: {}, s: L.demand ? (L.demand.k === 'event' ? 'life.demEvent' : 'life.demPerf') : 'life.demNone', sv: L.demand ? { need: L.demand.need, left: L.demand.left } : {}, acts: L.demand && L.demand.k === 'event' ? [{ op: 'life.sponsorEvent', a: {}, k: 'life.goEvent' }, { op: 'life.sponsorSkip', a: {}, k: 'life.skipEvent' }] : [] });
      if (p) cards.push({ k: 'life.brand', v: { n: BRAND_COST }, s: L.brand ? 'life.brandOn' : null, sv: L.brand ? { lines: L.brand.lines, total: L.brand.total } : {}, acts: [{ op: 'life.brand', a: {}, k: L.brand ? 'life.brandMore' : 'life.brandGo', dis: L.brand ? (life.cash || 0) < 8000 : (life.fame || 0) < 40 || (life.cash || 0) < BRAND_COST }] });
      const reps = Object.entries(L.rep).sort((a, b) => b[1] - a[1]);
      if (reps.length) cards.push({ k: 'life.rep', v: {}, list: reps.map(([city, n]) => ({ k: n >= 30 ? 'life.repIdol' : n <= -20 ? 'life.repHated' : 'life.repRow', v: { city, n: Math.round(n) } })) });
      cards.push({ k: 'life.house', tr: { h: 'life.h' }, v: { h: L.house || 'none' }, acts: Object.keys(HOUSES).map(id => ({ op: 'life.house', a: { id }, k: 'life.buyHouse', tr: { h: 'life.h' }, v: { h: id, n: HOUSES[id].cost }, on: L.house === id, dis: L.house === id || (L.house && Object.keys(HOUSES).indexOf(id) <= Object.keys(HOUSES).indexOf(L.house)) || (life.cash || 0) < HOUSES[id].cost })) });
      const sum = state.week <= 2;
      cards.push({ k: 'life.vacation', v: {}, s: L.vacYear === state.year ? 'life.vacDone' : !sum ? 'life.vacWait' : null, acts: sum && L.vacYear !== state.year ? Object.keys(VACATIONS).map(id => ({ op: 'life.vacation', a: { id }, k: 'life.vac.' + id, v: { n: VACATIONS[id].cost }, dis: (life.cash || 0) < VACATIONS[id].cost })) : [] });
      if (L.rumor) cards.push({ k: 'life.rumor', v: { club: L.rumor.club }, acts: [{ op: 'life.rumor', a: { id: 'deny' }, k: 'life.deny' }, { op: 'life.rumor', a: { id: 'flirt' }, k: 'life.flirt' }] });
      for (const d of L.docs.slice().reverse()) cards.push({ k: 'life.doc', v: d, list: d.ch.map(c => ({ k: 'life.ch.' + c.k, v: Object.assign({ name: d.name }, c) })) });
      if (L.log.length) cards.push({ k: 'life.log', v: {}, list: L.log.slice().reverse().map(x => ({ k: 'life.ev.' + x.k, tr: { h: 'life.h', dest: 'life.vd' }, v: x })) });
      return cards;
    }
  });
  CAA.PlusLife = { HOUSES, VACATIONS, cityOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = CAA.PlusLife;
})(typeof globalThis !== 'undefined' ? globalThis : this);
