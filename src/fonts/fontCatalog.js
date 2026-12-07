import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';

export const FONT_CATALOG = [
  {
    id: 'arcade',
    label: 'VHS Arcade',
    family: 'VHSArcadeFallback',
    url: null,
    mode: 'arcade',
    defaultText: 'REMINISCENCIA',
    wallScale: 0.86,
  },
  {
    id: 'erthqake',
    label: 'Erthqake',
    family: 'ErthqakeFont',
    url: './fonts/erthqake.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.90,
  },
  {
    id: 'drunk_fonts',
    label: 'Drunk Fonts',
    family: 'DrunkFontsFace',
    url: './fonts/drunk_fonts.otf',
    mode: 'layered3d',
    defaultText: 'REMINISCENCIA',
    wallScale: 0.88,
  },
  {
    id: 'marola',
    label: 'Marola',
    family: 'MarolaFont',
    url: './fonts/marola.ttf',
    mode: 'ttf3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.88,
  },
  {
    id: 'lumpin',
    label: 'Lumpin',
    family: 'LumpinFont',
    url: './fonts/lumpin.ttf',
    mode: 'ttf3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.88,
  },
  {
    id: 'drunk_monk',
    label: 'Drunk Monk',
    family: 'DrunkMonkFont',
    url: './fonts/drunk_monk.ttf',
    mode: 'ttf3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.92,
  },
  {
    id: 'drunk_tattoo',
    label: 'Drunk Tattoo',
    family: 'DrunkTattooFont',
    url: './fonts/drunk_tattoo.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.92,
  },
  {
    id: 'sketch_written',
    label: 'Sketch Written',
    family: 'SketchWrittenFont',
    url: './fonts/sketch_written.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.90,
  },
  {
    id: 'scribble_scratch',
    label: 'Scribble Scratch',
    family: 'ScribbleScratchFont',
    url: './fonts/scribble_scratch.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.88,
  },
  {
    id: 'sketchy_times',
    label: 'Sketchy Times',
    family: 'SketchyTimesFont',
    url: './fonts/sketchy_times.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.90,
  },
  {
    id: 'sketchtica',
    label: 'Sketchtica',
    family: 'SketchticaFont',
    url: './fonts/sketchtica.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.90,
  },
  {
    id: 'flavormaker',
    label: 'Flavor Maker',
    family: 'FlavorMakerFont',
    url: './fonts/flavormaker.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.90,
  },
  {
    id: 'trash_secret',
    label: 'Trash Secret',
    family: 'TrashSecretFont',
    url: './fonts/trash_secret.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.90,
  },
  {
    id: 'another_danger',
    label: 'Another Danger',
    family: 'AnotherDangerFont',
    url: './fonts/another_danger.otf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.88,
  },
  {
    id: 'decaying_felt_pen',
    label: 'Decaying Felt Pen',
    family: 'DecayingFeltPenFont',
    url: './fonts/decaying_felt_pen.ttf',
    mode: 'layered3d',
    defaultText: 'REMINISCENCIA',
    forceUpper: true,
    wallScale: 0.90,
  },
  {
    id: 'dark_waters',
    label: 'Dark Waters',
    family: 'DarkWatersFont',
    url: './fonts/dark_waters.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.90,
  },
  {
    id: 'dirty_grunge',
    label: 'Dirty Grunge',
    family: 'DirtyGrungeFont',
    url: './fonts/dirty_grunge.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.90,
  },
  {
    id: 'prison_walls',
    label: 'Prison Walls',
    family: 'PrisonWallsFont',
    url: './fonts/prison_walls.ttf',
    mode: 'layered3d',
    defaultText: 'Reminiscencia',
    wallScale: 0.88,
  },
];

const ttfLoader = new TTFLoader();
const fontLoader = new FontLoader();
const fontFacePromises = new Map();
const threeFontCache = new Map();

export function getFontEntry(fontId) {
  return FONT_CATALOG.find((f) => f.id === fontId) || FONT_CATALOG[0];
}

export function loadFontFace(fontId) {
  const entry = getFontEntry(fontId);
  if (!entry.url) return Promise.resolve(entry);

  if (fontFacePromises.has(entry.id)) {
    return fontFacePromises.get(entry.id);
  }

  const p = (async () => {
    try {
      const face = new FontFace(entry.family, `url("${entry.url}")`);
      const loaded = await face.load();
      document.fonts.add(loaded);
      await document.fonts.ready;
    } catch (err) {
      console.warn(`[FontCatalog] Could not load FontFace ${entry.id}:`, err);
    }
    return entry;
  })();

  fontFacePromises.set(entry.id, p);
  return p;
}

export function loadThreeFont(fontId) {
  const entry = getFontEntry(fontId);
  if (!entry.url || entry.mode !== 'ttf3d') {
    return Promise.resolve(null);
  }

  if (threeFontCache.has(entry.id)) {
    return threeFontCache.get(entry.id);
  }

  const p = new Promise((resolve) => {
    ttfLoader.load(
      entry.url,
      (json) => {
        try {
          const parsed = fontLoader.parse(json);
          resolve(parsed);
        } catch (err) {
          console.warn(`[FontCatalog] Parse failed for ${entry.id}:`, err);
          resolve(null);
        }
      },
      undefined,
      (err) => {
        console.warn(`[FontCatalog] TTFLoader failed for ${entry.id}:`, err);
        resolve(null);
      }
    );
  });

  threeFontCache.set(entry.id, p);
  return p;
}

export function preloadAllFontFaces() {
  return Promise.all(FONT_CATALOG.filter((f) => f.url).map((f) => loadFontFace(f.id)));
}
