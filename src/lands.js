// The islands, in the order of the journey: their colours, plants and what stands on the horizon. All share the same shape of path.
export const LANDS = [
  { // Dragon Island: sand, palms and flowers.
    seed: 77, bend: 1, sky: { top: '#1f8fe8', mid: '#63c4f7', horizon: '#dff1f4', fog: '#cfeaf0' }, cloud: '#ffffff', sun: '#fff0cf', below: '#e8b874', sea: '#2fb4d0', plants: 'palms',
    ground: { beach: '#f3d391', grass: '#94c24a', deep: '#5fa53a', steep: '#dd9a5c', path: '#fbe6a4', verge: '#e6b96c', wet: '#d9a35c' },
    peaks: [{ x: -60, z: -760, size: 1, color: '#c9764a', low: '#7ab54a', tip: '#ffb53a', smoke: true }],
  },
  { // Jungle Island: deep green, with broad trees.
    seed: 419, bend: 0.9, sky: { top: '#1f9ad8', mid: '#7fd8e0', horizon: '#eaf7d8', fog: '#cfeccf' }, cloud: '#ffffff', sun: '#fff3c4', below: '#8fb85a', sea: '#25b8a8', plants: 'jungle',
    ground: { beach: '#ecd08a', grass: '#5fae3f', deep: '#2f8040', steep: '#a8784a', path: '#f7dd9c', verge: '#c99a55', wet: '#a8854a' },
    peaks: [{ x: -170, z: -640, size: 0.75, color: '#f0c95a', low: '#7fb04a', tip: '#ffe08a' }, { x: 190, z: -760, size: 1, color: '#c9764a', low: '#8a4632', tip: '#ffb53a', smoke: true }],
  },
  { // Farm Island: golden fields, apple trees and sunflowers.
    seed: 733, bend: -0.85, sky: { top: '#2f8fe0', mid: '#8fd4f6', horizon: '#fff3cc', fog: '#ece6c4' }, cloud: '#ffffff', sun: '#fff0c0', below: '#d8b860', sea: '#36b0cc', plants: 'farm',
    ground: { beach: '#f2dc9a', grass: '#e8c552', deep: '#a8c048', steep: '#c98f52', path: '#fbeec4', verge: '#c9a050', wet: '#c9a35c' },
    peaks: [{ x: 60, z: -700, size: 0.95, color: '#c9764a', low: '#8a4632', tip: '#ffb53a', smoke: true }, { x: -210, z: -600, size: 0.5, color: '#a8c048', low: '#6f9a3a', tip: '#e8c552' }],
  },
  { // Volcano Island: warm rock, and a river of lava.
    seed: 131, bend: -1, sky: { top: '#2f8fd8', mid: '#ffd08a', horizon: '#ffeccb', fog: '#f6d6ae' }, cloud: '#fff3e2', sun: '#ffe6bd', below: '#d98a5c', sea: '#2a9dbb', lava: true, plants: 'embers',
    ground: { beach: '#e7b27c', grass: '#cf9a55', deep: '#a9683f', steep: '#b4503a', path: '#ffe2a6', verge: '#d98a52', wet: '#a8663f' },
    peaks: [{ x: 170, z: -330, size: 0.8, color: '#b4503a', low: '#8a4632', tip: '#ffb53a', smoke: true }, { x: -160, z: -800, size: 0.95, color: '#ffffff', low: '#8fb8d8', tip: '#ffffff' }],
  },
  { // Market Island: a sunny harbour with coloured houses.
    seed: 523, bend: -0.9, sky: { top: '#2a86e0', mid: '#7fd0f8', horizon: '#fff0dc', fog: '#e3eef0' }, cloud: '#ffffff', sun: '#fff0d0', below: '#e0a878', sea: '#1fa8d8', plants: 'town',
    ground: { beach: '#f7dfae', grass: '#a8c868', deep: '#7fae50', steep: '#e0a070', path: '#fff0d0', verge: '#e8a088', wet: '#d0a878' },
    peaks: [{ x: 160, z: -700, size: 0.85, color: '#ff9fc8', low: '#c96fb0', tip: '#ffffff' }, { x: -230, z: -560, size: 0.5, color: '#e0a070', low: '#a8c868', tip: '#f7dfae' }],
  },
  { // Candy Island: pink hills, lollipops and a sea of lemonade.
    seed: 877, bend: 0.9, sky: { top: '#5a9ff0', mid: '#a8dcff', horizon: '#ffe6f2', fog: '#f4dcec' }, cloud: '#fff0f8', sun: '#fff4e4', below: '#e8a8c8', sea: '#f58fbe', plants: 'candy',
    ground: { beach: '#ffe9c8', grass: '#ffb3d2', deep: '#f08fbc', steep: '#a8643f', path: '#fff6e8', verge: '#c98f62', wet: '#e8a8a0' },
    peaks: [{ x: 150, z: -640, size: 0.9, color: '#ffffff', low: '#8fb8d8', tip: '#ffffff' }, { x: -200, z: -600, size: 0.6, color: '#8a5236', low: '#f08fbc', tip: '#ffffff' }],
  },
  { // Odd and Even Caves: violet rock, glowing crystals and a dusky sky.
    seed: 1409, bend: 0.85, sky: { top: '#3a3f8a', mid: '#8a7ad0', horizon: '#e8d8f4', fog: '#c8c0e0' }, cloud: '#efe8ff', sun: '#f0e8ff', below: '#8a80b0', sea: '#3f7fc0', plants: 'caves', sign: 'caves',
    ground: { beach: '#d8cce8', grass: '#9a8ac0', deep: '#6f5fa0', steep: '#5f4f8a', path: '#f4e8d8', verge: '#b8a8d0', wet: '#8a7aa8' },
    peaks: [{ x: 170, z: -640, size: 0.9, color: '#6f5fa0', low: '#3f3570', tip: '#a8f0ea' }, { x: -190, z: -720, size: 0.8, color: '#8a7ab0', low: '#4f3f7a', tip: '#ffb0dc' }],
  },
  { // Money Island: green hills with a golden shine, and market tents.
    seed: 1013, bend: -0.8, sky: { top: '#1f8fc8', mid: '#7fdcd8', horizon: '#fff6cc', fog: '#e0efd0' }, cloud: '#fffbe8', sun: '#fff0b8', below: '#d8c060', sea: '#1fa89a', plants: 'tents', sign: 'money',
    ground: { beach: '#ffe08a', grass: '#5fc08a', deep: '#2f8f6a', steep: '#c99a3a', path: '#fff4c8', verge: '#e0b24a', wet: '#c99a4a' },
    peaks: [{ x: 150, z: -660, size: 0.9, color: '#ffffff', low: '#8fb8d8', tip: '#ffffff' }, { x: -200, z: -620, size: 0.6, color: '#ffd15a', low: '#c98a1c', tip: '#fff4c8' }],
  },
  { // Mystery Island: soft fog, purple trees and little lights in the branches.
    seed: 1511, bend: -0.85, sky: { top: '#4a5fb8', mid: '#a8a0e0', horizon: '#f0e4f8', fog: '#d8d4ec' }, cloud: '#f4f0ff', sun: '#fff0e8', below: '#a8a0c8', sea: '#4f8fd0', plants: 'mystery', sign: 'mystery',
    ground: { beach: '#e8dcf0', grass: '#8fc0a8', deep: '#5f9a8a', steep: '#8a7ab0', path: '#fff0e0', verge: '#c8b0d8', wet: '#a898b8' },
    peaks: [{ x: -160, z: -660, size: 0.85, color: '#8a7ab0', low: '#4f4a80', tip: '#ffffff' }, { x: 190, z: -740, size: 0.8, color: '#6fb0c8', low: '#3a6a8a', tip: '#fff4d8' }],
  },
  { // Snow Island: pines, ice and a clear blue sky.
    seed: 211, bend: 0.8, sky: { top: '#2b7fd8', mid: '#86cdf6', horizon: '#eef8ff', fog: '#d8ecf8' }, cloud: '#ffffff', sun: '#fff4dc', below: '#b8d4ea', sea: '#3fb0dc', plants: 'pines',
    ground: { beach: '#e3eef7', grass: '#f7fbff', deep: '#d3e7f6', steep: '#8fb8d8', path: '#f6e3b4', verge: '#dcc592', wet: '#a9cbe0' },
    peaks: [{ x: 150, z: -560, size: 0.9, color: '#ffffff', low: '#7fa9cc', tip: '#ffffff' }, { x: -230, z: -620, size: 0.7, color: '#ffffff', low: '#8fb8d8', tip: '#ffffff' }, { x: -20, z: -860, size: 0.7, color: '#c58ae0', low: '#6f5fb0', tip: '#ffe08a' }],
  },
  { // Pattern Reef: white sand, turquoise water and coral as big as trees.
    seed: 1601, bend: 0.8, sky: { top: '#1f8fe8', mid: '#6fd8f0', horizon: '#e8fbf4', fog: '#c8f0ec' }, cloud: '#ffffff', sun: '#fff4dc', below: '#e8d0a0', sea: '#1fc0c8', plants: 'reef', sign: 'reef',
    ground: { beach: '#fbecc8', grass: '#f3dca8', deep: '#e0c088', steep: '#f0a88a', path: '#fffaf0', verge: '#e8c89a', wet: '#d8b888' },
    peaks: [{ x: 180, z: -620, size: 0.8, color: '#ff8fb8', low: '#c9507a', tip: '#ffe8c0' }, { x: -200, z: -740, size: 0.9, color: '#f0c070', low: '#c99a55', tip: '#ffffff' }],
  },
  { // Crystal Island: teal and violet, with crystals as big as trees.
    seed: 617, bend: 0.85, sky: { top: '#2a5fb8', mid: '#6fc0dc', horizon: '#e8d8ff', fog: '#c8d4ee' }, cloud: '#f4e8ff', sun: '#f4ecff', below: '#8a8fd0', sea: '#3a9fd0', plants: 'crystals',
    ground: { beach: '#ddd0f0', grass: '#7fc8c4', deep: '#4f9fb0', steep: '#8a78cc', path: '#fff0dc', verge: '#c8a8dc', wet: '#9a94c4' },
    peaks: [{ x: 180, z: -640, size: 0.8, color: '#a890e0', low: '#4f8fb0', tip: '#a8f0ea' }, { x: -190, z: -760, size: 0.9, color: '#8a5fb8', low: '#4f6fa8', tip: '#ffe08a' }],
  },
  { // Measuring Island: a bright meadow with flowers taller than houses.
    seed: 1117, bend: 0.85, sky: { top: '#2f86e8', mid: '#8fdcff', horizon: '#f4ffd8', fog: '#d8f0d0' }, cloud: '#ffffff', sun: '#fff6cc', below: '#b8d070', sea: '#2fb0d8', plants: 'blooms', sign: 'measure',
    ground: { beach: '#f7e6a8', grass: '#a8dc58', deep: '#6fb03a', steep: '#d9a05a', path: '#fff4d0', verge: '#e8b86a', wet: '#cfae6a' },
    peaks: [{ x: 170, z: -640, size: 0.85, color: '#8a5fb8', low: '#4f6fa8', tip: '#ffe08a' }, { x: -190, z: -560, size: 0.5, color: '#a8dc58', low: '#5f9a3a', tip: '#ffd23a' }],
  },
  { // Graph Garden: neat green lawns, flower beds and apple trees.
    seed: 1709, bend: -0.8, sky: { top: '#2a8ae0', mid: '#8fd8f8', horizon: '#f4ffe4', fog: '#dcf0d4' }, cloud: '#ffffff', sun: '#fff6d0', below: '#a8c870', sea: '#2fb4d4', plants: 'garden', sign: 'garden',
    ground: { beach: '#f4e4b0', grass: '#7fcf58', deep: '#4fa83a', steep: '#c9905a', path: '#fff2cc', verge: '#d9b070', wet: '#c0a068' },
    peaks: [{ x: -170, z: -650, size: 0.85, color: '#4fa83a', low: '#2f7a35', tip: '#ffd23a' }, { x: 190, z: -720, size: 0.8, color: '#c9764a', low: '#8a4632', tip: '#fff0cf' }],
  },
  { // Star Island: evening light and glowing mushrooms.
    seed: 307, bend: -0.8, sky: { top: '#343c98', mid: '#9a6fc8', horizon: '#ffc0a0', fog: '#dba4bc' }, cloud: '#ffd3d8', sun: '#ffd9b8', below: '#a878b8', sea: '#4a86c8', stars: true, plants: 'mushrooms',
    ground: { beach: '#f2c9a4', grass: '#58a898', deep: '#3f8290', steep: '#a5689c', path: '#ffe3b4', verge: '#dc9c8c', wet: '#b98a92' },
    peaks: [{ x: -200, z: -700, size: 0.9, color: '#8a5fb8', low: '#4f6fa8', tip: '#ffe08a' }, { x: 190, z: -760, size: 0.7, color: '#a5689c', low: '#58588f', tip: '#ffe08a' }],
  },
  { // Weight Island: stone hills in the warm light of a fair.
    seed: 1213, bend: -0.85, sky: { top: '#3f6fd0', mid: '#a8b8f0', horizon: '#ffe4c8', fog: '#e8d8dc' }, cloud: '#fff0e8', sun: '#ffe8c4', below: '#c9a08a', sea: '#3f8fd0', plants: 'stones', sign: 'weight',
    ground: { beach: '#ecd8c0', grass: '#b8b46a', deep: '#8a8a4a', steep: '#9a7a90', path: '#ffeccc', verge: '#d0a080', wet: '#b09a88' },
    peaks: [{ x: -170, z: -680, size: 0.85, color: '#d99a52', low: '#8a6036', tip: '#ffe08a' }, { x: 190, z: -600, size: 0.7, color: '#9a7a90', low: '#6a5070', tip: '#ffeccc' }],
  },
  { // Clock Island: warm brass, clear skies and a clock tower on the map.
    seed: 911, bend: 0.75, sky: { top: '#2474c8', mid: '#78c6ec', horizon: '#fff2d8', fog: '#d9ecf4' }, cloud: '#fffaf0', sun: '#ffefd0', below: '#d8b878', sea: '#269cc0', plants: 'town', sign: 'clock',
    ground: { beach: '#f2d89c', grass: '#84be62', deep: '#4f8f48', steep: '#c99058', path: '#fff2d2', verge: '#d9aa62', wet: '#c29a62' },
    peaks: [{ x: -160, z: -680, size: 0.8, color: '#d99a52', low: '#8a6036', tip: '#ffe08a' }, { x: 180, z: -760, size: 0.75, color: '#6f9ac8', low: '#4a6a9c', tip: '#fff4d8' }],
  },
  { // Story Island: a rose evening, and trees with leaves like the pages of a book.
    seed: 1319, bend: 0.8, sky: { top: '#5a4fc0', mid: '#d08fd8', horizon: '#ffd8c0', fog: '#ecc4cc' }, cloud: '#ffe4ec', sun: '#ffe0c0', below: '#c88aa8', sea: '#5f7fd0', plants: 'tales', sign: 'story',
    ground: { beach: '#ffdcc0', grass: '#c88ac0', deep: '#8a5fa8', steep: '#b06a8a', path: '#fff0dc', verge: '#e0a0a8', wet: '#c890a0' },
    peaks: [{ x: -150, z: -680, size: 0.9, color: '#7a5fc0', low: '#4f3f8a', tip: '#ffe08a' }, { x: 190, z: -740, size: 1, color: '#e07a9a', low: '#7a4a8a', tip: '#fff4d8' }],
  },
];
/** Shape Island: a side quest of shape puzzles, with no sums and no lessons. It is not in LANDS, and on the map it comes after the last island. */
export const SHAPE_LAND = {
  seed: 2027, bend: 0.9, sky: { top: '#2a86e0', mid: '#86d0f4', horizon: '#f0e8ff', fog: '#dce4f4' }, cloud: '#ffffff', sun: '#fff2d8', below: '#b8b0e0', sea: '#2fb0d8', plants: 'crystals', sign: 'shapes',
  ground: { beach: '#f3dfb0', grass: '#8fd07a', deep: '#5fae5a', steep: '#a890d0', path: '#fbe6a4', verge: '#d9b06a', wet: '#c9a878' },
  peaks: [{ x: 160, z: -680, size: 0.9, color: '#a890e0', low: '#5f7fb8', tip: '#ffe08a' }, { x: -200, z: -620, size: 0.6, color: '#8fd07a', low: '#4f9a4a', tip: '#fff0cf' }],
};
export const SHAPES = LANDS.length;
/** Challenge Island: one big island where the boss dragon of every island lives. It brings its own land (src/challenge.js), so the usual path is left out. On the map it comes after Shape Island. */
export const CHALLENGE_LAND = {
  ...LANDS[0], seed: 2028, plants: 'palms', sign: 'crown', bare: true,
  peaks: [{ x: -260, z: -720, size: 0.9, color: '#c9764a', low: '#7ab54a', tip: '#ffb53a', smoke: true }, { x: 320, z: -640, size: 0.7, color: '#ffffff', low: '#8fb8d8', tip: '#ffffff' }],
};
export const CHALLENGE = LANDS.length + 1;
