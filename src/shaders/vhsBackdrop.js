import * as THREE from 'three';

const BACKDROP_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BACKDROP_FS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform float uTime;
  uniform float uGlitch;
  uniform float uBurst;
  uniform float uEnvMode; // 0=Indigo, 1=CyberStorm, 2=Retrowave, 3=Eclipse, 4=ToxicBunker, 5=CrimsonHorror
  uniform vec3 uPrimaryCol;
  uniform vec3 uSecondaryCol;
  uniform vec3 uHighlightCol;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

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
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p = p * 2.04 + vec2(9.3, 6.7);
      a *= 0.5;
    }
    return v;
  }

  float streakFbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * vec2(1.85, 2.35) + vec2(13.7, 7.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime;
    float qFast = floor(t * 22.0);
    float qMed  = floor(t * 7.5);
    float gAmt  = clamp(uGlitch + uBurst * 1.2, 0.0, 2.4);

    float rowFine = floor(uv.y * 300.0);
    float rowMed  = floor(uv.y * 96.0);
    float rowCoarse = floor(uv.y * 28.0);

    float shear = (hash12(vec2(rowCoarse, qMed)) - 0.5) * 0.14 * gAmt
                * step(0.87 - gAmt * 0.06, hash12(vec2(rowCoarse + 5.0, qFast)));
    vec2 wuv = vec2(uv.x + shear, uv.y);

    vec3 col = vec3(0.003, 0.004, 0.014);

    if (uEnvMode < 0.5) {
      // -----------------------------------------------------------------
      // WORLD 0: ÍNDIGO NOCTURNO (Classic Cold Ultraviolet + Acid Yellow VHS)
      // -----------------------------------------------------------------
      vec2 cDiff = (uv - vec2(0.50, 0.44)) * vec2(1.20, 1.75);
      col += uPrimaryCol * exp(-dot(cDiff, cDiff) * 4.2) * 0.34;

      float warpX = vnoise(vec2(wuv.x * 1.4 + t * 0.10, wuv.y * 18.0)) * 0.34;
      float streakWide = streakFbm(vec2(wuv.x * 1.20 + warpX - t * 0.16, wuv.y * 30.0));
      float streakSharp = vnoise(vec2(wuv.x * 2.2 + t * 0.32, rowMed * 0.65));
      float streakNeedle = vnoise(vec2(wuv.x * 3.6 - t * 0.68, rowFine * 0.90));
      float sliceCut = smoothstep(0.32, 0.76, streakSharp * 0.62 + streakNeedle * 0.52);

      float topRight = smoothstep(0.18, 0.90, wuv.x + (streakWide - 0.45) * 0.46) * smoothstep(0.46, 0.94, wuv.y);
      float rightFlank = smoothstep(0.55, 0.98, wuv.x + (streakWide - 0.45) * 0.42) * smoothstep(0.10, 0.56, wuv.y);
      float topLeft = smoothstep(0.28, 0.0, wuv.x) * smoothstep(0.78, 0.98, wuv.y) * 0.62;

      float vZone = clamp(topRight * 1.05 + rightFlank * 0.72 + topLeft, 0.0, 1.25);
      float bandVoid = smoothstep(0.26, 0.66, vnoise(vec2(wuv.x * 1.1 + t * 0.06, rowCoarse * 0.82)));
      float vVal = vZone * (0.20 + 0.88 * sliceCut) * (0.18 + 0.90 * bandVoid) + vZone * pow(streakNeedle, 3.2) * 0.45;

      vec3 icyViolet = mix(uPrimaryCol, uHighlightCol, smoothstep(0.45, 1.08, vVal));
      col += mix(uPrimaryCol * 0.34, icyViolet, smoothstep(0.06, 0.92, vVal)) * vVal * 1.02;

      float yZone = smoothstep(0.46, 0.03, wuv.x - (streakNeedle - 0.42) * 0.36)
                  * smoothstep(0.54, 0.18, wuv.y) * smoothstep(0.08, 0.26, wuv.y);
      col += uSecondaryCol * yZone * (0.26 + 0.95 * sliceCut) * 0.72;

      vec2 mGrid = floor(wuv * vec2(18.0, 14.0));
      float mSeed = hash12(mGrid + vec2(floor(t * 2.0), 3.1));
      float mMask = step(0.84 - gAmt * 0.04, mSeed) * smoothstep(0.60, 0.95, wuv.x) * smoothstep(0.32, 0.86, wuv.y);
      col = mix(col, uPrimaryCol * 0.95, mMask * 0.58);

    } else if (uEnvMode < 1.5) {
      // -----------------------------------------------------------------
      // WORLD 1: TORMENTA CIBERNÉTICA (Electric Storm Clouds + Lightning + Rain Glow)
      // -----------------------------------------------------------------
      col = vec3(0.004, 0.010, 0.022);
      float clouds = fbm(vec2(wuv.x * 4.2 + t * 0.08, wuv.y * 3.0 - t * 0.04));
      float clouds2 = fbm(vec2(wuv.x * 8.5 - t * 0.14, wuv.y * 5.5));
      col += mix(vec3(0.02, 0.10, 0.24), uPrimaryCol * 0.95, clouds) * (0.35 + 0.65 * clouds2) * 0.65;

      // Diagonal electric rain curtain streaks in the distant sky
      vec2 rUv = vec2(wuv.x * 26.0 + wuv.y * 8.0, wuv.y * 6.0 + t * 4.8);
      float rain = smoothstep(0.76, 0.98, vnoise(rUv)) * smoothstep(0.15, 0.85, wuv.y);
      col += vec3(0.24, 0.85, 1.35) * rain * 0.28;

      // Periodic branching electric lightning bolt flashing behind the clouds!
      float boltCycle = floor(t * 0.65);
      float boltPhase = fract(t * 0.65);
      float boltFlash = pow(max(0.0, 1.0 - boltPhase * 5.2), 3.0) * step(0.42, hash11(boltCycle * 17.3));
      float boltX = 0.22 + 0.56 * hash11(boltCycle * 31.7);
      float jag = (fbm(vec2(wuv.y * 14.0, boltCycle * 5.1)) - 0.5) * 0.14;
      float boltDist = abs(wuv.x - (boltX + jag));
      float boltCore = exp(-boltDist * 140.0) * smoothstep(0.18, 0.45, wuv.y);
      float boltHalo = exp(-boltDist * 14.0) * clouds;

      col += vec3(0.65, 0.95, 1.65) * (boltCore * 2.4 + boltHalo * 0.95) * (boltFlash + uBurst * 0.45);
      col += uSecondaryCol * exp(-length((wuv - vec2(0.82, 0.38)) * vec2(1.4, 2.2)) * 2.4) * 0.42;

    } else if (uEnvMode < 2.5) {
      // -----------------------------------------------------------------
      // WORLD 2: HORIZONTE RETROWAVE (Segmented Synthwave Sun + Perspective Grid)
      // -----------------------------------------------------------------
      // Deep sunset synthwave sky gradient
      vec3 skyLow = vec3(0.28, 0.04, 0.34);
      vec3 skyHigh = vec3(0.015, 0.008, 0.065);
      col = mix(skyLow, skyHigh, smoothstep(0.18, 0.88, uv.y));

      // Monumental Segmented Glowing Synthwave Sun centered behind the installation!
      vec2 sunCenter = vec2(0.50, 0.46);
      vec2 sP = (wuv - sunCenter) * vec2(2.12, 1.0);
      float sDist = length(sP);
      float sunDisc = smoothstep(0.295, 0.282, sDist);
      // Iconic horizontal horizon cut bars slicing lower half of sun
      float cutFreq = smoothstep(0.46, 0.20, wuv.y);
      float sunSlices = step(0.16 + cutFreq * 0.52, fract(wuv.y * 32.0 - t * 0.28));
      float sunMask = sunDisc * mix(1.0, sunSlices, smoothstep(0.48, 0.36, wuv.y));

      vec3 sunGrad = mix(vec3(1.45, 0.14, 0.55), vec3(1.55, 0.88, 0.14), smoothstep(0.22, 0.68, wuv.y));
      col += sunGrad * sunMask * 1.15;
      // Lush sun atmospheric corona
      col += mix(vec3(0.95, 0.12, 0.52), vec3(0.45, 0.10, 0.95), smoothstep(0.25, 0.7, sDist)) * exp(-sDist * 4.2) * 0.72;

      // Glowing receding neon laser grid near lower horizon
      float horizonY = 0.28;
      if (wuv.y < horizonY + 0.04) {
        float gy = max(0.015, (horizonY + 0.05) - wuv.y);
        float px = (wuv.x - 0.5) / gy;
        float pz = 0.42 / gy + t * 0.85;
        float gx = abs(fract(px * 1.2) - 0.5);
        float gz = abs(fract(pz * 1.5) - 0.5);
        float gridLine = max(smoothstep(0.045, 0.008, gx), smoothstep(0.055, 0.010, gz));
        float gFade = smoothstep(horizonY + 0.04, horizonY - 0.08, wuv.y);
        col += vec3(0.18, 0.88, 1.35) * gridLine * gFade * 0.75;
      }

    } else if (uEnvMode < 3.5) {
      // -----------------------------------------------------------------
      // WORLD 3: ABISMO ECLIPSE (Total Solar Eclipse Corona + Cosmic Nebula)
      // -----------------------------------------------------------------
      col = vec3(0.002, 0.003, 0.010);

      // Slow swirling deep cosmic nebula clouds
      float neb1 = fbm(wuv * vec2(4.2, 2.8) + vec2(t * 0.025, -t * 0.015));
      float neb2 = fbm(wuv * vec2(7.5, 5.2) - vec2(t * 0.03, t * 0.02));
      col += mix(vec3(0.08, 0.03, 0.28), vec3(0.16, 0.24, 0.62), neb2) * pow(neb1, 2.0) * 0.85;

      // Monumental Total Solar Eclipse Ring right behind the 3D title!
      vec2 eP = (wuv - vec2(0.50, 0.50)) * vec2(2.12, 1.0);
      float r = length(eP);
      float angle = atan(eP.y, eP.x);
      float flareNoise = fbm(vec2(angle * 3.5 + t * 0.18, r * 7.0 - t * 0.25));

      float innerBlack = smoothstep(0.215, 0.225, r);
      float coronaRing = exp(-abs(r - 0.228) * 34.0) * (0.85 + 0.55 * flareNoise);
      float outerRays = exp(-max(0.0, r - 0.22) * 5.8) * (0.45 + 0.85 * flareNoise);
      // Diamond-ring solar prominence spark at top-right of eclipse!
      float diamond = exp(-length(eP - vec2(0.165, 0.155)) * 18.0);

      vec3 coronaCol = mix(uPrimaryCol * 1.4, vec3(0.86, 0.94, 1.55), smoothstep(0.0, 0.8, coronaRing));
      col *= innerBlack;
      col += coronaCol * (coronaRing * 1.85 + outerRays * 0.58) * innerBlack;
      col += vec3(1.5, 1.55, 2.1) * diamond * 1.35;

      // Subtle starfield dust
      float stars = step(0.996, hash12(floor(wuv * vec2(420.0, 220.0)))) * innerBlack;
      col += vec3(0.85, 0.92, 1.35) * stars * 0.9;

    } else if (uEnvMode < 4.5) {
      // -----------------------------------------------------------------
      // WORLD 4: BÚNKER TÓXICO (Biohazard Acid Mist + Industrial Hazard Beams)
      // -----------------------------------------------------------------
      col = vec3(0.008, 0.016, 0.008);
      float smog = fbm(vec2(wuv.x * 3.8 + t * 0.09, wuv.y * 2.6 - t * 0.04));
      float smog2 = fbm(vec2(wuv.x * 7.2 - t * 0.12, wuv.y * 4.8));
      col += mix(vec3(0.04, 0.20, 0.06), uPrimaryCol * 0.95, smog) * (0.4 + 0.6 * smog2) * 0.78;

      // Diagonal rotating industrial biohazard warning light sweeps
      float diag = sin((wuv.x * 14.0 + wuv.y * 9.0) - t * 0.9);
      float hazardBar = smoothstep(0.75, 0.98, diag) * smoothstep(0.18, 0.82, wuv.y);
      col += uSecondaryCol * hazardBar * 0.22;

      // Rising glowing toxic horizon glow
      float toxGlow = exp(-pow((wuv.y - 0.26) * 4.5, 2.0)) * (0.45 + 0.55 * smog2);
      col += mix(uPrimaryCol, uSecondaryCol, 0.55) * toxGlow * 0.72;

      // Corrupted horizontal Geiger interference streaks
      float streak = smoothstep(0.68, 0.94, streakFbm(vec2(wuv.x * 2.8 - t * 0.65, rowMed * 0.7)));
      col += uSecondaryCol * streak * 0.38;

    } else {
      // -----------------------------------------------------------------
      // WORLD 5: SEÑAL CARMESÍ (Analog Horror Blood-Red Broadcast Void)
      // -----------------------------------------------------------------
      col = vec3(0.016, 0.002, 0.005);
      float pulse = 0.78 + 0.22 * sin(t * 2.2);
      float dreadHalo = exp(-dot((wuv - vec2(0.5, 0.45)) * vec2(1.1, 1.5), (wuv - vec2(0.5, 0.45)) * vec2(1.1, 1.5)) * 3.4);
      col += vec3(0.62, 0.02, 0.07) * dreadHalo * pulse * 0.88;

      // Violent horizontal analog horror crimson & bone-white tape interference curtains
      float s1 = streakFbm(vec2(wuv.x * 2.2 - t * 0.52, wuv.y * 42.0));
      float s2 = vnoise(vec2(wuv.x * 4.0 + t * 1.1, rowFine * 0.85));
      float tearBand = exp(-pow((wuv.y - fract(-t * 0.14)) * 16.0, 2.0));
      col += vec3(1.15, 0.06, 0.14) * smoothstep(0.42, 0.88, s1) * (0.35 + 0.65 * s2) * 0.68;
      col += vec3(1.25, 0.88, 0.85) * tearBand * step(0.68, s2) * 0.55;
    }

    // Universal subtle VHS horizontal dropout sparks
    float dashSeed = hash12(vec2(rowFine, qFast));
    float dashPos = hash12(vec2(rowFine + 41.0, qFast));
    float dashLen = 0.02 + 0.08 * hash12(vec2(rowFine + 83.0, qMed));
    float spark = step(0.982 - gAmt * 0.015, dashSeed) * step(dashPos, uv.x) * step(uv.x, dashPos + dashLen);
    col += mix(uHighlightCol, vec3(1.2), 0.55) * spark;

    // Seamless blend into deep obsidian horizon at bottom & top
    float edgeFade = smoothstep(0.06, 0.26, uv.y) * smoothstep(1.0, 0.90, uv.y);
    col *= edgeFade;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createVHSBackdrop(sharedUniforms) {
  const geo = new THREE.PlaneGeometry(36, 17, 48, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, x * x * 0.018);
  }
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    vertexShader: BACKDROP_VS,
    fragmentShader: BACKDROP_FS,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uGlitch: sharedUniforms.uGlitch,
      uBurst: sharedUniforms.uBurst,
      uEnvMode: sharedUniforms.uEnvMode,
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
    },
    depthWrite: false,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 3.3, -7.8);
  return mesh;
}
