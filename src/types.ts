import * as THREE from 'three';

export type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type ZoneId =
  | 'lab'
  | 'barracks'
  | 'power'
  | 'research'
  | 'testing'
  | 'archives'
  | 'containment'
  | 'tunnels'
  | 'ops'
  | 'reactor'
  | 'loading'
  | 'exterior'
  | 'security_annex'
  | 'warehouse'
  | 'aux_research'
  | 'service_tunnel';

export type DualHand = 'left' | 'right';

export interface DualWieldConfig {
  leftRpm?: number;
  rightRpm?: number;
  handOffsetX?: number;
  explosiveEnergy?: boolean;
}

export type WeaponId =
  | 'm9_pistol'
  | 'burst_pistol'
  | 'breacher_shotgun'
  | 'sweeper_shotgun'
  | 'tactical_smg'
  | 'vanguard_ar15'
  | 'phantom_carbine'
  | 'sentinel_marksman'
  | 'valkyrie_sniper'
  | 'vulcan_lmg'
  | 'plasma_carbine'
  | 'cryo_vortex'
  | 'singularity_rift'
  | 'vortex_pulse_pistol';

export type WeaponCategory =
  | 'pistol'
  | 'shotgun'
  | 'smg'
  | 'ar'
  | 'sniper'
  | 'lmg'
  | 'plasma'
  | 'cryo'
  | 'singularity'
  | 'vortex_pulse';

export type WeaponFireMode = 'semi' | 'auto' | 'burst';

export type OverclockEffect =
  | 'none'
  | 'explosive_rounds'
  | 'flechette_pierce'
  | 'incendiary'
  | 'high_caliber_stagger'
  | 'arc_chain'
  | 'cryo_shatter_nova'
  | 'event_horizon_collapse'
  | 'vortex_overdrive_pulse';

export type StimId =
  | 'vitality'
  | 'reload_stim'
  | 'rapid_fire'
  | 'emergency_defib'
  | 'adrenaline_surge'
  | 'tactical_holster'
  | 'precision_optics'
  | 'blast_shield';

export interface OverclockUpgradeDef {
  name: string;
  description: string;
  damage: number;
  headshotMult: number;
  rpm: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  pellets?: number;
  effectiveRange: number;
  maxFalloffRange: number;
  minDamageMult: number;
  spreadMult?: number;
  maxPenetration: number;
  penetrationFalloff: number;
  fireMode?: WeaponFireMode;
  burstCount?: number;
  tracerColor: number;
  specialEffect: OverclockEffect;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  overclockedName: string;
  category: WeaponCategory;
  fireMode: WeaponFireMode;
  automatic: boolean;
  dualWield?: boolean;
  dualWieldConfig?: DualWieldConfig;
  burstCount: number;
  burstDelay: number;
  damage: number;
  headshotMult: number;
  rpm: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  pellets: number;
  effectiveRange: number;
  maxFalloffRange: number;
  minDamageMult: number;
  spreadHip: number;
  spreadAds: number;
  recoilKick: number;
  adsFov: number;
  moveSpeedMult: number;
  maxPenetration: number;
  penetrationFalloff: number;
  rarityWeight: number; // for Ordnance Locker
  tracerColor: number;
  overclockedTracerColor: number;
  overclock: OverclockUpgradeDef;
}

export interface WeaponInstance {
  id: WeaponId;
  mag: number;
  reserve: number;
  overclocked: boolean;
}

export type WeaponOpticType =
  | 'telescopic'
  | 'reflex'
  | 'micro_reflex'
  | 'holographic'
  | 'ring_optic'
  | 'iron';

export type WeaponReticleStyle =
  | 'mil_dot'
  | 'chevron_dmr'
  | 'red_dot'
  | 'holo_plasma'
  | 'holo_cryo'
  | 'holo_singularity'
  | 'emerald_ring'
  | 'iron';

export interface WeaponOpticConfig {
  opticType: WeaponOpticType;
  opticLabel: string;
  magnified: boolean;
  opticCenterY: number;
  opticCenterZ: number;
  rearOpticZ: number;
  adsOffset: { x: number; y: number; z: number };
  adsFovOverride?: number;
  reticleStyle: WeaponReticleStyle;
  reticleColor: number;
  overclockReticleColor: number;
  lensTint: number;
  lensOpacity: number;
  hideHipCrosshairInAds: boolean;
}

export interface OpticDiagnosticsSnapshot {
  weaponId: WeaponId | 'none';
  weaponName: string;
  overclocked: boolean;
  dualWieldActive: boolean;
  opticType: WeaponOpticType | 'none';
  opticLabel: string;
  adsActive: boolean;
  adsBlend: number;
  magnifiedScope: boolean;
  baseFov: number;
  currentFov: number;
  magnification: number;
  cameraPos: { x: number; y: number; z: number };
  cameraNear: number;
  viewmodelPos: { x: number; y: number; z: number };
  rearOpticCameraZ: number | null;
  nearClipMargin: number | null;
  nearClipSafe: boolean;
  reticleFound: boolean;
  reticleVisible: boolean;
  reticleNdc: { x: number; y: number } | null;
  reticleErrorDeg: number | null;
  firingRayErrorDeg: number | null;
  lensCount: number;
  allLensesTransparent: boolean;
  maxLensOpacity: number;
  graphicsPreset: GraphicsPresetId;
}

export type MeleeWeaponId = 'combat_knife' | 'tactical_bowie' | 'arc_blade';

export interface MeleeWeaponDef {
  id: MeleeWeaponId;
  name: string;
  range: number;
  coneAngleDeg: number;
  cooldown: number;
  animDuration: number;
  baseDamage: number;
  roundScaling: 'exact_round' | 'flat';
  hitPoints: number;
  killPoints: number;
  knockback: number;
}

export type PlayerStance = 'standing' | 'crouching' | 'prone';

export type SpecialGrenadeId = 'pulse_lure' | 'cryo_burst';

export interface SpecialGrenadeDef {
  id: SpecialGrenadeId;
  name: string;
  shortName: string;
  fuseTime: number;
  lureRadius: number;
  blastRadius: number;
  maxDamage: number;
  color: number;
}

export type KeybindAction =
  | 'moveForward'
  | 'moveBack'
  | 'moveLeft'
  | 'moveRight'
  | 'shoot'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'prone'
  | 'sprint'
  | 'tacticalDive'
  | 'melee'
  | 'weapon1'
  | 'weapon2'
  | 'weapon3'
  | 'reload'
  | 'interact'
  | 'frag'
  | 'fragAlt'
  | 'specialGrenade'
  | 'specialAttack'
  | 'inspectWeapon'
  | 'devPanel'
  | 'scoreboard';

export type KeybindConfig = Record<KeybindAction, string>;

export type GraphicsPresetId = 'ultra' | 'medium' | 'low' | 'potato' | 'custom';
export type ShadowQuality = 'off' | 'low' | 'medium' | 'high';
export type LightingQuality = 'low' | 'medium' | 'high';
export type ParticleQuality = 'minimal' | 'low' | 'medium' | 'high';
export type EffectsQuality = 'off' | 'low' | 'medium' | 'high';
export type ViewDistanceQuality = 'near' | 'medium' | 'far';
export type FpsLimitOption = 0 | 30 | 60 | 120;

export interface GraphicsSettings {
  preset: GraphicsPresetId;
  renderScale: number;
  shadowQuality: ShadowQuality;
  lightingQuality: LightingQuality;
  particleQuality: ParticleQuality;
  effectsQuality: EffectsQuality;
  antiAliasing: boolean;
  viewDistance: ViewDistanceQuality;
  fpsLimit: FpsLimitOption;
  showFpsCounter: boolean;
  autoDetectDone: boolean;
}

export interface HardwareDetectionResult {
  recommendedPreset: Exclude<GraphicsPresetId, 'custom'>;
  gpuName: string;
  cores: number;
  memoryGb: number | null;
  isChromebook: boolean;
  isSoftwareRenderer: boolean;
  score: number;
  reason: string;
  measuredMs?: number;
}

export interface GameplayIntegrityReport {
  ok: boolean;
  preset: GraphicsPresetId;
  collidersCount: number;
  doorsCount: number;
  bioStimsCount: number;
  trapsCount: number;
  workbenchesCount: number;
  windowsCount: number;
  houndSpawnsCount: number;
  ordnanceLockerValid: boolean;
  overclockStationValid: boolean;
  powerSwitchValid: boolean;
  playerWalkable: boolean;
  notes: string[];
}

export interface PlayerSettings {
  sensitivity: number;
  adsSensitivity: number;
  invertY: boolean;
  fov: number;
  masterVolume: number;
  ambientVolume: number;
  muted: boolean;
  keybinds: KeybindConfig;
  graphics: GraphicsSettings;
}

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  doorId?: string;
  tag?: string;
  kind?: 'wall' | 'door' | 'window' | 'machine' | 'prop' | 'shaft' | 'railing' | 'buildable';
}

export interface InteractableInspectionEntry {
  id: string;
  label: string;
  kind: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  range: number;
  distance: number;
  inRange: boolean;
  hasLineOfSight: boolean;
  registered: boolean;
  canTrigger: boolean;
  status: string;
  selected: boolean;
}

export interface DoorDef {
  id: string;
  label: string;
  cost: number;
  requiresPower: boolean;
  connects: [ZoneId, ZoneId];
  x: number;
  z: number;
  width: number;
  orientation: 'EW' | 'NS'; // EW spans along X (blocks Z); NS spans along Z (blocks X)
  open: boolean;
  openProgress: number;
  mesh: THREE.Group;
  collider: AABB;
  statusLight?: THREE.MeshStandardMaterial;
}

export interface WindowBarricade {
  id: string;
  zone: ZoneId;
  x: number;
  z: number;
  inwardX: number;
  inwardZ: number;
  spawnX: number;
  spawnZ: number;
  planks: number; // 0..4
  maxPlanks: number;
  plankMeshes: THREE.Mesh[];
  repairCooldown: number;
}

export interface HoundSpawnPoint {
  id: string;
  zone: ZoneId;
  x: number;
  z: number;
}

export interface WallBuyDef {
  id: string;
  weaponId: WeaponId;
  cost: number;
  ammoCost: number;
  x: number;
  z: number;
  facing: number; // Y rotation
  zone: ZoneId;
}

export interface BioStimDef {
  id: StimId;
  name: string;
  shortName: string;
  description: string;
  cost: number;
  requiresPower: boolean;
  color: number;
  x: number;
  z: number;
  facing: number;
  zone: ZoneId;
  glowMat?: THREE.MeshStandardMaterial;
  pointLight?: THREE.PointLight;
  collider?: AABB;
  root?: THREE.Group;
  disabled?: boolean;
  powerPulse?: number;
}

export interface DataCoreDef {
  id: string;
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  activated: boolean;
  mesh: THREE.Mesh;
  light: THREE.PointLight;
}

export interface QuestTerminalDef {
  id: string;
  questId: string;
  label: string;
  zone: ZoneId;
  x: number;
  z: number;
  facing: number;
  activated: boolean;
  screenMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
}

export interface QuestCollectibleDef {
  id: string;
  questId: string;
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  unlocked: boolean;
  collected: boolean;
  mesh: THREE.Group;
  light: THREE.PointLight;
}

export interface QuestValveDef {
  id: string;
  questId: string;
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  purged: boolean;
  wheel: THREE.Object3D;
  indicatorMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
}

export interface PrototypePedestalState {
  id: string;
  questId: string;
  rewardWeaponId: WeaponId;
  label: string;
  zone: ZoneId;
  x: number;
  z: number;
  facing: number;
  state: 'locked' | 'calibrating' | 'ready' | 'claimed';
  timer: number;
  root: THREE.Group;
  previewGroup: THREE.Group;
  beamMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  light: THREE.PointLight;
  collider: AABB;
}

export type ProjectEchoClueId = 'echo_clue_research' | 'echo_clue_barracks' | 'echo_clue_power';

export interface ProjectEchoTerminalDef {
  id: string;
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  facing: number;
  screenMat: THREE.MeshStandardMaterial;
  screenCanvas: HTMLCanvasElement;
  screenTexture: THREE.CanvasTexture;
  ledMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
  updateScreen: (mode: 'corrupted' | 'active' | 'complete', cluesFound: number) => void;
}

export interface ProjectEchoClueDef {
  id: ProjectEchoClueId;
  label: string;
  category: string;
  header: string;
  message: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  teleportPos: { x: number; z: number; yaw: number };
  indicatorMat: THREE.MeshStandardMaterial;
  mesh: THREE.Group;
}

export interface ProjectEchoMapObjects {
  terminal: ProjectEchoTerminalDef;
  clues: ProjectEchoClueDef[];
}

export interface ProjectEchoRuntimeState {
  started: boolean;
  completed: boolean;
  rewardGranted: boolean;
  cluesFoundCount: number;
  totalClues: number;
  cluesFoundIds: ProjectEchoClueId[];
  clues: Array<{
    id: ProjectEchoClueId;
    label: string;
    zone: ZoneId;
    found: boolean;
    x: number;
    z: number;
    yaw: number;
  }>;
  terminalPos: { x: number; z: number; yaw: number };
}

export interface OrdnanceLockerState {
  x: number;
  z: number;
  facing: number;
  cost: number;
  state: 'idle' | 'rolling' | 'ready';
  timer: number;
  rolledWeaponId: WeaponId | null;
  rolledIsPrototype: boolean;
  usesAtLocation: number;
  locationIndex: number;
  root: THREE.Group;
  lid: THREE.Object3D | null;
  previewGroup: THREE.Group;
  prototypeBeam: THREE.Mesh;
  light: THREE.PointLight;
  collider: AABB;
}

export interface OverclockStationState {
  x: number;
  z: number;
  facing: number;
  cost: number;
  state: 'idle' | 'upgrading' | 'ready';
  timer: number;
  storedWeapon: WeaponInstance | null;
  root: THREE.Group;
  previewGroup: THREE.Group;
  light: THREE.PointLight;
  collider: AABB;
}

export interface PowerSwitchState {
  x: number;
  z: number;
  activated: boolean;
  lever: THREE.Object3D;
  light: THREE.PointLight;
  indicatorMat: THREE.MeshStandardMaterial;
}

export type ZombieMovementType = 'normal' | 'sprinter' | 'crawler';
export type ZombieAIState = 'CHASE' | 'ATTACK' | 'WANDER' | 'DEAD';

export interface ShotHitRecord {
  zombieId: number;
  damage: number;
  headshot: boolean;
  killed: boolean;
  penetrationIndex: number;
  pelletIndex: number;
  distance: number;
}

export type PowerUpType =
  | 'max_ammo'
  | 'insta_kill'
  | 'double_points'
  | 'nuke'
  | 'carpenter'
  | 'fire_sale';

export interface ActivePowerUpTimers {
  insta_kill: number;
  double_points: number;
  fire_sale: number;
}

export interface QuestDossierDef {
  id: string;
  questId: string;
  stageId: string;
  label: string;
  subtitle: string;
  clueText: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  mesh: THREE.Group;
  light: THREE.PointLight;
}

export interface QuestSwitchDef {
  id: string;
  questId: string;
  stageId: string;
  label: string;
  symbol: string;
  orderIndex: number; // 0, 1, 2 for ordered sequence puzzles
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  facing: number;
  activated: boolean;
  indicatorMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
}

export interface WalkableSurface {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  // Flat platform uses y0 === y1; ramps interpolate along rampAxis ('x' or 'z') from y0 (at min) to y1 (at max)
  y0: number;
  y1: number;
  rampAxis?: 'x' | 'z';
}

export type TrapKind = 'electric_corridor' | 'auto_turret' | 'reactor_purge' | 'electric_floor';

export interface TrapDef {
  id: string;
  kind: TrapKind;
  name: string;
  zone: ZoneId;
  cost: number;
  requiresPower: boolean;
  duration: number;
  cooldown: number;
  // Console interaction position
  consoleX: number;
  consoleZ: number;
  // Hazard area or turret position
  hazardMinX: number;
  hazardMaxX: number;
  hazardMinZ: number;
  hazardMaxZ: number;
  centerX: number;
  centerZ: number;
  radius: number;
  damagePerSec: number;
  turretAmmoMax?: number;
  // Runtime visual references
  active: boolean;
  activeTimer: number;
  cooldownTimer: number;
  turretAmmo?: number;
  turretFireCooldown?: number;
  consoleIndicatorMat: THREE.MeshStandardMaterial;
  hazardGroup: THREE.Group;
  hazardLight: THREE.PointLight;
  turretHead?: THREE.Object3D;
}

export type BuildableId = 'defensive_shield' | 'portable_defense' | 'experimental_equipment';

export interface BuildablePartDef {
  id: string;
  buildableId: BuildableId;
  partName: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  mesh: THREE.Group;
  light: THREE.PointLight;
}

export interface BuildableWorkbenchDef {
  id: string;
  label: string;
  zone: ZoneId;
  x: number;
  z: number;
  facing: number;
  root: THREE.Group;
  light: THREE.PointLight;
  collider: AABB;
}

export interface PrototypeTuningConfig {
  singularityRadius: number;
  singularityDuration: number;
  singularityOverclockRadius: number;
  singularityOverclockDuration: number;
  cryoFreezeDuration: number;
  cryoAoeRadius: number;
  vortexSplashDamage: number;
  vortexOverdriveSplashDamage: number;
  vortexSplashRadius: number;
  vortexOverdriveSplashRadius: number;
  vortexSelfDamageMax: number;
  dualEnergyDirectDamage: number;
  dualEnergySplashDamage: number;
  dualEnergySplashRadius: number;
  dualEnergyOverclockDirectDamage: number;
  dualEnergyOverclockSplashDamage: number;
  dualEnergyOverclockSplashRadius: number;
  dualEnergySelfDamageMax: number;
}

export interface DiagnosticEntry {
  time: string;
  level: 'info' | 'warn' | 'error';
  source: string;
  message: string;
}

export interface LastShotTelemetry {
  weaponId: WeaponId;
  overclocked: boolean;
  hitCount: number;
  headshotCount: number;
  maxPenetrationDepth: number;
  totalDamage: number;
  blockedByWall: boolean;
  timestamp: number;
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    score: number;
    points: number;
    totalPointsEarned: number;
    round: number;
    isSpecialRound: boolean;
    specialRoundCount: number;
    pendingHoundStrikes: number;
    kills: number;
    meleeKills: number;
    lives: number;
    health: number;
    maxHealth: number;
    downed: boolean;
    reviveProgress: number;
    reviveRecoveryTimer: number;
    soloRevivesLeft: number;
    defibPurchases: number;
    defibMachineRemoved: boolean;
    lastStandActive: boolean;
    lastStandExplosive: boolean;
    startingPistolOverclocked: boolean;
    inspecting: boolean;
    powerOn: boolean;
    zone: ZoneId;
    zombiesRemaining: number;
    zombiesAlive: number;
    weapon: string;
    loadoutCount: number;
    activeSlot: number;
    meleeWeapon: string;
    meleeKey: string;
    meleeCooldown: number;
    mag: number;
    reserve: number;
    grenades: number;
    maxGrenades: number;
    cookingFrag: boolean;
    fragCookRemaining: number;
    specialGrenadeType: SpecialGrenadeId | null;
    specialGrenades: number;
    maxSpecialGrenades: number;
    stance: PlayerStance;
    diving: boolean;
    diveRecoveryTimer: number;
    diveBlastCount: number;
    lastDiveBlast: {
      x: number;
      z: number;
      radius: number;
      maxDamage: number;
      nearbyCount: number;
      hits: number;
      round: number;
    } | null;
    fov: number;
    stims: StimId[];
    overclockState: 'idle' | 'upgrading' | 'ready';
    dataCoresFound: number;
    ordnanceLockerCost: number;
    prototypesOwned: WeaponId[];
    questsCompleted: string[];
    projectEcho?: {
      started: boolean;
      completed: boolean;
      rewardGranted: boolean;
      cluesFoundCount: number;
      totalClues: number;
      cluesFoundIds: ProjectEchoClueId[];
    };
    activeProjectiles: number;
    activePowerUps: ActivePowerUpTimers;
    droppedPowerUpsCount: number;
    devModeActive: boolean;
    devPanelOpen: boolean;
    flightMode: boolean;
    noclipMode: boolean;
    unlimitedAmmo: boolean;
    invulnerable: boolean;
    aiPaused: boolean;
    roundPaused: boolean;
    shieldHp: number;
    shieldMaxHp: number;
    activeDeployable: BuildableId | null;
    deployableCharges: number;
    deployedCount: number;
    specialAttackCooldown: number;
    graphicsPreset: GraphicsPresetId;
    fps: number;
    audio?: {
      unlocked: boolean;
      muted: boolean;
      paused: boolean;
      masterVolume: number;
      ambientVolume: number;
      ambientPlaying: boolean;
      currentZone: ZoneId | null;
    };
    player: { x: number; y: number; z: number; yaw: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  setAudioMuted?(muted: boolean): boolean;
  setAudioVolumes?(master?: number, ambient?: number): void;
  teleportToZone?(zone: ZoneId): void;
  setPlayerPose?(x: number, z: number, yaw?: number, pitch?: number): void;
  setStance?(stance: PlayerStance): void;
  triggerDive?(): boolean;
  grantStim?(id: StimId): boolean;
  removeStim?(id: StimId): void;
  setAds?(active: boolean): void;
  grantPoints?(amount: number): void;
  togglePower?(): void;
  setRound?(round: number): void;
  heal?(): void;
  downPlayer?(): void;
  setInteractHeld?(held: boolean): void;
  pressInteract?(): boolean;
  getInteractPrompt?(): string | null;
  getMachines?(): {
    bioStims: Array<{ id: StimId; name: string; cost: number; x: number; z: number; facing: number; zone: ZoneId; collider?: AABB }>;
    ordnanceLocker: { x: number; z: number; collider: AABB };
    overclockStation: { x: number; z: number; state: string; collider: AABB };
    windows: Array<{ id: string; zone: ZoneId; x: number; z: number; spawnX: number; spawnZ: number }>;
  };
  equipWeapon?(id: WeaponId, overclocked?: boolean): void;
  overclockCurrentWeapon?(): { overclocked: boolean; displayName: string; specialEffect: OverclockEffect };
  getWeaponStats?(): {
    id: WeaponId;
    displayName: string;
    category: WeaponCategory;
    fireMode: WeaponFireMode;
    overclocked: boolean;
    damage: number;
    headshotMult: number;
    pellets: number;
    rpm: number;
    magSize: number;
    reserveMax: number;
    reloadTime: number;
    effectiveRange: number;
    maxFalloffRange: number;
    minDamageMult: number;
    maxPenetration: number;
    penetrationFalloff: number;
    specialEffect: OverclockEffect;
  };
  getLoadout?(): Array<{
    id: WeaponId;
    mag: number;
    reserve: number;
    magSize: number;
    reserveMax: number;
    overclocked: boolean;
  }>;
  fireShot?(zeroSpread?: boolean): {
    fired: boolean;
    hits: ShotHitRecord[];
    totalDamage: number;
    pelletCount: number;
    blockedByWall: boolean;
  };
  triggerPrototypeSpecial?(): boolean;
  getPrototypeTuning?(): PrototypeTuningConfig;
  setPrototypeTuning?(partial: Partial<PrototypeTuningConfig>): PrototypeTuningConfig;
  enableDevMode?(openPanel?: boolean): void;
  disableDevMode?(): void;
  toggleDevPanel?(forceOpen?: boolean): void;
  runDevPreset?(presetId: string): boolean;
  throwGrenade?(): boolean;
  startCookGrenade?(): boolean;
  releaseCookGrenade?(): boolean;
  throwSpecialGrenade?(): boolean;
  grantSpecialGrenades?(type: SpecialGrenadeId, count: number): void;
  detonateExplosionAt?(
    x: number,
    z: number,
    radius?: number,
    maxDamage?: number,
    crawlerChanceOverride?: number
  ): Array<{ zombieId: number; damage: number; killed: boolean; becameCrawler: boolean }>;
  getSettings?(): PlayerSettings;
  updateSettings?(partial: Partial<Omit<PlayerSettings, 'keybinds'>> & { keybinds?: Partial<KeybindConfig> }): PlayerSettings;
  setMeleeKey?(code: string): void;
  equipMeleeWeapon?(id: MeleeWeaponId): void;
  triggerMelee?(): {
    swung: boolean;
    hit: boolean;
    killed: boolean;
    zombieId: number | null;
    damage: number;
    hitsTaken: number;
  };
  spawnTestZombie?(distance?: number): { id: number; hp: number; maxHp: number; round: number; movementType: ZombieMovementType };
  spawnZombieAt?(x: number, z: number, yaw?: number, movementType?: ZombieMovementType): { id: number; hp: number; maxHp: number; round: number; movementType: ZombieMovementType };
  spawnZombieAtWindow?(windowId: string): { id: number; x: number; z: number } | null;
  clearZombies?(): void;
  getZombies?(): Array<{
    id: number;
    type: string;
    movementType: ZombieMovementType;
    isCrawler: boolean;
    aiState: ZombieAIState;
    hp: number;
    maxHp: number;
    speed: number;
    knifeHitsTaken: number;
    state: string;
    x: number;
    z: number;
    chillTimer: number;
    isFrozen: boolean;
    wanderDest: { x: number; z: number } | null;
  }>;
  spawnPowerUp?(type: PowerUpType, x?: number, z?: number): { id: number; type: PowerUpType; x: number; z: number };
  getDroppedPowerUps?(): Array<{ id: number; type: PowerUpType; x: number; z: number; life: number; collected: boolean }>;
  getWindows?(): Array<{ id: string; zone: ZoneId; planks: number; maxPlanks: number }>;
  damageWindow?(windowId: string, planksToRemove?: number): { id: string; planks: number; maxPlanks: number } | null;
  startHoundRound?(): void;
  spawnEmberHoundAt?(x: number, z: number, instant?: boolean): { id?: number; strikeQueued: boolean; x: number; z: number };
  getHoundSpawns?(): Array<{ id: string; zone: ZoneId; x: number; z: number; valid: boolean; reachable: boolean }>;
  getPrototypeRegistry?(): Array<{
    id: WeaponId;
    name: string;
    overclockedName: string;
    inOrdnanceLocker: boolean;
    ordnanceLockerWeight: number;
    mechanic: string;
    questId: string | null;
  }>;
  setPrototypeLockerWeight?(
    id: 'plasma_carbine' | 'cryo_vortex' | 'singularity_rift' | 'vortex_pulse_pistol',
    weight: number,
    allowInLocker?: boolean
  ): void;
  inspectWeapon?(): boolean;
  grantDefibCharge?(count?: number): number;
  setDefibCharges?(count: number): number;
  resetDefibLimit?(): void;
  triggerLastStand?(explosive?: boolean): boolean;
  completeReviveNow?(): boolean;
  rollOrdnanceLockerNow?(forceWeaponId?: WeaponId): {
    rolledWeaponId: WeaponId;
    isPrototype: boolean;
    poolWeights: Array<{ id: WeaponId; weight: number; isPrototype: boolean }>;
  };
  getQuestStates?(): Array<{
    id: string;
    title: string;
    rewardWeaponId: WeaponId | null;
    discovered: boolean;
    stepIndex: number;
    totalSteps: number;
    progressCount: number;
    progressTarget: number;
    statusLabel: string;
    completed: boolean;
    rewardClaimed: boolean;
  }>;
  getProjectEchoState?(): ProjectEchoRuntimeState;
  getQuestInteractables?(): {
    dataCores: Array<{ id: string; label: string; zone: ZoneId; x: number; z: number; activated: boolean }>;
    terminals: Array<{ id: string; questId: string; label: string; zone: ZoneId; x: number; z: number; activated: boolean }>;
    collectibles: Array<{ id: string; questId: string; label: string; zone: ZoneId; x: number; z: number; unlocked: boolean; collected: boolean }>;
    valves: Array<{ id: string; questId: string; label: string; zone: ZoneId; x: number; z: number; purged: boolean }>;
    pedestals: Array<{ id: string; questId: string; rewardWeaponId: WeaponId; label: string; zone: ZoneId; x: number; z: number; state: string }>;
  };
  runMapValidation?(): unknown;
  setFlightMode?(enabled: boolean, speed?: number): boolean;
  setNoclipMode?(enabled: boolean, speed?: number): boolean;
  getTrapsState?(): Array<{
    id: string;
    kind: TrapKind;
    name: string;
    zone: ZoneId;
    cost: number;
    requiresPower: boolean;
    active: boolean;
    activeTimer: number;
    cooldownTimer: number;
    turretAmmo?: number;
    consoleX: number;
    consoleZ: number;
    centerX: number;
    centerZ: number;
  }>;
  getBuildablesState?(): {
    summary: Array<{ id: BuildableId; name: string; collected: number; required: number; crafted: boolean }>;
    parts: Array<{ id: string; buildableId: BuildableId; partName: string; zone: ZoneId; x: number; y: number; z: number; collected: boolean }>;
    workbenches: Array<{ id: string; label: string; zone: ZoneId; x: number; z: number }>;
    shieldHp: number;
    shieldMaxHp: number;
    activeDeployable: BuildableId | null;
    deployableCharges: number;
    deployedDevices: Array<{ uid: number; id: BuildableId; x: number; y: number; z: number; life: number }>;
  };
  deployBuildable?(): boolean;
  inspectInteractables?(): InteractableInspectionEntry[];
  getGraphicsSettings?(): GraphicsSettings;
  setGraphicsPreset?(preset: Exclude<GraphicsPresetId, 'custom'>): GraphicsSettings;
  updateGraphicsSettings?(partial: Partial<GraphicsSettings>): GraphicsSettings;
  autoDetectGraphics?(): HardwareDetectionResult;
  verifyGameplayIntegrity?(): GameplayIntegrityReport;
  getExteriorWeatherState?(): {
    visible: boolean;
    particleQuality: ParticleQuality;
    activeAshCount: number;
    maxAshCount: number;
    activeMistCount: number;
    maxMistCount: number;
    cameraNearExterior: boolean;
  } | null;
  spawnSpecialEnemy?(
    type: 'armored_unit' | 'agile_subject',
    x: number,
    z: number,
    customHp?: number,
    customArmor?: number
  ): {
    id: number;
    type: string;
    hp: number;
    maxHp: number;
    armor: number;
    maxArmor: number;
    armorBroken: boolean;
    x: number;
    z: number;
  };
  breakAllEnemyArmor?(): number;
  getSpecialEnemies?(): Array<{
    id: number;
    type: string;
    hp: number;
    maxHp: number;
    armor: number;
    maxArmor: number;
    armorBroken: boolean;
    x: number;
    z: number;
  }>;
  boss?: {
    getState(): {
      status: 'idle' | 'active' | 'victory' | 'defeat' | 'aborted';
      active: boolean;
      hudVisible: boolean;
      bossId: string | null;
      name: string | null;
      health: number;
      maxHealth: number;
      healthRatio: number;
      phaseIndex: number;
      phaseCount: number;
      phaseName: string | null;
      isTransitioning: boolean;
      attackState: string;
      activeAttackId: string | null;
      attackCooldowns: Record<string, number>;
      damageResistance: number;
      totalDamageDealt: number;
      weakSpotHits: number;
      rewardsGranted: string[];
      position: { x: number; y: number; z: number } | null;
      trainingDummy: boolean;
    };
    startTestEncounter(options?: { x?: number; z?: number; trainingDummy?: boolean; maxHealth?: number }): boolean;
    endEncounter(reason?: 'aborted' | 'defeat'): void;
    resetEncounter(): void;
    setHealth(hp: number): boolean;
    setDamageResistance(resistance: number): boolean;
    setPhase(phaseIndex: number): boolean;
    triggerAttack(attackId: string): boolean;
    applyTestDamage(amount: number, weakSpotId?: string, category?: WeaponCategory | 'melee' | 'explosive'): {
      hit: boolean;
      appliedDamage: number;
      weakSpotHit: boolean;
      killed: boolean;
    };
    defeatNow(): boolean;
    setAiPaused(paused: boolean): void;
  };
  getBalanceConfig?(): unknown;
  setBalanceConfig?(partial: unknown, applyToActive?: boolean): unknown;
  resetBalanceConfig?(): unknown;
  getRoundPlanSummary?(round: number, isSpecial?: boolean): unknown;
  simulateRound?(round: number, forceSpecial?: boolean): unknown;
  runAiNavigationCheck?(): {
    totalAlive: number;
    stuckCount: number;
    invalidGeometryCount: number;
    crawlersCount: number;
    houndsCount: number;
    sprintersCount: number;
    armoredCount: number;
    agileCount: number;
    notes: string[];
  };
  lighting?: {
    getTelemetry(): unknown;
    getExposureConfig(): unknown;
    setExposureConfig(partial: unknown): unknown;
    resetExposureDefaults(): unknown;
    getVisFlags(): { activeLights: boolean; lightingBoundaries: boolean };
    setVisFlag(key: 'activeLights' | 'lightingBoundaries', enabled: boolean): void;
    teleportToTransition(transitionId: string): boolean;
  };
  getOpticDiagnostics?(): OpticDiagnosticsSnapshot;
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        getItem?(key: string): Promise<string | null> | string | null;
        setItem?(key: string, value: string): Promise<void> | void;
      };
      gamepad?: {
        setControls?(cfg: unknown): void;
      };
    };
  }
}
