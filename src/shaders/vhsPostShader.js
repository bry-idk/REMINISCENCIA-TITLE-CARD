export const VHSPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: [1280, 720] },
    uChroma: { value: 0.72 },
    uStatic: { value: 0.58 },
    uGlitch: { value: 0.52 },
    uBurst: { value: 0.0 },
    uIntroPower: { value: 1.0 },
    uLensFlare: { value: 0.60 },
    uFlareCenter: { value: [0.5, 0.52] },
    uFlareRadii: { value: [0.34, 0.14] },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;

    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uChroma;
    uniform float uStatic;
    uniform float uGlitch;
    uniform float uBurst;
    uniform float uIntroPower;
    uniform float uLensFlare;
    uniform vec2 uFlareCenter;
    uniform vec2 uFlareRadii;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec3 sampleBright(vec2 p, float thresh) {
      vec3 c = texture2D(tDiffuse, clamp(p, 0.002, 0.998)).rgb;
      float luma = dot(c, vec3(0.299, 0.587, 0.114));
      float mask = smoothstep(thresh, thresh + 0.45, luma);
      return min(c, vec3(1.5)) * mask;
    }

    vec3 sampleTitleBright(vec2 p, float thresh) {
      vec2 dt = (p - uFlareCenter) / max(uFlareRadii, vec2(0.05));
      float m = smoothstep(1.35, 0.45, length(dt));
      return sampleBright(p, thresh) * m;
    }

    vec3 acesToneMap(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    void main() {
      vec2 uv = vUv;
      float t = uTime;
      float qFast = floor(t * 26.0);

      // Subtle global VHS tracking tear band on bursts
      float tearBand = exp(-pow((uv.y - fract(t * 0.35 + 0.2)) * 22.0, 2.0));
      float tearShift = sin(uv.y * 120.0 + t * 35.0) * 0.008 * uBurst * tearBand;

      // Occasional thin horizontal slice jitter during glitch spikes
      float sliceRow = floor(uv.y * 72.0);
      float sliceTrig = step(0.955 - uBurst * 0.10 - uGlitch * 0.02, hash12(vec2(sliceRow, qFast)));
      float sliceOffset = (hash12(vec2(sliceRow + 17.0, qFast)) - 0.5) * 0.026 * (uGlitch * 0.35 + uBurst);

      uv.x = clamp(uv.x + tearShift + sliceOffset * sliceTrig, 0.0, 1.0);

      // Ultra-subtle VHS bottom-edge head-switching distortion (bottom 0.8%)
      float headSwitch = smoothstep(0.008 + uBurst * 0.010, 0.0, uv.y);
      if (headSwitch > 0.001) {
        float hs = hash12(vec2(floor(uv.y * 280.0), qFast));
        uv.x = fract(uv.x + headSwitch * (0.010 + 0.022 * hs));
      }

      // Cinematic optical lens dispersion + subtle high-intensity wet halation bleed
      vec2 rad = uv - 0.5;
      float ca = (dot(rad, rad) * 0.0065 + 0.0012) * uChroma + uBurst * 0.0065;

      vec3 col;
      col.r = texture2D(tDiffuse, clamp(uv + rad * ca + vec2(uBurst * 0.003, 0.0), 0.0, 1.0)).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, clamp(uv - rad * ca - vec2(uBurst * 0.003, 0.0), 0.0, 1.0)).b;

      vec2 px = 2.4 / max(uResolution, vec2(640.0, 360.0));
      vec3 hTap = (
        texture2D(tDiffuse, clamp(uv + vec2( px.x,  px.y), 0.0, 1.0)).rgb +
        texture2D(tDiffuse, clamp(uv + vec2(-px.x,  px.y), 0.0, 1.0)).rgb +
        texture2D(tDiffuse, clamp(uv + vec2( px.x, -px.y), 0.0, 1.0)).rgb +
        texture2D(tDiffuse, clamp(uv + vec2(-px.x, -px.y), 0.0, 1.0)).rgb
      ) * 0.25;
      vec3 halation = max(hTap - vec3(0.82), vec3(0.0));
      col += halation * vec3(0.28, 0.20, 0.36);

      // Title-Localized Optical Anamorphic Lens Flare & Specular Star Glint
      if (uLensFlare > 0.005) {
        vec2 dTitle = (uv - uFlareCenter) / max(uFlareRadii, vec2(0.05));
        float titleMask = smoothstep(1.45, 0.25, length(dTitle));

        if (titleMask > 0.002) {
          vec3 anamorphic = vec3(0.0);
          for (int k = -7; k <= 7; k++) {
            float fk = float(k);
            float w = exp(-abs(fk) * 0.42);
            anamorphic += sampleTitleBright(uv + vec2(fk * 0.014, 0.0), 0.72) * w;
          }
          anamorphic = (anamorphic / 4.2) * vec3(0.55, 0.85, 1.50);

          vec2 ghostVec = (uFlareCenter - uv) * 0.45;
          vec2 gDir = normalize(ghostVec + vec2(1e-5));
          vec3 ghosts = vec3(0.0);
          for (int g = 1; g <= 3; g++) {
            vec2 gUv = uv + ghostVec * float(g);
            float gMask = pow(smoothstep(0.65, 0.05, length((gUv - uFlareCenter) / max(uFlareRadii, vec2(0.05)))), 1.4);
            vec3 gTap;
            gTap.r = sampleTitleBright(gUv + gDir * 0.006, 0.76).r;
            gTap.g = sampleTitleBright(gUv, 0.76).g;
            gTap.b = sampleTitleBright(gUv - gDir * 0.006, 0.76).b;
            ghosts += gTap * gMask * (1.0 - float(g) * 0.24);
          }

          vec2 glintPos = uFlareCenter + vec2(
            sin(t * 0.68) * uFlareRadii.x * 0.62,
            cos(t * 0.52) * uFlareRadii.y * 0.25
          );
          float aspectRatio = uResolution.x / max(uResolution.y, 1.0);
          vec2 gd = uv - glintPos;
          gd.x *= aspectRatio;
          float starCore = exp(-dot(gd, gd) * 420.0);
          float starHoriz = exp(-abs(gd.y) * 95.0) * exp(-abs(gd.x) * 8.5);
          float starVert = exp(-abs(gd.x) * 115.0) * exp(-abs(gd.y) * 28.0);
          vec3 glintSrc = sampleTitleBright(glintPos, 0.55);
          vec3 starGlint = glintSrc * (starCore * 0.85 + starHoriz * 1.15 + starVert * 0.55) * vec3(0.75, 0.90, 1.45);

          col += (anamorphic * 0.30 + ghosts * 0.24 + starGlint * 0.38) * titleMask * uLensFlare * (1.0 + uBurst * 0.30);
        }
      }

      // Subtle cool nocturnal indigo-violet filmic color grade (darker, colder purples)
      col = mix(col, col * vec3(0.92, 0.96, 1.10), 0.34);

      // Crisp fine CRT scanlines
      float scanFreq = clamp(uResolution.y * 0.48, 220.0, 420.0);
      float scan = 0.5 + 0.5 * sin(uv.y * scanFreq * 3.14159265 + t * 2.0);
      col *= mix(1.0, 0.88 + 0.12 * scan, clamp(uStatic * 0.72, 0.0, 1.0));

      // Fine analog film / RF static grain
      float grain = hash12(gl_FragCoord.xy + vec2(fract(t * 43.0) * 521.0, fract(t * 23.0) * 317.0));
      col += (grain - 0.5) * 0.052 * uStatic;
      col += vec3(0.72, 0.82, 1.1) * headSwitch * step(0.86, grain) * 0.32;

      // Subtle cinematic vignette
      float vig = 1.0 - dot(rad * vec2(1.04, 1.12), rad * vec2(1.04, 1.12)) * 0.45;
      col *= clamp(vig, 0.52, 1.0);

      // ACES Filmic Tone Mapping + slight sRGB contrast punch
      col = acesToneMap(col * 1.05);
      col = pow(col, vec3(0.95));

      // Title Card CRT Cathode-Ray Power-On Beam Expansion (uIntroPower: 0 -> 1)
      if (uIntroPower < 0.999) {
        float openX = smoothstep(0.0, 0.32, uIntroPower);
        float openY = smoothstep(0.16, 0.92, uIntroPower);
        float halfX = max(openX * 0.52, 0.002);
        float halfY = max(openY * 0.52, 0.002);
        float maskX = smoothstep(halfX + 0.02, halfX - 0.01, abs(vUv.x - 0.5));
        float maskY = smoothstep(halfY + 0.018, halfY - 0.006, abs(vUv.y - 0.5));
        float crtMask = maskX * maskY;

        // Blinding electric cold-white horizontal cathode-ray flash line
        float beamLine = exp(-abs(vUv.y - 0.5) * mix(95.0, 6.0, openY))
                       * smoothstep(halfX + 0.08, halfX * 0.3, abs(vUv.x - 0.5))
                       * (1.0 - smoothstep(0.42, 0.98, uIntroPower));

        col = col * crtMask + vec3(0.86, 0.92, 1.35) * beamLine * 1.45;
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
