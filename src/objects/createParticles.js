import * as THREE from 'three';

const BOKEH_VS = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aColorType;
  attribute vec3 aDrift;

  uniform float uTime;
  uniform float uBurst;
  uniform float uEnvMode; // 0=Indigo, 1=CyberStorm(rain), 2=Retrowave, 3=Eclipse, 4=ToxicBunker, 5=CrimsonHorror
  uniform float uPixelRatio;
  uniform vec3 uPrimaryCol;
  uniform vec3 uSecondaryCol;
  uniform vec3 uHighlightCol;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vStretch;

  void main() {
    float t = uTime;
    vec3 pos = position;

    bool isRain = (uEnvMode > 0.5 && uEnvMode < 1.5);
    bool isAsh  = (uEnvMode > 4.5);

    if (isRain) {
      // Diagonal electric cyber-rain plunging through the volumetric fog!
      pos.x = mod(pos.x - t * (1.2 + aDrift.z * 0.8) + 6.5, 13.0) - 6.5;
      pos.y = mod(pos.y - t * (3.2 + aDrift.y * 8.0) + 1.2, 6.2) - 1.2;
      vStretch = 1.0;
    } else if (isAsh) {
      // Sinister slow swirling analog horror ash & embers
      pos.x = mod(pos.x + sin(t * 0.7 + aPhase) * 0.55 + t * 0.16 + 6.5, 13.0) - 6.5;
      pos.y = mod(pos.y + t * (0.14 + aDrift.y * 0.9) + 1.2, 5.4) - 1.2;
      vStretch = 0.0;
    } else {
      // Organic 3D curl-like volumetric drift + subtle magnetic swirl on bursts
      float swirlX = sin(t * 0.55 + pos.y * 0.8 + aPhase) * 0.42;
      float swirlZ = cos(t * 0.48 + pos.x * 0.7 + aPhase) * 0.42;
      pos.x = mod(pos.x + t * aDrift.x + swirlX + uBurst * 0.55 * sin(aPhase * 7.0) + 6.5, 13.0) - 6.5;
      pos.y = mod(pos.y + t * (aDrift.y * 1.15) + 1.2, 5.4) - 1.2;
      pos.z = pos.z + swirlZ;
      vStretch = 0.0;
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPos.z, 0.6);

    gl_PointSize = clamp((aScale * 175.0 * uPixelRatio) / dist, 2.2, 54.0);
    gl_Position = projectionMatrix * mvPos;

    if (aColorType < 0.46) {
      vColor = mix(uPrimaryCol * 2.1, uHighlightCol * 1.85, fract(aPhase * 3.1));
    } else if (aColorType < 0.76) {
      vColor = uSecondaryCol * 1.75;
    } else {
      vColor = vec3(0.88, 0.95, 1.65);
    }

    float twinkle = 0.42 + 0.58 * sin(t * (2.4 + aDrift.z * 4.5) + aPhase * 12.0);
    float depthFade = smoothstep(0.75, 2.0, dist) * smoothstep(14.5, 5.8, dist);
    vAlpha = twinkle * depthFade * (isRain ? 0.85 : 0.88);
  }
`;

const BOKEH_FS = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vStretch;

  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;

    if (vStretch > 0.5) {
      // Crisp diagonal glowing cyber-rain droplet streak
      vec2 rc = vec2(c.x * 0.94 - c.y * 0.34, c.x * 0.34 + c.y * 0.94);
      float streak = exp(-abs(rc.x) * 10.5) * smoothstep(1.0, 0.1, abs(rc.y));
      if (streak < 0.02) discard;
      float a = streak * vAlpha;
      gl_FragColor = vec4(vColor * a, a);
      return;
    }

    float r = length(c);
    if (r > 1.0) discard;

    // Cinematic optical bokeh orb: incandescent core + soft halo + delicate outer bokeh ring
    float core = exp(-r * r * 6.5);
    float halo = exp(-r * r * 2.2) * 0.42;
    float ring = smoothstep(0.98, 0.74, r) * smoothstep(0.55, 0.78, r) * 0.28;
    float a = (core + halo + ring) * vAlpha;
    gl_FragColor = vec4(vColor * a, a);
  }
`;

const SPARK_VS = /* glsl */ `
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aColMix;

  uniform float uTime;
  uniform float uBurst;
  uniform float uPixelRatio;
  uniform vec3 uSecondaryCol;
  uniform vec3 uHighlightCol;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float t = uTime;
    float life = fract(aPhase + t * aSpeed * (0.28 + uBurst * 0.18));
    vec3 pos = position;

    // Rising CRT ion sparks floating upward from the warm glowing monitors into the god-ray beam
    pos.y += life * 4.2;
    pos.x += sin(life * 8.0 + aPhase * 15.0) * 0.28;
    pos.z += cos(life * 6.5 + aPhase * 11.0) * 0.24;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(-mvPos.z, 0.5);
    gl_PointSize = clamp((0.11 * 140.0 * uPixelRatio) / dist, 2.0, 14.0);
    gl_Position = projectionMatrix * mvPos;

    vColor = mix(uHighlightCol * 1.9, uSecondaryCol * 1.85, aColMix);
    vAlpha = sin(life * 3.14159) * (0.75 + uBurst * 0.45);
  }
`;

const SPARK_FS = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    // Sharp diamond-star electric spark
    float d = abs(c.x) + abs(c.y);
    if (d > 1.0) discard;
    float s = exp(-d * 3.6);
    gl_FragColor = vec4(vColor * s * vAlpha, s * vAlpha);
  }
`;

/**
 * Enhanced 3-Layer GPU 3D Particle System:
 * 1. 1,300 Curl-Turbulence Bokeh Embers / Environment-Reactive Particles (rain, spores, ash)
 * 2. 180 Instanced 3D Horizontal VHS Glitch Data Shards
 * 3. 260 Rising CRT Ion Sparks drifting up into the volumetric spotlight beams
 */
export function createParticles(sharedUniforms) {
  const group = new THREE.Group();

  // -------------------------------------------------------------------------
  // LAYER 1: 1,300 GPU BOKEH EMBERS / ENVIRONMENT PARTICLES
  // -------------------------------------------------------------------------
  const COUNT = 1300;
  const positions = new Float32Array(COUNT * 3);
  const scales = new Float32Array(COUNT);
  const phases = new Float32Array(COUNT);
  const colorTypes = new Float32Array(COUNT);
  const drifts = new Float32Array(COUNT * 3);

  for (let i = 0; i < COUNT; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 13.0;
    positions[i * 3 + 1] = -1.2 + Math.random() * 5.4;
    positions[i * 3 + 2] = -5.8 + Math.random() * 9.2;

    scales[i] = Math.pow(Math.random(), 2.1) * 0.46 + 0.08;
    phases[i] = Math.random() * Math.PI * 2;
    colorTypes[i] = Math.random();

    drifts[i * 3 + 0] = (Math.random() - 0.38) * 0.24;
    drifts[i * 3 + 1] = 0.05 + Math.random() * 0.16;
    drifts[i * 3 + 2] = Math.random();
  }

  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  ptsGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  ptsGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  ptsGeo.setAttribute('aColorType', new THREE.BufferAttribute(colorTypes, 1));
  ptsGeo.setAttribute('aDrift', new THREE.BufferAttribute(drifts, 3));

  const ptsMat = new THREE.ShaderMaterial({
    vertexShader: BOKEH_VS,
    fragmentShader: BOKEH_FS,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBurst: sharedUniforms.uBurst,
      uEnvMode: sharedUniforms.uEnvMode,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  group.add(new THREE.Points(ptsGeo, ptsMat));

  // -------------------------------------------------------------------------
  // LAYER 2: 260 RISING CRT ION SPARKS
  // -------------------------------------------------------------------------
  const SPARK_COUNT = 260;
  const sPos = new Float32Array(SPARK_COUNT * 3);
  const sPhase = new Float32Array(SPARK_COUNT);
  const sSpeed = new Float32Array(SPARK_COUNT);
  const sColMix = new Float32Array(SPARK_COUNT);

  for (let i = 0; i < SPARK_COUNT; i++) {
    sPos[i * 3 + 0] = (Math.random() - 0.5) * 7.6;
    sPos[i * 3 + 1] = -1.15 + Math.random() * 0.8;
    sPos[i * 3 + 2] = -2.6 + Math.random() * 3.8;
    sPhase[i] = Math.random();
    sSpeed[i] = 0.55 + Math.random() * 0.95;
    sColMix[i] = Math.random() > 0.55 ? 1.0 : 0.0;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sparkGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
  sparkGeo.setAttribute('aSpeed', new THREE.BufferAttribute(sSpeed, 1));
  sparkGeo.setAttribute('aColMix', new THREE.BufferAttribute(sColMix, 1));

  const sparkMat = new THREE.ShaderMaterial({
    vertexShader: SPARK_VS,
    fragmentShader: SPARK_FS,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBurst: sharedUniforms.uBurst,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  group.add(new THREE.Points(sparkGeo, sparkMat));

  // -------------------------------------------------------------------------
  // LAYER 3: 180 INSTANCED 3D HORIZONTAL VHS GLITCH DATA SHARDS
  // -------------------------------------------------------------------------
  const SHARD_COUNT = 180;
  const shardGeo = new THREE.PlaneGeometry(1, 1);
  const shardMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const shards = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_COUNT);
  const shardData = [];
  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();

  for (let i = 0; i < SHARD_COUNT; i++) {
    shardData.push({
      x: (Math.random() - 0.5) * 11.0,
      y: -1.0 + Math.random() * 4.6,
      z: -4.4 + Math.random() * 6.8,
      len: 0.14 + Math.random() * 0.62,
      thick: 0.008 + Math.random() * 0.013,
      speed: (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 1.55),
      phase: Math.random() * 100.0,
      kind: Math.random(),
    });
  }

  group.add(shards);

  function updatePalette(primaryCol, secondaryCol, highlightCol) {
    for (let i = 0; i < SHARD_COUNT; i++) {
      const k = shardData[i].kind;
      if (k < 0.50) tmpColor.copy(highlightCol).multiplyScalar(1.42);
      else if (k < 0.78) tmpColor.copy(secondaryCol).multiplyScalar(1.42);
      else tmpColor.setRGB(0.88, 0.94, 1.50);
      shards.setColorAt(i, tmpColor);
    }
    if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
  }

  function setPixelRatio(dpr) {
    ptsMat.uniforms.uPixelRatio.value = dpr;
    sparkMat.uniforms.uPixelRatio.value = dpr;
  }

  function update(t, burst) {
    const qFast = Math.floor(t * 14.0);
    for (let i = 0; i < SHARD_COUNT; i++) {
      const s = shardData[i];
      const h = Math.abs(Math.sin(qFast * 12.9898 + s.phase) * 43758.5453) % 1;
      const visible = h > 0.56 - burst * 0.42;

      if (!visible) {
        dummy.scale.set(0, 0, 0);
      } else {
        const x = ((((s.x + t * s.speed) % 11.5) + 17.25) % 11.5) - 5.75;
        dummy.position.set(x, s.y, s.z);
        dummy.scale.set(s.len * (1.0 + burst * 2.4), s.thick, 1.0);
      }
      dummy.updateMatrix();
      shards.setMatrixAt(i, dummy.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
  }

  return { group, ptsMat, sparkMat, setPixelRatio, update, updatePalette };
}
