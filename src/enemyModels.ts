import * as THREE from 'three';
import { ZombieMovementType } from './types';
import {
  createArmoredUnitInstanceMats,
  getEnemyMaterialLibrary,
  StandardZombieDepartment,
} from './enemyMaterials';

/**
 * Modular Enemy Model Assembly & Department Variation Builder (Phase 5.3).
 *
 * Uses shared pooled geometries and materials to dress sculpted Blender GLB base
 * meshes with Cold-War facility department identity (Research, Military/Security,
 * Maintenance), Agile Test Subject clinical variation, Armored Containment Unit
 * breakable armor plating, and anatomical Ember Hound styling without allocating
 * per-enemy geometries or dynamic lights.
 */

interface SharedAccessoryGeos {
  // Research Personnel
  coatSkirtL: THREE.BoxGeometry;
  coatSkirtR: THREE.BoxGeometry;
  idCard: THREE.BoxGeometry;
  idStripe: THREE.BoxGeometry;
  glassesBridge: THREE.BoxGeometry;
  glassesLens: THREE.BoxGeometry;
  // Military & Security
  tacVest: THREE.BoxGeometry;
  epaulette: THREE.BoxGeometry;
  beltPouch: THREE.BoxGeometry;
  radioPack: THREE.BoxGeometry;
  helmetDome: THREE.SphereGeometry;
  helmetBrim: THREE.CylinderGeometry;
  capCrown: THREE.CylinderGeometry;
  capVisor: THREE.BoxGeometry;
  // Maintenance
  chestPocket: THREE.BoxGeometry;
  toolPouch: THREE.BoxGeometry;
  wrenchBar: THREE.BoxGeometry;
  gloveCuff: THREE.CylinderGeometry;
  hardHatDome: THREE.SphereGeometry;
  hardHatBrim: THREE.CylinderGeometry;
  hardHatRidge: THREE.BoxGeometry;
  beanieCap: THREE.SphereGeometry;
  // Hair variations
  hairCap: THREE.SphereGeometry;
  hairSide: THREE.BoxGeometry;
}

let cachedGeos: SharedAccessoryGeos | null = null;

function getAccessoryGeos(): SharedAccessoryGeos {
  if (cachedGeos) return cachedGeos;
  cachedGeos = {
    coatSkirtL: new THREE.BoxGeometry(0.16, 0.30, 0.22),
    coatSkirtR: new THREE.BoxGeometry(0.16, 0.28, 0.22),
    idCard: new THREE.BoxGeometry(0.052, 0.072, 0.008),
    idStripe: new THREE.BoxGeometry(0.054, 0.016, 0.010),
    glassesBridge: new THREE.BoxGeometry(0.115, 0.012, 0.018),
    glassesLens: new THREE.BoxGeometry(0.042, 0.028, 0.014),

    tacVest: new THREE.BoxGeometry(0.39, 0.34, 0.265),
    epaulette: new THREE.BoxGeometry(0.08, 0.022, 0.048),
    beltPouch: new THREE.BoxGeometry(0.068, 0.088, 0.056),
    radioPack: new THREE.BoxGeometry(0.064, 0.125, 0.048),
    helmetDome: new THREE.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetBrim: new THREE.CylinderGeometry(0.124, 0.132, 0.026, 12, 1, true),
    capCrown: new THREE.CylinderGeometry(0.098, 0.106, 0.072, 10),
    capVisor: new THREE.BoxGeometry(0.125, 0.016, 0.085),

    chestPocket: new THREE.BoxGeometry(0.078, 0.082, 0.020),
    toolPouch: new THREE.BoxGeometry(0.085, 0.105, 0.062),
    wrenchBar: new THREE.BoxGeometry(0.022, 0.13, 0.014),
    gloveCuff: new THREE.CylinderGeometry(0.042, 0.046, 0.085, 8),
    hardHatDome: new THREE.SphereGeometry(0.118, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hardHatBrim: new THREE.CylinderGeometry(0.132, 0.138, 0.018, 12),
    hardHatRidge: new THREE.BoxGeometry(0.042, 0.026, 0.195),
    beanieCap: new THREE.SphereGeometry(0.108, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.58),

    hairCap: new THREE.SphereGeometry(0.104, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairSide: new THREE.BoxGeometry(0.028, 0.068, 0.10),
  };
  return cachedGeos;
}

function tagModelForRaycast(model: THREE.Object3D, id: number): void {
  const tagRecursive = (obj: THREE.Object3D, isHead: boolean) => {
    const headFlag = isHead || obj.name === 'Head';
    obj.userData.zombieId = id;
    obj.userData.isHead = headFlag;
    for (const child of obj.children) {
      tagRecursive(child, headFlag);
    }
  };
  tagRecursive(model, false);
}

function enableShadows(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

function swapMaterialSlot(
  mesh: THREE.Mesh,
  mapper: (mat: THREE.Material) => THREE.Material
): void {
  if (Array.isArray(mesh.material)) {
    mesh.material = mesh.material.map(mapper);
  } else if (mesh.material) {
    mesh.material = mapper(mesh.material);
  }
}

/**
 * Builds a Standard Zombie visual model with controlled Cold-War facility
 * department variation (Research / Military & Security / Maintenance).
 */
export function buildStandardZombieVisual(
  template: THREE.Group | null,
  id: number,
  movementType: ZombieMovementType
): {
  model: THREE.Group;
  department: StandardZombieDepartment;
  variantIndex: number;
} {
  const lib = getEnemyMaterialLibrary();
  const geos = getAccessoryGeos();

  // Deterministic department & sub-variant selection so crowds always look varied
  const deptOrder: StandardZombieDepartment[] = ['research', 'military', 'maintenance'];
  const department = deptOrder[id % deptOrder.length];
  const palettes = lib.departments[department];
  const variantIndex = Math.floor(id / deptOrder.length) % palettes.length;
  const palette = palettes[variantIndex];
  const skinMat = lib.skins[(id * 5 + variantIndex) % lib.skins.length];
  const hairMat = lib.hairMats[(id * 3 + variantIndex) % lib.hairMats.length];
  const eyeMat = movementType === 'sprinter' ? lib.eyeSprinter : lib.eyeStandard;

  let model: THREE.Group;
  if (template) {
    model = template.clone(true);
  } else {
    // Fallback if GLB ever fails to load
    model = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.26), palette.upper);
    torso.name = 'Torso';
    torso.position.y = 0.88;
    model.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), skinMat);
    head.name = 'Head';
    head.position.y = 0.56;
    torso.add(head);
  }

  // Assign pooled department PBR materials onto the sculpted GLB slots
  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    swapMaterialSlot(mesh, (m) => {
      switch (m.name) {
        case 'ZombieSkin':
          return skinMat;
        case 'UpperClothing':
          return palette.upper;
        case 'InnerShirt':
          return palette.shirt;
        case 'LowerClothing':
          return palette.lower;
        case 'LeatherGear':
          return palette.leather;
        case 'GrimeStains':
          return palette.stain;
        case 'EyeGlow':
          return eyeMat;
        default:
          return m;
      }
    });
  });

  const torso = model.getObjectByName('Torso');
  const head = model.getObjectByName('Head');
  const leftArm = model.getObjectByName('LeftArm');
  const rightArm = model.getObjectByName('RightArm');

  // Attach department-specific Cold-War clothing & gear silhouette details
  if (torso) {
    if (department === 'research') {
      // Flowing worn lab coat tails pivoted at the waist for subtle secondary motion during strides/turns
      const skirtLPivot = new THREE.Group();
      skirtLPivot.name = 'CoatSkirtL';
      skirtLPivot.position.set(-0.095, 0.08, -0.008);
      const skirtL = new THREE.Mesh(geos.coatSkirtL, palette.upper);
      skirtL.position.set(0, -0.15, 0);
      skirtL.rotation.z = 0.05;
      skirtLPivot.add(skirtL);

      const skirtRPivot = new THREE.Group();
      skirtRPivot.name = 'CoatSkirtR';
      skirtRPivot.position.set(0.095, 0.08, -0.008);
      const skirtR = new THREE.Mesh(geos.coatSkirtR, palette.upper);
      skirtR.position.set(0, -0.14, 0);
      skirtR.rotation.z = -0.04;
      skirtRPivot.add(skirtR);
      torso.add(skirtLPivot, skirtRPivot);

      // Laminated Facility ID Badge clipped to left chest
      const badge = new THREE.Mesh(geos.idCard, lib.idBadgeCard);
      badge.position.set(-0.108, 0.34, 0.140);
      badge.rotation.y = -0.18;
      const stripe = new THREE.Mesh(geos.idStripe, lib.idBadgeStripe);
      stripe.position.set(0, 0.022, 0.002);
      badge.add(stripe);
      torso.add(badge);
    } else if (department === 'military') {
      // Tactical security vest / chest harness overlay
      const vest = new THREE.Mesh(geos.tacVest, palette.accentGear);
      vest.position.set(0, 0.30, 0.005);
      torso.add(vest);

      // Shoulder epaulettes
      const epL = new THREE.Mesh(geos.epaulette, palette.accentGear);
      epL.position.set(-0.17, 0.49, 0.01);
      epL.rotation.z = 0.16;
      const epR = new THREE.Mesh(geos.epaulette, palette.accentGear);
      epR.position.set(0.17, 0.49, 0.01);
      epR.rotation.z = -0.16;
      torso.add(epL, epR);

      // Utility belt pouches & belt radio
      const pL = new THREE.Mesh(geos.beltPouch, palette.leather);
      pL.position.set(-0.16, 0.08, 0.10);
      const pR = new THREE.Mesh(geos.beltPouch, palette.leather);
      pR.position.set(0.16, 0.08, 0.10);
      const radio = new THREE.Mesh(geos.radioPack, palette.accentGear);
      radio.position.set(-0.19, 0.10, -0.04);
      torso.add(pL, pR, radio);
    } else {
      // Maintenance coveralls: chest utility pockets & tool belt with wrench
      const pokL = new THREE.Mesh(geos.chestPocket, palette.accentGear);
      pokL.position.set(-0.105, 0.34, 0.135);
      const pokR = new THREE.Mesh(geos.chestPocket, palette.accentGear);
      pokR.position.set(0.105, 0.34, 0.135);
      const tPouch = new THREE.Mesh(geos.toolPouch, palette.leather);
      tPouch.position.set(0.18, 0.07, 0.04);
      const wrench = new THREE.Mesh(geos.wrenchBar, lib.securityHelmet);
      wrench.position.set(0.0, 0.07, 0.015);
      wrench.rotation.z = -0.22;
      tPouch.add(wrench);
      torso.add(pokL, pokR, tPouch);
    }
  }

  // Maintenance heavy work glove cuffs on forearms
  if (department === 'maintenance') {
    if (leftArm) {
      const cuffL = new THREE.Mesh(geos.gloveCuff, lib.workGlove);
      cuffL.position.set(-0.02, -0.49, 0.21);
      cuffL.rotation.x = 0.48;
      leftArm.add(cuffL);
    }
    if (rightArm) {
      const cuffR = new THREE.Mesh(geos.gloveCuff, lib.workGlove);
      cuffR.position.set(0.02, -0.49, 0.21);
      cuffR.rotation.x = 0.48;
      rightArm.add(cuffR);
    }
  }

  // Headgear & hair variation (controlled per department, seated flush on refined cranium)
  if (head) {
    const headStyle = (id + variantIndex) % 3;
    if (department === 'research') {
      if (headStyle === 0 || headStyle === 1) {
        const hair = new THREE.Mesh(geos.hairCap, hairMat);
        hair.position.set(0, 0.198, 0.015);
        hair.scale.set(1.0, 0.92, 1.08);
        head.add(hair);
      }
      if (headStyle === 1 || headStyle === 2) {
        // Bent lab safety glasses
        const glasses = new THREE.Group();
        glasses.position.set(0, 0.178, 0.136);
        glasses.rotation.z = headStyle === 2 ? 0.08 : -0.05;
        const bridge = new THREE.Mesh(geos.glassesBridge, lib.securityCap);
        const lensL = new THREE.Mesh(geos.glassesLens, lib.safetyGlass);
        lensL.position.set(-0.036, 0, 0.003);
        const lensR = new THREE.Mesh(geos.glassesLens, lib.safetyGlass);
        lensR.position.set(0.036, 0, 0.003);
        glasses.add(bridge, lensL, lensR);
        head.add(glasses);
      }
    } else if (department === 'military') {
      if (headStyle === 0) {
        // Cold-War steel/kevlar security helmet
        const dome = new THREE.Mesh(geos.helmetDome, lib.securityHelmet);
        dome.position.set(0, 0.192, 0.018);
        dome.scale.set(1.0, 0.95, 1.08);
        const brim = new THREE.Mesh(geos.helmetBrim, lib.securityHelmet);
        brim.position.set(0, 0.189, 0.018);
        head.add(dome, brim);
      } else if (headStyle === 1) {
        // Peaked security cap
        const crown = new THREE.Mesh(geos.capCrown, lib.securityCap);
        crown.position.set(0, 0.248, 0.012);
        const visor = new THREE.Mesh(geos.capVisor, lib.securityCap);
        visor.position.set(0, 0.220, 0.112);
        visor.rotation.x = 0.18;
        head.add(crown, visor);
      } else {
        // Short-cropped hair
        const hair = new THREE.Mesh(geos.hairCap, hairMat);
        hair.position.set(0, 0.199, 0.018);
        hair.scale.set(0.98, 0.85, 1.06);
        head.add(hair);
      }
    } else {
      if (headStyle === 0) {
        // Industrial safety hard hat (scuffed yellow or white)
        const hatMat = variantIndex % 2 === 0 ? lib.hardHatYellow : lib.hardHatWhite;
        const dome = new THREE.Mesh(geos.hardHatDome, hatMat);
        dome.position.set(0, 0.196, 0.016);
        dome.scale.set(1.0, 0.96, 1.08);
        const brim = new THREE.Mesh(geos.hardHatBrim, hatMat);
        brim.position.set(0, 0.196, 0.024);
        const ridge = new THREE.Mesh(geos.hardHatRidge, hatMat);
        ridge.position.set(0, 0.305, 0.016);
        head.add(dome, brim, ridge);
      } else if (headStyle === 1) {
        // Knit watch cap (beanie)
        const beanie = new THREE.Mesh(geos.beanieCap, lib.watchCap);
        beanie.position.set(0, 0.205, 0.014);
        beanie.scale.set(1.0, 1.05, 1.06);
        head.add(beanie);
      } else {
        // Tousled hair + sideburns
        const hair = new THREE.Mesh(geos.hairCap, hairMat);
        hair.position.set(0, 0.197, 0.016);
        const sideL = new THREE.Mesh(geos.hairSide, hairMat);
        sideL.position.set(-0.090, 0.165, 0.01);
        const sideR = new THREE.Mesh(geos.hairSide, hairMat);
        sideR.position.set(0.090, 0.165, 0.01);
        head.add(hair, sideL, sideR);
      }
    }
  }

  // Subtle organic stature variation (±4%) without altering collision or hitboxes
  const heightScale = 0.97 + ((id * 17) % 9) * 0.008;
  const widthScale = department === 'military' ? 1.03 : department === 'research' ? 0.97 : 1.01;
  model.scale.set(widthScale, heightScale, widthScale);

  enableShadows(model);
  tagModelForRaycast(model, id);
  return { model, department, variantIndex };
}

/**
 * Builds an Agile Test Subject visual model from agile_subject.glb with
 * controlled clinical specimen variations (mint scrubs / patient gown / dark suit).
 */
export function buildAgileSubjectVisual(
  template: THREE.Group | null,
  id: number
): { model: THREE.Group; variantIndex: number } {
  const lib = getEnemyMaterialLibrary();
  const variantIndex = id % lib.agileScrubVariants.length;
  const scrubMat = lib.agileScrubVariants[variantIndex];

  let model: THREE.Group;
  if (template) {
    model = template.clone(true);
  } else {
    model = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.58, 0.22), scrubMat);
    torso.name = 'Torso';
    torso.position.y = 0.90;
    model.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lib.agileSkin);
    head.name = 'Head';
    head.position.set(0, 0.58, 0.10);
    torso.add(head);
  }

  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    swapMaterialSlot(mesh, (m) => {
      switch (m.name) {
        case 'AgileSkin':
          return lib.agileSkin;
        case 'AgileScrubs':
          return scrubMat;
        case 'AgileHarness':
          return lib.agileHarness;
        case 'AgileStain':
          return lib.agileStain;
        case 'AgileTelemetry':
          return lib.agileTelemetry;
        case 'AgileEye':
          return lib.agileEye;
        default:
          return m;
      }
    });
  });

  enableShadows(model);
  tagModelForRaycast(model, id);
  return { model, variantIndex };
}

/**
 * Builds an Armored Containment Unit visual model from armored_unit.glb,
 * preserving the exact 10-element breakable armorPlates array and hit-flash/weak-point materials.
 */
export function buildArmoredUnitVisual(
  template: THREE.Group | null,
  id: number,
  disposable: Array<THREE.BufferGeometry | THREE.Material>
): {
  model: THREE.Group;
  armorPlates: THREE.Object3D[];
  armorPlateMats: THREE.MeshStandardMaterial[];
  weakPointGlowMat: THREE.MeshStandardMaterial;
  variantIndex: number;
} {
  const lib = getEnemyMaterialLibrary();
  const variantIndex = id % 2;
  const { plateSteel, plateHazard, weakPointCore } = createArmoredUnitInstanceMats(variantIndex);
  disposable.push(plateSteel, plateHazard, weakPointCore);

  let model: THREE.Group;
  if (template) {
    model = template.clone(true);
  } else {
    model = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.88, 0.50), lib.armoredUnderSuit);
    torso.name = 'Torso';
    torso.position.y = 1.24;
    model.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lib.armoredUnderSuit);
    head.name = 'Head';
    head.position.set(0, 0.72, 0.06);
    torso.add(head);
  }

  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    swapMaterialSlot(mesh, (m) => {
      switch (m.name) {
        case 'ArmoredUnderSuit':
          return lib.armoredUnderSuit;
        case 'ArmoredPlateSteel':
          return plateSteel;
        case 'ArmoredPlateHazard':
          return plateHazard;
        case 'ArmoredPolymerGear':
          return lib.armoredPolymerGear;
        case 'ArmoredVisor':
          return lib.armoredVisor;
        case 'WeakPointCore':
          return weakPointCore;
        default:
          return m;
      }
    });
  });

  // Collect breakable armor plates in the EXACT 0..9 order expected by updateArmorDamageStage()
  const armorPlates: THREE.Object3D[] = [];
  for (let i = 0; i < 10; i++) {
    const plate = model.getObjectByName(`ArmorPlate_${i}`);
    if (plate) {
      armorPlates.push(plate);
    }
  }

  enableShadows(model);
  tagModelForRaycast(model, id);
  return {
    model,
    armorPlates,
    armorPlateMats: [plateSteel, plateHazard],
    weakPointGlowMat: weakPointCore,
    variantIndex,
  };
}

/**
 * Builds an Ember Hound visual model from the sculpted canine ember_hound.glb
 * using shared charred fur/hide and restrained ember fissure materials.
 */
export function buildEmberHoundVisual(
  template: THREE.Group | null,
  id: number
): THREE.Group {
  const lib = getEnemyMaterialLibrary();
  let model: THREE.Group;
  if (template) {
    model = template.clone(true);
  } else {
    model = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.80), lib.houndHide);
    body.name = 'Torso';
    body.position.y = 0.56;
    model.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.20, 0.34), lib.houndHide);
    head.name = 'Head';
    head.position.set(0, 0.10, 0.36);
    body.add(head);
  }

  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    swapMaterialSlot(mesh, (m) => {
      switch (m.name) {
        case 'HoundCharred':
          return lib.houndHide;
        case 'HoundMuscle':
          return lib.houndMuscle;
        case 'EmberCore':
          return lib.houndEmber;
        case 'HoundEye':
          return lib.houndEye;
        case 'HoundFangs':
          return lib.houndFangs;
        default:
          return m;
      }
    });
  });

  enableShadows(model);
  tagModelForRaycast(model, id);
  return model;
}
