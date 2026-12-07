import * as THREE from 'three';
import { createCRTScreenMaterial } from '../shaders/crtScreenShader.js';

// Shared PBR materials for consistent high-end dark industrial look
function createSharedChassisMaterials() {
  const chassisMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#131424'),
    roughness: 0.56,
    metalness: 0.28,
    envMapIntensity: 1.35,
  });

  const bezelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0c0d19'),
    roughness: 0.40,
    metalness: 0.42,
    envMapIntensity: 1.65,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1d2038'),
    roughness: 0.28,
    metalness: 0.85,
    envMapIntensity: 1.9,
  });

  const glassShieldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#8896ff'),
    roughness: 0.05,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    transparent: true,
    opacity: 0.075,
    depthWrite: false,
    envMapIntensity: 1.9,
  });

  return { chassisMat, bezelMat, darkMetalMat, glassShieldMat };
}

let sharedMats = null;

/**
 * Builds a high-detail 3D retro broadcast CRT television (Sony PVM / Trinitron aesthetic)
 * with recessed bezel cavity, curved glowing glass tube, clearcoat specular shield,
 * rear cathode-ray housing, vent louvers, tactile knobs/buttons, glowing power LED,
 * and optional real RectAreaLight emitting screen illumination onto the scene.
 */
export function createCRTMonitor({
  width = 1.24,
  height = 1.12,
  depth = 0.92,
  channel = 0,
  ledColor = '#effa26',
  areaLightColor = '#4628d8',
  areaLightIntensity = 3.2,
  withAreaLight = true,
  customScreenMaterial = null,
  imageTexture = null,
  sharedUniforms,
}) {
  if (!sharedMats) sharedMats = createSharedChassisMaterials();
  const { chassisMat, bezelMat, darkMetalMat, glassShieldMat } = sharedMats;

  const group = new THREE.Group();

  // 1. Main boxy housing (sits behind the front bezel)
  const mainDepth = depth * 0.68;
  const mainBody = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, mainDepth),
    chassisMat
  );
  mainBody.position.z = -depth * 0.12;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  group.add(mainBody);

  // 2. Classic tapered rear CRT cathode-ray tube housing
  const rearShell = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.68, height * 0.64, depth * 0.42),
    chassisMat
  );
  rearShell.position.set(0, 0.02 * height, -mainDepth * 0.5 - depth * 0.22);
  rearShell.castShadow = true;
  rearShell.receiveShadow = true;
  group.add(rearShell);

  // Side cooling vent louvers (subtle dark architectural ribs)
  const ventGeo = new THREE.BoxGeometry(width + 0.012, 0.014, mainDepth * 0.52);
  for (let i = 0; i < 6; i++) {
    const vent = new THREE.Mesh(ventGeo, bezelMat);
    vent.position.set(0, height * 0.34 - i * (height * 0.065), -depth * 0.14);
    group.add(vent);
  }

  // 3. Recessed Front Bezel Frame (4 separate frame bars creating a genuine 3D pocket!)
  const frameDepth = depth * 0.18;
  const bezelZ = mainDepth * 0.5 - depth * 0.12 + frameDepth * 0.45;
  const topBarH = height * 0.095;
  const botBarH = height * 0.165; // taller bottom chin for broadcast control strip
  const sideBarW = width * 0.088;

  const topBar = new THREE.Mesh(new THREE.BoxGeometry(width, topBarH, frameDepth), bezelMat);
  topBar.position.set(0, height * 0.5 - topBarH * 0.5, bezelZ);
  topBar.castShadow = true;
  topBar.receiveShadow = true;
  group.add(topBar);

  const botBar = new THREE.Mesh(new THREE.BoxGeometry(width, botBarH, frameDepth), bezelMat);
  botBar.position.set(0, -height * 0.5 + botBarH * 0.5, bezelZ);
  botBar.castShadow = true;
  botBar.receiveShadow = true;
  group.add(botBar);

  const innerH = height - topBarH - botBarH;
  const innerCenterY = (botBarH - topBarH) * 0.5;

  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(sideBarW, innerH, frameDepth), bezelMat);
  leftBar.position.set(-width * 0.5 + sideBarW * 0.5, innerCenterY, bezelZ);
  leftBar.castShadow = true;
  leftBar.receiveShadow = true;
  group.add(leftBar);

  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(sideBarW, innerH, frameDepth), bezelMat);
  rightBar.position.set(width * 0.5 - sideBarW * 0.5, innerCenterY, bezelZ);
  rightBar.castShadow = true;
  rightBar.receiveShadow = true;
  group.add(rightBar);

  // Subtle chamfered outer metallic trim lip around front face
  const trimGeo = new THREE.BoxGeometry(width + 0.014, 0.014, 0.018);
  const topTrim = new THREE.Mesh(trimGeo, darkMetalMat);
  topTrim.position.set(0, height * 0.5, bezelZ + frameDepth * 0.46);
  group.add(topTrim);

  // 4. Curved Convex 3D CRT Phosphor Glass Tube inside the recessed bezel
  const screenW = width - sideBarW * 1.92;
  const screenH = innerH * 1.02;
  const screenGeo = new THREE.PlaneGeometry(screenW, screenH, 20, 16);
  const pos = screenGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / (screenW * 0.5);
    const ny = pos.getY(i) / (screenH * 0.5);
    const bulge = Math.max(0, 1.0 - (nx * nx * 0.48 + ny * ny * 0.48)) * 0.068;
    pos.setZ(i, bulge);
  }
  screenGeo.computeVertexNormals();

  const screenMat = customScreenMaterial || createCRTScreenMaterial(channel, sharedUniforms, imageTexture);
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.set(0, innerCenterY, bezelZ - frameDepth * 0.16);
  group.add(screenMesh);

  // Glossy curved outer glass specular shield (catches real studio & title reflections!)
  const shieldMesh = new THREE.Mesh(screenGeo, glassShieldMat);
  shieldMesh.position.set(0, innerCenterY, bezelZ - frameDepth * 0.16 + 0.005);
  group.add(shieldMesh);

  // 5. Broadcast Front Control Panel Strip (knobs, buttons, logo bar, glowing LED)
  const frontFaceZ = bezelZ + frameDepth * 0.5;
  const chinY = -height * 0.5 + botBarH * 0.5;

  // Metallic control panel inlay plate
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.86, botBarH * 0.54, 0.012),
    darkMetalMat
  );
  plate.position.set(0, chinY, frontFaceZ + 0.002);
  group.add(plate);

  // 3 tiny rotary broadcast knobs on left side of chin
  const knobGeo = new THREE.CylinderGeometry(0.022, 0.025, 0.024, 12);
  knobGeo.rotateX(Math.PI * 0.5);
  for (let k = 0; k < 3; k++) {
    const knob = new THREE.Mesh(knobGeo, bezelMat);
    knob.position.set(-width * 0.34 + k * 0.072, chinY, frontFaceZ + 0.012);
    group.add(knob);
  }

  // 4 micro square push-buttons in center-left
  const btnGeo = new THREE.BoxGeometry(0.026, 0.018, 0.016);
  for (let b = 0; b < 4; b++) {
    const btn = new THREE.Mesh(btnGeo, chassisMat);
    btn.position.set(-width * 0.04 + b * 0.044, chinY, frontFaceZ + 0.010);
    group.add(btn);
  }

  // Glowing power indicator LED (HDR emissive so UnrealBloom makes it gleam softly!)
  const ledMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(ledColor).multiplyScalar(2.4),
    toneMapped: false,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), ledMat);
  led.position.set(width * 0.36, chinY, frontFaceZ + 0.010);
  group.add(led);

  // Subtle rubber feet underneath chassis
  const footGeo = new THREE.CylinderGeometry(0.045, 0.052, 0.028, 10);
  const footPositions = [
    [-width * 0.38, -height * 0.5 - 0.012, -depth * 0.30],
    [ width * 0.38, -height * 0.5 - 0.012, -depth * 0.30],
    [-width * 0.38, -height * 0.5 - 0.012,  depth * 0.14],
    [ width * 0.38, -height * 0.5 - 0.012,  depth * 0.14],
  ];
  for (const [fx, fy, fz] of footPositions) {
    const foot = new THREE.Mesh(footGeo, bezelMat);
    foot.position.set(fx, fy, fz);
    group.add(foot);
  }

  // 6. Real Rectangular Area Light emitted by the glowing CRT screen!
  let areaLight = null;
  if (withAreaLight) {
    areaLight = new THREE.RectAreaLight(
      new THREE.Color(areaLightColor),
      areaLightIntensity,
      screenW * 0.92,
      screenH * 0.92
    );
    areaLight.position.set(0, innerCenterY, frontFaceZ + 0.05);
    // RectAreaLight shines along -Z by default -> rotate Y by PI to shine out +Z!
    areaLight.rotation.y = Math.PI;
    group.add(areaLight);
  }

  return { group, areaLight, screenMat, halfHeight: height * 0.5 + 0.024 };
}

/**
 * Creates organic draped 3D rubber power & coaxial cables snaking across the wet obsidian floor
 * from the CRT towers to ground the installation in tangible physical realism.
 */
export function createStudioCables(floorY) {
  const cableGroup = new THREE.Group();
  const cableMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#090a14'),
    roughness: 0.38,
    metalness: 0.22,
    envMapIntensity: 1.5,
  });

  const paths = [
    // Cable snaking from Left CRT stack toward front-left floor
    [
      new THREE.Vector3(-3.0, floorY + 0.35, -1.65),
      new THREE.Vector3(-2.6, floorY + 0.025, -0.75),
      new THREE.Vector3(-1.95, floorY + 0.022, -0.15),
      new THREE.Vector3(-1.35, floorY + 0.022, 0.55),
      new THREE.Vector3(-2.25, floorY + 0.022, 1.55),
      new THREE.Vector3(-3.6, floorY + 0.022, 2.2),
    ],
    // Cable crossing subtly between left & right mid-background CRTs
    [
      new THREE.Vector3(-1.7, floorY + 0.18, -2.55),
      new THREE.Vector3(-0.9, floorY + 0.022, -1.85),
      new THREE.Vector3(-0.15, floorY + 0.022, -1.45),
      new THREE.Vector3(0.75, floorY + 0.022, -1.70),
      new THREE.Vector3(1.65, floorY + 0.22, -2.50),
    ],
    // Cable snaking from Right CRT stack toward front-right floor
    [
      new THREE.Vector3(3.05, floorY + 0.32, -1.55),
      new THREE.Vector3(2.55, floorY + 0.025, -0.60),
      new THREE.Vector3(1.85, floorY + 0.022, 0.18),
      new THREE.Vector3(1.45, floorY + 0.022, 0.95),
      new THREE.Vector3(2.45, floorY + 0.022, 1.85),
      new THREE.Vector3(3.85, floorY + 0.022, 2.35),
    ],
  ];

  paths.forEach((pts, idx) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const radius = idx === 1 ? 0.017 : 0.022;
    const geo = new THREE.TubeGeometry(curve, 44, radius, 8, false);
    const mesh = new THREE.Mesh(geo, cableMat);
    cableGroup.add(mesh);
  });

  return cableGroup;
}
