import * as THREE from 'three';

const WALL_CRT_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WALL_CRT_FS = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;

  uniform sampler2D uWallTex;
  uniform float uTime;
  uniform float uGlitch;
  uniform float uBurst;
  uniform float uIntro;
  uniform vec2 uTileCoord;     // col (0..2), row (0..2) where row 0 = bottom, 2 = top
  uniform float uTileIndex;    // 0..8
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

  float fbmStreak(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * vec2(1.85, 2.3) + vec2(11.3, 6.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Convex CRT glass barrel UV warp per individual monitor
    vec2 centered = vUv * 2.0 - 1.0;
    float r2 = dot(centered, centered);
    vec2 localUv = centered * (1.0 + 0.13 * r2) * 0.5 + 0.5;

    if (localUv.x < 0.0 || localUv.x > 1.0 || localUv.y < 0.0 || localUv.y > 1.0) {
      gl_FragColor = vec4(0.008, 0.008, 0.018, 1.0);
      return;
    }

    float t = uTime;
    float idx = uTileIndex;
    float qFast = floor(t * 24.0 + idx * 3.1);
    float qMed  = floor(t * 7.0 + idx * 1.7);
    float gAmt  = clamp(uGlitch + uBurst * 1.25, 0.0, 2.4);

    // -----------------------------------------------------------------
    // STAGGERED CRT POWER-ON INTRO ANIMATION (per monitor!)
    // Center monitor boots first, then radiating outward across the 3x3 grid
    // -----------------------------------------------------------------
    float distFromCenter = length(uTileCoord - vec2(1.0, 1.0));
    float bootDelay = distFromCenter * 0.16;
    float boot = clamp((uIntro - bootDelay) / 0.36, 0.0, 1.0);

    if (boot <= 0.001) {
      // Powered-off glossy dark cathode-ray tube catching subtle room reflection
      float ndvOff = max(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0);
      float fresOff = pow(1.0 - ndvOff, 3.6);
      gl_FragColor = vec4(vec3(0.010, 0.010, 0.022) + uPrimaryCol * fresOff * 0.25, 1.0);
      return;
    }

    // Classic horizontal white line expanding vertically during power-on!
    float openY = smoothstep(0.0, 0.72, boot);
    float openX = smoothstep(0.0, 0.32, boot);
    vec2 powerUv = vec2(
      (localUv.x - 0.5) / max(openX, 0.01) + 0.5,
      (localUv.y - 0.5) / max(openY, 0.01) + 0.5
    );
    float inBeam = step(0.0, powerUv.x) * step(powerUv.x, 1.0) * step(0.0, powerUv.y) * step(powerUv.y, 1.0);
    float powerFlash = exp(-abs(localUv.y - 0.5) * mix(42.0, 4.0, openY)) * (1.0 - smoothstep(0.55, 1.0, boot));

    // Map local monitor UV into its exact (col, row) slice of the unified 3x3 video wall!
    // Subtle 4% bezel overlap crop makes the split-title align naturally across physical TV gaps
    vec2 tileUv = (uTileCoord + mix(vec2(0.04), vec2(0.96), clamp(powerUv, 0.0, 1.0))) / 3.0;

    // Independent per-TV horizontal VHS scanline jitter & tear
    float scanRow = floor(localUv.y * 64.0);
    float tearTrig = step(0.84 - gAmt * 0.10, hash12(vec2(scanRow + idx * 7.0, qMed)));
    float tearShift = (hash12(vec2(scanRow, qFast)) - 0.5) * 0.055 * gAmt * tearTrig;

    // Subtle per-TV vertical hold slip on glitch bursts
    float holdSlip = (hash12(vec2(idx, qMed)) - 0.5) * 0.06 * uBurst;
    vec2 sampleUv = vec2(tileUv.x + tearShift, tileUv.y + holdSlip);

    // Occasional single-monitor brief desync/static dropout (never blinds the whole title!)
    float desyncSeed = hash12(vec2(idx * 13.7, floor(t * 2.2)));
    float isDesync = step(0.935 - gAmt * 0.035, desyncSeed) * step(0.5, abs(uTileCoord.y - 1.0) + 0.25 * abs(uTileCoord.x - 1.0));

    // Sample unified 3x3 REMINISCENCIA title texture with asymmetric VHS RGB separation
    float caX = (0.0038 + 0.0035 * gAmt);
    float caY = (0.0045 + 0.0032 * gAmt);

    float coreM = texture2D(uWallTex, clamp(sampleUv, 0.0, 1.0)).r;
    float yelM  = texture2D(uWallTex, clamp(sampleUv + vec2(caX, caY), 0.0, 1.0)).r;
    float vioM  = texture2D(uWallTex, clamp(sampleUv - vec2(caX * 1.25, caY * 0.9), 0.0, 1.0)).r;
    float ghostM = texture2D(uWallTex, clamp(sampleUv - vec2(0.018 + caX, 0.0), 0.0, 1.0)).r;

    // Echoed background title bands in top/bottom rows (subtle ghost slices of the title!)
    vec2 echoUv = vec2(fract(sampleUv.x + t * (uTileCoord.y > 1.5 ? 0.04 : -0.04)), fract(sampleUv.y * 1.0 + 0.333));
    float echoMask = texture2D(uWallTex, echoUv).r * 0.22 * step(0.5, abs(uTileCoord.y - 1.0));

    // Deep cold-indigo & acid-yellow VHS background inside each TV screen
    float streak = fbmStreak(vec2(tileUv.x * 2.6 - t * 0.45, tileUv.y * 42.0 + idx * 1.3));
    float snow = hash12(floor(localUv * vec2(120.0, 90.0)) + vec2(qFast * 17.3, idx * 31.0));

    vec3 bg = vec3(0.010, 0.011, 0.034);
    float rightZone = smoothstep(0.28, 0.95, tileUv.x + (streak - 0.45) * 0.35);
    float botLeftZone = smoothstep(0.45, 0.04, tileUv.x) * smoothstep(0.42, 0.04, tileUv.y);
    bg += mix(uPrimaryCol * 0.42, uHighlightCol * 0.92, smoothstep(0.42, 0.86, streak)) * rightZone * (0.28 + 0.72 * streak);
    bg += uSecondaryCol * botLeftZone * (0.35 + 0.75 * streak) * 0.85;
    bg += mix(uPrimaryCol, vec3(0.8, 0.88, 1.2), 0.35) * snow * 0.16;

    // Subtle analog oscilloscope / tracking wave on top & bottom rows
    if (abs(uTileCoord.y - 1.0) > 0.5) {
      float wave = exp(-abs(localUv.y - 0.5 - sin(localUv.x * 16.0 - t * 7.0 + idx) * 0.16) * 26.0);
      bg += mix(uHighlightCol, uSecondaryCol, step(0.5, 1.0 - uTileCoord.x * 0.5)) * wave * 0.48;
    }

    // Differentiate Hero Center Row (row 1) vs Atmospheric Ghost Echo Rows (row 0 & row 2)
    float isCenterRow = 1.0 - step(0.5, abs(uTileCoord.y - 1.0));

    // Compose crisp glowing REMINISCENCIA title over the screen background
    vec3 titleCol = vec3(0.0);
    if (isCenterRow > 0.5) {
      // Hero center row: razor-crisp incandescent core + vivid acid-yellow / cold-indigo RGB split
      titleCol += uSecondaryCol * max(0.0, yelM - coreM * 0.45) * 1.15;
      titleCol += uHighlightCol * max(0.0, vioM - coreM * 0.45) * 1.15;
      titleCol += mix(uPrimaryCol, uHighlightCol, 0.5) * ghostM * (1.0 - coreM * 0.85) * 0.42;
      titleCol += vec3(1.04, 1.08, 1.18) * coreM;
    } else {
      // Top & bottom rows: moody stylized cold-indigo / acid-yellow VHS ghost echoes of the title!
      vec3 echoTint = mix(uHighlightCol * 0.95, uSecondaryCol * 0.85, step(0.5, 1.0 - uTileCoord.y) * step(uTileCoord.x, 0.5));
      titleCol += echoTint * coreM * 1.55;
      titleCol += uPrimaryCol * (yelM + vioM) * 0.65;
      titleCol += uHighlightCol * echoMask * 0.65;
    }

    // Subtle dark matte behind crisp letters so title pops cleanly even over bright streaks
    vec3 screenCol = mix(bg, bg * 0.18, clamp(coreM + yelM * 0.4 + vioM * 0.4, 0.0, 1.0)) + titleCol;

    // Single-TV temporary static/corrupt flash when desynced
    if (isDesync > 0.5) {
      vec3 staticCol = mix(uPrimaryCol * 0.6, vec3(0.88, 0.94, 1.2), snow);
      screenCol = mix(screenCol, staticCol, 0.72);
    }

    // Authentic CRT phosphor scanlines + RGB aperture grille + slight per-TV analog tint calibration
    float scan = 0.68 + 0.32 * sin(localUv.y * 185.0 + t * 4.0);
    float grille = 0.90 + 0.10 * sin(localUv.x * 260.0);
    float flick = 0.94 + 0.06 * sin(t * 52.0 + idx * 2.1);
    vec3 tvCalib = vec3(
      0.95 + 0.08 * hash12(vec2(idx, 1.0)),
      0.96 + 0.06 * hash12(vec2(idx, 2.0)),
      0.98 + 0.08 * hash12(vec2(idx, 3.0))
    );

    float cornerVig = smoothstep(1.36, 0.42, r2);
    vec3 emitCol = screenCol * tvCalib * scan * grille * flick * cornerVig * (1.08 + uBurst * 0.28) * inBeam;
    emitCol += vec3(1.4, 1.5, 2.2) * powerFlash;

    // Convex CRT glass Fresnel reflection
    float ndv = max(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0);
    float fres = pow(1.0 - ndv, 3.5);
    vec3 glassSheen = mix(uPrimaryCol * 0.52, vec3(0.75, 0.85, 1.20), 0.42) * fres * 0.68;

    gl_FragColor = vec4(emitCol + glassSheen, 1.0);
  }
`;

export function createCRTWallScreenMaterial(col, row, index, wallTex, sharedUniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: WALL_CRT_VS,
    fragmentShader: WALL_CRT_FS,
    uniforms: {
      uWallTex: { value: wallTex },
      uTime: sharedUniforms.uTime,
      uGlitch: sharedUniforms.uGlitch,
      uBurst: sharedUniforms.uBurst,
      uIntro: sharedUniforms.uIntro,
      uTileCoord: { value: new THREE.Vector2(col, row) },
      uTileIndex: { value: index },
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
    },
    toneMapped: false,
  });
}
