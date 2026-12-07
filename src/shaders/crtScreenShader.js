import * as THREE from 'three';

const CRT_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CRT_FS = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;

  uniform float uTime;
  uniform float uChannel;
  uniform float uGlitch;
  uniform float uBurst;
  uniform float uHasImage;
  uniform float uShowCaptures;
  uniform float uImageAspect;
  uniform sampler2D uImageTex;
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

  // Aspect-correct cover UV mapping for real game screenshots inside 4:3 CRT tubes
  vec2 coverUv(vec2 uv, float texAspect, float screenAspect) {
    vec2 c = uv - 0.5;
    if (texAspect > screenAspect) {
      c.x *= screenAspect / max(texAspect, 0.1);
    } else {
      c.y *= texAspect / max(screenAspect, 0.1);
    }
    return c + 0.5;
  }

  vec3 sampleGameCapture(vec2 uv, float ch, float t, float gAmt) {
    float qFast = floor(t * 24.0 + ch * 5.3);
    float qMed  = floor(t * 7.5 + ch * 2.1);

    // Subtle, controlled VHS sync jitter (keeps screenshot sharp & clearly readable!)
    float row = floor(uv.y * 72.0);
    float tearTrig = step(0.90 - gAmt * 0.06, hash12(vec2(row + 3.0, qMed)));
    float tear = (hash12(vec2(row, qFast)) - 0.5) * 0.026 * gAmt * tearTrig;
    float wobble = sin(uv.y * 26.0 + t * 4.5 + ch) * 0.0018 * (0.4 + gAmt);

    // Subtle rolling VHS tracking shimmer sweeping gently across the footage
    float trackY = fract(t * 0.09 + ch * 0.31);
    float trackBand = exp(-pow((uv.y - trackY) * 22.0, 2.0));
    float trackShear = (hash12(vec2(floor(uv.y * 130.0), qFast)) - 0.5) * 0.014 * trackBand * (0.5 + gAmt);

    // Zoom slightly less aggressively (1.16) so full game screenshot composition reads clearly
    vec2 baseUv = coverUv(vec2(uv.x + tear + wobble + trackShear, uv.y), uImageAspect, 1.16);
    float ca = (0.0018 + 0.0024 * gAmt) + trackBand * 0.004;

    vec3 img;
    img.r = texture2D(uImageTex, clamp(baseUv + vec2(ca, 0.0008), 0.002, 0.998)).r;
    img.g = texture2D(uImageTex, clamp(baseUv, 0.002, 0.998)).g;
    img.b = texture2D(uImageTex, clamp(baseUv - vec2(ca, -0.0008), 0.002, 0.998)).b;

    // Clear, punchy CRT phosphor lift (recovers dark horror/game midtones without washing out!)
    img = pow(max(img, 0.0), vec3(0.74)) * 1.48;
    float luma = dot(img, vec3(0.299, 0.587, 0.114));
    // Gentle world-palette shadow tinting so screenshots still belong organically to the scene
    img = mix(img, img + uPrimaryCol * 0.14, (1.0 - clamp(luma, 0.0, 1.0)) * 0.22);

    // Delicate RF grain & tracking band static (light enough to keep image crisp)
    float snow = hash12(floor(uv * vec2(170.0, 128.0)) + vec2(qFast * 19.3, ch * 17.0));
    img += vec3(0.80, 0.88, 1.15) * trackBand * snow * 0.36;
    img += (snow - 0.48) * 0.045 * (0.5 + gAmt * 0.4);

    // Rare thin VHS horizontal tape spark
    float flash = step(0.980 - gAmt * 0.015, hash12(vec2(floor(uv.y * 52.0), qFast + ch * 11.0)));
    img += vec3(0.85, 0.92, 1.25) * flash * 0.55;

    // Subtle blinking REC dot hint in top-left corner of game footage CRT
    vec2 recD = uv - vec2(0.11, 0.86);
    float recDot = smoothstep(0.022, 0.011, length(recD)) * step(0.45, fract(t * 0.85 + ch * 0.2));
    img = mix(img, vec3(1.5, 0.22, 0.28), recDot);

    return img;
  }

  vec3 sampleChannelSignal(vec2 uv, float ch, float t, float gAmt) {
    float qFast = floor(t * 24.0 + ch * 5.3);
    float qMed  = floor(t * 8.0 + ch * 2.1);

    float row = floor(uv.y * 58.0);
    float tearTrig = step(0.76 - gAmt * 0.12, hash12(vec2(row + 3.0, qMed)));
    float tear = (hash12(vec2(row, qFast)) - 0.5) * 0.24 * gAmt * tearTrig;
    float roll = fract(uv.y + t * (0.09 + 0.03 * mod(ch, 3.0)) * step(0.68, sin(t * 0.65 + ch * 2.4)));

    vec2 guv = vec2(fract(uv.x + tear), uv.y);
    float snow = hash12(floor(guv * vec2(128.0, 96.0)) + vec2(qFast * 17.1, ch * 29.0));
    vec3 col = vec3(0.012, 0.012, 0.036);

    if (ch < 0.5) {
      float bar = floor(guv.x * 7.0);
      vec3 bc = uPrimaryCol * 1.15;
      if (bar == 1.0 || bar == 4.0) bc = uSecondaryCol * 1.12;
      else if (bar == 2.0 || bar == 5.0) bc = uHighlightCol * 1.10;
      else if (bar == 3.0) bc = vec3(0.03, 0.025, 0.08);
      float st = fbmStreak(vec2(guv.x * 2.4 - t * 0.75, guv.y * 28.0));
      col = mix(bc * (0.38 + 0.78 * st), uSecondaryCol * 1.35, smoothstep(0.68, 0.92, st) * step(guv.y, 0.52));
      col = mix(col, vec3(snow) * mix(uSecondaryCol, vec3(0.9, 0.95, 1.0), 0.55), 0.28 + 0.26 * uBurst);
    } else if (ch < 1.5) {
      float w1 = sin(guv.x * 18.0 - t * 9.5) * 0.16 * (0.55 + gAmt * 0.6) + sin(guv.x * 42.0 + t * 14.0) * 0.04;
      float w2 = cos(guv.x * 11.0 + t * 6.0) * 0.12;
      float line1 = exp(-abs(guv.y - 0.52 - w1) * 28.0);
      float line2 = exp(-abs(guv.y - 0.48 - w2) * 34.0);
      float track = exp(-pow((roll - 0.5) * 11.0, 2.0));
      col = mix(uPrimaryCol * 0.26, uPrimaryCol * 0.78, snow * 0.65);
      col += mix(uHighlightCol, vec3(0.88, 0.94, 1.0), 0.62) * line1 * 1.65;
      col += uSecondaryCol * line2 * 0.68;
      col += vec3(0.75, 0.85, 1.15) * track * snow * 0.85;
    } else if (ch < 2.5) {
      vec2 grid = floor(guv * vec2(10.0, 14.0));
      float r = hash12(grid + vec2(qMed, ch * 7.0));
      vec3 blk = mix(uPrimaryCol * 1.05, uHighlightCol * 1.35, step(0.56, r));
      if (r > 0.87) blk = uSecondaryCol * 1.28;
      if (r < 0.36) blk = vec3(0.015, 0.014, 0.048);
      float band = smoothstep(0.32, 0.86, fbmStreak(vec2(guv.x * 2.5 + t * 0.85, guv.y * 44.0)));
      col = mix(blk, uPrimaryCol * 1.45, band * 0.48);
      col += vec3(0.85, 0.92, 1.2) * step(0.91, snow) * 0.75;
    } else if (ch < 3.5) {
      float band = exp(-pow((roll - 0.35) * 8.5, 2.0));
      float streak = smoothstep(0.55, 0.90, fbmStreak(vec2(guv.x * 1.8 - t * 1.1, guv.y * 55.0)));
      col = mix(vec3(0.02, 0.02, 0.06), uHighlightCol * 1.15, snow * 0.72);
      col += mix(uPrimaryCol, vec3(0.9, 0.95, 1.15), 0.45) * streak * 0.95;
      col += vec3(0.85, 0.92, 1.25) * band * (0.4 + 0.6 * snow);
    } else if (ch < 4.5) {
      vec2 c = guv - 0.5;
      float ring = exp(-abs(length(c * vec2(1.25, 1.0)) - 0.30) * 32.0);
      float crossHair = max(exp(-abs(c.x) * 48.0), exp(-abs(c.y) * 48.0)) * 0.55;
      float barY = step(0.74, fract(guv.y * 4.0 + t * 0.3));
      col = mix(uPrimaryCol * 0.35, uPrimaryCol * 0.95, snow * 0.55);
      col += uSecondaryCol * (ring * 1.2 + barY * 0.48 * snow);
      col += uHighlightCol * crossHair * 1.15;
    } else {
      vec2 c = guv - 0.5;
      float wave = 0.5 + 0.5 * sin(length(c) * 28.0 - t * 4.5 + fbmStreak(guv * 6.0) * 4.5);
      col = mix(vec3(0.015, 0.014, 0.05), uPrimaryCol * 1.25, smoothstep(0.25, 0.85, wave));
      col += uHighlightCol * pow(wave, 4.0) * 0.95;
      col += vec3(0.8, 0.88, 1.15) * snow * 0.25;
    }

    float flash = step(0.955 - gAmt * 0.032, hash12(vec2(floor(uv.y * 40.0), qFast + ch * 11.0)));
    col += vec3(1.15, 1.22, 1.55) * flash;

    return col;
  }

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float r2 = dot(centered, centered);
    vec2 warped = centered * (1.0 + 0.14 * r2) * 0.5 + 0.5;

    if (warped.x < 0.0 || warped.x > 1.0 || warped.y < 0.0 || warped.y > 1.0) {
      gl_FragColor = vec4(0.008, 0.008, 0.018, 1.0);
      return;
    }

    float gAmt = clamp(uGlitch + uBurst * 1.25, 0.0, 2.3);
    vec3 sig;

    if (uHasImage > 0.5 && uShowCaptures > 0.5) {
      // Display authentic VHS-glitched game screenshot clearly!
      sig = sampleGameCapture(warped, uChannel, uTime, gAmt);
      // Brief static glitch flash only on intense bursts
      float glitchCut = step(0.992 - uBurst * 0.12, hash12(vec2(uChannel * 7.1, floor(uTime * 3.0))));
      if (glitchCut > 0.5) {
        sig = mix(sig, sampleChannelSignal(warped, uChannel, uTime, gAmt), 0.55);
      }
    } else {
      float ca = 0.009 + 0.008 * gAmt;
      sig.r = sampleChannelSignal(warped + vec2(ca, 0.0), uChannel, uTime, gAmt).r;
      sig.g = sampleChannelSignal(warped, uChannel, uTime, gAmt).g;
      sig.b = sampleChannelSignal(warped - vec2(ca, 0.0), uChannel, uTime, gAmt).b;
    }

    bool isImg = (uHasImage > 0.5 && uShowCaptures > 0.5);
    float scanDepth = isImg ? 0.16 : 0.28;
    float scan = (1.0 - scanDepth) + scanDepth * sin(warped.y * 190.0 + uTime * 4.0);
    float grille = isImg ? (0.94 + 0.06 * sin(warped.x * 260.0)) : (0.90 + 0.10 * sin(warped.x * 260.0));
    float flick = 0.95 + 0.05 * sin(uTime * 54.0 + uChannel * 2.1);
    float cornerVig = isImg ? smoothstep(1.58, 0.48, r2) : smoothstep(1.38, 0.38, r2);

    float emitGain = isImg ? (1.24 + uBurst * 0.18) : (1.35 + uBurst * 0.35);
    vec3 emitCol = sig * scan * grille * flick * cornerVig * emitGain;

    float ndv = max(dot(normalize(vNormalW), normalize(vViewDirW)), 0.0);
    float fresnel = pow(1.0 - ndv, 3.8);
    vec3 glassSheen = mix(uPrimaryCol * 0.48, vec3(0.75, 0.84, 1.15), 0.45) * fresnel * (isImg ? 0.42 : 0.68);

    gl_FragColor = vec4(emitCol + glassSheen, 1.0);
  }
`;

const FALLBACK_TEX = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
FALLBACK_TEX.needsUpdate = true;

export function createCRTScreenMaterial(channelIndex, sharedUniforms, imageTex = null) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: CRT_VS,
    fragmentShader: CRT_FS,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uGlitch: sharedUniforms.uGlitch,
      uBurst: sharedUniforms.uBurst,
      uShowCaptures: sharedUniforms.uShowCaptures || { value: 1.0 },
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
      uChannel: { value: channelIndex },
      uHasImage: { value: imageTex ? 1.0 : 0.0 },
      uImageAspect: { value: 16 / 9 },
      uImageTex: { value: imageTex || FALLBACK_TEX },
    },
    toneMapped: false,
  });

  return mat;
}
