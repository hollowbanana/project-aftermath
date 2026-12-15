import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import {
  BuildableId,
  DualHand,
  GameplayIntegrityReport,
  GraphicsPresetId,
  GraphicsSettings,
  HardwareDetectionResult,
  InteractableInspectionEntry,
  KeybindAction,
  LastShotTelemetry,
  MeleeWeaponDef,
  MeleeWeaponId,
  OpticDiagnosticsSnapshot,
  PlayerSettings,
  PlayerStance,
  PowerUpType,
  ProjectEchoClueId,
  ProjectEchoRuntimeState,
  PrototypeTuningConfig,
  ScreenState,
  ShotHitRecord,
  SpecialGrenadeId,
  StimId,
  WeaponId,
  WeaponInstance,
  ZombieMovementType,
  ZoneId,
} from './types';
import { SoundEngine } from './audio';
import { ExteriorWeatherSystem } from './weather';
import {
  ExposureConfig,
  LIGHTING_TRANSITION_TEST_POINTS,
  LightingController,
  LightingDebugVisFlags,
} from './lighting';
import {
  BalanceEnemyKey,
  computeHoundRoundPlan,
  computeMaxSimultaneousNormal,
  computeNormalRoundTotalEnemies,
  computeNormalSpawnInterval,
  computeRoundPlanSummary,
  computeSpecialRoundBudget,
  EnemyBalanceConfig,
  EnemyMultiplierConfig,
  RoundPlanSummary,
} from './balance';
import {
  ALL_WEAPON_IDS,
  MELEE_WEAPON_DEFS,
  WEAPON_DEFS,
  buildDualPistolMesh,
  buildMeleeMesh,
  buildWeaponMesh,
  computeRangeFalloff,
  createWeaponInstance,
  getEffectiveStats,
  getOrdnanceDisplayPoolIds,
  getWeaponOpticConfig,
  getOrdnancePoolWeights,
  rollOrdnanceWeapon,
} from './weapons';
import {
  ALL_PROTOTYPE_IDS,
  PROTOTYPE_QUEST_DEFS,
  PROTOTYPE_REGISTRY,
  PrototypeWeaponId,
  QuestRuntimeState,
  QuestStageStatus,
  getPrototypeConfig,
  isPrototypeWeapon,
  setPrototypeLockerWeight,
} from './prototypes';
import { buildFacilityMap, FacilityMap } from './map';
import { NavGrid, resolveCircleColliders } from './navgrid';
import { ZombieManager } from './zombies';
import { DroppedPowerUp, POWERUP_META, PowerUpManager } from './powerups';
import { TrapManager } from './traps';
import { ALL_BUILDABLE_IDS, BUILDABLE_RECIPES, BuildableManager } from './buildables';
import { saveBestRound } from './platform';
import {
  KEYBIND_ACTION_LIST,
  SPECIAL_GRENADE_DEFS,
  cloneDefaultSettings,
  formatBindingCode,
  hadSavedGraphicsSettings,
  isForbiddenWeaponSwitchBinding,
  loadPlayerSettingsAsync,
  loadPlayerSettingsSync,
  sanitizeKeybinds,
  savePlayerSettings,
} from './settings';
import {
  CoreGraphicsPresetId,
  GRAPHICS_PRESET_PROFILES,
  GraphicsPipelineController,
  createPresetGraphicsSettings,
  detectHardwareRecommendation,
  getPresetLabel,
  matchGraphicsPreset,
  sanitizeGraphicsSettings,
} from './graphics';
import { CinematicVfxManager, createDirectionalMuzzleFlash } from './vfx';
import {
  DevBridge,
  DevDebugVisFlags,
  DevEnemyType,
  DevModeController,
  DevSpawnLocation,
} from './devmode';
import {
  BossDamageCategory,
  BossEncounterManager,
  createDevTestBossConfig,
} from './bossFramework';
import {
  MapDebugVisFlags,
  MapDebugVisualizer,
  MapValidationReport,
  runAutomatedMapValidation,
} from './mapDebug';

interface Tracer {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface CryoOrbProjectile {
  kind: 'cryo_orb';
  mesh: THREE.Group;
  light: THREE.PointLight;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  aoeRadius: number;
  chillDuration: number;
  chillStrength: number;
  overclocked: boolean;
}

interface SingularityOrbProjectile {
  kind: 'singularity_orb';
  mesh: THREE.Group;
  ringMesh: THREE.Mesh;
  light: THREE.PointLight;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  state: 'flying' | 'active';
  flightDist: number;
  maxFlightDist: number;
  activeTimer: number;
  maxActiveDuration: number;
  pullRadius: number;
  pullSpeed: number;
  tickTimer: number;
  tickDamage: number;
  implodeDamage: number;
  overclocked: boolean;
}

interface VortexPulseProjectile {
  kind: 'vortex_pulse_orb';
  mesh: THREE.Group;
  light: THREE.PointLight;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  directDamage: number;
  splashDamage: number;
  splashRadius: number;
  selfDamageMax: number;
  overclocked: boolean;
  trailTimer: number;
  isDualEnergy?: boolean;
  primaryColor?: number;
  secondaryColor?: number;
}

type PrototypeProjectile = CryoOrbProjectile | SingularityOrbProjectile | VortexPulseProjectile;

interface ImpactParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface ThrownGrenade {
  mesh: THREE.Group;
  ledMat: THREE.MeshBasicMaterial;
  beaconLight: THREE.PointLight | null;
  vel: THREE.Vector3;
  fuse: number;
  bounces: number;
  isSpecial: boolean;
  specialType: SpecialGrenadeId | null;
  lureRadius: number;
  blastRadius: number;
  maxDamage: number;
}

interface ExplosionVfx {
  mesh: THREE.Mesh;
  light: THREE.PointLight;
  life: number;
  maxLife: number;
}

interface ShockwaveVfx {
  mesh: THREE.Mesh;
  maxRadius: number;
  life: number;
  maxLife: number;
}

interface PendingHoundStrike {
  x: number;
  z: number;
  elapsed: number;
  materializeAt: number;
  totalDuration: number;
  materialized: boolean;
  boltLine: THREE.Line;
  beamMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  light: THREE.PointLight;
}

interface NormalMatchSnapshot {
  points: number;
  totalPointsEarned: number;
  kills: number;
  headshots: number;
  meleeKills: number;
  grenadeKills: number;
  round: number;
  isSpecialRound: boolean;
  specialRoundCount: number;
  nextSpecialRound: number;
  roundQueue: number;
  powerOn: boolean;
  unlockedZones: ZoneId[];
  openDoors: string[];
  ownedStims: StimId[];
  health: number;
  maxHealth: number;
  soloRevivesLeft: number;
  emergencyDefibPurchases: number;
  defibMachineRemoved: boolean;
  startingPistolOverclocked: boolean;
  playerX: number;
  playerY: number;
  playerZ: number;
  yaw: number;
  loadout: WeaponInstance[];
  activeSlot: number;
  grenades: number;
  specialGrenades: number;
  specialGrenadeType: SpecialGrenadeId | null;
  meleeWeaponId: MeleeWeaponId;
  dataCoresFound: number;
  claimedQuestRewards: string[];
}

class ProjectAftermathGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: PointerLockControls;
  private timer: THREE.Timer;

  private sound = new SoundEngine();
  private navGrid = new NavGrid();
  private facility!: FacilityMap;
  private zombieMgr!: ZombieManager;
  private bossMgr!: BossEncounterManager;
  private powerUpMgr!: PowerUpManager;
  private devController!: DevModeController;

  // Viewmodel hierarchy attached to camera
  private viewmodelPivot = new THREE.Group();
  private viewmodelMesh: THREE.Group | null = null;
  private meleePivot = new THREE.Group();
  private meleeMesh: THREE.Group | null = null;
  private grenadePivot = new THREE.Group();
  private grenadeBodyMat = new THREE.MeshStandardMaterial({ color: 0x3b4736, roughness: 0.65, metalness: 0.45 });
  private grenadeLedMat = new THREE.MeshBasicMaterial({ color: 0xff3b22 });
  private muzzleFlashMesh: THREE.Group;
  private muzzleFlashMats: {
    starMat: THREE.MeshBasicMaterial;
    plumeMat: THREE.MeshBasicMaterial;
    coreMat: THREE.MeshBasicMaterial;
  };
  private muzzleLight: THREE.PointLight;
  private muzzleFlashTimer = 0;
  private muzzleFlashMaxTimer = 0.055;
  private muzzleLightPeak = 7.5;
  private vfxMgr!: CinematicVfxManager;

  // Active VFX & reusable raycaster
  private tracers: Tracer[] = [];
  private sparks: ImpactParticle[] = [];
  private thrownGrenades: ThrownGrenade[] = [];
  private explosions: ExplosionVfx[] = [];
  private shockwaves: ShockwaveVfx[] = [];
  private pendingHoundStrikes: PendingHoundStrike[] = [];
  private prototypeProjectiles: PrototypeProjectile[] = [];
  private raycaster = new THREE.Raycaster();
  private sparkGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
  private sparkMats = new Map<number, THREE.MeshBasicMaterial>();

  // Experimental Prototype & Dual-Wield Explosive Tuning
  private prototypeTuning: PrototypeTuningConfig = {
    singularityRadius: 5.8,
    singularityDuration: 2.8,
    singularityOverclockRadius: 7.8,
    singularityOverclockDuration: 3.8,
    cryoFreezeDuration: 4.5,
    cryoAoeRadius: 3.8,
    vortexSplashDamage: 550,
    vortexOverdriveSplashDamage: 1150,
    vortexSplashRadius: 3.6,
    vortexOverdriveSplashRadius: 4.6,
    vortexSelfDamageMax: 45,
    dualEnergyDirectDamage: 460,
    dualEnergySplashDamage: 340,
    dualEnergySplashRadius: 2.9,
    dualEnergyOverclockDirectDamage: 840,
    dualEnergyOverclockSplashDamage: 660,
    dualEnergyOverclockSplashRadius: 3.8,
    dualEnergySelfDamageMax: 38,
  };
  private specialAttackCooldown = 0;
  private specialAttackAnimTimer = 0;
  private protoAnimTime = 0;

  // Traps & Buildables Managers
  private trapMgr!: TrapManager;
  private buildableMgr!: BuildableManager;

  // Developer Mode / Testing Sandbox State (strictly isolated & disabled by default)
  private devModeActive = false;
  private devPanelOpen = false;
  private devModeUsedInSession = false;
  private devFlightMode = false;
  private devNoclipMode = false;
  private devFlightSpeed = 10.0;
  private devNoclipSpeed = 12.0;
  private flightVel = new THREE.Vector3();
  private devUnlimitedAmmo = false;
  private devInvulnerable = false;
  private devRoundPaused = false;
  private devDebugVis: DevDebugVisFlags = {
    hitboxes: false,
    projectiles: false,
    spawns: false,
    navBounds: false,
    perfHud: false,
  };
  private normalMatchSnapshot: NormalMatchSnapshot | null = null;
  private lastShotTelemetry: LastShotTelemetry | null = null;
  private fpsEma = 60;
  private frameMsEma = 16.6;
  private debugSpawnMarkersGroup = new THREE.Group();
  private debugProjectileGroup = new THREE.Group();
  private debugNavBoundsGroup = new THREE.Group();
  private mapDebugVis!: MapDebugVisualizer;
  private lastMapReport: MapValidationReport | null = null;

  // Persistent PC Controls & Settings
  private settings: PlayerSettings = loadPlayerSettingsSync();
  private settingsOpen = false;
  private settingsReturnScreen: 'title' | 'paused' = 'title';
  private rebindingAction: KeybindAction | null = null;

  // Core Game State
  private screen: ScreenState = 'title';
  private gameMode: 'solo' | 'coop' = 'solo';
  private points = 500;
  private totalPointsEarned = 500;
  private kills = 0;
  private headshots = 0;
  private meleeKills = 0;
  private grenadeKills = 0;
  private round = 1;
  private isSpecialRound = false;
  private specialRoundCount = 0;
  private nextSpecialRound = 5;
  private specialAtmoBlend = 0;
  private lastHoundKillPos: THREE.Vector3 | null = null;
  private lastHoundSpawnId: string | null = null;
  private timeSurvived = 0;
  private powerOn = false;
  private unlockedZones = new Set<ZoneId>(['lab']);
  private openDoors = new Set<string>();
  private ownedStims = new Set<StimId>();
  private readonly maxOwnedStims = 4;
  private emergencyDefibPurchases = 0;
  private defibMachineRemoved = false;
  private downedWithDefib = false;
  private startingPistolOverclocked = false;
  private dataCoresFound = 0;
  private claimedQuestRewards = new Set<string>();
  // 3-Tier Quest Overhaul Runtime Trackers
  private questTrackerVisible = true;
  // Easy Easter Egg: PROJECT ECHO per-match runtime state
  private echoStarted = false;
  private echoCluesFound = new Set<ProjectEchoClueId>();
  private echoCompleted = false;
  private echoRewardGranted = false;
  private echoLogTimer = 0;
  private vortexAmbushTriggered = false;
  private vortexAmbushCleared = false;
  private cryoSequenceStep = 0;
  private cryoSequenceComplete = false;
  private cryoBossTriggered = false;
  private cryoBossCleared = false;
  private singSequenceStep = 0;
  private singSequenceComplete = false;
  private singChargeKills = 0;
  private readonly singChargeTarget = 8;
  private singBossTriggered = false;
  private singBossCleared = false;
  private heavySpawnedThisRound = false;
  private lastPointerUnlockTime = 0;

  // Player Physics, Stance, Tactical Dive & Vitals
  private playerX = 0;
  private playerY = 1.65;
  private playerZ = 3.5;
  private playerVelY = 0;
  private grounded = true;
  private fallPeakY = 1.65;
  private stance: PlayerStance = 'standing';
  private diving = false;
  private diveElapsed = 0;
  private diveDirX = 0;
  private diveDirZ = -1;
  private diveSpeed = 0;
  private diveRecoveryTimer = 0;
  private diveAnimBlend = 0;
  private sprintLockedFromDive = false;
  private diveBlastCount = 0;
  private lastDiveBlast: {
    x: number;
    z: number;
    radius: number;
    maxDamage: number;
    nearbyCount: number;
    hits: number;
    round: number;
  } | null = null;
  private health = 100;
  private maxHealth = 100;
  private healthRegenDelay = 0;
  private downed = false;
  private downedTimer = 15.0;
  private reviveProgress = 0;
  private reviveRecoveryTimer = 0;
  private soloRevivesLeft = 0;

  // Universal Dual-Wield & Emergency Protocol Dual Pistols State
  private lastStandActive = false;
  private lastStandExplosive = false;
  private lastStandMag = 16;
  private lastStandMagSize = 16;
  private lastStandReserve = 32;
  private lastStandNextHand: DualHand = 'right';
  private lastStandLeftRecoil = 0;
  private lastStandRightRecoil = 0;
  private lastStandLeftFlashTimer = 0;
  private lastStandRightFlashTimer = 0;
  private dualLeftCooldown = 0;
  private dualRightCooldown = 0;
  private dualLeftTriggerConsumed = false;
  private dualRightTriggerConsumed = false;

  // Weapons & Combat
  private loadout: WeaponInstance[] = [createWeaponInstance('m9_pistol')];
  private activeSlot = 0;
  private fireCooldown = 0;
  private burstRemaining = 0;
  private burstTimer = 0;
  private reloadTimer = 0;
  private reloadDurationTotal = 1.5;
  private reloading = false;
  private inspectTimer = 0;
  private readonly inspectDuration = 2.2;
  private adsBlend = 0;
  private adsOverride = false;
  private recoilOffset = 0;
  private recoilPitch = 0;
  private recoilRoll = 0;
  private weaponDrawTimer = 0;
  private readonly weaponDrawDuration = 0.20;
  private sprintAnimBlend = 0;
  private actionCycleTimer = 0;
  private actionCycleDuration = 0.42;
  private slideBlowback = 0;
  private bobPhase = 0;
  private hitmarkerTimer = 0;
  private hitmarkerHead = false;
  private hitmarkerHeadKill = false;
  private hitmarkerMelee = false;
  private damageFlashAlpha = 0;
  private blastFlashAlpha = 0;
  private nukeFlashAlpha = 0;
  private lightningFlashAlpha = 0;
  private cameraShakeTimer = 0;
  private cameraShakeIntensity = 0;

  // Frag (Hold-to-Cook) & Special Grenades
  private grenades = 4;
  private readonly maxGrenades = 4;
  private readonly fragFuseDuration = 3.2;
  private grenadeCooldown = 0;
  private cookingFrag = false;
  private fragCookTimer = 0;
  private fragCookTickBucket = -1;
  private fragHeldInputCode: string | null = null;
  private pendingFragFuse = 3.2;
  private specialGrenadeType: SpecialGrenadeId | null = 'pulse_lure';
  private specialGrenades = 0;
  private readonly maxSpecialGrenades = 3;
  private specialGrenadeCooldown = 0;
  private grenadeAnimTimer = 0;
  private readonly grenadeAnimDuration = 0.32;
  private grenadeReleasePending: 'frag' | 'special' | null = null;

  // Melee Combat System (extensible melee weapon slot)
  private meleeWeaponId: MeleeWeaponId = 'combat_knife';
  private meleeCooldown = 0;
  private meleeAnimTimer = 0;
  private meleeAnimDuration = 0.42;
  private meleeHitPending = false;
  private readonly meleeHitTriggerProgress = 0.22;

  // Round Spawner State
  private roundQueue = 0;
  private roundAgileRemaining = 0;
  private roundArmoredRemaining = 0;
  private roundTransitionTimer = 0;
  private spawnCooldown = 0;
  private roundBannerTimer = 0;
  private powerUpBannerTimer = 0;
  private toastTimer = 0;
  private pointsDeltaTimer = 0;
  private exteriorWeather: ExteriorWeatherSystem | null = null;
  private lightingCtrl: LightingController | null = null;

  // Unified PC Keyboard & Mouse Input State (codes like 'KeyW', 'Mouse0', 'Mouse1', 'ControlLeft')
  private activeInputs = new Set<string>();
  private fireTriggerConsumed = false;
  private interactPressedThisFrame = false;
  private interactHeldOverride = false;
  private scoreboardVisible = false;

  // Title camera orbit
  private titleTime = 0;

  // Cached DOM references
  private elHud = document.getElementById('hud')!;
  private elTitle = document.getElementById('title-screen')!;
  private elPause = document.getElementById('pause-screen')!;
  private elSettings = document.getElementById('settings-screen')!;
  private elGameOver = document.getElementById('gameover-screen')!;
  private elDowned = document.getElementById('downed-overlay')!;
  private elScoreboard = document.getElementById('scoreboard-overlay')!;
  private elDevPanel = document.getElementById('dev-panel')!;
  private elDevActiveBadge = document.getElementById('dev-active-badge')!;
  private elDevPerfBar = document.getElementById('dev-perf-bar')!;
  private elProtoSpecial = document.getElementById('hud-proto-special')!;
  private elZone = document.getElementById('hud-zone')!;
  private elPower = document.getElementById('hud-power')!;
  private elRemaining = document.getElementById('hud-remaining')!;
  private elQuestTracker = document.getElementById('hud-quest-tracker')!;
  private elQuestTitle = document.getElementById('hud-quest-title')!;
  private elQuestStep = document.getElementById('hud-quest-step')!;
  private elEchoLog = document.getElementById('echo-terminal-log')!;
  private elEchoHead = document.getElementById('echo-terminal-head')!;
  private elEchoBody = document.getElementById('echo-terminal-body')!;
  private elEchoMeta = document.getElementById('echo-terminal-meta')!;
  private elSbEchoRow = document.getElementById('sb-echo-row')!;
  private elSbEchoStatus = document.getElementById('sb-echo-status')!;
  private elRound = document.getElementById('hud-round')!;
  private elPoints = document.getElementById('hud-points')!;
  private elPointsDelta = document.getElementById('points-delta')!;
  private elHealthNum = document.getElementById('hud-health-num')!;
  private elHealthFill = document.getElementById('hud-health-fill')!;
  private elStimBar = document.getElementById('stim-bar')!;
  private elStance = document.getElementById('hud-stance')!;
  private elWeaponName = document.getElementById('hud-weapon-name')!;
  private elAmmoMag = document.getElementById('hud-ammo-mag')!;
  private elAmmoReserve = document.getElementById('hud-ammo-reserve')!;
  private elFragLabel = document.getElementById('hud-frag-label')!;
  private elGrenades = document.getElementById('hud-grenades')!;
  private elSpecialLabel = document.getElementById('hud-special-label')!;
  private elSpecialCount = document.getElementById('hud-special-count')!;
  private elReloadStatus = document.getElementById('hud-reload-status')!;
  private elInteract = document.getElementById('interact-prompt')!;
  private elCrosshair = document.getElementById('crosshair')!;
  private elHitmarker = document.getElementById('hitmarker')!;
  private elGrenadeCookHud = document.getElementById('grenade-cook-hud')!;
  private elGrenadeCookLabel = document.getElementById('grenade-cook-label')!;
  private elGrenadeCookFill = document.getElementById('grenade-cook-fill')!;
  private elDamageFlash = document.getElementById('damage-flash')!;
  private elBlastFlash = document.getElementById('blast-flash')!;
  private elNukeFlash = document.getElementById('nuke-flash')!;
  private elLightningFlash = document.getElementById('lightning-flash')!;
  private elRoundBanner = document.getElementById('round-banner')!;
  private elRoundBannerTitle = document.getElementById('round-banner-title')!;
  private elRoundBannerSub = document.getElementById('round-banner-sub')!;
  private elPowerUpBanner = document.getElementById('powerup-banner')!;
  private elPowerUpBannerIcon = document.getElementById('powerup-banner-icon')!;
  private elPowerUpBannerTitle = document.getElementById('powerup-banner-title')!;
  private elPowerUpBannerSub = document.getElementById('powerup-banner-sub')!;
  private elPowerUpBar = document.getElementById('powerup-bar')!;
  private elToast = document.getElementById('status-toast')!;
  private elPointerHint = document.getElementById('pointer-hint')!;
  private elDownedWeaponTag = document.getElementById('downed-weapon-tag')!;
  private elDownedActionText = document.getElementById('downed-action-text')!;
  private elDownedTimer = document.getElementById('downed-timer')!;
  private elReviveFill = document.getElementById('revive-fill')!;
  private elDefibCharges = document.getElementById('hud-defib-charges')!;
  private elDefibLabel = document.getElementById('hud-defib-label')!;
  private elDefibPips = document.getElementById('hud-defib-pips')!;
  private elControlsTag = document.getElementById('hud-controls-tag')!;
  private elKeybindList = document.getElementById('keybind-list')!;
  private elOptSens = document.getElementById('opt-sens') as HTMLInputElement;
  private elValSens = document.getElementById('val-sens')!;
  private elOptAdsSens = document.getElementById('opt-ads-sens') as HTMLInputElement;
  private elValAdsSens = document.getElementById('val-ads-sens')!;
  private elOptFov = document.getElementById('opt-fov') as HTMLInputElement;
  private elValFov = document.getElementById('val-fov')!;
  private elOptInvertY = document.getElementById('opt-invert-y')!;
  private elOptMasterVol = document.getElementById('opt-master-vol') as HTMLInputElement;
  private elValMasterVol = document.getElementById('val-master-vol')!;
  private elOptAmbientVol = document.getElementById('opt-ambient-vol') as HTMLInputElement;
  private elValAmbientVol = document.getElementById('val-ambient-vol')!;
  private elOptMuteAudio = document.getElementById('opt-mute-audio')!;
  private elTabBtnControls = document.getElementById('tab-btn-controls')!;
  private elTabBtnAudio = document.getElementById('tab-btn-audio')!;
  private elTabBtnGraphics = document.getElementById('tab-btn-graphics')!;
  private elPanelControls = document.getElementById('settings-panel-controls')!;
  private elPanelAudio = document.getElementById('settings-panel-audio')!;
  private elPanelGraphics = document.getElementById('settings-panel-graphics')!;
  private elOperatorPortrait = document.getElementById('hud-operator-portrait');
  private elFragDisc = document.getElementById('hud-frag-disc');
  private elSpecialWrap = document.getElementById('hud-special-wrap');
  private elSettingsFpsPreview = document.getElementById('settings-fps-preview')!;
  private elGfxPresetDesc = document.getElementById('gfx-preset-desc')!;
  private elGfxHwInfo = document.getElementById('gfx-hw-info')!;
  private elOptGfxScale = document.getElementById('opt-gfx-scale') as HTMLInputElement;
  private elValGfxScale = document.getElementById('val-gfx-scale')!;
  private elOptGfxShadows = document.getElementById('opt-gfx-shadows') as HTMLSelectElement;
  private elOptGfxLighting = document.getElementById('opt-gfx-lighting') as HTMLSelectElement;
  private elOptGfxParticles = document.getElementById('opt-gfx-particles') as HTMLSelectElement;
  private elOptGfxEffects = document.getElementById('opt-gfx-effects') as HTMLSelectElement;
  private elOptGfxAa = document.getElementById('opt-gfx-aa')!;
  private elOptGfxViewDist = document.getElementById('opt-gfx-viewdist') as HTMLSelectElement;
  private elOptGfxFpsLimit = document.getElementById('opt-gfx-fpslimit') as HTMLSelectElement;
  private elOptGfxFpsHud = document.getElementById('opt-gfx-fpshud')!;
  private elAutoDetectBanner = document.getElementById('autodetect-banner')!;
  private elAutoDetectBadge = document.getElementById('autodetect-preset-badge')!;
  private elAutoDetectReason = document.getElementById('autodetect-reason')!;
  private elFpsHud = document.getElementById('fps-hud')!;
  private elFpsHudText = document.getElementById('fps-hud-text')!;
  private elFpsHudWarn = document.getElementById('fps-hud-warn')!;

  private graphicsPipeline!: GraphicsPipelineController;
  private settingsTab: 'controls' | 'graphics' | 'audio' = 'graphics';
  private pausePendingConfirm: 'restart' | 'mainmenu' | null = null;
  private lastHudRound = -1;
  private lastHudPoints = -1;
  private lastHudWeaponName = '';
  private hardwareDetection: HardwareDetectionResult | null = null;
  private autoDetectSampleFrames = 0;
  private autoDetectSampleMsSum = 0;
  private lowFpsTimer = 0;
  private lastRenderTimestamp = 0;
  private fpsHudUpdateTimer = 0;

  // Reusable object pools & scratch colors to eliminate per-frame GC spikes
  private tracerPool: THREE.Line[] = [];
  private sparkPool: THREE.Mesh[] = [];
  private atmoNormalFogCol = new THREE.Color(0x090c10);
  private atmoSpecialFogCol = new THREE.Color(0x1f0b06);
  private atmoSpecialBgCol = new THREE.Color(0x180805);
  private atmoSpecialHemiCol = new THREE.Color(0xc2552b);
  private atmoSpecialHemiGnd = new THREE.Color(0x2a1008);
  private atmoSpecialDirCol = new THREE.Color(0xff8e55);
  private atmoEmberTint = new THREE.Color(0xd94818);
  private atmoSpecialDustCol = new THREE.Color(0xff7d29);
  private atmoTmpCol = new THREE.Color();

  private ready = false;
  private contextLost = false;
  private disposed = false;
  private rafId: number | null = null;
  private resizeHandler = () => this.onResize();
  private contextLostHandler = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.devController?.log('warn', 'WEBGL', 'WebGL context lost — pausing render until restored');
    if (this.screen === 'playing') {
      this.showToast('RENDER CONTEXT INTERRUPTED — RECOVERING...');
    }
  };
  private contextRestoredHandler = () => {
    this.contextLost = false;
    this.devController?.log('info', 'WEBGL', 'WebGL context restored — rebuilding GPU pipeline');
    if (this.graphicsPipeline) {
      this.graphicsPipeline.onContextRestored(
        this.settings.graphics,
        this.facility ? this.facility.dirLight : null,
        this.facility ? this.facility.dustPoints : null,
        window.innerWidth,
        window.innerHeight
      );
    }
    this.applyGraphicsSettings();
    if (this.screen === 'playing') {
      this.showToast('RENDER CONTEXT RESTORED');
    }
  };
  private pageHideHandler = () => this.dispose();

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090b0f);
    this.scene.fog = new THREE.FogExp2(0x090c10, 0.042);

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, window.innerWidth / window.innerHeight, 0.05, 90);
    this.scene.add(this.camera);

    this.graphicsPipeline = new GraphicsPipelineController(this.renderer, this.scene, this.camera);

    // Viewmodel fill light so weapons stay clearly legible in dark corridors
    const vmLight = new THREE.PointLight(0xe4f2ff, 2.6, 3.6, 1.3);
    vmLight.position.set(0.28, 0.28, 0.18);
    this.camera.add(vmLight);

    this.viewmodelPivot.position.set(0.24, -0.22, -0.45);
    this.camera.add(this.viewmodelPivot);

    // First-person melee weapon pivot attached to camera
    this.meleePivot.visible = false;
    this.camera.add(this.meleePivot);
    this.rebuildMeleeModel();

    // First-person grenade throw pivot attached to camera
    this.buildFirstPersonGrenadeModel();
    this.grenadePivot.visible = false;
    this.camera.add(this.grenadePivot);

    // Directional multi-plane muzzle flash + smooth-decay illumination light
    const mf = createDirectionalMuzzleFlash();
    this.muzzleFlashMesh = mf.group;
    this.muzzleFlashMats = {
      starMat: mf.starMat,
      plumeMat: mf.plumeMat,
      coreMat: mf.coreMat,
    };
    this.viewmodelPivot.add(this.muzzleFlashMesh);

    this.muzzleLight = new THREE.PointLight(0xffb84d, 0, 11, 1.75);
    this.muzzleLight.position.set(0, 0.05, -0.62);
    this.camera.add(this.muzzleLight);

    this.controls = new PointerLockControls(this.camera, this.canvas);
    this.controls.pointerSpeed = this.settings.sensitivity;
    this.timer = new THREE.Timer();

    this.onResize();
    window.addEventListener('resize', this.resizeHandler);
    window.addEventListener('pagehide', this.pageHideHandler);
    this.canvas.addEventListener('webglcontextlost', this.contextLostHandler);
    this.canvas.addEventListener('webglcontextrestored', this.contextRestoredHandler);

    this.scene.add(this.debugSpawnMarkersGroup);
    this.scene.add(this.debugProjectileGroup);
    this.debugSpawnMarkersGroup.visible = false;
    this.debugProjectileGroup.visible = false;

    this.devController = new DevModeController(this.createDevBridge());
    this.bindInputs();
    this.renderSettingsUI();
    this.refreshKeybindLabels();
    this.registerWindowHandle();
    this.initAsync();
  }

  private buildFirstPersonGrenadeModel(): void {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), this.grenadeBodyMat);
    this.grenadePivot.add(body);
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.030, 0.045, 8),
      new THREE.MeshStandardMaterial({ color: 0x626b73, roughness: 0.45, metalness: 0.72 })
    );
    collar.position.y = 0.068;
    this.grenadePivot.add(collar);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), this.grenadeLedMat);
    led.position.y = 0.092;
    this.grenadePivot.add(led);
  }

  private async initAsync(): Promise<void> {
    this.settings = await loadPlayerSettingsAsync();
    this.applySettings();

    this.facility = await buildFacilityMap(this.scene);
    this.exteriorWeather = new ExteriorWeatherSystem(this.scene);
    this.lightingCtrl = new LightingController(this.renderer, this.scene, this.facility);
    this.vfxMgr = new CinematicVfxManager(
      this.scene,
      this.camera,
      (pos, color, count) => this.spawnImpactSparks(pos, color, count),
      (x, z) => this.facility.getSurfaceHeightAt(x, z)
    );
    this.vfxMgr.setParticleQuality(this.settings.graphics.particleQuality);
    this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
    this.zombieMgr = new ZombieManager(
      this.scene,
      this.facility.zombieTemplate,
      this.sound,
      this.facility.houndTemplate,
      this.facility.agileTemplate,
      this.facility.armoredTemplate
    );
    this.zombieMgr.onZombieStuck = (id, x, z) => {
      this.devController.log('warn', 'PATHFIND', `Zombie #${id} stuck at (${x.toFixed(1)}, ${z.toFixed(1)}) — applying unstuck steer`);
    };
    this.zombieMgr.onArmoredSlam = (x, z, radius) => {
      this.spawnShockwaveRing(x, z, radius, 0xff7a28);
      this.spawnImpactSparks(new THREE.Vector3(x, 0.25, z), 0xffaa44, 10);
    };
    this.zombieMgr.onArmorDamaged = (x, y, z) => {
      this.spawnImpactSparks(new THREE.Vector3(x, y, z), 0xffbb55, 10);
    };
    this.zombieMgr.onArmorBroken = (x, y, z) => {
      this.spawnImpactSparks(new THREE.Vector3(x, y, z), 0xffe28a, 16);
      this.spawnImpactSparks(new THREE.Vector3(x, y, z), 0x44f0ff, 10);
    };
    this.powerUpMgr = new PowerUpManager(this.scene);
    this.trapMgr = new TrapManager(this.facility.traps, this.sound);
    this.buildableMgr = new BuildableManager(
      this.scene,
      this.facility.buildableParts,
      this.sound,
      this.facility.colliders,
      () => {
        this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
        if (this.mapDebugVis && this.devModeActive && this.lastMapReport) {
          this.mapDebugVis.rebuildAllActive(this.facility, this.openDoors, this.lastMapReport);
        }
      }
    );
    this.mapDebugVis = new MapDebugVisualizer(this.scene);
    this.bossMgr = new BossEncounterManager({
      scene: this.scene,
      navGrid: this.navGrid,
      sound: this.sound,
      colliders: this.facility.colliders,
      openDoors: this.openDoors,
      getSurfaceHeightAt: (x, z) => this.facility.getSurfaceHeightAt(x, z),
      getZoneAt: (x, z) => this.facility.getZoneAt(x, z),
      getSolidRaycastTargets: () => this.facility.getSolidRaycastTargets(),
      getPlayerPosition: () => ({ x: this.playerX, y: this.playerY, z: this.playerZ }),
      isPlayerDowned: () => this.downed || this.screen !== 'playing',
      onPlayerDamaged: (dmg) => this.onPlayerDamaged(dmg),
      spawnImpactSparks: (pos, color, count) => this.spawnImpactSparks(pos, color, count),
      spawnShockwaveRing: (x, z, radius, color) => this.spawnShockwaveRing(x, z, radius, color),
      triggerCameraShake: (dur, intensity) => {
        this.cameraShakeTimer = Math.max(this.cameraShakeTimer, dur);
        this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, intensity);
      },
      showToast: (text) => this.showToast(text),
      grantPoints: (pts) => this.addPoints(pts, false),
      refillPlayerAmmo: () => {
        for (const w of this.loadout) {
          const st = this.getStatsFor(w);
          w.mag = st.magSize;
          w.reserve = st.reserveMax;
        }
        this.updateHUD();
      },
      spawnPowerUpAt: (type, x, z) => {
        this.powerUpMgr?.spawnDrop(type, x, z);
      },
      unlockDoorById: (doorId) => {
        const door = this.facility.doors.find((d) => d.id === doorId);
        if (door && !door.open) {
          door.open = true;
          this.openDoors.add(door.id);
          this.unlockedZones.add(door.connects[0]);
          this.unlockedZones.add(door.connects[1]);
          this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
        }
      },
      grantSpecialEquipment: (eq) => {
        if (eq.grenades) this.grenades = Math.min(this.maxGrenades, this.grenades + eq.grenades);
        if (eq.specialGrenadeType && eq.specialGrenades) {
          this.specialGrenadeType = eq.specialGrenadeType;
          this.specialGrenades = Math.min(this.maxSpecialGrenades, this.specialGrenades + eq.specialGrenades);
        }
        if (eq.stimId && !this.ownedStims.has(eq.stimId)) {
          this.ownedStims.add(eq.stimId);
          if (eq.stimId === 'vitality') {
            this.maxHealth = 250;
            this.health = 250;
          }
        }
        this.updateHUD();
      },
    });
    this.rebuildDebugSpawnMarkers();
    this.rebuildViewmodel();

    // Cache static facility materials for reversible Low/Potato simplification, then apply graphics settings
    this.graphicsPipeline.cacheSceneMaterials();
    this.hardwareDetection = detectHardwareRecommendation(this.renderer);
    if (!hadSavedGraphicsSettings() && !this.settings.graphics.autoDetectDone) {
      // Never force Ultra on weak hardware on initial launch; start at recommended if weaker than Medium
      if (this.hardwareDetection.recommendedPreset === 'potato' || this.hardwareDetection.recommendedPreset === 'low') {
        this.settings.graphics = createPresetGraphicsSettings(
          this.hardwareDetection.recommendedPreset,
          this.settings.graphics.showFpsCounter,
          false
        );
      }
      this.refreshAutoDetectBanner();
      this.autoDetectSampleFrames = 1;
      this.autoDetectSampleMsSum = 0;
    }

    this.applyGraphicsSettings();
    this.renderSettingsUI();
    this.refreshKeybindLabels();
    this.ready = true;
    this.updateHUD();
    this.loop(performance.now());
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    if (this.graphicsPipeline) {
      this.graphicsPipeline.onResize(w, h, this.settings.graphics);
    } else {
      this.renderer.setSize(w, h, false);
    }
  }

  private applySettings(): void {
    const adsMult = THREE.MathUtils.lerp(1.0, this.settings.adsSensitivity, this.adsBlend);
    this.controls.pointerSpeed = this.settings.sensitivity * adsMult;
    if (this.adsBlend < 0.01 && Math.abs(this.camera.fov - this.settings.fov) > 0.05) {
      this.camera.fov = this.settings.fov;
      this.camera.updateProjectionMatrix();
    }
    this.sound.setMasterVolume(this.settings.masterVolume);
    this.sound.setAmbientVolume(this.settings.ambientVolume);
    this.sound.setMuted(this.settings.muted);
    if (window.game) {
      window.game.state.audio = this.sound.getAudioState();
    }
  }

  private applyGraphicsSettings(): void {
    const g = this.settings.graphics;
    if (this.graphicsPipeline) {
      this.graphicsPipeline.applySettings(
        g,
        this.facility ? this.facility.dirLight : null,
        this.facility ? this.facility.dustPoints : null,
        window.innerWidth,
        window.innerHeight
      );
    }
    if (this.exteriorWeather) {
      this.exteriorWeather.applyGraphicsSettings(g);
    }
    if (this.lightingCtrl) {
      this.lightingCtrl.applyGraphicsSettings(g);
    }
    if (this.vfxMgr) {
      this.vfxMgr.setParticleQuality(g.particleQuality);
    }
    if (this.zombieMgr) {
      this.zombieMgr.particleQuality = g.particleQuality;
      this.zombieMgr.lightingQuality = g.lightingQuality;
      this.zombieMgr.setSimplifiedEffects(g.effectsQuality === 'off' || g.effectsQuality === 'low');
    }
    this.bossMgr?.applyGraphicsSettings(g);
    this.elFpsHud.classList.toggle('visible', g.showFpsCounter);
    this.fpsHudUpdateTimer = 1;
    if (g.showFpsCounter) {
      this.elFpsHudText.textContent = `${Math.round(this.fpsEma)} FPS • ${this.frameMsEma.toFixed(1)}ms • ${getPresetLabel(g.preset)}`;
    }
    if (window.game?.state) {
      window.game.state.graphicsPreset = g.preset;
    }
  }

  private setGraphicsPreset(preset: CoreGraphicsPresetId): GraphicsSettings {
    const keepFps = this.settings.graphics.showFpsCounter;
    this.settings.graphics = createPresetGraphicsSettings(preset, keepFps, true);
    this.applyGraphicsSettings();
    savePlayerSettings(this.settings);
    this.renderSettingsUI();
    return { ...this.settings.graphics };
  }

  private updateGraphicsSettings(partial: Partial<GraphicsSettings>): GraphicsSettings {
    const merged = sanitizeGraphicsSettings({
      ...this.settings.graphics,
      ...partial,
      autoDetectDone: true,
    });
    merged.preset = matchGraphicsPreset(merged);
    this.settings.graphics = merged;
    this.applyGraphicsSettings();
    savePlayerSettings(this.settings);
    this.renderSettingsUI();
    return { ...this.settings.graphics };
  }

  private runAutoDetect(applyImmediately: boolean): HardwareDetectionResult {
    const res = detectHardwareRecommendation(this.renderer, this.frameMsEma);
    this.hardwareDetection = res;
    if (applyImmediately) {
      this.setGraphicsPreset(res.recommendedPreset);
    } else {
      this.renderSettingsUI();
    }
    return res;
  }

  private refreshAutoDetectBanner(measuredMs?: number): void {
    if (this.settings.graphics.autoDetectDone) return;
    this.hardwareDetection = detectHardwareRecommendation(this.renderer, measuredMs);
    this.elAutoDetectBadge.textContent = GRAPHICS_PRESET_PROFILES[this.hardwareDetection.recommendedPreset].label;
    this.elAutoDetectReason.textContent = this.hardwareDetection.reason;
    if (this.screen === 'title' && !this.settingsOpen) {
      this.elAutoDetectBanner.classList.add('visible');
    }
  }

  private updateFpsMonitoring(dt: number): void {
    const fps = Math.round(this.fpsEma);
    const ms = this.frameMsEma;
    if (fps < 28 && this.screen === 'playing') {
      this.lowFpsTimer = Math.min(5, this.lowFpsTimer + dt);
    } else {
      this.lowFpsTimer = Math.max(0, this.lowFpsTimer - dt * 2);
    }

    this.fpsHudUpdateTimer += dt;
    if (this.fpsHudUpdateTimer < 0.2) return;
    this.fpsHudUpdateTimer = 0;

    const presetLbl = getPresetLabel(this.settings.graphics.preset);
    if (this.settings.graphics.showFpsCounter) {
      this.elFpsHud.classList.add('visible');
      this.elFpsHudText.textContent = `${fps} FPS • ${ms.toFixed(1)}ms • ${presetLbl}`;
      const isCrit = fps < 24;
      const isWarn = !isCrit && fps < 38;
      this.elFpsHud.classList.toggle('crit', isCrit);
      this.elFpsHud.classList.toggle('warn', isWarn);
      this.elFpsHudWarn.classList.toggle('visible', this.lowFpsTimer >= 2.0);
    } else {
      this.elFpsHud.classList.remove('visible');
    }

    if (this.settingsOpen) {
      this.elSettingsFpsPreview.textContent = `LIVE: ${fps} FPS (${ms.toFixed(1)}ms) • ${presetLbl}`;
    }
  }

  private triggerParticleStressTest(): void {
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    fwd.normalize();
    const base = new THREE.Vector3(
      this.playerX + fwd.x * 4.5,
      Math.max(0.8, this.playerY - 0.3),
      this.playerZ + fwd.z * 4.5
    );
    const colors = [0xffa038, 0x38d6f0, 0xd980ff, 0xff4422];
    for (let i = 0; i < 6; i++) {
      const p = base.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3.5, (Math.random() - 0.3) * 1.4, (Math.random() - 0.5) * 3.5));
      this.spawnImpactSparks(p, colors[i % colors.length], 16);
      this.spawnTracer(base, p, colors[(i + 1) % colors.length]);
    }
  }

  private verifyGameplayIntegrity(): GameplayIntegrityReport {
    const notes: string[] = [];
    const collidersCount = this.facility ? this.facility.colliders.length : 0;
    const doorsCount = this.facility ? this.facility.doors.length : 0;
    const bioStimsCount = this.facility ? this.facility.bioStims.length : 0;
    const trapsCount = this.facility ? this.facility.traps.length : 0;
    const workbenchesCount = this.facility ? this.facility.workbenches.length : 0;
    const windowsCount = this.facility ? this.facility.windows.length : 0;
    const houndSpawnsCount = this.facility ? this.facility.houndSpawns.length : 0;
    const ordnanceLockerValid = Boolean(this.facility?.ordnanceLocker && this.facility.ordnanceLocker.collider);
    const overclockStationValid = Boolean(this.facility?.overclockStation && this.facility.overclockStation.collider);
    const powerSwitchValid = Boolean(this.facility?.powerSwitch);
    const playerWalkable = this.navGrid.isPointWalkable(this.playerX, this.playerZ, 0.25);

    if (collidersCount < 50) notes.push('Unexpectedly low collider count');
    if (doorsCount < 5) notes.push('Missing doors');
    if (bioStimsCount < 4) notes.push('Missing Bio-Stim Dispensers');
    if (!ordnanceLockerValid) notes.push('Ordnance Locker missing');
    if (!overclockStationValid) notes.push('Overclock Station missing');
    if (!powerSwitchValid) notes.push('Power Switch missing');
    if (windowsCount < 6) notes.push('Missing window spawners');
    if (houndSpawnsCount < 8) notes.push('Missing Ember Hound spawns');

    return {
      ok: notes.length === 0,
      preset: this.settings.graphics.preset,
      collidersCount,
      doorsCount,
      bioStimsCount,
      trapsCount,
      workbenchesCount,
      windowsCount,
      houndSpawnsCount,
      ordnanceLockerValid,
      overclockStationValid,
      powerSwitchValid,
      playerWalkable,
      notes,
    };
  }

  private isActionHeld(action: KeybindAction): boolean {
    if (action === 'interact') {
      if (this.interactHeldOverride) return true;
      const kb = this.settings.keybinds.interact;
      return this.activeInputs.has(kb) || (kb === 'KeyF' && this.activeInputs.has('KeyE'));
    }
    if (action === 'frag') {
      return (
        this.activeInputs.has(this.settings.keybinds.frag) ||
        this.activeInputs.has(this.settings.keybinds.fragAlt)
      );
    }
    return this.activeInputs.has(this.settings.keybinds[action]);
  }

  private matchesAction(code: string, action: KeybindAction): boolean {
    if (action === 'interact') {
      const kb = this.settings.keybinds.interact;
      return code === kb || (kb === 'KeyF' && code === 'KeyE');
    }
    if (action === 'frag') {
      return code === this.settings.keybinds.frag || code === this.settings.keybinds.fragAlt;
    }
    return code === this.settings.keybinds[action];
  }

  private isSprintingForward(): boolean {
    if (this.downed || !this.grounded || this.diving || this.stance !== 'standing') return false;
    const movingForward = this.isActionHeld('moveForward') || this.activeInputs.has('ArrowUp');
    const isAds = this.adsOverride || this.isActionHeld('ads');
    return this.isActionHeld('sprint') && movingForward && !isAds && !this.reloading && !this.cookingFrag;
  }

  private tryInitiateTacticalDive(): boolean {
    if (
      this.screen !== 'playing' ||
      this.downed ||
      !this.grounded ||
      this.diving ||
      this.diveRecoveryTimer > 0 ||
      this.stance === 'prone' ||
      this.cookingFrag ||
      this.meleeAnimTimer > 0 ||
      this.grenadeAnimTimer > 0
    ) {
      return false;
    }

    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) {
      fwd.set(0, 0, -1);
    } else {
      fwd.normalize();
    }

    const adrenalineMult = this.ownedStims.has('adrenaline_surge') ? 1.18 : 1.0;

    // Interrupt reload, burst, and ADS cleanly on launch
    this.reloading = false;
    this.reloadTimer = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.adsBlend = 0;
    this.adsOverride = false;

    this.diving = true;
    this.diveElapsed = 0;
    this.diveDirX = fwd.x;
    this.diveDirZ = fwd.z;
    this.diveSpeed = 10.2 * adrenalineMult;
    this.grounded = false;
    this.playerVelY = 3.85;
    this.fallPeakY = this.playerY;
    this.sprintLockedFromDive = true;

    this.sound.playDiveLaunch();
    return true;
  }

  private handleActionPress(code: string): void {
    if (this.screen !== 'playing' || this.settingsOpen || this.devPanelOpen) return;

    if (this.matchesAction(code, 'shoot')) {
      this.fireTriggerConsumed = false;
    }
    if (this.matchesAction(code, 'interact')) {
      this.interactPressedThisFrame = true;
    }
    if (this.matchesAction(code, 'reload')) {
      this.tryStartReload();
    }
    if (this.matchesAction(code, 'melee')) {
      this.tryMeleeAttack();
    }
    if (this.matchesAction(code, 'frag')) {
      this.startCookFrag(code);
    }
    if (this.matchesAction(code, 'specialGrenade')) {
      this.tryThrowSpecialGrenade();
    }
    if (this.matchesAction(code, 'specialAttack')) {
      this.triggerPrototypeSpecialAttack();
    }
    if (this.matchesAction(code, 'inspectWeapon')) {
      this.tryStartInspectWeapon();
    }
    const isPrimaryMouseOrFireAds =
      code === 'Mouse0' ||
      code === 'Mouse2' ||
      this.matchesAction(code, 'shoot') ||
      this.matchesAction(code, 'ads');
    if (!this.lastStandActive && !isPrimaryMouseOrFireAds) {
      if (this.matchesAction(code, 'weapon1')) {
        this.switchWeapon(0);
      } else if (this.matchesAction(code, 'weapon2') && this.loadout.length > 1) {
        this.switchWeapon(1);
      } else if (this.matchesAction(code, 'weapon3') && this.loadout.length > 2) {
        this.switchWeapon(2);
      }
    }
    if (!this.downed) {
      // Dedicated configurable Tactical Dive keybind
      if (this.matchesAction(code, 'tacticalDive')) {
        this.tryInitiateTacticalDive();
        return;
      }

      // Prevent stance/jump changes while mid-air in a Tactical Dive
      if (this.diving) return;

      if (this.matchesAction(code, 'crouch')) {
        if (this.isSprintingForward() && this.tryInitiateTacticalDive()) {
          return;
        }
        this.sprintLockedFromDive = false;
        this.stance = this.stance === 'crouching' ? 'standing' : 'crouching';
      } else if (this.matchesAction(code, 'prone')) {
        if (this.isSprintingForward() && this.tryInitiateTacticalDive()) {
          return;
        }
        this.sprintLockedFromDive = false;
        this.stance = this.stance === 'prone' ? 'standing' : 'prone';
      } else if (this.matchesAction(code, 'jump')) {
        this.sprintLockedFromDive = false;
        if (this.stance !== 'standing') {
          this.stance = 'standing';
        } else if (this.grounded) {
          this.playerVelY = 5.4;
          this.grounded = false;
          this.fallPeakY = this.playerY;
        }
      }
    }
  }

  private setSettingsTab(tab: 'controls' | 'graphics' | 'audio'): void {
    this.settingsTab = tab;
    this.elTabBtnControls.classList.toggle('active', tab === 'controls');
    this.elTabBtnAudio.classList.toggle('active', tab === 'audio');
    this.elTabBtnGraphics.classList.toggle('active', tab === 'graphics');
    this.elPanelControls.classList.toggle('active', tab === 'controls');
    this.elPanelAudio.classList.toggle('active', tab === 'audio');
    this.elPanelGraphics.classList.toggle('active', tab === 'graphics');
  }

  private openSettings(returnTo: 'title' | 'paused', initialTab: 'controls' | 'graphics' | 'audio' = 'graphics'): void {
    this.settingsOpen = true;
    this.settingsReturnScreen = returnTo;
    this.rebindingAction = null;
    this.elTitle.classList.remove('visible');
    this.elPause.classList.remove('visible');
    this.elSettings.classList.add('visible');
    this.setSettingsTab(initialTab);
    this.renderSettingsUI();
  }

  private closeSettings(): void {
    this.settingsOpen = false;
    this.rebindingAction = null;
    savePlayerSettings(this.settings);
    this.applySettings();
    this.applyGraphicsSettings();
    this.refreshKeybindLabels();
    this.elSettings.classList.remove('visible');
    if (this.settingsReturnScreen === 'title' && this.screen === 'title') {
      this.elTitle.classList.add('visible');
    } else if (this.screen === 'paused') {
      this.elPause.classList.add('visible');
    }
  }

  private renderSettingsUI(): void {
    this.elOptSens.value = String(this.settings.sensitivity);
    this.elValSens.textContent = this.settings.sensitivity.toFixed(2);
    this.elOptAdsSens.value = String(this.settings.adsSensitivity);
    this.elValAdsSens.textContent = this.settings.adsSensitivity.toFixed(2);
    this.elOptFov.value = String(this.settings.fov);
    this.elValFov.textContent = `${this.settings.fov}°`;
    this.elOptInvertY.textContent = this.settings.invertY ? 'ON' : 'OFF';
    this.elOptInvertY.classList.toggle('listening', this.settings.invertY);
    this.elOptMasterVol.value = this.settings.masterVolume.toFixed(2);
    this.elValMasterVol.textContent = `${Math.round(this.settings.masterVolume * 100)}%`;
    this.elOptAmbientVol.value = this.settings.ambientVolume.toFixed(2);
    this.elValAmbientVol.textContent = `${Math.round(this.settings.ambientVolume * 100)}%`;
    this.elOptMuteAudio.textContent = this.settings.muted ? 'MUTED' : 'OFF';
    this.elOptMuteAudio.classList.toggle('listening', this.settings.muted);

    // Graphics controls sync
    const g = this.settings.graphics;
    document.querySelectorAll<HTMLButtonElement>('[data-gfx-preset]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.gfxPreset === g.preset);
    });
    if (g.preset === 'custom') {
      this.elGfxPresetDesc.textContent = 'Custom graphics configuration tailored to your preferences.';
    } else {
      this.elGfxPresetDesc.textContent = GRAPHICS_PRESET_PROFILES[g.preset].description;
    }
    this.elOptGfxScale.value = g.renderScale.toFixed(2);
    this.elValGfxScale.textContent = `${Math.round(g.renderScale * 100)}%`;
    this.elOptGfxShadows.value = g.shadowQuality;
    this.elOptGfxLighting.value = g.lightingQuality;
    this.elOptGfxParticles.value = g.particleQuality;
    this.elOptGfxEffects.value = g.effectsQuality;
    this.elOptGfxAa.textContent = g.antiAliasing ? 'ON' : 'OFF';
    this.elOptGfxAa.classList.toggle('listening', g.antiAliasing);
    this.elOptGfxViewDist.value = g.viewDistance;
    this.elOptGfxFpsLimit.value = String(g.fpsLimit);
    this.elOptGfxFpsHud.textContent = g.showFpsCounter ? 'ON' : 'OFF';
    this.elOptGfxFpsHud.classList.toggle('listening', g.showFpsCounter);

    if (this.hardwareDetection) {
      const h = this.hardwareDetection;
      this.elGfxHwInfo.textContent = `Detected: ${h.gpuName} (${h.cores} cores${h.memoryGb ? `, ${h.memoryGb}GB RAM` : ''}) • Recommended: ${h.recommendedPreset.toUpperCase()} • Settings apply live & save between sessions.`;
    }

    this.elKeybindList.innerHTML = '';
    for (const item of KEYBIND_ACTION_LIST) {
      const row = document.createElement('div');
      row.className = 'kb-row';
      const lbl = document.createElement('span');
      lbl.className = 'kb-label';
      lbl.textContent = item.label;
      const btn = document.createElement('button');
      btn.className = 'kb-btn' + (this.rebindingAction === item.action ? ' listening' : '');
      btn.textContent =
        this.rebindingAction === item.action
          ? 'PRESS...'
          : formatBindingCode(this.settings.keybinds[item.action]);
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.rebindingAction = item.action;
        this.renderSettingsUI();
      });
      row.appendChild(lbl);
      row.appendChild(btn);
      this.elKeybindList.appendChild(row);
    }
  }

  private bindInputs(): void {
    const startBtn = document.getElementById('btn-start')!;
    const resumeBtn = document.getElementById('btn-resume')!;
    const pauseRestartBtn = document.getElementById('btn-pause-restart')!;
    const pauseMainMenuBtn = document.getElementById('btn-pause-mainmenu');
    const pauseConfirmBar = document.getElementById('pause-confirm-bar');
    const pauseConfirmText = document.getElementById('pause-confirm-text');
    const pauseConfirmYes = document.getElementById('btn-pause-confirm-yes');
    const pauseConfirmNo = document.getElementById('btn-pause-confirm-no');
    const restartBtn = document.getElementById('btn-restart')!;
    const gameoverMainMenuBtn = document.getElementById('btn-gameover-mainmenu');
    const titleSettingsBtn = document.getElementById('btn-title-settings')!;
    const titleControlsBtn = document.getElementById('btn-title-controls');
    const titleCreditsBtn = document.getElementById('btn-title-credits');
    const creditsPanel = document.getElementById('credits-panel');
    const pauseSettingsBtn = document.getElementById('btn-pause-settings')!;
    const pauseControlsBtn = document.getElementById('btn-pause-controls');
    const pauseDevModeBtn = document.getElementById('btn-pause-devmode')!;
    const settingsBackBtn = document.getElementById('btn-settings-back')!;
    const settingsApplyBtn = document.getElementById('btn-settings-apply')!;
    const settingsResetBtn = document.getElementById('btn-settings-reset')!;

    const hidePauseConfirm = () => {
      this.pausePendingConfirm = null;
      pauseConfirmBar?.classList.remove('visible');
    };

    startBtn.addEventListener('click', () => {
      if (!this.ready) return;
      this.sound.unlock();
      this.startNewGame();
    });
    resumeBtn.addEventListener('click', () => {
      hidePauseConfirm();
      this.sound.unlock();
      this.resumeGame();
    });
    pauseRestartBtn.addEventListener('click', () => {
      this.pausePendingConfirm = 'restart';
      if (pauseConfirmText) {
        pauseConfirmText.textContent = 'CONFIRM RESTART? CURRENT RUN PROGRESS WILL BE LOST.';
      }
      pauseConfirmBar?.classList.add('visible');
    });
    pauseMainMenuBtn?.addEventListener('click', () => {
      this.pausePendingConfirm = 'mainmenu';
      if (pauseConfirmText) {
        pauseConfirmText.textContent = 'RETURN TO MAIN MENU? CURRENT DEPLOYMENT WILL END.';
      }
      pauseConfirmBar?.classList.add('visible');
    });
    pauseConfirmNo?.addEventListener('click', () => hidePauseConfirm());
    pauseConfirmYes?.addEventListener('click', () => {
      const action = this.pausePendingConfirm;
      hidePauseConfirm();
      this.sound.unlock();
      if (action === 'restart') {
        this.startNewGame();
      } else if (action === 'mainmenu') {
        this.returnToMainMenu();
      }
    });
    restartBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.startNewGame();
    });
    gameoverMainMenuBtn?.addEventListener('click', () => {
      this.returnToMainMenu();
    });
    titleSettingsBtn.addEventListener('click', () => this.openSettings('title', 'graphics'));
    titleControlsBtn?.addEventListener('click', () => this.openSettings('title', 'controls'));
    titleCreditsBtn?.addEventListener('click', () => {
      creditsPanel?.classList.toggle('visible');
    });
    pauseSettingsBtn.addEventListener('click', () => {
      hidePauseConfirm();
      this.openSettings('paused', 'graphics');
    });
    pauseControlsBtn?.addEventListener('click', () => {
      hidePauseConfirm();
      this.openSettings('paused', 'controls');
    });
    pauseDevModeBtn.addEventListener('click', () => {
      hidePauseConfirm();
      this.sound.unlock();
      this.enableDeveloperMode(true);
    });
    settingsBackBtn.addEventListener('click', () => this.closeSettings());
    settingsApplyBtn.addEventListener('click', () => {
      this.applySettings();
      this.applyGraphicsSettings();
      savePlayerSettings(this.settings);
      this.showToast(`SETTINGS APPLIED (${getPresetLabel(this.settings.graphics.preset)})`);
    });
    settingsResetBtn.addEventListener('click', () => {
      this.settings = cloneDefaultSettings();
      this.settings.graphics.autoDetectDone = true;
      this.rebindingAction = null;
      savePlayerSettings(this.settings);
      this.applySettings();
      this.applyGraphicsSettings();
      this.renderSettingsUI();
      this.refreshKeybindLabels();
    });

    // Settings tab switches
    this.elTabBtnControls.addEventListener('click', () => this.setSettingsTab('controls'));
    this.elTabBtnAudio.addEventListener('click', () => this.setSettingsTab('audio'));
    this.elTabBtnGraphics.addEventListener('click', () => this.setSettingsTab('graphics'));

    // Auto-detect banner actions on Title Screen
    document.getElementById('btn-autodetect-accept')?.addEventListener('click', () => {
      if (this.hardwareDetection) {
        this.setGraphicsPreset(this.hardwareDetection.recommendedPreset);
      }
      this.settings.graphics.autoDetectDone = true;
      savePlayerSettings(this.settings);
      this.elAutoDetectBanner.classList.remove('visible');
    });
    document.getElementById('btn-autodetect-custom')?.addEventListener('click', () => {
      this.settings.graphics.autoDetectDone = true;
      savePlayerSettings(this.settings);
      this.elAutoDetectBanner.classList.remove('visible');
      this.openSettings('title', 'graphics');
    });
    document.getElementById('btn-autodetect-dismiss')?.addEventListener('click', () => {
      this.settings.graphics.autoDetectDone = true;
      savePlayerSettings(this.settings);
      this.elAutoDetectBanner.classList.remove('visible');
    });

    // Graphics preset buttons & Auto-Detect inside Settings
    document.querySelectorAll<HTMLButtonElement>('[data-gfx-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.gfxPreset as GraphicsPresetId;
        if (pid && pid !== 'custom') {
          this.setGraphicsPreset(pid);
        }
      });
    });
    document.getElementById('btn-gfx-autodetect')?.addEventListener('click', () => {
      const res = this.runAutoDetect(true);
      this.showToast(`AUTO-DETECTED: ${res.recommendedPreset.toUpperCase()}`);
    });

    // Individual Graphics Controls (live preview + auto-switches preset to Custom)
    this.elOptGfxScale.addEventListener('input', () => {
      this.updateGraphicsSettings({ renderScale: parseFloat(this.elOptGfxScale.value) });
    });
    this.elOptGfxShadows.addEventListener('change', () => {
      this.updateGraphicsSettings({ shadowQuality: this.elOptGfxShadows.value as GraphicsSettings['shadowQuality'] });
    });
    this.elOptGfxLighting.addEventListener('change', () => {
      this.updateGraphicsSettings({ lightingQuality: this.elOptGfxLighting.value as GraphicsSettings['lightingQuality'] });
    });
    this.elOptGfxParticles.addEventListener('change', () => {
      this.updateGraphicsSettings({ particleQuality: this.elOptGfxParticles.value as GraphicsSettings['particleQuality'] });
    });
    this.elOptGfxEffects.addEventListener('change', () => {
      this.updateGraphicsSettings({ effectsQuality: this.elOptGfxEffects.value as GraphicsSettings['effectsQuality'] });
    });
    this.elOptGfxAa.addEventListener('click', () => {
      this.updateGraphicsSettings({ antiAliasing: !this.settings.graphics.antiAliasing });
    });
    this.elOptGfxViewDist.addEventListener('change', () => {
      this.updateGraphicsSettings({ viewDistance: this.elOptGfxViewDist.value as GraphicsSettings['viewDistance'] });
    });
    this.elOptGfxFpsLimit.addEventListener('change', () => {
      this.updateGraphicsSettings({ fpsLimit: Number(this.elOptGfxFpsLimit.value) as GraphicsSettings['fpsLimit'] });
    });
    this.elOptGfxFpsHud.addEventListener('click', () => {
      this.updateGraphicsSettings({ showFpsCounter: !this.settings.graphics.showFpsCounter });
    });

    this.elOptSens.addEventListener('input', () => {
      this.settings.sensitivity = Number(this.elOptSens.value);
      this.elValSens.textContent = this.settings.sensitivity.toFixed(2);
      this.applySettings();
      savePlayerSettings(this.settings);
    });
    this.elOptAdsSens.addEventListener('input', () => {
      this.settings.adsSensitivity = Number(this.elOptAdsSens.value);
      this.elValAdsSens.textContent = this.settings.adsSensitivity.toFixed(2);
      this.applySettings();
      savePlayerSettings(this.settings);
    });
    this.elOptFov.addEventListener('input', () => {
      this.settings.fov = Number(this.elOptFov.value);
      this.elValFov.textContent = `${this.settings.fov}°`;
      this.applySettings();
      savePlayerSettings(this.settings);
    });
    this.elOptInvertY.addEventListener('click', () => {
      this.settings.invertY = !this.settings.invertY;
      savePlayerSettings(this.settings);
      this.renderSettingsUI();
    });
    this.elOptMasterVol.addEventListener('input', () => {
      this.settings.masterVolume = Number(this.elOptMasterVol.value);
      this.elValMasterVol.textContent = `${Math.round(this.settings.masterVolume * 100)}%`;
      this.applySettings();
      savePlayerSettings(this.settings);
    });
    this.elOptAmbientVol.addEventListener('input', () => {
      this.settings.ambientVolume = Number(this.elOptAmbientVol.value);
      this.elValAmbientVol.textContent = `${Math.round(this.settings.ambientVolume * 100)}%`;
      this.applySettings();
      savePlayerSettings(this.settings);
    });
    this.elOptMuteAudio.addEventListener('click', () => {
      this.settings.muted = !this.settings.muted;
      this.applySettings();
      savePlayerSettings(this.settings);
      this.renderSettingsUI();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.sound.setPaused(true);
      } else {
        this.sound.setPaused(this.screen === 'paused');
      }
    });

    // Optional Mouse Y-axis inversion applied cleanly on top of PointerLockControls
    document.addEventListener('mousemove', (e) => {
      if (!this.settings.invertY || !this.controls.isLocked || this.screen !== 'playing' || this.devPanelOpen) return;
      const movementY = e.movementY || 0;
      if (movementY !== 0) {
        const euler = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(this.camera.quaternion);
        euler.x = THREE.MathUtils.clamp(
          euler.x + movementY * 0.004 * this.controls.pointerSpeed,
          -Math.PI / 2,
          Math.PI / 2
        );
        this.camera.quaternion.setFromEuler(euler);
      }
    });

    // Mouse button input (supports rebinding mouse buttons + universal dual-wield LMB=Left / RMB=Right)
    window.addEventListener('mousedown', (e) => {
      const mCode = `Mouse${e.button}`;
      if (e.button === 1) {
        e.preventDefault(); // Prevent middle-click auto-scroll
      }

      if (this.settingsOpen && this.rebindingAction) {
        const targetEl = e.target as HTMLElement | null;
        const clickedUiControl = Boolean(targetEl?.closest('button, input, select, a'));
        // Never allow accidental UI button clicks (e.g. Back/Apply/Reset/other keybind buttons) to bind Mouse0
        if (e.button === 0 && clickedUiControl && this.rebindingAction !== 'shoot') {
          this.rebindingAction = null;
          this.renderSettingsUI();
          return;
        }
        e.preventDefault();
        if (isForbiddenWeaponSwitchBinding(this.rebindingAction, mCode)) {
          this.rebindingAction = null;
          this.renderSettingsUI();
          this.showToast('LMB / RMB CANNOT BE BOUND TO WEAPON SWITCHING');
          return;
        }
        this.settings.keybinds[this.rebindingAction] = mCode;
        this.settings.keybinds = sanitizeKeybinds(this.settings.keybinds);
        this.rebindingAction = null;
        savePlayerSettings(this.settings);
        this.renderSettingsUI();
        this.refreshKeybindLabels();
        return;
      }

      if (this.screen !== 'playing' || this.settingsOpen || this.devPanelOpen) return;
      this.sound.unlock();
      if (e.target === this.canvas && !this.controls.isLocked) {
        this.safeLockPointer();
      }
      if (!this.activeInputs.has(mCode)) {
        this.activeInputs.add(mCode);
        // Universal Dual-Wield Input Isolation: LMB fires Left Hand, RMB fires Right Hand, no ADS or unintended actions
        if (this.isDualWieldActive() && (e.button === 0 || e.button === 2)) {
          e.preventDefault();
          this.fireTriggerConsumed = true;
          if (e.button === 0) {
            this.dualLeftTriggerConsumed = false;
            this.fireDualWieldHand('left');
            this.dualLeftTriggerConsumed = true;
          } else {
            this.dualRightTriggerConsumed = false;
            this.fireDualWieldHand('right');
            this.dualRightTriggerConsumed = true;
          }
          return;
        }
        this.handleActionPress(mCode);
      }
    });

    window.addEventListener('mouseup', (e) => {
      const mCode = `Mouse${e.button}`;
      this.activeInputs.delete(mCode);
      if (e.button === 0) this.dualLeftTriggerConsumed = false;
      if (e.button === 2) this.dualRightTriggerConsumed = false;
      if (this.matchesAction(mCode, 'shoot')) {
        this.fireTriggerConsumed = false;
      }
      if (this.cookingFrag && (mCode === this.fragHeldInputCode || this.matchesAction(mCode, 'frag'))) {
        this.releaseCookedFrag();
      }
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());

    window.addEventListener('wheel', (e) => {
      if (this.screen !== 'playing' || this.settingsOpen || this.devPanelOpen || this.loadout.length < 2) return;
      if (Math.abs(e.deltaY) > 4) {
        const dir = e.deltaY > 0 ? 1 : this.loadout.length - 1;
        this.switchWeapon((this.activeSlot + dir) % this.loadout.length);
      }
    }, { passive: true });

    window.addEventListener('keydown', (e) => {
      const code = e.code;

      if (this.devController.isRebindingShortcut()) {
        e.preventDefault();
        this.devController.handleShortcutRebindKey(code);
        return;
      }

      if (this.settingsOpen && this.rebindingAction) {
        e.preventDefault();
        if (code !== 'Escape') {
          this.settings.keybinds[this.rebindingAction] = code;
          this.settings.keybinds = sanitizeKeybinds(this.settings.keybinds);
          savePlayerSettings(this.settings);
        }
        this.rebindingAction = null;
        this.renderSettingsUI();
        this.refreshKeybindLabels();
        return;
      }

      // Configurable Developer Panel shortcut (ONLY active when Developer Mode is explicitly enabled)
      if (this.devModeActive && this.matchesAction(code, 'devPanel') && (this.screen === 'playing' || this.screen === 'paused')) {
        e.preventDefault();
        this.toggleDeveloperPanel();
        return;
      }

      if (code === 'Escape') {
        if (this.devPanelOpen) {
          this.toggleDeveloperPanel(false);
        } else if (this.settingsOpen) {
          this.closeSettings();
        } else if (this.screen === 'playing') {
          this.pauseGame();
        } else if (this.screen === 'paused') {
          this.resumeGame();
        }
        return;
      }

      if (this.screen !== 'playing' || this.settingsOpen || this.devPanelOpen) return;

      // Optional Quest Tracker toggle (J) & Deploy Crafted Buildable Equipment (B)
      if (code === 'KeyJ') {
        this.questTrackerVisible = !this.questTrackerVisible;
        this.showToast(this.questTrackerVisible ? 'QUEST TRACKER ENABLED' : 'QUEST TRACKER HIDDEN');
        return;
      }
      if (code === 'KeyB' && !this.downed && !this.devFlightMode && !this.devNoclipMode && this.buildableMgr) {
        if (this.tryDeployBuildableInFront()) {
          const rName = this.buildableMgr.activeDeployable
            ? BUILDABLE_RECIPES[this.buildableMgr.activeDeployable].name.toUpperCase()
            : 'BUILDABLE DEFENSE EQUIPMENT';
          this.showToast(`DEPLOYED ${rName}!`);
        } else {
          this.showToast('CANNOT DEPLOY (CRAFT AT WORKBENCH OR CLEAR SPACE)');
        }
        return;
      }

      if (this.matchesAction(code, 'scoreboard')) {
        e.preventDefault();
        this.scoreboardVisible = true;
        this.elScoreboard.classList.add('visible');
        this.updateScoreboardUI();
      }
      if (this.matchesAction(code, 'tacticalDive')) {
        e.preventDefault();
      }

      if (!this.activeInputs.has(code)) {
        this.activeInputs.add(code);
        this.handleActionPress(code);
      }
    });

    window.addEventListener('keyup', (e) => {
      const code = e.code;
      this.activeInputs.delete(code);
      if (this.matchesAction(code, 'sprint')) {
        this.sprintLockedFromDive = false;
      }
      if (this.matchesAction(code, 'shoot')) {
        this.fireTriggerConsumed = false;
      }
      if (this.cookingFrag && (code === this.fragHeldInputCode || this.matchesAction(code, 'frag'))) {
        this.releaseCookedFrag();
      }
      if (this.matchesAction(code, 'scoreboard')) {
        this.scoreboardVisible = false;
        this.elScoreboard.classList.remove('visible');
      }
    });

    window.addEventListener('blur', () => {
      this.activeInputs.clear();
      this.sprintLockedFromDive = false;
      if (this.cookingFrag) {
        this.releaseCookedFrag();
      }
      this.scoreboardVisible = false;
      this.elScoreboard.classList.remove('visible');
    });

    this.controls.addEventListener('lock', () => {
      this.elPointerHint.classList.remove('visible');
    });
    this.controls.addEventListener('unlock', () => {
      if (this.screen === 'playing' && !this.settingsOpen && !this.devPanelOpen) {
        this.elPointerHint.classList.add('visible');
      }
    });
  }

  private refreshKeybindLabels(): void {
    const kb = this.settings.keybinds;
    const meleeL = formatBindingCode(kb.melee);
    const fragL = `${formatBindingCode(kb.frag)}/${formatBindingCode(kb.fragAlt)}`;
    const specL = formatBindingCode(kb.specialGrenade);
    const crouchL = formatBindingCode(kb.crouch);
    const proneL = formatBindingCode(kb.prone);
    const diveL = formatBindingCode(kb.tacticalDive);
    const tabL = formatBindingCode(kb.scoreboard);
    this.elControlsTag.textContent = `1/2 SWAP • ${formatBindingCode(kb.reload)} RELOAD • ${meleeL} MELEE • ${formatBindingCode(kb.frag)} FRAG • ${specL} SPEC • ${tabL} STATS`;
    this.elFragLabel.textContent = formatBindingCode(kb.frag);
    this.elSpecialLabel.textContent = specL;
  }

  private setMeleeKey(code: string): void {
    if (!code) return;
    this.settings.keybinds.melee = code;
    savePlayerSettings(this.settings);
    this.refreshKeybindLabels();
  }

  private clearPendingHoundStrikes(): void {
    for (const s of this.pendingHoundStrikes) {
      this.scene.remove(s.boltLine);
      this.scene.remove(s.beamMesh);
      this.scene.remove(s.ringMesh);
      this.scene.remove(s.light);
      s.boltLine.geometry.dispose();
      (s.boltLine.material as THREE.Material).dispose();
      s.beamMesh.geometry.dispose();
      (s.beamMesh.material as THREE.Material).dispose();
      s.ringMesh.geometry.dispose();
      (s.ringMesh.material as THREE.Material).dispose();
    }
    this.pendingHoundStrikes = [];
  }

  private clearActiveGrenadesAndExplosions(): void {
    for (const g of this.thrownGrenades) {
      this.scene.remove(g.mesh);
    }
    this.thrownGrenades = [];
    for (const ex of this.explosions) {
      this.scene.remove(ex.mesh);
      this.scene.remove(ex.light);
      ex.mesh.geometry.dispose();
      (ex.mesh.material as THREE.Material).dispose();
    }
    this.explosions = [];
    this.vfxMgr?.clearTransient();
    for (const sw of this.shockwaves) {
      this.scene.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      (sw.mesh.material as THREE.Material).dispose();
    }
    this.shockwaves = [];
    this.clearPendingHoundStrikes();
  }

  private getMaxWeaponSlots(): number {
    return this.ownedStims.has('tactical_holster') ? 3 : 2;
  }

  private getStatsFor(inst: WeaponInstance) {
    return getEffectiveStats(
      inst,
      this.ownedStims.has('rapid_fire'),
      this.ownedStims.has('reload_stim'),
      this.ownedStims.has('precision_optics')
    );
  }

  private updateOrdnanceCollider(x: number, z: number, facing: number): void {
    const ol = this.facility.ordnanceLocker;
    const isSide = Math.abs(Math.sin(facing)) > 0.5;
    const hx = isSide ? 0.50 : 1.08;
    const hz = isSide ? 1.08 : 0.50;
    ol.collider.minX = x - hx;
    ol.collider.maxX = x + hx;
    ol.collider.minZ = z - hz;
    ol.collider.maxZ = z + hz;
  }

  private safeLockPointer(): void {
    if (this.controls.isLocked) return;
    const now = performance.now();
    if (now - this.lastPointerUnlockTime < 1250) return;
    try {
      const p = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } catch {
      // Ignore browser SecurityError when lock is requested immediately after user exit
    }
  }

  private isDualWieldActive(): boolean {
    if (this.downed && this.lastStandActive) return true;
    const cur = this.loadout[this.activeSlot];
    if (!cur) return false;
    return Boolean(this.getStatsFor(cur).dualWield);
  }

  private startNewGame(): void {
    this.screen = 'playing';
    this.settingsOpen = false;
    this.rebindingAction = null;
    this.scoreboardVisible = false;
    this.activeInputs.clear();
    this.points = 500;
    this.totalPointsEarned = 500;
    this.kills = 0;
    this.headshots = 0;
    this.meleeKills = 0;
    this.grenadeKills = 0;
    this.round = 1;
    this.isSpecialRound = false;
    this.specialRoundCount = 0;
    this.nextSpecialRound = 5;
    this.specialAtmoBlend = 0;
    this.lastHoundKillPos = null;
    this.lastHoundSpawnId = null;
    this.lightningFlashAlpha = 0;
    this.elLightningFlash.style.opacity = '0';
    this.timeSurvived = 0;
    this.powerOn = false;
    this.unlockedZones = new Set<ZoneId>(['lab']);
    this.openDoors = new Set<string>();
    this.ownedStims = new Set<StimId>();
    this.emergencyDefibPurchases = 0;
    this.defibMachineRemoved = false;
    this.downedWithDefib = false;
    this.startingPistolOverclocked = false;
    this.setEmergencyDefibMachineRemoved(false);
    this.dataCoresFound = 0;
    this.claimedQuestRewards.clear();
    this.vortexAmbushTriggered = false;
    this.vortexAmbushCleared = false;
    this.cryoSequenceStep = 0;
    this.cryoSequenceComplete = false;
    this.cryoBossTriggered = false;
    this.cryoBossCleared = false;
    this.singSequenceStep = 0;
    this.singSequenceComplete = false;
    this.singChargeKills = 0;
    this.singBossTriggered = false;
    this.singBossCleared = false;
    this.trapMgr?.resetAll();
    this.buildableMgr?.resetAll();
    this.bossMgr?.resetEncounter(true);
    this.clearPrototypeProjectiles();

    // Reset player spawn facing North toward Exit Blast Door (clear unobstructed sightline!)
    this.playerX = 0;
    this.playerY = 1.65;
    this.playerZ = 3.6;
    this.playerVelY = 0;
    this.grounded = true;
    this.fallPeakY = 1.65;
    this.stance = 'standing';
    this.diving = false;
    this.diveElapsed = 0;
    this.diveDirX = 0;
    this.diveDirZ = -1;
    this.diveSpeed = 0;
    this.diveRecoveryTimer = 0;
    this.diveAnimBlend = 0;
    this.sprintLockedFromDive = false;
    this.diveBlastCount = 0;
    this.lastDiveBlast = null;
    this.adsOverride = false;
    this.health = 100;
    this.maxHealth = 100;
    this.healthRegenDelay = 0;
    this.downed = false;
    this.downedTimer = 15.0;
    this.reviveProgress = 0;
    this.reviveRecoveryTimer = 0;
    this.soloRevivesLeft = 0;
    this.lastStandActive = false;
    this.lastStandExplosive = false;
    this.lastStandMag = 16;
    this.lastStandMagSize = 16;
    this.lastStandReserve = 32;
    this.lastStandNextHand = 'right';
    this.lastStandLeftRecoil = 0;
    this.lastStandRightRecoil = 0;
    this.lastStandLeftFlashTimer = 0;
    this.lastStandRightFlashTimer = 0;
    this.inspectTimer = 0;

    this.camera.position.set(this.playerX, this.playerY, this.playerZ);
    this.camera.rotation.set(0, 0, 0, 'YXZ');
    this.applySettings();

    // Reset weapons, grenades & melee
    this.loadout = [createWeaponInstance('m9_pistol')];
    this.activeSlot = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.grenades = this.maxGrenades;
    this.grenadeCooldown = 0;
    this.cookingFrag = false;
    this.fragCookTimer = 0;
    this.fragCookTickBucket = -1;
    this.fragHeldInputCode = null;
    this.pendingFragFuse = this.fragFuseDuration;
    this.elGrenadeCookHud.classList.remove('visible', 'urgent');
    this.specialGrenadeType = 'pulse_lure';
    this.specialGrenades = 0;
    this.specialGrenadeCooldown = 0;
    this.grenadeAnimTimer = 0;
    this.grenadeReleasePending = null;
    this.grenadePivot.visible = false;
    this.clearActiveGrenadesAndExplosions();
    this.adsBlend = 0;
    this.recoilOffset = 0;
    this.recoilPitch = 0;
    this.recoilRoll = 0;
    this.weaponDrawTimer = 0;
    this.sprintAnimBlend = 0;
    this.actionCycleTimer = 0;
    this.slideBlowback = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerHead = false;
    this.hitmarkerHeadKill = false;
    this.hitmarkerMelee = false;
    this.blastFlashAlpha = 0;
    this.nukeFlashAlpha = 0;
    this.elNukeFlash.style.opacity = '0';
    this.powerUpBannerTimer = 0;
    this.elPowerUpBanner.classList.remove('show');
    this.cameraShakeTimer = 0;
    this.cameraShakeIntensity = 0;
    this.meleeWeaponId = 'combat_knife';
    this.meleeCooldown = 0;
    this.meleeAnimTimer = 0;
    this.meleeHitPending = false;
    this.meleePivot.visible = false;
    this.rebuildViewmodel();
    this.rebuildMeleeModel();
    this.refreshKeybindLabels();

    // Reset facility doors, windows, power, data cores, ordnance locker, overclock station
    for (const d of this.facility.doors) {
      d.open = false;
      d.openProgress = 0;
      d.mesh.position.y = 0;
      if (d.statusLight) {
        d.statusLight.color.setHex(d.requiresPower ? 0xff3322 : 0xe6a832);
        d.statusLight.emissive.setHex(d.requiresPower ? 0xff2211 : 0xe6a832);
      }
    }
    for (const w of this.facility.windows) {
      w.planks = w.maxPlanks;
      w.repairCooldown = 0;
      for (const m of w.plankMeshes) m.visible = true;
    }
    for (const core of this.facility.dataCores) {
      core.activated = false;
      core.mesh.visible = true;
      core.light.visible = true;
    }
    for (const term of this.facility.questTerminals) {
      term.activated = false;
      term.screenMat.color.setHex(0xc05cff);
      term.screenMat.emissive.setHex(0x9933dd);
      term.light.color.setHex(0xb84dff);
      term.light.intensity = 2.4;
    }
    for (const col of this.facility.questCollectibles) {
      col.unlocked = false;
      col.collected = false;
      col.mesh.visible = false;
      col.light.visible = false;
    }
    for (const valve of this.facility.questValves) {
      valve.purged = false;
      valve.wheel.rotation.z = 0;
      valve.indicatorMat.color.setHex(0xffaa22);
      valve.indicatorMat.emissive.setHex(0xff8811);
      valve.light.color.setHex(0x38d8ff);
      valve.light.intensity = 2.0;
    }
    for (const ped of this.facility.prototypePedestals) {
      ped.state = 'locked';
      ped.timer = 0;
      ped.previewGroup.clear();
      ped.beamMesh.visible = false;
      ped.light.intensity = 1.2;
    }
    this.resetProjectEcho(true);
    const loc0 = this.facility.ordnanceLocations[0];
    const ol = this.facility.ordnanceLocker;
    ol.locationIndex = 0;
    ol.usesAtLocation = 0;
    ol.state = 'idle';
    ol.timer = 0;
    ol.rolledWeaponId = null;
    ol.rolledIsPrototype = false;
    ol.x = loc0.x;
    ol.z = loc0.z;
    ol.facing = loc0.facing;
    ol.root.position.set(loc0.x, 0, loc0.z);
    ol.root.rotation.y = loc0.facing;
    this.updateOrdnanceCollider(loc0.x, loc0.z, loc0.facing);
    if (ol.lid) ol.lid.rotation.x = 0;
    ol.previewGroup.clear();
    ol.prototypeBeam.visible = false;

    const oc = this.facility.overclockStation;
    oc.state = 'idle';
    oc.timer = 0;
    oc.storedWeapon = null;
    oc.previewGroup.clear();

    this.facility.setPowerState(false);
    this.navGrid.setColliders(this.facility.colliders, this.openDoors);
    this.specialAttackCooldown = 0;
    this.specialAttackAnimTimer = 0;
    this.devModeActive = false;
    this.devPanelOpen = false;
    this.devModeUsedInSession = false;
    this.devFlightMode = false;
    this.devNoclipMode = false;
    this.flightVel.set(0, 0, 0);
    this.devUnlimitedAmmo = false;
    this.devInvulnerable = false;
    this.devRoundPaused = false;
    this.normalMatchSnapshot = null;
    this.lastShotTelemetry = null;
    this.setDebugVisFlag('hitboxes', false);
    this.setDebugVisFlag('projectiles', false);
    this.setDebugVisFlag('spawns', false);
    this.setDebugVisFlag('perfHud', false);
    this.elDevPanel.classList.remove('visible');
    this.elDevActiveBadge.classList.remove('visible');
    this.zombieMgr.aiPaused = false;
    this.zombieMgr.resetBalanceConfig(1, 1);
    this.zombieMgr.clearAll();
    this.powerUpMgr.resetAll();

    // Reset overlays
    this.elTitle.classList.remove('visible');
    this.elPause.classList.remove('visible');
    this.elSettings.classList.remove('visible');
    this.elGameOver.classList.remove('visible');
    this.elDowned.classList.remove('visible');
    this.elScoreboard.classList.remove('visible');
    this.elHud.classList.add('visible');

    this.beginRound(1);
    this.updateHUD();
    this.sound.setPaused(false);

    try {
      this.safeLockPointer();
    } catch {
      // Headless or browser may ignore pointer lock outside direct gesture
    }
  }

  private returnToMainMenu(): void {
    this.settingsOpen = false;
    this.rebindingAction = null;
    this.devPanelOpen = false;
    this.pausePendingConfirm = null;
    document.getElementById('pause-confirm-bar')?.classList.remove('visible');
    this.elDevPanel.classList.remove('visible');
    this.screen = 'title';
    this.sound.setPaused(true);
    this.scoreboardVisible = false;
    this.activeInputs.clear();
    this.elHud.classList.remove('visible');
    this.elPause.classList.remove('visible');
    this.elSettings.classList.remove('visible');
    this.elGameOver.classList.remove('visible');
    this.elDowned.classList.remove('visible');
    this.elScoreboard.classList.remove('visible');
    this.elPointerHint.classList.remove('visible');
    this.elTitle.classList.add('visible');
    if (this.controls.isLocked) {
      this.controls.unlock();
    }
    if (window.game?.state) {
      window.game.state.screen = 'title';
    }
  }

  private pauseGame(): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.sound.setPaused(true);
    if (window.game) window.game.state.audio = this.sound.getAudioState();
    this.devPanelOpen = false;
    this.elDevPanel.classList.remove('visible');
    this.scoreboardVisible = false;
    this.activeInputs.clear();
    this.elScoreboard.classList.remove('visible');
    this.elPause.classList.add('visible');
    this.elPointerHint.classList.remove('visible');
    if (this.controls.isLocked) {
      this.controls.unlock();
    }
  }

  private resumeGame(): void {
    if (this.screen !== 'paused') return;
    this.settingsOpen = false;
    this.rebindingAction = null;
    this.devPanelOpen = false;
    this.elDevPanel.classList.remove('visible');
    this.screen = 'playing';
    this.sound.setPaused(false);
    if (window.game) window.game.state.audio = this.sound.getAudioState();
    this.elPause.classList.remove('visible');
    this.elSettings.classList.remove('visible');
    try {
      this.safeLockPointer();
    } catch {
      // Ignore if rejected
    }
  }

  private triggerGameOver(): void {
    this.screen = 'gameover';
    this.bossMgr?.onPlayerGameOver();
    this.devPanelOpen = false;
    this.elDevPanel.classList.remove('visible');
    this.scoreboardVisible = false;
    this.elScoreboard.classList.remove('visible');
    this.elDowned.classList.remove('visible');
    this.elHud.classList.remove('visible');
    this.elGameOver.classList.add('visible');
    if (this.controls.isLocked) {
      this.controls.unlock();
    }
    const mins = Math.floor(this.timeSurvived / 60);
    const secs = Math.floor(this.timeSurvived % 60);
    document.getElementById('go-round')!.textContent = String(this.round);
    document.getElementById('go-kills')!.textContent = String(this.kills);
    document.getElementById('go-points')!.textContent = String(this.totalPointsEarned);
    document.getElementById('go-time')!.textContent =
      `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    if (!this.devModeUsedInSession) {
      saveBestRound(this.round).catch(() => {});
    }
  }

  private beginRound(r: number, forceSpecial = false): void {
    this.round = r;
    this.powerUpMgr?.onNewRound();
    this.clearPendingHoundStrikes();
    this.lastHoundKillPos = null;
    if (r > 1) {
      this.grenades = Math.min(this.maxGrenades, this.grenades + 2);
      if (r >= 3 && this.specialGrenades < this.maxSpecialGrenades) {
        this.specialGrenades = Math.min(this.maxSpecialGrenades, this.specialGrenades + 1);
      }
    }

    const balCfg = this.zombieMgr.balanceConfig;
    const triggerSpecial = forceSpecial || r === this.nextSpecialRound;
    if (triggerSpecial) {
      this.isSpecialRound = true;
      this.specialRoundCount += 1;
      const houndPlan = computeHoundRoundPlan(this.specialRoundCount, balCfg);
      this.roundQueue = houndPlan.totalHounds;
      this.roundAgileRemaining = 0;
      this.roundArmoredRemaining = 0;
      this.spawnCooldown = Math.max(1.2, houndPlan.spawnIntervalSec);
      this.roundTransitionTimer = 0;
      this.showRoundBanner(
        `ROUND ${r} — EMBER HOUNDS`,
        'CONTAINMENT BREACH: EMBER HOUNDS INBOUND',
        'special'
      );
      this.sound.playHoundRoundStart();
      return;
    }

    this.isSpecialRound = false;
    // Keep nextSpecialRound synced ahead if user jumped rounds via debug/setRound
    if (r > this.nextSpecialRound) {
      this.nextSpecialRound = r + 4;
    }
    this.roundQueue = computeNormalRoundTotalEnemies(r, balCfg);
    const specials = computeSpecialRoundBudget(r, this.roundQueue, balCfg);
    this.roundArmoredRemaining = specials.armoredCount;
    this.roundAgileRemaining = specials.agileCount;
    this.spawnCooldown = Math.min(2.2, Math.max(0.85, computeNormalSpawnInterval(r, balCfg) * 0.8));
    this.roundTransitionTimer = 0;
    this.showRoundBanner(`ROUND ${r}`, r === 1 ? 'CONTAINMENT BREACH DETECTED' : 'INCOMING HOSTILE WAVE');
    this.sound.playRoundStart();
  }

  private showRoundBanner(title: string, sub: string, variant: 'normal' | 'special' | 'cleared' = 'normal'): void {
    this.elRoundBannerTitle.textContent = title;
    this.elRoundBannerSub.textContent = sub;
    this.elRoundBanner.classList.toggle('special', variant === 'special');
    this.elRoundBanner.classList.toggle('cleared', variant === 'cleared');
    this.elRoundBanner.classList.add('show');
    this.roundBannerTimer = variant === 'normal' ? 3.2 : 4.2;
  }

  private showPowerUpBanner(type: PowerUpType, subOverride?: string): void {
    const meta = POWERUP_META[type];
    this.elPowerUpBanner.style.setProperty('--pu-col', meta.cssColor);
    this.elPowerUpBannerIcon.innerHTML = meta.svgIcon;
    this.elPowerUpBannerTitle.textContent = meta.label;
    this.elPowerUpBannerSub.textContent = subOverride ?? meta.subtitle;
    this.elPowerUpBanner.classList.add('show');
    this.powerUpBannerTimer = 2.8;
  }

  private showToast(msg: string): void {
    this.elToast.textContent = msg;
    this.elToast.classList.add('visible');
    this.toastTimer = 2.8;
  }

  private addPoints(amount: number, eligibleForDouble = true): void {
    const mult = amount > 0 && eligibleForDouble && this.powerUpMgr?.isActive('double_points') ? 2 : 1;
    const finalAmount = amount * mult;
    this.points += finalAmount;
    if (finalAmount > 0) this.totalPointsEarned += finalAmount;
    this.elPointsDelta.textContent = finalAmount >= 0 ? `+${finalAmount}` : `${finalAmount}`;
    this.elPointsDelta.classList.toggle('neg', finalAmount < 0);
    this.elPointsDelta.classList.add('show');
    this.pointsDeltaTimer = 0.85;
  }

  private getOrdnanceLockerCost(): number {
    return this.powerUpMgr?.isActive('fire_sale') ? 10 : this.facility.ordnanceLocker.cost;
  }

  private maybeDropPowerUpFromKill(canDrop: boolean, pos: THREE.Vector3): void {
    if (!canDrop || !this.powerUpMgr) return;
    const dropped = this.powerUpMgr.tryRollDropAt(pos.x, pos.z);
    if (dropped) {
      this.sound.playPowerUpDrop();
    }
  }

  private collectPowerUp(drop: DroppedPowerUp): void {
    const meta = POWERUP_META[drop.type];
    this.spawnImpactSparks(new THREE.Vector3(drop.x, 1.0, drop.z), meta.colorHex, 16);

    switch (drop.type) {
      case 'max_ammo': {
        // Replenish magazine + reserve for all currently carried weapons only
        this.reloading = false;
        this.reloadTimer = 0;
        for (let i = 0; i < this.loadout.length; i++) {
          const w = this.loadout[i];
          const stats = this.getStatsFor(w);
          w.mag = stats.magSize;
          w.reserve = stats.reserveMax;
        }
        // Replenish standard frag grenades and special grenades
        this.grenades = this.maxGrenades;
        if (this.specialGrenadeType) {
          this.specialGrenades = this.maxSpecialGrenades;
        }
        this.sound.playPowerUpMaxAmmo();
        this.showPowerUpBanner('max_ammo');
        break;
      }
      case 'insta_kill': {
        this.powerUpMgr.activateTimedEffect('insta_kill');
        this.sound.playPowerUpInstaKill();
        this.showPowerUpBanner('insta_kill');
        break;
      }
      case 'double_points': {
        this.powerUpMgr.activateTimedEffect('double_points');
        this.sound.playPowerUpDoublePoints();
        this.showPowerUpBanner('double_points');
        break;
      }
      case 'nuke': {
        const eliminated = this.zombieMgr.nukeStandardZombies();
        this.kills += eliminated.length;
        for (let i = 0; i < eliminated.length; i++) {
          const p = eliminated[i].pos;
          if (eliminated[i].enemyType === 'ember_hound') {
            this.lastHoundKillPos = p.clone();
          }
          this.spawnImpactSparks(new THREE.Vector3(p.x, 0.9, p.z), 0xff8828, 10);
        }
        const awarded = this.powerUpMgr.isActive('double_points') ? 800 : 400;
        this.addPoints(400);
        this.nukeFlashAlpha = 0.95;
        this.elNukeFlash.style.opacity = String(this.nukeFlashAlpha);
        this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.55);
        this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 0.16);
        this.sound.playPowerUpNuke();
        this.showPowerUpBanner('nuke', `ALL ACTIVE HOSTILES ELIMINATED • +${awarded} PTS`);
        break;
      }
      case 'carpenter': {
        for (const win of this.facility.windows) {
          win.planks = win.maxPlanks;
          win.repairCooldown = 0;
          for (const m of win.plankMeshes) {
            m.visible = true;
          }
        }
        const awarded = this.powerUpMgr.isActive('double_points') ? 400 : 200;
        this.addPoints(200);
        this.sound.playPowerUpCarpenter();
        this.showPowerUpBanner('carpenter', `ALL FACILITY BARRICADES RESTORED • +${awarded} PTS`);
        break;
      }
      case 'fire_sale': {
        this.powerUpMgr.activateTimedEffect('fire_sale');
        this.sound.playPowerUpFireSale();
        this.showPowerUpBanner('fire_sale');
        break;
      }
    }
  }

  private setEmergencyDefibMachineRemoved(removed: boolean): void {
    this.defibMachineRemoved = removed;
    if (!this.facility) return;
    const defibStim = this.facility.bioStims.find((s) => s.id === 'emergency_defib');
    if (defibStim) {
      defibStim.disabled = removed;
      if (defibStim.root) {
        defibStim.root.visible = !removed;
      }
    }
    if (removed) {
      this.openDoors.add('stim_emergency_defib');
    } else {
      this.openDoors.delete('stim_emergency_defib');
    }
    this.navGrid.setColliders(this.facility.colliders, this.openDoors);
  }

  private isStartingPistolOverclocked(): boolean {
    if (this.startingPistolOverclocked) return true;
    if (this.loadout.some((w) => w.id === 'm9_pistol' && w.overclocked)) return true;
    if (
      this.facility?.overclockStation.storedWeapon?.id === 'm9_pistol' &&
      this.facility.overclockStation.storedWeapon.overclocked
    ) {
      return true;
    }
    return false;
  }

  private tryStartInspectWeapon(): boolean {
    if (
      this.screen !== 'playing' ||
      this.downed ||
      this.diving ||
      this.reloading ||
      this.meleeAnimTimer > 0 ||
      this.grenadeAnimTimer > 0 ||
      this.cookingFrag ||
      !this.loadout[this.activeSlot]
    ) {
      return false;
    }
    this.inspectTimer = this.inspectDuration;
    this.adsOverride = false;
    return true;
  }

  private enterLastStand(explosiveVariant: boolean): void {
    this.downed = true;
    this.downedWithDefib = true;
    this.lastStandActive = true;
    this.lastStandExplosive = explosiveVariant;
    this.lastStandMagSize = explosiveVariant ? 12 : 16;
    this.lastStandMag = this.lastStandMagSize;
    this.lastStandReserve = explosiveVariant ? 24 : 32;
    this.lastStandNextHand = 'right';
    this.lastStandLeftRecoil = 0;
    this.lastStandRightRecoil = 0;
    this.lastStandLeftFlashTimer = 0;
    this.lastStandRightFlashTimer = 0;
    this.downedTimer = 18.0;
    this.reviveProgress = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.inspectTimer = 0;
    this.meleeHitPending = false;
    this.grenadeReleasePending = null;
    this.elDowned.classList.add('visible');
    this.elDownedWeaponTag.textContent = explosiveVariant
      ? 'HYPERION-X DUAL CORES [OVERCLOCKED]'
      : 'PULSE-9 DUAL PISTOLS [EXPLOSIVE]';
    this.elDownedWeaponTag.classList.toggle('explosive', explosiveVariant);
    this.rebuildViewmodel();
    this.sound.playDefibActivate();
  }

  private completeSelfRevive(): void {
    if (!this.downed) return;
    this.downed = false;
    this.downedWithDefib = false;
    this.lastStandActive = false;
    this.lastStandExplosive = false;
    this.lastStandLeftRecoil = 0;
    this.lastStandRightRecoil = 0;
    this.lastStandLeftFlashTimer = 0;
    this.lastStandRightFlashTimer = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.stance = 'standing';
    this.reviveProgress = 0;
    this.reviveRecoveryTimer = 1.6;
    this.health = this.maxHealth;
    this.healthRegenDelay = 1.4;
    this.elDowned.classList.remove('visible');
    this.rebuildViewmodel();
    this.showToast(`EMERGENCY DEFIB REVIVE COMPLETE (${this.soloRevivesLeft} CHARGES LEFT)`);
    this.sound.playReviveComplete();
    // Restore player as primary target after recovery window and cancel zombie wandering
    this.zombieMgr.onPlayerRevived(this.playerX, this.playerZ, this.navGrid);
  }

  private rebuildViewmodel(): void {
    if (this.viewmodelMesh) {
      this.viewmodelPivot.remove(this.viewmodelMesh);
      this.viewmodelMesh = null;
    }
    this.actionCycleTimer = 0;
    this.slideBlowback = 0;
    if (this.downed && this.lastStandActive) {
      this.viewmodelMesh = buildDualPistolMesh(this.lastStandExplosive, true);
      this.viewmodelPivot.add(this.viewmodelMesh);
      this.muzzleFlashMesh.visible = false;
      return;
    }
    const inst = this.loadout[this.activeSlot];
    if (!inst) {
      this.muzzleFlashMesh.visible = false;
      return;
    }
    this.viewmodelMesh = buildWeaponMesh(inst.id, inst.overclocked, true);
    this.viewmodelPivot.add(this.viewmodelMesh);
    const muzzleZById: Record<WeaponId, number> = {
      m9_pistol: -0.24,
      burst_pistol: -0.28,
      breacher_shotgun: -0.65,
      sweeper_shotgun: -0.62,
      tactical_smg: -0.46,
      vanguard_ar15: -0.68,
      phantom_carbine: -0.69,
      sentinel_marksman: -0.86,
      valkyrie_sniper: -0.98,
      vulcan_lmg: -0.79,
      plasma_carbine: -0.52,
      cryo_vortex: -0.55,
      singularity_rift: -0.50,
      vortex_pulse_pistol: -0.43,
    };
    this.muzzleFlashMesh.position.set(0, 0.026, muzzleZById[inst.id] ?? -0.62);
  }

  private rebuildMeleeModel(): void {
    if (this.meleeMesh) {
      this.meleePivot.remove(this.meleeMesh);
    }
    this.meleeMesh = buildMeleeMesh(this.meleeWeaponId);
    this.meleePivot.add(this.meleeMesh);
  }

  private equipMeleeWeapon(id: MeleeWeaponId): void {
    if (!MELEE_WEAPON_DEFS[id]) return;
    this.meleeWeaponId = id;
    this.rebuildMeleeModel();
  }

  private isPathBlockedByWorld(origin: THREE.Vector3, target: THREE.Vector3, solidTargets: THREE.Object3D[]): boolean {
    const dir = new THREE.Vector3().subVectors(target, origin);
    const dist = dir.length();
    if (dist < 0.05) return false;
    dir.divideScalar(dist);
    this.raycaster.set(origin, dir);
    this.raycaster.near = 0.05;
    this.raycaster.far = Math.max(0.06, dist - 0.08);
    const wallHits = this.raycaster.intersectObjects(solidTargets, true);
    return wallHits.length > 0;
  }

  private findMeleeTarget(meleeDef: MeleeWeaponDef): { zombieId: number; hitPoint: THREE.Vector3 } | null {
    this.camera.updateMatrixWorld(true);
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);

    const solidTargets = this.facility.getSolidRaycastTargets();
    const zombieRoots = this.zombieMgr.getRaycastTargets();
    for (let i = 0; i < zombieRoots.length; i++) {
      zombieRoots[i].updateMatrixWorld(true);
    }

    // 1. Check solid world distance directly ahead so melee cannot hit through walls/doors
    this.raycaster.set(this.camera.position, forward);
    this.raycaster.near = 0.05;
    this.raycaster.far = meleeDef.range;
    const wallHits = this.raycaster.intersectObjects(solidTargets, true);
    const maxClearRayDist = wallHits.length > 0 ? wallHits[0].distance : meleeDef.range;

    // Direct center raycast within unobstructed melee range
    this.raycaster.far = maxClearRayDist;
    const hits = this.raycaster.intersectObjects(zombieRoots, true);
    if (hits.length > 0 && hits[0].distance < maxClearRayDist - 0.02) {
      const zId = hits[0].object.userData.zombieId as number | undefined;
      if (zId) {
        return { zombieId: zId, hitPoint: hits[0].point.clone() };
      }
    }

    // 2. Forward cone check with explicit wall line-of-sight verification
    const horizFwd = new THREE.Vector2(forward.x, forward.z);
    if (horizFwd.lengthSq() < 1e-6) return null;
    horizFwd.normalize();
    const cosThreshold = Math.cos(THREE.MathUtils.degToRad(meleeDef.coneAngleDeg));

    let bestId: number | null = null;
    let bestDist = Infinity;
    let bestPoint = new THREE.Vector3();
    const candidatePt = new THREE.Vector3();

    for (const z of this.zombieMgr.zombies) {
      if (z.aiState === 'DEAD') continue;
      const dx = z.root.position.x - this.playerX;
      const dz = z.root.position.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist > meleeDef.range) continue;

      if (dist > 0.05) {
        const dot = (dx * horizFwd.x + dz * horizFwd.y) / dist;
        if (dot < cosThreshold) continue;
      }

      candidatePt.set(
        z.root.position.x,
        z.root.position.y + (z.isCrawler ? 0.35 : z.type === 'ember_hound' ? 0.55 : 1.25),
        z.root.position.z
      );
      if (this.isPathBlockedByWorld(this.camera.position, candidatePt, solidTargets)) {
        continue;
      }

      if (dist < bestDist) {
        bestDist = dist;
        bestId = z.id;
        bestPoint.copy(candidatePt);
      }
    }

    return bestId !== null ? { zombieId: bestId, hitPoint: bestPoint } : null;
  }

  private resolveMeleeHit(): {
    hit: boolean;
    killed: boolean;
    zombieId: number | null;
    damage: number;
    hitsTaken: number;
  } {
    const meleeDef = MELEE_WEAPON_DEFS[this.meleeWeaponId];
    const target = this.findMeleeTarget(meleeDef);
    if (!target) {
      // Check active boss entity within melee range & forward cone
      const boss = this.bossMgr?.getActiveBoss();
      if (boss && this.bossMgr.hasActiveBoss()) {
        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        const bossPt = new THREE.Vector3(boss.x, boss.y + boss.config.collisionHeight * 0.55, boss.z);
        const toBoss = bossPt.clone().sub(this.camera.position);
        const dist = toBoss.length();
        const maxDist = meleeDef.range + boss.config.collisionRadius;
        if (dist <= maxDist && dist > 0.01) {
          const dot = toBoss.normalize().dot(forward);
          const minCos = Math.cos(THREE.MathUtils.degToRad(meleeDef.coneAngleDeg));
          if (dot >= minCos) {
            const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
            const bRes = this.bossMgr.applyDamage({
              rawDamage: meleeDef.baseDamage,
              category: 'melee',
              hitPoint: bossPt,
              instaKillActive: instaKill,
            });
            if (bRes.hit) {
              this.hitmarkerTimer = 0.22;
              this.hitmarkerHead = false;
              this.hitmarkerMelee = true;
              this.recoilPitch = Math.min(0.06, this.recoilPitch + 0.032);
              this.sound.playMeleeHit(bRes.killed);
              this.spawnImpactSparks(bossPt, bRes.resisted ? 0xffe08a : 0xff6b4a, bRes.killed ? 12 : 7);
              this.addPoints(meleeDef.hitPoints);
              return { hit: true, killed: bRes.killed, zombieId: null, damage: bRes.appliedDamage, hitsTaken: 1 };
            }
          }
        }
      }
      return { hit: false, killed: false, zombieId: null, damage: 0, hitsTaken: 0 };
    }

    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
    const res = this.zombieMgr.applyMeleeDamage(
      target.zombieId,
      meleeDef,
      this.round,
      forward,
      this.facility.colliders,
      this.openDoors,
      instaKill
    );

    if (!res.hit) {
      return { hit: false, killed: false, zombieId: null, damage: 0, hitsTaken: 0 };
    }

    this.hitmarkerTimer = 0.22;
    this.hitmarkerHead = false;
    this.hitmarkerMelee = true;
    this.recoilPitch = Math.min(0.06, this.recoilPitch + 0.032);
    if (!res.armorHit) {
      this.sound.playMeleeHit(res.killed);
    }
    this.spawnImpactSparks(
      target.hitPoint,
      res.armorHit ? 0xffe08a : res.killed ? 0xff4433 : 0xd93829,
      res.killed ? 10 : 6
    );
    if (res.armorBrokenNow) {
      this.addPoints(30);
    }

    if (res.killed) {
      this.kills += 1;
      this.meleeKills += 1;
      const killBonus =
        res.enemyType === 'armored_unit' ? 200 : res.enemyType === 'agile_subject' ? 140 : meleeDef.killPoints;
      this.addPoints(killBonus);
      if (res.enemyType === 'ember_hound') {
        this.lastHoundKillPos = res.pos.clone();
        this.spawnImpactSparks(new THREE.Vector3(res.pos.x, 0.55, res.pos.z), 0xff6e1a, 14);
      }
      this.onQuestEnemyEliminated(res.pos);
      this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
    } else {
      this.addPoints(meleeDef.hitPoints);
    }

    return {
      hit: true,
      killed: res.killed,
      zombieId: target.zombieId,
      damage: res.damage,
      hitsTaken: res.hitsTaken,
    };
  }

  private tryMeleeAttack(immediate = false): {
    swung: boolean;
    hit: boolean;
    killed: boolean;
    zombieId: number | null;
    damage: number;
    hitsTaken: number;
  } {
    const noOp = { swung: false, hit: false, killed: false, zombieId: null, damage: 0, hitsTaken: 0 };
    if (
      this.screen !== 'playing' ||
      this.downed ||
      this.diving ||
      this.meleeCooldown > 0 ||
      this.grenadeAnimTimer > 0 ||
      this.cookingFrag
    ) {
      return noOp;
    }

    const meleeDef = MELEE_WEAPON_DEFS[this.meleeWeaponId];

    // Interrupt reload cleanly and pause firing during the knife swing
    if (this.reloading) {
      this.reloading = false;
      this.reloadTimer = 0;
    }
    this.meleeCooldown = meleeDef.cooldown;
    this.meleeAnimDuration = meleeDef.animDuration;
    this.meleeAnimTimer = meleeDef.animDuration;
    this.fireCooldown = Math.max(this.fireCooldown, meleeDef.animDuration * 0.72);
    this.meleePivot.visible = true;

    this.sound.playMeleeSwing();

    if (immediate) {
      this.meleeHitPending = false;
      const res = this.resolveMeleeHit();
      return { swung: true, ...res };
    }

    // Synchronize hit registration with the forward slash apex in updateWeaponsAndVfx
    this.meleeHitPending = true;
    return { swung: true, hit: false, killed: false, zombieId: null, damage: 0, hitsTaken: 0 };
  }

  private switchWeapon(slot: number): void {
    // Prevent weapon switching from interrupting melee, grenade animations/cooking, or Last Stand
    if (this.lastStandActive || this.meleeAnimTimer > 0 || this.grenadeAnimTimer > 0 || this.cookingFrag) return;
    if (slot === this.activeSlot || slot < 0 || slot >= this.loadout.length) return;
    this.activeSlot = slot;
    this.reloading = false;
    this.reloadTimer = 0;
    this.inspectTimer = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.fireCooldown = 0.20;
    this.weaponDrawTimer = this.weaponDrawDuration;
    this.rebuildViewmodel();
  }

  private giveWeapon(weaponId: WeaponId, overclocked = false): void {
    if (weaponId === 'm9_pistol' && overclocked) {
      this.startingPistolOverclocked = true;
    }
    const existingIdx = this.loadout.findIndex((w) => w.id === weaponId);
    if (existingIdx !== -1) {
      const w = this.loadout[existingIdx];
      if (overclocked) w.overclocked = true;
      const stats = this.getStatsFor(w);
      w.mag = stats.magSize;
      w.reserve = stats.reserveMax;
      this.burstRemaining = 0;
      this.burstTimer = 0;
      this.inspectTimer = 0;
      this.switchWeapon(existingIdx);
      this.rebuildViewmodel();
      return;
    }
    const inst = createWeaponInstance(weaponId, overclocked);
    const maxSlots = this.getMaxWeaponSlots();
    if (this.loadout.length < maxSlots) {
      this.loadout.push(inst);
      this.activeSlot = this.loadout.length - 1;
    } else {
      this.loadout[this.activeSlot] = inst;
    }
    this.reloading = false;
    this.reloadTimer = 0;
    this.inspectTimer = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.weaponDrawTimer = this.weaponDrawDuration;
    this.rebuildViewmodel();
  }

  private giveWeaponInstance(inst: WeaponInstance): void {
    if (inst.id === 'm9_pistol' && inst.overclocked) {
      this.startingPistolOverclocked = true;
    }
    const maxSlots = this.getMaxWeaponSlots();
    if (this.loadout.length < maxSlots) {
      this.loadout.push(inst);
      this.activeSlot = this.loadout.length - 1;
    } else {
      this.loadout[this.activeSlot] = inst;
    }
    this.reloading = false;
    this.reloadTimer = 0;
    this.inspectTimer = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.weaponDrawTimer = this.weaponDrawDuration;
    this.rebuildViewmodel();
  }

  private tryStartReload(): void {
    if (this.reloading || this.diving || this.meleeAnimTimer > 0 || this.grenadeAnimTimer > 0 || this.cookingFrag) return;
    this.inspectTimer = 0;
    if (this.downed && this.lastStandActive) {
      if (this.lastStandMag >= this.lastStandMagSize || (!this.devUnlimitedAmmo && this.lastStandReserve <= 0)) return;
      this.reloading = true;
      this.reloadDurationTotal = this.lastStandExplosive ? 1.85 : 1.55;
      this.reloadTimer = this.reloadDurationTotal;
      this.sound.playReloadStart();
      return;
    }
    const inst = this.loadout[this.activeSlot];
    if (!inst) return;
    const stats = this.getStatsFor(inst);
    if (inst.mag >= stats.magSize || (!this.devUnlimitedAmmo && inst.reserve <= 0)) return;
    this.reloading = true;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.reloadDurationTotal = stats.reloadTime * (this.downed ? 1.25 : 1.0);
    this.reloadTimer = this.reloadDurationTotal;
    if (
      stats.def.category === 'plasma' ||
      stats.def.category === 'cryo' ||
      stats.def.category === 'singularity' ||
      stats.def.category === 'vortex_pulse'
    ) {
      this.sound.playPrototypeReload(stats.def.category, inst.overclocked);
    } else {
      this.sound.playReloadStart();
    }
  }

  private getVortexRoundScale(): number {
    // Scales Vortex Pulse Pistol direct & splash damage cleanly across rounds
    // R1: 1.00x | R10: 2.08x | R20: 3.28x | R30: 4.48x
    return 1 + Math.max(0, this.round - 1) * 0.12;
  }

  /**
   * Universal Dual-Wield Firing Handler:
   * - LMB fires the left-hand weapon independently ('left').
   * - RMB fires the right-hand weapon independently ('right').
   * - Each hand has its own firing cooldown, recoil animation, muzzle flash, and muzzle origin.
   */
  private fireDualWieldHand(
    hand: DualHand,
    zeroSpread = false
  ): {
    fired: boolean;
    hits: ShotHitRecord[];
    totalDamage: number;
    pelletCount: number;
    blockedByWall: boolean;
  } {
    const emptyResult = { fired: false, hits: [], totalDamage: 0, pelletCount: 0, blockedByWall: false };
    if (this.reloading || this.diving || this.meleeAnimTimer > 0 || this.grenadeAnimTimer > 0 || this.cookingFrag) {
      return emptyResult;
    }

    const handCd = hand === 'left' ? this.dualLeftCooldown : this.dualRightCooldown;
    if (handCd > 0) return emptyResult;

    const isDownedDual = this.downed && this.lastStandActive;
    const inst = this.loadout[this.activeSlot];
    const upgraded = isDownedDual ? this.lastStandExplosive : Boolean(inst?.overclocked);

    if (isDownedDual) {
      if (this.lastStandMag <= 0 && !this.devUnlimitedAmmo) {
        this.sound.playDryFire();
        if (hand === 'left') this.dualLeftCooldown = 0.24;
        else this.dualRightCooldown = 0.24;
        this.tryStartReload();
        return emptyResult;
      }
      if (!this.devUnlimitedAmmo) {
        this.lastStandMag = Math.max(0, this.lastStandMag - 1);
      } else if (this.lastStandMag <= 0) {
        this.lastStandMag = this.lastStandMagSize;
      }
    } else if (inst) {
      if (inst.mag <= 0 && !this.devUnlimitedAmmo) {
        this.sound.playDryFire();
        if (hand === 'left') this.dualLeftCooldown = 0.24;
        else this.dualRightCooldown = 0.24;
        this.tryStartReload();
        return emptyResult;
      }
      if (!this.devUnlimitedAmmo) {
        inst.mag = Math.max(0, inst.mag - 1);
      }
    } else {
      return emptyResult;
    }

    // Independent per-hand firing cooldowns so players can alternate or fire both hands rapidly
    const perHandCooldown = upgraded ? 0.24 : 0.22;
    if (hand === 'left') {
      this.dualLeftCooldown = perHandCooldown;
      this.lastStandLeftRecoil = upgraded ? 0.13 : 0.10;
      this.lastStandLeftFlashTimer = 0.06;
    } else {
      this.dualRightCooldown = perHandCooldown;
      this.lastStandRightRecoil = upgraded ? 0.13 : 0.10;
      this.lastStandRightFlashTimer = 0.06;
    }

    const primaryColor = upgraded ? 0xff5a1f : 0xffaa2b;
    const secondaryColor = upgraded ? 0xffd24d : 0x38e8ff;
    this.muzzleLight.color.setHex(primaryColor);
    this.muzzleLight.intensity = upgraded ? 10.5 : 8.0;
    this.muzzleFlashTimer = 0.06;
    this.sound.playDualEnergyShot(hand, upgraded);

    this.camera.updateMatrixWorld(true);
    const spread = zeroSpread ? 0 : upgraded ? 0.014 : 0.018;
    let sx = 0;
    let sy = 0;
    if (spread > 0) {
      const r = Math.sqrt(Math.random()) * spread;
      const ang = Math.random() * Math.PI * 2;
      sx = Math.cos(ang) * r;
      sy = Math.sin(ang) * r;
    }
    const dir = new THREE.Vector3(sx, sy, -1).normalize().applyQuaternion(this.camera.quaternion);

    // World muzzle position from the exact firing hand (LeftMuzzle or RightMuzzle)
    const muzzleWorld = this.camera.position.clone().addScaledVector(dir, 0.48);
    if (this.viewmodelMesh) {
      const flashObj = this.viewmodelMesh.getObjectByName(hand === 'left' ? 'LeftMuzzle' : 'RightMuzzle');
      if (flashObj) {
        flashObj.getWorldPosition(muzzleWorld);
      }
    }

    // Fire an individual explosive energy projectile with visible energy trail
    this.spawnDualEnergyOrb(muzzleWorld, dir, upgraded, primaryColor, secondaryColor);

    if (isDownedDual && this.lastStandMag === 0 && this.lastStandReserve > 0 && !this.devUnlimitedAmmo) {
      this.tryStartReload();
    }

    return {
      fired: true,
      hits: [],
      totalDamage: 0,
      pelletCount: 1,
      blockedByWall: false,
    };
  }

  private spawnDualEnergyOrb(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    upgraded: boolean,
    primaryColor: number,
    secondaryColor: number
  ): void {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(upgraded ? 0.125 : 0.095, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff6e0 })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(upgraded ? 0.19 : 0.145, 10, 8),
      new THREE.MeshBasicMaterial({ color: primaryColor, transparent: true, opacity: 0.78 })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(upgraded ? 0.23 : 0.18, 0.020, 8, 14),
      new THREE.MeshBasicMaterial({ color: secondaryColor, transparent: true, opacity: 0.92 })
    );
    g.add(core, halo, ring);
    g.position.copy(origin);
    this.scene.add(g);

    const light = new THREE.PointLight(primaryColor, upgraded ? 10.0 : 7.5, 9.5, 1.5);
    light.position.copy(origin);
    this.scene.add(light);

    const speed = upgraded ? 34.0 : 29.0;
    const roundScale = 1 + Math.max(0, this.round - 1) * 0.11;
    const directDamage = Math.round(
      (upgraded ? this.prototypeTuning.dualEnergyOverclockDirectDamage : this.prototypeTuning.dualEnergyDirectDamage) *
        roundScale
    );
    const splashDamage = Math.round(
      (upgraded ? this.prototypeTuning.dualEnergyOverclockSplashDamage : this.prototypeTuning.dualEnergySplashDamage) *
        roundScale
    );
    const splashRadius = upgraded
      ? this.prototypeTuning.dualEnergyOverclockSplashRadius
      : this.prototypeTuning.dualEnergySplashRadius;
    const selfDamageMax = Math.round(this.prototypeTuning.dualEnergySelfDamageMax * (upgraded ? 1.25 : 1.0));

    this.prototypeProjectiles.push({
      kind: 'vortex_pulse_orb',
      mesh: g,
      light,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      life: 2.4,
      directDamage,
      splashDamage,
      splashRadius,
      selfDamageMax,
      overclocked: upgraded,
      trailTimer: 0,
      isDualEnergy: true,
      primaryColor,
      secondaryColor,
    });
  }

  private fireCurrentWeapon(
    zeroSpread = false,
    isBurstFollowup = false
  ): {
    fired: boolean;
    hits: ShotHitRecord[];
    totalDamage: number;
    pelletCount: number;
    blockedByWall: boolean;
  } {
    if (this.isDualWieldActive()) {
      const hand = this.lastStandNextHand;
      this.lastStandNextHand = hand === 'right' ? 'left' : 'right';
      return this.fireDualWieldHand(hand, zeroSpread);
    }
    const emptyResult = { fired: false, hits: [], totalDamage: 0, pelletCount: 0, blockedByWall: false };
    // Strictly prevent shooting while reloading, mid-dive, meleeing, cooking/throwing a grenade, or unarmed
    if (
      this.reloading ||
      this.diving ||
      (!isBurstFollowup && this.fireCooldown > 0) ||
      this.meleeAnimTimer > 0 ||
      this.grenadeAnimTimer > 0 ||
      this.cookingFrag
    ) {
      return emptyResult;
    }
    this.inspectTimer = 0;
    const inst = this.loadout[this.activeSlot];
    if (!inst) return emptyResult;
    const stats = this.getStatsFor(inst);

    if (inst.mag <= 0 && !this.devUnlimitedAmmo) {
      this.burstRemaining = 0;
      this.burstTimer = 0;
      this.sound.playDryFire();
      this.fireCooldown = 0.25;
      this.tryStartReload();
      return emptyResult;
    }

    if (!this.devUnlimitedAmmo) {
      inst.mag = Math.max(0, inst.mag - 1);
    } else if (inst.mag <= 0) {
      inst.mag = stats.magSize;
    }

    // Schedule follow-up shots for burst-fire weapons (e.g., Kestrel-3 Burst Pistol)
    if (!isBurstFollowup && stats.fireMode === 'burst' && stats.burstCount > 1 && inst.mag > 0) {
      this.burstRemaining = Math.min(stats.burstCount - 1, inst.mag);
      this.burstTimer = stats.burstDelay;
      this.fireCooldown = Math.max(60 / stats.rpm, stats.burstDelay * stats.burstCount + 0.14);
    } else if (!isBurstFollowup) {
      this.fireCooldown = 60 / stats.rpm;
    }

    this.recoilOffset = Math.min(0.16, this.recoilOffset + stats.def.recoilKick);
    this.recoilPitch = Math.min(0.09, this.recoilPitch + stats.def.recoilKick * 0.45);
    this.recoilRoll = (Math.random() - 0.5) * 2 * Math.min(0.042, stats.def.recoilKick * 0.52);
    this.slideBlowback = 1.0;
    if (inst.id === 'breacher_shotgun') {
      this.actionCycleDuration = 0.42;
      this.actionCycleTimer = 0.42;
    } else if (inst.id === 'valkyrie_sniper') {
      this.actionCycleDuration = 0.68;
      this.actionCycleTimer = 0.68;
    }
    const mfCfg = this.vfxMgr
      ? this.vfxMgr.configureMuzzleFlash(
          { group: this.muzzleFlashMesh, ...this.muzzleFlashMats },
          stats.def.category,
          stats.tracerColor,
          inst.overclocked,
          this.adsBlend > 0.55
        )
      : { lightIntensity: 7.5, duration: 0.055 };
    this.muzzleFlashTimer = mfCfg.duration;
    this.muzzleFlashMaxTimer = mfCfg.duration;
    this.muzzleLight.color.setHex(stats.tracerColor);
    this.muzzleLightPeak = mfCfg.lightIntensity;
    this.muzzleLight.intensity = mfCfg.lightIntensity;

    this.sound.playGunshot(stats.def, inst.overclocked);

    this.camera.updateMatrixWorld(true);
    const stanceSpreadMult = this.downed
      ? 1.35
      : this.stance === 'prone'
      ? 0.65
      : this.stance === 'crouching'
      ? 0.82
      : 1.0;
    const spread = zeroSpread
      ? 0
      : THREE.MathUtils.lerp(stats.spreadHip, stats.spreadAds, this.adsBlend) * stanceSpreadMult;

    const solidTargets = this.facility.getSolidRaycastTargets();
    const zombieHitboxes = this.zombieMgr.getRaycastTargets();

    const muzzleWorld = new THREE.Vector3();
    this.muzzleFlashMesh.getWorldPosition(muzzleWorld);

    if (this.vfxMgr) {
      const fwdDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      const rightDir = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
      const upDir = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
      this.vfxMgr.spawnMuzzleSmoke(muzzleWorld, fwdDir, stats.def.category);
      const ejectOrigin = muzzleWorld
        .clone()
        .addScaledVector(fwdDir, -0.26)
        .addScaledVector(rightDir, 0.06)
        .addScaledVector(upDir, 0.01);
      this.vfxMgr.ejectShellCasing(ejectOrigin, rightDir, upDir, fwdDir, stats.def.category);
    }

    // Experimental Prototype bespoke projectile mechanics (Cryo-Vortex, Singularity Rift & Vortex Pulse Pistol)
    const protoCfg = getPrototypeConfig(inst.id);
    if (
      protoCfg &&
      (protoCfg.mechanic === 'cryo_orb' ||
        protoCfg.mechanic === 'singularity_orb' ||
        protoCfg.mechanic === 'vortex_pulse_orb')
    ) {
      const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      // Converge projectile direction from muzzleWorld onto the exact crosshair target point
      this.raycaster.set(this.camera.position, camDir);
      this.raycaster.near = 0.25;
      this.raycaster.far = 65;
      const aimWall = this.raycaster.intersectObjects(solidTargets, true);
      const aimZ = this.raycaster.intersectObjects(zombieHitboxes, false);
      let aimDist = 45;
      if (aimWall.length > 0 && aimWall[0].distance < aimDist) aimDist = aimWall[0].distance;
      if (aimZ.length > 0 && aimZ[0].distance < aimDist) aimDist = aimZ[0].distance;
      const targetPoint = this.camera.position.clone().addScaledVector(camDir, Math.max(1.2, aimDist));
      const aimDir = targetPoint.sub(muzzleWorld).normalize();

      if (protoCfg.mechanic === 'cryo_orb') {
        this.spawnCryoOrb(muzzleWorld, aimDir, stats.damage, inst.overclocked);
      } else if (protoCfg.mechanic === 'singularity_orb') {
        this.spawnSingularityOrb(muzzleWorld, aimDir, stats.damage, inst.overclocked);
      } else {
        this.spawnVortexPulseOrb(muzzleWorld, aimDir, stats.damage, inst.overclocked);
      }
      if (inst.mag === 0 && inst.reserve > 0 && !this.devUnlimitedAmmo) {
        this.burstRemaining = 0;
        this.burstTimer = 0;
        this.tryStartReload();
      }
      return { fired: true, hits: [], totalDamage: 0, pelletCount: 1, blockedByWall: false };
    }

    let anyHit = false;
    let anyHeadshot = false;
    let anyHeadshotKill = false;
    let blockedByWall = false;
    let totalDamage = 0;
    let explosiveImpactPt: THREE.Vector3 | null = null;
    const damagedZombieIds = new Set<number>();
    const shotHits: ShotHitRecord[] = [];

    const maxRange = 85;
    const pelletCount = stats.pellets;
    const isIncendiary = stats.specialEffect === 'incendiary';
    const staggerOverride = stats.specialEffect === 'high_caliber_stagger' ? 0.42 : undefined;

    for (let p = 0; p < pelletCount; p++) {
      let sx = 0;
      let sy = 0;
      if (spread > 0) {
        if (pelletCount > 1 && p === 0) {
          // Center-core pellet for crisp buckshot pattern feel when aimed accurately
          const r = Math.random() * spread * 0.28;
          const ang = Math.random() * Math.PI * 2;
          sx = Math.cos(ang) * r;
          sy = Math.sin(ang) * r;
        } else {
          // Uniform circular cone spread
          const r = Math.sqrt(Math.random()) * spread;
          const ang = Math.random() * Math.PI * 2;
          sx = Math.cos(ang) * r;
          sy = Math.sin(ang) * r;
        }
      }

      const dir = new THREE.Vector3(sx, sy, -1).normalize();
      dir.applyQuaternion(this.camera.quaternion);

      // 1. Raycast solid environment first so bullets/pellets stop at walls, doors, floors, ceilings, and props
      this.raycaster.set(this.camera.position, dir);
      this.raycaster.near = 0.05;
      this.raycaster.far = maxRange;
      const wallHits = this.raycaster.intersectObjects(solidTargets, true);
      const wallDist = wallHits.length > 0 ? wallHits[0].distance : maxRange;
      const wallPt =
        wallHits.length > 0
          ? wallHits[0].point.clone()
          : this.camera.position.clone().addScaledVector(dir, 36);
      if (wallHits.length > 0) blockedByWall = true;

      // 2. Raycast dedicated zombie Head & Body hitboxes strictly in front of the blocking wall.
      // Because intersectObjects returns results sorted by ascending distance, the FIRST hitbox
      // intersected per zombie strictly determines whether this bullet/pellet is a headshot or body shot.
      this.raycaster.far = wallDist;
      const rawZombieHits = this.raycaster.intersectObjects(zombieHitboxes, false);

      const orderedZombies: Array<{ zombieId: number; isHead: boolean; isWeakPoint: boolean; point: THREE.Vector3; distance: number }> = [];
      const seenZombieIds = new Set<number>();

      for (let h = 0; h < rawZombieHits.length; h++) {
        const hit = rawZombieHits[h];
        if (hit.distance >= wallDist - 0.01) break;
        const zId = hit.object.userData.zombieId as number | undefined;
        if (!zId || seenZombieIds.has(zId)) continue;
        seenZombieIds.add(zId);
        orderedZombies.push({
          zombieId: zId,
          isHead: Boolean(hit.object.userData.isHead),
          isWeakPoint: Boolean(hit.object.userData.isWeakPoint),
          point: hit.point.clone(),
          distance: hit.distance,
        });
      }

      // 3. Apply independent penetrating damage with distance falloff & penetration falloff
      const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
      let penIndex = 0;
      let lastHitPoint: THREE.Vector3 | null = null;

      for (let k = 0; k < orderedZombies.length && penIndex < stats.maxPenetration; k++) {
        const entry = orderedZombies[k];
        const rangeFalloff = computeRangeFalloff(
          entry.distance,
          stats.effectiveRange,
          stats.maxFalloffRange,
          stats.minDamageMult
        );
        const penFalloff = Math.pow(stats.penetrationFalloff, penIndex);
        if (penIndex > 0 && penFalloff < 0.12) break;
        const baseDmg = entry.isHead ? stats.damage * stats.headshotMult : stats.damage;
        const thermalMult = isIncendiary ? 1.18 : 1.0;
        const rawDmg = baseDmg * rangeFalloff * penFalloff * thermalMult;
        if (penIndex > 0 && rawDmg < 2) break;
        const dmg = Math.max(1, Math.round(rawDmg));

        const res = this.zombieMgr.applyDamage(
          entry.zombieId,
          dmg,
          entry.isHead,
          staggerOverride,
          instaKill,
          entry.isWeakPoint
        );
        if (res.hit) {
          anyHit = true;
          totalDamage += res.appliedDamage;
          if (res.weakPointHit) anyHeadshot = true;
          if (!damagedZombieIds.has(entry.zombieId)) {
            damagedZombieIds.add(entry.zombieId);
            this.addPoints(10);
          }

          if (res.armorHit) {
            // Metallic ricochet sparks on intact containment armor
            this.vfxMgr?.spawnSurfaceImpact(entry.point, null, 'armor', 0xffe08a);
          } else if (res.weakPointHit && !entry.isHead) {
            // Glowing chest-core weak point critical sparks
            this.vfxMgr?.spawnSurfaceImpact(entry.point, null, 'weakpoint', 0x44f4ff);
          } else if (res.enemyType === 'ember_hound') {
            this.vfxMgr?.spawnSurfaceImpact(entry.point, null, 'ember', 0xff7824);
          } else {
            this.vfxMgr?.spawnSurfaceImpact(entry.point, null, 'flesh', entry.isHead ? 0xff4433 : 0xb8241c);
          }
          if (res.armorBrokenNow) {
            this.addPoints(30);
          }
          if (isIncendiary) {
            this.spawnImpactSparks(entry.point, 0xff9d2e, 4);
          }

          if (res.killed) {
            this.kills += 1;
            if (entry.isHead) {
              this.headshots += 1;
              anyHeadshotKill = true;
            }
            const killPts =
              res.enemyType === 'armored_unit'
                ? res.weakPointHit
                  ? 200
                  : 150
                : res.enemyType === 'agile_subject'
                ? entry.isHead
                  ? 130
                  : 100
                : entry.isHead
                ? 100
                : 60;
            this.addPoints(killPts);
            if (res.enemyType === 'ember_hound') {
              this.lastHoundKillPos = res.pos.clone();
              this.spawnImpactSparks(new THREE.Vector3(res.pos.x, 0.55, res.pos.z), 0xff6e1a, 14);
            }
            if (res.wasChilled) {
              this.triggerCryoShatter(res.pos.x, res.pos.z, 3.2, 340, false);
            }
            this.onQuestEnemyEliminated(res.pos);
            this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
          }

          shotHits.push({
            zombieId: entry.zombieId,
            damage: res.appliedDamage,
            headshot: entry.isHead,
            killed: res.killed,
            penetrationIndex: penIndex,
            pelletIndex: p,
            distance: Number(entry.distance.toFixed(2)),
          });

          // Overclock special effect: ARC-PLASMA OMEGA chain lightning to nearby zombies
          if (stats.specialEffect === 'arc_chain' && penIndex === 0) {
            const chainTargets = this.zombieMgr.findNearbyLivingZombies(
              damagedZombieIds,
              res.pos.x,
              res.pos.z,
              3.8,
              2
            );
            const chainDmg = Math.max(1, Math.round(dmg * 0.45));
            for (const ct of chainTargets) {
              const cRes = this.zombieMgr.applyDamage(ct.id, chainDmg, false, 0.30, instaKill);
              if (cRes.hit) {
                totalDamage += chainDmg;
                damagedZombieIds.add(ct.id);
                this.addPoints(10);
                const cPt = new THREE.Vector3(
                  ct.root.position.x,
                  ct.isCrawler ? 0.35 : ct.type === 'ember_hound' ? 0.55 : 1.15,
                  ct.root.position.z
                );
                this.spawnTracer(entry.point, cPt, 0xb85cff);
                this.spawnImpactSparks(cPt, 0x38f2ff, 5);
                if (cRes.killed) {
                  this.kills += 1;
                  this.addPoints(60);
                  if (cRes.enemyType === 'ember_hound') {
                    this.lastHoundKillPos = cRes.pos.clone();
                    this.spawnImpactSparks(new THREE.Vector3(cRes.pos.x, 0.55, cRes.pos.z), 0xff6e1a, 14);
                  }
                  this.maybeDropPowerUpFromKill(cRes.canDrop, cRes.dropPos);
                }
                shotHits.push({
                  zombieId: ct.id,
                  damage: chainDmg,
                  headshot: false,
                  killed: cRes.killed,
                  penetrationIndex: penIndex + 1,
                  pelletIndex: p,
                  distance: Number(entry.distance.toFixed(2)),
                });
              }
            }
          }

          if (!explosiveImpactPt && stats.specialEffect === 'explosive_rounds') {
            explosiveImpactPt = entry.point.clone();
          }

          lastHitPoint = entry.point;
          penIndex += 1;
        }
      }

      // 3b. Raycast active Boss Entity hitboxes (strictly in front of blocking walls)
      const bossTargets = this.bossMgr ? this.bossMgr.getRaycastTargets() : [];
      if (bossTargets.length > 0 && penIndex < stats.maxPenetration) {
        this.raycaster.far = wallDist;
        const bossHits = this.raycaster.intersectObjects(bossTargets, false);
        if (bossHits.length > 0) {
          // Prefer weak-spot hitbox if intersected near the front hit surface
          let chosenHit = bossHits[0];
          for (let bh = 0; bh < bossHits.length; bh++) {
            if (bossHits[bh].object.userData.bossWeakSpotId && bossHits[bh].distance <= bossHits[0].distance + 0.45) {
              chosenHit = bossHits[bh];
              break;
            }
          }
          if (chosenHit.distance < wallDist - 0.01) {
            const weakSpotId = (chosenHit.object.userData.bossWeakSpotId as string | null) ?? null;
            const rangeFalloff = computeRangeFalloff(
              chosenHit.distance,
              stats.effectiveRange,
              stats.maxFalloffRange,
              stats.minDamageMult
            );
            const penFalloff = Math.pow(stats.penetrationFalloff, penIndex);
            const thermalMult = isIncendiary ? 1.18 : 1.0;
            const rawDmg = stats.damage * rangeFalloff * penFalloff * thermalMult;
            const bRes = this.bossMgr.applyDamage({
              rawDamage: Math.max(1, Math.round(rawDmg)),
              category: WEAPON_DEFS[inst.id].category as BossDamageCategory,
              weakSpotId,
              hitPoint: chosenHit.point,
              overclocked: inst.overclocked,
              instaKillActive: instaKill,
            });
            if (bRes.hit) {
              anyHit = true;
              totalDamage += bRes.appliedDamage;
              if (bRes.weakSpotHit) anyHeadshot = true;
              if (bRes.killed && bRes.weakSpotHit) anyHeadshotKill = true;
              if (p === 0) this.addPoints(10);
              this.spawnImpactSparks(
                chosenHit.point,
                bRes.weakSpotHit ? 0x38f2ff : bRes.resisted ? 0xffe08a : 0xff5a36,
                bRes.weakSpotHit ? 9 : 5
              );
              if (!explosiveImpactPt && stats.specialEffect === 'explosive_rounds') {
                explosiveImpactPt = chosenHit.point.clone();
              }
              lastHitPoint = chosenHit.point.clone();
              penIndex += 1;
              shotHits.push({
                zombieId: -1,
                damage: bRes.appliedDamage,
                headshot: bRes.weakSpotHit,
                killed: bRes.killed,
                penetrationIndex: penIndex - 1,
                pelletIndex: p,
                distance: Number(chosenHit.distance.toFixed(2)),
              });
            }
          }
        }
      }

      if (!explosiveImpactPt && stats.specialEffect === 'explosive_rounds' && wallHits.length > 0) {
        explosiveImpactPt = wallPt.clone();
      }

      // Tracer terminates at the final zombie if max penetration was exhausted, otherwise at wall impact
      const endPt = penIndex >= stats.maxPenetration && lastHitPoint ? lastHitPoint : wallPt;
      if (wallHits.length > 0 && (penIndex === 0 || penIndex < stats.maxPenetration)) {
        if (this.vfxMgr && (pelletCount === 1 || p % 2 === 0)) {
          const hitObj = wallHits[0].object;
          const surf = this.vfxMgr.classifyWorldSurface(hitObj);
          const norm = wallHits[0].face ? wallHits[0].face.normal : null;
          this.vfxMgr.spawnSurfaceImpact(wallPt, norm, surf, stats.tracerColor);
        } else {
          this.spawnImpactSparks(wallPt, stats.tracerColor, 1);
        }
      }

      this.spawnTracer(muzzleWorld, endPt, stats.tracerColor);
    }

    // Overclock special effect: M9-X HYPERION micro-explosive ordnance blast
    if (stats.specialEffect === 'explosive_rounds' && explosiveImpactPt) {
      this.detonateExplosionAt(
        explosiveImpactPt.x,
        explosiveImpactPt.z,
        2.6,
        stats.damage,
        undefined,
        stats.tracerColor
      );
    }

    if (anyHit) {
      this.hitmarkerTimer = anyHeadshotKill ? 0.22 : anyHeadshot ? 0.17 : 0.14;
      this.hitmarkerHead = anyHeadshot;
      this.hitmarkerHeadKill = anyHeadshotKill;
      this.hitmarkerMelee = false;
      this.sound.playHitmarker(anyHeadshot, anyHeadshotKill);
    }

    if (inst.mag === 0 && inst.reserve > 0 && !this.devUnlimitedAmmo) {
      this.burstRemaining = 0;
      this.burstTimer = 0;
      this.tryStartReload();
    }

    let hsCount = 0;
    let maxPen = 0;
    for (let i = 0; i < shotHits.length; i++) {
      if (shotHits[i].headshot) hsCount++;
      if (shotHits[i].penetrationIndex + 1 > maxPen) maxPen = shotHits[i].penetrationIndex + 1;
    }
    this.lastShotTelemetry = {
      weaponId: inst.id,
      overclocked: inst.overclocked,
      hitCount: shotHits.length,
      headshotCount: hsCount,
      maxPenetrationDepth: maxPen,
      totalDamage,
      blockedByWall,
      timestamp: this.timeSurvived,
    };

    return { fired: true, hits: shotHits, totalDamage, pelletCount, blockedByWall };
  }

  /**
   * Executes the bespoke Special Attack ([Q]) for whichever Experimental Prototype is equipped:
   * - Cryo-Vortex Projector / ABSOLUTE ZERO CORE: Radial Cryo-Burst Freeze Nova
   * - Prototype Plasma Carbine / ARC-PLASMA OMEGA: Piercing Overcharged Plasma Lance (+ Chain Arcs)
   * - Singularity Rift Launcher / EVENT HORIZON MK-II: Forced Super-Collapse of active rifts or Defensive Gravity Pulse
   */
  private triggerPrototypeSpecialAttack(): boolean {
    if (
      this.screen !== 'playing' ||
      this.downed ||
      this.diving ||
      this.reloading ||
      this.specialAttackCooldown > 0 ||
      this.meleeAnimTimer > 0 ||
      this.grenadeAnimTimer > 0 ||
      this.cookingFrag
    ) {
      return false;
    }
    const inst = this.loadout[this.activeSlot];
    if (!inst || !isPrototypeWeapon(inst.id)) return false;

    const stats = this.getStatsFor(inst);
    const oc = inst.overclocked;

    // 1. CRYO-VORTEX PROJECTOR: Cryo-Burst AoE Wave (freezes surrounding zombies solid)
    if (inst.id === 'cryo_vortex') {
      const ammoCost = Math.min(inst.mag, 2);
      if (!this.devUnlimitedAmmo && ammoCost <= 0) {
        this.sound.playDryFire();
        this.tryStartReload();
        return false;
      }
      if (!this.devUnlimitedAmmo) inst.mag -= ammoCost;
      this.specialAttackCooldown = oc ? 2.2 : 3.2;
      this.specialAttackAnimTimer = 0.45;
      this.recoilOffset = 0.12;
      this.recoilPitch = 0.05;
      this.sound.playCryoBurst(oc);

      const radius = oc ? 8.5 : 6.2;
      const freezeDur = this.prototypeTuning.cryoFreezeDuration * (oc ? 1.45 : 1.0);
      const dmg = Math.round(stats.damage * (oc ? 1.15 : 0.85));
      const color = oc ? 0xd8feff : 0x6beeff;

      this.spawnShockwaveRing(this.playerX, this.playerZ, radius, color);
      this.spawnImpactSparks(new THREE.Vector3(this.playerX, 1.0, this.playerZ), color, 22);
      this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.22);
      this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 0.06);

      const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
      const rSq = radius * radius;
      const shatters: Array<{ x: number; z: number }> = [];
      let hitAny = false;

      for (let i = 0; i < this.zombieMgr.zombies.length; i++) {
        const z = this.zombieMgr.zombies[i];
        if (z.aiState === 'DEAD') continue;
        const dx = z.root.position.x - this.playerX;
        const dz = z.root.position.z - this.playerZ;
        if (dx * dx + dz * dz > rSq) continue;
        const wasChilled = z.chillTimer > 0;
        const res = this.zombieMgr.applyDamage(z.id, dmg, false, 0.45, instaKill);
        if (res.hit) {
          hitAny = true;
          this.addPoints(10);
          if (res.killed) {
            this.kills += 1;
            this.addPoints(60);
            if (res.enemyType === 'ember_hound') this.lastHoundKillPos = res.pos.clone();
            this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
            if (wasChilled || oc) shatters.push({ x: res.pos.x, z: res.pos.z });
          } else {
            this.zombieMgr.applyChill(z.id, freezeDur, oc ? 0.96 : 0.92, true);
          }
        }
      }
      for (const sh of shatters) {
        this.triggerCryoShatter(sh.x, sh.z, oc ? 4.4 : 3.2, oc ? 920 : 420, oc);
      }
      const bCryoQ = this.bossMgr?.applyExplosiveDamage(this.playerX, this.playerZ, radius, dmg, 'cryo', instaKill);
      if (bCryoQ?.hit) {
        hitAny = true;
        this.addPoints(10);
        this.bossMgr.applyChill(freezeDur, oc ? 0.85 : 0.78);
      }
      if (hitAny) {
        this.hitmarkerTimer = 0.20;
        this.hitmarkerHead = false;
        this.hitmarkerHeadKill = false;
        this.hitmarkerMelee = false;
        this.sound.playHitmarker(false, false);
      }
      this.showToast(oc ? 'ABSOLUTE ZERO CRYO-NOVA!' : 'CRYO-BURST WAVE DEPLOYED');
      if (inst.mag === 0 && inst.reserve > 0 && !this.devUnlimitedAmmo) this.tryStartReload();
      return true;
    }

    // 2. PROTOTYPE PLASMA CARBINE: Overcharged Piercing Plasma Lance
    if (inst.id === 'plasma_carbine') {
      const ammoCost = Math.min(inst.mag, 4);
      if (!this.devUnlimitedAmmo && ammoCost <= 0) {
        this.sound.playDryFire();
        this.tryStartReload();
        return false;
      }
      if (!this.devUnlimitedAmmo) inst.mag -= ammoCost;
      this.specialAttackCooldown = oc ? 2.0 : 2.8;
      this.specialAttackAnimTimer = 0.42;
      this.recoilOffset = 0.14;
      this.recoilPitch = 0.065;
      const mfBeam = this.vfxMgr
        ? this.vfxMgr.configureMuzzleFlash(
            { group: this.muzzleFlashMesh, ...this.muzzleFlashMats },
            'plasma',
            oc ? 0xd980ff : 0x38f2ff,
            oc,
            this.adsBlend > 0.55
          )
        : { lightIntensity: 13.0, duration: 0.09 };
      this.muzzleFlashTimer = Math.max(0.085, mfBeam.duration);
      this.muzzleFlashMaxTimer = this.muzzleFlashTimer;
      this.muzzleLight.color.setHex(oc ? 0xd980ff : 0x38f2ff);
      this.muzzleLightPeak = Math.max(12.0, mfBeam.lightIntensity);
      this.muzzleLight.intensity = this.muzzleLightPeak;
      this.sound.playPlasmaOvercharge(oc);

      this.camera.updateMatrixWorld(true);
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      const muzzleWorld = new THREE.Vector3();
      this.muzzleFlashMesh.getWorldPosition(muzzleWorld);
      const solidTargets = this.facility.getSolidRaycastTargets();
      const zombieHitboxes = this.zombieMgr.getRaycastTargets();

      this.raycaster.set(this.camera.position, dir);
      this.raycaster.near = 0.05;
      this.raycaster.far = 75;
      const wallHits = this.raycaster.intersectObjects(solidTargets, true);
      const wallDist = wallHits.length > 0 ? wallHits[0].distance : 75;
      const endPt = wallHits.length > 0 ? wallHits[0].point.clone() : this.camera.position.clone().addScaledVector(dir, 45);

      this.raycaster.far = wallDist;
      const rawHits = this.raycaster.intersectObjects(zombieHitboxes, false);
      const seen = new Set<number>();
      const beamDmg = Math.round(stats.damage * (oc ? 2.85 : 2.5));
      const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
      let hitsCount = 0;
      let hsCount = 0;
      let totalDmg = 0;

      for (let i = 0; i < rawHits.length && seen.size < (oc ? 12 : 8); i++) {
        const hit = rawHits[i];
        const zId = hit.object.userData.zombieId as number | undefined;
        if (!zId || seen.has(zId)) continue;
        seen.add(zId);
        const isHead = Boolean(hit.object.userData.isHead);
        const dmg = Math.round(beamDmg * (isHead ? 1.5 : 1.0));
        const res = this.zombieMgr.applyDamage(zId, dmg, isHead, 0.48, instaKill);
        if (res.hit) {
          hitsCount++;
          if (isHead) hsCount++;
          totalDmg += dmg;
          this.addPoints(10);
          this.spawnImpactSparks(hit.point, oc ? 0xd980ff : 0x38f2ff, 8);
          if (res.killed) {
            this.kills += 1;
            if (isHead) this.headshots += 1;
            this.addPoints(isHead ? 100 : 60);
            if (res.enemyType === 'ember_hound') this.lastHoundKillPos = res.pos.clone();
            this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
          }
          // Overclocked ARC-PLASMA OMEGA chains to up to 4 nearby zombies
          if (oc) {
            const chains = this.zombieMgr.findNearbyLivingZombies(seen, res.pos.x, res.pos.z, 5.0, 4);
            const cDmg = Math.round(dmg * 0.55);
            for (const ct of chains) {
              seen.add(ct.id);
              const cRes = this.zombieMgr.applyDamage(ct.id, cDmg, false, 0.35, instaKill);
              if (cRes.hit) {
                hitsCount++;
                totalDmg += cDmg;
                this.addPoints(10);
                const cPt = new THREE.Vector3(ct.root.position.x, ct.isCrawler ? 0.35 : 1.15, ct.root.position.z);
                this.spawnTracer(hit.point, cPt, 0xd980ff);
                this.spawnImpactSparks(cPt, 0x38f2ff, 6);
                if (cRes.killed) {
                  this.kills += 1;
                  this.addPoints(60);
                  this.maybeDropPowerUpFromKill(cRes.canDrop, cRes.dropPos);
                }
              }
            }
          }
        }
      }

      // Check active Boss Entity in Plasma Lance beam
      const bossLanceTargets = this.bossMgr ? this.bossMgr.getRaycastTargets() : [];
      if (bossLanceTargets.length > 0) {
        this.raycaster.far = wallDist;
        const bHits = this.raycaster.intersectObjects(bossLanceTargets, false);
        if (bHits.length > 0) {
          const chosen = bHits.find((h) => h.object.userData.bossWeakSpotId && h.distance <= bHits[0].distance + 0.45) ?? bHits[0];
          const bRes = this.bossMgr.applyDamage({
            rawDamage: beamDmg,
            category: 'plasma',
            weakSpotId: (chosen.object.userData.bossWeakSpotId as string | null) ?? null,
            hitPoint: chosen.point,
            overclocked: oc,
            instaKillActive: instaKill,
          });
          if (bRes.hit) {
            hitsCount++;
            if (bRes.weakSpotHit) hsCount++;
            totalDmg += bRes.appliedDamage;
            this.addPoints(10);
            this.spawnImpactSparks(chosen.point, oc ? 0xd980ff : 0x38f2ff, 10);
          }
        }
      }

      // Triple parallel plasma lance beams for unmistakable visual punch
      const beamCol = oc ? 0xd980ff : 0x38f2ff;
      this.spawnTracer(muzzleWorld, endPt, beamCol);
      this.spawnTracer(muzzleWorld.clone().add(new THREE.Vector3(0, 0.03, 0)), endPt, 0xffffff);
      this.spawnTracer(muzzleWorld.clone().add(new THREE.Vector3(0, -0.03, 0)), endPt, beamCol);
      this.spawnImpactSparks(endPt, beamCol, 12);

      if (hitsCount > 0) {
        this.hitmarkerTimer = 0.22;
        this.hitmarkerHead = hsCount > 0;
        this.hitmarkerHeadKill = false;
        this.hitmarkerMelee = false;
        this.sound.playHitmarker(hsCount > 0, false);
      }
      this.lastShotTelemetry = {
        weaponId: inst.id,
        overclocked: oc,
        hitCount: hitsCount,
        headshotCount: hsCount,
        maxPenetrationDepth: hitsCount,
        totalDamage: totalDmg,
        blockedByWall: wallHits.length > 0,
        timestamp: this.timeSurvived,
      };
      this.showToast(oc ? 'ARC-PLASMA OMEGA OVERCHARGE LANCE!' : 'PLASMA OVERCHARGE BEAM');
      if (inst.mag === 0 && inst.reserve > 0 && !this.devUnlimitedAmmo) this.tryStartReload();
      return true;
    }

    // 3. SINGULARITY RIFT LAUNCHER: Forced Super-Collapse of active rifts OR Defensive Gravity Pulse
    if (inst.id === 'singularity_rift') {
      this.specialAttackCooldown = oc ? 2.5 : 3.5;
      this.specialAttackAnimTimer = 0.50;
      this.recoilOffset = 0.13;
      this.recoilPitch = 0.06;
      this.sound.playSingularitySpecial(oc);

      const activeRifts = this.prototypeProjectiles.filter(
        (p): p is SingularityOrbProjectile => p.kind === 'singularity_orb'
      );
      if (activeRifts.length > 0) {
        for (let i = this.prototypeProjectiles.length - 1; i >= 0; i--) {
          const p = this.prototypeProjectiles[i];
          if (p.kind === 'singularity_orb') {
            p.implodeDamage = Math.round(p.implodeDamage * 1.35);
            this.implodeSingularityOrb(p);
            this.scene.remove(p.mesh);
            this.scene.remove(p.light);
            this.prototypeProjectiles.splice(i, 1);
          }
        }
        this.showToast(oc ? 'EVENT HORIZON SUPER-COLLAPSE!' : 'SINGULARITY FORCED COLLAPSE!');
        return true;
      }

      // Defensive gravitational pulse ahead of player
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      fwd.y = 0;
      if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
      fwd.normalize();
      const pulseX = this.playerX + fwd.x * 4.5;
      const pulseZ = this.playerZ + fwd.z * 4.5;
      const rad = oc ? 7.5 : 5.5;
      this.spawnShockwaveRing(pulseX, pulseZ, rad, oc ? 0xff5ce6 : 0xc05cff);
      this.spawnImpactSparks(new THREE.Vector3(pulseX, 0.9, pulseZ), oc ? 0xffd84d : 0xc05cff, 18);
      this.zombieMgr.pullZombiesToward(pulseX, pulseZ, rad, 14.0, 0.25, this.facility.colliders, this.openDoors);
      const dmg = Math.round(stats.damage * 0.45);
      const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
      for (let i = 0; i < this.zombieMgr.zombies.length; i++) {
        const z = this.zombieMgr.zombies[i];
        if (z.aiState === 'DEAD') continue;
        if (Math.hypot(z.root.position.x - pulseX, z.root.position.z - pulseZ) <= rad) {
          const res = this.zombieMgr.applyDamage(z.id, dmg, false, 0.65, instaKill);
          if (res.hit && res.killed) {
            this.kills += 1;
            this.addPoints(60);
            this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
          }
        }
      }
      this.showToast(oc ? 'EVENT HORIZON GRAVITY PULSE!' : 'GRAVITY PULSE DISCHARGED');
      return true;
    }

    return false;
  }

  private spawnCryoOrb(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    damage: number,
    overclocked: boolean
  ): void {
    const g = new THREE.Group();
    const coreColor = overclocked ? 0xd8feff : 0x6beeff;
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(overclocked ? 0.14 : 0.11, 1),
      new THREE.MeshBasicMaterial({ color: coreColor })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(overclocked ? 0.22 : 0.18, 0.025, 8, 16),
      new THREE.MeshBasicMaterial({ color: 0x22c8ff, transparent: true, opacity: 0.85 })
    );
    g.add(core, ring);
    g.position.copy(origin);
    this.scene.add(g);

    const light = new THREE.PointLight(coreColor, overclocked ? 9.0 : 6.5, 9.0, 1.6);
    light.position.copy(origin);
    this.scene.add(light);

    const speed = overclocked ? 26.0 : 21.0;
    const baseRadius = this.prototypeTuning.cryoAoeRadius;
    const baseDur = this.prototypeTuning.cryoFreezeDuration;
    this.prototypeProjectiles.push({
      kind: 'cryo_orb',
      mesh: g,
      light,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      life: 2.8,
      damage,
      aoeRadius: overclocked ? baseRadius * 1.28 : baseRadius,
      chillDuration: overclocked ? baseDur * 1.45 : baseDur,
      chillStrength: overclocked ? 0.96 : 0.90,
      overclocked,
    });
  }

  private detonateCryoOrb(proj: CryoOrbProjectile): void {
    const cx = proj.pos.x;
    const cz = proj.pos.z;
    const color = proj.overclocked ? 0xb8fbff : 0x6beeff;
    this.sound.playCryoImpact();

    // Expanding frost shockwave ring + icy crystal mist + pooled flash light
    if (this.vfxMgr) {
      this.vfxMgr.spawnLayeredExplosion(cx, Math.max(0.4, proj.pos.y), cz, proj.aoeRadius, color, 0xb8f6ff, 0x7cb8cc);
    } else {
      this.spawnShockwaveRing(cx, cz, proj.aoeRadius, color);
      this.spawnImpactSparks(new THREE.Vector3(cx, Math.max(0.5, proj.pos.y), cz), color, 16);
    }

    const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
    const radiusSq = proj.aoeRadius * proj.aoeRadius;
    const shatters: Array<{ x: number; z: number }> = [];
    let hitAny = false;

    for (let i = 0; i < this.zombieMgr.zombies.length; i++) {
      const z = this.zombieMgr.zombies[i];
      if (z.aiState === 'DEAD') continue;
      const dx = z.root.position.x - cx;
      const dz = z.root.position.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq > radiusSq) continue;
      const dist = Math.sqrt(dSq);
      const falloff = Math.max(0.45, 1 - (dist / proj.aoeRadius) * 0.55);
      const dmg = Math.max(1, Math.round(proj.damage * falloff));
      const wasAlreadyChilled = z.chillTimer > 0;
      const res = this.zombieMgr.applyDamage(z.id, dmg, false, 0.36, instaKill);
      if (res.hit) {
        hitAny = true;
        this.addPoints(10);
        if (res.killed) {
          this.kills += 1;
          this.addPoints(60);
          if (res.enemyType === 'ember_hound') {
            this.lastHoundKillPos = res.pos.clone();
          }
          this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
          if (wasAlreadyChilled || proj.overclocked) {
            shatters.push({ x: res.pos.x, z: res.pos.z });
          }
        } else {
          // Freeze solid near blast core (or always when Overclocked), chill outer edge
          const freezeSolid = proj.overclocked || dist <= proj.aoeRadius * 0.72;
          this.zombieMgr.applyChill(z.id, proj.chillDuration, freezeSolid ? proj.chillStrength : 0.65, freezeSolid);
        }
      }
    }

    const bCryo = this.bossMgr?.applyExplosiveDamage(cx, cz, proj.aoeRadius, proj.damage, 'cryo', instaKill);
    if (bCryo?.hit) {
      hitAny = true;
      this.addPoints(10);
      this.bossMgr.applyChill(proj.chillDuration, proj.overclocked ? 0.85 : 0.72);
    }

    if (hitAny) {
      this.hitmarkerTimer = 0.16;
      this.hitmarkerHead = false;
      this.hitmarkerHeadKill = false;
      this.hitmarkerMelee = false;
      this.sound.playHitmarker(false, false);
    }

    // Trigger icy shatter bursts for chilled/frozen eliminations
    for (const sh of shatters) {
      this.triggerCryoShatter(
        sh.x,
        sh.z,
        proj.overclocked ? 4.4 : 3.2,
        proj.overclocked ? 860 : 380,
        proj.overclocked
      );
    }
  }

  private triggerCryoShatter(
    x: number,
    z: number,
    radius: number,
    damage: number,
    overclocked: boolean
  ): void {
    this.sound.playCryoShatter();
    this.spawnImpactSparks(new THREE.Vector3(x, 0.9, z), 0xb8fbff, 14);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.42, 20),
      new THREE.MeshBasicMaterial({ color: 0xb8fbff, transparent: true, opacity: 0.82, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.1, z);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, maxRadius: radius, life: 0.30, maxLife: 0.30 });

    const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
    const radiusSq = radius * radius;
    for (let i = 0; i < this.zombieMgr.zombies.length; i++) {
      const target = this.zombieMgr.zombies[i];
      if (target.aiState === 'DEAD') continue;
      const dx = target.root.position.x - x;
      const dz = target.root.position.z - z;
      if (dx * dx + dz * dz > radiusSq) continue;
      const res = this.zombieMgr.applyDamage(target.id, damage, false, 0.32, instaKill);
      if (res.hit) {
        this.addPoints(10);
        if (res.killed) {
          this.kills += 1;
          this.addPoints(60);
          if (res.enemyType === 'ember_hound') {
            this.lastHoundKillPos = res.pos.clone();
          }
          this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
        } else {
          this.zombieMgr.applyChill(
            target.id,
            overclocked ? 5.5 : 3.5,
            overclocked ? 0.94 : 0.60,
            overclocked
          );
        }
      }
    }
  }

  private spawnSingularityOrb(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    damage: number,
    overclocked: boolean
  ): void {
    // Cap simultaneous active singularities to 2 to prevent performance degradation
    const existingRifts = this.prototypeProjectiles.filter((p) => p.kind === 'singularity_orb');
    if (existingRifts.length >= 2) {
      const oldestIdx = this.prototypeProjectiles.findIndex((p) => p.kind === 'singularity_orb');
      if (oldestIdx >= 0) {
        const oldest = this.prototypeProjectiles[oldestIdx] as SingularityOrbProjectile;
        this.implodeSingularityOrb(oldest);
        this.scene.remove(oldest.mesh);
        this.scene.remove(oldest.light);
        this.prototypeProjectiles.splice(oldestIdx, 1);
      }
    }

    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(overclocked ? 0.22 : 0.16, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0x12031e })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(overclocked ? 0.30 : 0.22, 14, 12),
      new THREE.MeshBasicMaterial({
        color: overclocked ? 0xff5ce6 : 0xb84dff,
        transparent: true,
        opacity: 0.58,
      })
    );
    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(overclocked ? 0.46 : 0.34, 0.032, 8, 24),
      new THREE.MeshBasicMaterial({
        color: overclocked ? 0xffd266 : 0xd980ff,
        transparent: true,
        opacity: 0.92,
      })
    );
    g.add(core, halo, ringMesh);
    if (overclocked) {
      const outerDisk = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.018, 6, 24),
        new THREE.MeshBasicMaterial({ color: 0xff5ce6, transparent: true, opacity: 0.72 })
      );
      outerDisk.rotation.x = Math.PI / 2;
      g.add(outerDisk);
    }
    g.position.copy(origin);
    this.scene.add(g);

    const light = new THREE.PointLight(overclocked ? 0xff5ce6 : 0xb84dff, 10, 14, 1.5);
    light.position.copy(origin);
    this.scene.add(light);

    const pullRadius = overclocked
      ? this.prototypeTuning.singularityOverclockRadius
      : this.prototypeTuning.singularityRadius;
    const duration = overclocked
      ? this.prototypeTuning.singularityOverclockDuration
      : this.prototypeTuning.singularityDuration;

    this.prototypeProjectiles.push({
      kind: 'singularity_orb',
      mesh: g,
      ringMesh,
      light,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(14.0),
      state: 'flying',
      flightDist: 0,
      maxFlightDist: 10.5,
      activeTimer: duration,
      maxActiveDuration: duration,
      pullRadius,
      pullSpeed: overclocked ? 7.6 : 5.6,
      tickTimer: 0.25,
      tickDamage: Math.round(damage * 0.14),
      implodeDamage: damage,
      overclocked,
    });
  }

  private implodeSingularityOrb(proj: SingularityOrbProjectile): void {
    const cx = proj.pos.x;
    const cz = proj.pos.z;
    const color = proj.overclocked ? 0xff5ce6 : 0xc05cff;
    this.sound.playSingularityImplode();

    // Dramatic implosion shockwave + violet-gold flash + camera shake
    if (this.vfxMgr) {
      this.vfxMgr.spawnLayeredExplosion(cx, 1.0, cz, proj.pullRadius, color, proj.overclocked ? 0xffd84d : 0xd980ff, 0x241630);
      if (proj.overclocked) {
        this.vfxMgr.spawnShockwaveRing(cx, this.facility.getSurfaceHeightAt(cx, cz) + 0.1, cz, proj.pullRadius * 1.18, 0xffd84d, 0.48, true);
      }
    } else {
      this.spawnShockwaveRing(cx, cz, proj.pullRadius, color);
      this.spawnImpactSparks(new THREE.Vector3(cx, 1.0, cz), color, 22);
    }

    const distToPlayer = Math.hypot(this.playerX - cx, this.playerZ - cz);
    if (distToPlayer < 16) {
      const prox = Math.max(0.2, 1 - distToPlayer / 16);
      this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.34);
      this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, prox * 0.14);
    }

    const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
    const radiusSq = proj.pullRadius * proj.pullRadius;
    let hitAny = false;
    for (let i = 0; i < this.zombieMgr.zombies.length; i++) {
      const z = this.zombieMgr.zombies[i];
      if (z.aiState === 'DEAD') continue;
      const dx = z.root.position.x - cx;
      const dz = z.root.position.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq > radiusSq) continue;
      const dist = Math.sqrt(dSq);
      const falloff = Math.max(0.55, 1 - (dist / proj.pullRadius) * 0.45);
      const dmg = Math.max(1, Math.round(proj.implodeDamage * falloff));
      const res = this.zombieMgr.applyDamage(z.id, dmg, false, 0.55, instaKill);
      if (res.hit) {
        hitAny = true;
        this.addPoints(10);
        if (res.killed) {
          this.kills += 1;
          this.addPoints(60);
          if (res.enemyType === 'ember_hound') {
            this.lastHoundKillPos = res.pos.clone();
          }
          this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
        }
      }
    }
    const bSing = this.bossMgr?.applyExplosiveDamage(cx, cz, proj.pullRadius, proj.implodeDamage, 'singularity', instaKill);
    if (bSing?.hit) {
      hitAny = true;
      this.addPoints(10);
    }
    if (hitAny) {
      this.hitmarkerTimer = 0.20;
      this.hitmarkerHead = false;
      this.hitmarkerHeadKill = false;
      this.hitmarkerMelee = false;
      this.sound.playHitmarker(true, false);
    }
  }

  private spawnVortexPulseOrb(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    baseDirectDamage: number,
    overclocked: boolean,
    powerScale = 1.0
  ): void {
    const g = new THREE.Group();
    const coreColor = overclocked ? 0x66ffdd : 0x39ff7a;
    const haloColor = overclocked ? 0x00ffaa : 0x22ee55;

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(overclocked ? 0.14 : 0.11, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xe6fff0 })
    );
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(overclocked ? 0.21 : 0.16, 12, 10),
      new THREE.MeshBasicMaterial({ color: coreColor, transparent: true, opacity: 0.72 })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(overclocked ? 0.25 : 0.20, 0.022, 8, 16),
      new THREE.MeshBasicMaterial({ color: haloColor, transparent: true, opacity: 0.9 })
    );
    g.add(core, halo, ring);
    g.position.copy(origin);
    this.scene.add(g);

    const light = new THREE.PointLight(coreColor, overclocked ? 11.0 : 8.0, 10.5, 1.5);
    light.position.copy(origin);
    this.scene.add(light);

    const speed = overclocked ? 34.0 : 28.0;
    const roundScale = this.getVortexRoundScale();
    const directDamage = Math.round(baseDirectDamage * roundScale * powerScale);
    const baseSplash = overclocked
      ? this.prototypeTuning.vortexOverdriveSplashDamage
      : this.prototypeTuning.vortexSplashDamage;
    const splashDamage = Math.round(baseSplash * roundScale * powerScale);
    const splashRadius =
      (overclocked ? this.prototypeTuning.vortexOverdriveSplashRadius : this.prototypeTuning.vortexSplashRadius) *
      (powerScale > 1 ? 1.15 : 1.0);
    const selfDamageMax = Math.round(
      this.prototypeTuning.vortexSelfDamageMax * (overclocked ? 1.2 : 1.0)
    );

    this.prototypeProjectiles.push({
      kind: 'vortex_pulse_orb',
      mesh: g,
      light,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      life: 2.6,
      directDamage,
      splashDamage,
      splashRadius,
      selfDamageMax,
      overclocked,
      trailTimer: 0,
    });
  }

  private detonateVortexPulseOrb(
    proj: VortexPulseProjectile,
    directZombieId: number | null,
    directHeadshot: boolean,
    solidTargets: THREE.Object3D[]
  ): void {
    const cx = proj.pos.x;
    const cy = Math.max(0.25, proj.pos.y);
    const cz = proj.pos.z;
    const blastColor = proj.primaryColor ?? (proj.overclocked ? 0x00ffaa : 0x39ff7a);
    const ringColor = proj.secondaryColor ?? (proj.overclocked ? 0x88ffee : 0x39ff7a);

    if (proj.isDualEnergy) {
      this.sound.playDualEnergyImpact(proj.overclocked);
    } else {
      this.sound.playVortexImpact(proj.overclocked);
    }

    // Layered energy detonation (shockwave ring, debris, energy haze, pooled flash light)
    if (this.vfxMgr) {
      this.vfxMgr.spawnLayeredExplosion(cx, cy, cz, proj.splashRadius, blastColor, ringColor, proj.overclocked ? 0x1a3038 : 0x1e2c26);
      if (proj.overclocked) {
        this.vfxMgr.spawnShockwaveRing(cx, this.facility.getSurfaceHeightAt(cx, cz) + 0.09, cz, proj.splashRadius * 1.22, ringColor, 0.42, true);
      }
    } else {
      this.spawnShockwaveRing(cx, cz, proj.splashRadius, blastColor);
      this.spawnImpactSparks(new THREE.Vector3(cx, cy, cz), blastColor, proj.overclocked ? 22 : 16);
    }
    const impactVec = new THREE.Vector3(cx, cy, cz);

    // Proximity camera shake & subtle screen feedback
    const distPlayer2D = Math.hypot(this.playerX - cx, this.playerZ - cz);
    if (distPlayer2D < 14) {
      const prox = Math.max(0, 1 - distPlayer2D / 14);
      this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.24);
      this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, prox * 0.10);
    }

    const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
    const damagedIds = new Set<number>();
    let anyHit = false;
    let anyHeadshot = false;
    let anyHeadshotKill = false;
    let totalDamage = 0;

    // 1. Direct-hit target receives higher direct damage
    if (directZombieId !== null) {
      const dmg = Math.max(1, Math.round(proj.directDamage * (directHeadshot ? 1.5 : 1.0)));
      const res = this.zombieMgr.applyDamage(directZombieId, dmg, directHeadshot, 0.42, instaKill);
      if (res.hit) {
        anyHit = true;
        damagedIds.add(directZombieId);
        totalDamage += dmg;
        if (directHeadshot) anyHeadshot = true;
        this.addPoints(10);
        if (res.killed) {
          this.kills += 1;
          if (directHeadshot) {
            this.headshots += 1;
            anyHeadshotKill = true;
          }
          this.addPoints(directHeadshot ? 100 : 60);
          if (res.enemyType === 'ember_hound') {
            this.lastHoundKillPos = res.pos.clone();
          }
          this.onQuestEnemyEliminated(res.pos);
          this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
        }
      }
    }

    // 2. Surrounding zombies in splash radius receive splash damage (respecting solid geometry!)
    const radiusSq = proj.splashRadius * proj.splashRadius;
    const zCenter = new THREE.Vector3();
    for (let i = 0; i < this.zombieMgr.zombies.length; i++) {
      const z = this.zombieMgr.zombies[i];
      if (z.aiState === 'DEAD' || damagedIds.has(z.id)) continue;
      const dx = z.root.position.x - cx;
      const dz = z.root.position.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq > radiusSq) continue;
      zCenter.set(z.root.position.x, z.root.position.y + (z.isCrawler ? 0.35 : 1.05), z.root.position.z);
      if (this.isPathBlockedByWorld(impactVec, zCenter, solidTargets)) continue;

      const dist = Math.sqrt(dSq);
      const falloff = Math.max(0.45, 1 - (dist / proj.splashRadius) * 0.55);
      const dmg = Math.max(1, Math.round(proj.splashDamage * falloff));
      const res = this.zombieMgr.applyDamage(z.id, dmg, false, 0.34, instaKill);
      if (res.hit) {
        anyHit = true;
        damagedIds.add(z.id);
        totalDamage += dmg;
        this.addPoints(10);
        this.spawnImpactSparks(zCenter.clone(), blastColor, 5);
        if (res.killed) {
          this.kills += 1;
          this.addPoints(60);
          if (res.enemyType === 'ember_hound') {
            this.lastHoundKillPos = res.pos.clone();
          }
          this.onQuestEnemyEliminated(res.pos);
          this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
        }
      }
    }

    // 2b. Apply Vortex Pulse / Dual-Wield Energy damage to active Boss Entity
    const bVortex = this.bossMgr?.applyExplosiveDamage(
      cx,
      cz,
      proj.splashRadius,
      Math.max(proj.directDamage, proj.splashDamage),
      proj.isDualEnergy ? 'pistol' : 'vortex_pulse',
      instaKill
    );
    if (bVortex?.hit) {
      anyHit = true;
      totalDamage += bVortex.appliedDamage;
      this.addPoints(10);
      this.spawnImpactSparks(bVortex.pos, blastColor, 8);
    }

    // 3. Overdrive Special Effect (Vortex Pulse Pistol only): Chain Pulse arcing to up to 3 nearby zombies
    if (proj.overclocked && !proj.isDualEnergy) {
      const chainTargets = this.zombieMgr.findNearbyLivingZombies(
        damagedIds,
        cx,
        cz,
        proj.splashRadius * 1.45,
        3
      );
      const chainDmg = Math.max(1, Math.round(proj.splashDamage * 0.42));
      for (const ct of chainTargets) {
        const cRes = this.zombieMgr.applyDamage(ct.id, chainDmg, false, 0.40, instaKill);
        if (cRes.hit) {
          anyHit = true;
          damagedIds.add(ct.id);
          totalDamage += chainDmg;
          this.addPoints(10);
          const cPt = new THREE.Vector3(
            ct.root.position.x,
            ct.root.position.y + (ct.isCrawler ? 0.35 : ct.type === 'ember_hound' ? 0.55 : 1.1),
            ct.root.position.z
          );
          this.spawnTracer(impactVec, cPt, 0x00ffaa);
          this.spawnImpactSparks(cPt, 0x66ffdd, 7);
          if (cRes.killed) {
            this.kills += 1;
            this.addPoints(60);
            if (cRes.enemyType === 'ember_hound') this.lastHoundKillPos = cRes.pos.clone();
            this.onQuestEnemyEliminated(cRes.pos);
            this.maybeDropPowerUpFromKill(cRes.canDrop, cRes.dropPos);
          }
        }
      }
    }

    if (anyHit) {
      this.hitmarkerTimer = anyHeadshotKill ? 0.22 : 0.17;
      this.hitmarkerHead = anyHeadshot;
      this.hitmarkerHeadKill = anyHeadshotKill;
      this.hitmarkerMelee = false;
      this.sound.playHitmarker(anyHeadshot, anyHeadshotKill);
    }

    this.lastShotTelemetry = {
      weaponId: proj.isDualEnergy ? 'm9_pistol' : 'vortex_pulse_pistol',
      overclocked: proj.overclocked,
      hitCount: damagedIds.size,
      headshotCount: anyHeadshot ? 1 : 0,
      maxPenetrationDepth: 1,
      totalDamage,
      blockedByWall: directZombieId === null,
      timestamp: this.timeSurvived,
    };

    // 4. Separate Explosive Self-Damage Calculation:
    // - Negated completely by Blast Shield Bio-Stim
    // - Respects solid geometry (never damages player through walls!)
    if (this.reviveRecoveryTimer <= 0 && !this.ownedStims.has('blast_shield') && !this.devInvulnerable) {
      const selfRadius = proj.splashRadius * 0.85;
      const playerChest = new THREE.Vector3(this.playerX, Math.max(0.55, this.playerY - 0.35), this.playerZ);
      const dist3D = impactVec.distanceTo(playerChest);
      if (dist3D < selfRadius && proj.selfDamageMax > 0) {
        const blockedByWall = this.isPathBlockedByWorld(impactVec, playerChest, solidTargets);
        if (!blockedByWall) {
          const proximity = 1 - dist3D / selfRadius;
          const selfDmg = Math.round(proj.selfDamageMax * (0.25 + 0.75 * proximity));
          if (selfDmg >= 4) {
            if (this.downed) {
              // Close-range explosive self-damage while downed reduces downed bleedout timer + triggers hurt feedback
              this.downedTimer = Math.max(0.5, this.downedTimer - selfDmg * 0.045);
              this.damageFlashAlpha = Math.max(this.damageFlashAlpha, 0.72);
              this.sound.playPlayerHurt();
            } else {
              this.onPlayerDamaged(selfDmg);
            }
          }
        }
      }
    }
  }

  private clearPrototypeProjectiles(): void {
    for (const p of this.prototypeProjectiles) {
      this.scene.remove(p.mesh);
      this.scene.remove(p.light);
    }
    this.prototypeProjectiles = [];
  }

  private updatePrototypeProjectiles(dt: number): void {
    if (this.prototypeProjectiles.length === 0) return;
    const solidTargets = this.facility.getSolidRaycastTargets();
    const bossTargets = this.bossMgr ? this.bossMgr.getRaycastTargets() : [];
    const zombieHitboxes =
      bossTargets.length > 0
        ? [...this.zombieMgr.getRaycastTargets(), ...bossTargets]
        : this.zombieMgr.getRaycastTargets();

    for (let i = this.prototypeProjectiles.length - 1; i >= 0; i--) {
      const p = this.prototypeProjectiles[i];
      if (p.kind === 'vortex_pulse_orb') {
        p.life -= dt;
        const prevPos = p.pos.clone();
        const stepDist = p.vel.length() * dt;
        const dir = p.vel.clone().normalize();
        this.raycaster.set(p.pos, dir);
        this.raycaster.near = 0.01;
        this.raycaster.far = stepDist + 0.16;

        const wallHits = this.raycaster.intersectObjects(solidTargets, true);
        const zHits = this.raycaster.intersectObjects(zombieHitboxes, false);
        const hitWall = wallHits.length > 0;
        const hitZombie = zHits.length > 0;
        const trailCol = p.primaryColor ?? (p.overclocked ? 0x00ffaa : 0x39ff7a);
        const sparkCol = p.secondaryColor ?? (p.overclocked ? 0x66ffdd : 0x39ff7a);

        if (hitZombie || hitWall || p.life <= 0) {
          let directZombieId: number | null = null;
          let directHeadshot = false;
          if (hitZombie && (!hitWall || zHits[0].distance <= wallHits[0].distance)) {
            p.pos.copy(zHits[0].point);
            directZombieId = (zHits[0].object.userData.zombieId as number | undefined) ?? null;
            directHeadshot = Boolean(zHits[0].object.userData.isHead);
          } else if (hitWall) {
            p.pos.copy(wallHits[0].point).addScaledVector(dir, -0.06);
          }
          this.spawnTracer(prevPos, p.pos, trailCol);
          this.detonateVortexPulseOrb(p, directZombieId, directHeadshot, solidTargets);
          this.scene.remove(p.mesh);
          this.scene.remove(p.light);
          this.prototypeProjectiles.splice(i, 1);
          continue;
        }

        p.pos.addScaledVector(p.vel, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.x += dt * 10.0;
        p.mesh.rotation.y += dt * 12.0;
        p.light.position.copy(p.pos);

        // Visible glowing energy trail behind the projectile
        this.spawnTracer(prevPos, p.pos, trailCol);
        p.trailTimer -= dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = 0.025;
          this.spawnImpactSparks(p.pos, sparkCol, 1);
        }
      } else if (p.kind === 'cryo_orb') {
        p.life -= dt;
        const stepDist = p.vel.length() * dt;
        const dir = p.vel.clone().normalize();
        this.raycaster.set(p.pos, dir);
        this.raycaster.near = 0.01;
        this.raycaster.far = stepDist + 0.18;

        const wallHits = this.raycaster.intersectObjects(solidTargets, true);
        const zHits = this.raycaster.intersectObjects(zombieHitboxes, false);
        const hitWall = wallHits.length > 0;
        const hitZombie = zHits.length > 0;

        if (hitZombie || hitWall || p.life <= 0) {
          if (hitZombie && (!hitWall || zHits[0].distance <= wallHits[0].distance)) {
            p.pos.copy(zHits[0].point);
          } else if (hitWall) {
            p.pos.copy(wallHits[0].point);
          }
          this.detonateCryoOrb(p);
          this.scene.remove(p.mesh);
          this.scene.remove(p.light);
          this.prototypeProjectiles.splice(i, 1);
          continue;
        }

        p.pos.addScaledVector(p.vel, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.x += dt * 7.5;
        p.mesh.rotation.y += dt * 9.0;
        p.light.position.copy(p.pos);
      } else {
        // Singularity Rift Orb
        if (p.state === 'flying') {
          const stepDist = p.vel.length() * dt;
          const dir = p.vel.clone().normalize();
          this.raycaster.set(p.pos, dir);
          this.raycaster.near = 0.01;
          this.raycaster.far = stepDist + 0.25;
          const wallHits = this.raycaster.intersectObjects(solidTargets, true);
          const zHits = this.raycaster.intersectObjects(zombieHitboxes, false);

          if (wallHits.length > 0 || zHits.length > 0 || p.flightDist >= p.maxFlightDist) {
            if (zHits.length > 0 && (wallHits.length === 0 || zHits[0].distance <= wallHits[0].distance)) {
              p.pos.copy(zHits[0].point);
            } else if (wallHits.length > 0) {
              p.pos.copy(wallHits[0].point).addScaledVector(dir, -0.45);
            }
            p.pos.y = THREE.MathUtils.clamp(p.pos.y, 0.9, 1.8);
            p.state = 'active';
            this.sound.playSingularityPulse();
          } else {
            p.pos.addScaledVector(p.vel, dt);
            p.flightDist += stepDist;
          }
          p.mesh.position.copy(p.pos);
          p.mesh.rotation.y += dt * 6.0;
          p.ringMesh.rotation.x += dt * 8.0;
          p.light.position.copy(p.pos);
        } else {
          // Active gravity well: pull zombies inward and deal periodic void tick damage before imploding
          p.activeTimer -= dt;
          const progress = 1 - Math.max(0, p.activeTimer / p.maxActiveDuration);
          const pulseScale = 1.0 + progress * 0.85 + Math.sin(this.timeSurvived * 18) * 0.14;
          p.mesh.scale.setScalar(pulseScale);
          p.mesh.rotation.y += dt * (7.0 + progress * 10.0);
          p.ringMesh.rotation.x += dt * (9.0 + progress * 12.0);
          p.light.intensity = 12 + progress * 16;

          this.zombieMgr.pullZombiesToward(
            p.pos.x,
            p.pos.z,
            p.pullRadius,
            p.pullSpeed,
            dt,
            this.facility.colliders,
            this.openDoors
          );

          p.tickTimer -= dt;
          if (p.tickTimer <= 0) {
            p.tickTimer = 0.45;
            this.sound.playSingularityPulse();
            this.spawnImpactSparks(p.pos, p.overclocked ? 0xff5ce6 : 0xc05cff, 6);
            const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
            const rSq = p.pullRadius * p.pullRadius;
            for (let j = 0; j < this.zombieMgr.zombies.length; j++) {
              const z = this.zombieMgr.zombies[j];
              if (z.aiState === 'DEAD') continue;
              const dx = z.root.position.x - p.pos.x;
              const dz = z.root.position.z - p.pos.z;
              if (dx * dx + dz * dz > rSq) continue;
              const res = this.zombieMgr.applyDamage(z.id, p.tickDamage, false, 0.25, instaKill);
              if (res.hit && res.killed) {
                this.kills += 1;
                this.addPoints(60);
                if (res.enemyType === 'ember_hound') {
                  this.lastHoundKillPos = res.pos.clone();
                }
                this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
              }
            }
            this.bossMgr?.applyExplosiveDamage(p.pos.x, p.pos.z, p.pullRadius, p.tickDamage, 'singularity', instaKill);
          }

          if (p.activeTimer <= 0) {
            this.implodeSingularityOrb(p);
            this.scene.remove(p.mesh);
            this.scene.remove(p.light);
            this.prototypeProjectiles.splice(i, 1);
          }
        }
      }
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number): void {
    let line = this.tracerPool.pop();
    if (!line) {
      const posArr = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78 });
      line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.scene.add(line);
    }
    const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
    posAttr.setXYZ(0, start.x, start.y, start.z);
    posAttr.setXYZ(1, end.x, end.y, end.z);
    posAttr.needsUpdate = true;
    const mat = line.material as THREE.LineBasicMaterial;
    mat.color.setHex(colorHex);
    mat.opacity = 0.78;
    line.visible = true;
    this.tracers.push({ line, life: 0.06, maxLife: 0.06 });
  }

  private spawnImpactSparks(pos: THREE.Vector3, colorHex: number, count: number): void {
    const pq = this.settings.graphics.particleQuality;
    const scale = pq === 'high' ? 1.0 : pq === 'medium' ? 0.7 : pq === 'low' ? 0.4 : 0.2;
    const maxActive = pq === 'high' ? 160 : pq === 'medium' ? 100 : pq === 'low' ? 50 : 20;
    const spawnCount = Math.max(1, Math.round(count * scale));
    if (this.sparks.length >= maxActive) return;

    let mat = this.sparkMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.sparkMats.set(colorHex, mat);
    }
    const allowed = Math.min(spawnCount, maxActive - this.sparks.length);
    for (let i = 0; i < allowed; i++) {
      let m = this.sparkPool.pop();
      if (!m) {
        m = new THREE.Mesh(this.sparkGeo, mat);
        this.scene.add(m);
      } else {
        m.material = mat;
        m.visible = true;
      }
      m.position.copy(pos);
      this.sparks.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 3 + 0.5, (Math.random() - 0.5) * 4),
        life: 0.25 + Math.random() * 0.15,
      });
    }
  }

  private startCookFrag(inputCode: string): boolean {
    if (
      this.screen !== 'playing' ||
      this.downed ||
      this.diving ||
      this.grenades <= 0 ||
      this.grenadeCooldown > 0 ||
      this.cookingFrag ||
      this.grenadeAnimTimer > 0 ||
      this.meleeAnimTimer > 0
    ) {
      return false;
    }
    // Interrupt reload cleanly when priming a grenade
    if (this.reloading) {
      this.reloading = false;
      this.reloadTimer = 0;
    }
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.grenades -= 1;
    this.cookingFrag = true;
    this.fragCookTimer = this.fragFuseDuration;
    this.fragCookTickBucket = -1;
    this.fragHeldInputCode = inputCode;
    this.grenadeBodyMat.color.setHex(0x3b4736);
    this.grenadeLedMat.color.setHex(0xff3b22);
    this.grenadePivot.visible = true;
    this.sound.playGrenadePinPull();
    return true;
  }

  private releaseCookedFrag(immediate = false): boolean {
    if (!this.cookingFrag) return false;
    const remainingFuse = Math.max(0.08, this.fragCookTimer);
    this.cookingFrag = false;
    this.fragHeldInputCode = null;
    this.elGrenadeCookHud.classList.remove('visible', 'urgent');
    this.grenadeCooldown = 0.72;
    this.pendingFragFuse = remainingFuse;
    this.grenadeAnimTimer = this.grenadeAnimDuration;
    this.sound.playGrenadeThrow();

    if (immediate) {
      this.grenadeReleasePending = null;
      this.spawnThrownGrenadeProjectile('frag', remainingFuse, false);
    } else {
      this.grenadeReleasePending = 'frag';
    }
    return true;
  }

  private tryThrowGrenade(immediate = false): boolean {
    if (!this.startCookFrag('ApiFrag')) return false;
    return this.releaseCookedFrag(immediate);
  }

  private tryThrowSpecialGrenade(immediate = false): boolean {
    if (
      this.screen !== 'playing' ||
      this.downed ||
      this.diving ||
      !this.specialGrenadeType ||
      this.specialGrenades <= 0 ||
      this.specialGrenadeCooldown > 0 ||
      this.cookingFrag ||
      this.grenadeAnimTimer > 0 ||
      this.meleeAnimTimer > 0
    ) {
      return false;
    }
    if (this.reloading) {
      this.reloading = false;
      this.reloadTimer = 0;
    }
    const def = SPECIAL_GRENADE_DEFS[this.specialGrenadeType];
    this.specialGrenades -= 1;
    this.specialGrenadeCooldown = 0.85;
    this.grenadeAnimTimer = this.grenadeAnimDuration;
    this.grenadeBodyMat.color.setHex(0x1f3846);
    this.grenadeLedMat.color.setHex(def.color);
    this.grenadePivot.visible = true;
    this.sound.playGrenadeThrow();

    if (immediate) {
      this.grenadeReleasePending = null;
      this.spawnThrownGrenadeProjectile('special');
    } else {
      this.grenadeReleasePending = 'special';
    }
    return true;
  }

  private spawnThrownGrenadeProjectile(kind: 'frag' | 'special', fuseOverride?: number, dropAtFeet = false): void {
    const isSpecial = kind === 'special' && this.specialGrenadeType !== null;
    const specDef = isSpecial && this.specialGrenadeType ? SPECIAL_GRENADE_DEFS[this.specialGrenadeType] : null;

    const gGroup = new THREE.Group();
    const bodyColor = specDef ? 0x203848 : 0x3b4736;
    const ledColor = specDef ? specDef.color : 0xff3b22;

    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.55, metalness: 0.55 })
    );
    gGroup.add(body);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.038, 0.055, 8),
      new THREE.MeshStandardMaterial({ color: 0x626b73, roughness: 0.45, metalness: 0.72 })
    );
    cap.position.y = 0.085;
    gGroup.add(cap);
    const ledMat = new THREE.MeshBasicMaterial({ color: ledColor });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), ledMat);
    led.position.set(0, 0.115, 0);
    gGroup.add(led);

    let beaconLight: THREE.PointLight | null = null;
    if (specDef) {
      beaconLight = new THREE.PointLight(specDef.color, 6.0, 9.0, 1.6);
      beaconLight.position.set(0, 0.2, 0);
      gGroup.add(beaconLight);
    }

    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    const startPos = dropAtFeet
      ? new THREE.Vector3(this.playerX, 0.45, this.playerZ)
      : this.camera.position.clone().addScaledVector(forward, 0.55);
    if (!dropAtFeet) startPos.y -= 0.10;
    gGroup.position.copy(startPos);
    this.scene.add(gGroup);

    const vel = dropAtFeet ? new THREE.Vector3(0, 0.5, 0) : forward.clone().multiplyScalar(11.5);
    if (!dropAtFeet) vel.y += 3.5;

    const blastMaxDmg = specDef ? specDef.maxDamage : Math.round(135 + (this.round - 1) * 55);
    this.thrownGrenades.push({
      mesh: gGroup,
      ledMat,
      beaconLight,
      vel,
      fuse: specDef ? specDef.fuseTime : (fuseOverride ?? this.fragFuseDuration),
      bounces: 0,
      isSpecial,
      specialType: specDef ? specDef.id : null,
      lureRadius: specDef ? specDef.lureRadius : 0,
      blastRadius: specDef ? specDef.blastRadius : 4.6,
      maxDamage: blastMaxDmg,
    });
  }

  private detonateExplosionAt(
    x: number,
    z: number,
    radius = 4.6,
    maxDamage = 180,
    crawlerChanceOverride?: number,
    blastColor = 0xff8828,
    isSelfCooked = false
  ): Array<{ zombieId: number; damage: number; killed: boolean; becameCrawler: boolean }> {
    this.sound.playExplosion();

    // Layered pooled explosion (shockwave ring, brief illumination, smoke plume, debris, sparks)
    const blastPos = new THREE.Vector3(x, 0.35, z);
    if (this.vfxMgr) {
      this.vfxMgr.spawnLayeredExplosion(x, 0.35, z, radius, blastColor, 0xffc66b, 0x26292e);
    } else {
      this.spawnImpactSparks(blastPos, blastColor, 18);
      this.spawnImpactSparks(blastPos, 0xff4418, 12);
    }

    // Distance-scaled explosion camera shake & subtle screen flash feedback
    const distPlayer = Math.hypot(this.playerX - x, this.playerZ - z);
    if (distPlayer < 15) {
      const proximity = Math.max(0, 1 - distPlayer / 15);
      this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.32);
      this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, proximity * 0.14);
      this.blastFlashAlpha = Math.max(this.blastFlashAlpha, proximity * 0.55);
    }

    // Apply explosive damage & probabilistic crawler creation to living zombies
    const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
    const hits = this.zombieMgr.applyExplosiveDamage(x, z, radius, maxDamage, crawlerChanceOverride, instaKill);
    let anyHit = false;
    for (const h of hits) {
      anyHit = true;
      if (h.killed) {
        this.kills += 1;
        this.grenadeKills += 1;
        this.addPoints(60);
        if (h.enemyType === 'ember_hound') {
          this.lastHoundKillPos = h.pos.clone();
          this.spawnImpactSparks(new THREE.Vector3(h.pos.x, 0.55, h.pos.z), 0xff6e1a, 14);
        }
        this.maybeDropPowerUpFromKill(h.canDrop, h.dropPos);
      } else {
        this.addPoints(10);
      }
      if (h.becameCrawler) {
        this.spawnImpactSparks(new THREE.Vector3(h.pos.x, 0.35, h.pos.z), 0x8f1a14, 10);
      }
    }

    const bExp = this.bossMgr?.applyExplosiveDamage(x, z, radius, maxDamage, 'explosive', instaKill);
    if (bExp?.hit) {
      anyHit = true;
      this.addPoints(10);
      this.spawnImpactSparks(bExp.pos, blastColor, 10);
    }

    if (anyHit) {
      this.hitmarkerTimer = 0.18;
      this.hitmarkerHead = false;
      this.hitmarkerMelee = false;
      this.sound.playHitmarker(false);
    }

    // Self-inflicted explosive damage (completely negated by Blast Shield!)
    if (!this.downed && this.reviveRecoveryTimer <= 0 && !this.ownedStims.has('blast_shield')) {
      if (isSelfCooked) {
        this.onPlayerDamaged(85);
      } else if (distPlayer < radius * 0.65) {
        const selfDmg = Math.round(32 * (1 - distPlayer / (radius * 0.65)));
        if (selfDmg > 4) {
          this.onPlayerDamaged(selfDmg);
        }
      }
    }

    return hits.map((h) => ({
      zombieId: h.zombieId,
      damage: h.damage,
      killed: h.killed,
      becameCrawler: h.becameCrawler,
    }));
  }

  private getActiveLureTarget(): { x: number; z: number; radius: number } | null {
    for (let i = 0; i < this.thrownGrenades.length; i++) {
      const g = this.thrownGrenades[i];
      if (g.isSpecial && g.lureRadius > 0) {
        return { x: g.mesh.position.x, z: g.mesh.position.z, radius: g.lureRadius };
      }
    }
    return null;
  }

  private updateGrenadesAndExplosions(dt: number): void {
    if (this.grenadeCooldown > 0) {
      this.grenadeCooldown = Math.max(0, this.grenadeCooldown - dt);
    }
    if (this.specialGrenadeCooldown > 0) {
      this.specialGrenadeCooldown = Math.max(0, this.specialGrenadeCooldown - dt);
    }

    for (let i = this.thrownGrenades.length - 1; i >= 0; i--) {
      const g = this.thrownGrenades[i];
      g.fuse -= dt;
      g.vel.y -= 18.0 * dt;

      const prevX = g.mesh.position.x;
      const prevZ = g.mesh.position.z;
      const nextX = prevX + g.vel.x * dt;
      const nextZ = prevZ + g.vel.z * dt;
      const [rx, rz] = resolveCircleColliders(nextX, nextZ, 0.14, this.facility.colliders, this.openDoors);

      if (Math.abs(rx - nextX) > 0.002) {
        g.vel.x *= -0.48;
      }
      if (Math.abs(rz - nextZ) > 0.002) {
        g.vel.z *= -0.48;
      }
      g.mesh.position.x = rx;
      g.mesh.position.z = rz;
      g.mesh.position.y += g.vel.y * dt;

      if (g.mesh.position.y < 0.09) {
        g.mesh.position.y = 0.09;
        if (Math.abs(g.vel.y) > 1.2) {
          g.vel.y = -g.vel.y * 0.40;
          g.vel.x *= 0.68;
          g.vel.z *= 0.68;
          g.bounces += 1;
          if (g.bounces <= 3) this.sound.playGrenadeBounce();
        } else {
          g.vel.y = 0;
          g.vel.x *= Math.max(0, 1 - dt * 5.5);
          g.vel.z *= Math.max(0, 1 - dt * 5.5);
        }
      }

      g.mesh.rotation.x += dt * (g.vel.length() > 0.4 ? 7.5 : 1.5);
      g.mesh.rotation.z += dt * (g.vel.length() > 0.4 ? 5.0 : 0.8);
      // Rapidly blink fuse LED / Pulse Lure beacon
      const blink = Math.sin(g.fuse * (g.isSpecial ? 16 : 24)) > 0;
      if (g.isSpecial && g.specialType) {
        const col = SPECIAL_GRENADE_DEFS[g.specialType].color;
        g.ledMat.color.setHex(blink ? col : 0x0a2530);
        if (g.beaconLight) g.beaconLight.intensity = blink ? 8.5 : 2.0;
      } else {
        g.ledMat.color.setHex(blink ? 0xff3b22 : 0x441008);
      }

      if (g.fuse <= 0) {
        const bx = g.mesh.position.x;
        const bz = g.mesh.position.z;
        const bRadius = g.blastRadius;
        const bDmg = g.maxDamage;
        const bCol = g.isSpecial && g.specialType ? SPECIAL_GRENADE_DEFS[g.specialType].color : 0xff8828;
        this.scene.remove(g.mesh);
        this.thrownGrenades.splice(i, 1);
        this.detonateExplosionAt(bx, bz, bRadius, bDmg, undefined, bCol);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      const p = 1 - Math.max(0, ex.life / ex.maxLife);
      const scale = 1 + p * 6.5;
      ex.mesh.scale.setScalar(scale);
      (ex.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.85);
      ex.light.intensity = Math.max(0, (1 - p) * 26);
      if (ex.life <= 0) {
        this.scene.remove(ex.mesh);
        this.scene.remove(ex.light);
        ex.mesh.geometry.dispose();
        (ex.mesh.material as THREE.Material).dispose();
        this.explosions.splice(i, 1);
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const p = 1 - Math.max(0, sw.life / sw.maxLife);
      const ease = 1 - Math.pow(1 - p, 2);
      const scale = 0.35 + ease * sw.maxRadius;
      sw.mesh.scale.set(scale, scale, 1);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * 0.92);
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
      }
    }
  }

  private spawnShockwaveRing(x: number, z: number, maxRadius: number, colorHex: number): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 1.0, 32),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.08, z);
    ring.scale.set(0.35, 0.35, 1);
    this.scene.add(ring);
    this.shockwaves.push({
      mesh: ring,
      maxRadius,
      life: 0.42,
      maxLife: 0.42,
    });
  }

  private tryDeployBuildableInFront(): boolean {
    if (!this.buildableMgr || !this.buildableMgr.activeDeployable || this.buildableMgr.deployableCharges <= 0) {
      return false;
    }
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    else fwd.normalize();

    const targetX = this.playerX + fwd.x * 1.15;
    const targetZ = this.playerZ + fwd.z * 1.15;
    const playerFloorY = this.facility.getSurfaceHeightAt(this.playerX, this.playerZ);
    const [rx, rz] = resolveCircleColliders(
      targetX,
      targetZ,
      0.42,
      this.facility.colliders,
      this.openDoors,
      playerFloorY,
      playerFloorY + 1.1
    );
    const floorY = this.facility.getSurfaceHeightAt(rx, rz);
    const ok = this.buildableMgr.deployEquipment(rx, floorY, rz);
    if (ok) {
      this.spawnImpactSparks(new THREE.Vector3(rx, floorY + 0.5, rz), 0x38d6f0, 12);
    }
    return ok;
  }

  private setFlightMode(enabled: boolean): boolean {
    if (!this.devModeActive && enabled) return false;
    this.devFlightMode = enabled;
    this.flightVel.set(0, 0, 0);
    if (enabled) {
      this.diving = false;
      this.diveSpeed = 0;
      this.grounded = false;
      this.playerVelY = 0;
    } else {
      this.playerVelY = 0;
      if (!this.devNoclipMode) {
        const floorY = this.facility.getSurfaceHeightAt(this.playerX, this.playerZ);
        if (this.playerY < floorY + 1.65) {
          this.playerY = floorY + 1.65;
          this.grounded = true;
        }
      }
    }
    this.updateHUD();
    return this.devFlightMode;
  }

  private setNoclipMode(enabled: boolean): boolean {
    if (!this.devModeActive && enabled) return false;
    const wasNoclip = this.devNoclipMode;
    this.devNoclipMode = enabled;
    if (enabled) {
      this.diving = false;
      this.diveSpeed = 0;
      this.playerVelY = 0;
    } else if (wasNoclip) {
      this.snapToSafeGround();
    }
    this.updateHUD();
    return this.devNoclipMode;
  }

  private snapToSafeGround(): void {
    const insideWalkable = this.navGrid.isPointWalkable(this.playerX, this.playerZ, 0.44);
    let sx = this.playerX;
    let sz = this.playerZ;
    if (!insideWalkable) {
      const [wx, wz] = this.navGrid.findNearestWalkablePoint(this.playerX, this.playerZ, 0.46);
      sx = wx;
      sz = wz;
    }
    const floorY = this.facility.getSurfaceHeightAt(sx, sz);
    const [rx, rz] = resolveCircleColliders(
      sx,
      sz,
      0.42,
      this.facility.colliders,
      this.openDoors,
      floorY,
      floorY + 1.7
    );
    this.playerX = rx;
    this.playerZ = rz;
    const finalFloorY = this.facility.getSurfaceHeightAt(rx, rz);
    this.playerY = finalFloorY + 1.65;
    this.playerVelY = 0;
    this.flightVel.set(0, 0, 0);
    this.grounded = true;
    this.diving = false;
    this.diveSpeed = 0;
    this.camera.position.set(this.playerX, this.playerY, this.playerZ);
    this.updateHUD();
  }

  /**
   * Checks whether a solid wall or closed door blocks interaction between the player and (tx, tz).
   * Shortens the target endpoint by 0.42m toward the player so wall-mounted items and doors
   * are never self-occluded by the wall/door they rest on.
   */
  private hasInteractionLOS(tx: number, tz: number): boolean {
    const dx = tx - this.playerX;
    const dz = tz - this.playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.52) return true;
    const shrink = Math.min(0.42, dist * 0.45);
    const ex = tx - (dx / dist) * shrink;
    const ez = tz - (dz / dist) * shrink;
    return this.navGrid.hasLineOfSight(this.playerX, this.playerZ, ex, ez, 0.04, true);
  }

  private inspectInteractables(): InteractableInspectionEntry[] {
    if (!this.ready) return [];
    const px = this.playerX;
    const pz = this.playerZ;
    const current = this.getCurrentInteraction();
    const currentId = current?.id ?? null;
    const list: InteractableInspectionEntry[] = [];

    const push = (
      id: string,
      label: string,
      kind: string,
      zone: ZoneId,
      x: number,
      y: number,
      z: number,
      range: number,
      registered: boolean,
      canTrigger: boolean,
      status: string
    ) => {
      const distance = Math.hypot(px - x, pz - z);
      const inRange = distance < range;
      const hasLineOfSight = this.hasInteractionLOS(x, z);
      list.push({
        id,
        label,
        kind,
        zone,
        x,
        y,
        z,
        range,
        distance: Number(distance.toFixed(2)),
        inRange,
        hasLineOfSight,
        registered,
        canTrigger,
        status,
        selected: currentId === id,
      });
    };

    const ps = this.facility.powerSwitch;
    push('power_switch', 'Main Power Breaker', 'power', 'power', ps.x, 1.45, ps.z, 2.6, true, !ps.activated, ps.activated ? 'POWER ONLINE' : 'READY');

    for (const d of this.facility.doors) {
      if (d.open) continue;
      push(
        d.id,
        d.label,
        'door',
        d.connects[0],
        d.x,
        1.4,
        d.z,
        2.8,
        true,
        !d.requiresPower || this.powerOn,
        d.requiresPower && !this.powerOn ? 'NEEDS POWER' : `${d.cost} PTS`
      );
    }

    const ol = this.facility.ordnanceLocker;
    push('ordnance_locker', 'Ordnance Locker', 'machine', this.facility.getZoneAt(ol.x, ol.z), ol.x, 1.0, ol.z, 2.6, true, ol.state !== 'rolling', ol.state.toUpperCase());

    const oc = this.facility.overclockStation;
    push('overclock_station', 'Overclock Station', 'machine', 'testing', oc.x, 1.2, oc.z, 2.8, true, this.powerOn && oc.state !== 'upgrading', !this.powerOn ? 'NEEDS POWER' : oc.state.toUpperCase());

    for (const s of this.facility.bioStims) {
      if (s.disabled) continue;
      push(
        s.id,
        s.shortName,
        'biostim',
        s.zone,
        s.x,
        1.2,
        s.z,
        2.5,
        true,
        (!s.requiresPower || this.powerOn) && !this.ownedStims.has(s.id),
        this.ownedStims.has(s.id) ? 'OWNED' : s.requiresPower && !this.powerOn ? 'NEEDS POWER' : `${s.cost} PTS`
      );
    }

    for (const wb of this.facility.wallBuys) {
      push(wb.id, WEAPON_DEFS[wb.weaponId].name, 'wallbuy', wb.zone, wb.x, 1.55, wb.z, 2.4, true, true, `${wb.cost} PTS`);
    }

    const trapsList = this.trapMgr ? this.trapMgr.traps : this.facility.traps;
    for (const tr of trapsList) {
      const reg = Boolean(this.trapMgr && this.trapMgr.traps.includes(tr));
      const status = tr.active
        ? `ACTIVE ${Math.ceil(tr.activeTimer)}s`
        : tr.cooldownTimer > 0
        ? `COOLDOWN ${Math.ceil(tr.cooldownTimer)}s`
        : tr.requiresPower && !this.powerOn
        ? 'NEEDS POWER'
        : `READY (${tr.cost} PTS)`;
      push(tr.id, tr.name, tr.kind, tr.zone, tr.consoleX, 1.1, tr.consoleZ, 2.6, reg, reg && (!tr.requiresPower || this.powerOn) && !tr.active && tr.cooldownTimer <= 0, status);
    }

    const partsList = this.buildableMgr ? this.buildableMgr.parts : this.facility.buildableParts;
    for (const part of partsList) {
      if (part.collected) continue;
      const reg = Boolean(this.buildableMgr && this.buildableMgr.parts.includes(part));
      push(part.id, part.partName, 'buildable_part', part.zone, part.x, part.y, part.z, 2.4, reg, reg, 'UNCOLLECTED');
    }

    for (const wb of this.facility.workbenches) {
      const reg = Boolean(this.buildableMgr);
      const ready = reg && ALL_BUILDABLE_IDS.some((id) => this.buildableMgr.canCraft(id));
      push(wb.id, wb.label, 'workbench', wb.zone, wb.x, 1.0, wb.z, 2.6, reg, ready, ready ? 'READY TO CRAFT' : 'NEED PARTS');
    }

    if (this.buildableMgr) {
      for (const dep of this.buildableMgr.deployedDevices) {
        push(
          `deployed_${dep.uid}`,
          BUILDABLE_RECIPES[dep.id].name,
          'deployed_buildable',
          this.facility.getZoneAt(dep.x, dep.z),
          dep.x,
          dep.y + 0.6,
          dep.z,
          2.4,
          true,
          true,
          `ACTIVE ${Math.ceil(dep.life)}s`
        );
      }
    }

    for (const d of this.facility.questDossiers) {
      if (d.collected) continue;
      push(d.id, d.label, 'quest_dossier', d.zone, d.x, d.y, d.z, 2.3, true, true, 'UNREAD');
    }
    for (const core of this.facility.dataCores) {
      if (core.activated) continue;
      push(core.id, core.label, 'quest_core', core.zone, core.x, core.y, core.z, 2.3, true, true, 'INACTIVE');
    }
    for (const term of this.facility.questTerminals) {
      const ready = !term.activated && this.dataCoresFound >= this.facility.dataCores.length;
      push(
        term.id,
        term.label,
        'quest_terminal',
        term.zone,
        term.x,
        1.2,
        term.z,
        2.5,
        true,
        ready,
        term.activated ? 'DECODED' : ready ? 'READY' : `NODES ${this.dataCoresFound}/${this.facility.dataCores.length}`
      );
    }
    for (const valve of this.facility.questValves) {
      push(
        valve.id,
        valve.label,
        'quest_valve',
        valve.zone,
        valve.x,
        valve.y,
        valve.z,
        2.4,
        true,
        !valve.purged && this.powerOn,
        valve.purged ? 'PURGED' : !this.powerOn ? 'NEEDS POWER' : 'READY'
      );
    }
    for (const sw of this.facility.questSwitches) {
      push(
        sw.id,
        `${sw.label} [${sw.symbol}]`,
        'quest_switch',
        sw.zone,
        sw.x,
        sw.y,
        sw.z,
        2.4,
        true,
        !sw.activated,
        sw.activated ? 'ALIGNED' : 'READY'
      );
    }
    for (const ped of this.facility.prototypePedestals) {
      push(
        ped.id,
        ped.label,
        'quest_pedestal',
        ped.zone,
        ped.x,
        1.2,
        ped.z,
        2.6,
        true,
        ped.state === 'ready' && !this.claimedQuestRewards.has(ped.questId),
        ped.state.toUpperCase()
      );
    }

    const echoTerm = this.facility.projectEcho.terminal;
    const echoTermReady = !this.echoStarted || (this.echoCluesFound.size >= 3 && !this.echoCompleted);
    push(
      echoTerm.id,
      echoTerm.label,
      'project_echo_terminal',
      echoTerm.zone,
      echoTerm.x,
      echoTerm.y,
      echoTerm.z,
      2.6,
      true,
      echoTermReady,
      this.echoCompleted
        ? 'COMPLETE'
        : !this.echoStarted
          ? 'SIGNAL DETECTED'
          : this.echoCluesFound.size >= 3
            ? 'READY TO RESTORE'
            : `CLUES ${this.echoCluesFound.size}/3`
    );
    for (const clue of this.facility.projectEcho.clues) {
      const found = this.echoCluesFound.has(clue.id);
      push(
        clue.id,
        clue.label,
        'project_echo_clue',
        clue.zone,
        clue.x,
        clue.y,
        clue.z,
        2.4,
        true,
        this.echoStarted && !found,
        found ? 'LOGGED' : this.echoStarted ? 'PENDING' : 'UNLINKED'
      );
    }

    list.sort((a, b) => a.distance - b.distance);
    return list;
  }

  private getCurrentInteraction(): {
    id?: string;
    promptHtml: string;
    canTrigger: boolean;
    onTrigger: () => void;
    holdMode?: boolean;
  } | null {
    if (this.downed || this.devFlightMode || this.devNoclipMode) return null;
    const px = this.playerX;
    const pz = this.playerZ;
    const stanceOffset = this.diving || this.stance === 'prone' ? 0.55 : this.stance === 'crouching' ? 1.10 : 1.65;
    const playerFeetY = Math.max(0, this.playerY - stanceOffset);

    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    camDir.y = 0;
    const camLen = Math.hypot(camDir.x, camDir.z) || 1;
    const fwdX = camDir.x / camLen;
    const fwdZ = camDir.z / camLen;

    type InteractionChoice = {
      id: string;
      promptHtml: string;
      canTrigger: boolean;
      onTrigger: () => void;
      holdMode?: boolean;
      score: number;
    };
    let best: InteractionChoice | null = null;

    const consider = (
      id: string,
      tx: number,
      tz: number,
      range: number,
      build: () => { promptHtml: string; canTrigger: boolean; onTrigger: () => void; holdMode?: boolean } | null
    ) => {
      const dx = tx - px;
      const dz = tz - pz;
      const dist = Math.hypot(dx, dz);
      if (dist >= range) return;
      const targetFloorY = this.facility.getSurfaceHeightAt(tx, tz);
      if (Math.abs(playerFeetY - targetFloorY) > 1.65) return;
      if (!this.hasInteractionLOS(tx, tz)) return;
      const item = build();
      if (!item) return;
      const lookDot = dist > 0.05 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      const score = dist - lookDot * 0.95 - (item.canTrigger ? 0.35 : 0);
      if (!best || score < best.score) {
        best = { id, ...item, score };
      }
    };

    // 1. Power Switch
    const ps = this.facility.powerSwitch;
    if (!ps.activated) {
      consider('power_switch', ps.x, ps.z, 2.6, () => ({
        promptHtml: `<span class="key-cap">F</span> ACTIVATE FACILITY MAIN POWER`,
        canTrigger: true,
        onTrigger: () => {
          this.powerOn = true;
          this.facility.setPowerState(true);
          this.sound.playPowerOn();
          this.showToast('FACILITY POWER RESTORED — SYSTEMS ONLINE');
        },
      }));
    }

    // 2. Doors
    for (const d of this.facility.doors) {
      if (d.open) continue;
      consider(d.id, d.x, d.z, 2.8, () => {
        if (d.requiresPower && !this.powerOn) {
          return {
            promptHtml: `${d.label} LOCKED <span class="cost-tag cant-afford">[REQUIRES FACILITY POWER]</span>`,
            canTrigger: false,
            onTrigger: () => this.sound.playError(),
          };
        }
        const afford = this.points >= d.cost;
        return {
          promptHtml: `<span class="key-cap">F</span> OPEN ${d.label} <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${d.cost} PTS]</span>`,
          canTrigger: true,
          onTrigger: () => {
            if (d.open) return;
            if (this.points < d.cost) {
              this.sound.playError();
              return;
            }
            this.addPoints(-d.cost);
            d.open = true;
            this.openDoors.add(d.id);
            this.unlockedZones.add(d.connects[0]);
            this.unlockedZones.add(d.connects[1]);
            this.navGrid.setColliders(this.facility.colliders, this.openDoors);
            this.sound.playDoorOpen();
            this.showToast(`UNLOCKED ${d.label}`);
          },
        };
      });
    }

    // 3. Ordnance Locker
    const ol = this.facility.ordnanceLocker;
    consider('ordnance_locker', ol.x, ol.z, 2.6, () => {
      if (ol.state === 'idle') {
        const currentCost = this.getOrdnanceLockerCost();
        const isFireSale = this.powerUpMgr?.isActive('fire_sale');
        const afford = this.points >= currentCost;
        const costLabel = isFireSale ? `${currentCost} PTS • FIRE SALE` : `${currentCost} PTS`;
        return {
          promptHtml: `<span class="key-cap">F</span> OPEN ORDNANCE LOCKER <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${costLabel}]</span>`,
          canTrigger: true,
          onTrigger: () => {
            if (ol.state !== 'idle') return;
            const costNow = this.getOrdnanceLockerCost();
            if (this.points < costNow) {
              this.sound.playError();
              return;
            }
            this.addPoints(-costNow);
            ol.state = 'rolling';
            ol.timer = 2.6;
            const excludedIds: WeaponId[] = this.loadout.map((w) => w.id);
            if (this.facility.overclockStation.storedWeapon) {
              excludedIds.push(this.facility.overclockStation.storedWeapon.id);
            }
            ol.rolledWeaponId = rollOrdnanceWeapon(excludedIds);
            ol.rolledIsPrototype = isPrototypeWeapon(ol.rolledWeaponId);
            ol.prototypeBeam.visible = false;
            this.sound.playLockerOpen();
          },
        };
      } else if (ol.state === 'ready' && ol.rolledWeaponId) {
        const wDef = WEAPON_DEFS[ol.rolledWeaponId];
        const protoTag = ol.rolledIsPrototype ? ' <span class="cost-tag">[PROTOTYPE]</span>' : '';
        return {
          promptHtml: `<span class="key-cap">F</span> TAKE ${wDef.name.toUpperCase()}${protoTag}`,
          canTrigger: true,
          onTrigger: () => {
            if (!ol.rolledWeaponId) return;
            const picked = ol.rolledWeaponId;
            const wasProto = ol.rolledIsPrototype;
            this.giveWeapon(picked);
            this.sound.playPurchase();
            this.showToast(
              wasProto
                ? `PROTOTYPE EQUIPPED: ${WEAPON_DEFS[picked].name.toUpperCase()}`
                : `EQUIPPED ${WEAPON_DEFS[picked].name.toUpperCase()}`
            );
            ol.state = 'idle';
            ol.rolledWeaponId = null;
            ol.rolledIsPrototype = false;
            ol.previewGroup.clear();
            ol.prototypeBeam.visible = false;
            ol.usesAtLocation += 1;
            if (ol.usesAtLocation >= 5) {
              this.relocateOrdnanceLocker();
            }
          },
        };
      }
      return null;
    });

    // 4. Timed Overclock Station (insert -> upgrade animation -> retrieve)
    const oc = this.facility.overclockStation;
    consider('overclock_station', oc.x, oc.z, 2.8, () => {
      if (!this.powerOn) {
        return {
          promptHtml: `OVERCLOCK STATION OFFLINE <span class="cost-tag cant-afford">[REQUIRES POWER]</span>`,
          canTrigger: false,
          onTrigger: () => this.sound.playError(),
        };
      }
      if (oc.state === 'upgrading' && oc.storedWeapon) {
        const wName = WEAPON_DEFS[oc.storedWeapon.id].name.toUpperCase();
        return {
          promptHtml: `OVERCLOCKING ${wName}... <span class="cost-tag">[${Math.max(0, oc.timer).toFixed(1)}s]</span>`,
          canTrigger: false,
          onTrigger: () => {},
        };
      }
      if (oc.state === 'ready' && oc.storedWeapon) {
        const upName = WEAPON_DEFS[oc.storedWeapon.id].overclock.name;
        return {
          promptHtml: `<span class="key-cap">F</span> TAKE ${upName}`,
          canTrigger: true,
          onTrigger: () => {
            if (!oc.storedWeapon) return;
            const upgraded = oc.storedWeapon;
            const desc = WEAPON_DEFS[upgraded.id].overclock.description;
            oc.storedWeapon = null;
            oc.state = 'idle';
            oc.timer = 0;
            oc.previewGroup.clear();
            this.giveWeaponInstance(upgraded);
            this.sound.playPurchase();
            this.showToast(`RETRIEVED ${WEAPON_DEFS[upgraded.id].overclock.name} — ${desc}`);
          },
        };
      }
      const cur = this.loadout[this.activeSlot];
      if (!cur) {
        return {
          promptHtml: `NO WEAPON EQUIPPED`,
          canTrigger: false,
          onTrigger: () => {},
        };
      }
      if (cur.overclocked) {
        return {
          promptHtml: `WEAPON ALREADY OVERCLOCKED MK-II`,
          canTrigger: false,
          onTrigger: () => {},
        };
      }
      const afford = this.points >= oc.cost;
      return {
        promptHtml: `<span class="key-cap">F</span> OVERCLOCK ${WEAPON_DEFS[cur.id].name.toUpperCase()} <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${oc.cost} PTS]</span>`,
        canTrigger: true,
        onTrigger: () => {
          if (oc.state !== 'idle') return;
          if (this.points < oc.cost) {
            this.sound.playError();
            return;
          }
          this.addPoints(-oc.cost);
          // Remove currently held weapon from loadout and store inside Overclock Station
          const [inserted] = this.loadout.splice(this.activeSlot, 1);
          this.activeSlot = Math.max(0, Math.min(this.activeSlot, this.loadout.length - 1));
          this.reloading = false;
          this.reloadTimer = 0;
          this.burstRemaining = 0;
          this.burstTimer = 0;
          this.rebuildViewmodel();

          oc.storedWeapon = inserted;
          oc.state = 'upgrading';
          oc.timer = 3.5;
          oc.previewGroup.clear();
          const m = buildWeaponMesh(inserted.id, false);
          m.scale.setScalar(1.35);
          oc.previewGroup.add(m);
          oc.previewGroup.position.set(0, 1.24, 0.16);
          this.sound.playOverclockStart();
          this.showToast(`OVERCLOCKING ${WEAPON_DEFS[inserted.id].name.toUpperCase()}...`);
        },
      };
    });

    // 5. Bio-Stim Dispensers (8 Tactical Enhancements; Solo Emergency Defib tracked separately with 3-purchase limit)
    for (const stim of this.facility.bioStims) {
      if (stim.disabled) continue;
      consider(stim.id, stim.x, stim.z, 2.5, () => {
        if (stim.id === 'emergency_defib' && this.gameMode === 'solo') {
          if (this.emergencyDefibPurchases >= 3 || this.defibMachineRemoved) {
            return {
              promptHtml: `EMERGENCY DEFIB DEPLETED <span class="cost-tag cant-afford">[3/3 USED]</span>`,
              canTrigger: false,
              onTrigger: () => this.sound.playError(),
            };
          }
          const afford = this.points >= stim.cost;
          const remainingBuys = 3 - this.emergencyDefibPurchases;
          return {
            promptHtml: `<span class="key-cap">F</span> BUY ${stim.shortName} (+1 SELF-REVIVE • ${remainingBuys} LEFT) <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${stim.cost} PTS]</span>`,
            canTrigger: true,
            onTrigger: () => {
              if (this.points < stim.cost || this.emergencyDefibPurchases >= 3) {
                this.sound.playError();
                return;
              }
              this.addPoints(-stim.cost);
              this.emergencyDefibPurchases += 1;
              this.soloRevivesLeft += 1;
              this.sound.playStimPurchase(stim.id);
              if (this.emergencyDefibPurchases >= 3) {
                this.setEmergencyDefibMachineRemoved(true);
                this.sound.playDefibMachineVanish();
                this.spawnImpactSparks(new THREE.Vector3(stim.x, 1.4, stim.z), 0x38d6f0, 24);
                this.showToast(`EMERGENCY DEFIB CHARGE ACQUIRED (${this.soloRevivesLeft}) — DISPENSER DECOMMISSIONED (3/3)`);
              } else {
                this.showToast(`EMERGENCY DEFIB CHARGE ACQUIRED (${this.soloRevivesLeft} ACTIVE • ${3 - this.emergencyDefibPurchases} PURCHASES LEFT)`);
              }
            },
          };
        }

        if (this.ownedStims.has(stim.id)) {
          return {
            promptHtml: `${stim.shortName} ACTIVE`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        if (stim.requiresPower && !this.powerOn) {
          return {
            promptHtml: `${stim.shortName} OFFLINE <span class="cost-tag cant-afford">[REQUIRES POWER]</span>`,
            canTrigger: false,
            onTrigger: () => this.sound.playError(),
          };
        }
        if (this.ownedStims.size >= this.maxOwnedStims) {
          return {
            promptHtml: `ENHANCEMENT LIMIT REACHED <span class="cost-tag cant-afford">[${this.ownedStims.size}/${this.maxOwnedStims}]</span>`,
            canTrigger: false,
            onTrigger: () => this.sound.playError(),
          };
        }
        const afford = this.points >= stim.cost;
        return {
          promptHtml: `<span class="key-cap">F</span> BUY ${stim.shortName} <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${stim.cost} PTS]</span>`,
          canTrigger: true,
          onTrigger: () => {
            if (this.points < stim.cost || this.ownedStims.size >= this.maxOwnedStims || this.ownedStims.has(stim.id)) {
              this.sound.playError();
              return;
            }
            this.addPoints(-stim.cost);
            this.ownedStims.add(stim.id);
            if (stim.id === 'vitality') {
              this.maxHealth = 250;
              this.health = 250;
            }
            this.sound.playStimPurchase(stim.id);
            this.showToast(`${stim.shortName}: ${stim.description.toUpperCase()}`);
          },
        };
      });
    }

    // 6. Wall-Buy Weapons
    for (const wb of this.facility.wallBuys) {
      consider(wb.id, wb.x, wb.z, 2.4, () => {
        const ownedIdx = this.loadout.findIndex((w) => w.id === wb.weaponId);
        const def = WEAPON_DEFS[wb.weaponId];
        if (ownedIdx !== -1) {
          const afford = this.points >= wb.ammoCost;
          return {
            promptHtml: `<span class="key-cap">F</span> REFILL ${def.name.toUpperCase()} AMMO <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${wb.ammoCost} PTS]</span>`,
            canTrigger: true,
            onTrigger: () => {
              if (this.points < wb.ammoCost) {
                this.sound.playError();
                return;
              }
              const w = this.loadout[ownedIdx];
              const stats = this.getStatsFor(w);
              if (w.mag === stats.magSize && w.reserve === stats.reserveMax) return;
              this.addPoints(-wb.ammoCost);
              w.mag = stats.magSize;
              w.reserve = stats.reserveMax;
              this.sound.playPurchase();
            },
          };
        } else {
          const afford = this.points >= wb.cost;
          return {
            promptHtml: `<span class="key-cap">F</span> BUY ${def.name.toUpperCase()} <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${wb.cost} PTS]</span>`,
            canTrigger: true,
            onTrigger: () => {
              if (this.points < wb.cost) {
                this.sound.playError();
                return;
              }
              this.addPoints(-wb.cost);
              this.giveWeapon(wb.weaponId);
              this.sound.playPurchase();
              this.showToast(`PURCHASED ${def.name.toUpperCase()}`);
            },
          };
        }
      });
    }

    // 7. Facility Quests (Easy Easter Egg: PROJECT ECHO), Traps & Buildables
    // 7a. PROJECT ECHO — Research Wing Terminal
    const echoTerm = this.facility.projectEcho.terminal;
    consider(echoTerm.id, echoTerm.x, echoTerm.z, 2.6, () => {
      if (this.echoCompleted) {
        return {
          promptHtml: `${echoTerm.label} <span class="cost-tag">[PROJECT ECHO COMPLETE]</span>`,
          canTrigger: false,
          onTrigger: () => {},
        };
      }
      if (!this.echoStarted) {
        return {
          promptHtml: `<span class="key-cap">F</span> ACCESS ${echoTerm.label}`,
          canTrigger: true,
          onTrigger: () => {
            this.startProjectEcho();
          },
        };
      }
      const foundCount = this.echoCluesFound.size;
      const totalClues = this.facility.projectEcho.clues.length;
      if (foundCount >= totalClues) {
        return {
          promptHtml: `<span class="key-cap">F</span> RESTORE ${echoTerm.label} <span class="cost-tag">[${foundCount}/${totalClues}]</span>`,
          canTrigger: true,
          onTrigger: () => {
            this.completeProjectEcho(false);
          },
        };
      }
      return {
        promptHtml: `<span class="key-cap">F</span> INSPECT ${echoTerm.label} <span class="cost-tag">[CLUES ${foundCount}/${totalClues}]</span>`,
        canTrigger: true,
        onTrigger: () => {
          this.sound.playEchoStatic();
          const missing = this.facility.projectEcho.clues
            .filter((c) => !this.echoCluesFound.has(c.id))
            .map((c) => c.zone.toUpperCase())
            .join(', ');
          this.showEchoLog(
            'PROJECT ECHO // ARCHIVE INCOMPLETE',
            `Missing facility records detected. Investigate remaining sectors: ${missing}.`,
            `PROGRESS: ${foundCount}/${totalClues} CLUES`,
            5.0,
            false
          );
        },
      };
    });

    // 7b. PROJECT ECHO — 3 Environmental Investigation Clues (any order, counted once each)
    for (const clue of this.facility.projectEcho.clues) {
      consider(clue.id, clue.x, clue.z, 2.4, () => {
        const found = this.echoCluesFound.has(clue.id);
        if (found) {
          return {
            promptHtml: `${clue.label} <span class="cost-tag">[LOGGED]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        if (!this.echoStarted) {
          return {
            promptHtml: `<span class="key-cap">F</span> INSPECT ${clue.label}`,
            canTrigger: true,
            onTrigger: () => {
              this.sound.playEchoStatic();
              this.showEchoLog(
                clue.header,
                'Encrypted reference to Echo-09. Locate the abandoned Research Terminal in Research Wing first.',
                'UNLINKED RECORD',
                4.8,
                false
              );
            },
          };
        }
        return {
          promptHtml: `<span class="key-cap">F</span> INSPECT ${clue.label}`,
          canTrigger: true,
          onTrigger: () => {
            this.discoverProjectEchoClue(clue.id);
          },
        };
      });
    }

    // 7c. Legacy Quest Dossiers (kept for future extensibility)
    for (const d of this.facility.questDossiers) {
      if (d.collected) continue;
      consider(d.id, d.x, d.z, 2.3, () => ({
        promptHtml: `<span class="key-cap">F</span> INSPECT ${d.label}`,
        canTrigger: true,
        onTrigger: () => {
          d.collected = true;
          d.mesh.visible = false;
          d.light.visible = false;
          this.addPoints(200);
          this.sound.playQuestStep();
          this.showToast(d.clueText);
        },
      }));
    }

    // 7b. Ordered Sequence Switches (Medium Easter Egg: Cryo Conduits I->II->III)
    for (const sw of this.facility.questSwitches) {
      consider(sw.id, sw.x, sw.z, 2.4, () => {
        if (sw.activated) {
          return {
            promptHtml: `${sw.label} [${sw.symbol}] <span class="cost-tag">[ALIGNED]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        return {
          promptHtml: `<span class="key-cap">F</span> ACTIVATE ${sw.label} [${sw.symbol}]`,
          canTrigger: true,
          onTrigger: () => {
            if (sw.questId !== 'quest_cryo_override') return;
            if (sw.orderIndex === this.cryoSequenceStep) {
              sw.activated = true;
              sw.indicatorMat.color.setHex(0x45d178);
              sw.indicatorMat.emissive.setHex(0x22dd66);
              sw.light.color.setHex(0x45d178);
              this.sound.playQuestStep();
              this.addPoints(250);
              this.cryoSequenceStep += 1;
              if (this.cryoSequenceStep >= 3) {
                this.cryoSequenceComplete = true;
                this.triggerQuestEncounter('quest_cryo_override');
              } else {
                this.showToast(`THERMAL CONDUIT ${sw.symbol} ALIGNED (${this.cryoSequenceStep}/3)`);
              }
            } else {
              this.sound.playError();
              for (const other of this.facility.questSwitches) {
                if (other.questId === sw.questId) {
                  other.activated = false;
                  other.indicatorMat.color.setHex(0xffaa22);
                  other.indicatorMat.emissive.setHex(0xff8811);
                }
              }
              this.cryoSequenceStep = 0;
              this.showToast('INCORRECT SEQUENCE — CONDUITS RESET! ALIGN I → II → III.');
            }
          },
        };
      });
    }

    // 7c. Secret Data / Resonance Nodes (Easy Easter Egg: Project Vortex Recovery)
    for (const core of this.facility.dataCores) {
      if (core.activated) continue;
      consider(core.id, core.x, core.z, 2.3, () => ({
        promptHtml: `<span class="key-cap">F</span> ACTIVATE ${core.label}`,
        canTrigger: true,
        onTrigger: () => {
          core.activated = true;
          core.mesh.visible = false;
          core.light.visible = false;
          this.dataCoresFound += 1;
          this.sound.playDataCore();
          this.addPoints(400);
          this.specialGrenadeType = 'pulse_lure';
          this.specialGrenades = Math.min(this.maxSpecialGrenades, this.specialGrenades + 1);
          if (this.dataCoresFound >= this.facility.dataCores.length) {
            this.sound.playQuestStep();
            this.showToast('ALL 3 RESONANCE NODES ACTIVE — DECODE BARRACKS VORTEX TERMINAL!');
          } else {
            this.showToast(`${core.label} ACTIVATED (${this.dataCoresFound}/${this.facility.dataCores.length})`);
          }
        },
      }));
    }

    // 7d. Quest Terminals (Easy Easter Egg: Barracks Vortex Terminal)
    for (const term of this.facility.questTerminals) {
      consider(term.id, term.x, term.z, 2.5, () => {
        if (term.activated) {
          return {
            promptHtml: `${term.label} <span class="cost-tag">[DECODED]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        if (term.questId === 'quest_vortex_pulse') {
          if (this.dataCoresFound < this.facility.dataCores.length) {
            return {
              promptHtml: `${term.label} LOCKED <span class="cost-tag cant-afford">[NODES ${this.dataCoresFound}/${this.facility.dataCores.length}]</span>`,
              canTrigger: false,
              onTrigger: () => this.sound.playError(),
            };
          }
          return {
            promptHtml: `<span class="key-cap">F</span> DECODE ${term.label}`,
            canTrigger: true,
            onTrigger: () => {
              term.activated = true;
              term.screenMat.color.setHex(0x45d178);
              term.screenMat.emissive.setHex(0x28b860);
              term.light.color.setHex(0x45d178);
              this.addPoints(300);
              this.sound.playQuestStep();
              this.triggerQuestEncounter('quest_vortex_pulse');
            },
          };
        }
        return null;
      });
    }

    // 7e. Future Quest Collectibles hook (preserved for future Main Story Quest)
    for (const col of this.facility.questCollectibles) {
      if (!col.unlocked || col.collected) continue;
      consider(col.id, col.x, col.z, 2.4, () => ({
        promptHtml: `<span class="key-cap">F</span> RECOVER ${col.label}`,
        canTrigger: true,
        onTrigger: () => {
          col.collected = true;
          col.mesh.visible = false;
          col.light.visible = false;
          this.addPoints(350);
          this.sound.playQuestStep();
          this.showToast(`${col.label} RECOVERED`);
        },
      }));
    }

    // 7f. Cryo-Coolant Valves (Medium Quest: Thermal Purge Protocol)
    for (const valve of this.facility.questValves) {
      consider(valve.id, valve.x, valve.z, 2.4, () => {
        if (valve.purged) {
          return {
            promptHtml: `${valve.label} PURGED`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        if (!this.powerOn) {
          return {
            promptHtml: `${valve.label} LOCKED <span class="cost-tag cant-afford">[REQUIRES POWER]</span>`,
            canTrigger: false,
            onTrigger: () => this.sound.playError(),
          };
        }
        return {
          promptHtml: `<span class="key-cap">F</span> PURGE ${valve.label}`,
          canTrigger: true,
          onTrigger: () => {
            valve.purged = true;
            valve.wheel.rotation.z = Math.PI * 1.5;
            valve.indicatorMat.color.setHex(0x6beeff);
            valve.indicatorMat.emissive.setHex(0x38d8ff);
            valve.light.color.setHex(0x6beeff);
            valve.light.intensity = 4.2;
            this.addPoints(250);
            this.sound.playValvePurge();
            this.spawnImpactSparks(new THREE.Vector3(valve.x, valve.y, valve.z), 0x9cf2ff, 12);

            const questValves = this.facility.questValves.filter((v) => v.questId === valve.questId);
            const purgedCount = questValves.filter((v) => v.purged).length;
            if (purgedCount >= questValves.length) {
              this.showToast('ALL 3 CRYO VALVES PURGED — ALIGN THERMAL CONDUITS I → II → III!');
            } else {
              this.showToast(`${valve.label} PURGED (${purgedCount}/${questValves.length})`);
            }
          },
        };
      });
    }

    // 7g. Prototype Fabrication / Containment Pedestals (Easy / Medium / Hard Rewards)
    for (const ped of this.facility.prototypePedestals) {
      consider(ped.id, ped.x, ped.z, 2.6, () => {
        const rewardDef = WEAPON_DEFS[ped.rewardWeaponId];
        if (ped.state === 'claimed' || this.claimedQuestRewards.has(ped.questId)) {
          return {
            promptHtml: `${ped.label} — PROTOTYPE CLAIMED`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        if (ped.state === 'calibrating') {
          return {
            promptHtml: `CALIBRATING ${rewardDef.name.toUpperCase()}... <span class="cost-tag">[${Math.max(0, ped.timer).toFixed(1)}s]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        if (ped.state === 'ready') {
          const alreadyOwned =
            this.loadout.some((w) => w.id === ped.rewardWeaponId) ||
            this.facility.overclockStation.storedWeapon?.id === ped.rewardWeaponId;
          if (alreadyOwned) {
            return {
              promptHtml: `ALREADY CARRYING ${rewardDef.name.toUpperCase()}`,
              canTrigger: false,
              onTrigger: () => this.sound.playError(),
            };
          }
          return {
            promptHtml: `<span class="key-cap">F</span> CLAIM ${rewardDef.name.toUpperCase()} <span class="cost-tag">[PROTOTYPE]</span>`,
            canTrigger: true,
            onTrigger: () => {
              if (this.claimedQuestRewards.has(ped.questId)) return;
              this.claimedQuestRewards.add(ped.questId);
              ped.state = 'claimed';
              ped.previewGroup.clear();
              ped.beamMesh.visible = false;
              ped.light.intensity = 1.0;
              this.giveWeapon(ped.rewardWeaponId);
              this.sound.playPrototypeRoll();
              this.spawnImpactSparks(new THREE.Vector3(ped.x, 1.5, ped.z), 0xffd84d, 16);
              this.showToast(`CLAIMED EXPERIMENTAL PROTOTYPE: ${rewardDef.name.toUpperCase()}!`);
            },
          };
        }

        return {
          promptHtml: `${ped.label} LOCKED <span class="cost-tag cant-afford">[COMPLETE QUEST]</span>`,
          canTrigger: false,
          onTrigger: () => this.sound.playError(),
        };
      });
    }

    // 8. Facility Traps (Electric Defense, Automated Turrets, Environmental Traps)
    if (this.trapMgr) {
      for (const trap of this.trapMgr.traps) {
        const buildTrapInteraction = () => {
          if (trap.requiresPower && !this.powerOn) {
            return {
              promptHtml: `${trap.name} OFFLINE <span class="cost-tag cant-afford">[REQUIRES POWER]</span>`,
              canTrigger: false,
              onTrigger: () => {
                this.sound.playError();
                this.devController?.log('warn', 'INTERACT', `Blocked "${trap.name}": facility power is offline.`);
              },
            };
          }
          if (trap.active) {
            const ammoStr = trap.kind === 'auto_turret' ? ` • ${trap.turretAmmo ?? 0} RDS` : '';
            return {
              promptHtml: `${trap.name} ACTIVE <span class="cost-tag">${Math.ceil(trap.activeTimer)}s${ammoStr}</span>`,
              canTrigger: false,
              onTrigger: () => {},
            };
          }
          if (trap.cooldownTimer > 0) {
            return {
              promptHtml: `${trap.name} RECHARGING <span class="cost-tag cant-afford">${Math.ceil(trap.cooldownTimer)}s</span>`,
              canTrigger: false,
              onTrigger: () => {
                this.sound.playError();
                this.devController?.log('warn', 'INTERACT', `Blocked "${trap.name}": recharging (${Math.ceil(trap.cooldownTimer)}s).`);
              },
            };
          }
          const afford = this.points >= trap.cost;
          return {
            promptHtml: `<span class="key-cap">F</span> ACTIVATE ${trap.name} <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${trap.cost} PTS]</span>`,
            canTrigger: true,
            onTrigger: () => {
              if (trap.active || trap.cooldownTimer > 0) return;
              if (this.points < trap.cost) {
                this.sound.playError();
                this.devController?.log('warn', 'INTERACT', `Insufficient points for "${trap.name}" (need ${trap.cost}, have ${this.points}).`);
                return;
              }
              this.addPoints(-trap.cost);
              if (this.trapMgr.activateTrap(trap)) {
                this.showToast(`${trap.name} ACTIVATED (${trap.duration}s)`);
                this.devController?.log('info', 'INTERACT', `Activated "${trap.name}" for ${trap.duration}s (-${trap.cost} pts).`);
              }
            },
          };
        };

        // Allow interacting at the trap console
        consider(trap.id, trap.consoleX, trap.consoleZ, 2.6, buildTrapInteraction);
        // Also allow interacting directly with the turret unit itself
        if (trap.kind === 'auto_turret') {
          consider(trap.id, trap.centerX, trap.centerZ, 2.6, buildTrapInteraction);
        }
      }
    }

    // 9. Buildable Parts Pickup, Workbenches & Deployed Buildables
    if (this.buildableMgr) {
      for (const part of this.buildableMgr.parts) {
        if (part.collected) continue;
        consider(part.id, part.x, part.z, 2.4, () => {
          const recipe = BUILDABLE_RECIPES[part.buildableId];
          return {
            promptHtml: `<span class="key-cap">F</span> COLLECT ${part.partName.toUpperCase()} <span class="cost-tag">[${recipe.shortName}]</span>`,
            canTrigger: true,
            onTrigger: () => {
              if (this.buildableMgr.collectPart(part)) {
                const count = this.buildableMgr.getCollectedCount(part.buildableId);
                const req = this.buildableMgr.getRequiredCount(part.buildableId);
                this.addPoints(150);
                this.spawnImpactSparks(new THREE.Vector3(part.x, part.y, part.z), recipe.accentColor, 10);
                this.showToast(
                  count >= req
                    ? `${recipe.name.toUpperCase()} READY TO CRAFT AT ANY WORKBENCH! (${count}/${req})`
                    : `COLLECTED ${part.partName.toUpperCase()} (${count}/${req} ${recipe.shortName})`
                );
                this.devController?.log('info', 'BUILDABLE', `Collected "${part.partName}" (${count}/${req} for ${recipe.name}).`);
              }
            },
          };
        });
      }

      for (const wb of this.facility.workbenches) {
        consider(wb.id, wb.x, wb.z, 2.6, () => {
          const readyId = ALL_BUILDABLE_IDS.find((id) => {
            if (!this.buildableMgr.canCraft(id)) return false;
            if (id === 'defensive_shield') return this.buildableMgr.shieldHp < this.buildableMgr.shieldMaxHp;
            return this.buildableMgr.deployableCharges < 2 || this.buildableMgr.activeDeployable !== id;
          });
          if (readyId) {
            const recipe = BUILDABLE_RECIPES[readyId];
            return {
              promptHtml: `<span class="key-cap">F</span> ASSEMBLE ${recipe.name.toUpperCase()} <span class="cost-tag">[WORKBENCH]</span>`,
              canTrigger: true,
              onTrigger: () => {
                if (this.buildableMgr.craftBuildable(readyId)) {
                  this.spawnImpactSparks(new THREE.Vector3(wb.x, 1.15, wb.z), recipe.accentColor, 16);
                  this.showToast(
                    readyId === 'defensive_shield'
                      ? `EQUIPPED ${recipe.name.toUpperCase()} (${this.buildableMgr.shieldMaxHp} DURABILITY)`
                      : `ASSEMBLED ${recipe.name.toUpperCase()} — PRESS [B] TO DEPLOY!`
                  );
                  this.devController?.log('info', 'BUILDABLE', `Assembled "${recipe.name}" at ${wb.label}.`);
                }
              },
            };
          }
          const summary = ALL_BUILDABLE_IDS.map(
            (id) => `${BUILDABLE_RECIPES[id].shortName} ${this.buildableMgr.getCollectedCount(id)}/${this.buildableMgr.getRequiredCount(id)}`
          ).join(' • ');
          return {
            promptHtml: `${wb.label} <span class="cost-tag">[${summary}]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        });
      }

      // Deployed Buildables: inspect active duration & allow picking back up into inventory
      for (const dep of this.buildableMgr.deployedDevices) {
        consider(`deployed_${dep.uid}`, dep.x, dep.z, 2.4, () => {
          const recipe = BUILDABLE_RECIPES[dep.id];
          return {
            promptHtml: `<span class="key-cap">F</span> RETRIEVE ${recipe.name.toUpperCase()} <span class="cost-tag">[${Math.ceil(dep.life)}s LEFT]</span>`,
            canTrigger: true,
            onTrigger: () => {
              if (this.buildableMgr.pickupDeployed(dep.uid)) {
                this.showToast(`RETRIEVED ${recipe.name.toUpperCase()} (+1 CHARGE)`);
                this.devController?.log('info', 'BUILDABLE', `Retrieved deployed "${recipe.name}".`);
              }
            },
          };
        });
      }
    }

    // 10. Window Barricade Repair (Hold E/F)
    for (const win of this.facility.windows) {
      if (win.planks >= win.maxPlanks) continue;
      consider(win.id, win.x, win.z, 2.4, () => {
        const repairPts = this.powerUpMgr?.isActive('double_points') ? 20 : 10;
        return {
          promptHtml: `<span class="key-cap">HOLD E/F</span> REPAIR BARRICADE (+${repairPts} PTS)`,
          canTrigger: true,
          holdMode: true,
          onTrigger: () => {
            if (win.repairCooldown <= 0 && win.planks < win.maxPlanks) {
              win.plankMeshes[win.planks].visible = true;
              win.planks += 1;
              win.repairCooldown = 0.55;
              this.addPoints(10);
              this.sound.playBarricadeRepair();
            }
          },
        };
      });
    }

    if (best !== null) {
      const chosen = best as InteractionChoice;
      const keyLabel = formatBindingCode(this.settings.keybinds.interact);
      if (keyLabel !== 'F') {
        chosen.promptHtml = chosen.promptHtml
          .replace(/<span class="key-cap">F<\/span>/g, `<span class="key-cap">${keyLabel}</span>`)
          .replace(/<span class="key-cap">HOLD E\/F<\/span>/g, `<span class="key-cap">HOLD ${keyLabel}</span>`);
      }
      return chosen;
    }
    return null;
  }

  private unlockPrototypePedestal(ped: FacilityMap['prototypePedestals'][number]): void {
    ped.state = 'ready';
    ped.timer = 0;
    ped.previewGroup.clear();
    const m = buildWeaponMesh(ped.rewardWeaponId, false);
    m.scale.setScalar(1.55);
    ped.previewGroup.add(m);
    ped.beamMesh.visible = true;
    ped.light.intensity = 10.5;
    this.sound.playQuestComplete();
    this.spawnImpactSparks(new THREE.Vector3(ped.x, 1.45, ped.z), 0xffd84d, 16);
    const protoCfg = getPrototypeConfig(ped.rewardWeaponId);
    if (protoCfg) {
      this.spawnImpactSparks(new THREE.Vector3(ped.x, 1.45, ped.z), protoCfg.accentColor, 16);
    }
  }

  private triggerQuestEncounter(questId: string): void {
    if (questId === 'quest_vortex_pulse') {
      this.vortexAmbushTriggered = true;
      this.vortexAmbushCleared = false;
      this.zombieMgr.spawnAgileSubjectAt(-3.5, -14.0, 0, Math.max(2, this.round), 'quest_vortex_pulse');
      this.zombieMgr.spawnAgileSubjectAt(3.5, -14.0, 0, Math.max(2, this.round), 'quest_vortex_pulse');
      this.sound.playAgileHiss();
      this.showToast('CONTAINMENT AMBUSH — ELIMINATE THE AGILE TEST SUBJECTS!');
    } else if (questId === 'quest_cryo_override') {
      this.cryoBossTriggered = true;
      this.cryoBossCleared = false;
      this.zombieMgr.spawnArmoredUnitAt(17.5, -21.5, 0, Math.max(3, this.round), 'quest_cryo_override');
      this.sound.playArmoredGroan();
      this.showToast('CRYO WARD BREACH — NEUTRALIZE THE ARMORED CONTAINMENT UNIT!');
    }
  }

  private onQuestEnemyEliminated(_pos: THREE.Vector3): void {
    // Check if any active Easy/Medium Quest Ambush / Guardian encounter has been cleared
    if (this.vortexAmbushTriggered && !this.vortexAmbushCleared) {
      const rem = this.zombieMgr.zombies.filter((z) => z.aiState !== 'DEAD' && z.questTag === 'quest_vortex_pulse').length;
      if (rem === 0) {
        this.vortexAmbushCleared = true;
        const ped = this.facility.prototypePedestals.find((p) => p.questId === 'quest_vortex_pulse');
        if (ped && ped.state === 'locked') this.unlockPrototypePedestal(ped);
        this.showToast('AMBUSH CLEARED — CLAIM VORTEX PULSE PISTOL IN BARRACKS!');
      }
    }
    if (this.cryoBossTriggered && !this.cryoBossCleared) {
      const rem = this.zombieMgr.zombies.filter((z) => z.aiState !== 'DEAD' && z.questTag === 'quest_cryo_override').length;
      if (rem === 0) {
        this.cryoBossCleared = true;
        const ped = this.facility.prototypePedestals.find((p) => p.questId === 'quest_cryo_override');
        if (ped && ped.state === 'locked') this.unlockPrototypePedestal(ped);
        this.showToast('HEAVY SUBJECT NEUTRALIZED — CLAIM CRYO-VORTEX PROJECTOR IN RESEARCH WING!');
      }
    }
  }

  private showEchoLog(head: string, body: string, meta: string, duration = 6.5, isComplete = false): void {
    this.elEchoHead.textContent = head;
    this.elEchoBody.textContent = body;
    this.elEchoMeta.textContent = meta;
    this.elEchoLog.classList.toggle('complete', isComplete);
    this.elEchoLog.classList.add('visible');
    this.echoLogTimer = duration;
  }

  private getProjectEchoState(): ProjectEchoRuntimeState {
    const term = this.facility.projectEcho.terminal;
    return {
      started: this.echoStarted,
      completed: this.echoCompleted,
      rewardGranted: this.echoRewardGranted,
      cluesFoundCount: this.echoCluesFound.size,
      totalClues: this.facility.projectEcho.clues.length,
      cluesFoundIds: Array.from(this.echoCluesFound),
      clues: this.facility.projectEcho.clues.map((c) => ({
        id: c.id,
        label: c.label,
        zone: c.zone,
        found: this.echoCluesFound.has(c.id),
        x: c.teleportPos.x,
        z: c.teleportPos.z,
        yaw: c.teleportPos.yaw,
      })),
      terminalPos: { x: term.x, z: term.z + 1.55, yaw: 0 },
    };
  }

  private startProjectEcho(silent = false): void {
    if (this.echoStarted) return;
    this.echoStarted = true;
    this.facility.projectEcho.terminal.updateScreen('active', this.echoCluesFound.size);
    if (!silent) {
      this.sound.playEchoStatic();
      this.showEchoLog(
        'RESEARCH TERMINAL // CORRUPTED TRANSMISSION',
        '"...Echo resonance test interrupted... archive fragmented across Research Wing, Military Barracks, and Power Station..."',
        `PROJECT ECHO STARTED — CLUES ${this.echoCluesFound.size}/3`,
        7.0,
        false
      );
      this.showToast('PROJECT ECHO ACTIVATED (0/3 CLUES)');
    }
    this.updateHUD();
  }

  private discoverProjectEchoClue(clueId: ProjectEchoClueId, silent = false): boolean {
    const clue = this.facility.projectEcho.clues.find((c) => c.id === clueId);
    if (!clue) return false;
    if (!this.echoStarted) {
      this.echoStarted = true;
    }
    if (this.echoCluesFound.has(clueId)) return false;

    this.echoCluesFound.add(clueId);
    // Dim the clue indicator to subtle emerald once logged
    clue.indicatorMat.color.setHex(0x3ce882);
    clue.indicatorMat.emissive.setHex(0x1f9e52);
    clue.indicatorMat.emissiveIntensity = 0.7;

    const foundCount = this.echoCluesFound.size;
    const total = this.facility.projectEcho.clues.length;
    this.facility.projectEcho.terminal.updateScreen(this.echoCompleted ? 'complete' : 'active', foundCount);

    if (!silent) {
      this.sound.playEchoClue();
      const nextHint =
        foundCount >= total
          ? `PROJECT ECHO: ${foundCount}/${total} CLUES — RETURN TO RESEARCH TERMINAL`
          : `PROJECT ECHO: ${foundCount}/${total} CLUES DISCOVERED`;
      this.showEchoLog(clue.header, clue.message, nextHint, 7.0, false);
      this.showToast(nextHint);
    }
    this.updateHUD();
    return true;
  }

  private completeProjectEcho(forceAllClues = false): void {
    if (this.echoCompleted) return;
    if (forceAllClues) {
      this.echoStarted = true;
      for (const c of this.facility.projectEcho.clues) {
        if (!this.echoCluesFound.has(c.id)) {
          this.discoverProjectEchoClue(c.id, true);
        }
      }
    }
    if (!this.echoStarted || this.echoCluesFound.size < this.facility.projectEcho.clues.length) {
      return;
    }

    this.echoCompleted = true;
    this.claimedQuestRewards.add('quest_project_echo');
    this.facility.projectEcho.terminal.updateScreen('complete', this.echoCluesFound.size);

    if (!this.echoRewardGranted) {
      this.echoRewardGranted = true;
      this.addPoints(500);
    }

    this.sound.playEchoComplete();
    this.showEchoLog(
      'PROJECT ECHO // ARCHIVE RESTORED',
      'FINAL LOG: Dr. Vance and Col. Harrow tripped the main breaker at 03:17 to contain the Echo resonance anomaly before evacuating.',
      'PROJECT ECHO COMPLETED • +500 BONUS POINTS',
      8.5,
      true
    );
    this.showToast('PROJECT ECHO COMPLETED • +500 BONUS POINTS');
    this.updateHUD();
  }

  private resetProjectEcho(silent = false): void {
    this.echoStarted = false;
    this.echoCluesFound.clear();
    this.echoCompleted = false;
    this.echoRewardGranted = false;
    this.echoLogTimer = 0;
    this.claimedQuestRewards.delete('quest_project_echo');
    this.elEchoLog.classList.remove('visible', 'complete');

    const term = this.facility?.projectEcho?.terminal;
    if (term) {
      term.updateScreen('corrupted', 0);
    }
    const clueColors: Record<ProjectEchoClueId, number> = {
      echo_clue_research: 0x45d8ff,
      echo_clue_barracks: 0xf4b242,
      echo_clue_power: 0xff8f38,
    };
    if (this.facility?.projectEcho?.clues) {
      for (const c of this.facility.projectEcho.clues) {
        const col = clueColors[c.id];
        c.indicatorMat.color.setHex(col);
        c.indicatorMat.emissive.setHex(col);
        c.indicatorMat.emissiveIntensity = 1.6;
      }
    }
    if (!silent) {
      this.showToast('PROJECT ECHO RESET');
      this.updateHUD();
    }
  }

  private getQuestStates(): QuestRuntimeState[] {
    const def = PROTOTYPE_QUEST_DEFS.quest_project_echo;
    const foundResearch = this.echoCluesFound.has('echo_clue_research');
    const foundBarracks = this.echoCluesFound.has('echo_clue_barracks');
    const foundPower = this.echoCluesFound.has('echo_clue_power');
    const cluesCount = this.echoCluesFound.size;
    const totalClues = this.facility.projectEcho.clues.length;

    const flags = [this.echoStarted, foundResearch, foundBarracks, foundPower, this.echoCompleted];
    const stages: QuestStageStatus[] = def.steps.map((s, idx) => ({
      id: s.id,
      label: s.label,
      zone: s.zone,
      status: flags[idx]
        ? 'done'
        : idx === 0
          ? 'active'
          : idx >= 1 && idx <= 3
            ? this.echoStarted
              ? 'active'
              : 'locked'
            : cluesCount >= totalClues
              ? 'active'
              : 'locked',
      teleportPos: s.teleportPos,
    }));

    const statusLabel = this.echoCompleted
      ? 'COMPLETED — ARCHIVE RESTORED (+500 PTS)'
      : !this.echoStarted
        ? 'ACCESS RESEARCH TERMINAL (RESEARCH WING)'
        : cluesCount >= totalClues
          ? `RETURN TO RESEARCH TERMINAL (${cluesCount}/${totalClues})`
          : `INVESTIGATE FACILITY CLUES (${cluesCount}/${totalClues})`;

    return [
      {
        id: def.id,
        title: def.title,
        difficulty: def.difficulty,
        rewardWeaponId: def.rewardWeaponId,
        rewardLabel: def.rewardLabel,
        discovered: this.echoStarted || this.echoCompleted,
        stepIndex: cluesCount,
        totalSteps: totalClues,
        progressCount: cluesCount,
        progressTarget: totalClues,
        statusLabel,
        completed: this.echoCompleted,
        rewardClaimed: this.echoRewardGranted,
        stages,
      },
    ];
  }

  private relocateOrdnanceLocker(): void {
    const ol = this.facility.ordnanceLocker;
    ol.locationIndex = (ol.locationIndex + 1) % this.facility.ordnanceLocations.length;
    const next = this.facility.ordnanceLocations[ol.locationIndex];
    ol.x = next.x;
    ol.z = next.z;
    ol.facing = next.facing;
    ol.usesAtLocation = 0;
    ol.root.position.set(next.x, 0, next.z);
    ol.root.rotation.y = next.facing;
    this.updateOrdnanceCollider(next.x, next.z, next.facing);
    this.navGrid.setColliders(this.facility.colliders, this.openDoors);
    this.showToast(`ORDNANCE LOCKER RELOCATED TO ${next.zone.toUpperCase()}`);
  }

  private stepSimulation(dt: number): void {
    if (!this.ready) return;

    // Title screen slow atmospheric camera pan inside Starting Lab
    if (this.screen === 'title') {
      this.titleTime += dt;
      this.camera.position.set(
        Math.sin(this.titleTime * 0.25) * 2.2,
        1.75 + Math.sin(this.titleTime * 0.5) * 0.08,
        3.6 + Math.cos(this.titleTime * 0.2) * 0.8
      );
      this.camera.lookAt(0, 1.5, -6.5);
      this.updateAtmosphere(dt);
      return;
    }

    if (this.screen !== 'playing' || this.devPanelOpen) return;

    this.timeSurvived += dt;
    if (this.echoLogTimer > 0) {
      this.echoLogTimer = Math.max(0, this.echoLogTimer - dt);
      if (this.echoLogTimer === 0) {
        this.elEchoLog.classList.remove('visible');
      }
    }
    this.updateAtmosphere(dt);
    this.updateDoorsAndMachines(dt);
    this.updatePlayer(dt);
    this.powerUpMgr.update(
      dt,
      this.playerX,
      this.playerZ,
      !this.downed,
      (drop) => this.collectPowerUp(drop),
      (expired) => {
        if (expired === 'fire_sale') {
          this.showToast('FIRE SALE ENDED — ORDNANCE LOCKER PRICES RESTORED');
        }
      }
    );
    this.updateWeaponsAndVfx(dt);
    this.updateRoundsAndZombies(dt);
    const wallLos = (x1: number, z1: number, x2: number, z2: number) =>
      this.navGrid.hasLineOfSight(x1, z1, x2, z2, 0.08, true);
    if (this.trapMgr) {
      this.trapMgr.update(
        dt,
        this.timeSurvived,
        this.zombieMgr,
        this.playerX,
        this.playerZ,
        (dmg) => this.onPlayerDamaged(dmg),
        (ev) => {
          this.kills += 1;
          this.addPoints(50);
          if (ev.enemyType === 'ember_hound') this.lastHoundKillPos = ev.pos.clone();
          this.onQuestEnemyEliminated(ev.pos);
          this.maybeDropPowerUpFromKill(ev.canDrop, ev.dropPos);
        },
        (from, to, col) => this.spawnTracer(from, to, col),
        (pos, col, cnt) => this.spawnImpactSparks(pos, col, cnt),
        wallLos
      );
    }
    if (this.buildableMgr) {
      this.buildableMgr.update(
        dt,
        this.timeSurvived,
        this.zombieMgr,
        (ev) => {
          this.kills += 1;
          this.addPoints(60);
          if (ev.enemyType === 'ember_hound') this.lastHoundKillPos = ev.pos.clone();
          this.onQuestEnemyEliminated(ev.pos);
          this.maybeDropPowerUpFromKill(ev.canDrop, ev.dropPos);
        },
        (from, to, col) => this.spawnTracer(from, to, col),
        (pos, col, cnt) => this.spawnImpactSparks(pos, col, cnt),
        wallLos
      );
    }
    this.bossMgr?.update(dt);
    this.updateDebugProjectileVisuals();
    this.updateHUD();

    this.interactPressedThisFrame = false;
  }

  private updateAtmosphere(dt: number): void {
    const t = performance.now() * 0.001;
    const gfx = this.settings.graphics;
    const isPotato = gfx.preset === 'potato' || (gfx.lightingQuality === 'low' && gfx.effectsQuality === 'off');

    // Smooth atmospheric transition for Ember Hound special rounds (0 = normal, 1 = fiery fog/lighting)
    const targetAtmo = this.screen === 'playing' && this.isSpecialRound ? 1 : 0;
    const blendRate = targetAtmo > this.specialAtmoBlend ? 0.65 : 0.45;
    if (this.specialAtmoBlend < targetAtmo) {
      this.specialAtmoBlend = Math.min(targetAtmo, this.specialAtmoBlend + dt * blendRate);
    } else if (this.specialAtmoBlend > targetAtmo) {
      this.specialAtmoBlend = Math.max(targetAtmo, this.specialAtmoBlend - dt * blendRate);
    }
    const ab = this.specialAtmoBlend;

    // Update zone-specific ambient audio
    const refX = this.camera.position.x;
    const refZ = this.camera.position.z;
    const curZone = this.facility.getZoneAt(refX, refZ);
    this.sound.updateZoneAmbience(curZone, this.powerOn, dt);

    // Phase 4.1: Continuous global lighting, doorway/exterior blending, light-leak prevention & exposure adaptation
    if (this.lightingCtrl) {
      this.lightingCtrl.update(dt, refX, refZ, this.powerOn, ab, gfx, t);
    }
    const extBlend = this.lightingCtrl ? this.lightingCtrl.getExteriorBlend() : curZone === 'exterior' ? 1 : 0;

    // Rotate reactor core, data cores & unlocked quest collectibles (skip distant decorative motion on Low/Potato)
    const decoDistSq = isPotato ? 16 * 16 : gfx.effectsQuality === 'low' ? 22 * 22 : 1e9;
    const rDx = this.facility.reactorRing.position.x - refX;
    const rDz = this.facility.reactorRing.position.z - refZ;
    if (rDx * rDx + rDz * rDz <= decoDistSq) {
      this.facility.reactorRing.rotation.y += dt * (this.powerOn ? 1.4 : 0.35);
      this.facility.reactorRing.rotation.x = Math.sin(t * 0.9) * 0.25;
    }
    for (let i = 0; i < this.facility.dataCores.length; i++) {
      const core = this.facility.dataCores[i];
      if (!core.activated) {
        const dx = core.x - refX;
        const dz = core.z - refZ;
        if (dx * dx + dz * dz <= decoDistSq) {
          core.mesh.rotation.y += dt * 1.8;
          core.mesh.position.y = core.y + Math.sin(t * 2.6 + core.x) * 0.08;
        }
      }
    }
    for (let i = 0; i < this.facility.questCollectibles.length; i++) {
      const col = this.facility.questCollectibles[i];
      if (col.unlocked && !col.collected) {
        const dx = col.x - refX;
        const dz = col.z - refZ;
        if (dx * dx + dz * dz <= decoDistSq) {
          col.mesh.rotation.y += dt * 2.2;
          col.mesh.rotation.x = Math.sin(t * 2.2 + col.z) * 0.3;
          col.mesh.position.y = col.y + Math.sin(t * 3.0 + col.x) * 0.09;
        }
      }
    }

    // Gentle floating indoor dust drift (softly fades outdoors so exterior mist/ash stay clean)
    if (this.facility.dustPoints.visible) {
      this.facility.dustPoints.rotation.y += dt * (0.012 + ab * 0.028);
      const dustMat = this.facility.dustPoints.material as THREE.PointsMaterial;
      dustMat.color.copy(this.facility.hemiLight.color).lerp(this.atmoSpecialDustCol, ab);
      dustMat.size = THREE.MathUtils.lerp(0.052, 0.075, ab);
      const indoorFactor = 1.0 - extBlend * 0.72;
      dustMat.opacity = THREE.MathUtils.lerp(0.36, 0.68, ab) * indoorFactor;
    }

    // Outdoor atmospheric weather (light falling ash & low-lying drifting mist) smoothly blended near exterior portals
    if (this.exteriorWeather) {
      this.exteriorWeather.update(dt, refZ, ab, extBlend, this.powerOn);
    }
  }

  private updateDoorsAndMachines(dt: number): void {
    for (const d of this.facility.doors) {
      if (d.open && d.openProgress < 1) {
        d.openProgress = Math.min(1, d.openProgress + dt * 1.35);
        d.mesh.position.y = d.openProgress * 3.1;
      }
    }

    for (const win of this.facility.windows) {
      if (win.repairCooldown > 0) {
        win.repairCooldown = Math.max(0, win.repairCooldown - dt);
      }
    }

    // Bio-Stim power-on surge animation
    for (const stim of this.facility.bioStims) {
      if (stim.powerPulse && stim.powerPulse > 0) {
        stim.powerPulse = Math.max(0, stim.powerPulse - dt * 0.85);
        const surge = Math.sin(stim.powerPulse * Math.PI * 3) * 0.5 + 0.5;
        if (stim.pointLight) stim.pointLight.intensity = 4.2 + surge * 5.0 * stim.powerPulse;
        if (stim.glowMat) stim.glowMat.emissiveIntensity = 2.4 + surge * 3.2 * stim.powerPulse;
      }
    }

    // Overclock Station timed forge animation
    const oc = this.facility.overclockStation;
    if (oc.state === 'upgrading' && oc.storedWeapon) {
      oc.timer -= dt;
      const progress = 1 - Math.max(0, oc.timer / 3.5);
      oc.previewGroup.rotation.y += dt * (4.5 + progress * 8.0);
      oc.previewGroup.position.y = 1.24 + Math.sin(progress * Math.PI) * 0.22;
      oc.light.intensity = 6.5 + Math.sin(progress * Math.PI * 10) * 4.5 + progress * 5.0;
      if (Math.random() < dt * 10) {
        this.spawnImpactSparks(new THREE.Vector3(oc.x, 1.35, oc.z + 0.16), 0x38e8ff, 2);
      }
      if (oc.timer <= 0) {
        oc.storedWeapon.overclocked = true;
        if (oc.storedWeapon.id === 'm9_pistol') {
          this.startingPistolOverclocked = true;
        }
        const stats = this.getStatsFor(oc.storedWeapon);
        oc.storedWeapon.mag = stats.magSize;
        oc.storedWeapon.reserve = stats.reserveMax;
        oc.state = 'ready';
        oc.timer = 20.0;
        oc.previewGroup.clear();
        const upMesh = buildWeaponMesh(oc.storedWeapon.id, true);
        upMesh.scale.setScalar(1.45);
        oc.previewGroup.add(upMesh);
        oc.previewGroup.position.set(0, 1.38, 0.28);
        oc.light.intensity = 10.0;
        this.sound.playOverclockReady();
        this.showToast(`OVERCLOCK READY — RETRIEVE ${stats.displayName}!`);
      }
    } else if (oc.state === 'ready' && oc.storedWeapon) {
      oc.timer -= dt;
      oc.previewGroup.rotation.y += dt * 1.8;
      oc.previewGroup.position.y = 1.38 + Math.sin(this.timeSurvived * 3.5) * 0.05;
      oc.light.intensity = 7.5 + Math.sin(this.timeSurvived * 6.0) * 1.5;
      if (oc.timer <= 0) {
        // Auto-return upgraded weapon so player never loses a 5000-pt investment
        const upgraded = oc.storedWeapon;
        oc.storedWeapon = null;
        oc.state = 'idle';
        oc.previewGroup.clear();
        oc.light.intensity = this.powerOn ? 6.5 : 0.4;
        this.giveWeaponInstance(upgraded);
        this.showToast(`AUTO-RETURNED ${WEAPON_DEFS[upgraded.id].overclock.name}`);
      }
    }

    // Prototype Fabrication / Containment Pedestals animation
    for (const ped of this.facility.prototypePedestals) {
      if (ped.state === 'calibrating') {
        ped.timer -= dt;
        const progress = 1 - Math.max(0, ped.timer / 4.0);
        ped.ringMesh.rotation.z += dt * (4.0 + progress * 10.0);
        ped.light.intensity = 8.0 + Math.sin(progress * Math.PI * 14) * 4.5 + progress * 6.0;
        if (Math.random() < dt * 10) {
          this.spawnImpactSparks(new THREE.Vector3(ped.x, 1.4, ped.z), 0xc05cff, 2);
        }
        if (ped.timer <= 0) {
          this.unlockPrototypePedestal(ped);
          this.showToast(`FABRICATION COMPLETE — CLAIM ${WEAPON_DEFS[ped.rewardWeaponId].name.toUpperCase()}!`);
        }
      } else if (ped.state === 'ready') {
        ped.previewGroup.rotation.y += dt * 1.9;
        ped.previewGroup.position.y = 1.48 + Math.sin(this.timeSurvived * 3.2) * 0.06;
        ped.ringMesh.rotation.z += dt * 1.8;
        ped.light.intensity = 9.5 + Math.sin(this.timeSurvived * 5.0) * 2.0;
      }
    }

    // Ordnance Locker animation
    const ol = this.facility.ordnanceLocker;
    const displayPool = getOrdnanceDisplayPoolIds();
    if (ol.state === 'rolling') {
      ol.timer -= dt;
      if (ol.lid) ol.lid.rotation.x = THREE.MathUtils.lerp(ol.lid.rotation.x, -1.45, Math.min(1, dt * 6));
      // Cycle preview mesh rapidly (only locker-eligible weapons)
      const tickBucket = Math.floor(ol.timer * 7);
      if (ol.previewGroup.userData.lastBucket !== tickBucket) {
        ol.previewGroup.userData.lastBucket = tickBucket;
        ol.previewGroup.clear();
        const randId = displayPool[Math.abs(tickBucket) % displayPool.length];
        const m = buildWeaponMesh(randId, false);
        m.scale.setScalar(1.35);
        ol.previewGroup.add(m);
        this.sound.playLockerTick();
      }
      ol.previewGroup.position.y = 0.85 + (1 - Math.max(0, ol.timer / 2.6)) * 0.45;
      ol.previewGroup.rotation.y += dt * 3.5;

      if (ol.timer <= 0 && ol.rolledWeaponId) {
        ol.state = 'ready';
        ol.timer = 12.0; // 12s to claim
        ol.previewGroup.clear();
        const finalMesh = buildWeaponMesh(ol.rolledWeaponId, false);
        finalMesh.scale.setScalar(ol.rolledIsPrototype ? 1.55 : 1.45);
        ol.previewGroup.add(finalMesh);
        if (ol.rolledIsPrototype) {
          ol.prototypeBeam.visible = true;
          const protoCfg = getPrototypeConfig(ol.rolledWeaponId);
          const accentHex = protoCfg ? protoCfg.accentColor : 0x38f2ff;
          (ol.prototypeBeam.material as THREE.MeshBasicMaterial).color.setHex(0xffd84d);
          this.sound.playPrototypeRoll();
          this.spawnImpactSparks(new THREE.Vector3(ol.x, 1.35, ol.z), 0xffd84d, 20);
          this.spawnImpactSparks(new THREE.Vector3(ol.x, 1.35, ol.z), accentHex, 18);
          this.showToast(`EXPERIMENTAL PROTOTYPE ROLLED: ${WEAPON_DEFS[ol.rolledWeaponId].name.toUpperCase()}!`);
        } else {
          ol.prototypeBeam.visible = false;
          this.sound.playPurchase();
        }
      }
    } else if (ol.state === 'ready') {
      ol.timer -= dt;
      ol.previewGroup.rotation.y += dt * (ol.rolledIsPrototype ? 2.4 : 1.6);
      if (ol.rolledIsPrototype) {
        ol.previewGroup.position.y = 1.32 + Math.sin(this.timeSurvived * 4.5) * 0.05;
        ol.prototypeBeam.rotation.y += dt * 2.0;
        if (Math.random() < dt * 8) {
          const protoCfg = ol.rolledWeaponId ? getPrototypeConfig(ol.rolledWeaponId) : null;
          this.spawnImpactSparks(
            new THREE.Vector3(ol.x, 1.25, ol.z),
            Math.random() < 0.5 ? 0xffd84d : protoCfg?.accentColor ?? 0x38f2ff,
            1
          );
        }
      }
      if (ol.timer <= 0) {
        ol.state = 'idle';
        ol.rolledWeaponId = null;
        ol.rolledIsPrototype = false;
        ol.previewGroup.clear();
        ol.prototypeBeam.visible = false;
      }
    } else {
      ol.prototypeBeam.visible = false;
      if (ol.lid) ol.lid.rotation.x = THREE.MathUtils.lerp(ol.lid.rotation.x, 0, Math.min(1, dt * 6));
    }
    if (ol.state === 'ready' && ol.rolledIsPrototype) {
      // Shimmering golden-cyan prototype spotlight aura
      const pulse = Math.sin(this.timeSurvived * 7.0) * 0.5 + 0.5;
      ol.light.color.setHex(0xffd84d).lerp(new THREE.Color(0x38f2ff), pulse * 0.55);
      ol.light.intensity = 10.5 + pulse * 4.5;
    } else if (this.powerUpMgr?.isActive('fire_sale')) {
      ol.light.color.setHex(0xc06bff);
      ol.light.intensity = 7.5 + Math.sin(this.timeSurvived * 8.0) * 2.5;
    } else {
      ol.light.color.setHex(0xffaa33);
      ol.light.intensity = ol.state === 'idle' ? 3.5 : 6.0;
    }
  }

  private updatePlayer(dt: number): void {
    // Pure PC Keyboard & Mouse directional input (rebindable via Settings)
    let inF = 0;
    let inR = 0;
    if (this.isActionHeld('moveForward') || this.activeInputs.has('ArrowUp')) inF += 1;
    if (this.isActionHeld('moveBack') || this.activeInputs.has('ArrowDown')) inF -= 1;
    if (this.isActionHeld('moveRight') || this.activeInputs.has('ArrowRight')) inR += 1;
    if (this.isActionHeld('moveLeft') || this.activeInputs.has('ArrowLeft')) inR -= 1;
    const moving = Math.hypot(inF, inR) > 0.05;
    const interactHeld = this.isActionHeld('interact');

    // Explosion camera shake decay
    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraShakeTimer > 0) {
      this.cameraShakeTimer = Math.max(0, this.cameraShakeTimer - dt);
      const decay = this.cameraShakeTimer / 0.32;
      const amp = this.cameraShakeIntensity * decay;
      shakeX = (Math.random() - 0.5) * 2 * amp;
      shakeY = (Math.random() - 0.5) * 2 * amp;
    }

    // Downed State, Crawling & Emergency Defib Solo Automatic Self-Revive
    if (this.downed) {
      this.downedTimer -= dt;
      const autoReviveDuration = 5.5;
      if (this.downedWithDefib) {
        this.reviveProgress = Math.min(1, this.reviveProgress + dt / autoReviveDuration);
      } else if (interactHeld) {
        this.reviveProgress = Math.min(1, this.reviveProgress + dt * 0.30);
      } else {
        this.reviveProgress = Math.max(0, this.reviveProgress - dt * 0.22);
      }

      const pct = Math.round(this.reviveProgress * 100);
      this.elDownedActionText.textContent = this.downedWithDefib
        ? `EMERGENCY DEFIB AUTO-REVIVING... ${pct}% (${this.soloRevivesLeft} CHARGES LEFT)`
        : `HOLD [${formatBindingCode(this.settings.keybinds.interact)}] TO REVIVE... ${pct}%`;
      this.elDownedTimer.textContent = `${Math.max(0, this.downedTimer).toFixed(1)}s`;
      this.elReviveFill.style.width = `${pct}%`;

      if (this.reviveProgress >= 1) {
        this.completeSelfRevive();
        return;
      } else if (this.downedTimer <= 0) {
        this.lastStandActive = false;
        this.triggerGameOver();
        return;
      }

      // Functional slow crawling movement while downed
      const crawlSpeed = 1.85;
      if (moving) {
        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        forward.y = 0;
        if (forward.lengthSq() > 1e-6) {
          forward.normalize();
          const right = new THREE.Vector3().crossVectors(forward, THREE.Object3D.DEFAULT_UP).normalize();
          const moveVec = new THREE.Vector3()
            .addScaledVector(forward, inF)
            .addScaledVector(right, inR);
          if (moveVec.lengthSq() > 1) moveVec.normalize();

          const nextX = this.playerX + moveVec.x * crawlSpeed * dt;
          const nextZ = this.playerZ + moveVec.z * crawlSpeed * dt;
          const [rx, rz] = resolveCircleColliders(nextX, nextZ, 0.42, this.facility.colliders, this.openDoors);
          this.playerX = rx;
          this.playerZ = rz;
          this.bobPhase += dt * 4.5;
        }
      }

      // Normal physical body-to-body separation while crawling
      const [cx, cz] = this.zombieMgr.resolvePlayerVsZombies(
        this.playerX,
        this.playerZ,
        dt,
        this.facility.colliders,
        this.openDoors
      );
      this.playerX = cx;
      this.playerZ = cz;

      // Smoothly lower camera to crawling height with subtle crawl sway
      this.playerY = THREE.MathUtils.lerp(this.playerY, 0.62, Math.min(1, dt * 8));
      const crawlBob = moving ? Math.sin(this.bobPhase) * 0.02 : 0;
      this.camera.position.set(this.playerX + shakeX, this.playerY + crawlBob + shakeY, this.playerZ);

      // Ease out ADS while downed
      this.adsBlend = THREE.MathUtils.lerp(this.adsBlend, 0, Math.min(1, dt * 10));
      this.applySettings();
      if (Math.abs(this.camera.fov - this.settings.fov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.settings.fov, Math.min(1, dt * 10));
        this.camera.updateProjectionMatrix();
      }
      this.elCrosshair.style.opacity = '0.9';
      this.elInteract.classList.remove('visible');

      // Allow firing Last Stand dual pistols freely while automatically self-reviving
      if (this.isActionHeld('shoot') && !this.fireTriggerConsumed) {
        this.fireCurrentWeapon();
        this.fireTriggerConsumed = true;
      }
      return;
    }

    // Post-revive brief recovery window countdown
    if (this.reviveRecoveryTimer > 0) {
      this.reviveRecoveryTimer = Math.max(0, this.reviveRecoveryTimer - dt);
    }

    // Health regeneration after 4s without damage
    if (this.healthRegenDelay > 0) {
      this.healthRegenDelay = Math.max(0, this.healthRegenDelay - dt);
    } else if (this.health < this.maxHealth) {
      const regenRate = this.maxHealth > 100 ? 38 : 22;
      this.health = Math.min(this.maxHealth, this.health + regenRate * dt);
    }

    // Tactical Dive recovery countdown & animation blend
    if (this.diveRecoveryTimer > 0) {
      this.diveRecoveryTimer = Math.max(0, this.diveRecoveryTimer - dt);
    }
    this.diveAnimBlend = THREE.MathUtils.lerp(
      this.diveAnimBlend,
      this.diving ? 1 : 0,
      Math.min(1, dt * (this.diving ? 14 : 10))
    );

    const activeInst = this.loadout[this.activeSlot] ?? null;
    const activeStats = activeInst ? this.getStatsFor(activeInst) : null;
    const isAds =
      !this.isDualWieldActive() &&
      (this.adsOverride || this.isActionHeld('ads')) &&
      activeInst !== null &&
      !this.cookingFrag &&
      !this.diving;

    // Developer Mode Flight & Noclip movement (strictly disabled outside Developer Mode)
    if (this.devModeActive && (this.devFlightMode || this.devNoclipMode)) {
      const boost = this.isActionHeld('sprint') ? 1.65 : 1.0;
      const baseSpeed = this.devNoclipMode && !this.devFlightMode
        ? this.devNoclipSpeed
        : this.devFlightMode && this.devNoclipMode
        ? Math.max(this.devFlightSpeed, this.devNoclipSpeed)
        : this.devFlightSpeed;
      const maxSpeed = baseSpeed * boost;

      let inUp = 0;
      if (this.isActionHeld('jump') || this.activeInputs.has('Space')) inUp += 1;
      if (
        this.isActionHeld('crouch') ||
        this.isActionHeld('prone') ||
        this.activeInputs.has('ControlLeft') ||
        this.activeInputs.has('ControlRight') ||
        this.activeInputs.has('KeyC')
      ) {
        inUp -= 1;
      }

      const camFwd = new THREE.Vector3();
      this.camera.getWorldDirection(camFwd);
      if (!this.devFlightMode) {
        camFwd.y = 0;
      }
      if (camFwd.lengthSq() > 1e-6) camFwd.normalize();
      else camFwd.set(0, 0, -1);

      const camRight = new THREE.Vector3().crossVectors(camFwd, THREE.Object3D.DEFAULT_UP);
      if (camRight.lengthSq() > 1e-6) camRight.normalize();
      else camRight.set(1, 0, 0);

      const targetVel = new THREE.Vector3()
        .addScaledVector(camFwd, inF)
        .addScaledVector(camRight, inR);
      targetVel.y += inUp;
      if (targetVel.lengthSq() > 1) targetVel.normalize();
      targetVel.multiplyScalar(maxSpeed);

      // Smooth acceleration & deceleration
      const accel = targetVel.lengthSq() > 0.01 ? 11.0 : 9.0;
      this.flightVel.lerp(targetVel, Math.min(1, dt * accel));
      if (this.flightVel.lengthSq() < 0.0004 && targetVel.lengthSq() === 0) {
        this.flightVel.set(0, 0, 0);
      }

      const nextX = this.playerX + this.flightVel.x * dt;
      const nextY = this.playerY + this.flightVel.y * dt;
      const nextZ = this.playerZ + this.flightVel.z * dt;

      if (this.devNoclipMode) {
        // Full Noclip: pass freely through walls, doors, railings, floors & ceilings
        this.playerX = nextX;
        this.playerY = nextY;
        this.playerZ = nextZ;
      } else {
        // Flight Mode without Noclip: respect solid world collision & facility vertical bounds
        const flyMinY = nextY - 1.55;
        const flyMaxY = nextY + 0.15;
        const [rx, rz] = resolveCircleColliders(
          nextX,
          nextZ,
          0.42,
          this.facility.colliders,
          this.openDoors,
          flyMinY,
          flyMaxY
        );
        this.playerX = rx;
        this.playerZ = rz;
        const floorY = this.facility.getSurfaceHeightAt(rx, rz);
        const flyZone = this.facility.getZoneAt(rx, rz);
        const maxFlyY =
          flyZone === 'exterior'
            ? 18.0
            : flyZone === 'warehouse'
            ? 5.6
            : flyZone === 'security_annex' || flyZone === 'aux_research'
            ? 4.7
            : 3.85;
        this.playerY = THREE.MathUtils.clamp(nextY, floorY + 0.65, maxFlyY);
      }

      this.grounded = false;
      this.playerVelY = 0;
      this.camera.position.set(this.playerX + shakeX, this.playerY + shakeY, this.playerZ);
      this.elInteract.classList.remove('visible');

      if (this.mapDebugVis && this.devModeActive) {
        this.mapDebugVis.updateDynamic(dt, this.playerX, this.playerY, this.playerZ, this.zombieMgr, this.navGrid);
      }
      return;
    }

    const wantSprint =
      !this.diving &&
      !this.sprintLockedFromDive &&
      this.diveRecoveryTimer <= 0 &&
      this.isActionHeld('sprint') &&
      inF > 0.2 &&
      !isAds &&
      !this.reloading &&
      !this.cookingFrag;
    if (wantSprint && this.stance !== 'standing') {
      this.stance = 'standing';
    }
    const sprinting = wantSprint && this.stance === 'standing';

    const adrenalineMult = this.ownedStims.has('adrenaline_surge') ? 1.22 : 1.0;
    const curEyeOffset = this.diving || this.stance === 'prone' ? 0.55 : this.stance === 'crouching' ? 1.10 : 1.65;
    const curEntityMinY = Math.max(0, this.playerY - curEyeOffset);
    const curEntityMaxY = this.playerY + 0.12;

    if (this.diving) {
      this.diveElapsed += dt;
      // Swept sub-stepped horizontal collision against walls, doors, railings, machines & solid props
      const stepDist = this.diveSpeed * dt;
      const subSteps = Math.max(1, Math.ceil(stepDist / 0.14));
      const subStepDist = stepDist / subSteps;
      let hitSolidX = false;
      let hitSolidZ = false;
      for (let s = 0; s < subSteps; s++) {
        const tryX = this.playerX + this.diveDirX * subStepDist;
        const tryZ = this.playerZ + this.diveDirZ * subStepDist;
        const [rx, rz] = resolveCircleColliders(
          tryX,
          tryZ,
          0.42,
          this.facility.colliders,
          this.openDoors,
          curEntityMinY,
          curEntityMaxY
        );
        const curFloorY = this.facility.getSurfaceHeightAt(this.playerX, this.playerZ);
        const curFeetY = Math.max(curFloorY, curEntityMinY);
        const nextFloorY = this.facility.getSurfaceHeightAt(rx, rz);
        let finalX = this.playerX;
        let finalZ = this.playerZ;
        if (nextFloorY <= curFeetY + 0.65) {
          finalX = rx;
          finalZ = rz;
        } else {
          if (this.facility.getSurfaceHeightAt(rx, this.playerZ) <= curFeetY + 0.65) finalX = rx;
          if (this.facility.getSurfaceHeightAt(this.playerX, rz) <= curFeetY + 0.65) finalZ = rz;
        }
        if (Math.abs(finalX - tryX) > 0.002) hitSolidX = true;
        if (Math.abs(finalZ - tryZ) > 0.002) hitSolidZ = true;
        this.playerX = finalX;
        this.playerZ = finalZ;
      }
      if (hitSolidX) this.diveDirX = 0;
      if (hitSolidZ) this.diveDirZ = 0;
      if (hitSolidX && hitSolidZ) {
        this.diveSpeed = 0;
      } else {
        this.diveSpeed = Math.max(2.4, this.diveSpeed - dt * 5.2);
      }
    } else if (moving) {
      let speed: number;
      if (this.stance === 'prone') {
        speed = isAds ? 1.05 : 1.45;
      } else if (this.stance === 'crouching') {
        speed = isAds ? 2.0 : 2.8;
      } else {
        speed = isAds ? 3.2 : sprinting ? 7.2 : 5.0;
      }
      if (this.diveRecoveryTimer > 0) {
        speed *= 0.45;
      }
      speed *= (activeStats ? activeStats.moveSpeedMult : 1.05) * adrenalineMult;

      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() > 1e-6) {
        forward.normalize();
        const right = new THREE.Vector3().crossVectors(forward, THREE.Object3D.DEFAULT_UP).normalize();

        const moveVec = new THREE.Vector3()
          .addScaledVector(forward, inF)
          .addScaledVector(right, inR);
        if (moveVec.lengthSq() > 1) moveVec.normalize();

        const nextX = this.playerX + moveVec.x * speed * dt;
        const nextZ = this.playerZ + moveVec.z * speed * dt;
        const [rx, rz] = resolveCircleColliders(
          nextX,
          nextZ,
          0.42,
          this.facility.colliders,
          this.openDoors,
          curEntityMinY,
          curEntityMaxY
        );
        // Prevent walking straight up vertical platform sides (>0.65m step); allow smooth ramp traversal & ledge drops
        const curFloorY = this.facility.getSurfaceHeightAt(this.playerX, this.playerZ);
        const nextFloorY = this.facility.getSurfaceHeightAt(rx, rz);
        const curFeetY = Math.max(curFloorY, curEntityMinY);
        if (nextFloorY <= curFeetY + 0.65) {
          this.playerX = rx;
          this.playerZ = rz;
        } else {
          // Allow sliding along whichever axis does not climb the sheer ledge
          const floorTryX = this.facility.getSurfaceHeightAt(rx, this.playerZ);
          const floorTryZ = this.facility.getSurfaceHeightAt(this.playerX, rz);
          if (floorTryX <= curFeetY + 0.65) this.playerX = rx;
          if (floorTryZ <= curFeetY + 0.65) this.playerZ = rz;
        }
        const bobRate = (sprinting ? 13 : this.stance === 'prone' ? 4.2 : this.stance === 'crouching' ? 6.2 : 8.5) * adrenalineMult;
        this.bobPhase += dt * bobRate;
      }
    }

    // Solid player-vs-zombie separation (applies while standing, crouching, prone, sprinting, jumping & diving)
    const [pxResolved, pzResolved] = this.zombieMgr.resolvePlayerVsZombies(
      this.playerX,
      this.playerZ,
      dt,
      this.facility.colliders,
      this.openDoors,
      curEntityMinY
    );
    this.playerX = pxResolved;
    this.playerZ = pzResolved;

    // Target camera eye height by stance + walkable ramp/platform elevation
    const surfaceY = this.facility.getSurfaceHeightAt(this.playerX, this.playerZ);
    const stanceEyeOffset = this.diving || this.stance === 'prone' ? 0.55 : this.stance === 'crouching' ? 1.10 : 1.65;
    const targetEyeY = surfaceY + stanceEyeOffset;

    // Step off elevated ledges smoothly with gravity if floor drops significantly beneath player
    if (this.grounded && !this.diving && this.playerY - targetEyeY > 0.55) {
      this.grounded = false;
      this.playerVelY = 0;
    }

    if (!this.grounded) {
      const gravity = this.diving ? 17.5 : 15.5;
      this.playerVelY -= gravity * dt;
      this.playerY += this.playerVelY * dt;
      if (this.playerY > this.fallPeakY) this.fallPeakY = this.playerY;
      if (this.playerY <= targetEyeY) {
        const wasDiving = this.diving;
        this.playerY = targetEyeY;
        this.playerVelY = 0;
        this.grounded = true;

        if (wasDiving) {
          this.diving = false;
          this.diveSpeed = 0;
          this.stance = 'prone';
          this.diveRecoveryTimer = 0.55;

          // Tactile landing feedback (camera thud, impact sound, floor dust sparks)
          this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.20);
          this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, 0.055);
          this.sound.playDiveLand();
          this.spawnImpactSparks(new THREE.Vector3(this.playerX, surfaceY + 0.14, this.playerZ), 0x8b959e, 8);

          // Blast Shield integration: triggers explosive shockwave ONCE per completed Tactical Dive landing
          if (this.ownedStims.has('blast_shield')) {
            const blastRadius = 5.5;
            const nearbyCount = this.zombieMgr.findNearbyLivingZombies(
              new Set<number>(),
              this.playerX,
              this.playerZ,
              blastRadius,
              64
            ).length;
            const roundBase = 260 + (this.round - 1) * 140;
            const crowdMult = 1 + Math.min(0.85, Math.max(0, nearbyCount - 1) * 0.12);
            const scaledMaxDamage = Math.round(roundBase * crowdMult);

            this.sound.playBlastDive();
            this.spawnShockwaveRing(this.playerX, this.playerZ, blastRadius, 0xff6b2b);
            const blastHits = this.detonateExplosionAt(
              this.playerX,
              this.playerZ,
              blastRadius,
              scaledMaxDamage,
              0.45,
              0xff6b2b,
              false
            );
            this.diveBlastCount += 1;
            this.lastDiveBlast = {
              x: Number(this.playerX.toFixed(2)),
              z: Number(this.playerZ.toFixed(2)),
              radius: blastRadius,
              maxDamage: scaledMaxDamage,
              nearbyCount,
              hits: blastHits.length,
              round: this.round,
            };
            this.showToast('BLAST SHIELD SHOCKWAVE!');
          }
        }
      }
    } else {
      this.playerY = THREE.MathUtils.lerp(this.playerY, targetEyeY, Math.min(1, dt * 14));
      if (Math.abs(targetEyeY - this.playerY) < 0.004) {
        this.playerY = targetEyeY;
      }
    }

    const bobAmp = isAds ? 0.01 : this.stance === 'prone' ? 0.015 : this.stance === 'crouching' ? 0.022 : 0.032;
    const bobY = moving && this.grounded && !this.diving ? Math.sin(this.bobPhase) * bobAmp : 0;
    this.camera.position.set(this.playerX + shakeX, this.playerY + bobY + shakeY, this.playerZ);

    if (this.mapDebugVis && this.devModeActive) {
      this.mapDebugVis.updateDynamic(dt, this.playerX, this.playerY, this.playerZ, this.zombieMgr, this.navGrid);
    }

    // Handle Interaction prompt & F trigger
    const interaction = this.getCurrentInteraction();
    if (interaction) {
      this.elInteract.innerHTML = interaction.promptHtml;
      this.elInteract.classList.add('visible');
      if (interaction.holdMode && interactHeld) {
        interaction.onTrigger();
      } else if (!interaction.holdMode && this.interactPressedThisFrame) {
        interaction.onTrigger();
      }
    } else {
      this.elInteract.classList.remove('visible');
    }

    // Handle ADS, dynamic ADS sensitivity & custom FOV (with subtle speed boost FOV during Tactical Dive)
    const wantAds = isAds && !this.reloading && !this.diving && this.meleeAnimTimer <= 0 && this.grenadeAnimTimer <= 0 && !this.cookingFrag;
    this.adsBlend = THREE.MathUtils.lerp(this.adsBlend, wantAds ? 1 : 0, Math.min(1, dt * 13));
    const adsSensMult = THREE.MathUtils.lerp(1.0, this.settings.adsSensitivity, this.adsBlend);
    this.controls.pointerSpeed = this.settings.sensitivity * adsSensMult;

    const opticCfg = activeInst ? getWeaponOpticConfig(activeInst.id) : null;
    const adsFovBase = opticCfg?.adsFovOverride ?? (activeStats ? activeStats.def.adsFov : this.settings.fov - 10);
    const scaledAdsFov = Math.min(this.settings.fov - 4, adsFovBase * (this.settings.fov / 74));
    const diveFovBoost = this.diveAnimBlend * 7.5;
    const targetFov = THREE.MathUtils.lerp(this.settings.fov, scaledAdsFov, this.adsBlend) + diveFovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }
    const hideCrosshair = Boolean(opticCfg?.hideHipCrosshairInAds);
    this.elCrosshair.style.opacity = this.diving
      ? '0.28'
      : hideCrosshair
      ? String(Math.max(0, 1 - this.adsBlend * 1.25))
      : String(Math.max(0.12, 1 - this.adsBlend * 0.88));

    if (activeStats && !this.diving && !this.isDualWieldActive() && this.isActionHeld('shoot')) {
      if (activeStats.automatic || !this.fireTriggerConsumed) {
        this.fireCurrentWeapon();
        this.fireTriggerConsumed = true;
      }
    }
  }

  private updateWeaponsAndVfx(dt: number): void {
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.dualLeftCooldown > 0) this.dualLeftCooldown = Math.max(0, this.dualLeftCooldown - dt);
    if (this.dualRightCooldown > 0) this.dualRightCooldown = Math.max(0, this.dualRightCooldown - dt);
    if (this.meleeCooldown > 0) this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);

    // Burst-fire automatic follow-up shots (e.g. Kestrel-3 Burst Pistol)
    if (this.burstRemaining > 0) {
      if (this.reloading || this.meleeAnimTimer > 0 || this.grenadeAnimTimer > 0) {
        this.burstRemaining = 0;
        this.burstTimer = 0;
      } else {
        this.burstTimer -= dt;
        if (this.burstTimer <= 0) {
          this.burstRemaining -= 1;
          const inst = this.loadout[this.activeSlot];
          const def = WEAPON_DEFS[inst.id];
          this.burstTimer = def.burstDelay;
          this.fireCurrentWeapon(false, true);
        }
      }
    }

    // 1. First-person melee animation
    let gunMeleeTuck = 0;
    if (this.meleeAnimTimer > 0) {
      this.meleeAnimTimer = Math.max(0, this.meleeAnimTimer - dt);
      const p = 1 - this.meleeAnimTimer / Math.max(0.01, this.meleeAnimDuration);
      gunMeleeTuck = Math.sin(Math.min(1, p) * Math.PI);

      // Synchronized melee hit registration at the forward slash apex
      if (this.meleeHitPending && p >= this.meleeHitTriggerProgress) {
        this.meleeHitPending = false;
        this.resolveMeleeHit();
      }

      let kx: number;
      let ky: number;
      let kz: number;
      let rx: number;
      let ry: number;
      let rz: number;

      if (p < 0.16) {
        const t = p / 0.16;
        const ease = 1 - (1 - t) * (1 - t);
        kx = THREE.MathUtils.lerp(0.42, 0.26, ease);
        ky = THREE.MathUtils.lerp(-0.36, -0.07, ease);
        kz = THREE.MathUtils.lerp(-0.24, -0.34, ease);
        rx = THREE.MathUtils.lerp(-0.4, 0.18, ease);
        ry = THREE.MathUtils.lerp(-0.2, 0.35, ease);
        rz = THREE.MathUtils.lerp(0.5, 0.72, ease);
      } else if (p < 0.54) {
        const t = (p - 0.16) / 0.38;
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const thrust = Math.sin(t * Math.PI);
        kx = THREE.MathUtils.lerp(0.26, -0.24, ease);
        ky = THREE.MathUtils.lerp(-0.07, -0.20, ease) + thrust * 0.03;
        kz = -0.34 - thrust * 0.25;
        rx = THREE.MathUtils.lerp(0.18, -0.28, ease);
        ry = THREE.MathUtils.lerp(0.35, -0.92, ease);
        rz = THREE.MathUtils.lerp(0.72, 1.48, ease);
      } else {
        const t = (p - 0.54) / 0.46;
        const ease = t * t;
        kx = THREE.MathUtils.lerp(-0.24, -0.38, ease);
        ky = THREE.MathUtils.lerp(-0.20, -0.44, ease);
        kz = THREE.MathUtils.lerp(-0.34, -0.20, ease);
        rx = THREE.MathUtils.lerp(-0.28, -0.65, ease);
        ry = THREE.MathUtils.lerp(-0.92, -1.15, ease);
        rz = THREE.MathUtils.lerp(1.48, 1.75, ease);
      }

      this.meleePivot.position.set(kx, ky, kz);
      this.meleePivot.rotation.set(rx, ry, rz);
      this.meleePivot.visible = this.meleeAnimTimer > 0;
    } else if (this.meleePivot.visible) {
      this.meleePivot.visible = false;
      if (this.meleeHitPending) {
        this.meleeHitPending = false;
        this.resolveMeleeHit();
      }
    }

    // 2. First-person grenade cooking & throw animation (independent of melee)
    let gunGrenadeTuck = 0;
    if (this.cookingFrag) {
      this.fragCookTimer -= dt;
      gunGrenadeTuck = 0.85;
      const frac = Math.max(0, Math.min(1, this.fragCookTimer / this.fragFuseDuration));
      const urgent = this.fragCookTimer <= 1.2;

      // Audible ticking as fuse progresses (faster in final 1.2s)
      const step = urgent ? 0.22 : 0.48;
      const bucket = Math.floor(this.fragCookTimer / step);
      if (bucket !== this.fragCookTickBucket && this.fragCookTimer > 0) {
        this.fragCookTickBucket = bucket;
        this.sound.playGrenadeCookTick(urgent);
      }

      // Held primed grenade in hand with subtle tremor as fuse runs low
      const shakeAmp = (1 - frac) * 0.012;
      const jx = Math.sin(this.timeSurvived * 48) * shakeAmp;
      const jy = Math.cos(this.timeSurvived * 54) * shakeAmp;
      this.grenadePivot.visible = true;
      this.grenadePivot.position.set(-0.18 + jx, -0.14 + jy, -0.36);
      this.grenadePivot.rotation.set(0.35 + (1 - frac) * 0.2, 0.4, 0.15);
      const blink = Math.sin(this.fragCookTimer * (urgent ? 28 : 14)) > 0;
      this.grenadeLedMat.color.setHex(blink ? 0xff3b22 : 0x441008);

      // Update fuse progress HUD
      this.elGrenadeCookHud.classList.add('visible');
      this.elGrenadeCookHud.classList.toggle('urgent', urgent);
      this.elGrenadeCookLabel.textContent = `FUSE ${Math.max(0, this.fragCookTimer).toFixed(1)}s`;
      this.elGrenadeCookFill.style.width = `${Math.round(frac * 100)}%`;

      // Overcooked in hand -> detonate directly on player!
      if (this.fragCookTimer <= 0) {
        this.cookingFrag = false;
        this.fragHeldInputCode = null;
        this.grenadeCooldown = 0.72;
        this.grenadePivot.visible = false;
        this.elGrenadeCookHud.classList.remove('visible', 'urgent');
        const blastMaxDmg = Math.round(135 + (this.round - 1) * 55);
        this.detonateExplosionAt(this.playerX, this.playerZ, 4.6, blastMaxDmg, undefined, 0xff8828, true);
      }
    } else if (this.grenadeAnimTimer > 0) {
      this.elGrenadeCookHud.classList.remove('visible', 'urgent');
      this.grenadeAnimTimer = Math.max(0, this.grenadeAnimTimer - dt);
      const p = 1 - this.grenadeAnimTimer / Math.max(0.01, this.grenadeAnimDuration);
      gunGrenadeTuck = Math.sin(Math.min(1, p) * Math.PI);

      if (this.grenadeReleasePending && p >= 0.34) {
        const kind = this.grenadeReleasePending;
        this.grenadeReleasePending = null;
        this.spawnThrownGrenadeProjectile(kind, kind === 'frag' ? this.pendingFragFuse : undefined, false);
      }

      if (p < 0.36) {
        const t = p / 0.36;
        this.grenadePivot.visible = true;
        this.grenadePivot.position.set(
          THREE.MathUtils.lerp(-0.18, -0.04, t),
          THREE.MathUtils.lerp(-0.14, 0.06, t),
          THREE.MathUtils.lerp(-0.36, -0.46, t)
        );
        this.grenadePivot.rotation.set(t * 1.4, t * 0.8, 0);
      } else {
        this.grenadePivot.visible = false;
      }
    } else {
      this.grenadePivot.visible = false;
      this.elGrenadeCookHud.classList.remove('visible', 'urgent');
      if (this.grenadeReleasePending) {
        const kind = this.grenadeReleasePending;
        this.grenadeReleasePending = null;
        this.spawnThrownGrenadeProjectile(kind, kind === 'frag' ? this.pendingFragFuse : undefined, false);
      }
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        if (this.downed && this.lastStandActive) {
          const needed = this.lastStandMagSize - this.lastStandMag;
          const take = this.devUnlimitedAmmo ? needed : Math.min(needed, this.lastStandReserve);
          this.lastStandMag += take;
          if (!this.devUnlimitedAmmo) this.lastStandReserve -= take;
        } else {
          const inst = this.loadout[this.activeSlot];
          if (inst) {
            const stats = this.getStatsFor(inst);
            const needed = stats.magSize - inst.mag;
            const take = this.devUnlimitedAmmo ? needed : Math.min(needed, inst.reserve);
            inst.mag += take;
            if (!this.devUnlimitedAmmo) inst.reserve -= take;
          }
        }
        this.reloading = false;
        this.sound.playReloadFinish();
      }
    }

    if (this.inspectTimer > 0) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
    }

    // Viewmodel positioning & procedural animations (Phase 5.2: idle breathing, sprint low-ready,
    // weapon draw, recoil + mechanical blowback/pump/bolt, smooth multi-phase reload, ADS, dive, dual-wield)
    this.recoilOffset = THREE.MathUtils.lerp(this.recoilOffset, 0, Math.min(1, dt * 16));
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, Math.min(1, dt * 14));
    this.recoilRoll = THREE.MathUtils.lerp(this.recoilRoll, 0, Math.min(1, dt * 15));
    this.slideBlowback = Math.max(0, this.slideBlowback - dt * 14);
    if (this.weaponDrawTimer > 0) this.weaponDrawTimer = Math.max(0, this.weaponDrawTimer - dt);
    if (this.actionCycleTimer > 0) this.actionCycleTimer = Math.max(0, this.actionCycleTimer - dt);

    const wantSprintPose =
      !this.downed &&
      !this.diving &&
      !this.reloading &&
      this.adsBlend < 0.05 &&
      !this.adsOverride &&
      this.fireCooldown <= 0.02 &&
      this.meleeAnimTimer <= 0 &&
      this.grenadeAnimTimer <= 0 &&
      !this.cookingFrag &&
      this.isSprintingForward();
    this.sprintAnimBlend = THREE.MathUtils.lerp(
      this.sprintAnimBlend,
      wantSprintPose ? 1 : 0,
      Math.min(1, dt * 11)
    );

    this.lastStandLeftRecoil = THREE.MathUtils.lerp(this.lastStandLeftRecoil, 0, Math.min(1, dt * 16));
    this.lastStandRightRecoil = THREE.MathUtils.lerp(this.lastStandRightRecoil, 0, Math.min(1, dt * 16));
    if (this.lastStandLeftFlashTimer > 0) this.lastStandLeftFlashTimer = Math.max(0, this.lastStandLeftFlashTimer - dt);
    if (this.lastStandRightFlashTimer > 0) this.lastStandRightFlashTimer = Math.max(0, this.lastStandRightFlashTimer - dt);

    if (this.specialAttackCooldown > 0) {
      this.specialAttackCooldown = Math.max(0, this.specialAttackCooldown - dt);
    }
    if (this.specialAttackAnimTimer > 0) {
      this.specialAttackAnimTimer = Math.max(0, this.specialAttackAnimTimer - dt);
    }
    this.protoAnimTime += dt;

    const reloadProg = this.reloading
      ? 1 - Math.max(0, this.reloadTimer) / Math.max(0.1, this.reloadDurationTotal)
      : 0;
    const smooth01 = (t: number) => {
      const c = THREE.MathUtils.clamp(t, 0, 1);
      return c * c * (3 - 2 * c);
    };

    if (this.downed && this.lastStandActive) {
      // Dedicated First-Person Last Stand Dual-Wield Animation (zero clipping, independent recoil & reload)
      const dualReloadEnv = this.reloading
        ? reloadProg < 0.18
          ? smooth01(reloadProg / 0.18)
          : reloadProg > 0.82
          ? smooth01((1 - reloadProg) / 0.18)
          : 1.0
        : 0;
      const dualReloadDip = -0.15 * dualReloadEnv;
      const swayX = Math.cos(this.bobPhase * 0.5) * 0.010;
      const swayY = Math.abs(Math.sin(this.bobPhase * 0.5)) * 0.008;
      const breathY = Math.sin(this.protoAnimTime * 1.8) * 0.003;
      this.viewmodelPivot.position.set(swayX, -0.205 - swayY + breathY + dualReloadDip, -0.42);
      this.viewmodelPivot.rotation.set(
        -0.34 * dualReloadEnv + 0.04 * (1 - dualReloadEnv),
        0,
        Math.sin(this.protoAnimTime * 1.5) * 0.025 * (1 - dualReloadEnv)
      );
      if (this.viewmodelMesh) {
        const leftP = this.viewmodelMesh.getObjectByName('LeftPistol');
        const rightP = this.viewmodelMesh.getObjectByName('RightPistol');
        const leftM = this.viewmodelMesh.getObjectByName('LeftMuzzle');
        const rightM = this.viewmodelMesh.getObjectByName('RightMuzzle');

        // Dual mag drop/insert curve during reload
        let dualMagDrop = 0;
        if (this.reloading) {
          if (reloadProg >= 0.18 && reloadProg < 0.48) {
            dualMagDrop = smooth01((reloadProg - 0.18) / 0.30);
          } else if (reloadProg >= 0.48 && reloadProg < 0.78) {
            dualMagDrop = 1 - smooth01((reloadProg - 0.48) / 0.30);
          }
        }

        if (leftP) {
          // Cant outward during reload so left & right pistols never clip into each other
          const lx = -0.23 - 0.035 * dualReloadEnv;
          const ly = Math.sin(this.protoAnimTime * 2.2) * 0.0035;
          leftP.position.set(lx, ly, this.lastStandLeftRecoil);
          leftP.rotation.set(
            this.lastStandLeftRecoil * 2.3 - 0.18 * dualReloadEnv,
            0.06 + 0.12 * dualReloadEnv,
            0.07 + 0.48 * dualReloadEnv + this.lastStandLeftRecoil * 0.45
          );
          const lSlide = leftP.getObjectByName('WeaponSlide');
          if (lSlide) lSlide.position.z = Math.min(0.038, this.lastStandLeftRecoil * 0.55);
          const lMag = leftP.getObjectByName('WeaponMag');
          if (lMag) lMag.position.y = -dualMagDrop * 0.11;
        }
        if (rightP) {
          const rx = 0.23 + 0.035 * dualReloadEnv;
          const ry = Math.cos(this.protoAnimTime * 2.2) * 0.0035;
          rightP.position.set(rx, ry, this.lastStandRightRecoil);
          rightP.rotation.set(
            this.lastStandRightRecoil * 2.3 - 0.18 * dualReloadEnv,
            -0.06 - 0.12 * dualReloadEnv,
            -0.07 - 0.48 * dualReloadEnv - this.lastStandRightRecoil * 0.45
          );
          const rSlide = rightP.getObjectByName('WeaponSlide');
          if (rSlide) rSlide.position.z = Math.min(0.038, this.lastStandRightRecoil * 0.55);
          const rMag = rightP.getObjectByName('WeaponMag');
          if (rMag) rMag.position.y = -dualMagDrop * 0.11;
        }
        if (leftM) {
          leftM.visible = this.lastStandLeftFlashTimer > 0;
          leftM.rotation.z += dt * 18;
        }
        if (rightM) {
          rightM.visible = this.lastStandRightFlashTimer > 0;
          rightM.rotation.z -= dt * 18;
        }
      }
    } else {
      const stanceX = this.stance === 'prone' ? -0.028 : this.stance === 'crouching' ? -0.014 : 0;
      const stanceY = this.stance === 'prone' ? -0.022 : this.stance === 'crouching' ? -0.010 : 0;
      const stanceRoll = this.stance === 'prone' ? 0.07 : this.stance === 'crouching' ? 0.032 : 0;

      const curInst = this.loadout[this.activeSlot] ?? null;
      const curDef = curInst ? WEAPON_DEFS[curInst.id] : null;
      const opticCfg = curInst ? getWeaponOpticConfig(curInst.id) : null;

      // Category-tuned hip-fire rest posture (balanced screen presence, zero clipping)
      let baseHipX = 0.23;
      let baseHipY = -0.21;
      let baseHipZ = -0.44;
      if (curDef) {
        switch (curDef.category) {
          case 'pistol':
          case 'vortex_pulse':
            baseHipX = 0.21;
            baseHipY = -0.195;
            baseHipZ = -0.41;
            break;
          case 'smg':
            baseHipX = 0.22;
            baseHipY = -0.205;
            baseHipZ = -0.43;
            break;
          case 'shotgun':
            baseHipX = 0.23;
            baseHipY = -0.215;
            baseHipZ = -0.45;
            break;
          case 'sniper':
            baseHipX = 0.24;
            baseHipY = -0.22;
            baseHipZ = -0.46;
            break;
          case 'lmg':
            baseHipX = 0.245;
            baseHipY = -0.225;
            baseHipZ = -0.46;
            break;
          case 'plasma':
          case 'cryo':
          case 'singularity':
            baseHipX = 0.235;
            baseHipY = -0.215;
            baseHipZ = -0.45;
            break;
          default:
            break;
        }
      }

      const hipX = baseHipX + stanceX;
      const hipY = baseHipY + stanceY;
      const hipZ = baseHipZ;
      // Preserve Phase 5.1 exact ADS alignment offsets
      const adsX = opticCfg ? opticCfg.adsOffset.x : 0.0;
      const adsY = opticCfg ? opticCfg.adsOffset.y : -0.105;
      const adsZ = opticCfg ? opticCfg.adsOffset.z : -0.34;

      const isVortex = curInst?.id === 'vortex_pulse_pistol';
      const isVortexOc = isVortex && Boolean(curInst?.overclocked);

      const actionTuck = Math.max(gunMeleeTuck, gunGrenadeTuck);
      const swayDamp = opticCfg?.magnified ? 0.96 : 0.84;
      const adsSwayScale = this.adsOverride ? 0 : 1 - this.adsBlend * swayDamp;

      // Subtle natural idle breathing + movement bob (zeroed during ADS Lock for F9 calibration)
      const idleBreathX = Math.sin(this.protoAnimTime * 1.65) * 0.0026 * adsSwayScale;
      const idleBreathY = Math.cos(this.protoAnimTime * 3.30) * 0.0018 * adsSwayScale;
      const moveSwayX = Math.cos(this.bobPhase * 0.5) * 0.0075 * adsSwayScale;
      const moveSwayY = Math.abs(Math.sin(this.bobPhase * 0.5)) * 0.0085 * adsSwayScale;
      const swayX = idleBreathX + moveSwayX;
      const swayY = moveSwayY - idleBreathY;

      const effectiveRecoilZ = this.adsBlend > 0.5 ? Math.min(this.recoilOffset, 0.052) : this.recoilOffset;
      const effectiveRecoilPitch = this.adsBlend > 0.5 ? this.recoilPitch * 0.62 : this.recoilPitch;
      const effectiveRecoilRoll = this.recoilRoll * (1 - this.adsBlend * 0.72);

      // Snappy weapon draw transition (matches existing 0.20s swap cooldown — zero extra delay)
      const drawT = this.weaponDrawTimer / this.weaponDrawDuration;
      const drawEase = drawT * drawT;
      const drawY = -0.15 * drawEase;
      const drawZ = 0.05 * drawEase;
      const drawPitch = -0.38 * drawEase;
      const drawRoll = -0.20 * drawEase;

      // Smooth low-ready tactical sprint posture (never active in ADS)
      const sprintFactor = this.sprintAnimBlend * (1 - this.adsBlend);
      const sprintBobX = Math.sin(this.bobPhase * 0.5) * 0.014 * sprintFactor;
      const sprintBobY = Math.abs(Math.cos(this.bobPhase * 0.5)) * 0.012 * sprintFactor;
      const sprintX = -0.058 * sprintFactor + sprintBobX;
      const sprintY = -0.042 * sprintFactor - sprintBobY;
      const sprintZ = 0.022 * sprintFactor;
      const sprintPitch = -0.15 * sprintFactor;
      const sprintYaw = 0.38 * sprintFactor;
      const sprintRoll = 0.16 * sprintFactor;

      // Smooth multi-phase reload envelope (replaces legacy hard boolean snap!)
      const reloadEnv = this.reloading
        ? reloadProg < 0.16
          ? smooth01(reloadProg / 0.16)
          : reloadProg > 0.84
          ? smooth01((1 - reloadProg) / 0.16)
          : 1.0
        : 0;
      // Subtle mechanical bump when magazine seats (around 0.68..0.76)
      const magSeatBump =
        this.reloading && !isVortex && reloadProg > 0.64 && reloadProg < 0.76
          ? Math.sin(((reloadProg - 0.64) / 0.12) * Math.PI) * 0.014
          : 0;

      const reloadDip = this.reloading
        ? isVortex
          ? -0.075 * Math.sin(reloadProg * Math.PI)
          : -0.105 * reloadEnv + magSeatBump
        : 0;
      const reloadPitch = this.reloading
        ? isVortex
          ? 0.18 * Math.sin(reloadProg * Math.PI)
          : -0.30 * reloadEnv + magSeatBump * 2.5
        : 0;
      const reloadRoll = this.reloading
        ? isVortex
          ? (isVortexOc ? -0.68 : -0.52) * Math.sin(reloadProg * Math.PI)
          : 0.34 * reloadEnv
        : 0;
      const reloadYaw =
        this.reloading && isVortexOc
          ? 0.38 * Math.sin(reloadProg * Math.PI * 2)
          : this.reloading && !isVortex
          ? 0.10 * reloadEnv
          : 0;

      // Weapon inspection animation curve (smoothly showcases side profile & details)
      let inspectX = 0;
      let inspectY = 0;
      let inspectZ = 0;
      let inspectRx = 0;
      let inspectRy = 0;
      let inspectRz = 0;
      if (this.inspectTimer > 0 && !this.reloading) {
        const ip = 1 - this.inspectTimer / this.inspectDuration;
        const env = Math.sin(ip * Math.PI);
        inspectX = -0.10 * env;
        inspectY = 0.045 * env;
        inspectZ = 0.06 * env;
        inspectRx = 0.14 * env;
        inspectRy = 0.72 * Math.sin(ip * Math.PI * 2) * env + 0.38 * env;
        inspectRz = -0.34 * env;
      }

      // Smooth Tactical Dive tuck & settle
      const diveSmooth = smooth01(this.diveAnimBlend);
      const diveX = diveSmooth * -0.085;
      const diveY = diveSmooth * -0.135;
      const diveZ = diveSmooth * -0.09;
      const divePitch = diveSmooth * -0.40;
      const diveRoll = diveSmooth * 0.22;

      const specKick = this.specialAttackAnimTimer > 0 ? Math.sin((this.specialAttackAnimTimer / 0.45) * Math.PI) : 0;

      // Smooth ADS blend curve (linear at endpoints so adsBlend === 1 hits exact opticCfg.adsOffset)
      const adsT = this.adsBlend;

      this.viewmodelPivot.position.set(
        THREE.MathUtils.lerp(hipX, adsX, adsT) + swayX + sprintX + actionTuck * 0.14 + diveX + inspectX,
        THREE.MathUtils.lerp(hipY, adsY, adsT) - swayY + sprintY + drawY + reloadDip - actionTuck * 0.26 + diveY + specKick * 0.03 + inspectY,
        THREE.MathUtils.lerp(hipZ, adsZ, adsT) + effectiveRecoilZ + sprintZ + drawZ + actionTuck * 0.08 + diveZ + specKick * 0.07 + inspectZ
      );
      this.viewmodelPivot.rotation.set(
        effectiveRecoilPitch + reloadPitch + drawPitch + sprintPitch - actionTuck * 0.45 + divePitch + specKick * 0.16 + inspectRx,
        -actionTuck * 0.35 + diveSmooth * 0.14 + sprintYaw + inspectRy + reloadYaw,
        reloadRoll + drawRoll + sprintRoll + effectiveRecoilRoll - actionTuck * 0.32 + stanceRoll * (1 - adsT) + diveRoll + specKick * 0.12 + inspectRz
      );

      // Mechanical weapon part & prototype animations
      if (this.viewmodelMesh) {
        // 1. Magazine drop / re-insert animation during reload
        const magObj = this.viewmodelMesh.getObjectByName('WeaponMag');
        if (magObj) {
          let magDrop = 0;
          if (this.reloading && !isVortex) {
            if (reloadProg >= 0.18 && reloadProg < 0.46) {
              magDrop = smooth01((reloadProg - 0.18) / 0.28);
            } else if (reloadProg >= 0.46 && reloadProg < 0.72) {
              magDrop = 1 - smooth01((reloadProg - 0.46) / 0.26);
            }
          }
          magObj.position.y = -magDrop * 0.14;
        }

        // 2. Pistol slide blowback on fire & rack at end of reload
        const slideObj = this.viewmodelMesh.getObjectByName('WeaponSlide');
        if (slideObj) {
          let rack = 0;
          if (this.reloading && reloadProg >= 0.76 && reloadProg < 0.92) {
            rack = Math.sin(((reloadProg - 0.76) / 0.16) * Math.PI);
          }
          slideObj.position.z = Math.max(this.slideBlowback * 0.036, rack * 0.038);
        }

        // 3. Pump-action shotgun forend cycle after shot & during reload
        const pumpObj = this.viewmodelMesh.getObjectByName('PumpForend');
        if (pumpObj) {
          let pumpPull = 0;
          if (this.actionCycleTimer > 0 && curInst?.id === 'breacher_shotgun') {
            const p = 1 - this.actionCycleTimer / Math.max(0.05, this.actionCycleDuration);
            if (p > 0.18 && p < 0.88) {
              pumpPull = Math.sin(((p - 0.18) / 0.70) * Math.PI);
            }
          } else if (this.reloading && reloadProg >= 0.76 && reloadProg < 0.94) {
            pumpPull = Math.sin(((reloadProg - 0.76) / 0.18) * Math.PI);
          }
          pumpObj.position.z = pumpPull * 0.085;
        }

        // 4. Bolt-action / charging handle reciprocation
        const boltObj = this.viewmodelMesh.getObjectByName('BoltHandle');
        if (boltObj) {
          if (curInst?.id === 'valkyrie_sniper') {
            // Articulated bolt lift -> pull back -> push forward -> lock down
            let lift = 0;
            let pull = 0;
            if (this.actionCycleTimer > 0) {
              const p = 1 - this.actionCycleTimer / Math.max(0.05, this.actionCycleDuration);
              if (p < 0.22) {
                lift = smooth01(p / 0.22);
              } else if (p < 0.52) {
                lift = 1;
                pull = smooth01((p - 0.22) / 0.30);
              } else if (p < 0.80) {
                lift = 1;
                pull = 1 - smooth01((p - 0.52) / 0.28);
              } else {
                lift = 1 - smooth01((p - 0.80) / 0.20);
              }
            } else if (this.reloading && reloadProg >= 0.76 && reloadProg < 0.94) {
              const p = (reloadProg - 0.76) / 0.18;
              lift = Math.sin(p * Math.PI);
              pull = Math.sin(p * Math.PI);
            }
            boltObj.rotation.z = lift * 0.92;
            boltObj.position.z = 0.048 + pull * 0.068;
          } else {
            let rack = 0;
            if (this.reloading && reloadProg >= 0.76 && reloadProg < 0.92) {
              rack = Math.sin(((reloadProg - 0.76) / 0.16) * Math.PI);
            }
            boltObj.position.z = Math.max(this.slideBlowback * 0.032, rack * 0.048);
          }
        }

        // 5. Prototype / experimental energy component animations (preserved)
        const surge = 1 + this.recoilOffset * 18 + specKick * 4.5 + (this.reloading ? 2.5 : 0);
        const core = this.viewmodelMesh.getObjectByName('ProtoCore');
        if (core) {
          core.rotation.y += dt * 2.2 * surge;
          core.rotation.x += dt * 1.4 * surge;
          const pulse = 1 + Math.sin(this.protoAnimTime * 5.0) * 0.08 + specKick * 0.35;
          core.scale.setScalar(pulse);
        }
        const r1 = this.viewmodelMesh.getObjectByName('ProtoRing1');
        if (r1) r1.rotation.z += dt * 2.6 * surge;
        const r2 = this.viewmodelMesh.getObjectByName('ProtoRing2');
        if (r2) r2.rotation.z -= dt * 3.4 * surge;
        const r3 = this.viewmodelMesh.getObjectByName('ProtoRing3');
        if (r3) r3.rotation.z += dt * 4.2 * surge;
        const canL = this.viewmodelMesh.getObjectByName('ProtoCanL');
        const canR = this.viewmodelMesh.getObjectByName('ProtoCanR');
        if (canL && canR) {
          const ventOffset = this.reloading ? Math.sin(this.protoAnimTime * 12) * 0.014 : specKick * 0.018;
          canL.position.x = -0.062 - ventOffset;
          canR.position.x = 0.062 + ventOffset;
        }

        // 6. Vortex Pulse Pistol Hinged Energy Chamber Reload Animation (preserved & smoothed)
        const chamber = this.viewmodelMesh.getObjectByName('VortexChamber');
        const cell1 = this.viewmodelMesh.getObjectByName('VortexCell1');
        const cell2 = this.viewmodelMesh.getObjectByName('VortexCell2');
        if (chamber) {
          if (this.reloading && isVortex) {
            let openAmt = 0;
            let cellSlide = 0;
            if (reloadProg < 0.22) {
              openAmt = smooth01(reloadProg / 0.22);
            } else if (reloadProg < 0.78) {
              openAmt = 1.0;
              const mid = (reloadProg - 0.22) / 0.56;
              cellSlide = Math.sin(mid * Math.PI);
            } else {
              openAmt = smooth01(1 - (reloadProg - 0.78) / 0.22);
            }
            chamber.rotation.z = -1.15 * openAmt;
            chamber.position.y = 0.052 + 0.025 * openAmt;
            if (cell1) cell1.position.y = cellSlide * (isVortexOc ? 0.09 : 0.065);
            if (cell2) cell2.position.y = cellSlide * (isVortexOc ? 0.11 : 0.075);
          } else {
            chamber.rotation.z = THREE.MathUtils.lerp(chamber.rotation.z, 0, Math.min(1, dt * 12));
            chamber.position.y = THREE.MathUtils.lerp(chamber.position.y, 0.052, Math.min(1, dt * 12));
            if (cell1) cell1.position.y = THREE.MathUtils.lerp(cell1.position.y, 0, Math.min(1, dt * 12));
            if (cell2) cell2.position.y = THREE.MathUtils.lerp(cell2.position.y, 0, Math.min(1, dt * 12));
          }
        }
      }
    }

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      const frac = Math.max(0, this.muzzleFlashTimer / Math.max(0.01, this.muzzleFlashMaxTimer));
      this.muzzleLight.intensity = this.muzzleLightPeak * frac * frac;
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlashMesh.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    this.vfxMgr?.update(dt, this.playerX, this.playerZ, this.powerOn);

    // Update pooled tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      (tr.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, tr.life / tr.maxLife);
      if (tr.life <= 0) {
        tr.line.visible = false;
        this.tracerPool.push(tr.line);
        this.tracers.splice(i, 1);
      }
    }

    // Update pooled impact sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.vel.y -= 9.8 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      if (sp.life <= 0) {
        sp.mesh.visible = false;
        this.sparkPool.push(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }

    this.updateGrenadesAndExplosions(dt);
    this.updatePrototypeProjectiles(dt);

    // Hitmarker, damage flash & explosion blast flash fade
    if (this.hitmarkerTimer > 0) {
      this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);
      this.elHitmarker.style.opacity = this.hitmarkerTimer > 0 ? '1' : '0';
      this.elHitmarker.classList.toggle('headshot', this.hitmarkerHead && !this.hitmarkerMelee);
      this.elHitmarker.classList.toggle('headkill', this.hitmarkerHeadKill && !this.hitmarkerMelee);
      this.elHitmarker.classList.toggle('melee', this.hitmarkerMelee);
    }
    if (this.damageFlashAlpha > 0) {
      this.damageFlashAlpha = Math.max(0, this.damageFlashAlpha - dt * 2.2);
      this.elDamageFlash.style.opacity = String(this.damageFlashAlpha);
    }
    if (this.blastFlashAlpha > 0) {
      this.blastFlashAlpha = Math.max(0, this.blastFlashAlpha - dt * 2.6);
      this.elBlastFlash.style.opacity = String(this.blastFlashAlpha);
    }
    if (this.nukeFlashAlpha > 0) {
      this.nukeFlashAlpha = Math.max(0, this.nukeFlashAlpha - dt * 0.72);
      this.elNukeFlash.style.opacity = String(this.nukeFlashAlpha);
    }
    if (this.lightningFlashAlpha > 0) {
      this.lightningFlashAlpha = Math.max(0, this.lightningFlashAlpha - dt * 3.8);
      this.elLightningFlash.style.opacity = String(this.lightningFlashAlpha);
    }
    if (this.roundBannerTimer > 0) {
      this.roundBannerTimer -= dt;
      if (this.roundBannerTimer <= 0) this.elRoundBanner.classList.remove('show');
    }
    if (this.powerUpBannerTimer > 0) {
      this.powerUpBannerTimer -= dt;
      if (this.powerUpBannerTimer <= 0) this.elPowerUpBanner.classList.remove('show');
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.elToast.classList.remove('visible');
    }
    if (this.pointsDeltaTimer > 0) {
      this.pointsDeltaTimer -= dt;
      if (this.pointsDeltaTimer <= 0) this.elPointsDelta.classList.remove('show');
    }
  }

  /**
   * Selects a validated, accessible open-floor Ember Hound spawn location in currently unlocked zones.
   * Guarantees the spawn point is on walkable floor, reachable from the player, clear of walls/machines/windows,
   * and not directly overlapping the player or another active lightning strike.
   */
  private pickValidHoundSpawnPoint(): { id: string; x: number; z: number } | null {
    const candidates = this.facility.houndSpawns.filter((sp) => {
      if (!this.unlockedZones.has(sp.zone)) return false;
      // Never spawn directly inside the player
      if (Math.hypot(sp.x - this.playerX, sp.z - this.playerZ) < 2.2) return false;
      if (!this.navGrid.isPointReachableFrom(sp.x, sp.z, this.playerX, this.playerZ, 0.62)) return false;
      // Avoid overlapping an active pending lightning strike
      for (const st of this.pendingHoundStrikes) {
        if (Math.hypot(st.x - sp.x, st.z - sp.z) < 2.2) return false;
      }
      return true;
    });

    if (candidates.length === 0) return null;

    // Prefer locations at least 5.0m away from player (fallback >= 3.2m) and varied from the previous strike
    const farPool = candidates.filter((sp) => Math.hypot(sp.x - this.playerX, sp.z - this.playerZ) >= 5.0);
    const medPool = candidates.filter((sp) => Math.hypot(sp.x - this.playerX, sp.z - this.playerZ) >= 3.2);
    let pool = farPool.length > 0 ? farPool : medPool.length > 0 ? medPool : candidates;

    // Prefer nearby-to-medium distance (within ~22m) so hounds arrive swiftly from varied directions
    const tacticalPool = pool.filter((sp) => Math.hypot(sp.x - this.playerX, sp.z - this.playerZ) <= 22.0);
    if (tacticalPool.length > 0) pool = tacticalPool;

    // Avoid repeating the exact same spawn spot twice in a row when alternatives exist
    const nonRepeat = pool.filter((sp) => sp.id !== this.lastHoundSpawnId);
    if (nonRepeat.length > 0) pool = nonRepeat;

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    this.lastHoundSpawnId = chosen.id;
    return { id: chosen.id, x: chosen.x, z: chosen.z };
  }

  /**
   * Triggers a visible vertical lightning strike at (x, z) with ground-shake, flash, electrical thunder,
   * and sparks. After a brief telegraph (0.42s), an Ember Hound materializes at that exact location.
   */
  private queueLightningHoundSpawn(x: number, z: number): void {
    // Jagged multi-segment vertical lightning bolt from ceiling (y=4.2) to floor (y=0)
    const pts: THREE.Vector3[] = [];
    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 0.24 * Math.sin(t * Math.PI);
      pts.push(
        new THREE.Vector3(
          x + (Math.random() - 0.5) * jitter * 2,
          4.2 * (1 - t),
          z + (Math.random() - 0.5) * jitter * 2
        )
      );
    }
    const boltGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const boltMat = new THREE.LineBasicMaterial({ color: 0xe8f7ff, transparent: true, opacity: 1.0 });
    const boltLine = new THREE.Line(boltGeo, boltMat);
    this.scene.add(boltLine);

    // Glowing vertical plasma/lightning column
    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.28, 4.2, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x8cdbff,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    beamMesh.position.set(x, 2.1, z);
    this.scene.add(beamMesh);

    // Expanding electrified scorch ring on the floor
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.42, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff9b38,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(x, 0.05, z);
    this.scene.add(ringMesh);

    // Bright lightning flash point light
    const light = new THREE.PointLight(0xbbeeff, 36, 20, 1.4);
    light.position.set(x, 1.5, z);
    this.scene.add(light);

    // Electrical + fiery impact sparks burst + ozone smoke puff
    const impactPos = new THREE.Vector3(x, 0.25, z);
    this.spawnImpactSparks(impactPos, 0xcceeff, 14);
    this.spawnImpactSparks(impactPos, 0xff7b22, 10);
    if (this.vfxMgr) {
      this.vfxMgr.spawnShockwaveRing(x, 0.08, z, 2.2, 0x8cdbff, 0.34, true);
      this.vfxMgr.spawnSmokePuff(x, 0.35, z, 0, 0.85, 0, 0x4e423d, 0.38, 0.45, 1.7, 0.72);
    }

    // Brief ground-shaking effect, subtle screen flash, and thunder crack
    const distToPlayer = Math.hypot(this.playerX - x, this.playerZ - z);
    const prox = Math.max(0.28, 1 - distToPlayer / 26);
    this.cameraShakeTimer = Math.max(this.cameraShakeTimer, 0.28);
    this.cameraShakeIntensity = Math.max(this.cameraShakeIntensity, prox * 0.11);
    this.lightningFlashAlpha = Math.max(this.lightningFlashAlpha, prox * 0.48);
    this.elLightningFlash.style.opacity = String(this.lightningFlashAlpha);
    this.sound.playLightningStrike();

    this.pendingHoundStrikes.push({
      x,
      z,
      elapsed: 0,
      materializeAt: 0.42,
      totalDuration: 0.85,
      materialized: false,
      boltLine,
      beamMesh,
      ringMesh,
      light,
    });
  }

  private updateLightningStrikes(dt: number): void {
    for (let i = this.pendingHoundStrikes.length - 1; i >= 0; i--) {
      const s = this.pendingHoundStrikes[i];
      s.elapsed += dt;

      // Flicker bolt & expand scorch ring
      const tNorm = Math.min(1, s.elapsed / s.totalDuration);
      const flicker = Math.sin(s.elapsed * 75) > -0.35 ? 1 : 0.25;
      (s.boltLine.material as THREE.LineBasicMaterial).opacity = Math.max(0, (1 - tNorm * 1.15) * flicker);
      const beamScale = Math.max(0.05, 1 - tNorm);
      s.beamMesh.scale.set(beamScale, 1, beamScale);
      (s.beamMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - tNorm) * 0.72 * flicker);
      s.ringMesh.scale.setScalar(1 + tNorm * 2.4);
      (s.ringMesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - tNorm) * 0.9);
      s.light.intensity = Math.max(0, 36 * Math.pow(1 - tNorm, 1.6));

      // Materialize the Ember Hound at the exact lightning strike coordinates
      if (!s.materialized && s.elapsed >= s.materializeAt) {
        s.materialized = true;
        const [rx, rz] = resolveCircleColliders(s.x, s.z, 0.40, this.facility.colliders, this.openDoors);
        const yaw = Math.atan2(this.playerX - rx, this.playerZ - rz);
        const specialIdx = Math.max(1, this.specialRoundCount);
        this.zombieMgr.spawnEmberHoundAt(rx, rz, yaw, specialIdx);
        this.spawnImpactSparks(new THREE.Vector3(rx, 0.55, rz), 0xff6e1a, 14);
        this.sound.playHoundGrowl();
      }

      if (s.elapsed >= s.totalDuration) {
        this.scene.remove(s.boltLine);
        this.scene.remove(s.beamMesh);
        this.scene.remove(s.ringMesh);
        this.scene.remove(s.light);
        s.boltLine.geometry.dispose();
        (s.boltLine.material as THREE.Material).dispose();
        s.beamMesh.geometry.dispose();
        (s.beamMesh.material as THREE.Material).dispose();
        s.ringMesh.geometry.dispose();
        (s.ringMesh.material as THREE.Material).dispose();
        this.pendingHoundStrikes.splice(i, 1);
      }
    }
  }

  private getPendingUnmaterializedStrikes(): number {
    let count = 0;
    for (let i = 0; i < this.pendingHoundStrikes.length; i++) {
      if (!this.pendingHoundStrikes[i].materialized) count++;
    }
    return count;
  }

  private updateRoundsAndZombies(dt: number): void {
    this.updateLightningStrikes(dt);

    const aliveCount = this.zombieMgr.getAliveCount();
    const pendingMaterializations = this.getPendingUnmaterializedStrikes();

    const balCfg = this.zombieMgr.balanceConfig;

    if (!this.devRoundPaused) {
      if (this.roundTransitionTimer > 0) {
        this.roundTransitionTimer -= dt;
        if (this.roundTransitionTimer <= 0) {
          this.beginRound(this.round + 1);
        }
      } else if (this.roundQueue > 0) {
        if (this.isSpecialRound) {
          // EMBER HOUND SPECIAL ROUND: lightning-strike teleportation ONLY (never through windows)
          const houndPlan = computeHoundRoundPlan(this.specialRoundCount, balCfg);
          this.spawnCooldown -= dt;
          if (this.spawnCooldown <= 0 && aliveCount + pendingMaterializations < houndPlan.maxSimultaneousHounds) {
            const sp = this.pickValidHoundSpawnPoint();
            if (sp) {
              this.queueLightningHoundSpawn(sp.x, sp.z);
              this.roundQueue -= 1;
              this.spawnCooldown = houndPlan.spawnIntervalSec;
            } else {
              this.spawnCooldown = 0.5;
            }
          }
        } else {
          // NORMAL ZOMBIE ROUND: standard zombies remain the majority; gradually introduce Agile Test Subjects & Armored Containment Units
          const maxSimultaneous = computeMaxSimultaneousNormal(this.round, balCfg);
          const spawnInterval = computeNormalSpawnInterval(this.round, balCfg);
          const specialBudget = computeSpecialRoundBudget(
            this.round,
            computeNormalRoundTotalEnemies(this.round, balCfg),
            balCfg
          );
          this.spawnCooldown -= dt;
          if (this.spawnCooldown <= 0 && aliveCount < maxSimultaneous) {
            const activeWindows = this.facility.windows.filter((w) => this.unlockedZones.has(w.zone));
            const aliveArmored = this.zombieMgr.zombies.filter((z) => z.aiState !== 'DEAD' && z.type === 'armored_unit').length;
            const aliveAgile = this.zombieMgr.zombies.filter((z) => z.aiState !== 'DEAD' && z.type === 'agile_subject').length;
            const armoredChance = Math.min(0.30, 0.11 * balCfg.specialEnemyFrequencyMult);
            const agileChance = Math.min(0.40, 0.18 * balCfg.specialEnemyFrequencyMult);
            const wantArmored =
              this.roundArmoredRemaining > 0 &&
              aliveArmored < Math.max(1, specialBudget.maxSimultaneousArmored) &&
              (this.roundQueue <= this.roundArmoredRemaining + this.roundAgileRemaining || Math.random() < armoredChance);
            const wantAgile =
              !wantArmored &&
              this.roundAgileRemaining > 0 &&
              aliveAgile < Math.max(1, specialBudget.maxSimultaneousAgile) &&
              (this.roundQueue <= this.roundAgileRemaining || Math.random() < agileChance);

            if (wantArmored || wantAgile) {
              const sp = this.pickValidHoundSpawnPoint();
              if (sp) {
                const yaw = Math.atan2(this.playerX - sp.x, this.playerZ - sp.z);
                if (wantArmored) {
                  this.zombieMgr.spawnArmoredUnitAt(sp.x, sp.z, yaw, this.round);
                  this.roundArmoredRemaining -= 1;
                  this.sound.playArmoredGroan();
                } else {
                  this.zombieMgr.spawnAgileSubjectAt(sp.x, sp.z, yaw, this.round);
                  this.roundAgileRemaining -= 1;
                  this.sound.playAgileHiss();
                }
                this.roundQueue -= 1;
                this.spawnCooldown = Math.max(0.85, spawnInterval * 1.15);
              } else if (activeWindows.length > 0) {
                const win = activeWindows[Math.floor(Math.random() * activeWindows.length)];
                this.zombieMgr.spawnAtWindow(win, this.round);
                this.roundQueue -= 1;
                this.spawnCooldown = spawnInterval;
              }
            } else if (activeWindows.length > 0) {
              const sorted = [...activeWindows].sort(
                (a, b) =>
                  Math.hypot(a.x - this.playerX, a.z - this.playerZ) -
                  Math.hypot(b.x - this.playerX, b.z - this.playerZ)
              );
              const pickPool = sorted.slice(0, Math.min(3, sorted.length));
              const win = pickPool[Math.floor(Math.random() * pickPool.length)];
              this.zombieMgr.spawnAtWindow(win, this.round);
              this.roundQueue -= 1;
              this.spawnCooldown = spawnInterval;
            }
          }
        }
      } else if (aliveCount === 0 && pendingMaterializations === 0) {
        if (this.isSpecialRound) {
          // Complete Ember Hound special round -> guaranteed Max Ammo reward + restore normal progression
          this.isSpecialRound = false;
          this.nextSpecialRound = this.round + 4 + (Math.random() < 0.5 ? 0 : 1);

          // Spawn guaranteed Max Ammo at the final hound's death spot (or safely near player)
          let dropX = this.lastHoundKillPos ? this.lastHoundKillPos.x : this.playerX;
          let dropZ = this.lastHoundKillPos ? this.lastHoundKillPos.z : this.playerZ;
          if (!this.navGrid.isPointReachableFrom(dropX, dropZ, this.playerX, this.playerZ, 0.45)) {
            dropX = this.playerX;
            dropZ = this.playerZ;
          }
          const [safeX, safeZ] = resolveCircleColliders(dropX, dropZ, 0.5, this.facility.colliders, this.openDoors);
          this.powerUpMgr.spawnDrop('max_ammo', safeX, safeZ, 35.0);
          this.sound.playPowerUpDrop();

          this.roundTransitionTimer = 5.5;
          this.showRoundBanner(
            'SWARM NEUTRALIZED',
            'MAX AMMO DEPLOYED • NORMAL WAVES RESUMING',
            'cleared'
          );
          this.sound.playHoundRoundClear();
          this.addPoints(150 * this.round);
        } else {
          this.roundTransitionTimer = 4.5;
          this.showRoundBanner(`ROUND ${this.round} CLEARED`, 'PREPARING NEXT WAVE...');
          this.sound.playRoundEnd();
          this.addPoints(100 * this.round);
        }
      }
    }

    this.zombieMgr.update(
      dt,
      this.playerX,
      this.playerZ,
      this.downed,
      this.reviveRecoveryTimer,
      this.navGrid,
      this.facility.colliders,
      this.openDoors,
      (dmg) => this.onPlayerDamaged(dmg),
      this.getActiveLureTarget(),
      this.facility.getSurfaceHeightAt
    );
  }

  private clearOwnedStimsOnDown(): void {
    const hadStims = this.ownedStims.size > 0;
    this.ownedStims.clear();
    this.maxHealth = 100;
    if (this.health > this.maxHealth) this.health = this.maxHealth;

    // Lose 3rd weapon slot if Tactical Holster was lost
    if (this.loadout.length > 2) {
      this.loadout.splice(2);
      if (this.activeSlot >= this.loadout.length) {
        this.activeSlot = Math.max(0, this.loadout.length - 1);
      }
      this.rebuildViewmodel();
    }
    if (hadStims) {
      this.showToast('DOWNED — ENHANCEMENTS LOST! EMERGENCY DEFIB ACTIVATED');
    }
  }

  private onPlayerDamaged(dmg: number): void {
    if (this.devInvulnerable || this.devNoclipMode || this.downed || this.reviveRecoveryTimer > 0 || this.screen !== 'playing') return;
    if (this.buildableMgr && this.buildableMgr.shieldHp > 0) {
      const prevShield = this.buildableMgr.shieldHp;
      dmg = this.buildableMgr.absorbShieldDamage(dmg);
      if (this.buildableMgr.shieldHp <= 0 && prevShield > 0) {
        this.showToast('BALLISTIC BIO-SHIELD SHATTERED — REBUILD AT WORKBENCH!');
      }
    }
    this.health = Math.max(0, this.health - dmg);
    this.healthRegenDelay = 4.0;
    this.damageFlashAlpha = 0.85;
    this.sound.playPlayerHurt();

    if (this.health <= 0) {
      // Drop live cooked grenade at feet if downed while cooking
      if (this.cookingFrag) {
        const remFuse = Math.max(0.25, this.fragCookTimer);
        this.cookingFrag = false;
        this.fragHeldInputCode = null;
        this.grenadePivot.visible = false;
        this.elGrenadeCookHud.classList.remove('visible', 'urgent');
        this.spawnThrownGrenadeProjectile('frag', remFuse, true);
      }

      this.diving = false;
      this.diveSpeed = 0;
      this.diveRecoveryTimer = 0;

      const canSoloSelfRevive = this.gameMode === 'solo' && this.soloRevivesLeft > 0;
      if (canSoloSelfRevive) {
        // Consume exactly one self-revive charge immediately; never reset the 3-purchase match limit
        this.soloRevivesLeft = Math.max(0, this.soloRevivesLeft - 1);
        const explosiveDual = this.isStartingPistolOverclocked();
        this.clearOwnedStimsOnDown();
        this.enterLastStand(explosiveDual);
        // Immediately disengage all living zombies from player and switch them to WANDER
        this.zombieMgr.onPlayerDowned(this.playerX, this.playerZ, this.navGrid);
      } else {
        this.clearOwnedStimsOnDown();
        this.triggerGameOver();
      }
    }
  }

  private updateScoreboardUI(): void {
    if (!this.ready) return;
    const zone = this.facility.getZoneAt(this.playerX, this.playerZ);
    const mins = Math.floor(this.timeSurvived / 60);
    const secs = Math.floor(this.timeSurvived % 60);
    document.getElementById('sb-zone')!.textContent = this.facility.getZoneDisplayName(zone);
    document.getElementById('sb-round')!.textContent = String(this.round);
    document.getElementById('sb-points')!.textContent = String(this.points);
    document.getElementById('sb-score')!.textContent = String(this.totalPointsEarned);
    document.getElementById('sb-kills')!.textContent = String(this.kills);
    document.getElementById('sb-headshots')!.textContent = String(this.headshots);
    document.getElementById('sb-melee')!.textContent = String(this.meleeKills);
    document.getElementById('sb-grenade-kills')!.textContent = String(this.grenadeKills);
    document.getElementById('sb-revives')!.textContent = String(this.soloRevivesLeft);
    document.getElementById('sb-time')!.textContent =
      `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const echoCount = this.echoCluesFound.size;
    const echoTotal = this.facility.projectEcho.clues.length;
    this.elSbEchoRow.classList.toggle('completed', this.echoCompleted);
    this.elSbEchoRow.classList.toggle('active', this.echoStarted && !this.echoCompleted);
    this.elSbEchoStatus.textContent = this.echoCompleted
      ? 'COMPLETED'
      : this.echoStarted
        ? `IN PROGRESS (${echoCount}/${echoTotal})`
        : 'NOT DISCOVERED';
  }

  private updateHUD(): void {
    if (!this.ready) return;
    const zone = this.facility.getZoneAt(this.playerX, this.playerZ);
    this.elZone.textContent = this.facility.getZoneDisplayName(zone);
    this.elPower.textContent = this.powerOn ? 'POWER ONLINE' : 'POWER OFFLINE';
    this.elPower.classList.toggle('online', this.powerOn);

    const aliveCount = this.zombieMgr.getAliveCount();
    const pendingStrikes = this.getPendingUnmaterializedStrikes();
    const remaining = this.roundQueue + pendingStrikes + aliveCount;
    this.elRemaining.textContent = String(remaining);

    if (this.lastHudRound !== this.round) {
      this.elRound.textContent = String(this.round);
      if (this.lastHudRound >= 1) {
        this.elRound.classList.remove('round-shift');
        void this.elRound.offsetWidth;
        this.elRound.classList.add('round-shift');
      }
      this.lastHudRound = this.round;
    }

    if (this.lastHudPoints !== this.points) {
      this.elPoints.textContent = this.points.toLocaleString('en-US');
      if (this.lastHudPoints >= 0) {
        this.elPoints.classList.remove('bump');
        void this.elPoints.offsetWidth;
        this.elPoints.classList.add('bump');
      }
      this.lastHudPoints = this.points;
    }

    const hpInt = Math.ceil(this.health);
    const hpPct = Math.max(0, Math.min(100, (this.health / this.maxHealth) * 100));
    this.elHealthNum.textContent = `${hpInt} / ${this.maxHealth}`;
    this.elHealthFill.style.width = `${hpPct}%`;
    this.elOperatorPortrait?.classList.toggle('critical', this.downed || hpPct <= 35);

    this.elStance.textContent = this.downed
      ? 'DOWNED'
      : this.devModeActive && this.devFlightMode && this.devNoclipMode
      ? 'FLIGHT+NOCLIP'
      : this.devModeActive && this.devFlightMode
      ? 'FLIGHT'
      : this.devModeActive && this.devNoclipMode
      ? 'NOCLIP'
      : this.diving
      ? 'DIVING'
      : this.stance === 'prone'
      ? 'PRONE'
      : this.stance === 'crouching'
      ? 'CROUCH'
      : 'STAND';

    // Update Solo Emergency Defib Charges HUD indicator
    const defibEmpty = this.soloRevivesLeft <= 0;
    const defibDepleted = defibEmpty && this.emergencyDefibPurchases >= 3;
    this.elDefibCharges.classList.toggle('empty', defibEmpty && !defibDepleted);
    this.elDefibCharges.classList.toggle('depleted', defibDepleted);
    this.elDefibLabel.textContent = defibDepleted
      ? 'DEFIB DEPLETED'
      : `DEFIB ${this.soloRevivesLeft}/3`;
    const pipsHtml = [0, 1, 2]
      .map((idx) => `<span class="defib-pip${idx < this.soloRevivesLeft ? ' filled' : ''}"></span>`)
      .join('');
    if (this.elDefibPips.innerHTML !== pipsHtml) {
      this.elDefibPips.innerHTML = pipsHtml;
    }

    const stimMeta: Record<StimId, { code: string; label: string; color: string; icon: string }> = {
      vitality: {
        code: 'VIT',
        label: 'VITALITY',
        color: '#d9382e',
        icon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M8 3h4v5h5v4h-5v5H8v-5H3V8h5V3z"/></svg>',
      },
      reload_stim: {
        code: 'KIN',
        label: 'KINETIC',
        color: '#3fb972',
        icon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M3 4l7 6-7 6V4zm7 0l7 6-7 6V4z"/></svg>',
      },
      rapid_fire: {
        code: 'ROF',
        label: 'RAPID-FIRE',
        color: '#d89b32',
        icon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M5 3h3.5v14H5V3zm6.5 0H15v14h-3.5V3z"/></svg>',
      },
      emergency_defib: {
        code: 'DFB',
        label: 'DEFIB',
        color: '#38b8cf',
        icon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M11.5 2L4 11h5l-1.2 7L16 9h-5l.5-7z"/></svg>',
      },
      adrenaline_surge: {
        code: 'ADR',
        label: 'ADRENALINE',
        color: '#e5d44c',
        icon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M4 15l5-5-2.5-2.5L14 3l-2.5 6L14 11.5 4 15z"/></svg>',
      },
      tactical_holster: {
        code: 'HOL',
        label: 'HOLSTER',
        color: '#2dc4b0',
        icon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M3 4h14v2.5H3V4zm0 4.8h14v2.5H3V8.8zm0 4.8h14V16H3v-2.4z"/></svg>',
      },
      precision_optics: {
        code: 'OPT',
        label: 'OPTICS',
        color: '#b462e8',
        icon: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10" cy="10" r="5.5"/><path d="M10 2v3.2M10 14.8V18M2 10h3.2M14.8 10H18"/></svg>',
      },
      blast_shield: {
        code: 'BLS',
        label: 'BLAST',
        color: '#e86f30',
        icon: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M10 2l7 3v5c0 4.2-3 7-7 8.4C6 17 3 14.2 3 10V5l7-3z"/></svg>',
      },
    };
    let stimHtml = Array.from(this.ownedStims)
      .map((id) => {
        const m = stimMeta[id];
        return `<div class="perk-badge" style="--stim-col:${m.color}" title="${m.label}">${m.icon}<span class="perk-badge-code">${m.code}</span></div>`;
      })
      .join('');
    if (this.buildableMgr) {
      if (this.buildableMgr.shieldHp > 0) {
        stimHtml += `<div class="perk-badge aux-chip" style="--stim-col:#38b8cf"><span class="perk-badge-code">SHIELD ${this.buildableMgr.shieldHp}</span></div>`;
      }
      if (this.buildableMgr.activeDeployable && this.buildableMgr.deployableCharges > 0) {
        const r = BUILDABLE_RECIPES[this.buildableMgr.activeDeployable];
        const col = `#${r.accentColor.toString(16).padStart(6, '0')}`;
        stimHtml += `<div class="perk-badge aux-chip" style="--stim-col:${col}"><span class="perk-badge-code">[B] ${r.shortName} ×${this.buildableMgr.deployableCharges}</span></div>`;
      }
    }
    if (this.elStimBar.innerHTML !== stimHtml) {
      this.elStimBar.innerHTML = stimHtml;
    }

    const inst = this.loadout[this.activeSlot] ?? null;
    let activeDisplayName = 'UNARMED';
    if (this.downed && this.lastStandActive) {
      const dualName = this.lastStandExplosive ? 'HYPERION-X DUAL CORES' : 'PULSE-9 DUAL PISTOLS';
      activeDisplayName = dualName;
      this.elWeaponName.textContent = dualName;
      this.elWeaponName.classList.toggle('overclocked', this.lastStandExplosive);
      this.elWeaponName.classList.remove('prototype');
      this.elAmmoMag.textContent = this.devUnlimitedAmmo ? '∞' : String(this.lastStandMag);
      this.elAmmoMag.classList.toggle('low', !this.devUnlimitedAmmo && this.lastStandMag <= Math.ceil(this.lastStandMagSize * 0.25));
      this.elAmmoReserve.textContent = this.devUnlimitedAmmo ? '∞' : String(this.lastStandReserve);
      this.elReloadStatus.textContent = this.reloading
        ? 'RELOADING DUALS...'
        : !this.devUnlimitedAmmo && this.lastStandMag === 0 && this.lastStandReserve === 0
        ? 'OUT OF AMMO'
        : 'EMERGENCY PROTOCOL';
      this.elProtoSpecial.classList.remove('visible');
      this.syncWindowState(zone, aliveCount, remaining, dualName, {
        id: 'm9_pistol',
        mag: this.lastStandMag,
        reserve: this.lastStandReserve,
        overclocked: this.lastStandExplosive,
      });
    } else if (inst) {
      const stats = this.getStatsFor(inst);
      activeDisplayName = stats.displayName;
      this.elWeaponName.textContent = stats.displayName;
      this.elWeaponName.classList.toggle('overclocked', inst.overclocked);
      this.elWeaponName.classList.toggle('prototype', isPrototypeWeapon(inst.id));
      this.elAmmoMag.textContent = this.devUnlimitedAmmo ? '∞' : String(inst.mag);
      const isLowAmmo = !this.devUnlimitedAmmo && inst.mag <= Math.ceil(stats.magSize * 0.25);
      this.elAmmoMag.classList.toggle('low', isLowAmmo);
      this.elAmmoReserve.textContent = this.devUnlimitedAmmo ? '∞' : String(inst.reserve);
      this.elReloadStatus.textContent = this.reloading
        ? 'RELOADING...'
        : this.reviveRecoveryTimer > 0
        ? 'RECOVERING...'
        : !this.devUnlimitedAmmo && inst.mag === 0 && inst.reserve === 0
        ? 'OUT OF AMMO'
        : !this.devUnlimitedAmmo && inst.mag === 0 && inst.reserve > 0
        ? 'PRESS R TO RELOAD'
        : isLowAmmo
        ? 'LOW AMMO'
        : '';

      if (isPrototypeWeapon(inst.id)) {
        const specKey = formatBindingCode(this.settings.keybinds.specialAttack);
        const specName =
          inst.id === 'cryo_vortex'
            ? inst.overclocked
              ? 'CRYO-NOVA'
              : 'CRYO-BURST'
            : inst.id === 'plasma_carbine'
            ? inst.overclocked
              ? 'ARC LANCE'
              : 'PLASMA BEAM'
            : inst.id === 'vortex_pulse_pistol'
            ? inst.overclocked
              ? 'OVERDRIVE NOVA'
              : 'PULSE BURST'
            : this.prototypeProjectiles.some((p) => p.kind === 'singularity_orb')
            ? 'COLLAPSE RIFT'
            : 'GRAVITY PULSE';
        this.elProtoSpecial.classList.add('visible');
        const onCd = this.specialAttackCooldown > 0.05;
        this.elProtoSpecial.classList.toggle('cooldown', onCd);
        this.elProtoSpecial.textContent = onCd
          ? `[${specKey}] ${specName} (${this.specialAttackCooldown.toFixed(1)}s)`
          : `[${specKey}] ${specName} READY`;
      } else {
        this.elProtoSpecial.classList.remove('visible');
      }

      this.syncWindowState(zone, aliveCount, remaining, stats.displayName, inst);
    } else {
      this.elWeaponName.textContent = 'UNARMED';
      this.elWeaponName.classList.remove('overclocked', 'prototype');
      this.elAmmoMag.textContent = '0';
      this.elAmmoMag.classList.remove('low');
      this.elAmmoReserve.textContent = '0';
      this.elReloadStatus.textContent = this.facility.overclockStation.state !== 'idle' ? 'RETRIEVE WEAPON AT FORGE' : '';
      this.elProtoSpecial.classList.remove('visible');
      this.syncWindowState(zone, aliveCount, remaining, 'UNARMED', null);
    }

    if (this.lastHudWeaponName && this.lastHudWeaponName !== activeDisplayName) {
      this.elWeaponName.classList.remove('swap-anim');
      void this.elWeaponName.offsetWidth;
      this.elWeaponName.classList.add('swap-anim');
    }
    this.lastHudWeaponName = activeDisplayName;

    // Developer Mode active HUD badge & optional perf telemetry bar
    if (this.devModeActive) {
      this.elDevActiveBadge.classList.add('visible');
      const devKey = formatBindingCode(this.settings.keybinds.devPanel);
      const flags: string[] = [];
      if (this.devFlightMode) flags.push('FLIGHT');
      if (this.devNoclipMode) flags.push('NOCLIP');
      if (this.devInvulnerable) flags.push('INVULN');
      if (this.devUnlimitedAmmo) flags.push('INF AMMO');
      if (this.zombieMgr.aiPaused) flags.push('AI PAUSED');
      if (this.devRoundPaused) flags.push('ROUND PAUSED');
      const suffix = flags.length > 0 ? ` • ${flags.join(' | ')}` : '';
      this.elDevActiveBadge.textContent = `DEV SANDBOX ACTIVE [${devKey}]${suffix}`;
    } else {
      this.elDevActiveBadge.classList.remove('visible');
    }

    if (this.devDebugVis.perfHud) {
      this.elDevPerfBar.classList.add('visible');
      this.elDevPerfBar.textContent = `FPS: ${Math.round(this.fpsEma)} (${this.frameMsEma.toFixed(1)}ms) • HOSTILES: ${aliveCount} • PROJ: ${this.prototypeProjectiles.length}`;
    } else {
      this.elDevPerfBar.classList.remove('visible');
    }

    // Optional subtle HUD quest tracker (press J to toggle; shows active PROJECT ECHO progress 0/3..3/3)
    const questStates = this.getQuestStates();
    const activeQuest = questStates.find((q) => q.discovered && !q.completed);
    if (activeQuest && this.questTrackerVisible) {
      this.elQuestTracker.classList.add('visible');
      this.elQuestTitle.textContent = `${activeQuest.title} (${activeQuest.progressCount}/${activeQuest.progressTarget})`;
      this.elQuestStep.textContent = activeQuest.statusLabel;
    } else {
      this.elQuestTracker.classList.remove('visible');
    }
    const echoCount = this.echoCluesFound.size;
    const echoTotal = this.facility.projectEcho.clues.length;
    this.elSbEchoRow.classList.toggle('completed', this.echoCompleted);
    this.elSbEchoRow.classList.toggle('active', this.echoStarted && !this.echoCompleted);
    this.elSbEchoStatus.textContent = this.echoCompleted
      ? 'COMPLETED'
      : this.echoStarted
        ? `IN PROGRESS (${echoCount}/${echoTotal})`
        : 'NOT DISCOVERED';

    this.elGrenades.textContent = String(this.grenades);
    this.elFragDisc?.classList.toggle('empty', this.grenades <= 0);
    this.elSpecialCount.textContent = String(this.specialGrenades);
    this.elSpecialWrap?.classList.toggle('empty', this.specialGrenades <= 0);

    // Render active temporary power-ups bar with icons & live countdowns
    if (this.powerUpMgr) {
      const timedKeys: Array<'insta_kill' | 'double_points' | 'fire_sale'> = [
        'insta_kill',
        'double_points',
        'fire_sale',
      ];
      const puHtml = timedKeys
        .filter((k) => this.powerUpMgr.isActive(k))
        .map((k) => {
          const meta = POWERUP_META[k];
          const rem = this.powerUpMgr.getRemaining(k);
          const expiring = rem <= 5.0 ? ' expiring' : '';
          return `<div class="powerup-chip${expiring}" style="--pu-col:${meta.cssColor}"><span class="powerup-chip-icon">${meta.svgIcon}</span><div class="powerup-chip-meta"><span class="powerup-chip-name">${meta.label}</span><span class="powerup-chip-timer">${Math.ceil(rem)}s</span></div></div>`;
        })
        .join('');
      if (this.elPowerUpBar.innerHTML !== puHtml) {
        this.elPowerUpBar.innerHTML = puHtml;
      }
    }

    if (this.scoreboardVisible) {
      this.updateScoreboardUI();
    }
  }

  private syncWindowState(
    zone: ZoneId,
    aliveCount: number,
    remaining: number,
    weaponName: string,
    inst: WeaponInstance | null
  ): void {
    if (!window.game) return;
    window.game.state = {
      screen: this.screen,
      score: this.totalPointsEarned,
      points: this.points,
      totalPointsEarned: this.totalPointsEarned,
      round: this.round,
      isSpecialRound: this.isSpecialRound,
      specialRoundCount: this.specialRoundCount,
      pendingHoundStrikes: this.getPendingUnmaterializedStrikes(),
      kills: this.kills,
      meleeKills: this.meleeKills,
      lives: this.soloRevivesLeft + (this.downed ? 0 : 1),
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      downed: this.downed,
      reviveProgress: Number(this.reviveProgress.toFixed(3)),
      reviveRecoveryTimer: Number(this.reviveRecoveryTimer.toFixed(3)),
      soloRevivesLeft: this.soloRevivesLeft,
      defibPurchases: this.emergencyDefibPurchases,
      defibMachineRemoved: this.defibMachineRemoved,
      lastStandActive: this.lastStandActive,
      lastStandExplosive: this.lastStandExplosive,
      startingPistolOverclocked: this.isStartingPistolOverclocked(),
      inspecting: this.inspectTimer > 0,
      powerOn: this.powerOn,
      zone,
      zombiesRemaining: remaining,
      zombiesAlive: aliveCount,
      weapon: weaponName,
      loadoutCount: this.loadout.length,
      activeSlot: this.activeSlot,
      meleeWeapon: MELEE_WEAPON_DEFS[this.meleeWeaponId].name,
      meleeKey: this.settings.keybinds.melee,
      meleeCooldown: Number(this.meleeCooldown.toFixed(3)),
      mag: inst ? inst.mag : 0,
      reserve: inst ? inst.reserve : 0,
      grenades: this.grenades,
      maxGrenades: this.maxGrenades,
      cookingFrag: this.cookingFrag,
      fragCookRemaining: Number(Math.max(0, this.fragCookTimer).toFixed(3)),
      specialGrenadeType: this.specialGrenadeType,
      specialGrenades: this.specialGrenades,
      maxSpecialGrenades: this.maxSpecialGrenades,
      stance: this.stance,
      diving: this.diving,
      diveRecoveryTimer: Number(this.diveRecoveryTimer.toFixed(3)),
      diveBlastCount: this.diveBlastCount,
      lastDiveBlast: this.lastDiveBlast ? { ...this.lastDiveBlast } : null,
      fov: this.settings.fov,
      stims: Array.from(this.ownedStims),
      overclockState: this.facility.overclockStation.state,
      dataCoresFound: this.dataCoresFound,
      ordnanceLockerCost: this.getOrdnanceLockerCost(),
      prototypesOwned: this.loadout.map((w) => w.id).filter((id) => isPrototypeWeapon(id)),
      questsCompleted: Array.from(this.claimedQuestRewards),
      projectEcho: {
        started: this.echoStarted,
        completed: this.echoCompleted,
        rewardGranted: this.echoRewardGranted,
        cluesFoundCount: this.echoCluesFound.size,
        totalClues: this.facility.projectEcho.clues.length,
        cluesFoundIds: Array.from(this.echoCluesFound),
      },
      activeProjectiles: this.prototypeProjectiles.length,
      activePowerUps: this.powerUpMgr
        ? this.powerUpMgr.getActiveTimers()
        : { insta_kill: 0, double_points: 0, fire_sale: 0 },
      droppedPowerUpsCount: this.powerUpMgr ? this.powerUpMgr.drops.length : 0,
      devModeActive: this.devModeActive,
      devPanelOpen: this.devPanelOpen,
      flightMode: this.devFlightMode,
      noclipMode: this.devNoclipMode,
      unlimitedAmmo: this.devUnlimitedAmmo,
      invulnerable: this.devInvulnerable,
      aiPaused: this.zombieMgr ? this.zombieMgr.aiPaused : false,
      roundPaused: this.devRoundPaused,
      shieldHp: this.buildableMgr ? this.buildableMgr.shieldHp : 0,
      shieldMaxHp: this.buildableMgr ? this.buildableMgr.shieldMaxHp : 250,
      activeDeployable: this.buildableMgr ? this.buildableMgr.activeDeployable : null,
      deployableCharges: this.buildableMgr ? this.buildableMgr.deployableCharges : 0,
      deployedCount: this.buildableMgr ? this.buildableMgr.deployedDevices.length : 0,
      specialAttackCooldown: Number(this.specialAttackCooldown.toFixed(2)),
      graphicsPreset: this.settings.graphics.preset,
      fps: Math.round(this.fpsEma),
      audio: this.sound.getAudioState(),
      player: {
        x: Number(this.playerX.toFixed(2)),
        y: Number(this.playerY.toFixed(2)),
        z: Number(this.playerZ.toFixed(2)),
        yaw: Number(this.camera.rotation.y.toFixed(2)),
      },
    };
  }

  private registerWindowHandle(): void {
    window.game = {
      state: {
        screen: 'title',
        score: 500,
        points: 500,
        totalPointsEarned: 500,
        round: 1,
        isSpecialRound: false,
        specialRoundCount: 0,
        pendingHoundStrikes: 0,
        kills: 0,
        meleeKills: 0,
        lives: 1,
        health: 100,
        maxHealth: 100,
        downed: false,
        reviveProgress: 0,
        reviveRecoveryTimer: 0,
        soloRevivesLeft: 0,
        defibPurchases: 0,
        defibMachineRemoved: false,
        lastStandActive: false,
        lastStandExplosive: false,
        startingPistolOverclocked: false,
        inspecting: false,
        powerOn: false,
        zone: 'lab',
        zombiesRemaining: 0,
        zombiesAlive: 0,
        weapon: 'M9 Service Pistol',
        loadoutCount: 1,
        activeSlot: 0,
        meleeWeapon: 'Combat Knife',
        meleeKey: this.settings.keybinds.melee,
        meleeCooldown: 0,
        mag: 8,
        reserve: 80,
        grenades: 4,
        maxGrenades: 4,
        cookingFrag: false,
        fragCookRemaining: 0,
        specialGrenadeType: 'pulse_lure',
        specialGrenades: 0,
        maxSpecialGrenades: 3,
        stance: 'standing',
        diving: false,
        diveRecoveryTimer: 0,
        diveBlastCount: 0,
        lastDiveBlast: null,
        fov: this.settings.fov,
        stims: [],
        overclockState: 'idle',
        dataCoresFound: 0,
        ordnanceLockerCost: 950,
        prototypesOwned: [],
        questsCompleted: [],
        activeProjectiles: 0,
        activePowerUps: { insta_kill: 0, double_points: 0, fire_sale: 0 },
        droppedPowerUpsCount: 0,
        devModeActive: false,
        devPanelOpen: false,
        flightMode: false,
        noclipMode: false,
        unlimitedAmmo: false,
        invulnerable: false,
        aiPaused: false,
        roundPaused: false,
        shieldHp: 0,
        shieldMaxHp: 250,
        activeDeployable: null,
        deployableCharges: 0,
        deployedCount: 0,
        specialAttackCooldown: 0,
        graphicsPreset: this.settings.graphics.preset,
        fps: 60,
        audio: this.sound.getAudioState(),
        player: { x: 0, y: 1.65, z: 3.6, yaw: 0 },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds * 60));
        const stepDt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(Math.min(0.05, stepDt));
        }
      },
      pause: () => this.pauseGame(),
      resume: () => this.resumeGame(),
      setAudioMuted: (muted: boolean) => {
        this.settings.muted = Boolean(muted);
        this.applySettings();
        savePlayerSettings(this.settings);
        this.renderSettingsUI();
        return this.sound.isMuted();
      },
      setAudioVolumes: (master?: number, ambient?: number) => {
        if (typeof master === 'number' && Number.isFinite(master)) {
          this.settings.masterVolume = Math.max(0, Math.min(1, master));
        }
        if (typeof ambient === 'number' && Number.isFinite(ambient)) {
          this.settings.ambientVolume = Math.max(0, Math.min(1, ambient));
        }
        this.applySettings();
        savePlayerSettings(this.settings);
        this.renderSettingsUI();
      },
      teleportToZone: (zone: ZoneId) => {
        const coords: Record<ZoneId, [number, number, number]> = {
          lab: [0, 3.6, 0],
          barracks: [0, -12.5, 0],
          power: [-17.0, -22.5, Math.PI / 2],
          research: [17.0, -21.0, -Math.PI / 2],
          testing: [0, -23.5, 0],
          loading: [-14.5, -2.5, Math.PI / 2],
          ops: [12.5, -3.0, -Math.PI / 2],
          archives: [32.0, -22.0, -Math.PI / 2],
          containment: [22.0, -39.0, 0],
          tunnels: [-18.0, -39.0, 0],
          reactor: [0.0, -46.5, 0],
          exterior: [0.0, 15.0, Math.PI],
          security_annex: [-32.5, 22.0, 0],
          warehouse: [33.0, 12.0, Math.PI],
          aux_research: [0.0, 48.0, Math.PI],
          service_tunnel: [-30.5, -12.0, Math.PI],
        };
        const [x, z, yaw] = coords[zone];
        this.playerX = x;
        this.playerZ = z;
        this.diving = false;
        this.diveSpeed = 0;
        this.diveRecoveryTimer = 0;
        this.unlockedZones.add(zone);
        this.camera.position.set(x, this.playerY, z);
        this.camera.rotation.set(0, yaw, 0, 'YXZ');
        this.updateHUD();
      },
      setPlayerPose: (x: number, z: number, yaw = 0, pitch = 0) => {
        this.playerX = x;
        this.playerZ = z;
        this.camera.position.set(x, this.playerY, z);
        this.camera.rotation.set(pitch, yaw, 0, 'YXZ');
        this.camera.updateMatrixWorld(true);
        this.updateHUD();
      },
      setStance: (stance: PlayerStance) => {
        this.diving = false;
        this.diveSpeed = 0;
        this.diveRecoveryTimer = 0;
        this.grounded = true;
        this.playerVelY = 0;
        this.stance = stance;
        this.playerY = stance === 'prone' ? 0.55 : stance === 'crouching' ? 1.10 : 1.65;
        this.camera.position.y = this.playerY;
        this.updateHUD();
      },
      triggerDive: () => {
        const ok = this.tryInitiateTacticalDive();
        this.updateHUD();
        return ok;
      },
      grantStim: (id: StimId) => {
        this.ownedStims.add(id);
        if (id === 'vitality') {
          this.maxHealth = 250;
          this.health = 250;
        } else if (id === 'emergency_defib') {
          this.soloRevivesLeft = Math.max(1, this.soloRevivesLeft);
        }
        this.updateHUD();
        return true;
      },
      removeStim: (id: StimId) => {
        this.ownedStims.delete(id);
        if (id === 'vitality') {
          this.maxHealth = 100;
          this.health = Math.min(this.health, 100);
        }
        this.updateHUD();
      },
      setAds: (active: boolean) => {
        this.adsOverride = active;
        this.adsBlend = active ? 1 : 0;
        this.updateHUD();
      },
      grantPoints: (amount: number) => {
        this.addPoints(amount, false);
        this.updateHUD();
      },
      togglePower: () => {
        this.powerOn = !this.powerOn;
        this.facility.setPowerState(this.powerOn);
        this.updateHUD();
      },
      setRound: (round: number) => {
        this.zombieMgr.clearAll();
        this.health = this.maxHealth;
        this.downed = false;
        this.downedWithDefib = false;
        this.diving = false;
        this.diveSpeed = 0;
        this.diveRecoveryTimer = 0;
        this.grounded = true;
        this.playerVelY = 0;
        this.stance = 'standing';
        this.playerY = 1.65;
        this.reviveProgress = 0;
        this.reviveRecoveryTimer = 0;
        this.elDowned.classList.remove('visible');
        this.beginRound(Math.max(1, Math.floor(round)));
        this.updateHUD();
      },
      heal: () => {
        const wasDowned = this.downed;
        this.health = this.maxHealth;
        this.downed = false;
        this.downedWithDefib = false;
        this.diving = false;
        this.diveSpeed = 0;
        this.diveRecoveryTimer = 0;
        this.grounded = true;
        this.playerVelY = 0;
        this.stance = 'standing';
        this.playerY = 1.65;
        this.reviveProgress = 0;
        this.reviveRecoveryTimer = 0;
        this.elDowned.classList.remove('visible');
        if (wasDowned) {
          this.zombieMgr.onPlayerRevived(this.playerX, this.playerZ, this.navGrid);
        }
        this.updateHUD();
      },
      downPlayer: () => {
        this.reviveRecoveryTimer = 0;
        this.onPlayerDamaged(this.health + 50);
        this.updateHUD();
      },
      setInteractHeld: (held: boolean) => {
        this.interactHeldOverride = held;
      },
      pressInteract: () => {
        const inter = this.getCurrentInteraction();
        if (!inter) return false;
        inter.onTrigger();
        this.updateHUD();
        return inter.canTrigger;
      },
      getInteractPrompt: () => {
        const inter = this.getCurrentInteraction();
        return inter ? inter.promptHtml.replace(/<[^>]+>/g, '') : null;
      },
      getMachines: () => ({
        bioStims: this.facility.bioStims.map((s) => ({
          id: s.id,
          name: s.name,
          cost: s.cost,
          x: s.x,
          z: s.z,
          facing: s.facing,
          zone: s.zone,
          collider: s.collider,
        })),
        ordnanceLocker: {
          x: this.facility.ordnanceLocker.x,
          z: this.facility.ordnanceLocker.z,
          collider: this.facility.ordnanceLocker.collider,
        },
        overclockStation: {
          x: this.facility.overclockStation.x,
          z: this.facility.overclockStation.z,
          state: this.facility.overclockStation.state,
          collider: this.facility.overclockStation.collider,
        },
        windows: this.facility.windows.map((w) => ({
          id: w.id,
          zone: w.zone,
          x: w.x,
          z: w.z,
          spawnX: w.spawnX,
          spawnZ: w.spawnZ,
        })),
      }),
      equipWeapon: (id: WeaponId, overclocked = false) => {
        if (!WEAPON_DEFS[id]) return;
        this.giveWeapon(id, overclocked);
        this.fireCooldown = 0;
        this.updateHUD();
      },
      overclockCurrentWeapon: () => {
        const cur = this.loadout[this.activeSlot];
        cur.overclocked = true;
        if (cur.id === 'm9_pistol') {
          this.startingPistolOverclocked = true;
        }
        const stats = this.getStatsFor(cur);
        cur.mag = stats.magSize;
        cur.reserve = stats.reserveMax;
        this.burstRemaining = 0;
        this.burstTimer = 0;
        this.rebuildViewmodel();
        this.updateHUD();
        return {
          overclocked: cur.overclocked,
          displayName: stats.displayName,
          specialEffect: stats.specialEffect,
        };
      },
      getWeaponStats: () => {
        const cur = this.loadout[this.activeSlot];
        const stats = this.getStatsFor(cur);
        return {
          id: cur.id,
          displayName: stats.displayName,
          category: stats.def.category,
          fireMode: stats.fireMode,
          overclocked: cur.overclocked,
          damage: stats.damage,
          headshotMult: stats.headshotMult,
          pellets: stats.pellets,
          rpm: stats.rpm,
          magSize: stats.magSize,
          reserveMax: stats.reserveMax,
          reloadTime: stats.reloadTime,
          effectiveRange: stats.effectiveRange,
          maxFalloffRange: stats.maxFalloffRange,
          minDamageMult: stats.minDamageMult,
          maxPenetration: stats.maxPenetration,
          penetrationFalloff: stats.penetrationFalloff,
          specialEffect: stats.specialEffect,
        };
      },
      fireShot: (zeroSpread = true) => {
        this.fireCooldown = 0;
        this.reloading = false;
        const res = this.fireCurrentWeapon(zeroSpread);
        this.updateHUD();
        return res;
      },
      triggerPrototypeSpecial: () => {
        this.specialAttackCooldown = 0;
        const ok = this.triggerPrototypeSpecialAttack();
        this.updateHUD();
        return ok;
      },
      getPrototypeTuning: () => ({ ...this.prototypeTuning }),
      setPrototypeTuning: (partial) => {
        this.prototypeTuning = { ...this.prototypeTuning, ...partial };
        return { ...this.prototypeTuning };
      },
      enableDevMode: (openPanel = true) => {
        this.enableDeveloperMode(openPanel);
      },
      disableDevMode: () => {
        this.exitDeveloperModeToNormal();
      },
      toggleDevPanel: (forceOpen?: boolean) => {
        this.toggleDeveloperPanel(forceOpen);
      },
      runDevPreset: (presetId: string) => {
        if (!this.devModeActive) this.enableDeveloperMode(false);
        this.runDevPreset(presetId, this.loadout[this.activeSlot]?.id ?? 'cryo_vortex', 15);
        this.updateHUD();
        return true;
      },
      throwGrenade: () => {
        const ok = this.tryThrowGrenade(true);
        this.updateHUD();
        return ok;
      },
      startCookGrenade: () => {
        const ok = this.startCookFrag('ApiFrag');
        this.updateHUD();
        return ok;
      },
      releaseCookGrenade: () => {
        const ok = this.releaseCookedFrag(true);
        this.updateHUD();
        return ok;
      },
      throwSpecialGrenade: () => {
        const ok = this.tryThrowSpecialGrenade(true);
        this.updateHUD();
        return ok;
      },
      grantSpecialGrenades: (type: SpecialGrenadeId, count: number) => {
        this.specialGrenadeType = type;
        this.specialGrenades = Math.max(0, Math.min(this.maxSpecialGrenades, count));
        this.refreshKeybindLabels();
        this.updateHUD();
      },
      detonateExplosionAt: (
        x: number,
        z: number,
        radius = 4.6,
        maxDamage = 180,
        crawlerChanceOverride?: number
      ) => {
        const res = this.detonateExplosionAt(x, z, radius, maxDamage, crawlerChanceOverride);
        this.updateHUD();
        return res;
      },
      getSettings: () => ({
        ...this.settings,
        keybinds: { ...this.settings.keybinds },
      }),
      updateSettings: (partial) => {
        if (typeof partial.sensitivity === 'number') this.settings.sensitivity = partial.sensitivity;
        if (typeof partial.adsSensitivity === 'number') this.settings.adsSensitivity = partial.adsSensitivity;
        if (typeof partial.invertY === 'boolean') this.settings.invertY = partial.invertY;
        if (typeof partial.fov === 'number') this.settings.fov = partial.fov;
        if (partial.keybinds) {
          this.settings.keybinds = sanitizeKeybinds({ ...this.settings.keybinds, ...partial.keybinds });
        }
        savePlayerSettings(this.settings);
        this.applySettings();
        this.renderSettingsUI();
        this.refreshKeybindLabels();
        this.updateHUD();
        return { ...this.settings, keybinds: { ...this.settings.keybinds } };
      },
      setMeleeKey: (code: string) => {
        this.setMeleeKey(code);
        this.updateHUD();
      },
      equipMeleeWeapon: (id: MeleeWeaponId) => {
        this.equipMeleeWeapon(id);
        this.updateHUD();
      },
      triggerMelee: () => {
        const res = this.tryMeleeAttack(true);
        this.updateHUD();
        return res;
      },
      spawnTestZombie: (distance = 1.65) => {
        const fwd = new THREE.Vector3();
        this.camera.getWorldDirection(fwd);
        fwd.y = 0;
        if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
        fwd.normalize();
        const zx = this.playerX + fwd.x * distance;
        const zz = this.playerZ + fwd.z * distance;
        const zYaw = Math.atan2(this.playerX - zx, this.playerZ - zz);
        const z = this.zombieMgr.spawnStandardAtPosition(zx, zz, zYaw, this.round, this.facility.windows[0]);
        this.updateHUD();
        return { id: z.id, hp: z.hp, maxHp: z.maxHp, round: this.round, movementType: z.movementType };
      },
      spawnZombieAt: (x: number, zPos: number, yaw = 0, movementType?: ZombieMovementType) => {
        const z = this.zombieMgr.spawnStandardAtPosition(
          x,
          zPos,
          yaw,
          this.round,
          this.facility.windows[0],
          movementType
        );
        this.updateHUD();
        return { id: z.id, hp: z.hp, maxHp: z.maxHp, round: this.round, movementType: z.movementType };
      },
      spawnZombieAtWindow: (windowId: string) => {
        const win = this.facility.windows.find((w) => w.id === windowId);
        if (!win) return null;
        const z = this.zombieMgr.spawnAtWindow(win, this.round);
        this.updateHUD();
        return { id: z.id, x: z.root.position.x, z: z.root.position.z };
      },
      clearZombies: () => {
        this.zombieMgr.clearAll();
        this.clearPendingHoundStrikes();
        this.updateHUD();
      },
      getZombies: () =>
        this.zombieMgr.zombies.map((z) => ({
          id: z.id,
          type: z.type,
          movementType: z.movementType,
          isCrawler: z.isCrawler,
          aiState: z.aiState,
          hp: Number(z.hp.toFixed(3)),
          maxHp: z.maxHp,
          speed: Number(z.speed.toFixed(3)),
          knifeHitsTaken: z.knifeHitsTaken,
          state: z.aiState,
          x: Number(z.root.position.x.toFixed(3)),
          z: Number(z.root.position.z.toFixed(3)),
          chillTimer: Number(z.chillTimer.toFixed(2)),
          isFrozen: z.isFrozen,
          wanderDest: z.wanderDest ? { x: Number(z.wanderDest.x.toFixed(2)), z: Number(z.wanderDest.z.toFixed(2)) } : null,
        })),
      getLoadout: () =>
        this.loadout.map((w) => {
          const stats = this.getStatsFor(w);
          return {
            id: w.id,
            mag: w.mag,
            reserve: w.reserve,
            magSize: stats.magSize,
            reserveMax: stats.reserveMax,
            overclocked: w.overclocked,
          };
        }),
      spawnPowerUp: (type: PowerUpType, x?: number, z?: number) => {
        const fwd = new THREE.Vector3();
        this.camera.getWorldDirection(fwd);
        fwd.y = 0;
        if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
        fwd.normalize();
        const px = x !== undefined ? x : this.playerX + fwd.x * 2.5;
        const pz = z !== undefined ? z : this.playerZ + fwd.z * 2.5;
        const drop = this.powerUpMgr.spawnDrop(type, px, pz);
        this.sound.playPowerUpDrop();
        this.updateHUD();
        return { id: drop.id, type: drop.type, x: Number(drop.x.toFixed(2)), z: Number(drop.z.toFixed(2)) };
      },
      getDroppedPowerUps: () =>
        this.powerUpMgr.drops.map((d) => ({
          id: d.id,
          type: d.type,
          x: Number(d.x.toFixed(2)),
          z: Number(d.z.toFixed(2)),
          life: Number(d.life.toFixed(2)),
          collected: d.collected,
        })),
      getWindows: () =>
        this.facility.windows.map((w) => ({
          id: w.id,
          zone: w.zone,
          planks: w.planks,
          maxPlanks: w.maxPlanks,
        })),
      damageWindow: (windowId: string, planksToRemove = 4) => {
        const win = this.facility.windows.find((w) => w.id === windowId);
        if (!win) return null;
        win.planks = Math.max(0, win.planks - planksToRemove);
        for (let i = 0; i < win.plankMeshes.length; i++) {
          win.plankMeshes[i].visible = i < win.planks;
        }
        this.updateHUD();
        return { id: win.id, planks: win.planks, maxPlanks: win.maxPlanks };
      },
      startHoundRound: () => {
        this.zombieMgr.clearAll();
        this.clearPendingHoundStrikes();
        this.health = this.maxHealth;
        this.downed = false;
        this.downedWithDefib = false;
        this.stance = 'standing';
        this.reviveProgress = 0;
        this.reviveRecoveryTimer = 0;
        this.elDowned.classList.remove('visible');
        this.beginRound(Math.max(this.round, 5), true);
        this.updateHUD();
      },
      spawnEmberHoundAt: (x: number, z: number, instant = false) => {
        if (instant) {
          const [rx, rz] = resolveCircleColliders(x, z, 0.40, this.facility.colliders, this.openDoors);
          const yaw = Math.atan2(this.playerX - rx, this.playerZ - rz);
          const h = this.zombieMgr.spawnEmberHoundAt(rx, rz, yaw, Math.max(1, this.specialRoundCount));
          this.updateHUD();
          return { id: h.id, strikeQueued: false, x: Number(rx.toFixed(2)), z: Number(rz.toFixed(2)) };
        }
        this.queueLightningHoundSpawn(x, z);
        this.updateHUD();
        return { strikeQueued: true, x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) };
      },
      getHoundSpawns: () =>
        this.facility.houndSpawns.map((sp) => ({
          id: sp.id,
          zone: sp.zone,
          x: sp.x,
          z: sp.z,
          valid: this.navGrid.isPointWalkable(sp.x, sp.z, 0.62),
          reachable: this.navGrid.isPointReachableFrom(sp.x, sp.z, this.playerX, this.playerZ, 0.62),
        })),
      getPrototypeRegistry: () =>
        ALL_PROTOTYPE_IDS.map((id) => {
          const cfg = PROTOTYPE_REGISTRY[id];
          const wDef = WEAPON_DEFS[id];
          return {
            id,
            name: wDef.name,
            overclockedName: wDef.overclock.name,
            inOrdnanceLocker: cfg.inOrdnanceLocker,
            ordnanceLockerWeight: cfg.ordnanceLockerWeight,
            mechanic: cfg.mechanic,
            questId: cfg.questId,
          };
        }),
      setPrototypeLockerWeight: (id: PrototypeWeaponId, weight: number, allowInLocker?: boolean) => {
        setPrototypeLockerWeight(id, weight, allowInLocker);
      },
      inspectWeapon: () => {
        const ok = this.tryStartInspectWeapon();
        this.updateHUD();
        return ok;
      },
      getExteriorWeatherState: () => this.exteriorWeather?.getDebugState() ?? null,
      lighting: {
        getTelemetry: () => this.lightingCtrl?.getTelemetry() ?? null,
        getExposureConfig: () => this.lightingCtrl?.getExposureConfig() ?? null,
        setExposureConfig: (partial: unknown) =>
          this.lightingCtrl?.setExposureConfig(partial as Partial<ExposureConfig>) ?? null,
        resetExposureDefaults: () => this.lightingCtrl?.resetExposureDefaults() ?? null,
        getVisFlags: () =>
          this.lightingCtrl?.getDebugVisFlags() ?? { activeLights: false, lightingBoundaries: false },
        setVisFlag: (key: 'activeLights' | 'lightingBoundaries', enabled: boolean) => {
          this.lightingCtrl?.setDebugVisFlag(key, enabled);
        },
        teleportToTransition: (transitionId: string) => this.teleportToLightingTransition(transitionId),
      },
      spawnSpecialEnemy: (type: 'armored_unit' | 'agile_subject', x: number, z: number, customHp?: number, customArmor?: number) => {
        const [rx, rz] = resolveCircleColliders(x, z, 0.48, this.facility.colliders, this.openDoors);
        const yaw = Math.atan2(this.playerX - rx, this.playerZ - rz);
        const unit =
          type === 'armored_unit'
            ? this.zombieMgr.spawnArmoredUnitAt(rx, rz, yaw, this.round)
            : this.zombieMgr.spawnAgileSubjectAt(rx, rz, yaw, this.round);
        if (customHp && customHp > 0) this.zombieMgr.setZombieHealth(unit.id, customHp);
        if (type === 'armored_unit' && customArmor !== undefined && customArmor >= 0) {
          this.zombieMgr.setZombieArmor(unit.id, customArmor);
        }
        this.updateHUD();
        return {
          id: unit.id,
          type: unit.type,
          hp: unit.hp,
          maxHp: unit.maxHp,
          armor: unit.armor,
          maxArmor: unit.maxArmor,
          armorBroken: unit.armorBroken,
          x: Number(rx.toFixed(2)),
          z: Number(rz.toFixed(2)),
        };
      },
      breakAllEnemyArmor: () => this.zombieMgr.breakAllArmor(),
      getBalanceConfig: () => this.zombieMgr.getBalanceConfig(),
      setBalanceConfig: (partial: any, applyToActive = true) =>
        this.zombieMgr.setBalanceConfig(partial, this.round, Math.max(1, this.specialRoundCount), applyToActive),
      resetBalanceConfig: () => this.zombieMgr.resetBalanceConfig(this.round, Math.max(1, this.specialRoundCount)),
      getRoundPlanSummary: (round: number, isSpecial = false) =>
        computeRoundPlanSummary(round, isSpecial, Math.max(1, Math.floor(round / 5)), this.zombieMgr.balanceConfig),
      simulateRound: (round: number, forceSpecial = false) => this.simulateRound(round, forceSpecial),
      runAiNavigationCheck: () => this.runAiNavigationCheck(),
      getSpecialEnemies: () =>
        this.zombieMgr.zombies
          .filter((z) => z.aiState !== 'DEAD' && (z.type === 'armored_unit' || z.type === 'agile_subject'))
          .map((z) => ({
            id: z.id,
            type: z.type,
            hp: z.hp,
            maxHp: z.maxHp,
            armor: z.armor,
            maxArmor: z.maxArmor,
            armorBroken: z.armorBroken,
            x: Number(z.root.position.x.toFixed(2)),
            z: Number(z.root.position.z.toFixed(2)),
          })),
      grantDefibCharge: (count = 1) => {
        this.soloRevivesLeft = Math.min(3, this.soloRevivesLeft + Math.max(1, Math.floor(count)));
        this.updateHUD();
        return this.soloRevivesLeft;
      },
      setDefibCharges: (count: number) => {
        this.soloRevivesLeft = Math.max(0, Math.min(3, Math.floor(count)));
        this.updateHUD();
        return this.soloRevivesLeft;
      },
      resetDefibLimit: () => {
        this.emergencyDefibPurchases = 0;
        this.setEmergencyDefibMachineRemoved(false);
        this.updateHUD();
      },
      triggerLastStand: (explosive?: boolean) => {
        if (this.screen !== 'playing') return false;
        const useExplosive = explosive !== undefined ? explosive : this.isStartingPistolOverclocked();
        if (this.soloRevivesLeft <= 0) {
          this.soloRevivesLeft = 1;
        }
        this.soloRevivesLeft = Math.max(0, this.soloRevivesLeft - 1);
        this.clearOwnedStimsOnDown();
        this.enterLastStand(useExplosive);
        this.zombieMgr.onPlayerDowned(this.playerX, this.playerZ, this.navGrid);
        this.updateHUD();
        return true;
      },
      completeReviveNow: () => {
        if (!this.downed) return false;
        this.completeSelfRevive();
        this.updateHUD();
        return true;
      },
      rollOrdnanceLockerNow: (forceWeaponId?: WeaponId) => {
        const excludedIds: WeaponId[] = this.loadout.map((w) => w.id);
        if (this.facility.overclockStation.storedWeapon) {
          excludedIds.push(this.facility.overclockStation.storedWeapon.id);
        }
        const poolWeights = getOrdnancePoolWeights(excludedIds);
        const rolled = forceWeaponId ?? rollOrdnanceWeapon(excludedIds);
        const ol = this.facility.ordnanceLocker;
        ol.state = 'rolling';
        ol.timer = 0.05;
        ol.rolledWeaponId = rolled;
        ol.rolledIsPrototype = isPrototypeWeapon(rolled);
        ol.prototypeBeam.visible = false;
        return {
          rolledWeaponId: rolled,
          isPrototype: ol.rolledIsPrototype,
          poolWeights,
        };
      },
      getQuestStates: () => this.getQuestStates(),
      getProjectEchoState: () => this.getProjectEchoState(),
      getQuestInteractables: () => ({
        dataCores: this.facility.dataCores.map((c) => ({
          id: c.id,
          label: c.label,
          zone: c.zone,
          x: c.x,
          z: c.z,
          activated: c.activated,
        })),
        terminals: this.facility.questTerminals.map((t) => ({
          id: t.id,
          questId: t.questId,
          label: t.label,
          zone: t.zone,
          x: t.x,
          z: t.z,
          activated: t.activated,
        })),
        collectibles: this.facility.questCollectibles.map((c) => ({
          id: c.id,
          questId: c.questId,
          label: c.label,
          zone: c.zone,
          x: c.x,
          z: c.z,
          unlocked: c.unlocked,
          collected: c.collected,
        })),
        valves: this.facility.questValves.map((v) => ({
          id: v.id,
          questId: v.questId,
          label: v.label,
          zone: v.zone,
          x: v.x,
          z: v.z,
          purged: v.purged,
        })),
        pedestals: this.facility.prototypePedestals.map((p) => ({
          id: p.id,
          questId: p.questId,
          rewardWeaponId: p.rewardWeaponId,
          label: p.label,
          zone: p.zone,
          x: p.x,
          z: p.z,
          state: p.state,
        })),
      }),
      runMapValidation: () => {
        this.lastMapReport = runAutomatedMapValidation(this.facility);
        return this.lastMapReport;
      },
      setFlightMode: (enabled: boolean, speed?: number) => {
        if (!this.devModeActive && enabled) this.enableDeveloperMode(false);
        if (speed !== undefined) this.devFlightSpeed = Math.max(2, Math.min(30, speed));
        return this.setFlightMode(enabled);
      },
      setNoclipMode: (enabled: boolean, speed?: number) => {
        if (!this.devModeActive && enabled) this.enableDeveloperMode(false);
        if (speed !== undefined) this.devNoclipSpeed = Math.max(2, Math.min(35, speed));
        return this.setNoclipMode(enabled);
      },
      getTrapsState: () =>
        this.trapMgr
          ? this.trapMgr.traps.map((t) => ({
              id: t.id,
              kind: t.kind,
              name: t.name,
              zone: t.zone,
              cost: t.cost,
              requiresPower: t.requiresPower,
              active: t.active,
              activeTimer: Number(t.activeTimer.toFixed(2)),
              cooldownTimer: Number(t.cooldownTimer.toFixed(2)),
              turretAmmo: t.turretAmmo,
              consoleX: t.consoleX,
              consoleZ: t.consoleZ,
              centerX: t.centerX,
              centerZ: t.centerZ,
            }))
          : [],
      getBuildablesState: () => ({
        summary: this.buildableMgr ? this.buildableMgr.getSummary() : [],
        parts: this.buildableMgr
          ? this.buildableMgr.parts.map((p) => ({
              id: p.id,
              buildableId: p.buildableId,
              partName: p.partName,
              zone: p.zone,
              x: p.x,
              y: p.y,
              z: p.z,
              collected: p.collected,
            }))
          : [],
        workbenches: this.facility.workbenches.map((wb) => ({
          id: wb.id,
          label: wb.label,
          zone: wb.zone,
          x: wb.x,
          z: wb.z,
        })),
        shieldHp: this.buildableMgr ? this.buildableMgr.shieldHp : 0,
        shieldMaxHp: this.buildableMgr ? this.buildableMgr.shieldMaxHp : 250,
        activeDeployable: this.buildableMgr ? this.buildableMgr.activeDeployable : null,
        deployableCharges: this.buildableMgr ? this.buildableMgr.deployableCharges : 0,
        deployedDevices: this.buildableMgr
          ? this.buildableMgr.deployedDevices.map((d) => ({
              uid: d.uid,
              id: d.id,
              x: Number(d.x.toFixed(2)),
              y: Number(d.y.toFixed(2)),
              z: Number(d.z.toFixed(2)),
              life: Number(d.life.toFixed(2)),
            }))
          : [],
      }),
      deployBuildable: () => {
        const ok = this.tryDeployBuildableInFront();
        this.updateHUD();
        return ok;
      },
      inspectInteractables: () => this.inspectInteractables(),
      getGraphicsSettings: () => ({ ...this.settings.graphics }),
      setGraphicsPreset: (preset) => this.setGraphicsPreset(preset),
      updateGraphicsSettings: (partial) => this.updateGraphicsSettings(partial),
      autoDetectGraphics: () => this.runAutoDetect(false),
      verifyGameplayIntegrity: () => this.verifyGameplayIntegrity(),
      boss: {
        getState: () => this.bossMgr.getStateSnapshot(),
        startTestEncounter: (options) => this.startDevBossTestEncounter(options),
        endEncounter: (reason) => this.bossMgr.endEncounter(reason ?? 'aborted'),
        resetEncounter: () => this.bossMgr.resetEncounter(true),
        setHealth: (hp) => {
          const b = this.bossMgr.getActiveBoss();
          if (!b || !this.bossMgr.hasActiveBoss()) return false;
          b.health = Math.max(1, Math.min(b.maxHealth, hp));
          b.phaseMgr.evaluateHealthRatio(b.health / b.maxHealth);
          return true;
        },
        setDamageResistance: (resistance) => {
          const b = this.bossMgr.getActiveBoss();
          if (!b || !this.bossMgr.hasActiveBoss()) return false;
          b.baseResistanceOverride = Math.max(0, Math.min(0.92, resistance));
          return true;
        },
        setPhase: (phaseIndex) => {
          const b = this.bossMgr.getActiveBoss();
          if (!b || !this.bossMgr.hasActiveBoss()) return false;
          return b.phaseMgr.requestPhase(phaseIndex);
        },
        triggerAttack: (attackId) => {
          const b = this.bossMgr.getActiveBoss();
          if (!b || !this.bossMgr.hasActiveBoss()) return false;
          return b.attackCtrl.forceTriggerAttack(attackId, b, (this.bossMgr as unknown as { ctx: any }).ctx);
        },
        applyTestDamage: (amount, weakSpotId, category) => {
          const res = this.bossMgr.applyDamage({
            rawDamage: amount,
            category: (category ?? 'ar') as BossDamageCategory,
            weakSpotId: weakSpotId ?? null,
          });
          return {
            hit: res.hit,
            appliedDamage: res.appliedDamage,
            weakSpotHit: res.weakSpotHit,
            killed: res.killed,
          };
        },
        defeatNow: () => {
          const b = this.bossMgr.getActiveBoss();
          if (!b || !this.bossMgr.hasActiveBoss()) return false;
          const res = this.bossMgr.applyDamage({ rawDamage: b.maxHealth * 10, category: 'other' });
          return res.killed;
        },
        setAiPaused: (paused) => this.bossMgr.setAiPaused(paused),
      },
      getOpticDiagnostics: () => this.computeOpticDiagnostics(),
    };
  }

  private computeOpticDiagnostics(): OpticDiagnosticsSnapshot {
    const dualActive = this.isDualWieldActive();
    const cur = this.loadout[this.activeSlot] ?? null;
    const stats = cur ? this.getStatsFor(cur) : null;
    const opticCfg = cur && !dualActive ? getWeaponOpticConfig(cur.id) : null;

    this.camera.updateMatrixWorld(true);
    this.viewmodelPivot.updateMatrixWorld(true);

    const baseFov = this.settings.fov;
    const currentFov = this.camera.fov;
    const halfBase = THREE.MathUtils.degToRad(baseFov * 0.5);
    const halfCur = THREE.MathUtils.degToRad(currentFov * 0.5);
    const magnification = Math.tan(halfBase) / Math.max(1e-4, Math.tan(halfCur));

    let rearOpticCameraZ: number | null = null;
    let nearClipMargin: number | null = null;
    let nearClipSafe = true;
    if (opticCfg) {
      rearOpticCameraZ = this.viewmodelPivot.position.z + opticCfg.rearOpticZ;
      // Camera looks along -Z, so distance in front of camera is -rearOpticCameraZ
      nearClipMargin = -rearOpticCameraZ - this.camera.near;
      nearClipSafe = nearClipMargin > 0.02;
    }

    let reticleFound = false;
    let reticleVisible = false;
    let reticleNdc: { x: number; y: number } | null = null;
    let reticleErrorDeg: number | null = null;
    let firingRayErrorDeg: number | null = null;

    let lensCount = 0;
    let allLensesTransparent = true;
    let maxLensOpacity = 0;

    if (this.viewmodelMesh && !dualActive) {
      this.viewmodelMesh.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && m.userData?.isOpticLens) {
            lensCount++;
            if (!m.transparent || m.depthWrite) allLensesTransparent = false;
            if (typeof m.opacity === 'number' && m.opacity > maxLensOpacity) {
              maxLensOpacity = m.opacity;
            }
          }
        }
      });

      const reticleObj = this.viewmodelMesh.getObjectByName('OpticReticle');
      if (reticleObj) {
        reticleFound = true;
        reticleVisible = reticleObj.visible && this.viewmodelPivot.visible;
        const worldPos = new THREE.Vector3();
        reticleObj.getWorldPosition(worldPos);
        const ndc = worldPos.clone().project(this.camera);
        reticleNdc = {
          x: Number(ndc.x.toFixed(4)),
          y: Number(ndc.y.toFixed(4)),
        };

        const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
        const toReticle = worldPos.clone().sub(this.camera.position).normalize();
        const dot = THREE.MathUtils.clamp(camFwd.dot(toReticle), -1, 1);
        const angleDeg = THREE.MathUtils.radToDeg(Math.acos(dot));
        reticleErrorDeg = Number(angleDeg.toFixed(3));
        // Firing ray originates at camera center along camFwd; error is identical to reticle angular offset
        firingRayErrorDeg = reticleErrorDeg;
      }
    }

    return {
      weaponId: cur ? cur.id : 'none',
      weaponName: dualActive
        ? this.lastStandExplosive
          ? 'HYPERION-X Dual Energy Cores'
          : 'PULSE-9 Twin Energy Pistols'
        : stats
        ? stats.displayName
        : 'UNARMED',
      overclocked: cur ? cur.overclocked : false,
      dualWieldActive: dualActive,
      opticType: opticCfg ? opticCfg.opticType : 'none',
      opticLabel: dualActive
        ? 'Dual-Wield (No ADS)'
        : opticCfg
        ? opticCfg.opticLabel
        : 'None',
      adsActive: !dualActive && (this.adsOverride || this.adsBlend > 0.5),
      adsBlend: Number(this.adsBlend.toFixed(3)),
      magnifiedScope: Boolean(opticCfg?.magnified),
      baseFov: Number(baseFov.toFixed(1)),
      currentFov: Number(currentFov.toFixed(2)),
      magnification: Number(magnification.toFixed(2)),
      cameraPos: {
        x: Number(this.camera.position.x.toFixed(3)),
        y: Number(this.camera.position.y.toFixed(3)),
        z: Number(this.camera.position.z.toFixed(3)),
      },
      cameraNear: this.camera.near,
      viewmodelPos: {
        x: Number(this.viewmodelPivot.position.x.toFixed(4)),
        y: Number(this.viewmodelPivot.position.y.toFixed(4)),
        z: Number(this.viewmodelPivot.position.z.toFixed(4)),
      },
      rearOpticCameraZ: rearOpticCameraZ !== null ? Number(rearOpticCameraZ.toFixed(4)) : null,
      nearClipMargin: nearClipMargin !== null ? Number(nearClipMargin.toFixed(4)) : null,
      nearClipSafe,
      reticleFound,
      reticleVisible,
      reticleNdc,
      reticleErrorDeg,
      firingRayErrorDeg,
      lensCount,
      allLensesTransparent,
      maxLensOpacity: Number(maxLensOpacity.toFixed(3)),
      graphicsPreset: this.settings.graphics.preset,
    };
  }

  private startDevBossTestEncounter(options?: {
    x?: number;
    z?: number;
    trainingDummy?: boolean;
    maxHealth?: number;
  }): boolean {
    if (!this.bossMgr) return false;
    let sx = options?.x;
    let sz = options?.z;
    if (sx === undefined || sz === undefined) {
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      fwd.y = 0;
      if (fwd.lengthSq() < 0.001) fwd.set(0, 0, -1);
      fwd.normalize();
      // Try distances 5.5m -> 3.0m in front of player for a clean walkable spot
      let foundX = this.playerX + fwd.x * 4.5;
      let foundZ = this.playerZ + fwd.z * 4.5;
      for (const dist of [5.5, 4.5, 3.6, 2.8]) {
        const cx = this.playerX + fwd.x * dist;
        const cz = this.playerZ + fwd.z * dist;
        if (this.navGrid.isPointWalkable(cx, cz, 0.78)) {
          foundX = cx;
          foundZ = cz;
          break;
        }
      }
      sx = foundX;
      sz = foundZ;
    }
    const cfg = createDevTestBossConfig({
      trainingDummy: Boolean(options?.trainingDummy),
      maxHealth: options?.maxHealth ?? 5000,
    });
    return this.bossMgr.startEncounter(cfg, sx, sz);
  }

  // =========================================================================
  // DEVELOPER MODE / TESTING SANDBOX IMPLEMENTATION (ISOLATED & EXPANDABLE)
  // =========================================================================

  private captureNormalSnapshot(): NormalMatchSnapshot {
    return {
      points: this.points,
      totalPointsEarned: this.totalPointsEarned,
      kills: this.kills,
      headshots: this.headshots,
      meleeKills: this.meleeKills,
      grenadeKills: this.grenadeKills,
      round: this.round,
      isSpecialRound: this.isSpecialRound,
      specialRoundCount: this.specialRoundCount,
      nextSpecialRound: this.nextSpecialRound,
      roundQueue: this.roundQueue,
      powerOn: this.powerOn,
      unlockedZones: Array.from(this.unlockedZones),
      openDoors: Array.from(this.openDoors),
      ownedStims: Array.from(this.ownedStims),
      health: this.health,
      maxHealth: this.maxHealth,
      soloRevivesLeft: this.soloRevivesLeft,
      emergencyDefibPurchases: this.emergencyDefibPurchases,
      defibMachineRemoved: this.defibMachineRemoved,
      startingPistolOverclocked: this.startingPistolOverclocked,
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      yaw: this.camera.rotation.y,
      loadout: this.loadout.map((w) => ({ ...w })),
      activeSlot: this.activeSlot,
      grenades: this.grenades,
      specialGrenades: this.specialGrenades,
      specialGrenadeType: this.specialGrenadeType,
      meleeWeaponId: this.meleeWeaponId,
      dataCoresFound: this.dataCoresFound,
      claimedQuestRewards: Array.from(this.claimedQuestRewards),
    };
  }

  private restoreNormalSnapshot(snap: NormalMatchSnapshot): void {
    this.points = snap.points;
    this.totalPointsEarned = snap.totalPointsEarned;
    this.kills = snap.kills;
    this.headshots = snap.headshots;
    this.meleeKills = snap.meleeKills;
    this.grenadeKills = snap.grenadeKills;
    this.round = snap.round;
    this.isSpecialRound = snap.isSpecialRound;
    this.specialRoundCount = snap.specialRoundCount;
    this.nextSpecialRound = snap.nextSpecialRound;
    this.roundQueue = snap.roundQueue;
    this.powerOn = snap.powerOn;
    this.facility.setPowerState(this.powerOn);
    this.unlockedZones = new Set(snap.unlockedZones);
    this.openDoors = new Set(snap.openDoors);
    for (const d of this.facility.doors) {
      d.open = this.openDoors.has(d.id);
      d.openProgress = d.open ? 1 : 0;
      d.mesh.position.y = d.open ? 3.1 : 0;
    }
    this.navGrid.setColliders(this.facility.colliders, this.openDoors);
    this.ownedStims = new Set(snap.ownedStims);
    this.health = snap.health;
    this.maxHealth = snap.maxHealth;
    this.soloRevivesLeft = snap.soloRevivesLeft;
    this.playerX = snap.playerX;
    this.playerY = snap.playerY;
    this.playerZ = snap.playerZ;
    this.camera.position.set(this.playerX, this.playerY, this.playerZ);
    this.camera.rotation.set(0, snap.yaw, 0, 'YXZ');
    this.loadout = snap.loadout.map((w) => ({ ...w }));
    this.activeSlot = Math.max(0, Math.min(snap.activeSlot, this.loadout.length - 1));
    this.grenades = snap.grenades;
    this.specialGrenades = snap.specialGrenades;
    this.specialGrenadeType = snap.specialGrenadeType;
    this.meleeWeaponId = snap.meleeWeaponId;
    this.dataCoresFound = snap.dataCoresFound;
    this.claimedQuestRewards = new Set(snap.claimedQuestRewards);
    this.clearPrototypeProjectiles();
    this.clearActiveGrenadesAndExplosions();
    this.zombieMgr.clearAll();
    this.rebuildViewmodel();
    this.rebuildMeleeModel();
    this.refreshKeybindLabels();
  }

  private enableDeveloperMode(openPanel = true): void {
    if (!this.ready) return;
    if (!this.devModeActive) {
      this.normalMatchSnapshot = this.captureNormalSnapshot();
      this.devModeActive = true;
      this.devModeUsedInSession = true;
      this.devController.log('info', 'SANDBOX', 'Developer Testing Sandbox enabled (normal match state isolated).');
    }
    if (this.screen === 'paused') {
      this.screen = 'playing';
      this.elPause.classList.remove('visible');
    }
    if (openPanel) {
      this.toggleDeveloperPanel(true);
    } else {
      this.updateHUD();
    }
  }

  private exitDeveloperModeToNormal(): void {
    this.devModeActive = false;
    this.devPanelOpen = false;
    this.devFlightMode = false;
    this.devNoclipMode = false;
    this.flightVel.set(0, 0, 0);
    this.devUnlimitedAmmo = false;
    this.devInvulnerable = false;
    this.devRoundPaused = false;
    this.zombieMgr.aiPaused = false;
    if (this.bossMgr?.getActiveBoss()?.config.isDevTestEntity) {
      this.bossMgr.resetEncounter(true);
    }
    this.setDebugVisFlag('hitboxes', false);
    this.setDebugVisFlag('projectiles', false);
    this.setDebugVisFlag('spawns', false);
    this.setDebugVisFlag('perfHud', false);
    this.mapDebugVis?.setAllOff();
    this.lightingCtrl?.hideAllDebugVis();
    this.elDevPanel.classList.remove('visible');
    this.elDevActiveBadge.classList.remove('visible');

    if (this.normalMatchSnapshot) {
      this.restoreNormalSnapshot(this.normalMatchSnapshot);
      this.normalMatchSnapshot = null;
    }
    this.snapToSafeGround();
    this.screen = 'playing';
    this.elPause.classList.remove('visible');
    this.updateHUD();
    this.showToast('RETURNED TO NORMAL GAMEPLAY');
    try {
      this.safeLockPointer();
    } catch {
      // Ignore pointer lock rejection
    }
  }

  private toggleDeveloperPanel(forceOpen?: boolean): void {
    if (!this.devModeActive) return;
    const next = forceOpen !== undefined ? forceOpen : !this.devPanelOpen;
    this.devPanelOpen = next;
    this.activeInputs.clear();
    if (next) {
      this.elPause.classList.remove('visible');
      this.elSettings.classList.remove('visible');
      this.elPointerHint.classList.remove('visible');
      this.screen = 'playing';
      this.elDevPanel.classList.add('visible');
      if (this.controls.isLocked) {
        this.controls.unlock();
      }
      this.devController.onPanelOpened();
    } else {
      this.elDevPanel.classList.remove('visible');
      try {
        this.safeLockPointer();
      } catch {
        // Ignore pointer lock rejection
      }
    }
    this.updateHUD();
  }

  private resetTestSession(): void {
    this.devFlightMode = false;
    this.devNoclipMode = false;
    this.flightVel.set(0, 0, 0);
    this.devUnlimitedAmmo = false;
    this.devInvulnerable = false;
    this.devRoundPaused = false;
    this.zombieMgr.aiPaused = false;
    this.zombieMgr.clearAll();
    this.clearPrototypeProjectiles();
    this.clearActiveGrenadesAndExplosions();
    this.powerUpMgr.resetAll();
    this.resetMapToOriginal();
    this.points = 5000;
    this.ownedStims.clear();
    this.maxHealth = 100;
    this.health = 100;
    this.downed = false;
    this.stance = 'standing';
    this.playerX = 0;
    this.playerY = 1.65;
    this.playerZ = 3.6;
    this.camera.position.set(0, 1.65, 3.6);
    this.camera.rotation.set(0, 0, 0, 'YXZ');
    this.loadout = [createWeaponInstance('m9_pistol')];
    this.activeSlot = 0;
    this.grenades = this.maxGrenades;
    this.specialGrenades = 0;
    this.meleeWeaponId = 'combat_knife';
    this.rebuildViewmodel();
    this.rebuildMeleeModel();
    this.beginRound(1);
    this.updateHUD();
  }

  private resetMapToOriginal(): void {
    this.powerOn = false;
    this.facility.setPowerState(false);
    this.unlockedZones = new Set<ZoneId>(['lab']);
    this.openDoors.clear();
    for (const d of this.facility.doors) {
      d.open = false;
      d.openProgress = 0;
      d.mesh.position.y = 0;
      if (d.statusLight) {
        d.statusLight.color.setHex(d.requiresPower ? 0xff3322 : 0xe6a832);
        d.statusLight.emissive.setHex(d.requiresPower ? 0xff2211 : 0xe6a832);
      }
    }
    for (const w of this.facility.windows) {
      w.planks = w.maxPlanks;
      w.repairCooldown = 0;
      for (const m of w.plankMeshes) m.visible = true;
    }
    this.resetProjectEcho(true);
    this.trapMgr?.resetAll();
    this.buildableMgr?.resetAll();
    const loc0 = this.facility.ordnanceLocations[0];
    const ol = this.facility.ordnanceLocker;
    ol.locationIndex = 0;
    ol.usesAtLocation = 0;
    ol.state = 'idle';
    ol.timer = 0;
    ol.rolledWeaponId = null;
    ol.rolledIsPrototype = false;
    ol.x = loc0.x;
    ol.z = loc0.z;
    ol.facing = loc0.facing;
    ol.root.position.set(loc0.x, 0, loc0.z);
    ol.root.rotation.y = loc0.facing;
    this.updateOrdnanceCollider(loc0.x, loc0.z, loc0.facing);
    ol.previewGroup.clear();
    ol.prototypeBeam.visible = false;
    const oc = this.facility.overclockStation;
    oc.state = 'idle';
    oc.timer = 0;
    oc.storedWeapon = null;
    oc.previewGroup.clear();
    this.navGrid.setColliders(this.facility.colliders, this.openDoors);
  }

  private unlockDoorById(id: string): void {
    const d = this.facility.doors.find((item) => item.id === id);
    if (!d) return;
    d.open = true;
    d.openProgress = 1;
    d.mesh.position.y = 3.1;
    this.openDoors.add(d.id);
    this.unlockedZones.add(d.connects[0]);
    this.unlockedZones.add(d.connects[1]);
    this.navGrid.setColliders(this.facility.colliders, this.openDoors);
  }

  private unlockAllFacilityDoors(): void {
    for (const d of this.facility.doors) {
      this.unlockDoorById(d.id);
    }
    this.unlockedZones = new Set<ZoneId>([
      'lab', 'barracks', 'power', 'research', 'testing',
      'loading', 'ops', 'archives', 'containment', 'tunnels', 'reactor',
      'exterior', 'security_annex', 'warehouse', 'aux_research', 'service_tunnel',
    ]);
    this.navGrid.setColliders(this.facility.colliders, this.openDoors);
  }

  private teleportToCoords(x: number, z: number, yaw = 0): void {
    const [rx, rz] = resolveCircleColliders(x, z, 0.42, this.facility.colliders, this.openDoors);
    const floorH = this.facility.getSurfaceHeightAt(rx, rz);
    this.playerX = rx;
    this.playerZ = rz;
    this.playerY = floorH + 1.65;
    this.playerVelY = 0;
    this.grounded = true;
    this.diving = false;
    this.diveSpeed = 0;
    this.diveRecoveryTimer = 0;
    this.unlockedZones.add(this.facility.getZoneAt(rx, rz));
    this.camera.position.set(rx, this.playerY, rz);
    this.camera.rotation.set(0, yaw, 0, 'YXZ');
    this.updateHUD();
  }

  private teleportToKeyLocation(locId: string): void {
    const ol = this.facility.ordnanceLocker;
    const oc = this.facility.overclockStation;
    const ps = this.facility.powerSwitch;
    const coords: Record<string, [number, number, number, ZoneId]> = {
      lab: [0, 3.6, 0, 'lab'],
      barracks: [0, -12.5, 0, 'barracks'],
      power: [-17.0, -22.5, Math.PI / 2, 'power'],
      power_switch: [ps.x + 1.8, ps.z, Math.PI / 2, 'power'],
      research: [17.0, -21.0, -Math.PI / 2, 'research'],
      testing: [0, -24.5, 0, 'testing'],
      loading: [-14.5, -2.5, Math.PI / 2, 'loading'],
      ops: [12.5, -3.0, -Math.PI / 2, 'ops'],
      archives: [32.0, -22.0, -Math.PI / 2, 'archives'],
      containment: [22.0, -39.0, 0, 'containment'],
      tunnels: [-18.0, -39.0, 0, 'tunnels'],
      reactor: [0.0, -46.5, 0, 'reactor'],
      exterior: [0.0, 15.0, Math.PI, 'exterior'],
      security_annex: [-32.5, 22.0, 0, 'security_annex'],
      warehouse: [33.0, 12.0, Math.PI, 'warehouse'],
      aux_research: [0.0, 48.0, Math.PI, 'aux_research'],
      service_tunnel: [-30.5, -12.0, Math.PI, 'service_tunnel'],
      overclock: [oc.x, oc.z + 2.2, 0, 'testing'],
      locker: [ol.x - Math.sin(ol.facing) * 1.8, ol.z + Math.cos(ol.facing) * 1.8, ol.facing + Math.PI, this.facility.getZoneAt(ol.x, ol.z)],
    };
    const target = coords[locId] ?? coords.lab;
    this.unlockedZones.add(target[3]);
    this.teleportToCoords(target[0], target[1], target[2]);
  }

  private completeQuestStageById(questId: string, stageId: string): void {
    if (questId === 'quest_project_echo') {
      if (stageId === 'echo_start') {
        this.startProjectEcho(false);
      } else if (
        stageId === 'echo_clue_research' ||
        stageId === 'echo_clue_barracks' ||
        stageId === 'echo_clue_power'
      ) {
        this.discoverProjectEchoClue(stageId, false);
      } else if (stageId === 'echo_complete') {
        this.completeProjectEcho(true);
      }
      this.updateHUD();
      return;
    }
    if (questId === 'quest_vortex_pulse') {
      if (stageId === 'vortex_dossier' || stageId === 'v_dossier') {
        const d = this.facility.questDossiers.find((x) => x.id === 'dossier_vortex');
        if (d) { d.collected = true; d.mesh.visible = false; d.light.visible = false; }
      } else if (stageId === 'vortex_relays' || stageId === 'v_cores') {
        for (const c of this.facility.dataCores) {
          c.activated = true; c.mesh.visible = false; c.light.visible = false;
        }
        this.dataCoresFound = this.facility.dataCores.length;
      } else if (stageId === 'vortex_terminal' || stageId === 'v_terminal') {
        const t = this.facility.questTerminals.find((x) => x.questId === 'quest_vortex_pulse');
        if (t) { t.activated = true; t.screenMat.color.setHex(0x45d178); t.screenMat.emissive.setHex(0x28b860); }
      } else if (stageId === 'vortex_ambush' || stageId === 'v_ambush') {
        this.vortexAmbushTriggered = true;
        this.vortexAmbushCleared = true;
        const ped = this.facility.prototypePedestals.find((p) => p.questId === 'quest_vortex_pulse');
        if (ped && ped.state === 'locked') this.unlockPrototypePedestal(ped);
      } else if (stageId === 'vortex_claim' || stageId === 'v_claim') {
        const ped = this.facility.prototypePedestals.find((p) => p.questId === 'quest_vortex_pulse');
        this.claimedQuestRewards.add(questId);
        if (ped) { ped.state = 'claimed'; ped.previewGroup.clear(); ped.beamMesh.visible = false; }
        this.giveWeapon('vortex_pulse_pistol');
      }
    } else if (questId === 'quest_cryo_override') {
      if (stageId === 'cryo_power' || stageId === 'c_power') {
        this.powerOn = true; this.facility.setPowerState(true);
      } else if (stageId === 'cryo_schematic' || stageId === 'c_dossier') {
        const d = this.facility.questDossiers.find((x) => x.id === 'dossier_cryo');
        if (d) { d.collected = true; d.mesh.visible = false; d.light.visible = false; }
      } else if (
        stageId === 'cryo_valve_alpha' ||
        stageId === 'cryo_valve_beta' ||
        stageId === 'cryo_valve_gamma' ||
        stageId === 'c_valve_1' ||
        stageId === 'c_valve_2' ||
        stageId === 'c_valve_3'
      ) {
        const valveIdMap: Record<string, string> = {
          cryo_valve_alpha: 'valve_power',
          c_valve_1: 'valve_power',
          cryo_valve_beta: 'valve_research',
          c_valve_2: 'valve_research',
          cryo_valve_gamma: 'valve_barracks',
          c_valve_3: 'valve_barracks',
        };
        const v = this.facility.questValves.find((x) => x.id === valveIdMap[stageId]);
        if (v) {
          v.purged = true;
          v.wheel.rotation.z = Math.PI * 1.5;
          v.indicatorMat.color.setHex(0x6beeff);
          v.indicatorMat.emissive.setHex(0x3ad6f5);
        }
      } else if (stageId === 'cryo_sequence' || stageId === 'c_sequence') {
        const sws = this.facility.questSwitches.filter((s) => s.questId === questId);
        for (const s of sws) {
          s.activated = true;
          s.indicatorMat.color.setHex(0x45d178);
          s.indicatorMat.emissive.setHex(0x28b860);
        }
        this.cryoSequenceStep = sws.length;
        this.cryoSequenceComplete = true;
      } else if (stageId === 'cryo_boss' || stageId === 'c_guardian') {
        this.cryoBossTriggered = true;
        this.cryoBossCleared = true;
        const ped = this.facility.prototypePedestals.find((p) => p.questId === questId);
        if (ped && ped.state === 'locked') this.unlockPrototypePedestal(ped);
      } else if (stageId === 'cryo_claim' || stageId === 'c_claim') {
        const ped = this.facility.prototypePedestals.find((p) => p.questId === questId);
        this.claimedQuestRewards.add(questId);
        if (ped) { ped.state = 'claimed'; ped.previewGroup.clear(); ped.beamMesh.visible = false; }
        this.giveWeapon('cryo_vortex');
      }
    }
    this.updateHUD();
  }

  private advanceQuestStageById(questId: string): void {
    const st = this.getQuestStates().find((q) => q.id === questId);
    if (!st) return;
    const nextStage = st.stages.find((s) => s.status !== 'done');
    if (nextStage) {
      this.completeQuestStageById(questId, nextStage.id);
    }
  }

  private completeQuestById(questId: string): void {
    const st = this.getQuestStates().find((q) => q.id === questId);
    if (!st) return;
    for (const stage of st.stages) {
      if (stage.status !== 'done') {
        this.completeQuestStageById(questId, stage.id);
      }
    }
  }

  private resetQuestById(questId: string): void {
    if (questId === 'quest_project_echo') {
      this.resetProjectEcho(false);
      return;
    }
    this.claimedQuestRewards.delete(questId);
    for (const d of this.facility.questDossiers) {
      if (d.questId !== questId) continue;
      d.collected = false;
      d.mesh.visible = true;
      d.light.visible = true;
    }
    for (const s of this.facility.questSwitches) {
      if (s.questId !== questId) continue;
      s.activated = false;
      s.indicatorMat.color.setHex(0xe6a832);
      s.indicatorMat.emissive.setHex(0xb87414);
    }
    if (questId === 'quest_vortex_pulse') {
      this.dataCoresFound = 0;
      this.vortexAmbushTriggered = false;
      this.vortexAmbushCleared = false;
      for (const c of this.facility.dataCores) {
        c.activated = false;
        c.mesh.visible = true;
        c.light.visible = true;
      }
      for (const t of this.facility.questTerminals) {
        if (t.questId !== questId) continue;
        t.activated = false;
        t.screenMat.color.setHex(0x39ff7a);
        t.screenMat.emissive.setHex(0x1db954);
      }
    } else if (questId === 'quest_cryo_override') {
      this.cryoSequenceStep = 0;
      this.cryoSequenceComplete = false;
      this.cryoBossTriggered = false;
      this.cryoBossCleared = false;
      for (const v of this.facility.questValves) {
        if (v.questId !== questId) continue;
        v.purged = false;
        v.wheel.rotation.z = 0;
        v.indicatorMat.color.setHex(0xffaa22);
        v.indicatorMat.emissive.setHex(0xff8811);
      }
    }
    const ped = this.facility.prototypePedestals.find((p) => p.questId === questId);
    if (ped) {
      ped.state = 'locked';
      ped.timer = 0;
      ped.previewGroup.clear();
      ped.beamMesh.visible = false;
    }
    this.updateHUD();
  }

  private spawnDevEnemies(
    type: DevEnemyType,
    count: number,
    location: DevSpawnLocation,
    customHp?: number,
    customArmor?: number
  ): number {
    let spawned = 0;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);

    const zoneCenters: Record<string, [number, number]> = {
      lab: [0, 0],
      barracks: [0, -14],
      power: [-17, -22],
      research: [17, -22],
      testing: [0, -28],
      loading: [-14.5, -3.0],
      ops: [12.5, -3.0],
      archives: [32.0, -22.0],
      containment: [22.0, -39.0],
      tunnels: [-18.0, -39.0],
      reactor: [0.0, -46.5],
      exterior: [0.0, 15.0],
      security_annex: [-32.5, 22.0],
      warehouse: [33.0, 12.0],
      aux_research: [0.0, 48.0],
      service_tunnel: [-30.5, -12.0],
    };

    for (let i = 0; i < count; i++) {
      let sx = this.playerX + fwd.x * 5.0;
      let sz = this.playerZ + fwd.z * 5.0;

      if (location === 'window' && type !== 'ember_hound' && type !== 'armored_unit' && type !== 'agile_subject') {
        const win = this.facility.windows[i % this.facility.windows.length];
        const moveType: ZombieMovementType = type === 'sprinter' ? 'sprinter' : type === 'crawler' ? 'crawler' : 'normal';
        const z = this.zombieMgr.spawnAtWindow(win, this.round, moveType);
        if (customHp && customHp > 0) this.zombieMgr.setZombieHealth(z.id, customHp);
        spawned++;
        continue;
      } else if (location === 'hound_spawn') {
        const sp = this.facility.houndSpawns[i % this.facility.houndSpawns.length];
        sx = sp.x;
        sz = sp.z;
      } else if (location in zoneCenters) {
        const [cx, cz] = zoneCenters[location];
        const ang = (i / Math.max(1, count)) * Math.PI * 2;
        const rad = Math.min(3.5, 0.8 + Math.floor(i / 6) * 1.1);
        sx = cx + Math.cos(ang) * rad;
        sz = cz + Math.sin(ang) * rad;
      } else {
        // In front of player in a neat fan
        const col = (i % 5) - 2;
        const row = Math.floor(i / 5);
        const dist = 4.5 + row * 1.6;
        sx = this.playerX + fwd.x * dist + right.x * col * 1.25;
        sz = this.playerZ + fwd.z * dist + right.z * col * 1.25;
      }

      const [rx, rz] = resolveCircleColliders(sx, sz, 0.48, this.facility.colliders, this.openDoors);
      const yaw = Math.atan2(this.playerX - rx, this.playerZ - rz);
      if (type === 'ember_hound') {
        const h = this.zombieMgr.spawnEmberHoundAt(rx, rz, yaw, Math.max(1, this.specialRoundCount));
        if (customHp && customHp > 0) this.zombieMgr.setZombieHealth(h.id, customHp);
      } else if (type === 'armored_unit') {
        const au = this.zombieMgr.spawnArmoredUnitAt(rx, rz, yaw, this.round);
        if (customHp && customHp > 0) this.zombieMgr.setZombieHealth(au.id, customHp);
        if (customArmor !== undefined && customArmor >= 0) this.zombieMgr.setZombieArmor(au.id, customArmor);
      } else if (type === 'agile_subject') {
        const ag = this.zombieMgr.spawnAgileSubjectAt(rx, rz, yaw, this.round);
        if (customHp && customHp > 0) this.zombieMgr.setZombieHealth(ag.id, customHp);
      } else {
        const moveType: ZombieMovementType = type === 'sprinter' ? 'sprinter' : type === 'crawler' ? 'crawler' : 'normal';
        const z = this.zombieMgr.spawnStandardAtPosition(rx, rz, yaw, this.round, this.facility.windows[0], moveType);
        if (customHp && customHp > 0) this.zombieMgr.setZombieHealth(z.id, customHp);
      }
      spawned++;
    }
    this.updateHUD();
    return spawned;
  }

  private runDevPreset(presetId: string, selectedWeaponId: WeaponId, hordeCount: number): void {
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);

    switch (presetId) {
      case 'weapon_test': {
        this.devRoundPaused = true;
        this.giveWeapon(selectedWeaponId, false);
        const cur = this.loadout[this.activeSlot];
        if (cur) {
          const st = this.getStatsFor(cur);
          cur.mag = st.magSize;
          cur.reserve = st.reserveMax;
        }
        this.showToast(`PRESET: WEAPON TEST (${WEAPON_DEFS[selectedWeaponId].name.toUpperCase()})`);
        break;
      }
      case 'vortex_pulse_test': {
        this.devRoundPaused = true;
        this.loadout = [
          createWeaponInstance('vortex_pulse_pistol', false),
          createWeaponInstance('vortex_pulse_pistol', true),
        ];
        this.activeSlot = 0;
        this.rebuildViewmodel();
        this.zombieMgr.clearAll();
        this.zombieMgr.aiPaused = false;
        this.spawnDevEnemies('standard', 6, 'front');
        this.showToast('PRESET: VORTEX PULSE PISTOL + OVERDRIVE READY');
        break;
      }
      case 'prototype_test':
      case 'prototype_overclock_test': {
        const oc = presetId === 'prototype_overclock_test';
        this.devRoundPaused = true;
        this.ownedStims.add('tactical_holster');
        this.loadout = [
          createWeaponInstance('cryo_vortex', oc),
          createWeaponInstance('singularity_rift', oc),
          createWeaponInstance('plasma_carbine', oc),
        ];
        this.activeSlot = 0;
        this.rebuildViewmodel();
        this.showToast(oc ? 'PRESET: OVERCLOCKED PROTOTYPES EQUIPPED' : 'PRESET: ALL 3 EXPERIMENTAL PROTOTYPES EQUIPPED');
        break;
      }
      case 'headshot_test': {
        this.devRoundPaused = true;
        this.zombieMgr.clearAll();
        this.zombieMgr.aiPaused = true;
        for (let i = -2; i <= 2; i++) {
          const tx = this.playerX + fwd.x * 5.2 + right.x * i * 1.15;
          const tz = this.playerZ + fwd.z * 5.2 + right.z * i * 1.15;
          const [rx, rz] = resolveCircleColliders(tx, tz, 0.42, this.facility.colliders, this.openDoors);
          const yaw = Math.atan2(this.playerX - rx, this.playerZ - rz);
          this.zombieMgr.spawnStandardAtPosition(rx, rz, yaw, this.round, this.facility.windows[0], 'normal');
        }
        this.showToast('PRESET: HEADSHOT LINE (5 ZOMBIES • AI PAUSED)');
        break;
      }
      case 'penetration_test': {
        this.devRoundPaused = true;
        this.zombieMgr.clearAll();
        this.zombieMgr.aiPaused = true;
        for (let i = 0; i < 6; i++) {
          const dist = 3.2 + i * 1.15;
          const tx = this.playerX + fwd.x * dist;
          const tz = this.playerZ + fwd.z * dist;
          const [rx, rz] = resolveCircleColliders(tx, tz, 0.42, this.facility.colliders, this.openDoors);
          const yaw = Math.atan2(this.playerX - rx, this.playerZ - rz);
          this.zombieMgr.spawnStandardAtPosition(rx, rz, yaw, this.round, this.facility.windows[0], 'normal');
        }
        this.showToast('PRESET: PENETRATION COLUMN (6 ZOMBIES • AI PAUSED)');
        break;
      }
      case 'horde_test': {
        this.zombieMgr.aiPaused = false;
        const count = Math.max(5, Math.min(30, hordeCount));
        const sprinters = Math.floor(count * 0.35);
        this.spawnDevEnemies('standard', count - sprinters, 'front');
        this.spawnDevEnemies('sprinter', sprinters, 'front');
        this.showToast(`PRESET: HORDE TEST (${count} HOSTILES)`);
        break;
      }
      case 'ember_hound_test': {
        this.devRoundPaused = false;
        this.zombieMgr.aiPaused = false;
        this.zombieMgr.clearAll();
        this.beginRound(Math.max(this.round, 5), true);
        const sp = this.pickValidHoundSpawnPoint();
        if (sp) this.queueLightningHoundSpawn(sp.x, sp.z);
        this.showToast('PRESET: EMBER HOUND ENCOUNTER STARTED');
        break;
      }
      case 'biostim_test': {
        this.powerOn = true;
        this.facility.setPowerState(true);
        const allStims: StimId[] = [
          'vitality', 'reload_stim', 'rapid_fire', 'emergency_defib',
          'adrenaline_surge', 'tactical_holster', 'precision_optics', 'blast_shield',
        ];
        for (const s of allStims) this.ownedStims.add(s);
        this.maxHealth = 250;
        this.health = 250;
        this.soloRevivesLeft = Math.max(1, this.soloRevivesLeft);
        this.showToast('PRESET: ALL 8 BIO-STIMS GRANTED (BLAST SHIELD + DIVE READY)');
        break;
      }
      case 'overclock_test': {
        this.powerOn = true;
        this.facility.setPowerState(true);
        this.unlockAllFacilityDoors();
        this.points = Math.max(this.points, 15000);
        this.teleportToKeyLocation('overclock');
        this.showToast('PRESET: OVERCLOCK STATION UNLOCKED & READY');
        break;
      }
      case 'powerup_test': {
        const types: PowerUpType[] = ['max_ammo', 'insta_kill', 'double_points', 'nuke', 'carpenter', 'fire_sale'];
        for (let i = 0; i < types.length; i++) {
          const ang = ((i - 2.5) / 5) * 1.3;
          const dirX = fwd.x * Math.cos(ang) - fwd.z * Math.sin(ang);
          const dirZ = fwd.x * Math.sin(ang) + fwd.z * Math.cos(ang);
          const [px, pz] = resolveCircleColliders(
            this.playerX + dirX * 3.4,
            this.playerZ + dirZ * 3.4,
            0.45,
            this.facility.colliders,
            this.openDoors
          );
          this.powerUpMgr.spawnDrop(types[i], px, pz, 45.0);
        }
        this.sound.playPowerUpDrop();
        this.showToast('PRESET: ALL 6 POWER-UPS SPAWNED AHEAD');
        break;
      }
      case 'dual_wield_test': {
        this.devRoundPaused = true;
        this.soloRevivesLeft = Math.max(1, this.soloRevivesLeft);
        this.startingPistolOverclocked = true;
        this.zombieMgr.clearAll();
        this.zombieMgr.aiPaused = false;
        this.spawnDevEnemies('standard', 6, 'front');
        this.enterLastStand(true);
        this.showToast('PRESET: DUAL-WIELD EXPLOSIVE PISTOLS (LMB LEFT • RMB RIGHT)');
        break;
      }
      case 'special_enemies_test': {
        this.devRoundPaused = true;
        this.zombieMgr.clearAll();
        this.zombieMgr.aiPaused = false;
        this.spawnDevEnemies('armored_unit', 1, 'front');
        this.spawnDevEnemies('agile_subject', 2, 'front');
        this.showToast('PRESET: ARMORED CONTAINMENT UNIT + 2 AGILE TEST SUBJECTS');
        break;
      }
      case 'quest_easy_test': {
        this.unlockAllFacilityDoors();
        this.resetProjectEcho(true);
        this.startProjectEcho(false);
        const tp = this.getProjectEchoState().terminalPos;
        this.teleportToCoords(tp.x, tp.z, tp.yaw);
        this.showToast('PRESET: PROJECT ECHO ACTIVATED AT RESEARCH TERMINAL');
        break;
      }
      case 'quest_medium_test': {
        this.powerOn = true;
        this.facility.setPowerState(true);
        this.unlockAllFacilityDoors();
        this.resetQuestById('quest_cryo_override');
        this.completeQuestStageById('quest_cryo_override', 'cryo_power');
        this.completeQuestStageById('quest_cryo_override', 'cryo_schematic');
        this.completeQuestStageById('quest_cryo_override', 'cryo_valve_alpha');
        this.completeQuestStageById('quest_cryo_override', 'cryo_valve_beta');
        this.completeQuestStageById('quest_cryo_override', 'cryo_valve_gamma');
        this.completeQuestStageById('quest_cryo_override', 'cryo_sequence');
        this.teleportToKeyLocation('research');
        this.showToast('PRESET: MEDIUM QUEST READY FOR CRYO GUARDIAN ENCOUNTER');
        break;
      }
      case 'traps_buildables_test': {
        this.powerOn = true;
        this.facility.setPowerState(true);
        this.unlockAllFacilityDoors();
        this.points = Math.max(this.points, 20000);
        this.buildableMgr?.completeBuildableDev('defensive_shield');
        this.buildableMgr?.completeBuildableDev('portable_defense');
        this.buildableMgr?.completeBuildableDev('experimental_equipment');
        this.teleportToKeyLocation('reactor');
        this.showToast('PRESET: ALL 3 BUILDABLES CRAFTED + POWER ON (PRESS B TO DEPLOY)');
        break;
      }
      case 'quest_test': {
        this.powerOn = true;
        this.facility.setPowerState(true);
        this.unlockAllFacilityDoors();
        this.completeQuestStageById('quest_vortex_pulse', 'vortex_dossier');
        this.completeQuestStageById('quest_vortex_pulse', 'vortex_relays');
        this.completeQuestStageById('quest_vortex_pulse', 'vortex_terminal');
        this.completeQuestStageById('quest_cryo_override', 'cryo_power');
        this.completeQuestStageById('quest_cryo_override', 'cryo_schematic');
        this.completeQuestStageById('quest_cryo_override', 'cryo_valve_alpha');
        this.completeQuestStageById('quest_cryo_override', 'cryo_valve_beta');
        this.completeQuestStageById('quest_cryo_override', 'cryo_valve_gamma');
        this.completeQuestStageById('quest_cryo_override', 'cryo_sequence');
        this.showToast('PRESET: EASY & MEDIUM QUESTS ADVANCED TO FINAL OBJECTIVES');
        break;
      }
    }
    this.updateHUD();
  }

  private setDebugVisFlag(key: keyof DevDebugVisFlags, value: boolean): void {
    this.devDebugVis[key] = value;
    if (key === 'hitboxes' && this.zombieMgr) {
      this.zombieMgr.setDebugHitboxesVisible(value);
    } else if (key === 'spawns') {
      this.debugSpawnMarkersGroup.visible = value;
    } else if (key === 'navBounds') {
      if (value) this.rebuildDebugNavBounds();
      this.debugNavBoundsGroup.visible = value;
    } else if (key === 'projectiles') {
      this.debugProjectileGroup.visible = value;
      if (!value) this.debugProjectileGroup.clear();
    } else if (key === 'perfHud') {
      this.elDevPerfBar.classList.toggle('visible', value);
    }
  }

  private rebuildDebugNavBounds(): void {
    this.debugNavBoundsGroup.clear();
    const colMat = new THREE.MeshBasicMaterial({ color: 0x38d6f0, wireframe: true, transparent: true, opacity: 0.45 });
    for (const c of this.facility.colliders) {
      if (c.doorId && this.openDoors.has(c.doorId)) continue;
      const w = Math.max(0.1, c.maxX - c.minX);
      const d = Math.max(0.1, c.maxZ - c.minZ);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, d), colMat);
      mesh.position.set((c.minX + c.maxX) * 0.5, 1.3, (c.minZ + c.maxZ) * 0.5);
      this.debugNavBoundsGroup.add(mesh);
    }
    const navMat = new THREE.MeshBasicMaterial({ color: 0xff4455, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
    const nav = this.navGrid.getBlockedGrid();
    const cellGeo = new THREE.PlaneGeometry(nav.cellSize * 0.88, nav.cellSize * 0.88);
    for (let z = 0; z < nav.rows; z += 2) {
      for (let x = 0; x < nav.cols; x += 2) {
        if (!nav.blocked[z * nav.cols + x]) continue;
        const m = new THREE.Mesh(cellGeo, navMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(nav.minX + (x + 0.5) * nav.cellSize, 0.06, nav.minZ + (z + 0.5) * nav.cellSize);
        this.debugNavBoundsGroup.add(m);
      }
    }
  }

  private rebuildDebugSpawnMarkers(): void {
    this.debugSpawnMarkersGroup.clear();
    const winMat = new THREE.MeshBasicMaterial({ color: 0x38d6f0, wireframe: true });
    const houndMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b, wireframe: true });
    const beaconGeo = new THREE.CylinderGeometry(0.18, 0.18, 2.2, 6);

    for (const w of this.facility.windows) {
      const m = new THREE.Mesh(beaconGeo, winMat);
      m.position.set(w.spawnX, 1.1, w.spawnZ);
      this.debugSpawnMarkersGroup.add(m);
    }
    for (const h of this.facility.houndSpawns) {
      const m = new THREE.Mesh(beaconGeo, houndMat);
      m.position.set(h.x, 1.1, h.z);
      this.debugSpawnMarkersGroup.add(m);
    }
  }

  private updateDebugProjectileVisuals(): void {
    if (!this.devDebugVis.projectiles) return;
    this.debugProjectileGroup.clear();
    for (const p of this.prototypeProjectiles) {
      const rad =
        p.kind === 'cryo_orb'
          ? p.aoeRadius
          : p.kind === 'vortex_pulse_orb'
          ? p.splashRadius
          : p.pullRadius;
      const col =
        p.kind === 'cryo_orb'
          ? 0x6beeff
          : p.kind === 'vortex_pulse_orb'
          ? 0x39ff7a
          : 0xff5ce6;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(0.1, rad - 0.08), rad, 24),
        new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.pos.x, 0.12, p.pos.z);
      this.debugProjectileGroup.add(ring);
    }
  }

  private createDevBridge(): DevBridge {
    return {
      isDevModeActive: () => this.devModeActive,
      isDevPanelOpen: () => this.devPanelOpen,
      closeDevPanel: () => this.toggleDeveloperPanel(false),
      exitDevModeToNormal: () => this.exitDeveloperModeToNormal(),
      resetTestSession: () => this.resetTestSession(),
      getDevShortcutCode: () => this.settings.keybinds.devPanel,
      setDevShortcutCode: (code: string) => {
        this.settings.keybinds.devPanel = code;
        savePlayerSettings(this.settings);
        this.renderSettingsUI();
        this.updateHUD();
      },
      getEquippedWeapon: () => {
        const cur = this.loadout[this.activeSlot];
        if (!cur) return null;
        const st = this.getStatsFor(cur);
        return {
          id: cur.id,
          overclocked: cur.overclocked,
          mag: cur.mag,
          reserve: cur.reserve,
          magSize: st.magSize,
          reserveMax: st.reserveMax,
        };
      },
      equipWeapon: (id, overclocked) => {
        this.giveWeapon(id, overclocked);
        this.fireCooldown = 0;
        this.updateHUD();
      },
      toggleEquippedOverclock: () => {
        const cur = this.loadout[this.activeSlot];
        if (!cur) return;
        cur.overclocked = !cur.overclocked;
        if (cur.id === 'm9_pistol' && cur.overclocked) {
          this.startingPistolOverclocked = true;
        }
        const st = this.getStatsFor(cur);
        cur.mag = st.magSize;
        cur.reserve = st.reserveMax;
        this.rebuildViewmodel();
        this.updateHUD();
      },
      setEquippedAmmo: (mag, reserve) => {
        const cur = this.loadout[this.activeSlot];
        if (!cur) return;
        cur.mag = Math.max(0, mag);
        cur.reserve = Math.max(0, reserve);
        this.updateHUD();
      },
      isUnlimitedAmmo: () => this.devUnlimitedAmmo,
      setUnlimitedAmmo: (enabled) => {
        this.devUnlimitedAmmo = enabled;
        this.updateHUD();
      },
      instantReload: () => {
        const cur = this.loadout[this.activeSlot];
        if (!cur) return;
        const st = this.getStatsFor(cur);
        cur.mag = st.magSize;
        this.reloading = false;
        this.reloadTimer = 0;
        this.sound.playReloadFinish();
        this.updateHUD();
      },
      removeEquippedWeapon: () => {
        if (this.loadout.length === 0) return;
        this.loadout.splice(this.activeSlot, 1);
        this.activeSlot = Math.max(0, Math.min(this.activeSlot, this.loadout.length - 1));
        this.reloading = false;
        this.rebuildViewmodel();
        this.updateHUD();
      },
      getPrototypeTuning: () => ({ ...this.prototypeTuning }),
      setPrototypeTuning: (partial) => {
        this.prototypeTuning = { ...this.prototypeTuning, ...partial };
      },
      spawnDevEnemies: (type, count, location, customHp, customArmor) =>
        this.spawnDevEnemies(type, count, location, customHp, customArmor),
      breakAllEnemyArmor: () => {
        const broken = this.zombieMgr ? this.zombieMgr.breakAllArmor() : 0;
        this.updateHUD();
        return broken;
      },
      getSpecialEnemySummary: () => {
        if (!this.zombieMgr) return { armoredUnits: 0, intactArmor: 0, brokenArmor: 0, agileSubjects: 0 };
        let armoredUnits = 0;
        let intactArmor = 0;
        let brokenArmor = 0;
        let agileSubjects = 0;
        for (const z of this.zombieMgr.zombies) {
          if (z.aiState === 'DEAD') continue;
          if (z.type === 'armored_unit') {
            armoredUnits++;
            if (z.armorBroken) brokenArmor++;
            else intactArmor++;
          } else if (z.type === 'agile_subject') {
            agileSubjects++;
          }
        }
        return { armoredUnits, intactArmor, brokenArmor, agileSubjects };
      },
      isAiPaused: () => this.zombieMgr ? this.zombieMgr.aiPaused : false,
      setAiPaused: (paused) => {
        if (this.zombieMgr) this.zombieMgr.aiPaused = paused;
        this.updateHUD();
      },
      clearAllEnemies: () => {
        this.zombieMgr.clearAll();
        this.clearPendingHoundStrikes();
        this.updateHUD();
      },
      getAliveEnemyCount: () => this.zombieMgr ? this.zombieMgr.getAliveCount() : 0,
      getRoundState: () => ({
        round: this.round,
        isSpecial: this.isSpecialRound,
        queue: this.roundQueue,
        paused: this.devRoundPaused,
      }),
      startRound: (round) => {
        this.zombieMgr.clearAll();
        this.clearPendingHoundStrikes();
        this.beginRound(Math.max(1, round));
        this.updateHUD();
      },
      endCurrentRound: () => {
        this.roundQueue = 0;
        this.zombieMgr.clearAll();
        this.clearPendingHoundStrikes();
        this.roundTransitionTimer = 0.2;
        this.devRoundPaused = false;
        this.updateHUD();
      },
      startEmberHoundRound: () => {
        this.zombieMgr.clearAll();
        this.clearPendingHoundStrikes();
        this.beginRound(Math.max(this.round, 5), true);
        this.updateHUD();
      },
      setWaveEnemyCount: (count) => {
        this.roundQueue = Math.max(0, count);
        this.updateHUD();
      },
      setRoundPaused: (paused) => {
        this.devRoundPaused = paused;
        this.updateHUD();
      },
      resetCurrentRound: () => {
        this.zombieMgr.clearAll();
        this.clearPendingHoundStrikes();
        this.beginRound(this.round, this.isSpecialRound);
        this.updateHUD();
      },
      getPlayerState: () => ({
        points: this.points,
        health: Math.ceil(this.health),
        maxHealth: this.maxHealth,
        stims: Array.from(this.ownedStims),
        invulnerable: this.devInvulnerable,
        grenades: this.grenades,
        specialGrenades: this.specialGrenades,
        specialGrenadeType: this.specialGrenadeType,
        meleeWeapon: this.meleeWeaponId,
        defibCharges: this.soloRevivesLeft,
        defibPurchases: this.emergencyDefibPurchases,
        defibMachineRemoved: this.defibMachineRemoved,
        downed: this.downed,
        lastStandExplosive: this.lastStandExplosive,
        startingPistolOverclocked: this.isStartingPistolOverclocked(),
      }),
      setPoints: (pts) => {
        this.points = Math.max(0, pts);
        this.updateHUD();
      },
      addPoints: (delta) => {
        this.addPoints(delta, false);
        this.updateHUD();
      },
      toggleStim: (id) => {
        if (id === 'emergency_defib') {
          this.soloRevivesLeft = this.soloRevivesLeft > 0 ? 0 : 1;
          this.updateHUD();
          return;
        }
        if (this.ownedStims.has(id)) {
          this.ownedStims.delete(id);
          if (id === 'vitality') {
            this.maxHealth = 100;
            this.health = Math.min(this.health, 100);
          }
        } else {
          this.ownedStims.add(id);
          if (id === 'vitality') {
            this.maxHealth = 250;
            this.health = 250;
          }
        }
        this.updateHUD();
      },
      grantAllStims: () => {
        const all: StimId[] = [
          'vitality', 'reload_stim', 'rapid_fire',
          'adrenaline_surge', 'tactical_holster', 'precision_optics', 'blast_shield',
        ];
        for (const s of all) this.ownedStims.add(s);
        this.maxHealth = 250;
        this.health = 250;
        this.soloRevivesLeft = Math.max(1, this.soloRevivesLeft);
        this.updateHUD();
      },
      removeAllStims: () => {
        this.ownedStims.clear();
        this.maxHealth = 100;
        this.health = Math.min(this.health, 100);
        this.updateHUD();
      },
      setGrenades: (count) => {
        this.grenades = Math.max(0, Math.min(this.maxGrenades, count));
        this.updateHUD();
      },
      grantSpecialGrenades: (type, count) => {
        this.specialGrenadeType = type;
        this.specialGrenades = Math.max(0, Math.min(this.maxSpecialGrenades, count));
        this.refreshKeybindLabels();
        this.updateHUD();
      },
      equipMelee: (id) => {
        this.equipMeleeWeapon(id);
        this.updateHUD();
      },
      refillAllAmmo: () => {
        for (const w of this.loadout) {
          const st = this.getStatsFor(w);
          w.mag = st.magSize;
          w.reserve = st.reserveMax;
        }
        this.grenades = this.maxGrenades;
        this.reloading = false;
        this.updateHUD();
      },
      restorePlayerHealth: () => {
        const wasDowned = this.downed;
        this.health = this.maxHealth;
        this.downed = false;
        this.downedWithDefib = false;
        this.lastStandActive = false;
        this.lastStandExplosive = false;
        this.elDowned.classList.remove('visible');
        if (wasDowned) {
          this.rebuildViewmodel();
          this.zombieMgr.onPlayerRevived(this.playerX, this.playerZ, this.navGrid);
        }
        this.updateHUD();
      },
      downPlayer: () => {
        const prevInv = this.devInvulnerable;
        this.devInvulnerable = false;
        this.reviveRecoveryTimer = 0;
        this.onPlayerDamaged(this.health + 50);
        this.devInvulnerable = prevInv;
        this.updateHUD();
      },
      grantDefibCharge: () => {
        this.soloRevivesLeft = Math.min(3, this.soloRevivesLeft + 1);
        this.updateHUD();
      },
      setDefibCharges: (count: number) => {
        this.soloRevivesLeft = Math.max(0, Math.min(3, Math.floor(count)));
        this.updateHUD();
      },
      triggerLastStand: (explosive: boolean) => {
        if (this.soloRevivesLeft <= 0) {
          this.soloRevivesLeft = 1;
        }
        this.soloRevivesLeft = Math.max(0, this.soloRevivesLeft - 1);
        this.clearOwnedStimsOnDown();
        this.enterLastStand(explosive);
        this.zombieMgr.onPlayerDowned(this.playerX, this.playerZ, this.navGrid);
        this.updateHUD();
      },
      completeReviveNow: () => {
        if (this.downed) {
          this.completeSelfRevive();
          this.updateHUD();
        }
      },
      testFinalDownZeroCharges: () => {
        const prevInv = this.devInvulnerable;
        this.devInvulnerable = false;
        this.reviveRecoveryTimer = 0;
        this.soloRevivesLeft = 0;
        this.downed = false;
        this.lastStandActive = false;
        this.onPlayerDamaged(this.health + 50);
        this.devInvulnerable = prevInv;
        this.updateHUD();
      },
      resetDefibLimit: () => {
        this.emergencyDefibPurchases = 0;
        this.setEmergencyDefibMachineRemoved(false);
        this.showToast('EMERGENCY DEFIB PURCHASE LIMIT RESET & MACHINE RESTORED');
        this.updateHUD();
      },
      setInvulnerable: (enabled) => {
        this.devInvulnerable = enabled;
        this.updateHUD();
      },
      resetPlayerState: () => {
        this.points = 500;
        this.ownedStims.clear();
        this.maxHealth = 100;
        this.health = 100;
        this.downed = false;
        this.lastStandActive = false;
        this.lastStandExplosive = false;
        this.soloRevivesLeft = 0;
        this.emergencyDefibPurchases = 0;
        this.startingPistolOverclocked = false;
        this.setEmergencyDefibMachineRemoved(false);
        this.elDowned.classList.remove('visible');
        this.devInvulnerable = false;
        this.devUnlimitedAmmo = false;
        this.stance = 'standing';
        this.loadout = [createWeaponInstance('m9_pistol')];
        this.activeSlot = 0;
        this.grenades = this.maxGrenades;
        this.specialGrenades = 0;
        this.rebuildViewmodel();
        this.updateHUD();
      },
      isPowerOn: () => this.powerOn,
      setPower: (on) => {
        this.powerOn = on;
        this.facility.setPowerState(on);
        if (on) this.sound.playPowerOn();
        this.updateHUD();
      },
      getDoors: () =>
        this.facility.doors.map((d) => ({
          id: d.id,
          label: d.label,
          open: d.open,
          requiresPower: d.requiresPower,
        })),
      unlockDoor: (id) => {
        this.unlockDoorById(id);
        this.updateHUD();
      },
      unlockAllDoors: () => {
        this.unlockAllFacilityDoors();
        this.updateHUD();
      },
      relocateOrdnanceLocker: () => {
        this.relocateOrdnanceLocker();
        this.updateHUD();
      },
      resetOrdnanceLocker: () => {
        const loc0 = this.facility.ordnanceLocations[0];
        const ol = this.facility.ordnanceLocker;
        ol.locationIndex = 0;
        ol.usesAtLocation = 0;
        ol.state = 'idle';
        ol.x = loc0.x;
        ol.z = loc0.z;
        ol.facing = loc0.facing;
        ol.root.position.set(loc0.x, 0, loc0.z);
        ol.root.rotation.y = loc0.facing;
        this.updateOrdnanceCollider(loc0.x, loc0.z, loc0.facing);
        this.navGrid.setColliders(this.facility.colliders, this.openDoors);
        this.showToast('ORDNANCE LOCKER RESET TO STARTING LOCATION');
      },
      forceRollOrdnanceLocker: (weaponId) => {
        const ol = this.facility.ordnanceLocker;
        const rolled = weaponId ?? rollOrdnanceWeapon(this.loadout.map((w) => w.id));
        ol.state = 'rolling';
        ol.timer = 0.05;
        ol.rolledWeaponId = rolled;
        ol.rolledIsPrototype = isPrototypeWeapon(rolled);
        this.showToast(`LOCKER ROLLED: ${WEAPON_DEFS[rolled].name.toUpperCase()}`);
      },
      spawnPowerUp: (type) => {
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
        fwd.y = 0;
        if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
        fwd.normalize();
        const [px, pz] = resolveCircleColliders(
          this.playerX + fwd.x * 2.8,
          this.playerZ + fwd.z * 2.8,
          0.45,
          this.facility.colliders,
          this.openDoors
        );
        this.powerUpMgr.spawnDrop(type, px, pz);
        this.sound.playPowerUpDrop();
        this.updateHUD();
      },
      pulseAllBioStims: () => {
        this.powerOn = true;
        this.facility.setPowerState(true);
        for (const s of this.facility.bioStims) {
          s.powerPulse = 1.0;
        }
        this.showToast('ALL BIO-STIM DISPENSERS ACTIVATED');
        this.updateHUD();
      },
      instantOverclockHeld: () => {
        const cur = this.loadout[this.activeSlot];
        if (!cur) return;
        cur.overclocked = true;
        const st = this.getStatsFor(cur);
        cur.mag = st.magSize;
        cur.reserve = st.reserveMax;
        this.rebuildViewmodel();
        this.sound.playOverclockReady();
        this.showToast(`OVERCLOCKED: ${st.displayName}`);
        this.updateHUD();
      },
      resetOverclockStation: () => {
        const oc = this.facility.overclockStation;
        oc.state = 'idle';
        oc.timer = 0;
        oc.storedWeapon = null;
        oc.previewGroup.clear();
        this.updateHUD();
      },
      teleportToLocation: (locId) => this.teleportToKeyLocation(locId),
      teleportToCoords: (x, z, yaw) => this.teleportToCoords(x, z, yaw),
      resetMapState: () => {
        this.resetMapToOriginal();
        this.updateHUD();
      },
      getTraps: () =>
        this.trapMgr
          ? this.trapMgr.traps.map((t) => ({
              id: t.id,
              kind: t.kind,
              name: t.name,
              zone: t.zone,
              cost: t.cost,
              requiresPower: t.requiresPower,
              active: t.active,
              activeTimer: t.activeTimer,
              cooldownTimer: t.cooldownTimer,
              turretAmmo: t.turretAmmo,
              consoleX: t.consoleX,
              consoleZ: t.consoleZ,
              centerX: t.centerX,
              centerZ: t.centerZ,
            }))
          : [],
      toggleTrap: (trapId) => {
        this.trapMgr?.toggleTrapDev(trapId);
        this.updateHUD();
      },
      resetAllTraps: () => {
        this.trapMgr?.resetAll();
        this.updateHUD();
      },
      spawnZombieAtTrap: (trapId) => {
        const trap = this.trapMgr?.traps.find((t) => t.id === trapId);
        if (!trap || this.facility.windows.length === 0) return;
        const offX = trap.kind === 'auto_turret' ? 2.4 : 0;
        const offZ = trap.kind === 'auto_turret' ? 2.0 : 0;
        const [rx, rz] = resolveCircleColliders(
          trap.centerX + offX,
          trap.centerZ + offZ,
          0.42,
          this.facility.colliders,
          this.openDoors
        );
        this.zombieMgr.spawnStandardAtPosition(rx, rz, 0, Math.max(1, this.round), this.facility.windows[0], 'normal');
        this.updateHUD();
      },
      getBuildables: () => (this.buildableMgr ? this.buildableMgr.getSummary() : []),
      getBuildableRuntimeState: () => ({
        shieldHp: this.buildableMgr ? this.buildableMgr.shieldHp : 0,
        shieldMaxHp: this.buildableMgr ? this.buildableMgr.shieldMaxHp : 250,
        activeDeployable: this.buildableMgr ? this.buildableMgr.activeDeployable : null,
        deployableCharges: this.buildableMgr ? this.buildableMgr.deployableCharges : 0,
        deployedCount: this.buildableMgr ? this.buildableMgr.deployedDevices.length : 0,
      }),
      collectBuildablePartsOnly: (id) => {
        this.buildableMgr?.collectAllPartsDev(id);
        this.updateHUD();
      },
      completeBuildable: (id) => {
        this.buildableMgr?.completeBuildableDev(id);
        this.updateHUD();
      },
      deployBuildableDev: () => {
        const ok = this.tryDeployBuildableInFront();
        this.updateHUD();
        return ok;
      },
      resetAllBuildables: () => {
        this.buildableMgr?.resetAll();
        this.updateHUD();
      },
      getDevMovementState: () => ({
        flightMode: this.devFlightMode,
        noclipMode: this.devNoclipMode,
        flightSpeed: this.devFlightSpeed,
        noclipSpeed: this.devNoclipSpeed,
      }),
      setFlightMode: (enabled) => {
        this.setFlightMode(enabled);
      },
      setNoclipMode: (enabled) => {
        this.setNoclipMode(enabled);
      },
      setFlightSpeed: (speed) => {
        this.devFlightSpeed = Math.max(2, Math.min(30, speed));
      },
      setNoclipSpeed: (speed) => {
        this.devNoclipSpeed = Math.max(2, Math.min(35, speed));
      },
      snapToSafeGround: () => {
        this.snapToSafeGround();
      },
      getQuests: () => this.getQuestStates(),
      advanceQuestStage: (qId) => this.advanceQuestStageById(qId),
      completeQuestStage: (qId, stageId) => this.completeQuestStageById(qId, stageId),
      triggerQuestEncounter: (qId) => this.triggerQuestEncounter(qId),
      completeQuest: (qId) => this.completeQuestById(qId),
      resetQuest: (qId) => this.resetQuestById(qId),
      getProjectEchoState: () => this.getProjectEchoState(),
      startProjectEcho: () => this.startProjectEcho(false),
      completeProjectEchoClue: (clueId) => {
        this.discoverProjectEchoClue(clueId, false);
      },
      resetProjectEcho: () => this.resetProjectEcho(false),
      completeProjectEcho: () => this.completeProjectEcho(true),
      getDiagnosticsSnapshot: () => {
        const cur = this.loadout[this.activeSlot] ?? null;
        const st = cur ? this.getStatsFor(cur) : null;
        let chase = 0;
        let attack = 0;
        let wander = 0;
        let frozen = 0;
        let stuck = 0;
        let nearestStr = 'None';
        let nearestDist = Infinity;
        for (const z of this.zombieMgr.zombies) {
          if (z.aiState === 'DEAD') continue;
          if (z.aiState === 'CHASE') chase++;
          else if (z.aiState === 'ATTACK') attack++;
          else if (z.aiState === 'WANDER') wander++;
          if (z.isFrozen) frozen++;
          if (z.stuckTimer > 0.6) stuck++;
          const d = Math.hypot(z.root.position.x - this.playerX, z.root.position.z - this.playerZ);
          if (d < nearestDist) {
            nearestDist = d;
            nearestStr = `#${z.id} ${z.type === 'ember_hound' ? 'Hound' : z.movementType} • HP ${Math.ceil(z.hp)}/${z.maxHp} • ${z.aiState}${z.isFrozen ? ' [FROZEN]' : ''} • ${d.toFixed(1)}m`;
          }
        }
        return {
          fps: Math.round(this.fpsEma),
          frameMs: this.frameMsEma,
          drawCalls: this.renderer.info.render.calls,
          geometries: this.renderer.info.memory.geometries,
          weaponName: st ? st.displayName : 'UNARMED',
          weaponId: cur ? cur.id : 'none',
          overclocked: cur ? cur.overclocked : false,
          mag: cur ? cur.mag : 0,
          magSize: st ? st.magSize : 0,
          reserve: cur ? cur.reserve : 0,
          reserveMax: st ? st.reserveMax : 0,
          unlimitedAmmo: this.devUnlimitedAmmo,
          invulnerable: this.devInvulnerable,
          round: this.round,
          isSpecialRound: this.isSpecialRound,
          roundQueue: this.roundQueue,
          roundPaused: this.devRoundPaused,
          zombiesAlive: this.zombieMgr.getAliveCount(),
          zombiesChase: chase,
          zombiesAttack: attack,
          zombiesWander: wander,
          zombiesFrozen: frozen,
          zombiesStuck: stuck,
          nearestZombieSummary: nearestStr,
          aiPaused: this.zombieMgr.aiPaused,
          zone: this.facility.getZoneAt(this.playerX, this.playerZ),
          unlockedZones: Array.from(this.unlockedZones),
          openDoorsCount: this.openDoors.size,
          totalDoorsCount: this.facility.doors.length,
          powerOn: this.powerOn,
          activeStims: Array.from(this.ownedStims),
          powerUpTimers: this.powerUpMgr.getActiveTimers(),
          projectilesSummary: this.prototypeProjectiles.map((p) =>
            p.kind === 'cryo_orb'
              ? `CryoOrb(${p.pos.x.toFixed(1)},${p.pos.z.toFixed(1)} r=${p.aoeRadius.toFixed(1)})`
              : p.kind === 'vortex_pulse_orb'
              ? `VortexPulse(${p.pos.x.toFixed(1)},${p.pos.z.toFixed(1)} r=${p.splashRadius.toFixed(1)})`
              : `Rift[${p.state}](${p.pos.x.toFixed(1)},${p.pos.z.toFixed(1)} r=${p.pullRadius.toFixed(1)} t=${p.activeTimer.toFixed(1)}s)`
          ),
          lastShot: this.lastShotTelemetry,
          playerPos: {
            x: Number(this.playerX.toFixed(1)),
            y: Number(this.playerY.toFixed(1)),
            z: Number(this.playerZ.toFixed(1)),
          },
          optics: this.computeOpticDiagnostics(),
        };
      },
      getOpticDiagnostics: () => this.computeOpticDiagnostics(),
      setAdsLock: (locked) => {
        if (this.isDualWieldActive()) {
          this.adsOverride = false;
          this.adsBlend = 0;
          return;
        }
        this.adsOverride = locked;
        this.adsBlend = locked ? 1 : 0;
      },
      getDebugVisFlags: () => ({ ...this.devDebugVis }),
      setDebugVisFlag: (key, value) => this.setDebugVisFlag(key, value),
      runMapValidation: () => {
        this.lastMapReport = runAutomatedMapValidation(this.facility);
        if (this.mapDebugVis) {
          this.mapDebugVis.rebuildAllActive(this.facility, this.openDoors, this.lastMapReport);
        }
        return this.lastMapReport;
      },
      getMapDebugVisFlags: () =>
        this.mapDebugVis
          ? { ...this.mapDebugVis.flags }
          : { colliders: false, placementIssues: false, interactions: false, doorwayZones: false, navPaths: false },
      setMapDebugVisFlag: (key: keyof MapDebugVisFlags, value: boolean) => {
        if (!this.mapDebugVis) return;
        if (!this.lastMapReport) {
          this.lastMapReport = runAutomatedMapValidation(this.facility);
        }
        this.mapDebugVis.setFlag(key, value, this.facility, this.openDoors, this.lastMapReport);
      },
      getPlayerFloorAlignment: () => ({
        x: this.playerX,
        y: this.playerY,
        z: this.playerZ,
        floorY: this.facility.getSurfaceHeightAt(this.playerX, this.playerZ),
        zone: this.facility.getZoneAt(this.playerX, this.playerZ),
      }),
      inspectNearbyInteractables: () => this.inspectInteractables(),
      getGraphicsSettings: () => ({ ...this.settings.graphics }),
      setGraphicsPreset: (preset) => {
        this.setGraphicsPreset(preset);
      },
      updateGraphicsSettings: (partial) => {
        this.updateGraphicsSettings(partial);
      },
      autoDetectGraphics: () => this.runAutoDetect(true),
      triggerParticleStressTest: () => this.triggerParticleStressTest(),
      verifyGameplayIntegrity: () => this.verifyGameplayIntegrity(),
      getGraphicsMetrics: () => {
        let activeLights = 0;
        const totalLights = this.facility ? this.facility.lights.length : 0;
        if (this.facility) {
          for (let i = 0; i < this.facility.lights.length; i++) {
            if (this.facility.lights[i].light.visible) activeLights++;
          }
        }
        return {
          fps: Math.round(this.fpsEma),
          frameMs: this.frameMsEma,
          drawCalls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
          activeLights,
          totalLights,
          activeParticles: this.sparks.length + this.tracers.length + this.explosions.length + this.shockwaves.length,
          pixelRatio: this.renderer.getPixelRatio(),
          postFxActive: this.graphicsPipeline ? this.graphicsPipeline.isPostProcessingActive() : false,
        };
      },
      getLightingTelemetry: () => this.lightingCtrl?.getTelemetry() ?? null,
      getExposureConfig: () => this.lightingCtrl?.getExposureConfig() ?? null,
      setExposureConfig: (partial) => this.lightingCtrl?.setExposureConfig(partial) ?? null,
      resetExposureDefaults: () => this.lightingCtrl?.resetExposureDefaults() ?? null,
      getLightingVisFlags: () =>
        this.lightingCtrl?.getDebugVisFlags() ?? { activeLights: false, lightingBoundaries: false },
      setLightingVisFlag: (key: keyof LightingDebugVisFlags, enabled: boolean) => {
        this.lightingCtrl?.setDebugVisFlag(key, enabled);
      },
      teleportToLightingTransition: (transitionId: string) => {
        this.teleportToLightingTransition(transitionId);
      },
      getBossState: () => this.bossMgr.getStateSnapshot(),
      startBossTestEncounter: (trainingDummy, maxHealth) =>
        this.startDevBossTestEncounter({ trainingDummy, maxHealth }),
      endBossEncounter: (reason) => this.bossMgr.endEncounter(reason ?? 'aborted'),
      resetBossEncounter: () => this.bossMgr.resetEncounter(true),
      setBossHealth: (hp) => {
        const b = this.bossMgr.getActiveBoss();
        if (!b || !this.bossMgr.hasActiveBoss()) return false;
        b.health = Math.max(1, Math.min(b.maxHealth, hp));
        b.phaseMgr.evaluateHealthRatio(b.health / b.maxHealth);
        return true;
      },
      setBossDamageResistance: (resistance) => {
        const b = this.bossMgr.getActiveBoss();
        if (!b || !this.bossMgr.hasActiveBoss()) return false;
        b.baseResistanceOverride = Math.max(0, Math.min(0.92, resistance));
        return true;
      },
      setBossPhase: (phaseIndex) => {
        const b = this.bossMgr.getActiveBoss();
        if (!b || !this.bossMgr.hasActiveBoss()) return false;
        return b.phaseMgr.requestPhase(phaseIndex);
      },
      triggerBossAttack: (attackId) => {
        const b = this.bossMgr.getActiveBoss();
        if (!b || !this.bossMgr.hasActiveBoss()) return false;
        return b.attackCtrl.forceTriggerAttack(attackId, b, (this.bossMgr as unknown as { ctx: any }).ctx);
      },
      resetBossCooldowns: () => {
        this.bossMgr.getActiveBoss()?.attackCtrl.resetCooldowns();
      },
      applyBossTestDamage: (amount, weakSpotId) => {
        const res = this.bossMgr.applyDamage({
          rawDamage: amount,
          category: 'ar',
          weakSpotId: weakSpotId ?? null,
        });
        return {
          hit: res.hit,
          appliedDamage: res.appliedDamage,
          weakSpotHit: res.weakSpotHit,
          killed: res.killed,
        };
      },
      defeatBossNow: () => {
        const b = this.bossMgr.getActiveBoss();
        if (!b || !this.bossMgr.hasActiveBoss()) return false;
        const res = this.bossMgr.applyDamage({ rawDamage: b.maxHealth * 10, category: 'other' });
        return res.killed;
      },
      setBossAiPaused: (paused) => this.bossMgr.setAiPaused(paused),
      setBossWeakSpotHighlight: (enabled) => {
        this.bossMgr.getActiveBoss()?.setWeakSpotHighlight(enabled);
      },
      getBalanceConfig: () => this.zombieMgr.getBalanceConfig(),
      setBalanceConfig: (partial, applyToActive = true) =>
        this.zombieMgr.setBalanceConfig(partial, this.round, Math.max(1, this.specialRoundCount), applyToActive),
      resetBalanceConfig: () => this.zombieMgr.resetBalanceConfig(this.round, Math.max(1, this.specialRoundCount)),
      getRoundPlanSummary: (round, isSpecial = false) =>
        computeRoundPlanSummary(round, isSpecial, Math.max(1, Math.floor(round / 5)), this.zombieMgr.balanceConfig),
      simulateRound: (round, forceSpecial = false) => this.simulateRound(round, forceSpecial),
      runAiNavigationCheck: () => this.runAiNavigationCheck(),
      runPreset: (presetId, selectedWeaponId, hordeCount) => this.runDevPreset(presetId, selectedWeaponId, hordeCount),
    };
  }

  private simulateRound(round: number, forceSpecial = false): RoundPlanSummary {
    const targetRound = Math.max(1, Math.min(100, Math.floor(round)));
    this.zombieMgr.clearAll();
    this.clearPendingHoundStrikes();
    this.roundTransitionTimer = 0;
    if (forceSpecial) {
      // Sync specialRoundCount so the simulated Hellhound round uses appropriate progression tier
      this.specialRoundCount = Math.max(0, Math.floor((targetRound - 1) / 5));
      this.beginRound(targetRound, true);
    } else {
      // Prevent automatic special round trigger when explicitly simulating a normal round
      if (this.nextSpecialRound === targetRound) {
        this.nextSpecialRound = targetRound + 4;
      }
      this.specialRoundCount = Math.max(0, Math.floor((targetRound - 1) / 5));
      this.beginRound(targetRound, false);
    }
    this.updateHUD();
    return computeRoundPlanSummary(
      this.round,
      this.isSpecialRound,
      Math.max(1, this.specialRoundCount),
      this.zombieMgr.balanceConfig
    );
  }

  private runAiNavigationCheck(): {
    totalAlive: number;
    stuckCount: number;
    invalidGeometryCount: number;
    crawlersCount: number;
    houndsCount: number;
    sprintersCount: number;
    armoredCount: number;
    agileCount: number;
    notes: string[];
  } {
    let totalAlive = 0;
    let stuckCount = 0;
    let invalidGeometryCount = 0;
    let crawlersCount = 0;
    let houndsCount = 0;
    let sprintersCount = 0;
    let armoredCount = 0;
    let agileCount = 0;
    const notes: string[] = [];

    for (const z of this.zombieMgr.zombies) {
      if (z.aiState === 'DEAD') continue;
      totalAlive++;
      if (z.isCrawler) crawlersCount++;
      else if (z.type === 'ember_hound') houndsCount++;
      else if (z.type === 'armored_unit') armoredCount++;
      else if (z.type === 'agile_subject') agileCount++;
      else if (z.movementType === 'sprinter') sprintersCount++;

      if (z.totalStuckSeconds >= 1.8) stuckCount++;
      if (
        z.entryPhase === 'in_map' &&
        !this.navGrid.isPointWalkable(z.root.position.x, z.root.position.z, 0.20)
      ) {
        invalidGeometryCount++;
      }
    }

    if (totalAlive === 0) notes.push('No active enemies on map');
    else if (stuckCount === 0 && invalidGeometryCount === 0) notes.push('All active enemies navigating cleanly');
    if (stuckCount > 0) notes.push(`${stuckCount} enemy(s) recovering from obstacle`);
    if (invalidGeometryCount > 0) notes.push(`${invalidGeometryCount} enemy(s) near solid collider edge`);

    return {
      totalAlive,
      stuckCount,
      invalidGeometryCount,
      crawlersCount,
      houndsCount,
      sprintersCount,
      armoredCount,
      agileCount,
      notes,
    };
  }

  private teleportToLightingTransition(transitionId: string): boolean {
    const pt = LIGHTING_TRANSITION_TEST_POINTS.find((p) => p.id === transitionId);
    if (!pt) return false;
    if (pt.doorId) {
      this.unlockDoorById(pt.doorId);
      const door = this.facility.doors.find((d) => d.id === pt.doorId);
      if (door) {
        door.open = true;
        door.openProgress = 1;
        door.mesh.position.y = 3.1;
      }
    }
    this.teleportToCoords(pt.x, pt.z, pt.yaw);
    this.updateHUD();
    return true;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.resizeHandler);
    window.removeEventListener('pagehide', this.pageHideHandler);
    this.canvas.removeEventListener('webglcontextlost', this.contextLostHandler);
    this.canvas.removeEventListener('webglcontextrestored', this.contextRestoredHandler);
    this.clearActiveGrenadesAndExplosions();
    this.zombieMgr?.dispose();
    this.lightingCtrl?.dispose();
    this.graphicsPipeline?.dispose();
    if (this.facility?.dirLight?.shadow?.map) {
      this.facility.dirLight.shadow.map.dispose();
      this.facility.dirLight.shadow.map = null;
    }
    this.renderer.dispose();
  }

  private loop = (time: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    // Optional frame-rate limit (30 / 60 / 120 FPS; 0 = Unlimited)
    const cap = this.settings.graphics.fpsLimit;
    if (cap > 0 && this.lastRenderTimestamp > 0) {
      const minIntervalMs = 1000 / cap - 1.2;
      if (time - this.lastRenderTimestamp < minIntervalMs) {
        return;
      }
    }
    this.lastRenderTimestamp = time;

    this.timer.update(time);
    const rawDt = this.timer.getDelta();
    if (rawDt > 0.0005 && rawDt < 0.5) {
      const ms = rawDt * 1000;
      this.frameMsEma = this.frameMsEma * 0.9 + ms * 0.1;
      this.fpsEma = 1000 / Math.max(1, this.frameMsEma);

      // Brief initial performance sample to refine hardware auto-detect recommendation on first launch
      if (this.autoDetectSampleFrames > 0 && this.autoDetectSampleFrames <= 18) {
        this.autoDetectSampleMsSum += ms;
        this.autoDetectSampleFrames++;
        if (this.autoDetectSampleFrames > 18) {
          const avgMs = this.autoDetectSampleMsSum / 18;
          this.refreshAutoDetectBanner(avgMs);
        }
      }
    }
    const dt = Math.min(0.05, rawDt);
    this.stepSimulation(dt);
    this.updateFpsMonitoring(dt);
    this.devController?.tick(dt);
    if (this.contextLost) return;
    if (this.graphicsPipeline) {
      this.graphicsPipeline.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };
}

new ProjectAftermathGame();
