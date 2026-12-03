'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const Voxel = require('../src/render/voxel.js');
const Pet = require('../src/domain/pet.js');
const PetVox = require('../src/render/petvox.js');

function freshLife(cash) { return { cash: cash == null ? 10000 : cash, style: 500, fans: 0, achievements: [] }; }
function petState(patch, species = 'dog') {
  const state = { seed: 'voxel-pet', year: 2026, week: 1, rng: { n: 0 }, life: freshLife() };
  Pet.adopt(state, { species, name: 'Rebote' }, freshLife(1e6));
  Object.assign(state.pet, patch || {});
  return state;
}
const T0 = new Date(2026, 11, 3, 12, 0).getTime();

test('pet content mirrors the football 5.6 roster: 13 species, 8 slots, tagged accessories, decor and tricks', () => {
  assert.equal(Object.keys(Pet.SPECIES).length, 13);
  for (const exotic of ['parrot', 'hedgehog', 'fennec', 'capybara', 'iguana', 'python', 'tarantula']) assert.equal(Pet.SPECIES[exotic].exotic, true, exotic);
  assert.equal(Pet.COATS.length, 10);
  assert.equal(Pet.BACKGROUNDS.length, 7);
  assert.deepEqual(Pet.SLOTS, ['head', 'face', 'neck', 'body', 'back', 'feet', 'tail', 'toy']);
  assert.ok(Pet.ITEMS.length >= 55, 'accessories ' + Pet.ITEMS.length);
  for (const sl of Pet.SLOTS) assert.ok(Pet.ITEMS.some(i => i.slot === sl), sl);
  for (const i of Pet.ITEMS) { assert.ok(i.tags.length && i.tags.every(g => Pet.TAGS.includes(g)), i.id); assert.ok(['c', 'r', 'e', 'l'].includes(i.rarity), i.id); }
  assert.ok(Pet.TRICKS.length >= 19 && Pet.TRICKS.some(t => t.bond));
  assert.ok(Pet.DECOR.some(d => d.fixed) && Pet.DECOR.some(d => d.un) && Pet.DECOR.some(d => d.price > 0));
  const keys = ['pet.free', 'pet.noDeath', 'pet.views', 'pet.tricksHow', 'pet.rewardNow', 'pet.shopToday', 'pet.likesTitle'];
  for (const sp of Object.keys(Pet.SPECIES)) keys.push('pet.species.' + sp);
  for (const c of Pet.COATS) keys.push('pet.coat.' + c.id);
  for (const b of Pet.BACKGROUNDS) keys.push('pet.bg.' + b.id);
  for (const i of Pet.ITEMS) { keys.push('pet.item.' + i.id); if (i.un) keys.push('pet.un.' + i.un); }
  for (const d of Pet.DECOR) keys.push('pet.decor.' + d.id);
  for (const t of Pet.TRICKS) keys.push('pet.trick.' + t.id);
  for (const s of Pet.SLOTS) keys.push('pet.slot.' + s);
  for (const g of Pet.TAGS) keys.push('pet.tag.' + g);
  for (const z of Pet.ZONES) keys.push('pet.zone.' + z);
  for (const n of Pet.NEEDS.concat('ok')) keys.push('pet.needs.' + n);
  for (const v of ['care', 'tricks', 'out', 'style', 'shop', 'info']) keys.push('pet.view.' + v);
  for (const e of ['sleep', 'sad', 'tired', 'happy', 'content', 'curious']) keys.push('pet.expr.' + e);
  for (const r of ['ok', 'half', 'distracted', 'other', 'fall', 'tired']) keys.push('pet.msg.try_' + r);
  for (const k of ['pat', 'patLove', 'patHate', 'watch', 'photo', 'photoLook', 'spa', 'home', 'vet', 'renamed', 'coat', 'bg', 'rewardGood', 'rewardCapped', 'wearLove', 'wearHate', 'walk', 'walkRest', 'asleep', 'full']) keys.push('pet.msg.' + k);
  const locales = ['es', 'en', 'fr', 'de', 'it'].map(l => [l, JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/' + l + '.json'), 'utf8'))]);
  for (const [lang, dict] of locales) {
    for (const k of keys) assert.ok(typeof dict[k] === 'string' && dict[k].length > 1, 'missing ' + lang + ' ' + k);
    assert.deepEqual(Object.keys(dict), Object.keys(locales[0][1]), 'same key order in ' + lang);
  }
});

test('real time: needs fall by the hour, the pet sleeps at night, long absences have a floor and a clock going back changes nothing', () => {
  const s = petState({ hunger: 90, thirst: 90, hygiene: 90, energy: 90, fun: 90, affection: 90 });
  Pet.tick(s.pet, T0);
  const h0 = s.pet.hunger;
  Pet.tick(s.pet, T0 + 3 * Pet.H);
  assert.ok(s.pet.hunger < h0 && s.pet.hunger > h0 - 20, 'three hours ' + s.pet.hunger);
  const before = JSON.stringify(s.pet);
  Pet.tick(s.pet, T0 + 1 * Pet.H); // reloj atrasado: no pasa nada
  assert.equal(s.pet.hunger, JSON.parse(before).hunger);
  Pet.tick(s.pet, T0 + 30 * 24 * Pet.H); // un mes fuera: tope de 72 h y suelo
  for (const k of Pet.NEEDS) assert.ok(s.pet[k] >= 18, k + ' ' + s.pet[k]);
  assert.equal(s.pet.missed, 1);
  assert.equal(Pet.expr(s.pet) === 'sad' || Pet.expr(s.pet) === 'sleep', true);
  assert.ok(Pet.need(s.pet).length >= 1);
  const n = petState({ energy: 60 });
  Pet.tick(n.pet, new Date(2026, 11, 3, 21, 0).getTime());
  Pet.tick(n.pet, new Date(2026, 11, 3, 23, 30).getTime());
  assert.equal(n.pet.sleep, 1, 'asleep at night');
  assert.equal(Pet.act(n, n.life, { action: 'play', now: new Date(2026, 11, 3, 23, 35).getTime() }).key, 'asleep');
  Pet.act(n, n.life, { action: 'wake', now: new Date(2026, 11, 3, 23, 36).getTime() });
  assert.equal(n.pet.sleep, 0);
  // peek no toca la partida
  const p = petState({}); Pet.tick(p.pet, T0); const snap = JSON.stringify(p.pet);
  const v = Pet.peek(p.pet, T0 + 10 * Pet.H); assert.ok(v.hunger < p.pet.hunger); assert.equal(JSON.stringify(p.pet), snap);
});

test('tricks need a reward in time and practice on different days; unpractised tricks fade but never vanish', () => {
  const s = petState({ bond: 80, energy: 100 }); let now = T0;
  Pet.tick(s.pet, now);
  const day = () => { for (let i = 0; i < 10; i++) { now += 60e3; s.pet.energy = 100; Pet.act(s, s.life, { action: 'train', trick: 'sit', now }); now += 500; Pet.act(s, s.life, { action: 'reward', kind: 'pat', now }); } };
  day();
  assert.ok(s.pet.tricks.sit > 0 && s.pet.tricks.sit <= 60, 'one day caps at «almost» ' + s.pet.tricks.sit);
  day();
  assert.ok(s.pet.tricks.sit <= 60, 'same day does not raise the ceiling');
  for (let d = 1; d <= 4; d++) { now += Pet.DAY; day(); }
  assert.ok(s.pet.tricks.sit >= 80, 'mastered after several days ' + s.pet.tricks.sit);
  assert.ok(Pet.learned(s.pet).some(t => t.id === 'sit'));
  assert.ok(s.pet.album.some(m => m.key === 'trick' && m.x === 'sit'));
  // premio tarde: cuenta menos
  const late = petState({ bond: 50, energy: 100 }); Pet.tick(late.pet, T0); late.pet.fails = 5;
  Pet.act(late, late.life, { action: 'train', trick: 'paw', now: T0 + 1000 });
  if (late.pet.pend && late.pet.pend.r === 'ok') { Pet.act(late, late.life, { action: 'reward', kind: 'pat', now: T0 + 1000 + Pet.REWARD_WINDOW + 5000 }); assert.equal(late.pet.last.key, 'rewardLate'); }
  // olvido: a los 10 días sin practicar baja, pero un truco dominado no cae de 70
  const m = s.pet.tricks.sit; Pet.tick(s.pet, now + 60 * Pet.DAY); assert.ok(s.pet.tricks.sit < m && s.pet.tricks.sit >= 70, 'faded to ' + s.pet.tricks.sit);
  assert.equal(Pet.trickOk({ species: 'fish', bond: 100 }, 'dunk'), false);
  assert.equal(Pet.trickOk({ species: 'dog', bond: 10 }, 'combo'), false);
  assert.equal(Pet.trickOk({ species: 'dog', bond: 90 }, 'combo'), true);
});

test('personality and likes: favourite pat, hated spot, loved accessories and the daily shop window', () => {
  const s = petState({}); Pet.tick(s.pet, T0);
  const L = s.pet.likes;
  assert.ok(Pet.ZONES.includes(L.zone) && Pet.ZONES.includes(L.hate) && L.zone !== L.hate);
  assert.notEqual(L.tag, L.ntag);
  assert.equal(Pet.act(s, s.life, { action: 'pat', zone: L.zone, now: T0 + 1000 }).key, 'patLove');
  assert.equal(s.pet.found.zone, L.zone);
  assert.equal(Pet.act(s, s.life, { action: 'pat', zone: L.hate, now: T0 + 2000 }).key, 'patHate');
  // escaparate: 6 piezas deterministas por día; solo se compra lo que hay hoy
  const today = Pet.stock(s.pet, T0), tomorrow = Pet.stock(s.pet, T0 + Pet.DAY);
  assert.equal(today.length, 6); assert.deepEqual(today, Pet.stock(s.pet, T0 + 3600e3)); assert.notDeepEqual(today, tomorrow);
  const notToday = Pet.ITEMS.find(i => !i.prize && !today.includes(i.id));
  assert.throws(() => Pet.buy(s, s.life, notToday.id, { now: T0 }), /stock/);
  s.life.style = 1000; Pet.buy(s, s.life, today[0], { now: T0 });
  assert.ok(s.pet.owned.includes(today[0]));
  // gusto por accesorios: una pieza de su estilo favorito le encanta (y sube el vínculo)
  const loved = Pet.ITEMS.find(i => i.tags.includes(L.tag) && !i.tags.includes(L.ntag));
  s.pet.owned.push(loved.id); const b = s.pet.bond;
  Pet.equip(s, loved.id, { now: T0 + 5000 });
  assert.equal(s.pet.last.key, 'wearLove'); assert.equal(s.pet.seen[loved.id], 1); assert.ok(s.pet.bond > b);
  Pet.equip(s, loved.id, { now: T0 + 6000 }); assert.equal(s.pet.equipped[loved.slot], undefined);
  // repetir lo mismo muchas veces en un día rinde cada vez menos
  const z = petState({ bond: 40 }); Pet.tick(z.pet, T0); const gains = [];
  for (let i = 0; i < 8; i++) { const bb = z.pet.bond; Pet.act(z, z.life, { action: 'cuddle', now: T0 + i * 1000 }); gains.push(z.pet.bond - bb); }
  assert.ok(gains[7] < gains[0]);
});

test('walks have routes, rests and finds; decor is bought and placed', () => {
  const s = petState({ energy: 100 }); let now = T0; Pet.tick(s.pet, now);
  assert.equal(Pet.routeOk(s.pet, 'arena'), false);
  const r = Pet.act(s, s.life, { action: 'walk', route: 'park', now });
  assert.equal(r.key, 'walk'); assert.ok(r.events.length >= 4);
  assert.equal(Pet.act(s, s.life, { action: 'walk', route: 'park', now: now + 60e3 }).key, 'walkRest');
  assert.throws(() => Pet.act(s, s.life, { action: 'walk', route: 'arena', now }), /locked/);
  assert.throws(() => Pet.act(petState({}, 'fish'), freshLife(), { action: 'walk', route: 'park', now }), /walk/);
  s.life.cash = 10000;
  Pet.decorOp(s, s.life, { op: 'decorBuy', item: 'hoop' });
  assert.ok(s.pet.decor.includes('hoop') && s.pet.placed.hoop);
  Pet.decorOp(s, s.life, { op: 'decorToggle', item: 'hoop' }); assert.equal(s.pet.placed.hoop, false);
  assert.throws(() => Pet.decorOp(s, s.life, { op: 'decorBuy', item: 'trophy_local' }), /decor/);
});

test('voxel pet renders every species, coat and background within the cube budget', () => {
  for (const species of Object.keys(Pet.SPECIES)) {
    for (const coat of Pet.COATS) {
      for (const bg of Pet.BACKGROUNDS) {
        const scene = PetVox.geometry({ species, coat: coat.id, bg: bg.id, happiness: 80 }, { t: 1.3 });
        assert.equal(scene.kind, 'avatar');
        assert.ok(scene.cubes.length > 5 && scene.cubes.length <= Voxel.MAX_CUBES, species + ' ' + scene.cubes.length);
        for (const c of scene.cubes) assert.ok(scene.colors[c.color], species + ' missing colour ' + c.color);
      }
    }
  }
  for (const species of Object.keys(Pet.SPECIES)) for (const it of Pet.ITEMS) {
    const g = PetVox.geometry({ species, equipped: { [it.slot]: it.id }, sleep: 1, dirt: 3, shine: 1, placed: Object.fromEntries(Pet.DECOR.map(d => [d.id, true])), bg: 'grass' }, { t: 2, react: { k: 'love', t0: 1.5 } });
    for (const c of g.cubes) assert.ok(g.colors[c.color], species + ' ' + it.id + ' missing colour ' + c.color);
    assert.ok(g.cubes.length <= Voxel.MAX_CUBES);
  }
  const club = PetVox.geometry({ species: 'dog', bg: 'club' }, { clubColors: ['#ff0000', '#00ff00'] });
  assert.deepEqual(club.colors.bgWall, [1, 0, 0]);
  assert.deepEqual(club.colors.bgFloor, [0, 1, 0]);
  const baby = PetVox.geometry({ species: 'dog', stage: 'baby' });
  const adult = PetVox.geometry({ species: 'dog', stage: 'adult' });
  assert.ok(baby.cubes[0].sx < adult.cubes[0].sx);
  const reduced = PetVox.geometry({ species: 'dog' }, { reduced: true });
  assert.ok(reduced.cubes.every(c => Number.isFinite(c.x) && Number.isFinite(c.y)));
});

test('coats and contests: trophy colours and prizes unlock by tier; style contests use the theme of the day', () => {
  const base = petState({}).pet;
  assert.equal(Pet.coatOpen(base, 'gold'), false);
  assert.throws(() => Pet.setCoat({ pet: base }, 'gold'), /locked/);
  base.contests.wins.regional = 1;
  assert.equal(Pet.coatOpen(base, 'gold'), true);
  assert.equal(Pet.coatOpen(base, 'rainbow'), false);
  Pet.setBg({ pet: base }, 'club'); assert.equal(base.bg, 'club');
  assert.throws(() => Pet.setBg({ pet: base }, 'lava'), /unknown/);
  assert.equal(Pet.validate(Object.assign({}, base, { coat: 'nope' })), false);
  const s = petState({ bond: 100, hygiene: 100, shine: 1 }); let now = T0; Pet.tick(s.pet, now);
  s.life.cash = 1e6;
  s.pet.tricks = Object.fromEntries(Pet.TRICKS.map(t => [t.id, 100]));
  for (const tier of ['local', 'regional', 'national']) {
    let won = false;
    for (let i = 0; i < 8 && !won; i++) { now += Pet.CONTEST_COOLDOWN + 60e3; Object.assign(s.pet, { hunger: 100, thirst: 100, energy: 100, fun: 100, affection: 100, sleep: 0, t: now, tmax: now }); won = Pet.contest(s, s.life, { tier, cat: 'tricks', now }).place === 1; }
    assert.ok(won, 'won ' + tier);
  }
  assert.throws(() => Pet.contest(s, s.life, { tier: 'national', cat: 'tricks', now: now + 60e3 }), /available/);
  for (const id of ['crown', 'ribbon', 'star', 'laurel', 'medal', 'gold', 'sash', 'cup']) assert.ok(s.pet.owned.includes(id), id);
  for (const id of ['trophy_local', 'trophy_regional', 'trophy_national']) assert.ok(s.pet.decor.includes(id), id);
  assert.equal(Pet.coatOpen(s.pet, 'rainbow'), true);
  // estilo: el tema del día cuenta
  const theme = Pet.contestTheme('local', T0), p = petState({}).pet;
  const on = Pet.ITEMS.filter(i => !i.prize && i.tags.includes(theme)).slice(0, 3), off = Pet.ITEMS.filter(i => !i.prize && !i.tags.includes(theme));
  const a = Object.assign({}, p, { equipped: Object.fromEntries(on.map(i => [i.slot + i.id, i.id])) }), b = Object.assign({}, p, { equipped: Object.fromEntries(off.slice(0, 3).map(i => [i.slot + i.id, i.id])) });
  assert.ok(Pet.styleScore(a, theme) > Pet.styleScore(b, theme));
});

test('old saves migrate: weekly pets keep name, bond, items and learned tricks (as mastered)', () => {
  const state = { seed: 'old', year: 2026, week: 3, pet: { species: 'cat', name: 'Triple', trait: 'curious', ageWeeks: 40, hunger: 50, thirst: 60, energy: 70, happiness: 60, hygiene: 80, fun: 50, affection: 40,
    bond: 55, tricks: { sit: 100, roll: 40 }, owned: ['cap', 'sneakers'], equipped: { head: 'cap', feet: 'sneakers' }, inv: { treats: 2 }, toys: ['toy_ball'], contests: { played: 2, won: 1, wins: { local: 1 } }, album: [], lastContestWeek: 3, actionsLeft: 2, caresLeft: 3 } };
  const m = Pet.migrate(state);
  assert.equal(m.v, 2); assert.equal(m.name, 'Triple'); assert.equal(m.bond, 55); assert.equal(m.trait, 'curious');
  assert.equal(m.tricks.sit, 85); assert.ok(m.tricks.roll <= 60);
  assert.deepEqual(m.equipped, { head: 'cap', feet: 'sneakers' });
  assert.ok(m.pers && m.likes && m.placed.bed);
  assert.equal(Pet.validate(m), true);
});

test('care: species rules, photos paid in style, spa paid in cash and the vet scare never kills', () => {
  assert.equal(Pet.careAllowed({ species: 'fish' }, 'pat'), false);
  assert.equal(Pet.careAllowed({ species: 'fish' }, 'watch'), true);
  assert.equal(Pet.careAllowed({ species: 'fish' }, 'spa'), false);
  assert.equal(Pet.careAllowed({ species: 'dog' }, 'spa'), true);
  assert.equal(Pet.careAllowed({ species: 'dog' }, 'watch'), false);
  assert.equal(Pet.careAllowed({ species: 'turtle' }, 'home'), true);
  const s = petState({});
  const before = s.life.style;
  Pet.act(s, s.life, { action: 'photo' });
  assert.ok(s.life.style > before);
  const photos = s.pet.album.filter(m => m.key === 'photo').length;
  Pet.act(s, s.life, { action: 'photo' });
  assert.equal(s.pet.album.filter(m => m.key === 'photo').length, photos + 1, 'photos go to the album');
  const cash = s.life.cash;
  Pet.act(s, s.life, { action: 'spa' });
  assert.equal(s.life.cash, cash - Pet.SPA_COST);
  assert.equal(s.pet.hygiene, 100);
  assert.throws(() => Pet.act({ pet: Object.assign({}, s.pet, { species: 'fish' }) }, s.life, { action: 'spa' }), /spa/);
  // El miedo veterinario cuesta dinero, pero la mascota sigue viva y la partida valida.
  const v = petState({ ageWeeks: Pet.WEEKS_PER_SEASON - 1 }, 'fennec'); v.seed = 'vet-scare-3';
  v.life.cash = 10000;
  Pet.weekTick(v, v.life);
  assert.equal(v.pet.ageWeeks, Pet.WEEKS_PER_SEASON);
  assert.ok(v.life.cash < 10000);
  assert.ok(v.pet.bond >= 0 && v.pet.happiness >= 0);
  assert.equal(Pet.validate(v.pet), true);
});

test('rename sanitises what the player types and the pet owner name is bounded', () => {
  const s = petState({});
  assert.equal(Pet.rename({ pet: s.pet }, '  <b>Mamba</b>  '), 'bMamba/b');
  assert.equal(s.pet.name, 'bMamba/b');
  assert.throws(() => Pet.rename({ pet: s.pet }, '   '), /empty/);
  const long = Pet.rename({ pet: s.pet }, 'x'.repeat(40));
  assert.equal(long.length, 20);
});

test('gear challenges (like gx-chal): progress from career numbers, exclusive pieces unlock in the shop, pet gifts and material', () => {
  const Career = require('../src/domain/career.js'), Gear = require('../src/domain/gear.js');
  const s = Career.createCareer({ seed: 'chal', mode: 'player' });
  Career.petOp(s, { op: 'adopt', species: 'dog', now: T0 });
  const ex = Gear.ITEMS.find(i => i.req && i.req.ch === 'ch-gp10');
  assert.ok(ex && !Gear.stock(s).featured.includes(ex.id));
  assert.throws(() => Gear.op(s, { op: 'buy', itemId: ex.id }), /locked|requirement|req/i);
  const mat = Gear.ensure(s).mat;
  s.player.career.totals = Object.assign(s.player.career.totals || {}, { gp: 12 });
  s.history = [1, 2, 3, 4, 5];
  const done = Gear.checkChallenges(s);
  assert.ok(done.includes('ch-gp10') && done.includes('ch-seasons5'));
  assert.equal(Gear.ensure(s).mat, mat + 8);
  assert.ok(s.life.gear.ch['ch-seasons5'].gift && s.pet.owned.includes(s.life.gear.ch['ch-seasons5'].gift), 'pet gift');
  s.life.cash = 1e6; Gear.op(s, { op: 'buy', itemId: ex.id });
  assert.equal(s.life.gear.owned[ex.id], 0);
  const v = Gear.view(s); assert.ok(v.challenges.some(c => c.id === 'ch-gp10' && c.done)); assert.deepEqual(v.chq, ['ch-gp10', 'ch-seasons5']);
  Gear.op(s, { op: 'seenChallenges' }); assert.deepEqual(Gear.view(s).chq, []);
  assert.deepEqual(Gear.checkChallenges(s), [], 'each challenge pays once');
  const locales = ['es', 'en', 'fr', 'de', 'it'].map(l => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/' + l + '.json'), 'utf8')));
  for (const d of locales) for (const c of Gear.CHALLENGES) { assert.ok(d['ch.' + c[0]], c[0]); assert.ok(d['ch.m.' + c[2]], c[2]); }
});
