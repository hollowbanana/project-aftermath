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
  | 'service_tunnel'
  | 'sublevel_zero';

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
  | 'vortex_pulse_pistol'
  | 'xr9_resonance'
  | 'xr9_borealis'
  | 'xr9_voltaic'
  | 'xr9_helios'
  | 'xr9_singularity';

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
  | 'vortex_pulse'
  | 'resonance';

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
  | 'xr9_resonance'
  | 'xr9_borealis'
  | 'xr9_voltaic'
  | 'xr9_helios'
  | 'xr9_singularity'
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

export type MobileInputMode = 'auto' | 'desktop' | 'mobile';
export type MobileHudPresetId = 'simple' | 'advanced' | 'custom';
export type MobileAdsMode = 'toggle' | 'hold';
export type MobileFireBehavior = 'hold' | 'tap_ads';

export type MobileControlId =
  | 'joystick'
  | 'sprint'
  | 'fire'
  | 'fire_left'
  | 'ads'
  | 'reload'
  | 'jump'
  | 'crouch'
  | 'prone'
  | 'melee'
  | 'interact'
  | 'weapons'
  | 'frag'
  | 'special'
  | 'proto_special'
  | 'deployable'
  | 'inspect'
  | 'pause'
  | 'scoreboard';

export interface MobileControlLayoutItem {
  x: number; // 0..100 viewport width %
  y: number; // 0..100 viewport height %
  scale: number; // 0.6..1.5
  opacity: number; // 0.25..1.0
  visible: boolean;
}

export interface MobileSettings {
  inputMode: MobileInputMode;
  cameraSensitivity: number;
  adsSensitivity: number;
  aimAcceleration: number;
  joystickSize: number;
  joystickOpacity: number;
  buttonSize: number;
  buttonOpacity: number;
  autoSprint: boolean;
  adsMode: MobileAdsMode;
  fireButtonBehavior: MobileFireBehavior;
  gyroscopeEnabled: boolean;
  leftHanded: boolean;
  hapticsEnabled: boolean;
  layoutPreset: MobileHudPresetId;
  customLayout: Partial<Record<MobileControlId, MobileControlLayoutItem>>;
}

export type SubtitleSize = 'small' | 'medium' | 'large';
export type SubtitleBackground = 'off' | 'subtle' | 'strong';
export type SubtitlePosition = 'default' | 'higher';

export interface SubtitleSettings {
  enabled: boolean;
  size: SubtitleSize;
  showSpeakerNames: boolean;
  background: SubtitleBackground;
  position: SubtitlePosition;
}

export interface PlayerSettings {
  sensitivity: number;
  adsSensitivity: number;
  invertY: boolean;
  fov: number;
  masterVolume: number;
  ambientVolume: number;
  dialogueVolume: number;
  subtitlesEnabled: boolean;
  subtitles: SubtitleSettings;
  muted: boolean;
  keybinds: KeybindConfig;
  graphics: GraphicsSettings;
  mobile: MobileSettings;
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

export type WindowEntranceType = 'direct' | 'around_corner' | 'ground_emerge';

export interface WindowBarricade {
  id: string;
  zone: ZoneId;
  x: number;
  z: number;
  inwardX: number;
  inwardZ: number;
  spawnX: number;
  spawnY: number;
  spawnZ: number;
  entranceType: WindowEntranceType;
  approachWaypoints: Array<{ x: number; y: number; z: number }>;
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
  setBlackboxScreen?: (header: string, statusLine: string, accentHex: number) => void;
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

export type OrdnanceRewardCategory =
  | 'standard'
  | 'heavy_precision'
  | 'experimental'
  | 'special_rare';

export type PointFeedbackCategory =
  | 'hit'
  | 'kill'
  | 'headshot'
  | 'melee'
  | 'repair'
  | 'powerup'
  | 'bonus'
  | 'spend';

export interface OrdnanceLockerState {
  x: number;
  z: number;
  facing: number;
  cost: number;
  state: 'idle' | 'rolling' | 'ready';
  timer: number;
  rolledWeaponId: WeaponId | null;
  rolledIsPrototype: boolean;
  activeUserId: string | null;
  usesAtLocation: number;
  totalRelocations: number;
  locationIndex: number;
  root: THREE.Group;
  lid: THREE.Object3D | null;
  previewGroup: THREE.Group;
  prototypeBeam: THREE.Mesh;
  rarityRing?: THREE.Mesh;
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
  transformedMeshShown?: boolean;
  root: THREE.Group;
  previewGroup: THREE.Group;
  forgeRing?: THREE.Mesh;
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
  y?: number;
  z: number;
  facing: number;
  isXr9Workbench?: boolean;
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
    blackbox?: {
      stage: number;
      started: boolean;
      completed: boolean;
      rewardGranted: boolean;
      loreUnlocked: boolean;
      tapesCollected: string[];
      tapesLoaded: boolean;
      frequencySolution: [number, number, number];
      dialInputs: [number, number, number];
      frequencyCalibrated: boolean;
      valvesActivated: string[];
      valveTimerActive: boolean;
      valveTimerRemaining: number;
      valvesCompleted: boolean;
      uploadActive: boolean;
      uploadPaused: boolean;
      uploadProgress: number;
      uploadDuration: number;
      uploadCompleted: boolean;
      rewardSummary: string;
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
    harvesters?: {
      completedCount: number;
      totalCount: number;
      allCompleted: boolean;
      genesisStageReady: boolean;
      activePlayerCount: number;
      units: Array<{
        id: 'harvester_research' | 'harvester_reactor' | 'harvester_testing';
        code: string;
        name: string;
        zone: ZoneId;
        status: 'inactive' | 'active' | 'completed';
        currentKills: number;
        lockedRequiredKills: number;
        x: number;
        z: number;
        collectionRadius: number;
      }>;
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
  auditEasterEggs?(): unknown;
  runEnvironmentClearanceAudit?(): unknown;
  setClearanceAuditOverlay?(enabled: boolean): boolean;
  hints?: {
    getActive: () => unknown;
    cycleTier: () => number;
    setTier: (tier: 0 | 1 | 2 | 3) => number;
  };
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
    windows: Array<{
      id: string;
      zone: ZoneId;
      x: number;
      z: number;
      inwardX: number;
      inwardZ: number;
      spawnX: number;
      spawnY: number;
      spawnZ: number;
      entranceType: WindowEntranceType;
      planks: number;
    }>;
  };
  setWindowPlanks?(id: string, planks: number): boolean;
  spawnAtWindow?(id: string): { id: number; x: number; y: number; z: number; entryPhase: string } | null;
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
  cancelInspect?(): void;
  interruptReload?(): void;
  getWeaponAnimationDiagnostics?(): Record<string, unknown>;
  xr9?: {
    setComponentsReady(ready: boolean, playerId?: string): void;
    equipVariant(variant: 'base' | 'borealis' | 'voltaic' | 'helios' | 'singularity'): WeaponId;
    lockUpgrade(variant: 'borealis' | 'voltaic' | 'helios' | 'singularity', playerId?: string): boolean;
    getWorkbenchState(playerId?: string): {
      playerId: string;
      componentsReady: boolean;
      crafted: boolean;
      upgradedVariant: string | null;
      teamHasUpgradedXr9: boolean;
      lastRechargeRound: number;
      carryingXr9: boolean;
      carriedWeaponId: WeaponId | null;
      rechargeCost: number;
      mag: number;
      reserve: number;
      prompt: string;
      action: string;
      canTrigger: boolean;
    };
    getUpgradeInfrastructure(): Array<{
      id: string;
      variant: string;
      role: string;
      label: string;
      zone: ZoneId;
      x: number;
      y: number;
      z: number;
      active: boolean;
    }>;
    getActiveEffects(): { thermalZones: number; gravityPulses: number };
    teleportToWorkbench(): { x: number; y: number; z: number };
    validateSystem(): { passed: boolean; checks: Record<string, boolean>; notes: string[] };
  };
  xr9Quests?: {
    getState(playerId?: string): unknown;
    getSyncSnapshot(): unknown;
    selectPath(variant: 'borealis' | 'voltaic' | 'helios' | 'singularity', playerId?: string): unknown;
    interactNode(nodeId: string, playerId?: string): unknown;
    completeStabilization(playerId?: string): unknown;
    openPathModal(): void;
    closePathModal(): void;
    isPathModalOpen(): boolean;
    teleportToObjective(): void;
    validateSystem(): { passed: boolean; checks: Record<string, boolean>; notes: string[] };
  };
  genesis?: {
    getState(): unknown;
    getTerminalPrompt(): { canTrigger: boolean; promptHtml: string; statusLabel: string };
    getEncounterConsolePrompt(): { visible: boolean; canTrigger: boolean; promptHtml: string; statusLabel: string };
    interactTerminal(playerId?: string): unknown;
    interactEncounterConsole(playerId?: string): unknown;
    interactCellIntercom(cell: 'vance' | 'julian', playerId?: string): unknown;
    grantPrerequisites(): unknown;
    jumpStage(stage: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7): unknown;
    skipDialogue(): unknown;
    reset(): void;
    teleportToTerminal(): { x: number; y: number; z: number };
    teleportToEncounterConsole(): { x: number; y: number; z: number };
    validateSystem(): { passed: boolean; checks: Record<string, boolean>; notes: string[] };
  };
  overloaded?: {
    getState(): unknown;
    beginTransformation(playerCount?: number): boolean;
    finishTransformationNow(): boolean;
    forceBehavior(behavior: 'containment_surge' | 'overloaded_charge' | 'containment_instability'): boolean;
    triggerInstability(durationSec?: number): boolean;
    applyDamage(
      rawDamage: number,
      weakSpotId?: string | null,
      weaponId?: string,
      overclocked?: boolean,
      eventId?: string
    ): unknown;
    defeatNow(): boolean;
    reset(): void;
    teleportToArena(): { x: number; y: number; z: number };
    teleportToSanctumDoor(): { x: number; y: number; z: number };
    isSanctumReachable(): boolean;
    validateSystem(): { passed: boolean; checks: Record<string, boolean>; metrics: unknown; notes: string[] };
  };
  ascendant?: {
    getState(): unknown;
    beginEncounter(playerCount?: number): unknown;
    finishTransformationNow(): boolean;
    forcePhase(phaseIndex: 0 | 1 | 2): boolean;
    triggerShieldDisruptor(): unknown;
    triggerFinalSequence(): boolean;
    activateRelay(relayId: 'nw' | 'se', playerId?: string): unknown;
    setRelayUnavailable(relayId: 'nw' | 'se', unavailable: boolean): void;
    triggerFallbackPurge(playerId?: string): unknown;
    applyDamage(
      rawDamage: number,
      weakSpotId?: string | null,
      weaponId?: string,
      overclocked?: boolean,
      eventId?: string
    ): unknown;
    simulateDisconnect(playerId: string): unknown;
    simulateJoinInProgress(playerId: string): unknown;
    defeatNow(): boolean;
    reset(): void;
    teleportToSanctum(): { x: number; y: number; z: number };
    validateSystem(): { passed: boolean; checks: Record<string, boolean>; metrics: unknown; notes: string[] };
  };
  finalChoice?: {
    getState(): unknown;
    prepareCompletionReady(): unknown;
    openTerminal(opts?: { mode?: 'solo' | 'coop'; playerIds?: string[]; hostPlayerId?: string }): unknown;
    selectSolo(outcome: 'complete_story' | 'continue_survival'): boolean;
    confirmSolo(): unknown;
    cancelSolo(): boolean;
    castCoopVote(playerId: string, outcome: 'complete_story' | 'continue_survival'): unknown;
    simulateDisconnect(playerId: string): unknown;
    simulateReconnect(playerId: string): unknown;
    finalizeCoopVoteNow(): unknown;
    finishCinematicNow(): unknown;
    resetMatchState(): unknown;
    getJulianState(): unknown;
    validateSystem(): { passed: boolean; checks: Record<string, boolean>; perkSlotResults: unknown; coopVotingResults: unknown; notes: string[] };
  };
  cinematics?: {
    getState(): unknown;
    play(id: string, allowReplay?: boolean): boolean;
    skip(playerId?: string): unknown;
    setRoster(playerIds: string[], mode?: 'solo' | 'coop'): unknown;
    disconnect(playerId: string): unknown;
    lateJoin(playerId: string): unknown;
    setSubtitlesEnabled(enabled: boolean): boolean;
    setDialogueVolume(vol: number): number;
    validateSystem(): { passed: boolean; checks: Record<string, boolean>; notes: string[] };
  };
  ui?: {
    getSubtitleSettings(): SubtitleSettings;
    setSubtitleSettings(partial: Partial<SubtitleSettings>): SubtitleSettings;
    getCaptionState(): unknown;
    showCaption(entry: unknown): unknown;
    clearCaptions(): unknown;
    getLoadingState(): unknown;
    openQuestJournal(): boolean;
    closeQuestJournal(): boolean;
    isQuestJournalOpen(): boolean;
    openSettings(tab?: 'controls' | 'graphics' | 'audio' | 'subtitles' | 'mobile'): string;
    closeSettings(): boolean;
  };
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
  storytelling?: Record<string, unknown>;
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
  getOrdnanceLockerTelemetry?(): {
    state: 'idle' | 'rolling' | 'ready';
    locationIndex: number;
    locationZone: ZoneId;
    totalLocations: number;
    usesAtLocation: number;
    totalRelocations: number;
    relocationChance: number;
    fireSaleActive: boolean;
    activeUserId: string | null;
    rolledWeaponId: WeaponId | null;
    round: number;
    roundTier: 'early' | 'mid' | 'late';
    poolCount: number;
    probabilitySumPct: number;
    categorySharesPct: Record<OrdnanceRewardCategory, number>;
    pool: Array<{
      id: WeaponId;
      category: OrdnanceRewardCategory;
      weight: number;
      probability: number;
      isPrototype: boolean;
    }>;
  };
  simulateOrdnanceCoop?(
    playerCount: number,
    rollsPerPlayer?: number,
    round?: number
  ): {
    playerCount: number;
    rollsPerPlayer: number;
    round: number;
    totalRolls: number;
    interruptAttemptsBlocked: number;
    duplicateWeaponsGranted: number;
    invalidWeaponsGranted: number;
    relocationsTriggered: number;
    maxUsesBeforeRelocation: number;
    minUsesBeforeRelocation: number | null;
    categoryCounts: Record<OrdnanceRewardCategory, number>;
    perPlayerCounts: Record<string, number>;
  };
  getPointsFeedbackState?(): {
    points: number;
    displayedPoints: number;
    poolSize: number;
    maxConcurrent: number;
    activeFloats: Array<{
      amount: number;
      category: PointFeedbackCategory;
      x: number;
      y: number;
      age: number;
      duration: number;
    }>;
  };
  triggerPointsReward?(amount: number, category?: PointFeedbackCategory): void;
  fireDualWieldHand?(hand: DualHand, zeroSpread?: boolean): {
    fired: boolean;
    hits: ShotHitRecord[];
    totalDamage: number;
    pelletCount: number;
    blockedByWall: boolean;
  };
  getPowerUpEligibility?(): {
    damagedWindowsCount: number;
    missingPlanksTotal: number;
    ordnanceRelocated: boolean;
    eligible: Record<PowerUpType, boolean>;
    dropStats: {
      dropsThisRound: number;
      maxDropsPerRound: number;
      killsSinceLastDrop: number;
      dropCooldown: number;
      activeFloorDrops: number;
    };
  };
  simulateSurvivalCoop?(playerCount: number): unknown;
  simulateBlackboxCoop?(playerCount: number, seed?: number): unknown;
  getBlackboxSnapshot?(): unknown;
  blackboxActions?: {
    start: (force?: boolean) => boolean;
    collectTape: (id: 'bb_tape_archives' | 'bb_tape_annex' | 'bb_tape_ops') => boolean;
    loadDeck: () => boolean;
    cycleDial: (idx: number) => void;
    submitFreq: () => boolean;
    activateValve: (id: 'bb_valve_containment' | 'bb_valve_loading' | 'bb_valve_exterior') => boolean;
    startUpload: () => boolean;
    completeFinal: (force?: boolean) => void;
    jumpStage: (stage: number) => void;
    reset: () => void;
    openFreqModal?: () => void;
    closeFreqModal?: () => void;
  };
  mobile?: {
    isActive: () => boolean;
    getEnvironment: () => Record<string, unknown>;
    getSettings: () => MobileSettings;
    setInputMode: (mode: MobileInputMode) => void;
    setLayoutPreset: (preset: MobileHudPresetId) => void;
    openHudEditor: () => void;
    closeHudEditor: (save: boolean) => void;
    getActiveTouchCount: () => number;
    getJoystickVector: () => { x: number; y: number; sprinting: boolean };
    simulateJoystick: (x: number, y: number) => void;
    simulateCameraDelta: (dx: number, dy: number) => void;
    clearInputs: () => void;
  };
  vance?: {
    getState: () => unknown;
    setLod: (tier: 'ultra' | 'medium' | 'low' | 'potato') => void;
    setDialogue: (active: boolean, mood?: 'neutral' | 'serious' | 'pragmatic' | 'alert') => void;
    triggerGesture: (mood?: 'neutral' | 'serious' | 'pragmatic' | 'alert') => void;
    teleportToObservation: (offsetX?: number) => void;
  };
  julian?: {
    getState: () => unknown;
    setLod: (tier: 'ultra' | 'medium' | 'low' | 'potato') => void;
    setDialogue: (
      active: boolean,
      mood?: 'analytical' | 'composed' | 'concerned' | 'urgent' | 'somber' | 'determined'
    ) => void;
    triggerGesture: (
      mood?: 'analytical' | 'composed' | 'concerned' | 'urgent' | 'somber' | 'determined'
    ) => void;
    teleportToObservation: (offsetX?: number) => void;
  };
  subLevelZero?: {
    teleportToArea: (
      area: 'entrance' | 'corridor' | 'cellA_north' | 'cellB_north' | 'operations' | 'testing' | 'sanctum_view'
    ) => void;
    unlockEntrance: () => void;
    verifyConnectivity: () => {
      entranceWalkable: boolean;
      corridorWalkable: boolean;
      operationsWalkable: boolean;
      testingWalkable: boolean;
      testingObsPlatformWalkable: boolean;
      sanctumSealed: boolean;
      cellASealed: boolean;
      cellBSealed: boolean;
    };
  };
  harvesters?: {
    getSnapshot: () => unknown;
    getGenesisReadiness: () => {
      completedCount: number;
      totalCount: number;
      allCompleted: boolean;
      genesisStageReady: boolean;
      xr9UpgradeQuestsActivated: false;
      completedIds: Array<'harvester_research' | 'harvester_reactor' | 'harvester_testing'>;
    };
    activate: (id: 'harvester_research' | 'harvester_reactor' | 'harvester_testing', playerId?: string) => unknown;
    setActivePlayers: (playerIds: string[]) => void;
    handlePlayerDisconnect: (playerId: string) => unknown;
    handlePlayerJoin: (playerId: string) => unknown;
    teleportTo: (id: 'harvester_research' | 'harvester_reactor' | 'harvester_testing') => { x: number; z: number; yaw: number };
    spawnRoundEnemyNear: (
      id: 'harvester_research' | 'harvester_reactor' | 'harvester_testing',
      type?: 'standard' | 'agile_subject' | 'armored_unit' | 'ember_hound',
      distanceOffset?: number
    ) => { id: number; type: string; spawnSource: string; x: number; z: number };
    validateSystem: () => unknown;
  };
  jianLoca?: {
    getOperatorMetadata: () => {
      id: string;
      name: string;
      role: string;
      officialTitle: string;
      lodTiers: readonly string[];
    };
    getDiagnostics: () => unknown;
    setLod: (tier: 'ultra' | 'medium' | 'low' | 'potato') => void;
    triggerInteractGesture: () => void;
    getGripProfile: (id: WeaponId) => unknown;
    getAllGripProfiles: () => Record<string, unknown>;
  };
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
