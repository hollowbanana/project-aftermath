import * as THREE from 'three';
import {
  AABB,
  GraphicsSettings,
  PowerUpType,
  SpecialGrenadeId,
  StimId,
  WeaponCategory,
  ZoneId,
} from './types';
import { NavGrid } from './navgrid';
import { SoundEngine } from './audio';

// ============================================================================
// PHASE 1 — REUSABLE BOSS ENTITY CONFIGURATION TYPES
// ============================================================================

export type BossDamageCategory = WeaponCategory | 'melee' | 'explosive' | 'other';
export type BossAttackKind = 'ground_slam' | 'charge_lunge' | 'energy_barrage' | 'sweeping_strike';
export type BossMovementMode = 'pursue' | 'strafe_pursue' | 'aggressive_rush' | 'hold_and_range';
export type BossEncounterStatus = 'idle' | 'active' | 'victory' | 'defeat' | 'aborted';

export interface BossVulnerableAreaConfig {
  id: string;
  label: string;
  shape: 'box' | 'sphere';
  offset: [number, number, number];
  size: [number, number, number]; // [sx, sy, sz] for box; [radius, 0, 0] for sphere
  damageMultiplier: number;
  glowColor?: number;
  activeInPhases?: number[];
}

export interface BossDamageResistanceConfig {
  /** Base fractional damage reduction in [0, 0.90] (e.g., 0.15 = 15% reduction) */
  baseResistance: number;
  /** Optional per-weapon-category multipliers (1.0 = normal, never 0 unless deliberate) */
  categoryMultipliers?: Partial<Record<BossDamageCategory, number>>;
  /** Optional armor plate multiplier for non-weak-spot hits (default 1.0) */
  armorMultiplier?: number;
  /** Bosses ignore ordinary Insta-Kill by default */
  immuneToInstaKill?: boolean;
  /** Resistance to Cryo chill/freeze slowing (0..0.95, default 0.65) */
  chillResistance?: number;
}

export interface BossAnimationSetConfig {
  idleBobSpeed: number;
  walkCycleSpeed: number;
  turnSpeed: number;
  telegraphScalePulse: number;
  attackLungeTilt: number;
  staggerDuration: number;
  defeatDuration: number;
}

export interface BossSoundConfig {
  onSpawn?: () => void;
  onHit?: (weakSpot: boolean, resisted: boolean) => void;
  onPhaseChange?: (phaseIndex: number) => void;
  onTelegraph?: (kind: 'slam' | 'lunge' | 'projectile' | 'sweep') => void;
  onAttackExecute?: (kind: 'slam' | 'lunge' | 'projectile' | 'sweep') => void;
  onDefeat?: () => void;
}

export interface BossPhaseConfig {
  index: number;
  name: string;
  /** Health fraction at or below which this phase activates (Phase 0 = 1.0) */
  healthThreshold: number;
  speedMultiplier: number;
  damageResistanceOverride?: number;
  unlockedAttacks?: string[];
  movementMode: BossMovementMode;
  auraColor: number;
  description?: string;
}

export interface BossAttackConfig {
  id: string;
  name: string;
  kind: BossAttackKind;
  minRange: number;
  maxRange: number;
  requiresLineOfSight: boolean;
  allowedPhases?: number[];
  telegraphDuration: number;
  executionDuration: number;
  recoveryDuration: number;
  cooldown: number;
  damage: number;
  radius: number;
  projectileSpeed?: number;
  projectileCount?: number;
  knockback?: number;
  telegraphColor: number;
  soundKind: 'slam' | 'lunge' | 'projectile' | 'sweep';
  /** Optional temporary hazardous ground area spawned when this attack resolves (e.g., Containment Surge) */
  spawnHazardZone?: {
    radius: number;
    duration: number;
    tickDamage: number;
    tickInterval: number;
    color: number;
  };
}

export interface BossDefeatBehaviorConfig {
  collapseDuration: number;
  explosionColor: number;
  victoryTitle: string;
  victorySubtitle: string;
  clearProjectilesOnDefeat: boolean;
}

export interface BossRewardConfig {
  /** Unique reward key to prevent duplicate grants if an encounter is retriggered */
  id: string;
  points?: number;
  refillAmmo?: boolean;
  powerUps?: PowerUpType[];
  questProgressId?: string;
  unlockDoorIds?: string[];
  specialEquipment?: {
    grenades?: number;
    specialGrenadeType?: SpecialGrenadeId;
    specialGrenades?: number;
    stimId?: StimId;
  };
}

export interface BossArenaConfig {
  centerX: number;
  centerZ: number;
  radius: number;
  allowedZones?: ZoneId[];
  enforceBounds: boolean;
  allowRoomTransitions: boolean;
  outOfBoundsBehavior: 'clamp' | 'reset_encounter' | 'return_to_center';
}

export interface BossEntityConfig {
  id: string;
  name: string;
  subtitle: string;
  maxHealth: number;
  moveSpeed: number;
  collisionRadius: number;
  collisionHeight: number;
  chassisColor?: number;
  accentColor?: number;
  /** Hide default procedural chassis meshes when driven by an approved character rig (e.g., Vance) */
  hideDefaultChassis?: boolean;
  /** Initial weak-spot exposure state (default true; false for periodic Containment Instability bosses) */
  weakSpotsExposedByDefault?: boolean;
  /** Scaled player count (1-4) for telemetry & difficulty tracking */
  playerCount?: number;
  damageResistance: BossDamageResistanceConfig;
  vulnerableAreas: BossVulnerableAreaConfig[];
  attacks: BossAttackConfig[];
  animations: BossAnimationSetConfig;
  sounds?: BossSoundConfig;
  phases: BossPhaseConfig[];
  defeatBehavior: BossDefeatBehaviorConfig;
  rewards: BossRewardConfig;
  arena?: BossArenaConfig;
  /** True only for developer-mode test entities / training targets */
  isDevTestEntity?: boolean;
  /** Passive stationary target dummy mode for weapon & weak-spot testing */
  trainingDummy?: boolean;
}

export interface BossDamageInput {
  rawDamage: number;
  category: BossDamageCategory;
  weakSpotId?: string | null;
  hitPoint?: THREE.Vector3;
  overclocked?: boolean;
  instaKillActive?: boolean;
  weaponId?: string;
  damageEventId?: string;
  playerId?: string;
}

export interface BossDamageResult {
  hit: boolean;
  appliedDamage: number;
  weakSpotHit: boolean;
  weakSpotLabel: string | null;
  resisted: boolean;
  killed: boolean;
  remainingHealth: number;
  pos: THREE.Vector3;
  duplicateRejected?: boolean;
}

export interface BossRuntimeContext {
  scene: THREE.Scene;
  navGrid: NavGrid;
  sound: SoundEngine;
  colliders: AABB[];
  openDoors: Set<string>;
  getSurfaceHeightAt: (x: number, z: number) => number;
  getZoneAt: (x: number, z: number) => ZoneId;
  getSolidRaycastTargets: () => THREE.Object3D[];
  getPlayerPosition: () => { x: number; y: number; z: number };
  isPlayerDowned: () => boolean;
  onPlayerDamaged: (dmg: number) => void;
  spawnImpactSparks: (pos: THREE.Vector3, color: number, count: number) => void;
  spawnShockwaveRing: (x: number, z: number, radius: number, color: number) => void;
  triggerCameraShake: (duration: number, intensity: number) => void;
  showToast: (text: string) => void;
  // Reward hooks
  grantPoints: (amount: number) => void;
  refillPlayerAmmo: () => void;
  spawnPowerUpAt: (type: PowerUpType, x: number, z: number) => void;
  unlockDoorById: (doorId: string) => void;
  grantSpecialEquipment: (eq: NonNullable<BossRewardConfig['specialEquipment']>) => void;
  onQuestBossDefeated?: (questProgressId: string, bossId: string) => void;
}

// ============================================================================
// PHASE 2 — DEDICATED BOSS HUD CONTROLLER
// ============================================================================

export class BossHudController {
  private elRoot: HTMLElement | null;
  private elName: HTMLElement | null;
  private elPhase: HTMLElement | null;
  private elHpText: HTMLElement | null;
  private elHpFill: HTMLElement | null;
  private elHpTrail: HTMLElement | null;
  private elSub: HTMLElement | null;
  private elAlert: HTMLElement | null;
  private elResultBanner: HTMLElement | null;
  private elResultTitle: HTMLElement | null;
  private elResultSub: HTMLElement | null;

  private visible = false;
  private displayHealth = 0;
  private trailHealth = 0;
  private damageFlashTimer = 0;
  private phaseFlashTimer = 0;
  private resultBannerTimer = 0;
  private customAlertText: string | null = null;
  private customSubSuffix: string | null = null;

  constructor() {
    this.elRoot = document.getElementById('boss-hud');
    this.elName = document.getElementById('boss-hud-name');
    this.elPhase = document.getElementById('boss-hud-phase');
    this.elHpText = document.getElementById('boss-hud-hp-text');
    this.elHpFill = document.getElementById('boss-hp-fill');
    this.elHpTrail = document.getElementById('boss-hp-trail');
    this.elSub = document.getElementById('boss-hud-sub');
    this.elAlert = document.getElementById('boss-hud-alert');
    this.elResultBanner = document.getElementById('boss-result-banner');
    this.elResultTitle = document.getElementById('boss-result-title');
    this.elResultSub = document.getElementById('boss-result-sub');
    this.hide(true);
  }

  public setCustomHudStatus(alertText: string | null, subSuffix: string | null = null): void {
    this.customAlertText = alertText;
    this.customSubSuffix = subSuffix;
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public show(boss: BossEntity): void {
    this.visible = true;
    this.displayHealth = boss.health;
    this.trailHealth = boss.health;
    this.damageFlashTimer = 0;
    this.phaseFlashTimer = 0;
    if (this.elRoot) {
      this.elRoot.classList.add('visible');
      this.elRoot.classList.remove('damage-flash', 'phase-flash');
    }
    this.syncDom(boss);
  }

  public hide(clearResultBanner = false): void {
    this.visible = false;
    this.damageFlashTimer = 0;
    this.phaseFlashTimer = 0;
    this.customAlertText = null;
    this.customSubSuffix = null;
    if (this.elRoot) {
      this.elRoot.classList.remove('visible', 'damage-flash', 'phase-flash');
    }
    if (this.elAlert) {
      this.elAlert.classList.remove('visible');
    }
    if (clearResultBanner) {
      this.resultBannerTimer = 0;
      if (this.elResultBanner) {
        this.elResultBanner.classList.remove('show', 'victory', 'defeat');
      }
    }
  }

  public notifyDamage(): void {
    this.damageFlashTimer = 0.22;
    if (this.elRoot) {
      this.elRoot.classList.add('damage-flash');
    }
  }

  public notifyPhaseChange(phaseName: string): void {
    this.phaseFlashTimer = 1.1;
    if (this.elRoot) {
      this.elRoot.classList.add('phase-flash');
    }
    if (this.elAlert) {
      this.elAlert.textContent = `PHASE SHIFT — ${phaseName}`;
      this.elAlert.classList.add('visible');
    }
  }

  public showResultNotification(kind: 'victory' | 'defeat', title: string, subtitle: string, duration = 3.8): void {
    this.resultBannerTimer = duration;
    if (this.elResultTitle) this.elResultTitle.textContent = title;
    if (this.elResultSub) this.elResultSub.textContent = subtitle;
    if (this.elResultBanner) {
      this.elResultBanner.classList.remove('victory', 'defeat');
      this.elResultBanner.classList.add(kind, 'show');
    }
  }

  public update(dt: number, boss: BossEntity | null): void {
    if (this.resultBannerTimer > 0) {
      this.resultBannerTimer -= dt;
      if (this.resultBannerTimer <= 0 && this.elResultBanner) {
        this.elResultBanner.classList.remove('show', 'victory', 'defeat');
      }
    }

    if (!this.visible || !boss) return;

    // Smooth health & trailing damage bar interpolation
    const lerpRate = Math.min(1, dt * 14);
    this.displayHealth += (boss.health - this.displayHealth) * lerpRate;
    if (Math.abs(this.displayHealth - boss.health) < 0.5) {
      this.displayHealth = boss.health;
    }

    if (this.trailHealth > this.displayHealth) {
      const trailDrop = Math.max(boss.maxHealth * 0.14, (this.trailHealth - this.displayHealth) * 2.6) * dt;
      this.trailHealth = Math.max(this.displayHealth, this.trailHealth - trailDrop);
    } else {
      this.trailHealth = this.displayHealth;
    }

    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer -= dt;
      if (this.damageFlashTimer <= 0 && this.elRoot) {
        this.elRoot.classList.remove('damage-flash');
      }
    }

    if (this.phaseFlashTimer > 0) {
      this.phaseFlashTimer -= dt;
      if (this.phaseFlashTimer <= 0 && this.elRoot) {
        this.elRoot.classList.remove('phase-flash');
      }
    }

    this.syncDom(boss);
  }

  private syncDom(boss: BossEntity): void {
    const phase = boss.phaseMgr.getCurrentPhase();
    const totalPhases = boss.config.phases.length;
    const pct = Math.max(0, Math.min(100, (this.displayHealth / Math.max(1, boss.maxHealth)) * 100));
    const trailPct = Math.max(pct, Math.min(100, (this.trailHealth / Math.max(1, boss.maxHealth)) * 100));

    if (this.elName) this.elName.textContent = boss.config.name;
    if (this.elPhase) {
      this.elPhase.textContent = `PHASE ${phase.index + 1} / ${totalPhases} — ${phase.name}`;
    }
    if (this.elHpText) {
      this.elHpText.textContent = `${Math.ceil(boss.health).toLocaleString()} / ${Math.ceil(boss.maxHealth).toLocaleString()}`;
    }
    if (this.elHpFill) {
      this.elHpFill.style.width = `${pct.toFixed(2)}%`;
    }
    if (this.elHpTrail) {
      this.elHpTrail.style.width = `${trailPct.toFixed(2)}%`;
    }
    if (this.elSub) {
      const resistPct = Math.round(boss.getEffectiveBaseResistance() * 100);
      const dummyTag = boss.trainingDummy ? ' • TRAINING TARGET' : '';
      const extra = this.customSubSuffix ? ` • ${this.customSubSuffix}` : '';
      this.elSub.textContent = `${boss.config.subtitle}${dummyTag} • ARMOR ${resistPct}%${extra}`;
    }
    if (this.elAlert && this.phaseFlashTimer <= 0) {
      const atkState = boss.attackCtrl.getState();
      const activeAtk = boss.attackCtrl.getActiveAttack();
      if (this.customAlertText) {
        this.elAlert.textContent = this.customAlertText;
        this.elAlert.classList.add('visible');
      } else if (atkState === 'telegraph' && activeAtk) {
        this.elAlert.textContent = `WARNING: ${activeAtk.name}`;
        this.elAlert.classList.add('visible');
      } else if (boss.config.weakSpotsExposedByDefault === false && boss.areVulnerableNodesExposed()) {
        this.elAlert.textContent = 'CONTAINMENT INSTABILITY — TARGET EXPOSED NODES';
        this.elAlert.classList.add('visible');
      } else if (boss.phaseMgr.isTransitioning()) {
        this.elAlert.textContent = 'PHASE TRANSITION IN PROGRESS';
        this.elAlert.classList.add('visible');
      } else {
        this.elAlert.classList.remove('visible');
      }
    }
  }
}

// ============================================================================
// PHASE 3 — REUSABLE BOSS PHASE SYSTEM
// ============================================================================

export class BossPhaseManager {
  private phases: BossPhaseConfig[];
  private currentPhaseIndex = 0;
  private pendingPhaseIndex: number | null = null;
  private transitioning = false;
  private transitionTimer = 0;
  private triggeredThresholds = new Set<number>();

  constructor(phases: BossPhaseConfig[]) {
    // Ensure phases are ordered from highest threshold (Phase 0 = 1.0) to lowest
    const sorted = [...phases].sort((a, b) => b.healthThreshold - a.healthThreshold);
    this.phases = sorted.map((p, idx) => ({ ...p, index: idx }));
    this.triggeredThresholds.add(0);
  }

  public getCurrentPhaseIndex(): number {
    return this.currentPhaseIndex;
  }

  public getCurrentPhase(): BossPhaseConfig {
    return this.phases[this.currentPhaseIndex] || this.phases[0];
  }

  public getPhaseCount(): number {
    return this.phases.length;
  }

  public isTransitioning(): boolean {
    return this.transitioning;
  }

  public getPendingPhaseIndex(): number | null {
    return this.pendingPhaseIndex;
  }

  /**
   * Evaluates health thresholds. Queues the highest newly-crossed phase without
   * interrupting active attack animations or triggering simultaneous transitions.
   */
  public evaluateHealthRatio(healthRatio: number): void {
    if (this.phases.length <= 1) return;
    let targetIdx = this.currentPhaseIndex;
    for (let i = this.currentPhaseIndex + 1; i < this.phases.length; i++) {
      if (healthRatio <= this.phases[i].healthThreshold && !this.triggeredThresholds.has(i)) {
        targetIdx = i;
      }
    }
    if (targetIdx > this.currentPhaseIndex) {
      if (this.pendingPhaseIndex === null || targetIdx > this.pendingPhaseIndex) {
        this.pendingPhaseIndex = targetIdx;
      }
    }
  }

  /**
   * Explicitly requests a phase change (e.g. Developer Mode or scripted event).
   * Preserves health and encounter state.
   */
  public requestPhase(targetIndex: number): boolean {
    const clamped = Math.max(0, Math.min(this.phases.length - 1, targetIndex));
    if (clamped === this.currentPhaseIndex && !this.transitioning) return false;
    this.pendingPhaseIndex = clamped;
    return true;
  }

  /**
   * Advances phase transition state. Only begins a queued transition when
   * `canInterruptNow` is true (i.e. not mid-telegraph or mid-attack execution).
   */
  public update(
    dt: number,
    canInterruptNow: boolean,
    onPhaseTransitionStart: (newPhase: BossPhaseConfig) => void
  ): void {
    if (this.transitioning) {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) {
        this.transitioning = false;
        this.transitionTimer = 0;
      }
      return;
    }

    if (this.pendingPhaseIndex !== null && canInterruptNow) {
      const nextIdx = this.pendingPhaseIndex;
      this.pendingPhaseIndex = null;
      if (nextIdx !== this.currentPhaseIndex) {
        for (let i = 0; i <= nextIdx; i++) {
          this.triggeredThresholds.add(i);
        }
        this.currentPhaseIndex = nextIdx;
        this.transitioning = true;
        this.transitionTimer = 0.85;
        onPhaseTransitionStart(this.getCurrentPhase());
      }
    }
  }

  public reset(): void {
    this.currentPhaseIndex = 0;
    this.pendingPhaseIndex = null;
    this.transitioning = false;
    this.transitionTimer = 0;
    this.triggeredThresholds.clear();
    this.triggeredThresholds.add(0);
  }
}

// ============================================================================
// PHASE 4 — REUSABLE ATTACK & TELEGRAPH SYSTEM
// ============================================================================

interface BossProjectile {
  mesh: THREE.Mesh;
  light: THREE.PointLight | null;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  radius: number;
  life: number;
  color: number;
}

export interface BossHazardZone {
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  fillMesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  tickDamage: number;
  tickInterval: number;
  tickTimer: number;
  color: number;
}

export type BossAttackPhase = 'idle' | 'telegraph' | 'executing' | 'recovery';

export class BossAttackController {
  private attacks: BossAttackConfig[];
  private cooldowns = new Map<string, number>();
  private state: BossAttackPhase = 'idle';
  private activeAttack: BossAttackConfig | null = null;
  private stateTimer = 0;
  private effectTriggered = false;
  private lungeDir = new THREE.Vector3(0, 0, 1);
  private lungeHitPlayer = false;
  private telegraphGroup: THREE.Group;
  private telegraphFillMesh: THREE.Mesh | null = null;
  private telegraphRingMesh: THREE.Mesh | null = null;
  private projectiles: BossProjectile[] = [];
  private hazardZones: BossHazardZone[] = [];
  private raycaster = new THREE.Raycaster();
  private lowEffects = false;

  constructor(attacks: BossAttackConfig[], scene: THREE.Scene) {
    this.attacks = attacks;
    for (const a of attacks) {
      this.cooldowns.set(a.id, 0);
    }
    this.telegraphGroup = new THREE.Group();
    this.telegraphGroup.visible = false;
    scene.add(this.telegraphGroup);
  }

  public setLowEffects(low: boolean): void {
    this.lowEffects = low;
    for (const p of this.projectiles) {
      if (p.light) p.light.visible = !low;
    }
  }

  public getState(): BossAttackPhase {
    return this.state;
  }

  public getActiveAttack(): BossAttackConfig | null {
    return this.activeAttack;
  }

  public getActiveHazardZoneCount(): number {
    return this.hazardZones.length;
  }

  public getHazardZonesSnapshot(): Array<{ x: number; z: number; radius: number; remainingSec: number }> {
    return this.hazardZones.map((hz) => ({
      x: Number(hz.x.toFixed(2)),
      z: Number(hz.z.toFixed(2)),
      radius: Number(hz.radius.toFixed(2)),
      remainingSec: Number(Math.max(0, hz.life).toFixed(2)),
    }));
  }

  public getCooldownSnapshot(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [k, v] of this.cooldowns.entries()) {
      out[k] = Number(Math.max(0, v).toFixed(2));
    }
    return out;
  }

  public isBusy(): boolean {
    return this.state === 'telegraph' || this.state === 'executing';
  }

  public resetCooldowns(): void {
    for (const a of this.attacks) {
      this.cooldowns.set(a.id, 0);
    }
  }

  public forceTriggerAttack(
    attackId: string,
    boss: BossEntity,
    ctx: BossRuntimeContext
  ): boolean {
    const atk = this.attacks.find((a) => a.id === attackId);
    if (!atk) return false;
    this.clearTelegraphVisuals();
    this.beginAttack(atk, boss, ctx);
    return true;
  }

  public update(
    dt: number,
    boss: BossEntity,
    ctx: BossRuntimeContext,
    allowNewAttacks: boolean
  ): void {
    // Tick cooldowns
    for (const [id, cd] of this.cooldowns.entries()) {
      if (cd > 0) this.cooldowns.set(id, Math.max(0, cd - dt));
    }

    // Update active boss projectiles & temporary hazard zones (always tick even during recovery/idle)
    this.updateProjectiles(dt, ctx);
    this.updateHazardZones(dt, ctx);

    if (this.state === 'idle') {
      if (!allowNewAttacks || boss.trainingDummy) return;
      const candidate = this.selectReadyAttack(boss, ctx);
      if (candidate) {
        this.beginAttack(candidate, boss, ctx);
      }
      return;
    }

    const atk = this.activeAttack;
    if (!atk) {
      this.state = 'idle';
      return;
    }

    this.stateTimer -= dt;

    if (this.state === 'telegraph') {
      const progress = 1 - Math.max(0, this.stateTimer / Math.max(0.05, atk.telegraphDuration));
      this.updateTelegraphVisual(atk, boss, progress, ctx);
      if (this.stateTimer <= 0) {
        this.state = 'executing';
        this.stateTimer = atk.executionDuration;
        this.effectTriggered = false;
        this.lungeHitPlayer = false;
        this.clearTelegraphVisuals();
        boss.config.sounds?.onAttackExecute?.(atk.soundKind);
        ctx.sound.playBossAttackExecute(atk.soundKind);
      }
      return;
    }

    if (this.state === 'executing') {
      this.tickAttackExecution(dt, atk, boss, ctx);
      if (this.stateTimer <= 0) {
        this.state = 'recovery';
        this.stateTimer = atk.recoveryDuration;
        this.cooldowns.set(atk.id, atk.cooldown);
      }
      return;
    }

    if (this.state === 'recovery') {
      if (this.stateTimer <= 0) {
        this.state = 'idle';
        this.activeAttack = null;
      }
    }
  }

  private selectReadyAttack(boss: BossEntity, ctx: BossRuntimeContext): BossAttackConfig | null {
    const p = ctx.getPlayerPosition();
    const dist = Math.hypot(p.x - boss.x, p.z - boss.z);
    const phase = boss.phaseMgr.getCurrentPhase();
    const hasLos = ctx.navGrid.hasLineOfSight(boss.x, boss.z, p.x, p.z, 0.35);

    const eligible: BossAttackConfig[] = [];
    for (const atk of this.attacks) {
      if ((this.cooldowns.get(atk.id) ?? 0) > 0) continue;
      if (atk.allowedPhases && !atk.allowedPhases.includes(phase.index)) continue;
      if (phase.unlockedAttacks && !phase.unlockedAttacks.includes(atk.id)) continue;
      if (dist < atk.minRange || dist > atk.maxRange) continue;
      if (atk.requiresLineOfSight && !hasLos) continue;
      eligible.push(atk);
    }

    if (eligible.length === 0) return null;
    return eligible[Math.floor(Math.random() * eligible.length)];
  }

  private beginAttack(atk: BossAttackConfig, boss: BossEntity, ctx: BossRuntimeContext): void {
    this.activeAttack = atk;
    this.state = 'telegraph';
    this.stateTimer = atk.telegraphDuration;
    this.effectTriggered = false;

    const p = ctx.getPlayerPosition();
    const dx = p.x - boss.x;
    const dz = p.z - boss.z;
    const len = Math.hypot(dx, dz) || 1;
    this.lungeDir.set(dx / len, 0, dz / len);
    boss.yaw = Math.atan2(dx, dz);

    this.buildTelegraphVisual(atk, boss, ctx);
    boss.config.sounds?.onTelegraph?.(atk.soundKind);
    ctx.sound.playBossTelegraph(atk.soundKind);
  }

  private buildTelegraphVisual(atk: BossAttackConfig, boss: BossEntity, ctx: BossRuntimeContext): void {
    this.clearTelegraphVisuals();
    const floorY = ctx.getSurfaceHeightAt(boss.x, boss.z) + 0.05;
    this.telegraphGroup.position.set(boss.x, floorY, boss.z);
    this.telegraphGroup.rotation.y = boss.yaw;
    this.telegraphGroup.visible = true;

    const segs = this.lowEffects ? 16 : 28;
    const ringMat = new THREE.MeshBasicMaterial({
      color: atk.telegraphColor,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color: atk.telegraphColor,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    if (atk.kind === 'ground_slam') {
      const ring = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.2, atk.radius - 0.16), atk.radius, segs), ringMat);
      ring.rotation.x = -Math.PI / 2;
      const fill = new THREE.Mesh(new THREE.CircleGeometry(atk.radius, segs), fillMat);
      fill.rotation.x = -Math.PI / 2;
      fill.scale.setScalar(0.1);
      this.telegraphRingMesh = ring;
      this.telegraphFillMesh = fill;
      this.telegraphGroup.add(ring, fill);
    } else if (atk.kind === 'charge_lunge') {
      const laneLen = Math.max(4.0, atk.radius);
      const laneW = boss.config.collisionRadius * 2.1;
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(laneW, laneLen), fillMat);
      lane.rotation.x = -Math.PI / 2;
      lane.position.z = laneLen * 0.5;
      const border = new THREE.Mesh(new THREE.PlaneGeometry(laneW + 0.18, 0.24), ringMat);
      border.rotation.x = -Math.PI / 2;
      border.position.z = laneLen;
      this.telegraphFillMesh = lane;
      this.telegraphRingMesh = border;
      this.telegraphGroup.add(lane, border);
    } else if (atk.kind === 'sweeping_strike') {
      const arc = new THREE.Mesh(new THREE.CircleGeometry(atk.radius, segs, -Math.PI * 0.38, Math.PI * 0.76), fillMat);
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = -Math.PI / 2;
      const edge = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.2, atk.radius - 0.16), atk.radius, segs, 1, -Math.PI * 0.38, Math.PI * 0.76),
        ringMat
      );
      edge.rotation.x = -Math.PI / 2;
      edge.rotation.z = -Math.PI / 2;
      this.telegraphFillMesh = arc;
      this.telegraphRingMesh = edge;
      this.telegraphGroup.add(arc, edge);
    } else {
      // energy_barrage: targeting ring under boss + overhead charge orb
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.35, segs), ringMat);
      ring.rotation.x = -Math.PI / 2;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), ringMat);
      orb.position.set(0, boss.config.collisionHeight * 0.92, 0.45);
      this.telegraphRingMesh = ring;
      this.telegraphFillMesh = orb;
      this.telegraphGroup.add(ring, orb);
    }
  }

  private updateTelegraphVisual(
    atk: BossAttackConfig,
    boss: BossEntity,
    progress: number,
    ctx: BossRuntimeContext
  ): void {
    const floorY = ctx.getSurfaceHeightAt(boss.x, boss.z) + 0.05;
    this.telegraphGroup.position.set(boss.x, floorY, boss.z);
    if (atk.kind === 'energy_barrage') {
      // Gently track player during projectile charge
      const p = ctx.getPlayerPosition();
      boss.yaw = Math.atan2(p.x - boss.x, p.z - boss.z);
    }
    this.telegraphGroup.rotation.y = boss.yaw;

    if (this.telegraphFillMesh) {
      if (atk.kind === 'ground_slam') {
        this.telegraphFillMesh.scale.setScalar(0.12 + progress * 0.88);
      } else if (atk.kind === 'energy_barrage') {
        this.telegraphFillMesh.scale.setScalar(0.5 + progress * 0.9);
      } else {
        const mat = this.telegraphFillMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.16 + progress * 0.36;
      }
    }
  }

  private tickAttackExecution(
    dt: number,
    atk: BossAttackConfig,
    boss: BossEntity,
    ctx: BossRuntimeContext
  ): void {
    const p = ctx.getPlayerPosition();

    if (atk.kind === 'ground_slam') {
      if (!this.effectTriggered) {
        this.effectTriggered = true;
        ctx.spawnShockwaveRing(boss.x, boss.z, atk.radius, atk.telegraphColor);
        ctx.spawnImpactSparks(new THREE.Vector3(boss.x, boss.y + 0.25, boss.z), atk.telegraphColor, this.lowEffects ? 8 : 18);
        ctx.triggerCameraShake(0.28, 0.10);

        if (atk.spawnHazardZone) {
          this.spawnHazardZone(
            boss.x,
            ctx.getSurfaceHeightAt(boss.x, boss.z) + 0.06,
            boss.z,
            atk.spawnHazardZone.radius,
            atk.spawnHazardZone.duration,
            atk.spawnHazardZone.tickDamage,
            atk.spawnHazardZone.tickInterval,
            atk.spawnHazardZone.color,
            ctx.scene
          );
        }

        const dist = Math.hypot(p.x - boss.x, p.z - boss.z);
        const floorY = ctx.getSurfaceHeightAt(p.x, p.z);
        const playerAirborne = p.y - floorY > 0.72; // Player can jump over the ground shockwave!
        if (dist <= atk.radius && !playerAirborne && ctx.navGrid.hasLineOfSight(boss.x, boss.z, p.x, p.z, 0.2)) {
          ctx.onPlayerDamaged(atk.damage);
        }
      }
      return;
    }

    if (atk.kind === 'sweeping_strike') {
      if (!this.effectTriggered) {
        this.effectTriggered = true;
        ctx.spawnImpactSparks(
          new THREE.Vector3(boss.x + Math.sin(boss.yaw) * 1.4, boss.y + 1.2, boss.z + Math.cos(boss.yaw) * 1.4),
          atk.telegraphColor,
          this.lowEffects ? 6 : 14
        );
        const dx = p.x - boss.x;
        const dz = p.z - boss.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= atk.radius && dist > 0.01) {
          const fwdX = Math.sin(boss.yaw);
          const fwdZ = Math.cos(boss.yaw);
          const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
          if (dot >= 0.35 && ctx.navGrid.hasLineOfSight(boss.x, boss.z, p.x, p.z, 0.2)) {
            ctx.onPlayerDamaged(atk.damage);
          }
        }
      }
      return;
    }

    if (atk.kind === 'charge_lunge') {
      const dashSpeed = Math.max(7.5, atk.radius / Math.max(0.25, atk.executionDuration));
      const moved = boss.navCtrl.moveStep(
        boss,
        this.lungeDir.x * dashSpeed * dt,
        this.lungeDir.z * dashSpeed * dt,
        ctx
      );
      if (!moved) {
        // Collided with wall — end lunge early with sparks
        ctx.spawnImpactSparks(new THREE.Vector3(boss.x, boss.y + 1.1, boss.z), 0xffaa44, this.lowEffects ? 5 : 12);
        this.stateTimer = 0;
        return;
      }
      if (!this.lungeHitPlayer) {
        const dist = Math.hypot(p.x - boss.x, p.z - boss.z);
        if (dist <= boss.config.collisionRadius + 0.75) {
          this.lungeHitPlayer = true;
          ctx.onPlayerDamaged(atk.damage);
          ctx.triggerCameraShake(0.22, 0.09);
        }
      }
      return;
    }

    if (atk.kind === 'energy_barrage') {
      if (!this.effectTriggered) {
        this.effectTriggered = true;
        const count = Math.max(1, atk.projectileCount ?? 1);
        const speed = atk.projectileSpeed ?? 15;
        const origin = new THREE.Vector3(boss.x, boss.y + boss.config.collisionHeight * 0.78, boss.z);
        const target = new THREE.Vector3(p.x, p.y + 1.15, p.z);
        const baseDir = target.sub(origin).normalize();

        for (let i = 0; i < count; i++) {
          const spreadAngle = count === 1 ? 0 : ((i / (count - 1)) - 0.5) * 0.26;
          const dir = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadAngle);
          this.spawnBossProjectile(origin, dir, speed, atk.damage, atk.telegraphColor, ctx);
        }
      }
    }
  }

  private spawnBossProjectile(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    speed: number,
    damage: number,
    color: number,
    ctx: BossRuntimeContext
  ): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, this.lowEffects ? 6 : 10, this.lowEffects ? 6 : 8),
      new THREE.MeshBasicMaterial({ color })
    );
    mesh.position.copy(origin);
    ctx.scene.add(mesh);

    let light: THREE.PointLight | null = null;
    if (!this.lowEffects) {
      light = new THREE.PointLight(color, 6.0, 7.0, 1.8);
      light.position.copy(origin);
      ctx.scene.add(light);
    }

    this.projectiles.push({
      mesh,
      light,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      damage,
      radius: 0.42,
      life: 4.0,
      color,
    });
  }

  private updateProjectiles(dt: number, ctx: BossRuntimeContext): void {
    if (this.projectiles.length === 0) return;
    const solids = ctx.getSolidRaycastTargets();
    const playerPos = ctx.getPlayerPosition();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      const stepDist = pr.vel.length() * dt;
      const dir = pr.vel.clone().normalize();

      // World collision check
      this.raycaster.set(pr.pos, dir);
      this.raycaster.near = 0.01;
      this.raycaster.far = stepDist + 0.18;
      const wallHits = this.raycaster.intersectObjects(solids, true);

      if (wallHits.length > 0 || pr.life <= 0) {
        if (wallHits.length > 0) {
          ctx.spawnImpactSparks(wallHits[0].point, pr.color, this.lowEffects ? 3 : 7);
        }
        this.removeProjectileAt(i, ctx.scene);
        continue;
      }

      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      if (pr.light) pr.light.position.copy(pr.pos);

      // Player collision check
      const dx = pr.pos.x - playerPos.x;
      const dz = pr.pos.z - playerPos.z;
      const dy = pr.pos.y - (playerPos.y + 1.05);
      if (dx * dx + dz * dz <= (pr.radius + 0.42) * (pr.radius + 0.42) && Math.abs(dy) <= 1.05) {
        ctx.onPlayerDamaged(pr.damage);
        ctx.spawnImpactSparks(pr.pos, pr.color, this.lowEffects ? 4 : 9);
        this.removeProjectileAt(i, ctx.scene);
      }
    }
  }

  private removeProjectileAt(index: number, scene: THREE.Scene): void {
    const pr = this.projectiles[index];
    scene.remove(pr.mesh);
    pr.mesh.geometry.dispose();
    (pr.mesh.material as THREE.Material).dispose();
    if (pr.light) scene.remove(pr.light);
    this.projectiles.splice(index, 1);
  }

  private spawnHazardZone(
    x: number,
    y: number,
    z: number,
    radius: number,
    duration: number,
    tickDamage: number,
    tickInterval: number,
    color: number,
    scene: THREE.Scene
  ): void {
    while (this.hazardZones.length >= 3) {
      this.removeHazardZoneAt(0, scene);
    }
    const segs = this.lowEffects ? 16 : 28;
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const fillMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(0.25, radius - 0.18), radius, segs),
      ringMat
    );
    ringMesh.rotation.x = -Math.PI / 2;

    const fillMesh = new THREE.Mesh(new THREE.CircleGeometry(radius, segs), fillMat);
    fillMesh.rotation.x = -Math.PI / 2;

    group.add(ringMesh, fillMesh);
    scene.add(group);

    this.hazardZones.push({
      group,
      ringMesh,
      fillMesh,
      x,
      y,
      z,
      radius,
      life: duration,
      maxLife: duration,
      tickDamage,
      tickInterval,
      tickTimer: 0.35,
      color,
    });
  }

  private updateHazardZones(dt: number, ctx: BossRuntimeContext): void {
    if (this.hazardZones.length === 0) return;
    const p = ctx.getPlayerPosition();
    const playerDowned = ctx.isPlayerDowned();

    for (let i = this.hazardZones.length - 1; i >= 0; i--) {
      const hz = this.hazardZones[i];
      hz.life -= dt;
      if (hz.life <= 0) {
        this.removeHazardZoneAt(i, ctx.scene);
        continue;
      }

      const fade = Math.min(1, hz.life / Math.min(0.85, hz.maxLife));
      const pulse = 0.5 + 0.5 * Math.sin(hz.life * 8.5);
      (hz.ringMesh.material as THREE.MeshBasicMaterial).opacity = (0.55 + pulse * 0.30) * fade;
      (hz.fillMesh.material as THREE.MeshBasicMaterial).opacity = (0.14 + pulse * 0.12) * fade;

      if (!playerDowned) {
        const dist = Math.hypot(p.x - hz.x, p.z - hz.z);
        const vertDiff = Math.abs(p.y - (hz.y + 1.55));
        if (dist <= hz.radius && vertDiff < 2.2) {
          hz.tickTimer -= dt;
          if (hz.tickTimer <= 0) {
            hz.tickTimer = hz.tickInterval;
            ctx.onPlayerDamaged(hz.tickDamage);
          }
        } else {
          hz.tickTimer = Math.min(hz.tickTimer, 0.25);
        }
      }
    }
  }

  private removeHazardZoneAt(index: number, scene: THREE.Scene): void {
    const hz = this.hazardZones[index];
    scene.remove(hz.group);
    hz.ringMesh.geometry.dispose();
    (hz.ringMesh.material as THREE.Material).dispose();
    hz.fillMesh.geometry.dispose();
    (hz.fillMesh.material as THREE.Material).dispose();
    this.hazardZones.splice(index, 1);
  }

  public clearHazardZones(scene: THREE.Scene): void {
    while (this.hazardZones.length > 0) {
      this.removeHazardZoneAt(this.hazardZones.length - 1, scene);
    }
  }

  public clearProjectiles(scene: THREE.Scene): void {
    while (this.projectiles.length > 0) {
      this.removeProjectileAt(this.projectiles.length - 1, scene);
    }
  }

  public clearTelegraphVisuals(): void {
    this.telegraphGroup.visible = false;
    while (this.telegraphGroup.children.length > 0) {
      const child = this.telegraphGroup.children[0] as THREE.Mesh;
      this.telegraphGroup.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) (child.material as THREE.Material).dispose();
    }
    this.telegraphFillMesh = null;
    this.telegraphRingMesh = null;
  }

  public dispose(scene: THREE.Scene): void {
    this.clearTelegraphVisuals();
    this.clearProjectiles(scene);
    this.clearHazardZones(scene);
    scene.remove(this.telegraphGroup);
  }
}

// ============================================================================
// PHASE 5 — MOVEMENT & NAVIGATION CONTROLLER
// ============================================================================

export class BossNavigationController {
  private path: Array<[number, number]> = [];
  private repathTimer = 0;
  private stuckCheckTimer = 0;
  private lastCheckX = 0;
  private lastCheckZ = 0;
  private strafeSign = 1;
  private strafeFlipTimer = 2.4;

  public reset(x: number, z: number): void {
    this.path = [];
    this.repathTimer = 0;
    this.stuckCheckTimer = 0;
    this.lastCheckX = x;
    this.lastCheckZ = z;
  }

  public update(dt: number, boss: BossEntity, ctx: BossRuntimeContext): boolean {
    if (boss.trainingDummy) return false;

    const p = ctx.getPlayerPosition();
    const phase = boss.phaseMgr.getCurrentPhase();
    const chillFactor = boss.chillTimer > 0 ? 1 - (1 - boss.chillSlowRatio) * (1 - (boss.config.damageResistance.chillResistance ?? 0.65)) : 1.0;
    const speed = boss.config.moveSpeed * phase.speedMultiplier * chillFactor;

    let goalX = p.x;
    let goalZ = p.z;

    // Enforce arena boundaries if configured
    const arena = boss.config.arena;
    if (arena && arena.enforceBounds) {
      const distGoal = Math.hypot(goalX - arena.centerX, goalZ - arena.centerZ);
      if (distGoal > arena.radius) {
        if (arena.outOfBoundsBehavior === 'return_to_center') {
          goalX = arena.centerX;
          goalZ = arena.centerZ;
        } else {
          const scale = arena.radius / Math.max(0.01, distGoal);
          goalX = arena.centerX + (goalX - arena.centerX) * scale;
          goalZ = arena.centerZ + (goalZ - arena.centerZ) * scale;
        }
      }
    }

    const distToPlayer = Math.hypot(p.x - boss.x, p.z - boss.z);
    const desiredStopDist = phase.movementMode === 'hold_and_range' ? 6.2 : Math.max(1.85, boss.config.collisionRadius + 1.05);

    // Always turn smoothly toward player
    const desiredYaw = Math.atan2(p.x - boss.x, p.z - boss.z);
    let diff = desiredYaw - boss.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxTurn = boss.config.animations.turnSpeed * dt;
    boss.yaw += Math.max(-maxTurn, Math.min(maxTurn, diff));

    // Recompute A* path periodically via existing NavGrid
    this.repathTimer -= dt;
    if (this.repathTimer <= 0) {
      this.repathTimer = 0.45;
      if (ctx.navGrid.hasLineOfSight(boss.x, boss.z, goalX, goalZ, Math.min(0.65, boss.config.collisionRadius * 0.72))) {
        this.path = [[goalX, goalZ]];
      } else {
        const computed = ctx.navGrid.findPath(boss.x, boss.z, goalX, goalZ);
        if (computed.length > 0) {
          this.path = computed;
        }
      }
    }

    let moveX = 0;
    let moveZ = 0;

    if (distToPlayer > desiredStopDist) {
      // Follow current waypoint
      while (this.path.length > 1) {
        const [wx, wz] = this.path[0];
        if (Math.hypot(wx - boss.x, wz - boss.z) < 0.85) {
          this.path.shift();
        } else {
          break;
        }
      }
      const target = this.path.length > 0 ? this.path[0] : [goalX, goalZ];
      const dx = target[0] - boss.x;
      const dz = target[1] - boss.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.15) {
        moveX = (dx / d) * speed * dt;
        moveZ = (dz / d) * speed * dt;
      }
    } else if (phase.movementMode === 'strafe_pursue' || phase.movementMode === 'hold_and_range') {
      // Tactical lateral strafe at medium range
      this.strafeFlipTimer -= dt;
      if (this.strafeFlipTimer <= 0) {
        this.strafeFlipTimer = 2.0 + Math.random() * 1.4;
        this.strafeSign *= -1;
      }
      const perpX = -Math.cos(boss.yaw) * this.strafeSign;
      const perpZ = Math.sin(boss.yaw) * this.strafeSign;
      moveX = perpX * speed * 0.58 * dt;
      moveZ = perpZ * speed * 0.58 * dt;
    }

    const moving = Math.hypot(moveX, moveZ) > 0.001;
    if (moving) {
      this.moveStep(boss, moveX, moveZ, ctx);
    }

    // Anti-stuck watchdog (prevents doorway or corner stalls)
    this.stuckCheckTimer += dt;
    if (this.stuckCheckTimer >= 0.8) {
      const movedDist = Math.hypot(boss.x - this.lastCheckX, boss.z - this.lastCheckZ);
      this.lastCheckX = boss.x;
      this.lastCheckZ = boss.z;
      this.stuckCheckTimer = 0;
      if (moving && distToPlayer > desiredStopDist + 0.5 && movedDist < 0.22) {
        this.path = ctx.navGrid.findPath(boss.x, boss.z, goalX, goalZ);
        if (this.path.length > 0) {
          const [wx, wz] = this.path[0];
          const ndx = wx - boss.x;
          const ndz = wz - boss.z;
          const nd = Math.hypot(ndx, ndz) || 1;
          this.moveStep(boss, (ndx / nd) * 0.35, (ndz / nd) * 0.35, ctx);
        }
      }
    }

    return moving;
  }

  /**
   * Moves the boss with axis-sliding circle-vs-AABB collision against facility walls,
   * locked doors, and props. Uses doorway-safe effective radius (capped at 0.85m so 3.2m
   * doorways always pass smoothly), ignores ordinary zombie crowds, and clamps Y to floor.
   */
  public moveStep(boss: BossEntity, dx: number, dz: number, ctx: BossRuntimeContext): boolean {
    const startX = boss.x;
    const startZ = boss.z;
    const colR = Math.min(0.85, Math.max(0.45, boss.config.collisionRadius));

    let nextX = boss.x + dx;
    let nextZ = boss.z + dz;

    // Resolve against facility colliders (two passes for corner stability)
    for (let pass = 0; pass < 2; pass++) {
      const curY = ctx.getSurfaceHeightAt(nextX, nextZ);
      for (let i = 0; i < ctx.colliders.length; i++) {
        const b = ctx.colliders[i];
        if (b.doorId && ctx.openDoors.has(b.doorId)) continue;
        if (b.minY !== undefined && b.maxY !== undefined) {
          if (curY + boss.config.collisionHeight <= b.minY + 0.05 || curY >= b.maxY - 0.05) continue;
        }
        const closestX = Math.max(b.minX, Math.min(nextX, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(nextZ, b.maxZ));
        const offX = nextX - closestX;
        const offZ = nextZ - closestZ;
        const distSq = offX * offX + offZ * offZ;
        if (distSq < colR * colR) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = colR - dist;
            nextX += (offX / dist) * push;
            nextZ += (offZ / dist) * push;
          } else {
            // Inside AABB: push out along shallowest axis
            const penL = Math.abs(nextX - b.minX);
            const penR = Math.abs(b.maxX - nextX);
            const penT = Math.abs(nextZ - b.minZ);
            const penB = Math.abs(b.maxZ - nextZ);
            const m = Math.min(penL, penR, penT, penB);
            if (m === penL) nextX = b.minX - colR;
            else if (m === penR) nextX = b.maxX + colR;
            else if (m === penT) nextZ = b.minZ - colR;
            else nextZ = b.maxZ + colR;
          }
        }
      }
    }

    // Enforce arena radius clamp if configured
    const arena = boss.config.arena;
    if (arena && arena.enforceBounds && arena.outOfBoundsBehavior === 'clamp') {
      const dA = Math.hypot(nextX - arena.centerX, nextZ - arena.centerZ);
      if (dA > arena.radius) {
        const sc = arena.radius / dA;
        nextX = arena.centerX + (nextX - arena.centerX) * sc;
        nextZ = arena.centerZ + (nextZ - arena.centerZ) * sc;
      }
    }

    // Enforce zone restriction if room transitions are disallowed
    if (arena && !arena.allowRoomTransitions && arena.allowedZones && arena.allowedZones.length > 0) {
      const nextZone = ctx.getZoneAt(nextX, nextZ);
      if (!arena.allowedZones.includes(nextZone)) {
        nextX = startX;
        nextZ = startZ;
      }
    }

    // Prevent falling off world bounds
    nextX = Math.max(ctx.navGrid.minX + 1.0, Math.min(ctx.navGrid.maxX - 1.0, nextX));
    nextZ = Math.max(ctx.navGrid.minZ + 1.0, Math.min(ctx.navGrid.maxZ - 1.0, nextZ));

    boss.x = nextX;
    boss.z = nextZ;
    boss.y = ctx.getSurfaceHeightAt(boss.x, boss.z);

    return Math.hypot(boss.x - startX, boss.z - startZ) > 0.005;
  }
}

// ============================================================================
// PHASE 1 (RUNTIME) — BOSS ENTITY INSTANCE
// ============================================================================

export class BossEntity {
  public readonly config: BossEntityConfig;
  public health: number;
  public readonly maxHealth: number;
  public x: number;
  public y: number;
  public z: number;
  public yaw = 0;
  public alive = true;
  public defeating = false;
  public defeatTimer = 0;
  public trainingDummy: boolean;

  public baseResistanceOverride: number | null = null;
  public chillTimer = 0;
  public chillSlowRatio = 1.0;
  public staggerTimer = 0;
  public hitFlashTimer = 0;
  public isMoving = false;
  private vulnerableNodesExposed = true;

  public readonly phaseMgr: BossPhaseManager;
  public readonly attackCtrl: BossAttackController;
  public readonly navCtrl: BossNavigationController;

  public readonly root: THREE.Group;
  private readonly torsoGroup: THREE.Group;
  private readonly leftArmPivot: THREE.Group;
  private readonly rightArmPivot: THREE.Group;
  private readonly leftLegPivot: THREE.Group;
  private readonly rightLegPivot: THREE.Group;
  private readonly coreMat: THREE.MeshStandardMaterial;
  private readonly chassisMat: THREE.MeshStandardMaterial;
  private readonly auraLight: THREE.PointLight | null;
  private readonly hitboxes: THREE.Mesh[] = [];
  private readonly weakSpotMeshes = new Map<string, THREE.Mesh>();
  private animTime = 0;
  private weakSpotHighlight = true;

  constructor(config: BossEntityConfig, spawnX: number, spawnY: number, spawnZ: number, scene: THREE.Scene, lowLighting = false) {
    this.config = config;
    this.maxHealth = Math.max(100, config.maxHealth);
    this.health = this.maxHealth;
    this.x = spawnX;
    this.y = spawnY;
    this.z = spawnZ;
    this.trainingDummy = Boolean(config.trainingDummy);
    this.vulnerableNodesExposed = config.weakSpotsExposedByDefault !== false;

    this.phaseMgr = new BossPhaseManager(config.phases);
    this.attackCtrl = new BossAttackController(config.attacks, scene);
    this.attackCtrl.setLowEffects(lowLighting);
    this.navCtrl = new BossNavigationController();
    this.navCtrl.reset(spawnX, spawnZ);

    const hScale = config.collisionHeight / 2.55;
    const rScale = config.collisionRadius / 0.78;
    const initialPhase = this.phaseMgr.getCurrentPhase();

    this.root = new THREE.Group();
    this.root.position.set(spawnX, spawnY, spawnZ);

    this.chassisMat = new THREE.MeshStandardMaterial({
      color: config.chassisColor ?? 0x2c333d,
      roughness: 0.45,
      metalness: 0.72,
    });
    const darkJointMat = new THREE.MeshStandardMaterial({
      color: 0x161a20,
      roughness: 0.65,
      metalness: 0.6,
    });
    this.coreMat = new THREE.MeshStandardMaterial({
      color: initialPhase.auraColor,
      emissive: initialPhase.auraColor,
      emissiveIntensity: 1.9,
      roughness: 0.25,
      metalness: 0.2,
    });

    const showChassis = !config.hideDefaultChassis;

    // Articulated legs
    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.34 * rScale, 0.96 * hScale, 0);
    const legGeo = new THREE.BoxGeometry(0.32 * rScale, 0.96 * hScale, 0.36 * rScale);
    const leftLeg = new THREE.Mesh(legGeo, darkJointMat);
    leftLeg.position.y = -0.48 * hScale;
    leftLeg.castShadow = showChassis;
    leftLeg.visible = showChassis;
    this.leftLegPivot.add(leftLeg);

    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.34 * rScale, 0.96 * hScale, 0);
    const rightLeg = new THREE.Mesh(legGeo, darkJointMat);
    rightLeg.position.y = -0.48 * hScale;
    rightLeg.castShadow = showChassis;
    rightLeg.visible = showChassis;
    this.rightLegPivot.add(rightLeg);

    // Articulated upper torso
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.set(0, 0.96 * hScale, 0);

    const chest = new THREE.Mesh(
      new THREE.BoxGeometry(1.18 * rScale, 1.08 * hScale, 0.72 * rScale),
      this.chassisMat
    );
    chest.position.y = 0.56 * hScale;
    chest.castShadow = showChassis;
    chest.receiveShadow = showChassis;
    chest.visible = showChassis;
    this.torsoGroup.add(chest);

    // Shoulder pauldrons
    const pauldronGeo = new THREE.BoxGeometry(0.46 * rScale, 0.34 * hScale, 0.68 * rScale);
    const pL = new THREE.Mesh(pauldronGeo, this.chassisMat);
    pL.position.set(-0.74 * rScale, 1.02 * hScale, 0);
    pL.visible = showChassis;
    const pR = new THREE.Mesh(pauldronGeo, this.chassisMat);
    pR.position.set(0.74 * rScale, 1.02 * hScale, 0);
    pR.visible = showChassis;
    this.torsoGroup.add(pL, pR);

    // Head housing
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.52 * rScale, 0.44 * hScale, 0.50 * rScale),
      this.chassisMat
    );
    head.position.set(0, 1.32 * hScale, 0.04);
    head.castShadow = showChassis;
    head.visible = showChassis;
    this.torsoGroup.add(head);

    // Articulated arms
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.78 * rScale, 0.96 * hScale, 0);
    const armGeo = new THREE.BoxGeometry(0.28 * rScale, 0.98 * hScale, 0.30 * rScale);
    const lArm = new THREE.Mesh(armGeo, darkJointMat);
    lArm.position.y = -0.46 * hScale;
    lArm.castShadow = showChassis;
    lArm.visible = showChassis;
    this.leftArmPivot.add(lArm);

    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.78 * rScale, 0.96 * hScale, 0);
    const rArm = new THREE.Mesh(armGeo, darkJointMat);
    rArm.position.y = -0.46 * hScale;
    rArm.castShadow = showChassis;
    rArm.visible = showChassis;
    this.rightArmPivot.add(rArm);

    this.torsoGroup.add(this.leftArmPivot, this.rightArmPivot);
    this.root.add(this.leftLegPivot, this.rightLegPivot, this.torsoGroup);

    // Primary invisible body hitbox (raycastable by all hitscan, XR-9 & projectile weapons)
    const bodyHitMat = new THREE.MeshBasicMaterial({ visible: false });
    const bodyHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(config.collisionRadius * 1.95, config.collisionHeight * 0.96, config.collisionRadius * 1.5),
      bodyHitMat
    );
    bodyHitbox.position.set(0, config.collisionHeight * 0.5, 0);
    bodyHitbox.userData = {
      bossId: config.id,
      bossHitbox: true,
      isBossHitbox: true,
      bossWeakSpotId: null,
      damageMultiplier: 1.0,
    };
    this.root.add(bodyHitbox);
    this.hitboxes.push(bodyHitbox);

    // Dedicated glowing vulnerable area (weak-spot / containment node) meshes + hitboxes
    for (const va of config.vulnerableAreas) {
      const geo =
        va.shape === 'sphere'
          ? new THREE.SphereGeometry(va.size[0], 12, 10)
          : new THREE.BoxGeometry(va.size[0], va.size[1], va.size[2]);
      const vaMat = new THREE.MeshStandardMaterial({
        color: va.glowColor ?? initialPhase.auraColor,
        emissive: va.glowColor ?? initialPhase.auraColor,
        emissiveIntensity: 1.85,
        roughness: 0.2,
        metalness: 0.15,
      });
      const vaMesh = new THREE.Mesh(geo, vaMat);
      vaMesh.position.set(va.offset[0], va.offset[1], va.offset[2]);
      vaMesh.visible = this.vulnerableNodesExposed;
      vaMesh.userData = {
        bossId: config.id,
        bossHitbox: true,
        isBossHitbox: true,
        bossWeakSpotId: va.id,
        bossWeakSpotLabel: va.label,
        damageMultiplier: va.damageMultiplier,
      };
      this.torsoGroup.add(vaMesh);
      this.hitboxes.unshift(vaMesh);
      this.weakSpotMeshes.set(va.id, vaMesh);
    }

    // Subtle phase aura point light (disabled on Low/Potato graphics or custom character rigs)
    if (!lowLighting && showChassis) {
      this.auraLight = new THREE.PointLight(initialPhase.auraColor, 5.5, 9.5, 1.8);
      this.auraLight.position.set(0, config.collisionHeight * 0.65, 0.35);
      this.root.add(this.auraLight);
    } else {
      this.auraLight = null;
    }

    scene.add(this.root);
  }

  public areVulnerableNodesExposed(): boolean {
    return this.vulnerableNodesExposed;
  }

  public setVulnerableNodesExposed(exposed: boolean): void {
    this.vulnerableNodesExposed = exposed;
    const phaseIdx = this.phaseMgr.getCurrentPhaseIndex();
    for (const [id, mesh] of this.weakSpotMeshes.entries()) {
      const va = this.config.vulnerableAreas.find((v) => v.id === id);
      const phaseOk = !va?.activeInPhases || va.activeInPhases.includes(phaseIdx);
      mesh.visible = exposed && phaseOk;
    }
  }

  public getRaycastTargets(): THREE.Object3D[] {
    if (!this.alive || this.defeating) return [];
    if (this.vulnerableNodesExposed) return this.hitboxes;
    return this.hitboxes.filter((m) => !m.userData.bossWeakSpotId);
  }

  public getEffectiveBaseResistance(): number {
    if (this.baseResistanceOverride !== null) {
      return Math.max(0, Math.min(0.92, this.baseResistanceOverride));
    }
    const phase = this.phaseMgr.getCurrentPhase();
    if (phase.damageResistanceOverride !== undefined) {
      return Math.max(0, Math.min(0.92, phase.damageResistanceOverride));
    }
    return Math.max(0, Math.min(0.92, this.config.damageResistance.baseResistance));
  }

  public setWeakSpotHighlight(enabled: boolean): void {
    this.weakSpotHighlight = enabled;
    for (const mesh of this.weakSpotMeshes.values()) {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = enabled ? 1.85 : 0.35;
    }
  }

  public applyGraphicsSettings(settings: GraphicsSettings): void {
    const low = settings.lightingQuality === 'low' || settings.effectsQuality === 'off';
    if (this.auraLight) {
      this.auraLight.visible = !low;
    }
    this.attackCtrl.setLowEffects(low);
  }

  public applyChill(duration: number, slowRatio: number): void {
    const resist = this.config.damageResistance.chillResistance ?? 0.65;
    const effDur = duration * (1 - resist * 0.6);
    if (effDur > 0.1) {
      this.chillTimer = Math.max(this.chillTimer, effDur);
      this.chillSlowRatio = Math.min(this.chillSlowRatio, slowRatio);
    }
  }

  public applyDamage(input: BossDamageInput): BossDamageResult {
    const pos = new THREE.Vector3(this.x, this.y + this.config.collisionHeight * 0.55, this.z);
    if (!this.alive || this.defeating) {
      return { hit: false, appliedDamage: 0, weakSpotHit: false, weakSpotLabel: null, resisted: false, killed: false, remainingHealth: 0, pos };
    }

    const phaseIdx = this.phaseMgr.getCurrentPhaseIndex();
    let weakSpotMult = 1.0;
    let weakSpotHit = false;
    let weakSpotLabel: string | null = null;

    if (input.weakSpotId && this.vulnerableNodesExposed) {
      const va = this.config.vulnerableAreas.find((v) => v.id === input.weakSpotId);
      if (va && (!va.activeInPhases || va.activeInPhases.includes(phaseIdx))) {
        weakSpotHit = true;
        weakSpotMult = va.damageMultiplier;
        weakSpotLabel = va.label;
      }
    }

    const catMult = this.config.damageResistance.categoryMultipliers?.[input.category] ?? 1.0;
    const baseRes = this.getEffectiveBaseResistance();
    const armorMult = weakSpotHit ? 1.0 : (this.config.damageResistance.armorMultiplier ?? 1.0);
    // Weak-spot hits partially bypass base damage resistance; upgraded XR-9 & Overclocked weapons excel on exposed containment nodes
    const effectiveRes = weakSpotHit ? baseRes * 0.25 : baseRes;
    const isUpgradedXr9 =
      input.weaponId === 'xr9_borealis' ||
      input.weaponId === 'xr9_voltaic' ||
      input.weaponId === 'xr9_helios' ||
      input.weaponId === 'xr9_singularity';
    const nodeBonus = weakSpotHit ? (isUpgradedXr9 ? 1.22 : input.overclocked ? 1.15 : 1.0) : 1.0;
    const instaBonus = input.instaKillActive && this.config.damageResistance.immuneToInstaKill === false ? 3.0 : 1.0;

    const computed = input.rawDamage * weakSpotMult * nodeBonus * catMult * armorMult * (1 - effectiveRes) * instaBonus;
    const appliedDamage = Math.max(1, Math.round(computed));
    const resisted = !weakSpotHit && effectiveRes >= 0.25;

    this.health = Math.max(0, this.health - appliedDamage);
    this.hitFlashTimer = 0.12;
    if (weakSpotHit && !this.attackCtrl.isBusy()) {
      this.staggerTimer = Math.max(this.staggerTimer, this.config.animations.staggerDuration * 0.5);
    }

    // Evaluate phase thresholds (queued safely if mid-attack)
    this.phaseMgr.evaluateHealthRatio(this.health / this.maxHealth);

    const killed = this.health <= 0;
    if (killed) {
      this.defeating = true;
      this.defeatTimer = this.config.defeatBehavior.collapseDuration;
      this.attackCtrl.clearTelegraphVisuals();
    }

    return {
      hit: true,
      appliedDamage,
      weakSpotHit,
      weakSpotLabel,
      resisted,
      killed,
      remainingHealth: this.health,
      pos,
    };
  }

  public onPhaseVisualUpdate(phase: BossPhaseConfig): void {
    this.coreMat.color.setHex(phase.auraColor);
    this.coreMat.emissive.setHex(phase.auraColor);
    if (this.auraLight) {
      this.auraLight.color.setHex(phase.auraColor);
    }
    for (const [id, mesh] of this.weakSpotMeshes.entries()) {
      const va = this.config.vulnerableAreas.find((v) => v.id === id);
      const active = this.vulnerableNodesExposed && (!va?.activeInPhases || va.activeInPhases.includes(phase.index));
      mesh.visible = active;
      if (!va?.glowColor) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.color.setHex(phase.auraColor);
        mat.emissive.setHex(phase.auraColor);
      }
    }
  }

  public update(dt: number, ctx: BossRuntimeContext, aiPaused: boolean, onPhaseTransition: (p: BossPhaseConfig) => void): void {
    this.animTime += dt;

    if (this.chillTimer > 0) {
      this.chillTimer = Math.max(0, this.chillTimer - dt);
      if (this.chillTimer <= 0) this.chillSlowRatio = 1.0;
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.chassisMat.emissive.setHex(this.hitFlashTimer > 0 ? 0x552211 : 0x000000);
      this.chassisMat.emissiveIntensity = this.hitFlashTimer > 0 ? 0.9 : 0;
    }

    // Defeat collapse animation
    if (this.defeating) {
      this.isMoving = false;
      this.defeatTimer -= dt;
      const frac = 1 - Math.max(0, this.defeatTimer / Math.max(0.1, this.config.defeatBehavior.collapseDuration));
      if (!this.config.hideDefaultChassis) {
        this.root.rotation.x = -frac * (Math.PI * 0.45);
        this.root.position.set(this.x, this.y - frac * 0.45, this.z);
      } else {
        this.root.position.set(this.x, this.y, this.z);
      }
      if (this.defeatTimer <= 0) {
        this.alive = false;
      }
      return;
    }

    // Phase manager (defers transitions while attack telegraph/execution is active!)
    const canInterrupt = !this.attackCtrl.isBusy();
    this.phaseMgr.update(dt, canInterrupt, (newPhase) => {
      this.onPhaseVisualUpdate(newPhase);
      onPhaseTransition(newPhase);
    });

    if (this.staggerTimer > 0) {
      this.staggerTimer = Math.max(0, this.staggerTimer - dt);
    }

    let isMoving = false;
    if (!aiPaused) {
      const canMove = !this.phaseMgr.isTransitioning() && !this.attackCtrl.isBusy() && this.staggerTimer <= 0;
      if (canMove) {
        isMoving = this.navCtrl.update(dt, this, ctx);
      }
      const allowNewAttacks = !this.phaseMgr.isTransitioning() && this.staggerTimer <= 0 && !ctx.isPlayerDowned();
      this.attackCtrl.update(dt, this, ctx, allowNewAttacks);
    } else {
      // Keep telegraph visuals anchored if AI paused mid-test
      this.attackCtrl.update(0, this, ctx, false);
    }
    this.isMoving = isMoving;

    // Articulated rig animation
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.set(0, this.yaw, 0);

    const anim = this.config.animations;
    const atkState = this.attackCtrl.getState();

    if (this.phaseMgr.isTransitioning()) {
      // Phase roar / power surge pose
      this.torsoGroup.rotation.x = -0.22;
      this.leftArmPivot.rotation.x = -2.1;
      this.rightArmPivot.rotation.x = -2.1;
      const pulse = 1 + Math.sin(this.animTime * 24) * 0.05;
      this.root.scale.setScalar(pulse);
    } else if (atkState === 'telegraph') {
      // Clear readable wind-up animation
      this.root.scale.setScalar(1 + Math.sin(this.animTime * 18) * anim.telegraphScalePulse);
      this.torsoGroup.rotation.x = -0.28;
      this.leftArmPivot.rotation.x = -2.35;
      this.rightArmPivot.rotation.x = -2.35;
    } else if (atkState === 'executing') {
      this.root.scale.setScalar(1);
      this.torsoGroup.rotation.x = anim.attackLungeTilt;
      this.leftArmPivot.rotation.x = -0.35;
      this.rightArmPivot.rotation.x = -0.35;
    } else {
      this.root.scale.setScalar(1);
      if (isMoving) {
        const w = this.animTime * anim.walkCycleSpeed;
        this.leftLegPivot.rotation.x = Math.sin(w) * 0.52;
        this.rightLegPivot.rotation.x = -Math.sin(w) * 0.52;
        this.leftArmPivot.rotation.x = -Math.sin(w) * 0.42 - 0.15;
        this.rightArmPivot.rotation.x = Math.sin(w) * 0.42 - 0.15;
        this.torsoGroup.rotation.x = 0.08 + Math.abs(Math.sin(w)) * 0.05;
      } else {
        const bob = Math.sin(this.animTime * anim.idleBobSpeed);
        this.leftLegPivot.rotation.x *= 0.85;
        this.rightLegPivot.rotation.x *= 0.85;
        this.leftArmPivot.rotation.x = -0.15 + bob * 0.08;
        this.rightArmPivot.rotation.x = -0.15 - bob * 0.08;
        this.torsoGroup.rotation.x = bob * 0.03;
      }
    }

    // Pulse weak-spot glow subtly
    if (this.weakSpotHighlight) {
      const glow = 1.55 + Math.sin(this.animTime * 6.5) * 0.35;
      for (const mesh of this.weakSpotMeshes.values()) {
        (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = glow;
      }
    }
  }

  public dispose(scene: THREE.Scene): void {
    this.attackCtrl.dispose(scene);
    scene.remove(this.root);
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }
}

// ============================================================================
// PHASE 7 & 8 — ENCOUNTER MANAGER & CONFIGURABLE REWARD SYSTEM
// ============================================================================

export class BossEncounterManager {
  private ctx: BossRuntimeContext;
  private hud: BossHudController;
  private activeBoss: BossEntity | null = null;
  private status: BossEncounterStatus = 'idle';
  private elapsedTime = 0;
  private totalDamageDealt = 0;
  private weakSpotHits = 0;
  private grantedRewardIds = new Set<string>();
  private defeatedBossIds = new Set<string>();
  private processedDamageEventIds = new Set<string>();
  private aiPaused = false;
  private lastGraphicsSettings: GraphicsSettings | null = null;
  private outOfBoundsTimer = 0;

  constructor(ctx: BossRuntimeContext) {
    this.ctx = ctx;
    this.hud = new BossHudController();
  }

  public getStatus(): BossEncounterStatus {
    return this.status;
  }

  public hasActiveBoss(): boolean {
    return this.activeBoss !== null && this.status === 'active';
  }

  public isBossDefeated(bossId: string): boolean {
    return this.defeatedBossIds.has(bossId);
  }

  public getActiveBoss(): BossEntity | null {
    return this.activeBoss;
  }

  public isHudVisible(): boolean {
    return this.hud.isVisible();
  }

  public setCustomHudStatus(alertText: string | null, subSuffix: string | null = null): void {
    this.hud.setCustomHudStatus(alertText, subSuffix);
  }

  public setAiPaused(paused: boolean): void {
    this.aiPaused = paused;
  }

  public isAiPaused(): boolean {
    return this.aiPaused;
  }

  public applyGraphicsSettings(settings: GraphicsSettings): void {
    this.lastGraphicsSettings = settings;
    if (this.activeBoss) {
      this.activeBoss.applyGraphicsSettings(settings);
    }
  }

  public getRaycastTargets(): THREE.Object3D[] {
    if (!this.activeBoss || this.status !== 'active') return [];
    return this.activeBoss.getRaycastTargets();
  }

  /**
   * Starts a boss encounter. Prevents duplicate boss spawns if an encounter is already active,
   * and prevents defeated story bosses from reactivating.
   */
  public startEncounter(config: BossEntityConfig, spawnX: number, spawnZ: number): boolean {
    if (!config.isDevTestEntity && this.defeatedBossIds.has(config.id)) {
      this.ctx.showToast(`${config.name} ALREADY NEUTRALIZED`);
      return false;
    }
    if (this.activeBoss && this.status === 'active') {
      this.ctx.showToast('BOSS ENCOUNTER ALREADY ACTIVE');
      return false;
    }

    // Clean up any prior leftover defeated boss
    this.disposeActiveBoss();

    const spawnY = this.ctx.getSurfaceHeightAt(spawnX, spawnZ);
    const lowLighting =
      this.lastGraphicsSettings !== null &&
      (this.lastGraphicsSettings.lightingQuality === 'low' || this.lastGraphicsSettings.effectsQuality === 'off');

    const boss = new BossEntity(config, spawnX, spawnY, spawnZ, this.ctx.scene, lowLighting);
    this.activeBoss = boss;
    this.status = 'active';
    this.elapsedTime = 0;
    this.totalDamageDealt = 0;
    this.weakSpotHits = 0;
    this.outOfBoundsTimer = 0;
    this.processedDamageEventIds.clear();

    this.hud.show(boss);
    boss.config.sounds?.onSpawn?.();
    this.ctx.sound.playBossSpawn();
    this.ctx.spawnShockwaveRing(spawnX, spawnZ, 4.2, boss.phaseMgr.getCurrentPhase().auraColor);
    this.ctx.triggerCameraShake(0.32, 0.08);
    this.ctx.showToast(`BOSS ENCOUNTER: ${config.name}`);
    return true;
  }

  /**
   * Ends an active encounter cleanly (e.g., player defeat, area exit, or dev stop).
   */
  public endEncounter(reason: 'aborted' | 'defeat' = 'aborted'): void {
    if (!this.activeBoss) {
      this.hud.hide(reason === 'aborted');
      this.status = reason === 'defeat' ? 'defeat' : 'idle';
      return;
    }

    const name = this.activeBoss.config.name;
    this.disposeActiveBoss();
    this.hud.hide(reason === 'aborted');

    if (reason === 'defeat') {
      this.status = 'defeat';
      this.hud.showResultNotification('defeat', 'ENCOUNTER FAILED', `${name} REMAINS ACTIVE`, 3.6);
    } else {
      this.status = 'aborted';
    }
  }

  /**
   * Fully resets the encounter manager (clears boss, HUD, projectiles, hazard zones, defeat lockout, and reward dedupe tracking).
   */
  public resetEncounter(clearRewardHistory = true): void {
    this.disposeActiveBoss();
    this.hud.hide(true);
    this.status = 'idle';
    this.elapsedTime = 0;
    this.totalDamageDealt = 0;
    this.weakSpotHits = 0;
    this.outOfBoundsTimer = 0;
    this.processedDamageEventIds.clear();
    if (clearRewardHistory) {
      this.grantedRewardIds.clear();
      this.defeatedBossIds.clear();
    }
  }

  public applyDamage(input: BossDamageInput): BossDamageResult {
    if (!this.activeBoss || this.status !== 'active') {
      return {
        hit: false,
        appliedDamage: 0,
        weakSpotHit: false,
        weakSpotLabel: null,
        resisted: false,
        killed: false,
        remainingHealth: 0,
        pos: new THREE.Vector3(),
      };
    }

    if (input.damageEventId) {
      if (this.processedDamageEventIds.has(input.damageEventId)) {
        return {
          hit: false,
          appliedDamage: 0,
          weakSpotHit: false,
          weakSpotLabel: null,
          resisted: false,
          killed: false,
          remainingHealth: this.activeBoss.health,
          pos: new THREE.Vector3(this.activeBoss.x, this.activeBoss.y, this.activeBoss.z),
          duplicateRejected: true,
        };
      }
      this.processedDamageEventIds.add(input.damageEventId);
      if (this.processedDamageEventIds.size > 512) {
        const first = this.processedDamageEventIds.values().next().value;
        if (first !== undefined) this.processedDamageEventIds.delete(first);
      }
    }

    const res = this.activeBoss.applyDamage(input);
    if (res.hit) {
      this.totalDamageDealt += res.appliedDamage;
      if (res.weakSpotHit) this.weakSpotHits += 1;
      this.hud.notifyDamage();
      this.activeBoss.config.sounds?.onHit?.(res.weakSpotHit, res.resisted);
      this.ctx.sound.playBossHit(res.weakSpotHit, res.resisted);

      if (res.killed) {
        this.onBossDefeated(this.activeBoss);
      }
    }
    return res;
  }

  public applyExplosiveDamage(
    x: number,
    z: number,
    radius: number,
    maxDamage: number,
    category: BossDamageCategory = 'explosive',
    instaKillActive = false,
    extra?: { weaponId?: string; overclocked?: boolean; damageEventId?: string; weakSpotId?: string | null }
  ): BossDamageResult | null {
    if (!this.activeBoss || this.status !== 'active') return null;
    const dx = this.activeBoss.x - x;
    const dz = this.activeBoss.z - z;
    const dist = Math.hypot(dx, dz);
    const effectiveRadius = radius + this.activeBoss.config.collisionRadius;
    if (dist > effectiveRadius) return null;

    const falloff = Math.max(0.25, 1 - dist / Math.max(0.1, effectiveRadius));
    return this.applyDamage({
      rawDamage: Math.round(maxDamage * falloff),
      category,
      instaKillActive,
      weaponId: extra?.weaponId,
      overclocked: extra?.overclocked,
      damageEventId: extra?.damageEventId,
      weakSpotId: extra?.weakSpotId,
    });
  }

  public applyChill(duration: number, slowRatio: number): void {
    if (this.activeBoss && this.status === 'active') {
      this.activeBoss.applyChill(duration, slowRatio);
    }
  }

  public onPlayerGameOver(): void {
    if (this.status === 'active') {
      this.endEncounter('defeat');
    }
  }

  public update(dt: number): void {
    this.hud.update(dt, this.activeBoss);

    if (!this.activeBoss || this.status !== 'active') return;
    this.elapsedTime += dt;

    // Check arena out-of-bounds reset policy (if player leaves encounter area)
    const arena = this.activeBoss.config.arena;
    if (arena && arena.enforceBounds && arena.outOfBoundsBehavior === 'reset_encounter') {
      const p = this.ctx.getPlayerPosition();
      const distP = Math.hypot(p.x - arena.centerX, p.z - arena.centerZ);
      if (distP > arena.radius + 3.0) {
        this.outOfBoundsTimer += dt;
        if (this.outOfBoundsTimer >= 3.5) {
          this.ctx.showToast('LEFT BOSS ENCOUNTER AREA — ENCOUNTER RESET');
          this.endEncounter('aborted');
          return;
        }
      } else {
        this.outOfBoundsTimer = 0;
      }
    }

    this.activeBoss.update(dt, this.ctx, this.aiPaused, (newPhase) => {
      this.hud.notifyPhaseChange(newPhase.name);
      this.activeBoss?.config.sounds?.onPhaseChange?.(newPhase.index);
      this.ctx.sound.playBossPhaseTransition(newPhase.index);
      this.ctx.spawnShockwaveRing(this.activeBoss!.x, this.activeBoss!.z, 5.2, newPhase.auraColor);
      this.ctx.triggerCameraShake(0.30, 0.09);
      this.ctx.showToast(`${this.activeBoss!.config.name} — PHASE ${newPhase.index + 1}: ${newPhase.name}`);
    });

    // After defeat collapse finishes, clean up mesh & HUD
    if (!this.activeBoss.alive) {
      this.disposeActiveBoss();
      this.hud.hide(false);
      this.status = 'victory';
    }
  }

  private onBossDefeated(boss: BossEntity): void {
    if (!boss.config.isDevTestEntity) {
      this.defeatedBossIds.add(boss.config.id);
    }
    const def = boss.config.defeatBehavior;
    if (def.clearProjectilesOnDefeat) {
      boss.attackCtrl.clearProjectiles(this.ctx.scene);
    }
    boss.attackCtrl.clearHazardZones(this.ctx.scene);
    boss.attackCtrl.clearTelegraphVisuals();
    boss.setVulnerableNodesExposed(false);

    boss.config.sounds?.onDefeat?.();
    this.ctx.sound.playBossDefeat();
    this.ctx.spawnShockwaveRing(boss.x, boss.z, 6.4, def.explosionColor);
    this.ctx.spawnImpactSparks(
      new THREE.Vector3(boss.x, boss.y + boss.config.collisionHeight * 0.5, boss.z),
      def.explosionColor,
      24
    );
    this.ctx.triggerCameraShake(0.40, 0.12);

    const rewardSummary = this.grantConfiguredRewards(boss);
    this.hud.showResultNotification(
      'victory',
      def.victoryTitle,
      rewardSummary || def.victorySubtitle,
      4.2
    );
  }

  private grantConfiguredRewards(boss: BossEntity): string {
    const rw = boss.config.rewards;
    if (!rw || !rw.id) return '';
    // Duplicate reward protection
    if (this.grantedRewardIds.has(rw.id)) {
      return 'REWARDS ALREADY CLAIMED';
    }
    this.grantedRewardIds.add(rw.id);

    const parts: string[] = [];
    if (rw.points && rw.points > 0) {
      this.ctx.grantPoints(rw.points);
      parts.push(`+${rw.points} PTS`);
    }
    if (rw.refillAmmo) {
      this.ctx.refillPlayerAmmo();
      parts.push('AMMO REFILLED');
    }
    if (rw.powerUps && rw.powerUps.length > 0) {
      for (let i = 0; i < rw.powerUps.length; i++) {
        const angle = (i / rw.powerUps.length) * Math.PI * 2;
        const px = boss.x + Math.cos(angle) * (i === 0 ? 0 : 1.1);
        const pz = boss.z + Math.sin(angle) * (i === 0 ? 0 : 1.1);
        this.ctx.spawnPowerUpAt(rw.powerUps[i], px, pz);
      }
      parts.push(`POWER-UP: ${rw.powerUps.map((p) => p.replace('_', ' ').toUpperCase()).join(', ')}`);
    }
    if (rw.unlockDoorIds && rw.unlockDoorIds.length > 0) {
      for (const doorId of rw.unlockDoorIds) {
        this.ctx.unlockDoorById(doorId);
      }
      parts.push('AREA ACCESS GRANTED');
    }
    if (rw.specialEquipment) {
      this.ctx.grantSpecialEquipment(rw.specialEquipment);
      parts.push('EQUIPMENT GRANTED');
    }
    if (rw.questProgressId) {
      this.ctx.onQuestBossDefeated?.(rw.questProgressId, boss.config.id);
      parts.push('OBJECTIVE UPDATED');
    }
    return parts.join(' • ');
  }

  public getStateSnapshot() {
    const b = this.activeBoss;
    const phase = b ? b.phaseMgr.getCurrentPhase() : null;
    return {
      status: this.status,
      active: this.hasActiveBoss(),
      hudVisible: this.hud.isVisible(),
      bossId: b ? b.config.id : null,
      name: b ? b.config.name : null,
      health: b ? Math.round(b.health) : 0,
      maxHealth: b ? Math.round(b.maxHealth) : 0,
      healthRatio: b ? Number((b.health / Math.max(1, b.maxHealth)).toFixed(3)) : 0,
      phaseIndex: b ? b.phaseMgr.getCurrentPhaseIndex() : 0,
      phaseCount: b ? b.phaseMgr.getPhaseCount() : 0,
      phaseName: phase ? phase.name : null,
      isTransitioning: b ? b.phaseMgr.isTransitioning() : false,
      attackState: b ? b.attackCtrl.getState() : 'idle',
      activeAttackId: b ? (b.attackCtrl.getActiveAttack()?.id ?? null) : null,
      attackCooldowns: b ? b.attackCtrl.getCooldownSnapshot() : {},
      damageResistance: b ? Number(b.getEffectiveBaseResistance().toFixed(2)) : 0,
      totalDamageDealt: Math.round(this.totalDamageDealt),
      weakSpotHits: this.weakSpotHits,
      rewardsGranted: Array.from(this.grantedRewardIds),
      position: b ? { x: Number(b.x.toFixed(2)), y: Number(b.y.toFixed(2)), z: Number(b.z.toFixed(2)) } : null,
      trainingDummy: b ? b.trainingDummy : false,
      elapsedTime: Number(this.elapsedTime.toFixed(1)),
      aiPaused: this.aiPaused,
    };
  }

  private disposeActiveBoss(): void {
    if (this.activeBoss) {
      this.activeBoss.dispose(this.ctx.scene);
      this.activeBoss = null;
    }
  }
}

// ============================================================================
// DEVELOPER-ONLY TEST BOSS / TRAINING TARGET FACTORY
// (Strictly for Developer Mode validation — NOT a story/Easter Egg boss)
// ============================================================================

export function createDevTestBossConfig(options?: {
  trainingDummy?: boolean;
  maxHealth?: number;
  arenaCenter?: { x: number; z: number; radius?: number };
}): BossEntityConfig {
  const dummy = Boolean(options?.trainingDummy);
  const maxHealth = options?.maxHealth ?? 5000;

  return {
    id: dummy ? 'dev_training_target' : 'dev_test_boss',
    name: dummy ? 'TRAINING TARGET // MK-0' : 'TEST CHASSIS // MK-0',
    subtitle: dummy ? 'DEV SANDBOX CALIBRATION DUMMY' : 'DEV FRAMEWORK TEST ENTITY',
    maxHealth,
    moveSpeed: 3.1,
    collisionRadius: 0.78,
    collisionHeight: 2.55,
    chassisColor: 0x2f3640,
    accentColor: 0xe6a832,
    isDevTestEntity: true,
    trainingDummy: dummy,
    damageResistance: {
      baseResistance: 0.15,
      armorMultiplier: 0.9,
      immuneToInstaKill: true,
      chillResistance: 0.65,
      categoryMultipliers: {
        pistol: 1.0,
        smg: 1.0,
        ar: 1.0,
        shotgun: 1.05,
        sniper: 1.25,
        lmg: 1.0,
        plasma: 1.15,
        cryo: 1.0,
        singularity: 1.1,
        vortex_pulse: 1.15,
        explosive: 1.2,
        melee: 1.15,
      },
    },
    vulnerableAreas: [
      {
        id: 'head_visor',
        label: 'OPTIC VISOR',
        shape: 'box',
        offset: [0, 1.32, 0.28],
        size: [0.46, 0.24, 0.18],
        damageMultiplier: 2.0,
        glowColor: 0x38d6f0,
      },
      {
        id: 'reactor_core',
        label: 'CHEST CORE',
        shape: 'sphere',
        offset: [0, 0.60, 0.40],
        size: [0.24, 0, 0],
        damageMultiplier: 2.5,
        glowColor: 0xff9c33,
      },
    ],
    phases: [
      {
        index: 0,
        name: 'STANDARD PROTOCOL',
        healthThreshold: 1.0,
        speedMultiplier: 1.0,
        movementMode: 'pursue',
        auraColor: 0x38d6f0,
        unlockedAttacks: ['sweeping_strike', 'ground_slam'],
      },
      {
        index: 1,
        name: 'TACTICAL ESCALATION',
        healthThreshold: 0.65,
        speedMultiplier: 1.22,
        damageResistanceOverride: 0.20,
        movementMode: 'strafe_pursue',
        auraColor: 0xe6a832,
        unlockedAttacks: ['sweeping_strike', 'ground_slam', 'energy_barrage'],
      },
      {
        index: 2,
        name: 'OVERDRIVE PROTOCOL',
        healthThreshold: 0.30,
        speedMultiplier: 1.42,
        damageResistanceOverride: 0.10,
        movementMode: 'aggressive_rush',
        auraColor: 0xff3b30,
        unlockedAttacks: ['sweeping_strike', 'ground_slam', 'charge_lunge', 'energy_barrage'],
      },
    ],
    attacks: [
      {
        id: 'sweeping_strike',
        name: 'HEAVY SWEEP',
        kind: 'sweeping_strike',
        minRange: 0,
        maxRange: 3.6,
        requiresLineOfSight: true,
        telegraphDuration: 0.72,
        executionDuration: 0.28,
        recoveryDuration: 0.65,
        cooldown: 2.6,
        damage: 32,
        radius: 3.4,
        telegraphColor: 0xff6b2b,
        soundKind: 'sweep',
      },
      {
        id: 'ground_slam',
        name: 'SEISMIC SLAM',
        kind: 'ground_slam',
        minRange: 0,
        maxRange: 6.2,
        requiresLineOfSight: false,
        telegraphDuration: 1.05,
        executionDuration: 0.35,
        recoveryDuration: 0.95,
        cooldown: 5.5,
        damage: 40,
        radius: 5.4,
        telegraphColor: 0xff3b30,
        soundKind: 'slam',
      },
      {
        id: 'energy_barrage',
        name: 'PLASMA VOLLEY',
        kind: 'energy_barrage',
        minRange: 4.0,
        maxRange: 22.0,
        requiresLineOfSight: true,
        telegraphDuration: 0.85,
        executionDuration: 0.30,
        recoveryDuration: 0.75,
        cooldown: 4.5,
        damage: 24,
        radius: 0.5,
        projectileSpeed: 15.5,
        projectileCount: 3,
        telegraphColor: 0x38d6f0,
        soundKind: 'projectile',
      },
      {
        id: 'charge_lunge',
        name: 'ARMORED CHARGE',
        kind: 'charge_lunge',
        minRange: 3.5,
        maxRange: 13.0,
        requiresLineOfSight: true,
        telegraphDuration: 0.95,
        executionDuration: 0.62,
        recoveryDuration: 1.05,
        cooldown: 6.2,
        damage: 45,
        radius: 8.0,
        telegraphColor: 0xffaa2b,
        soundKind: 'lunge',
      },
    ],
    animations: {
      idleBobSpeed: 2.4,
      walkCycleSpeed: 5.8,
      turnSpeed: 5.2,
      telegraphScalePulse: 0.045,
      attackLungeTilt: 0.32,
      staggerDuration: 0.35,
      defeatDuration: 1.35,
    },
    defeatBehavior: {
      collapseDuration: 1.35,
      explosionColor: 0x38d6f0,
      victoryTitle: dummy ? 'TRAINING TARGET NEUTRALIZED' : 'TEST ENCOUNTER CLEARED',
      victorySubtitle: 'BOSS FRAMEWORK VALIDATION COMPLETE',
      clearProjectilesOnDefeat: true,
    },
    rewards: {
      id: dummy ? 'dev_training_reward' : 'dev_test_boss_reward',
      points: 1500,
      refillAmmo: true,
      powerUps: ['max_ammo'],
    },
    arena: options?.arenaCenter
      ? {
          centerX: options.arenaCenter.x,
          centerZ: options.arenaCenter.z,
          radius: options.arenaCenter.radius ?? 26,
          enforceBounds: true,
          allowRoomTransitions: true,
          outOfBoundsBehavior: 'clamp',
        }
      : undefined,
  };
}
