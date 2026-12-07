import * as THREE from 'three';
import { createCRTMonitor } from './createCRTMonitor.js';

/**
 * Custom GLSL shader for glowing vertical monolith slits (animated telemetry scan & pulses).
 */
function createMonolithSlitMaterial(sharedUniforms, idx = 0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uGlitch: sharedUniforms.uGlitch,
      uBurst: sharedUniforms.uBurst,
      uIntro: sharedUniforms.uIntro,
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
      uIndex: { value: idx },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGlitch;
      uniform float uBurst;
      uniform float uIntro;
      uniform vec3 uPrimaryCol;
      uniform vec3 uSecondaryCol;
      uniform vec3 uHighlightCol;
      uniform float uIndex;
      varying vec2 vUv;

      float hash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      void main() {
        float x = abs(vUv.x - 0.5) * 2.0;
        float core = exp(-x * x * 14.0);
        float halo = exp(-x * x * 2.6) * 0.42;

        float vFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.90, vUv.y);
        float speed = 0.24 + mod(uIndex, 3.0) * 0.06;
        float pulseY = fract(uTime * speed + uIndex * 0.23);
        float scanPulse = exp(-pow((vUv.y - pulseY) * 9.5, 2.0));

        float ticks = step(0.62, sin(vUv.y * 140.0 + uIndex * 3.1));
        float gTick = floor(uTime * 14.0 + uIndex * 5.0);
        float flick = mix(1.0, 0.35 + 0.65 * hash(gTick), uGlitch * 0.28 + uBurst * 0.45);

        vec3 slitCol = mix(uPrimaryCol * 1.15, uHighlightCol * 1.35, 0.45 + 0.55 * sin(uTime * 0.9 + uIndex));
        vec3 col = slitCol * (core * 1.55 + halo) * (0.65 + 0.35 * ticks);
        col += mix(uHighlightCol, uSecondaryCol, mod(uIndex, 2.0) * 0.55) * scanPulse * (core * 1.85 + 0.35);

        float alpha = clamp((core * 0.92 + halo + scanPulse * 0.55) * vFade * flick, 0.0, 1.0);
        alpha *= smoothstep(0.05, 0.65, uIntro);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Volumetric sanctuary light curtain shader filling gaps between the obsidian monoliths.
 */
function createLightCurtainMaterial(sharedUniforms, idx = 0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBurst: sharedUniforms.uBurst,
      uIntro: sharedUniforms.uIntro,
      uFogDensity: sharedUniforms.uFogDensity,
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
      uIndex: { value: idx },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBurst;
      uniform float uIntro;
      uniform float uFogDensity;
      uniform vec3 uPrimaryCol;
      uniform vec3 uHighlightCol;
      uniform float uIndex;
      varying vec2 vUv;

      void main() {
        float xFade = smoothstep(0.0, 0.42, vUv.x) * smoothstep(1.0, 0.58, vUv.x);
        float yFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
        float rays = 0.55 + 0.45 * sin(vUv.x * 26.0 + uTime * 0.45 + uIndex * 1.9);
        float drift = 0.72 + 0.28 * sin(vUv.y * 8.0 - uTime * 0.35 + uIndex);

        vec3 col = mix(uPrimaryCol, uHighlightCol, 0.35 + 0.50 * vUv.y);
        float fogGain = clamp(uFogDensity * 0.55, 0.15, 1.15);
        float alpha = xFade * yFade * rays * drift * 0.14 * fogGain * (1.0 + uBurst * 0.40);
        alpha *= smoothstep(0.05, 0.75, uIntro);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });
}

/**
 * Custom GLSL shader for thin kinetic plasma rails inside structural gimbal rings.
 */
function createGyroRingMaterial(sharedUniforms, ringIndex = 0) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uGlitch: sharedUniforms.uGlitch,
      uBurst: sharedUniforms.uBurst,
      uIntro: sharedUniforms.uIntro,
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
      uRingIndex: { value: ringIndex },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uGlitch;
      uniform float uBurst;
      uniform float uIntro;
      uniform vec3 uPrimaryCol;
      uniform vec3 uSecondaryCol;
      uniform vec3 uHighlightCol;
      uniform float uRingIndex;
      varying vec2 vUv;

      float hash(float n) {
        return fract(sin(n) * 43758.5453123);
      }

      void main() {
        float angle = vUv.x * 6.2831853;
        float tube = abs(vUv.y - 0.5) * 2.0;

        float core = exp(-tube * tube * 16.0);
        float halo = exp(-tube * tube * 3.5) * 0.45;

        float segFreq = 20.0 + uRingIndex * 10.0;
        float speed = (uRingIndex == 1.0 ? -1.4 : 1.15) * (1.0 + uRingIndex * 0.25);
        float dashes = smoothstep(-0.35, 0.42, sin(angle * segFreq - uTime * speed * 4.0));

        float pulseA = pow(0.5 + 0.5 * sin(angle * 2.0 - uTime * speed * 2.4 + uRingIndex * 2.1), 10.0);
        float pulseB = pow(0.5 + 0.5 * sin(angle * 3.0 + uTime * speed * 1.7 + uRingIndex), 14.0);

        float gTick = floor(uTime * 18.0 + uRingIndex * 7.0);
        float gDropout = mix(1.0, step(0.18, hash(floor(angle * 12.0) + gTick)), (uGlitch * 0.35 + uBurst * 0.55));

        vec3 baseCol = mix(uPrimaryCol, uHighlightCol, 0.45 + 0.45 * sin(angle * 3.0 + uTime));
        vec3 col = baseCol * (core * 1.45 + halo);
        col += mix(uHighlightCol, uSecondaryCol, uRingIndex * 0.4) * (pulseA * 1.9 + pulseB * 1.4) * (core + 0.25);

        float alpha = clamp((core * (0.45 + 0.55 * dashes) + halo * 0.5 + pulseA * 0.65) * gDropout, 0.0, 1.0);
        alpha *= smoothstep(0.05, 0.55, uIntro);

        gl_FragColor = vec4(col * 1.15, alpha * 0.86);
      }
    `,
  });
}

/**
 * Custom floor portal shader atop the stepped wet-obsidian ritual dais.
 */
function createFloorVortexPortal(surfaceY, sharedUniforms, centerZ = -1.45) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uBurst: sharedUniforms.uBurst,
      uIntro: sharedUniforms.uIntro,
      uPrimaryCol: sharedUniforms.uPrimaryCol,
      uSecondaryCol: sharedUniforms.uSecondaryCol,
      uHighlightCol: sharedUniforms.uHighlightCol,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBurst;
      uniform float uIntro;
      uniform vec3 uPrimaryCol;
      uniform vec3 uSecondaryCol;
      uniform vec3 uHighlightCol;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float a = atan(p.y, p.x);

        float ring1 = exp(-pow((r - 0.54) * 30.0, 2.0));
        float ring2 = exp(-pow((r - 0.76) * 36.0, 2.0)) * (0.55 + 0.45 * sin(a * 24.0 + uTime * 2.2));
        float ring3 = exp(-pow((r - 0.92) * 24.0, 2.0)) * (0.5 + 0.5 * cos(a * 12.0 - uTime * 1.4));
        float radialGlow = exp(-r * r * 3.8) * 0.42;

        float sweep = pow(0.5 + 0.5 * sin(a * 2.0 - uTime * 1.8), 6.0) * exp(-abs(r - 0.65) * 8.0);
        vec3 col = uPrimaryCol * (ring1 * 1.1 + radialGlow)
                 + uHighlightCol * (ring2 * 1.2 + sweep * 1.5)
                 + uSecondaryCol * (ring3 * 0.95);

        float edgeFade = smoothstep(1.0, 0.75, r);
        float alpha = clamp((ring1 + ring2 + ring3 + radialGlow + sweep) * edgeFade * smoothstep(0.0, 0.7, uIntro), 0.0, 1.0);
        alpha *= (0.76 + uBurst * 0.45);
        gl_FragColor = vec4(col, alpha * 0.82);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), mat);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.set(0, surfaceY + 0.018, centerZ);
  mesh.renderOrder = 3;
  return mesh;
}

/**
 * Scene 3: "VÓRTICE CRT" — Dark-Sci-Fi Architectural CRT Sanctuary.
 * Features a 6-monolith wet-obsidian cathedral colonnade with glowing vertical slits,
 * 5 volumetric sanctuary light curtains, a stepped ritual dais, 2 structural kinetic
 * gimbal rings with telemetry nodes, and 14 orbiting CRTs whose screens always face the camera.
 */
export function createVortexScene(floorY, sharedUniforms, captureUrls = [], texLoader = null) {
  const group = new THREE.Group();
  const monitors = [];

  const monolithMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0b0c18'),
    roughness: 0.24,
    metalness: 0.78,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    envMapIntensity: 2.1,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#181b2e'),
    roughness: 0.30,
    metalness: 0.88,
    envMapIntensity: 2.0,
  });

  const cableMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c0e1c'),
    roughness: 0.42,
    metalness: 0.38,
    envMapIntensity: 1.25,
  });

  const connectorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4c5478'),
    roughness: 0.22,
    metalness: 0.88,
    envMapIntensity: 1.9,
  });

  // 1. Monumental Semicircular Obsidian Monolith Colonnade (6 Towers)
  const colonnadeCenterZ = -1.65;
  const colonnadeRadius = 6.1;
  const monolithAngles = [-2.62, -2.20, -1.78, -1.36, -0.94, -0.52];
  const monolithHeights = [4.8, 5.7, 6.6, 6.6, 5.7, 4.8];

  monolithAngles.forEach((ang, idx) => {
    const h = monolithHeights[idx];
    const mx = Math.cos(ang) * colonnadeRadius;
    const mz = colonnadeCenterZ + Math.sin(ang) * colonnadeRadius;

    const towerPivot = new THREE.Group();
    towerPivot.position.set(mx, floorY, mz);
    towerPivot.lookAt(0, floorY, 4.0);

    // Stepped steel base plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.18, 0.96), steelMat);
    plinth.position.y = 0.09;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    towerPivot.add(plinth);

    // Tilted monolith shaft leaning subtly inward like a dark sanctuary spire
    const shaftGroup = new THREE.Group();
    shaftGroup.position.y = 0.16;
    shaftGroup.rotation.x = 0.045;

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, h, 0.78), monolithMat);
    body.position.y = h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    shaftGroup.add(body);

    // Machined chamfered shoulder collar near top
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.14, 0.86), steelMat);
    collar.position.y = h * 0.88;
    collar.castShadow = true;
    shaftGroup.add(collar);

    // Recessed vertical glowing neon telemetry slit along front face
    const slitMat = createMonolithSlitMaterial(sharedUniforms, idx);
    const slitMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.085, h * 0.84), slitMat);
    slitMesh.position.set(0, h * 0.48, 0.395);
    shaftGroup.add(slitMesh);

    towerPivot.add(shaftGroup);
    group.add(towerPivot);
  });

  // 2. 5 Volumetric Sanctuary Light Curtains between the 6 Monoliths
  for (let i = 0; i < monolithAngles.length - 1; i++) {
    const midAng = (monolithAngles[i] + monolithAngles[i + 1]) * 0.5;
    const cx = Math.cos(midAng) * 5.85;
    const cz = colonnadeCenterZ + Math.sin(midAng) * 5.85;
    const curtain = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 6.2),
      createLightCurtainMaterial(sharedUniforms, i)
    );
    curtain.position.set(cx, floorY + 3.05, cz);
    curtain.lookAt(0, floorY + 2.2, 6.0);
    curtain.renderOrder = 2;
    group.add(curtain);
  }

  // 3. Stepped Wet-Obsidian Ritual Dais + Radial Umbilicals
  const daisCenterZ = -1.45;
  const daisLower = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.55, 0.06, 48), monolithMat);
  daisLower.position.set(0, floorY + 0.03, daisCenterZ);
  daisLower.receiveShadow = true;
  daisLower.castShadow = true;
  group.add(daisLower);

  const daisUpper = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.48, 0.05, 48), steelMat);
  daisUpper.position.set(0, floorY + 0.085, daisCenterZ);
  daisUpper.receiveShadow = true;
  daisUpper.castShadow = true;
  group.add(daisUpper);

  const floorPortal = createFloorVortexPortal(floorY + 0.06, sharedUniforms, daisCenterZ);
  group.add(floorPortal);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + 0.35;
    const rIn = 2.4;
    const rOut = 7.0;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * rIn, floorY + 0.025, daisCenterZ + Math.sin(ang) * rIn),
      new THREE.Vector3(Math.cos(ang + 0.14) * 3.6, floorY + 0.028, daisCenterZ + Math.sin(ang + 0.14) * 3.6),
      new THREE.Vector3(Math.cos(ang - 0.10) * 5.3, floorY + 0.022, daisCenterZ + Math.sin(ang - 0.10) * 5.3),
      new THREE.Vector3(Math.cos(ang + 0.04) * rOut, floorY + 0.020, daisCenterZ + Math.sin(ang + 0.04) * rOut),
    ]);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.026, 8, false), cableMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 4. Precision Kinetic Gimbal Portal (2 Structural Steel/Plasma Rings Framing Behind Title)
  const gimbalGroup = new THREE.Group();
  gimbalGroup.position.set(0, 0.82, -1.95);
  group.add(gimbalGroup);

  const gimbalDefs = [
    { radius: 3.55, rotX: 0.36, rotY: 0.24, rotZ: 0.18 },
    { radius: 4.35, rotX: -0.42, rotY: -0.30, rotZ: -0.22 },
  ];

  const gimbals = gimbalDefs.map((def, i) => {
    const assembly = new THREE.Group();
    assembly.rotation.set(def.rotX, def.rotY, def.rotZ);
    assembly.userData.baseRot = new THREE.Euler(def.rotX, def.rotY, def.rotZ);

    const frameTorus = new THREE.Mesh(new THREE.TorusGeometry(def.radius, 0.055, 14, 120), steelMat);
    frameTorus.castShadow = true;
    frameTorus.receiveShadow = true;
    assembly.add(frameTorus);

    // 8 machined telemetry clamp nodes spaced evenly along circumference
    const nodeGeo = new THREE.BoxGeometry(0.16, 0.12, 0.18);
    for (let n = 0; n < 8; n++) {
      const a = (n / 8) * Math.PI * 2;
      const node = new THREE.Mesh(nodeGeo, monolithMat);
      node.position.set(Math.cos(a) * def.radius, Math.sin(a) * def.radius, 0);
      node.rotation.z = a;
      node.castShadow = true;
      assembly.add(node);
    }

    // Inner glowing plasma rail
    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(def.radius - 0.08, 0.018, 12, 140),
      createGyroRingMaterial(sharedUniforms, i)
    );
    assembly.add(rail);

    gimbalGroup.add(assembly);
    return assembly;
  });

  // 5. 14 Orbiting CRT Monitors in a Sculpted Twin-Helix Crown (All Screens Visible!)
  const loader = texLoader || new THREE.TextureLoader();
  const loadedCaptureTex = captureUrls.map((url) => {
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 16;
    return t;
  });

  const vortexSpecs = [];
  const leds = ['#effa26', '#7a8eff', '#7692ff', '#a0b4ff'];
  const lightCols = ['#c6cf22', '#4834ff', '#4a3dff', '#5b42ff'];

  // Inner Hero Orbit: 6 monitors revolving clockwise
  for (let i = 0; i < 6; i++) {
    vortexSpecs.push({
      rx: 4.05,
      rz: 2.25,
      zCenter: -1.55,
      yBase: 1.05,
      tiltAmpY: 1.62,
      sideWaveAmp: 0.14,
      baseAngle: (i / 6) * Math.PI * 2,
      speed: 0.22,
      w: i % 2 === 0 ? 1.04 : 0.96,
      h: i % 2 === 0 ? 0.92 : 0.85,
      d: 0.78,
      channel: i % 6,
      led: leds[i % leds.length],
      lightCol: lightCols[i % lightCols.length],
      withLight: i % 2 === 0,
      bobAmp: 0.08,
      tiltZ: (i % 2 === 0 ? -1 : 1) * 0.05,
    });
  }

  // Outer Cathedral Orbit: 8 monitors revolving counter-clockwise
  for (let i = 0; i < 8; i++) {
    vortexSpecs.push({
      rx: 5.35,
      rz: 2.85,
      zCenter: -1.95,
      yBase: 1.24,
      tiltAmpY: 1.78,
      sideWaveAmp: 0.18,
      baseAngle: (i / 8) * Math.PI * 2 + Math.PI / 8,
      speed: -0.15,
      w: i % 2 === 0 ? 1.08 : 0.98,
      h: i % 2 === 0 ? 0.95 : 0.86,
      d: 0.80,
      channel: (i + 3) % 6,
      led: leds[(i + 2) % leds.length],
      lightCol: lightCols[(i + 1) % lightCols.length],
      withLight: i === 0 || i === 4,
      bobAmp: 0.10,
      tiltZ: (i % 2 === 0 ? 1 : -1) * 0.06,
    });
  }

  const vortexCaptureSlots = [0, 1, 3, 5, 6, 8, 10, 12];

  function computeOrbitPose(meta, t, burst = 0) {
    const theta = meta.baseAngle + t * meta.speed;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const rBoost = 1.0 + burst * 0.04;

    const x = cosT * meta.rx * rBoost;
    const z = meta.zCenter + sinT * meta.rz * rBoost;
    const rawY =
      meta.yBase +
      sinT * meta.tiltAmpY +
      Math.cos(theta * 2.0) * meta.sideWaveAmp +
      Math.sin(t * 1.1 + meta.phase) * meta.bobAmp;
    const minY = floorY + meta.halfH + 0.18;
    const y = Math.max(minY, rawY);
    return { x, y, z };
  }

  vortexSpecs.forEach((spec, idx) => {
    const capSlotIdx = vortexCaptureSlots.indexOf(idx);
    const hasCapture = capSlotIdx !== -1 && loadedCaptureTex.length > 0;
    const capTex = hasCapture ? loadedCaptureTex[capSlotIdx % loadedCaptureTex.length] : null;

    const tv = createCRTMonitor({
      width: spec.w,
      height: spec.h,
      depth: spec.d,
      channel: spec.channel,
      ledColor: spec.led,
      areaLightColor: spec.lightCol,
      areaLightIntensity: spec.withLight ? 2.6 : 0.0,
      withAreaLight: spec.withLight,
      imageTexture: capTex,
      sharedUniforms,
    });

    if (capTex) {
      tv.screenMat.uniforms.uHasImage.value = 1.0;
      if (capTex.image && capTex.image.height) {
        tv.screenMat.uniforms.uImageAspect.value = capTex.image.width / capTex.image.height;
      } else {
        const imgUrl = captureUrls[capSlotIdx % captureUrls.length];
        loader.load(imgUrl, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = 16;
          tv.screenMat.uniforms.uImageTex.value = tex;
          tv.screenMat.uniforms.uImageAspect.value =
            tex.image && tex.image.height ? tex.image.width / tex.image.height : 16 / 9;
          tv.screenMat.uniforms.uHasImage.value = 1.0;
        });
      }
    }

    // Compact dangling cable tail + metallic BNC plug beneath each CRT
    const tailLen = 0.62 + (idx % 3) * 0.20;
    const swayX = (idx % 2 === 0 ? 1 : -1) * 0.14;
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.12 * (idx % 2 === 0 ? 1 : -1), -spec.h * 0.44, -spec.d * 0.36),
      new THREE.Vector3(swayX * 0.5, -spec.h * 0.44 - tailLen * 0.42, -spec.d * 0.44),
      new THREE.Vector3(-swayX * 0.5, -spec.h * 0.44 - tailLen, -spec.d * 0.28),
    ]);
    const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.016, 7, false), cableMat);
    tailMesh.castShadow = true;
    tv.group.add(tailMesh);

    const plugTip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.020, 0.08, 8), connectorMat);
    plugTip.position.copy(tailCurve.getPoint(1));
    tv.group.add(plugTip);

    tv.orbitMeta = {
      ...spec,
      halfH: tv.halfHeight,
      phase: idx * 0.85,
    };

    const pose = computeOrbitPose(tv.orbitMeta, 0, 0);
    tv.group.position.set(pose.x, pose.y, pose.z);
    tv.group.lookAt(pose.x * 0.14, pose.y * 0.40 + 0.38, 11.5);
    tv.group.rotation.z += spec.tiltZ;

    group.add(tv.group);
    monitors.push(tv);
  });

  function update(t, burst = 0) {
    for (let i = 0; i < monitors.length; i++) {
      const tv = monitors[i];
      const m = tv.orbitMeta;
      const pose = computeOrbitPose(m, t, burst);

      tv.group.position.set(pose.x, pose.y, pose.z);
      tv.group.lookAt(pose.x * 0.14, pose.y * 0.40 + 0.38, 11.5);
      tv.group.rotation.z += m.tiltZ + Math.sin(t * 0.85 + m.phase) * 0.030;
    }

    gimbals[0].rotation.z = gimbals[0].userData.baseRot.z + t * (0.24 + burst * 0.30);
    gimbals[0].rotation.x = gimbals[0].userData.baseRot.x + Math.sin(t * 0.25) * 0.08;

    gimbals[1].rotation.z = gimbals[1].userData.baseRot.z - t * (0.18 + burst * 0.24);
    gimbals[1].rotation.y = gimbals[1].userData.baseRot.y + Math.cos(t * 0.28) * 0.10;
  }

  return { group, monitors, update };
}
