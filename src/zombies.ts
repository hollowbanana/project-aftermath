import * as THREE from 'three';
import { AABB, MeleeWeaponDef, WindowBarricade, ZombieAIState, ZombieMovementType } from './types';
import { NavGrid, resolveCircleColliders } from './navgrid';
import { SoundEngine } from './audio';
import {
  cloneBalanceConfig,
  computeAgileHealth,
  computeAgileSpeedBase,
  computeArmoredArmor,
  computeArmoredHealth,
  computeArmoredSpeedBase,
  computeCrawlerSpeedBase,
  computeEmberHoundHealth,
  computeEmberHoundSpeedBase,
  computeEnemyAttackDamage,
  computeMaxSimultaneousSprinters,
  computeSprinterChance,
  computeSprinterHealth,
  computeSprinterSpeedBase,
  computeStandardHealth,
  computeStandardSpeedBase,
  createDefaultBalanceConfig,
  EnemyBalanceConfig,
  sanitizeBalanceConfig,
} from './balance';
import { setEnemyMaterialQuality, StandardZombieDepartment } from './enemyMaterials';
import {
  buildAgileSubjectVisual,
  buildArmoredUnitVisual,
  buildEmberHoundVisual,
  buildStandardZombieVisual,
} from './enemyModels';

export type ZombieEntryPhase = 'approaching_window' | 'breaking_barricade' | 'climbing_in' | 'in_map';
export type ZombieType = 'standard' | 'ember_hound' | 'armored_unit' | 'agile_subject';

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
  spawnSource?: 'round' | 'special_round' | 'quest' | 'dev';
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
  lungeWindupTimer: number;
  lungeTimer: number;
  lungeDuration: number;
  lungeHitApplied: boolean;
  lungeDirX: number;
  lungeDirZ: number;
  // Special enemy ability timers (Armored Unit charge/slam, Agile Subject weave/lunge)
  chargeTimer: number;
  chargeCooldown: number;
  slamWindupTimer: number;
  flankFlipTimer: number;
  attackDamage: number;
  headHitbox: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  legsHitbox: THREE.Mesh | null;
  weakPointHitbox: THREE.Mesh | null;
  // Separate armor pool & breakable armor visuals (Armored Containment Unit)
  armor: number;
  maxArmor: number;
  armorBroken: boolean;
  armorPlates: THREE.Object3D[];
  armorPlateMats: THREE.MeshStandardMaterial[];
  armorStage: number; // 0 = intact, 1 = <75%, 2 = <50%, 3 = <25%, 4 = broken
  weakPointGlowMat: THREE.MeshStandardMaterial | null;
  armorFlashTimer: number;
  hp: number;
  maxHp: number;
  knifeHitsTaken: number;
  nonMeleeDamageTaken: number;
  speed: number;
  window: WindowBarricade | null;
  approachWaypointIdx?: number;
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
  totalStuckSeconds: number;
  entryStuckTimer: number;
  lastCheckX: number;
  lastCheckZ: number;
  unstuckTimer: number;
  unstuckDirX: number;
  unstuckDirZ: number;
  recoveryPath: Array<[number, number]>;
  recoveryWaypointIdx: number;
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
  freezeImmunityTimer?: number;
  // Visual department variant & animation smoothing state (zero gameplay impact)
  department?: StandardZombieDepartment;
  coatSkirtL?: THREE.Object3D | null;
  coatSkirtR?: THREE.Object3D | null;
  prevWorldX: number;
  prevWorldZ: number;
  strideBlend: number;
  // Phase 6.2 per-enemy organic animation variation & secondary motion
  animCadence?: number;
  postureLean?: number;
  headTiltBias?: number;
  idlePhaseOffset?: number;
  prevYaw?: number;
  turnBank?: number;
  hitReactTimer?: number;
  hitReactPitch?: number;
  hitReactRoll?: number;
  deathStyle?: number;
  deathBaseY?: number;
  crawlerDropTimer?: number;
  // Per-instance disposable GPU resources (freed on death/clearAll)
  disposableResources: Array<THREE.BufferGeometry | THREE.Material>;
}

export interface ExplosiveHitResult {
  zombieId: number;
  damage: number;
  killed: boolean;
  becameCrawler: boolean;
  armorBrokenNow?: boolean;
  pos: THREE.Vector3;
}

export class ZombieManager {
  public zombies: Zombie[] = [];
  public aiPaused = false;
  public debugHitboxes = false;
  public balanceConfig: EnemyBalanceConfig = createDefaultBalanceConfig();
  public onZombieStuck?: (zombieId: number, x: number, z: number) => void;
  public onArmoredSlam?: (x: number, z: number, radius: number) => void;
  public onArmorBroken?: (x: number, y: number, z: number) => void;
  public onArmorDamaged?: (x: number, y: number, z: number) => void;
  public onEnemyDefeated?: (z: Zombie) => void;
  private nextId = 1;
  private scene: THREE.Scene;
  private template: THREE.Group | null;
  private houndTemplate: THREE.Group | null;
  private agileTemplate: THREE.Group | null;
  private armoredTemplate: THREE.Group | null;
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
  private debugWeakPointMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true });
  private headHitboxGeo = new THREE.SphereGeometry(0.185, 10, 8);
  private bodyHitboxGeo = new THREE.BoxGeometry(0.50, 0.62, 0.34);
  private legsHitboxGeo = new THREE.BoxGeometry(0.42, 0.78, 0.30);
  private armoredHeadHitboxGeo = new THREE.SphereGeometry(0.28, 10, 8);
  private armoredWeakPointGeo = new THREE.SphereGeometry(0.24, 10, 8);
  private armoredBodyHitboxGeo = new THREE.BoxGeometry(0.92, 0.96, 0.64);
  private armoredLegsHitboxGeo = new THREE.BoxGeometry(0.76, 1.02, 0.50);
  private agileHeadHitboxGeo = new THREE.SphereGeometry(0.20, 10, 8);
  private agileBodyHitboxGeo = new THREE.BoxGeometry(0.44, 0.62, 0.34);
  private agileLegsHitboxGeo = new THREE.BoxGeometry(0.38, 0.82, 0.30);
  private houndHeadHitboxGeo = new THREE.SphereGeometry(0.22, 10, 8);
  private houndBodyHitboxGeo = new THREE.BoxGeometry(0.46, 0.44, 0.90);
  // Restrained tapered ember wisp geometry for Ember Hounds (grounded, non-chunky)
  private flameGeo = new THREE.ConeGeometry(0.026, 0.095, 5);
  private flameMatOuter = new THREE.MeshBasicMaterial({ color: 0xf05212, transparent: true, opacity: 0.72, depthWrite: false });
  private flameMatInner = new THREE.MeshBasicMaterial({ color: 0xffb838, transparent: true, opacity: 0.82, depthWrite: false });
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
    houndTemplate: THREE.Group | null = null,
    agileTemplate: THREE.Group | null = null,
    armoredTemplate: THREE.Group | null = null
  ) {
    this.scene = scene;
    this.template = template;
    this.houndTemplate = houndTemplate;
    this.agileTemplate = agileTemplate;
    this.armoredTemplate = armoredTemplate;
    this.sound = sound;
  }

  public setSimplifiedEffects(simplified: boolean): void {
    this.simplifiedEffects = simplified;
    setEnemyMaterialQuality(simplified);
  }

  public getBalanceConfig(): EnemyBalanceConfig {
    return cloneBalanceConfig(this.balanceConfig);
  }

  public setBalanceConfig(
    partial: Parameters<typeof sanitizeBalanceConfig>[1],
    currentRound = 1,
    specialRoundIndex = 1,
    applyToActive = true
  ): EnemyBalanceConfig {
    this.balanceConfig = sanitizeBalanceConfig(this.balanceConfig, partial);
    if (applyToActive) {
      this.applyLiveBalanceToActive(currentRound, specialRoundIndex);
    }
    return this.getBalanceConfig();
  }

  public resetBalanceConfig(currentRound = 1, specialRoundIndex = 1): EnemyBalanceConfig {
    this.balanceConfig = createDefaultBalanceConfig();
    this.applyLiveBalanceToActive(currentRound, specialRoundIndex);
    return this.getBalanceConfig();
  }

  public applyLiveBalanceToActive(round: number, specialRoundIndex: number): void {
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD') continue;
      if (z.type === 'ember_hound') {
        z.speed = this.getEmberHoundSpeed(specialRoundIndex);
        z.attackDamage = computeEnemyAttackDamage('ember_hound', specialRoundIndex, this.balanceConfig);
      } else if (z.type === 'armored_unit') {
        z.speed = this.getArmoredUnitSpeed(round);
        z.attackDamage = computeEnemyAttackDamage('armored_unit', specialRoundIndex, this.balanceConfig);
      } else if (z.type === 'agile_subject') {
        z.speed = this.getAgileSubjectSpeed(round);
        z.attackDamage = computeEnemyAttackDamage('agile_subject', specialRoundIndex, this.balanceConfig);
      } else if (z.isCrawler) {
        z.speed = this.getSpeedForMovementType('crawler', round);
        z.attackDamage = computeEnemyAttackDamage('crawler', specialRoundIndex, this.balanceConfig);
      } else if (z.movementType === 'sprinter') {
        z.speed = this.getSpeedForMovementType('sprinter', round);
        z.attackDamage = computeEnemyAttackDamage('sprinter', specialRoundIndex, this.balanceConfig);
      } else {
        z.speed = this.getSpeedForMovementType('normal', round);
        z.attackDamage = computeEnemyAttackDamage('standard', specialRoundIndex, this.balanceConfig);
      }
    }
  }

  public getActiveSprinterCount(): number {
    let count = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState !== 'DEAD' && z.type === 'standard' && z.movementType === 'sprinter' && !z.isCrawler) {
        count++;
      }
    }
    return count;
  }

  /**
   * Ember Hound health progression across special rounds (via centralized balance module).
   */
  public getEmberHoundHealth(specialRoundIndex: number): number {
    return computeEmberHoundHealth(specialRoundIndex, this.balanceConfig);
  }

  /**
   * Ember Hounds move significantly faster than normal zombies and sprinters,
   * while remaining comfortably below player sprint speed (7.2 m/s) for fair kiting.
   */
  public getEmberHoundSpeed(specialRoundIndex: number): number {
    const base = computeEmberHoundSpeedBase(specialRoundIndex, this.balanceConfig);
    return base * (0.96 + Math.random() * 0.08);
  }

  /**
   * Classic round-based survival zombie health progression (via centralized balance module).
   */
  public getRoundHealth(round: number): number {
    return computeStandardHealth(round, this.balanceConfig);
  }

  /**
   * Classic round-based spawn distribution:
   * R1 is pure standard walkers; Sprinters appear gradually from R2+ and are capped
   * simultaneously so players are never overwhelmed by large groups of sprinters.
   */
  public rollMovementTypeForRound(round: number): 'normal' | 'sprinter' {
    const maxSprinters = computeMaxSimultaneousSprinters(round, this.balanceConfig);
    if (maxSprinters <= 0 || this.getActiveSprinterCount() >= maxSprinters) {
      return 'normal';
    }
    const sprinterChance = computeSprinterChance(round, this.balanceConfig);
    return Math.random() < sprinterChance ? 'sprinter' : 'normal';
  }

  /**
   * Movement speeds (via centralized balance module):
   * - Normal: approachable early walk scaling smoothly to a brisk walk.
   * - Sprinter: distinctly faster threatening run, synced to stride animation & capped fairly.
   * - Crawler: permanently slow ground-level drag speed regardless of round.
   */
  public getSpeedForMovementType(movementType: ZombieMovementType, round: number): number {
    if (movementType === 'crawler') {
      const base = computeCrawlerSpeedBase(this.balanceConfig);
      return base * (0.90 + Math.random() * 0.20);
    }
    if (movementType === 'sprinter') {
      const base = computeSprinterSpeedBase(round, this.balanceConfig);
      return base * (0.95 + Math.random() * 0.10);
    }
    const base = computeStandardSpeedBase(round, this.balanceConfig);
    return base * (0.92 + Math.random() * 0.16);
  }

  private createZombieModel(
    id: number,
    movementType: ZombieMovementType
  ): { model: THREE.Group; department: StandardZombieDepartment } {
    const built = buildStandardZombieVisual(this.template, id, movementType);
    return { model: built.model, department: built.department };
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

    const disposableResources: Array<THREE.BufferGeometry | THREE.Material> = [];
    const { model, department } = this.createZombieModel(id, initialMoveType);

    root.add(model);
    const spawnY = win.spawnY ?? 0;
    root.position.set(win.spawnX, spawnY, win.spawnZ);
    const firstWp = win.approachWaypoints && win.approachWaypoints.length > 0 ? win.approachWaypoints[0] : null;
    const initDx = firstWp ? firstWp.x - win.spawnX : win.inwardX;
    const initDz = firstWp ? firstWp.z - win.spawnZ : win.inwardZ;
    const yaw = Math.hypot(initDx, initDz) > 0.05 ? Math.atan2(initDx, initDz) : Math.atan2(win.inwardX, win.inwardZ);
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

    const maxHp =
      initialMoveType === 'sprinter'
        ? computeSprinterHealth(round, this.balanceConfig)
        : this.getRoundHealth(round);
    const attackDamage = computeEnemyAttackDamage(
      initialMoveType === 'sprinter' ? 'sprinter' : 'standard',
      1,
      this.balanceConfig
    );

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
      lungeWindupTimer: 0,
      lungeTimer: 0,
      lungeDuration: 0.42,
      lungeHitApplied: false,
      lungeDirX: 0,
      lungeDirZ: 0,
      attackDamage,
      headHitbox,
      bodyHitbox,
      legsHitbox,
      weakPointHitbox: null,
      armor: 0,
      maxArmor: 0,
      armorBroken: true,
      armorPlates: [],
      armorPlateMats: [],
      armorStage: 4,
      weakPointGlowMat: null,
      armorFlashTimer: 0,
      hp: maxHp,
      maxHp,
      knifeHitsTaken: 0,
      nonMeleeDamageTaken: 0,
      speed: this.getSpeedForMovementType(initialMoveType, round),
      window: win,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0.35,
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
      totalStuckSeconds: 0,
      entryStuckTimer: 0,
      lastCheckX: win.spawnX,
      lastCheckZ: win.spawnZ,
      unstuckTimer: 0,
      unstuckDirX: 0,
      unstuckDirZ: 0,
      recoveryPath: [],
      recoveryWaypointIdx: 0,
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
      department,
      coatSkirtL: model.getObjectByName('CoatSkirtL') || null,
      coatSkirtR: model.getObjectByName('CoatSkirtR') || null,
      prevWorldX: win.spawnX,
      prevWorldZ: win.spawnZ,
      strideBlend: 0,
      animCadence: 0.90 + ((id * 19) % 11) * 0.022,
      postureLean: -0.04 + ((id * 13) % 7) * 0.02,
      headTiltBias: -0.10 + ((id * 29) % 11) * 0.02,
      idlePhaseOffset: (id * 1.61803) % (Math.PI * 2),
      prevYaw: yaw,
      turnBank: 0,
      hitReactTimer: 0,
      hitReactPitch: 0,
      hitReactRoll: 0,
      deathStyle: id % 3,
      deathBaseY: 0,
      crawlerDropTimer: 0,
      disposableResources,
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
    return buildEmberHoundVisual(this.houndTemplate, id);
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
    const disposableResources: Array<THREE.BufferGeometry | THREE.Material> = [];
    const model = this.createEmberHoundModel(id);

    root.add(model);
    root.position.set(x, 0, zPos);
    root.rotation.y = yaw;
    this.scene.add(root);

    const torso = model.getObjectByName('Torso') || null;
    const torsoBaseY = torso ? torso.position.y : 0.56;
    const head = model.getObjectByName('Head') || null;

    // Restrained fiery ember wisps rising off the hound's shoulders & dorsal spine
    const flameParticles: HoundFlameParticle[] = [];
    const flameAnchor = torso ?? root;
    const flameOffsets: Array<[number, number, number]> = [
      [0.0, 0.16, 0.14],
      [-0.14, 0.06, 0.12],
      [0.14, 0.06, 0.12],
      [0.0, 0.16, -0.08],
      [-0.12, 0.08, -0.14],
      [0.12, 0.08, -0.14],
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
        speed: 3.2 + Math.random() * 2.4,
      });
    }

    // No per-enemy dynamic PointLight (prevents shader recompiles & keeps performance high)
    const houndLight: THREE.PointLight | null = null;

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
    const attackDamage = computeEnemyAttackDamage('ember_hound', specialRoundIndex, this.balanceConfig);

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
      lungeWindupTimer: 0,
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
      weakPointHitbox: null,
      armor: 0,
      maxArmor: 0,
      armorBroken: true,
      armorPlates: [],
      armorPlateMats: [],
      armorStage: 4,
      weakPointGlowMat: null,
      armorFlashTimer: 0,
      hp: maxHp,
      maxHp,
      knifeHitsTaken: 0,
      nonMeleeDamageTaken: 0,
      speed,
      window: null,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0.48,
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
      totalStuckSeconds: 0,
      entryStuckTimer: 0,
      lastCheckX: x,
      lastCheckZ: zPos,
      unstuckTimer: 0,
      unstuckDirX: 0,
      unstuckDirZ: 0,
      recoveryPath: [],
      recoveryWaypointIdx: 0,
      wanderPath: [],
      wanderWaypointIdx: 0,
      wanderDest: null,
      wanderRetargetTimer: 0,
      chillTimer: 0,
      chillStrength: 0,
      isFrozen: false,
      chillAura: null,
      freezeShell: null,
      prevWorldX: x,
      prevWorldZ: zPos,
      strideBlend: 0,
      disposableResources,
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
    z.prevWorldX = x;
    z.prevWorldZ = zPos;
    z.root.updateMatrixWorld(true);
    return z;
  }

  // =========================================================================
  // SPECIAL ENEMY 1: ARMORED CONTAINMENT UNIT
  // Slow, imposing heavy-duty unit with damaged containment armor plates,
  // separate armor + health pool, glowing exposed visor & chest core weak points,
  // progressive armor damage shedding, and visual armor break when armor depletes.
  // =========================================================================
  public getArmoredUnitHealth(round: number): number {
    return computeArmoredHealth(round, this.balanceConfig);
  }

  public getArmoredUnitArmor(round: number): number {
    return computeArmoredArmor(round, this.balanceConfig);
  }

  public getArmoredUnitSpeed(round: number): number {
    return computeArmoredSpeedBase(round, this.balanceConfig);
  }

  private createArmoredUnitModel(
    id: number,
    disposable: Array<THREE.BufferGeometry | THREE.Material>
  ): {
    model: THREE.Group;
    armorPlates: THREE.Object3D[];
    armorPlateMats: THREE.MeshStandardMaterial[];
    weakPointGlowMat: THREE.MeshStandardMaterial;
  } {
    const built = buildArmoredUnitVisual(this.armoredTemplate, id, disposable);
    return {
      model: built.model,
      armorPlates: built.armorPlates,
      armorPlateMats: built.armorPlateMats,
      weakPointGlowMat: built.weakPointGlowMat,
    };
  }

  public spawnArmoredUnitAt(
    x: number,
    zPos: number,
    yaw: number,
    round: number,
    questTag?: string
  ): Zombie {
    const root = new THREE.Group();
    const id = this.nextId++;
    const disposableResources: Array<THREE.BufferGeometry | THREE.Material> = [];
    const { model, armorPlates, armorPlateMats, weakPointGlowMat } = this.createArmoredUnitModel(id, disposableResources);
    root.add(model);
    root.position.set(x, 0, zPos);
    root.rotation.y = yaw;
    this.scene.add(root);

    const torso = model.getObjectByName('Torso') || null;
    const torsoBaseY = torso ? torso.position.y : 1.24;
    const head = model.getObjectByName('Head') || null;

    // No per-enemy dynamic PointLight (emissive visor & chest core preserve readability without light cost)
    const glowLight: THREE.PointLight | null = null;

    // Vulnerable Head / Exposed Visor Hitbox (bypasses armor, headshot bonus)
    const headHitbox = new THREE.Mesh(this.armoredHeadHitboxGeo, this.hitboxMat);
    headHitbox.name = 'HeadHitbox';
    headHitbox.userData = { zombieId: id, isHead: true, isWeakPoint: true, hitZone: 'head' };
    if (head) {
      headHitbox.position.set(0, 0.22, 0.04);
      head.add(headHitbox);
    } else {
      headHitbox.position.set(0, 2.18, 0.06);
      root.add(headHitbox);
    }

    // Vulnerable Chest Containment Core Weak Point Hitbox (sits in front of chest so frontal aim hits core first)
    const weakPointHitbox = new THREE.Mesh(this.armoredWeakPointGeo, this.hitboxMat);
    weakPointHitbox.name = 'WeakPointHitbox';
    weakPointHitbox.userData = { zombieId: id, isHead: false, isWeakPoint: true, hitZone: 'weakpoint' };
    if (torso) {
      weakPointHitbox.position.set(0, 0.30, 0.34);
      torso.add(weakPointHitbox);
    } else {
      weakPointHitbox.position.set(0, 1.54, 0.34);
      root.add(weakPointHitbox);
    }

    // Armored Torso & Legs Hitboxes (mitigate damage while armor > 0)
    const bodyHitbox = new THREE.Mesh(this.armoredBodyHitboxGeo, this.hitboxMat);
    bodyHitbox.name = 'BodyHitbox';
    bodyHitbox.userData = { zombieId: id, isHead: false, isWeakPoint: false, hitZone: 'body' };
    if (torso) {
      bodyHitbox.position.set(0, 0.24, 0);
      torso.add(bodyHitbox);
    } else {
      bodyHitbox.position.set(0, 1.48, 0);
      root.add(bodyHitbox);
    }

    const legsHitbox = new THREE.Mesh(this.armoredLegsHitboxGeo, this.hitboxMat);
    legsHitbox.name = 'LegsHitbox';
    legsHitbox.userData = { zombieId: id, isHead: false, isWeakPoint: false, hitZone: 'body' };
    legsHitbox.position.set(0, 0.52, 0);
    root.add(legsHitbox);

    const maxHp = this.getArmoredUnitHealth(round);
    const maxArmor = this.getArmoredUnitArmor(round);
    const attackDamage = computeEnemyAttackDamage('armored_unit', 1, this.balanceConfig);
    const z: Zombie = {
      id,
      type: 'armored_unit',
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
      lungeWindupTimer: 0,
      lungeTimer: 0,
      lungeDuration: 0.45,
      lungeHitApplied: false,
      lungeDirX: Math.sin(yaw),
      lungeDirZ: Math.cos(yaw),
      chargeTimer: 0,
      chargeCooldown: 4.0,
      slamWindupTimer: 0,
      flankFlipTimer: 0,
      attackDamage,
      headHitbox,
      bodyHitbox,
      legsHitbox,
      weakPointHitbox,
      armor: maxArmor,
      maxArmor,
      armorBroken: maxArmor <= 0,
      armorPlates,
      armorPlateMats,
      armorStage: maxArmor <= 0 ? 4 : 0,
      weakPointGlowMat,
      armorFlashTimer: 0,
      hp: maxHp,
      maxHp,
      knifeHitsTaken: 0,
      nonMeleeDamageTaken: 0,
      speed: this.getArmoredUnitSpeed(round),
      window: null,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0.75,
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
      totalStuckSeconds: 0,
      entryStuckTimer: 0,
      lastCheckX: x,
      lastCheckZ: zPos,
      unstuckTimer: 0,
      unstuckDirX: 0,
      unstuckDirZ: 0,
      recoveryPath: [],
      recoveryWaypointIdx: 0,
      wanderPath: [],
      wanderWaypointIdx: 0,
      wanderDest: null,
      wanderRetargetTimer: 0,
      chillTimer: 0,
      chillStrength: 0,
      isFrozen: false,
      chillAura: null,
      freezeShell: null,
      prevWorldX: x,
      prevWorldZ: zPos,
      strideBlend: 0,
      disposableResources,
    };

    if (this.debugHitboxes) {
      z.headHitbox.material = this.debugHeadMat;
      z.bodyHitbox.material = this.debugBodyMat;
      if (z.legsHitbox) z.legsHitbox.material = this.debugBodyMat;
      if (z.weakPointHitbox) z.weakPointHitbox.material = this.debugWeakPointMat;
    }

    root.updateMatrixWorld(true);
    this.zombies.push(z);
    return z;
  }

  // =========================================================================
  // SPECIAL ENEMY 2: AGILE TEST SUBJECT (EXPERIMENTAL STALKER)
  // Lean, hunched, fast lab specimen with experimental containment markings,
  // weaving flank pursuit, readable pre-lunge crouch telegraph, and lunge slash.
  // =========================================================================
  public getAgileSubjectHealth(round: number): number {
    return computeAgileHealth(round, this.balanceConfig);
  }

  public getAgileSubjectSpeed(round: number): number {
    return computeAgileSpeedBase(round, this.balanceConfig);
  }

  private createAgileSubjectModel(id: number): THREE.Group {
    return buildAgileSubjectVisual(this.agileTemplate, id).model;
  }

  public spawnAgileSubjectAt(
    x: number,
    zPos: number,
    yaw: number,
    round: number,
    questTag?: string
  ): Zombie {
    const root = new THREE.Group();
    const id = this.nextId++;
    const disposableResources: Array<THREE.BufferGeometry | THREE.Material> = [];
    const model = this.createAgileSubjectModel(id);
    root.add(model);
    root.position.set(x, 0, zPos);
    root.rotation.y = yaw;
    this.scene.add(root);

    const torso = model.getObjectByName('Torso') || null;
    const torsoBaseY = torso ? torso.position.y : 0.90;
    const head = model.getObjectByName('Head') || null;

    // No per-enemy dynamic PointLight (restrained biometric LEDs & eyes keep readability crisp)
    const agileLight: THREE.PointLight | null = null;

    const headHitbox = new THREE.Mesh(this.agileHeadHitboxGeo, this.hitboxMat);
    headHitbox.name = 'HeadHitbox';
    headHitbox.userData = { zombieId: id, isHead: true, hitZone: 'head' };
    if (head) {
      headHitbox.position.set(0, 0.14, 0.04);
      head.add(headHitbox);
    } else {
      headHitbox.position.set(0, 1.60, 0.10);
      root.add(headHitbox);
    }

    const bodyHitbox = new THREE.Mesh(this.agileBodyHitboxGeo, this.hitboxMat);
    bodyHitbox.name = 'BodyHitbox';
    bodyHitbox.userData = { zombieId: id, isHead: false, hitZone: 'body' };
    if (torso) {
      bodyHitbox.position.set(0, 0.24, 0);
      torso.add(bodyHitbox);
    } else {
      bodyHitbox.position.set(0, 1.12, 0);
      root.add(bodyHitbox);
    }

    const legsHitbox = new THREE.Mesh(this.agileLegsHitboxGeo, this.hitboxMat);
    legsHitbox.name = 'LegsHitbox';
    legsHitbox.userData = { zombieId: id, isHead: false, hitZone: 'body' };
    legsHitbox.position.set(0, 0.41, 0);
    root.add(legsHitbox);

    const maxHp = this.getAgileSubjectHealth(round);
    const attackDamage = computeEnemyAttackDamage('agile_subject', 1, this.balanceConfig);
    const z: Zombie = {
      id,
      type: 'agile_subject',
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
      houndLight: agileLight,
      flameParticles: [],
      lungeWindupTimer: 0,
      lungeTimer: 0,
      lungeDuration: 0.36,
      lungeHitApplied: false,
      lungeDirX: Math.sin(yaw),
      lungeDirZ: Math.cos(yaw),
      chargeTimer: 0,
      chargeCooldown: 0,
      slamWindupTimer: 0,
      flankFlipTimer: 1.2 + Math.random() * 1.4,
      attackDamage,
      headHitbox,
      bodyHitbox,
      legsHitbox,
      weakPointHitbox: null,
      armor: 0,
      maxArmor: 0,
      armorBroken: true,
      armorPlates: [],
      armorPlateMats: [],
      armorStage: 4,
      weakPointGlowMat: null,
      armorFlashTimer: 0,
      hp: maxHp,
      maxHp,
      knifeHitsTaken: 0,
      nonMeleeDamageTaken: 0,
      speed: this.getAgileSubjectSpeed(round),
      window: null,
      walkPhase: Math.random() * Math.PI * 2,
      attackCooldown: 0.48,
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
      totalStuckSeconds: 0,
      entryStuckTimer: 0,
      lastCheckX: x,
      lastCheckZ: zPos,
      unstuckTimer: 0,
      unstuckDirX: 0,
      unstuckDirZ: 0,
      recoveryPath: [],
      recoveryWaypointIdx: 0,
      wanderPath: [],
      wanderWaypointIdx: 0,
      wanderDest: null,
      wanderRetargetTimer: 0,
      chillTimer: 0,
      chillStrength: 0,
      isFrozen: false,
      chillAura: null,
      freezeShell: null,
      prevWorldX: x,
      prevWorldZ: zPos,
      strideBlend: 0,
      disposableResources,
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
    z.attackDamage = computeEnemyAttackDamage('crawler', 1, this.balanceConfig);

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
    z.crawlerDropTimer = 0.34;
    if (z.torso) {
      // Begin drop from mid-torso height so the fall into crawler posture feels grounded rather than snapping
      z.torso.position.y = Math.max(z.torsoBaseY, Math.min(0.68, z.torso.position.y));
      z.torso.rotation.x = 0.65;
    }
    if (z.head) {
      z.head.rotation.x = -0.45;
    }
    z.root.updateMatrixWorld(true);
    return true;
  }

  /**
   * Returns dedicated Head, WeakPoint, Body, and Legs hitbox meshes for all living zombies.
   * Ensures exact trajectory-based headshot / weak-point vs. armored body-shot separation.
   */
  public getRaycastTargets(): THREE.Object3D[] {
    const targets: THREE.Object3D[] = [];
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD') continue;
      z.root.updateMatrixWorld(true);
      targets.push(z.headHitbox);
      if (z.weakPointHitbox) targets.push(z.weakPointHitbox);
      targets.push(z.bodyHitbox);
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
      if (z.weakPointHitbox) {
        z.weakPointHitbox.material = visible ? this.debugWeakPointMat : this.hitboxMat;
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

  public setZombieArmor(zombieId: number, armor: number): boolean {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.aiState === 'DEAD' || z.type !== 'armored_unit') return false;
    const clamped = Math.max(0, Math.round(armor));
    z.armor = clamped;
    z.maxArmor = Math.max(clamped, z.maxArmor);
    if (clamped <= 0) {
      this.breakArmor(z);
    } else {
      z.armorBroken = false;
      z.armorStage = 0;
      for (const plate of z.armorPlates) plate.visible = true;
      this.updateArmorDamageStage(z);
    }
    return true;
  }

  /**
   * Progressively sheds outer containment armor plates & sparks at 75%, 50%, and 25% armor
   * so players get unmistakable visual feedback as armor is worn down.
   */
  private updateArmorDamageStage(z: Zombie): void {
    if (z.type !== 'armored_unit' || z.armorBroken || z.maxArmor <= 0) return;
    const ratio = z.armor / z.maxArmor;
    const targetStage = ratio <= 0 ? 4 : ratio < 0.25 ? 3 : ratio < 0.50 ? 2 : ratio < 0.75 ? 1 : 0;
    if (targetStage > z.armorStage) {
      z.armorStage = targetStage;
      // armorPlates order: [0: chestL, 1: chestR, 2: belly, 3: pauldronL, 4: pauldronR, 5: helmet, 6: vamL, 7: vamR, 8: greaveL, 9: greaveR]
      if (targetStage >= 1) {
        if (z.armorPlates[4]) z.armorPlates[4].visible = false;
        if (z.armorPlates[9]) z.armorPlates[9].visible = false;
      }
      if (targetStage >= 2) {
        if (z.armorPlates[0]) z.armorPlates[0].visible = false;
        if (z.armorPlates[7]) z.armorPlates[7].visible = false;
      }
      if (targetStage >= 3) {
        if (z.armorPlates[3]) z.armorPlates[3].visible = false;
        if (z.armorPlates[5]) z.armorPlates[5].visible = false;
        if (z.armorPlates[8]) z.armorPlates[8].visible = false;
      }
      this.onArmorDamaged?.(z.root.position.x, z.root.position.y + 1.45, z.root.position.z);
    }
  }

  public breakArmor(z: Zombie): boolean {
    if (z.type !== 'armored_unit' || z.armorBroken) return false;
    z.armor = 0;
    z.armorBroken = true;
    z.armorStage = 4;
    for (let i = 0; i < z.armorPlates.length; i++) {
      z.armorPlates[i].visible = false;
    }
    if (z.weakPointGlowMat) {
      z.weakPointGlowMat.color.setHex(0xffb844);
      z.weakPointGlowMat.emissive.setHex(0xff5518);
      z.weakPointGlowMat.emissiveIntensity = 5.2;
    }
    if (z.houndLight) {
      z.houndLight.color.setHex(0xff5518);
    }
    z.staggerTimer = Math.max(z.staggerTimer, 0.75);
    this.sound.playArmorBreak();
    this.onArmorBroken?.(z.root.position.x, z.root.position.y + 1.45, z.root.position.z);
    return true;
  }

  public breakAllArmor(): number {
    let broken = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState !== 'DEAD' && z.type === 'armored_unit' && !z.armorBroken) {
        if (this.breakArmor(z)) broken++;
      }
    }
    return broken;
  }

  public applyChill(zombieId: number, duration: number, slowFactor: number, freezeSolid = false): boolean {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.aiState === 'DEAD') return false;
    // Prevent permanent immobilization: while freeze immunity is active, slow still applies but solid freeze is deferred
    const canFreeze = (z.freezeImmunityTimer ?? 0) <= 0;
    const effectiveFreeze = freezeSolid && canFreeze;
    // Ember Hounds thaw 50% faster (both shorter applied chill and faster decay in update)
    const effectiveDuration = z.type === 'ember_hound' ? duration / 1.5 : duration;
    z.chillTimer = Math.max(z.chillTimer, effectiveDuration);
    const maxSlow = effectiveFreeze ? 0.96 : 0.76;
    z.chillStrength = Math.max(z.chillStrength, Math.min(maxSlow, slowFactor));
    if (effectiveFreeze || (canFreeze && z.chillStrength >= 0.88)) {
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

  /**
   * Consumes solid freeze state after a Borealis follow-up shatter hit so targets cannot be infinitely shattered.
   */
  public consumeFreezeShatter(zombieId: number, immunityDuration = 1.25): void {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z) return;
    z.isFrozen = false;
    z.chillTimer = Math.min(z.chillTimer, 0.9);
    z.chillStrength = Math.min(z.chillStrength, 0.45);
    z.freezeImmunityTimer = Math.max(z.freezeImmunityTimer ?? 0, immunityDuration);
    if (z.freezeShell) z.freezeShell.visible = false;
  }

  public pullZombiesToward(
    cx: number,
    cz: number,
    radius: number,
    pullSpeed: number,
    dt: number,
    colliders: AABB[],
    openDoors: Set<string>,
    options?: {
      armoredResistsPull?: boolean;
      interruptAgileLunge?: boolean;
    }
  ): { pulledCount: number; interruptedLunges: number; armoredResisted: number } {
    const radiusSq = radius * radius;
    let pulledCount = 0;
    let interruptedLunges = 0;
    let armoredResisted = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD' || z.entryPhase !== 'in_map') continue;
      const dx = cx - z.root.position.x;
      const dz = cz - z.root.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > radiusSq) continue;

      // Armored Containment Units resist XR-9 Singularity gravity pull displacement
      if (options?.armoredResistsPull && z.type === 'armored_unit') {
        armoredResisted++;
        z.staggerTimer = Math.max(z.staggerTimer, 0.12);
        continue;
      }

      // Interrupt Agile Test Subject (and Hound) lunges during Singularity compression
      if (options?.interruptAgileLunge && (z.type === 'agile_subject' || z.type === 'ember_hound')) {
        if (z.lungeTimer > 0 || z.lungeWindupTimer > 0) {
          z.lungeTimer = 0;
          z.lungeWindupTimer = 0;
          z.lungeHitApplied = true;
          z.staggerTimer = Math.max(z.staggerTimer, 0.36);
          interruptedLunges++;
        }
      }

      pulledCount++;
      const dist = Math.sqrt(dSq);
      if (dist > 0.35) {
        const typePullScale = z.type === 'agile_subject' ? 0.85 : z.type === 'ember_hound' ? 0.80 : 1.0;
        const pullMult = (1.0 - (dist / radius) * 0.45) * typePullScale;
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
        z.totalStuckSeconds = 0;
        z.wanderPath = [];
      }
      z.staggerTimer = Math.max(z.staggerTimer, 0.16);
      z.yaw += dt * 3.8;
    }
    return { pulledCount, interruptedLunges, armoredResisted };
  }

  public applyDamage(
    zombieId: number,
    damage: number,
    isHead: boolean,
    staggerOverride?: number,
    instaKill = false,
    isWeakPoint = false,
    armorOptions?: { armorBonusMult?: number; armorBypassRatio?: number }
  ): {
    hit: boolean;
    killed: boolean;
    headshot: boolean;
    weakPointHit: boolean;
    armorHit: boolean;
    armorBrokenNow: boolean;
    appliedDamage: number;
    wasChilled: boolean;
    wasFrozen: boolean;
    pos: THREE.Vector3;
    canDrop: boolean;
    dropPos: THREE.Vector3;
    enemyType: ZombieType;
  } {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.aiState === 'DEAD') {
      return {
        hit: false,
        killed: false,
        headshot: false,
        weakPointHit: false,
        armorHit: false,
        armorBrokenNow: false,
        appliedDamage: 0,
        wasChilled: false,
        wasFrozen: false,
        pos: new THREE.Vector3(),
        canDrop: false,
        dropPos: new THREE.Vector3(),
        enemyType: 'standard',
      };
    }
    const wasChilled = z.chillTimer > 0;
    const wasFrozen = z.isFrozen;
    const instaEligible = z.type === 'standard' || z.type === 'ember_hound' || z.type === 'agile_subject';
    const hitWeakPoint = isHead || isWeakPoint;

    let appliedDamage = damage;
    let armorHit = false;
    let armorBrokenNow = false;

    if (z.type === 'armored_unit') {
      const baseDmg = instaKill ? Math.round(damage * 2.5) : damage;
      const armorBonusMult = armorOptions?.armorBonusMult ?? 1.0;
      const armorBypassRatio = Math.max(0, Math.min(1, armorOptions?.armorBypassRatio ?? 0));
      if (hitWeakPoint) {
        // Exposed visor / glowing chest core bypasses armor mitigation for full/bonus damage
        appliedDamage = !isHead && isWeakPoint ? Math.round(baseDmg * 1.35) : baseDmg;
        if (z.armor > 0) {
          z.armor = Math.max(0, z.armor - Math.round(baseDmg * 0.25 * armorBonusMult));
          if (z.armor <= 0 && !z.armorBroken) {
            armorBrokenNow = this.breakArmor(z);
          } else {
            this.updateArmorDamageStage(z);
          }
        }
      } else if (z.armor > 0) {
        // Intact containment armor reduces body damage; anti-armor/high-penetration weapons shred or bypass more
        armorHit = true;
        const armorDmg = Math.max(1, Math.round(baseDmg * 0.90 * armorBonusMult));
        const bodyMult = 0.38 + (1.0 - 0.38) * armorBypassRatio;
        appliedDamage = Math.max(1, Math.round(baseDmg * bodyMult));
        z.armor = Math.max(0, z.armor - armorDmg);
        z.armorFlashTimer = 0.16;
        if (z.armor <= 0 && !z.armorBroken) {
          armorBrokenNow = this.breakArmor(z);
        } else {
          this.updateArmorDamageStage(z);
          this.sound.playArmorHit();
        }
      } else {
        // Armor already shattered -> full unmitigated health damage
        appliedDamage = baseDmg;
      }
    } else {
      appliedDamage = instaKill && instaEligible ? Math.max(damage, z.hp) : damage;
    }

    z.nonMeleeDamageTaken += appliedDamage;
    z.hp -= appliedDamage;
    const staggerDur = staggerOverride ?? (hitWeakPoint ? 0.28 : 0.14);
    const staggerScale =
      z.type === 'armored_unit'
        ? armorHit
          ? 0.16
          : 0.42
        : z.type === 'ember_hound'
        ? 0.65
        : z.type === 'agile_subject'
        ? 0.72
        : 1.0;
    z.staggerTimer = Math.max(z.staggerTimer, staggerDur * staggerScale);
    // Directional hit reaction based on hit zone (head snaps back; body twists torso; armored is damped)
    const reactDamp = z.type === 'armored_unit' ? (armorHit ? 0.25 : 0.55) : 1.0;
    z.hitReactTimer = Math.max(z.hitReactTimer ?? 0, (hitWeakPoint ? 0.28 : 0.20) * reactDamp);
    z.hitReactPitch = (hitWeakPoint ? -0.34 : -0.18) * reactDamp;
    z.hitReactRoll = (((z.id + Math.round(z.nonMeleeDamageTaken)) % 2 === 0 ? 1 : -1) * (hitWeakPoint ? 0.14 : 0.22)) * reactDamp;

    if (z.hp <= 0) {
      z.hp = 0;
      z.aiState = 'DEAD';
      z.deathBaseY = z.root.position.y;
      z.deathTimer = z.type === 'ember_hound' ? 0.95 : z.type === 'armored_unit' ? 1.45 : 1.15;
      z.isFrozen = false;
      if (z.chillAura) z.chillAura.visible = false;
      if (z.freezeShell) z.freezeShell.visible = false;
      if (z.type === 'ember_hound') {
        this.sound.playHoundDeath();
      } else if (z.type === 'armored_unit') {
        this.sound.playArmoredDeath();
      } else if (z.type === 'agile_subject') {
        this.sound.playAgileDeath();
      } else {
        this.sound.playZombieDeath();
      }
      this.onEnemyDefeated?.(z);
      const dropInfo = this.getReachableDropPos(z);
      return {
        hit: true,
        killed: true,
        headshot: isHead,
        weakPointHit: hitWeakPoint,
        armorHit,
        armorBrokenNow,
        appliedDamage,
        wasChilled,
        wasFrozen,
        pos: z.root.position.clone(),
        canDrop: dropInfo.canDrop,
        dropPos: dropInfo.pos,
        enemyType: z.type,
      };
    }
    return {
      hit: true,
      killed: false,
      headshot: isHead,
      weakPointHit: hitWeakPoint,
      armorHit,
      armorBrokenNow,
      appliedDamage,
      wasChilled,
      wasFrozen,
      pos: z.root.position.clone(),
      canDrop: false,
      dropPos: z.root.position.clone(),
      enemyType: z.type,
    };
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
      const instaEligible = z.type === 'standard' || z.type === 'ember_hound' || z.type === 'agile_subject';
      let dmg =
        instaKill && instaEligible
          ? Math.max(rawDmg, z.hp)
          : instaKill && z.type === 'armored_unit'
          ? Math.round(rawDmg * 2.2)
          : rawDmg;

      let armorBrokenNow = false;
      if (z.type === 'armored_unit' && z.armor > 0) {
        // Explosives excel at stripping heavy containment armor plates
        const armorDmg = Math.round(dmg * 1.40);
        z.armor = Math.max(0, z.armor - armorDmg);
        z.armorFlashTimer = 0.20;
        dmg = Math.max(1, Math.round(dmg * 0.55));
        if (z.armor <= 0 && !z.armorBroken) {
          armorBrokenNow = this.breakArmor(z);
        } else {
          this.updateArmorDamageStage(z);
        }
      }

      z.nonMeleeDamageTaken += dmg;
      z.hp -= dmg;
      z.staggerTimer = Math.max(z.staggerTimer, z.type === 'armored_unit' ? 0.22 : 0.38);

      if (z.hp <= 0) {
        z.hp = 0;
        z.aiState = 'DEAD';
        z.deathTimer = z.type === 'ember_hound' ? 0.95 : z.type === 'armored_unit' ? 1.45 : 1.15;
        if (z.type === 'ember_hound') {
          this.sound.playHoundDeath();
        } else if (z.type === 'armored_unit') {
          this.sound.playArmoredDeath();
        } else if (z.type === 'agile_subject') {
          this.sound.playAgileDeath();
        } else {
          this.sound.playZombieDeath();
        }
        this.onEnemyDefeated?.(z);
        const dropInfo = this.getReachableDropPos(z);
        results.push({
          zombieId: z.id,
          damage: dmg,
          killed: true,
          becameCrawler: false,
          armorBrokenNow,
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
        const baseProb =
          crawlerChanceOverride !== undefined
            ? crawlerChanceOverride
            : Math.min(0.85, 0.34 + dmgRatio * 0.52);
        const prob = Math.max(0, Math.min(1, baseProb * this.balanceConfig.crawlerTransformChanceMult));
        if (Math.random() < prob) {
          becameCrawler = this.transformToCrawler(z);
        }
      }

      results.push({
        zombieId: z.id,
        damage: dmg,
        killed: false,
        becameCrawler,
        armorBrokenNow,
        pos: z.root.position.clone(),
        canDrop: false,
        dropPos: z.root.position.clone(),
        enemyType: z.type,
      });
    }

    return results;
  }

  /**
   * Applies melee damage to a zombie, Ember Hound, Armored Containment Unit, or Agile Test Subject.
   * Preserves exact round-based knife scaling for standard zombies, respects armor on Armored Units,
   * and triggers instant 1-hit elimination while Insta-Kill is active on eligible enemies.
   */
  public applyMeleeDamage(
    zombieId: number,
    melee: MeleeWeaponDef,
    currentRound: number,
    knockbackDir: THREE.Vector3,
    colliders: AABB[],
    openDoors: Set<string>,
    instaKill = false
  ): {
    hit: boolean;
    killed: boolean;
    armorHit: boolean;
    armorBrokenNow: boolean;
    damage: number;
    hitsTaken: number;
    pos: THREE.Vector3;
    canDrop: boolean;
    dropPos: THREE.Vector3;
    enemyType: ZombieType;
  } {
    const z = this.zombies.find((item) => item.id === zombieId);
    if (!z || z.aiState === 'DEAD') {
      return {
        hit: false,
        killed: false,
        armorHit: false,
        armorBrokenNow: false,
        damage: 0,
        hitsTaken: 0,
        pos: new THREE.Vector3(),
        canDrop: false,
        dropPos: new THREE.Vector3(),
        enemyType: 'standard',
      };
    }

    const round = Math.max(1, Math.floor(currentRound));
    let damage: number;
    let armorHit = false;
    let armorBrokenNow = false;
    const instaEligible = z.type === 'standard' || z.type === 'ember_hound' || z.type === 'agile_subject';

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
    } else if (z.type === 'armored_unit' && z.armor > 0) {
      z.knifeHitsTaken += 1;
      armorHit = true;
      const rawMelee = instaKill ? melee.baseDamage * 2.2 : melee.baseDamage;
      z.armor = Math.max(0, z.armor - Math.round(rawMelee * 0.75));
      damage = Math.max(1, Math.round(rawMelee * 0.35));
      z.hp -= damage;
      z.armorFlashTimer = 0.14;
      if (z.armor <= 0 && !z.armorBroken) {
        armorBrokenNow = this.breakArmor(z);
      } else {
        this.sound.playArmorHit();
      }
    } else {
      z.knifeHitsTaken += 1;
      damage = instaKill ? Math.round(melee.baseDamage * 2.2) : melee.baseDamage;
      z.hp -= damage;
    }

    z.staggerTimer = Math.max(z.staggerTimer, z.type === 'armored_unit' ? 0.18 : 0.42);
    z.meleeFlinchTimer = z.type === 'armored_unit' ? 0.18 : 0.38;
    z.meleeFlinchSide = z.knifeHitsTaken % 2 === 0 ? -1 : 1;
    z.attackCooldown = Math.max(z.attackCooldown, 0.36);

    if (z.entryPhase === 'in_map' && melee.knockback > 0) {
      const kx = knockbackDir.x;
      const kz = knockbackDir.z;
      const kLen = Math.hypot(kx, kz);
      if (kLen > 0.001) {
        const kbDist =
          z.type === 'armored_unit'
            ? melee.knockback * 0.25
            : z.isCrawler
            ? melee.knockback * 0.55
            : melee.knockback;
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
      z.deathTimer = z.type === 'ember_hound' ? 0.95 : z.type === 'armored_unit' ? 1.45 : 1.15;
      if (z.type === 'ember_hound') {
        this.sound.playHoundDeath();
      } else if (z.type === 'armored_unit') {
        this.sound.playArmoredDeath();
      } else if (z.type === 'agile_subject') {
        this.sound.playAgileDeath();
      } else {
        this.sound.playZombieDeath();
      }
      this.onEnemyDefeated?.(z);
      const dropInfo = this.getReachableDropPos(z);
      return {
        hit: true,
        killed: true,
        armorHit,
        armorBrokenNow,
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
      armorHit,
      armorBrokenNow,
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
      this.onEnemyDefeated?.(z);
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
    openDoors: Set<string>,
    playerFeetY = 0
  ): [number, number] {
    const minDist = ZOMBIE_PLAYER_MIN_DIST;
    const minDistSq = minDist * minDist;
    let totalPushX = 0;
    let totalPushZ = 0;

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD' || z.entryPhase !== 'in_map') continue;
      if (Math.abs(z.root.position.y - playerFeetY) > 1.35) continue;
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
      return resolveCircleColliders(nx, nz, PLAYER_RADIUS, colliders, openDoors, playerFeetY, playerFeetY + 1.7);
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
        const maxDeath = z.type === 'ember_hound' ? 0.95 : z.type === 'armored_unit' ? 1.45 : 1.15;
        const p = Math.min(1, Math.max(0, 1 - z.deathTimer / maxDeath));
        const ease = p * p * (3 - 2 * p);
        if (z.type === 'ember_hound') {
          // Grounded canine collapse onto its side while ember wisps rise and dissipate
          z.root.rotation.z = ease * (Math.PI * 0.46) * z.flankSign;
          z.root.position.y = Math.max(-0.04, -ease * 0.04);
          if (z.head) z.head.rotation.x = THREE.MathUtils.lerp(z.head.rotation.x, 0.25, 0.16);
          if (z.frontLeftLeg) z.frontLeftLeg.rotation.x = THREE.MathUtils.lerp(z.frontLeftLeg.rotation.x, 0.45, 0.16);
          if (z.frontRightLeg) z.frontRightLeg.rotation.x = THREE.MathUtils.lerp(z.frontRightLeg.rotation.x, -0.25, 0.16);
          for (let f = 0; f < z.flameParticles.length; f++) {
            const fp = z.flameParticles[f];
            fp.mesh.position.y = fp.baseY + p * 0.45;
            fp.mesh.scale.setScalar(Math.max(0.01, (1 - p) * 1.1));
          }
        } else if (z.isCrawler) {
          if (z.torso) {
            z.torso.position.y = THREE.MathUtils.lerp(0.24, 0.10, ease);
            z.torso.rotation.x = THREE.MathUtils.lerp(1.24, 1.54, ease);
          }
          if (z.head) z.head.rotation.x = THREE.MathUtils.lerp(-0.82, -0.10, ease);
          if (z.leftArm) z.leftArm.rotation.z = THREE.MathUtils.lerp(z.leftArm.rotation.z, 0.55, 0.15);
          if (z.rightArm) z.rightArm.rotation.z = THREE.MathUtils.lerp(z.rightArm.rotation.z, -0.55, 0.15);
        } else {
          // Grounded articulated fall with 3 controlled variations (backward crumple, sideways collapse, forward slump)
          const baseY = z.deathBaseY ?? 0;
          const style = z.deathStyle ?? (z.id % 3);
          const slump = Math.min(1, p * 2.2);
          // Smooth gravity acceleration curve (starts slow losing balance, lands firmly without bouncing)
          const fallEase = Math.min(1, p < 0.65 ? (p / 0.65) * (p / 0.65) : 1 - Math.pow(1 - (p - 0.65) / 0.35, 2) * 0.04);
          if (style === 1) {
            // Sideways collapse onto hip/shoulder
            z.root.rotation.x = -fallEase * 0.34;
            z.root.rotation.z = fallEase * (Math.PI * 0.46) * z.flankSign;
            z.root.position.y = Math.max(baseY + 0.02, baseY + 0.10 * (1 - fallEase));
          } else if (style === 2 && z.type !== 'armored_unit') {
            // Forward knee-buckle slump onto chest
            z.root.rotation.x = fallEase * (Math.PI * 0.47);
            z.root.rotation.z = fallEase * 0.12 * z.flankSign;
            z.root.position.y = Math.max(baseY + 0.02, baseY + 0.08 * (1 - fallEase));
          } else {
            // Backward crumple with natural hip-drop
            z.root.rotation.x = -fallEase * (Math.PI * 0.47);
            z.root.rotation.z = fallEase * 0.16 * z.flankSign;
            z.root.position.y = Math.max(baseY + 0.02, baseY + 0.08 * (1 - fallEase));
          }
          if (z.head) z.head.rotation.x = THREE.MathUtils.lerp(z.head.rotation.x, (style === 2 ? 0.32 : -0.35) * slump, 0.18);
          if (z.leftArm) {
            z.leftArm.rotation.x = THREE.MathUtils.lerp(z.leftArm.rotation.x, style === 2 ? -0.95 : -0.32, 0.16);
            z.leftArm.rotation.z = THREE.MathUtils.lerp(z.leftArm.rotation.z, 0.44, 0.16);
          }
          if (z.rightArm) {
            z.rightArm.rotation.x = THREE.MathUtils.lerp(z.rightArm.rotation.x, style === 2 ? -0.82 : -0.18, 0.16);
            z.rightArm.rotation.z = THREE.MathUtils.lerp(z.rightArm.rotation.z, -0.48, 0.16);
          }
          if (z.leftLeg) z.leftLeg.rotation.x = THREE.MathUtils.lerp(z.leftLeg.rotation.x, 0.24 * slump, 0.16);
          if (z.rightLeg) z.rightLeg.rotation.x = THREE.MathUtils.lerp(z.rightLeg.rotation.x, -0.16 * slump, 0.16);
        }
        if (z.deathTimer <= 0) {
          this.disposeZombie(z);
          this.zombies.splice(i, 1);
        }
        continue;
      }

      if (z.staggerTimer > 0) z.staggerTimer = Math.max(0, z.staggerTimer - dt);
      if (z.meleeFlinchTimer > 0) z.meleeFlinchTimer = Math.max(0, z.meleeFlinchTimer - dt);
      if ((z.hitReactTimer ?? 0) > 0) z.hitReactTimer = Math.max(0, (z.hitReactTimer ?? 0) - dt);
      if ((z.crawlerDropTimer ?? 0) > 0) z.crawlerDropTimer = Math.max(0, (z.crawlerDropTimer ?? 0) - dt);
      if ((z.freezeImmunityTimer ?? 0) > 0) {
        z.freezeImmunityTimer = Math.max(0, (z.freezeImmunityTimer ?? 0) - dt);
      }
      if (z.chillTimer > 0) {
        // Ember Hounds thaw 50% faster than standard targets
        const thawRate = z.type === 'ember_hound' ? 1.5 : 1.0;
        z.chillTimer = Math.max(0, z.chillTimer - dt * thawRate);
        if (z.chillAura) {
          z.chillAura.rotation.y += dt * (z.isFrozen ? 0.6 : 2.4);
        }
        if (z.chillTimer <= 0) {
          if (z.isFrozen) {
            this.sound.playCryoThaw();
            z.freezeImmunityTimer = Math.max(z.freezeImmunityTimer ?? 0, 1.25);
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

      if (z.armorFlashTimer > 0) z.armorFlashTimer = Math.max(0, z.armorFlashTimer - dt);
      z.groanTimer -= dt;
      if (z.groanTimer <= 0) {
        z.groanTimer =
          z.type === 'ember_hound' || z.type === 'agile_subject'
            ? 2.4 + Math.random() * 3.0
            : z.type === 'armored_unit'
            ? 3.6 + Math.random() * 4.0
            : 4.5 + Math.random() * 6.5;
        const dToPlayer = Math.hypot(playerX - z.root.position.x, playerZ - z.root.position.z);
        if (dToPlayer < 18) {
          if (z.type === 'ember_hound') {
            this.sound.playHoundGrowl();
          } else if (z.type === 'armored_unit') {
            this.sound.playArmoredGroan();
          } else if (z.type === 'agile_subject') {
            this.sound.playAgileHiss();
          } else {
            this.sound.playZombieGroan();
          }
        }
      }

      const chillMult = z.chillTimer > 0 ? 1 - z.chillStrength : 1.0;
      const speedMult = (z.meleeFlinchTimer > 0 ? 0.15 : z.staggerTimer > 0 ? 0.35 : 1.0) * chillMult;

      if (z.entryPhase !== 'in_map' && z.window) {
        z.entryStuckTimer += dt;
        // Safeguard 1: if a zombie/crawler is delayed > 11s in window entry with open planks, complete entry cleanly inside room
        if (z.entryStuckTimer > 11.0 && z.window.planks <= 0) {
          const win = z.window;
          const endX = win.x + win.inwardX * 1.15;
          const endZ = win.z + win.inwardZ * 1.15;
          const [rx, rz] = resolveCircleColliders(endX, endZ, ZOMBIE_RADIUS, colliders, openDoors);
          z.root.position.set(rx, 0, rz);
          z.entryPhase = 'in_map';
          z.entryStuckTimer = 0;
          z.lastCheckX = rx;
          z.lastCheckZ = rz;
          z.stuckTimer = 0;
          z.totalStuckSeconds = 0;
          z.aiState = playerDowned ? 'WANDER' : 'CHASE';
          activeInMap.push(z);
          continue;
        }
        // Safeguard 2: if a crawler or zombie stalls > 12s while approaching the window, advance cleanly to barricade
        if (z.entryPhase === 'approaching_window' && z.entryStuckTimer > 12.0) {
          const win = z.window;
          z.root.position.set(win.x - win.inwardX * 0.78, 0, win.z - win.inwardZ * 0.78);
          z.entryStuckTimer = 0;
          if (win.planks > 0) {
            z.entryPhase = 'breaking_barricade';
            z.breakTimer = 0.85;
          } else if (!this.isWindowBusyClimbing(win.id, z.id)) {
            z.entryPhase = 'climbing_in';
            z.climbProgress = 0;
          }
        }
      }

      if (z.entryPhase === 'approaching_window' && z.window) {
        const win = z.window;
        const waypoints =
          win.approachWaypoints && win.approachWaypoints.length > 0
            ? win.approachWaypoints
            : [{ x: win.x - win.inwardX * 0.78, y: 0, z: win.z - win.inwardZ * 0.78 }];
        const wpIdx = Math.min(z.approachWaypointIdx ?? 0, waypoints.length - 1);
        const wp = waypoints[wpIdx];
        const dx = wp.x - z.root.position.x;
        const dy = wp.y - z.root.position.y;
        const dz = wp.z - z.root.position.z;
        const dist3d = Math.hypot(dx, dy, dz);
        const isLastWp = wpIdx >= waypoints.length - 1;
        const reachThreshold = isLastWp ? 0.25 : 0.22;

        if (dist3d < reachThreshold) {
          if (!isLastWp) {
            z.root.position.y = wp.y;
            z.approachWaypointIdx = wpIdx + 1;
          } else {
            z.root.position.y = 0;
            if (win.planks > 0) {
              z.entryPhase = 'breaking_barricade';
              z.breakTimer = 0.85;
            } else if (!this.isWindowBusyClimbing(win.id, z.id)) {
              z.entryPhase = 'climbing_in';
              z.climbProgress = 0;
            }
          }
        } else {
          const isClimbingUp = dy > 0.08 || z.root.position.y < -0.04;
          const moveScale = isClimbingUp ? 0.68 : 0.88;
          const step = Math.min(dist3d, Math.max(0.85, z.speed) * moveScale * speedMult * dt);
          z.root.position.x += (dx / dist3d) * step;
          z.root.position.y += (dy / dist3d) * step;
          z.root.position.z += (dz / dist3d) * step;
          const horizDist = Math.hypot(dx, dz);
          if (horizDist > 0.04) {
            const targetYaw = Math.atan2(dx, dz);
            let diff = targetYaw - z.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            z.yaw += diff * Math.min(1, dt * 8.5);
          }
          z.walkPhase += dt * Math.max(1.2, z.speed) * (isClimbingUp ? 3.2 : 2.8);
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
          z.entryStuckTimer = 0; // Actively breaking planks is not stuck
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
          z.entryStuckTimer = 0;
          z.lastCheckX = rx;
          z.lastCheckZ = rz;
          z.stuckTimer = 0;
          z.totalStuckSeconds = 0;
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
        if (z.flankFlipTimer <= 0 && z.type === 'agile_subject') {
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
        z.type === 'armored_unit'
          ? 2.25
          : z.type === 'agile_subject'
          ? 2.55
          : z.movementType === 'sprinter' && z.type === 'standard'
          ? 1.45
          : attackRange;

      // Require wall line-of-sight so enemies NEVER attack through walls or closed doors
      const hasAttackLOS =
        !lured &&
        distToTarget <= effectiveAttackRange + 0.55 &&
        navGrid.hasLineOfSight(z.root.position.x, z.root.position.z, playerX, playerZ, 0.14, true);

      // State transitions between CHASE and ATTACK (never attack the player while lured or behind walls)
      if (!lured) {
        if (z.aiState === 'CHASE' && distToTarget <= effectiveAttackRange && hasAttackLOS) {
          z.aiState = 'ATTACK';
        } else if (
          z.aiState === 'ATTACK' &&
          z.lungeTimer <= 0 &&
          z.lungeWindupTimer <= 0 &&
          z.slamWindupTimer <= 0 &&
          (distToTarget > effectiveAttackRange + 0.35 || !hasAttackLOS)
        ) {
          z.aiState = 'CHASE';
        }
      } else {
        z.aiState = 'CHASE';
        z.lungeTimer = 0;
        z.lungeWindupTimer = 0;
        z.slamWindupTimer = 0;
      }

      // === STATE: ATTACK ===
      if (z.aiState === 'ATTACK') {
        const targetYaw = Math.atan2(dxP, dzP);
        let diff = targetYaw - z.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        z.yaw += diff * Math.min(1, dt * (z.type === 'ember_hound' || z.type === 'agile_subject' ? 14 : 10));

        if (z.type === 'armored_unit') {
          // ARMORED CONTAINMENT UNIT: Readable Telegraphed Heavy Seismic Ground Slam
          if (z.slamWindupTimer > 0) {
            z.slamWindupTimer = Math.max(0, z.slamWindupTimer - dt);
            z.attackAnim = 0.55 + (1 - z.slamWindupTimer / 0.62) * 0.45;
            if (z.slamWindupTimer <= 0) {
              z.attackCooldown = 2.10;
              z.attackAnim = 1.0;
              this.sound.playArmoredSlam();
              this.onArmoredSlam?.(z.root.position.x, z.root.position.z, 2.65);
              const curDist = Math.hypot(playerX - z.root.position.x, playerZ - z.root.position.z);
              const slamLOS = navGrid.hasLineOfSight(z.root.position.x, z.root.position.z, playerX, playerZ, 0.14, true);
              if (curDist <= 2.65 && slamLOS && !playerDowned && playerRecoveryTimer <= 0) {
                onPlayerHit(z.attackDamage);
              }
            }
          } else if (z.attackCooldown <= 0 && playerRecoveryTimer <= 0 && hasAttackLOS) {
            z.slamWindupTimer = 0.62;
            z.attackAnim = 0.55;
            this.sound.playArmoredGroan();
          }
        } else if (z.type === 'agile_subject') {
          // EXPERIMENTAL STALKER (AGILE SUBJECT): Readable Crouch Telegraph -> Collision-Clamped Lunge Slash
          if (z.lungeWindupTimer > 0) {
            z.lungeWindupTimer = Math.max(0, z.lungeWindupTimer - dt);
            if (z.lungeWindupTimer <= 0) {
              const curDx = playerX - z.root.position.x;
              const curDz = playerZ - z.root.position.z;
              const len = Math.max(0.001, Math.hypot(curDx, curDz));
              z.lungeDirX = curDx / len;
              z.lungeDirZ = curDz / len;
              z.lungeDuration = 0.36;
              z.lungeTimer = z.lungeDuration;
              z.lungeHitApplied = false;
              z.attackCooldown = 1.30;
              z.attackAnim = 1.0;
              this.sound.playAgileLunge();
            }
          } else if (z.lungeTimer > 0) {
            z.lungeTimer = Math.max(0, z.lungeTimer - dt);
            const lungeP = 1 - z.lungeTimer / Math.max(0.01, z.lungeDuration);
            if (lungeP < 0.72) {
              const leapSpeed = 6.6 * (1 - lungeP * 0.5);
              const nextX = z.root.position.x + z.lungeDirX * leapSpeed * dt;
              const nextZ = z.root.position.z + z.lungeDirZ * leapSpeed * dt;
              const [rx, rz] = resolveCircleColliders(
                nextX,
                nextZ,
                ZOMBIE_RADIUS,
                colliders,
                openDoors,
                z.root.position.y,
                z.root.position.y + 1.7
              );
              if (!getSurfaceHeightAt || getSurfaceHeightAt(rx, rz) <= getSurfaceHeightAt(z.root.position.x, z.root.position.z) + 0.68) {
                z.root.position.x = rx;
                z.root.position.z = rz;
              }
            }
            if (!z.lungeHitApplied && lungeP >= 0.28 && lungeP <= 0.80) {
              const curDist = Math.hypot(playerX - z.root.position.x, playerZ - z.root.position.z);
              const lungeLOS = navGrid.hasLineOfSight(z.root.position.x, z.root.position.z, playerX, playerZ, 0.14, true);
              if (curDist <= 1.85 && lungeLOS && !playerDowned && playerRecoveryTimer <= 0) {
                z.lungeHitApplied = true;
                onPlayerHit(z.attackDamage);
              }
            }
          } else if (z.attackCooldown <= 0 && playerRecoveryTimer <= 0 && distToTarget <= effectiveAttackRange + 0.10 && hasAttackLOS) {
            // Brief 0.26s readable crouch & hiss telegraph before leaping
            z.lungeWindupTimer = 0.26;
            this.sound.playAgileHiss();
          }
        } else if (z.type === 'ember_hound') {
          // EMBER HOUND LUNGING ATTACK
          if (z.lungeTimer > 0) {
            z.lungeTimer = Math.max(0, z.lungeTimer - dt);
            const lungeP = 1 - z.lungeTimer / Math.max(0.01, z.lungeDuration);
            if (lungeP < 0.72) {
              const leapSpeed = 6.0 * (1 - lungeP * 0.55);
              const nextX = z.root.position.x + z.lungeDirX * leapSpeed * dt;
              const nextZ = z.root.position.z + z.lungeDirZ * leapSpeed * dt;
              const [rx, rz] = resolveCircleColliders(
                nextX,
                nextZ,
                ZOMBIE_RADIUS,
                colliders,
                openDoors,
                z.root.position.y,
                z.root.position.y + 1.4
              );
              if (!getSurfaceHeightAt || getSurfaceHeightAt(rx, rz) <= getSurfaceHeightAt(z.root.position.x, z.root.position.z) + 0.68) {
                z.root.position.x = rx;
                z.root.position.z = rz;
              }
            }
            if (!z.lungeHitApplied && lungeP >= 0.30 && lungeP <= 0.78) {
              const curDist = Math.hypot(playerX - z.root.position.x, playerZ - z.root.position.z);
              const lungeLOS = navGrid.hasLineOfSight(z.root.position.x, z.root.position.z, playerX, playerZ, 0.14, true);
              if (curDist <= 1.90 && lungeLOS && !playerDowned && playerRecoveryTimer <= 0 && this.houndGlobalHitCooldown <= 0) {
                z.lungeHitApplied = true;
                this.houndGlobalHitCooldown = 0.48;
                onPlayerHit(z.attackDamage);
              }
            }
          } else if (z.attackCooldown <= 0 && playerRecoveryTimer <= 0 && distToTarget <= attackRange + 0.15 && hasAttackLOS) {
            const len = Math.max(0.001, distToTarget);
            z.lungeDirX = dxP / len;
            z.lungeDirZ = dzP / len;
            z.lungeDuration = 0.42;
            z.lungeTimer = z.lungeDuration;
            z.lungeHitApplied = false;
            z.attackCooldown = 1.45;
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
                openDoors,
                z.root.position.y,
                z.root.position.y + 1.4
              );
              if (!getSurfaceHeightAt || getSurfaceHeightAt(rx, rz) <= getSurfaceHeightAt(z.root.position.x, z.root.position.z) + 0.68) {
                z.root.position.x = rx;
                z.root.position.z = rz;
              }
              z.walkPhase += dt * z.speed * 1.8;
            }
          }
        } else if (z.attackCooldown <= 0 && playerRecoveryTimer <= 0 && hasAttackLOS) {
          z.attackCooldown = z.isCrawler ? 1.30 : z.movementType === 'sprinter' ? 0.95 : 1.15;
          z.attackAnim = 1.0;
          this.sound.playZombieAttack();
          onPlayerHit(z.attackDamage);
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
            openDoors,
            z.root.position.y,
            z.root.position.y + 1.7
          );
          if (!getSurfaceHeightAt || getSurfaceHeightAt(rx, rz) <= getSurfaceHeightAt(z.root.position.x, z.root.position.z) + 0.68) {
            z.root.position.x = rx;
            z.root.position.z = rz;
          }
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

      // Armored Containment Unit charge burst in medium range with LOS
      if (
        z.type === 'armored_unit' &&
        !lured &&
        z.chargeTimer <= 0 &&
        z.chargeCooldown <= 0 &&
        distToTarget >= 3.4 &&
        distToTarget <= 7.8 &&
        navGrid.hasLineOfSight(z.root.position.x, z.root.position.z, targetX, targetZ, 0.42)
      ) {
        z.chargeTimer = 1.15;
        z.chargeCooldown = 6.5;
        this.sound.playArmoredGroan();
      }

      let dirX = 0;
      let dirZ = 0;
      // Follow A* recovery path if active (navigates cleanly around furniture, doorways, stairs)
      // Immediately reacquire live flow field if the target moved far from the recovery path's destination
      if (z.recoveryPath.length > 0) {
        const lastWp = z.recoveryPath[z.recoveryPath.length - 1];
        if (Math.hypot(targetX - lastWp[0], targetZ - lastWp[1]) > 5.5) {
          z.recoveryPath = [];
          z.recoveryWaypointIdx = 0;
        }
      }
      if (z.recoveryPath.length > 0 && z.recoveryWaypointIdx < z.recoveryPath.length) {
        let wp = z.recoveryPath[z.recoveryWaypointIdx];
        let wx = wp[0] - z.root.position.x;
        let wz = wp[1] - z.root.position.z;
        let wDist = Math.hypot(wx, wz);
        while (wDist < 0.62 && z.recoveryWaypointIdx < z.recoveryPath.length - 1) {
          z.recoveryWaypointIdx++;
          wp = z.recoveryPath[z.recoveryWaypointIdx];
          wx = wp[0] - z.root.position.x;
          wz = wp[1] - z.root.position.z;
          wDist = Math.hypot(wx, wz);
        }
        if (wDist < 0.62 && z.recoveryWaypointIdx >= z.recoveryPath.length - 1) {
          z.recoveryPath = [];
          z.recoveryWaypointIdx = 0;
          [dirX, dirZ] = navGrid.getDirection(z.root.position.x, z.root.position.z, targetX, targetZ);
        } else if (wDist > 0.01) {
          dirX = wx / wDist;
          dirZ = wz / wDist;
        }
      } else {
        [dirX, dirZ] = navGrid.getDirection(z.root.position.x, z.root.position.z, targetX, targetZ);
      }

      // Agile Test Subject aggressive weaving flank; standard natural flanking spread
      if (z.recoveryPath.length === 0) {
        if (z.type === 'agile_subject' && distToTarget < 9.5 && distToTarget > 2.0) {
          const weaveWeight = 0.42 * Math.min(1, (distToTarget - 1.8) / 4.0);
          dirX += -dirZ * z.flankSign * weaveWeight;
          dirZ += dirX * z.flankSign * weaveWeight;
        } else if (distToTarget < 4.5 && distToTarget > 1.35) {
          const flankWeight = (1 - (distToTarget - 1.35) / 3.15) * 0.28;
          const perpX = -dirZ * z.flankSign;
          const perpZ = dirX * z.flankSign;
          dirX += perpX * flankWeight;
          dirZ += perpZ * flankWeight;
        }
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

      // Multi-stage stuck detection & recovery (guarantees crawlers & zombies never stall a round)
      z.stuckTimer += dt;
      if (z.stuckTimer >= 0.70) {
        const moved = Math.hypot(z.root.position.x - z.lastCheckX, z.root.position.z - z.lastCheckZ);
        const minExpectedMove = z.isCrawler ? 0.09 : 0.14;
        if (moved < minExpectedMove && distToTarget > 1.8 && z.staggerTimer <= 0 && !z.isFrozen) {
          z.totalStuckSeconds += z.stuckTimer;
          if (z.totalStuckSeconds >= 4.2) {
            // Stage 3: Relocate cleanly to nearest walkable nav cell clear of geometry
            const [safeX, safeZ] = navGrid.findNearestWalkablePoint(z.root.position.x, z.root.position.z, 0.45);
            z.root.position.x = safeX;
            z.root.position.z = safeZ;
            z.recoveryPath = navGrid.findPath(safeX, safeZ, targetX, targetZ);
            z.recoveryWaypointIdx = 0;
            z.totalStuckSeconds = 0;
            this.onZombieStuck?.(z.id, safeX, safeZ);
          } else if (z.totalStuckSeconds >= 2.0) {
            // Stage 2: Compute A* path around doors, furniture, stairs, and narrow passages
            const path = navGrid.findPath(z.root.position.x, z.root.position.z, targetX, targetZ);
            if (path.length > 0) {
              z.recoveryPath = path;
              z.recoveryWaypointIdx = 0;
            }
            z.unstuckTimer = 0.55;
            z.flankSign = -z.flankSign;
            z.unstuckDirX = -dirZ * z.flankSign;
            z.unstuckDirZ = dirX * z.flankSign;
          } else {
            // Stage 1: Tangential sidestep nudge
            z.unstuckTimer = 0.45;
            z.flankSign = -z.flankSign;
            z.unstuckDirX = -dirZ * z.flankSign;
            z.unstuckDirZ = dirX * z.flankSign;
          }
        } else {
          z.totalStuckSeconds = Math.max(0, z.totalStuckSeconds - 0.5);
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

      const chargeMult = z.type === 'armored_unit' && z.chargeTimer > 0 ? 1.45 : 1.0;
      const moveSpeed = z.speed * chargeMult * speedMult;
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

      const phaseScale = z.isCrawler ? 4.4 : z.movementType === 'sprinter' ? 3.25 : 2.8;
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
    const flameBudget =
      this.particleQuality === 'minimal' ? 0 : this.particleQuality === 'low' ? 2 : this.particleQuality === 'medium' ? 4 : 6;
    const smoothRate = 1 - Math.exp(-14 * Math.min(dt, 0.05));
    const fastRate = 1 - Math.exp(-20 * Math.min(dt, 0.05));
    const lerp = THREE.MathUtils.lerp;

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.aiState === 'DEAD') continue;

      z.root.rotation.y = z.yaw;
      const baseFloorY =
        getSurfaceHeightAt && z.entryPhase === 'in_map'
          ? getSurfaceHeightAt(z.root.position.x, z.root.position.z)
          : 0;

      // Track actual horizontal motion to eliminate foot sliding when stopped, attacking, or blocked
      const movedDist = Math.hypot(z.root.position.x - z.prevWorldX, z.root.position.z - z.prevWorldZ);
      z.prevWorldX = z.root.position.x;
      z.prevWorldZ = z.root.position.z;
      const actualSpeed = dt > 1e-4 ? movedDist / dt : 0;
      const targetStrideBlend =
        z.isFrozen
          ? 0
          : Math.min(1, actualSpeed / Math.max(0.48, z.speed * 0.52));
      z.strideBlend = lerp(z.strideBlend, targetStrideBlend, smoothRate);

      // Compute smooth turn banking from yaw delta (gives grounded momentum when cornering)
      let yawDelta = z.yaw - (z.prevYaw ?? z.yaw);
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      z.prevYaw = z.yaw;
      const targetBank = THREE.MathUtils.clamp((dt > 1e-4 ? yawDelta / dt : 0) * 0.045, -0.14, 0.14);
      z.turnBank = lerp(z.turnBank ?? 0, targetBank, smoothRate);

      // Distance-based LOD throttling for decorative limb animations only (movement, hitboxes, AI stay 100% full-rate)
      const dxP = z.root.position.x - playerX;
      const dzP = z.root.position.z - playerZ;
      const distSqToPlayer = dxP * dxP + dzP * dzP;
      const lodDistSq = this.simplifiedEffects ? 14 * 14 : 24 * 24;
      if (distSqToPlayer > lodDistSq && z.attackAnim <= 0 && z.lungeTimer <= 0 && z.lungeWindupTimer <= 0 && ((this.animFrameCounter + z.id) & 1) !== 0) {
        if (z.entryPhase === 'in_map' || z.entryPhase === 'approaching_window') {
          z.root.position.y = baseFloorY;
        }
        continue;
      }

      const cadence = z.animCadence ?? (0.94 + (z.id % 5) * 0.03);
      const postureBias = z.postureLean ?? 0;
      const headBias = z.headTiltBias ?? (z.flankSign * 0.05);
      const idlePhase = nowSec * (1.85 * cadence) + (z.idlePhaseOffset ?? (z.id * 1.618));
      const sb = z.strideBlend;
      const idleWeight = 1 - sb;
      const phase = z.walkPhase * cadence;
      const stride = Math.sin(phase) * sb;
      const strideCos = Math.cos(phase) * sb;
      const flinch = z.meleeFlinchTimer > 0 ? Math.sin((z.meleeFlinchTimer / 0.38) * Math.PI) : 0;
      const hitReactWave = (z.hitReactTimer ?? 0) > 0 ? Math.sin(Math.min(1, (z.hitReactTimer ?? 0) / 0.24) * Math.PI) : 0;
      const hitPitch = (z.hitReactPitch ?? 0) * hitReactWave;
      const hitRoll = (z.hitReactRoll ?? 0) * hitReactWave;
      const staggerTilt = (z.staggerTimer > 0 ? -0.24 * Math.min(1, z.staggerTimer / 0.24) : 0) - flinch * 0.32 + hitPitch;
      const bank = z.turnBank ?? 0;

      // Two-phase reaching/lunging attack curve (brief wind-up pull back -> snapping reach -> follow-through)
      const atkP = 1 - z.attackAnim; // 0 at start, 1 at end
      const attackReach =
        z.attackAnim <= 0
          ? 0
          : atkP < 0.24
            ? -Math.sin((atkP / 0.24) * Math.PI * 0.5) * 0.26
            : Math.sin(((atkP - 0.24) / 0.76) * Math.PI) * 1.18;

      if (z.type === 'ember_hound') {
        const isLunging = z.lungeTimer > 0;
        const lungeP = isLunging ? 1 - z.lungeTimer / Math.max(0.01, z.lungeDuration) : 0;
        const lungeArc = isLunging ? Math.sin(lungeP * Math.PI) : 0;
        const gallopBounce = isLunging ? lungeArc * 0.44 : Math.abs(Math.sin(z.walkPhase)) * 0.068 * sb;
        z.root.position.y = baseFloorY + gallopBounce;

        const targetFrontL = isLunging ? -0.88 * lungeArc : Math.sin(z.walkPhase) * 0.78 * sb;
        const targetFrontR = isLunging ? -0.88 * lungeArc : Math.sin(z.walkPhase + 0.38) * 0.78 * sb;
        const targetBackL = isLunging ? 0.82 * lungeArc : Math.sin(z.walkPhase + 2.35) * 0.80 * sb;
        const targetBackR = isLunging ? 0.82 * lungeArc : Math.sin(z.walkPhase + 2.72) * 0.80 * sb;
        if (z.frontLeftLeg) z.frontLeftLeg.rotation.x = lerp(z.frontLeftLeg.rotation.x, targetFrontL, fastRate);
        if (z.frontRightLeg) z.frontRightLeg.rotation.x = lerp(z.frontRightLeg.rotation.x, targetFrontR, fastRate);
        if (z.backLeftLeg) z.backLeftLeg.rotation.x = lerp(z.backLeftLeg.rotation.x, targetBackL, fastRate);
        if (z.backRightLeg) z.backRightLeg.rotation.x = lerp(z.backRightLeg.rotation.x, targetBackR, fastRate);

        if (z.torso) {
          z.torso.position.y = z.torsoBaseY;
          const tRx = isLunging
            ? lerp(-0.26, 0.22, lungeP) + staggerTilt * 0.35
            : Math.cos(z.walkPhase) * 0.12 * sb + staggerTilt * 0.45;
          z.torso.rotation.x = lerp(z.torso.rotation.x, tRx, smoothRate);
          z.torso.rotation.y = lerp(z.torso.rotation.y, flinch * 0.28 * z.meleeFlinchSide, fastRate);
          z.torso.rotation.z = lerp(z.torso.rotation.z, stride * 0.05 + bank * 0.7 + flinch * 0.12 * z.meleeFlinchSide, smoothRate);
        }
        if (z.head) {
          const hRx = isLunging ? -0.16 + lungeArc * 0.24 : -0.06 + staggerTilt * 0.35;
          z.head.rotation.x = lerp(z.head.rotation.x, hRx, smoothRate);
          z.head.rotation.y = lerp(z.head.rotation.y, Math.sin(z.walkPhase * 0.5) * 0.07 * sb, smoothRate);
        }
        if (z.tail) {
          z.tail.rotation.y = lerp(z.tail.rotation.y, Math.sin(z.walkPhase * 1.3 + nowSec * 2.5) * 0.28, smoothRate);
          z.tail.rotation.x = lerp(z.tail.rotation.x, isLunging ? -0.32 : Math.cos(z.walkPhase) * 0.14 * sb, smoothRate);
        }

        // Restrained rising ember wisps
        for (let f = 0; f < z.flameParticles.length; f++) {
          const fp = z.flameParticles[f];
          const showFlame = f < flameBudget && distSqToPlayer < 22 * 22;
          fp.mesh.visible = showFlame;
          if (!showFlame) continue;
          const cycle = (nowSec * fp.speed + fp.phase) % 1.0;
          fp.mesh.position.set(
            fp.baseX + Math.sin(nowSec * 7 + fp.phase) * 0.03,
            fp.baseY + cycle * 0.22,
            fp.baseZ - cycle * 0.12
          );
          const sc = (1 - cycle * 0.72) * (0.78 + Math.sin(nowSec * 12 + fp.phase) * 0.18);
          fp.mesh.scale.set(Math.max(0.12, sc * 0.85), Math.max(0.15, sc * 1.15), Math.max(0.12, sc * 0.85));
          fp.mesh.rotation.y = nowSec * 3.5 + fp.phase;
        }
      } else if (z.type === 'armored_unit') {
        const charging = z.chargeTimer > 0;
        const windingUp = z.slamWindupTimer > 0;
        const slamSwing = Math.sin(z.attackAnim * Math.PI);
        z.root.position.y = baseFloorY + Math.abs(Math.sin(phase)) * 0.024 * sb;

        const legAmp = charging ? 0.54 : 0.34;
        if (z.leftLeg) z.leftLeg.rotation.x = lerp(z.leftLeg.rotation.x, stride * legAmp, smoothRate);
        if (z.rightLeg) z.rightLeg.rotation.x = lerp(z.rightLeg.rotation.x, -stride * legAmp, smoothRate);
        if (z.torso) {
          z.torso.position.y = z.torsoBaseY + Math.sin(idlePhase * 0.8) * 0.012 * idleWeight;
          const tRx = (charging ? 0.22 : 0.08) + (windingUp ? -0.22 : slamSwing * 0.30) + staggerTilt * 0.25;
          z.torso.rotation.x = lerp(z.torso.rotation.x, tRx, smoothRate);
          z.torso.rotation.y = lerp(z.torso.rotation.y, -stride * 0.06 + hitRoll * 0.4, smoothRate);
          z.torso.rotation.z = lerp(z.torso.rotation.z, stride * 0.045 + bank * 0.5 + hitRoll * 0.3, smoothRate);
        }
        if (z.head) {
          z.head.rotation.x = lerp(z.head.rotation.x, (windingUp ? -0.18 : 0.04) + staggerTilt * 0.3, smoothRate);
          z.head.rotation.y = lerp(z.head.rotation.y, Math.sin(idlePhase * 0.6) * 0.06 * idleWeight, smoothRate);
        }
        // Outward shoulder clearance prevents gauntlets/arms clipping into heavy pauldrons
        const armOut = windingUp ? 0.28 : 0.16;
        const targetLArmX = windingUp ? -2.15 : -0.28 - slamSwing * 1.35 + stride * 0.22;
        const targetRArmX = windingUp ? -2.15 : -0.28 - slamSwing * 1.35 - stride * 0.22;
        if (z.leftArm) {
          z.leftArm.rotation.x = lerp(z.leftArm.rotation.x, targetLArmX, fastRate);
          z.leftArm.rotation.z = lerp(z.leftArm.rotation.z, armOut, smoothRate);
        }
        if (z.rightArm) {
          z.rightArm.rotation.x = lerp(z.rightArm.rotation.x, targetRArmX, fastRate);
          z.rightArm.rotation.z = lerp(z.rightArm.rotation.z, -armOut, smoothRate);
        }
        // Clear armor hit flash & damage tint on containment armor plates
        for (let m = 0; m < z.armorPlateMats.length; m++) {
          const mat = z.armorPlateMats[m];
          if (z.armorFlashTimer > 0) {
            mat.emissive.setHex(0xff8c2a);
            mat.emissiveIntensity = 1.6 * (z.armorFlashTimer / 0.16);
          } else {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
        if (z.weakPointGlowMat) {
          const basePulse = (z.armorBroken ? 3.2 : 2.1) + Math.sin(nowSec * 6.5 + z.id) * 0.40;
          z.weakPointGlowMat.emissiveIntensity = z.armorFlashTimer > 0 ? basePulse + 1.6 : basePulse;
        }
      } else if (z.isCrawler) {
        const isEmerging = z.entryPhase === 'approaching_window' && z.root.position.y < -0.04;
        if (!isEmerging) {
          z.root.position.y = baseFloorY;
        }
        const dropFrac = Math.max(0, Math.min(1, (z.crawlerDropTimer ?? 0) / 0.34));
        const crawlSwipe = Math.sin(z.attackAnim * Math.PI);
        if (z.torso) {
          const targetTorsoY = z.torsoBaseY + dropFrac * 0.36 + crawlSwipe * 0.11;
          z.torso.position.y = lerp(z.torso.position.y, targetTorsoY, smoothRate);
          z.torso.rotation.x = lerp(z.torso.rotation.x, 1.24 - dropFrac * 0.55 - crawlSwipe * 0.36 + staggerTilt * 0.38, smoothRate);
          z.torso.rotation.y = lerp(z.torso.rotation.y, stride * 0.16 + flinch * 0.32 * z.meleeFlinchSide + hitRoll * 0.5, smoothRate);
          z.torso.rotation.z = lerp(z.torso.rotation.z, stride * 0.10 + flinch * 0.14 * z.meleeFlinchSide, smoothRate);
        }
        if (z.head) {
          z.head.rotation.x = lerp(z.head.rotation.x, -0.82 + dropFrac * 0.35 + crawlSwipe * 0.24 + staggerTilt * 0.42, smoothRate);
          z.head.rotation.z = lerp(z.head.rotation.z, -stride * 0.12 + headBias * 0.6 - flinch * 0.16 * z.meleeFlinchSide, smoothRate);
        }
        if (z.leftArm) {
          z.leftArm.rotation.x = lerp(z.leftArm.rotation.x, -1.25 + stride * 0.62 - crawlSwipe * 0.80 - flinch * 0.35, fastRate);
          z.leftArm.rotation.z = lerp(z.leftArm.rotation.z, 0.26 + Math.max(0, stride) * 0.14, smoothRate);
        }
        if (z.rightArm) {
          z.rightArm.rotation.x = lerp(z.rightArm.rotation.x, -1.25 - stride * 0.62 - crawlSwipe * 0.90 - flinch * 0.35, fastRate);
          z.rightArm.rotation.z = lerp(z.rightArm.rotation.z, -0.26 - Math.max(0, -stride) * 0.14, smoothRate);
        }
      } else if (z.movementType === 'sprinter' || z.type === 'agile_subject') {
        const isBreaking = z.entryPhase === 'breaking_barricade';
        const isEmerging = z.entryPhase === 'approaching_window' && z.root.position.y < -0.04;
        const isAgile = z.type === 'agile_subject';
        const isWindingLunge = isAgile && z.lungeWindupTimer > 0;
        const strideAmp = isBreaking || isWindingLunge ? 0.06 : isEmerging ? 0.58 : isAgile ? 0.88 : 0.72;
        const isLunging = isAgile && z.lungeTimer > 0;
        const lungeArc = isLunging ? Math.sin((1 - z.lungeTimer / Math.max(0.01, z.lungeDuration)) * Math.PI) * 0.30 : 0;
        const crouchDip = isWindingLunge ? -0.14 : 0;
        const runBounce = isBreaking || z.entryPhase === 'climbing_in' || isWindingLunge || isEmerging ? 0 : Math.abs(Math.cos(phase)) * 0.044 * sb;
        if ((z.entryPhase === 'in_map' || z.entryPhase === 'approaching_window') && !isEmerging) {
          z.root.position.y = Math.max(baseFloorY + crouchDip, baseFloorY + runBounce + lungeArc + crouchDip);
        }
        if (z.leftLeg) z.leftLeg.rotation.x = lerp(z.leftLeg.rotation.x, stride * strideAmp, fastRate);
        if (z.rightLeg) z.rightLeg.rotation.x = lerp(z.rightLeg.rotation.x, -stride * strideAmp, fastRate);

        const swipe = attackReach * 1.08;
        const idleSway = Math.sin(idlePhase) * 0.04 * idleWeight;
        if (z.torso) {
          z.torso.position.y = z.torsoBaseY + Math.sin(idlePhase * 1.4) * 0.014 * idleWeight;
          const speedLean = sb * (isAgile ? 0.32 : 0.22);
          const climbLean = isEmerging ? 0.28 : 0;
          const tRx = (isWindingLunge ? 0.72 : (isAgile ? 0.16 : 0.08) + speedLean + climbLean + postureBias) + attackReach * 0.14 + staggerTilt;
          z.torso.rotation.x = lerp(z.torso.rotation.x, tRx, smoothRate);
          // Natural counter-rotation of upper torso against leg stride
          z.torso.rotation.y = lerp(z.torso.rotation.y, -stride * 0.14 + flinch * 0.38 * z.meleeFlinchSide + hitRoll * 0.7, smoothRate);
          z.torso.rotation.z = lerp(z.torso.rotation.z, stride * 0.06 + bank + idleSway + flinch * 0.14 * z.meleeFlinchSide + hitRoll * 0.5, smoothRate);
        }
        if (z.head) {
          const hRx = (isWindingLunge ? -0.44 : isEmerging ? -0.34 : isAgile ? -0.26 : -0.18) + staggerTilt * 0.75 - flinch * 0.22 + hitPitch * 0.6;
          z.head.rotation.x = lerp(z.head.rotation.x, hRx, smoothRate);
          z.head.rotation.y = lerp(z.head.rotation.y, Math.sin(idlePhase * 0.7) * 0.10 * idleWeight + stride * 0.06, smoothRate);
          z.head.rotation.z = lerp(z.head.rotation.z, -stride * 0.09 + headBias - flinch * 0.20 * z.meleeFlinchSide, smoothRate);
        }
        // Natural forward reaching/sprinting arms (overhead climbing reach when emerging from utility pit)
        const baseArmX = isWindingLunge ? -1.06 : isEmerging ? -1.68 : isAgile ? -0.88 : -0.78 - sb * 0.14;
        const baseOutZ = isWindingLunge ? 0.22 : isEmerging ? 0.16 : isAgile ? 0.12 : 0.09;
        if (z.leftArm) {
          z.leftArm.rotation.x = lerp(z.leftArm.rotation.x, baseArmX - stride * 0.46 - swipe - flinch * 0.48, fastRate);
          z.leftArm.rotation.z = lerp(z.leftArm.rotation.z, baseOutZ + flinch * 0.32, smoothRate);
        }
        if (z.rightArm) {
          z.rightArm.rotation.x = lerp(z.rightArm.rotation.x, baseArmX + stride * 0.46 - swipe * 0.90 - flinch * 0.42, fastRate);
          z.rightArm.rotation.z = lerp(z.rightArm.rotation.z, -baseOutZ - flinch * 0.32, smoothRate);
        }
        // Secondary motion for Research lab coat tails
        if (z.coatSkirtL) {
          z.coatSkirtL.rotation.x = lerp(z.coatSkirtL.rotation.x, 0.14 * sb + Math.max(0, stride) * 0.26 + Math.abs(bank) * 0.4, smoothRate);
          z.coatSkirtL.rotation.z = lerp(z.coatSkirtL.rotation.z, 0.05 + bank * 0.75, smoothRate);
        }
        if (z.coatSkirtR) {
          z.coatSkirtR.rotation.x = lerp(z.coatSkirtR.rotation.x, 0.14 * sb + Math.max(0, -stride) * 0.26 + Math.abs(bank) * 0.4, smoothRate);
          z.coatSkirtR.rotation.z = lerp(z.coatSkirtR.rotation.z, -0.04 + bank * 0.75, smoothRate);
        }
      } else {
        const isBreaking = z.entryPhase === 'breaking_barricade';
        const isEmerging = z.entryPhase === 'approaching_window' && z.root.position.y < -0.04;
        const strideAmp = isBreaking ? 0.05 : isEmerging ? 0.52 : 0.42;
        const walkBounce = isBreaking || z.entryPhase === 'climbing_in' || isEmerging ? 0 : Math.abs(Math.sin(phase)) * 0.018 * sb;
        if ((z.entryPhase === 'in_map' || z.entryPhase === 'approaching_window') && !isEmerging) {
          z.root.position.y = baseFloorY + walkBounce;
        }
        if (z.leftLeg) z.leftLeg.rotation.x = lerp(z.leftLeg.rotation.x, stride * strideAmp, smoothRate);
        if (z.rightLeg) z.rightLeg.rotation.x = lerp(z.rightLeg.rotation.x, -stride * strideAmp, smoothRate);

        const swipe = attackReach * 0.88;
        // Organic desynchronized idle weight shifting & breathing
        const idleBreath = Math.sin(idlePhase) * 0.032;
        const idleShift = Math.sin(idlePhase * 0.65) * 0.048 * idleWeight;
        if (z.torso) {
          z.torso.position.y = z.torsoBaseY + Math.sin(idlePhase * 1.1) * 0.012 * idleWeight;
          const climbLean = isEmerging ? 0.26 : 0;
          z.torso.rotation.x = lerp(z.torso.rotation.x, 0.11 + sb * 0.08 + climbLean + postureBias + idleBreath + attackReach * 0.12 + staggerTilt, smoothRate);
          // Upper-body counter-rotation opposing stride + directional hit twist
          z.torso.rotation.y = lerp(z.torso.rotation.y, -stride * 0.09 + flinch * 0.36 * z.meleeFlinchSide + hitRoll * 0.65, smoothRate);
          z.torso.rotation.z = lerp(z.torso.rotation.z, stride * 0.055 + strideCos * 0.02 + bank * 0.85 + idleShift + flinch * 0.14 * z.meleeFlinchSide + hitRoll * 0.45, smoothRate);
        }
        if (z.head) {
          z.head.rotation.z = lerp(z.head.rotation.z, -stride * 0.08 + headBias - flinch * 0.20 * z.meleeFlinchSide, smoothRate);
          z.head.rotation.y = lerp(z.head.rotation.y, Math.sin(idlePhase * 0.55) * 0.11 * idleWeight, smoothRate);
          z.head.rotation.x = lerp(z.head.rotation.x, (isEmerging ? -0.30 : -0.05) + idleBreath * 0.5 + staggerTilt * 0.72 - flinch * 0.22 + hitPitch * 0.65, smoothRate);
        }
        // Natural outstretched zombie arms (overhead climbing reach when emerging from utility pit)
        const armRaise = isEmerging ? -1.62 : -0.48 - sb * 0.30;
        const armSwing = isEmerging ? 0.44 : 0.24;
        if (z.leftArm) {
          z.leftArm.rotation.x = lerp(z.leftArm.rotation.x, armRaise + stride * armSwing - swipe - flinch * 0.46 + idleBreath * 0.8, fastRate);
          z.leftArm.rotation.z = lerp(z.leftArm.rotation.z, (isEmerging ? 0.15 : 0.09) + flinch * 0.30, smoothRate);
        }
        if (z.rightArm) {
          z.rightArm.rotation.x = lerp(z.rightArm.rotation.x, armRaise - 0.06 - stride * armSwing - swipe * 0.82 - flinch * 0.40 - idleBreath * 0.6, fastRate);
          z.rightArm.rotation.z = lerp(z.rightArm.rotation.z, (isEmerging ? -0.15 : -0.09) - flinch * 0.30, smoothRate);
        }
        // Secondary motion for Research lab coat tails
        if (z.coatSkirtL) {
          z.coatSkirtL.rotation.x = lerp(z.coatSkirtL.rotation.x, 0.08 * sb + Math.max(0, stride) * 0.18 + Math.abs(bank) * 0.35, smoothRate);
          z.coatSkirtL.rotation.z = lerp(z.coatSkirtL.rotation.z, 0.05 + bank * 0.65 + idleShift * 0.5, smoothRate);
        }
        if (z.coatSkirtR) {
          z.coatSkirtR.rotation.x = lerp(z.coatSkirtR.rotation.x, 0.08 * sb + Math.max(0, -stride) * 0.18 + Math.abs(bank) * 0.35, smoothRate);
          z.coatSkirtR.rotation.z = lerp(z.coatSkirtR.rotation.z, -0.04 + bank * 0.65 + idleShift * 0.5, smoothRate);
        }
      }
    }
  }

  private disposeZombie(z: Zombie): void {
    this.scene.remove(z.root);
    for (let i = 0; i < z.disposableResources.length; i++) {
      z.disposableResources[i].dispose();
    }
    z.disposableResources.length = 0;
  }

  public clearAll(): void {
    for (let i = 0; i < this.zombies.length; i++) {
      this.disposeZombie(this.zombies[i]);
    }
    this.zombies = [];
    this.playerIsDowned = false;
  }

  public dispose(): void {
    this.clearAll();
    this.hitboxMat.dispose();
    this.debugHeadMat.dispose();
    this.debugBodyMat.dispose();
    this.debugWeakPointMat.dispose();
    this.headHitboxGeo.dispose();
    this.bodyHitboxGeo.dispose();
    this.legsHitboxGeo.dispose();
    this.armoredHeadHitboxGeo.dispose();
    this.armoredWeakPointGeo.dispose();
    this.armoredBodyHitboxGeo.dispose();
    this.armoredLegsHitboxGeo.dispose();
    this.agileHeadHitboxGeo.dispose();
    this.agileBodyHitboxGeo.dispose();
    this.agileLegsHitboxGeo.dispose();
    this.houndHeadHitboxGeo.dispose();
    this.houndBodyHitboxGeo.dispose();
    this.flameGeo.dispose();
    this.flameMatOuter.dispose();
    this.flameMatInner.dispose();
    this.chillAuraGeo.dispose();
    this.chillAuraMat.dispose();
    this.freezeShellGeo.dispose();
    this.freezeShellMat.dispose();
  }
}
