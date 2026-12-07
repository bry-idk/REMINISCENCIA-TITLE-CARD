import * as THREE from 'three';

const HAZE_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HAZE_FS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform float uTime;
  uniform float uBurst;
  uniform vec3 uPrimaryCol;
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
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(5.1, 9.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 c = vUv - 0.5;
    // Soft radial cloud + subtle angled volumetric light-ray curtains
    float radial = exp(-dot(c * vec2(1.35, 1.95), c * vec2(1.35, 1.95)) * 4.2);
    float rays = 0.65 + 0.35 * sin((vUv.x * 9.0 + vUv.y * 2.2) - uTime * 0.22);
    float mist = fbm(vUv * vec2(3.6, 2.2) + vec2(uTime * 0.045, -uTime * 0.02));

    float alpha = radial * (0.45 + 0.55 * mist) * rays * (0.16 + uBurst * 0.12);
    vec3 col = mix(uPrimaryCol, uHighlightCol, mist * 0.55);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

/**
 * Adds atmospheric cold-indigo volumetric mist & soft light shafts behind the CRT installation.
 */
export function createVolumetricHaze(sharedUniforms) {
  const group = new THREE.Group();

  const mat = new THREE.ShaderMaterial({
    vertexShader: HAZE_VS,
    fragmentShader: HAZE_FS,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBurst: sharedUniforms.uBurst,
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  // Main cold-indigo volumetric halo right behind the 3D title
  const centerPlume = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 5.4), mat);
  centerPlume.position.set(0, 0.85, -1.75);
  group.add(centerPlume);

  // Low drifting studio floor mist layer
  const mistPlume = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 2.8), mat);
  mistPlume.position.set(0, -0.35, -3.4);
  group.add(mistPlume);

  return group;
}
