import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { createCRTMonitor, createStudioCables } from './objects/createCRTMonitor.js';
import { createCRTWall3x3 } from './objects/createCRTWall3x3.js';
import { createVortexScene } from './objects/createVortexScene.js';
import { createTitle3D } from './objects/createTitle3D.js';
import { createReflectiveFloor } from './objects/createReflectiveFloor.js';
import { createParticles } from './objects/createParticles.js';
import { createAtmosphere } from './objects/createAtmosphere.js';
import { createVHSBackdrop } from './shaders/vhsBackdrop.js';
import { VHSPostShader } from './shaders/vhsPostShader.js';
import { VHSAudioSynth } from './audio/vhsAudio.js';
import { getFontEntry, preloadAllFontFaces } from './fonts/fontCatalog.js';
import { renderOfflineVideo } from './export/offlineVideoRenderer.js';

// =============================================================================
// 0. AUTO-DISCOVER GAME SCREENSHOTS FROM "Capturas Juego/" VIA VITE GLOB
// =============================================================================

const captureModules = import.meta.glob(
  '/Capturas Juego/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}',
  { eager: true, query: '?url', import: 'default' }
);
const captureUrls = Object.values(captureModules);

// =============================================================================
// 1. RENDERER (SOFT SHADOWS), STAGE & HDR STUDIO ENVIRONMENT (PMREM)
// =============================================================================

RectAreaLightUniformsLib.init();
preloadAllFontFaces();

const stageFrame = document.getElementById('stage-frame');
const ratioBadge = document.getElementById('ratio-badge');
const canvas = document.getElementById('app-canvas');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#020209');
scene.fog = new THREE.FogExp2('#040415', 0.072);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 75);
camera.position.set(0, 0.35, 6.45);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.target.set(0, 0.14, -0.45);
controls.minDistance = 2.4;
controls.maxDistance = 16.5;
controls.maxPolarAngle = Math.PI * 0.51;
controls.enabled = false;

function buildColdStudioEnvMap() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#030310');
  const panelGeo = new THREE.PlaneGeometry(1, 1);

  const topStrip = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.65, 0.78, 2.6) })
  );
  topStrip.position.set(0, 6.5, 1.5);
  topStrip.rotation.x = Math.PI * 0.5;
  topStrip.scale.set(14, 3.8, 1);
  envScene.add(topStrip);

  const rightPanel = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.75, 0.30, 3.0) })
  );
  rightPanel.position.set(7.5, 1.5, 1.0);
  rightPanel.rotation.y = -Math.PI * 0.5;
  rightPanel.scale.set(9, 6, 1);
  envScene.add(rightPanel);

  const leftPanel = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.55, 1.60, 0.22) })
  );
  leftPanel.position.set(-7.5, -0.5, 2.2);
  leftPanel.rotation.y = Math.PI * 0.5;
  leftPanel.scale.set(7, 3.6, 1);
  envScene.add(leftPanel);

  const frontCatch = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.68, 1.25) })
  );
  frontCatch.position.set(0.8, 3.6, 8.5);
  frontCatch.rotation.y = Math.PI;
  frontCatch.scale.set(16, 4.8, 1);
  envScene.add(frontCatch);

  const wetFloorBounce = new THREE.Mesh(
    panelGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.25, 0.58) })
  );
  wetFloorBounce.position.set(0, -4.5, 0);
  wetFloorBounce.rotation.x = -Math.PI * 0.5;
  wetFloorBounce.scale.set(18, 14, 1);
  envScene.add(wetFloorBounce);

  const rt = pmrem.fromScene(envScene, 0.016);
  pmrem.dispose();
  return rt.texture;
}

scene.environment = buildColdStudioEnvMap();

// =============================================================================
// 2. 6 SUPER-CREATIVE BACKGROUND & ATMOSPHERE WORLDS
// =============================================================================

const WORLD_PRESETS = {
  nocturne: {
    envMode: 0,
    primary: new THREE.Color(0.20, 0.08, 0.68),
    secondary: new THREE.Color(0.95, 0.98, 0.14),
    highlight: new THREE.Color(0.42, 0.36, 1.00),
    fogColor: new THREE.Color('#040415'),
    fogExp: 0.080,
    fogDensity: 1.65,
    spotColor: new THREE.Color('#8296ff'),
    glitch: 0.55,
    chroma: 0.72,
    bloom: 0.58,
  },
  cyberstorm: {
    envMode: 1,
    primary: new THREE.Color(0.06, 0.34, 0.78),
    secondary: new THREE.Color(1.00, 0.16, 0.48),
    highlight: new THREE.Color(0.28, 0.92, 1.00),
    fogColor: new THREE.Color('#030916'),
    fogExp: 0.076,
    fogDensity: 1.48,
    spotColor: new THREE.Color('#64dcff'),
    glitch: 0.74,
    chroma: 0.88,
    bloom: 0.68,
  },
  retrowave: {
    envMode: 2,
    primary: new THREE.Color(0.56, 0.08, 0.64),
    secondary: new THREE.Color(1.00, 0.62, 0.12),
    highlight: new THREE.Color(1.00, 0.24, 0.68),
    fogColor: new THREE.Color('#12041c'),
    fogExp: 0.064,
    fogDensity: 1.25,
    spotColor: new THREE.Color('#ff72b8'),
    glitch: 0.50,
    chroma: 0.78,
    bloom: 0.66,
  },
  eclipse: {
    envMode: 3,
    primary: new THREE.Color(0.16, 0.12, 0.58),
    secondary: new THREE.Color(0.86, 0.94, 1.00),
    highlight: new THREE.Color(0.58, 0.72, 1.00),
    fogColor: new THREE.Color('#02030e'),
    fogExp: 0.068,
    fogDensity: 1.42,
    spotColor: new THREE.Color('#b6ccff'),
    glitch: 0.44,
    chroma: 0.62,
    bloom: 0.70,
  },
  toxic: {
    envMode: 4,
    primary: new THREE.Color(0.08, 0.48, 0.18),
    secondary: new THREE.Color(0.86, 1.00, 0.10),
    highlight: new THREE.Color(0.38, 0.96, 0.42),
    fogColor: new THREE.Color('#051007'),
    fogExp: 0.082,
    fogDensity: 1.65,
    spotColor: new THREE.Color('#a6ff62'),
    glitch: 0.68,
    chroma: 0.66,
    bloom: 0.64,
  },
  crimson: {
    envMode: 5,
    primary: new THREE.Color(0.58, 0.03, 0.10),
    secondary: new THREE.Color(1.00, 0.86, 0.76),
    highlight: new THREE.Color(1.00, 0.14, 0.22),
    fogColor: new THREE.Color('#130206'),
    fogExp: 0.080,
    fogDensity: 1.55,
    spotColor: new THREE.Color('#ff4858'),
    glitch: 0.92,
    chroma: 0.96,
    bloom: 0.68,
  },
};

const params = {
  sceneMode: 'studio',
  aspectMode: 'full',
  exportQuality: '1080p',
  renderDuration: 8,
  renderFps: 60,
  renderWithIntro: true,
  worldId: 'nocturne',
  fontId: 'arcade',
  titleStyle: 'vhs_phosphor',
  titleText: 'REMINISCENCIA',
  showCaptures: true,
  textScale: 1.00,
  textStretchX: 1.00,
  textStretchY: 1.00,
  textScatter: 0.00,
  shadowStrength: 0.95,
  fogDensity: WORLD_PRESETS.nocturne.fogDensity,
  glitch: WORLD_PRESETS.nocturne.glitch,
  chroma: WORLD_PRESETS.nocturne.chroma,
  titleChroma: 0.45,
  depth3d: 1.15,
  reflect: 1.05,
  bloom: WORLD_PRESETS.nocturne.bloom,
  lensFlare: 0.60,
  staticAmt: 0.58,
  paused: false,
  orbitMode: false,
};

const sharedUniforms = {
  uTime: { value: 2.5 },
  uGlitch: { value: params.glitch },
  uBurst: { value: 0.0 },
  uIntro: { value: 0.0 },
  uEnvMode: { value: 0.0 },
  uFogDensity: { value: params.fogDensity },
  uShowCaptures: { value: 1.0 },
  uReflect: { value: params.reflect },
  uTitleChroma: { value: params.titleChroma },
  uPrimaryCol: { value: WORLD_PRESETS.nocturne.primary.clone() },
  uSecondaryCol: { value: WORLD_PRESETS.nocturne.secondary.clone() },
  uHighlightCol: { value: WORLD_PRESETS.nocturne.highlight.clone() },
};

// =============================================================================
// 3. SHARED ENVIRONMENT + SCENE 1 (STUDIO 3D) + SCENE 2 (3x3 CRT WALL)
// =============================================================================

const FLOOR_Y = -1.24;

const backdrop = createVHSBackdrop(sharedUniforms);
scene.add(backdrop);

const atmosphere = createAtmosphere(FLOOR_Y, sharedUniforms);
scene.add(atmosphere.group);

const reflectiveFloor = createReflectiveFloor(FLOOR_Y, sharedUniforms);
scene.add(reflectiveFloor);

// Real-time soft shadow receiver layer resting seamlessly on the reflective obsidian floor
const shadowFloorMat = new THREE.ShadowMaterial({
  color: new THREE.Color('#000002'),
  opacity: params.shadowStrength,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
});
const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(46, 40), shadowFloorMat);
shadowFloor.rotation.x = -Math.PI * 0.5;
shadowFloor.position.set(0, FLOOR_Y + 0.006, -1.5);
shadowFloor.receiveShadow = true;
shadowFloor.renderOrder = 2;
scene.add(shadowFloor);

const particles = createParticles(sharedUniforms);
particles.updatePalette(
  sharedUniforms.uPrimaryCol.value,
  sharedUniforms.uSecondaryCol.value,
  sharedUniforms.uHighlightCol.value
);
scene.add(particles.group);

// --- SCENE 1: 3D STUDIO (14 CRT Monitors in Libre widescreen, 8-TV 2x4 Tower in 9:16!) ---
const studioSceneGroup = new THREE.Group();
scene.add(studioSceneGroup);

const studioCables = createStudioCables(FLOOR_Y);
studioSceneGroup.add(studioCables);

// Priority order of CRT monitors to receive all game screenshots from "Capturas Juego/"
const capturePrioritySlots = [0, 3, 6, 7, 5, 1, 4, 2, 8, 9, 10, 11, 12, 13];
const captureSlotMap = new Map();
capturePrioritySlots.forEach((tvIdx, capIdx) => {
  if (captureUrls.length > 0 && (capIdx < captureUrls.length || tvIdx >= 8)) {
    captureSlotMap.set(tvIdx, capIdx % captureUrls.length);
  }
});

const texLoader = new THREE.TextureLoader();

const studioCRTs = [];
const crtSpecs = [
  // Primary 8 TVs (active in BOTH Libre amphitheater and 9:16 2x4 editorial tower)
  { pos: [-2.85, 0, -1.05], rotY: 0.44, rotZ: 0, w: 1.36, h: 1.18, d: 0.96, channel: 0, ledColor: '#effa26', lightCol: '#c6cf22', lightInt: 3.4, withLight: true },
  { pos: [-2.92, 0, -1.16], rotY: 0.56, rotZ: -0.04, w: 1.10, h: 0.96, d: 0.84, channel: 1, ledColor: '#7692ff', lightCol: '#4a3dff', lightInt: 2.8, withLight: true, stackOn: 0 },
  { pos: [-4.15, 0, -0.35], rotY: 0.72, rotZ: 0, w: 1.14, h: 1.00, d: 0.88, channel: 4, ledColor: '#effa26', lightCol: '#b6c424', lightInt: 1.8, withLight: false },

  { pos: [2.88, 0, -1.00], rotY: -0.42, rotZ: 0, w: 1.38, h: 1.22, d: 0.98, channel: 2, ledColor: '#7a8eff', lightCol: '#4328e0', lightInt: 3.8, withLight: true },
  { pos: [2.95, 0, -1.12], rotY: -0.54, rotZ: 0.038, w: 1.08, h: 0.95, d: 0.82, channel: 3, ledColor: '#a0b4ff', lightCol: '#5b42ff', lightInt: 2.6, withLight: true, stackOn: 3 },
  { pos: [4.18, 0, -0.32], rotY: -0.70, rotZ: 0, w: 1.14, h: 1.02, d: 0.88, channel: 5, ledColor: '#7a8eff', lightCol: '#3c24d4', lightInt: 1.8, withLight: false },

  { pos: [-1.52, 0, -2.55], rotY: 0.22, rotZ: 0, w: 1.22, h: 1.06, d: 0.88, channel: 4, ledColor: '#effa26', lightCol: '#4b36d6', lightInt: 2.0, withLight: false },
  { pos: [1.50, 0, -2.62], rotY: -0.24, rotZ: 0, w: 1.26, h: 1.12, d: 0.90, channel: 1, ledColor: '#7a8eff', lightCol: '#3f28dc', lightInt: 2.0, withLight: false },

  // 6 Extra Broadcast Wing TVs for Libre / widescreen amphitheater (indices 8..13)
  { pos: [-4.12, 0, -0.46], rotY: 0.64, rotZ: 0.045, w: 0.96, h: 0.85, d: 0.74, channel: 2, ledColor: '#7a8eff', lightCol: '#4328e0', lightInt: 1.6, withLight: false, stackOn: 2, horizOnly: true },
  { pos: [4.15, 0, -0.42], rotY: -0.62, rotZ: -0.042, w: 0.98, h: 0.86, d: 0.74, channel: 0, ledColor: '#effa26', lightCol: '#c6cf22', lightInt: 1.6, withLight: false, stackOn: 5, horizOnly: true },
  { pos: [-5.15, 0, 0.74], rotY: 0.92, rotZ: 0, w: 1.20, h: 1.06, d: 0.88, channel: 5, ledColor: '#a0b4ff', lightCol: '#5b42ff', lightInt: 1.5, withLight: false, horizOnly: true },
  { pos: [-5.08, 0, 0.66], rotY: 0.82, rotZ: -0.052, w: 0.94, h: 0.82, d: 0.72, channel: 3, ledColor: '#effa26', lightCol: '#b6c424', lightInt: 1.4, withLight: false, stackOn: 10, horizOnly: true },
  { pos: [5.18, 0, 0.76], rotY: -0.90, rotZ: 0, w: 1.20, h: 1.06, d: 0.88, channel: 1, ledColor: '#effa26', lightCol: '#c6cf22', lightInt: 1.5, withLight: false, horizOnly: true },
  { pos: [5.10, 0, 0.68], rotY: -0.80, rotZ: 0.048, w: 0.94, h: 0.82, d: 0.72, channel: 4, ledColor: '#7a8eff', lightCol: '#4834ff', lightInt: 1.4, withLight: false, stackOn: 12, horizOnly: true },
];

for (let i = 0; i < crtSpecs.length; i++) {
  const spec = crtSpecs[i];
  const tv = createCRTMonitor({
    width: spec.w,
    height: spec.h,
    depth: spec.d,
    channel: spec.channel,
    ledColor: spec.ledColor,
    areaLightColor: spec.lightCol,
    areaLightIntensity: spec.lightInt,
    withAreaLight: spec.withLight,
    sharedUniforms,
  });

  // Load real game screenshot onto designated CRT screens!
  if (captureUrls.length > 0 && captureSlotMap.has(i)) {
    const capIdx = captureSlotMap.get(i) % captureUrls.length;
    const url = captureUrls[capIdx];
    texLoader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);
      tv.screenMat.uniforms.uImageTex.value = tex;
      tv.screenMat.uniforms.uImageAspect.value =
        tex.image && tex.image.height ? tex.image.width / tex.image.height : 16 / 9;
      tv.screenMat.uniforms.uHasImage.value = 1.0;
    });
  }

  let yPos = FLOOR_Y + tv.halfHeight;
  if (spec.stackOn !== undefined) {
    const baseTV = studioCRTs[spec.stackOn];
    yPos = baseTV.horizPos.y + baseTV.halfHeight + tv.halfHeight - 0.025;
  }

  tv.horizOnly = Boolean(spec.horizOnly);
  tv.horizPos = new THREE.Vector3(spec.pos[0], yPos, spec.pos[2]);
  tv.horizRot = new THREE.Euler(0, spec.rotY, spec.rotZ);
  tv.vertPos = new THREE.Vector3(spec.pos[0], yPos, spec.pos[2]);
  tv.vertRot = new THREE.Euler(0, spec.rotY, spec.rotZ);

  tv.group.position.copy(tv.horizPos);
  tv.group.rotation.copy(tv.horizRot);
  studioSceneGroup.add(tv.group);
  studioCRTs.push(tv);
}

const VERT_CRT_SCALE = 1.24; // 24% larger, bolder CRT tower in 9:16 Studio mode!

function computeVerticalRightStackPoses() {
  // Inner-right towering column (4 larger TVs stacked cleanly from floor!)
  const colA = [
    { idx: 0, x: 0.56, z: -0.66, rotY: -0.26, rotZ: 0.0 },
    { idx: 1, x: 0.65, z: -0.80, rotY: -0.36, rotZ: -0.028 },
    { idx: 6, x: 0.52, z: -0.96, rotY: -0.22, rotZ: 0.022 },
    { idx: 4, x: 0.62, z: -1.10, rotY: -0.34, rotZ: -0.032 },
  ];
  let curY = FLOOR_Y;
  for (const item of colA) {
    const tv = studioCRTs[item.idx];
    const scaledHalfH = tv.halfHeight * VERT_CRT_SCALE;
    const centerY = curY + scaledHalfH;
    tv.vertPos.set(item.x, centerY, item.z);
    tv.vertRot.set(0, item.rotY, item.rotZ);
    curY = centerY + scaledHalfH - 0.032;
  }

  // Outer-right towering column (4 larger TVs rising along the right edge!)
  const colB = [
    { idx: 3, x: 2.02, z: -0.32, rotY: -0.48, rotZ: 0.0 },
    { idx: 5, x: 2.08, z: -0.48, rotY: -0.56, rotZ: 0.026 },
    { idx: 7, x: 1.96, z: -0.66, rotY: -0.42, rotZ: -0.020 },
    { idx: 2, x: 2.04, z: -0.84, rotY: -0.52, rotZ: 0.032 },
  ];
  curY = FLOOR_Y;
  for (const item of colB) {
    const tv = studioCRTs[item.idx];
    const scaledHalfH = tv.halfHeight * VERT_CRT_SCALE;
    const centerY = curY + scaledHalfH;
    tv.vertPos.set(item.x, centerY, item.z);
    tv.vertRot.set(0, item.rotY, item.rotZ);
    curY = centerY + scaledHalfH - 0.032;
  }
}
computeVerticalRightStackPoses();

const title3D = createTitle3D(params.titleText, sharedUniforms);
title3D.setDepth(params.depth3d);
title3D.setStyle(params.titleStyle);
scene.add(title3D.group);

// --- SCENE 2: MONUMENTAL 3x3 CRT VIDEO WALL ---
const crtWall3x3 = createCRTWall3x3(FLOOR_Y, sharedUniforms);
crtWall3x3.group.visible = false;
scene.add(crtWall3x3.group);

// --- SCENE 3: ZERO-GRAVITY ORBITAL CRT VORTEX ---
const vortexScene = createVortexScene(FLOOR_Y, sharedUniforms, captureUrls, texLoader);
vortexScene.group.visible = false;
scene.add(vortexScene.group);

// =============================================================================
// 4. REALISTIC STUDIO PBR LIGHTING RIG
// =============================================================================

const hemiLight = new THREE.HemisphereLight('#2a3072', '#060510', 0.40);
scene.add(hemiLight);

// High-resolution overhead key DirectionalLight casting crisp soft shadows from 3D Title & CRTs
// directly onto the open reflective floor and CRT housings behind it
const shadowKeyLight = new THREE.DirectionalLight('#92a4ff', 2.25);
shadowKeyLight.position.set(1.35, 5.2, 2.55);
shadowKeyLight.target.position.set(0.0, 0.2, -0.6);
shadowKeyLight.castShadow = true;
shadowKeyLight.shadow.mapSize.set(4096, 4096);
shadowKeyLight.shadow.camera.left = -8.5;
shadowKeyLight.shadow.camera.right = 8.5;
shadowKeyLight.shadow.camera.top = 7.5;
shadowKeyLight.shadow.camera.bottom = -6.0;
shadowKeyLight.shadow.camera.near = 0.5;
shadowKeyLight.shadow.camera.far = 22.0;
shadowKeyLight.shadow.bias = -0.00025;
shadowKeyLight.shadow.normalBias = 0.014;
shadowKeyLight.shadow.radius = 2.0;
scene.add(shadowKeyLight);
scene.add(shadowKeyLight.target);

const keySpot = new THREE.SpotLight('#8296ff', 36.0, 26.0, Math.PI * 0.36, 0.82, 1.45);
keySpot.position.set(1.1, 6.4, 2.2);
keySpot.target.position.set(0.0, 0.1, -0.8);
keySpot.castShadow = true;
keySpot.shadow.mapSize.set(2048, 2048);
keySpot.shadow.bias = -0.0003;
keySpot.shadow.normalBias = 0.015;
keySpot.shadow.radius = 3.2;
scene.add(keySpot);
scene.add(keySpot.target);

const rightRim = new THREE.PointLight('#4324e0', 18.0, 16.0, 1.7);
rightRim.position.set(4.4, 2.2, 0.6);
scene.add(rightRim);

const leftYellowKicker = new THREE.PointLight('#e4f022', 6.4, 12.0, 1.9);
leftYellowKicker.position.set(-4.0, -0.35, 1.5);
scene.add(leftYellowKicker);

const titleBounce = new THREE.PointLight('#8ea4ff', 7.2, 11.0, 1.8);
titleBounce.position.set(0.0, 0.5, 1.45);
scene.add(titleBounce);

// =============================================================================
// 5. HDR MULTI-PASS POST-PROCESSING
// =============================================================================

const renderTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
  type: THREE.HalfFloatType,
  samples: Math.min(8, renderer.capabilities.maxSamples || 4),
});

const composer = new EffectComposer(renderer, renderTarget);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  params.bloom,
  0.54,
  0.66
);
composer.addPass(bloomPass);

const vhsPass = new ShaderPass(VHSPostShader);
composer.addPass(vhsPass);

// =============================================================================
// 6. ASPECT RATIO STAGE LAYOUT & CAMERA FRAMING
// =============================================================================

let currentStageW = window.innerWidth;
let currentStageH = window.innerHeight;

function isVerticalEditorial() {
  return params.sceneMode === 'studio' && params.aspectMode === '9:16';
}

function updateStageLayout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let w = vw;
  let h = vh;

  if (params.aspectMode === '16:9') {
    const pad = 28;
    const targetRatio = 16 / 9;
    w = Math.max(320, vw - pad);
    h = Math.round(w / targetRatio);
    if (h > vh - pad) {
      h = Math.max(200, vh - pad);
      w = Math.round(h * targetRatio);
    }
    stageFrame.classList.add('framed');
    ratioBadge.textContent = '16:9 PANORÁMICO';
    ratioBadge.classList.add('visible');
  } else if (params.aspectMode === '9:16') {
    const pad = 28;
    const targetRatio = 9 / 16;
    h = Math.max(240, vh - pad);
    w = Math.round(h * targetRatio);
    if (w > vw - pad) {
      w = Math.max(180, vw - pad);
      h = Math.round(w / targetRatio);
    }
    stageFrame.classList.add('framed');
    ratioBadge.textContent = '9:16 VERTICAL';
    ratioBadge.classList.add('visible');
  } else if (params.aspectMode === '3:4') {
    const pad = 28;
    const targetRatio = 3 / 4;
    h = Math.max(240, vh - pad);
    w = Math.round(h * targetRatio);
    if (w > vw - pad) {
      w = Math.max(180, vw - pad);
      h = Math.round(w / targetRatio);
    }
    stageFrame.classList.add('framed');
    ratioBadge.textContent = '3:4 RETRATO';
    ratioBadge.classList.add('visible');
  } else {
    stageFrame.classList.remove('framed');
    ratioBadge.classList.remove('visible');
  }

  stageFrame.style.width = `${w}px`;
  stageFrame.style.height = `${h}px`;
  currentStageW = w;
  currentStageH = h;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, true);

  if (renderJob.active || (recorderState.active && recorderState.mode === 'canvas')) {
    const recDim = getExportDimensions(params.exportQuality);
    applyBufferResolution(recDim.w, recDim.h);
  } else {
    applyBufferResolution(w * dpr, h * dpr, dpr);
  }

  title3D.setLayoutMode(isVerticalEditorial() ? 'vertical' : 'horizontal');
  updateExportResReadout();
}

function getExportDimensions(quality = params.exportQuality) {
  const baseShort = quality === '4k' ? 2160 : quality === '2k' ? 1440 : 1080;
  let w;
  let h;

  if (params.aspectMode === '16:9') {
    h = baseShort;
    w = Math.round((h * 16) / 9);
  } else if (params.aspectMode === '9:16') {
    w = baseShort;
    h = Math.round((w * 16) / 9);
  } else if (params.aspectMode === '3:4') {
    w = Math.round((baseShort * 4) / 3);
    h = Math.round((w * 4) / 3);
  } else {
    const aspect = currentStageW / Math.max(currentStageH, 1);
    if (aspect >= 1) {
      h = baseShort;
      w = Math.round(h * aspect);
    } else {
      w = baseShort;
      h = Math.round(w / aspect);
    }
  }
  // Ensure even dimensions for video encoders
  w = Math.max(2, w & ~1);
  h = Math.max(2, h & ~1);
  return { w, h };
}

function applyBufferResolution(bufW, bufH, particleRatio = null) {
  const ratio = particleRatio !== null ? particleRatio : bufH / Math.max(currentStageH, 1);
  renderer.setPixelRatio(1);
  renderer.setSize(bufW, bufH, false);
  composer.setSize(bufW, bufH);
  bloomPass.setSize(bufW, bufH);
  particles.setPixelRatio(ratio);
  vhsPass.uniforms.uResolution.value = [bufW, bufH];
}

function updateExportResReadout() {
  const readout = document.getElementById('val-export-res');
  if (!readout) return;
  const { w, h } = getExportDimensions(params.exportQuality);
  readout.textContent = `${w}×${h}`;
}

function getBaseCameraFraming() {
  const aspect = currentStageW / Math.max(currentStageH, 1);

  if (params.sceneMode === 'wall3x3') {
    // Center camera vertically at the midpoint (y=0.49) between floor (-1.24) & reflective ceiling (+2.22)
    // so BOTH bottom & top obsidian reflections are symmetrically framed!
    if (aspect < 0.65) return { z: 9.8, y: 0.49, targetY: 0.49, targetZ: -1.15 };
    if (aspect < 0.95) return { z: 7.7, y: 0.49, targetY: 0.49, targetZ: -1.15 };
    return { z: 5.85, y: 0.49, targetY: 0.49, targetZ: -1.15 };
  }

  if (params.sceneMode === 'vortex') {
    if (params.aspectMode === '9:16') {
      return { z: 12.2, y: 1.55, targetY: 1.15, targetZ: -1.15 };
    }
    if (aspect < 0.95) {
      return { z: 10.8, y: 0.85, targetY: 0.62, targetZ: -1.15 };
    }
    return { z: 9.15, y: 0.82, targetY: 0.62, targetZ: -1.15 };
  }

  if (params.aspectMode === '9:16') {
    return { z: 9.85, y: 1.38, targetY: 1.24, targetZ: -0.35 };
  }
  if (aspect < 0.95) {
    return { z: 8.85, y: 0.35, targetY: 0.12, targetZ: -0.45 };
  }
  return { z: 7.15, y: 0.32, targetY: 0.16, targetZ: -0.45 };
}

// =============================================================================
// 7. SLOW CINEMATIC TITLE CARD INTRO (~6.8 SECONDS)
// =============================================================================

let introElapsed = 0;
let introPlaying = true;
const INTRO_TOTAL = 6.8;

function playTitleCardIntro() {
  introElapsed = 0;
  introPlaying = true;
  sharedUniforms.uIntro.value = 0.0;
  vhsPass.uniforms.uIntroPower.value = 0.0;
  burstEnergy = 0.62;
  title3D.startIntro();
  audioSynth.triggerBurst();

  if (!params.orbitMode) {
    const base = getBaseCameraFraming();
    camera.position.set(0, base.y + 0.78, base.z + 4.4);
  }
}

// =============================================================================
// 8. INTERACTION, WORLDS, 9 TITLE STYLES, FLIP & CAPTURES WIRING
// =============================================================================

const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
let burstEnergy = 0.0;
let captureNextFrame = false;

const audioSynth = new VHSAudioSynth();

function triggerGlitchBurst(strength = 1.0) {
  burstEnergy = Math.min(1.6, burstEnergy + strength);
  if (params.sceneMode !== 'wall3x3') title3D.triggerImpulse(strength);
  audioSynth.triggerBurst();
}

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  pointer.tx = (e.clientX - rect.left) / Math.max(rect.width, 1);
  pointer.ty = 1.0 - (e.clientY - rect.top) / Math.max(rect.height, 1);
});

canvas.addEventListener('pointerdown', () => {
  if (!params.orbitMode) triggerGlitchBurst(1.0);
});

const hudDock = document.getElementById('hud-dock');
const controlPanel = document.getElementById('control-panel');
const btnPanel = document.getElementById('btn-panel');
const btnScene = document.getElementById('btn-scene');
const btnIntro = document.getElementById('btn-intro');
const btnBurst = document.getElementById('btn-burst');
const btnOrbit = document.getElementById('btn-orbit');
const btnAudio = document.getElementById('btn-audio');
const btnPause = document.getElementById('btn-pause');
const btnSnap = document.getElementById('btn-snap');
const btnRec = document.getElementById('btn-rec');
const btnRecPanel = document.getElementById('btn-rec-panel');
const btnRecScreen = document.getElementById('btn-rec-screen');
const btnRenderIntro = document.getElementById('btn-render-intro');
const renderSpecReadout = document.getElementById('val-render-spec');
const renderOverlay = document.getElementById('render-overlay');
const renderTitle = document.getElementById('render-title');
const renderMeta = document.getElementById('render-meta');
const renderBarFill = document.getElementById('render-bar-fill');
const renderStatus = document.getElementById('render-status');
const btnCancelRender = document.getElementById('btn-cancel-render');
const recPill = document.getElementById('rec-pill');
const recTimerEl = document.getElementById('rec-timer');
const btnFlip = document.getElementById('btn-flip');
const btnCaptures = document.getElementById('btn-captures');
const inpTitle = document.getElementById('inp-title');
const fpsReadout = document.getElementById('fps-readout');

const sceneBtns = document.querySelectorAll('[data-scene]');
const ratioBtns = document.querySelectorAll('[data-ratio]');
const qualityBtns = document.querySelectorAll('[data-quality]');
const durationBtns = document.querySelectorAll('[data-duration]');
const fpsBtns = document.querySelectorAll('[data-fps]');
const fontBtns = document.querySelectorAll('[data-font]');
const styleBtns = document.querySelectorAll('[data-style]');
const presetBtns = document.querySelectorAll('[data-preset]');

// =============================================================================
// 8B. OFFLINE PRE-RENDER VIDEO EXPORTER + LIVE SCREEN CAPTURE
// =============================================================================

const renderJob = {
  active: false,
  abortCtrl: null,
};

const recorderState = {
  active: false,
  mode: null, // 'screen'
  recorder: null,
  stream: null,
  chunks: [],
  startTime: 0,
  timerInterval: null,
  labelSize: '',
};

function updateRenderSpecReadout() {
  if (renderSpecReadout) {
    renderSpecReadout.textContent = `${params.renderDuration}s · ${params.renderFps} FPS`;
  }
}

function pickVideoMime() {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  if (typeof MediaRecorder === 'undefined') return '';
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

function updateRecordingUI() {
  const screenActive = recorderState.active;
  const busy = renderJob.active || screenActive;
  btnRec.classList.toggle('rec', renderJob.active);
  btnRec.textContent = renderJob.active ? 'Render...' : 'Renderizar';
  btnRecPanel.classList.toggle('rec', renderJob.active);
  btnRecPanel.textContent = renderJob.active ? 'Cancelar Render' : 'Renderizar Video';
  btnRecScreen.classList.toggle('rec', screenActive);
  btnRecScreen.textContent = screenActive ? 'Detener Pantalla' : 'Grabar Pantalla';
  recPill.classList.toggle('visible', busy && screenActive);
  renderOverlay.classList.toggle('visible', renderJob.active);
}

function formatRecClock(ms) {
  const sec = Math.floor(ms / 1000);
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function stopRecording() {
  if (!recorderState.active) return;
  if (recorderState.timerInterval) {
    clearInterval(recorderState.timerInterval);
    recorderState.timerInterval = null;
  }
  if (recorderState.recorder && recorderState.recorder.state !== 'inactive') {
    recorderState.recorder.stop();
  }
  if (recorderState.stream) {
    recorderState.stream.getTracks().forEach((tr) => tr.stop());
  }
  recorderState.active = false;
  recorderState.mode = null;
  updateRecordingUI();
  updateStageLayout();
}

function attachRecorderHandlers(mediaRecorder, mime, tag) {
  recorderState.chunks = [];
  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recorderState.chunks.push(e.data);
  };
  mediaRecorder.onstop = () => {
    const ext = mime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(recorderState.chunks, { type: mime || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reminiscencia-${tag}-${Date.now()}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    recorderState.chunks = [];
  };
}

function cancelOfflineRender() {
  if (renderJob.abortCtrl) {
    renderJob.abortCtrl.abort();
  }
}

async function startOfflineVideoRender() {
  if (renderJob.active) {
    cancelOfflineRender();
    return;
  }
  if (recorderState.active) stopRecording();

  const { w, h } = getExportDimensions(params.exportQuality);
  const fps = params.renderFps;
  const durationSec = params.renderDuration;
  const bps = params.exportQuality === '4k' ? 35_000_000 : params.exportQuality === '2k' ? 24_000_000 : 18_000_000;

  const reflRT = reflectiveFloor.getRenderTarget();
  const prevReflW = reflRT.width;
  const prevReflH = reflRT.height;

  renderJob.active = true;
  renderJob.abortCtrl = new AbortController();
  renderTitle.textContent = 'RENDERIZANDO VIDEO';
  renderMeta.textContent = `${w}×${h} · ${fps} FPS · ${durationSec}s`;
  renderBarFill.style.width = '0%';
  renderStatus.textContent = 'Inicializando codificador...';
  updateRecordingUI();

  try {
    if (params.renderWithIntro) {
      playTitleCardIntro();
    }

    reflRT.setSize(Math.min(w, 2560), Math.min(h, 2560));
    applyBufferResolution(w, h);

    const result = await renderOfflineVideo({
      canvas,
      width: w,
      height: h,
      fps,
      durationSec,
      bitrate: bps,
      stepFrame: (dt) => stepSimulation(dt, true),
      renderFrame: () => composer.render(),
      onProgress: ({ frame, totalFrames, percent, elapsedSec, ext, phase }) => {
        renderBarFill.style.width = `${percent.toFixed(1)}%`;
        if (phase === 'muxing') {
          renderTitle.textContent = `EXPORTANDO .${ext.toUpperCase()}`;
          renderStatus.textContent = `Empaquetando ${totalFrames} cuadros...`;
        } else {
          renderTitle.textContent = 'RENDERIZANDO VIDEO';
          renderStatus.textContent = `Cuadro ${frame} / ${totalFrames} (${Math.round(percent)}%) · ${elapsedSec.toFixed(1)}s`;
        }
      },
      signal: renderJob.abortCtrl.signal,
    });

    const ratioTag = params.aspectMode.replace(':', 'x');
    const url = URL.createObjectURL(result.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reminiscencia-${params.sceneMode}-${ratioTag}-${w}x${h}-${fps}fps-${Date.now()}.${result.ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) {
    if (!err || err.name !== 'AbortError') {
      console.error('Error al renderizar video:', err);
      alert(err?.message || 'Error al pre-renderizar el video offline.');
    }
  } finally {
    renderJob.active = false;
    renderJob.abortCtrl = null;
    reflRT.setSize(prevReflW, prevReflH);
    updateRecordingUI();
    updateStageLayout();
    lastNow = performance.now();
  }
}

async function startScreenRecording() {
  if (recorderState.active) {
    stopRecording();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    alert('Tu navegador no permite capturar pantalla (getDisplayMedia).');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 60 }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: true,
    });
    const mime = pickVideoMime();
    const opts = mime ? { mimeType: mime, videoBitsPerSecond: 18_000_000 } : { videoBitsPerSecond: 18_000_000 };
    const mr = new MediaRecorder(stream, opts);
    attachRecorderHandlers(mr, mime, `pantalla-${params.worldId}`);

    // Automatically stop if user clicks the browser's "Stop sharing" banner
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.onended = () => {
        if (recorderState.active) stopRecording();
      };
    }

    recorderState.active = true;
    recorderState.mode = 'screen';
    recorderState.recorder = mr;
    recorderState.stream = stream;
    recorderState.startTime = performance.now();
    recorderState.labelSize = 'PANTALLA';

    recTimerEl.textContent = 'REC 00:00 · PANTALLA';
    recorderState.timerInterval = setInterval(() => {
      recTimerEl.textContent = `REC ${formatRecClock(performance.now() - recorderState.startTime)} · PANTALLA`;
    }, 250);

    mr.start(250);
    updateRecordingUI();
  } catch (err) {
    console.info('Captura de pantalla cancelada:', err);
  }
}

const SCENE_CYCLE = ['studio', 'wall3x3', 'vortex'];
const SCENE_BTN_LABELS = {
  studio: 'Escena: Estudio',
  wall3x3: 'Escena: Muro 3×3',
  vortex: 'Escena: Vórtice',
};

function setSceneMode(mode) {
  if (!SCENE_CYCLE.includes(mode)) return;
  params.sceneMode = mode;

  studioSceneGroup.visible = mode === 'studio';
  crtWall3x3.group.visible = mode === 'wall3x3';
  vortexScene.group.visible = mode === 'vortex';
  title3D.group.visible = mode !== 'wall3x3';

  sceneBtns.forEach((b) => b.classList.toggle('active', b.dataset.scene === mode));
  btnScene.textContent = SCENE_BTN_LABELS[mode];
  btnScene.classList.toggle('lit', mode !== 'studio');

  title3D.setLayoutMode(isVerticalEditorial() ? 'vertical' : 'horizontal');

  const framing = getBaseCameraFraming();
  controls.target.set(0, framing.targetY, framing.targetZ);
  if (params.orbitMode) camera.position.set(0, framing.y, framing.z);
  playTitleCardIntro();
}

function setAspectMode(ratio) {
  params.aspectMode = ratio;
  ratioBtns.forEach((b) => b.classList.toggle('active', b.dataset.ratio === ratio));
  updateStageLayout();
  if (params.orbitMode) {
    const f = getBaseCameraFraming();
    camera.position.set(0, f.y, f.z);
    controls.target.set(0, f.targetY, f.targetZ);
  }
}

async function setFont(fontId) {
  const entry = getFontEntry(fontId);
  params.fontId = entry.id;
  fontBtns.forEach((b) => b.classList.toggle('active', b.dataset.font === entry.id));

  const curLower = (inpTitle.value || '').trim().toLowerCase();
  if (curLower === 'reminiscencia' || curLower === '') {
    params.titleText = entry.defaultText;
    inpTitle.value = entry.defaultText;
  }

  await Promise.all([
    title3D.rebuild(params.titleText, params.fontId),
    crtWall3x3.updateWallTitle(params.titleText, params.fontId, getTypoOpts()),
  ]);
  triggerGlitchBurst(0.75);
}

function setTitleStyle(styleId) {
  params.titleStyle = styleId;
  styleBtns.forEach((b) => b.classList.toggle('active', b.dataset.style === styleId));
  title3D.setStyle(styleId);
  triggerGlitchBurst(0.65);
}

function setWorldPreset(worldId) {
  const p = WORLD_PRESETS[worldId];
  if (!p) return;
  params.worldId = worldId;
  presetBtns.forEach((b) => b.classList.toggle('active', b.dataset.preset === worldId));

  sharedUniforms.uEnvMode.value = p.envMode;
  sharedUniforms.uPrimaryCol.value.copy(p.primary);
  sharedUniforms.uSecondaryCol.value.copy(p.secondary);
  sharedUniforms.uHighlightCol.value.copy(p.highlight);

  scene.fog.color.copy(p.fogColor);
  scene.fog.density = p.fogExp;
  scene.background.copy(p.fogColor).multiplyScalar(0.5);

  title3D.setPalette(p.primary, p.secondary, p.highlight);
  particles.updatePalette(p.primary, p.secondary, p.highlight);

  rightRim.color.copy(p.primary);
  leftYellowKicker.color.copy(p.secondary);
  keySpot.color.copy(p.spotColor);
  shadowKeyLight.color.copy(p.spotColor);
  hemiLight.color.copy(p.highlight).multiplyScalar(0.65);
  atmosphere.lampEmitMat.color.copy(p.spotColor).multiplyScalar(1.9);

  params.fogDensity = p.fogDensity;
  params.glitch = p.glitch;
  params.chroma = p.chroma;
  params.bloom = p.bloom;
  syncSliders();
  applyParams();
  triggerGlitchBurst(0.95);
}

function togglePanel() {
  const open = controlPanel.classList.toggle('open');
  hudDock.classList.toggle('active', open);
  btnPanel.classList.toggle('lit', open);
}

function toggleOrbit() {
  params.orbitMode = !params.orbitMode;
  controls.enabled = params.orbitMode;
  btnOrbit.classList.toggle('lit', params.orbitMode);
  canvas.classList.toggle('orbit-mode', params.orbitMode);
  const f = getBaseCameraFraming();
  controls.target.set(0, f.targetY, f.targetZ);
}

btnPanel.addEventListener('click', togglePanel);
btnScene.addEventListener('click', () => {
  const next = SCENE_CYCLE[(SCENE_CYCLE.indexOf(params.sceneMode) + 1) % SCENE_CYCLE.length];
  setSceneMode(next);
});
btnIntro.addEventListener('click', () => playTitleCardIntro());
btnBurst.addEventListener('click', () => triggerGlitchBurst(1.15));
btnOrbit.addEventListener('click', toggleOrbit);
btnAudio.addEventListener('click', () => {
  const on = audioSynth.toggle();
  btnAudio.textContent = on ? 'Audio: On' : 'Audio: Off';
  btnAudio.classList.toggle('lit', on);
});
btnPause.addEventListener('click', () => {
  params.paused = !params.paused;
  btnPause.textContent = params.paused ? 'Reanudar' : 'Pausar';
  btnPause.classList.toggle('lit', params.paused);
});
btnSnap.addEventListener('click', () => {
  captureNextFrame = true;
});
btnRec.addEventListener('click', () => {
  if (recorderState.active) stopRecording();
  else startOfflineVideoRender();
});
btnRecPanel.addEventListener('click', () => startOfflineVideoRender());
btnRecScreen.addEventListener('click', () => startScreenRecording());
btnCancelRender.addEventListener('click', () => cancelOfflineRender());
btnRenderIntro.addEventListener('click', () => {
  params.renderWithIntro = !params.renderWithIntro;
  btnRenderIntro.textContent = params.renderWithIntro ? 'Intro: On' : 'Intro: Off';
  btnRenderIntro.classList.toggle('active', params.renderWithIntro);
});
btnFlip.addEventListener('click', () => {
  title3D.flipOrientation();
  triggerGlitchBurst(0.5);
});
btnCaptures.addEventListener('click', () => {
  params.showCaptures = !params.showCaptures;
  sharedUniforms.uShowCaptures.value = params.showCaptures ? 1.0 : 0.0;
  btnCaptures.textContent = params.showCaptures ? 'Capturas CRT: On' : 'Capturas CRT: Off';
  btnCaptures.classList.toggle('active', params.showCaptures);
  triggerGlitchBurst(0.45);
});

sceneBtns.forEach((b) => b.addEventListener('click', () => setSceneMode(b.dataset.scene)));
ratioBtns.forEach((b) => b.addEventListener('click', () => setAspectMode(b.dataset.ratio)));
qualityBtns.forEach((b) =>
  b.addEventListener('click', () => {
    params.exportQuality = b.dataset.quality;
    qualityBtns.forEach((btn) => btn.classList.toggle('active', btn === b));
    updateExportResReadout();
    if (recorderState.active && recorderState.mode === 'canvas') {
      const { w, h } = getExportDimensions(params.exportQuality);
      applyBufferResolution(w, h);
      recorderState.labelSize = `${w}×${h}`;
    }
  })
);
durationBtns.forEach((b) =>
  b.addEventListener('click', () => {
    params.renderDuration = parseInt(b.dataset.duration, 10) || 8;
    durationBtns.forEach((btn) => btn.classList.toggle('active', btn === b));
    updateRenderSpecReadout();
  })
);
fpsBtns.forEach((b) =>
  b.addEventListener('click', () => {
    params.renderFps = parseInt(b.dataset.fps, 10) || 60;
    fpsBtns.forEach((btn) => btn.classList.toggle('active', btn === b));
    updateRenderSpecReadout();
  })
);
fontBtns.forEach((b) => b.addEventListener('click', () => setFont(b.dataset.font)));
styleBtns.forEach((b) => b.addEventListener('click', () => setTitleStyle(b.dataset.style)));
presetBtns.forEach((b) => b.addEventListener('click', () => setWorldPreset(b.dataset.preset)));

window.addEventListener('keydown', (e) => {
  if (document.activeElement === inpTitle) return;
  if (e.code === 'Space') {
    e.preventDefault();
    triggerGlitchBurst(1.15);
  } else if (e.key === 'h' || e.key === 'H') {
    togglePanel();
  } else if (e.key === 'o' || e.key === 'O') {
    toggleOrbit();
  } else if (e.key === 'm' || e.key === 'M') {
    const next = SCENE_CYCLE[(SCENE_CYCLE.indexOf(params.sceneMode) + 1) % SCENE_CYCLE.length];
    setSceneMode(next);
  } else if (e.key === 'r' || e.key === 'R') {
    playTitleCardIntro();
  } else if (e.key === 'f' || e.key === 'F') {
    title3D.flipOrientation();
    triggerGlitchBurst(0.5);
  } else if (e.key === 'v' || e.key === 'V') {
    startOfflineVideoRender();
  } else if (e.key === 'Escape' && renderJob.active) {
    cancelOfflineRender();
  }
});

inpTitle.addEventListener('input', () => {
  params.titleText = inpTitle.value || 'REMINISCENCIA';
  title3D.rebuild(params.titleText, params.fontId);
  crtWall3x3.updateWallTitle(params.titleText, params.fontId, getTypoOpts());
  triggerGlitchBurst(0.55);
});

function getTypoOpts() {
  return {
    scale: params.textScale,
    stretchX: params.textStretchX,
    stretchY: params.textStretchY,
    scatter: params.textScatter,
  };
}

const sliderMap = [
  ['rng-text-scale', 'val-text-scale', 'textScale'],
  ['rng-text-width', 'val-text-width', 'textStretchX'],
  ['rng-text-height', 'val-text-height', 'textStretchY'],
  ['rng-text-scatter', 'val-text-scatter', 'textScatter'],
  ['rng-fog', 'val-fog', 'fogDensity'],
  ['rng-glitch', 'val-glitch', 'glitch'],
  ['rng-chroma', 'val-chroma', 'chroma'],
  ['rng-title-chroma', 'val-title-chroma', 'titleChroma'],
  ['rng-depth3d', 'val-depth3d', 'depth3d'],
  ['rng-shadow', 'val-shadow', 'shadowStrength'],
  ['rng-reflect', 'val-reflect', 'reflect'],
  ['rng-bloom', 'val-bloom', 'bloom'],
  ['rng-flare', 'val-flare', 'lensFlare'],
  ['rng-static', 'val-static', 'staticAmt'],
];

let wallUpdateTimer = null;
function applyParams(syncWall = false) {
  sharedUniforms.uFogDensity.value = params.fogDensity;
  sharedUniforms.uGlitch.value = params.glitch;
  sharedUniforms.uReflect.value = params.reflect;
  sharedUniforms.uTitleChroma.value = params.titleChroma;
  const world = WORLD_PRESETS[params.worldId] || WORLD_PRESETS.nocturne;
  scene.fog.density = world.fogExp * (0.45 + params.fogDensity * 0.42);

  title3D.setDepth(params.depth3d);
  title3D.setTypographyParams(getTypoOpts());
  shadowFloorMat.opacity = params.shadowStrength;
  shadowKeyLight.castShadow = params.shadowStrength > 0.01;
  keySpot.castShadow = params.shadowStrength > 0.01;
  bloomPass.strength = params.bloom;
  vhsPass.uniforms.uChroma.value = params.chroma;
  vhsPass.uniforms.uLensFlare.value = params.lensFlare;
  vhsPass.uniforms.uStatic.value = params.staticAmt;
  vhsPass.uniforms.uGlitch.value = params.glitch;

  if (syncWall && params.sceneMode === 'wall3x3') {
    clearTimeout(wallUpdateTimer);
    wallUpdateTimer = setTimeout(() => {
      crtWall3x3.updateWallTitle(params.titleText, params.fontId, getTypoOpts());
    }, 32);
  }
}

function syncSliders() {
  for (const [rId, vId, key] of sliderMap) {
    document.getElementById(rId).value = params[key];
    document.getElementById(vId).textContent = Number(params[key]).toFixed(2);
  }
}

for (const [rId, vId, key] of sliderMap) {
  const el = document.getElementById(rId);
  const vEl = document.getElementById(vId);
  el.addEventListener('input', () => {
    params[key] = parseFloat(el.value);
    vEl.textContent = params[key].toFixed(2);
    const isTypo = key.startsWith('text');
    applyParams(isTypo);
  });
}

window.addEventListener('resize', updateStageLayout);

// =============================================================================
// 9. CINEMATIC REAL-TIME RENDER LOOP
// =============================================================================

let simTime = 2.5;
let lastNow = performance.now();
let fpsFrames = 0;
let fpsAccum = 0;

applyParams();
updateStageLayout();
playTitleCardIntro();

const dynPrimary = new THREE.Color();
const dynSecondary = new THREE.Color();
const dynHighlight = new THREE.Color();
const dynFogCol = new THREE.Color();
const dynAreaCol = new THREE.Color();
const titleProjVec = new THREE.Vector3();

function stepSimulation(dt, forceAdvance = false) {
  if (!params.paused || forceAdvance) {
    simTime += dt;
    if (introPlaying) {
      introElapsed += dt;
      vhsPass.uniforms.uIntroPower.value = Math.min(1.0, introElapsed / 1.35);
      sharedUniforms.uIntro.value = Math.max(0.0, Math.min(1.6, (introElapsed - 0.75) / 2.65));

      if (introElapsed > 4.6 && introElapsed - dt <= 4.6) {
        burstEnergy = Math.max(burstEnergy, 0.36);
      }

      if (introElapsed >= INTRO_TOTAL) {
        introPlaying = false;
        vhsPass.uniforms.uIntroPower.value = 1.0;
        sharedUniforms.uIntro.value = 1.6;
      }
    }
  }

  pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 5.2);
  pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 5.2);
  burstEnergy = Math.max(0.0, burstEnergy - dt * 1.6);

  sharedUniforms.uTime.value = simTime;
  sharedUniforms.uBurst.value = burstEnergy;
  vhsPass.uniforms.uTime.value = simTime;
  vhsPass.uniforms.uBurst.value = burstEnergy;
  bloomPass.strength = params.bloom + burstEnergy * 0.30;

  const introLightRamp = introPlaying ? Math.min(1.0, introElapsed / 2.4) : 1.0;
  const world = WORLD_PRESETS[params.worldId] || WORLD_PRESETS.nocturne;
  // Subtle storm lightning flash pulse on overhead spotlight in Cyber Storm mode!
  const stormFlash = params.worldId === 'cyberstorm'
    ? Math.pow(Math.max(0, 1 - ((simTime * 0.65) % 1) * 5.2), 3) * 28.0
    : 0.0;

  if (params.sceneMode === 'studio') {
    const wA = 0.5 + 0.5 * Math.sin(simTime * 0.55);
    const wB = 0.5 + 0.5 * Math.sin(simTime * 0.37 + 2.1);
    const wC = 0.5 + 0.5 * Math.cos(simTime * 0.72 + 4.3);
    const bMix = Math.min(0.42, burstEnergy * 0.32);

    dynPrimary.copy(world.primary).lerp(world.highlight, 0.28 * wA + bMix * 0.30);
    dynHighlight.copy(world.highlight).lerp(world.secondary, 0.24 * wB + bMix * 0.22);
    dynSecondary.copy(world.secondary).lerp(world.highlight, 0.18 * wC);

    sharedUniforms.uPrimaryCol.value.copy(dynPrimary);
    sharedUniforms.uHighlightCol.value.copy(dynHighlight);
    sharedUniforms.uSecondaryCol.value.copy(dynSecondary);

    rightRim.color.copy(world.primary).lerp(world.highlight, 0.58 * wA);
    rightRim.intensity = (14.5 + 9.5 * wA + burstEnergy * 8.0) * introLightRamp;
    rightRim.position.set(4.4 + Math.sin(simTime * 0.42) * 0.8, 2.1 + Math.cos(simTime * 0.35) * 0.5, 0.6);

    leftYellowKicker.color.copy(world.secondary).lerp(world.highlight, 0.38 * wB);
    leftYellowKicker.intensity = (5.8 + 4.8 * (1.0 - wA * 0.65) + burstEnergy * 5.0) * introLightRamp;
    leftYellowKicker.position.set(-4.0 + Math.cos(simTime * 0.38) * 0.7, -0.25 + Math.sin(simTime * 0.46) * 0.35, 1.5);

    keySpot.color.copy(world.spotColor).lerp(world.highlight, 0.34 * wC);
    shadowKeyLight.color.copy(world.spotColor).lerp(world.highlight, 0.26 * wC);
    titleBounce.color.copy(world.highlight).lerp(world.secondary, 0.36 * wB);
    atmosphere.lampEmitMat.color.copy(keySpot.color).multiplyScalar(1.9);

    dynFogCol.copy(world.fogColor).lerp(dynPrimary, 0.08 * wA + bMix * 0.05);
    scene.fog.color.copy(dynFogCol);
    scene.background.copy(dynFogCol).multiplyScalar(0.5);
  } else {
    sharedUniforms.uPrimaryCol.value.copy(world.primary);
    sharedUniforms.uSecondaryCol.value.copy(world.secondary);
    sharedUniforms.uHighlightCol.value.copy(world.highlight);
    rightRim.color.copy(world.primary);
    rightRim.intensity = 18.0 * introLightRamp;
    rightRim.position.set(4.4, 2.2, 0.6);
    leftYellowKicker.color.copy(world.secondary);
    leftYellowKicker.intensity = 6.4 * introLightRamp;
    leftYellowKicker.position.set(-4.0, -0.35, 1.5);
    keySpot.color.copy(world.spotColor);
    shadowKeyLight.color.copy(world.spotColor);
    titleBounce.color.set('#8ea4ff');
    atmosphere.lampEmitMat.color.copy(world.spotColor).multiplyScalar(1.9);
    scene.fog.color.copy(world.fogColor);
    scene.background.copy(world.fogColor).multiplyScalar(0.5);
  }

  keySpot.intensity = (38.0 + stormFlash) * introLightRamp * (0.95 + 0.05 * Math.sin(simTime * 11.0));

  const vertEd = isVerticalEditorial();
  const bounceTargetX = vertEd ? -0.85 : 0.0;
  const bounceTargetY = vertEd ? 1.05 : 0.50;
  titleBounce.position.x += (bounceTargetX - titleBounce.position.x) * Math.min(1, dt * 5.0);
  titleBounce.position.y += (bounceTargetY - titleBounce.position.y) * Math.min(1, dt * 5.0);
  titleBounce.intensity = (6.8 + Math.sin(simTime * 19.0) * 0.45 + burstEnergy * 3.2) * introLightRamp;

  const tvLerp = Math.min(1, dt * 6.0);
  for (let i = 0; i < studioCRTs.length; i++) {
    const tv = studioCRTs[i];
    if (tv.horizOnly) {
      const targetScale = vertEd ? 0.0 : 1.0;
      const sNext = tv.group.scale.x + (targetScale - tv.group.scale.x) * tvLerp;
      tv.group.scale.setScalar(sNext);
      tv.group.visible = sNext > 0.025;
      continue;
    }
    tv.group.visible = true;
    const tp = vertEd ? tv.vertPos : tv.horizPos;
    const tr = vertEd ? tv.vertRot : tv.horizRot;
    tv.group.position.lerp(tp, tvLerp);
    tv.group.rotation.y += (tr.y - tv.group.rotation.y) * tvLerp;
    tv.group.rotation.z += (tr.z - tv.group.rotation.z) * tvLerp;
    const sNext = tv.group.scale.x + ((vertEd ? VERT_CRT_SCALE : 1.0) - tv.group.scale.x) * tvLerp;
    tv.group.scale.setScalar(sNext);
  }

  const cableTargetX = vertEd ? 0.95 : 0.0;
  studioCables.position.x += (cableTargetX - studioCables.position.x) * tvLerp;

  const activeMonitors =
    params.sceneMode === 'studio'
      ? studioCRTs
      : params.sceneMode === 'wall3x3'
        ? crtWall3x3.monitors
        : vortexScene.monitors;
  activeMonitors.forEach((tv, i) => {
    if (tv.areaLight) {
      tv.areaLight.intensity =
        (i === 0 || i === 3 || i === 4 ? 3.6 : 2.6) *
        introLightRamp *
        (0.92 + 0.08 * Math.sin(simTime * 29.0 + i * 2.3) + burstEnergy * 0.25);
      if (params.sceneMode === 'studio') {
        const mixT = 0.5 + 0.5 * Math.sin(simTime * 0.62 + i * 1.35);
        const targetCol = i % 2 === 0 ? world.secondary : world.primary;
        dynAreaCol.copy(targetCol).lerp(world.highlight, mixT * 0.68);
        tv.areaLight.color.copy(dynAreaCol);
      }
    }
  });

  if (params.sceneMode === 'vortex') {
    vortexScene.update(simTime, burstEnergy);
  }
  if (params.sceneMode !== 'wall3x3') {
    title3D.update(simTime, dt, params.glitch, burstEnergy, pointer);
  }
  atmosphere.update(simTime);
  particles.update(simTime, burstEnergy);

  if (params.orbitMode) {
    controls.update();
  } else {
    const base = getBaseCameraFraming();
    const dollyP = introPlaying ? Math.min(1.0, introElapsed / 5.6) : 1.0;
    const introDolly = Math.pow(1.0 - dollyP, 3.4) * 4.4;
    const introLiftY = Math.pow(1.0 - dollyP, 2.8) * 0.72;

    const parallaxX = vertEd ? 0.65 : (params.sceneMode === 'wall3x3' ? 0.95 : 1.35);
    const shakeX = Math.sin(simTime * 58.0) * 0.040 * burstEnergy;
    const shakeY = Math.cos(simTime * 64.0) * 0.026 * burstEnergy;

    const targetCamX = (pointer.x - 0.5) * parallaxX + Math.sin(simTime * 0.28) * 0.22 + shakeX;
    const targetCamY = base.y + introLiftY + (pointer.y - 0.5) * 0.42 + Math.cos(simTime * 0.38) * 0.06 + shakeY;
    const targetCamZ = base.z + introDolly - burstEnergy * 0.16;

    const camLerp = introPlaying ? Math.min(1, dt * 2.2) : Math.min(1, dt * 4.2);
    camera.position.x += (targetCamX - camera.position.x) * camLerp;
    camera.position.y += (targetCamY - camera.position.y) * camLerp;
    camera.position.z += (targetCamZ - camera.position.z) * camLerp;
    camera.lookAt(0, base.targetY, base.targetZ);
  }

  // Project active title center & footprint to UV space so Lens Flare stays confined to the title
  camera.updateMatrixWorld();
  if (params.sceneMode === 'wall3x3') {
    vhsPass.uniforms.uFlareCenter.value[0] = 0.5;
    vhsPass.uniforms.uFlareCenter.value[1] = 0.5;
    vhsPass.uniforms.uFlareRadii.value[0] = 0.36;
    vhsPass.uniforms.uFlareRadii.value[1] = 0.20;
  } else {
    title3D.group.updateWorldMatrix(true, false);
    title3D.group.getWorldPosition(titleProjVec).project(camera);
    vhsPass.uniforms.uFlareCenter.value[0] = titleProjVec.x * 0.5 + 0.5;
    vhsPass.uniforms.uFlareCenter.value[1] = titleProjVec.y * 0.5 + 0.5;
    const rawRx = (vertEd ? 0.14 * params.textStretchY : 0.34 * params.textStretchX) * params.textScale;
    const rawRy = (vertEd ? 0.36 * params.textStretchX : 0.14 * params.textStretchY) * params.textScale;
    vhsPass.uniforms.uFlareRadii.value[0] = Math.min(0.48, Math.max(0.08, rawRx));
    vhsPass.uniforms.uFlareRadii.value[1] = Math.min(0.48, Math.max(0.08, rawRy));
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  if (renderJob.active) return;

  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;

  fpsFrames++;
  fpsAccum += dt;
  if (fpsAccum >= 0.5) {
    const fps = Math.round(fpsFrames / fpsAccum);
    fpsReadout.textContent = `${fps} FPS · HDR · VOL-FOG`;
    fpsFrames = 0;
    fpsAccum = 0;
  }

  stepSimulation(dt, false);
  composer.render();

  if (captureNextFrame) {
    captureNextFrame = false;
    const { w: expW, h: expH } = getExportDimensions(params.exportQuality);
    const ratioTag = params.aspectMode.replace(':', 'x');
    const filename = `reminiscencia-${params.worldId}-${ratioTag}-${expW}x${expH}-${Date.now()}.png`;
    try {
      // Temporarily render at true 1080p / 2K / 4K resolution for the PNG snapshot!
      const reflRT = reflectiveFloor.getRenderTarget();
      const prevReflW = reflRT.width;
      const prevReflH = reflRT.height;
      const hiReflW = Math.min(expW, 2560);
      const hiReflH = Math.min(expH, 2560);
      reflRT.setSize(hiReflW, hiReflH);

      applyBufferResolution(expW, expH);
      composer.render();

      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      link.click();

      // Restore display or active recording resolution immediately before next frame
      reflRT.setSize(prevReflW, prevReflH);
      updateStageLayout();
    } catch (err) {
      console.warn('Snapshot failed:', err);
      updateStageLayout();
    }
  }
}

requestAnimationFrame(animate);
