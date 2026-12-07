import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

/**
 * Cinema-grade wet obsidian & rainwater puddle surface built on Three.js Reflector.
 * Features thresholded liquid water puddles with meniscus darkening, animated concentric
 * raindrop ripples, 16-tap Poisson/anisotropic reflection blur, directional GGX wet glints,
 * Schlick Fresnel grazing reflectance, and horizon fog.
 */
export function createReflectiveFloor(surfaceY, sharedUniforms, { isCeiling = false } = {}) {
  const normalSign = isCeiling ? -1.0 : 1.0;

  const customReflectorShader = {
    name: isCeiling ? 'WetObsidianCeilingReflectorShader' : 'WetObsidianFloorReflectorShader',
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uTime: sharedUniforms.uTime,
      uReflect: sharedUniforms.uReflect,
      uNormalSign: { value: normalSign },
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      varying vec2 vPlaneUv;

      void main() {
        vPlaneUv = uv;
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uReflect;
      uniform float uNormalSign;
      uniform vec3 uPrimaryCol;
      uniform vec3 uSecondaryCol;
      uniform vec3 uHighlightCol;

      varying vec4 vUv;
      varying vec3 vWorldPos;
      varying vec2 vPlaneUv;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      vec2 hash22(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
        return mix(
          mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
          mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 5; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.06 + vec2(7.3, 13.1);
          a *= 0.50;
        }
        return v;
      }

      // Concentric expanding raindrop ripples returning normal perturbation (dx, dz)
      vec2 evalRainRipples(vec2 uv, float t) {
        vec2 grad = vec2(0.0);
        vec2 cellId = floor(uv);
        vec2 cellUv = fract(uv) - 0.5;

        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 id = cellId + g;
            vec2 rnd = hash22(id);
            float phase = fract(t * (0.45 + rnd.x * 0.42) + rnd.y * 13.7);
            vec2 center = g + (rnd - 0.5) * 0.72;
            vec2 d = cellUv - center;
            float dist = length(d);
            float radius = phase * 0.88;
            float ringDist = dist - radius;
            float env = exp(-ringDist * ringDist * 95.0) * (1.0 - phase) * smoothstep(0.0, 0.10, phase);
            float wave = sin(ringDist * 38.0 - phase * 4.0) * env;
            if (dist > 0.001) {
              grad += (d / dist) * wave;
            }
          }
        }
        return grad;
      }

      void main() {
        vec2 xz = vWorldPos.xz;

        // Domain-warped organic liquid water puddle field + fine wet stone micro-grain
        vec2 warp = vec2(fbm(xz * 0.42 + 2.1), fbm(xz * 0.42 + 7.9));
        float puddleField = fbm(xz * vec2(0.62, 0.52) + warp * 0.45);
        float puddleMask = smoothstep(0.45, 0.56, puddleField);
        float meniscus = smoothstep(0.37, 0.47, puddleField) * (1.0 - smoothstep(0.49, 0.60, puddleField));

        // Micro wet film & subtle studio tile joints
        float stoneFine = fbm(xz * vec2(6.5, 5.8));
        float microGlintNoise = vnoise(xz * 26.0);
        float tileGrooveX = smoothstep(0.035, 0.0, abs(fract(xz.x * 0.5) - 0.5));
        float tileGrooveZ = smoothstep(0.035, 0.0, abs(fract(xz.y * 0.5) - 0.5));
        float tileSeam = max(tileGrooveX, tileGrooveZ) * 0.35;

        // Capillary wind ripples + animated raindrop concentric wave slope inside puddles
        vec2 rainSlope = evalRainRipples(xz * 1.15, uTime) * 0.038 + evalRainRipples(xz * 2.25 + 4.3, uTime * 1.18) * 0.020;
        float windA = sin(xz.x * 8.5 + xz.y * 4.2 + uTime * 1.1) * cos(xz.y * 9.0 - uTime * 0.85);
        vec2 waterGrad = rainSlope + vec2(windA * 0.008, -windA * 0.008);

        // Damp obsidian bump gradient outside puddles
        float eps = 0.05;
        float hC = stoneFine;
        float hX = fbm((xz + vec2(eps, 0.0)) * vec2(6.5, 5.8));
        float hZ = fbm((xz + vec2(0.0, eps)) * vec2(6.5, 5.8));
        vec2 dampGrad = vec2(hX - hC, hZ - hC) * 0.95;

        vec2 combinedGrad = mix(dampGrad, waterGrad, puddleMask);
        vec3 N = normalize(vec3(combinedGrad.x, uNormalSign * (1.0 + puddleMask * 0.6), combinedGrad.y));
        vec3 V = normalize(cameraPosition - vWorldPos);

        // Razor-sharp roughness in water puddles (0.012), satin damp film outside (0.28)
        float roughness = mix(0.28 - tileSeam * 0.05, 0.012, puddleMask);
        vec2 projUv = vUv.xy / max(vUv.w, 0.0001);
        vec2 refractShift = combinedGrad * mix(vec2(0.012, 0.018), vec2(0.052, 0.072), puddleMask);

        // 16-tap anisotropic wet-surface + mirror-puddle reflection kernel
        float bx = 0.0032 * roughness + 0.0002;
        float by = 0.0145 * roughness + 0.0003;
        vec2 rUv = projUv + refractShift;

        vec3 refCol = texture2D(tDiffuse, clamp(rUv, 0.001, 0.999)).rgb * 0.22;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2( bx * 0.5,  by * 0.5), 0.001, 0.999)).rgb * 0.085;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2(-bx * 0.5,  by * 0.5), 0.001, 0.999)).rgb * 0.085;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2( bx * 0.5, -by * 0.5), 0.001, 0.999)).rgb * 0.085;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2(-bx * 0.5, -by * 0.5), 0.001, 0.999)).rgb * 0.085;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2( bx * 1.2,  by * 1.2), 0.001, 0.999)).rgb * 0.060;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2(-bx * 1.2,  by * 1.2), 0.001, 0.999)).rgb * 0.060;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2( bx * 1.2, -by * 1.2), 0.001, 0.999)).rgb * 0.060;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2(-bx * 1.2, -by * 1.2), 0.001, 0.999)).rgb * 0.060;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2(0.0,  by * 2.1), 0.001, 0.999)).rgb * 0.050;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2(0.0, -by * 2.1), 0.001, 0.999)).rgb * 0.050;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2( bx * 2.1, 0.0), 0.001, 0.999)).rgb * 0.025;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2(-bx * 2.1, 0.0), 0.001, 0.999)).rgb * 0.025;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2( bx * 0.8,  by * 2.6), 0.001, 0.999)).rgb * 0.025;
        refCol += texture2D(tDiffuse, clamp(rUv + vec2(-bx * 0.8, -by * 2.6), 0.001, 0.999)).rgb * 0.025;

        // Schlick Fresnel grazing reflectance (liquid water & glossy wet film!)
        float ndv = max(dot(N, V), 0.0);
        float f0 = mix(0.08, 0.24, puddleMask);
        float fresnel = f0 + (1.0 - f0) * pow(1.0 - ndv, mix(3.2, 2.1, puddleMask));

        float refGain = mix(0.55, 1.18, puddleMask) * fresnel * uReflect;

        // Dark wet stone substrate + puddle meniscus darkening
        vec3 floorBase = color * (0.55 + 0.55 * stoneFine) * (1.0 - meniscus * 0.45) * (1.0 - tileSeam);

        // Directional GGX-like specular wet glints from overhead key, left kicker & right CRT rim
        vec3 R = reflect(-V, N);
        float shininess = mix(44.0, 260.0, puddleMask);

        vec3 lKey = normalize(vec3(0.9, 5.4, 2.2) - vWorldPos);
        vec3 lRight = normalize(vec3(4.2, 2.2, 0.4) - vWorldPos);
        vec3 lLeft = normalize(vec3(-4.0, 0.8, 1.2) - vWorldPos);
        vec3 lTitle = normalize(vec3(0.0, 1.2, 0.8) - vWorldPos);

        float specKey = pow(max(dot(R, lKey), 0.0), shininess) * mix(0.32, 0.95, puddleMask);
        float specRight = pow(max(dot(R, lRight), 0.0), shininess * 0.85) * 0.55;
        float specLeft = pow(max(dot(R, lLeft), 0.0), shininess * 0.85) * 0.48;
        float specTitle = pow(max(dot(R, lTitle), 0.0), shininess * 0.55) * 0.42;

        // Micro wet stone sparkle glints outside deep puddles
        float wetSparkle = smoothstep(0.76, 0.97, microGlintNoise) * pow(max(dot(R, lKey), 0.0), 16.0) * (1.0 - puddleMask) * 0.28;

        vec3 finalCol = floorBase + refCol * refGain;
        finalCol += mix(uHighlightCol, vec3(0.88, 0.94, 1.25), 0.45) * (specKey + specTitle + wetSparkle) * uReflect;
        finalCol += uPrimaryCol * specRight * 1.15 * uReflect;
        finalCol += uSecondaryCol * specLeft * 0.95 * uReflect;

        float dist = length(vWorldPos - cameraPosition);
        float fog = 1.0 - exp(-max(0.0, dist - 6.8) * 0.20);
        vec3 fogCol = vec3(0.003, 0.004, 0.014);
        finalCol = mix(finalCol, fogCol, clamp(fog, 0.0, 1.0));

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  };

  const geo = new THREE.PlaneGeometry(46, 40);
  const reflector = new Reflector(geo, {
    clipBias: 0.0025,
    textureWidth: 2048,
    textureHeight: 2048,
    color: 0x050611,
    shader: customReflectorShader,
  });

  // Floor faces +Y (-PI/2); Ceiling faces -Y (+PI/2)
  reflector.rotation.x = isCeiling ? Math.PI * 0.5 : -Math.PI * 0.5;
  reflector.position.set(0, surfaceY, -1.5);
  return reflector;
}
