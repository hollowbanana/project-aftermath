import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GraphicsPresetId, GraphicsSettings } from './types';

export type VanceLodTier = 'ultra' | 'medium' | 'low' | 'potato';
export type VanceDialogueMood = 'neutral' | 'serious' | 'pragmatic' | 'alert';

export interface VanceStateSnapshot {
  loaded: boolean;
  activeLod: VanceLodTier;
  position: { x: number; y: number; z: number };
  bodyYawDeg: number;
  headYawDeg: number;
  headPitchDeg: number;
  alertness: number;
  trackingPlayer: boolean;
  playerDistance: number;
  dialogueActive: boolean;
  dialogueMood: VanceDialogueMood;
  inContainmentBounds: boolean;
  lodCounts: Record<VanceLodTier, { meshes: number; triangles: number }>;
}

interface VanceRigNodes {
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

interface VanceMaterialSet {
  skin: THREE.MeshStandardMaterial;
  stubble: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  glassesFrame: THREE.MeshStandardMaterial;
  glassesLens: THREE.MeshStandardMaterial;
  eyeSclera: THREE.MeshStandardMaterial;
  eyeIris: THREE.MeshStandardMaterial;
  jacket: THREE.MeshStandardMaterial;
  undershirt: THREE.MeshStandardMaterial;
  trousers: THREE.MeshStandardMaterial;
  boots: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  badge: THREE.MeshStandardMaterial;
  backStencil: THREE.MeshStandardMaterial;
}

const CELL_BOUNDS = {
  minX: 27.7,
  maxX: 30.5,
  minZ: -71.85,
  maxZ: -68.55,
};

function makeFabricBumpTexture(seed: number, scale = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle twill/canvas weave for 1980s-90s utilitarian workwear
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const diag = ((x + y + seed) % 6 === 0) ? 16 : -8;
        const grain = Math.sin(x * 1.7 + seed) * Math.cos(y * 1.9 - seed) * 10;
        const v = Math.max(40, Math.min(215, Math.round(128 + diag + grain)));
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

function makeSubject04BadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 356;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Laminated off-white Cold-War facility containment ID card
    ctx.fillStyle = '#e5e3da';
    ctx.fillRect(0, 0, 256, 356);

    // Subtle card wear border
    ctx.strokeStyle = '#3a424c';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 344);

    // Top dark charcoal-navy security header bar
    ctx.fillStyle = '#1c2836';
    ctx.fillRect(10, 10, 236, 56);
    ctx.fillStyle = '#e8eef5';
    ctx.font = 'bold 21px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SUB-LEVEL ZERO', 128, 36);
    ctx.fillStyle = '#9ec6d8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('CONTAINMENT ID', 128, 56);

    // Prominent amber/red-ochre Subject 04 strip
    ctx.fillStyle = '#b64926';
    ctx.fillRect(14, 74, 228, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('SUBJECT 04', 128, 105);

    // ID photo box (left) + details (right)
    ctx.fillStyle = '#cfd4d8';
    ctx.fillRect(20, 130, 88, 104);
    ctx.strokeStyle = '#55606b';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 130, 88, 104);
    // Simple muted ID silhouette
    ctx.fillStyle = '#333b44';
    ctx.beginPath();
    ctx.arc(64, 166, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(36, 192, 56, 40);

    // Personnel data text
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1a2028';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('VANCE, E.', 118, 156);
    ctx.font = '14px monospace';
    ctx.fillStyle = '#3a444f';
    ctx.fillText('TECH / SEC', 118, 180);
    ctx.fillText('CELL: A-04', 118, 202);
    ctx.fillText('CLR: HOLD', 118, 224);

    // Divider line
    ctx.fillStyle = '#8b949c';
    ctx.fillRect(18, 248, 220, 2);

    // Barcode strip at bottom
    ctx.fillStyle = '#181c20';
    for (let x = 24; x < 232; x += 6) {
      const w = ((x * 7) % 3 === 0) ? 4 : 2;
      ctx.fillRect(x, 264, w, 48);
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('ID-04-SLZ-1989', 128, 334);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBackStencil04Texture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Charcoal-navy jacket base matching VanceJacket
    ctx.fillStyle = '#242e3b';
    ctx.fillRect(0, 0, 256, 192);

    // Worn industrial stencil "04"
    ctx.fillStyle = 'rgba(210, 216, 220, 0.78)';
    ctx.font = 'bold 116px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('04', 128, 92);

    // Small sub-label
    ctx.fillStyle = 'rgba(185, 194, 200, 0.62)';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('SUBJECT', 128, 158);

    // Subtle fabric wear scratches across stencil
    ctx.fillStyle = 'rgba(36, 46, 59, 0.35)';
    for (let i = 0; i < 18; i++) {
      const rx = (i * 47) % 240;
      const ry = (i * 29) % 180;
      ctx.fillRect(rx, ry, 26, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.x = -1;
  tex.offset.x = 1;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVanceMaterialSet(simplified: boolean): VanceMaterialSet {
  const fabricBump = simplified ? null : makeFabricBumpTexture(11, 1.0);
  const trouserBump = simplified ? null : makeFabricBumpTexture(29, 1.2);
  const badgeTex = makeSubject04BadgeTexture();
  const stencilTex = makeBackStencil04Texture();

  const skin = new THREE.MeshStandardMaterial({
    name: 'VanceSkin',
    color: new THREE.Color(0xcfa68a),
    roughness: simplified ? 0.85 : 0.72,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  // Slightly tired jawline/chin with subtle dark stubble tone
  const stubble = new THREE.MeshStandardMaterial({
    name: 'VanceStubble',
    color: new THREE.Color(0xa68572),
    roughness: simplified ? 0.90 : 0.82,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  // Short straight dark hair
  const hair = new THREE.MeshStandardMaterial({
    name: 'VanceHair',
    color: new THREE.Color(0x1b1918),
    roughness: simplified ? 0.82 : 0.64,
    metalness: 0.05,
    vertexColors: true,
    flatShading: simplified,
  });

  // Matte-black rectangular glasses frames
  const glassesFrame = new THREE.MeshStandardMaterial({
    name: 'VanceGlassesFrame',
    color: new THREE.Color(0x141619),
    roughness: 0.52,
    metalness: 0.14,
    vertexColors: true,
  });
  glassesFrame.userData.isOpticMaterial = true;

  // Subtle realistic glass lens (clear slightly cool reflection, never opaque black)
  const glassesLens = new THREE.MeshStandardMaterial({
    name: 'VanceGlassesLens',
    color: new THREE.Color(0xb8ccd8),
    roughness: simplified ? 0.25 : 0.08,
    metalness: simplified ? 0.12 : 0.22,
    transparent: !simplified,
    opacity: simplified ? 1.0 : 0.28,
  });
  glassesLens.userData.isOpticMaterial = true;

  const eyeSclera = new THREE.MeshStandardMaterial({
    name: 'VanceEyeSclera',
    color: new THREE.Color(0xdbd7d0),
    roughness: 0.28,
    metalness: 0.02,
    vertexColors: true,
  });

  const eyeIris = new THREE.MeshStandardMaterial({
    name: 'VanceEyeIris',
    color: new THREE.Color(0x2a2420),
    roughness: 0.20,
    metalness: 0.04,
    vertexColors: true,
  });

  // Worn charcoal-navy security technician jacket
  const jacket = new THREE.MeshStandardMaterial({
    name: 'VanceJacket',
    color: new THREE.Color(0x293444),
    roughness: simplified ? 0.92 : 0.86,
    metalness: 0.03,
    bumpMap: fabricBump,
    bumpScale: simplified ? 0 : 0.012,
    vertexColors: true,
    flatShading: simplified,
  });

  // Dark grey undershirt
  const undershirt = new THREE.MeshStandardMaterial({
    name: 'VanceUndershirt',
    color: new THREE.Color(0x3a3e44),
    roughness: 0.92,
    metalness: 0.01,
    vertexColors: true,
    flatShading: simplified,
  });

  // Olive-charcoal reinforced cargo trousers
  const trousers = new THREE.MeshStandardMaterial({
    name: 'VanceTrousers',
    color: new THREE.Color(0x3b4036),
    roughness: simplified ? 0.94 : 0.88,
    metalness: 0.02,
    bumpMap: trouserBump,
    bumpScale: simplified ? 0 : 0.014,
    vertexColors: true,
    flatShading: simplified,
  });

  // Scuffed black work boots
  const boots = new THREE.MeshStandardMaterial({
    name: 'VanceBoots',
    color: new THREE.Color(0x1b1c1f),
    roughness: simplified ? 0.78 : 0.56,
    metalness: 0.10,
    vertexColors: true,
    flatShading: simplified,
  });

  // Matte utility belt
  const belt = new THREE.MeshStandardMaterial({
    name: 'VanceBelt',
    color: new THREE.Color(0x202226),
    roughness: 0.54,
    metalness: 0.14,
    vertexColors: true,
  });

  // Readable Subject 04 Containment ID Badge (protected from material simplification)
  const badge = new THREE.MeshStandardMaterial({
    name: 'VanceBadge',
    map: badgeTex,
    roughness: 0.34,
    metalness: 0.04,
    emissive: new THREE.Color(0x181c20),
    emissiveIntensity: 0.15,
  });
  badge.userData.isOpticMaterial = true;

  // Upper back "04" stencil
  const backStencil = new THREE.MeshStandardMaterial({
    name: 'VanceBackStencil',
    map: stencilTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  backStencil.userData.isOpticMaterial = true;

  return {
    skin,
    stubble,
    hair,
    glassesFrame,
    glassesLens,
    eyeSclera,
    eyeIris,
    jacket,
    undershirt,
    trousers,
    boots,
    belt,
    badge,
    backStencil,
  };
}

function applyMaterialSetToModel(model: THREE.Object3D, mats: VanceMaterialSet, castShadow: boolean): void {
  const mapMat = (m: THREE.Material): THREE.Material => {
    switch (m.name) {
      case 'VanceSkin':
        return mats.skin;
      case 'VanceStubble':
        return mats.stubble;
      case 'VanceHair':
        return mats.hair;
      case 'VanceGlassesFrame':
        return mats.glassesFrame;
      case 'VanceGlassesLens':
        return mats.glassesLens;
      case 'VanceEyeSclera':
        return mats.eyeSclera;
      case 'VanceEyeIris':
        return mats.eyeIris;
      case 'VanceJacket':
        return mats.jacket;
      case 'VanceUndershirt':
        return mats.undershirt;
      case 'VanceTrousers':
        return mats.trousers;
      case 'VanceBoots':
        return mats.boots;
      case 'VanceBelt':
        return mats.belt;
      case 'VanceBadge':
        return mats.badge;
      case 'VanceBackStencil':
        return mats.backStencil;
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

function extractRigNodes(root: THREE.Object3D): VanceRigNodes {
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
    baseLeftBrowY: leftBrow ? leftBrow.position.y : 0.149,
    baseRightBrowY: rightBrow ? rightBrow.position.y : 0.149,
    baseLeftLidY: leftEyelid ? leftEyelid.position.y : 0.137,
    baseRightLidY: rightEyelid ? rightEyelid.position.y : 0.137,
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

function presetToLod(preset: GraphicsPresetId, effectsQuality?: string): VanceLodTier {
  if (preset === 'ultra') return 'ultra';
  if (preset === 'medium') return 'medium';
  if (preset === 'low') return 'low';
  if (preset === 'potato') return 'potato';
  // Custom preset maps cleanly from effectsQuality
  if (effectsQuality === 'high') return 'ultra';
  if (effectsQuality === 'medium') return 'medium';
  if (effectsQuality === 'low') return 'low';
  return 'potato';
}

export class VanceCharacterController {
  public readonly group: THREE.Group;
  private lodModels: Partial<Record<VanceLodTier, THREE.Group>> = {};
  private lodRigs: Partial<Record<VanceLodTier, VanceRigNodes>> = {};
  private lodStats: Record<VanceLodTier, { meshes: number; triangles: number }> = {
    ultra: { meshes: 0, triangles: 0 },
    medium: { meshes: 0, triangles: 0 },
    low: { meshes: 0, triangles: 0 },
    potato: { meshes: 0, triangles: 0 },
  };
  private activeLod: VanceLodTier = 'medium';
  private loaded = false;

  // Anchor position inside Containment Cell A (Sub-Level Zero)
  private readonly homePos: THREE.Vector3;
  private readonly homeYaw: number;

  // Smoothly damped animation state
  private elapsed = 0;
  private bodyYaw = 0;
  private targetBodyYaw = 0;
  private turnStepEnergy = 0;
  private headYaw = 0;
  private headPitch = 0;
  private alertness = 0;
  private trackingPlayer = false;
  private lastPlayerDist = 99;

  // Natural blinking
  private blinkTimer = 2.8;
  private blinkPhase = 0;

  // Dialogue animation support (ready for future Main Easter Egg dialogue)
  private dialogueActive = false;
  private dialogueBlend = 0;
  private dialogueMood: VanceDialogueMood = 'serious';
  private dialogueGestureTimer = 0;
  private dialogueGesturePulse = 0;

  constructor(homePos: THREE.Vector3, homeYaw = Math.PI) {
    this.group = new THREE.Group();
    this.group.name = 'Vance_Subject04';
    this.homePos = homePos.clone();
    // Strictly clamp anchor inside Containment Cell A
    this.homePos.x = Math.max(CELL_BOUNDS.minX, Math.min(CELL_BOUNDS.maxX, this.homePos.x));
    this.homePos.z = Math.max(CELL_BOUNDS.minZ, Math.min(CELL_BOUNDS.maxZ, this.homePos.z));
    this.homeYaw = homeYaw;
    this.bodyYaw = homeYaw;
    this.targetBodyYaw = homeYaw;
    this.group.position.copy(this.homePos);
    this.group.rotation.y = this.bodyYaw;
  }

  public async loadModels(gltfLoader: GLTFLoader): Promise<void> {
    const detailedMats = createVanceMaterialSet(false);
    const simplifiedMats = createVanceMaterialSet(true);

    const tiers: Array<{ tier: VanceLodTier; url: string; simplified: boolean; shadow: boolean }> = [
      { tier: 'ultra', url: 'assets/models/vance_ultra.glb', simplified: false, shadow: true },
      { tier: 'medium', url: 'assets/models/vance_medium.glb', simplified: false, shadow: true },
      { tier: 'low', url: 'assets/models/vance_low.glb', simplified: true, shadow: true },
      { tier: 'potato', url: 'assets/models/vance_potato.glb', simplified: true, shadow: false },
    ];

    const results = await Promise.all(
      tiers.map(async (t) => {
        try {
          const gltf = await gltfLoader.loadAsync(t.url);
          const root = gltf.scene;
          root.name = `VanceLOD_${t.tier}`;
          applyMaterialSetToModel(root, t.simplified ? simplifiedMats : detailedMats, t.shadow);
          // Ensure feet rest strictly at y = 0.000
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

    // Apply initial natural resting pose immediately
    this.applyPoseToActiveRig();
  }

  public setLodTier(tier: VanceLodTier): void {
    this.activeLod = tier;
    for (const key of ['ultra', 'medium', 'low', 'potato'] as VanceLodTier[]) {
      const m = this.lodModels[key];
      if (m) m.visible = key === tier;
    }
    this.applyPoseToActiveRig();
  }

  public applyGraphicsSettings(g: GraphicsSettings): void {
    const tier = presetToLod(g.preset, g.effectsQuality);
    this.setLodTier(tier);
  }

  public setDialogueState(active: boolean, mood: VanceDialogueMood = 'serious'): void {
    this.dialogueActive = active;
    this.dialogueMood = mood;
    if (active) {
      this.dialogueGesturePulse = 1.0;
    }
  }

  public triggerDialogueGesture(mood: VanceDialogueMood = 'pragmatic'): void {
    this.dialogueMood = mood;
    this.dialogueGesturePulse = 1.0;
    this.dialogueGestureTimer = 2.6;
  }

  public update(dt: number, playerX: number, playerY: number, playerZ: number): void {
    if (!this.loaded) return;
    const step = Math.min(0.05, Math.max(0.0001, dt));
    this.elapsed += step;

    // Enforce strict containment bounds (Vance never wanders out of Containment Cell A)
    this.group.position.set(
      Math.max(CELL_BOUNDS.minX, Math.min(CELL_BOUNDS.maxX, this.homePos.x)),
      this.homePos.y,
      Math.max(CELL_BOUNDS.minZ, Math.min(CELL_BOUNDS.maxZ, this.homePos.z))
    );

    // Distance & bearing to player
    const dx = playerX - this.group.position.x;
    const dz = playerZ - this.group.position.z;
    const horizDist = Math.hypot(dx, dz);
    this.lastPlayerDist = horizDist;

    // Alertness & tracking when player is near Containment Cell A observation window on the same subterranean level
    const vertDist = Math.abs(playerY - (this.homePos.y + 1.63));
    const inObservationRange = horizDist < 10.5 && vertDist < 4.5 && playerZ < this.group.position.z + 0.5;
    this.trackingPlayer = inObservationRange;
    const targetAlert = this.dialogueActive
      ? 1.0
      : inObservationRange
      ? Math.max(0.25, Math.min(1.0, 1.0 - (horizDist - 2.4) / 7.2))
      : 0.0;
    this.alertness = damp(this.alertness, targetAlert, 3.2, step);

    // Natural body turning & head/upper-body tracking
    let desiredHeadYaw = 0;
    let desiredHeadPitch = 0;

    if (inObservationRange) {
      const worldAngleToPlayer = Math.atan2(dx, dz);
      // Clamp Vance's natural facing toward the observation glass (+/- 58 deg from homeYaw)
      const clampedFacing = Math.max(-1.02, Math.min(1.02, wrapAngleRad(worldAngleToPlayer - this.homeYaw)));
      const relToBody = wrapAngleRad(worldAngleToPlayer - this.bodyYaw);

      // If player moves far off-axis (> 28 deg), smoothly turn lower body to face naturally
      if (Math.abs(relToBody) > 0.48) {
        this.targetBodyYaw = this.homeYaw + clampedFacing;
      }

      const prevBodyYaw = this.bodyYaw;
      this.bodyYaw = damp(this.bodyYaw, this.targetBodyYaw, 2.8, step);
      const yawVel = Math.abs(this.bodyYaw - prevBodyYaw) / step;
      this.turnStepEnergy = damp(this.turnStepEnergy, Math.min(1.0, yawVel * 0.9), 6.0, step);

      // Remaining head/upper-body tracking angle
      const headRel = wrapAngleRad(worldAngleToPlayer - this.bodyYaw);
      desiredHeadYaw = Math.max(-0.74, Math.min(0.74, headRel));

      // Vertical look toward player eye level (Vance eyes at ~1.63m above his subterranean floor anchor)
      const dy = playerY - (this.homePos.y + 1.63);
      const pitchAngle = -Math.atan2(dy, Math.max(1.2, horizDist));
      desiredHeadPitch = Math.max(-0.30, Math.min(0.28, pitchAngle));
    } else {
      // Return smoothly to calm forward-facing stance with slow subtle room glance
      this.targetBodyYaw = this.homeYaw;
      this.bodyYaw = damp(this.bodyYaw, this.targetBodyYaw, 1.8, step);
      this.turnStepEnergy = damp(this.turnStepEnergy, 0, 5.0, step);
      desiredHeadYaw = Math.sin(this.elapsed * 0.31) * 0.14;
      desiredHeadPitch = Math.sin(this.elapsed * 0.21 + 0.8) * 0.04;
    }

    this.group.rotation.y = this.bodyYaw;
    this.headYaw = damp(this.headYaw, desiredHeadYaw, 5.5, step);
    this.headPitch = damp(this.headPitch, desiredHeadPitch, 5.0, step);

    // Dialogue gesture & facial blend
    if (this.dialogueGestureTimer > 0) {
      this.dialogueGestureTimer = Math.max(0, this.dialogueGestureTimer - step);
    }
    const wantDialogueBlend = this.dialogueActive || this.dialogueGestureTimer > 0 ? 1.0 : 0.0;
    this.dialogueBlend = damp(this.dialogueBlend, wantDialogueBlend, 4.5, step);
    this.dialogueGesturePulse = damp(this.dialogueGesturePulse, 0, 1.6, step);

    // Natural eye blink timer (every 3.2 - 5.6 seconds)
    this.blinkTimer -= step;
    if (this.blinkTimer <= 0) {
      this.blinkPhase += step * 8.5;
      if (this.blinkPhase >= Math.PI) {
        this.blinkPhase = 0;
        this.blinkTimer = 3.2 + (Math.sin(this.elapsed * 7.3) * 0.5 + 0.5) * 2.4;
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

    // 1. Natural breathing (chest & subtle shoulder motion) + slow weight shift
    const breath = Math.sin(t * 1.55); // ~0.25 Hz calm human breathing
    const weightShift = Math.sin(t * 0.68); // slow subtle stance shift
    const stepBob = Math.abs(Math.sin(t * 7.5)) * 0.012 * this.turnStepEnergy;

    // Pelvis: subtle lateral weight shift + turning step bob
    if (rig.pelvis) {
      rig.pelvis.position.y = rig.basePelvisY + Math.abs(weightShift) * 0.004 + stepBob;
      rig.pelvis.rotation.z = weightShift * 0.018 * (1 - alert * 0.35);
      rig.pelvis.rotation.y = -weightShift * 0.025;
    }

    // Spine: breathing rise, alert posture straightening, 22% upper-body player tracking
    if (rig.spine) {
      const relaxedSlouch = 0.032 * (1 - alert);
      const dialogueLean = dlg * 0.025;
      rig.spine.rotation.x = relaxedSlouch - alert * 0.022 + breath * 0.012 + dialogueLean;
      rig.spine.rotation.y = this.headYaw * 0.22;
      rig.spine.rotation.z = -weightShift * 0.015;
    }

    // Neck: shares 28% of tracking yaw and 35% of pitch
    if (rig.neck) {
      rig.neck.rotation.y = this.headYaw * 0.28;
      rig.neck.rotation.x = this.headPitch * 0.35 + breath * 0.006;
    }

    // Head: shares 50% of tracking yaw and 65% of pitch + restrained dialogue micro-nods
    if (rig.head) {
      const dlgNod = dlg * Math.sin(t * 2.8) * 0.042;
      const dlgTilt = dlg * Math.sin(t * 1.3 + 0.5) * 0.028;
      rig.head.rotation.y = this.headYaw * 0.50;
      rig.head.rotation.x = this.headPitch * 0.65 + dlgNod;
      rig.head.rotation.z = dlgTilt - weightShift * 0.012;
    }

    // Arms: calm grounded resting stance -> alert readiness -> restrained pragmatic dialogue gestures
    const dlgWaveR = Math.sin(t * 2.3) * 0.5 + 0.5;
    const dlgWaveL = Math.sin(t * 1.9 + 1.4) * 0.5 + 0.5;
    const pulse = this.dialogueGesturePulse;

    if (rig.leftUpperArm) {
      rig.leftUpperArm.rotation.x = -0.05 - alert * 0.05 - dlg * (0.14 + dlgWaveL * 0.10);
      rig.leftUpperArm.rotation.z = 0.065 + breath * 0.012 + dlg * 0.04;
      rig.leftUpperArm.rotation.y = dlg * 0.08;
    }
    if (rig.leftForearm) {
      rig.leftForearm.rotation.x = -0.14 - alert * 0.08 - dlg * (0.34 + dlgWaveL * 0.16);
      rig.leftForearm.rotation.z = -0.04 - dlg * 0.06;
    }

    if (rig.rightUpperArm) {
      rig.rightUpperArm.rotation.x = -0.06 - alert * 0.06 - dlg * (0.20 + dlgWaveR * 0.14 + pulse * 0.12);
      rig.rightUpperArm.rotation.z = -0.065 - breath * 0.012 - dlg * 0.05;
      rig.rightUpperArm.rotation.y = -dlg * 0.10;
    }
    if (rig.rightForearm) {
      rig.rightForearm.rotation.x = -0.16 - alert * 0.10 - dlg * (0.48 + dlgWaveR * 0.22 + pulse * 0.15);
      rig.rightForearm.rotation.z = 0.04 + dlg * 0.08;
    }

    // Legs: grounded stance with subtle weight-shift & turning micro-step
    const stepL = Math.sin(t * 7.5) * 0.09 * this.turnStepEnergy;
    const stepR = -stepL;
    if (rig.leftThigh) {
      rig.leftThigh.rotation.x = -0.015 + Math.max(0, weightShift) * 0.018 + stepL;
      rig.leftThigh.rotation.z = -0.025;
    }
    if (rig.leftShin) {
      rig.leftShin.rotation.x = 0.025 + Math.max(0, -stepL) * 0.4;
    }
    if (rig.rightThigh) {
      rig.rightThigh.rotation.x = -0.015 + Math.max(0, -weightShift) * 0.018 + stepR;
      rig.rightThigh.rotation.z = 0.025;
    }
    if (rig.rightShin) {
      rig.rightShin.rotation.x = 0.025 + Math.max(0, -stepR) * 0.4;
    }

    // Facial expressions (Ultra & Medium LODs): blinking, serious/pragmatic brows, restrained speech cadence
    const blinkAmount = this.blinkPhase > 0 ? Math.sin(this.blinkPhase) : 0;
    if (rig.leftEyelid && rig.rightEyelid) {
      const lidDrop = blinkAmount * 0.011;
      rig.leftEyelid.position.y = rig.baseLeftLidY - lidDrop;
      rig.rightEyelid.position.y = rig.baseRightLidY - lidDrop;
      rig.leftEyelid.scale.y = 1.0 + blinkAmount * 1.4;
      rig.rightEyelid.scale.y = 1.0 + blinkAmount * 1.4;
    }

    if (rig.leftBrow && rig.rightBrow) {
      let browLift = 0;
      let browTilt = 0;
      if (this.dialogueMood === 'serious' || alert > 0.5) {
        browLift = -0.0025;
        browTilt = 0.08; // subtle focused furrow
      } else if (this.dialogueMood === 'pragmatic') {
        browLift = 0.0015 * Math.sin(t * 1.8) * dlg;
        browTilt = 0.04;
      } else if (this.dialogueMood === 'alert') {
        browLift = 0.003;
        browTilt = -0.03;
      }
      rig.leftBrow.position.y = rig.baseLeftBrowY + browLift;
      rig.rightBrow.position.y = rig.baseRightBrowY + browLift;
      rig.leftBrow.rotation.z = -browTilt;
      rig.rightBrow.rotation.z = browTilt;
    }

    if (rig.jawMouth) {
      // Subtle measured speech mouth cadence during dialogue; closed serious line otherwise
      const talkCadence =
        dlg > 0.05
          ? (Math.sin(t * 11.2) * 0.5 + 0.5) * (Math.sin(t * 3.7) * 0.5 + 0.5) * dlg
          : 0;
      rig.jawMouth.scale.y = rig.baseMouthScaleY * (1.0 + talkCadence * 1.35);
    }
  }

  public getState(): VanceStateSnapshot {
    const p = this.group.position;
    const inBounds =
      p.x >= CELL_BOUNDS.minX &&
      p.x <= CELL_BOUNDS.maxX &&
      p.z >= CELL_BOUNDS.minZ &&
      p.z <= CELL_BOUNDS.maxZ;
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
      trackingPlayer: this.trackingPlayer,
      playerDistance: Number(this.lastPlayerDist.toFixed(2)),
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
