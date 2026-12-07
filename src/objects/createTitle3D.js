import * as THREE from 'three';
import { getFontEntry, loadFontFace, loadThreeFont } from '../fonts/fontCatalog.js';

export const TITLE_STYLES = {
  vhs_phosphor:    { id: 'vhs_phosphor',    index: 0, label: 'Fósforo VHS' },
  liquid_chrome:   { id: 'liquid_chrome',   index: 1, label: 'Cromo Líquido' },
  hologram:        { id: 'hologram',        index: 2, label: 'Holograma Neón' },
  obsidian_rim:    { id: 'obsidian_rim',    index: 3, label: 'Obsidiana Ácido' },
  prism_thermal:   { id: 'prism_thermal',   index: 4, label: 'Prisma Iridescente' },
  frozen_crystal:  { id: 'frozen_crystal',  index: 5, label: 'Cristal Congelado' },
  molten_plasma:   { id: 'molten_plasma',   index: 6, label: 'Plasma Fundido' },
  cyber_wireframe: { id: 'cyber_wireframe', index: 7, label: 'Matriz Wireframe' },
  analog_corrupt:  { id: 'analog_corrupt',  index: 8, label: 'Falla Datamosh' },
};

export const GLYPHS = {
  A: ['0011100','0110110','1100011','1100011','1111111','1100011','1100011'],
  B: ['1111110','1100011','1100011','1111110','1100011','1100011','1111110'],
  C: ['0111110','1100011','1100000','1100000','1100000','1100011','0111110'],
  D: ['1111100','1100110','1100011','1100011','1100011','1100110','1111100'],
  E: ['1111111','1100000','1100000','1111110','1100000','1100000','1111111'],
  F: ['1111111','1100000','1100000','1111110','1100000','1100000','1100000'],
  G: ['0111110','1100011','1100000','1101111','1100011','1100011','0111111'],
  H: ['1100011','1100011','1100011','1111111','1100011','1100011','1100011'],
  I: ['11111','01110','01110','01110','01110','01110','11111'],
  J: ['0011111','0000110','0000110','0000110','1100110','1100110','0111100'],
  K: ['1100011','1100110','1101100','1111000','1101100','1100110','1100011'],
  L: ['1100000','1100000','1100000','1100000','1100000','1100000','1111111'],
  M: ['11000011','11100111','11111111','11011011','11000011','11000011','11000011'],
  N: ['1100011','1110011','1111011','1101111','1100111','1100011','1100011'],
  'Ñ': ['0110110','1100011','1110011','1111011','1101111','1100111','1100011'],
  O: ['0111110','1100011','1100011','1100011','1100011','1100011','0111110'],
  P: ['1111110','1100011','1100011','1111110','1100000','1100000','1100000'],
  Q: ['0111110','1100011','1100011','1100011','1101011','1100110','0111101'],
  R: ['1111110','1100011','1100011','1111110','1101100','1100110','1100011'],
  S: ['0111111','1100000','1100000','0111110','0000011','0000011','1111110'],
  T: ['1111111','0011100','0011100','0011100','0011100','0011100','0011100'],
  U: ['1100011','1100011','1100011','1100011','1100011','1100011','0111110'],
  V: ['1100011','1100011','1100011','1100011','0110110','0011100','0001000'],
  W: ['11000011','11000011','11000011','11011011','11111111','11100111','11000011'],
  X: ['1100011','0110110','0011100','0011100','0011100','0110110','1100011'],
  Y: ['1100011','0110110','0011100','0011100','0011100','0011100','0011100'],
  Z: ['1111111','0000110','0001100','0011000','0110000','1100000','1111111'],
  '0': ['0111110','1100111','1101011','1110011','1100011','1100011','0111110'],
  '1': ['0011100','0111100','0011100','0011100','0011100','0011100','1111111'],
  '2': ['0111110','1100011','0000011','0011110','0110000','1100000','1111111'],
  '3': ['1111110','0000011','0000011','0011110','0000011','0000011','1111110'],
  '4': ['0001110','0011110','0110110','1100110','1111111','0000110','0000110'],
  '5': ['1111111','1100000','1111110','0000011','0000011','1100011','0111110'],
  '6': ['0111110','1100000','1111110','1100011','1100011','1100011','0111110'],
  '7': ['1111111','0000011','0000110','0001100','0011000','0011000','0011000'],
  '8': ['0111110','1100011','1100011','0111110','1100011','1100011','0111110'],
  '9': ['0111110','1100011','1100011','0111111','0000011','0000110','0111100'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  '.': ['000','000','000','000','000','110','110'],
  ' ': ['0000','0000','0000','0000','0000','0000','0000'],
};

export function drawArcadeTitleToCanvas(ctx, rawText, width, height, fillRatioW = 0.86) {
  const clean = (rawText || 'REMINISCENCIA')
    .toUpperCase()
    .replace(/[ÁÀÄ]/g, 'A')
    .replace(/[ÉÈË]/g, 'E')
    .replace(/[ÍÌÏ]/g, 'I')
    .replace(/[ÓÒÖ]/g, 'O')
    .replace(/[ÚÙÜ]/g, 'U')
    .trim() || 'REMINISCENCIA';

  const chars = Array.from(clean);
  const gapCols = 2.0;
  const glyphList = chars.map((ch) => GLYPHS[ch] || GLYPHS[' ']);
  let totalCols = 0;
  glyphList.forEach((g, idx) => {
    totalCols += g[0].length;
    if (idx < glyphList.length - 1) totalCols += gapCols;
  });

  const cellW = Math.min((width * fillRatioW) / Math.max(totalCols, 1), (height * 0.24) / 7.0);
  const cellH = cellW * 1.18;
  const totalW = totalCols * cellW;
  const totalH = 7 * cellH;
  const startX = (width - totalW) * 0.5;
  const startY = (height - totalH) * 0.5;

  ctx.fillStyle = '#ffffff';
  let cx = startX;
  for (const g of glyphList) {
    const rows = g.length;
    const cols = g[0].length;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if (g[r][col] === '1') {
          ctx.fillRect(cx + col * cellW - 0.5, startY + r * cellH - 0.5, cellW + 1.0, cellH + 1.0);
        }
      }
    }
    cx += (cols + gapCols) * cellW;
  }
}

function glyphToShapes(grid, cellW, cellH) {
  const rows = grid.length;
  const cols = grid[0].length;
  const isOn = (c, r) => r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] === '1';

  const edgeMap = new Map();
  const addEdge = (x1, y1, x2, y2) => {
    const key = `${x1},${y1}`;
    if (!edgeMap.has(key)) edgeMap.set(key, []);
    edgeMap.get(key).push({ x1, y1, x2, y2, used: false });
  };

  for (let r = 0; r < rows; r++) {
    const y0 = rows - 1 - r;
    const y1 = y0 + 1;
    for (let c = 0; c < cols; c++) {
      if (!isOn(c, r)) continue;
      if (!isOn(c, r + 1)) addEdge(c, y0, c + 1, y0);
      if (!isOn(c + 1, r)) addEdge(c + 1, y0, c + 1, y1);
      if (!isOn(c, r - 1)) addEdge(c + 1, y1, c, y1);
      if (!isOn(c - 1, r)) addEdge(c, y1, c, y0);
    }
  }

  const loops = [];
  for (const [, edges] of edgeMap) {
    for (const startEdge of edges) {
      if (startEdge.used) continue;
      const pts = [];
      let curr = startEdge;
      let guard = 0;
      while (curr && !curr.used && guard++ < 500) {
        curr.used = true;
        pts.push([curr.x1, curr.y1]);
        const nextKey = `${curr.x2},${curr.y2}`;
        const candidates = (edgeMap.get(nextKey) || []).filter((e) => !e.used);
        if (candidates.length === 0) break;
        if (candidates.length === 1) {
          curr = candidates[0];
        } else {
          const dx = curr.x2 - curr.x1;
          const dy = curr.y2 - curr.y1;
          curr = candidates.find((e) => e.x2 - e.x1 === dy && e.y2 - e.y1 === -dx) || candidates[0];
        }
      }
      if (pts.length >= 4) {
        const simp = [];
        for (let i = 0; i < pts.length; i++) {
          const prev = pts[(i - 1 + pts.length) % pts.length];
          const p = pts[i];
          const next = pts[(i + 1) % pts.length];
          if ((p[0] - prev[0]) * (next[1] - p[1]) - (p[1] - prev[1]) * (next[0] - p[0]) !== 0) {
            simp.push(p);
          }
        }
        if (simp.length >= 3) loops.push(simp);
      }
    }
  }

  const signedArea = (poly) => {
    let a = 0;
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i];
      const [x2, y2] = poly[(i + 1) % poly.length];
      a += x1 * y2 - x2 * y1;
    }
    return a * 0.5;
  };

  const pointInPoly = (pt, poly) => {
    let inside = false;
    const [px, py] = pt;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i];
      const [xj, yj] = poly[j];
      const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  const outers = [];
  const holes = [];
  for (const poly of loops) {
    if (signedArea(poly) > 0) outers.push({ poly, holes: [] });
    else holes.push(poly);
  }
  for (const h of holes) {
    const testPt = [h[0][0] + 0.001, h[0][1] + 0.001];
    const parent = outers.find((o) => pointInPoly(testPt, o.poly)) || outers[0];
    if (parent) parent.holes.push(h);
  }

  const cx = cols * 0.5;
  const cy = rows * 0.5;
  return outers.map((o) => {
    const shape = new THREE.Shape();
    o.poly.forEach(([x, y], i) => {
      const sx = (x - cx) * cellW;
      const sy = (y - cy) * cellH;
      if (i === 0) shape.moveTo(sx, sy);
      else shape.lineTo(sx, sy);
    });
    shape.closePath();
    for (const h of o.holes) {
      const path = new THREE.Path();
      h.forEach(([x, y], i) => {
        const sx = (x - cx) * cellW;
        const sy = (y - cy) * cellH;
        if (i === 0) path.moveTo(sx, sy);
        else path.lineTo(sx, sy);
      });
      path.closePath();
      shape.holes.push(path);
    }
    return shape;
  });
}

// =============================================================================
// 9 CREATIVE MULTI-STYLE GLSL SHADERS FOR 3D TITLE
// =============================================================================

const TITLE_FRONT_VS = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;

  uniform float uTime;
  uniform float uGlitch;
  uniform float uBurst;

  float h11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  void main() {
    vLocalPos = position;
    vec3 pos = position;
    float qFast = floor(uTime * 24.0);
    float band = floor(position.y * 18.0);
    float trig = step(0.92 - uBurst * 0.16, h11(band * 13.7 + qFast));
    pos.x += (h11(band * 7.3 + qFast) - 0.5) * 0.045 * (uGlitch * 0.35 + uBurst * 1.4) * trig;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const TITLE_FRONT_FS = /* glsl */ `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;

  uniform float uTime;
  uniform float uGlitch;
  uniform float uBurst;
  uniform float uTitleChroma;
  uniform float uStyle; // 0..8
  uniform vec3 uPrimaryCol;
  uniform vec3 uSecondaryCol;
  uniform vec3 uHighlightCol;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.1 + vec2(5.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  vec3 thinFilmPrism(float x) {
    return 0.55 + 0.45 * cos(6.28318 * (x + vec3(0.0, 0.28, 0.58)));
  }

  void main() {
    float t = uTime;
    float ny = clamp((vLocalPos.y + 0.38) / 0.76, 0.0, 1.0);
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDirW);
    float ndv = max(dot(N, V), 0.0);
    float fres = pow(1.0 - ndv, 2.8);

    float scan = 0.88 + 0.12 * sin(vWorldPos.y * 155.0 + t * 3.5);
    float flick = 0.96 + 0.04 * sin(t * 48.0 + vWorldPos.x * 3.0);
    float sweepPos = sin(t * 0.68) * 3.2;
    float sweep = exp(-pow(((vWorldPos.x + vWorldPos.y * 0.4) - sweepPos) * 1.45, 2.0));

    float qFast = floor(t * 24.0);
    float row = floor(vWorldPos.y * 58.0);
    float dropTrig = step(0.962 - (uGlitch * 0.02 + uBurst * 0.07), hash12(vec2(row, qFast)));

    vec3 col = vec3(1.0);
    float outAlpha = 1.0;

    if (uStyle < 0.5) {
      // 0: FÓSFORO VHS
      vec3 core = vec3(1.12, 1.16, 1.28);
      col = mix(core, uSecondaryCol * 1.32, smoothstep(0.30, 0.0, ny) * 0.50);
      col = mix(col, mix(uHighlightCol, vec3(0.88, 0.94, 1.32), 0.50) * 1.24, smoothstep(0.70, 1.0, ny) * 0.38);
      col += vec3(0.48, 0.62, 1.20) * (sweep * 0.45 + fres * 0.52);
      col *= scan * flick * mix(1.0, 0.28, dropTrig);
    } else if (uStyle < 1.5) {
      // 1: CROMO LÍQUIDO
      vec3 R = reflect(-V, N);
      float horizon = smoothstep(-0.35, 0.55, R.y + sin(vWorldPos.x * 2.8 + t * 1.2) * 0.12);
      vec3 skyRef = mix(vec3(0.10, 0.09, 0.24), vec3(0.85, 0.92, 1.25), horizon);
      float ridge = pow(max(0.0, 1.0 - abs(R.y - 0.12) * 3.2), 4.0);
      col = skyRef * (0.65 + 0.55 * fres) + vec3(1.35, 1.42, 1.75) * (ridge * 0.95 + sweep * 0.95);
      col += uPrimaryCol * 0.65 * (1.0 - horizon) + uSecondaryCol * smoothstep(0.18, 0.0, ny) * 0.35;
    } else if (uStyle < 2.5) {
      // 2: HOLOGRAMA NEÓN
      float holoLine = 0.5 + 0.5 * sin(vWorldPos.y * 85.0 - t * 9.0);
      float laserBand = exp(-pow(fract(vWorldPos.y * 0.45 - t * 0.32) - 0.5, 2.0) * 90.0);
      vec3 holoCol = mix(uPrimaryCol * 1.35, vec3(0.42, 0.94, 1.45), 0.52 + 0.48 * fres);
      col = holoCol * (0.28 + 1.35 * fres + 0.55 * pow(holoLine, 3.0) + laserBand * 1.25) + uSecondaryCol * laserBand * 0.45;
      outAlpha = clamp(0.24 + fres * 0.85 + pow(holoLine, 3.0) * 0.28 + laserBand * 0.55, 0.18, 0.98);
    } else if (uStyle < 3.5) {
      // 3: OBSIDIANA ÁCIDO
      vec3 matte = vec3(0.024, 0.024, 0.044) * (0.85 + 0.15 * scan);
      float rim = pow(1.0 - ndv, 2.2);
      col = matte + uSecondaryCol * rim * 1.55 + uHighlightCol * sweep * 0.55 + uSecondaryCol * smoothstep(0.14, 0.0, ny) * 0.72;
    } else if (uStyle < 4.5) {
      // 4: PRISMA IRIDESCENTE
      float phase = ndv * 1.35 + vWorldPos.x * 0.24 + vWorldPos.y * 0.32 - t * 0.35;
      col = mix(uPrimaryCol * 1.1, thinFilmPrism(phase) * 1.42, 0.75) * (0.78 + 0.45 * fres + sweep * 0.65);
      col *= scan * mix(1.0, 0.32, dropTrig);
    } else if (uStyle < 5.5) {
      // 5: CRISTAL CONGELADO (Cryo-Ice & Shimmering Glacial Caustics!)
      float crack = fbm(vWorldPos.xy * 6.5 + vec2(0.0, t * 0.12));
      float facet = smoothstep(0.38, 0.72, vnoise(vWorldPos.xy * 14.0 - vec2(t * 0.08, 0.0)));
      float caustic = pow(max(0.0, 1.0 - abs(crack - 0.52) * 5.2), 3.0);
      vec3 iceBase = mix(vec3(0.16, 0.46, 0.88), vec3(0.86, 0.97, 1.35), facet * 0.65 + fres * 0.55);
      col = iceBase + vec3(0.95, 1.25, 1.75) * (caustic * 0.95 + sweep * 0.85 + fres * 0.65);
      outAlpha = clamp(0.68 + fres * 0.32 + caustic * 0.2, 0.68, 1.0);
    } else if (uStyle < 6.5) {
      // 6: PLASMA FUNDIDO (Domain-warped Incandescent Energy Veins in Charred Crust!)
      vec2 pUv = vWorldPos.xy * 2.4;
      vec2 warp = vec2(fbm(pUv + vec2(t * 0.35, -t * 0.22)), fbm(pUv + vec2(-t * 0.28, t * 0.31)));
      float lava = fbm(pUv + warp * 1.85);
      float vein = smoothstep(0.42, 0.76, lava);
      vec3 crust = vec3(0.035, 0.022, 0.065);
      vec3 hotMid = mix(uPrimaryCol * 1.45, vec3(1.35, 0.22, 0.55), 0.52);
      vec3 hotCore = mix(uSecondaryCol * 1.48, vec3(1.55, 1.45, 0.85), 0.45);
      col = mix(crust, hotMid, smoothstep(0.28, 0.62, lava));
      col = mix(col, hotCore, pow(vein, 2.2));
      col += uHighlightCol * fres * 0.75;
    } else if (uStyle < 7.5) {
      // 7: MATRIZ WIREFRAME (Cybernetic Glowing Blueprint Grid + Scan Pulse!)
      float pulse = exp(-pow(fract(vWorldPos.y * 0.55 - t * 0.42) - 0.5, 2.0) * 70.0);
      vec3 wireCol = mix(vec3(0.28, 0.92, 1.50), uHighlightCol * 1.5, 0.45 + 0.55 * sin(vWorldPos.x * 2.0 + t));
      col = wireCol * (0.85 + pulse * 1.35) + uSecondaryCol * pulse * 0.55;
      outAlpha = 0.92;
    } else {
      // 8: FALLA DATAMOSH (Corrupted RGB Block Slices & Analog Glitch Static!)
      vec2 bGrid = floor(vWorldPos.xy * vec2(7.0, 14.0));
      float br = hash12(bGrid + vec2(floor(t * 9.0), 3.7));
      vec3 blkCol = vec3(1.18, 1.20, 1.32);
      if (br > 0.74) blkCol = uSecondaryCol * 1.45;
      else if (br > 0.48) blkCol = uHighlightCol * 1.45;
      else if (br < 0.18) blkCol = vec3(0.04, 0.02, 0.12);
      float rowSplit = step(0.82, hash12(vec2(floor(vWorldPos.y * 42.0), qFast)));
      col = mix(blkCol, vec3(1.45, 0.18, 0.88), rowSplit * 0.75) * scan;
    }

    vec3 keyDir = normalize(vec3(0.32, 0.72, 0.62));
    float keyLit = 0.58 + 0.52 * max(dot(N, keyDir), 0.0);
    col *= keyLit;

    vec3 rightV = normalize(cross(vec3(0.0, 1.0, 0.0), V));
    float caEdge = dot(N, rightV) * uTitleChroma * 0.42;
    col.r *= 1.0 + max(0.0, caEdge);
    col.b *= 1.0 + max(0.0, -caEdge);

    col += mix(uHighlightCol, uSecondaryCol, step(0.5, fract(vWorldPos.x * 1.5 + t * 8.0))) * uBurst * 0.42;
    gl_FragColor = vec4(col, outAlpha);
  }
`;

// Layered Volumetric 3D Shader (for Erthqake, Drunk Fonts, Drunk Tattoo) supporting all 9 styles!
const LAYERED_3D_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vLayerNorm;
  uniform float uLayerNorm;
  void main() {
    vUv = uv;
    vLayerNorm = uLayerNorm;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LAYERED_3D_FS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vLayerNorm;

  uniform sampler2D uGlyphTex;
  uniform float uTime;
  uniform float uGlitch;
  uniform float uBurst;
  uniform float uTitleChroma;
  uniform float uStyle;
  uniform vec3 uPrimaryCol;
  uniform vec3 uSecondaryCol;
  uniform vec3 uHighlightCol;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  vec3 thinFilmPrism(float x) {
    return 0.55 + 0.45 * cos(6.28318 * (x + vec3(0.0, 0.28, 0.58)));
  }

  void main() {
    float t = uTime;
    float qFast = floor(t * 24.0);
    float row = floor(vWorldPos.y * 62.0);
    float tearTrig = step(0.955 - (uGlitch * 0.025 + uBurst * 0.09), hash12(vec2(row, qFast)));
    float tear = (hash12(vec2(row + 19.0, qFast)) - 0.5) * 0.06 * (uGlitch * 0.4 + uBurst) * tearTrig;

    vec2 uv = vec2(vUv.x + tear, vUv.y);
    float caShift = uTitleChroma * (0.018 + uBurst * 0.010);
    float aR = texture2D(uGlyphTex, uv + vec2(caShift, caShift * 0.25)).a;
    float aG = texture2D(uGlyphTex, uv).a;
    float aB = texture2D(uGlyphTex, uv - vec2(caShift, caShift * 0.25)).a;
    float alpha = max(aG, max(aR, aB));
    if (alpha < 0.14) discard;

    float isFront = smoothstep(0.88, 1.0, vLayerNorm);
    float sweepPos = sin(t * 0.68) * 3.2;
    float sweep = exp(-pow(((vWorldPos.x + vWorldPos.y * 0.4) - sweepPos) * 1.5, 2.0));
    float scan = 0.88 + 0.12 * sin(vWorldPos.y * 155.0 + t * 3.5);

    vec3 depthCol;
    vec3 frontCol;
    float outAlpha = mix(alpha * (0.72 + 0.25 * vLayerNorm), alpha, isFront);

    if (uStyle < 0.5) {
      depthCol = mix(vec3(0.04, 0.03, 0.16), uPrimaryCol * 1.05, vLayerNorm) + uHighlightCol * pow(vLayerNorm, 3.0) * (0.55 + 0.75 * sweep);
      float yelA = texture2D(uGlyphTex, uv + vec2(0.012, 0.014)).a;
      float vioA = texture2D(uGlyphTex, uv - vec2(0.014, 0.012)).a;
      frontCol = vec3(1.16, 1.20, 1.34) * scan;
      frontCol = mix(frontCol, uSecondaryCol * 1.38, smoothstep(0.30, 0.05, vUv.y) * 0.48);
      frontCol += uSecondaryCol * max(0.0, yelA - alpha * 0.6) * 0.95 + uHighlightCol * max(0.0, vioA - alpha * 0.6) * 0.95 + vec3(0.45, 0.58, 1.20) * sweep * 0.55;
    } else if (uStyle < 1.5) {
      depthCol = mix(vec3(0.14, 0.16, 0.30), vec3(0.85, 0.92, 1.25), pow(vLayerNorm, 1.4));
      frontCol = mix(vec3(0.28, 0.34, 0.58), vec3(1.42, 1.48, 1.75), smoothstep(0.25, 0.82, vUv.y + sweep * 0.4));
    } else if (uStyle < 2.5) {
      float holoLine = 0.5 + 0.5 * sin(vWorldPos.y * 85.0 - t * 9.0);
      vec3 hCol = mix(uPrimaryCol * 1.3, vec3(0.42, 0.94, 1.45), vLayerNorm);
      depthCol = hCol * (0.45 + 0.65 * holoLine);
      frontCol = hCol * (1.15 + 0.75 * pow(holoLine, 2.0));
      outAlpha *= 0.55;
    } else if (uStyle < 3.5) {
      depthCol = mix(uPrimaryCol * 0.85, uSecondaryCol * 1.55, pow(vLayerNorm, 1.8));
      frontCol = vec3(0.03, 0.03, 0.055) + uSecondaryCol * sweep * 0.45;
    } else if (uStyle < 4.5) {
      vec3 prism = thinFilmPrism(vLayerNorm * 0.8 + vWorldPos.x * 0.25 + vWorldPos.y * 0.30 - t * 0.35);
      depthCol = prism * (0.55 + 0.65 * vLayerNorm);
      frontCol = prism * (1.28 + 0.45 * sweep) * scan;
    } else if (uStyle < 5.5) {
      float iceN = vnoise(vWorldPos.xy * 12.0 + t * 0.1);
      depthCol = mix(vec3(0.12, 0.42, 0.85), vec3(0.85, 0.98, 1.45), vLayerNorm * iceN);
      frontCol = mix(vec3(0.45, 0.82, 1.25), vec3(1.15, 1.35, 1.65), iceN) + vec3(0.5, 0.8, 1.3) * sweep;
    } else if (uStyle < 6.5) {
      float lv = vnoise(vWorldPos.xy * 4.5 + vec2(t * 0.4, -t * 0.3));
      depthCol = mix(vec3(0.06, 0.02, 0.12), uPrimaryCol * 1.35, vLayerNorm);
      frontCol = mix(vec3(0.05, 0.02, 0.08), uSecondaryCol * 1.55, smoothstep(0.32, 0.78, lv));
    } else if (uStyle < 7.5) {
      float grid = max(smoothstep(0.82, 0.96, abs(sin(vUv.x * 45.0))), smoothstep(0.82, 0.96, abs(sin(vUv.y * 45.0))));
      depthCol = vec3(0.25, 0.88, 1.45) * (0.3 + 0.7 * grid);
      frontCol = vec3(0.42, 1.05, 1.65) * (0.5 + 0.9 * grid);
      outAlpha *= 0.72;
    } else {
      float br = hash12(floor(vWorldPos.xy * vec2(7.0, 14.0)) + vec2(floor(t * 9.0), 3.7));
      depthCol = mix(uPrimaryCol, uSecondaryCol, step(0.55, br));
      frontCol = mix(vec3(1.2), mix(uSecondaryCol * 1.45, uHighlightCol * 1.45, step(0.5, br)), 0.65) * scan;
    }

    vec3 col = mix(depthCol * mix(0.32, 1.0, pow(vLayerNorm, 1.35)), frontCol, isFront);
    if (uTitleChroma > 0.005) {
      vec3 caMask = mix(vec3(aG), vec3(aR, aG, aB), clamp(uTitleChroma * 1.15, 0.0, 1.0));
      col = col * (caMask / max(alpha, 0.001));
      float chGlow = min(uTitleChroma, 1.4) * 0.85;
      col += vec3(1.15, 0.12, 0.28) * max(0.0, aR - aG) * chGlow
           + vec3(0.10, 0.85, 1.35) * max(0.0, aB - aG) * chGlow;
    }
    col += mix(uHighlightCol, uSecondaryCol, step(0.5, fract(vWorldPos.x * 1.5 + t * 8.0))) * uBurst * 0.42;
    gl_FragColor = vec4(col, outAlpha);
  }
`;

function createCharTexture(char, fontFamily) {
  const size = 256;
  const drawPx = 132;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.font = `${drawPx}px "${fontFamily}", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(char, size * 0.5, size * 0.54);

  const metrics = ctx.measureText(char);
  const adv = Math.max(metrics.width / drawPx, 0.32);

  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return { tex, advance: adv };
}

export function createTitle3D(initialText, sharedUniforms) {
  const rootGroup = new THREE.Group();
  rootGroup.position.set(0, 0.36, 0.35);

  const styleUniform = { value: 0 };

  const frontMat = new THREE.ShaderMaterial({
    vertexShader: TITLE_FRONT_VS,
    fragmentShader: TITLE_FRONT_FS,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uGlitch: sharedUniforms.uGlitch,
      uBurst: sharedUniforms.uBurst,
      uTitleChroma: sharedUniforms.uTitleChroma || { value: 0.45 },
      uStyle: styleUniform,
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
    },
    transparent: true,
    toneMapped: false,
  });

  const sideMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#130d3c'),
    emissive: new THREE.Color('#120a3a'),
    emissiveIntensity: 0.68,
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    iridescence: 0.85,
    iridescenceIOR: 1.45,
    envMapIntensity: 2.6,
    transparent: false,
    opacity: 1.0,
    wireframe: false,
  });

  const caRedMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ff1e52'),
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const caCyanMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#18dcff'),
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  let letterEntries = [];
  let caGhostPairs = [];
  let disposables = [];
  let depthScale = 1.15;
  let textScale = 1.0;
  let textStretchX = 1.0;
  let textStretchY = 1.0;
  let textScatter = 0.0;
  let currentFontId = 'arcade';
  let currentText = initialText || 'REMINISCENCIA';
  let currentStyleId = 'vhs_phosphor';
  let layoutMode = 'horizontal'; // 'horizontal' | 'vertical'
  // Vertical 9:16 default flipped to +1 (+90 deg CCW, classic left-spine bottom-to-top!)
  let verticalDir = 1; // +1 = +90 deg CCW (bottom-to-top, facing right toward TVs), -1 = -90 deg CW
  let mirrorH = false;
  let buildToken = 0;

  let introActive = false;
  let introElapsed = 0;
  const INTRO_DURATION = 6.4;

  function clearLetters() {
    for (const item of letterEntries) rootGroup.remove(item.pivot);
    for (const d of disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    letterEntries = [];
    caGhostPairs = [];
    disposables = [];
  }

  function hashSeed(idx, salt) {
    const x = Math.sin((idx + 1) * 127.1 + salt * 311.7) * 43758.5453123;
    return (x - Math.floor(x)) * 2.0 - 1.0;
  }

  function registerLetter(pivot, scaleTarget, centerX, idx, total) {
    rootGroup.add(pivot);
    letterEntries.push({
      pivot,
      scaleTarget,
      baseX: centerX,
      index: idx,
      total,
      randX: hashSeed(idx, 1.3),
      randY: hashSeed(idx, 4.7),
      randZ: hashSeed(idx, 9.1),
      randRx: hashSeed(idx, 13.7),
      randRy: hashSeed(idx, 19.3),
      randRz: hashSeed(idx, 27.9),
      randS: hashSeed(idx, 33.1),
      glitchOffset: new THREE.Vector3(),
      glitchRot: new THREE.Vector3(),
    });
  }

  function buildArcadeLetters(rawText) {
    const clean = (rawText || 'REMINISCENCIA')
      .toUpperCase()
      .replace(/[ÁÀÄ]/g, 'A')
      .replace(/[ÉÈË]/g, 'E')
      .replace(/[ÍÌÏ]/g, 'I')
      .replace(/[ÓÒÖ]/g, 'O')
      .replace(/[ÚÙÜ]/g, 'U')
      .trim() || 'REMINISCENCIA';

    const chars = Array.from(clean);
    const gapCols = 2.0;
    const glyphList = chars.map((ch) => GLYPHS[ch] || GLYPHS[' ']);
    let totalCols = 0;
    glyphList.forEach((g, idx) => {
      totalCols += g[0].length;
      if (idx < glyphList.length - 1) totalCols += gapCols;
    });

    const targetSpanW = 4.45;
    const cellW = Math.min(targetSpanW / Math.max(totalCols, 1), 0.115);
    const cellH = cellW * 1.18;
    const totalW = totalCols * cellW;
    const baseDepth = 0.36;

    let cursorX = -totalW * 0.5;
    glyphList.forEach((grid, idx) => {
      const cols = grid[0].length;
      const letterW = cols * cellW;
      const centerX = cursorX + letterW * 0.5;

      const shapes = glyphToShapes(grid, cellW, cellH);
      if (shapes.length > 0) {
        const geo = new THREE.ExtrudeGeometry(shapes, {
          depth: baseDepth,
          bevelEnabled: true,
          bevelThickness: 0.032,
          bevelSize: 0.015,
          bevelOffset: 0,
          bevelSegments: 4,
          curveSegments: 2,
        });
        geo.translate(0, 0, -baseDepth * 0.5);
        geo.computeVertexNormals();
        disposables.push(geo);

        const mesh = new THREE.Mesh(geo, [frontMat, sideMat]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const rMesh = new THREE.Mesh(geo, caRedMat);
        const cMesh = new THREE.Mesh(geo, caCyanMat);
        rMesh.castShadow = false;
        rMesh.receiveShadow = false;
        cMesh.castShadow = false;
        cMesh.receiveShadow = false;
        mesh.add(rMesh);
        mesh.add(cMesh);
        caGhostPairs.push({ rMesh, cMesh });

        const pivot = new THREE.Group();
        pivot.position.set(centerX, 0, 0);
        pivot.add(mesh);
        registerLetter(pivot, mesh, centerX, idx, glyphList.length);
      }
      cursorX += (cols + gapCols) * cellW;
    });
  }

  function buildTTF3DLetters(rawText, threeFont) {
    const clean = (rawText || 'Reminiscencia').trim() || 'Reminiscencia';
    const chars = Array.from(clean);
    const baseSize = 0.72;
    const resolution = threeFont.data.resolution || 1000;
    const scaleFactor = baseSize / resolution;

    const advances = chars.map((ch) => {
      const g = threeFont.data.glyphs[ch] || threeFont.data.glyphs[ch.toUpperCase()] || threeFont.data.glyphs[' '];
      return (g && g.ha ? g.ha : resolution * 0.45) * scaleFactor;
    });
    const rawTotalW = advances.reduce((a, b) => a + b, 0);
    const fitScale = Math.min(4.65 / Math.max(rawTotalW, 0.5), 1.35);
    const fontSize = baseSize * fitScale;
    const baseDepth = 0.32;

    let cursorX = -(rawTotalW * fitScale) * 0.5;
    chars.forEach((ch, idx) => {
      const adv = advances[idx] * fitScale;
      const centerX = cursorX + adv * 0.5;

      if (ch.trim().length > 0) {
        let shapes = threeFont.generateShapes(ch, fontSize);
        if (!shapes || shapes.length === 0) shapes = threeFont.generateShapes(ch.toUpperCase(), fontSize);
        if (shapes && shapes.length > 0) {
          const geo = new THREE.ExtrudeGeometry(shapes, {
            depth: baseDepth,
            bevelEnabled: true,
            bevelThickness: 0.024,
            bevelSize: 0.011,
            bevelSegments: 3,
            curveSegments: 8,
          });
          geo.computeBoundingBox();
          const bb = geo.boundingBox;
          const cx = (bb.min.x + bb.max.x) * 0.5;
          geo.translate(-cx, -fontSize * 0.32, -baseDepth * 0.5);
          geo.computeVertexNormals();
          disposables.push(geo);

          const mesh = new THREE.Mesh(geo, [frontMat, sideMat]);
          mesh.castShadow = true;
          mesh.receiveShadow = true;

          const rMesh = new THREE.Mesh(geo, caRedMat);
          const cMesh = new THREE.Mesh(geo, caCyanMat);
          rMesh.castShadow = false;
          rMesh.receiveShadow = false;
          cMesh.castShadow = false;
          cMesh.receiveShadow = false;
          mesh.add(rMesh);
          mesh.add(cMesh);
          caGhostPairs.push({ rMesh, cMesh });

          const pivot = new THREE.Group();
          pivot.position.set(centerX, 0, 0);
          pivot.add(mesh);
          registerLetter(pivot, mesh, centerX, idx, chars.length);
        }
      }
      cursorX += adv;
    });
  }

  function buildLayered3DLetters(rawText, fontEntry) {
    let clean = (rawText || fontEntry.defaultText).trim() || fontEntry.defaultText;
    if (fontEntry.forceUpper) clean = clean.toUpperCase();
    const chars = Array.from(clean);

    const charAssets = chars.map((ch) => {
      if (ch === ' ') return { tex: null, advance: 0.36 };
      return createCharTexture(ch, fontEntry.family);
    });

    const totalAdv = charAssets.reduce((sum, a) => sum + a.advance, 0);
    const fitScale = Math.min(4.65 / Math.max(totalAdv, 0.5), 1.05);
    const quadSize = fitScale * 1.94;
    const SLICES = 14;
    const baseDepth = 0.34;
    const sharedPlane = new THREE.PlaneGeometry(quadSize, quadSize);
    disposables.push(sharedPlane);

    let cursorX = -(totalAdv * fitScale) * 0.5;
    charAssets.forEach((asset, idx) => {
      const adv = asset.advance * fitScale;
      const centerX = cursorX + adv * 0.5;

      if (asset.tex) {
        disposables.push(asset.tex);
        const stackGroup = new THREE.Group();

        // Explicit alpha-cutout depth ShaderMaterial so sketchy/cursive fonts cast exact letter silhouettes!
        const depthMat = new THREE.ShaderMaterial({
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec2 vHighPrecisionZW;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              vHighPrecisionZW = gl_Position.zw;
            }
          `,
          fragmentShader: /* glsl */ `
            precision highp float;
            #include <packing>
            uniform sampler2D uGlyphTex;
            varying vec2 vUv;
            varying vec2 vHighPrecisionZW;
            void main() {
              if (texture2D(uGlyphTex, vUv).a < 0.22) discard;
              float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
              gl_FragColor = packDepthToRGBA(fragCoordZ);
            }
          `,
          uniforms: {
            uGlyphTex: { value: asset.tex },
          },
          side: THREE.DoubleSide,
        });
        disposables.push(depthMat);

        for (let s = 0; s < SLICES; s++) {
          const norm = s / (SLICES - 1);
          const z = (norm - 0.5) * baseDepth;
          const mat = new THREE.ShaderMaterial({
            vertexShader: LAYERED_3D_VS,
            fragmentShader: LAYERED_3D_FS,
            uniforms: {
              uGlyphTex: { value: asset.tex },
              uLayerNorm: { value: norm },
              uTime: sharedUniforms.uTime,
              uGlitch: sharedUniforms.uGlitch,
              uBurst: sharedUniforms.uBurst,
              uTitleChroma: sharedUniforms.uTitleChroma || { value: 0.45 },
              uStyle: styleUniform,
              uPrimaryCol: sharedUniforms.uPrimaryCol,
              uSecondaryCol: sharedUniforms.uSecondaryCol,
              uHighlightCol: sharedUniforms.uHighlightCol,
            },
            transparent: true,
            depthWrite: norm > 0.9,
            side: THREE.DoubleSide,
            toneMapped: false,
          });
          disposables.push(mat);

          const sliceMesh = new THREE.Mesh(sharedPlane, mat);
          sliceMesh.position.z = z;
          if (s === 0 || s === SLICES - 1 || s === Math.floor(SLICES / 2)) {
            sliceMesh.castShadow = true;
            sliceMesh.customDepthMaterial = depthMat;
          }
          stackGroup.add(sliceMesh);
        }

        const pivot = new THREE.Group();
        pivot.position.set(centerX, 0, 0);
        pivot.add(stackGroup);
        registerLetter(pivot, stackGroup, centerX, idx, chars.length);
      }
      cursorX += adv;
    });
  }

  async function rebuild(rawText = currentText, fontId = currentFontId) {
    currentText = rawText;
    currentFontId = fontId;
    const myToken = ++buildToken;
    const entry = getFontEntry(fontId);

    if (entry.mode === 'arcade') {
      clearLetters();
      buildArcadeLetters(rawText);
      setDepth(depthScale);
      return;
    }

    if (entry.mode === 'ttf3d') {
      const [threeFont] = await Promise.all([loadThreeFont(fontId), loadFontFace(fontId)]);
      if (myToken !== buildToken) return;
      clearLetters();
      if (threeFont) buildTTF3DLetters(rawText, threeFont);
      else buildLayered3DLetters(rawText, entry);
      setDepth(depthScale);
      return;
    }

    await loadFontFace(fontId);
    if (myToken !== buildToken) return;
    clearLetters();
    buildLayered3DLetters(rawText, entry);
    setDepth(depthScale);
  }

  function setDepth(scale) {
    depthScale = scale;
    const gx = Math.pow(textStretchX, 0.58);
    for (const item of letterEntries) {
      item.scaleTarget.scale.set(gx, textStretchY, depthScale);
    }
  }

  function setTypographyParams({ scale, stretchX, stretchY, scatter } = {}) {
    if (scale !== undefined) textScale = scale;
    if (stretchX !== undefined) textStretchX = stretchX;
    if (stretchY !== undefined) textStretchY = stretchY;
    if (scatter !== undefined) textScatter = scatter;
    setDepth(depthScale);
  }

  function applyStyleMaterial(primaryCol, secondaryCol, highlightCol) {
    const pCol = primaryCol || sharedUniforms.uPrimaryCol.value;
    const sCol = secondaryCol || sharedUniforms.uSecondaryCol.value;
    const hCol = highlightCol || sharedUniforms.uHighlightCol.value;

    frontMat.wireframe = false;
    sideMat.wireframe = false;
    sideMat.transparent = false;
    sideMat.opacity = 1.0;

    if (currentStyleId === 'vhs_phosphor') {
      sideMat.color.copy(pCol).multiplyScalar(0.52);
      sideMat.emissive.copy(pCol).multiplyScalar(0.45);
      sideMat.emissiveIntensity = 0.72;
      sideMat.metalness = 0.96;
      sideMat.roughness = 0.14;
      sideMat.clearcoat = 1.0;
      sideMat.iridescence = 0.82;
      sideMat.envMapIntensity = 2.6;
    } else if (currentStyleId === 'liquid_chrome') {
      sideMat.color.set('#dce4ff');
      sideMat.emissive.copy(pCol).multiplyScalar(0.18);
      sideMat.emissiveIntensity = 0.35;
      sideMat.metalness = 1.0;
      sideMat.roughness = 0.04;
      sideMat.clearcoat = 1.0;
      sideMat.iridescence = 1.0;
      sideMat.envMapIntensity = 3.8;
    } else if (currentStyleId === 'hologram') {
      sideMat.color.set('#5ee2ff');
      sideMat.emissive.copy(hCol).lerp(new THREE.Color('#38d8ff'), 0.45);
      sideMat.emissiveIntensity = 1.15;
      sideMat.metalness = 0.25;
      sideMat.roughness = 0.15;
      sideMat.clearcoat = 0.8;
      sideMat.iridescence = 0.9;
      sideMat.envMapIntensity = 2.0;
      sideMat.transparent = true;
      sideMat.opacity = 0.42;
    } else if (currentStyleId === 'obsidian_rim') {
      sideMat.color.set('#141418');
      sideMat.emissive.copy(sCol);
      sideMat.emissiveIntensity = 1.35;
      sideMat.metalness = 0.88;
      sideMat.roughness = 0.24;
      sideMat.clearcoat = 1.0;
      sideMat.iridescence = 0.25;
      sideMat.envMapIntensity = 1.8;
    } else if (currentStyleId === 'prism_thermal') {
      sideMat.color.set('#9ea8ff');
      sideMat.emissive.copy(hCol).multiplyScalar(0.65);
      sideMat.emissiveIntensity = 0.95;
      sideMat.metalness = 0.98;
      sideMat.roughness = 0.08;
      sideMat.clearcoat = 1.0;
      sideMat.iridescence = 1.0;
      sideMat.iridescenceIOR = 1.8;
      sideMat.envMapIntensity = 3.4;
    } else if (currentStyleId === 'frozen_crystal') {
      sideMat.color.set('#78ccff');
      sideMat.emissive.set('#2268b8');
      sideMat.emissiveIntensity = 0.85;
      sideMat.metalness = 0.35;
      sideMat.roughness = 0.08;
      sideMat.clearcoat = 1.0;
      sideMat.iridescence = 0.85;
      sideMat.envMapIntensity = 3.2;
      sideMat.transparent = true;
      sideMat.opacity = 0.78;
    } else if (currentStyleId === 'molten_plasma') {
      sideMat.color.set('#180b14');
      sideMat.emissive.copy(sCol).lerp(new THREE.Color('#ff3855'), 0.45);
      sideMat.emissiveIntensity = 1.15;
      sideMat.metalness = 0.78;
      sideMat.roughness = 0.32;
      sideMat.clearcoat = 0.6;
      sideMat.iridescence = 0.4;
      sideMat.envMapIntensity = 1.9;
    } else if (currentStyleId === 'cyber_wireframe') {
      sideMat.color.set('#44e8ff');
      sideMat.emissive.copy(hCol).lerp(new THREE.Color('#28e8ff'), 0.55);
      sideMat.emissiveIntensity = 1.65;
      sideMat.metalness = 0.5;
      sideMat.roughness = 0.2;
      sideMat.wireframe = true;
      frontMat.wireframe = true;
    } else if (currentStyleId === 'analog_corrupt') {
      sideMat.color.copy(hCol);
      sideMat.emissive.copy(sCol).lerp(hCol, 0.5);
      sideMat.emissiveIntensity = 1.05;
      sideMat.metalness = 0.85;
      sideMat.roughness = 0.18;
      sideMat.clearcoat = 1.0;
      sideMat.iridescence = 0.9;
      sideMat.envMapIntensity = 2.6;
    }

    sideMat.needsUpdate = true;
    frontMat.needsUpdate = true;
  }

  function setStyle(styleId) {
    const s = TITLE_STYLES[styleId] || TITLE_STYLES.vhs_phosphor;
    currentStyleId = s.id;
    styleUniform.value = s.index;
    applyStyleMaterial();
  }

  function setPalette(primaryCol, secondaryCol, highlightCol) {
    applyStyleMaterial(primaryCol, secondaryCol, highlightCol);
  }

  function setLayoutMode(mode) {
    layoutMode = mode === 'vertical' ? 'vertical' : 'horizontal';
  }

  function flipOrientation() {
    if (layoutMode === 'vertical') {
      verticalDir *= -1;
    } else {
      mirrorH = !mirrorH;
    }
    return { verticalDir, mirrorH };
  }

  function startIntro() {
    introActive = true;
    introElapsed = 0;
  }

  function triggerImpulse(strength = 1.0) {
    for (const item of letterEntries) {
      item.glitchOffset.set(
        (Math.random() - 0.5) * 0.16 * strength,
        (Math.random() - 0.5) * 0.12 * strength,
        (Math.random() - 0.35) * 0.48 * strength
      );
      item.glitchRot.set(
        (Math.random() - 0.5) * 0.22 * strength,
        (Math.random() - 0.5) * 0.35 * strength,
        (Math.random() - 0.5) * 0.10 * strength
      );
    }
  }

  function update(t, dt, glitchAmt, burst, pointer) {
    const tc = sharedUniforms.uTitleChroma ? sharedUniforms.uTitleChroma.value : 0.0;
    const caVisible = tc > 0.01;
    caRedMat.opacity = Math.min(0.68, tc * 0.34);
    caCyanMat.opacity = Math.min(0.68, tc * 0.34);
    for (let i = 0; i < caGhostPairs.length; i++) {
      const { rMesh, cMesh } = caGhostPairs[i];
      rMesh.visible = caVisible;
      cMesh.visible = caVisible;
      if (caVisible) {
        rMesh.position.set(tc * 0.036, tc * 0.008, -0.008);
        cMesh.position.set(-tc * 0.036, -tc * 0.008, -0.008);
      }
    }

    if (introActive) {
      introElapsed += dt;
      if (introElapsed >= INTRO_DURATION) introActive = false;
    }

    const isVert = layoutMode === 'vertical';

    const targetPosX = isVert ? -1.28 : 0.0;
    const targetPosY = isVert
      ? 1.38 + Math.sin(t * 0.95) * 0.055
      : 0.36 + Math.sin(t * 1.15) * 0.045;
    const targetPosZ = isVert ? 0.65 : 0.35;
    const targetScale = isVert ? 1.06 : 1.0;

    // Vertical 9:16 flipped to +90 deg CCW (bottom-to-top spine) by default, toggleable anytime!
    const targetRotZ = isVert ? verticalDir * Math.PI * 0.5 : 0.0;
    const targetYaw = isVert
      ? 0.26 + (pointer.x - 0.5) * 0.20 + Math.sin(t * 0.42) * 0.05
      : (pointer.x - 0.5) * 0.24 + Math.sin(t * 0.48) * 0.07;
    const targetPitch = isVert
      ? -(pointer.y - 0.5) * 0.10 + Math.cos(t * 0.55) * 0.03
      : -(pointer.y - 0.5) * 0.14 + Math.cos(t * 0.62) * 0.04;

    const k = Math.min(1, dt * 5.0);
    rootGroup.position.x += (targetPosX - rootGroup.position.x) * k;
    rootGroup.position.y += (targetPosY - rootGroup.position.y) * k;
    rootGroup.position.z += (targetPosZ - rootGroup.position.z) * k;
    rootGroup.rotation.x += (targetPitch - rootGroup.rotation.x) * k;
    rootGroup.rotation.y += (targetYaw - rootGroup.rotation.y) * k;
    rootGroup.rotation.z += (targetRotZ - rootGroup.rotation.z) * k;

    const baseScale = (isVert ? 1.06 : 1.0) * textScale;
    const targetScaleX = mirrorH ? -baseScale : baseScale;
    rootGroup.scale.x += (targetScaleX - rootGroup.scale.x) * k;
    rootGroup.scale.y += (baseScale - rootGroup.scale.y) * k;
    rootGroup.scale.z += (baseScale - rootGroup.scale.z) * k;

    const qStep = Math.floor(t * 9.0);
    const decay = Math.exp(-dt * 8.5);

    for (const item of letterEntries) {
      const phase = item.index * 0.48;
      const waveY = Math.sin(t * 1.5 - phase) * 0.024;
      const waveZ = Math.cos(t * 1.2 - phase) * 0.030;
      const waveRotY = Math.sin(t * 1.0 - phase) * 0.042;

      const h = Math.abs(Math.sin(qStep * 17.3 + item.index * 31.7) * 43758.5453) % 1;
      let microX = 0;
      let microZ = 0;
      if (h > 0.965 - glitchAmt * 0.03) {
        microX = (((h * 97.3) % 1) - 0.5) * 0.09 * glitchAmt;
        microZ = (((h * 41.7) % 1) - 0.2) * 0.16 * glitchAmt;
      }

      item.glitchOffset.multiplyScalar(decay);
      item.glitchRot.multiplyScalar(decay);

      let introZ = 0;
      let introY = 0;
      let introRotX = 0;
      let introScale = 1.0;

      if (introActive) {
        const delay = 1.45 + (item.index / Math.max(item.total, 1)) * 2.55;
        const p = Math.max(0, Math.min(1, (introElapsed - delay) / 1.55));
        if (p <= 0.001) {
          introScale = 0.0001;
          introZ = -4.2;
        } else {
          const inv = 1 - p;
          const ease = 1 - Math.pow(inv, 4) * Math.cos(p * Math.PI * 0.65);
          introScale = Math.max(0.001, Math.min(1.06, ease));
          introZ = (1 - ease) * -3.2;
          introY = (1 - ease) * 0.42;
          introRotX = (1 - ease) * -0.45;
        }
      }

      const scatterScale = Math.max(0.45, 1.0 + item.randS * 0.20 * textScatter);
      const scX = item.randX * 0.075 * textScatter;
      const scY = item.randY * 0.19 * textScatter;
      const scZ = item.randZ * 0.30 * textScatter;
      const scRx = item.randRx * 0.18 * textScatter;
      const scRy = item.randRy * 0.24 * textScatter;
      const scRz = item.randRz * 0.28 * textScatter;

      item.pivot.scale.setScalar(introScale * scatterScale);
      item.pivot.position.set(
        item.baseX * textStretchX + item.glitchOffset.x + microX + scX,
        waveY + item.glitchOffset.y + introY + scY,
        waveZ + item.glitchOffset.z + microZ + introZ + scZ
      );
      item.pivot.rotation.set(
        item.glitchRot.x + introRotX + scRx,
        waveRotY + item.glitchRot.y + scRy,
        item.glitchRot.z + scRz
      );
    }
  }

  rebuild(currentText, currentFontId);
  applyStyleMaterial();

  return {
    group: rootGroup,
    rebuild,
    setDepth,
    setTypographyParams,
    setStyle,
    setPalette,
    setLayoutMode,
    flipOrientation,
    startIntro,
    triggerImpulse,
    update,
  };
}
