import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GraphicsPresetId, GraphicsSettings } from './types';

export type JulianLodTier = 'ultra' | 'medium' | 'low' | 'potato';

/**
 * Story-ready dialogue moods supporting all planned PROTOCOL: GENESIS beats:
 * - 'analytical': XR-9 upgrade path explanations, Protocol: Genesis technical guidance
 * - 'composed': Initial introduction, calm conversations with Vance
 * - 'concerned': Reacting to Harvester activation or facility hazards
 * - 'urgent': High-stakes Protocol: Genesis directives
 * - 'somber': Reacting to Vance's transformation / weight of confinement
 * - 'determined': Final dialogue supporting COMPLETE THE STORY / CONTINUE SURVIVAL
 */
export type JulianDialogueMood =
  | 'analytical'
  | 'composed'
  | 'concerned'
  | 'urgent'
  | 'somber'
  | 'determined';

export interface JulianStateSnapshot {
  loaded: boolean;
  activeLod: JulianLodTier;
  position: { x: number; y: number; z: number };
  bodyYawDeg: number;
  headYawDeg: number;
  headPitchDeg: number;
  alertness: number;
  trackingTarget: boolean;
  targetDistance: number;
  dialogueActive: boolean;
  dialogueMood: JulianDialogueMood;
  inContainmentBounds: boolean;
  lodCounts: Record<JulianLodTier, { meshes: number; triangles: number }>;
}

const CELL_B_BOUNDS = {
  minX: 11.75,
  maxX: 15.25,
  minZ: -71.85,
  maxZ: -68.55,
};

interface JulianRigNodes {
  root: THREE.Object3D;
  pelvis: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftUpperArm: THREE.Object3D | null;
  leftForearm: THREE.Object3D | null;
  rightUpperArm: THREE.Object3D | null;
  rightForearm: THREE.Object3D | null;
  leftThigh: THREE.Object3D | null;
  leftShin: THREE.Object3D | null;
  rightThigh: THREE.Object3D | null;
  rightShin: THREE.Object3D | null;
  leftBrow: THREE.Object3D | null;
  rightBrow: THREE.Object3D | null;
  leftEyelid: THREE.Object3D | null;
  rightEyelid: THREE.Object3D | null;
  jawMouth: THREE.Object3D | null;
  basePelvisY: number;
  baseLeftBrowY: number;
  baseRightBrowY: number;
  baseLeftLidY: number;
  baseRightLidY: number;
  baseMouthScaleY: number;
}

interface JulianMaterialSet {
  skin: THREE.MeshStandardMaterial;
  fatigue: THREE.MeshStandardMaterial;
  lips: THREE.MeshStandardMaterial;
  hairDark: THREE.MeshStandardMaterial;
  hairBlonde: THREE.MeshStandardMaterial;
  eyeSclera: THREE.MeshStandardMaterial;
  eyeIris: THREE.MeshStandardMaterial;
  labCoat: THREE.MeshStandardMaterial;
  labCoatAtlas: THREE.MeshStandardMaterial;
  undershirt: THREE.MeshStandardMaterial;
  trousers: THREE.MeshStandardMaterial;
  shoes: THREE.MeshStandardMaterial;
  shoeSole: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  badge: THREE.MeshStandardMaterial;
  backStencil: THREE.MeshStandardMaterial;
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
    // Fine cotton/linen lab coat or institutional twill weave + subtle confinement creases
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const weave = ((x + y + seed) % 4 === 0) ? 12 : -6;
        const crease = Math.sin(x * 0.14 + y * 0.22 + seed) * 14 * creaseStrength;
        const grain = Math.sin(x * 1.9 + seed) * Math.cos(y * 1.7 - seed) * 8;
        const v = Math.max(42, Math.min(216, Math.round(128 + weave + crease + grain)));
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

function makeLabCoatWearTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Worn off-white / light-grey Cold-War research lab coat base
    ctx.fillStyle = '#d1cbc0';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle fabric weave & dusty confinement patina
    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const n = Math.sin(x * 0.23 + y * 0.19) * Math.cos(x * 0.07 - y * 0.13);
        const delta = Math.round(n * 8);
        const r = Math.max(178, Math.min(220, 209 + delta));
        const g = Math.max(173, Math.min(215, 203 + delta));
        const b = Math.max(162, Math.min(204, 192 + delta));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }

    // Subtle faint dust & crease smudges from prolonged confinement
    ctx.fillStyle = 'rgba(138, 130, 118, 0.12)';
    for (let i = 0; i < 16; i++) {
      const rx = (i * 67 + 19) % 230;
      const ry = (i * 43 + 31) % 230;
      ctx.fillRect(rx, ry, 28, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Readable Subject 07 Containment ID Badge clipped to Julian's lab coat chest pocket.
 * flipY = false matches Blender planar_front UV (top of canvas -> top of badge, left -> left).
 */
export function makeSubject07BadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 356;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Laminated off-white Cold-War facility containment ID card
    ctx.fillStyle = '#e7e5dc';
    ctx.fillRect(0, 0, 256, 356);

    // Subtle worn card border
    ctx.strokeStyle = '#36444c';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 344);

    // Top dark slate-teal Research Division header bar
    ctx.fillStyle = '#1b313a';
    ctx.fillRect(10, 10, 236, 56);
    ctx.fillStyle = '#edf3f5';
    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SUB-LEVEL ZERO', 128, 36);
    ctx.fillStyle = '#92ccd4';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('CONTAINMENT ID', 128, 56);

    // Prominent amber-ochre SUBJECT 07 identification strip
    ctx.fillStyle = '#b85a24';
    ctx.fillRect(14, 74, 228, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('SUBJECT 07', 128, 105);

    // ID photo box (left) + personnel details (right)
    ctx.fillStyle = '#cfd5d8';
    ctx.fillRect(20, 130, 88, 104);
    ctx.strokeStyle = '#4e5d66';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 130, 88, 104);
    // Subtle institutional silhouette in ID photo box (dark hair + light streak hint)
    ctx.fillStyle = '#2d343b';
    ctx.beginPath();
    ctx.arc(64, 166, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d4c8a6';
    ctx.fillRect(67, 148, 14, 14);
    ctx.fillStyle = '#333b44';
    ctx.fillRect(36, 192, 56, 40);

    // Personnel data text
    ctx.textAlign = 'left';
    ctx.fillStyle = '#171f24';
    ctx.font = 'bold 19px monospace';
    ctx.fillText('JULIAN, R.', 116, 156);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#33424a';
    ctx.fillText('RES. ASST.', 116, 180);
    ctx.fillText('CELL: B-07', 116, 202);
    ctx.fillText('CLR: HOLD', 116, 224);

    // Divider line
    ctx.fillStyle = '#859096';
    ctx.fillRect(18, 248, 220, 2);

    // Barcode strip at bottom
    ctx.fillStyle = '#181c20';
    for (let x = 24; x < 232; x += 6) {
      const w = ((x * 5 + 3) % 3 === 0) ? 4 : 2;
      ctx.fillRect(x, 264, w, 48);
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('ID-07-SLZ-1989', 128, 334);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Upper-back lab coat stencil ("07 / SUBJECT").
 * Blender planar_back UV maps viewer's left (+X) -> u=0 and top (+Z) -> glTF v=0,
 * so flipY = false renders upright, left-to-right text without mirroring.
 */
export function makeBackStencil07Texture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Off-white worn lab coat fabric matching JulianLabCoat
    ctx.fillStyle = '#cdc7bc';
    ctx.fillRect(0, 0, 256, 192);

    // Worn dark charcoal-slate industrial stencil "07"
    ctx.fillStyle = 'rgba(32, 42, 50, 0.84)';
    ctx.font = 'bold 116px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('07', 128, 86);

    // Sub-label "SUBJECT"
    ctx.fillStyle = 'rgba(38, 48, 56, 0.74)';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('SUBJECT', 128, 156);

    // Subtle fabric crease/wear distress across stencil ink
    ctx.fillStyle = 'rgba(205, 199, 188, 0.32)';
    for (let i = 0; i < 16; i++) {
      const rx = (i * 43 + 11) % 235;
      const ry = (i * 31 + 7) % 178;
      ctx.fillRect(rx, ry, 24, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Research Division shoulder sleeve patch ("RESEARCH DIV. / SUB-LEVEL 0").
 * Blender planar_side_pos_x UV maps viewer's left (character front, -Y) -> u=0
 * and top (+Z) -> glTF v=0, so flipY = false renders upright, left-to-right text.
 */
export function makeResearchSleevePatchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Subtle lab coat border margin
    ctx.fillStyle = '#cdc7bc';
    ctx.fillRect(0, 0, 256, 256);

    // Institutional Cold-War Research Division patch body
    ctx.fillStyle = '#1e303a';
    ctx.fillRect(14, 14, 228, 228);

    // Stitched outer & inner borders
    ctx.strokeStyle = '#c5b896';
    ctx.lineWidth = 8;
    ctx.strokeRect(22, 22, 212, 212);
    ctx.strokeStyle = '#5c7c88';
    ctx.lineWidth = 2;
    ctx.strokeRect(32, 32, 192, 192);

    // Header text: RESEARCH DIV.
    ctx.fillStyle = '#ece6d4';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RESEARCH DIV.', 128, 66);

    // Minimalist Cold-War bio-resonance wave/ring emblem
    ctx.strokeStyle = '#8ac0ca';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#d49a4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(86, 128);
    ctx.lineTo(106, 128);
    ctx.lineTo(116, 108);
    ctx.lineTo(128, 148);
    ctx.lineTo(140, 114);
    ctx.lineTo(150, 128);
    ctx.lineTo(170, 128);
    ctx.stroke();

    // Footer text: SUB-LEVEL 0
    ctx.fillStyle = '#a8c6ce';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('BIO-RESONANCE', 128, 186);
    ctx.fillStyle = '#d9ccb0';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('DEPT. 07', 128, 210);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Shared 512x512 Potato / Chromebook atlas combining:
 * - Top-Left (0..256, 0..256): worn off-white lab coat fabric swatch (#cfc9bc)
 * - Top-Right (264..504, 38..218): "07 / SUBJECT" back stencil
 * - Bottom-Left (8..248, 264..504): "RESEARCH DIV. / BIO-RESONANCE" sleeve patch
 * - Bottom-Right (256..512, 256..512): coat fabric bleed padding
 * Keeps Potato LOD at zero extra draw calls while preserving back stencil & sleeve patch.
 */
export function makeJulianPotatoCoatAtlasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Base lab coat fill across entire atlas (seamless mipmap bleed on all borders)
    ctx.fillStyle = '#cfc9bc';
    ctx.fillRect(0, 0, 512, 512);

    // Top-Right quadrant: "07 / SUBJECT" back stencil (x: 264..504, y: 38..218 => 240x180)
    const stencilCanvas = makeBackStencil07Texture().image as HTMLCanvasElement;
    ctx.fillStyle = '#cdc7bc';
    ctx.fillRect(256, 0, 256, 256);
    ctx.drawImage(stencilCanvas, 264, 38, 240, 180);

    // Bottom-Left quadrant: "RESEARCH DIV. / BIO-RESONANCE" sleeve patch (x: 8..248, y: 264..504 => 240x240)
    const patchCanvas = makeResearchSleevePatchTexture().image as HTMLCanvasElement;
    ctx.fillStyle = '#cdc7bc';
    ctx.fillRect(0, 256, 256, 256);
    ctx.drawImage(patchCanvas, 8, 264, 240, 240);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createJulianMaterialSet(simplified: boolean): JulianMaterialSet {
  const coatBump = simplified ? null : makeFabricBumpTexture(17, 1.0, 1.1);
  const coatMap = simplified ? null : makeLabCoatWearTexture();
  const trouserBump = simplified ? null : makeFabricBumpTexture(37, 1.2, 0.7);
  const badgeTex = makeSubject07BadgeTexture();
  const stencilTex = makeBackStencil07Texture();
  const patchTex = makeResearchSleevePatchTexture();
  const potatoCoatAtlasTex = simplified ? makeJulianPotatoCoatAtlasTexture() : null;

  // Warm light-medium skin tone inspired by reference
  const skin = new THREE.MeshStandardMaterial({
    name: 'JulianSkin',
    color: new THREE.Color(0xd8b398),
    roughness: simplified ? 0.84 : 0.70,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  // Subtle under-eye confinement fatigue contour
  const fatigue = new THREE.MeshStandardMaterial({
    name: 'JulianSkinFatigue',
    color: new THREE.Color(0xb28f84),
    roughness: simplified ? 0.88 : 0.78,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  // Natural muted lip tone
  const lips = new THREE.MeshStandardMaterial({
    name: 'JulianLips',
    color: new THREE.Color(0xb67d72),
    roughness: 0.62,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  // Textured jet-black / deep charcoal-brown hair
  const hairDark = new THREE.MeshStandardMaterial({
    name: 'JulianHairDark',
    color: new THREE.Color(0x18181b),
    roughness: simplified ? 0.80 : 0.62,
    metalness: 0.04,
    vertexColors: true,
    flatShading: simplified,
  });

  // Signature bleached platinum/warm-blonde front-left highlight section
  const hairBlonde = new THREE.MeshStandardMaterial({
    name: 'JulianHairBlonde',
    color: new THREE.Color(0xe5d6b0),
    roughness: simplified ? 0.76 : 0.56,
    metalness: 0.04,
    vertexColors: true,
    flatShading: simplified,
  });

  const eyeSclera = new THREE.MeshStandardMaterial({
    name: 'JulianEyeSclera',
    color: new THREE.Color(0xdedbd4),
    roughness: 0.26,
    metalness: 0.02,
    vertexColors: true,
  });

  const eyeIris = new THREE.MeshStandardMaterial({
    name: 'JulianEyeIris',
    color: new THREE.Color(0x211b18),
    roughness: 0.18,
    metalness: 0.04,
    vertexColors: true,
  });

  // Worn off-white / light-grey Research Division lab coat
  const labCoat = new THREE.MeshStandardMaterial({
    name: 'JulianLabCoat',
    color: new THREE.Color(simplified ? 0xcfc9bc : 0xffffff),
    map: coatMap,
    roughness: simplified ? 0.92 : 0.88,
    metalness: 0.02,
    bumpMap: coatBump,
    bumpScale: simplified ? 0 : 0.011,
    vertexColors: true,
    flatShading: simplified,
  });

  // Shared Potato / Chromebook lab coat + back stencil + sleeve patch atlas (0 extra draw calls)
  const labCoatAtlas = new THREE.MeshStandardMaterial({
    name: 'JulianLabCoatAtlas',
    color: new THREE.Color(0xffffff),
    map: potatoCoatAtlasTex,
    roughness: 0.90,
    metalness: 0.02,
    vertexColors: true,
    flatShading: true,
  });
  labCoatAtlas.userData.isOpticMaterial = true;

  // Dark charcoal / slate-blue undershirt
  const undershirt = new THREE.MeshStandardMaterial({
    name: 'JulianUndershirt',
    color: new THREE.Color(0x2c3846),
    roughness: 0.90,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  // Muted grey-khaki / slate institutional trousers
  const trousers = new THREE.MeshStandardMaterial({
    name: 'JulianTrousers',
    color: new THREE.Color(0x525654),
    roughness: simplified ? 0.94 : 0.88,
    metalness: 0.02,
    bumpMap: trouserBump,
    bumpScale: simplified ? 0 : 0.012,
    vertexColors: true,
    flatShading: simplified,
  });

  // Practical dark charcoal lab/work shoes
  const shoes = new THREE.MeshStandardMaterial({
    name: 'JulianShoes',
    color: new THREE.Color(0x2a2d30),
    roughness: simplified ? 0.82 : 0.66,
    metalness: 0.06,
    vertexColors: true,
    flatShading: simplified,
  });

  // Matte grey-rubber outsole
  const shoeSole = new THREE.MeshStandardMaterial({
    name: 'JulianShoeSole',
    color: new THREE.Color(0x464a48),
    roughness: 0.90,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  const belt = new THREE.MeshStandardMaterial({
    name: 'JulianBelt',
    color: new THREE.Color(0x232426),
    roughness: 0.56,
    metalness: 0.12,
    vertexColors: true,
  });

  const metal = new THREE.MeshStandardMaterial({
    name: 'JulianMetal',
    color: new THREE.Color(0x9ea6ac),
    roughness: 0.36,
    metalness: 0.62,
    vertexColors: true,
  });

  // Readable Subject 07 Containment ID Badge (protected from graphics simplification)
  const badge = new THREE.MeshStandardMaterial({
    name: 'JulianBadge',
    map: badgeTex,
    roughness: 0.32,
    metalness: 0.04,
    emissive: new THREE.Color(0x161c20),
    emissiveIntensity: 0.14,
  });
  badge.userData.isOpticMaterial = true;

  // Upper back "07 / SUBJECT" stencil
  const backStencil = new THREE.MeshStandardMaterial({
    name: 'JulianBackStencil',
    map: stencilTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  backStencil.userData.isOpticMaterial = true;

  // Research Division sleeve patch
  const sleevePatch = new THREE.MeshStandardMaterial({
    name: 'JulianSleevePatch',
    map: patchTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  sleevePatch.userData.isOpticMaterial = true;

  return {
    skin,
    fatigue,
    lips,
    hairDark,
    hairBlonde,
    eyeSclera,
    eyeIris,
    labCoat,
    labCoatAtlas,
    undershirt,
    trousers,
    shoes,
    shoeSole,
    belt,
    metal,
    badge,
    backStencil,
    sleevePatch,
  };
}

function applyMaterialSetToModel(model: THREE.Object3D, mats: JulianMaterialSet, castShadow: boolean): void {
  const mapMat = (m: THREE.Material): THREE.Material => {
    switch (m.name) {
      case 'JulianSkin':
        return mats.skin;
      case 'JulianSkinFatigue':
        return mats.fatigue;
      case 'JulianLips':
        return mats.lips;
      case 'JulianHairDark':
        return mats.hairDark;
      case 'JulianHairBlonde':
        return mats.hairBlonde;
      case 'JulianEyeSclera':
        return mats.eyeSclera;
      case 'JulianEyeIris':
        return mats.eyeIris;
      case 'JulianLabCoat':
        return mats.labCoat;
      case 'JulianLabCoatAtlas':
        return mats.labCoatAtlas;
      case 'JulianUndershirt':
        return mats.undershirt;
      case 'JulianTrousers':
        return mats.trousers;
      case 'JulianShoes':
        return mats.shoes;
      case 'JulianShoeSole':
        return mats.shoeSole;
      case 'JulianBelt':
        return mats.belt;
      case 'JulianMetal':
        return mats.metal;
      case 'JulianBadge':
        return mats.badge;
      case 'JulianBackStencil':
        return mats.backStencil;
      case 'JulianSleevePatch':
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

function extractRigNodes(root: THREE.Object3D): JulianRigNodes {
  const pelvis = root.getObjectByName('Pelvis') ?? null;
  const spine = root.getObjectByName('Spine') ?? null;
  const neck = root.getObjectByName('Neck') ?? null;
  const head = root.getObjectByName('Head') ?? null;
  const leftUpperArm = root.getObjectByName('LeftUpperArm') ?? null;
  const leftForearm = root.getObjectByName('LeftForearm') ?? null;
  const rightUpperArm = root.getObjectByName('RightUpperArm') ?? null;
  const rightForearm = root.getObjectByName('RightForearm') ?? null;
  const leftThigh = root.getObjectByName('LeftThigh') ?? null;
  const leftShin = root.getObjectByName('LeftShin') ?? null;
  const rightThigh = root.getObjectByName('RightThigh') ?? null;
  const rightShin = root.getObjectByName('RightShin') ?? null;
  const leftBrow = root.getObjectByName('LeftBrow') ?? null;
  const rightBrow = root.getObjectByName('RightBrow') ?? null;
  const leftEyelid = root.getObjectByName('LeftEyelid') ?? null;
  const rightEyelid = root.getObjectByName('RightEyelid') ?? null;
  const jawMouth = root.getObjectByName('JawMouth') ?? null;

  return {
    root,
    pelvis,
    spine,
    neck,
    head,
    leftUpperArm,
    leftForearm,
    rightUpperArm,
    rightForearm,
    leftThigh,
    leftShin,
    rightThigh,
    rightShin,
    leftBrow,
    rightBrow,
    leftEyelid,
    rightEyelid,
    jawMouth,
    basePelvisY: pelvis ? pelvis.position.y : 0.86,
    baseLeftBrowY: leftBrow ? leftBrow.position.y : 0.144,
    baseRightBrowY: rightBrow ? rightBrow.position.y : 0.144,
    baseLeftLidY: leftEyelid ? leftEyelid.position.y : 0.133,
    baseRightLidY: rightEyelid ? rightEyelid.position.y : 0.133,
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

function presetToLod(preset: GraphicsPresetId, effectsQuality?: string): JulianLodTier {
  if (preset === 'ultra') return 'ultra';
  if (preset === 'medium') return 'medium';
  if (preset === 'low') return 'low';
  if (preset === 'potato') return 'potato';
  if (effectsQuality === 'high') return 'ultra';
  if (effectsQuality === 'medium') return 'medium';
  if (effectsQuality === 'low') return 'low';
  return 'potato';
}

export class JulianCharacterController {
  public readonly group: THREE.Group;
  private lodModels: Partial<Record<JulianLodTier, THREE.Group>> = {};
  private lodRigs: Partial<Record<JulianLodTier, JulianRigNodes>> = {};
  private lodStats: Record<JulianLodTier, { meshes: number; triangles: number }> = {
    ultra: { meshes: 0, triangles: 0 },
    medium: { meshes: 0, triangles: 0 },
    low: { meshes: 0, triangles: 0 },
    potato: { meshes: 0, triangles: 0 },
  };
  private activeLod: JulianLodTier = 'medium';
  private loaded = false;

  private readonly homePos: THREE.Vector3;
  private homeYaw: number;

  // Smoothly damped animation state
  private elapsed = 0;
  private bodyYaw = 0;
  private targetBodyYaw = 0;
  private turnStepEnergy = 0;
  private headYaw = 0;
  private headPitch = 0;
  private alertness = 0;
  private trackingTarget = false;
  private lastTargetDist = 99;

  // Natural blinking
  private blinkTimer = 3.1;
  private blinkPhase = 0;

  // Dialogue & expression support for future PROTOCOL: GENESIS story scenes
  private dialogueActive = false;
  private dialogueBlend = 0;
  private dialogueMood: JulianDialogueMood = 'composed';
  private dialogueGestureTimer = 0;
  private dialogueGesturePulse = 0;

  constructor(homePos: THREE.Vector3 = new THREE.Vector3(13.5, -8.0, -70.6), homeYaw = Math.PI) {
    this.group = new THREE.Group();
    this.group.name = 'Julian_Subject07';
    this.homePos = homePos.clone();
    // Strictly clamp anchor inside Containment Cell B
    this.homePos.x = Math.max(CELL_B_BOUNDS.minX, Math.min(CELL_B_BOUNDS.maxX, this.homePos.x));
    this.homePos.z = Math.max(CELL_B_BOUNDS.minZ, Math.min(CELL_B_BOUNDS.maxZ, this.homePos.z));
    this.homeYaw = homeYaw;
    this.bodyYaw = homeYaw;
    this.targetBodyYaw = homeYaw;
    this.group.position.copy(this.homePos);
    this.group.rotation.y = this.bodyYaw;
  }

  public async loadModels(gltfLoader: GLTFLoader): Promise<void> {
    const detailedMats = createJulianMaterialSet(false);
    const simplifiedMats = createJulianMaterialSet(true);

    const tiers: Array<{ tier: JulianLodTier; url: string; simplified: boolean; shadow: boolean }> = [
      { tier: 'ultra', url: 'assets/models/julian_ultra.glb', simplified: false, shadow: true },
      { tier: 'medium', url: 'assets/models/julian_medium.glb', simplified: false, shadow: true },
      { tier: 'low', url: 'assets/models/julian_low.glb', simplified: true, shadow: true },
      { tier: 'potato', url: 'assets/models/julian_potato.glb', simplified: true, shadow: false },
    ];

    const results = await Promise.all(
      tiers.map(async (t) => {
        try {
          const gltf = await gltfLoader.loadAsync(t.url);
          const root = gltf.scene;
          root.name = `JulianLOD_${t.tier}`;
          applyMaterialSetToModel(root, t.simplified ? simplifiedMats : detailedMats, t.shadow);
          // Ensure shoes rest strictly at y = 0.000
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

  public setLodTier(tier: JulianLodTier): void {
    this.activeLod = tier;
    for (const key of ['ultra', 'medium', 'low', 'potato'] as JulianLodTier[]) {
      const m = this.lodModels[key];
      if (m) m.visible = key === tier;
    }
    this.applyPoseToActiveRig();
  }

  public applyGraphicsSettings(g: GraphicsSettings): void {
    const tier = presetToLod(g.preset, g.effectsQuality);
    this.setLodTier(tier);
  }

  public setDialogueState(active: boolean, mood: JulianDialogueMood = 'analytical'): void {
    this.dialogueActive = active;
    this.dialogueMood = mood;
    if (active) {
      this.dialogueGesturePulse = 1.0;
    }
  }

  public triggerDialogueGesture(mood: JulianDialogueMood = 'analytical'): void {
    this.dialogueMood = mood;
    this.dialogueGesturePulse = 1.0;
    this.dialogueGestureTimer = 2.8;
  }

  /**
   * Relocates Julian's runtime world anchor (e.g., to the designated Safe Room during Continue Survival)
   * without altering his approved 3D model, rig, or appearance.
   */
  public relocateToPosition(x: number, y: number, z: number, yaw: number): void {
    this.homePos.set(x, y, z);
    this.homeYaw = yaw;
    this.bodyYaw = yaw;
    this.targetBodyYaw = yaw;
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
  }

  public update(dt: number, targetX: number, targetY: number, targetZ: number): void {
    if (!this.loaded) return;
    const step = Math.min(0.05, Math.max(0.0001, dt));
    this.elapsed += step;

    this.group.position.set(this.homePos.x, this.homePos.y, this.homePos.z);

    // Distance & bearing to target (player or Vance during future dialogue)
    const dx = targetX - this.group.position.x;
    const dz = targetZ - this.group.position.z;
    const horizDist = Math.hypot(dx, dz);
    this.lastTargetDist = horizDist;

    // Alertness & tracking when someone is within observation range on the same subterranean level
    const vertDist = Math.abs(targetY - (this.homePos.y + 1.61));
    const inObservationRange = horizDist < 10.5 && vertDist < 4.5;
    this.trackingTarget = inObservationRange;
    const targetAlert = this.dialogueActive
      ? 1.0
      : inObservationRange
      ? Math.max(0.22, Math.min(1.0, 1.0 - (horizDist - 2.2) / 7.5))
      : 0.0;
    this.alertness = damp(this.alertness, targetAlert, 3.0, step);

    let desiredHeadYaw = 0;
    let desiredHeadPitch = 0;

    if (inObservationRange) {
      const worldAngleToTarget = Math.atan2(dx, dz);
      // Natural facing range (+/- 62 deg from anchor forward)
      const clampedFacing = Math.max(-1.08, Math.min(1.08, wrapAngleRad(worldAngleToTarget - this.homeYaw)));
      const relToBody = wrapAngleRad(worldAngleToTarget - this.bodyYaw);

      // Smooth lower-body turn when target moves off-axis (> 26 deg)
      if (Math.abs(relToBody) > 0.45) {
        this.targetBodyYaw = this.homeYaw + clampedFacing;
      }

      const prevBodyYaw = this.bodyYaw;
      this.bodyYaw = damp(this.bodyYaw, this.targetBodyYaw, 2.6, step);
      const yawVel = Math.abs(this.bodyYaw - prevBodyYaw) / step;
      this.turnStepEnergy = damp(this.turnStepEnergy, Math.min(1.0, yawVel * 0.9), 6.0, step);

      const headRel = wrapAngleRad(worldAngleToTarget - this.bodyYaw);
      desiredHeadYaw = Math.max(-0.76, Math.min(0.76, headRel));

      // Julian's eye level is ~1.61m above his subterranean floor anchor
      const dy = targetY - (this.homePos.y + 1.61);
      const pitchAngle = -Math.atan2(dy, Math.max(1.2, horizDist));
      desiredHeadPitch = Math.max(-0.30, Math.min(0.28, pitchAngle));
    } else {
      // Calm observant idle glance
      this.targetBodyYaw = this.homeYaw;
      this.bodyYaw = damp(this.bodyYaw, this.targetBodyYaw, 1.7, step);
      this.turnStepEnergy = damp(this.turnStepEnergy, 0, 5.0, step);
      desiredHeadYaw = Math.sin(this.elapsed * 0.27) * 0.16;
      desiredHeadPitch = Math.sin(this.elapsed * 0.19 + 0.6) * 0.045;
    }

    this.group.rotation.y = this.bodyYaw;
    this.headYaw = damp(this.headYaw, desiredHeadYaw, 5.2, step);
    this.headPitch = damp(this.headPitch, desiredHeadPitch, 4.8, step);

    // Dialogue gesture & expression blending
    if (this.dialogueGestureTimer > 0) {
      this.dialogueGestureTimer = Math.max(0, this.dialogueGestureTimer - step);
    }
    const wantDialogueBlend = this.dialogueActive || this.dialogueGestureTimer > 0 ? 1.0 : 0.0;
    this.dialogueBlend = damp(this.dialogueBlend, wantDialogueBlend, 4.4, step);
    this.dialogueGesturePulse = damp(this.dialogueGesturePulse, 0, 1.5, step);

    // Natural eye blink timer (every 3.4 - 5.8 seconds)
    this.blinkTimer -= step;
    if (this.blinkTimer <= 0) {
      this.blinkPhase += step * 8.4;
      if (this.blinkPhase >= Math.PI) {
        this.blinkPhase = 0;
        this.blinkTimer = 3.4 + (Math.sin(this.elapsed * 6.9) * 0.5 + 0.5) * 2.4;
      }
    }

    this.applyPoseToActiveRig();
  }

  private applyPoseToActiveRig(): void {
    const rig = this.lodRigs[this.activeLod];
    if (!rig) return;

    const t = this.elapsed;
    const alert = this.alertness;
    const dlg = this.dialogueBlend;
    const mood = this.dialogueMood;

    // 1. Calm, analytical breathing & subtle weight shift
    const breath = Math.sin(t * 1.48); // ~0.24 Hz measured breathing
    const weightShift = Math.sin(t * 0.62); // slower, reserved weight transfer
    const stepBob = Math.abs(Math.sin(t * 7.2)) * 0.011 * this.turnStepEnergy;

    if (rig.pelvis) {
      rig.pelvis.position.y = rig.basePelvisY + Math.abs(weightShift) * 0.0035 + stepBob;
      rig.pelvis.rotation.z = weightShift * 0.016 * (1 - alert * 0.35);
      rig.pelvis.rotation.y = -weightShift * 0.022;
    }

    // Spine: subtle analytical forward lean during explanations; slight somber drop if somber
    if (rig.spine) {
      const relaxedSlouch = mood === 'somber' ? 0.048 : 0.028 * (1 - alert);
      const dialogueLean = dlg * (mood === 'analytical' || mood === 'urgent' ? 0.032 : 0.018);
      rig.spine.rotation.x = relaxedSlouch - alert * 0.020 + breath * 0.011 + dialogueLean;
      rig.spine.rotation.y = this.headYaw * 0.22;
      rig.spine.rotation.z = -weightShift * 0.014;
    }

    // Neck: 28% yaw, 35% pitch
    if (rig.neck) {
      rig.neck.rotation.y = this.headYaw * 0.28;
      rig.neck.rotation.x = this.headPitch * 0.35 + breath * 0.005;
    }

    // Head: 50% yaw, 65% pitch + thoughtful analytical micro-nods & head tilt
    if (rig.head) {
      const dlgNod = dlg * Math.sin(t * 2.5) * 0.038;
      const analyticalTilt =
        mood === 'analytical' || mood === 'concerned'
          ? 0.035 * (0.4 + 0.6 * dlg)
          : dlg * Math.sin(t * 1.2 + 0.4) * 0.024;
      const somberPitch = mood === 'somber' ? 0.08 * dlg : 0;
      rig.head.rotation.y = this.headYaw * 0.50;
      rig.head.rotation.x = this.headPitch * 0.65 + dlgNod + somberPitch;
      rig.head.rotation.z = analyticalTilt - weightShift * 0.010;
    }

    // Arms: reserved scientist posture -> measured explanatory hand gestures during dialogue
    // (more restrained/precise than Vance's broader pragmatic security gestures)
    const dlgWaveR = Math.sin(t * 2.1) * 0.5 + 0.5;
    const dlgWaveL = Math.sin(t * 1.7 + 1.6) * 0.5 + 0.5;
    const pulse = this.dialogueGesturePulse;
    const moodAmp =
      mood === 'urgent' ? 1.25 : mood === 'analytical' ? 1.1 : mood === 'somber' ? 0.55 : 0.9;

    if (rig.leftUpperArm) {
      rig.leftUpperArm.rotation.x = -0.04 - alert * 0.04 - dlg * moodAmp * (0.16 + dlgWaveL * 0.11);
      rig.leftUpperArm.rotation.z = 0.055 + breath * 0.010 + dlg * 0.035;
      rig.leftUpperArm.rotation.y = dlg * 0.09;
    }
    if (rig.leftForearm) {
      rig.leftForearm.rotation.x = -0.18 - alert * 0.07 - dlg * moodAmp * (0.40 + dlgWaveL * 0.18);
      rig.leftForearm.rotation.z = -0.05 - dlg * 0.07;
    }

    if (rig.rightUpperArm) {
      rig.rightUpperArm.rotation.x = -0.05 - alert * 0.05 - dlg * moodAmp * (0.20 + dlgWaveR * 0.14 + pulse * 0.10);
      rig.rightUpperArm.rotation.z = -0.055 - breath * 0.010 - dlg * 0.045;
      rig.rightUpperArm.rotation.y = -dlg * 0.11;
    }
    if (rig.rightForearm) {
      rig.rightForearm.rotation.x = -0.20 - alert * 0.09 - dlg * moodAmp * (0.50 + dlgWaveR * 0.20 + pulse * 0.14);
      rig.rightForearm.rotation.z = 0.05 + dlg * 0.08;
    }

    // Legs: grounded stance with subtle weight-shift & turning micro-step
    const stepL = Math.sin(t * 7.2) * 0.085 * this.turnStepEnergy;
    const stepR = -stepL;
    if (rig.leftThigh) {
      rig.leftThigh.rotation.x = -0.012 + Math.max(0, weightShift) * 0.016 + stepL;
      rig.leftThigh.rotation.z = -0.022;
    }
    if (rig.leftShin) {
      rig.leftShin.rotation.x = 0.022 + Math.max(0, -stepL) * 0.38;
    }
    if (rig.rightThigh) {
      rig.rightThigh.rotation.x = -0.012 + Math.max(0, -weightShift) * 0.016 + stepR;
      rig.rightThigh.rotation.z = 0.022;
    }
    if (rig.rightShin) {
      rig.rightShin.rotation.x = 0.022 + Math.max(0, -stepR) * 0.38;
    }

    // Facial expressions (Ultra & Medium LODs): blinking, mood-driven brows, calm speech cadence
    const blinkAmount = this.blinkPhase > 0 ? Math.sin(this.blinkPhase) : 0;
    if (rig.leftEyelid && rig.rightEyelid) {
      const lidDrop = blinkAmount * 0.0095;
      rig.leftEyelid.position.y = rig.baseLeftLidY - lidDrop;
      rig.rightEyelid.position.y = rig.baseRightLidY - lidDrop;
      rig.leftEyelid.scale.y = 1.0 + blinkAmount * 1.35;
      rig.rightEyelid.scale.y = 1.0 + blinkAmount * 1.35;
    }

    if (rig.leftBrow && rig.rightBrow) {
      let browLift = 0;
      let browTilt = 0;
      if (mood === 'concerned' || mood === 'somber') {
        browLift = 0.0018;
        browTilt = -0.09; // empathetic/concerned inner lift
      } else if (mood === 'urgent' || mood === 'determined') {
        browLift = -0.0022;
        browTilt = 0.09; // focused determination
      } else if (mood === 'analytical') {
        browLift = 0.0014 * Math.sin(t * 1.6) * dlg;
        browTilt = 0.03;
      } else {
        browLift = 0;
        browTilt = alert > 0.5 ? 0.03 : 0.0;
      }
      rig.leftBrow.position.y = rig.baseLeftBrowY + browLift;
      rig.rightBrow.position.y = rig.baseRightBrowY + browLift;
      rig.leftBrow.rotation.z = -browTilt;
      rig.rightBrow.rotation.z = browTilt;
    }

    if (rig.jawMouth) {
      const talkCadence =
        dlg > 0.05
          ? (Math.sin(t * 10.6) * 0.5 + 0.5) * (Math.sin(t * 3.4) * 0.5 + 0.5) * dlg
          : 0;
      rig.jawMouth.scale.y = rig.baseMouthScaleY * (1.0 + talkCadence * 1.25);
    }
  }

  public getState(): JulianStateSnapshot {
    const p = this.group.position;
    const inBounds =
      p.x >= CELL_B_BOUNDS.minX &&
      p.x <= CELL_B_BOUNDS.maxX &&
      p.z >= CELL_B_BOUNDS.minZ &&
      p.z <= CELL_B_BOUNDS.maxZ;
    return {
      loaded: this.loaded,
      activeLod: this.activeLod,
      position: {
        x: Number(p.x.toFixed(3)),
        y: Number(p.y.toFixed(3)),
        z: Number(p.z.toFixed(3)),
      },
      bodyYawDeg: Number(THREE.MathUtils.radToDeg(this.bodyYaw).toFixed(1)),
      headYawDeg: Number(THREE.MathUtils.radToDeg(this.headYaw).toFixed(1)),
      headPitchDeg: Number(THREE.MathUtils.radToDeg(this.headPitch).toFixed(1)),
      alertness: Number(this.alertness.toFixed(2)),
      trackingTarget: this.trackingTarget,
      targetDistance: Number(this.lastTargetDist.toFixed(2)),
      dialogueActive: this.dialogueActive,
      dialogueMood: this.dialogueMood,
      inContainmentBounds: inBounds,
      lodCounts: {
        ultra: { ...this.lodStats.ultra },
        medium: { ...this.lodStats.medium },
        low: { ...this.lodStats.low },
        potato: { ...this.lodStats.potato },
      },
    };
  }
}
