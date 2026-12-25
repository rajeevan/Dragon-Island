// The four islands: their colours, plants and what stands on the horizon. All share the same shape of path.
export const LANDS = [
  { // Dragon Island: sand, palms and flowers.
    seed: 77, bend: 1, sky: { top: '#1f8fe8', mid: '#63c4f7', horizon: '#dff1f4', fog: '#cfeaf0' }, cloud: '#ffffff', sun: '#fff0cf', below: '#e8b874', sea: '#2fb4d0', plants: 'palms',
    ground: { beach: '#f3d391', grass: '#94c24a', deep: '#5fa53a', steep: '#dd9a5c', path: '#fbe6a4', verge: '#e6b96c', wet: '#d9a35c' },
    peaks: [{ x: -60, z: -760, size: 1, color: '#c9764a', low: '#7ab54a', tip: '#ffb53a', smoke: true }],
  },
  { // Volcano Island: warm rock, and a river of lava.
    seed: 131, bend: -1, sky: { top: '#2f8fd8', mid: '#ffd08a', horizon: '#ffeccb', fog: '#f6d6ae' }, cloud: '#fff3e2', sun: '#ffe6bd', below: '#d98a5c', sea: '#2a9dbb', lava: true, plants: 'embers',
    ground: { beach: '#e7b27c', grass: '#cf9a55', deep: '#a9683f', steep: '#b4503a', path: '#ffe2a6', verge: '#d98a52', wet: '#a8663f' },
    peaks: [{ x: 170, z: -330, size: 0.8, color: '#b4503a', low: '#8a4632', tip: '#ffb53a', smoke: true }, { x: -160, z: -800, size: 0.95, color: '#ffffff', low: '#8fb8d8', tip: '#ffffff' }],
  },
  { // Snow Island: pines, ice and a clear blue sky.
    seed: 211, bend: 0.8, sky: { top: '#2b7fd8', mid: '#86cdf6', horizon: '#eef8ff', fog: '#d8ecf8' }, cloud: '#ffffff', sun: '#fff4dc', below: '#b8d4ea', sea: '#3fb0dc', plants: 'pines',
    ground: { beach: '#e3eef7', grass: '#f7fbff', deep: '#d3e7f6', steep: '#8fb8d8', path: '#f6e3b4', verge: '#dcc592', wet: '#a9cbe0' },
    peaks: [{ x: 150, z: -560, size: 0.9, color: '#ffffff', low: '#7fa9cc', tip: '#ffffff' }, { x: -230, z: -620, size: 0.7, color: '#ffffff', low: '#8fb8d8', tip: '#ffffff' }, { x: -20, z: -860, size: 0.7, color: '#c58ae0', low: '#6f5fb0', tip: '#ffe08a' }],
  },
  { // Star Island: evening light and glowing mushrooms.
    seed: 307, bend: -0.8, sky: { top: '#343c98', mid: '#9a6fc8', horizon: '#ffc0a0', fog: '#dba4bc' }, cloud: '#ffd3d8', sun: '#ffd9b8', below: '#a878b8', sea: '#4a86c8', stars: true, plants: 'mushrooms',
    ground: { beach: '#f2c9a4', grass: '#58a898', deep: '#3f8290', steep: '#a5689c', path: '#ffe3b4', verge: '#dc9c8c', wet: '#b98a92' },
    peaks: [{ x: -200, z: -700, size: 0.9, color: '#8a5fb8', low: '#4f6fa8', tip: '#ffe08a' }, { x: 190, z: -760, size: 0.7, color: '#a5689c', low: '#58588f', tip: '#ffe08a' }],
  },
];
