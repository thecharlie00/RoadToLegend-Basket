'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Save = require('../src/core/save.js');
const Storage = require('../src/platform/storage.js');

function env(id, payload) {
  return Save.createEnvelope(id, payload, { updatedAt: '2026-10-31T00:00:00.000Z' });
}

test('localStorage adapter saves, loads, lists and deletes', async () => {
  const adapter = Storage.createLocalStorageAdapter(Storage.createMemoryStorage());
  await adapter.save('slot-1', env('career-1', { a: 1 }));
  const loaded = await adapter.load('slot-1');
  assert.equal(loaded.careerId, 'career-1');
  assert.equal((await adapter.list()).length, 1);
  await adapter.remove('slot-1');
  assert.equal(await adapter.load('slot-1'), null);
});

test('corrupt current falls back to backup', async () => {
  const mem = Storage.createMemoryStorage();
  const adapter = Storage.createLocalStorageAdapter(mem);
  await adapter.save('slot-1', env('career-1', { a: 1 }));
  await adapter.save('slot-1', env('career-1', { a: 2 }));
  mem.setItem('caa.slot.slot-1.current', '{corrupt');
  const loaded = await adapter.load('slot-1');
  assert.equal(loaded.payload.a, 1);
});

test('quota failure does not destroy previous current', async () => {
  const mem = Storage.createMemoryStorage();
  const adapter = Storage.createLocalStorageAdapter(mem);
  await adapter.save('slot-1', env('career-1', { a: 1 }));
  const original = mem.setItem.bind(mem);
  mem.setItem = (k, v) => { if (k.endsWith('.current') && String(v).includes('"a":2')) throw new Error('quota'); original(k, v); };
  await assert.rejects(() => adapter.save('slot-1', env('career-1', { a: 2 })), /quota/);
  const loaded = await adapter.load('slot-1');
  assert.equal(loaded.payload.a, 1);
});

test('fast saves: the list reads a short slot record and our own last write is backed up without re-checking it', async () => {
  const mem = Storage.createMemoryStorage();
  const adapter = Storage.createLocalStorageAdapter(mem);
  await adapter.save('slot-1', env('career-1', { career: { year: 2030, mode: 'player' } }));
  assert.ok(mem.getItem('caa.meta.slot-1'));
  const list = await adapter.list();
  assert.deepEqual(list.map(x => [x.slot, x.year, x.mode]), [['slot-1', 2030, 'player']]);
  const calls = []; const orig = Save.parseEnvelope; Save.parseEnvelope = (...a) => { calls.push(1); return orig(...a); };
  try { await adapter.save('slot-1', env('career-1', { career: { year: 2031, mode: 'player' } })); await adapter.list(); } finally { Save.parseEnvelope = orig; }
  assert.equal(calls.length, 0, 'no full parse on a second save or on list');
  assert.equal(JSON.parse(mem.getItem('caa.slot.slot-1.backup')).payload.career.year, 2030);
  assert.ok(Save.isTrusted(env('x', { a: 1 })));
  await adapter.remove('slot-1');
  assert.equal(mem.getItem('caa.meta.slot-1'), null);
  assert.deepEqual(await adapter.list(), []);
});
