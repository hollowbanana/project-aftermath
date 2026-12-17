import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GraphicsPresetId, GraphicsSettings } from './types';

export type OperatorLodTier = 'ultra' | 'medium' | 'low' | 'potato';

export type OperatorStance = 'standing' | 'crouching' | 'prone';

export type OperatorLocomotionMode =
  | 'idle'
  | 'standing'
  | 'walking'
  | 'running'
  | 'turning'
  | 'crouching'
  | 'prone';

export type OperatorAttachmentSocketName =
  | 'LeftShoulderSocket'
  | 'RightShoulderSocket'
  | 'LeftElbowSocket'
  | 'RightElbowSocket'
  | 'LeftWristSocket'
  | 'RightWristSocket'
  | 'LeftHandGripSocket'
  | 'RightHandGripSocket'
  | 'FirstPersonCameraAnchor';

export interface OperatorAttachmentSpec {
  readonly name: OperatorAttachmentSocketName;
  readonly parentNode: string;
  /** Local position offset in Three.js coordinates (meters, Y-up, +Z forward) relative to parentNode. */
  readonly localPosition: readonly [number, number, number];
  /** Local Euler rotation (radians, XYZ) for aligned weapon/item mounting. */
  readonly localRotation: readonly [number, number, number];
  readonly purpose: string;
}

/**
 * Canonical scale and eye-height constants matching PROJECT AFTERMATH's existing
 * player controller (src/main.ts: standing 1.65m, crouching 1.10m, prone 0.55m).
 */
export const OPERATOR_RIG_METRICS = {
  totalHeight: 1.744,
  standingEyeHeight: 1.65,
  crouchingEyeHeight: 1.10,
  proneEyeHeight: 0.55,
  groundMinY: 0.0,
  shoulderWidth: 0.392,
  upperArmLength: 0.276,
  forearmLength: 0.240,
  handLength: 0.112,
} as const;

/**
 * Documented arm, wrist, hand, and camera attachment points prepared for future
 * first-person integration. Coordinates are in Three.js space (X right, Y up, +Z forward).
 */
export const OPERATOR_ATTACHMENT_SOCKETS: Record<
  OperatorAttachmentSocketName,
  OperatorAttachmentSpec
> = {
  LeftShoulderSocket: {
    name: 'LeftShoulderSocket',
    parentNode: 'Spine',
    localPosition: [-0.196, 0.345, 0.006],
    localRotation: [0, 0, 0],
    purpose: 'Left shoulder clavicular pivot for third-person / future FP arm root alignment',
  },
  RightShoulderSocket: {
    name: 'RightShoulderSocket',
    parentNode: 'Spine',
    localPosition: [0.196, 0.345, 0.006],
    localRotation: [0, 0, 0],
    purpose: 'Right shoulder clavicular pivot for third-person / future FP arm root alignment',
  },
  LeftElbowSocket: {
    name: 'LeftElbowSocket',
    parentNode: 'LeftUpperArm',
    localPosition: [-0.026, -0.275, 0.010],
    localRotation: [0, 0, 0],
    purpose: 'Left elbow hinge joint reference for IK / two-handed foregrip alignment',
  },
  RightElbowSocket: {
    name: 'RightElbowSocket',
    parentNode: 'RightUpperArm',
    localPosition: [0.026, -0.275, 0.010],
    localRotation: [0, 0, 0],
    purpose: 'Right elbow hinge joint reference for IK / dominant-hand recoil alignment',
  },
  LeftWristSocket: {
    name: 'LeftWristSocket',
    parentNode: 'LeftForearm',
    localPosition: [0.010, -0.230, 0.066],
    localRotation: [0, 0, 0],
    purpose: 'Left wrist joint pivot (parent of independent LeftHand node)',
  },
  RightWristSocket: {
    name: 'RightWristSocket',
    parentNode: 'RightForearm',
    localPosition: [-0.010, -0.230, 0.066],
    localRotation: [0, 0, 0],
    purpose: 'Right wrist joint pivot (parent of independent RightHand node)',
  },
  LeftHandGripSocket: {
    name: 'LeftHandGripSocket',
    parentNode: 'LeftHand',
    localPosition: [0.004, -0.048, 0.018],
    localRotation: [0, 0, 0],
    purpose: 'Left palm support-hand grip anchor for foregrip, flashlight, or reload interactions',
  },
  RightHandGripSocket: {
    name: 'RightHandGripSocket',
    parentNode: 'RightHand',
    localPosition: [-0.004, -0.048, 0.018],
    localRotation: [0, 0, 0],
    purpose: 'Right palm dominant-hand grip anchor for future weapon/tool mounting',
  },
  FirstPersonCameraAnchor: {
    name: 'FirstPersonCameraAnchor',
    parentNode: 'Root',
    localPosition: [0.0, 1.65, 0.0],
    localRotation: [0, 0, 0],
    purpose: 'Eye-level camera reference matching existing player controller standing eye offset (1.65m)',
  },
};

export interface OperatorHandPose {
  /** Additional upper-arm pitch offset in radians (positive raises arm forward). */
  armPitchOffset?: number;
  /** Additional upper-arm yaw offset in radians. */
  armYawOffset?: number;
  /** Additional elbow bend offset in radians (negative bends forearm upward). */
  elbowPitchOffset?: number;
  /** Independent wrist pitch rotation in radians. */
  wristPitch?: number;
  /** Independent wrist yaw rotation in radians. */
  wristYaw?: number;
  /** Independent wrist roll (pronation/supination) in radians. */
  wristRoll?: number;
  /** Blend weight [0..1] between locomotion pose and override pose (default 1.0). */
  weight?: number;
}

export interface OperatorMotionInput {
  position?: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  /** Horizontal movement speed in m/s. */
  speed: number;
  /** Optional signed lateral strafe speed in m/s (positive = right). */
  strafeSpeed?: number;
  stance: OperatorStance;
  sprinting: boolean;
  grounded?: boolean;
  /** Optional angular turn rate in rad/s. If omitted, derived from yaw delta. */
  turnRate?: number;
}

export const OPERATOR_CHARACTER_METADATA = {
  id: 'jian_loca',
  name: 'Jian Loca',
  role: 'Default Operator',
  officialTitle: 'Jian Loca — Default Operator',
  lodTiers: ['ultra', 'medium', 'low', 'potato'] as const,
} as const;

export interface OperatorStateSnapshot {
  characterId: string;
  characterName: string;
  officialTitle: string;
  loaded: boolean;
  activeLod: OperatorLodTier;
  stance: OperatorStance;
  locomotionMode: OperatorLocomotionMode;
  position: { x: number; y: number; z: number };
  bodyYawDeg: number;
  headPitchDeg: number;
  moveSpeed: number;
  turnRateRad: number;
  leftHandOverrideActive: boolean;
  rightHandOverrideActive: boolean;
  sockets: OperatorAttachmentSocketName[];
  lodCounts: Record<OperatorLodTier, { meshes: number; triangles: number }>;
}

interface OperatorRigNodes {
  root: THREE.Object3D;
  pelvis: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftUpperArm: THREE.Object3D | null;
  leftForearm: THREE.Object3D | null;
  leftHand: THREE.Object3D | null;
  rightUpperArm: THREE.Object3D | null;
  rightForearm: THREE.Object3D | null;
  rightHand: THREE.Object3D | null;
  leftThigh: THREE.Object3D | null;
  leftShin: THREE.Object3D | null;
  rightThigh: THREE.Object3D | null;
  rightShin: THREE.Object3D | null;
  leftBrow: THREE.Object3D | null;
  rightBrow: THREE.Object3D | null;
  leftEyelid: THREE.Object3D | null;
  rightEyelid: THREE.Object3D | null;
  jawMouth: THREE.Object3D | null;
  sockets: Record<OperatorAttachmentSocketName, THREE.Object3D>;
  basePelvisY: number;
  baseLeftBrowY: number;
  baseRightBrowY: number;
  baseLeftLidY: number;
  baseRightLidY: number;
  baseMouthScaleY: number;
}

interface OperatorMaterialSet {
  skin: THREE.MeshStandardMaterial;
  lips: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  mustache: THREE.MeshStandardMaterial;
  glassesFrame: THREE.MeshStandardMaterial;
  glassesLens: THREE.MeshStandardMaterial;
  eyeSclera: THREE.MeshStandardMaterial;
  eyeIris: THREE.MeshStandardMaterial;
  jacket: THREE.MeshStandardMaterial;
  jacketAtlas: THREE.MeshStandardMaterial;
  undershirt: THREE.MeshStandardMaterial;
  trousers: THREE.MeshStandardMaterial;
  boots: THREE.MeshStandardMaterial;
  bootSole: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  badge: THREE.MeshStandardMaterial;
  sleevePatch: THREE.MeshStandardMaterial;
}

function makeFabricBumpTexture(seed: number, scale = 1, creaseStrength = 1.0): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    // Heavy 1980s cotton-twill utility fabric weave + subtle wear creases
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const twill = ((x + y + seed) % 4 === 0) ? 14 : -7;
        const crease = Math.sin(x * 0.13 + y * 0.21 + seed) * 13 * creaseStrength;
        const grain = Math.sin(x * 1.8 + seed) * Math.cos(y * 1.6 - seed) * 7;
        const v = Math.max(40, Math.min(218, Math.round(128 + twill + crease + grain)));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3 * scale, 3 * scale);
  return tex;
}

/**
 * Readable Cold-War Facility Operator ID Badge clipped to utility jacket chest pocket.
 * flipY = false matches Blender planar_front UV (top of canvas -> top of badge, left -> left).
 */
export function makeOperatorBadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 356;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Laminated off-white Cold-War facility ID card
    ctx.fillStyle = '#e5e2d8';
    ctx.fillRect(0, 0, 256, 356);

    // Worn institutional border
    ctx.strokeStyle = '#2d3936';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 344);

    // Top charcoal-olive facility header
    ctx.fillStyle = '#1f2b27';
    ctx.fillRect(10, 10, 236, 56);
    ctx.fillStyle = '#edf2ee';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SECTOR-04 LABS', 128, 35);
    ctx.fillStyle = '#9ec4b0';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('FACILITY ID CARD', 128, 56);

    // Muted amber-olive OPERATOR strip
    ctx.fillStyle = '#4a5a3a';
    ctx.fillRect(14, 74, 228, 42);
    ctx.fillStyle = '#f5f7f2';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('OPERATOR', 128, 103);

    // ID photo box (left) with recognizable silhouette (dark fringe, black glasses, mustache)
    ctx.fillStyle = '#cdd3d1';
    ctx.fillRect(20, 128, 86, 104);
    ctx.strokeStyle = '#46524e';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 128, 86, 104);

    // Shoulders / jacket
    ctx.fillStyle = '#2e3531';
    ctx.fillRect(34, 194, 58, 38);
    // Head
    ctx.fillStyle = '#cca284';
    ctx.beginPath();
    ctx.arc(63, 166, 19, 0, Math.PI * 2);
    ctx.fill();
    // Dark straight fringe
    ctx.fillStyle = '#181615';
    ctx.fillRect(45, 146, 36, 14);
    // Black rectangular glasses
    ctx.strokeStyle = '#111316';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(48, 161, 13, 8);
    ctx.strokeRect(65, 161, 13, 8);
    ctx.beginPath();
    ctx.moveTo(61, 164);
    ctx.lineTo(65, 164);
    ctx.stroke();
    // Mustache
    ctx.fillStyle = '#181615';
    ctx.fillRect(55, 174, 16, 4);

    // Personnel data text
    ctx.textAlign = 'left';
    ctx.fillStyle = '#181f1d';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('JIAN LOCA', 114, 154);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#33403c';
    ctx.fillText('ROLE: FIELD', 114, 178);
    ctx.fillText('ZONE: LAB-A', 114, 200);
    ctx.fillText('CLR: LVL-2', 114, 222);

    // Divider line
    ctx.fillStyle = '#7e8a85';
    ctx.fillRect(18, 246, 220, 2);

    // Barcode strip at bottom
    ctx.fillStyle = '#181c1a';
    for (let x = 24; x < 232; x += 6) {
      const w = ((x * 7 + 5) % 3 === 0) ? 4 : 2;
      ctx.fillRect(x, 262, w, 48);
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('OP-01-AFTERMATH-89', 128, 332);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Subtle Cold-War Facility Operations right-sleeve patch.
 * flipY = false matches Blender planar_side_pos_x UV (upright, non-mirrored).
 */
export function makeOperatorSleevePatchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2d3430';
    ctx.fillRect(0, 0, 256, 256);

    // Dark charcoal-olive embroidered patch body
    ctx.fillStyle = '#1e2522';
    ctx.fillRect(16, 16, 224, 224);

    // Stitched muted olive-grey border
    ctx.strokeStyle = '#9aa89c';
    ctx.lineWidth = 7;
    ctx.strokeRect(24, 24, 208, 208);
    ctx.strokeStyle = '#56645a';
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, 188, 188);

    ctx.fillStyle = '#e4ece6';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SECTOR-04', 128, 66);

    // Minimalist Cold-War underground bunker chevron insignia
    ctx.strokeStyle = '#b4c4b2';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 128, 34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(106, 138);
    ctx.lineTo(128, 112);
    ctx.lineTo(150, 138);
    ctx.stroke();

    ctx.fillStyle = '#c0cec2';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('FACILITY OPS', 128, 186);
    ctx.fillStyle = '#9aa89e';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('EST. 1989', 128, 210);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Single lightweight atlas for Potato/Chromebook LOD:
 * Left half (u: 0..0.5): charcoal-olive utility jacket fabric
 * Right half (u: 0.5..1.0): upright right-sleeve patch (zero extra draw calls)
 */
function buildPotatoOperatorJacketAtlas(patchTex: THREE.CanvasTexture): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#313834';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        const n = Math.sin(x * 0.21 + y * 0.17) * 5;
        const r = Math.max(36, Math.min(62, Math.round(49 + n)));
        const g = Math.max(42, Math.min(68, Math.round(56 + n)));
        const b = Math.max(38, Math.min(64, Math.round(52 + n)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 8, 8);
      }
    }
    const patchImg = patchTex.image as HTMLCanvasElement | undefined;
    if (patchImg) {
      ctx.drawImage(patchImg, 256, 0, 256, 256);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createOperatorMaterialSet(simplified: boolean): OperatorMaterialSet {
  const jacketBump = simplified ? null : makeFabricBumpTexture(31, 1.3, 1.0);
  const trouserBump = simplified ? null : makeFabricBumpTexture(53, 1.5, 0.8);
  const badgeTex = makeOperatorBadgeTexture();
  const patchTex = makeOperatorSleevePatchTexture();
  const potatoAtlasTex = buildPotatoOperatorJacketAtlas(patchTex);

  // Warm grounded complexion (readable in dark underground facility lighting)
  const skin = new THREE.MeshStandardMaterial({
    name: 'OperatorSkin',
    color: new THREE.Color(0xd6ad90),
    roughness: simplified ? 0.74 : 0.62,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  const lips = new THREE.MeshStandardMaterial({
    name: 'OperatorLips',
    color: new THREE.Color(0xab786a),
    roughness: 0.58,
    metalness: 0.02,
    vertexColors: true,
  });

  // Dark straight hair with natural forward fringe
  const hair = new THREE.MeshStandardMaterial({
    name: 'OperatorHair',
    color: new THREE.Color(0x181615),
    roughness: simplified ? 0.80 : 0.62,
    metalness: 0.05,
    vertexColors: true,
    flatShading: simplified,
  });

  // Visible dark mustache
  const mustache = new THREE.MeshStandardMaterial({
    name: 'OperatorMustache',
    color: new THREE.Color(0x161413),
    roughness: 0.68,
    metalness: 0.03,
    vertexColors: true,
    flatShading: simplified,
  });

  // Black rectangular glasses frames (protected from graphics simplification)
  const glassesFrame = new THREE.MeshStandardMaterial({
    name: 'OperatorGlassesFrame',
    color: new THREE.Color(0x111316),
    roughness: 0.40,
    metalness: 0.14,
    vertexColors: true,
  });
  glassesFrame.userData.isOpticMaterial = true;

  // Transparent glass lenses so eyes stay clearly visible across ALL 4 LODs
  const glassesLens = new THREE.MeshStandardMaterial({
    name: 'OperatorGlassesLens',
    color: new THREE.Color(0xc4d8e6),
    roughness: 0.08,
    metalness: 0.18,
    transparent: true,
    opacity: simplified ? 0.28 : 0.22,
    depthWrite: false,
  });
  glassesLens.userData.isOpticMaterial = true;

  const eyeSclera = new THREE.MeshStandardMaterial({
    name: 'OperatorEyeSclera',
    color: new THREE.Color(0xe0dcd5),
    roughness: 0.26,
    metalness: 0.02,
    vertexColors: true,
  });

  const eyeIris = new THREE.MeshStandardMaterial({
    name: 'OperatorEyeIris',
    color: new THREE.Color(0x281e19),
    roughness: 0.18,
    metalness: 0.04,
    vertexColors: true,
  });

  // Dark charcoal-olive Cold-War facility utility jacket
  const jacket = new THREE.MeshStandardMaterial({
    name: 'OperatorJacket',
    color: new THREE.Color(0x313834),
    roughness: simplified ? 0.92 : 0.84,
    metalness: 0.03,
    bumpMap: jacketBump,
    bumpScale: simplified ? 0 : 0.015,
    vertexColors: true,
    flatShading: simplified,
  });

  const jacketAtlas = new THREE.MeshStandardMaterial({
    name: 'OperatorJacketAtlas',
    map: potatoAtlasTex,
    roughness: 0.90,
    metalness: 0.02,
    vertexColors: true,
    flatShading: true,
  });
  jacketAtlas.userData.isOpticMaterial = true;

  // Practical dark undershirt
  const undershirt = new THREE.MeshStandardMaterial({
    name: 'OperatorUndershirt',
    color: new THREE.Color(0x212428),
    roughness: 0.90,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  // Durable facility-appropriate trousers
  const trousers = new THREE.MeshStandardMaterial({
    name: 'OperatorTrousers',
    color: new THREE.Color(0x34383d),
    roughness: simplified ? 0.94 : 0.88,
    metalness: 0.02,
    bumpMap: trouserBump,
    bumpScale: simplified ? 0 : 0.012,
    vertexColors: true,
    flatShading: simplified,
  });

  // Practical dark leather/canvas work boots
  const boots = new THREE.MeshStandardMaterial({
    name: 'OperatorBoots',
    color: new THREE.Color(0x212326),
    roughness: simplified ? 0.82 : 0.64,
    metalness: 0.06,
    vertexColors: true,
    flatShading: simplified,
  });

  const bootSole = new THREE.MeshStandardMaterial({
    name: 'OperatorBootSole',
    color: new THREE.Color(0x323538),
    roughness: 0.92,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  const belt = new THREE.MeshStandardMaterial({
    name: 'OperatorBelt',
    color: new THREE.Color(0x1f2022),
    roughness: 0.56,
    metalness: 0.12,
    vertexColors: true,
  });

  const metal = new THREE.MeshStandardMaterial({
    name: 'OperatorMetal',
    color: new THREE.Color(0x9ca4aa),
    roughness: 0.34,
    metalness: 0.66,
    vertexColors: true,
  });

  const badge = new THREE.MeshStandardMaterial({
    name: 'OperatorBadge',
    map: badgeTex,
    roughness: 0.34,
    metalness: 0.04,
    emissive: new THREE.Color(0x161c1a),
    emissiveIntensity: 0.14,
  });
  badge.userData.isOpticMaterial = true;

  const sleevePatch = new THREE.MeshStandardMaterial({
    name: 'OperatorSleevePatch',
    map: patchTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  sleevePatch.userData.isOpticMaterial = true;

  return {
    skin,
    lips,
    hair,
    mustache,
    glassesFrame,
    glassesLens,
    eyeSclera,
    eyeIris,
    jacket,
    jacketAtlas,
    undershirt,
    trousers,
    boots,
    bootSole,
    belt,
    metal,
    badge,
    sleevePatch,
  };
}

function applyMaterialSetToModel(model: THREE.Object3D, mats: OperatorMaterialSet, castShadow: boolean): void {
  const mapMat = (m: THREE.Material): THREE.Material => {
    switch (m.name) {
      case 'OperatorSkin':
        return mats.skin;
      case 'OperatorLips':
        return mats.lips;
      case 'OperatorHair':
        return mats.hair;
      case 'OperatorMustache':
        return mats.mustache;
      case 'OperatorGlassesFrame':
        return mats.glassesFrame;
      case 'OperatorGlassesLens':
        return mats.glassesLens;
      case 'OperatorEyeSclera':
        return mats.eyeSclera;
      case 'OperatorEyeIris':
        return mats.eyeIris;
      case 'OperatorJacket':
        return mats.jacket;
      case 'OperatorJacketAtlas':
        return mats.jacketAtlas;
      case 'OperatorUndershirt':
        return mats.undershirt;
      case 'OperatorTrousers':
        return mats.trousers;
      case 'OperatorBoots':
        return mats.boots;
      case 'OperatorBootSole':
        return mats.bootSole;
      case 'OperatorBelt':
        return mats.belt;
      case 'OperatorMetal':
        return mats.metal;
      case 'OperatorBadge':
        return mats.badge;
      case 'OperatorSleevePatch':
        return mats.sleevePatch;
      default:
        return m;
    }
  };

  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(mapMat);
    } else if (mesh.material) {
      mesh.material = mapMat(mesh.material);
    }
  });
}

function attachRigSockets(
  root: THREE.Object3D,
  nodes: {
    spine: THREE.Object3D | null;
    leftUpperArm: THREE.Object3D | null;
    leftForearm: THREE.Object3D | null;
    leftHand: THREE.Object3D | null;
    rightUpperArm: THREE.Object3D | null;
    rightForearm: THREE.Object3D | null;
    rightHand: THREE.Object3D | null;
  }
): Record<OperatorAttachmentSocketName, THREE.Object3D> {
  const parentMap: Record<string, THREE.Object3D> = {
    Root: root,
    Spine: nodes.spine ?? root,
    LeftUpperArm: nodes.leftUpperArm ?? root,
    LeftForearm: nodes.leftForearm ?? root,
    LeftHand: nodes.leftHand ?? nodes.leftForearm ?? root,
    RightUpperArm: nodes.rightUpperArm ?? root,
    RightForearm: nodes.rightForearm ?? root,
    RightHand: nodes.rightHand ?? nodes.rightForearm ?? root,
  };

  const sockets = {} as Record<OperatorAttachmentSocketName, THREE.Object3D>;
  for (const key of Object.keys(OPERATOR_ATTACHMENT_SOCKETS) as OperatorAttachmentSocketName[]) {
    const spec = OPERATOR_ATTACHMENT_SOCKETS[key];
    const socket = new THREE.Object3D();
    socket.name = spec.name;
    socket.position.set(spec.localPosition[0], spec.localPosition[1], spec.localPosition[2]);
    socket.rotation.set(spec.localRotation[0], spec.localRotation[1], spec.localRotation[2]);
    const parent = parentMap[spec.parentNode] ?? root;
    parent.add(socket);
    sockets[key] = socket;
  }
  return sockets;
}

function extractRigNodes(root: THREE.Object3D): OperatorRigNodes {
  const pelvis = root.getObjectByName('Pelvis') ?? null;
  const spine = root.getObjectByName('Spine') ?? null;
  const neck = root.getObjectByName('Neck') ?? null;
  const head = root.getObjectByName('Head') ?? null;
  const leftUpperArm = root.getObjectByName('LeftUpperArm') ?? null;
  const leftForearm = root.getObjectByName('LeftForearm') ?? null;
  const leftHand = root.getObjectByName('LeftHand') ?? null;
  const rightUpperArm = root.getObjectByName('RightUpperArm') ?? null;
  const rightForearm = root.getObjectByName('RightForearm') ?? null;
  const rightHand = root.getObjectByName('RightHand') ?? null;
  const leftThigh = root.getObjectByName('LeftThigh') ?? null;
  const leftShin = root.getObjectByName('LeftShin') ?? null;
  const rightThigh = root.getObjectByName('RightThigh') ?? null;
  const rightShin = root.getObjectByName('RightShin') ?? null;
  const leftBrow = root.getObjectByName('LeftBrow') ?? null;
  const rightBrow = root.getObjectByName('RightBrow') ?? null;
  const leftEyelid = root.getObjectByName('LeftEyelid') ?? null;
  const rightEyelid = root.getObjectByName('RightEyelid') ?? null;
  const jawMouth = root.getObjectByName('JawMouth') ?? null;

  const sockets = attachRigSockets(root, {
    spine,
    leftUpperArm,
    leftForearm,
    leftHand,
    rightUpperArm,
    rightForearm,
    rightHand,
  });

  return {
    root,
    pelvis,
    spine,
    neck,
    head,
    leftUpperArm,
    leftForearm,
    leftHand,
    rightUpperArm,
    rightForearm,
    rightHand,
    leftThigh,
    leftShin,
    rightThigh,
    rightShin,
    leftBrow,
    rightBrow,
    leftEyelid,
    rightEyelid,
    jawMouth,
    sockets,
    basePelvisY: pelvis ? pelvis.position.y : 0.88,
    baseLeftBrowY: leftBrow ? leftBrow.position.y : 0.146,
    baseRightBrowY: rightBrow ? rightBrow.position.y : 0.146,
    baseLeftLidY: leftEyelid ? leftEyelid.position.y : 0.135,
    baseRightLidY: rightEyelid ? rightEyelid.position.y : 0.135,
    baseMouthScaleY: jawMouth ? jawMouth.scale.y : 1.0,
  };
}

function countMeshStats(root: THREE.Object3D): { meshes: number; triangles: number } {
  let meshes = 0;
  let triangles = 0;
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    meshes++;
    const geo = (obj as THREE.Mesh).geometry;
    if (geo.index) {
      triangles += Math.floor(geo.index.count / 3);
    } else if (geo.attributes.position) {
      triangles += Math.floor(geo.attributes.position.count / 3);
    }
  });
  return { meshes, triangles };
}

function wrapAngleRad(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function presetToLod(preset: GraphicsPresetId, effectsQuality?: string): OperatorLodTier {
  if (preset === 'ultra') return 'ultra';
  if (preset === 'medium') return 'medium';
  if (preset === 'low') return 'low';
  if (preset === 'potato') return 'potato';
  if (effectsQuality === 'high') return 'ultra';
  if (effectsQuality === 'medium') return 'medium';
  if (effectsQuality === 'low') return 'low';
  return 'potato';
}

/**
 * Standalone Default Operator character controller for PROJECT AFTERMATH.
 *
 * Designed for drop-in compatibility with the existing player movement system
 * without modifying or replacing the player controller, camera, or weapons.
 * Supports:
 * - 4 graphics preset LODs (ultra, medium, low, potato)
 * - Standing, idle, walking, running, turning, crouching, and prone poses
 * - Independently animatable LeftHand and RightHand wrist-pivoted nodes
 * - Documented arm, wrist, hand, and camera attachment sockets for future FP integration
 */
export class DefaultOperatorController {
  public readonly group: THREE.Group;
  private lodModels: Partial<Record<OperatorLodTier, THREE.Group>> = {};
  private lodRigs: Partial<Record<OperatorLodTier, OperatorRigNodes>> = {};
  private lodStats: Record<OperatorLodTier, { meshes: number; triangles: number }> = {
    ultra: { meshes: 0, triangles: 0 },
    medium: { meshes: 0, triangles: 0 },
    low: { meshes: 0, triangles: 0 },
    potato: { meshes: 0, triangles: 0 },
  };
  private activeLod: OperatorLodTier = 'medium';
  private loaded = false;

  // Locomotion & posture state
  private elapsed = 0;
  private gaitPhase = 0;
  private stance: OperatorStance = 'standing';
  private locomotionMode: OperatorLocomotionMode = 'idle';
  private crouchBlend = 0;
  private proneBlend = 0;
  private walkBlend = 0;
  private runBlend = 0;
  private turnBlend = 0;
  private moveSpeed = 0;
  private strafeSpeed = 0;
  private turnRate = 0;
  private bodyYaw = 0;
  private prevInputYaw = 0;
  private headPitch = 0;

  // Natural blinking
  private blinkTimer = 2.8;
  private blinkPhase = 0;

  // Independent hand pose overrides (prepared for future weapon / interaction / FP systems)
  private leftHandOverride: OperatorHandPose | null = null;
  private rightHandOverride: OperatorHandPose | null = null;

  constructor(initialPos: THREE.Vector3 = new THREE.Vector3(0, 0, 0), initialYaw = 0) {
    this.group = new THREE.Group();
    this.group.name = 'DefaultOperator_Player';
    this.group.userData.characterId = OPERATOR_CHARACTER_METADATA.id;
    this.group.userData.characterName = OPERATOR_CHARACTER_METADATA.name;
    this.group.userData.officialTitle = OPERATOR_CHARACTER_METADATA.officialTitle;
    this.group.position.copy(initialPos);
    this.bodyYaw = initialYaw;
    this.prevInputYaw = initialYaw;
    this.group.rotation.y = initialYaw;
  }

  public async loadModels(gltfLoader: GLTFLoader): Promise<void> {
    const detailedMats = createOperatorMaterialSet(false);
    const simplifiedMats = createOperatorMaterialSet(true);

    const tiers: Array<{ tier: OperatorLodTier; url: string; simplified: boolean; shadow: boolean }> = [
      { tier: 'ultra', url: 'assets/models/default_operator_ultra.glb', simplified: false, shadow: true },
      { tier: 'medium', url: 'assets/models/default_operator_medium.glb', simplified: false, shadow: true },
      { tier: 'low', url: 'assets/models/default_operator_low.glb', simplified: true, shadow: true },
      { tier: 'potato', url: 'assets/models/default_operator_potato.glb', simplified: true, shadow: false },
    ];

    const results = await Promise.all(
      tiers.map(async (t) => {
        try {
          const gltf = await gltfLoader.loadAsync(t.url);
          const root = gltf.scene;
          root.name = `DefaultOperatorLOD_${t.tier}`;
          applyMaterialSetToModel(root, t.simplified ? simplifiedMats : detailedMats, t.shadow);
          // Ensure boots rest strictly at y = 0.000
          const box = new THREE.Box3().setFromObject(root);
          if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.001) {
            root.position.y -= box.min.y;
          }
          return { tier: t.tier, root };
        } catch {
          return { tier: t.tier, root: null };
        }
      })
    );

    for (const res of results) {
      if (!res.root) continue;
      this.lodModels[res.tier] = res.root;
      this.lodRigs[res.tier] = extractRigNodes(res.root);
      this.lodStats[res.tier] = countMeshStats(res.root);
      res.root.visible = res.tier === this.activeLod;
      this.group.add(res.root);
      this.loaded = true;
    }

    this.applyPoseToActiveRig();
  }

  public setLodTier(tier: OperatorLodTier): void {
    this.activeLod = tier;
    for (const key of ['ultra', 'medium', 'low', 'potato'] as OperatorLodTier[]) {
      const m = this.lodModels[key];
      if (m) m.visible = key === tier;
    }
    this.applyPoseToActiveRig();
  }

  public applyGraphicsSettings(g: GraphicsSettings): void {
    const tier = presetToLod(g.preset, g.effectsQuality);
    this.setLodTier(tier);
  }

  /**
   * Independently animate the left or right hand/arm for future weapon holding,
   * reloads, barrier repairs, or first-person integration.
   */
  public setHandPose(side: 'left' | 'right', pose: OperatorHandPose): void {
    if (side === 'left') {
      this.leftHandOverride = { ...pose };
    } else {
      this.rightHandOverride = { ...pose };
    }
    this.applyPoseToActiveRig();
  }

  public clearHandPose(side: 'left' | 'right'): void {
    if (side === 'left') {
      this.leftHandOverride = null;
    } else {
      this.rightHandOverride = null;
    }
    this.applyPoseToActiveRig();
  }

  /**
   * Retrieve a named attachment socket on the currently active LOD rig.
   */
  public getAttachmentSocket(name: OperatorAttachmentSocketName): THREE.Object3D | null {
    const rig = this.lodRigs[this.activeLod];
    return rig ? rig.sockets[name] ?? null : null;
  }

  /**
   * Preview or force a specific locomotion mode directly (useful for standalone inspection).
   */
  public setPreviewMode(mode: OperatorLocomotionMode): void {
    this.locomotionMode = mode;
    if (mode === 'crouching') {
      this.stance = 'crouching';
      this.moveSpeed = 0;
    } else if (mode === 'prone') {
      this.stance = 'prone';
      this.moveSpeed = 0;
    } else if (mode === 'walking') {
      this.stance = 'standing';
      this.moveSpeed = 4.2;
    } else if (mode === 'running') {
      this.stance = 'standing';
      this.moveSpeed = 7.2;
    } else if (mode === 'turning') {
      this.stance = 'standing';
      this.moveSpeed = 0;
      this.turnRate = 1.8;
    } else {
      this.stance = 'standing';
      this.moveSpeed = 0;
      this.turnRate = 0;
    }
    this.applyPoseToActiveRig();
  }

  /**
   * Non-invasive synchronization hook compatible with the existing player movement controller.
   */
  public syncFromPlayerMotion(input: OperatorMotionInput, dt: number): void {
    if (!this.loaded) return;
    const step = Math.min(0.05, Math.max(0.0001, dt));
    this.elapsed += step;

    if (input.position) {
      this.group.position.set(input.position.x, input.position.y, input.position.z);
    }

    const yawDelta = wrapAngleRad(input.yaw - this.prevInputYaw);
    this.prevInputYaw = input.yaw;
    const computedTurnRate = input.turnRate !== undefined ? input.turnRate : yawDelta / step;
    this.turnRate = damp(this.turnRate, THREE.MathUtils.clamp(computedTurnRate, -4.5, 4.5), 10, step);

    this.bodyYaw = input.yaw;
    this.group.rotation.y = this.bodyYaw;
    this.headPitch = damp(this.headPitch, THREE.MathUtils.clamp(input.pitch, -0.75, 0.75), 14, step);

    this.stance = input.stance;
    this.moveSpeed = Math.max(0, input.speed);
    this.strafeSpeed = input.strafeSpeed ?? 0;

    // Smoothly blend posture weights
    const targetCrouch = this.stance === 'crouching' ? 1 : 0;
    const targetProne = this.stance === 'prone' ? 1 : 0;
    this.crouchBlend = damp(this.crouchBlend, targetCrouch, 10, step);
    this.proneBlend = damp(this.proneBlend, targetProne, 8.5, step);

    const moving = this.moveSpeed > 0.15;
    const targetRun = moving && input.sprinting && this.stance === 'standing' ? 1 : 0;
    const targetWalk = moving && targetRun < 0.5 ? Math.min(1, this.moveSpeed / 4.5) : 0;
    const targetTurn = !moving && Math.abs(this.turnRate) > 0.25 ? Math.min(1, Math.abs(this.turnRate) / 2.2) : 0;

    this.walkBlend = damp(this.walkBlend, targetWalk, 10, step);
    this.runBlend = damp(this.runBlend, targetRun, 10, step);
    this.turnBlend = damp(this.turnBlend, targetTurn, 10, step);

    // Derive semantic locomotion mode
    if (this.stance === 'prone') {
      this.locomotionMode = 'prone';
    } else if (this.stance === 'crouching') {
      this.locomotionMode = 'crouching';
    } else if (targetRun > 0.5) {
      this.locomotionMode = 'running';
    } else if (moving) {
      this.locomotionMode = 'walking';
    } else if (targetTurn > 0.2) {
      this.locomotionMode = 'turning';
    } else {
      this.locomotionMode = 'idle';
    }

    // Advance gait phase matching main.ts bob cadence (standing 8.5, sprint 13, crouch 6.2, prone 4.2)
    const cadence =
      this.stance === 'prone'
        ? 4.2
        : this.stance === 'crouching'
          ? 6.2
          : targetRun > 0.5
            ? 12.8
            : 8.4;
    if (moving) {
      this.gaitPhase += step * cadence;
    } else if (targetTurn > 0.2) {
      this.gaitPhase += step * 5.2;
    }

    // Natural blinking cadence
    this.blinkTimer -= step;
    if (this.blinkTimer <= 0) {
      this.blinkPhase = 1.0;
      this.blinkTimer = 2.6 + ((Math.sin(this.elapsed * 3.1) + 1) * 1.4);
    }
    if (this.blinkPhase > 0) {
      this.blinkPhase = Math.max(0, this.blinkPhase - step * 7.5);
    }

    this.applyPoseToActiveRig();
  }

  /**
   * Standalone update tick for idle/preview rendering without external player motion input.
   */
  public updateIdle(dt: number): void {
    this.syncFromPlayerMotion(
      {
        yaw: this.bodyYaw,
        pitch: this.headPitch,
        speed: this.moveSpeed,
        stance: this.stance,
        sprinting: this.locomotionMode === 'running',
        turnRate: this.locomotionMode === 'turning' ? this.turnRate : 0,
      },
      dt
    );
  }

  private applyPoseToActiveRig(): void {
    const rig = this.lodRigs[this.activeLod];
    if (!rig) return;

    const t = this.elapsed;
    const breath = Math.sin(t * 1.75);
    const weightShift = Math.sin(t * 0.72);
    const gaitSin = Math.sin(this.gaitPhase);
    const gaitCos = Math.cos(this.gaitPhase);

    const strideAmp = this.walkBlend * 0.42 + this.runBlend * 0.78;
    const proneMoveAmp = this.proneBlend * Math.min(1, this.moveSpeed / 1.8) * 0.45;
    const turnSign = Math.sign(this.turnRate);

    // 1. Pelvis height, pitch, bob, and sway
    if (rig.pelvis) {
      const crouchDrop = this.crouchBlend * 0.28;
      const proneDrop = this.proneBlend * 0.64;
      const gaitBob = Math.abs(gaitSin) * (this.walkBlend * 0.028 + this.runBlend * 0.052) * (1 - this.proneBlend);
      rig.pelvis.position.y = rig.basePelvisY - crouchDrop - proneDrop + gaitBob + breath * 0.004 * (1 - this.proneBlend);

      // Prone rotates whole body flat (+X tilts torso forward toward ground in Three.js +Z forward space)
      const pronePitch = this.proneBlend * 1.44;
      const crouchPitch = this.crouchBlend * 0.16;
      const runLean = this.runBlend * 0.12;
      rig.pelvis.rotation.x = pronePitch + crouchPitch + runLean;
      rig.pelvis.rotation.y = gaitSin * (this.walkBlend * 0.06 + this.runBlend * 0.10) + turnSign * this.turnBlend * 0.10;
      rig.pelvis.rotation.z = weightShift * 0.014 * (1 - this.proneBlend) - this.strafeSpeed * 0.015;
    }

    // 2. Spine breathing, counter-twist, and crouch/prone posture
    if (rig.spine) {
      const crouchSpineLean = this.crouchBlend * 0.22;
      const proneChestLift = -this.proneBlend * 0.26;
      const runLean = this.runBlend * 0.10;
      rig.spine.rotation.x = crouchSpineLean + proneChestLift + runLean + breath * 0.014;
      rig.spine.rotation.y =
        -gaitSin * (this.walkBlend * 0.08 + this.runBlend * 0.14) +
        turnSign * this.turnBlend * 0.18;
      rig.spine.rotation.z = -weightShift * 0.010;
    }

    // 3. Neck & Head (compensates for crouch/prone pitch to keep eyes forward!)
    if (rig.neck) {
      const neckComp = -this.crouchBlend * 0.18 - this.proneBlend * 0.56;
      rig.neck.rotation.x = neckComp + this.headPitch * 0.35;
      rig.neck.rotation.y = turnSign * this.turnBlend * 0.16;
    }
    if (rig.head) {
      const headComp = -this.crouchBlend * 0.14 - this.proneBlend * 0.62;
      rig.head.rotation.x = headComp + this.headPitch * 0.65;
      rig.head.rotation.y = turnSign * this.turnBlend * 0.20;
      rig.head.rotation.z = Math.sin(t * 0.55) * 0.012;
    }

    // Update FirstPersonCameraAnchor height to match active stance eye height
    const camAnchor = rig.sockets.FirstPersonCameraAnchor;
    if (camAnchor) {
      const eyeY =
        OPERATOR_RIG_METRICS.standingEyeHeight * (1 - this.crouchBlend - this.proneBlend) +
        OPERATOR_RIG_METRICS.crouchingEyeHeight * this.crouchBlend +
        OPERATOR_RIG_METRICS.proneEyeHeight * this.proneBlend;
      camAnchor.position.set(0, eyeY, 0);
    }

    // 4. Arms & Independent Hands (Left & Right)
    const applyArmAndHand = (
      side: 'left' | 'right',
      upperArm: THREE.Object3D | null,
      forearm: THREE.Object3D | null,
      hand: THREE.Object3D | null,
      override: OperatorHandPose | null
    ) => {
      const s = side === 'left' ? -1 : 1;
      const phase = side === 'left' ? gaitSin : -gaitSin;
      const crawlPhase = side === 'left' ? Math.sin(this.gaitPhase) : Math.sin(this.gaitPhase + Math.PI);

      // Base locomotion arm angles
      let upperX =
        -phase * (this.walkBlend * 0.36 + this.runBlend * 0.72) +
        this.crouchBlend * -0.18 +
        this.proneBlend * (-1.18 + crawlPhase * proneMoveAmp);
      let upperY = s * (0.04 + this.proneBlend * 0.18);
      let upperZ = s * (-0.06 - this.runBlend * 0.08 - this.proneBlend * 0.24) + breath * 0.012 * s;

      let foreX =
        -0.16 -
        Math.max(0, -phase) * (this.walkBlend * 0.28 + this.runBlend * 0.65) -
        this.runBlend * 0.48 -
        this.crouchBlend * 0.24 -
        this.proneBlend * 0.85;
      let foreY = s * (0.04 + this.proneBlend * 0.22);

      let handX = 0.06 + this.runBlend * 0.08 + this.proneBlend * 0.38;
      let handY = s * 0.03;
      let handZ = s * -0.04;

      // Apply independent hand/arm override cleanly when active
      if (override) {
        const w = THREE.MathUtils.clamp(override.weight ?? 1.0, 0, 1);
        upperX += (override.armPitchOffset ?? 0) * w;
        upperY += (override.armYawOffset ?? 0) * w;
        foreX += (override.elbowPitchOffset ?? 0) * w;
        handX = THREE.MathUtils.lerp(handX, override.wristPitch ?? handX, w);
        handY = THREE.MathUtils.lerp(handY, override.wristYaw ?? handY, w);
        handZ = THREE.MathUtils.lerp(handZ, override.wristRoll ?? handZ, w);
      }

      if (upperArm) {
        upperArm.rotation.x = upperX;
        upperArm.rotation.y = upperY;
        upperArm.rotation.z = upperZ;
      }
      if (forearm) {
        forearm.rotation.x = foreX;
        forearm.rotation.y = foreY;
      }
      if (hand) {
        hand.rotation.x = handX;
        hand.rotation.y = handY;
        hand.rotation.z = handZ;
      }
    };

    applyArmAndHand('left', rig.leftUpperArm, rig.leftForearm, rig.leftHand, this.leftHandOverride);
    applyArmAndHand('right', rig.rightUpperArm, rig.rightForearm, rig.rightHand, this.rightHandOverride);

    // 5. Legs (standing, walking, running, turning step, crouching knee-bend, prone trailing legs)
    const turnStepL = this.turnBlend * Math.max(0, gaitSin) * 0.18;
    const turnStepR = this.turnBlend * Math.max(0, -gaitSin) * 0.18;

    if (rig.leftThigh && rig.leftShin) {
      const hipSwing = gaitSin * strideAmp + turnStepL;
      const crouchHip = -this.crouchBlend * 0.78;
      const proneHip = this.proneBlend * (0.08 + Math.sin(this.gaitPhase) * proneMoveAmp * 0.4);
      rig.leftThigh.rotation.x = hipSwing + crouchHip + proneHip;
      rig.leftThigh.rotation.z = -0.02 - this.proneBlend * 0.08;

      const walkKnee = Math.max(0, -gaitCos) * (this.walkBlend * 0.45 + this.runBlend * 0.85) + turnStepL * 1.1;
      const crouchKnee = this.crouchBlend * 1.24;
      const proneKnee = this.proneBlend * (0.14 + Math.max(0, Math.sin(this.gaitPhase)) * proneMoveAmp * 0.5);
      rig.leftShin.rotation.x = walkKnee + crouchKnee + proneKnee;
    }

    if (rig.rightThigh && rig.rightShin) {
      const hipSwing = -gaitSin * strideAmp + turnStepR;
      const crouchHip = -this.crouchBlend * 0.68;
      const proneHip = this.proneBlend * (0.08 - Math.sin(this.gaitPhase) * proneMoveAmp * 0.4);
      rig.rightThigh.rotation.x = hipSwing + crouchHip + proneHip;
      rig.rightThigh.rotation.z = 0.02 + this.proneBlend * 0.08;

      const walkKnee = Math.max(0, gaitCos) * (this.walkBlend * 0.45 + this.runBlend * 0.85) + turnStepR * 1.1;
      const crouchKnee = this.crouchBlend * 1.16;
      const proneKnee = this.proneBlend * (0.14 + Math.max(0, -Math.sin(this.gaitPhase)) * proneMoveAmp * 0.5);
      rig.rightShin.rotation.x = walkKnee + crouchKnee + proneKnee;
    }

    // 6. Subtle natural blinking (Ultra & Medium facial nodes)
    const blinkAmt = Math.sin(this.blinkPhase * Math.PI);
    if (rig.leftEyelid) {
      rig.leftEyelid.position.y = rig.baseLeftLidY - blinkAmt * 0.008;
      rig.leftEyelid.scale.y = 1.0 + blinkAmt * 1.75;
    }
    if (rig.rightEyelid) {
      rig.rightEyelid.position.y = rig.baseRightLidY - blinkAmt * 0.008;
      rig.rightEyelid.scale.y = 1.0 + blinkAmt * 1.75;
    }
    if (rig.leftBrow) {
      rig.leftBrow.position.y = rig.baseLeftBrowY;
    }
    if (rig.rightBrow) {
      rig.rightBrow.position.y = rig.baseRightBrowY;
    }
    if (rig.jawMouth) {
      rig.jawMouth.scale.y = rig.baseMouthScaleY;
    }
  }

  public getStateSnapshot(): OperatorStateSnapshot {
    return {
      characterId: OPERATOR_CHARACTER_METADATA.id,
      characterName: OPERATOR_CHARACTER_METADATA.name,
      officialTitle: OPERATOR_CHARACTER_METADATA.officialTitle,
      loaded: this.loaded,
      activeLod: this.activeLod,
      stance: this.stance,
      locomotionMode: this.locomotionMode,
      position: {
        x: Number(this.group.position.x.toFixed(3)),
        y: Number(this.group.position.y.toFixed(3)),
        z: Number(this.group.position.z.toFixed(3)),
      },
      bodyYawDeg: Number(THREE.MathUtils.radToDeg(this.bodyYaw).toFixed(1)),
      headPitchDeg: Number(THREE.MathUtils.radToDeg(this.headPitch).toFixed(1)),
      moveSpeed: Number(this.moveSpeed.toFixed(2)),
      turnRateRad: Number(this.turnRate.toFixed(2)),
      leftHandOverrideActive: this.leftHandOverride !== null,
      rightHandOverrideActive: this.rightHandOverride !== null,
      sockets: Object.keys(OPERATOR_ATTACHMENT_SOCKETS) as OperatorAttachmentSocketName[],
      lodCounts: {
        ultra: { ...this.lodStats.ultra },
        medium: { ...this.lodStats.medium },
        low: { ...this.lodStats.low },
        potato: { ...this.lodStats.potato },
      },
    };
  }
}
