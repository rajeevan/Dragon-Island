// What can be earned and worn, and what it costs. No pictures here: src/clothes.js draws the things.
//
// `price` is paid in hearts or stars, 0 is free for everyone. `gift` belongs to a finished island, and `pack`
// lies in a wrapped package on the path after that stop. Those two cannot be bought.
import { PER_ISLAND } from './lessons.js';

/** The places to wear something. `first` is worn until the player picks something else. */
export const SLOTS = {
  look: { who: 'kid', first: 'girl' }, skin: { who: 'kid', first: 'skin2' }, hair: { who: 'kid', first: 'brown' },
  top: { who: 'kid', first: 'tee' }, dye: { who: 'kid', first: 'red' }, cap: { who: 'kid', none: true }, back: { who: 'kid', none: true },
  color: { who: 'dragon' }, hat: { who: 'dragon', none: true }, neck: { who: 'dragon', none: true }, face: { who: 'dragon', none: true },
  charm: { who: 'more', first: 'heart' }, trail: { who: 'more', none: true },
};
const list = (slot, items) => Object.entries(items).map(([id, x]) => ({ id, slot, price: 0, ...(typeof x === 'number' ? { price: x } : x) }));
export const ITEMS = [
  ...list('look', { girl: 0, boy: 0 }),
  ...list('skin', { skin1: 0, skin2: 0, skin3: 0, skin4: 0, skin5: 0 }),
  ...list('hair', { black: 0, brown: 0, ginger: 0, blond: 0, bluehair: 30, pinkhair: 30, greenhair: 30 }),
  ...list('top', { tee: 0, stripes: 20, dress: 30, dungarees: 30, dino: { pack: 2 }, space: 100 }),
  ...list('dye', { red: 0, blue: 0, green: 10, yellow: 10, purple: 20, pink: 20, white: 30 }),
  ...list('cap', { cap: 25, flowers: 30, explorer: 45, headphones: { pack: 20 }, leafhat: { pack: 8 }, sunflower: { pack: 14 }, wizard: 70, miner: { pack: 68 }, tiara: { pack: 86 } }),
  ...list('back', { backpack: 47, cape: 60, lifebuoy: { pack: 26 }, lantern: { pack: 56 }, butterfly: 90 }),
  ...list('color', { ember: 40, lagoon: 40, rose: 40, forest: 60, violet: 60, snow: 80, night: 100, gold: 150 }),
  ...list('hat', { party: 30, daisy: 30, strawhat: { gift: 2 }, sailor: { gift: 4 }, cupcake: { gift: 5 }, headlamp: { gift: 6 }, detective: { gift: 8 }, woolly: { gift: 9 }, pirate: 70, propeller: { pack: 4 }, ladybird: { gift: 13 }, crown: { gift: 14 }, feather: { gift: 15 }, storybook: { gift: 17 } }),
  ...list('neck', { bow: 25, garland: { gift: 1 }, scarf: { gift: 3 }, goldcoins: { gift: 7 }, shells: { gift: 10 }, crystals: { gift: 11 }, tape: { gift: 12 }, watch: { gift: 16 }, bell: { pack: 22 }, medal: 50 }),
  ...list('face', { shades: 40, starglasses: { pack: 58 } }),
  ...list('charm', { heart: 0, star: 0 }),
  ...list('trail', { glitter: 40, petals: { pack: 16 }, confetti: { pack: 34 }, bubbles: { pack: 88 }, rainbow: 80 }),
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
/** The package after a stop, counted over all islands. */
export const packAfter = (stop) => ITEMS.find((i) => i.pack === stop);

/** What is left to spend. `hearts` counts everything ever collected. */
export const purse = (d) => d.hearts - d.spent;
export const owns = (d, id) => { const i = ITEM[id]; return !i || (i.gift ? d.done >= (i.gift + 1) * PER_ISLAND : i.pack === undefined && !i.price) || d.owned.includes(id) || d.color === id; };
/** Pays for something. Returns false when that is not possible. */
export function buy(d, id) {
  const i = ITEM[id]; if (!i?.price || owns(d, id) || purse(d) < i.price) return false;
  d.spent += i.price; d.owned.push(id); return true;
}
/** Adds a found package to the wardrobe. */
export const find = (d, id) => { if (!owns(d, id)) d.owned.push(id); };
export function wear(d, slot, id) { if (slot === 'color') { const was = d.color; if (was && !d.owned.includes(was)) d.owned.push(was); d.color = id; } else d.wears[slot] = id; }
/** Everything worn now, by slot. Until the player chooses, the dragon wears its presents. `null` is nothing. */
export function outfit(d) {
  return Object.fromEntries(Object.entries(SLOTS).map(([slot, s]) => {
    if (slot === 'color') return [slot, d.color];
    const pick = d.wears[slot]; if (pick === null || (pick && ITEM[pick]?.slot === slot)) return [slot, pick];
    return [slot, s.first ?? ITEMS.filter((i) => i.slot === slot && i.gift && owns(d, i.id)).at(-1)?.id ?? null];
  }));
}
