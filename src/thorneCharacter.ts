import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GraphicsPresetId, GraphicsSettings } from './types';

export type ThorneLodTier = 'ultra' | 'medium' | 'low' | 'potato';

/**
 * Dialogue-ready facial expressions & postures for Dr. Aris Thorne:
 * - 'composed': Default trustworthy senior scientist composure with confident warm smile
 * - 'warm': Reassuring, approachable expression during early facility briefings
 * - 'analytical': Measured, intellectually focused explanation of CHIMERA-0 systems
 * - 'persuasive': Confident, charismatic cadence with subtle expressive hand gestures
 * - 'guarded': Slightly restrained smile and subtle brow tension when pressed on secrets
 * - 'stern': Serious, authoritative senior director posture
 */
export type ThorneDialogueMood =
  | 'composed'
  | 'warm'
  | 'analytical'
  | 'persuasive'
  | 'guarded'
  | 'stern';

export type ThorneLocomotionMode = 'idle' | 'walk';

export interface ThorneStateSnapshot {
  loaded: boolean;
  activeLod: ThorneLodTier;
  position: { x: number; y: number; z: number };
  bodyYawDeg: number;
  headYawDeg: number;
  headPitchDeg: number;
  locomotion: ThorneLocomotionMode;
  walkSpeed: number;
  alertness: number;
  trackingTarget: boolean;
  targetDistance: number;
  dialogueActive: boolean;
  dialogueMood: ThorneDialogueMood;
  lodCounts: Record<ThorneLodTier, { meshes: number; triangles: number }>;
}

interface ThorneRigNodes {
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
  baseMouthScaleX: number;
}

interface ThorneMaterialSet {
  skin: THREE.MeshStandardMaterial;
  lips: THREE.MeshStandardMaterial;
  teeth: THREE.MeshStandardMaterial;
  hairBase: THREE.MeshStandardMaterial;
  hairHighlight: THREE.MeshStandardMaterial;
  eyeSclera: THREE.MeshStandardMaterial;
  eyeIris: THREE.MeshStandardMaterial;
  glassesFrame: THREE.MeshStandardMaterial;
  glassesLens: THREE.MeshStandardMaterial;
  labCoat: THREE.MeshStandardMaterial;
  labCoatAtlas: THREE.MeshStandardMaterial;
  shirt: THREE.MeshStandardMaterial;
  tie: THREE.MeshStandardMaterial;
  trousers: THREE.MeshStandardMaterial;
  shoes: THREE.MeshStandardMaterial;
  shoeSole: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  badge: THREE.MeshStandardMaterial;
  backMarking: THREE.MeshStandardMaterial;
  sleevePatch: THREE.MeshStandardMaterial;
}

function makeFabricBumpTexture(seed: number, scale = 1, creaseStrength = 0.85): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const weave = ((x + y + seed) % 4 === 0) ? 10 : -5;
        const crease = Math.sin(x * 0.13 + y * 0.21 + seed) * 12 * creaseStrength;
        const grain = Math.sin(x * 1.8 + seed) * Math.cos(y * 1.6 - seed) * 7;
        const v = Math.max(46, Math.min(212, Math.round(128 + weave + crease + grain)));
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

function makeSeniorLabCoatTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Realistic slightly worn white Cold-War senior scientist lab coat
    ctx.fillStyle = '#ddd9d0';
    ctx.fillRect(0, 0, 256, 256);

    for (let y = 0; y < 256; y += 4) {
      for (let x = 0; x < 256; x += 4) {
        const n = Math.sin(x * 0.21 + y * 0.17) * Math.cos(x * 0.08 - y * 0.14);
        const delta = Math.round(n * 6);
        const r = Math.max(198, Math.min(232, 221 + delta));
        const g = Math.max(194, Math.min(228, 217 + delta));
        const b = Math.max(186, Math.min(220, 208 + delta));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, y, 4, 4);
      }
    }

    // Subtle facility wear creases
    ctx.fillStyle = 'rgba(148, 142, 132, 0.09)';
    for (let i = 0; i < 14; i++) {
      const rx = (i * 71 + 23) % 230;
      const ry = (i * 47 + 29) % 230;
      ctx.fillRect(rx, ry, 26, 3);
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
 * Upright, readable CHIMERA-0 Senior Scientist Identification Badge.
 * flipY = false matches Blender planar_front UV (top -> top, left -> left).
 */
export function makeChimera0BadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 356;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Laminated off-white Cold-War senior facility clearance card
    ctx.fillStyle = '#eceae2';
    ctx.fillRect(0, 0, 256, 356);

    ctx.strokeStyle = '#2d3944';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 344);

    // Top dark charcoal-slate CHIMERA-0 Directorate header
    ctx.fillStyle = '#182430';
    ctx.fillRect(10, 10, 236, 60);
    ctx.fillStyle = '#f2f5f7';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CHIMERA-0', 128, 40);
    ctx.fillStyle = '#9bb8c8';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('RESEARCH DIRECTORATE', 128, 60);

    // Senior Scientist clearance bar (refined deep slate-teal)
    ctx.fillStyle = '#2b4d5c';
    ctx.fillRect(14, 78, 228, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PRINCIPAL SCIENTIST', 128, 103);

    // ID photo box (left) with recognizable glasses + dark-brown hair silhouette
    ctx.fillStyle = '#d3d9de';
    ctx.fillRect(20, 128, 86, 104);
    ctx.strokeStyle = '#4c5a64';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 128, 86, 104);

    // Head & dark-brown tousled hair silhouette
    ctx.fillStyle = '#d7b398';
    ctx.beginPath();
    ctx.arc(63, 168, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d2e24';
    ctx.fillRect(44, 144, 38, 15);
    // Translucent gray rectangular glasses hint in badge photo
    ctx.strokeStyle = '#6c747e';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(47, 162, 13, 9);
    ctx.strokeRect(65, 162, 13, 9);
    // White lab coat shoulders + dark tie
    ctx.fillStyle = '#f0eee8';
    ctx.fillRect(34, 192, 58, 39);
    ctx.fillStyle = '#20262e';
    ctx.fillRect(58, 192, 10, 39);

    // Personnel data text (right)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#141c22';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('DR. THORNE', 114, 152);
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#2d3d48';
    ctx.fillText('ARIS THORNE', 114, 174);
    ctx.font = '13px monospace';
    ctx.fillText('PROG: CH-0', 114, 196);
    ctx.fillText('CLR: LVL-5', 114, 218);

    // Divider line
    ctx.fillStyle = '#838e96';
    ctx.fillRect(18, 246, 220, 2);

    // Barcode strip
    ctx.fillStyle = '#161a1e';
    for (let x = 24; x < 232; x += 6) {
      const w = ((x * 5 + 1) % 3 === 0) ? 4 : 2;
      ctx.fillRect(x, 262, w, 46);
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('C0-DIR-1989-01', 128, 330);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Subtle upper-back facility identification marking ("CHIMERA-0 / RESEARCH DIR.").
 * flipY = false matches Blender planar_back UV (upright, non-mirrored).
 */
export function makeThorneBackMarkingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d9d5cc';
    ctx.fillRect(0, 0, 256, 160);

    // Understated Cold-War facility ink stamp
    ctx.strokeStyle = 'rgba(34, 46, 56, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 20, 220, 120);

    ctx.fillStyle = 'rgba(28, 38, 48, 0.78)';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CHIMERA-0', 128, 66);

    ctx.fillStyle = 'rgba(42, 54, 64, 0.68)';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('RESEARCH DIR.', 128, 110);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Subtle CHIMERA-0 Senior Research shoulder sleeve patch.
 * flipY = false matches Blender planar_side_pos_x UV (upright, non-mirrored).
 */
export function makeChimera0SleevePatchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d9d5cc';
    ctx.fillRect(0, 0, 256, 256);

    // Dark slate institutional patch body
    ctx.fillStyle = '#1b2732';
    ctx.fillRect(16, 16, 224, 224);

    // Stitched silver-grey border
    ctx.strokeStyle = '#c4cbd0';
    ctx.lineWidth = 7;
    ctx.strokeRect(24, 24, 208, 208);
    ctx.strokeStyle = '#536c7a';
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, 188, 188);

    ctx.fillStyle = '#eef2f5';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CHIMERA-0', 128, 68);

    // Minimalist Cold-War double-helix / containment ring insignia
    ctx.strokeStyle = '#92b6c8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 32, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#d0d7dc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(106, 116);
    ctx.lineTo(150, 140);
    ctx.moveTo(106, 140);
    ctx.lineTo(150, 116);
    ctx.stroke();

    ctx.fillStyle = '#b4c6d0';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('SENIOR STAFF', 128, 186);
    ctx.fillStyle = '#d2d7da';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('SECTOR 0', 128, 210);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Shared 512x512 Potato / Chromebook coat atlas combining base fabric + back marking + sleeve patch
 * for zero extra draw calls on Potato LOD.
 */
export function makeThornePotatoCoatAtlasTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d9d5cc';
    ctx.fillRect(0, 0, 512, 512);

    const backCanvas = makeThorneBackMarkingTexture().image as HTMLCanvasElement;
    ctx.fillStyle = '#d9d5cc';
    ctx.fillRect(256, 0, 256, 256);
    ctx.drawImage(backCanvas, 264, 38, 240, 180);

    const patchCanvas = makeChimera0SleevePatchTexture().image as HTMLCanvasElement;
    ctx.fillStyle = '#d9d5cc';
    ctx.fillRect(0, 256, 256, 256);
    ctx.drawImage(patchCanvas, 8, 264, 240, 240);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createThorneMaterialSet(simplified: boolean): ThorneMaterialSet {
  const coatBump = simplified ? null : makeFabricBumpTexture(23, 1.0, 0.9);
  const coatMap = simplified ? null : makeSeniorLabCoatTexture();
  const trouserBump = simplified ? null : makeFabricBumpTexture(41, 1.2, 0.65);
  const badgeTex = makeChimera0BadgeTexture();
  const backMarkTex = makeThorneBackMarkingTexture();
  const sleevePatchTex = makeChimera0SleevePatchTexture();
  const potatoCoatAtlasTex = simplified ? makeThornePotatoCoatAtlasTexture() : null;

  // Warm fair-to-light-medium complexion matching reference photo
  const skin = new THREE.MeshStandardMaterial({
    name: 'ThorneSkin',
    color: new THREE.Color(0xddb69b),
    roughness: simplified ? 0.80 : 0.66,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  const lips = new THREE.MeshStandardMaterial({
    name: 'ThorneLips',
    color: new THREE.Color(0xbd7d74),
    roughness: 0.56,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  // Clean natural off-white teeth for his distinctive confident smile
  const teeth = new THREE.MeshStandardMaterial({
    name: 'ThorneTeeth',
    color: new THREE.Color(0xeae5dc),
    roughness: 0.28,
    metalness: 0.02,
    vertexColors: true,
  });
  teeth.userData.isOpticMaterial = true;

  // Short, slightly messy dark-brown hair (warm dark chestnut-brown, distinct from black)
  const hairBase = new THREE.MeshStandardMaterial({
    name: 'ThorneHairBase',
    color: new THREE.Color(0x3f2f24),
    roughness: simplified ? 0.80 : 0.62,
    metalness: 0.04,
    vertexColors: true,
    flatShading: simplified,
  });

  const hairHighlight = new THREE.MeshStandardMaterial({
    name: 'ThorneHairHighlight',
    color: new THREE.Color(0x554031),
    roughness: simplified ? 0.78 : 0.58,
    metalness: 0.04,
    vertexColors: true,
    flatShading: simplified,
  });

  const eyeSclera = new THREE.MeshStandardMaterial({
    name: 'ThorneEyeSclera',
    color: new THREE.Color(0xe5e2dc),
    roughness: 0.24,
    metalness: 0.02,
    vertexColors: true,
  });

  // Natural dark hazel/green-brown eyes
  const eyeIris = new THREE.MeshStandardMaterial({
    name: 'ThorneEyeIris',
    color: new THREE.Color(0x2d3a30),
    roughness: 0.16,
    metalness: 0.04,
    vertexColors: true,
  });

  // Signature large translucent smoke-gray rectangular glasses frames
  const glassesFrame = new THREE.MeshStandardMaterial({
    name: 'ThorneGlassesFrame',
    color: new THREE.Color(0x8e959e),
    roughness: simplified ? 0.28 : 0.18,
    metalness: 0.10,
    transparent: true,
    opacity: simplified ? 0.82 : 0.72,
    vertexColors: true,
  });
  glassesFrame.userData.isOpticMaterial = true;

  // Clear subtly reflective glass lenses (eyes stay readable across all 4 LODs)
  const glassesLens = new THREE.MeshStandardMaterial({
    name: 'ThorneGlassesLens',
    color: new THREE.Color(0xd2e2ee),
    roughness: simplified ? 0.18 : 0.06,
    metalness: simplified ? 0.10 : 0.18,
    transparent: true,
    opacity: simplified ? 0.22 : 0.16,
    depthWrite: false,
  });
  glassesLens.userData.isOpticMaterial = true;

  // Slightly worn white senior scientist laboratory coat
  const labCoat = new THREE.MeshStandardMaterial({
    name: 'ThorneLabCoat',
    color: new THREE.Color(simplified ? 0xd9d5cc : 0xffffff),
    map: coatMap,
    roughness: simplified ? 0.90 : 0.85,
    metalness: 0.02,
    bumpMap: coatBump,
    bumpScale: simplified ? 0 : 0.009,
    vertexColors: true,
    flatShading: simplified,
  });

  // Shared Potato coat + markings atlas
  const labCoatAtlas = new THREE.MeshStandardMaterial({
    name: 'ThorneLabCoatAtlas',
    color: new THREE.Color(0xffffff),
    map: potatoCoatAtlasTex,
    roughness: 0.88,
    metalness: 0.02,
    vertexColors: true,
    flatShading: true,
  });
  labCoatAtlas.userData.isOpticMaterial = true;

  // Dark charcoal-slate professional collared dress shirt
  const shirt = new THREE.MeshStandardMaterial({
    name: 'ThorneShirt',
    color: new THREE.Color(0x333b45),
    roughness: 0.84,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  // Deep obsidian-charcoal silk tie
  const tie = new THREE.MeshStandardMaterial({
    name: 'ThorneTie',
    color: new THREE.Color(0x1b1e24),
    roughness: 0.56,
    metalness: 0.06,
    vertexColors: true,
    flatShading: simplified,
  });

  // Dark charcoal tailored professional trousers
  const trousers = new THREE.MeshStandardMaterial({
    name: 'ThorneTrousers',
    color: new THREE.Color(0x272b31),
    roughness: simplified ? 0.92 : 0.85,
    metalness: 0.02,
    bumpMap: trouserBump,
    bumpScale: simplified ? 0 : 0.010,
    vertexColors: true,
    flatShading: simplified,
  });

  // Practical polished-yet-worn dark leather underground lab shoes
  const shoes = new THREE.MeshStandardMaterial({
    name: 'ThorneShoes',
    color: new THREE.Color(0x1f2023),
    roughness: simplified ? 0.72 : 0.48,
    metalness: 0.08,
    vertexColors: true,
    flatShading: simplified,
  });

  const shoeSole = new THREE.MeshStandardMaterial({
    name: 'ThorneShoeSole',
    color: new THREE.Color(0x3a3d40),
    roughness: 0.88,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  const belt = new THREE.MeshStandardMaterial({
    name: 'ThorneBelt',
    color: new THREE.Color(0x1d1e20),
    roughness: 0.50,
    metalness: 0.12,
    vertexColors: true,
  });

  const metal = new THREE.MeshStandardMaterial({
    name: 'ThorneMetal',
    color: new THREE.Color(0xb8c0c7),
    roughness: 0.30,
    metalness: 0.72,
    vertexColors: true,
  });

  // Upright readable CHIMERA-0 ID badge
  const badge = new THREE.MeshStandardMaterial({
    name: 'ThorneBadge',
    map: badgeTex,
    roughness: 0.28,
    metalness: 0.04,
    emissive: new THREE.Color(0x141b20),
    emissiveIntensity: 0.12,
  });
  badge.userData.isOpticMaterial = true;

  // Subtle upper-back facility marking
  const backMarking = new THREE.MeshStandardMaterial({
    name: 'ThorneBackMarking',
    map: backMarkTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  backMarking.userData.isOpticMaterial = true;

  // Subtle CHIMERA-0 Senior Research sleeve patch
  const sleevePatch = new THREE.MeshStandardMaterial({
    name: 'ThorneSleevePatch',
    map: sleevePatchTex,
    roughness: 0.82,
    metalness: 0.02,
  });
  sleevePatch.userData.isOpticMaterial = true;

  return {
    skin,
    lips,
    teeth,
    hairBase,
    hairHighlight,
    eyeSclera,
    eyeIris,
    glassesFrame,
    glassesLens,
    labCoat,
    labCoatAtlas,
    shirt,
    tie,
    trousers,
    shoes,
    shoeSole,
    belt,
    metal,
    badge,
    backMarking,
    sleevePatch,
  };
}

function applyMaterialSetToModel(model: THREE.Object3D, mats: ThorneMaterialSet, castShadow: boolean): void {
  const mapMat = (m: THREE.Material): THREE.Material => {
    switch (m.name) {
      case 'ThorneSkin':
        return mats.skin;
      case 'ThorneLips':
        return mats.lips;
      case 'ThorneTeeth':
        return mats.teeth;
      case 'ThorneHairBase':
        return mats.hairBase;
      case 'ThorneHairHighlight':
        return mats.hairHighlight;
      case 'ThorneEyeSclera':
        return mats.eyeSclera;
      case 'ThorneEyeIris':
        return mats.eyeIris;
      case 'ThorneGlassesFrame':
        return mats.glassesFrame;
      case 'ThorneGlassesLens':
        return mats.glassesLens;
      case 'ThorneLabCoat':
        return mats.labCoat;
      case 'ThorneLabCoatAtlas':
        return mats.labCoatAtlas;
      case 'ThorneShirt':
        return mats.shirt;
      case 'ThorneTie':
        return mats.tie;
      case 'ThorneTrousers':
        return mats.trousers;
      case 'ThorneShoes':
        return mats.shoes;
      case 'ThorneShoeSole':
        return mats.shoeSole;
      case 'ThorneBelt':
        return mats.belt;
      case 'ThorneMetal':
        return mats.metal;
      case 'ThorneBadge':
        return mats.badge;
      case 'ThorneBackMarking':
        return mats.backMarking;
      case 'ThorneSleevePatch':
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

function extractRigNodes(root: THREE.Object3D): ThorneRigNodes {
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
    basePelvisY: pelvis ? pelvis.position.y : 0.88,
    baseLeftBrowY: leftBrow ? leftBrow.position.y : 0.146,
    baseRightBrowY: rightBrow ? rightBrow.position.y : 0.146,
    baseLeftLidY: leftEyelid ? leftEyelid.position.y : 0.134,
    baseRightLidY: rightEyelid ? rightEyelid.position.y : 0.134,
    baseMouthScaleY: jawMouth ? jawMouth.scale.y : 1.0,
    baseMouthScaleX: jawMouth ? jawMouth.scale.x : 1.0,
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

function presetToLod(preset: GraphicsPresetId, effectsQuality?: string): ThorneLodTier {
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
 * Standalone 3D character controller for Dr. Aris Thorne (Principal Scientist, CHIMERA-0).
 * Supports 4 optimized LODs (ultra/medium/low/potato), natural idle/walk/turn/player-tracking
 * animations, and dialogue-ready facial expressions.
 * Does NOT include boss AI, combat behavior, or supernatural transformations.
 */
export class ThorneCharacterController {
  public readonly group: THREE.Group;
  private lodModels: Partial<Record<ThorneLodTier, THREE.Group>> = {};
  private lodRigs: Partial<Record<ThorneLodTier, ThorneRigNodes>> = {};
  private lodStats: Record<ThorneLodTier, { meshes: number; triangles: number }> = {
    ultra: { meshes: 0, triangles: 0 },
    medium: { meshes: 0, triangles: 0 },
    low: { meshes: 0, triangles: 0 },
    potato: { meshes: 0, triangles: 0 },
  };
  private activeLod: ThorneLodTier = 'ultra';
  private loaded = false;

  private readonly anchorPos: THREE.Vector3;
  private anchorYaw: number;

  // Smoothly damped locomotion & look-at state
  private elapsed = 0;
  private walkPhase = 0;
  private locomotionMode: ThorneLocomotionMode = 'idle';
  private targetWalkSpeed = 0;
  private walkBlend = 0;
  private bodyYaw = 0;
  private targetBodyYaw = 0;
  private turnStepEnergy = 0;
  private headYaw = 0;
  private headPitch = 0;
  private alertness = 0;
  private trackingTarget = false;
  private lastTargetDist = 99;

  // Natural blinking
  private blinkTimer = 3.2;
  private blinkPhase = 0;

  // Dialogue & expression state
  private dialogueActive = false;
  private dialogueBlend = 0;
  private dialogueMood: ThorneDialogueMood = 'composed';
  private dialogueGestureTimer = 0;
  private dialogueGesturePulse = 0;

  constructor(anchorPos: THREE.Vector3 = new THREE.Vector3(0, 0, 0), anchorYaw = 0) {
    this.group = new THREE.Group();
    this.group.name = 'Dr_Aris_Thorne';
    this.anchorPos = anchorPos.clone();
    this.anchorYaw = anchorYaw;
    this.bodyYaw = anchorYaw;
    this.targetBodyYaw = anchorYaw;
    this.group.position.copy(this.anchorPos);
    this.group.rotation.y = this.bodyYaw;
  }

  public async loadModels(gltfLoader: GLTFLoader, basePath = 'assets/models'): Promise<void> {
    const detailedMats = createThorneMaterialSet(false);
    const simplifiedMats = createThorneMaterialSet(true);

    const tiers: Array<{ tier: ThorneLodTier; url: string; simplified: boolean; shadow: boolean }> = [
      { tier: 'ultra', url: `${basePath}/thorne_ultra.glb`, simplified: false, shadow: true },
      { tier: 'medium', url: `${basePath}/thorne_medium.glb`, simplified: false, shadow: true },
      { tier: 'low', url: `${basePath}/thorne_low.glb`, simplified: true, shadow: true },
      { tier: 'potato', url: `${basePath}/thorne_potato.glb`, simplified: true, shadow: false },
    ];

    const results = await Promise.all(
      tiers.map(async (t) => {
        try {
          const gltf = await gltfLoader.loadAsync(t.url);
          const root = gltf.scene;
          root.name = `ThorneLOD_${t.tier}`;
          applyMaterialSetToModel(root, t.simplified ? simplifiedMats : detailedMats, t.shadow);
          // Ground shoes strictly at y = 0.000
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

  public setLodTier(tier: ThorneLodTier): void {
    this.activeLod = tier;
    for (const key of ['ultra', 'medium', 'low', 'potato'] as ThorneLodTier[]) {
      const m = this.lodModels[key];
      if (m) m.visible = key === tier;
    }
    this.applyPoseToActiveRig();
  }

  public applyGraphicsSettings(g: GraphicsSettings): void {
    const tier = presetToLod(g.preset, g.effectsQuality);
    this.setLodTier(tier);
  }

  public setPosition(x: number, y: number, z: number): void {
    this.anchorPos.set(x, y, z);
    this.group.position.copy(this.anchorPos);
  }

  public setFacingYaw(yawRad: number): void {
    this.anchorYaw = yawRad;
    this.targetBodyYaw = yawRad;
  }

  /**
   * Toggle between composed standing idle and natural laboratory walking stride.
   * @param mode 'idle' or 'walk'
   * @param speedMetersPerSec Optional walking speed (default 1.25 m/s when walking)
   */
  public setLocomotionMode(mode: ThorneLocomotionMode, speedMetersPerSec = 1.25): void {
    this.locomotionMode = mode;
    this.targetWalkSpeed = mode === 'walk' ? Math.max(0.2, Math.min(2.4, speedMetersPerSec)) : 0;
  }

  public setDialogueState(active: boolean, mood: ThorneDialogueMood = 'composed'): void {
    this.dialogueActive = active;
    this.dialogueMood = mood;
    if (active) {
      this.dialogueGesturePulse = 1.0;
    }
  }

  public triggerDialogueGesture(mood: ThorneDialogueMood = 'analytical'): void {
    this.dialogueMood = mood;
    this.dialogueGesturePulse = 1.0;
    this.dialogueGestureTimer = 2.6;
  }

  public update(dt: number, targetX?: number, targetY?: number, targetZ?: number): void {
    if (!this.loaded) return;
    const step = Math.min(0.05, Math.max(0.0001, dt));
    this.elapsed += step;

    this.group.position.set(this.anchorPos.x, this.anchorPos.y, this.anchorPos.z);

    // Smooth locomotion blend & gait cycle phase
    const targetBlend = this.locomotionMode === 'walk' ? 1.0 : 0.0;
    this.walkBlend = damp(this.walkBlend, targetBlend, 6.0, step);
    if (this.walkBlend > 0.01) {
      const cycleRate = 4.6 * Math.max(0.55, this.targetWalkSpeed / 1.25);
      this.walkPhase += step * cycleRate;
    }

    const hasTarget =
      typeof targetX === 'number' &&
      typeof targetY === 'number' &&
      typeof targetZ === 'number';

    let desiredHeadYaw = 0;
    let desiredHeadPitch = 0;

    if (hasTarget) {
      const dx = targetX - this.group.position.x;
      const dz = targetZ - this.group.position.z;
      const horizDist = Math.hypot(dx, dz);
      this.lastTargetDist = horizDist;

      const eyeY = this.anchorPos.y + 1.64;
      const vertDist = Math.abs(targetY - eyeY);
      const inRange = horizDist < 12.0 && vertDist < 4.5;
      this.trackingTarget = inRange;

      const targetAlert = this.dialogueActive
        ? 1.0
        : inRange
        ? Math.max(0.25, Math.min(1.0, 1.0 - (horizDist - 2.0) / 8.5))
        : 0.0;
      this.alertness = damp(this.alertness, targetAlert, 3.2, step);

      if (inRange) {
        const worldAngleToTarget = Math.atan2(dx, dz);
        const clampedFacing = Math.max(-1.25, Math.min(1.25, wrapAngleRad(worldAngleToTarget - this.anchorYaw)));
        const relToBody = wrapAngleRad(worldAngleToTarget - this.bodyYaw);

        // Smooth composed lower-body turn when player moves off-axis (> 24 deg)
        if (Math.abs(relToBody) > 0.42) {
          this.targetBodyYaw = this.anchorYaw + clampedFacing;
        }

        const prevBodyYaw = this.bodyYaw;
        this.bodyYaw = damp(this.bodyYaw, this.targetBodyYaw, 2.8, step);
        const yawVel = Math.abs(this.bodyYaw - prevBodyYaw) / step;
        this.turnStepEnergy = damp(this.turnStepEnergy, Math.min(1.0, yawVel * 0.9), 6.0, step);

        const headRel = wrapAngleRad(worldAngleToTarget - this.bodyYaw);
        desiredHeadYaw = Math.max(-0.78, Math.min(0.78, headRel));

        const dy = targetY - eyeY;
        const pitchAngle = -Math.atan2(dy, Math.max(1.1, horizDist));
        desiredHeadPitch = Math.max(-0.30, Math.min(0.28, pitchAngle));
      } else {
        this.targetBodyYaw = this.anchorYaw;
        this.bodyYaw = damp(this.bodyYaw, this.targetBodyYaw, 1.8, step);
        this.turnStepEnergy = damp(this.turnStepEnergy, 0, 5.0, step);
        desiredHeadYaw = Math.sin(this.elapsed * 0.28) * 0.14;
        desiredHeadPitch = Math.sin(this.elapsed * 0.21 + 0.5) * 0.035;
      }
    } else {
      this.trackingTarget = false;
      this.alertness = damp(this.alertness, this.dialogueActive ? 1.0 : 0.2, 2.5, step);
      this.bodyYaw = damp(this.bodyYaw, this.targetBodyYaw, 2.4, step);
      this.turnStepEnergy = damp(this.turnStepEnergy, 0, 5.0, step);
      desiredHeadYaw = Math.sin(this.elapsed * 0.30) * 0.10;
      desiredHeadPitch = Math.sin(this.elapsed * 0.22 + 0.4) * 0.03;
    }

    this.group.rotation.y = this.bodyYaw;
    this.headYaw = damp(this.headYaw, desiredHeadYaw, 5.4, step);
    this.headPitch = damp(this.headPitch, desiredHeadPitch, 5.0, step);

    // Dialogue gesture & expression blending
    if (this.dialogueGestureTimer > 0) {
      this.dialogueGestureTimer = Math.max(0, this.dialogueGestureTimer - step);
    }
    const wantDialogueBlend = this.dialogueActive || this.dialogueGestureTimer > 0 ? 1.0 : 0.0;
    this.dialogueBlend = damp(this.dialogueBlend, wantDialogueBlend, 4.6, step);
    this.dialogueGesturePulse = damp(this.dialogueGesturePulse, 0, 1.6, step);

    // Natural eye blink cadence (every 3.2 - 5.6s)
    this.blinkTimer -= step;
    if (this.blinkTimer <= 0) {
      this.blinkPhase += step * 8.6;
      if (this.blinkPhase >= Math.PI) {
        this.blinkPhase = 0;
        this.blinkTimer = 3.2 + (Math.sin(this.elapsed * 6.3) * 0.5 + 0.5) * 2.4;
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
    const walk = this.walkBlend;
    const wp = this.walkPhase;

    // 1. Confident, upright senior scientist breathing & subtle weight shift
    const breath = Math.sin(t * 1.42);
    const weightShift = Math.sin(t * 0.58) * (1 - walk * 0.85);
    const turnBob = Math.abs(Math.sin(t * 7.2)) * 0.010 * this.turnStepEnergy * (1 - walk);
    const walkBob = Math.abs(Math.sin(wp)) * 0.022 * walk;
    const walkSway = Math.sin(wp) * 0.028 * walk;

    if (rig.pelvis) {
      rig.pelvis.position.y = rig.basePelvisY + Math.abs(weightShift) * 0.003 + turnBob + walkBob;
      rig.pelvis.rotation.z = weightShift * 0.014 + walkSway;
      rig.pelvis.rotation.y = -weightShift * 0.018 + Math.sin(wp) * 0.055 * walk;
    }

    // Spine: upright, poised senior scientist carriage (counter-rotates during walk)
    if (rig.spine) {
      const poiseLean = mood === 'stern' ? -0.012 : 0.012 * (1 - alert);
      const dialogueLean = dlg * (mood === 'persuasive' || mood === 'analytical' ? 0.024 : 0.012);
      rig.spine.rotation.x = poiseLean + breath * 0.009 + dialogueLean + walk * 0.028;
      rig.spine.rotation.y = this.headYaw * 0.20 - Math.sin(wp) * 0.075 * walk;
      rig.spine.rotation.z = -weightShift * 0.012 - walkSway * 0.55;
    }

    // Neck: 30% yaw, 35% pitch
    if (rig.neck) {
      rig.neck.rotation.y = this.headYaw * 0.30;
      rig.neck.rotation.x = this.headPitch * 0.35 + breath * 0.004;
    }

    // Head: 50% yaw, 65% pitch + composed conversational nods
    if (rig.head) {
      const dlgNod = dlg * Math.sin(t * 2.4) * 0.034;
      const headTilt =
        mood === 'warm' || mood === 'persuasive'
          ? 0.032 * (0.35 + 0.65 * dlg)
          : mood === 'analytical'
          ? -0.026 * (0.4 + 0.6 * dlg)
          : 0;
      rig.head.rotation.y = this.headYaw * 0.50;
      rig.head.rotation.x = this.headPitch * 0.65 + dlgNod;
      rig.head.rotation.z = headTilt - weightShift * 0.008;
    }

    // Arms: poised idle + natural counter-swinging walk + assured explanatory gestures
    const dlgWaveR = Math.sin(t * 2.0) * 0.5 + 0.5;
    const dlgWaveL = Math.sin(t * 1.65 + 1.4) * 0.5 + 0.5;
    const pulse = this.dialogueGesturePulse;
    const moodAmp =
      mood === 'persuasive' ? 1.18 : mood === 'analytical' ? 1.05 : mood === 'guarded' ? 0.60 : 0.92;

    const walkArmSwingL = Math.sin(wp) * 0.28 * walk;
    const walkArmSwingR = -walkArmSwingL;

    if (rig.leftUpperArm) {
      rig.leftUpperArm.rotation.x =
        -0.03 - alert * 0.03 - dlg * moodAmp * (0.15 + dlgWaveL * 0.10) + walkArmSwingL;
      rig.leftUpperArm.rotation.z = 0.048 + breath * 0.008 + dlg * 0.032;
      rig.leftUpperArm.rotation.y = dlg * 0.08;
    }
    if (rig.leftForearm) {
      rig.leftForearm.rotation.x =
        -0.14 - alert * 0.06 - dlg * moodAmp * (0.38 + dlgWaveL * 0.16) - Math.max(0, -walkArmSwingL) * 0.45;
      rig.leftForearm.rotation.z = -0.04 - dlg * 0.06;
    }

    if (rig.rightUpperArm) {
      rig.rightUpperArm.rotation.x =
        -0.04 - alert * 0.04 - dlg * moodAmp * (0.19 + dlgWaveR * 0.13 + pulse * 0.10) + walkArmSwingR;
      rig.rightUpperArm.rotation.z = -0.048 - breath * 0.008 - dlg * 0.042;
      rig.rightUpperArm.rotation.y = -dlg * 0.10;
    }
    if (rig.rightForearm) {
      rig.rightForearm.rotation.x =
        -0.16 - alert * 0.08 - dlg * moodAmp * (0.46 + dlgWaveR * 0.18 + pulse * 0.12) - Math.max(0, -walkArmSwingR) * 0.45;
      rig.rightForearm.rotation.z = 0.04 + dlg * 0.07;
    }

    // Legs: grounded stance, turning micro-step, and full walking stride
    const turnStepL = Math.sin(t * 7.2) * 0.08 * this.turnStepEnergy * (1 - walk);
    const walkStrideL = Math.sin(wp) * 0.34 * walk;
    const walkStrideR = -walkStrideL;
    const walkKneeL = Math.max(0, -Math.cos(wp)) * 0.44 * walk;
    const walkKneeR = Math.max(0, Math.cos(wp)) * 0.44 * walk;

    if (rig.leftThigh) {
      rig.leftThigh.rotation.x = -0.010 + Math.max(0, weightShift) * 0.014 + turnStepL + walkStrideL;
      rig.leftThigh.rotation.z = -0.018;
    }
    if (rig.leftShin) {
      rig.leftShin.rotation.x = 0.018 + Math.max(0, -turnStepL) * 0.35 + walkKneeL;
    }
    if (rig.rightThigh) {
      rig.rightThigh.rotation.x = -0.010 + Math.max(0, -weightShift) * 0.014 - turnStepL + walkStrideR;
      rig.rightThigh.rotation.z = 0.018;
    }
    if (rig.rightShin) {
      rig.rightShin.rotation.x = 0.018 + Math.max(0, turnStepL) * 0.35 + walkKneeR;
    }

    // Facial expressions (Ultra & Medium LODs): blinking, confident brows, dialogue smile/speech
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
      if (mood === 'warm' || mood === 'persuasive') {
        browLift = 0.0022;
        browTilt = -0.03; // open, approachable lift
      } else if (mood === 'analytical') {
        browLift = 0.0012 * Math.sin(t * 1.5) * dlg;
        browTilt = 0.04;
      } else if (mood === 'guarded') {
        browLift = -0.0012;
        browTilt = 0.06;
      } else if (mood === 'stern') {
        browLift = -0.0024;
        browTilt = 0.11;
      } else {
        browLift = 0.0008;
        browTilt = 0.0;
      }
      rig.leftBrow.position.y = rig.baseLeftBrowY + browLift;
      rig.rightBrow.position.y = rig.baseRightBrowY + browLift;
      rig.leftBrow.rotation.z = -browTilt;
      rig.rightBrow.rotation.z = browTilt;
    }

    if (rig.jawMouth) {
      const talkCadence =
        dlg > 0.05
          ? (Math.sin(t * 10.2) * 0.5 + 0.5) * (Math.sin(t * 3.1) * 0.5 + 0.5) * dlg
          : 0;
      const smileWidthFactor =
        mood === 'warm' || mood === 'persuasive'
          ? 1.06
          : mood === 'guarded'
          ? 0.90
          : mood === 'stern'
          ? 0.84
          : 1.0;
      const smileHeightBase =
        mood === 'stern' ? 0.72 : mood === 'guarded' ? 0.85 : 1.0;
      rig.jawMouth.scale.x = rig.baseMouthScaleX * smileWidthFactor;
      rig.jawMouth.scale.y = rig.baseMouthScaleY * (smileHeightBase + talkCadence * 0.65);
    }
  }

  public getState(): ThorneStateSnapshot {
    const p = this.group.position;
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
      locomotion: this.locomotionMode,
      walkSpeed: Number(this.targetWalkSpeed.toFixed(2)),
      alertness: Number(this.alertness.toFixed(2)),
      trackingTarget: this.trackingTarget,
      targetDistance: Number(this.lastTargetDist.toFixed(2)),
      dialogueActive: this.dialogueActive,
      dialogueMood: this.dialogueMood,
      lodCounts: {
        ultra: { ...this.lodStats.ultra },
        medium: { ...this.lodStats.medium },
        low: { ...this.lodStats.low },
        potato: { ...this.lodStats.potato },
      },
    };
  }
}
