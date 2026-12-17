import * as THREE from 'three';
import { GraphicsPresetId, WeaponDef, WeaponId, WeaponOpticConfig } from './types';
import {
  WeaponMaterialPalette,
  getEnergyMaterial,
  getTritiumSightMaterial,
  getWeaponMaterialPalette,
} from './weaponMaterials';
import { Xr9LodTier, resolveXr9LodTier } from './xr9Resonance';
import { attachWeaponGripSockets } from './firstPersonArms';

export interface OpticBuilders {
  buildTelescopicScope: (
    parent: THREE.Group,
    housingMat: THREE.Material,
    trimMat: THREE.Material,
    optic: WeaponOpticConfig,
    overclocked: boolean,
    rRear: number,
    rFront: number,
    length: number
  ) => void;
  buildOpenReflexSight: (
    parent: THREE.Group,
    housingMat: THREE.Material,
    trimMat: THREE.Material,
    optic: WeaponOpticConfig,
    overclocked: boolean,
    winW: number,
    winH: number,
    depth: number,
    frameThick: number
  ) => void;
  buildHoloSight: (
    parent: THREE.Group,
    housingMat: THREE.Material,
    trimMat: THREE.Material,
    optic: WeaponOpticConfig,
    overclocked: boolean,
    winW: number,
    winH: number,
    depth: number
  ) => void;
  buildRingOptic: (
    parent: THREE.Group,
    ringMat: THREE.Material,
    optic: WeaponOpticConfig,
    overclocked: boolean,
    radius: number
  ) => void;
}

// Helper to add a positioned & rotated mesh to a parent group
function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  name?: string
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  if (name) m.name = name;
  parent.add(m);
  return m;
}

/**
 * Adds a low-profile Picatinny / Weaver mounting rail with machined cross-slots.
 */
function addPicatinnyRail(
  parent: THREE.Object3D,
  mat: THREE.Material,
  x: number,
  y: number,
  zCenter: number,
  length: number,
  width = 0.022
): void {
  addMesh(parent, new THREE.BoxGeometry(width, 0.0055, length), mat, x, y, zCenter);
  const slotCount = Math.max(3, Math.min(10, Math.floor(length / 0.026)));
  const step = length / slotCount;
  const lugGeo = new THREE.BoxGeometry(width + 0.003, 0.004, step * 0.52);
  for (let i = 0; i < slotCount; i++) {
    const lz = zCenter - length * 0.5 + (i + 0.5) * step;
    addMesh(parent, lugGeo, mat, x, y + 0.0035, lz);
  }
}

/**
 * Adds a realistic trigger guard loop and curved trigger blade.
 */
function addTriggerAssembly(
  parent: THREE.Object3D,
  guardMat: THREE.Material,
  triggerMat: THREE.Material,
  y: number,
  z: number,
  width = 0.016
): void {
  // Bottom horizontal bar
  addMesh(parent, new THREE.BoxGeometry(width, 0.005, 0.052), guardMat, 0, y - 0.022, z);
  // Front angled strut
  addMesh(parent, new THREE.BoxGeometry(width, 0.026, 0.005), guardMat, 0, y - 0.010, z - 0.024, 0.22);
  // Rear strut into grip
  addMesh(parent, new THREE.BoxGeometry(width, 0.022, 0.005), guardMat, 0, y - 0.011, z + 0.024, -0.12);
  // Curved trigger blade
  addMesh(parent, new THREE.BoxGeometry(0.005, 0.019, 0.006), triggerMat, 0, y - 0.008, z + 0.006, 0.34);
}

/**
 * Adds a crowned barrel with recessed dark bore hole (no flat solid cylinder cap!).
 */
function addBarrelWithCrown(
  parent: THREE.Object3D,
  barrelMat: THREE.Material,
  boreMat: THREE.Material,
  radius: number,
  length: number,
  y: number,
  zCenter: number,
  radialSegments = 12
): void {
  addMesh(
    parent,
    new THREE.CylinderGeometry(radius, radius * 1.06, length, radialSegments),
    barrelMat,
    0,
    y,
    zCenter,
    Math.PI / 2
  );
  // Recessed dark bore muzzle opening
  addMesh(
    parent,
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.006, 10),
    boreMat,
    0,
    y,
    zCenter - length * 0.5 - 0.001,
    Math.PI / 2
  );
}

/**
 * Adds a birdcage / slotted flash hider at the muzzle tip.
 */
function addFlashHider(
  parent: THREE.Object3D,
  mat: THREE.Material,
  boreMat: THREE.Material,
  radius: number,
  length: number,
  y: number,
  zCenter: number
): void {
  addMesh(parent, new THREE.CylinderGeometry(radius, radius, length, 10), mat, 0, y, zCenter, Math.PI / 2);
  // Ring collar at base & tip
  addMesh(parent, new THREE.TorusGeometry(radius * 1.04, 0.0024, 6, 14), mat, 0, y, zCenter + length * 0.38);
  addMesh(parent, new THREE.TorusGeometry(radius * 1.04, 0.0024, 6, 14), mat, 0, y, zCenter - length * 0.38);
  addMesh(parent, new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, 0.006, 8), boreMat, 0, y, zCenter - length * 0.5 - 0.001, Math.PI / 2);
}

/**
 * Adds sculpted ergonomic pistol grip with checkered rubber side panels and flared base.
 */
function addPistolGrip(
  parent: THREE.Object3D,
  frameMat: THREE.Material,
  gripMat: THREE.Material,
  y: number,
  z: number,
  height = 0.115,
  tilt = 0.22,
  width = 0.036
): void {
  const grp = new THREE.Group();
  grp.position.set(0, y, z);
  grp.rotation.x = tilt;
  // Core grip body
  addMesh(grp, new THREE.BoxGeometry(width, height, 0.056), frameMat, 0, 0, 0);
  // Textured rubber side panels (left & right)
  const panelGeo = new THREE.BoxGeometry(0.005, height * 0.78, 0.044);
  addMesh(grp, panelGeo, gripMat, -(width * 0.5 + 0.001), 0, 0.002);
  addMesh(grp, panelGeo, gripMat, width * 0.5 + 0.001, 0, 0.002);
  // Backstrap ribbing
  addMesh(grp, new THREE.BoxGeometry(width * 0.78, height * 0.85, 0.010), gripMat, 0, -0.003, 0.027);
  // Flared baseplate / pommel
  addMesh(grp, new THREE.BoxGeometry(width + 0.008, 0.012, 0.062), frameMat, 0, -height * 0.5 - 0.003, 0.002);
  parent.add(grp);
}

/**
 * Adds first-person Cold-War tactical gloved hands gripping the weapon cleanly
 * (right firing hand on grip + optional left support hand on forend/handguard).
 * Carefully positioned below the bore/optic plane so it never obstructs ADS or clips near plane.
 */
function addFirstPersonHands(
  parent: THREE.Group,
  pal: WeaponMaterialPalette,
  rightGripPos: [number, number, number],
  leftSupportPos: [number, number, number] | null,
  singleSide: 'right' | 'left' | 'both' = 'both'
): void {
  const hands = new THREE.Group();
  hands.name = 'FpsHands';

  const buildHand = (
    pos: [number, number, number],
    isRight: boolean,
    isSupport: boolean
  ) => {
    const h = new THREE.Group();
    h.position.set(pos[0], pos[1], pos[2]);
    const sideSign = isRight ? 1 : -1;

    if (isSupport) {
      // Left support hand cradling handguard/forend snugly from underneath
      addMesh(h, new THREE.BoxGeometry(0.056, 0.030, 0.072), pal.glove, -0.006, -0.012, 0, 0.06, 0.08, 0.10);
      // Fingers wrapping around underside & right flank of handguard
      addMesh(h, new THREE.BoxGeometry(0.014, 0.028, 0.052), pal.glovePad, 0.024, -0.002, -0.004, 0, 0, -0.14);
      // Thumb resting along left side of handguard
      addMesh(h, new THREE.BoxGeometry(0.014, 0.014, 0.042), pal.glove, -0.028, 0.006, -0.010, 0.06, 0.10, 0);

      // Connected wrist & forearm pivot angling smoothly down-back-left out of bottom viewport edge
      const armPivot = new THREE.Group();
      armPivot.position.set(-0.014, -0.018, 0.030);
      armPivot.rotation.set(0.56, -0.44, 0.08);
      addMesh(armPivot, new THREE.CylinderGeometry(0.023, 0.026, 0.038, 10), pal.glovePad, 0, 0, 0.016, Math.PI / 2);
      addMesh(armPivot, new THREE.CylinderGeometry(0.026, 0.033, 0.24, 10), pal.sleeve, 0, 0, 0.145, Math.PI / 2);
      h.add(armPivot);
    } else {
      // Firing hand gripping pistol grip
      addMesh(h, new THREE.BoxGeometry(0.050, 0.060, 0.060), pal.glove, sideSign * 0.004, 0, 0.004, 0.22, 0, 0);
      // Reinforced knuckle pad
      addMesh(h, new THREE.BoxGeometry(0.014, 0.048, 0.030), pal.glovePad, sideSign * 0.025, 0.002, -0.006, 0.22, 0, 0);
      // Wrapped fingers on front strap
      addMesh(h, new THREE.BoxGeometry(0.042, 0.042, 0.020), pal.glove, 0, -0.006, -0.022, 0.22, 0, 0);
      // Thumb wrapping opposite side
      addMesh(h, new THREE.BoxGeometry(0.014, 0.016, 0.040), pal.glove, -sideSign * 0.020, 0.020, -0.002, 0.10, -sideSign * 0.16, 0);

      // Connected wrist & forearm pivot angling smoothly down-back toward shoulder
      const armPivot = new THREE.Group();
      armPivot.position.set(sideSign * 0.010, -0.018, 0.030);
      armPivot.rotation.set(0.50, sideSign * 0.24, 0);
      addMesh(armPivot, new THREE.CylinderGeometry(0.023, 0.026, 0.036, 10), pal.glovePad, 0, 0, 0.016, Math.PI / 2);
      addMesh(armPivot, new THREE.CylinderGeometry(0.026, 0.033, 0.24, 10), pal.sleeve, 0, 0, 0.145, Math.PI / 2);
      h.add(armPivot);
    }
    hands.add(h);
  };

  if (singleSide === 'both' || singleSide === 'right') {
    buildHand(rightGripPos, true, false);
  } else if (singleSide === 'left') {
    buildHand(rightGripPos, false, false);
  }
  if (leftSupportPos && singleSide === 'both') {
    buildHand(leftSupportPos, false, true);
  }

  parent.add(hands);
}

/**
 * Builds an upgraded, authentic 1980s-1990s Cold-War 3D weapon model for every weapon in PROJECT AFTERMATH.
 * Strictly preserves all Phase 5.1 optic coordinates, lens transparency, and reticle alignment.
 */
export function buildOverhauledWeaponMesh(
  id: WeaponId,
  def: WeaponDef,
  optic: WeaponOpticConfig,
  overclocked: boolean,
  accentHex: number,
  opticBuilders: OpticBuilders,
  includeHands = false,
  graphicsPreset: GraphicsPresetId = 'medium'
): THREE.Group {
  const g = new THREE.Group();
  attachWeaponGripSockets(g, id);
  const pal = getWeaponMaterialPalette(overclocked, accentHex);
  const receiverMat = overclocked ? pal.overclockMetal : pal.parkerized;
  const barrelMat = overclocked ? pal.overclockMetal : pal.blued;
  const trimMat = overclocked ? pal.overclockTrim : pal.wornSteel;
  const boreMat = pal.rubberGrip;
  const tritiumMat = getTritiumSightMaterial(overclocked ? optic.overclockReticleColor : optic.reticleColor);

  // =========================================================================
  // 1. M9 SERVICE PISTOL / M9-X HYPERION
  // =========================================================================
  if (id === 'm9_pistol') {
    // Lower frame with beaver-tail & underbarrel dust cover
    addMesh(g, new THREE.BoxGeometry(0.038, 0.032, 0.225), pal.blued, 0, -0.012, -0.035);
    addMesh(g, new THREE.BoxGeometry(0.032, 0.014, 0.085), pal.parkerized, 0, -0.026, -0.105); // dust cover
    addMesh(g, new THREE.BoxGeometry(0.034, 0.016, 0.032), pal.blued, 0, 0.002, 0.085, 0.15); // beaver-tail
    // Exposed hammer at rear
    addMesh(g, new THREE.BoxGeometry(0.010, 0.022, 0.016), pal.wornSteel, 0, 0.022, 0.094, -0.45);
    addTriggerAssembly(g, pal.blued, pal.wornSteel, -0.022, -0.028, 0.014);
    addPistolGrip(g, pal.blued, pal.rubberGrip, -0.086, 0.056, 0.118, 0.24, 0.034);

    // Visible chambered brass cartridge inside open-top Beretta ejection port
    addMesh(g, new THREE.CylinderGeometry(0.0048, 0.0048, 0.020, 8), pal.brass, 0.002, 0.036, -0.020, Math.PI / 2, 0, 0, 'AmmoChamberRound');

    // Detachable Magazine (animated during reload) with physical brass witness slots
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.026, 0.105, 0.040), pal.blued, 0, -0.092, 0.058, 0.24);
    addMesh(mag, new THREE.BoxGeometry(0.034, 0.012, 0.048), trimMat, 0, -0.148, 0.072, 0.24);
    const magRounds = new THREE.Group();
    magRounds.name = 'AmmoMagRounds';
    const pipGeo = new THREE.BoxGeometry(0.029, 0.006, 0.010);
    for (let i = 0; i < 4; i++) {
      const t = i / 3;
      const py = -0.128 + t * 0.068;
      const pz = 0.068 - t * 0.016;
      addMesh(magRounds, pipGeo, pal.brass, 0, py, pz, 0.24);
    }
    mag.add(magRounds);
    g.add(mag);

    // Reciprocating Slide Assembly (animated on fire, empty lock-back & reload)
    const slide = new THREE.Group();
    slide.name = 'WeaponSlide';
    addMesh(slide, new THREE.BoxGeometry(0.044, 0.044, 0.265), receiverMat, 0, 0.024, -0.048);
    // Beveled upper slide crown
    addMesh(slide, new THREE.BoxGeometry(0.034, 0.012, 0.260), receiverMat, 0, 0.048, -0.048);
    // Open-top Beretta-style ejection port recess
    addMesh(slide, new THREE.BoxGeometry(0.036, 0.016, 0.068), pal.wornSteel, 0.004, 0.042, -0.020);
    // Rear slide serrations (left & right)
    for (let i = 0; i < 4; i++) {
      const sz = 0.035 + i * 0.011;
      addMesh(slide, new THREE.BoxGeometry(0.047, 0.028, 0.004), pal.blued, 0, 0.024, sz);
    }
    // Rear 2-dot iron sight notch (flanks the center sightline cleanly)
    addMesh(slide, new THREE.BoxGeometry(0.009, 0.014, 0.012), pal.blued, -0.011, 0.060, 0.062);
    addMesh(slide, new THREE.BoxGeometry(0.009, 0.014, 0.012), pal.blued, 0.011, 0.060, 0.062);
    addMesh(slide, new THREE.BoxGeometry(0.004, 0.004, 0.004), tritiumMat, -0.011, 0.063, 0.069);
    addMesh(slide, new THREE.BoxGeometry(0.004, 0.004, 0.004), tritiumMat, 0.011, 0.063, 0.069);
    // Front blade iron sight + tritium dot (OpticReticle at exact opticCenterZ = -0.16)
    addMesh(slide, new THREE.BoxGeometry(0.007, 0.014, 0.014), pal.blued, 0, 0.058, -0.160);
    addMesh(slide, new THREE.BoxGeometry(0.0055, 0.0055, 0.0055), tritiumMat, 0, 0.065, -0.160, 0, 0, 0, 'OpticReticle');

    if (overclocked) {
      // M9-X HYPERION: restrained anodized side flutes & micro-compensator trim
      addMesh(slide, new THREE.BoxGeometry(0.048, 0.007, 0.21), pal.overclockTrim, 0, 0.024, -0.055);
      addMesh(slide, new THREE.BoxGeometry(0.042, 0.034, 0.038), pal.overclockMetal, 0, 0.022, -0.195);
    }
    g.add(slide);

    // Crowned protruding barrel
    addBarrelWithCrown(g, pal.wornSteel, boreMat, 0.010, 0.058, 0.026, -0.192, 10);

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.088, 0.060], null, 'right');
    }
    return g;
  }

  // =========================================================================
  // 2. KESTREL-3 BURST PISTOL / KESTREL-9 NOVA
  // =========================================================================
  if (id === 'burst_pistol') {
    // Tactical reinforced polymer lower frame with underbarrel rail
    addMesh(g, new THREE.BoxGeometry(0.042, 0.034, 0.265), pal.polymer, 0, -0.013, -0.048);
    addPicatinnyRail(g, pal.blued, 0, -0.032, -0.120, 0.095, 0.024);
    addTriggerAssembly(g, pal.polymer, pal.wornSteel, -0.024, -0.025, 0.015);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.090, 0.058, 0.128, 0.22, 0.036);
    // Flared tactical magwell
    addMesh(g, new THREE.BoxGeometry(0.046, 0.014, 0.066), receiverMat, 0, -0.146, 0.072, 0.22);

    // Visible chambered brass cartridge inside ejection port
    addMesh(g, new THREE.CylinderGeometry(0.0048, 0.0048, 0.020, 8), pal.brass, 0.004, 0.036, -0.032, Math.PI / 2, 0, 0, 'AmmoChamberRound');

    // Extended 18-rd high-cap magazine (animated during reload) with witness round pips
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.028, 0.155, 0.044), pal.blued, 0, -0.118, 0.065, 0.22);
    addMesh(mag, new THREE.BoxGeometry(0.036, 0.018, 0.052), trimMat, 0, -0.194, 0.082, 0.22);
    const magRounds = new THREE.Group();
    magRounds.name = 'AmmoMagRounds';
    const pipGeo = new THREE.BoxGeometry(0.031, 0.006, 0.011);
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const py = -0.176 + t * 0.112;
      const pz = 0.078 - t * 0.024;
      addMesh(magRounds, pipGeo, pal.brass, 0, py, pz, 0.22);
    }
    mag.add(magRounds);
    g.add(mag);

    // Reciprocating Tactical Ported Slide
    const slide = new THREE.Group();
    slide.name = 'WeaponSlide';
    addMesh(slide, new THREE.BoxGeometry(0.048, 0.046, 0.275), receiverMat, 0, 0.024, -0.052);
    addMesh(slide, new THREE.BoxGeometry(0.036, 0.010, 0.265), receiverMat, 0, 0.050, -0.052);
    // Ejection port + fire selector switch
    addMesh(slide, new THREE.BoxGeometry(0.038, 0.016, 0.062), pal.wornSteel, 0.005, 0.042, -0.032);
    addMesh(slide, new THREE.CylinderGeometry(0.007, 0.007, 0.054, 8), trimMat, 0, 0.022, 0.058, 0, 0, Math.PI / 2);
    // Slide lightening serrations
    for (let i = 0; i < 4; i++) {
      addMesh(slide, new THREE.BoxGeometry(0.051, 0.026, 0.004), pal.blued, 0, 0.024, 0.022 + i * 0.012);
      addMesh(slide, new THREE.BoxGeometry(0.051, 0.020, 0.004), pal.blued, 0, 0.024, -0.115 - i * 0.012);
    }
    if (overclocked) {
      addMesh(slide, new THREE.BoxGeometry(0.052, 0.007, 0.22), pal.overclockTrim, 0, 0.024, -0.055);
    }
    g.add(slide);

    // Machined ported compensator + crowned barrel
    addMesh(g, new THREE.BoxGeometry(0.046, 0.042, 0.064), overclocked ? pal.overclockMetal : pal.blued, 0, 0.022, -0.220);
    // Compensator side vent slots
    for (let i = 0; i < 2; i++) {
      addMesh(g, new THREE.BoxGeometry(0.049, 0.012, 0.012), boreMat, 0, 0.026, -0.206 - i * 0.022);
    }
    addBarrelWithCrown(g, pal.wornSteel, boreMat, 0.011, 0.068, 0.024, -0.232, 10);

    // Functional Phase 5.1 Micro Reflex Sight (exact optic coordinates preserved!)
    opticBuilders.buildOpenReflexSight(g, pal.polymer, receiverMat, optic, overclocked, 0.028, 0.022, 0.046, 0.0035);
    // Low co-witness front backup post
    addMesh(g, new THREE.BoxGeometry(0.006, 0.007, 0.010), pal.blued, 0, 0.057, -0.175);

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.092, 0.062], [0.004, -0.088, 0.036], 'right');
    }
    return g;
  }

  // =========================================================================
  // 3. BREACHER PUMP SHOTGUN / BREACHER MK-II
  // =========================================================================
  if (id === 'breacher_shotgun') {
    // Heavy forged steel receiver with side ejection port & bottom loading gate
    addMesh(g, new THREE.BoxGeometry(0.062, 0.078, 0.255), receiverMat, 0, 0.008, 0.015);
    addMesh(g, new THREE.BoxGeometry(0.048, 0.012, 0.245), receiverMat, 0, 0.048, 0.015);
    addMesh(g, new THREE.BoxGeometry(0.006, 0.026, 0.095), pal.wornSteel, 0.031, 0.018, -0.015); // ejection port bolt
    addTriggerAssembly(g, pal.blued, pal.wornSteel, -0.030, 0.060, 0.016);

    // Side saddle shell holder on left receiver with individual physical 12-gauge shells (synced to authoritative ammo!)
    const shellCount = overclocked ? 6 : 6; // Matches base 6-shell capacity directly (and scales cleanly for MK-II 12-shell)
    addMesh(g, new THREE.BoxGeometry(0.010, 0.042, 0.164), pal.polymer, -0.035, 0.006, 0.008);
    const saddleGroup = new THREE.Group();
    saddleGroup.name = 'AmmoShellSaddle';
    const shellBodyGeo = new THREE.CylinderGeometry(0.0082, 0.0082, 0.042, 8);
    const shellBrassGeo = new THREE.CylinderGeometry(0.0088, 0.0088, 0.013, 8);
    const shellMat = overclocked ? pal.overclockTrim : pal.shellRed;
    for (let i = 0; i < shellCount; i++) {
      const sh = new THREE.Group();
      sh.name = `AmmoShell_${i}`;
      const sz = -0.056 + i * 0.0255;
      addMesh(sh, shellBodyGeo, shellMat, -0.042, 0.004, sz);
      addMesh(sh, shellBrassGeo, pal.brass, -0.042, 0.024, sz);
      saddleGroup.add(sh);
    }
    g.add(saddleGroup);

    // Chambered 12-gauge shell visible inside right ejection port
    const chamberShell = new THREE.Group();
    chamberShell.name = 'AmmoChamberShell';
    chamberShell.position.set(0.029, 0.018, -0.015);
    addMesh(chamberShell, new THREE.CylinderGeometry(0.008, 0.008, 0.044, 8), shellMat, 0, 0, -0.004, Math.PI / 2);
    addMesh(chamberShell, new THREE.CylinderGeometry(0.0086, 0.0086, 0.014, 8), pal.brass, 0, 0, 0.020, Math.PI / 2);
    g.add(chamberShell);

    // Dynamic loading shell (only visible while actively feeding into bottom loading gate during reload)
    const loadShell = new THREE.Group();
    loadShell.name = 'AmmoLoadingShell';
    loadShell.visible = false;
    addMesh(loadShell, shellBodyGeo, shellMat, 0, 0, 0);
    addMesh(loadShell, shellBrassGeo, pal.brass, 0, 0.020, 0);
    g.add(loadShell);

    // Metallic follower visible in bottom loading gate when magazine tube is empty (0 shells)
    const tubeFollower = addMesh(g, new THREE.CylinderGeometry(0.010, 0.010, 0.016, 8), pal.brass, 0, -0.032, -0.022, Math.PI / 2, 0, 0, 'AmmoTubeFollower');
    tubeFollower.visible = false;

    // Heavy 12-gauge barrel + perforated steel heatshield (strictly <= y=0.052 to keep bead clear!)
    addBarrelWithCrown(g, barrelMat, boreMat, 0.0165, 0.56, 0.032, -0.35, 12);
    // Ventilated heatshield wrap over upper barrel
    addMesh(g, new THREE.CylinderGeometry(0.021, 0.021, 0.34, 10, 1, true, -Math.PI * 0.45, Math.PI * 0.9), pal.blued, 0, 0.032, -0.28, Math.PI / 2);
    // Underbarrel tubular magazine + endcap + barrel clamp
    addMesh(g, new THREE.CylinderGeometry(0.0145, 0.0145, 0.48, 10), pal.blued, 0, -0.008, -0.31, Math.PI / 2);
    addMesh(g, new THREE.CylinderGeometry(0.0165, 0.0165, 0.026, 10), trimMat, 0, -0.008, -0.555, Math.PI / 2);
    addMesh(g, new THREE.BoxGeometry(0.024, 0.052, 0.022), pal.blued, 0, 0.012, -0.515); // barrel-to-mag clamp

    // Animated Pump Forend (slides back on fire / reload)
    const pump = new THREE.Group();
    pump.name = 'PumpForend';
    const pumpMat = overclocked ? pal.overclockMetal : pal.bakelite;
    addMesh(pump, new THREE.CylinderGeometry(0.026, 0.026, 0.20, 12), pumpMat, 0, -0.010, -0.26, Math.PI / 2);
    // Ribbed grip rings along pump
    for (let i = 0; i < 6; i++) {
      addMesh(pump, new THREE.TorusGeometry(0.0265, 0.0032, 6, 14), pal.rubberGrip, 0, -0.010, -0.185 - i * 0.028);
    }
    // Action bars connecting pump to receiver
    addMesh(pump, new THREE.BoxGeometry(0.006, 0.008, 0.16), pal.wornSteel, -0.024, -0.006, -0.14);
    addMesh(pump, new THREE.BoxGeometry(0.006, 0.008, 0.16), pal.wornSteel, 0.024, -0.006, -0.14);
    g.add(pump);

    // Contoured stock with wrist neck & thick rubber recoil pad
    addMesh(g, new THREE.BoxGeometry(0.044, 0.056, 0.12), overclocked ? pal.polymer : pal.bakelite, 0, -0.022, 0.165, 0.24);
    addMesh(g, new THREE.BoxGeometry(0.048, 0.105, 0.22), overclocked ? pal.polymer : pal.bakelite, 0, -0.042, 0.30, 0.06);
    addMesh(g, new THREE.BoxGeometry(0.050, 0.108, 0.026), pal.rubberGrip, 0, -0.044, 0.415, 0.06);

    // Front luminous bead sight with low protective wings (OpticReticle at z = -0.58)
    addMesh(g, new THREE.BoxGeometry(0.016, 0.009, 0.018), pal.blued, 0, 0.050, -0.58);
    addMesh(g, new THREE.SphereGeometry(0.0052, 8, 8), tritiumMat, 0, 0.060, -0.58, 0, 0, 0, 'OpticReticle');

    if (overclocked) {
      addMesh(g, new THREE.BoxGeometry(0.066, 0.008, 0.22), pal.overclockTrim, 0, 0.024, 0.015);
      addMesh(g, new THREE.TorusGeometry(0.021, 0.0032, 6, 14), pal.overclockTrim, 0, 0.032, -0.56);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.048, 0.145], [0, -0.028, -0.26], 'both');
    }
    return g;
  }

  // =========================================================================
  // 4. SWEEPER AUTO-SHOTGUN / SWEEPER STORM-12
  // =========================================================================
  if (id === 'sweeper_shotgun') {
    // Heavy industrial stamped receiver
    addMesh(g, new THREE.BoxGeometry(0.072, 0.088, 0.34), receiverMat, 0, 0.014, -0.015);
    addPicatinnyRail(g, pal.blued, 0, 0.060, -0.035, 0.28, 0.026);
    // Side charging handle (animated on fire/reload)
    const bolt = new THREE.Group();
    bolt.name = 'BoltHandle';
    addMesh(bolt, new THREE.CylinderGeometry(0.0055, 0.0055, 0.036, 8), pal.wornSteel, 0.048, 0.024, -0.08, 0, 0, Math.PI / 2);
    addMesh(bolt, new THREE.CylinderGeometry(0.009, 0.009, 0.016, 8), pal.rubberGrip, 0.064, 0.024, -0.08, 0, 0, Math.PI / 2);
    g.add(bolt);

    // Heavy barrel + ventilated steel barrel shroud + choked tactical muzzle brake
    addBarrelWithCrown(g, barrelMat, boreMat, 0.019, 0.44, 0.030, -0.35, 12);
    addMesh(g, new THREE.BoxGeometry(0.066, 0.068, 0.24), pal.polymer, 0, 0.012, -0.29);
    for (let i = 0; i < 4; i++) {
      addMesh(g, new THREE.BoxGeometry(0.070, 0.014, 0.024), pal.blued, 0, 0.024, -0.21 - i * 0.048);
    }
    // Breacher/choke muzzle brake
    addMesh(g, new THREE.CylinderGeometry(0.025, 0.023, 0.056, 10), trimMat, 0, 0.030, -0.575, Math.PI / 2);

    // Cylindrical Drum Magazine (animated during reload) with visible rear witness shell ring
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.CylinderGeometry(0.074, 0.074, 0.095, 18), pal.polymer, 0, -0.088, -0.095, Math.PI / 2);
    addMesh(mag, new THREE.CylinderGeometry(0.062, 0.062, 0.100, 16), overclocked ? pal.overclockMetal : pal.parkerized, 0, -0.088, -0.095, Math.PI / 2);
    addMesh(mag, new THREE.CylinderGeometry(0.022, 0.022, 0.106, 10), trimMat, 0, -0.088, -0.095, Math.PI / 2); // winding key hub
    // Drum ribs
    for (let i = 0; i < 3; i++) {
      addMesh(mag, new THREE.TorusGeometry(0.074, 0.0032, 6, 18), pal.blued, 0, -0.088, -0.062 - i * 0.033);
    }
    // Physical rear witness shells around drum perimeter (synced to mag ratio!)
    const drumShells = new THREE.Group();
    drumShells.name = 'AmmoDrumShells';
    const dShellGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.010, 8);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const sx = Math.cos(ang) * 0.044;
      const sy = -0.088 + Math.sin(ang) * 0.044;
      addMesh(drumShells, dShellGeo, overclocked ? pal.overclockTrim : pal.brass, sx, sy, -0.044, Math.PI / 2);
    }
    mag.add(drumShells);
    g.add(mag);

    addTriggerAssembly(g, pal.polymer, pal.wornSteel, -0.032, 0.045, 0.016);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.082, 0.105, 0.115, 0.22, 0.042);

    // Heavy reinforced tactical stock with rubber buttpad
    addMesh(g, new THREE.BoxGeometry(0.054, 0.088, 0.23), pal.polymer, 0, -0.010, 0.26);
    addMesh(g, new THREE.BoxGeometry(0.056, 0.094, 0.024), pal.rubberGrip, 0, -0.010, 0.378);

    // Ghost-ring rear iron sight (open ring at opticCenterY=0.078, z=0.05) + hooded front sight (OpticReticle at z=-0.14)
    addMesh(g, new THREE.TorusGeometry(0.013, 0.0026, 8, 16), pal.blued, 0, 0.078, 0.050);
    addMesh(g, new THREE.BoxGeometry(0.012, 0.012, 0.012), pal.blued, 0, 0.064, 0.050);
    addMesh(g, new THREE.TorusGeometry(0.011, 0.0022, 6, 14), pal.blued, 0, 0.078, -0.140);
    addMesh(g, new THREE.BoxGeometry(0.0055, 0.011, 0.006), tritiumMat, 0, 0.077, -0.140, 0, 0, 0, 'OpticReticle');

    if (overclocked) {
      addMesh(g, new THREE.BoxGeometry(0.076, 0.009, 0.28), pal.overclockTrim, 0, 0.022, -0.02);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.086, 0.108], [0, -0.022, -0.28], 'both');
    }
    return g;
  }

  // =========================================================================
  // 5. TACTICAL SMG / VIPER-9 OVERCLOCK (MP5 / Cold-War Submachine Gun)
  // =========================================================================
  if (id === 'tactical_smg') {
    // Stamped steel upper receiver + cylindrical forward cocking tube
    addMesh(g, new THREE.BoxGeometry(0.052, 0.068, 0.30), receiverMat, 0, 0.018, -0.025);
    addMesh(g, new THREE.CylinderGeometry(0.014, 0.014, 0.21, 10), receiverMat, 0, 0.044, -0.23, Math.PI / 2);
    addPicatinnyRail(g, pal.blued, 0, 0.056, -0.04, 0.19, 0.022);

    // Left-side forward cocking handle (animated on fire & reload)
    const bolt = new THREE.Group();
    bolt.name = 'BoltHandle';
    addMesh(bolt, new THREE.CylinderGeometry(0.005, 0.005, 0.032, 8), pal.wornSteel, -0.026, 0.044, -0.25, 0, 0, Math.PI / 2);
    addMesh(bolt, new THREE.CylinderGeometry(0.008, 0.008, 0.014, 8), pal.rubberGrip, -0.040, 0.044, -0.25, 0, 0, Math.PI / 2);
    g.add(bolt);

    // Angled polymer forearm handguard + crowned barrel with tri-lug flash hider
    addMesh(g, new THREE.BoxGeometry(0.048, 0.048, 0.175), pal.polymer, 0, 0.004, -0.225);
    addBarrelWithCrown(g, barrelMat, boreMat, 0.0115, 0.18, 0.016, -0.32, 10);
    addFlashHider(g, pal.blued, boreMat, 0.015, 0.048, 0.016, -0.415);

    // Curved Stick Magazine (animated during reload) with brass witness slots
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.028, 0.125, 0.040), pal.blued, 0, -0.080, -0.105, -0.12);
    addMesh(mag, new THREE.BoxGeometry(0.028, 0.095, 0.040), pal.blued, 0, -0.175, -0.124, -0.24);
    addMesh(mag, new THREE.BoxGeometry(0.034, 0.012, 0.046), trimMat, 0, -0.220, -0.136, -0.24);
    const magRounds = new THREE.Group();
    magRounds.name = 'AmmoMagRounds';
    const pipGeo = new THREE.BoxGeometry(0.031, 0.007, 0.012);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const py = -0.195 + t * 0.120;
      const pz = -0.128 + t * 0.024;
      addMesh(magRounds, pipGeo, pal.brass, 0, py, pz, -0.16);
    }
    mag.add(magRounds);
    g.add(mag);
    // Magwell collar
    addMesh(g, new THREE.BoxGeometry(0.040, 0.032, 0.056), pal.polymer, 0, -0.026, -0.100);

    addTriggerAssembly(g, pal.polymer, pal.wornSteel, -0.028, 0.015, 0.015);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.080, 0.068, 0.112, 0.22, 0.038);

    // Collapsible dual-rail wire stock + polymer buttpad
    addMesh(g, new THREE.CylinderGeometry(0.0055, 0.0055, 0.22, 8), pal.wornSteel, -0.024, 0.012, 0.21, Math.PI / 2);
    addMesh(g, new THREE.CylinderGeometry(0.0055, 0.0055, 0.22, 8), pal.wornSteel, 0.024, 0.012, 0.21, Math.PI / 2);
    addMesh(g, new THREE.BoxGeometry(0.044, 0.086, 0.026), pal.rubberGrip, 0, -0.006, 0.325);

    // Rear diopter drum sight (open ring at y=0.082, z=0.05) + hooded front sight (OpticReticle at z=-0.15)
    addMesh(g, new THREE.TorusGeometry(0.012, 0.0025, 8, 16), pal.blued, 0, 0.082, 0.050);
    addMesh(g, new THREE.BoxGeometry(0.018, 0.014, 0.016), pal.blued, 0, 0.064, 0.050);
    addMesh(g, new THREE.TorusGeometry(0.011, 0.0024, 6, 16), pal.blued, 0, 0.082, -0.150);
    addMesh(g, new THREE.BoxGeometry(0.005, 0.011, 0.006), tritiumMat, 0, 0.081, -0.150, 0, 0, 0, 'OpticReticle');

    if (overclocked) {
      addMesh(g, new THREE.BoxGeometry(0.056, 0.007, 0.26), pal.overclockTrim, 0, 0.020, -0.025);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.084, 0.072], [0, -0.024, -0.22], 'both');
    }
    return g;
  }

  // =========================================================================
  // 6. VANGUARD AR-15 / VANGUARD APEX
  // =========================================================================
  if (id === 'vanguard_ar15') {
    // Split forged upper & lower receiver
    addMesh(g, new THREE.BoxGeometry(0.056, 0.046, 0.285), receiverMat, 0, 0.028, -0.015); // upper
    addMesh(g, new THREE.BoxGeometry(0.050, 0.042, 0.230), pal.blued, 0, -0.012, -0.005); // lower
    // Brass deflector, forward assist, ejection port cover
    addMesh(g, new THREE.BoxGeometry(0.012, 0.020, 0.024), receiverMat, 0.030, 0.024, 0.045);
    addMesh(g, new THREE.CylinderGeometry(0.007, 0.007, 0.028, 8), pal.wornSteel, 0.032, 0.020, 0.078, Math.PI / 2, 0, -0.3);
    addMesh(g, new THREE.BoxGeometry(0.004, 0.018, 0.072), pal.wornSteel, 0.029, 0.024, -0.018);
    // Top Picatinny rail (y=0.054 so reflex sight at y=0.080 seats flush!)
    addPicatinnyRail(g, pal.blued, 0, 0.053, -0.035, 0.26, 0.022);

    // Rear T-Charging Handle (animated on reload)
    const bolt = new THREE.Group();
    bolt.name = 'BoltHandle';
    addMesh(bolt, new THREE.BoxGeometry(0.052, 0.010, 0.018), trimMat, 0, 0.044, 0.132);
    g.add(bolt);

    // Delta ring + Cold-War ribbed M4/CAR-15 cylindrical handguard
    addMesh(g, new THREE.CylinderGeometry(0.030, 0.034, 0.028, 12), pal.blued, 0, 0.022, -0.168, Math.PI / 2);
    addMesh(g, new THREE.CylinderGeometry(0.028, 0.028, 0.24, 12), pal.polymer, 0, 0.022, -0.30, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      addMesh(g, new THREE.TorusGeometry(0.0285, 0.0028, 6, 14), pal.rubberGrip, 0, 0.022, -0.205 - i * 0.036);
    }
    // Low-profile gas block & sling mount (kept below reflex sightline)
    addMesh(g, new THREE.BoxGeometry(0.024, 0.042, 0.034), pal.blued, 0, 0.024, -0.440);
    // Barrel + birdcage flash hider
    addBarrelWithCrown(g, barrelMat, boreMat, 0.012, 0.22, 0.024, -0.52, 10);
    addFlashHider(g, pal.blued, boreMat, 0.0155, 0.054, 0.024, -0.635);

    // Curved 30-rd STANAG magazine (animated during reload) with brass witness window
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.030, 0.115, 0.062), pal.parkerized, 0, -0.080, -0.095, -0.10);
    addMesh(mag, new THREE.BoxGeometry(0.030, 0.085, 0.062), pal.parkerized, 0, -0.162, -0.110, -0.24);
    addMesh(mag, new THREE.BoxGeometry(0.035, 0.012, 0.066), pal.rubberGrip, 0, -0.202, -0.120, -0.24);
    const arMagRounds = new THREE.Group();
    arMagRounds.name = 'AmmoMagRounds';
    const arPipGeo = new THREE.BoxGeometry(0.033, 0.008, 0.022);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      addMesh(arMagRounds, arPipGeo, pal.brass, 0, -0.175 + t * 0.105, -0.114 + t * 0.020, -0.16);
    }
    mag.add(arMagRounds);
    g.add(mag);
    // Chambered brass cartridge visible behind ejection port
    addMesh(g, new THREE.CylinderGeometry(0.0045, 0.0045, 0.024, 8), pal.brass, 0.024, 0.024, -0.018, Math.PI / 2, 0, 0, 'AmmoChamberRound');
    // Magwell flare
    addMesh(g, new THREE.BoxGeometry(0.044, 0.032, 0.074), pal.blued, 0, -0.032, -0.092);

    addTriggerAssembly(g, pal.blued, pal.wornSteel, -0.030, 0.030, 0.015);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.082, 0.088, 0.115, 0.24, 0.038);

    // Buffer tube + telescoping CAR-15 collapsible stock
    addMesh(g, new THREE.CylinderGeometry(0.018, 0.018, 0.24, 10), pal.blued, 0, 0.022, 0.24, Math.PI / 2);
    addMesh(g, new THREE.BoxGeometry(0.046, 0.092, 0.16), pal.polymer, 0, -0.008, 0.29);
    addMesh(g, new THREE.BoxGeometry(0.048, 0.098, 0.022), pal.rubberGrip, 0, -0.008, 0.375);

    // Functional Phase 5.1 Open Reflex Sight
    opticBuilders.buildOpenReflexSight(g, pal.polymer, receiverMat, optic, overclocked, 0.036, 0.028, 0.072, 0.004);

    if (overclocked) {
      addMesh(g, new THREE.BoxGeometry(0.060, 0.008, 0.26), pal.overclockTrim, 0, 0.028, -0.02);
      addMesh(g, new THREE.TorusGeometry(0.030, 0.0032, 6, 14), pal.overclockTrim, 0, 0.022, -0.41);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.086, 0.092], [0, -0.014, -0.29], 'both');
    }
    return g;
  }

  // =========================================================================
  // 7. PHANTOM CARBINE / PHANTOM SPECTRE (Heavy Cold-War Battle Carbine)
  // =========================================================================
  if (id === 'phantom_carbine') {
    const bodyPaint = overclocked ? pal.overclockMetal : pal.militaryOd;
    // Angular monolithic upper receiver (distinct heavy silhouette from AR-15)
    addMesh(g, new THREE.BoxGeometry(0.060, 0.054, 0.32), bodyPaint, 0, 0.025, -0.03);
    addMesh(g, new THREE.BoxGeometry(0.052, 0.038, 0.24), pal.polymer, 0, -0.015, -0.01);
    addPicatinnyRail(g, pal.blued, 0, 0.054, -0.06, 0.32, 0.024);

    // Side reciprocating charging handle (left side)
    const bolt = new THREE.Group();
    bolt.name = 'BoltHandle';
    addMesh(bolt, new THREE.CylinderGeometry(0.0055, 0.0055, 0.032, 8), pal.wornSteel, -0.038, 0.026, -0.12, 0, 0, Math.PI / 2);
    addMesh(bolt, new THREE.BoxGeometry(0.014, 0.014, 0.018), pal.rubberGrip, -0.052, 0.026, -0.12);
    g.add(bolt);

    // Free-float angular vented tactical handguard + angled foregrip
    addMesh(g, new THREE.BoxGeometry(0.056, 0.058, 0.28), bodyPaint, 0, 0.018, -0.31);
    for (let i = 0; i < 4; i++) {
      addMesh(g, new THREE.BoxGeometry(0.060, 0.014, 0.034), pal.blued, 0, 0.022, -0.21 - i * 0.055);
    }
    // Angled tactical foregrip under handguard
    addMesh(g, new THREE.BoxGeometry(0.030, 0.034, 0.095), pal.rubberGrip, 0, -0.022, -0.30, 0.22);

    // Heavy fluted barrel + twin-baffle military muzzle brake
    addBarrelWithCrown(g, barrelMat, boreMat, 0.0145, 0.22, 0.022, -0.52, 12);
    addMesh(g, new THREE.BoxGeometry(0.036, 0.028, 0.064), trimMat, 0, 0.022, -0.645);
    addMesh(g, new THREE.BoxGeometry(0.039, 0.012, 0.016), boreMat, 0, 0.022, -0.632);
    addMesh(g, new THREE.BoxGeometry(0.039, 0.012, 0.016), boreMat, 0, 0.022, -0.658);

    // Heavy straight 7.62 box magazine (animated during reload) with brass witness column
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.034, 0.165, 0.072), pal.blued, 0, -0.105, -0.105, -0.06);
    addMesh(mag, new THREE.BoxGeometry(0.038, 0.014, 0.076), pal.rubberGrip, 0, -0.188, -0.110, -0.06);
    const phMagRounds = new THREE.Group();
    phMagRounds.name = 'AmmoMagRounds';
    const phPipGeo = new THREE.BoxGeometry(0.037, 0.009, 0.028);
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      addMesh(phMagRounds, phPipGeo, pal.brass, 0, -0.166 + t * 0.112, -0.109 + t * 0.007, -0.06);
    }
    mag.add(phMagRounds);
    g.add(mag);
    // Chambered 7.62 round visible at ejection port
    addMesh(g, new THREE.CylinderGeometry(0.0052, 0.0052, 0.028, 8), pal.brass, 0.026, 0.026, -0.030, Math.PI / 2, 0, 0, 'AmmoChamberRound');

    addTriggerAssembly(g, pal.polymer, pal.wornSteel, -0.032, 0.032, 0.016);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.084, 0.092, 0.118, 0.22, 0.040);

    // Heavy folding battle-rifle stock with raised cheek rest
    addMesh(g, new THREE.BoxGeometry(0.048, 0.082, 0.24), bodyPaint, 0, -0.004, 0.26);
    addMesh(g, new THREE.BoxGeometry(0.052, 0.020, 0.14), pal.rubberGrip, 0, 0.038, 0.25); // cheek riser
    addMesh(g, new THREE.BoxGeometry(0.050, 0.090, 0.026), pal.rubberGrip, 0, -0.006, 0.382);

    // Functional Phase 5.1 Precision Red-Dot Sight
    opticBuilders.buildOpenReflexSight(g, pal.polymer, receiverMat, optic, overclocked, 0.036, 0.028, 0.072, 0.004);

    if (overclocked) {
      addMesh(g, new THREE.BoxGeometry(0.064, 0.009, 0.30), pal.overclockTrim, 0, 0.028, -0.06);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.088, 0.096], [0, -0.030, -0.30], 'both');
    }
    return g;
  }

  // =========================================================================
  // 8. SENTINEL MARKSMAN / SENTINEL RAIL-X (Cold-War Precision DMR)
  // =========================================================================
  if (id === 'sentinel_marksman') {
    // Precision machined DMR receiver (strictly <= y=0.052 so 4x scope at y=0.098 is clear)
    addMesh(g, new THREE.BoxGeometry(0.062, 0.074, 0.35), receiverMat, 0, 0.010, -0.02);
    addPicatinnyRail(g, pal.blued, 0, 0.048, -0.05, 0.28, 0.024);

    // Side DMR charging handle
    const bolt = new THREE.Group();
    bolt.name = 'BoltHandle';
    addMesh(bolt, new THREE.CylinderGeometry(0.0055, 0.0055, 0.034, 8), pal.wornSteel, 0.042, 0.022, -0.02, 0, 0, Math.PI / 2);
    addMesh(bolt, new THREE.SphereGeometry(0.009, 8, 8), pal.blued, 0.058, 0.022, -0.02);
    g.add(bolt);

    // Ventilated fluted marksman handguard + folded bipod legs underneath
    addMesh(g, new THREE.BoxGeometry(0.056, 0.054, 0.36), pal.polymer, 0, 0.008, -0.34);
    for (let i = 0; i < 5; i++) {
      addMesh(g, new THREE.BoxGeometry(0.060, 0.012, 0.028), pal.blued, 0, 0.018, -0.20 - i * 0.058);
    }
    // Folded bipod legs tucked cleanly below handguard
    addMesh(g, new THREE.CylinderGeometry(0.007, 0.007, 0.20, 8), pal.blued, -0.024, -0.028, -0.39, Math.PI / 2);
    addMesh(g, new THREE.CylinderGeometry(0.007, 0.007, 0.20, 8), pal.blued, 0.024, -0.028, -0.39, Math.PI / 2);

    // Long match-grade fluted barrel + gas block + slotted flash suppressor
    addBarrelWithCrown(g, barrelMat, boreMat, 0.014, 0.64, 0.026, -0.48, 12);
    addMesh(g, new THREE.CylinderGeometry(0.006, 0.006, 0.26, 8), pal.wornSteel, 0, 0.042, -0.38, Math.PI / 2); // gas tube
    addFlashHider(g, pal.blued, boreMat, 0.017, 0.068, 0.026, -0.815);

    // Detachable 8-rd DMR box magazine (animated during reload) with brass witness column
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.036, 0.115, 0.080), pal.blued, 0, -0.082, -0.070);
    addMesh(mag, new THREE.BoxGeometry(0.040, 0.012, 0.084), trimMat, 0, -0.140, -0.070);
    const dmrRounds = new THREE.Group();
    dmrRounds.name = 'AmmoMagRounds';
    const dmrPipGeo = new THREE.BoxGeometry(0.039, 0.009, 0.032);
    for (let i = 0; i < 4; i++) {
      addMesh(dmrRounds, dmrPipGeo, pal.brass, 0, -0.120 + i * 0.024, -0.070);
    }
    mag.add(dmrRounds);
    g.add(mag);
    addMesh(g, new THREE.CylinderGeometry(0.0055, 0.0055, 0.030, 8), pal.brass, 0.028, 0.022, -0.02, Math.PI / 2, 0, 0, 'AmmoChamberRound');

    addTriggerAssembly(g, pal.blued, pal.wornSteel, -0.028, 0.045, 0.016);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.082, 0.105, 0.116, 0.20, 0.040);

    // Skeletonized marksman stock with elevated cheek rest & rubber buttpad
    addMesh(g, new THREE.BoxGeometry(0.046, 0.024, 0.26), pal.polymer, 0, 0.022, 0.26);
    addMesh(g, new THREE.BoxGeometry(0.042, 0.020, 0.24), pal.polymer, 0, -0.044, 0.27, -0.10);
    addMesh(g, new THREE.BoxGeometry(0.050, 0.022, 0.13), pal.rubberGrip, 0, 0.040, 0.25); // cheek pad
    addMesh(g, new THREE.BoxGeometry(0.048, 0.098, 0.028), pal.rubberGrip, 0, -0.012, 0.395);

    // Functional Phase 5.1 4x Marksman Telescopic Scope (exact calibration preserved!)
    opticBuilders.buildTelescopicScope(g, pal.polymer, trimMat, optic, overclocked, 0.032, 0.044, 0.125);

    if (overclocked) {
      addMesh(g, new THREE.BoxGeometry(0.066, 0.008, 0.32), pal.overclockTrim, 0, 0.018, -0.04);
      addMesh(g, new THREE.BoxGeometry(0.008, 0.010, 0.30), pal.overclockTrim, -0.032, 0.018, -0.34);
      addMesh(g, new THREE.BoxGeometry(0.008, 0.010, 0.30), pal.overclockTrim, 0.032, 0.018, -0.34);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.086, 0.108], [0, -0.024, -0.30], 'both');
    }
    return g;
  }

  // =========================================================================
  // 9. VALKYRIE .50 BOLT-ACTION / VALKYRIE RAIL-50 (Anti-Materiel Rifle)
  // =========================================================================
  if (id === 'valkyrie_sniper') {
    // Massive octagonal-profile anti-materiel receiver (strictly <= y=0.052 for 8x scope)
    addMesh(g, new THREE.BoxGeometry(0.072, 0.082, 0.42), receiverMat, 0, 0.008, -0.02);
    addPicatinnyRail(g, pal.blued, 0, 0.050, -0.06, 0.34, 0.026);
    // Heavy ejection port cutout
    addMesh(g, new THREE.BoxGeometry(0.008, 0.030, 0.115), pal.wornSteel, 0.036, 0.018, -0.04);

    // Physical .50 BMG chambered cartridge (visible inside ejection port; cycles with bolt!)
    const chamber50 = new THREE.Group();
    chamber50.name = 'AmmoChamberRound';
    chamber50.position.set(0.033, 0.018, -0.04);
    addMesh(chamber50, new THREE.CylinderGeometry(0.0075, 0.0082, 0.062, 8), pal.brass, 0, 0, 0.008, Math.PI / 2);
    addMesh(chamber50, new THREE.ConeGeometry(0.0072, 0.028, 8), pal.copper, 0, 0, -0.036, -Math.PI / 2);
    g.add(chamber50);
    // Empty dark chamber indicator (visible when 0 rounds remain)
    const emptyChamber = addMesh(g, new THREE.BoxGeometry(0.010, 0.024, 0.105), boreMat, 0.034, 0.018, -0.04, 0, 0, 0, 'AmmoChamberEmpty');
    emptyChamber.visible = false;

    // Articulated Bolt-Action Assembly (lifts & cycles after each shot!)
    const bolt = new THREE.Group();
    bolt.name = 'BoltHandle';
    bolt.position.set(0.036, 0.018, 0.048);
    addMesh(bolt, new THREE.CylinderGeometry(0.011, 0.011, 0.095, 10), pal.wornSteel, -0.010, 0, -0.02, Math.PI / 2);
    addMesh(bolt, new THREE.CylinderGeometry(0.006, 0.006, 0.048, 8), pal.wornSteel, 0.022, -0.004, 0, 0, 0, Math.PI / 2 + 0.25);
    addMesh(bolt, new THREE.SphereGeometry(0.0125, 10, 10), pal.rubberGrip, 0.046, -0.010, 0);
    g.add(bolt);

    // Heavy ventilated anti-materiel chassis shroud + heavy folded bipod
    addMesh(g, new THREE.BoxGeometry(0.064, 0.056, 0.38), pal.polymer, 0, 0.002, -0.38);
    for (let i = 0; i < 5; i++) {
      addMesh(g, new THREE.BoxGeometry(0.068, 0.016, 0.030), pal.blued, 0, 0.010, -0.23 - i * 0.065);
    }
    // Heavy folded bipod legs
    addMesh(g, new THREE.CylinderGeometry(0.009, 0.009, 0.26, 8), pal.blued, -0.030, -0.034, -0.46, Math.PI / 2);
    addMesh(g, new THREE.CylinderGeometry(0.009, 0.009, 0.26, 8), pal.blued, 0.030, -0.034, -0.46, Math.PI / 2);

    // Long heavy fluted .50 BMG barrel + dramatic chevron tank-style muzzle brake
    addBarrelWithCrown(g, barrelMat, boreMat, 0.0185, 0.76, 0.026, -0.54, 14);
    // Heavy twin-chamber chevron muzzle brake
    addMesh(g, new THREE.BoxGeometry(0.064, 0.036, 0.096), overclocked ? pal.overclockMetal : pal.blued, 0, 0.026, -0.925);
    addMesh(g, new THREE.BoxGeometry(0.068, 0.018, 0.022), boreMat, 0, 0.026, -0.902);
    addMesh(g, new THREE.BoxGeometry(0.068, 0.018, 0.022), boreMat, 0, 0.026, -0.946);

    // Large .50 BMG box magazine (animated during reload) with 5-round brass witness pips
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.044, 0.132, 0.108), pal.blued, 0, -0.092, -0.085);
    addMesh(mag, new THREE.BoxGeometry(0.048, 0.014, 0.112), trimMat, 0, -0.158, -0.085);
    const valkRounds = new THREE.Group();
    valkRounds.name = 'AmmoMagRounds';
    const valkPipGeo = new THREE.BoxGeometry(0.047, 0.010, 0.056);
    for (let i = 0; i < 5; i++) {
      addMesh(valkRounds, valkPipGeo, pal.brass, 0, -0.138 + i * 0.022, -0.085);
    }
    mag.add(valkRounds);
    g.add(mag);

    addTriggerAssembly(g, pal.blued, pal.wornSteel, -0.032, 0.065, 0.018);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.088, 0.125, 0.120, 0.20, 0.042);

    // Heavy recoil-absorbing sniper stock with monopod & raised cheek piece
    addMesh(g, new THREE.BoxGeometry(0.056, 0.092, 0.30), pal.polymer, 0, -0.010, 0.30);
    addMesh(g, new THREE.BoxGeometry(0.058, 0.022, 0.15), pal.rubberGrip, 0, 0.042, 0.28);
    addMesh(g, new THREE.BoxGeometry(0.060, 0.104, 0.032), pal.rubberGrip, 0, -0.012, 0.455);

    // Functional Phase 5.1 8x Ballistic Telescopic Scope (exact calibration preserved!)
    opticBuilders.buildTelescopicScope(g, pal.polymer, trimMat, optic, overclocked, 0.034, 0.048, 0.135);

    if (overclocked) {
      // VALKYRIE RAIL-50: refined twin rail-capacitor trim strips along chassis
      addMesh(g, new THREE.BoxGeometry(0.076, 0.009, 0.36), pal.overclockTrim, 0, 0.016, -0.03);
      addMesh(g, new THREE.BoxGeometry(0.008, 0.010, 0.50), pal.overclockTrim, -0.036, 0.014, -0.44);
      addMesh(g, new THREE.BoxGeometry(0.008, 0.010, 0.50), pal.overclockTrim, 0.036, 0.014, -0.44);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.092, 0.128], [0, -0.026, -0.32], 'both');
    }
    return g;
  }

  // =========================================================================
  // 10. VULCAN LMG / VULCAN TEMPEST (Cold-War Squad Automatic Weapon)
  // =========================================================================
  if (id === 'vulcan_lmg') {
    // Heavy riveted steel receiver & hinged top feed tray cover
    addMesh(g, new THREE.BoxGeometry(0.088, 0.092, 0.44), receiverMat, 0, 0.010, -0.035);
    addMesh(g, new THREE.BoxGeometry(0.076, 0.020, 0.28), pal.blued, 0, 0.062, -0.035); // feed tray cover

    // Side charging handle (right side, animated on fire/reload)
    const bolt = new THREE.Group();
    bolt.name = 'BoltHandle';
    addMesh(bolt, new THREE.CylinderGeometry(0.006, 0.006, 0.034, 8), pal.wornSteel, 0.056, 0.016, -0.10, 0, 0, Math.PI / 2);
    addMesh(bolt, new THREE.BoxGeometry(0.016, 0.024, 0.018), pal.rubberGrip, 0.070, 0.016, -0.10);
    g.add(bolt);

    // Perforated steel barrel shroud + heavy quick-change ribbed barrel + flash hider
    addMesh(g, new THREE.BoxGeometry(0.080, 0.070, 0.28), pal.blued, 0, 0.012, -0.34);
    for (let i = 0; i < 5; i++) {
      addMesh(g, new THREE.BoxGeometry(0.084, 0.016, 0.024), pal.parkerized, 0, 0.020, -0.23 - i * 0.052);
    }
    addBarrelWithCrown(g, barrelMat, boreMat, 0.018, 0.52, 0.028, -0.47, 12);
    addFlashHider(g, pal.blued, boreMat, 0.023, 0.068, 0.028, -0.745);
    // Offset barrel-change carry handle (angled right so iron sights remain 100% clear)
    addMesh(g, new THREE.CylinderGeometry(0.005, 0.005, 0.08, 8), pal.wornSteel, 0.044, 0.052, -0.24, 0, 0, -0.55);
    addMesh(g, new THREE.CylinderGeometry(0.010, 0.010, 0.095, 8), pal.polymer, 0.068, 0.066, -0.24, Math.PI / 2);

    // Folded heavy LMG bipod
    addMesh(g, new THREE.CylinderGeometry(0.009, 0.009, 0.24, 8), pal.blued, -0.036, -0.030, -0.40, Math.PI / 2);
    addMesh(g, new THREE.CylinderGeometry(0.009, 0.009, 0.24, 8), pal.blued, 0.036, -0.030, -0.40, Math.PI / 2);

    // 100-rd Military Box/Drum Ammo Pack + dynamic brass ammo belt links + side capacity bar
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.115, 0.118, 0.125), overclocked ? pal.overclockMetal : pal.militaryOd, 0, -0.096, -0.085);
    addMesh(mag, new THREE.BoxGeometry(0.120, 0.018, 0.130), pal.blued, 0, -0.042, -0.085);
    // Exposed brass cartridge belt feeding up left side into feed tray (dynamically synced to ammo!)
    const beltLinks = new THREE.Group();
    beltLinks.name = 'AmmoBeltLinks';
    const beltGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.044, 6);
    for (let i = 0; i < 5; i++) {
      addMesh(beltLinks, beltGeo, pal.brass, -0.054, -0.036 + i * 0.0145, -0.085, Math.PI / 2);
    }
    mag.add(beltLinks);
    // Side ammo level indicator bar on box mag
    addMesh(mag, new THREE.BoxGeometry(0.005, 0.082, 0.016), pal.brass, -0.059, -0.098, -0.055, 0, 0, 0, 'AmmoGaugeBar');
    g.add(mag);

    addTriggerAssembly(g, pal.blued, pal.wornSteel, -0.034, 0.065, 0.018);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.088, 0.125, 0.118, 0.20, 0.046);

    // Heavy tubular LMG stock with folding shoulder rest
    addMesh(g, new THREE.BoxGeometry(0.064, 0.096, 0.24), pal.polymer, 0, -0.008, 0.29);
    addMesh(g, new THREE.BoxGeometry(0.068, 0.104, 0.026), pal.rubberGrip, 0, -0.008, 0.412);

    // Rear open ladder sight (at y=0.084, z=0.05) + hooded front sight post (OpticReticle at z=-0.22)
    addMesh(g, new THREE.BoxGeometry(0.008, 0.018, 0.012), pal.blued, -0.014, 0.082, 0.050);
    addMesh(g, new THREE.BoxGeometry(0.008, 0.018, 0.012), pal.blued, 0.014, 0.082, 0.050);
    addMesh(g, new THREE.TorusGeometry(0.012, 0.0026, 6, 16), pal.blued, 0, 0.084, -0.220);
    addMesh(g, new THREE.BoxGeometry(0.0055, 0.012, 0.006), tritiumMat, 0, 0.083, -0.220, 0, 0, 0, 'OpticReticle');

    if (overclocked) {
      addMesh(g, new THREE.BoxGeometry(0.092, 0.010, 0.36), pal.overclockTrim, 0, 0.024, -0.04);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.092, 0.128], [0, -0.032, -0.32], 'both');
    }
    return g;
  }

  // =========================================================================
  // 11. PROTOTYPE PLASMA CARBINE / ARC-PLASMA OMEGA (Research Dept)
  // =========================================================================
  if (id === 'plasma_carbine') {
    const chassisMat = overclocked ? pal.overclockMetal : pal.researchSlate;
    const coilColor = overclocked ? 0xd078ff : 0x38e8ff;
    const coilEmissive = overclocked ? 0xa040ff : 0x1ac8ee;
    const coilMat = getEnergyMaterial(coilColor, coilEmissive, overclocked ? 1.45 : 1.15);

    // Bolted Cold-War experimental aluminum chassis
    addMesh(g, new THREE.BoxGeometry(0.074, 0.086, 0.40), chassisMat, 0, 0.014, -0.06);
    // Upper copper/steel heat-sink rail assembly (kept <= y=0.060 for clear holo sight)
    addMesh(g, new THREE.BoxGeometry(0.068, 0.016, 0.36), pal.blued, 0, 0.056, -0.20);
    for (let i = 0; i < 6; i++) {
      addMesh(g, new THREE.BoxGeometry(0.082, 0.018, 0.010), pal.copper, 0, 0.042, -0.16 - i * 0.036);
    }

    // Recessed plasma containment core (ProtoCore) inside protective steel ribs
    addMesh(g, new THREE.CylinderGeometry(0.020, 0.020, 0.24, 12), coilMat, 0, 0.014, -0.18, Math.PI / 2, 0, 0, 'ProtoCore');
    addMesh(g, new THREE.BoxGeometry(0.008, 0.010, 0.28), pal.blued, -0.038, 0.022, -0.22);
    addMesh(g, new THREE.BoxGeometry(0.008, 0.010, 0.28), pal.blued, 0.038, 0.022, -0.22);

    // Twin magnetic accelerator rails + rotating focusing ring (ProtoRing1)
    addMesh(g, new THREE.BoxGeometry(0.014, 0.018, 0.26), pal.wornSteel, -0.026, 0.016, -0.34);
    addMesh(g, new THREE.BoxGeometry(0.014, 0.018, 0.26), pal.wornSteel, 0.026, 0.016, -0.34);
    addMesh(g, new THREE.TorusGeometry(0.032, 0.0055, 8, 18), coilMat, 0, 0.014, -0.40, 0, 0, 0, 'ProtoRing1');
    addMesh(g, new THREE.CylinderGeometry(0.020, 0.026, 0.06, 12), pal.blued, 0, 0.014, -0.47, Math.PI / 2);

    // Detachable Plasma Capacitor Cell (WeaponMag, animated on reload) with 6-segment charge bar
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.042, 0.125, 0.072), pal.polymer, 0, -0.082, -0.095, -0.10);
    const plasmaSegs = new THREE.Group();
    plasmaSegs.name = 'AmmoSegments';
    const pSegGeo = new THREE.BoxGeometry(0.046, 0.011, 0.052);
    for (let i = 0; i < 6; i++) {
      addMesh(plasmaSegs, pSegGeo, coilMat, 0, -0.124 + i * 0.016, -0.095, -0.10);
    }
    mag.add(plasmaSegs);
    g.add(mag);

    addTriggerAssembly(g, pal.polymer, pal.wornSteel, -0.030, 0.035, 0.016);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.082, 0.088, 0.115, 0.22, 0.040);
    // Insulated industrial stock with rear battery indicator
    addMesh(g, new THREE.BoxGeometry(0.056, 0.090, 0.23), pal.polymer, 0, -0.008, 0.25);
    addMesh(g, new THREE.BoxGeometry(0.058, 0.096, 0.024), pal.rubberGrip, 0, -0.008, 0.368);

    // Functional Phase 5.1 Plasma Holographic Sight
    opticBuilders.buildHoloSight(g, pal.polymer, chassisMat, optic, overclocked, 0.038, 0.030, 0.052);

    if (overclocked) {
      // ARC-PLASMA OMEGA: restrained arc-conduit vanes & secondary harmonic ring
      addMesh(g, new THREE.BoxGeometry(0.010, 0.030, 0.30), pal.overclockTrim, -0.052, 0.024, -0.26, 0, 0, 0.20, 'OverclockFinL');
      addMesh(g, new THREE.BoxGeometry(0.010, 0.030, 0.30), pal.overclockTrim, 0.052, 0.024, -0.26, 0, 0, -0.20, 'OverclockFinR');
      addMesh(g, new THREE.TorusGeometry(0.048, 0.006, 8, 18), pal.overclockTrim, 0, 0.020, -0.47, 0, 0, 0, 'ProtoRing2');
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.086, 0.092], [0, -0.024, -0.28], 'both');
    }
    return g;
  }

  // =========================================================================
  // 12. CRYO-VORTEX PROJECTOR / ABSOLUTE ZERO CORE (Cryo Research Dept)
  // =========================================================================
  if (id === 'cryo_vortex') {
    const chassisMat = overclocked ? pal.overclockMetal : pal.researchSlate;
    const frostColor = overclocked ? 0xd8ffff : 0x8ceeff;
    const frostEmissive = overclocked ? 0x52e8ff : 0x22b8e0;
    const frostMat = getEnergyMaterial(frostColor, frostEmissive, overclocked ? 1.45 : 1.10);

    // Heavy bolted cryogenic pressure housing
    addMesh(g, new THREE.BoxGeometry(0.084, 0.096, 0.36), chassisMat, 0, 0.014, -0.03);
    addMesh(g, new THREE.BoxGeometry(0.072, 0.016, 0.30), pal.blued, 0, 0.062, -0.06); // top manifold plate
    // Insulated emitter barrel & stepped cryogenic diffuser nozzle
    addMesh(g, new THREE.CylinderGeometry(0.034, 0.040, 0.26, 14), pal.polymer, 0, 0.022, -0.30, Math.PI / 2);
    addMesh(g, new THREE.CylinderGeometry(0.052, 0.034, 0.11, 14), pal.wornSteel, 0, 0.022, -0.47, Math.PI / 2);
    addMesh(g, new THREE.CylinderGeometry(0.038, 0.026, 0.04, 14), boreMat, 0, 0.022, -0.51, Math.PI / 2);

    // Rotating cryogenic turbine rings & crystal core
    addMesh(g, new THREE.TorusGeometry(0.048, 0.007, 8, 18), frostMat, 0, 0.022, -0.43, 0, 0, 0, 'ProtoRing1');
    addMesh(g, new THREE.TorusGeometry(0.040, 0.006, 8, 18), frostMat, 0, 0.022, -0.32, 0, 0, 0, 'ProtoRing2');
    addMesh(g, new THREE.OctahedronGeometry(0.024, 0), frostMat, 0, 0.022, -0.47, 0, 0, 0, 'ProtoCore');

    // Dual pressurized liquid-nitrogen side canisters with brass pressure valves & dynamic fill columns
    const buildCanister = (side: number, name: string, fillName: string) => {
      const can = new THREE.Group();
      can.name = name;
      can.position.set(side * 0.062, -0.008, -0.12);
      addMesh(can, new THREE.CylinderGeometry(0.022, 0.022, 0.22, 12), pal.wornSteel, 0, 0, 0, Math.PI / 2);
      addMesh(can, new THREE.CylinderGeometry(0.019, 0.019, 0.13, 12), boreMat, 0, 0, 0, Math.PI / 2); // recessed dark glass back
      addMesh(can, new THREE.CylinderGeometry(0.0185, 0.0185, 0.125, 12), frostMat, 0, 0, 0, Math.PI / 2, 0, 0, fillName); // dynamic frost fill
      addMesh(can, new THREE.CylinderGeometry(0.014, 0.014, 0.026, 10), pal.brass, 0, 0, 0.115, Math.PI / 2); // brass valve
      addMesh(can, new THREE.TorusGeometry(0.024, 0.0035, 6, 14), pal.blued, 0, 0, -0.06);
      addMesh(can, new THREE.TorusGeometry(0.024, 0.0035, 6, 14), pal.blued, 0, 0, 0.06);
      g.add(can);
    };
    buildCanister(-1, 'ProtoCanL', 'AmmoCryoFillL');
    buildCanister(1, 'ProtoCanR', 'AmmoCryoFillR');

    addTriggerAssembly(g, pal.polymer, pal.wornSteel, -0.032, 0.035, 0.016);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.084, 0.088, 0.118, 0.22, 0.042);
    addMesh(g, new THREE.BoxGeometry(0.060, 0.092, 0.22), pal.polymer, 0, -0.008, 0.24);
    addMesh(g, new THREE.BoxGeometry(0.062, 0.098, 0.024), pal.rubberGrip, 0, -0.008, 0.354);

    // Functional Phase 5.1 Cryo Holographic Sight
    opticBuilders.buildHoloSight(g, pal.polymer, chassisMat, optic, overclocked, 0.040, 0.030, 0.052);

    if (overclocked) {
      addMesh(g, new THREE.BoxGeometry(0.010, 0.032, 0.24), pal.overclockTrim, -0.054, 0.048, -0.34, 0, 0, 0.42);
      addMesh(g, new THREE.BoxGeometry(0.010, 0.032, 0.24), pal.overclockTrim, 0.054, 0.048, -0.34, 0, 0, -0.42);
      addMesh(g, new THREE.TorusGeometry(0.060, 0.0055, 8, 18), frostMat, 0, 0.022, -0.50);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.088, 0.092], [0, -0.032, -0.28], 'both');
    }
    return g;
  }

  // =========================================================================
  // 13. SINGULARITY RIFT LAUNCHER / EVENT HORIZON MK-II (Black-Budget Dept)
  // =========================================================================
  if (id === 'singularity_rift') {
    const chassisMat = overclocked ? pal.overclockMetal : pal.parkerized;
    const voidCoreMat = getEnergyMaterial(0x1a0628, overclocked ? 0xff4ae8 : 0x9c32ff, overclocked ? 1.85 : 1.40);
    const ringGlowMat = getEnergyMaterial(overclocked ? 0xff70eb : 0xb85cff, overclocked ? 0xe040d0 : 0x8a2be2, overclocked ? 1.35 : 1.0);
    const faradayMat = overclocked ? pal.brass : pal.copper;

    // Heavy lead-shielded angular containment body
    addMesh(g, new THREE.BoxGeometry(0.094, 0.108, 0.40), chassisMat, 0, 0.014, -0.02);
    // Top Faraday stabilizer rail (<= y=0.079 for holo sight clearance)
    addMesh(g, new THREE.BoxGeometry(0.098, 0.016, 0.34), faradayMat, 0, 0.072, -0.05);
    // Side industrial containment ribs
    for (let i = 0; i < 4; i++) {
      addMesh(g, new THREE.BoxGeometry(0.102, 0.044, 0.016), pal.blued, 0, 0.014, 0.08 - i * 0.065);
    }

    // 3 Counter-rotating magnetic accelerator rings
    addMesh(g, new THREE.TorusGeometry(0.052, 0.008, 8, 18), ringGlowMat, 0, 0.022, -0.26, 0, 0, 0, 'ProtoRing1');
    addMesh(g, new THREE.TorusGeometry(0.060, 0.008, 8, 18), ringGlowMat, 0, 0.022, -0.36, 0, 0, 0, 'ProtoRing2');
    addMesh(g, new THREE.TorusGeometry(0.052, 0.0075, 8, 18), faradayMat, 0, 0.022, -0.46, 0, 0, 0, 'ProtoRing3');

    // Triple articulated emitter prongs with copper coil collars
    const prongPositions: Array<[number, number]> = [
      [-0.054, 0.022],
      [0.054, 0.022],
      [0, -0.036],
    ];
    for (const [px, py] of prongPositions) {
      addMesh(g, new THREE.BoxGeometry(0.016, 0.016, 0.30), pal.blued, px, py, -0.37);
      addMesh(g, new THREE.BoxGeometry(0.020, 0.020, 0.036), pal.copper, px, py, -0.46);
    }

    // Hovering gravity-well singularity core
    addMesh(g, new THREE.OctahedronGeometry(overclocked ? 0.038 : 0.032, 1), voidCoreMat, 0, 0.022, -0.42, 0, 0, 0, 'ProtoCore');

    // Rear containment battery pack (WeaponMag) with 1-charge (base) / 2-charge (Overclock) rings
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.CylinderGeometry(0.026, 0.026, 0.11, 12), pal.blued, 0, -0.072, -0.08);
    const singSegs = new THREE.Group();
    singSegs.name = 'AmmoSegments';
    const chargeCount = overclocked ? 2 : 1;
    for (let i = 0; i < chargeCount; i++) {
      const cy = chargeCount === 1 ? -0.072 : -0.092 + i * 0.040;
      addMesh(singSegs, new THREE.TorusGeometry(0.028, 0.0045, 6, 14), ringGlowMat, 0, cy, -0.08, Math.PI / 2);
    }
    mag.add(singSegs);
    g.add(mag);

    addTriggerAssembly(g, pal.polymer, pal.wornSteel, -0.036, 0.045, 0.018);
    addPistolGrip(g, pal.polymer, pal.rubberGrip, -0.088, 0.105, 0.122, 0.20, 0.046);
    addMesh(g, new THREE.BoxGeometry(0.070, 0.102, 0.24), pal.polymer, 0, -0.006, 0.26);
    addMesh(g, new THREE.BoxGeometry(0.074, 0.108, 0.026), pal.rubberGrip, 0, -0.006, 0.382);

    // Functional Phase 5.1 Singularity Holographic Sight
    opticBuilders.buildHoloSight(g, pal.polymer, faradayMat, optic, overclocked, 0.042, 0.032, 0.052);

    if (overclocked) {
      addMesh(g, new THREE.TorusGeometry(0.072, 0.0055, 8, 20), pal.brass, 0, 0.022, -0.42, Math.PI / 3);
      addMesh(g, new THREE.BoxGeometry(0.012, 0.042, 0.30), pal.brass, -0.066, 0.034, -0.28, 0, 0, 0.28);
      addMesh(g, new THREE.BoxGeometry(0.012, 0.042, 0.30), pal.brass, 0.066, 0.034, -0.28, 0, 0, -0.28);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.092, 0.108], [0, -0.044, -0.28], 'both');
    }
    return g;
  }

  // =========================================================================
  // 14. VORTEX PULSE PISTOL / VORTEX PULSE PISTOL – OVERDRIVE (1980s Retro Ray)
  // =========================================================================
  if (id === 'vortex_pulse_pistol') {
    const bodyChrome = overclocked ? pal.overclockMetal : pal.chrome;
    const darkAlloy = pal.blued;
    const emeraldGlow = getEnergyMaterial(
      overclocked ? 0x66ffcc : 0x4dff88,
      overclocked ? 0x00e899 : 0x22d860,
      overclocked ? 1.55 : 1.25
    );
    const chamberGlass = getEnergyMaterial(
      overclocked ? 0x88ffdd : 0x77ffaa,
      overclocked ? 0x00d888 : 0x18b850,
      overclocked ? 1.1 : 0.85,
      0.78
    );

    // Tapered machined aluminum upper housing & anodized lower frame
    addMesh(g, new THREE.CylinderGeometry(0.033, 0.042, 0.23, 16), bodyChrome, 0, 0.024, -0.04, Math.PI / 2);
    addMesh(g, new THREE.BoxGeometry(0.058, 0.040, 0.20), darkAlloy, 0, -0.012, -0.02);
    // Tapered retro-industrial emitter barrel cone
    addMesh(g, new THREE.CylinderGeometry(0.016, 0.029, 0.22, 16), bodyChrome, 0, 0.024, -0.26, Math.PI / 2);
    // Three ribbed cooling / accelerator rings
    addMesh(g, new THREE.TorusGeometry(0.033, 0.0055, 8, 18), emeraldGlow, 0, 0.024, -0.19, 0, 0, 0, 'ProtoRing1');
    addMesh(g, new THREE.TorusGeometry(0.028, 0.005, 8, 18), pal.wornSteel, 0, 0.024, -0.25, 0, 0, 0, 'ProtoRing2');
    addMesh(g, new THREE.TorusGeometry(0.023, 0.005, 8, 18), emeraldGlow, 0, 0.024, -0.31, 0, 0, 0, 'ProtoRing3');

    // Flared emitter muzzle dish + glowing energy orb core
    addMesh(g, new THREE.CylinderGeometry(0.028, 0.016, 0.045, 14), darkAlloy, 0, 0.024, -0.38, Math.PI / 2);
    addMesh(g, new THREE.OctahedronGeometry(overclocked ? 0.020 : 0.017, 1), emeraldGlow, 0, 0.024, -0.40, 0, 0, 0, 'ProtoCore');

    // Restrained emerald side conduit rails with machined clamps
    addMesh(g, new THREE.BoxGeometry(0.007, 0.010, 0.22), emeraldGlow, -0.036, 0.022, -0.10);
    addMesh(g, new THREE.BoxGeometry(0.007, 0.010, 0.22), emeraldGlow, 0.036, 0.022, -0.10);
    addMesh(g, new THREE.BoxGeometry(0.080, 0.016, 0.018), darkAlloy, 0, 0.022, -0.06);
    addMesh(g, new THREE.BoxGeometry(0.078, 0.016, 0.018), darkAlloy, 0, 0.022, -0.15);

    // Articulated Hinged Top Energy Chamber (animated during reload!)
    const chamberPivot = new THREE.Group();
    chamberPivot.name = 'VortexChamber';
    chamberPivot.position.set(0, 0.052, -0.06);
    addMesh(chamberPivot, new THREE.BoxGeometry(0.054, 0.022, 0.14), bodyChrome, 0, 0.011, 0);
    addMesh(chamberPivot, new THREE.BoxGeometry(0.058, 0.006, 0.022), darkAlloy, 0, 0.012, 0.065); // latch clasp
    addMesh(chamberPivot, new THREE.CylinderGeometry(0.011, 0.011, 0.11, 10), emeraldGlow, -0.014, 0, 0, Math.PI / 2, 0, 0, 'VortexCell1');
    addMesh(chamberPivot, new THREE.CylinderGeometry(0.011, 0.011, 0.11, 10), chamberGlass, 0.014, 0, 0, Math.PI / 2, 0, 0, 'VortexCell2');
    g.add(chamberPivot);

    // Functional Phase 5.1 Retro Circular Ring Optic (exact coordinates preserved!)
    opticBuilders.buildRingOptic(g, bodyChrome, optic, overclocked, 0.022);

    // Trigger assembly + ergonomic swept retro grip + rear 5-segment LED charge meter
    addTriggerAssembly(g, darkAlloy, pal.wornSteel, -0.024, -0.015, 0.015);
    addPistolGrip(g, darkAlloy, pal.rubberGrip, -0.092, 0.058, 0.125, 0.28, 0.038);
    addMesh(g, new THREE.BoxGeometry(0.030, 0.012, 0.008), boreMat, 0, 0.024, 0.078);
    const vortexSegs = new THREE.Group();
    vortexSegs.name = 'AmmoSegments';
    const vSegGeo = new THREE.BoxGeometry(0.004, 0.008, 0.006);
    for (let i = 0; i < 5; i++) {
      addMesh(vortexSegs, vSegGeo, emeraldGlow, -0.011 + i * 0.0055, 0.024, 0.082);
    }
    g.add(vortexSegs);

    if (overclocked) {
      addMesh(g, new THREE.BoxGeometry(0.008, 0.026, 0.22), emeraldGlow, -0.044, 0.040, -0.20, 0, 0, 0.30);
      addMesh(g, new THREE.BoxGeometry(0.008, 0.026, 0.22), emeraldGlow, 0.044, 0.040, -0.20, 0, 0, -0.30);
      addMesh(g, new THREE.TorusGeometry(0.038, 0.0045, 8, 20), emeraldGlow, 0, 0.024, -0.38);
    }

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.094, 0.062], null, 'right');
    }
    return g;
  }

  // =========================================================================
  // 15. XR-9 RESONANCE EMITTER & FOUR-PATH UPGRADE VARIANTS
  // Preserves the iconic Cold-War XR-9 silhouette while giving Borealis, Voltaic,
  // Helios, and Singularity unmistakable variant-specific components & materials.
  // 4-tier LOD optimization: Ultra, Medium, Low, Potato / Chromebook
  // =========================================================================
  if (
    id === 'xr9_resonance' ||
    id === 'xr9_borealis' ||
    id === 'xr9_voltaic' ||
    id === 'xr9_helios' ||
    id === 'xr9_singularity'
  ) {
    const lod: Xr9LodTier = resolveXr9LodTier(graphicsPreset);
    const segCyl = lod === 'ultra' ? 16 : lod === 'medium' ? 12 : lod === 'low' ? 10 : 8;
    const segTorus = lod === 'ultra' ? 18 : lod === 'medium' ? 14 : lod === 'low' ? 10 : 8;
    const coilCount = lod === 'ultra' ? 5 : lod === 'medium' ? 4 : 3;

    const variantKey =
      id === 'xr9_borealis'
        ? 'borealis'
        : id === 'xr9_voltaic'
        ? 'voltaic'
        : id === 'xr9_helios'
        ? 'helios'
        : id === 'xr9_singularity'
        ? 'singularity'
        : 'base';

    // Variant-specific cached stencil markings & analog gauge
    const markingsMat = getXr9MarkingsMaterial(variantKey);
    const gaugeMat = getXr9AnalogGaugeMaterial();

    // Variant-specific palette, core emissive, and glass tint
    const receiverMat =
      variantKey === 'borealis'
        ? pal.researchSlate
        : variantKey === 'voltaic'
        ? pal.parkerized
        : variantKey === 'helios'
        ? pal.blued
        : variantKey === 'singularity'
        ? pal.polymer
        : pal.parkerized;
    const trimAccentMat =
      variantKey === 'borealis'
        ? pal.chrome
        : variantKey === 'voltaic'
        ? pal.brass
        : variantKey === 'helios'
        ? pal.copper
        : variantKey === 'singularity'
        ? pal.wornSteel
        : pal.blued;

    const glassTintHex =
      variantKey === 'borealis'
        ? 0xc4f6ff
        : variantKey === 'voltaic'
        ? 0x8cc8ff
        : variantKey === 'helios'
        ? 0xffc88a
        : variantKey === 'singularity'
        ? 0xc298ff
        : 0xaad6e2;

    const tubeGlassMat = new THREE.MeshStandardMaterial({
      color: glassTintHex,
      roughness: variantKey === 'borealis' ? 0.24 : 0.16,
      metalness: 0.15,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });

    const cathodeFilamentMat =
      variantKey === 'borealis'
        ? getEnergyMaterial(0xbef7ff, 0x4ad8f5, 1.55)
        : variantKey === 'voltaic'
        ? getEnergyMaterial(0x7cc8ff, 0x2a8cff, 1.65)
        : variantKey === 'helios'
        ? getEnergyMaterial(0xffb84d, 0xff5a12, 1.75)
        : variantKey === 'singularity'
        ? getEnergyMaterial(0xc88aff, 0x7c2eff, 1.70)
        : getEnergyMaterial(0xffb454, 0xe88628, 1.35);

    const resonanceCoreMat =
      variantKey === 'borealis'
        ? getEnergyMaterial(0x6ce8ff, 0x30b4d8, 1.25)
        : variantKey === 'voltaic'
        ? getEnergyMaterial(0xffe066, 0x3c9aff, 1.35)
        : variantKey === 'helios'
        ? getEnergyMaterial(0xff7b29, 0xe64510, 1.35)
        : variantKey === 'singularity'
        ? getEnergyMaterial(0xa462ff, 0x6c24e0, 1.40)
        : getEnergyMaterial(0x58d8e8, 0x269eb4, 1.05);

    const cellStripMat =
      variantKey === 'borealis'
        ? getEnergyMaterial(0x8af0ff, 0x3ab8dc, 1.10)
        : variantKey === 'voltaic'
        ? getEnergyMaterial(0x66b8ff, 0x2e7ae6, 1.15)
        : variantKey === 'helios'
        ? getEnergyMaterial(0xff9238, 0xd84c14, 1.15)
        : variantKey === 'singularity'
        ? getEnergyMaterial(0xb97aff, 0x6f2ee0, 1.20)
        : getEnergyMaterial(0x62e2f2, 0x2898ae, 0.95);

    // 1. Heavy Dark Industrial Steel Receiver (shared XR-9 silhouette)
    addMesh(g, new THREE.BoxGeometry(0.074, 0.082, 0.34), receiverMat, 0, 0.012, -0.01);
    addMesh(g, new THREE.BoxGeometry(0.064, 0.016, 0.31), trimAccentMat, 0, 0.056, -0.02);
    addMesh(g, new THREE.BoxGeometry(0.066, 0.026, 0.25), pal.blued, 0, -0.030, -0.01);

    // Bolted reinforcement plates & variant stencil markings on left & right receiver flanks
    if (lod !== 'potato') {
      addMesh(g, new THREE.BoxGeometry(0.004, 0.056, 0.20), markingsMat, -0.0385, 0.014, 0.015, 0, Math.PI, 0, 'Xr9MarkingL');
      addMesh(g, new THREE.BoxGeometry(0.004, 0.056, 0.20), markingsMat, 0.0385, 0.014, 0.015, 0, 0, 0, 'Xr9MarkingR');
    } else {
      addMesh(g, new THREE.BoxGeometry(0.078, 0.044, 0.18), trimAccentMat, 0, 0.014, 0.015);
    }

    // 2. Heavy Mechanical Charging / Vent Lever (left side, animated on fire & reload)
    const bolt = new THREE.Group();
    bolt.name = 'BoltHandle';
    addMesh(bolt, new THREE.CylinderGeometry(0.006, 0.006, 0.038, 8), pal.wornSteel, -0.046, 0.030, -0.09, 0, 0, Math.PI / 2);
    addMesh(bolt, new THREE.BoxGeometry(0.016, 0.022, 0.020), variantKey === 'helios' ? pal.copper : pal.bakelite, -0.064, 0.030, -0.09);
    g.add(bolt);

    // 3. Protected Vacuum-Tube / Variant Resonance Core
    addMesh(g, new THREE.BoxGeometry(0.060, 0.050, 0.15), pal.polymer, 0, 0.016, -0.22);
    addMesh(g, new THREE.CylinderGeometry(0.018, 0.018, 0.135, segCyl), tubeGlassMat, 0, 0.018, -0.22, Math.PI / 2, 0, 0, 'Xr9VacuumGlass');
    if (variantKey === 'borealis') {
      // Crystalline faceted cryo condenser core
      addMesh(g, new THREE.CylinderGeometry(0.009, 0.009, 0.12, 6), cathodeFilamentMat, 0, 0.018, -0.22, Math.PI / 2, 0, 0, 'ProtoCore');
    } else if (variantKey === 'singularity') {
      // Suspended gravimetric singularity core orb + counter-rotating gimbal rings
      addMesh(g, new THREE.OctahedronGeometry(0.014, 1), cathodeFilamentMat, 0, 0.018, -0.22, 0, 0, 0, 'ProtoCore');
      addMesh(g, new THREE.TorusGeometry(0.024, 0.0032, 6, segTorus), resonanceCoreMat, 0, 0.018, -0.22, 0, 0, 0, 'ProtoRing2');
      if (lod !== 'potato') {
        addMesh(g, new THREE.TorusGeometry(0.029, 0.0026, 6, segTorus), pal.wornSteel, 0, 0.018, -0.22, Math.PI / 3, 0, 0, 'ProtoRing3');
      }
    } else {
      addMesh(g, new THREE.CylinderGeometry(0.008, 0.008, 0.115, segCyl), cathodeFilamentMat, 0, 0.018, -0.22, Math.PI / 2, 0, 0, 'ProtoCore');
    }
    const socketMat = variantKey === 'borealis' ? pal.chrome : variantKey === 'singularity' ? pal.wornSteel : pal.brass;
    addMesh(g, new THREE.CylinderGeometry(0.011, 0.011, 0.022, segCyl), socketMat, 0, 0.018, -0.154, Math.PI / 2);
    addMesh(g, new THREE.CylinderGeometry(0.011, 0.011, 0.022, segCyl), socketMat, 0, 0.018, -0.286, Math.PI / 2);

    // Protective cage bars around core
    addMesh(g, new THREE.BoxGeometry(0.008, 0.008, 0.16), trimAccentMat, -0.036, 0.042, -0.22);
    addMesh(g, new THREE.BoxGeometry(0.008, 0.008, 0.16), trimAccentMat, 0.036, 0.042, -0.22);
    addMesh(g, new THREE.BoxGeometry(0.008, 0.008, 0.16), trimAccentMat, -0.036, -0.006, -0.22);
    addMesh(g, new THREE.BoxGeometry(0.008, 0.008, 0.16), trimAccentMat, 0.036, -0.006, -0.22);

    // 4. Heavy Accelerator Barrel + Variant-Specific Emitter Assembly
    addBarrelWithCrown(g, pal.blued, boreMat, 0.016, 0.34, 0.018, -0.44, segCyl);
    addMesh(g, new THREE.BoxGeometry(0.010, 0.014, 0.30), receiverMat, -0.034, 0.018, -0.43);
    addMesh(g, new THREE.BoxGeometry(0.010, 0.014, 0.30), receiverMat, 0.034, 0.018, -0.43);

    const coilStartZ = -0.315;
    const coilSpan = 0.21;
    const coilStep = coilCount > 1 ? coilSpan / (coilCount - 1) : 0;

    if (variantKey === 'borealis') {
      // Cryogenic twin frost-coolant feed tubes + frosted condenser collars + hexagonal shard diffuser
      addMesh(g, new THREE.CylinderGeometry(0.007, 0.007, 0.28, segCyl), resonanceCoreMat, -0.044, 0.024, -0.43, Math.PI / 2, 0, 0, 'ProtoCanL');
      addMesh(g, new THREE.CylinderGeometry(0.007, 0.007, 0.28, segCyl), resonanceCoreMat, 0.044, 0.024, -0.43, Math.PI / 2, 0, 0, 'ProtoCanR');
      for (let i = 0; i < coilCount; i++) {
        const cz = coilStartZ - i * coilStep;
        addMesh(g, new THREE.CylinderGeometry(0.028, 0.028, 0.014, 6), pal.chrome, 0, 0.018, cz, Math.PI / 2);
      }
      // Flared hexagonal cryo-shard diffuser nozzle
      addMesh(g, new THREE.CylinderGeometry(0.032, 0.022, 0.058, 6), pal.researchSlate, 0, 0.018, -0.605, Math.PI / 2);
      addMesh(g, new THREE.TorusGeometry(0.028, 0.0042, 6, 6), resonanceCoreMat, 0, 0.018, -0.630, 0, 0, 0, 'ProtoRing1');
    } else if (variantKey === 'voltaic') {
      // Heavy copper Tesla coil windings + ceramic insulator discs + twin arc-discharge prongs
      for (let i = 0; i < coilCount; i++) {
        const cz = coilStartZ - i * coilStep;
        const radius = 0.030 - i * 0.0012;
        if (lod === 'potato') {
          addMesh(g, new THREE.CylinderGeometry(radius, radius, 0.024, segCyl), pal.copper, 0, 0.018, cz, Math.PI / 2);
        } else {
          addMesh(g, new THREE.TorusGeometry(radius, 0.0076, 6, segTorus), pal.copper, 0, 0.018, cz);
          addMesh(g, new THREE.TorusGeometry(radius + 0.003, 0.0028, 6, segTorus), pal.brass, 0, 0.018, cz + 0.012);
        }
      }
      // Twin high-voltage Tesla emitter prongs flanking the muzzle
      addMesh(g, new THREE.BoxGeometry(0.008, 0.012, 0.11), pal.brass, -0.028, 0.018, -0.635);
      addMesh(g, new THREE.BoxGeometry(0.008, 0.012, 0.11), pal.brass, 0.028, 0.018, -0.635);
      addMesh(g, new THREE.SphereGeometry(0.007, 8, 8), resonanceCoreMat, -0.028, 0.018, -0.692);
      addMesh(g, new THREE.SphereGeometry(0.007, 8, 8), resonanceCoreMat, 0.028, 0.018, -0.692);
      addMesh(g, new THREE.TorusGeometry(0.023, 0.0042, 6, segTorus), resonanceCoreMat, 0, 0.018, -0.618, 0, 0, 0, 'ProtoRing1');
    } else if (variantKey === 'helios') {
      // Louvered bronze thermal heat-sink shroud + pressurized plasma vent canisters + flared thermal nozzle
      addMesh(g, new THREE.BoxGeometry(0.056, 0.010, 0.26), pal.copper, 0, 0.044, -0.43);
      for (let i = 0; i < coilCount; i++) {
        const cz = coilStartZ - i * coilStep;
        addMesh(g, new THREE.BoxGeometry(0.068, 0.042, 0.014), pal.copper, 0, 0.018, cz);
        if (lod !== 'potato') {
          addMesh(g, new THREE.BoxGeometry(0.052, 0.008, 0.018), resonanceCoreMat, 0, 0.018, cz - 0.014);
        }
      }
      // Twin side thermal vent canisters
      addMesh(g, new THREE.CylinderGeometry(0.011, 0.011, 0.16, segCyl), pal.copper, -0.048, 0.006, -0.36, Math.PI / 2, 0, 0, 'ProtoCanL');
      addMesh(g, new THREE.CylinderGeometry(0.011, 0.011, 0.16, segCyl), pal.copper, 0.048, 0.006, -0.36, Math.PI / 2, 0, 0, 'ProtoCanR');
      // Heavy flared thermal plasma muzzle bell
      addMesh(g, new THREE.CylinderGeometry(0.030, 0.020, 0.054, segCyl), pal.blued, 0, 0.018, -0.605, Math.PI / 2);
      addMesh(g, new THREE.TorusGeometry(0.026, 0.0048, 6, segTorus), resonanceCoreMat, 0, 0.018, -0.628, 0, 0, 0, 'ProtoRing1');
    } else if (variantKey === 'singularity') {
      // Dark magnetic containment rings + tripartite gravity-shear focal prongs
      for (let i = 0; i < coilCount; i++) {
        const cz = coilStartZ - i * coilStep;
        const radius = 0.029 - i * 0.001;
        if (lod === 'potato') {
          addMesh(g, new THREE.CylinderGeometry(radius, radius, 0.018, segCyl), pal.wornSteel, 0, 0.018, cz, Math.PI / 2);
        } else {
          addMesh(g, new THREE.TorusGeometry(radius, 0.006, 6, segTorus), pal.wornSteel, 0, 0.018, cz);
        }
      }
      // Tripartite gravity-shear focal prongs around the muzzle
      for (let pIdx = 0; pIdx < 3; pIdx++) {
        const ang = (pIdx / 3) * Math.PI * 2 + Math.PI / 6;
        const px = Math.cos(ang) * 0.028;
        const py = 0.018 + Math.sin(ang) * 0.028;
        addMesh(g, new THREE.BoxGeometry(0.009, 0.009, 0.10), pal.wornSteel, px, py, -0.63);
        addMesh(g, new THREE.BoxGeometry(0.006, 0.006, 0.022), resonanceCoreMat, px, py, -0.682);
      }
      addMesh(g, new THREE.TorusGeometry(0.024, 0.0042, 6, segTorus), resonanceCoreMat, 0, 0.018, -0.618, 0, 0, 0, 'ProtoRing1');
    } else {
      // Base XR-9: Exposed wound copper resonance coils + industrial crown
      for (let i = 0; i < coilCount; i++) {
        const cz = coilStartZ - i * coilStep;
        const radius = 0.028 - i * 0.0012;
        if (lod === 'potato') {
          addMesh(g, new THREE.CylinderGeometry(radius, radius, 0.022, segCyl), pal.copper, 0, 0.018, cz, Math.PI / 2);
        } else {
          addMesh(g, new THREE.TorusGeometry(radius, 0.0072, 6, segTorus), pal.copper, 0, 0.018, cz);
          if (lod === 'ultra') {
            addMesh(g, new THREE.TorusGeometry(radius + 0.002, 0.0024, 6, segTorus), pal.brass, 0, 0.018, cz + 0.010);
          }
        }
      }
      addMesh(g, new THREE.CylinderGeometry(0.024, 0.021, 0.044, segCyl), pal.blued, 0, 0.018, -0.60, Math.PI / 2);
      addMesh(g, new THREE.TorusGeometry(0.022, 0.0038, 6, segTorus), resonanceCoreMat, 0, 0.018, -0.618, 0, 0, 0, 'ProtoRing1');
    }

    // 5. Visible Analog Gauges & Mechanical Adjustment Components
    const gaugeHousing = new THREE.Group();
    gaugeHousing.name = 'Xr9AnalogGauge';
    gaugeHousing.position.set(-0.044, 0.042, 0.118);
    gaugeHousing.rotation.set(0.12, -0.22, 0.14);
    addMesh(gaugeHousing, new THREE.CylinderGeometry(0.018, 0.019, 0.014, segCyl), socketMat, 0, 0, 0, Math.PI / 2);
    addMesh(gaugeHousing, new THREE.CircleGeometry(0.0155, segCyl), gaugeMat, 0, 0, 0.0075);
    const needlePivot = new THREE.Group();
    needlePivot.name = 'Xr9GaugeNeedle';
    needlePivot.position.set(0, -0.004, 0.0085);
    addMesh(needlePivot, new THREE.BoxGeometry(0.0018, 0.013, 0.001), pal.shellRed, 0, 0.005, 0);
    gaugeHousing.add(needlePivot);
    g.add(gaugeHousing);

    if (lod !== 'potato') {
      addMesh(g, new THREE.CylinderGeometry(0.010, 0.010, 0.014, 10), socketMat, 0.042, 0.026, -0.06, 0, 0, Math.PI / 2);
      addMesh(g, new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8), pal.wornSteel, 0.042, 0.004, -0.03, 0, 0, Math.PI / 2);
      if (lod === 'ultra' || lod === 'medium') {
        addMesh(g, new THREE.CylinderGeometry(0.013, 0.013, 0.012, segCyl), socketMat, 0.041, 0.030, 0.065, 0, 0, Math.PI / 2);
        const leadMat = variantKey === 'borealis' ? pal.chrome : variantKey === 'singularity' ? pal.wornSteel : pal.copper;
        addMesh(g, new THREE.CylinderGeometry(0.004, 0.004, 0.18, 6), leadMat, -0.040, -0.016, -0.24, Math.PI / 2);
        addMesh(g, new THREE.CylinderGeometry(0.004, 0.004, 0.18, 6), leadMat, 0.040, -0.016, -0.24, Math.PI / 2);
      }
    }

    // Insulated Cold-War ribbed polymer foregrip cradle
    addMesh(g, new THREE.BoxGeometry(0.054, 0.034, 0.20), pal.polymer, 0, -0.028, -0.32);
    if (lod === 'ultra' || lod === 'medium') {
      for (let i = 0; i < 4; i++) {
        addMesh(g, new THREE.BoxGeometry(0.058, 0.010, 0.018), pal.rubberGrip, 0, -0.032, -0.245 - i * 0.046);
      }
    }

    // 6. Detachable Resonance Cell Magazine (WeaponMag, 6-segment variant-tinted charge bar synced to ammo!)
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.044, 0.128, 0.076), pal.researchSlate, 0, -0.094, -0.092, -0.08);
    addMesh(mag, new THREE.BoxGeometry(0.048, 0.016, 0.080), socketMat, 0, -0.156, -0.098, -0.08);
    const xr9Segs = new THREE.Group();
    xr9Segs.name = 'AmmoSegments';
    const xrSegGeo = new THREE.BoxGeometry(0.047, 0.011, 0.016);
    for (let i = 0; i < 6; i++) {
      const sy = -0.138 + i * 0.016;
      const sz = -0.065 + i * 0.0013;
      addMesh(xr9Segs, xrSegGeo, cellStripMat, 0, sy, sz, -0.08);
    }
    mag.add(xr9Segs);
    g.add(mag);
    addMesh(g, new THREE.BoxGeometry(0.054, 0.034, 0.088), pal.blued, 0, -0.036, -0.090);

    // 7. Trigger assembly, bakelite/rubber carbine grip, and heavy Cold-War carbine stock
    addTriggerAssembly(g, pal.blued, pal.wornSteel, -0.036, 0.035, 0.016);
    addPistolGrip(g, pal.bakelite, pal.rubberGrip, -0.086, 0.094, 0.118, 0.22, 0.040);
    addMesh(g, new THREE.BoxGeometry(0.052, 0.088, 0.24), pal.polymer, 0, -0.008, 0.265);
    addMesh(g, new THREE.BoxGeometry(0.056, 0.022, 0.15), variantKey === 'singularity' ? pal.wornSteel : pal.bakelite, 0, 0.034, 0.255);
    addMesh(g, new THREE.BoxGeometry(0.054, 0.096, 0.028), pal.rubberGrip, 0, -0.008, 0.388);

    // 8. Transparent Cold-War Open Collimator Sight (aligned dead-on firing ray)
    addPicatinnyRail(g, pal.blued, 0, 0.065, -0.035, 0.20, 0.024);
    opticBuilders.buildOpenReflexSight(g, pal.blued, receiverMat, optic, false, 0.036, 0.028, 0.066, 0.0038);

    if (includeHands) {
      addFirstPersonHands(g, pal, [0, -0.090, 0.098], [0, -0.038, -0.32], 'both');
    }
    return g;
  }

  return g;
}

const cachedXr9MarkingsMats = new Map<string, THREE.MeshStandardMaterial>();
let cachedXr9GaugeMat: THREE.MeshStandardMaterial | null = null;

function getXr9MarkingsMaterial(variantKey: 'base' | 'borealis' | 'voltaic' | 'helios' | 'singularity' = 'base'): THREE.MeshStandardMaterial {
  const existing = cachedXr9MarkingsMats.get(variantKey);
  if (existing) return existing;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    const bgHex =
      variantKey === 'borealis'
        ? '#263946'
        : variantKey === 'voltaic'
        ? '#293445'
        : variantKey === 'helios'
        ? '#3b2c25'
        : variantKey === 'singularity'
        ? '#2c253b'
        : '#333a42';
    const accentHex =
      variantKey === 'borealis'
        ? '#6ce8ff'
        : variantKey === 'voltaic'
        ? '#ffe066'
        : variantKey === 'helios'
        ? '#ff8636'
        : variantKey === 'singularity'
        ? '#c288ff'
        : '#d89b38';
    const subTag =
      variantKey === 'borealis'
        ? 'BOREALIS'
        : variantKey === 'voltaic'
        ? 'VOLTAIC'
        : variantKey === 'helios'
        ? 'HELIOS'
        : variantKey === 'singularity'
        ? 'SINGULARITY'
        : 'CHIMERA-0';
    const footer =
      variantKey === 'borealis'
        ? 'CRYO-STATIC CONVERTER // MK-B'
        : variantKey === 'voltaic'
        ? 'ARC-TESLA RESONATOR // MK-V'
        : variantKey === 'helios'
        ? 'THERMAL-PLASMA EMITTER // MK-H'
        : variantKey === 'singularity'
        ? 'GRAVITY-SHEAR PROJECTOR // MK-S'
        : 'RESONANCE EMITTER // PROTOTYPE 00';

    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#56606b';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 88);
    ctx.fillStyle = '#1d2228';
    for (const [rx, ry] of [
      [14, 14],
      [242, 14],
      [14, 82],
      [242, 82],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e4dfd0';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('XR-9', 22, 34);
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 15px monospace';
    ctx.fillText(subTag, 102, 34);
    ctx.fillStyle = '#b0bcc6';
    ctx.font = 'bold 10.5px monospace';
    ctx.fillText(footer, 22, 66);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.46,
    metalness: 0.66,
  });
  cachedXr9MarkingsMats.set(variantKey, mat);
  return mat;
}

function getXr9AnalogGaugeMaterial(): THREE.MeshStandardMaterial {
  if (cachedXr9GaugeMat) return cachedXr9GaugeMat;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const cx = 64;
    const cy = 64;
    ctx.fillStyle = '#181c1a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#d9d3be';
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();
    // Scale ticks
    ctx.strokeStyle = '#242926';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * 0.8 + (i / 8) * Math.PI * 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
      ctx.lineTo(cx + Math.cos(a) * 50, cy + Math.sin(a) * 50);
      ctx.stroke();
    }
    // Redline zone
    ctx.strokeStyle = '#b82e24';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, Math.PI * 1.85, Math.PI * 2.2);
    ctx.stroke();
    // Center label
    ctx.fillStyle = '#1e2422';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('kHz', cx, 92);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedXr9GaugeMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.1,
    emissive: 0x3a3220,
    emissiveIntensity: 0.35,
  });
  return cachedXr9GaugeMat;
}

/**
 * Builds upgraded Dual-Wield Explosive Energy Pistols for Last Stand:
 * - Standard: PULSE-9 Twin Energy Pistols (amber-cyan industrial plasma emitters)
 * - Overclocked: HYPERION-X Dual Energy Cores (crimson-gold anodized overcharged coils)
 * Includes clean mirrored left/right hand placement and reciprocating slides/mags.
 */
export function buildOverhauledDualPistolMesh(upgraded: boolean, includeHands = true): THREE.Group {
  const root = new THREE.Group();
  const energyColor = upgraded ? 0xff5a1f : 0xffaa2b;
  const secondaryColor = upgraded ? 0xffd24d : 0x38e8ff;
  const pal = getWeaponMaterialPalette(upgraded, energyColor, upgraded ? 0x3d2a32 : 0x364452);

  const bodyMat = upgraded ? pal.overclockMetal : pal.researchSlate;
  const energyMat = getEnergyMaterial(energyColor, energyColor, upgraded ? 1.65 : 1.35);
  const coilMat = getEnergyMaterial(secondaryColor, secondaryColor, upgraded ? 1.45 : 1.15);

  const buildOne = (name: string, xOffset: number, flashName: string, side: 'left' | 'right') => {
    const hand = new THREE.Group();
    hand.name = name;
    hand.position.set(xOffset, 0, 0);

    // Lower polymer/alloy frame + trigger guard + ergonomic grip
    addMesh(hand, new THREE.BoxGeometry(0.044, 0.036, 0.24), pal.blued, 0, -0.016, -0.04);
    addTriggerAssembly(hand, pal.blued, pal.wornSteel, -0.026, -0.022, 0.015);
    addPistolGrip(hand, pal.polymer, pal.rubberGrip, -0.090, 0.056, 0.122, 0.24, 0.038);

    // Detachable energy cell magazine
    const mag = new THREE.Group();
    mag.name = 'WeaponMag';
    addMesh(mag, new THREE.BoxGeometry(0.028, 0.108, 0.044), pal.blued, 0, -0.098, 0.058, 0.24);
    addMesh(mag, new THREE.BoxGeometry(0.034, 0.012, 0.050), energyMat, 0, -0.152, 0.072, 0.24);
    hand.add(mag);

    // Reciprocating Slide / Shroud Assembly
    const slide = new THREE.Group();
    slide.name = 'WeaponSlide';
    addMesh(slide, new THREE.BoxGeometry(0.052, 0.050, 0.285), bodyMat, 0, 0.022, -0.058);
    addMesh(slide, new THREE.BoxGeometry(0.040, 0.012, 0.270), bodyMat, 0, 0.049, -0.058);
    // Twin restrained side plasma rails
    addMesh(slide, new THREE.BoxGeometry(0.008, 0.011, 0.23), energyMat, -0.029, 0.024, -0.078);
    addMesh(slide, new THREE.BoxGeometry(0.008, 0.011, 0.23), energyMat, 0.029, 0.024, -0.078);
    // Top energy capacitor core with machined clamps + 4-segment rear charge bar
    addMesh(slide, new THREE.CylinderGeometry(0.013, 0.013, 0.14, 10), coilMat, 0, 0.058, -0.04, Math.PI / 2);
    addMesh(slide, new THREE.BoxGeometry(0.044, 0.014, 0.016), pal.blued, 0, 0.056, 0.01);
    addMesh(slide, new THREE.BoxGeometry(0.044, 0.014, 0.016), pal.blued, 0, 0.056, -0.09);
    const dualSegs = new THREE.Group();
    dualSegs.name = 'AmmoSegments';
    const dSegGeo = new THREE.BoxGeometry(0.0055, 0.010, 0.006);
    for (let i = 0; i < 4; i++) {
      addMesh(dualSegs, dSegGeo, coilMat, -0.012 + i * 0.008, 0.032, 0.087);
    }
    slide.add(dualSegs);
    hand.add(slide);

    // Tapered emitter barrel + accelerator rings
    addBarrelWithCrown(hand, pal.wornSteel, pal.rubberGrip, 0.015, 0.12, 0.022, -0.24, 12);
    addMesh(hand, new THREE.TorusGeometry(0.022, 0.0045, 8, 16), energyMat, 0, 0.022, -0.26);
    if (upgraded) {
      addMesh(hand, new THREE.TorusGeometry(0.027, 0.0045, 8, 16), coilMat, 0, 0.022, -0.21);
      addMesh(hand, new THREE.BoxGeometry(0.058, 0.012, 0.075), pal.brass, 0, 0.056, -0.175);
    }

    // Muzzle flash mesh
    const flash = new THREE.Mesh(
      new THREE.OctahedronGeometry(upgraded ? 0.095 : 0.072, 0),
      new THREE.MeshBasicMaterial({
        color: upgraded ? 0xff6a22 : 0xffbb44,
        transparent: true,
        opacity: 0.92,
      })
    );
    flash.name = flashName;
    flash.position.set(0, 0.024, -0.32);
    flash.visible = false;
    hand.add(flash);

    if (includeHands) {
      addFirstPersonHands(hand, pal, [0, -0.094, 0.060], null, side);
    }

    root.add(hand);
  };

  buildOne('LeftPistol', -0.23, 'LeftMuzzle', 'left');
  buildOne('RightPistol', 0.23, 'RightMuzzle', 'right');
  return root;
}
