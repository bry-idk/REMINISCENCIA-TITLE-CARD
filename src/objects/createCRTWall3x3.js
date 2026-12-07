import * as THREE from 'three';
import { createCRTMonitor } from './createCRTMonitor.js';
import { createReflectiveFloor } from './createReflectiveFloor.js';
import { createCRTWallScreenMaterial } from '../shaders/crtWallScreenShader.js';
import { getFontEntry, loadFontFace } from '../fonts/fontCatalog.js';
import { drawArcadeTitleToCanvas } from './createTitle3D.js';

/**
 * Scene 2: Monumental 3x3 Grid of 9 3D Broadcast CRT Televisions displaying
 * "REMINISCENCIA" as a synchronized glitched analog video wall, grounded on
 * the wet reflective obsidian floor with cables, area lighting & power-on intro!
 */
export function createCRTWall3x3(floorY, sharedUniforms) {
  const rootGroup = new THREE.Group();

  // Offscreen high-resolution broadcast canvas mapped across the 3x3 CRT wall
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1152;
  const ctx = canvas.getContext('2d');

  const wallTex = new THREE.CanvasTexture(canvas);
  wallTex.minFilter = THREE.LinearFilter;
  wallTex.magFilter = THREE.LinearFilter;
  wallTex.wrapS = THREE.ClampToEdgeWrapping;
  wallTex.wrapT = THREE.ClampToEdgeWrapping;

  async function updateWallTitle(
    rawText,
    fontId,
    { scale = 1.0, stretchX = 1.0, stretchY = 1.0, scatter = 0.0 } = {}
  ) {
    const entry = getFontEntry(fontId);
    await loadFontFace(fontId);

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const drawStretchedBlock = (fn) => {
      ctx.save();
      ctx.translate(W * 0.5, H * 0.5);
      ctx.scale(scale * stretchX, scale * stretchY);
      ctx.translate(-W * 0.5, -H * 0.5);
      fn();
      ctx.restore();
    };

    // Subtle faint secondary ghost typography across top & bottom rows for video-wall depth
    ctx.save();
    ctx.globalAlpha = 0.16;
    if (entry.mode === 'arcade') {
      ctx.save();
      ctx.translate(0, -H * 0.31);
      drawArcadeTitleToCanvas(ctx, rawText, W, H, 0.96);
      ctx.restore();
      ctx.save();
      ctx.translate(0, H * 0.31);
      drawArcadeTitleToCanvas(ctx, rawText, W, H, 0.96);
      ctx.restore();
    } else {
      let displayTxt = (rawText || entry.defaultText).trim() || entry.defaultText;
      if (entry.forceUpper) displayTxt = displayTxt.toUpperCase();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `240px "${entry.family}", serif`;
      ctx.fillText(displayTxt, W * 0.5, H * 0.18);
      ctx.fillText(displayTxt, W * 0.5, H * 0.82);
    }
    ctx.restore();

    // Main heroic REMINISCENCIA title spanning sharply across the 3x3 wall center!
    drawStretchedBlock(() => {
      ctx.save();
      ctx.globalAlpha = 1.0;
      if (entry.mode === 'arcade') {
        if (scatter <= 0.01) {
          drawArcadeTitleToCanvas(ctx, rawText, W, H, 0.88);
        } else {
          // Draw per-character staggered arcade letters when scatter > 0
          const clean = (rawText || 'REMINISCENCIA').toUpperCase().trim() || 'REMINISCENCIA';
          const chars = Array.from(clean);
          const stepX = (W * 0.86) / Math.max(chars.length, 1);
          const startX = W * 0.5 - (stepX * (chars.length - 1)) * 0.5;
          chars.forEach((ch, idx) => {
            const h1 = Math.sin((idx + 1) * 127.1 + 4.7) * 43758.5453;
            const ry = ((h1 - Math.floor(h1)) * 2 - 1) * 48 * scatter;
            const h2 = Math.sin((idx + 1) * 269.5 + 9.1) * 43758.5453;
            const rot = ((h2 - Math.floor(h2)) * 2 - 1) * 0.24 * scatter;
            ctx.save();
            ctx.translate(startX + idx * stepX, H * 0.5 + ry);
            ctx.rotate(rot);
            drawArcadeTitleToCanvas(ctx, ch, stepX * 1.15, H, 0.85);
            ctx.restore();
          });
        }
      } else {
        let displayTxt = (rawText || entry.defaultText).trim() || entry.defaultText;
        if (entry.forceUpper) displayTxt = displayTxt.toUpperCase();
        let fontSize = 310;
        ctx.font = `${fontSize}px "${entry.family}", serif`;
        const measured = ctx.measureText(displayTxt).width;
        const targetW = W * (entry.wallScale || 0.88);
        if (measured > 1) {
          fontSize = Math.min(340, Math.floor((fontSize * targetW) / measured));
        }
        ctx.font = `${fontSize}px "${entry.family}", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
        ctx.shadowBlur = 10;

        if (scatter <= 0.01) {
          ctx.fillText(displayTxt, W * 0.5, H * 0.50);
        } else {
          const chars = Array.from(displayTxt);
          const widths = chars.map((c) => ctx.measureText(c).width);
          const totalW = widths.reduce((a, b) => a + b, 0);
          let cx = W * 0.5 - totalW * 0.5;
          chars.forEach((ch, idx) => {
            const cw = widths[idx];
            const h1 = Math.sin((idx + 1) * 127.1 + 4.7) * 43758.5453;
            const ry = ((h1 - Math.floor(h1)) * 2 - 1) * 46 * scatter;
            const h2 = Math.sin((idx + 1) * 269.5 + 9.1) * 43758.5453;
            const rot = ((h2 - Math.floor(h2)) * 2 - 1) * 0.24 * scatter;
            ctx.save();
            ctx.translate(cx + cw * 0.5, H * 0.50 + ry);
            ctx.rotate(rot);
            ctx.fillText(ch, 0, 0);
            ctx.restore();
            cx += cw;
          });
        }
      }
      ctx.restore();
    });

    wallTex.needsUpdate = true;
  }

  // Build 3x3 Matrix of 9 Grounded & Stacked 3D CRT Monitors!
  const monitors = [];
  const tvW = 1.38;
  const tvH = 1.12;
  const tvD = 0.94;
  const gapX = 0.07;
  const gapY = 0.025;

  let index = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const screenMat = createCRTWallScreenMaterial(col, row, index, wallTex, sharedUniforms);

      // Put real RectAreaLights on bottom & middle hero monitors for rich floor/chassis illumination
      const withLight = row === 0 || (row === 1 && col === 1);
      const isLeftCol = col === 0 && row === 0;
      const tv = createCRTMonitor({
        width: tvW,
        height: tvH,
        depth: tvD,
        channel: index % 6,
        ledColor: isLeftCol ? '#effa26' : '#7a94ff',
        areaLightColor: isLeftCol ? '#c8d624' : '#4328e0',
        areaLightIntensity: row === 1 && col === 1 ? 4.2 : 2.8,
        withAreaLight: withLight,
        customScreenMaterial: screenMat,
        sharedUniforms,
      });

      // Slight concave stadium curve around Y so outer columns angle subtly inward toward viewer
      const colOffset = col - 1; // -1, 0, +1
      const x = colOffset * (tvW + gapX);
      const y = floorY + tv.halfHeight + row * (tvH + gapY);
      const z = -1.25 + Math.abs(colOffset) * 0.24;

      // Tiny authentic physical stacking imperfection
      const microYaw = -colOffset * 0.14 + Math.sin(index * 7.3) * 0.018;
      const microRoll = Math.cos(index * 11.1) * 0.009;

      tv.group.position.set(x, y, z);
      tv.group.rotation.set(0, microYaw, microRoll);
      rootGroup.add(tv.group);
      monitors.push(tv);
      index++;
    }
  }

  // Heavy industrial cables snaking out from the 3x3 CRT wall across the glossy floor
  const cableMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090a14'),
    roughness: 0.38,
    metalness: 0.22,
    envMapIntensity: 1.5,
  });
  const wallCablePaths = [
    [
      new THREE.Vector3(-1.85, floorY + 0.18, -1.35),
      new THREE.Vector3(-1.55, floorY + 0.024, -0.45),
      new THREE.Vector3(-0.95, floorY + 0.022, 0.35),
      new THREE.Vector3(-1.75, floorY + 0.022, 1.45),
      new THREE.Vector3(-2.95, floorY + 0.022, 2.25),
    ],
    [
      new THREE.Vector3(1.85, floorY + 0.18, -1.35),
      new THREE.Vector3(1.50, floorY + 0.024, -0.35),
      new THREE.Vector3(0.85, floorY + 0.022, 0.55),
      new THREE.Vector3(1.65, floorY + 0.022, 1.65),
      new THREE.Vector3(2.90, floorY + 0.022, 2.35),
    ],
  ];
  for (const pts of wallCablePaths) {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.022, 8, false);
    rootGroup.add(new THREE.Mesh(geo, cableMat));
  }

  // Symmetric Reflective Obsidian Ceiling resting flush atop the 3x3 CRT Wall!
  // Mirrors the exact same rippled glossy reflection ABOVE the 3x3 wall as on the floor below.
  const topTv = monitors[monitors.length - 1];
  const ceilingY = topTv.group.position.y + topTv.halfHeight + 0.01;
  const reflectiveCeiling = createReflectiveFloor(ceilingY, sharedUniforms, { isCeiling: true });
  rootGroup.add(reflectiveCeiling);

  updateWallTitle('REMINISCENCIA', 'arcade');

  return {
    group: rootGroup,
    monitors,
    ceilingY,
    updateWallTitle,
  };
}
