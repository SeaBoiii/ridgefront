// Painted sprites beyond the scenery set: the gold deposits in their three stages of working,
// the foreground clumps along the bottom of the field and the siege vehicles. Generated with
// OpenAI image generation through Codex. Everything here is optional: until an image has
// loaded (or if it cannot load), callers fall back to their ink drawings.
const base = new URL('../../assets/art/', import.meta.url);
const cache = new Map();

function entry(path) {
  let e = cache.get(path);
  if (!e) {
    e = { img: null, ready: null };
    e.ready = new Promise((resolve) => {
      if (typeof Image === 'undefined') return resolve(null);
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        e.img = img;
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = new URL(path, base).href;
    });
    cache.set(path, e);
  }
  return e;
}

// The image if it has loaded, otherwise null (and the load starts).
export function art(path) {
  return entry(path).img;
}

export function preloadArt(paths) {
  return Promise.all(paths.map((p) => entry(p).ready));
}

export const DEPOSIT_STYLES = ['boulders', 'seam', 'quartz', 'rich'];
export const DEPOSIT_STAGES = ['full', 'worked', 'spent'];
export const depositPath = (style, stage) => `deposits/${style}-${stage}.webp`;

// Foreground clumps for each map's scenery set.
export const FOREGROUND = {
  desert: ['drygrass', 'sandstone', 'drygrass'],
  persian: ['drygrass', 'reeds', 'drygrass'],
  marsh: ['reeds', 'reeds', 'greengrass'],
  highland: ['thistle', 'stones', 'greengrass'],
  lava: ['basalt', 'basalt', 'drygrass'],
  snow: ['snowrocks', 'snowgrass', 'snowgrass'],
  river: ['reeds', 'drygrass', 'greengrass'],
  orchard: ['greengrass', 'stones', 'thistle'],
  nile: ['papyrus', 'reeds', 'greengrass'],
  nubia: ['granite', 'drygrass', 'drygrass'],
  zagros: ['greengrass', 'thistle', 'stones'],
  plain: ['drygrass', 'drygrass', 'stones'],
  dunes: ['drygrass', 'sandstone', 'stones'],
};
export const foregroundPath = (kind) => `foreground/${kind}.webp`;
