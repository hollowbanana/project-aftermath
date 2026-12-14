import * as THREE from 'three';
import { AABB, MeleeWeaponDef, WindowBarricade, ZombieAIState, ZombieMovementType } from './types';
import { NavGrid, resolveCircleColliders } from './navgrid';
import { SoundEngine } from './audio';

export type ZombieEntryPhase = 'approaching_window' | 'breaking_barricade' | 'climbing_in' | 'in_map';
export type ZombieType = 'standard' | 'ember_hound' | 'heavy_subject' | 'stalker';

export const ZOMBIE_RADIUS = 0.40;
export const PLAYER_RADIUS = 0.42;
export const ZOMBIE_ZOMBIE_MIN_DIST = ZOMBIE_RADIUS * 2; // 0.80m
export const ZOMBIE_PLAYER_MIN_DIST = ZOMBIE_RADIUS + PLAYER_RADIUS + 0.14; // 0.96m

export interface HoundFlameParticle {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

export interface Zombie {
  id: number;
  type: ZombieType;
  questTag?: string;
  movementType: ZombieMovementType;
  isCrawler: boolean;
  aiState: ZombieAIState;
  entryPhase: ZombieEntryPhase;
  root: THREE.Group;
  torso: THREE.Object3D | null;
  torsoBaseY: number;
  head: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  leftLeg: THREE.Object3D | null;
  rightLeg: THREE.Object3D | null;
  // Quadruped Ember Hound limbs & fiery VFX
  frontLeftLeg: THREE.Object3D | null;
  frontRightLeg: THREE.Object3D | null;
  backLeftLeg: THREE.Object3D | null;
  backRightLeg: THREE.Object3D | null;
  tail: THREE.Object3D | null;
  houndLight: THREE.PointLight | null;
  flameParticles: HoundFlameParticle[];
  lungeTimer: number;
  lungeDuration: number;
  lungeHitApplied: boolean;
  lungeDirX: number;
  lungeDirZ: number;
  // Special enemy ability timers (Heavy charge/slam, Stalker weave/lunge)
  chargeTimer: number;
  chargeCooldown: number;
  slamWindupTimer: number;
  flankFlipTimer: number;
  attackDamage: number;
  headHitbox: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  legsHitbox: THREE.Mesh | null;
  hp: number;
  maxHp: number;
  knifeHitsTaken: number;
  nonMeleeDamageTaken: number;
  speed: number;
  window: WindowBarricade | null;
  walkPhase: number;
  attackCooldown: number;
  attackAnim: number;
  breakTimer: number;
  staggerTimer: number;
  meleeFlinchTimer: number;
  meleeFlinchSide: number;
  groanTimer: number;
  deathTimer: number;
  climbProgress: number;
  yaw: number;
  flankSign: number;
  stuckTimer: number;
  lastCheckX: number;
  lastCheckZ: number;
  unstuckTimer: number;
  unstuckDirX: number;
  unstuckDirZ: number;
  // Independent wandering navigation state
  wanderPath: Array<[number, number]>;
  wanderWaypointIdx: number;
  wanderDest: { x: number; z: number } | null;
  wanderRetargetTimer: number;
  // Cryo-Vortex chill / freeze status
  chillTimer: number;
  chillStrength: number;
  isFrozen: boolean;
  chillAura: THREE.Mesh | null;
  freezeShell: THREE.Mesh | null;
}

export interface ExplosiveHitResult {
  zombieId: number;
  damage: number;
  killed: boolean;
  becameCrawler: boolean;
  pos: THREE.Vector3;
}

export class ZombieManager {
  public zombies: Zombie[] = [];
  public aiPaused = false;
  public debugHitboxes = false;
  public onZombieStuck?: (zombieId: number, x: number, z: number) => void;
  public onHeavySlam?: (x: number, z: number, radius: number) => void;
  private nextId = 1;
  private scene: THREE.Scene;
  private template: THREE.Group | null;
  private houndTemplate: THREE.Group | null;
  private sound: SoundEngine;
  private spatialBuckets = new Map<number, Zombie[]>();
  private playerIsDowned = false;
  private downedAvoidX = 0;
  private downedAvoidZ = 0;
  private houndGlobalHitCooldown = 0;
  private animFrameCounter = 0;
  public particleQuality: 'minimal' | 'low' | 'medium' | 'high' = 'medium';
  public lightingQuality: 'low' | 'medium' | 'high' = 'medium';
  public simplifiedEffects = false;

  // Shared invisible hitbox geometries & material (switched to wireframe when debugHitboxes is enabled)
  private hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  private debugHeadMat = new THREE.MeshBasicMaterial({ color: 0xff3333, wireframe: true });
  private debugBodyMat = new THREE.MeshBasicMaterial({ color: 0xffcc22, wireframe: true });
  private headHitboxGeo = new THREE.SphereGeometry(0.185, 10, 8);
  private bodyHitboxGeo = new THREE.BoxGeometry(0.50, 0.62, 0.34);
  private legsHitboxGeo = new THREE.BoxGeometry(0.42, 0.78, 0.30);
  private heavyHeadHitboxGeo = new THREE.SphereGeometry(0.28, 10, 8);
  private heavyBodyHitboxGeo = new THREE.BoxGeometry(0.92, 0.96, 0.64);
  private heavyLegsHitboxGeo = new THREE.BoxGeometry(0.76, 1.02, 0.50);
  private stalkerHeadHitboxGeo = new THREE.SphereGeometry(0.20, 10, 8);
  private stalkerBodyHitboxGeo = new THREE.BoxGeometry(0.44, 0.64, 0.34);
  private stalkerLegsHitboxGeo = new THREE.BoxGeometry(0.38, 0.84, 0.30);
  private houndHeadHitboxGeo = new THREE.SphereGeometry(0.22, 10, 8);
  private houndBodyHitboxGeo = new THREE.BoxGeometry(0.46, 0.44, 0.90);
  private flameGeo = new THREE.OctahedronGeometry(0.065, 0);
  private flameMatOuter = new THREE.MeshBasicMaterial({ color: 0xff5a12, transparent: true, opacity: 0.85 });
  private flameMatInner = new THREE.MeshBasicMaterial({ color: 0xffc13b, transparent: true, opacity: 0.92 });
  private chillAuraGeo = new THREE.CylinderGeometry(0.46, 0.52, 1.45, 10, 1, true);
  private chillAuraMat = new THREE.MeshBasicMaterial({
    color: 0x6beeff,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private freezeShellGeo = new THREE.DodecahedronGeometry(0.56, 0);
  private freezeShellMat = new THREE.MeshStandardMaterial({
    color: 0xbef8ff,
    emissive: 0x38d8ff,
    emissiveIntensity: 0.85,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });

  constructor(
    scene: THREE.Scene,
    template: THREE.Group | null,
    sound: SoundEngine,
    houndTemplate: THREE.Group | null = null
  ) {
    this.scene = scene;
    this.template = template;
    this.houndTemplate = houndTemplate;
    this.sound = sound;
  }

  /**
   * Ember Hound health progression across special rounds:
   * - Special Round 1 (e.g. R5): 180 HP
   * - Special Round 2 (e.g. R9-10): 380 HP
   * - Special Round 3 (e.g. R14-15): 680 HP
   * - Special Round 4+: 680 * 1.28^(idx - 3)
   */
  public getEmberHoundHealth(specialRoundIndex: number): number {
    const idx = Math.max(1, Math.floor(specialRoundIndex));
    if (idx === 1) return 180;
    if (idx === 2) return 380;
    if (idx === 3) return 680;
    return Math.round(680 * Math.pow(1.28, idx - 3));
  }

  /**
   * Ember Hounds move significantly faster than normal zombies and sprinters,
   * while remaining slightly below player sprint speed (7.2 m/s) for fair kiting.
   */
  public getEmberHoundSpeed(specialRoundIndex: number): number {
    const idx = Math.max(1, Math.floor(specialRoundIndex));
    const base = Math.min(6.35, 5.25 + (idx - 1) * 0.25);
    return base * (0.95 + Math.random() * 0.10);
  }

  /**
   * Classic round-based survival zombie health progression:
   * - Rounds 1–9: 150 + (round - 1) * 100 (150, 250, ..., 950)
   * - Round 10+: 950 * 1.10^(round - 9) (1045 at R10, 1683 at R15, 2710 at R20, 4365 at R25)
   */
  public getRoundHealth(round: number): number {
    if (round <= 1) return 150;
    if (round <= 9) return Math.round(150 + (round - 1) * 100);
    return Math.round(950 * Math.pow(1.10, round - 9));
  }

  /**
   * Classic round-based spawn distribution:
   * Early rounds are overwhelmingly Normal walkers; Sprinters appear rarely at first
   * and gradually increase in frequency while keeping Normal zombies the majority.
   */
  public rollMovementTypeForRound(round: number): 'normal' | 'sprinter' {
    let sprinterChance: number;
    if (round <= 1) {
      sprinterChance = 0.08;
    } else if (round === 2) {
      sprinterChance = 0.14;
    } else if (round === 3) {
      sprinterChance = 0.20;
    } else {
      sprinterChance = Math.min(0.42, 0.20 + (round - 3) * 0.055);
    }
    return Math.random() < sprinterChance ? 'sprinter' : 'normal';
  }

  /**
   * Slower, deliberate classic survival movement speeds:
   * - Normal: moderate walk that scales gradually across rounds, capped at a fair brisk walk.
   * - Sprinter: distinctly faster threatening run, balanced below player sprint speed.
   * - Crawler: slow ground-level drag speed regardless of round.
   */
  public getSpeedForMovementType(movementType: ZombieMovementType, round: number): number {
    if (movementType === 'crawler') {
      return 0.68 + Math.random() * 0.16; // 0.68 - 0.84 m/s (always slow)
    }
    if (movementType === 'sprinter') {
      const base = Math.min(3.85, 2.70 + (round - 1) * 0.13);
      return base * (0.94 + Math.random() * 0.12);
    }
    // Normal walker
    const base = Math.min(2.35, 1.18 + (round - 1) * 0.13);
    return base * (0.90 + Math.random() * 0.20);
  }

  private createZombieModel(id: number, movementType: ZombieMovementType): THREE.Group {
    let model: THREE.Group;
    if (this.template) {
      model = this.template.clone(true);
    } else {
      model = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 1.0, 0.35),
        new THREE.MeshStandardMaterial({ color: 0x3a4a3a, roughness: 0.9 })
      );
      body.name = 'Torso';
      body.position.y = 0.88;
      model.add(body);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.3, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x566452, roughness: 0.85 })
      );
      head.name = 'Head';
      head.position.y = 0.57;
      body.add(head);
    }

    // Give sprinters a subtle brighter amber-red eye glow for quick visual readability
    if (movementType === 'sprinter') {
      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const tintMat = (m: THREE.Material): THREE.Material => {
            if (m.name === 'EyeGlow') {
              const c = m.clone() as THREE.MeshStandardMaterial;
              c.emissive.setHex(0xff9911);
              c.emissiveIntensity = 6.5;
              return c;
            }
            return m;
          };
          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map(tintMat);
          } else if (mesh.material) {
            mesh.material = tintMat(mesh.material);
          }
        }
      });
    }

    // Tag visual meshes with zombieId for melee raycast fallback
    const tagRecursive = (obj: THREE.Object3D, isHead: boolean) => {
      const headFlag = isHead || obj.name === 'Head';
      obj.userData.zombieId = id;
      obj.userData.isHead = headFlag;
      for (const child of obj.children) {
        tagRecursive(child, headFlag);
      }
    };
    tagRecursive(model, false);
    return model;
  }

  public spawnAtWindow(
    win: WindowBarricade,
    round: number,
    forcedMovementType?: ZombieMovementType
  ): Zombie {
    const root = new THREE.Group();
    const id = this.nextId++;
    const initialMoveType: ZombieMovementType =
      forcedMovementType === 'crawler'
        ? 'normal'
        : forcedMovementType ?? this.rollMovementTypeForRound(round);

    const model = this.createZombieModel(id, initialMoveType);

    root.add(model);
    root.position.set(win.spawnX, 0, win.spawnZ);
    const yaw = Math.atan2(win.inwardX, win.inwardZ);
    root.rotation.y = yaw;
    this.scene.add(root);

    const torso = model.getObjectByName('Torso') || null;
    const torsoBaseY = torso ? torso.position.y : 0.88;
    const head = model.getObjectByName('Head') || null;

    // Separate, non-overlapping Head / Body / Legs hitboxes parented to articulated joints
    const headHitbox = new THREE.Mesh(this.headHitboxGeo, this.hitboxMat);
    headHitbox.name = 'HeadHitbox';
    headHitbox.userData = { zombieId: id, isHead: true, hitZone: 'head' };
    if (head) {
      headHitbox.position.set(0, 0.18, 0.03);
      head.add(headHitbox);
    } else {
      headHitbox.position.set(0, 1.63, 0.03);
      root.add(headHitbox);
    }

    const bodyHitbox = new THREE.Mesh(this.bodyHitboxGeo, this.hitboxMat);
    bodyHitbox.name = 'BodyHitbox';
    bodyHitbox.userData = { zombieId: id, isHead: false, hitZone: 'body' };
    if (torso) {
      // Spans torso-local y = -0.09..+0.53 (world ~0.79..1.41), cleanly below head/neck
      bodyHitbox.position.set(0, 0.22, 0);
      torso.add(bodyHitbox);
    } else {
      bodyHitbox.position.set(0, 1.10, 0);
      root.add(bodyHitbox);
    }

    const legsHitbox = new THREE.Mesh(this.legsHitboxGeo, this.hitboxMat);
    legsHitbox.name = 'LegsHitbox';
    legsHitbox.userData = { zombieId: id, isHead: false, hitZone: 'body' };
    legsHitbox.position.set(0, 0.39, 0);
    root.add(legsHitbox);

    const maxHp = this.getRoundHealth(round);

    const z: Zombie = {
      id,
      type: 'standard',
      movementType: initialMoveType,
      isCrawler: false,
      aiState: this.playerIsDowned ? 'WANDER' : 'CHASE',
      entryPhase: 'approaching_window',
      root,
      torso,
      torsoBaseY,
      head,
      leftArm: model.getObjectByName('LeftArm') || null,
      rightArm: model.getObjectByName('RightArm') || null,
      leftLeg: model.getObjectByName('LeftLeg') || null,
      rightLeg: model.getObjectByName('RightLeg') || null,
      frontLeftLeg: null,
      frontRightLeg: null,
      backLeftLeg: null,
      backRightLeg: null,
      tail: null,
      houndLight: null,
      flameParticles: [],
      lungeTimer: 0,
      lungeDuration: 0.42,
      lungeHitApplied: false,
      lungeDirX: 0,
      lungeDirZ: 0,
      attackDamage: 35,
      headHitbox,
      bodyHitbox,
      legsHitbox,
      hp: maxHp,
      maxHp,
      knifeHitsTaken: 0,
      nonMeleeDamageTaken: 0,
      speed: this.getSpeedForMovementType(initialMoveType, round),
      window: win,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0.3,
      attackAnim: 0,
      breakTimer: 0.9,
      staggerTimer: 0,
      meleeFlinchTimer: 0,
      meleeFlinchSide: 1,
      groanTimer: 2.0 + Math.random() * 5.0,
      deathTimer: 0,
      climbProgress: 0,
      yaw,
      flankSign: id % 2 === 0 ? 1 : -1,
      stuckTimer: 0,
      lastCheckX: win.spawnX,
      lastCheckZ: win.spawnZ,
      unstuckTimer: 0,
      unstuckDirX: 0,
      unstuckDirZ: 0,
      wanderPath: [],
      wanderWaypointIdx: 0,
      wanderDest: null,
      wanderRetargetTimer: 0,
      chillTimer: 0,
      chillStrength: 0,
      isFrozen: false,
      chillAura: null,
      freezeShell: null,
      chargeTimer: 0,
      chargeCooldown: 0,
      slamWindupTimer: 0,
      flankFlipTimer: 0,
    };

    if (this.debugHitboxes) {
      z.headHitbox.material = this.debugHeadMat;
      z.bodyHitbox.material = this.debugBodyMat;
      if (z.legsHitbox) z.legsHitbox.material = this.debugBodyMat;
    }

    if (forcedMovementType === 'crawler') {
      this.transformToCrawler(z);
    }

    root.updateMatrixWorld(true);
    this.zombies.push(z);
    return z;
  }

  private createEmberHoundModel(id: number): THREE.Group {
    let model: THREE.Group;
    if (this.houndTemplate) {
      model = this.houndTemplate.clone(true);
    } else {
      model = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.34, 0.84),
        new THREE.MeshStandardMaterial({ color: 0x1a1515, roughness: 0.88 })
      );
      body.name = 'Torso';
      body.position.y = 0.56;
      model.add(body);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.22, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x181313, roughness: 0.85, emissive: 0x551804, emissiveIntensity: 0.5 })
      );
      head.name = 'Head';
      head.position.set(0, 0.12, 0.44);
      body.add(head);
    }

    const tagRecursive = (obj: THREE.Object3D, isHead: boolean) => {
      const headFlag = isHead || obj.name === 'Head';
      obj.userData.zombieId = id;
      obj.userData.isHead = headFlag;
      for (const child of obj.children) {
        tagRecursive(child, headFlag);
      }
    };
    tagRecursive(model, false);
    return model;
  }

  /**
   * Spawns an Ember Hound directly on valid open floor inside the facility
   * (exclusively via lightning-strike teleportation — NEVER through zombie windows).
   */
  public spawnEmberHoundAt(
    x: number,
    zPos: number,
    yaw: number,
    specialRoundIndex: number
  ): Zombie {
    const root = new THREE.Group();
    const id = this.nextId++;
    const model = this.createEmberHoundModel(id);

    root.add(model);
    root.position.set(x, 0, zPos);
    root.rotation.y = yaw;
    this.scene.add(root);

    const torso = model.getObjectByName('Torso') || null;
    const torsoBaseY = torso ? torso.position.y : 0.56;
    const head = model.getObjectByName('Head') || null;

    // Attached fiery ember particles orbiting & rising off the hound's charred body
    const flameParticles: HoundFlameParticle[] = [];
    const flameAnchor = torso ?? root;
    const flameOffsets: Array<[number, number, number]> = [
      [0.0, 0.18, 0.12],
      [-0.17, 0.08, 0.14],
      [0.17, 0.08, 0.14],
      [0.0, 0.19, -0.14],
      [-0.14, 0.10, -0.18],
      [0.14, 0.10, -0.18],
      [0.0, 0.16, 0.30],
      [0.0, 0.14, -0.34],
    ];
    for (let i = 0; i < flameOffsets.length; i++) {
      const [bx, by, bz] = flameOffsets[i];
      const mat = i % 2 === 0 ? this.flameMatOuter : this.flameMatInner;
      const mesh = new THREE.Mesh(this.flameGeo, mat);
      mesh.position.set(bx, by, bz);
      flameAnchor.add(mesh);
      flameParticles.push({
        mesh,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        phase: Math.random() * Math.PI * 2,
        speed: 4.5 + Math.random() * 3.5,
      });
    }

    // Warm flickering ember glow around the hound for unmistakable visual presence in dark corridors
    const houndLight = new THREE.PointLight(0xff5a16, 4.2, 6.2, 1.8);
    houndLight.position.set(0, 0.78, 0.12);
    root.add(houndLight);

    // Dedicated Head & Body hitboxes aligned to quadruped anatomy
    const headHitbox = new THREE.Mesh(this.houndHeadHitboxGeo, this.hitboxMat);
    headHitbox.name = 'HeadHitbox';
    headHitbox.userData = { zombieId: id, isHead: true, hitZone: 'head' };
    if (head) {
      headHitbox.position.set(0, 0.08, 0.22);
      head.add(headHitbox);
    } else {
      headHitbox.position.set(0, 0.72, 0.52);
      root.add(headHitbox);
    }

    const bodyHitbox = new THREE.Mesh(this.houndBodyHitboxGeo, this.hitboxMat);
    bodyHitbox.name = 'BodyHitbox';
    bodyHitbox.userData = { zombieId: id, isHead: false, hitZone: 'body' };
    if (torso) {
      bodyHitbox.position.set(0, 0.02, -0.02);
      torso.add(bodyHitbox);
    } else {
      bodyHitbox.position.set(0, 0.56, 0);
      root.add(bodyHitbox);
    }

    const maxHp = this.getEmberHoundHealth(specialRoundIndex);
    const speed = this.getEmberHoundSpeed(specialRoundIndex);
    const attackDamage = Math.min(40, 28 + Math.max(0, specialRoundIndex - 1) * 4);

    const z: Zombie = {
      id,
      type: 'ember_hound',
      movementType: 'sprinter',
      isCrawler: false,
      aiState: this.playerIsDowned ? 'WANDER' : 'CHASE',
      entryPhase: 'in_map',
      root,
      torso,
      torsoBaseY,
      head,
      leftArm: null,
      rightArm: null,
      leftLeg: null,
      rightLeg: null,
      frontLeftLeg: model.getObjectByName('FrontLeftLeg') || null,
      frontRightLeg: model.getObjectByName('FrontRightLeg') || null,
      backLeftLeg: model.getObjectByName('BackLeftLeg') || null,
      backRightLeg: model.getObjectByName('BackRightLeg') || null,
      tail: model.getObjectByName('Tail') || null,
      houndLight,
      flameParticles,
      lungeTimer: 0,
      lungeDuration: 0.42,
      lungeHitApplied: false,
      lungeDirX: Math.sin(yaw),
      lungeDirZ: Math.cos(yaw),
      chargeTimer: 0,
      chargeCooldown: 0,
      slamWindupTimer: 0,
      flankFlipTimer: 0,
      attackDamage,
      headHitbox,
      bodyHitbox,
      legsHitbox: null,
      hp: maxHp,
      maxHp,
      knifeHitsTaken: 0,
      nonMeleeDamageTaken: 0,
      speed,
      window: null,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0.45,
      attackAnim: 0,
      breakTimer: 0,
      staggerTimer: 0,
      meleeFlinchTimer: 0,
      meleeFlinchSide: 1,
      groanTimer: 1.2 + Math.random() * 2.5,
      deathTimer: 0,
      climbProgress: 1,
      yaw,
      flankSign: id % 2 === 0 ? 1 : -1,
      stuckTimer: 0,
      lastCheckX: x,
      lastCheckZ: zPos,
      unstuckTimer: 0,
      unstuckDirX: 0,
      unstuckDirZ: 0,
      wanderPath: [],
      wanderWaypointIdx: 0,
      wanderDest: null,
      wanderRetargetTimer: 0,
      chillTimer: 0,
      chillStrength: 0,
      isFrozen: false,
      chillAura: null,
      freezeShell: null,
    };

    if (this.debugHitboxes) {
      z.headHitbox.material = this.debugHeadMat;
      z.bodyHitbox.material = this.debugBodyMat;
    }

    root.updateMatrixWorld(true);
    this.zombies.push(z);
    return z;
  }

  public spawnStandardAtPosition(
    x: number,
    zPos: number,
    yaw: number,
    round: number,
    fallbackWindow: WindowBarricade,
    forcedMovementType?: ZombieMovementType
  ): Zombie {
    const z = this.spawnAtWindow(fallbackWindow, round, forcedMovementType);
    z.root.position.set(x, 0, zPos);
    z.yaw = yaw;
    z.root.rotation.y = yaw;
    z.entryPhase = 'in_map';
    z.aiState = this.playerIsDowned ? 'WANDER' : 'CHASE';
    z.lastCheckX = x;
    z.lastCheckZ = zPos;
    z.root.updateMatrixWorld(true);
    return z;
  }

  // =========================================================================
  // SPECIAL ENEMY 1: HEAVY CONTAINMENT SUBJECT
  // Large, heavily armored brute with high HP, slower movement, seismic slam & charge
  // =========================================================================
  public getHeavySubjectHealth(round: number): number {
    return Math.round(this.getRoundHealth(round) * 4.5 + 450);
  }

  public getHeavySubjectSpeed(round: number): number {
    return Math.min(2.05, 1.48 + Math.max(0, round - 1) * 0.05);
  }

  private createHeavySubjectModel(id: number): THREE.Group {
    const model = new THREE.Group();
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.42, metalness: 0.78 });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0x7a4c1d, roughness: 0.52, metalness: 0.55 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x454d44, roughness: 0.85, metalness: 0.08 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xff5a1a,
      emissive: 0xff3b0a,
      emissiveIntensity: 3.4,
      roughness: 0.2,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xff9a22,
      emissive: 0xff6600,
      emissiveIntensity: 2.6,
      roughness: 0.25,
    });

    // Articulated Heavy Torso (y = 1.25)
    const torso = new THREE.Group();
    torso.name = 'Torso';
    torso.position.set(0, 1.25, 0);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.92, 0.58), armorMat);
    chest.position.y = 0.22;
    chest.castShadow = true;
    torso.add(chest);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.64), hazardMat);
    chestPlate.position.set(0, 0.30, 0.04);
    torso.add(chestPlate);
    // Reinforced shoulder pauldrons
    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.42), armorMat);
    pauldronL.position.set(-0.56, 0.54, 0);
    const pauldronR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.42), armorMat);
    pauldronR.position.set(0.56, 0.54, 0);
    torso.add(pauldronL, pauldronR);
    // Pressurized containment reactor canister on back
    const pack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.62, 10), coreMat);
    pack.position.set(0, 0.30, -0.36);
    torso.add(pack);
    model.add(torso);

    // Armored Containment Helmet / Head
    const head = new THREE.Group();
    head.name = 'Head';
    head.position.set(0, 0.72, 0.06);
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), armorMat);
    helmet.position.y = 0.20;
    helmet.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.08), visorMat);
    visor.position.set(0, 0.22, 0.20);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.14, 10), hazardMat);
    collar.position.y = 0.02;
    head.add(helmet, visor, collar);
    torso.add(head);

    // Heavy Armored Arms & Gauntlets
    const makeArm = (name: string, x: number) => {
      const arm = new THREE.Group();
      arm.name = name;
      arm.position.set(x, 0.50, 0);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.46, 0.26), skinMat);
      upper.position.y = -0.20;
      const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.32), armorMat);
      gauntlet.position.y = -0.58;
      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.34), coreMat);
      knuckle.position.y = -0.78;
      arm.add(upper, gauntlet, knuckle);
      torso.add(arm);
    };
    makeArm('LeftArm', -0.58);
    makeArm('RightArm', 0.58);

    // Heavy Armored Legs
    const makeLeg = (name: string, x: number) => {
      const leg = new THREE.Group();
      leg.name = name;
      leg.position.set(x, 1.05, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.54, 0.32), armorMat);
      thigh.position.y = -0.26;
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.54, 0.36), hazardMat);
      shin.position.y = -0.78;
      leg.add(thigh, shin);
      model.add(leg);
    };
    makeLeg('LeftLeg', -0.24);
    makeLeg('RightLeg', 0.24);

    const tagRecursive = (obj: THREE.Object3D, isHead: boolean) => {
      const headFlag = isHead || obj.name === 'Head';
      obj.userData.zombieId = id;
      obj.userData.isHead = headFlag;
      for (const child of obj.children) tagRecursive(child, headFlag);
    };
    tagRecursive(model, false);
    return model;
  }

  public spawnHeavySubjectAt(
    x: number,
    zPos: number,
    yaw: number,
    round: number,
    questTag?: string
  ): Zombie {
    const root = new THREE.Group();
    const id = this.nextId++;
    const model = this.createHeavySubjectModel(id);
    root.add(model);
    root.position.set(x, 0, zPos);
    root.rotation.y = yaw;
    this.scene.add(root);

    const torso = model.getObjectByName('Torso') || null;
    const torsoBaseY = torso ? torso.position.y : 1.25;
    const head = model.getObjectByName('Head') || null;

    const glowLight = new THREE.PointLight(0xff5518, 4.5, 7.5, 1.7);
    glowLight.position.set(0, 1.85, 0.15);
    root.add(glowLight);

    // Properly scaled Head / Body / Legs hitboxes for accurate headshots & penetration
    const headHitbox = new THREE.Mesh(this.heavyHeadHitboxGeo, this.hitboxMat);
    headHitbox.name = 'HeadHitbox';
    headHitbox.userData = { zombieId: id, isHead: true, hitZone: 'head' };
    if (head) {
      headHitbox.position.set(0, 0.22, 0.04);
      head.add(headHitbox);
    } else {
      headHitbox.position.set(0, 2.18, 0.06);
      root.add(headHitbox);
    }

    const bodyHitbox = new THREE.Mesh(this.heavyBodyHitboxGeo, this.hitboxMat);
    bodyHitbox.name = 'BodyHitbox';
    bodyHitbox.userData = { zombieId: id, isHead: false, hitZone: 'body' };
    if (torso) {
      bodyHitbox.position.set(0, 0.24, 0);
      torso.add(bodyHitbox);
    } else {
      bodyHitbox.position.set(0, 1.48, 0);
      root.add(bodyHitbox);
    }

    const legsHitbox = new THREE.Mesh(this.heavyLegsHitboxGeo, this.hitboxMat);
    legsHitbox.name = 'LegsHitbox';
    legsHitbox.userData = { zombieId: id, isHead: false, hitZone: 'body' };
    legsHitbox.position.set(0, 0.52, 0);
    root.add(legsHitbox);

    const maxHp = this.getHeavySubjectHealth(round);
    const z: Zombie = {
      id,
      type: 'heavy_subject',
      questTag,
      movementType: 'normal',
      isCrawler: false,
      aiState: this.playerIsDowned ? 'WANDER' : 'CHASE',
      entryPhase: 'in_map',
      root,
      torso,
      torsoBaseY,
      head,
      leftArm: model.getObjectByName('LeftArm') || null,
      rightArm: model.getObjectByName('RightArm') || null,
      leftLeg: model.getObjectByName('LeftLeg') || null,
      rightLeg: model.getObjectByName('RightLeg') || null,
      frontLeftLeg: null,
      frontRightLeg: null,
      backLeftLeg: null,
      backRightLeg: null,
      tail: null,
      houndLight: glowLight,
      flameParticles: [],
      lungeTimer: 0,
      lungeDuration: 0.45,
      lungeHitApplied: false,
      lungeDirX: Math.sin(yaw),
      lungeDirZ: Math.cos(yaw),
      chargeTimer: 0,
      chargeCooldown: 3.5,
      slamWindupTimer: 0,
      flankFlipTimer: 0,
      attackDamage: 55,
      headHitbox,
      bodyHitbox,
      legsHitbox,
      hp: maxHp,
      maxHp,
      knifeHitsTaken: 0,
      nonMeleeDamageTaken: 0,
      speed: this.getHeavySubjectSpeed(round),
      window: null,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0.6,
      attackAnim: 0,
      breakTimer: 0,
      staggerTimer: 0,
      meleeFlinchTimer: 0,
      meleeFlinchSide: 1,
      groanTimer: 1.8 + Math.random() * 2.5,
      deathTimer: 0,
      climbProgress: 1,
      yaw,
      flankSign: id % 2 === 0 ? 1 : -1,
      stuckTimer: 0,
      lastCheckX: x,
      lastCheckZ: zPos,
      unstuckTimer: 0,
      unstuckDirX: 0,
      unstuckDirZ: 0,
      wanderPath: [],
      wanderWaypointIdx: 0,
      wanderDest: null,
      wanderRetargetTimer: 0,
      chillTimer: 0,
      chillStrength: 0,
      isFrozen: false,
      chillAura: null,
      freezeShell: null,
    };

    if (this.debugHitboxes) {
      z.headHitbox.material = this.debugHeadMat;
      z.bodyHitbox.material = this.debugBodyMat;
      if (z.legsHitbox) z.legsHitbox.material = this.debugBodyMat;
    }

    root.updateMatrixWorld(true);
    this.zombies.push(z);
    return z;
  }

  // =========================================================================
  // SPECIAL ENEMY 2: EXPERIMENTAL STALKER
  // Fast, agile bio-mutant pursuer with weaving flanks & predator lunge slash
  // =========================================================================
  public getStalkerHealth(round: number): number {
    return Math.round(this.getRoundHealth(round) * 1.35 + 80);
  }

  public getStalkerSpeed(round: number): number {
    return Math.min(5.45, 4.35 + Math.max(0, round - 1) * 0.14);
  }

  private createStalkerModel(id: number): THREE.Group {
    const model = new THREE.Group();
    const fleshMat = new THREE.MeshStandardMaterial({ color: 0x221b2b, roughness: 0.62, metalness: 0.25 });
    const spineMat = new THREE.MeshStandardMaterial({
      color: 0x9b4dff,
      emissive: 0x7b22ee,
      emissiveIntensity: 2.2,
      roughness: 0.22,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x44f8ff,
      emissive: 0x22e8ff,
      emissiveIntensity: 4.5,
    });
    const clawMat = new THREE.MeshStandardMaterial({ color: 0xc2b8d6, roughness: 0.3, metalness: 0.7 });

    const torso = new THREE.Group();
    torso.name = 'Torso';
    torso.position.set(0, 0.94, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.64, 0.26), fleshMat);
    body.position.y = 0.24;
    body.castShadow = true;
    torso.add(body);
    // Bioluminescent dorsal spines
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.20, 5), spineMat);
      sp.position.set(0, 0.12 + i * 0.18, -0.18);
      sp.rotation.x = -0.85;
      torso.add(sp);
    }
    model.add(torso);

    const head = new THREE.Group();
    head.name = 'Head';
    head.position.set(0, 0.60, 0.08);
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.30), fleshMat);
    skull.position.y = 0.14;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), eyeMat);
    eyeL.position.set(-0.065, 0.17, 0.15);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), eyeMat);
    eyeR.position.set(0.065, 0.17, 0.15);
    head.add(skull, eyeL, eyeR);
    torso.add(head);

    const makeArm = (name: string, x: number) => {
      const arm = new THREE.Group();
      arm.name = name;
      arm.position.set(x, 0.48, 0.04);
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.68, 0.11), fleshMat);
      limb.position.y = -0.32;
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.28, 4), clawMat);
      claw.position.set(0, -0.74, 0.04);
      claw.rotation.x = Math.PI + 0.25;
      arm.add(limb, claw);
      torso.add(arm);
    };
    makeArm('LeftArm', -0.26);
    makeArm('RightArm', 0.26);

    const makeLeg = (name: string, x: number) => {
      const leg = new THREE.Group();
      leg.name = name;
      leg.position.set(x, 0.88, 0);
      const limb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.88, 0.14), fleshMat);
      limb.position.y = -0.44;
      leg.add(limb);
      model.add(leg);
    };
    makeLeg('LeftLeg', -0.14);
    makeLeg('RightLeg', 0.14);

    const tagRecursive = (obj: THREE.Object3D, isHead: boolean) => {
      const headFlag = isHead || obj.name === 'Head';
      obj.userData.zombieId = id;
      obj.userData.isHead = headFlag;
      for (const child of obj.children) tagRecursive(child, headFlag);
    };
    tagRecursive(model, false);
    return model;
  }

  public spawnStalkerAt(
    x: number,
    zPos: number,
    yaw: number,
    round: number,
    questTag?: string
  ): Zombie {
    const root = new THREE.Group();
    const id = this.nextId++;
    const model = this.createStalkerModel(id);
    root.add(model);
    root.position.set(x, 0, zPos);
    root.rotation.y = yaw;
    this.scene.add(root);

    const torso = model.getObjectByName('Torso') || null;
    const torsoBaseY = torso ? torso.position.y : 0.94;
    const head = model.getObjectByName('Head') || null;

    const stalkerLight = new THREE.PointLight(0x8838ff, 3.0, 5.5, 1.8);
    stalkerLight.position.set(0, 1.35, 0.1);
    root.add(stalkerLight);

    const headHitbox = new THREE.Mesh(this.stalkerHeadHitboxGeo, this.hitboxMat);
    headHitbox.name = 'HeadHitbox';
    headHitbox.userData = { zombieId: id, isHead: true, hitZone: 'head' };
    if (head) {
      headHitbox.position.set(0, 0.15, 0.04);
      head.add(headHitbox);
    } else {
      headHitbox.position.set(0, 1.65, 0.08);
      root.add(headHitbox);
    }

    const bodyHitbox = new THREE.Mesh(this.stalkerBodyHitboxGeo, this.hitboxMat);
    bodyHitbox.name = 'BodyHitbox';
    bodyHitbox.userData = { zombieId: id, isHead: false, hitZone: 'body' };
    if (torso) {
      bodyHitbox.position.set(0, 0.24, 0);
      torso.add(bodyHitbox);
    } else {
      bodyHitbox.position.set(0, 1.15, 0);
      root.add(bodyHitbox);
    }

    const legsHitbox = new THREE.Mesh(this.stalkerLegsHitboxGeo, this.hitboxMat);
    legsHitbox.name = 'LegsHitbox';
    legsHitbox.userData = { zombieId: id, isHead: false, hitZone: 'body' };
    legsHitbox.position.set(0, 0.42, 0);
    root.add(legsHitbox);

    const maxHp = this.getStalkerHealth(round);
    const z: Zombie = {
      id,
      type: 'stalker',
      questTag,
      movementType: 'sprinter',
      isCrawler: false,
      aiState: this.playerIsDowned ? 'WANDER' : 'CHASE',
      entryPhase: 'in_map',
      root,
      torso,
      torsoBaseY,
      head,
      leftArm: model.getObjectByName('LeftArm') || null,
      rightArm: model.getObjectByName('RightArm') || null,
      leftLeg: model.getObjectByName('LeftLeg') || null,
      rightLeg: model.getObjectByName('RightLeg') || null,
      frontLeftLeg: null,
      frontRightLeg: null,
      backLeftLeg: null,
      backRightLeg: null,
      tail: null,
      houndLight: stalkerLight,
      flameParticles: [],
      lungeTimer: 0,
      lungeDuration: 0.36,
      lungeHitApplied: false,
      lungeDirX: Math.sin(yaw),
      lungeDirZ: Math.cos(yaw),
      chargeTimer: 0,
      chargeCooldown: 0,
      slamWindupTimer: 0,
      flankFlipTimer: 1.2 + Math.random() * 1.4,
      attackDamage: 32,
      headHitbox,
      bodyHitbox,
      legsHitbox,
      hp: maxHp,
      maxHp,
      knifeHitsTaken: 0,
      nonMeleeDamageTaken: 0,
      speed: this.getStalkerSpeed(round),
      window: null,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0.4,
      attackAnim: 0,
      breakTimer: 0,
      staggerTimer: 0,
      meleeFlinchTimer: 0,
      meleeFlinchSide: 1,
      groanTimer: 1.6 + Math.random() * 2.5,
      deathTimer: 0,
      climbProgress: 1,
      yaw,
      flankSign: id % 2 === 0 ? 1 : -1,
      stuckTimer: 0,
      lastCheckX: x,
      lastCheckZ: zPos,
      unstuckTimer: 0,
      unstuckDirX: 0,
      unstuckDirZ: 0,
      wanderPath: [],
      wanderWaypointIdx: 0,
      wanderDest: null,
      wanderRetargetTimer: 0,
      chillTimer: 0,
      chillStrength: 0,
      isFrozen: false,
      chillAura: null,
      freezeShell: null,
    };

    if (this.debugHitboxes) {
      z.headHitbox.material = this.debugHeadMat;
      z.bodyHitbox.material = this.debugBodyMat;
      if (z.legsHitbox) z.legsHitbox.material = this.debugBodyMat;
    }

    root.updateMatrixWorld(true);
    this.zombies.push(z);
    return z;
  }

  /**
   * Transforms a living non-crawler zombie into a ground-level crawler by disabling its legs,
   * lowering its upper body onto the floor, and switching to slow crawling movement.
   * Never kills the zombie, never transforms Ember Hounds, and never re-transforms crawlers.
   */
  public transformToCrawler(z: Zombie): boolean {
    if (z.type !== 'standard' || z.isCrawler || z.aiState === 'DEAD' || z.hp <= 0) {
      return false;
    }

    z.isCrawler = true;
    z.movementType = 'crawler';
    z.speed = this.getSpeedForMovementType('crawler', 1);

    // Physically detach legs & legs hitbox from scene graph so bullets/melee never hit phantom leg hitboxes
    if (z.leftLeg) {
      z.leftLeg.visible = false;
      if (z.leftLeg.parent) z.leftLeg.parent.remove(z.leftLeg);
      z.leftLeg = null;
    }
    if (z.rightLeg) {
      z.rightLeg.visible = false;
      if (z.rightLeg.parent) z.rightLeg.parent.remove(z.rightLeg);
      z.rightLeg = null;
    }
    if (z.legsHitbox) {
      z.legsHitbox.visible = false;
      if (z.legsHitbox.parent) z.legsHitbox.parent.remove(z.legsHitbox);
      z.legsHitbox = null;
    }

    z.torsoBaseY = 0.24;
    if (z.torso) {
      z.torso.position.y = z.torsoBaseY;
      z.torso.rotation.x = 1.24;
    }
    if (z.head) {
      z.head.rotation.x = -0.82;
    }
    z.root.updateMatrixWorld(true);
    return true;
  }

  /**
   * Returns dedicated Head, Body, and Legs hitbox meshes for all living zombies.
   * Ensures exact trajectory-based headshot vs. body-shot separation with fast raycasting.
   */
  public getRaycastTargets(): THREE.Object3D[] {
    const targets: THREE.Object3D[] = [];
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD') continue;
      z.root.updateMatrixWorld(true);
      targets.push(z.headHitbox, z.bodyHitbox);
      if (z.legsHitbox) targets.push(z.legsHitbox);
    }
    return targets;
  }

  public getAliveCount(): number {
    let count = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      if (this.zombies[i].aiState !== 'DEAD') count++;
    }
    return count;
  }

  public findNearbyLivingZombies(
    excludeIds: Set<number>,
    x: number,
    zPos: number,
    radius: number,
    maxCount: number
  ): Zombie[] {
    const radiusSq = radius * radius;
    const candidates: Array<{ z: Zombie; dSq: number }> = [];
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD' || excludeIds.has(z.id)) continue;
      const dx = z.root.position.x - x;
      const dz = z.root.position.z - zPos;
      const dSq = dx * dx + dz * dz;
      if (dSq <= radiusSq) {
        candidates.push({ z, dSq });
      }
    }
    candidates.sort((a, b) => a.dSq - b.dSq);
    return candidates.slice(0, maxCount).map((c) => c.z);
  }

  private getReachableDropPos(z: Zombie): { canDrop: boolean; pos: THREE.Vector3 } {
    if (z.type !== 'standard') {
      return { canDrop: false, pos: z.root.position.clone() };
    }
    if (z.entryPhase === 'in_map') {
      return { canDrop: true, pos: z.root.position.clone() };
    }
    if (z.entryPhase === 'climbing_in' && z.window) {
      // Shift drop slightly inside the room so player can always walk into it
      return {
        canDrop: true,
        pos: new THREE.Vector3(
          z.window.x + z.window.inwardX * 1.15,
          0,
          z.window.z + z.window.inwardZ * 1.15
        ),
      };
    }
    return { canDrop: false, pos: z.root.position.clone() };
  }

  public setDebugHitboxesVisible(visible: boolean): void {
    this.debugHitboxes = visible;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      z.headHitbox.material = visible ? this.debugHeadMat : this.hitboxMat;
      z.bodyHitbox.material = visible ? this.debugBodyMat : this.hitboxMat;
      if (z.legsHitbox) {
        z.legsHitbox.material = visible ? this.debugBodyMat : this.hitboxMat;
      }
    }
  }

  public setZombieHealth(zombieId: number, hp: number): boolean {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.aiState === 'DEAD') return false;
    const clamped = Math.max(1, Math.round(hp));
    z.hp = clamped;
    z.maxHp = Math.max(clamped, z.maxHp);
    return true;
  }

  public applyChill(zombieId: number, duration: number, slowFactor: number, freezeSolid = false): boolean {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.aiState === 'DEAD') return false;
    z.chillTimer = Math.max(z.chillTimer, duration);
    const maxSlow = freezeSolid ? 0.96 : 0.78;
    z.chillStrength = Math.max(z.chillStrength, Math.min(maxSlow, slowFactor));
    if (freezeSolid || z.chillStrength >= 0.88) {
      z.isFrozen = true;
      if (!z.freezeShell) {
        const shell = new THREE.Mesh(this.freezeShellGeo, this.freezeShellMat);
        shell.position.y = z.isCrawler ? 0.36 : z.type === 'ember_hound' ? 0.48 : 0.92;
        if (z.isCrawler || z.type === 'ember_hound') {
          shell.scale.set(1.05, 0.55, 1.15);
        } else {
          shell.scale.set(0.95, 1.48, 0.95);
        }
        z.root.add(shell);
        z.freezeShell = shell;
      }
      z.freezeShell.visible = true;
    }
    if (!z.chillAura) {
      const aura = new THREE.Mesh(this.chillAuraGeo, this.chillAuraMat);
      aura.position.y = z.isCrawler ? 0.35 : z.type === 'ember_hound' ? 0.45 : 0.78;
      if (z.isCrawler || z.type === 'ember_hound') {
        aura.scale.set(1.0, 0.48, 1.0);
      }
      z.root.add(aura);
      z.chillAura = aura;
    }
    z.chillAura.visible = true;
    return true;
  }

  public pullZombiesToward(
    cx: number,
    cz: number,
    radius: number,
    pullSpeed: number,
    dt: number,
    colliders: AABB[],
    openDoors: Set<string>
  ): number {
    const radiusSq = radius * radius;
    let pulledCount = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD' || z.entryPhase !== 'in_map') continue;
      const dx = cx - z.root.position.x;
      const dz = cz - z.root.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > radiusSq) continue;
      pulledCount++;
      const dist = Math.sqrt(dSq);
      if (dist > 0.35) {
        const pullMult = 1.0 - (dist / radius) * 0.45;
        const step = Math.min(dist - 0.30, pullSpeed * pullMult * dt);
        const nx = z.root.position.x + (dx / dist) * step;
        const nz = z.root.position.z + (dz / dist) * step;
        const [rx, rz] = resolveCircleColliders(nx, nz, ZOMBIE_RADIUS, colliders, openDoors);
        z.root.position.x = rx;
        z.root.position.z = rz;
        // Keep navigation tracking clean so surviving zombies resume pathfinding cleanly after singularity collapse
        z.lastCheckX = rx;
        z.lastCheckZ = rz;
        z.stuckTimer = 0;
        z.wanderPath = [];
      }
      z.staggerTimer = Math.max(z.staggerTimer, 0.16);
      z.yaw += dt * 3.8;
    }
    return pulledCount;
  }

  public applyDamage(
    zombieId: number,
    damage: number,
    isHead: boolean,
    staggerOverride?: number,
    instaKill = false
  ): { hit: boolean; killed: boolean; headshot: boolean; wasChilled: boolean; pos: THREE.Vector3; canDrop: boolean; dropPos: THREE.Vector3; enemyType: ZombieType } {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.aiState === 'DEAD') {
      return { hit: false, killed: false, headshot: false, wasChilled: false, pos: new THREE.Vector3(), canDrop: false, dropPos: new THREE.Vector3(), enemyType: 'standard' };
    }
    const wasChilled = z.chillTimer > 0;
    const instaEligible = z.type === 'standard' || z.type === 'ember_hound' || z.type === 'stalker';
    const appliedDamage =
      instaKill && instaEligible
        ? Math.max(damage, z.hp)
        : instaKill && z.type === 'heavy_subject'
        ? Math.round(damage * 2.5)
        : damage;
    z.nonMeleeDamageTaken += appliedDamage;
    z.hp -= appliedDamage;
    const staggerDur = staggerOverride ?? (isHead ? 0.28 : 0.14);
    const staggerScale = z.type === 'heavy_subject' ? 0.28 : z.type === 'ember_hound' ? 0.65 : z.type === 'stalker' ? 0.72 : 1.0;
    z.staggerTimer = Math.max(z.staggerTimer, staggerDur * staggerScale);

    if (z.hp <= 0) {
      z.hp = 0;
      z.aiState = 'DEAD';
      z.deathTimer = z.type === 'ember_hound' ? 0.95 : z.type === 'heavy_subject' ? 1.45 : 1.15;
      z.isFrozen = false;
      if (z.chillAura) z.chillAura.visible = false;
      if (z.freezeShell) z.freezeShell.visible = false;
      if (z.type === 'ember_hound') {
        this.sound.playHoundDeath();
      } else if (z.type === 'heavy_subject') {
        this.sound.playHeavyDeath();
      } else if (z.type === 'stalker') {
        this.sound.playStalkerDeath();
      } else {
        this.sound.playZombieDeath();
      }
      const dropInfo = this.getReachableDropPos(z);
      return {
        hit: true,
        killed: true,
        headshot: isHead,
        wasChilled,
        pos: z.root.position.clone(),
        canDrop: dropInfo.canDrop,
        dropPos: dropInfo.pos,
        enemyType: z.type,
      };
    }
    return { hit: true, killed: false, headshot: isHead, wasChilled, pos: z.root.position.clone(), canDrop: false, dropPos: z.root.position.clone(), enemyType: z.type };
  }

  /**
   * Applies radial explosive damage (e.g., from frag grenades) to all living enemies in range.
   */
  public applyExplosiveDamage(
    blastX: number,
    blastZ: number,
    radius: number,
    maxDamage: number,
    crawlerChanceOverride?: number,
    instaKill = false
  ): Array<ExplosiveHitResult & { canDrop: boolean; dropPos: THREE.Vector3; enemyType: ZombieType }> {
    const results: Array<ExplosiveHitResult & { canDrop: boolean; dropPos: THREE.Vector3; enemyType: ZombieType }> = [];
    const radiusSq = radius * radius;

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD') continue;

      const dx = z.root.position.x - blastX;
      const dz = z.root.position.z - blastZ;
      const dSq = dx * dx + dz * dz;
      if (dSq > radiusSq) continue;

      const dist = Math.sqrt(dSq);
      const falloff = Math.max(0.22, 1 - (dist / radius) * 0.80);
      const rawDmg = Math.max(1, Math.round(maxDamage * falloff));
      const instaEligible = z.type === 'standard' || z.type === 'ember_hound' || z.type === 'stalker';
      const dmg =
        instaKill && instaEligible
          ? Math.max(rawDmg, z.hp)
          : instaKill && z.type === 'heavy_subject'
          ? Math.round(rawDmg * 2.2)
          : rawDmg;

      z.nonMeleeDamageTaken += dmg;
      z.hp -= dmg;
      z.staggerTimer = Math.max(z.staggerTimer, z.type === 'heavy_subject' ? 0.14 : 0.38);

      if (z.hp <= 0) {
        z.hp = 0;
        z.aiState = 'DEAD';
        z.deathTimer = z.type === 'ember_hound' ? 0.95 : z.type === 'heavy_subject' ? 1.45 : 1.15;
        if (z.type === 'ember_hound') {
          this.sound.playHoundDeath();
        } else if (z.type === 'heavy_subject') {
          this.sound.playHeavyDeath();
        } else if (z.type === 'stalker') {
          this.sound.playStalkerDeath();
        } else {
          this.sound.playZombieDeath();
        }
        const dropInfo = this.getReachableDropPos(z);
        results.push({
          zombieId: z.id,
          damage: dmg,
          killed: true,
          becameCrawler: false,
          pos: z.root.position.clone(),
          canDrop: dropInfo.canDrop,
          dropPos: dropInfo.pos,
          enemyType: z.type,
        });
        continue;
      }

      // Zombie survived the blast: check probabilistic crawler transformation (standard zombies only)
      let becameCrawler = false;
      const minExplosiveThreshold = Math.max(35, z.maxHp * 0.20);
      if (z.type === 'standard' && !z.isCrawler && dmg >= minExplosiveThreshold) {
        const dmgRatio = Math.min(1, dmg / Math.max(1, z.maxHp));
        const prob =
          crawlerChanceOverride !== undefined
            ? crawlerChanceOverride
            : Math.min(0.85, 0.34 + dmgRatio * 0.52);
        if (Math.random() < prob) {
          becameCrawler = this.transformToCrawler(z);
        }
      }

      results.push({
        zombieId: z.id,
        damage: dmg,
        killed: false,
        becameCrawler,
        pos: z.root.position.clone(),
        canDrop: false,
        dropPos: z.root.position.clone(),
        enemyType: z.type,
      });
    }

    return results;
  }

  /**
   * Applies melee damage to a zombie or Ember Hound.
   * Preserves exact round-based knife scaling for all standard zombies (Normal, Sprinter, Crawler),
   * deals base melee damage to Ember Hounds, and triggers instant 1-hit elimination while Insta-Kill is active.
   */
  public applyMeleeDamage(
    zombieId: number,
    melee: MeleeWeaponDef,
    currentRound: number,
    knockbackDir: THREE.Vector3,
    colliders: AABB[],
    openDoors: Set<string>,
    instaKill = false
  ): { hit: boolean; killed: boolean; damage: number; hitsTaken: number; pos: THREE.Vector3; canDrop: boolean; dropPos: THREE.Vector3; enemyType: ZombieType } {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.aiState === 'DEAD') {
      return { hit: false, killed: false, damage: 0, hitsTaken: 0, pos: new THREE.Vector3(), canDrop: false, dropPos: new THREE.Vector3(), enemyType: 'standard' };
    }

    const round = Math.max(1, Math.floor(currentRound));
    let damage: number;
    const instaEligible = z.type === 'standard' || z.type === 'ember_hound';

    if (instaKill && instaEligible) {
      z.knifeHitsTaken += 1;
      damage = Math.max(z.hp, melee.baseDamage);
      z.hp = 0;
    } else if (melee.roundScaling === 'exact_round' && z.type === 'standard') {
      z.knifeHitsTaken += 1;
      damage = z.maxHp / round;
      z.hp -= damage;

      if (z.knifeHitsTaken >= round) {
        z.hp = 0;
      } else if (z.nonMeleeDamageTaken <= 0 && z.hp <= 0) {
        z.hp = Math.max(0.01, z.maxHp * (1 - z.knifeHitsTaken / round));
      }
    } else {
      z.knifeHitsTaken += 1;
      damage = melee.baseDamage;
      z.hp -= damage;
    }

    z.staggerTimer = Math.max(z.staggerTimer, 0.42);
    z.meleeFlinchTimer = 0.38;
    z.meleeFlinchSide = z.knifeHitsTaken % 2 === 0 ? -1 : 1;
    z.attackCooldown = Math.max(z.attackCooldown, 0.36);

    if (z.entryPhase === 'in_map' && melee.knockback > 0) {
      const kx = knockbackDir.x;
      const kz = knockbackDir.z;
      const kLen = Math.hypot(kx, kz);
      if (kLen > 0.001) {
        const kbDist = z.isCrawler ? melee.knockback * 0.55 : melee.knockback;
        const [rx, rz] = resolveCircleColliders(
          z.root.position.x + (kx / kLen) * kbDist,
          z.root.position.z + (kz / kLen) * kbDist,
          ZOMBIE_RADIUS,
          colliders,
          openDoors
        );
        z.root.position.x = rx;
        z.root.position.z = rz;
      }
    }

    if (z.hp <= 0) {
      z.hp = 0;
      z.aiState = 'DEAD';
      z.deathTimer = z.type === 'ember_hound' ? 0.95 : 1.15;
      if (z.type === 'ember_hound') {
        this.sound.playHoundDeath();
      } else {
        this.sound.playZombieDeath();
      }
      const dropInfo = this.getReachableDropPos(z);
      return {
        hit: true,
        killed: true,
        damage,
        hitsTaken: z.knifeHitsTaken,
        pos: z.root.position.clone(),
        canDrop: dropInfo.canDrop,
        dropPos: dropInfo.pos,
        enemyType: z.type,
      };
    }

    return {
      hit: true,
      killed: false,
      damage,
      hitsTaken: z.knifeHitsTaken,
      pos: z.root.position.clone(),
      canDrop: false,
      dropPos: z.root.position.clone(),
      enemyType: z.type,
    };
  }

  /**
   * Eliminates all currently active standard zombies and Ember Hounds on the map (triggered by the Nuke power-up).
   * Special/boss enemies are excluded so separate boss damage rules can be applied.
   */
  public nukeStandardZombies(): Array<{ id: number; pos: THREE.Vector3; enemyType: ZombieType }> {
    const eliminated: Array<{ id: number; pos: THREE.Vector3; enemyType: ZombieType }> = [];
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD' || (z.type !== 'standard' && z.type !== 'ember_hound')) continue;
      z.hp = 0;
      z.aiState = 'DEAD';
      z.deathTimer = 0.95;
      eliminated.push({ id: z.id, pos: z.root.position.clone(), enemyType: z.type });
    }
    return eliminated;
  }

  /**
   * Immediately disengages all living zombies from the downed player and switches them
   * to the independent WANDER state with random map destinations away from the player.
   */
  public onPlayerDowned(playerX: number, playerZ: number, navGrid: NavGrid): void {
    this.playerIsDowned = true;
    this.downedAvoidX = playerX;
    this.downedAvoidZ = playerZ;
    navGrid.invalidateFlowField();

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD') continue;

      z.aiState = 'WANDER';
      z.attackAnim = 0;
      z.lungeTimer = 0;
      z.wanderPath = [];
      z.wanderWaypointIdx = 0;
      z.wanderDest = null;
      z.wanderRetargetTimer = 0;

      if (z.entryPhase === 'in_map') {
        this.assignRandomWanderDestination(z, navGrid, playerX, playerZ);
      }
    }
  }

  /**
   * Immediately restores the revived player as the primary target for all living zombies,
   * cancels WANDER, recalculates the pursuit flow field, and returns each zombie to
   * CHASE or ATTACK naturally from its current position.
   */
  public onPlayerRevived(playerX: number, playerZ: number, navGrid: NavGrid): void {
    this.playerIsDowned = false;
    navGrid.invalidateFlowField();
    navGrid.updateFlowField(playerX, playerZ);

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD') continue;

      z.wanderPath = [];
      z.wanderWaypointIdx = 0;
      z.wanderDest = null;
      z.wanderRetargetTimer = 0;
      z.stuckTimer = 0;

      if (z.entryPhase === 'in_map') {
        const dist = Math.hypot(playerX - z.root.position.x, playerZ - z.root.position.z);
        const attackRange = z.type === 'ember_hound' ? 2.45 : z.isCrawler ? 1.38 : 1.48;
        z.aiState = dist <= attackRange ? 'ATTACK' : 'CHASE';
      } else {
        z.aiState = 'CHASE';
      }
    }
  }

  private assignRandomWanderDestination(
    z: Zombie,
    navGrid: NavGrid,
    avoidX: number,
    avoidZ: number
  ): void {
    const pt = navGrid.getRandomReachablePoint(
      z.root.position.x,
      z.root.position.z,
      avoidX,
      avoidZ,
      4.8
    );
    if (!pt) {
      z.wanderDest = null;
      z.wanderPath = [];
      z.wanderWaypointIdx = 0;
      z.wanderRetargetTimer = 1.5;
      return;
    }

    const path = navGrid.findPath(z.root.position.x, z.root.position.z, pt[0], pt[1]);
    z.wanderDest = { x: pt[0], z: pt[1] };
    z.wanderPath = path.length > 0 ? path : [[pt[0], pt[1]]];
    z.wanderWaypointIdx = 0;
    z.wanderRetargetTimer = 5.5 + Math.random() * 5.5;
  }

  /**
   * Resolves normal physical player-vs-zombie body collision (no invisible exclusion zone).
   */
  public resolvePlayerVsZombies(
    px: number,
    pz: number,
    dt: number,
    colliders: AABB[],
    openDoors: Set<string>
  ): [number, number] {
    const minDist = ZOMBIE_PLAYER_MIN_DIST;
    const minDistSq = minDist * minDist;
    let totalPushX = 0;
    let totalPushZ = 0;

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD' || z.entryPhase !== 'in_map') continue;
      const dx = px - z.root.position.x;
      const dz = pz - z.root.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq) {
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const overlap = minDist - d;
          totalPushX += (dx / d) * overlap;
          totalPushZ += (dz / d) * overlap;
        } else {
          const ang = z.id * 2.39996;
          totalPushX += Math.cos(ang) * minDist;
          totalPushZ += Math.sin(ang) * minDist;
        }
      }
    }

    const pushLen = Math.hypot(totalPushX, totalPushZ);
    if (pushLen > 1e-5) {
      const maxPush = Math.min(0.26, Math.max(0.06, 6.0 * dt));
      const scale = pushLen > maxPush ? maxPush / pushLen : 1;
      const nx = px + totalPushX * scale;
      const nz = pz + totalPushZ * scale;
      return resolveCircleColliders(nx, nz, PLAYER_RADIUS, colliders, openDoors);
    }

    return [px, pz];
  }

  private bucketKey(cx: number, cz: number): number {
    return ((cx + 512) << 12) | (cz + 512);
  }

  private isWindowBusyClimbing(winId: string, excludeId: number): boolean {
    for (let i = 0; i < this.zombies.length; i++) {
      const other = this.zombies[i];
      if (
        other.id !== excludeId &&
        other.aiState !== 'DEAD' &&
        other.entryPhase === 'climbing_in' &&
        other.window !== null &&
        other.window.id === winId
      ) {
        return true;
      }
    }
    return false;
  }

  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerDowned: boolean,
    playerRecoveryTimer: number,
    navGrid: NavGrid,
    colliders: AABB[],
    openDoors: Set<string>,
    onPlayerHit: (damage: number) => void,
    lureTarget: { x: number; z: number; radius: number } | null = null,
    getSurfaceHeightAt?: (x: number, z: number) => number
  ): void {
    if (this.houndGlobalHitCooldown > 0) {
      this.houndGlobalHitCooldown = Math.max(0, this.houndGlobalHitCooldown - dt);
    }

    // Synchronize state machine transitions on player downed/revived edges
    if (playerDowned && !this.playerIsDowned) {
      this.onPlayerDowned(playerX, playerZ, navGrid);
    } else if (!playerDowned && this.playerIsDowned) {
      this.onPlayerRevived(playerX, playerZ, navGrid);
    }

    if (playerDowned) {
      // Used ONLY to avoid picking new random wander goals right on top of the downed player
      this.downedAvoidX = playerX;
      this.downedAvoidZ = playerZ;
    } else if (lureTarget) {
      navGrid.updateFlowField(lureTarget.x, lureTarget.z);
    } else {
      navGrid.updateFlowField(playerX, playerZ);
    }

    const activeInMap: Zombie[] = [];

    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];

      if (z.aiState === 'DEAD') {
        z.deathTimer -= dt;
        const maxDeath = z.type === 'ember_hound' ? 0.95 : 1.15;
        const p = Math.min(1, 1 - z.deathTimer / maxDeath);
        if (z.type === 'ember_hound') {
          // Fiery hound collapse onto its side while embers fade and shrink
          z.root.rotation.z = p * (Math.PI * 0.48);
          z.root.position.y = Math.max(-0.08, -p * 0.08);
          if (z.houndLight) {
            z.houndLight.intensity = Math.max(0, 5.5 * (1 - p));
          }
          for (let f = 0; f < z.flameParticles.length; f++) {
            const fp = z.flameParticles[f];
            fp.mesh.position.y = fp.baseY + p * 0.55;
            fp.mesh.scale.setScalar(Math.max(0.01, (1 - p) * 1.3));
          }
        } else if (z.isCrawler) {
          if (z.torso) {
            z.torso.position.y = THREE.MathUtils.lerp(0.24, 0.10, p);
            z.torso.rotation.x = THREE.MathUtils.lerp(1.24, 1.54, p);
          }
          if (z.head) z.head.rotation.x = THREE.MathUtils.lerp(-0.82, -0.15, p);
        } else {
          z.root.rotation.x = -p * (Math.PI * 0.48);
          z.root.position.y = -p * 0.12;
        }
        if (z.deathTimer <= 0) {
          this.scene.remove(z.root);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      if (z.staggerTimer > 0) z.staggerTimer = Math.max(0, z.staggerTimer - dt);
      if (z.meleeFlinchTimer > 0) z.meleeFlinchTimer = Math.max(0, z.meleeFlinchTimer - dt);
      if (z.chillTimer > 0) {
        z.chillTimer = Math.max(0, z.chillTimer - dt);
        if (z.chillAura) {
          z.chillAura.rotation.y += dt * (z.isFrozen ? 0.6 : 2.4);
        }
        if (z.chillTimer <= 0) {
          if (z.isFrozen) {
            this.sound.playCryoThaw();
          }
          z.isFrozen = false;
          z.chillStrength = 0;
          if (z.chillAura) z.chillAura.visible = false;
          if (z.freezeShell) z.freezeShell.visible = false;
        }
      }
      if (this.aiPaused) {
        z.root.updateMatrixWorld(true);
        continue;
      }
      if (z.attackCooldown > 0) z.attackCooldown = Math.max(0, z.attackCooldown - dt);
      if (z.attackAnim > 0) {
        const animDecay = z.type === 'ember_hound' ? 2.8 : z.movementType === 'sprinter' ? 4.0 : 3.1;
        z.attackAnim = Math.max(0, z.attackAnim - dt * animDecay);
      }
      if (z.unstuckTimer > 0) z.unstuckTimer = Math.max(0, z.unstuckTimer - dt);

      z.groanTimer -= dt;
      if (z.groanTimer <= 0) {
        z.groanTimer =
          z.type === 'ember_hound' || z.type === 'stalker'
            ? 2.4 + Math.random() * 3.0
            : z.type === 'heavy_subject'
            ? 3.6 + Math.random() * 4.0
            : 4.5 + Math.random() * 6.5;
        const dToPlayer = Math.hypot(playerX - z.root.position.x, playerZ - z.root.position.z);
        if (dToPlayer < 18) {
          if (z.type === 'ember_hound') {
            this.sound.playHoundGrowl();
          } else if (z.type === 'heavy_subject') {
            this.sound.playHeavyGroan();
          } else if (z.type === 'stalker') {
            this.sound.playStalkerHiss();
          } else {
            this.sound.playZombieGroan();
          }
        }
      }

      const chillMult = z.chillTimer > 0 ? 1 - z.chillStrength : 1.0;
      const speedMult = (z.meleeFlinchTimer > 0 ? 0.15 : z.staggerTimer > 0 ? 0.35 : 1.0) * chillMult;

      if (z.entryPhase === 'approaching_window' && z.window) {
        const win = z.window;
        const tx = win.x - win.inwardX * 0.78;
        const tz = win.z - win.inwardZ * 0.78;
        const dx = tx - z.root.position.x;
        const dz = tz - z.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.25) {
          if (win.planks > 0) {
            z.entryPhase = 'breaking_barricade';
            z.breakTimer = 0.85;
          } else if (!this.isWindowBusyClimbing(win.id, z.id)) {
            z.entryPhase = 'climbing_in';
            z.climbProgress = 0;
          }
        } else {
          const step = Math.min(dist, z.speed * 0.88 * speedMult * dt);
          z.root.position.x += (dx / dist) * step;
          z.root.position.z += (dz / dist) * step;
          z.yaw = Math.atan2(dx, dz);
          z.walkPhase += dt * z.speed * 2.8;
        }
      } else if (z.entryPhase === 'breaking_barricade' && z.window) {
        const win = z.window;
        z.yaw = Math.atan2(win.inwardX, win.inwardZ);
        if (win.planks <= 0) {
          if (!this.isWindowBusyClimbing(win.id, z.id)) {
            z.entryPhase = 'climbing_in';
            z.climbProgress = 0;
          }
        } else {
          z.breakTimer -= dt;
          if (z.breakTimer <= 0) {
            win.planks = Math.max(0, win.planks - 1);
            if (win.plankMeshes[win.planks]) {
              win.plankMeshes[win.planks].visible = false;
            }
            this.sound.playBarricadeBreak();
            z.attackAnim = 1.0;
            z.breakTimer = 1.15;
          }
        }
      } else if (z.entryPhase === 'climbing_in' && z.window) {
        const win = z.window;
        const climbRate = z.isCrawler ? 0.65 : z.movementType === 'sprinter' ? 1.35 : 1.05;
        z.climbProgress += dt * climbRate;
        const t = Math.min(1, z.climbProgress);
        const startX = win.x - win.inwardX * 0.78;
        const startZ = win.z - win.inwardZ * 0.78;
        const endX = win.x + win.inwardX * 1.1;
        const endZ = win.z + win.inwardZ * 1.1;
        z.root.position.x = startX + (endX - startX) * t;
        z.root.position.z = startZ + (endZ - startZ) * t;
        z.root.position.y = z.isCrawler ? Math.sin(t * Math.PI) * 0.18 : Math.sin(t * Math.PI) * 0.42;
        z.yaw = Math.atan2(win.inwardX, win.inwardZ);
        if (t >= 1) {
          z.root.position.y = 0;
          const [rx, rz] = resolveCircleColliders(z.root.position.x, z.root.position.z, ZOMBIE_RADIUS, colliders, openDoors);
          z.root.position.x = rx;
          z.root.position.z = rz;
          z.entryPhase = 'in_map';
          z.lastCheckX = rx;
          z.lastCheckZ = rz;
          z.stuckTimer = 0;
          if (playerDowned) {
            z.aiState = 'WANDER';
            this.assignRandomWanderDestination(z, navGrid, this.downedAvoidX, this.downedAvoidZ);
          } else {
            z.aiState = 'CHASE';
          }
        }
      } else {
        activeInMap.push(z);
      }
    }

    // ------------------------------------------------------------
    // AI STATE MACHINE STEERING PASS (WANDER / CHASE / ATTACK)
    // ------------------------------------------------------------
    for (let i = 0; i < activeInMap.length; i++) {
      const z = activeInMap[i];
      const chillMult = z.chillTimer > 0 ? 1 - z.chillStrength : 1.0;
      const speedMult = (z.meleeFlinchTimer > 0 ? 0.15 : z.staggerTimer > 0 ? 0.35 : 1.0) * chillMult;
      const attackRange = z.type === 'ember_hound' ? 2.45 : z.isCrawler ? 1.38 : 1.48;

      // Enforce state invariant: downed player ALWAYS keeps all zombies in WANDER
      if (playerDowned && z.aiState !== 'WANDER') {
        z.aiState = 'WANDER';
        z.attackAnim = 0;
        z.lungeTimer = 0;
        this.assignRandomWanderDestination(z, navGrid, this.downedAvoidX, this.downedAvoidZ);
      }

      // === STATE: WANDER ===
      if (z.aiState === 'WANDER') {
        z.wanderRetargetTimer -= dt;
        const needNewDest =
          !z.wanderDest ||
          z.wanderWaypointIdx >= z.wanderPath.length ||
          z.wanderRetargetTimer <= 0;

        if (needNewDest) {
          this.assignRandomWanderDestination(z, navGrid, this.downedAvoidX, this.downedAvoidZ);
        }

        let dirX = 0;
        let dirZ = 0;

        if (z.wanderPath.length > 0 && z.wanderWaypointIdx < z.wanderPath.length) {
          let wp = z.wanderPath[z.wanderWaypointIdx];
          let wx = wp[0] - z.root.position.x;
          let wz = wp[1] - z.root.position.z;
          let wDist = Math.hypot(wx, wz);

          // Advance through reached waypoints
          while (wDist < 0.65 && z.wanderWaypointIdx < z.wanderPath.length - 1) {
            z.wanderWaypointIdx += 1;
            wp = z.wanderPath[z.wanderWaypointIdx];
            wx = wp[0] - z.root.position.x;
            wz = wp[1] - z.root.position.z;
            wDist = Math.hypot(wx, wz);
          }

          if (wDist < 0.65 && z.wanderWaypointIdx >= z.wanderPath.length - 1) {
            // Reached final wander destination -> immediately pick another random spot
            this.assignRandomWanderDestination(z, navGrid, this.downedAvoidX, this.downedAvoidZ);
          } else if (wDist > 0.01) {
            dirX = wx / wDist;
            dirZ = wz / wDist;
          }
        }

        // Crowd separation while wandering
        let sepX = 0;
        let sepZ = 0;
        for (let j = 0; j < activeInMap.length; j++) {
          if (i === j) continue;
          const other = activeInMap[j];
          const ox = z.root.position.x - other.root.position.x;
          const oz = z.root.position.z - other.root.position.z;
          const dSq = ox * ox + oz * oz;
          if (dSq > 1e-5 && dSq < 2.1) {
            const d = Math.sqrt(dSq);
            const strength = (1.45 - d) / 1.45;
            sepX += (ox / d) * strength * 1.35;
            sepZ += (oz / d) * strength * 1.35;
          }
        }

        // Unstuck detection while wandering -> pick a fresh destination if blocked
        z.stuckTimer += dt;
        if (z.stuckTimer >= 0.9) {
          const moved = Math.hypot(z.root.position.x - z.lastCheckX, z.root.position.z - z.lastCheckZ);
          if (moved < 0.16 && z.staggerTimer <= 0) {
            this.assignRandomWanderDestination(z, navGrid, this.downedAvoidX, this.downedAvoidZ);
          }
          z.lastCheckX = z.root.position.x;
          z.lastCheckZ = z.root.position.z;
          z.stuckTimer = 0;
        }

        let moveX = dirX + sepX * 0.5;
        let moveZ = dirZ + sepZ * 0.5;
        const mLen = Math.hypot(moveX, moveZ);
        if (mLen > 0.01) {
          moveX /= mLen;
          moveZ /= mLen;
          const wanderSpeedFactor = z.movementType === 'sprinter' ? 0.82 : 1.0;
          const moveSpeed = z.speed * wanderSpeedFactor * speedMult;
          const nextX = z.root.position.x + moveX * moveSpeed * dt;
          const nextZ = z.root.position.z + moveZ * moveSpeed * dt;
          const [rx, rz] = resolveCircleColliders(nextX, nextZ, ZOMBIE_RADIUS, colliders, openDoors);
          if (getSurfaceHeightAt) {
            const curH = getSurfaceHeightAt(z.root.position.x, z.root.position.z);
            const nextH = getSurfaceHeightAt(rx, rz);
            if (nextH <= curH + 0.68) {
              z.root.position.x = rx;
              z.root.position.z = rz;
            } else {
              if (getSurfaceHeightAt(rx, z.root.position.z) <= curH + 0.68) z.root.position.x = rx;
              if (getSurfaceHeightAt(z.root.position.x, rz) <= curH + 0.68) z.root.position.z = rz;
            }
          } else {
            z.root.position.x = rx;
            z.root.position.z = rz;
          }

          const targetYaw = Math.atan2(moveX, moveZ);
          let diff = targetYaw - z.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          z.yaw += diff * Math.min(1, dt * 7);

          const phaseScale = z.isCrawler ? 4.2 : z.movementType === 'sprinter' ? 3.4 : 2.8;
          z.walkPhase += dt * moveSpeed * phaseScale;
        }
        continue;
      }

      // Check if attracted to an active Pulse Lure special grenade
      // Update special enemy cooldown timers
      if (z.chargeCooldown > 0) z.chargeCooldown = Math.max(0, z.chargeCooldown - dt);
      if (z.chargeTimer > 0) z.chargeTimer = Math.max(0, z.chargeTimer - dt);
      if (z.flankFlipTimer > 0) {
        z.flankFlipTimer -= dt;
        if (z.flankFlipTimer <= 0 && z.type === 'stalker') {
          z.flankSign = -z.flankSign;
          z.flankFlipTimer = 1.0 + Math.random() * 1.1;
        }
      }

      const lured =
        lureTarget !== null &&
        Math.hypot(lureTarget.x - z.root.position.x, lureTarget.z - z.root.position.z) <= lureTarget.radius;

      const targetX = lured && lureTarget ? lureTarget.x : playerX;
      const targetZ = lured && lureTarget ? lureTarget.z : playerZ;
      const dxP = targetX - z.root.position.x;
      const dzP = targetZ - z.root.position.z;
      const distToTarget = Math.hypot(dxP, dzP);
      const effectiveAttackRange =
        z.type === 'heavy_subject'
          ? 2.25
          : z.type === 'stalker'
          ? 2.85
          : attackRange;

      // State transitions between CHASE and ATTACK (never attack the player while lured)
      if (!lured) {
        if (z.aiState === 'CHASE' && distToTarget <= effectiveAttackRange) {
          z.aiState = 'ATTACK';
        } else if (z.aiState === 'ATTACK' && z.lungeTimer <= 0 && z.slamWindupTimer <= 0 && distToTarget > effectiveAttackRange + 0.35) {
          z.aiState = 'CHASE';
        }
      } else {
        z.aiState = 'CHASE';
        z.lungeTimer = 0;
        z.slamWindupTimer = 0;
      }

      // === STATE: ATTACK ===
      if (z.aiState === 'ATTACK') {
        const targetYaw = Math.atan2(dxP, dzP);
        let diff = targetYaw - z.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        z.yaw += diff * Math.min(1, dt * (z.type === 'ember_hound' || z.type === 'stalker' ? 14 : 10));

        if (z.type === 'heavy_subject') {
          // HEAVY CONTAINMENT SUBJECT: Telegraphed Seismic Ground Slam
          if (z.slamWindupTimer > 0) {
            z.slamWindupTimer = Math.max(0, z.slamWindupTimer - dt);
            z.attackAnim = 0.55 + (1 - z.slamWindupTimer / 0.52) * 0.45;
            if (z.slamWindupTimer <= 0) {
              z.attackCooldown = 1.85;
              z.attackAnim = 1.0;
              this.sound.playHeavySlam();
              this.onHeavySlam?.(z.root.position.x, z.root.position.z, 2.75);
              const curDist = Math.hypot(playerX - z.root.position.x, playerZ - z.root.position.z);
              if (curDist <= 2.75 && !playerDowned && playerRecoveryTimer <= 0) {
                onPlayerHit(z.attackDamage);
              }
            }
          } else if (z.attackCooldown <= 0 && playerRecoveryTimer <= 0) {
            z.slamWindupTimer = 0.52;
            z.attackAnim = 0.55;
            this.sound.playHeavyGroan();
          }
        } else if (z.type === 'stalker') {
          // EXPERIMENTAL STALKER: Fast Predator Lunge Slash
          if (z.lungeTimer > 0) {
            z.lungeTimer = Math.max(0, z.lungeTimer - dt);
            const lungeP = 1 - z.lungeTimer / Math.max(0.01, z.lungeDuration);
            if (lungeP < 0.72) {
              const leapSpeed = 7.4 * (1 - lungeP * 0.5);
              const nextX = z.root.position.x + z.lungeDirX * leapSpeed * dt;
              const nextZ = z.root.position.z + z.lungeDirZ * leapSpeed * dt;
              const [rx, rz] = resolveCircleColliders(nextX, nextZ, ZOMBIE_RADIUS, colliders, openDoors);
              z.root.position.x = rx;
              z.root.position.z = rz;
            }
            if (!z.lungeHitApplied && lungeP >= 0.28 && lungeP <= 0.80) {
              const curDist = Math.hypot(playerX - z.root.position.x, playerZ - z.root.position.z);
              if (curDist <= 1.95 && !playerDowned && playerRecoveryTimer <= 0) {
                z.lungeHitApplied = true;
                onPlayerHit(z.attackDamage);
              }
            }
          } else if (z.attackCooldown <= 0 && playerRecoveryTimer <= 0 && distToTarget <= effectiveAttackRange + 0.15) {
            const len = Math.max(0.001, distToTarget);
            z.lungeDirX = dxP / len;
            z.lungeDirZ = dzP / len;
            z.lungeDuration = 0.36;
            z.lungeTimer = z.lungeDuration;
            z.lungeHitApplied = false;
            z.attackCooldown = 1.05;
            z.attackAnim = 1.0;
            this.sound.playStalkerLunge();
          }
        } else if (z.type === 'ember_hound') {
          // EMBER HOUND LUNGING ATTACK
          if (z.lungeTimer > 0) {
            z.lungeTimer = Math.max(0, z.lungeTimer - dt);
            const lungeP = 1 - z.lungeTimer / Math.max(0.01, z.lungeDuration);
            if (lungeP < 0.72) {
              const leapSpeed = 6.2 * (1 - lungeP * 0.55);
              const nextX = z.root.position.x + z.lungeDirX * leapSpeed * dt;
              const nextZ = z.root.position.z + z.lungeDirZ * leapSpeed * dt;
              const [rx, rz] = resolveCircleColliders(nextX, nextZ, ZOMBIE_RADIUS, colliders, openDoors);
              z.root.position.x = rx;
              z.root.position.z = rz;
            }
            if (!z.lungeHitApplied && lungeP >= 0.30 && lungeP <= 0.78) {
              const curDist = Math.hypot(playerX - z.root.position.x, playerZ - z.root.position.z);
              if (curDist <= 1.95 && !playerDowned && playerRecoveryTimer <= 0 && this.houndGlobalHitCooldown <= 0) {
                z.lungeHitApplied = true;
                this.houndGlobalHitCooldown = 0.42;
                onPlayerHit(z.attackDamage);
              }
            }
          } else if (z.attackCooldown <= 0 && playerRecoveryTimer <= 0 && distToTarget <= attackRange + 0.15) {
            const len = Math.max(0.001, distToTarget);
            z.lungeDirX = dxP / len;
            z.lungeDirZ = dzP / len;
            z.lungeDuration = 0.42;
            z.lungeTimer = z.lungeDuration;
            z.lungeHitApplied = false;
            z.attackCooldown = 1.38;
            z.attackAnim = 1.0;
            this.sound.playHoundLunge();
          } else if (distToTarget > 1.55) {
            const step = Math.min(distToTarget - 1.35, z.speed * 0.45 * speedMult * dt);
            if (step > 0) {
              const len = Math.max(0.001, distToTarget);
              const [rx, rz] = resolveCircleColliders(
                z.root.position.x + (dxP / len) * step,
                z.root.position.z + (dzP / len) * step,
                ZOMBIE_RADIUS,
                colliders,
                openDoors
              );
              z.root.position.x = rx;
              z.root.position.z = rz;
              z.walkPhase += dt * z.speed * 1.8;
            }
          }
        } else if (z.attackCooldown <= 0 && playerRecoveryTimer <= 0) {
          z.attackCooldown = z.isCrawler ? 1.25 : z.movementType === 'sprinter' ? 0.90 : 1.10;
          z.attackAnim = 1.0;
          this.sound.playZombieAttack();
          onPlayerHit(z.isCrawler ? 25 : 35);
        }

        // Slight tangential spread even while attacking so multiple zombies surround naturally
        let spreadX = 0;
        let spreadZ = 0;
        for (let j = 0; j < activeInMap.length; j++) {
          if (i === j) continue;
          const other = activeInMap[j];
          const ox = z.root.position.x - other.root.position.x;
          const oz = z.root.position.z - other.root.position.z;
          const dSq = ox * ox + oz * oz;
          if (dSq > 1e-5 && dSq < 1.15) {
            const d = Math.sqrt(dSq);
            const push = (1.08 - d) * 0.9;
            spreadX += (ox / d) * push;
            spreadZ += (oz / d) * push;
          }
        }
        if (spreadX * spreadX + spreadZ * spreadZ > 0.001) {
          const step = Math.min(0.8 * dt, Math.hypot(spreadX, spreadZ) * dt);
          const sLen = Math.hypot(spreadX, spreadZ) || 1;
          const [rx, rz] = resolveCircleColliders(
            z.root.position.x + (spreadX / sLen) * step,
            z.root.position.z + (spreadZ / sLen) * step,
            ZOMBIE_RADIUS,
            colliders,
            openDoors
          );
          z.root.position.x = rx;
          z.root.position.z = rz;
        }
        continue;
      }

      // === STATE: CHASE ===
      if (lured && distToTarget < 1.15) {
        const targetYaw = Math.atan2(dxP, dzP);
        let diff = targetYaw - z.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        z.yaw += diff * Math.min(1, dt * 8);
        z.walkPhase += dt * 1.5;
        continue;
      }

      // Heavy Containment Subject armored charge burst in medium range with LOS
      if (
        z.type === 'heavy_subject' &&
        !lured &&
        z.chargeTimer <= 0 &&
        z.chargeCooldown <= 0 &&
        distToTarget >= 3.4 &&
        distToTarget <= 7.8 &&
        navGrid.hasLineOfSight(z.root.position.x, z.root.position.z, targetX, targetZ, 0.42)
      ) {
        z.chargeTimer = 1.15;
        z.chargeCooldown = 6.2;
        this.sound.playHeavyGroan();
      }

      let [dirX, dirZ] = navGrid.getDirection(z.root.position.x, z.root.position.z, targetX, targetZ);

      // Experimental Stalker aggressive weaving flank; standard natural flanking spread
      if (z.type === 'stalker' && distToTarget < 9.5 && distToTarget > 2.0) {
        const weaveWeight = 0.44 * Math.min(1, (distToTarget - 1.8) / 4.0);
        dirX += -dirZ * z.flankSign * weaveWeight;
        dirZ += dirX * z.flankSign * weaveWeight;
      } else if (distToTarget < 4.5 && distToTarget > 1.35) {
        const flankWeight = (1 - (distToTarget - 1.35) / 3.15) * 0.28;
        const perpX = -dirZ * z.flankSign;
        const perpZ = dirX * z.flankSign;
        dirX += perpX * flankWeight;
        dirZ += perpZ * flankWeight;
      }

      // Crowd separation & tangential sidestep around blocking zombies
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < activeInMap.length; j++) {
        if (i === j) continue;
        const other = activeInMap[j];
        const ox = z.root.position.x - other.root.position.x;
        const oz = z.root.position.z - other.root.position.z;
        const dSq = ox * ox + oz * oz;
        if (dSq > 1e-5 && dSq < 2.1) {
          const d = Math.sqrt(dSq);
          const nx = ox / d;
          const nz = oz / d;
          const strength = (1.45 - d) / 1.45;
          sepX += nx * strength * 1.45;
          sepZ += nz * strength * 1.45;

          const aheadDot = -(nx * dirX + nz * dirZ);
          if (aheadDot > 0.55 && d < 1.25) {
            const side = z.id < other.id ? 1 : -1;
            sepX += -dirZ * side * strength * 0.75;
            sepZ += dirX * side * strength * 0.75;
          }
        }
      }

      // Unstuck nudge if zombie barely moved over the last 0.65s
      z.stuckTimer += dt;
      if (z.stuckTimer >= 0.65) {
        const moved = Math.hypot(z.root.position.x - z.lastCheckX, z.root.position.z - z.lastCheckZ);
        if (moved < 0.14 && distToTarget > 2.0 && z.staggerTimer <= 0) {
          z.unstuckTimer = 0.45;
          z.flankSign = -z.flankSign;
          z.unstuckDirX = -dirZ * z.flankSign;
          z.unstuckDirZ = dirX * z.flankSign;
        }
        z.lastCheckX = z.root.position.x;
        z.lastCheckZ = z.root.position.z;
        z.stuckTimer = 0;
      }

      let moveX = dirX + sepX * 0.55;
      let moveZ = dirZ + sepZ * 0.55;
      if (z.unstuckTimer > 0) {
        moveX += z.unstuckDirX * 0.9;
        moveZ += z.unstuckDirZ * 0.9;
      }

      const mLen = Math.hypot(moveX, moveZ) || 1;
      moveX /= mLen;
      moveZ /= mLen;

      const moveSpeed = z.speed * speedMult;
      const nextX = z.root.position.x + moveX * moveSpeed * dt;
      const nextZ = z.root.position.z + moveZ * moveSpeed * dt;
      const [rx, rz] = resolveCircleColliders(
        nextX,
        nextZ,
        ZOMBIE_RADIUS,
        colliders,
        openDoors,
        z.root.position.y,
        z.root.position.y + 1.7
      );
      if (getSurfaceHeightAt) {
        const curH = getSurfaceHeightAt(z.root.position.x, z.root.position.z);
        const nextH = getSurfaceHeightAt(rx, rz);
        if (nextH <= curH + 0.68) {
          z.root.position.x = rx;
          z.root.position.z = rz;
        } else {
          if (getSurfaceHeightAt(rx, z.root.position.z) <= curH + 0.68) z.root.position.x = rx;
          if (getSurfaceHeightAt(z.root.position.x, rz) <= curH + 0.68) z.root.position.z = rz;
        }
      } else {
        z.root.position.x = rx;
        z.root.position.z = rz;
      }

      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - z.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      z.yaw += diff * Math.min(1, dt * 8);

      const phaseScale = z.isCrawler ? 4.4 : z.movementType === 'sprinter' ? 3.5 : 2.8;
      z.walkPhase += dt * moveSpeed * phaseScale;
    }

    // ------------------------------------------------------------
    // HARD POSITIONAL COLLISION RESOLUTION PASS (2 ITERATIONS)
    // Enforces zero zombie-to-zombie stacking and normal physical body-to-body
    // separation with the player (no invisible exclusion zone or force field).
    // ------------------------------------------------------------
    const minZZSq = ZOMBIE_ZOMBIE_MIN_DIST * ZOMBIE_ZOMBIE_MIN_DIST;
    const minZPSq = ZOMBIE_PLAYER_MIN_DIST * ZOMBIE_PLAYER_MIN_DIST;
    const cellSize = 1.6;
    const maxPairPush = Math.min(0.24, Math.max(0.08, 7.5 * dt));

    for (let iter = 0; iter < 2; iter++) {
      this.spatialBuckets.clear();
      for (let i = 0; i < activeInMap.length; i++) {
        const z = activeInMap[i];
        const cx = Math.floor(z.root.position.x / cellSize);
        const cz = Math.floor(z.root.position.z / cellSize);
        const key = this.bucketKey(cx, cz);
        let bucket = this.spatialBuckets.get(key);
        if (!bucket) {
          bucket = [];
          this.spatialBuckets.set(key, bucket);
        }
        bucket.push(z);
      }

      // A. Zombie-to-Zombie hard separation
      for (let i = 0; i < activeInMap.length; i++) {
        const a = activeInMap[i];
        const cx = Math.floor(a.root.position.x / cellSize);
        const cz = Math.floor(a.root.position.z / cellSize);

        for (let ox = -1; ox <= 1; ox++) {
          for (let oz = -1; oz <= 1; oz++) {
            const bucket = this.spatialBuckets.get(this.bucketKey(cx + ox, cz + oz));
            if (!bucket) continue;
            for (let bIdx = 0; bIdx < bucket.length; bIdx++) {
              const b = bucket[bIdx];
              if (b.id <= a.id) continue;

              const dx = b.root.position.x - a.root.position.x;
              const dz = b.root.position.z - a.root.position.z;
              const dSq = dx * dx + dz * dz;
              if (dSq < minZZSq) {
                let nx: number;
                let nz: number;
                let overlap: number;
                if (dSq > 1e-6) {
                  const d = Math.sqrt(dSq);
                  nx = dx / d;
                  nz = dz / d;
                  overlap = ZOMBIE_ZOMBIE_MIN_DIST - d;
                } else {
                  const ang = (a.id * 1.618 + b.id * 2.399) % (Math.PI * 2);
                  nx = Math.cos(ang);
                  nz = Math.sin(ang);
                  overlap = ZOMBIE_ZOMBIE_MIN_DIST;
                }
                const halfPush = Math.min(maxPairPush, overlap * 0.52);
                a.root.position.x -= nx * halfPush;
                a.root.position.z -= nz * halfPush;
                b.root.position.x += nx * halfPush;
                b.root.position.z += nz * halfPush;
              }
            }
          }
        }
      }

      // B. Normal physical body-to-body Zombie-to-Player separation + World collider projection
      for (let i = 0; i < activeInMap.length; i++) {
        const z = activeInMap[i];
        const dx = z.root.position.x - playerX;
        const dz = z.root.position.z - playerZ;
        const dSq = dx * dx + dz * dz;

        if (dSq < minZPSq) {
          let nx: number;
          let nz: number;
          let overlap: number;
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            nx = dx / d;
            nz = dz / d;
            overlap = ZOMBIE_PLAYER_MIN_DIST - d;
          } else {
            const ang = (z.id * 2.39996) % (Math.PI * 2);
            nx = Math.cos(ang);
            nz = Math.sin(ang);
            overlap = ZOMBIE_PLAYER_MIN_DIST;
          }
          z.root.position.x += nx * overlap;
          z.root.position.z += nz * overlap;
        }

        const [rx, rz] = resolveCircleColliders(
          z.root.position.x,
          z.root.position.z,
          ZOMBIE_RADIUS,
          colliders,
          openDoors,
          z.root.position.y,
          z.root.position.y + 1.7
        );
        z.root.position.x = rx;
        z.root.position.z = rz;
      }
    }

    // ------------------------------------------------------------
    // ARTICULATED LIMB ANIMATION PASS (NORMAL / SPRINTER / CRAWLER / SPECIALS)
    // ------------------------------------------------------------
    this.animFrameCounter = (this.animFrameCounter + 1) & 0x7fffffff;
    const nowSec = performance.now() * 0.001;
    const allowHoundLights = this.lightingQuality !== 'low';
    const flameBudget =
      this.particleQuality === 'minimal' ? 0 : this.particleQuality === 'low' ? 2 : this.particleQuality === 'medium' ? 4 : 99;

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD') continue;

      z.root.rotation.y = z.yaw;
      const baseFloorY =
        getSurfaceHeightAt && z.entryPhase === 'in_map'
          ? getSurfaceHeightAt(z.root.position.x, z.root.position.z)
          : 0;

      // Distance-based LOD throttling for decorative limb animations only (movement, hitboxes, AI stay 100% full-rate)
      const dxP = z.root.position.x - playerX;
      const dzP = z.root.position.z - playerZ;
      const distSqToPlayer = dxP * dxP + dzP * dzP;
      const lodDistSq = this.simplifiedEffects ? 14 * 14 : 24 * 24;
      if (distSqToPlayer > lodDistSq && z.attackAnim <= 0 && z.lungeTimer <= 0 && ((this.animFrameCounter + z.id) & 1) !== 0) {
        if (z.entryPhase === 'in_map' || z.entryPhase === 'approaching_window') {
          z.root.position.y = baseFloorY;
        }
        if (z.houndLight) {
          z.houndLight.visible = false;
        }
        continue;
      }

      const stride = Math.sin(z.walkPhase);
      const flinch = z.meleeFlinchTimer > 0 ? Math.sin((z.meleeFlinchTimer / 0.38) * Math.PI) : 0;
      const staggerTilt = (z.staggerTimer > 0 ? -0.30 * Math.min(1, z.staggerTimer / 0.24) : 0) - flinch * 0.36;

      if (z.type === 'ember_hound') {
        const isLunging = z.lungeTimer > 0;
        const lungeP = isLunging ? 1 - z.lungeTimer / Math.max(0.01, z.lungeDuration) : 0;
        const lungeArc = isLunging ? Math.sin(lungeP * Math.PI) : 0;
        const gallopBounce = isLunging ? lungeArc * 0.48 : Math.abs(Math.sin(z.walkPhase)) * 0.085;
        z.root.position.y = baseFloorY + gallopBounce;

        const frontSwing = isLunging ? -0.92 * lungeArc : Math.sin(z.walkPhase) * 0.82;
        const backSwing = isLunging ? 0.85 * lungeArc : Math.sin(z.walkPhase + 2.35) * 0.86;
        if (z.frontLeftLeg) z.frontLeftLeg.rotation.x = frontSwing;
        if (z.frontRightLeg) z.frontRightLeg.rotation.x = isLunging ? frontSwing : Math.sin(z.walkPhase + 0.35) * 0.82;
        if (z.backLeftLeg) z.backLeftLeg.rotation.x = backSwing;
        if (z.backRightLeg) z.backRightLeg.rotation.x = isLunging ? backSwing : Math.sin(z.walkPhase + 2.70) * 0.86;

        if (z.torso) {
          z.torso.position.y = z.torsoBaseY;
          z.torso.rotation.x = isLunging
            ? THREE.MathUtils.lerp(-0.28, 0.24, lungeP) + staggerTilt * 0.4
            : Math.cos(z.walkPhase) * 0.14 + staggerTilt * 0.5;
          z.torso.rotation.y = flinch * 0.32 * z.meleeFlinchSide;
          z.torso.rotation.z = stride * 0.06 + flinch * 0.14 * z.meleeFlinchSide;
        }
        if (z.head) {
          z.head.rotation.x = isLunging ? -0.18 + lungeArc * 0.26 : -0.08 + staggerTilt * 0.4;
          z.head.rotation.y = Math.sin(z.walkPhase * 0.5) * 0.08;
        }
        if (z.tail) {
          z.tail.rotation.y = Math.sin(z.walkPhase * 1.4) * 0.35;
          z.tail.rotation.x = isLunging ? -0.35 : Math.cos(z.walkPhase) * 0.18;
        }

        if (z.houndLight) {
          const lightVisible = allowHoundLights && distSqToPlayer < 22 * 22;
          z.houndLight.visible = lightVisible;
          if (lightVisible) {
            z.houndLight.intensity = 3.8 + Math.sin(nowSec * 19 + z.id * 3.1) * 1.1 + (isLunging ? 2.2 : 0);
          }
        }
        for (let f = 0; f < z.flameParticles.length; f++) {
          const fp = z.flameParticles[f];
          const showFlame = f < flameBudget && distSqToPlayer < 24 * 24;
          fp.mesh.visible = showFlame;
          if (!showFlame) continue;
          const cycle = (nowSec * fp.speed + fp.phase) % 1.0;
          fp.mesh.position.set(
            fp.baseX + Math.sin(nowSec * 9 + fp.phase) * 0.045,
            fp.baseY + cycle * 0.28,
            fp.baseZ - cycle * 0.14
          );
          const sc = (1 - cycle * 0.65) * (0.85 + Math.sin(nowSec * 15 + fp.phase) * 0.22);
          fp.mesh.scale.setScalar(Math.max(0.15, sc));
          fp.mesh.rotation.y = nowSec * 5 + fp.phase;
        }
      } else if (z.type === 'heavy_subject') {
        z.root.position.y = baseFloorY + Math.abs(Math.sin(z.walkPhase)) * 0.035;
        const charging = z.chargeTimer > 0;
        const windingUp = z.slamWindupTimer > 0;
        const slamSwing = Math.sin(z.attackAnim * Math.PI);
        if (z.leftLeg) z.leftLeg.rotation.x = stride * (charging ? 0.65 : 0.38);
        if (z.rightLeg) z.rightLeg.rotation.x = -stride * (charging ? 0.65 : 0.38);
        if (z.torso) {
          z.torso.position.y = z.torsoBaseY;
          z.torso.rotation.x = (charging ? 0.28 : 0.10) + (windingUp ? -0.25 : slamSwing * 0.35) + staggerTilt * 0.3;
          z.torso.rotation.z = stride * 0.06;
        }
        if (z.leftArm) {
          z.leftArm.rotation.x = windingUp ? -2.4 : -0.35 - slamSwing * 1.5 + stride * 0.2;
          z.leftArm.rotation.z = 0.16;
        }
        if (z.rightArm) {
          z.rightArm.rotation.x = windingUp ? -2.4 : -0.35 - slamSwing * 1.5 - stride * 0.2;
          z.rightArm.rotation.z = -0.16;
        }
        if (z.houndLight) {
          z.houndLight.intensity = charging || windingUp ? 8.5 : 4.2;
        }
      } else if (z.isCrawler) {
        z.root.position.y = baseFloorY;
        const crawlSwipe = Math.sin(z.attackAnim * Math.PI);
        if (z.torso) {
          z.torso.position.y = z.torsoBaseY + crawlSwipe * 0.14;
          z.torso.rotation.x = 1.24 - crawlSwipe * 0.42 + staggerTilt * 0.45;
          z.torso.rotation.y = stride * 0.16 + flinch * 0.35 * z.meleeFlinchSide;
          z.torso.rotation.z = stride * 0.12 + flinch * 0.15 * z.meleeFlinchSide;
        }
        if (z.head) {
          z.head.rotation.x = -0.82 + crawlSwipe * 0.25 + staggerTilt * 0.5;
          z.head.rotation.z = -stride * 0.14 - flinch * 0.18 * z.meleeFlinchSide;
        }
        if (z.leftArm) {
          z.leftArm.rotation.x = -1.15 + stride * 0.65 - crawlSwipe * 0.85 - flinch * 0.4;
          z.leftArm.rotation.z = 0.24 + Math.max(0, stride) * 0.15;
        }
        if (z.rightArm) {
          z.rightArm.rotation.x = -1.15 - stride * 0.65 - crawlSwipe * 0.95 - flinch * 0.4;
          z.rightArm.rotation.z = -0.24 - Math.max(0, -stride) * 0.15;
        }
      } else if (z.movementType === 'sprinter' || z.type === 'stalker') {
        const isBreaking = z.entryPhase === 'breaking_barricade';
        const strideAmp = isBreaking ? 0.10 : z.type === 'stalker' ? 0.98 : 0.84;
        const isLunging = z.type === 'stalker' && z.lungeTimer > 0;
        const lungeArc = isLunging ? Math.sin((1 - z.lungeTimer / Math.max(0.01, z.lungeDuration)) * Math.PI) * 0.32 : 0;
        const runBounce = isBreaking || z.entryPhase === 'climbing_in' ? 0 : Math.abs(Math.cos(z.walkPhase)) * 0.065;
        if (z.entryPhase === 'in_map' || z.entryPhase === 'approaching_window') {
          z.root.position.y = baseFloorY + runBounce + lungeArc;
        }
        if (z.leftLeg) z.leftLeg.rotation.x = stride * strideAmp;
        if (z.rightLeg) z.rightLeg.rotation.x = -stride * strideAmp;

        const swipe = Math.sin(z.attackAnim * Math.PI) * 1.45;
        if (z.torso) {
          z.torso.position.y = z.torsoBaseY;
          z.torso.rotation.x = (z.type === 'stalker' ? 0.48 : 0.34) + staggerTilt;
          z.torso.rotation.y = stride * 0.14 + flinch * 0.42 * z.meleeFlinchSide;
          z.torso.rotation.z = stride * 0.10 + flinch * 0.16 * z.meleeFlinchSide;
        }
        if (z.head) {
          z.head.rotation.x = -0.26 + staggerTilt * 0.85 - flinch * 0.25;
          z.head.rotation.z = -stride * 0.14 - flinch * 0.22 * z.meleeFlinchSide;
        }
        if (z.leftArm) {
          z.leftArm.rotation.x = -0.62 - stride * 0.52 - swipe - flinch * 0.55;
          z.leftArm.rotation.z = 0.12 + flinch * 0.35;
        }
        if (z.rightArm) {
          z.rightArm.rotation.x = -0.62 + stride * 0.52 - swipe * 0.95 - flinch * 0.45;
          z.rightArm.rotation.z = -0.12 - flinch * 0.35;
        }
      } else {
        const isBreaking = z.entryPhase === 'breaking_barricade';
        const strideAmp = isBreaking ? 0.08 : 0.46;
        if (z.entryPhase === 'in_map' || z.entryPhase === 'approaching_window') {
          z.root.position.y = baseFloorY;
        }
        if (z.leftLeg) z.leftLeg.rotation.x = stride * strideAmp;
        if (z.rightLeg) z.rightLeg.rotation.x = -stride * strideAmp;

        const swipe = Math.sin(z.attackAnim * Math.PI) * 1.05;
        if (z.torso) {
          z.torso.position.y = z.torsoBaseY;
          z.torso.rotation.x = 0.12 + staggerTilt;
          z.torso.rotation.y = flinch * 0.42 * z.meleeFlinchSide;
          z.torso.rotation.z = stride * 0.065 + flinch * 0.16 * z.meleeFlinchSide;
        }
        if (z.head) {
          z.head.rotation.z = -stride * 0.10 - flinch * 0.22 * z.meleeFlinchSide;
          z.head.rotation.x = staggerTilt * 0.85 - flinch * 0.25;
        }
        if (z.leftArm) {
          z.leftArm.rotation.x = -0.22 + stride * 0.18 - swipe - flinch * 0.55;
          z.leftArm.rotation.z = flinch * 0.35;
        }
        if (z.rightArm) {
          z.rightArm.rotation.x = -0.22 - stride * 0.18 - swipe * 0.85 - flinch * 0.45;
          z.rightArm.rotation.z = -flinch * 0.35;
        }
      }
    }
  }

  public clearAll(): void {
    for (const z of this.zombies) {
      this.scene.remove(z.root);
    }
    this.zombies = [];
    this.playerIsDowned = false;
  }
}
