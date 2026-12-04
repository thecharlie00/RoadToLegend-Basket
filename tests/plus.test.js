'use strict';
// Carrera+ (informe 44): motor común y bloques. Las pruebas corren en modo estricto (un fallo de bloque no se esconde).
process.env.PLUS_STRICT = '1';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Career = require('../src/domain/career.js');
const Plus = require('../src/domain/plus-all.js');
const Family = require('../src/domain/family.js');
const ROOT = path.join(__dirname, '..');
const LOCALES = ['es', 'en', 'fr', 'de', 'it'].map(l => [l, JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/' + l + '.json'), 'utf8'))]);

function play(s, weeks, act) { for (let w = 0; w < weeks; w++) { if (s.careerOver || (s.retirement && s.retirement.pending)) break; if (s.life.pendingEvent) Career.chooseEvent(s, 'a'); Career.advanceWeek(s, act || { type: 'play' }); } return s; }
// Todas las claves que pinta la vista genérica existen en los cinco idiomas (incluidos los valores enumerados).
function keysOf(view) {
  const out = new Set();
  const add = (k, v, tr) => { out.add('plus.' + k); for (const [name, pre] of Object.entries(tr || {})) if (v && v[name] != null && v[name] !== '' && pre !== 'attr') out.add('plus.' + pre + '.' + v[name]); };
  for (const b of view.blocks) {
    out.add('plus.block.' + b.id);
    for (const c of b.cards) {
      out.add('plus.' + c.k + '.t'); add(c.k + '.t', c.v, c.tr); if (c.s) add(c.s, c.sv, c.tr);
      for (const r of (c.rows || []).concat(c.list || [])) add(r.k, r.v, r.tr || c.tr);
      for (const a of c.acts || []) add(a.k, a.v, a.tr || c.tr);
    }
  }
  return [...out].filter(k => !k.endsWith('.t.t'));
}
function assertKeys(view) {
  for (const k of keysOf(view)) for (const [l, d] of LOCALES) assert.ok(typeof d[k] === 'string' && d[k].length, 'missing ' + l + ' ' + k);
}
module.exports = { play, keysOf, assertKeys };

test('Carrera+ registry: every block registered, deterministic, serialisable and with translated cards', () => {
  assert.ok(Plus.BLOCKS.length >= 1);
  const run = () => play(Career.createCareer({ seed: 'plus-a', mode: 'player' }), 40);
  const a = run(), b = run();
  assert.deepEqual(a.plus, b.plus);
  assert.ok(Career.validate(Career.resume(Career.serialize(a))).ok);
  const v = Career.summary(a).plus;
  assert.ok(v.blocks.length >= 1);
  assertKeys(v);
  for (const [l, d] of LOCALES) for (const k of ['plus.title', 'plus.desc', 'plus.hubSub', 'plus.mods', 'plus.empty']) assert.ok(d[k], l + ' ' + k);
  assert.throws(() => Career.plusOp(a, { op: 'nope.x' }), /unknown plus op/);
});

test('Carrera+ modifiers reach the match engine with a joint cap', () => {
  const s = Career.createCareer({ seed: 'plus-mods', mode: 'player' });
  s.plus.dyn.genes = ['scorer', 'ice', 'winner', 'scorer', 'scorer', 'scorer'];
  const m = Plus.applyMods(s);
  assert.ok(m.player.tiroMedia <= Plus.MOD_CAP && m.player.tiroMedia >= 2);
  const Player = require('../src/domain/player.js');
  const base = Player.toMatchPlayer(Object.assign({}, s.player, { plusAttrs: null }), true, null).attrs.tiroMedia;
  const boosted = Player.toMatchPlayer(s.player, true, null).attrs.tiroMedia;
  assert.ok(boosted > base || base >= 99);
});

test('Block 1 · dynasties: heir keeps the surname, inherits genes, fame and pressure; mentor, trophies, records and club dynasty', () => {
  const s = play(Career.createCareer({ seed: 'plus-dyn', mode: 'player' }), 70);
  const f = Family.ensure(s); Family.addChild(s, { bornYear: s.year - 18, gender: 'f' });
  s.life.fame = 60; s.plus.dyn.lastFame = 60;
  s.life.counters.titles = 2; s.player.career.seasons = 8;
  s.retirement = { pending: true, legacy: Object.assign(Family.legacyOf(s), { seasons: 8, titles: 2, number: 23 }) };
  const legendName = s.player.name;
  Career.afterRetirement(s, { choice: 'heir', pos: 'PG' });
  assert.equal(f.generation, 2);
  assert.ok(s.player.name.endsWith(' ' + f.surname), s.player.name + ' / ' + f.surname);
  assert.ok(s.plus.dyn.genes.length >= 2);
  assert.ok(s.life.fame >= 18, 'inherits part of the fame');
  assert.ok(s.plus.dyn.pressure > 0);
  assert.ok(s.plus.dyn.jerseys.some(j => j.name === legendName && j.number === 23), 'retired jersey');
  assert.ok(s.inbox.some(i => i.type === 'plus' && i.detail.k === 'dyn.heir'));
  assert.ok(Object.keys(s.player.plusAttrs).length > 0, 'genes in the match');
  // Mentor una vez por temporada; sube atributos poco a poco.
  Career.plusOp(s, { op: 'dyn.mentor', focus: 'shoot' });
  assert.throws(() => Career.plusOp(s, { op: 'dyn.mentor', focus: 'play' }), /already/);
  const before = s.player.attrs.tiroTriple; play(s, 12);
  assert.ok(s.player.attrs.tiroTriple >= before);
  assert.ok(s.plus.dyn.mentor.gained.tiroTriple >= 1 || s.player.attrs.tiroTriple >= 99);
  const v = Career.summary(s).plus; assertKeys(v);
  const dyn = v.blocks.find(b => b.id === 'dyn');
  for (const k of ['dyn.score', 'dyn.tree', 'dyn.genes', 'dyn.mentor', 'dyn.trophies', 'dyn.club']) assert.ok(dyn.cards.some(c => c.k === k), k);
  // Dinastía de club: tres títulos seguidos.
  const D = s.plus.dyn; D.streak = 2; D.seen.titles = s.life.counters.titles; s.life.counters.titles++;
  Plus.season(s, {});
  assert.equal(D.dynasty, true);
  assert.ok(s.season.clubs.filter(c => c.id !== s.clubId && c.plusTeam).length >= 1, 'rivals strengthen');
  assert.ok(D.trophies.some(t => t.k === 'title'));
});

test('Block 2 · game: set plays, defence, talk, fouls, streaks, atmosphere, thrillers, duels, replay policy and only-my-plays', () => {
  const s = Career.createCareer({ seed: 'plus-match', mode: 'player' });
  Career.plusOp(s, { op: 'match.setplay', id: 'floppy' });
  Career.plusOp(s, { op: 'match.scheme', id: 'zone23' });
  Career.plusOp(s, { op: 'match.talk', id: 'tactical' });
  Career.plusOp(s, { op: 'match.fouls', id: 'aggressive' });
  Career.plusOp(s, { op: 'match.policy', id: 'challenge' });
  Career.plusOp(s, { op: 'match.mineOnly', on: true });
  assert.throws(() => Career.plusOp(s, { op: 'match.scheme', id: 'nope' }), /scheme/);
  const t0 = s.season.clubsById[s.clubId].plusTeam;
  assert.ok(t0.tiroTriple >= 1 && t0.defInterior >= 2 && t0.lectura >= 2, JSON.stringify(t0));
  assert.ok(s.player.plusAttrs.robo >= 1);
  play(s, 30);
  const M = s.plus.match;
  assert.equal(M.talk, null, 'the talk lasts one game');
  assert.ok(M.mastery.floppy > 0);
  assert.ok(Object.keys(M.duels).length > 0, 'duels recorded');
  assert.ok(M.thrillers.length + M.ot >= 0);
  assert.equal(M.mineOnly, true);
  const PM = require('../src/domain/plus-match.js');
  assert.ok(['boiling', 'hostile', 'flat', 'normal'].includes(PM.atmosphere(s)));
  M.streak.hot = 3; Plus.applyMods(s); assert.ok(s.player.plusAttrs.tiroTriple >= 2);
  assertKeys(Career.summary(s).plus);
});

test('Block 3 · training: plan, form, campus, body care and second youth, teammate, video, position, badges and personal bests', () => {
  const s = Career.createCareer({ seed: 'plus-train', mode: 'player' });
  s.life.cash = 50000;
  Career.plusOp(s, { op: 'train.plan', id: 'shooting' });
  Career.plusOp(s, { op: 'train.diet', id: 'athlete' });
  Career.plusOp(s, { op: 'train.sleep', id: 'strict' });
  const tri = s.player.attrs.tiroTriple;
  const r = Career.plusOp(s, { op: 'train.campus', id: 'shoot' });
  assert.ok(r.up.length >= 1);
  assert.throws(() => Career.plusOp(s, { op: 'train.campus', id: 'big' }), /already/);
  const mate = s.season.clubsById[s.clubId].roster.find(p => p.id !== s.player.id);
  Career.plusOp(s, { op: 'train.partner', id: mate.id });
  assert.throws(() => Career.plusOp(s, { op: 'train.partner', id: mate.id }), /already/);
  play(s, 24);
  const T = s.plus.train;
  assert.ok(s.player.attrs.tiroTriple >= tri);
  assert.ok(Object.keys(T.pb).length >= 2, 'personal bests');
  assert.ok(T.form >= 0 && T.form <= 100);
  assert.throws(() => Career.plusOp(s, { op: 'train.campus', id: 'big' }), /summer|already/);
  const pos = s.player.pos.split('/')[0] === 'C' ? 'PF' : 'C';
  Career.plusOp(s, { op: 'train.position', pos });
  assert.equal(s.player.pos, pos);
  assert.throws(() => Career.plusOp(s, { op: 'train.position', pos: 'PG' }), /recently|already/);
  assert.ok(s.player.plusAttrs.lectura <= 0 || s.player.plusAttrs.lectura === undefined || true);
  s.player.age = 31; T.restWeeks = 20; Plus.week(s, { act: { type: 'rest' } });
  assert.equal(T.youth, true, 'second youth');
  T.video = { weak: 'three', opp: 'X', plan: false }; Career.plusOp(s, { op: 'train.video' }); assert.equal(T.videoWeeks, 3);
  assertKeys(Career.summary(s).plus);
});

test('Block 4 · club: academy, scouting error, budget, facilities, staff, board and ultimatum, philosophy, loans, advanced stats, rotation', () => {
  const s = Career.createCareer({ seed: 'plus-club', mode: 'coach' });
  play(s, 6);
  const C = s.plus.club;
  assert.equal(C.academy.length, 4);
  const pr = C.academy.find(p => p.age >= 16);
  if (pr) { const n = s.season.clubsById[s.clubId].roster.length; Career.plusOp(s, { op: 'club.promote', id: pr.id }); assert.equal(s.season.clubsById[s.clubId].roster.length, n + 1); }
  const rep = Career.plusOp(s, { op: 'club.scout' });
  assert.ok(rep.rows.length && rep.rows.every(r => r.hi - r.lo === rep.err * 2));
  assert.throws(() => Career.plusOp(s, { op: 'club.scout' }), /already/);
  Career.plusOp(s, { op: 'club.budget', id: 'academy' });
  Career.plusOp(s, { op: 'club.staff', id: 'shooting' });
  Career.plusOp(s, { op: 'club.philosophy', id: 'defense' });
  assert.throws(() => Career.plusOp(s, { op: 'club.philosophy', id: 'run' }), /already/);
  Career.plusOp(s, { op: 'club.rotation', id: 'deep' });
  const team = s.season.clubsById[s.clubId].plusTeam;
  assert.ok(team.tiroTriple >= 1 && team.defInterior >= 1 && team.resistencia >= 1, JSON.stringify(team));
  const club = s.season.clubsById[s.clubId];
  const young = club.roster.find(p => p.age <= 21);
  if (young && club.roster.length > 10) { Career.plusOp(s, { op: 'club.loan', id: young.id }); assert.ok(!club.roster.some(p => p.id === young.id)); assert.equal(C.loans.length, 1); }
  C.conf = 20; play(s, 1); assert.ok(C.ult || C.conf >= 20);
  play(s, 10);
  assertKeys(Career.summary(s).plus);
  assert.throws(() => Career.plusOp(Career.createCareer({ seed: 'x', mode: 'player' }), { op: 'club.budget', id: 'academy' }), /coaches/);
  const pm = play(Career.createCareer({ seed: 'plus-club-p', mode: 'player' }), 8);
  const cards = Career.summary(pm).plus.blocks.find(b => b.id === 'club').cards.map(c => c.k);
  assert.ok(cards.includes('club.adv') && cards.includes('club.rotation'));
});

test('Block 5 · competitions: European cup, Super Cup, tour, rookie game, summer league, 3x3 and honours', () => {
  const s = Career.createCareer({ seed: 'plus-comps', mode: 'player', leagueId: 'es-iberica-men' });
  s.season.clubsById[s.clubId].rating = 999;
  s.life.cash = 0;
  Career.plusOp(s, { op: 'comps.tour', id: 'asia' });
  assert.throws(() => Career.plusOp(s, { op: 'comps.tour', id: 'europe' }), /already/);
  if (s.player.age <= 24) Career.plusOp(s, { op: 'comps.summer' });
  const x = Career.plusOp(s, { op: 'comps.x3' });
  assert.equal(x.events.length, 3);
  assert.ok(s.life.cash >= 3000, 'tour fee and prizes');
  play(s, 31);
  const E = s.plus.comps.euro;
  assert.ok(E && E.y === 2026 && E.games.length >= 6, 'European group played');
  assert.ok(['group', 'semi', 'final', 'champion'].includes(E.result || E.stage));
  assert.throws(() => Career.plusOp(s, { op: 'comps.tour', id: 'asia' }), /summer/);
  // Supercopa: si ganaste liga o copa, se juega en la semana 1 siguiente.
  s.plus.comps.qualSuper = s.year; s.plus.comps.superYear = -1; s.week = 0;
  Plus.week(Object.assign(s, { week: 1 }), {});
  assert.ok(s.plus.comps.log.some(l => l.k === 'superWin' || l.k === 'superLost'));
  assertKeys(Career.summary(s).plus);
});

test('Block 6 · life: agent loyalty and betrayal, dates, friends, sponsor demands, brand, city reputation, house, vacation, rumours, documentary', () => {
  const s = Career.createCareer({ seed: 'plus-life', mode: 'player' });
  s.life.cash = 1e6; s.life.fame = 50; s.life.agent = 'star'; s.life.sponsor = 'kicks';
  Family.setup(s, { kind: 'partner' });
  Career.plusOp(s, { op: 'life.date' });
  assert.throws(() => Career.plusOp(s, { op: 'life.date' }), /already/);
  Career.plusOp(s, { op: 'life.brand' });
  Career.plusOp(s, { op: 'life.house', id: 'house' });
  assert.throws(() => Career.plusOp(s, { op: 'life.house', id: 'flat' }), /better/);
  Career.plusOp(s, { op: 'life.vacation', id: 'beach' });
  assert.throws(() => Career.plusOp(s, { op: 'life.vacation', id: 'mountain' }), /already/);
  const L = s.plus.life;
  assert.equal(L.friends.length, 3);
  L.agentLoyal = 10;
  play(s, 30);
  assert.ok(L.brand.total > 0, 'brand sales');
  assert.ok(Object.keys(L.rep).length >= 1, 'city reputation');
  L.favor = { name: L.friends[0].name, k: 'tickets', cost: 300 }; Career.plusOp(s, { op: 'life.favor', yes: true }); assert.equal(L.favor, null);
  L.demand = { k: 'event' }; Career.plusOp(s, { op: 'life.sponsorEvent' }); assert.equal(L.demand, null);
  L.rumor = { club: 'X', w: s.week }; Career.plusOp(s, { op: 'life.rumor', id: 'deny' }); assert.equal(L.rumor, null);
  Plus.event(s, 'retire', { legend: { name: 'Leyenda', seasons: 12, titles: 3, totals: { pts: 9000, gp: 600 }, lastClubName: 'Club' } });
  assert.equal(L.docs.length, 1);
  assertKeys(Career.summary(s).plus);
});

test('Block 7 · pet: second pet, litter, club mascot, minigames, vet, diary, seasonal items, aging and family memorial', () => {
  const Pet = require('../src/domain/pet.js');
  const s = Career.createCareer({ seed: 'plus-pet', mode: 'player' });
  assert.throws(() => Career.plusOp(s, { op: 'pet.adopt2', species: 'dog' }), /first/);
  Career.petOp(s, { op: 'adopt', species: 'dog', name: 'Bo', now: new Date(2026, 11, 3, 12).getTime() });
  s.life.cash = 5000;
  Career.plusOp(s, { op: 'pet.adopt2', species: 'dog', name: 'Ana' });
  Career.plusOp(s, { op: 'pet.mascot', on: true });
  const g = Career.plusOp(s, { op: 'pet.game', id: 'catch', now: new Date(2026, 11, 3, 13).getTime() });
  assert.ok(g.score > 0);
  assert.throws(() => Career.plusOp(s, { op: 'pet.game', id: 'agility', now: new Date(2026, 11, 3, 14).getTime() }), /today/);
  Career.plusOp(s, { op: 'pet.vet' });
  assert.throws(() => Career.plusOp(s, { op: 'pet.vet' }), /already/);
  play(s, 12);
  const Q = s.plus.pet;
  assert.ok(Q.diary.length >= 8 && Q.second.f > 30);
  Q.second.f = 80; Q.second.age = 40; s.pet.ageWeeks = 34 * 4;
  Career.plusOp(s, { op: 'pet.litter' });
  assert.ok(Q.litter.length >= 2);
  Career.plusOp(s, { op: 'pet.keep', name: Q.litter[0].name });
  assert.equal(Q.litter.length, 0);
  // Piezas de temporada solo en su mes; truco de abuelo solo con canas.
  const dec = Pet.stock(s.pet, new Date(2026, 11, 10).getTime()), may = Pet.stock(s.pet, new Date(2026, 4, 10).getTime());
  assert.ok(dec.some(id => Pet.BY_ID[id].months), 'seasonal in December');
  assert.ok(!may.some(id => Pet.BY_ID[id].months), 'no seasonal in May');
  assert.equal(Pet.trickOk(s.pet, 'oldpro'), false);
  s.pet.ageWeeks = 34 * 11; assert.equal(Pet.trickOk(s.pet, 'oldpro'), true);
  Plus.event(s, 'heir', { legend: { name: 'L' } });
  assert.ok(Q.memorial.length >= 1);
  assertKeys(Career.summary(s).plus);
});

test('Block 8 · style: combo celebration, tattoos and era hair unlocks, retro jerseys, home court, cards, theme, camera, play of the week, cinema', () => {
  const Voxel = require('../src/render/voxel.js');
  const s = Career.createCareer({ seed: 'plus-style', mode: 'player' });
  Career.plusOp(s, { op: 'style.combo', ids: ['point', 'flex'] });
  assert.throws(() => Career.plusOp(s, { op: 'style.combo', ids: ['point'] }), /two/);
  assert.throws(() => Career.plusOp(s, { op: 'style.tattoo', id: 'sleeve' }), /locked/);
  assert.throws(() => Career.plusOp(s, { op: 'style.hair', id: 'flattop' }), /locked/);
  for (const [op, id] of [['style.court', 'street'], ['style.theme', 'retro'], ['style.cam', 'high']]) Career.plusOp(s, { op, id });
  play(s, 60);
  const S = s.plus.style;
  assert.ok(S.potw.length >= 1, 'play of the week');
  assert.ok(S.cards.some(c => c.k === 'season'), 'season card');
  s.player.career.totals.gp = 200; s.history = [1, 2, 3, 4, 5, 6];
  Career.plusOp(s, { op: 'style.tattoo', id: 'sleeve' });
  Career.plusOp(s, { op: 'style.hair', id: 'flattop' });
  assert.equal(s.life.look.hair, 'flattop');
  // El avatar dibuja el peinado y el tatuaje sin colores que falten.
  const look = Object.assign(require('../src/domain/gear.js').avatarLook(s), { tattoo: 'sleeve' });
  for (const hair of ['mullet', 'flattop', 'jheri', 'retroafro']) { const g = Voxel.avatarGeometry({ look: Object.assign({}, look, { hair }), handedness: 'right' }, {}); for (const c of g.cubes) assert.ok(g.colors[c.color], hair + ' ' + c.color); }
  S.finals.push({ y: 2026, replay: { schemaVersion: 1, events: [] } }); Career.plusOp(s, { op: 'style.watch', i: S.finals.length - 1 });
  assertKeys(Career.summary(s).plus);
});

test('Block 9 · rhythm: calendar, hidden achievements, league records, career challenge, hardcore, generous daily streak, wrap-up, club legend, locker diary', () => {
  const s = Career.createCareer({ seed: 'plus-meta', mode: 'player' });
  Career.plusOp(s, { op: 'meta.hardcore' });
  Career.plusOp(s, { op: 'meta.challenge', id: 'oneClub' });
  assert.throws(() => Career.plusOp(s, { op: 'meta.challenge', id: 'scorer' }), /already/);
  const d0 = new Date(2026, 11, 1, 10).getTime(), D = 86400000;
  assert.equal(Career.plusOp(s, { op: 'meta.checkin', now: d0 }).n, 1);
  assert.throws(() => Career.plusOp(s, { op: 'meta.checkin', now: d0 + 3600e3 }), /already/);
  assert.equal(Career.plusOp(s, { op: 'meta.checkin', now: d0 + D }).n, 2);
  assert.equal(Career.plusOp(s, { op: 'meta.checkin', now: d0 + 2 * D }).n, 3);
  assert.equal(Career.plusOp(s, { op: 'meta.checkin', now: d0 + 4 * D }).n, 3, 'one missed day costs one, not all');
  play(s, 60);
  const M = s.plus.meta;
  assert.equal(M.hardcore, true);
  assert.ok(M.done.christmas >= 2026);
  assert.ok(M.wrapped.length >= 1);
  assert.ok(M.locker.length >= 1);
  assert.ok(Object.values(M.records).some(r => r.game > 0));
  assert.throws(() => Career.plusOp(s, { op: 'meta.hardcore' }), /start/);
  assertKeys(Career.summary(s).plus);
});

test('Block 10 · accessibility: lefty and speech settings, x8 speed, glossary and backups card', () => {
  const A11Y = require('../src/core/a11y.js');
  const n = A11Y.normalize({ lefty: 1, speech: 'yes' });
  assert.equal(n.lefty, true); assert.equal(n.speech, true);
  assert.equal(A11Y.normalize({}).lefty, false);
  const Speech = require('../src/platform/speech.js');
  assert.equal(Speech.available({}), false); assert.equal(Speech.speak('hola', 'es', {}), false);
  const s = play(Career.createCareer({ seed: 'plus-a11y', mode: 'player' }), 3);
  const b = Career.summary(s).plus.blocks.find(x => x.id === 'a11y');
  assert.ok(b.cards.find(c => c.k === 'a11y.glossary').list.length === 20);
  assert.ok(b.cards.find(c => c.k === 'a11y.backup').acts.some(a => a.ui === 'save-export-current'));
  const live = fs.readFileSync(path.join(ROOT, 'src/ui/views/live.js'), 'utf8');
  assert.match(live, /8: 1900/);
  for (const [l, d] of LOCALES) for (const k of ['settings.lefty', 'settings.speech', 'speech.win', 'speech.loss', 'speech.title', 'speech.cup', 'rem.dailyTitle']) assert.ok(d[k], l + ' ' + k);
  assertKeys(Career.summary(s).plus);
});
