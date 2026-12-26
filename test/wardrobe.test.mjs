import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANG } from '../src/lang.js';
import { ITEM, ITEMS, SLOTS, buy, find, outfit, owns, packAfter, purse, wear } from '../src/wardrobe.js';
const player = (x = {}) => ({ hearts: 0, done: 0, color: 'rose', spent: 0, owned: [], wears: {}, ...x });
{ // Buying costs once, and never more than there is.
  const d = player({ hearts: 30 }); assert.equal(buy(d, 'cap'), true); assert.equal(purse(d), 5); assert.equal(buy(d, 'cap'), false); assert.equal(buy(d, 'cape'), false); assert.equal(buy(d, 'dino'), false); assert.equal(purse(d), 5); assert.equal(d.hearts, 30); }
{ // Presents: worn by themselves, until the player chooses. Taking everything off is a choice too.
  const d = player({ done: 54 }); assert.deepEqual([outfit(d).neck, outfit(d).hat], ['crystals', 'crown']); wear(d, 'hat', null); assert.equal(outfit(d).hat, null); wear(d, 'hat', 'woolly'); assert.equal(outfit(d).hat, 'woolly');
  assert.equal(owns(player({ done: 23 }), 'scarf'), false); assert.equal(owns(player({ done: 24 }), 'scarf'), true); assert.equal(outfit(player()).hat, null); }
{ // The dragon keeps the colour it hatched with.
  const d = player({ hearts: 60 }); buy(d, 'forest'); wear(d, 'color', 'forest'); assert.equal(outfit(d).color, 'forest'); assert.ok(owns(d, 'rose')); wear(d, 'color', 'rose'); assert.ok(owns(d, 'forest')); }
{ const d = player(); find(d, 'dino'); find(d, 'dino'); assert.deepEqual(d.owned, ['dino']); assert.equal(packAfter(2).id, 'dino'); }
{ // Every thing has its own name, a place, and a text in every language. Packages lie between two stops of one island.
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
  for (const i of ITEMS) { assert.ok(SLOTS[i.slot]); if (i.pack !== undefined) assert.notEqual(i.pack % 6, 5); for (const l of Object.values(LANG)) assert.ok(l.items[i.id], i.id); }
  for (const l of Object.values(LANG)) for (const s of Object.keys(SLOTS)) assert.ok(l.slots[s], s);
  const drawn = readFileSync(new URL('../src/clothes.js', import.meta.url), 'utf8'); for (const i of ITEMS) if (['cap', 'back', 'hat', 'neck', 'face', 'skin', 'hair', 'dye'].includes(i.slot)) assert.match(drawn, new RegExp(`\\b${i.id}: [\\[{]`), i.id);
  for (const s of Object.values(SLOTS)) if (s.first) assert.equal(ITEM[s.first].price, 0); }
console.log('wardrobe: all checks passed');
