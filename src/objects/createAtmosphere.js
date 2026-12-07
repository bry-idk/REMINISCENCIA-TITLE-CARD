import * as THREE from 'three';

// =============================================================================
// REALISTIC DOMAIN-WARPED & DIRECTIONALLY SELF-SHADOWED VOLUMETRIC SMOKE SHADER
// =============================================================================

const SMOKE_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SMOKE_FS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  uniform float uTime;
  uniform float uBurst;
  uniform float uFogDensity;
  uniform float uFloorY;
  uniform float uLayerSeed;
  uniform float uOpacity;
  uniform float uIsHorizontal;
  uniform float uSpeed;
  uniform vec3 uPrimaryCol;
  uniform vec3 uSecondaryCol;
  uniform vec3 uHighlightCol;

  // Smooth 2D Simplex Noise (organic, zero grid-blockiness for fluid smoke)
  vec2 hash22(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
  }

  float gnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = dot(hash22(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
    float b = dot(hash22(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(hash22(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(hash22(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 0.5 + 0.5;
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 6; i++) {
      v += a * gnoise(p);
      p = rot * p * 2.04 + vec2(3.7, 8.1);
      a *= 0.50;
    }
    return v;
  }

  // Recursive 2-stage fluid domain-warping + wispy ridged curls (true billowing smoke!)
  float evalSmokeDensity(vec2 p, float t) {
    vec2 flow = vec2(t * 0.16, -t * 0.11);
    vec2 q = vec2(
      fbm(p + flow + vec2(uLayerSeed, uLayerSeed * 0.7)),
      fbm(p - flow * 0.75 + vec2(5.2 + uLayerSeed, 1.3))
    );
    vec2 r = vec2(
      fbm(p + 2.25 * q + vec2(1.7, 9.2) + t * vec2(0.10, -0.14)),
      fbm(p + 2.25 * q + vec2(8.3, 2.8) - t * vec2(0.08, 0.12))
    );
    float baseBillow = fbm(p + 1.95 * r);
    // Crisp curling smoke filaments / tendrils
    float ridge = 1.0 - abs(gnoise(p * 1.65 + 2.4 * r) * 2.0 - 1.0);
    float wisps = pow(clamp(ridge, 0.0, 1.0), 2.0);
    return clamp(baseBillow * 0.72 + wisps * 0.42 - 0.12, 0.0, 1.0);
  }

  void main() {
    float t = uTime * uSpeed;
    vec2 uv = vUv;
    vec2 p = uv * vec2(3.1, 2.2);

    float d = evalSmokeDensity(p, t);
    // Two-tap directional light sampling toward overhead spotlight -> photographic volumetric relief
    vec2 lightStep = uIsHorizontal > 0.5 ? vec2(-0.04, 0.05) : vec2(-0.035, 0.065);
    float dLight1 = evalSmokeDensity(p + lightStep, t);
    float dLight2 = evalSmokeDensity(p + lightStep * 2.4, t);
    float selfLit = clamp((d - (dLight1 * 0.65 + dLight2 * 0.35)) * 3.6 + 0.54, 0.0, 1.0);

    // Sculpt distinct wispy smoke plumes with clean empty pockets between tendrils
    float plume = smoothstep(0.26, 0.80, d);

    vec2 c = uv - 0.5;
    float radialFade;
    float floorFeather = 1.0;

    if (uIsHorizontal > 0.5) {
      float r = length(c * 2.0);
      radialFade = exp(-r * r * 2.2) * smoothstep(1.0, 0.25, r);
    } else {
      float edgeX = smoothstep(0.50, 0.12, abs(c.x));
      float edgeY = smoothstep(0.50, 0.14, abs(c.y));
      radialFade = edgeX * edgeY;
      // Strict zero-alpha feather above floor -> ZERO hard intersection cuts!
      floorFeather = smoothstep(uFloorY + 0.06, uFloorY + 1.45, vWorldPos.y);
    }

    float mask = plume * radialFade * floorFeather;
    if (mask < 0.004) discard;

    // Realistic volumetric smoke shading:
    // Dark smoky shadowed underbellies + illuminated cold-indigo/lavender/yellow rim crests!
    float beamScatter = exp(-pow((uv.x - 0.50 + (uv.y - 0.5) * 0.12) * 2.1, 2.0));
    float leftWarm = smoothstep(0.42, 0.06, uv.x) * smoothstep(0.65, 0.10, uv.y);

    vec3 shadowCol = mix(vec3(0.012, 0.012, 0.030), uPrimaryCol * 0.22, 0.45);
    vec3 litCol = mix(uPrimaryCol * 0.85, uHighlightCol * 1.18, 0.45 + 0.55 * beamScatter);
    litCol = mix(litCol, uSecondaryCol * 0.85, leftWarm * 0.34);

    // Forward-scattered thin wispy smoke edges glow brighter than dense thick cores
    float thinRim = smoothstep(0.75, 0.25, plume) * 0.45;
    vec3 smokeCol = mix(shadowCol, litCol, clamp(selfLit * 0.82 + thinRim + beamScatter * 0.25, 0.0, 1.0));
    smokeCol += uHighlightCol * pow(selfLit, 3.0) * beamScatter * 0.42;

    float alpha = clamp(mask * uOpacity * uFogDensity * (1.0 + uBurst * 0.22), 0.0, 0.72);
    gl_FragColor = vec4(smokeCol, alpha);
  }
`;

// Volumetric Overhead Spotlight God-Ray Cone Shader
const BEAM_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BEAM_FS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;

  uniform float uTime;
  uniform float uBurst;
  uniform float uFogDensity;
  uniform float uFloorY;
  uniform float uIntensity;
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

  void main() {
    float ndv = abs(dot(normalize(vNormalW), normalize(vViewDirW)));
    float softEdge = pow(ndv, 2.1);
    float verticalFade = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
    float floorFeather = smoothstep(uFloorY + 0.08, uFloorY + 1.65, vWorldPos.y);

    // Swirling smoke filaments illuminated inside the light beam
    float s1 = vnoise(vec2(vUv.x * 11.0 + uTime * 0.11, vUv.y * 5.0 - uTime * 0.16));
    float s2 = vnoise(vec2(vUv.x * 22.0 - uTime * 0.14, vUv.y * 9.0 - uTime * 0.08));
    float rays = 0.55 + 0.45 * sin(vUv.x * 36.0 + s1 * 3.5);
    float smokeInBeam = smoothstep(0.22, 0.85, s1 * 0.6 + s2 * 0.4);
    float flick = 0.94 + 0.06 * sin(uTime * 11.0);

    vec3 col = mix(uPrimaryCol, uHighlightCol, 0.52 + 0.30 * vUv.y);
    float alpha = softEdge * verticalFade * floorFeather * (0.35 + 0.65 * smokeInBeam) * rays * flick * uIntensity * uFogDensity * (1.0 + uBurst * 0.28);
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

// Drifting 3D Rising Smoke Puff Sprites (organic curling plumes rising around the CRTs & title!)
const PUFF_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PUFF_FS = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  uniform float uTime;
  uniform float uFogDensity;
  uniform float uFloorY;
  uniform float uSeed;
  uniform float uLife; // 0..1 continuous rising cycle
  uniform vec3 uPrimaryCol;
  uniform vec3 uHighlightCol;

  vec2 hash22(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
  }

  float gnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = dot(hash22(i), f);
    float b = dot(hash22(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
    float c = dot(hash22(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
    float d = dot(hash22(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 0.5 + 0.5;
  }

  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * gnoise(p);
      p = p * 2.05 + vec2(4.1, 7.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 c = vUv - 0.5;
    float r = length(c * 2.0);
    if (r > 1.0) discard;

    // Gently rotating swirling smoke puff texture
    float ang = uSeed * 6.28 + uTime * 0.12 * (mod(uSeed * 10.0, 2.0) > 1.0 ? 1.0 : -1.0);
    float ca = cos(ang), sa = sin(ang);
    vec2 rc = mat2(ca, -sa, sa, ca) * c;

    vec2 p = rc * 3.4 + vec2(uSeed * 7.3, -uTime * 0.16);
    vec2 q = vec2(fbm4(p), fbm4(p + vec2(3.2, 6.4)));
    float n = fbm4(p + q * 1.65);
    float nTop = fbm4(p + q * 1.65 + vec2(-0.08, 0.12));

    float puff = smoothstep(0.24, 0.82, n) * smoothstep(1.0, 0.12, r) * exp(-r * r * 1.3);
    float floorFeather = smoothstep(uFloorY + 0.05, uFloorY + 1.15, vWorldPos.y);
    float lifeFade = sin(uLife * 3.14159);

    float mask = puff * floorFeather * lifeFade;
    if (mask < 0.005) discard;

    // 3D volumetric directional rim-lighting (dark smoky base, bright illuminated upper curl!)
    float lit = clamp((n - nTop) * 3.2 + 0.55 + c.y * 0.45, 0.0, 1.0);
    vec3 darkBody = mix(vec3(0.014, 0.014, 0.032), uPrimaryCol * 0.25, 0.4);
    vec3 brightRim = mix(uPrimaryCol * 0.9, uHighlightCol * 1.25, 0.65);
    vec3 col = mix(darkBody, brightRim, lit);

    float alpha = clamp(mask * 0.30 * uFogDensity, 0.0, 0.55);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Cinematic Volumetric Smoke & Soundstage Atmosphere:
 * - Domain-warped, self-shadowed billowing smoke curtains (NormalBlending -> dark body + rim-lit curls!)
 * - Horizontal floor-hugging dry-ice smoke sheets gliding cleanly above the reflective floor
 * - 14 rising curling 3D smoke plumes drifting upward around the CRT towers & spotlight beams
 * - Dual volumetric spotlight god-ray cones + dark industrial trusses
 */
export function createAtmosphere(floorY, sharedUniforms) {
  const group = new THREE.Group();

  function makeSmokePlane({ w, h, pos, rotX = 0, seed, opacity, speed = 1.0, horizontal = false }) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: SMOKE_VS,
      fragmentShader: SMOKE_FS,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uBurst: sharedUniforms.uBurst,
        uFogDensity: sharedUniforms.uFogDensity,
        uFloorY: { value: floorY },
        uLayerSeed: { value: seed },
        uOpacity: { value: opacity },
        uSpeed: { value: speed },
        uIsHorizontal: { value: horizontal ? 1.0 : 0.0 },
        uPrimaryCol: sharedUniforms.uPrimaryCol,
        uSecondaryCol: sharedUniforms.uSecondaryCol,
        uHighlightCol: sharedUniforms.uHighlightCol,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    plane.position.set(pos[0], pos[1], pos[2]);
    plane.rotation.x = rotX;
    return plane;
  }

  // 1A. Horizontal Dry-Ice Floor Smoke Layers (hugging low at floor/cable level so they never slice across CRT screens!)
  group.add(makeSmokePlane({ w: 14.5, h: 12.0, pos: [0.0, floorY + 0.04, -0.7], rotX: -Math.PI * 0.5, seed: 1.7, opacity: 0.44, speed: 1.05, horizontal: true }));
  group.add(makeSmokePlane({ w: 16.0, h: 13.5, pos: [-0.4, floorY + 0.14, -1.2], rotX: -Math.PI * 0.5, seed: 6.3, opacity: 0.34, speed: 0.85, horizontal: true }));

  // 1B. Vertical Billowing Self-Shadowed Smoke Curtains (strictly feathered above floor -> zero cuts!)
  group.add(makeSmokePlane({ w: 18.0, h: 5.4, pos: [-0.4, floorY + 2.60, -1.95], seed: 15.2, opacity: 0.38, speed: 0.95, horizontal: false }));
  group.add(makeSmokePlane({ w: 20.0, h: 6.0, pos: [0.3, floorY + 2.90, -3.35], seed: 19.8, opacity: 0.42, speed: 0.78, horizontal: false }));
  group.add(makeSmokePlane({ w: 22.0, h: 6.8, pos: [0.0, floorY + 3.30, -4.95], seed: 24.5, opacity: 0.40, speed: 0.65, horizontal: false }));

  // 1C. 14 Rising Organic 3D Smoke Plumes drifting slowly around the scene
  const puffGeo = new THREE.PlaneGeometry(1, 1);
  const puffEntries = [];
  for (let i = 0; i < 14; i++) {
    const seed = (i * 0.371 + 0.13) % 1;
    const mat = new THREE.ShaderMaterial({
      vertexShader: PUFF_VS,
      fragmentShader: PUFF_FS,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uFogDensity: sharedUniforms.uFogDensity,
        uFloorY: { value: floorY },
        uSeed: { value: seed },
        uLife: { value: seed },
        uPrimaryCol: sharedUniforms.uPrimaryCol,
        uHighlightCol: sharedUniforms.uHighlightCol,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(puffGeo, mat);
    const baseX = ((((i * 1.73) % 1) - 0.5) * 6.8);
    const baseZ = -3.4 + (((i * 2.19) % 1) * 4.4);
    const baseScale = 2.6 + ((i * 0.61) % 1) * 2.4;
    const speed = 0.042 + ((i * 0.29) % 1) * 0.032;
    mesh.scale.set(baseScale, baseScale, 1);
    group.add(mesh);
    puffEntries.push({ mesh, mat, baseX, baseZ, baseScale, speed, offset: seed });
  }

  // 2. Dual Volumetric Spotlight God-Ray Cones cutting through the swirling smoke
  function makeBeam(topR, botR, h, intensity) {
    const geo = new THREE.CylinderGeometry(topR, botR, h, 32, 1, true);
    const mat = new THREE.ShaderMaterial({
      vertexShader: BEAM_VS,
      fragmentShader: BEAM_FS,
      uniforms: {
        uTime: sharedUniforms.uTime,
        uBurst: sharedUniforms.uBurst,
        uFogDensity: sharedUniforms.uFogDensity,
        uFloorY: { value: floorY },
        uIntensity: { value: intensity },
        uPrimaryCol: sharedUniforms.uPrimaryCol,
        uHighlightCol: sharedUniforms.uHighlightCol,
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    return new THREE.Mesh(geo, mat);
  }

  const mainBeam = makeBeam(0.62, 4.8, 8.8, 0.28);
  mainBeam.position.set(0.35, 3.1, -0.65);
  mainBeam.rotation.set(0.08, 0, 0.16);
  group.add(mainBeam);

  const rimBeam = makeBeam(0.48, 3.8, 8.2, 0.20);
  rimBeam.position.set(-1.6, 2.9, -1.8);
  rimBeam.rotation.set(0.05, 0, -0.26);
  group.add(rimBeam);

  // 3. Dark Industrial Soundstage Background Pillars & Lighting Truss
  const archMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090a15'),
    roughness: 0.46,
    metalness: 0.74,
    envMapIntensity: 1.45,
  });

  const colGeo = new THREE.BoxGeometry(0.38, 11.0, 0.38);
  for (const cx of [-6.4, -3.5, 3.5, 6.4]) {
    const colMesh = new THREE.Mesh(colGeo, archMat);
    colMesh.position.set(cx, floorY + 5.5, -5.2);
    group.add(colMesh);
  }

  const trussMain = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.14, 0.14), archMat);
  trussMain.position.set(0, 4.75, -2.6);
  group.add(trussMain);

  const trussSub = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.08, 0.08), archMat);
  trussSub.position.set(0, 4.45, -2.6);
  group.add(trussSub);

  const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.44), archMat);
  lampHousing.position.set(0.75, 5.35, -0.9);
  lampHousing.rotation.z = 0.16;
  group.add(lampHousing);

  const lampEmitMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.65, 0.78, 1.95),
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const lampEmit = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.28), lampEmitMat);
  lampEmit.rotation.x = Math.PI * 0.5;
  lampEmit.position.set(0.75, 5.28, -0.9);
  lampEmit.rotation.z = 0.16;
  group.add(lampEmit);

  // Update rising curling smoke puffs each frame
  function update(t) {
    for (const p of puffEntries) {
      const life = (p.offset + t * p.speed) % 1.0;
      p.mat.uniforms.uLife.value = life;
      // Gently rise from floor mist into the light beam while expanding and drifting laterally
      const y = floorY + 0.55 + life * 3.85;
      const x = p.baseX + Math.sin(t * 0.25 + p.offset * 12.0) * 0.75 + life * 0.65;
      const scale = p.baseScale * (0.75 + life * 0.65);
      p.mesh.position.set(x, y, p.baseZ);
      p.mesh.scale.set(scale, scale, 1);
    }
  }

  return { group, mainBeam, rimBeam, lampEmitMat, update };
}
