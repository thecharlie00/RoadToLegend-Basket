'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Career = require('../src/domain/career.js');
const National = require('../src/domain/national.js');

test('club mode: found a club, upgrade facilities, real weekly finances and a board report', () => {
  let s = Career.createCareer({ seed: 'club-t', mode: 'coach', leagueId: 'es-ascenso-iberico', newClub: { name: 'Cerdanyola Aro', abbr: 'CDA', primary: '#ff7a1f', secondary: '#0b0d1c' } });
  const club = s.season.clubsById[s.clubId];
  assert.equal(club.name, 'Cerdanyola Aro'); assert.equal(club.custom.abbr, 'CDA');
  const cash0 = s.clubFin.cash;
  Career.clubOp(s, { op: 'upgrade', key: 'arena' });
  assert.equal(s.clubFin.fac.arena, 2); assert.ok(s.clubFin.cash < cash0);
  assert.throws(() => Career.clubOp(s, { op: 'upgrade', key: 'casino' }), /bad facility/);
  Career.simSeason(s); s = Career.resume(Career.serialize(s));
  const rep = s.clubFin.lastReport;
  assert.ok(rep && rep.tv > 0 && rep.wages > 0 && typeof rep.met === 'boolean');
  assert.equal(s.season.clubsById[s.clubId].name, 'Cerdanyola Aro');
});

test('cup at mid-season and national team windows plus a summer tournament', () => {
  let s = Career.createCareer({ seed: 'cup-nat', mode: 'player', leagueId: 'es-iberica-men', pos: 'SG', nationality: 'ID' }); // corte bajo: convocado
  Career.simSeason(s); s = Career.resume(Career.serialize(s));
  assert.ok(s.history[0].cup, 'cup winner recorded');
  assert.ok(s.national.caps >= 2);
  assert.equal(National.tournamentOf(2027, 'men'), 'world');
  assert.equal(National.tournamentOf(2028, 'women'), 'games');
  assert.equal(National.tournamentOf(1936, 'women'), null);
  assert.ok(s.national.last && s.national.last.year === 2027);
});

test('challenges award a medal; editor renames persist; quick career ends after ten seasons', () => {
  let s = Career.createCareer({ seed: 'chal-t', challenge: 'save' });
  assert.equal(s.mode, 'coach'); assert.equal(s.challenge.id, 'save');
  Career.editOp(s, { op: 'club', id: s.clubId, name: 'Mi Equipo' });
  Career.simSeason(s); s = Career.resume(Career.serialize(s));
  assert.ok(['gold', 'silver', 'bronze', 'none'].includes(s.challenge.medal));
  assert.equal(s.season.clubsById[s.clubId].name, 'Mi Equipo');
  let q = Career.createCareer({ seed: 'quick-t', mode: 'coach', route: 'eu-academy', quick: true });
  for (let i = 0; i < 10 && !q.careerOver; i++) Career.simSeason(q);
  assert.ok(q.careerOver && q.quickEnd);
  assert.ok(q.season.clubs.every(c => c.roster.length >= 12), 'rosters refilled every summer');
});

const Season = require('../src/domain/season.js');
const Names = require('../src/domain/names.js');
test('all the basketball world: 200+ fictional leagues in 140+ countries, every one playable', () => {
  const all = Season.leagueList();
  assert.ok(all.length >= 200, 'leagues ' + all.length);
  assert.ok(new Set(all.map(l => l.country)).size >= 140);
  assert.ok(all.filter(l => l.gender === 'f').length >= 60);
  for (const l of all) {
    const s = Season.createSeason(l.id, 'world-all');
    assert.equal(s.clubs.length, l.teams, l.id);
    assert.ok(s.clubs.every(c => c.roster.length >= 10), l.id);
  }
  assert.ok(!/^(Indigo|Alex|Blair|Casey)\b/.test(Names.generateName('x', 'UA').first), 'regional name pools');
});

test('a new national league and a college league play a full season', () => {
  for (const id of ['ru-nacional-men', 'us-universitaria-women']) {
    let s = Career.createCareer({ seed: 'w-' + id, mode: 'player', leagueId: id, pos: 'PG' });
    Career.simSeason(s); s = Career.resume(Career.serialize(s));
    assert.equal(s.year, 2027, id);
    assert.ok(s.history[0].champion, id);
  }
});

test('coach market: sign, release and staff with real cash; staff costs each week', () => {
  let s = Career.createCareer({ seed: 'mk-t', mode: 'coach', route: 'eu-academy' });
  const v = Career.summary(s).transfers, cash0 = s.clubFin.cash, n0 = v.roster.length;
  assert.ok(v.open && v.list.length >= 5);
  const it = v.list.find(x => x.fee <= cash0);
  Career.marketOp(s, { op: 'sign', id: it.id });
  assert.equal(s.season.clubsById[s.clubId].roster.length, n0 + 1);
  assert.throws(() => Career.marketOp(s, { op: 'sign', id: it.id }), /already signed|not available/);
  Career.marketOp(s, { op: 'staff', role: 'scout', level: 2 });
  assert.equal(Career.summary(s).transfers.list.length, 9, 'scout widens the list');
  Career.marketOp(s, { op: 'release', id: it.id });
  s = Career.resume(Career.serialize(s));
  assert.equal(s.mkt.staff.scout, 2); assert.ok(s.clubFin.cash < cash0);
  assert.throws(() => Career.marketOp(s, { op: 'staff', role: 'chef', level: 1 }), /bad role/);
});

const ContentI18n = require('../src/domain/content-i18n.js');
const Social = require('../src/domain/social.js');
test('narrative content ships in French, German and Italian', () => {
  for (const f of ['events', 'achievements', 'press', 'guide', 'shop']) {
    const raw = JSON.stringify(require('../data/content/' + f + '.json'));
    const pairs = raw.match(/"en":"[^"]/g).length;
    for (const l of ['fr', 'de', 'it']) assert.equal((raw.match(new RegExp('"' + l + '":', 'g')) || []).length, pairs, f + ' ' + l);
  }
  const s = Career.createCareer({ seed: 'i18n-t', mode: 'player', route: 'eu-academy' });
  const posts = Social.weekly(s, { us: 80, them: 70, opponent: 'Rivales', pts: 30 });
  assert.ok(posts.every(p => p.text.fr && p.text.de && p.text.it && !/\{\w+\}/.test(p.text.de)));
  assert.equal(ContentI18n.tr('it', 'Spain'), 'Spagna');
});

test('pet parity: exotic species, six needs, growth, routes, contest tiers, supplies and album', () => {
  const s = Career.createCareer({ seed: 'pet2', mode: 'player', route: 'eu-academy' });
  assert.throws(() => Career.petOp(s, { op: 'adopt', species: 'capybara' }), /not enough cash/);
  s.life.cash += 20000;
  Career.petOp(s, { op: 'adopt', species: 'capybara', name: 'Zen' });
  const Pet = require('../src/domain/pet.js');
  assert.ok(Pet.TRAITS.includes(s.pet.trait));
  const now = new Date(2026, 11, 3, 12).getTime();
  s.pet.thirst = 50; Career.petOp(s, { op: 'act', action: 'water', now }); Career.petOp(s, { op: 'act', action: 'brush', now });
  assert.equal(s.pet.thirst, 100, 'no weekly care limit any more');
  Career.petOp(s, { op: 'supply', item: 'toy_frisbee' });
  Career.petOp(s, { op: 'act', action: 'play', toy: 'toy_frisbee', now });
  assert.throws(() => Career.petOp(s, { op: 'act', action: 'walk', route: 'arena', now }), /route locked/);
  assert.throws(() => Career.petOp(s, { op: 'contest', tier: 'national' }), /locked/);
  for (let w = 0; w < 40; w++) { if (s.life.pendingEvent) Career.chooseEvent(s, 'a'); Career.advanceWeek(s, { type: 'play' }); }
  assert.notEqual(Pet.stageOf(s.pet), 'baby');
  assert.ok(s.pet.album.some(m => m.key === 'grew'));
  const fish = Career.createCareer({ seed: 'pet3', mode: 'player' }); Career.petOp(fish, { op: 'adopt', species: 'fish' });
  assert.throws(() => Career.petOp(fish, { op: 'act', action: 'walk' }), /does not walk/);
  assert.ok(Career.validate(Career.resume(Career.serialize(s))).ok);
});

test('minigames parity: difficulty, weekly challenges, All-Star contest vs league players, faces', () => {
  const s = Career.createCareer({ seed: 'mg2', mode: 'player', route: 'eu-academy' });
  assert.equal(Career.arcadeChallenges(s).length, 3);
  Career.arcadeStart(s, { type: 'dunk', contest: true });
  const r = Career.arcadeFinish(s, { auto: true });
  assert.equal(r.contest.rivals.length, 3); assert.ok(r.contest.place >= 1 && r.contest.place <= 4);
  assert.throws(() => Career.arcadeStart(s, { type: 'dunk', contest: true }), /already played/);
  const Arcade = require('../src/match/arcade.js');
  assert.ok(Arcade.roundSpec('freeThrow', 'x:hard', 0, 0).width < Arcade.roundSpec('freeThrow', 'x:easy', 0, 0).width);
  const Faces = require('../src/render/faces.js');
  assert.deepEqual(Faces.vector({ id: 'p1', name: 'A', nationality: 'SN' }), Faces.vector({ id: 'p1', name: 'A', nationality: 'SN' }));
  assert.match(Faces.svg({ id: 'p1', name: 'A' }), /^<svg/);
});
