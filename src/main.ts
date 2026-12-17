import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DefaultOperatorController, OPERATOR_CHARACTER_METADATA } from './defaultOperatorCharacter';
import {
  FirstPersonArmsController,
  WEAPON_GRIP_PROFILES,
  getWeaponGripProfile,
} from './firstPersonArms';
import {
  PhysicalAmmoSyncReport,
  evaluateInspectAnimation,
  evaluateReloadAnimation,
  getWeaponFamilyProfile,
  getWeaponInspectDuration,
  syncDualPistolPhysicalAmmo,
  syncWeaponPhysicalAmmo,
} from './weaponAnimations';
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
  MobileAdsMode,
  MobileFireBehavior,
  MobileHudPresetId,
  MobileInputMode,
  OpticDiagnosticsSnapshot,
  OrdnanceRewardCategory,
  PlayerSettings,
  PlayerStance,
  PointFeedbackCategory,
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
import {
  MobileControlsController,
  MobileInteractionInfo,
  parsePromptForMobile,
} from './mobileControls';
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
  getOrdnanceRelocationChance,
  getOrdnanceRewardCategory,
  getOrdnanceRoundTier,
  getWeaponHandlingProfile,
  getWeaponOpticConfig,
  getWeaponRarityTier,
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
import { ALL_POWERUP_TYPES, DroppedPowerUp, POWERUP_META, PowerUpDropContext, PowerUpManager } from './powerups';
import { runSurvivalCoopValidation } from './survivalCoop';
import { TrapManager } from './traps';
import { ALL_BUILDABLE_IDS, BUILDABLE_RECIPES, BuildableManager } from './buildables';
import {
  loadBlackboxLoreUnlockedAsync,
  loadBlackboxLoreUnlockedSync,
  loadGenesisCompletionRecordAsync,
  loadGenesisCompletionRecordSync,
  saveBestRound,
  saveBlackboxLoreUnlocked,
} from './platform';
import {
  BLACKBOX_BONUS_POINTS,
  BLACKBOX_LORE_ENTRY,
  BLACKBOX_UPLOAD_DURATION_SEC,
  BLACKBOX_VALVE_ORDER,
  BLACKBOX_VALVE_TIMER_SEC,
  BlackboxDevSnapshot,
  BlackboxGaugeId,
  BlackboxRuntimeState,
  BlackboxTapeId,
  BlackboxValveId,
  createInitialBlackboxState,
  getBlackboxStageLabel,
  pickEligibleRewardStim,
  runBlackboxCoopValidation,
} from './blackboxQuest';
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
  auditEasterEggClearance,
  MapDebugVisFlags,
  MapDebugVisualizer,
  MapValidationReport,
  runAutomatedMapValidation,
} from './mapDebug';
import {
  ClearanceAuditReport,
  ClearanceAuditVisualizer,
  runEnvironmentClearanceAudit,
  validateEnvironmentalPlacement,
} from './clearanceAudit';
import { QuestHintTier, resolveActiveQuestHint } from './questHints';
import {
  XR9_AMMO_TYPE_LABEL,
  XR9_BOLT_MAX_LIFE,
  XR9_BOLT_SPEED,
  XR9_BOREALIS_ARMORED_CHILL_DURATION,
  XR9_BOREALIS_BOLT_LIFE,
  XR9_BOREALIS_BOLT_SPEED,
  XR9_BOREALIS_CHILL_DURATION,
  XR9_BOREALIS_CONE_SPREAD,
  XR9_BOREALIS_FREEZE_DURATION,
  XR9_BOREALIS_FREEZE_IMMUNITY_SEC,
  XR9_BOREALIS_SHARD_COUNT,
  XR9_BOREALIS_SHATTER_DAMAGE,
  XR9_BOREALIS_SHATTER_RADIUS,
  XR9_CHAIN_DAMAGE_MULT,
  XR9_CHAIN_MAX_TARGETS,
  XR9_CHAIN_RADIUS,
  XR9_CHAIN_STANDARD_STAGGER_DURATION,
  XR9_DISPLAY_NAME,
  XR9_HELIOS_BOLT_LIFE,
  XR9_HELIOS_BOLT_SPEED,
  XR9_HELIOS_MAX_ACTIVE_ZONES,
  XR9_HELIOS_ZONE_DURATION,
  XR9_HELIOS_ZONE_RADIUS,
  XR9_HELIOS_ZONE_TICK_DAMAGE,
  XR9_HELIOS_ZONE_TICK_INTERVAL,
  XR9_MAG_SIZE,
  XR9_RESERVE_MAX,
  XR9_SINGULARITY_ARMORED_BYPASS_RATIO,
  XR9_SINGULARITY_BOLT_LIFE,
  XR9_SINGULARITY_BOLT_SPEED,
  XR9_SINGULARITY_MAX_ACTIVE_PULSES,
  XR9_SINGULARITY_PULL_DURATION,
  XR9_SINGULARITY_PULL_RADIUS,
  XR9_SINGULARITY_PULL_SPEED,
  XR9_SINGULARITY_SHOCKWAVE_DAMAGE,
  XR9_SINGULARITY_SHOCKWAVE_RADIUS,
  XR9_SINGULARITY_TICK_DAMAGE,
  XR9_SINGULARITY_TICK_INTERVAL,
  XR9_STANDARD_STAGGER_DURATION,
  XR9_VARIANT_META,
  XR9_VOLTAIC_AGILE_CHAIN_EVADE_CHANCE,
  XR9_VOLTAIC_ARMOR_SHRED_MULT,
  XR9_VOLTAIC_BOLT_LIFE,
  XR9_VOLTAIC_BOLT_SPEED,
  XR9_VOLTAIC_CHAIN_DECAY,
  XR9_VOLTAIC_CHAIN_MAX_TARGETS,
  XR9_VOLTAIC_CHAIN_RADIUS,
  XR9_VOLTAIC_STUN_CHAIN,
  XR9_VOLTAIC_STUN_PRIMARY,
  XR9_WEAPON_ID,
  Xr9UpgradeVariant,
  Xr9VariantId,
  Xr9WeaponId,
  Xr9WorkbenchManager,
  computeXr9EnemyDamageMult,
  getXr9RechargeCost,
  getXr9Variant,
  getXr9VariantMeta,
  getXr9WeaponIdForVariant,
  isXr9Weapon,
  runXr9SystemValidation,
} from './xr9Resonance';
import { summarizeXr9UpgradeInfrastructure } from './xr9UpgradeInfrastructure';
import {
  XR9_QUEST_PATHS,
  Xr9UpgradeQuestManager,
  runXr9UpgradeQuestValidation,
} from './xr9UpgradeQuests';
import {
  BioKineticHarvesterManager,
  HARVESTER_IDS,
  HARVESTER_SPECS,
  HarvesterId,
  runHarvesterSystemValidation,
} from './bioKineticHarvester';
import {
  GENESIS_CELL_A_INTERCOM_POS,
  GENESIS_CELL_B_INTERCOM_POS,
  GENESIS_ENCOUNTER_CONSOLE_POS,
  GENESIS_INVESTIGATION_LOGS,
  GENESIS_TERMINAL_POS,
  GenesisDialogueBeat,
  GenesisExternalState,
  GenesisStage,
  ProtocolGenesisManager,
  runProtocolGenesisValidation,
} from './protocolGenesis';
import {
  OVERLOADED_ARENA_CENTER,
  OVERLOADED_SPAWN_POS,
  runOverloadedBossValidation,
  SANCTUM_DOOR_ID,
  VANCE_OVERLOADED_BOSS_ID,
  VanceOverloadedController,
} from './vanceOverloaded';
import { ThorneCharacterController } from './thorneCharacter';
import {
  ASCENDANT_CONSOLE_POS,
  ASCENDANT_RELAY_NW_POS,
  ASCENDANT_RELAY_SE_POS,
  ASCENDANT_SPAWN_POS,
  runAscendantValidation,
  THORNE_ASCENDANT_BOSS_ID,
  ThorneAscendantController,
  ThorneAscendantModelController,
} from './thorneAscendant';
import {
  FinalChoiceCinematicBeat,
  FinalChoiceController,
  FinalChoiceOutcome,
  FinalChoiceRewardPackage,
  JULIAN_CELL_B_HOME_POS,
  JULIAN_SAFE_ROOM_POS,
  runFinalChoiceValidation,
  SURVIVAL_RESUME_EVAC_POS,
} from './finalChoice';
import {
  CinematicDialogueLine,
  CinematicDirector,
  CinematicEnvironmentFrame,
  CinematicSequenceId,
  runCinematicSyncValidation,
} from './cinematicSystem';
import {
  CaptionEntry,
  DialogueCaptionController,
  normalizeSpeakerId,
} from './captionSystem';
import { LoadingScreenController } from './loadingScreen';
import { renderDocumentViewerDom, renderQuestJournalDom } from './questJournal';
import {
  AUDIO_LOG_DEFS,
  DossierCategoryId,
  EnvironmentalEventKind,
  FACILITY_DOCUMENT_DEFS,
  FacilityDocumentDef,
  WorldStorytellingManager,
} from './worldStorytelling';
import {
  SubtitleBackground,
  SubtitlePosition,
  SubtitleSettings,
  SubtitleSize,
} from './types';

interface Tracer {
  line: THREE.Line;
  life: number;
  maxLife: number;
}

interface CryoOrbProjectile {
  kind: 'cryo_orb';
  mesh: THREE.Group;
  lightColor: number;
  lightIntensity: number;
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
  lightColor: number;
  lightIntensity: number;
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
  lightColor: number;
  lightIntensity: number;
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

interface Xr9BoltProjectile {
  kind: 'xr9_bolt';
  variant: Xr9VariantId;
  weaponId: Xr9WeaponId;
  mesh: THREE.Group;
  pooled: boolean;
  lightColor: number;
  lightIntensity: number;
  pos: THREE.Vector3;
  origin: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  headshotMult: number;
  effectiveRange: number;
  maxFalloffRange: number;
  minDamageMult: number;
  trailTimer: number;
}

interface Xr9ThermalZone {
  x: number;
  y: number;
  z: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  mesh: THREE.Group;
}

interface Xr9GravityPulse {
  x: number;
  y: number;
  z: number;
  pullRadius: number;
  shockwaveRadius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  mesh: THREE.Group;
}

type PrototypeProjectile =
  | CryoOrbProjectile
  | SingularityOrbProjectile
  | VortexPulseProjectile
  | Xr9BoltProjectile;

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
  private fpArmsCtrl = new FirstPersonArmsController();
  private interactGestureTimer = 0;
  private readonly interactGestureDuration = 0.34;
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
  private xr9BoltPool: THREE.Group[] = [];
  private xr9ThermalZones: Xr9ThermalZone[] = [];
  private xr9ThermalZonePool: THREE.Group[] = [];
  private xr9GravityPulses: Xr9GravityPulse[] = [];
  private xr9GravityPulsePool: THREE.Group[] = [];
  private xr9WorkbenchMgr = new Xr9WorkbenchManager();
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
  private clearanceAuditVis!: ClearanceAuditVisualizer;
  private lastClearanceReport: ClearanceAuditReport | null = null;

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
  private roundRepairPointsEarned = 0;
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
  // Medium Easter Egg: PROJECT ECHO: BLACKBOX independent per-match state
  private blackboxState: BlackboxRuntimeState = createInitialBlackboxState();
  private blackboxDefenseSpawnTimer = 0;
  private blackboxTapeSpinTimer = 0;
  private blackboxDialErrorTimer = 0;
  private blackboxLorePersisted = loadBlackboxLoreUnlockedSync();
  private blackboxCoopPlayerCount = 1; // 1 = solo, 2..4 = simulated co-op scaling
  // Phase 6.7.4: Bio-Kinetic Harvester System
  private harvesterMgr!: BioKineticHarvesterManager;
  private elHarvesterHud = document.getElementById('harvester-hud');
  private elHarvesterHudTitle = document.getElementById('harvester-hud-title');
  private elHarvesterHudCount = document.getElementById('harvester-hud-count');
  private elHarvesterHudFill = document.getElementById('harvester-hud-fill');
  private elHarvesterHudStatus = document.getElementById('harvester-hud-status');
  private elHarvesterHudTotal = document.getElementById('harvester-hud-total');
  // Phase 6.7.5: XR-9 Four-Path Upgrade Quests
  private xr9QuestMgr!: Xr9UpgradeQuestManager;
  private xr9PathModalOpen = false;
  private elXr9QuestHud = document.getElementById('xr9-quest-hud');
  private elXr9QuestHudTitle = document.getElementById('xr9-quest-hud-title');
  private elXr9QuestHudProgress = document.getElementById('xr9-quest-hud-progress');
  private elXr9QuestHudStep = document.getElementById('xr9-quest-hud-step');
  private elXr9QuestHudLoc = document.getElementById('xr9-quest-hud-loc');
  private elXr9QuestHudHarv = document.getElementById('xr9-quest-hud-harv');
  private elXr9PathModal = document.getElementById('xr9-path-modal');
  private elXr9PathGrid = document.getElementById('xr9-path-grid');
  private elXr9PathClose = document.getElementById('xr9-path-close');
  private elXr9PathRecharge = document.getElementById('xr9-path-recharge');
  // Phase 6.7.6: PROTOCOL: GENESIS Main Easter Egg Progression Integration
  private genesisMgr!: ProtocolGenesisManager;
  private overloadedCtrl!: VanceOverloadedController;
  private normalThorneCtrl: ThorneCharacterController | null = null;
  private ascendantModelCtrl: ThorneAscendantModelController | null = null;
  private ascendantCtrl!: ThorneAscendantController;
  // Phase 6.7.15: Approved Jian Loca full-body operator model for in-engine cinematics (hidden in 1P gameplay)
  private jianCinematicCtrl: DefaultOperatorController | null = null;
  // Phase 6.7.9: THE FINAL CHOICE (COMPLETE THE STORY vs. CONTINUE SURVIVAL)
  private finalChoiceCtrl!: FinalChoiceController;
  private elFinalChoiceOverlay = document.getElementById('final-choice-overlay');
  private elFcCoopBar = document.getElementById('fc-coop-bar');
  private elFcCoopTally = document.getElementById('fc-coop-tally');
  private elFcCoopTimer = document.getElementById('fc-coop-timer');
  private elFcOptStory = document.getElementById('fc-opt-story') as HTMLButtonElement | null;
  private elFcOptSurvival = document.getElementById('fc-opt-survival') as HTMLButtonElement | null;
  private elFcVotesStory = document.getElementById('fc-votes-story');
  private elFcVotesSurvival = document.getElementById('fc-votes-survival');
  private elFcStatusLine = document.getElementById('fc-status-line');
  private elFcBtnCancel = document.getElementById('fc-btn-cancel') as HTMLButtonElement | null;
  private elFcBtnConfirm = document.getElementById('fc-btn-confirm') as HTMLButtonElement | null;
  private elFinalCineOverlay = document.getElementById('final-cinematic-overlay');
  private elFcCineTitle = document.getElementById('fc-cine-title');
  private elFcCineSub = document.getElementById('fc-cine-sub');
  private elFcCineMeta = document.getElementById('fc-cine-meta');
  private elFcCineCode = document.getElementById('fc-cine-code');
  private elFcCineBanner = document.getElementById('fc-cine-banner');
  private elFcCineSpeaker = document.getElementById('fc-cine-speaker');
  private elFcCineDialogue = document.getElementById('fc-cine-dialogue');
  private elFcCineProgress = document.getElementById('fc-cine-progress');
  // Phase 6.7.13: Original In-Engine Cutscene Director & Overlay Refs
  private cinematicDirector!: CinematicDirector;
  private cinematicEnvFrame: CinematicEnvironmentFrame | null = null;
  private cineTintColor = new THREE.Color();
  private cineFogTintColor = new THREE.Color();
  private elCineOverlay = document.getElementById('cinematic-overlay');
  private elCineQuestTag = document.getElementById('cine-quest-tag');
  private elCineTitle = document.getElementById('cine-title');
  private elCineBanner = document.getElementById('cine-banner');
  private elCineSkipBtn = document.getElementById('cine-skip-btn') as HTMLButtonElement | null;
  private elCineSkipVote = document.getElementById('cine-skip-vote');
  private elCineSubPlate = document.getElementById('cine-subtitle-plate');
  private elCineDlgSpeaker = document.getElementById('cine-dlg-speaker');
  private elCineDlgText = document.getElementById('cine-dlg-text');
  private elCineDlgMeta = document.getElementById('cine-dlg-meta');
  private elCineProgressFill = document.getElementById('cine-progress-fill');
  private elCineCutVeil = document.getElementById('cine-cut-veil');
  private cineSavedJulianPos: { x: number; y: number; z: number; yaw: number } | null = null;
  private elGoGenesisBadge = document.getElementById('go-genesis-badge');
  private elGoHeaderStatus = document.getElementById('go-header-status');
  private elGoTitle = document.getElementById('go-title');
  private elLoreGenesisEntry = document.getElementById('lore-genesis-entry');
  private elLoreGenesisTitle = document.getElementById('lore-genesis-title');
  private elLoreGenesisBody = document.getElementById('lore-genesis-body');
  private elGenesisHud = document.getElementById('genesis-hud');
  private elGenesisHudTitle = document.getElementById('genesis-hud-title');
  private elGenesisHudStage = document.getElementById('genesis-hud-stage');
  private elGenesisHudObj = document.getElementById('genesis-hud-obj');
  private elGenesisHudHarv = document.getElementById('genesis-hud-harv');
  private elGenesisHudXr9 = document.getElementById('genesis-hud-xr9');
  private elGenesisDlgBox = document.getElementById('genesis-dialogue-box');
  private elGenesisDlgSpeaker = document.getElementById('genesis-dlg-speaker');
  private elGenesisDlgText = document.getElementById('genesis-dlg-text');
  private elGenesisDlgMeta = document.getElementById('genesis-dlg-meta');
  private genesisAlarmFogColor = new THREE.Color(0x280c0a);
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
  private reloadMagSeatPlayed = false;
  private inspectTimer = 0;
  private inspectDuration = 2.4;
  private inspectBlend = 0;
  private lastPhysicalAmmoReport: PhysicalAmmoSyncReport | null = null;
  private adsBlend = 0;
  private adsOverride = false;
  private recoilOffset = 0;
  private recoilPitch = 0;
  private recoilRoll = 0;
  private weaponDrawTimer = 0;
  private weaponDrawDuration = 0.20;
  private sprintAnimBlend = 0;
  private viewmodelLandDip = 0;
  private viewmodelAirOffset = 0;
  private actionCycleTimer = 0;
  private actionCycleDuration = 0.42;
  private slideBlowback = 0;
  private bobPhase = 0;
  private projectileLightPool: THREE.PointLight[] = [];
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
  // Smooth animated HUD points counter & pooled floating notifications (Addendum)
  private displayedPoints = 500;
  private pointsCounterAnimState: 'idle' | 'earning' | 'spending' = 'idle';
  private pointsCascadeSlot = 0;
  private lastPointsSpawnTime = -10;
  private pointsFeedPool: Array<{
    el: HTMLDivElement;
    active: boolean;
    age: number;
    duration: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    amount: number;
    category: PointFeedbackCategory;
  }> = [];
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
  private elQuestHintBtn = document.getElementById('hud-quest-hint-btn');
  private elQuestHintTier = document.getElementById('hud-quest-hint-tier');
  private elQuestHintText = document.getElementById('hud-quest-hint-text');
  private elBbFreqModal = document.getElementById('bb-freq-modal');
  private elBbFreqStatus = document.getElementById('bb-freq-status');
  private elBbFreqSubmitBtn = document.getElementById('bb-freq-submit-btn');
  private elBbFreqCloseBtn = document.getElementById('bb-freq-close-btn');
  private questHintTier: QuestHintTier = 0;
  private lastHintStageKey = '';
  private bbFreqModalOpen = false;
  private elEchoLog = document.getElementById('echo-terminal-log')!;
  private elEchoHead = document.getElementById('echo-terminal-head')!;
  private elEchoBody = document.getElementById('echo-terminal-body')!;
  private elEchoMeta = document.getElementById('echo-terminal-meta')!;
  private elSbEchoRow = document.getElementById('sb-echo-row')!;
  private elSbEchoStatus = document.getElementById('sb-echo-status')!;
  private elSbBlackboxRow = document.getElementById('sb-blackbox-row');
  private elSbBlackboxStatus = document.getElementById('sb-blackbox-status');
  private elSbBlackboxClueRow = document.getElementById('sb-blackbox-clue-row');
  private elGoBlackboxBadge = document.getElementById('go-blackbox-badge');
  private elLoreBlackboxEntry = document.getElementById('lore-blackbox-entry');
  private elLoreBlackboxBody = document.getElementById('lore-blackbox-body');
  private elRound = document.getElementById('hud-round')!;
  private elPoints = document.getElementById('hud-points')!;
  private elPointsFeed = document.getElementById('points-feed')!;
  private elHealthNum = document.getElementById('hud-health-num')!;
  private elHealthFill = document.getElementById('hud-health-fill')!;
  private elStimBar = document.getElementById('stim-bar')!;
  private perkBadgeEls = new Map<StimId, HTMLDivElement>();
  private shieldChipEl: HTMLDivElement | null = null;
  private deployableChipEl: HTMLDivElement | null = null;
  private lastInteractPromptHtml = '';
  private elStance = document.getElementById('hud-stance')!;
  private elWeaponName = document.getElementById('hud-weapon-name')!;
  private elAmmoMag = document.getElementById('hud-ammo-mag')!;
  private elAmmoReserve = document.getElementById('hud-ammo-reserve')!;
  private elFragLabel = document.getElementById('hud-frag-label')!;
  private elGrenades = document.getElementById('hud-grenades')!;
  private elSpecialLabel = document.getElementById('hud-special-label')!;
  private elSpecialCount = document.getElementById('hud-special-count')!;
  private elReloadStatus = document.getElementById('hud-reload-status')!;
  private elReloadBarWrap = document.getElementById('hud-reload-bar-wrap')!;
  private elReloadBarFill = document.getElementById('hud-reload-bar-fill')!;
  private elWeaponSlots = document.getElementById('hud-weapon-slots')!;
  private elDualBadge = document.getElementById('hud-dual-badge')!;
  private lastHudSlotsHtml = '';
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
  private elOptDialogueVol = document.getElementById('opt-dialogue-vol') as HTMLInputElement | null;
  private elValDialogueVol = document.getElementById('val-dialogue-vol');
  private elOptSubtitles = document.getElementById('opt-subtitles');
  private elOptMuteAudio = document.getElementById('opt-mute-audio')!;
  private elTabBtnControls = document.getElementById('tab-btn-controls')!;
  private elTabBtnAudio = document.getElementById('tab-btn-audio')!;
  private elTabBtnSubtitles = document.getElementById('tab-btn-subtitles');
  private elTabBtnGraphics = document.getElementById('tab-btn-graphics')!;
  private elTabBtnMobile = document.getElementById('tab-btn-mobile')!;
  private elPanelControls = document.getElementById('settings-panel-controls')!;
  private elPanelAudio = document.getElementById('settings-panel-audio')!;
  private elPanelSubtitles = document.getElementById('settings-panel-subtitles');
  private elPanelGraphics = document.getElementById('settings-panel-graphics')!;
  private elPanelMobile = document.getElementById('settings-panel-mobile')!;
  private elOptSubEnabled = document.getElementById('opt-sub-enabled');
  private elOptSubSize = document.getElementById('opt-sub-size') as HTMLSelectElement | null;
  private elOptSubSpeakers = document.getElementById('opt-sub-speakers');
  private elOptSubBg = document.getElementById('opt-sub-bg') as HTMLSelectElement | null;
  private elOptSubPos = document.getElementById('opt-sub-pos') as HTMLSelectElement | null;
  private elSubPreviewBox = document.getElementById('sub-preview-box');
  private elSubPreviewSpeaker = document.getElementById('sub-preview-speaker');
  private elTitlePresetLabel = document.getElementById('title-preset-label');
  private elQuestJournal = document.getElementById('quest-journal-overlay');
  private captionCtrl = new DialogueCaptionController();
  private worldStorytelling: WorldStorytellingManager | null = null;
  private questJournalTab: DossierCategoryId = 'protocols';
  private documentViewerOpen = false;
  private documentViewerOpenedFromJournal = false;
  private loadingCtrl = new LoadingScreenController();
  private questJournalOpen = false;
  private questJournalOpenedFromPause = false;
  private startInProgress = false;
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
  private mobileCtrl!: MobileControlsController;
  private lastMobileInteraction: MobileInteractionInfo = {
    visible: false,
    label: '',
    costText: '',
    holdMode: false,
    canTrigger: false,
    isRevive: false,
    revivePct: 0,
  };
  private settingsTab: 'controls' | 'graphics' | 'audio' | 'subtitles' | 'mobile' = 'graphics';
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

    // Pre-allocate 2 permanently-attached projectile lights (toggled via intensity = 0; zero shader recompiles)
    for (let i = 0; i < 2; i++) {
      const pl = new THREE.PointLight(0x38f2ff, 0, 11.5, 1.5);
      pl.position.set(0, -40, 0);
      this.scene.add(pl);
      this.projectileLightPool.push(pl);
    }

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
    this.worldStorytelling = new WorldStorytellingManager({
      scene: this.scene,
      sound: this.sound,
      captions: this.captionCtrl,
      onDiscoveryChanged: () => {
        if (this.questJournalOpen) this.refreshQuestJournalUi();
      },
      onDocumentOpenRequest: (doc) => {
        this.openDocumentViewer(doc, false);
      },
    });
    this.worldStorytelling.setGraphicsPreset(this.settings.graphics.preset);
    this.registerStorytellingDevTab();
    this.bindInputs();
    this.renderSettingsUI();
    this.refreshKeybindLabels();
    this.mobileCtrl = new MobileControlsController({
      getSettings: () => this.settings.mobile,
      saveSettings: () => savePlayerSettings(this.settings),
      getInvertY: () => this.settings.invertY,
      isPlaying: () => this.screen === 'playing' && !this.settingsOpen && !this.devPanelOpen,
      unlockAudio: () => this.sound.unlock(),
      rotateCamera: (deltaYaw, deltaPitch) => {
        if (this.screen !== 'playing' || this.settingsOpen || this.devPanelOpen) return;
        const euler = new THREE.Euler(0, 0, 0, 'YXZ').setFromQuaternion(this.camera.quaternion);
        euler.y += deltaYaw;
        euler.x = THREE.MathUtils.clamp(euler.x + deltaPitch, -Math.PI / 2, Math.PI / 2);
        this.camera.quaternion.setFromEuler(euler);
      },
      fireDualWieldHand: (hand) => {
        if (this.screen !== 'playing' || this.settingsOpen || this.devPanelOpen) return;
        this.fireDualWieldHand(hand);
      },
      triggerReload: () => this.tryStartReload(),
      triggerJump: () => this.handleActionPress(this.settings.keybinds.jump),
      triggerCrouch: () => this.handleActionPress(this.settings.keybinds.crouch),
      triggerProne: () => this.handleActionPress(this.settings.keybinds.prone),
      triggerMelee: () => this.tryMeleeAttack(),
      triggerInteractTap: () => {
        if (this.screen !== 'playing' || this.settingsOpen || this.devPanelOpen) return;
        this.interactPressedThisFrame = true;
      },
      switchWeaponSlot: (slot) => {
        if (this.screen !== 'playing' || this.lastStandActive || this.downed) return;
        if (slot >= 0 && slot < this.loadout.length) {
          this.switchWeapon(slot);
        }
      },
      startCookFrag: () => this.startCookFrag('MobileFrag'),
      releaseCookedFrag: () => {
        if (this.cookingFrag) this.releaseCookedFrag();
      },
      triggerSpecialGrenade: () => this.tryThrowSpecialGrenade(),
      triggerProtoSpecial: () => this.triggerPrototypeSpecialAttack(),
      triggerDeployBuildable: () => {
        if (this.downed || this.devFlightMode || this.devNoclipMode || !this.buildableMgr) return;
        if (this.tryDeployBuildableInFront()) {
          const rName = this.buildableMgr.activeDeployable
            ? BUILDABLE_RECIPES[this.buildableMgr.activeDeployable].name.toUpperCase()
            : 'BUILDABLE DEFENSE EQUIPMENT';
          this.showToast(`DEPLOYED ${rName}!`);
        } else {
          this.showToast('CANNOT DEPLOY (CRAFT AT WORKBENCH OR CLEAR SPACE)');
        }
      },
      triggerInspect: () => this.tryStartInspectWeapon(),
      triggerPause: () => this.pauseGame(),
      toggleScoreboard: () => {
        if (this.screen !== 'playing') return;
        this.scoreboardVisible = !this.scoreboardVisible;
        this.elScoreboard.classList.toggle('visible', this.scoreboardVisible);
        if (this.scoreboardVisible) this.updateScoreboardUI();
      },
      toggleDevPanel: () => {
        if (this.devModeActive) this.toggleDeveloperPanel();
      },
      onMobileActiveChanged: (active) => {
        if (active && this.controls.isLocked) {
          this.controls.unlock();
        }
        if (active) {
          this.elPointerHint.classList.remove('visible');
        }
      },
    });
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
    this.mobileCtrl?.refreshActivation();
    this.mobileCtrl?.applyLayout();
    loadBlackboxLoreUnlockedAsync()
      .then((unlocked) => {
        if (unlocked) {
          this.blackboxLorePersisted = true;
          this.blackboxState.loreUnlocked = true;
          this.syncBlackboxVisuals();
        }
      })
      .catch(() => {});
    this.applySettings();

    const fpLoader = new GLTFLoader();
    const [facility] = await Promise.all([
      buildFacilityMap(this.scene),
      this.fpArmsCtrl.loadModels(fpLoader),
    ]);
    this.facility = facility;
    this.fpArmsCtrl.applyGraphicsSettings(this.settings.graphics);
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
    this.harvesterMgr = new BioKineticHarvesterManager(this.scene, this.facility.harvesters, {
      onActivate: (h) => {
        this.sound.playHarvesterActivate();
        this.showToast(`${h.code} ACTIVATED — ELIMINATE ${h.lockedRequiredKills} HOSTILES IN RANGE`);
      },
      onAbsorb: (_h, _pos, ratio) => {
        this.sound.playHarvesterAbsorb(ratio);
      },
      onNearComplete: (h) => {
        this.sound.playHarvesterNearComplete();
        this.showToast(`${h.code} (${h.zoneLabel}) APPROACHING FULL CHARGE`);
      },
      onComplete: (h, allCompleted) => {
        this.sound.playHarvesterComplete();
        this.showToast(
          allCompleted
            ? `${h.code} CHARGED — ALL 3 BIO-KINETIC HARVESTERS LOCKED`
            : `${h.code} (${h.zoneLabel}) FULLY CHARGED & LOCKED`
        );
      },
    });
    this.harvesterMgr.setGraphicsPreset(this.settings.graphics.preset);
    this.xr9QuestMgr = new Xr9UpgradeQuestManager(this.xr9WorkbenchMgr, this.harvesterMgr);
    this.genesisMgr = new ProtocolGenesisManager(this.harvesterMgr, this.xr9WorkbenchMgr, this.xr9QuestMgr, {
      onDialogueStart: (beat: GenesisDialogueBeat) => {
        this.renderGenesisDialogue(beat);
        if (this.facility?.vance) {
          if (beat.speaker === 'VANCE') {
            this.facility.vance.setDialogueState(true, beat.vanceMood ?? 'pragmatic');
            this.facility.vance.triggerDialogueGesture(beat.vanceMood ?? 'pragmatic');
          } else if (beat.vanceMood) {
            this.facility.vance.setDialogueState(false, beat.vanceMood);
          }
        }
        if (this.facility?.julian) {
          if (beat.speaker === 'JULIAN') {
            this.facility.julian.setDialogueState(true, beat.julianMood ?? 'analytical');
            this.facility.julian.triggerDialogueGesture(beat.julianMood ?? 'analytical');
          } else if (beat.julianMood) {
            this.facility.julian.setDialogueState(false, beat.julianMood);
          }
        }
      },
      onDialogueEnd: () => {
        this.renderGenesisDialogue(null);
        this.facility?.vance?.setDialogueState(false, 'serious');
        this.facility?.julian?.setDialogueState(false, 'composed');
      },
      onAudioCue: (cue) => {
        this.sound.playGenesisCue(cue);
      },
      onStageChanged: (nextStage, prevStage) => {
        this.devController?.log('info', 'GENESIS', `Stage transition ${prevStage} -> ${nextStage}.`);
        if (nextStage === 1) {
          this.spawnImpactSparks(
            new THREE.Vector3(GENESIS_TERMINAL_POS.x, GENESIS_TERMINAL_POS.y + 1.2, GENESIS_TERMINAL_POS.z),
            0x6ce8ff,
            18
          );
          this.showToast('PROTOCOL: GENESIS ACTIVATED — SUB-LEVEL ZERO INTERCOMS UNSEALED');
        } else if (nextStage === 3) {
          this.showToast('HARVESTERS & XR-9 READY — RETURN TO SUB-LEVEL ZERO TERMINAL');
        } else if (nextStage === 4) {
          this.spawnImpactSparks(
            new THREE.Vector3(GENESIS_TERMINAL_POS.x, GENESIS_TERMINAL_POS.y + 1.2, GENESIS_TERMINAL_POS.z),
            0xff5238,
            24
          );
          this.spawnImpactSparks(new THREE.Vector3(29.1, -6.5, -70.6), 0xff8c24, 24);
          this.showToast('WARNING: FACILITY ENERGY DIVERTED TO CELL A — CONTAINMENT ALARM!');
        } else if (nextStage === 5) {
          this.showToast('PREPARATION WINDOW OPEN — STAGE AT CENTRAL TESTING CHAMBER WHEN READY');
        } else if (nextStage === 6) {
          this.showToast('VANCE ENCOUNTER STAGED — CENTRAL TESTING CHAMBER READY');
        }
        this.updateHUD();
      },
      onBaseXr9AccessGranted: () => {
        this.xr9WorkbenchMgr.setComponentsReady('local', true);
      },
    });
    this.elXr9PathClose?.addEventListener('click', () => this.closeXr9PathModal());
    this.elXr9PathRecharge?.addEventListener('click', () => {
      this.tryRechargeLocalBaseXr9FromModal();
    });
    this.zombieMgr.onEnemyDefeated = (z) => {
      if (this.harvesterMgr) {
        const spawnSource =
          z.spawnSource ??
          (z.questTag ? 'quest' : z.type === 'ember_hound' ? (this.isSpecialRound ? 'special_round' : 'round') : 'round');
        const hRes = this.harvesterMgr.recordAuthoritativeEnemyDefeat({
          enemyId: z.id,
          enemyType: z.type,
          spawnSource,
          x: z.root.position.x,
          y: z.root.position.y,
          z: z.root.position.z,
          currentRound: this.round,
          isSpecialRound: this.isSpecialRound,
          killerPlayerId: 'local',
        });
        if (hRes.justCompleted) {
          const completedCount = this.harvesterMgr.getCompletedCount();
          this.genesisMgr?.notifyHarvesterCompleted(completedCount);
          this.facility?.subLevelZero?.environmentalReactions.setHarvesterEscalation(completedCount);
        }
      }
      if (this.xr9QuestMgr) {
        const qRes = this.xr9QuestMgr.recordEnemyDefeatForQuests(z.id, z.type, 'local');
        for (const cred of qRes.creditedPlayers) {
          if (cred.playerId !== 'local') continue;
          const pDef = XR9_QUEST_PATHS[cred.variant];
          if (cred.stepCompleted) {
            const nextStep = pDef.steps[3];
            this.sound.playQuestStep();
            this.showToast(`${pDef.shortName} STEP 3/5 COMPLETE — NEXT: ${nextStep.title.toUpperCase()} (${nextStep.locationLabel})`);
            this.devController?.log('info', 'XR-9 QUEST', `${pDef.shortName} Step 3 combat objective completed.`);
          } else {
            this.sound.playEchoClue();
            this.showToast(`${pDef.shortName} SURGE PROGRESS: ${cred.progress}/${cred.target}`);
          }
          this.updateHUD();
        }
      }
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
    this.clearanceAuditVis = new ClearanceAuditVisualizer(this.scene);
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
        if (doorId === SANCTUM_DOOR_ID) {
          this.openDoors.add(SANCTUM_DOOR_ID);
          this.facility.subLevelZero?.setSanctumUnlocked(true);
          this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
          return;
        }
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
      onQuestBossDefeated: (questProgressId, bossId) => {
        if (bossId === VANCE_OVERLOADED_BOSS_ID || questProgressId === 'vance_overloaded_defeated') {
          this.overloadedCtrl?.beginDefeatSequence();
        } else if (bossId === THORNE_ASCENDANT_BOSS_ID || questProgressId === 'thorne_ascendant_defeated') {
          this.ascendantCtrl?.beginDefeatSequence();
        }
      },
    });
    this.overloadedCtrl = new VanceOverloadedController(
      this.bossMgr,
      () => this.facility?.vance ?? null,
      () => this.facility?.subLevelZero ?? null,
      {
        onDialogueBeat: (beat) => {
          this.renderGenesisDialogue(beat);
          if (this.facility?.julian && beat.speaker === 'JULIAN') {
            this.facility.julian.setDialogueState(true, beat.julianMood ?? 'urgent');
            this.facility.julian.triggerDialogueGesture(beat.julianMood ?? 'urgent');
          }
          if (beat.audioCue) {
            this.sound.playGenesisCue(beat.audioCue);
          }
        },
        onDialogueClear: () => {
          this.renderGenesisDialogue(null);
          this.facility?.julian?.setDialogueState(false, 'composed');
        },
        onAudioCue: (cue) => {
          this.sound.playOverloadedCue(cue);
        },
        onTransformationStarted: () => {
          this.startInEngineCinematic('genesis_vance_cell_breach_transform');
        },
        onPhaseShift: (_idx, phaseName) => {
          this.sound.playBossPhaseStinger('vance');
          this.showToast(`VANCE — ${phaseName}`);
        },
        onSanctumUnlocked: () => {
          this.openDoors.add(SANCTUM_DOOR_ID);
          this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
          this.genesisMgr?.markOverloadedDefeated();
          this.devController?.log('info', 'OVERLOADED', 'Vance stabilized — launching Vance-to-Thorne Sanctum Reveal cinematic.');
          const played = this.startInEngineCinematic('genesis_vance_aftermath_to_sanctum');
          if (!played) {
            this.facility?.subLevelZero?.setSanctumUnlocked(true);
            this.showToast('OBSERVATION SANCTUM UNLOCKED — PROCEED TO RESEARCH OPERATIONS BULKHEAD');
          }
          this.updateHUD();
        },
        onEncounterStageChanged: (next, prev) => {
          this.devController?.log('info', 'OVERLOADED', `Encounter stage ${prev} -> ${next}.`);
          if (next === 'active') {
            this.genesisMgr?.markOverloadedStarted();
          }
          this.updateHUD();
        },
        onToast: (msg) => this.showToast(msg),
      }
    );
    // Phase 6.7.15: Approved Jian Loca full-body operator model for in-engine cinematics (strictly hidden during 1P play)
    this.jianCinematicCtrl = new DefaultOperatorController(new THREE.Vector3(0, 0, 0), 0);
    this.jianCinematicCtrl.group.visible = false;
    this.scene.add(this.jianCinematicCtrl.group);
    this.jianCinematicCtrl.loadModels(new GLTFLoader()).catch(() => {});

    // Phase 6.7.8 / 6.7.15: Approved normal Dr. Aris Thorne physically occupying Observation Sanctum
    this.normalThorneCtrl = new ThorneCharacterController(
      new THREE.Vector3(ASCENDANT_SPAWN_POS.x, ASCENDANT_SPAWN_POS.y, ASCENDANT_SPAWN_POS.z),
      -Math.PI / 2
    );
    this.normalThorneCtrl.group.visible = true;
    this.scene.add(this.normalThorneCtrl.group);
    this.normalThorneCtrl.loadModels(new GLTFLoader()).catch(() => {});
    this.ascendantModelCtrl = new ThorneAscendantModelController(this.scene);
    this.ascendantCtrl = new ThorneAscendantController(
      this.bossMgr,
      () => this.normalThorneCtrl,
      () => this.ascendantModelCtrl,
      () => this.facility?.subLevelZero ?? null,
      {
        onDialogueBeat: (beat) => {
          this.renderGenesisDialogue(beat);
          if (this.facility?.julian && beat.speaker === 'JULIAN') {
            this.facility.julian.setDialogueState(true, beat.julianMood ?? 'urgent');
            this.facility.julian.triggerDialogueGesture(beat.julianMood ?? 'urgent');
          }
          if (beat.audioCue) {
            this.sound.playGenesisCue(beat.audioCue);
          }
        },
        onDialogueClear: () => {
          this.renderGenesisDialogue(null);
          this.facility?.julian?.setDialogueState(false, 'composed');
        },
        onAudioCue: (cue) => {
          this.sound.playAscendantCue(cue);
        },
        onEncounterStageChanged: (next, prev) => {
          this.devController?.log('info', 'ASCENDANT', `Encounter stage ${prev} -> ${next}.`);
          if (next === 'active') {
            this.genesisMgr?.markAscendantStarted();
          }
          this.updateHUD();
        },
        onTransformationStarted: () => {
          this.startInEngineCinematic('genesis_thorne_x12_transform');
        },
        onFinalPurgeTriggered: () => {
          this.startInEngineCinematic('genesis_ascendant_purge_reveal');
        },
        onAscendantDefeated: () => {
          this.genesisMgr?.markAscendantDefeated();
          this.syncFinalChoicePrerequisites();
          this.showToast('DR. ARIS THORNE NEUTRALIZED — SANCTUM OVERRIDE READY FOR FINAL CHOICE');
          this.devController?.log('info', 'ASCENDANT', 'Dr. Aris Thorne defeated — Main Easter Egg completion-ready state persisted.');
          this.updateHUD();
        },
        onToast: (msg) => this.showToast(msg),
      }
    );
    // Phase 6.7.9: THE FINAL CHOICE (COMPLETE THE STORY vs. CONTINUE SURVIVAL)
    this.finalChoiceCtrl = new FinalChoiceController({
      onPhaseChanged: (next, prev) => {
        this.devController?.log('info', 'FINAL CHOICE', `Phase ${prev} -> ${next}`);
        this.syncFinalChoiceDom();
        this.updateHUD();
      },
      onAudioCue: (cue) => {
        this.sound.playFinalChoiceCue(cue);
      },
      onDialogueBeat: (beat) => {
        this.renderGenesisDialogue(beat);
        if (this.facility?.julian && beat.speaker === 'JULIAN') {
          this.facility.julian.setDialogueState(true, beat.julianMood ?? 'determined');
          this.facility.julian.triggerDialogueGesture(beat.julianMood ?? 'determined');
        }
        if (beat.audioCue) {
          this.sound.playGenesisCue(beat.audioCue);
        }
      },
      onOutcomeCommitted: (outcome) => {
        this.handleFinalChoiceOutcomeCommitted(outcome);
      },
      onCinematicBeatChanged: (beat, index, total) => {
        // When in-engine 3D ending cinematic is active, keep the opaque card hidden so the live 3D scene renders cleanly
        if (!this.cinematicDirector?.isActive()) {
          this.renderFinalChoiceCinematic(beat, index, total);
        }
      },
      onCinematicFinished: (outcome) => {
        if (!this.cinematicDirector?.isActive()) {
          this.handleFinalChoiceCinematicFinished(outcome);
        }
      },
      onToast: (msg) => this.showToast(msg),
    });
    this.initCinematicDirector();
    this.bindFinalChoiceUiEvents();
    this.refreshGenesisLoreUi();
    loadGenesisCompletionRecordAsync()
      .then((rec) => {
        this.finalChoiceCtrl.setCompletionRecord(rec);
        this.refreshGenesisLoreUi();
      })
      .catch(() => {});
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
    this.sound.setDialogueVolume(this.settings.dialogueVolume);
    this.sound.setMuted(this.settings.muted);
    this.settings.subtitlesEnabled = this.settings.subtitles.enabled;
    this.captionCtrl.applySettings(this.settings.subtitles);
    if (!this.settings.subtitlesEnabled) {
      this.elGenesisDlgBox?.classList.remove('visible');
      this.elCineSubPlate?.classList.add('hidden');
    }
    if (window.game) {
      window.game.state.audio = this.sound.getAudioState();
    }
  }

  private applyGraphicsSettings(): void {
    const g = this.settings.graphics;
    if (this.elTitlePresetLabel) {
      this.elTitlePresetLabel.textContent = getPresetLabel(g.preset);
    }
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
    this.facility?.vance?.applyGraphicsSettings(g);
    this.facility?.julian?.applyGraphicsSettings(g);
    this.normalThorneCtrl?.applyGraphicsSettings(g);
    this.ascendantModelCtrl?.applyGraphicsSettings(g);
    this.jianCinematicCtrl?.applyGraphicsSettings(g);
    this.fpArmsCtrl.applyGraphicsSettings(g);
    this.worldStorytelling?.setGraphicsPreset(g.preset);
    this.harvesterMgr?.setGraphicsPreset(g.preset);
    this.cinematicDirector?.setGraphicsPreset(g.preset);
    this.elFpsHud.classList.toggle('visible', g.showFpsCounter);
    this.fpsHudUpdateTimer = 1;
    if (g.showFpsCounter) {
      this.elFpsHudText.textContent = `${Math.round(this.fpsEma)} FPS • ${this.frameMsEma.toFixed(1)}ms • ${getPresetLabel(g.preset)}`;
    }
    if (window.game?.state) {
      window.game.state.graphicsPreset = g.preset;
    }
    const activeW = this.loadout[this.activeSlot];
    if (activeW && isXr9Weapon(activeW.id) && !(this.downed && this.lastStandActive)) {
      this.rebuildViewmodel();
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
      this.playerY - 0.3,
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
    const mobileActive = this.mobileCtrl?.isActive() ?? false;
    const movingForward =
      this.isActionHeld('moveForward') ||
      this.activeInputs.has('ArrowUp') ||
      (mobileActive && this.mobileCtrl.moveY > 0.25);
    const isAds =
      this.adsOverride ||
      this.isActionHeld('ads') ||
      (mobileActive && this.mobileCtrl.isAdsRequested());
    const wantSprintInput =
      this.isActionHeld('sprint') || (mobileActive && this.mobileCtrl.isSprinting());
    return wantSprintInput && movingForward && !isAds && !this.reloading && !this.cookingFrag;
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

  private setSettingsTab(tab: 'controls' | 'graphics' | 'audio' | 'subtitles' | 'mobile'): void {
    this.settingsTab = tab;
    this.elSettings.dataset.activeTab = tab;
    this.elTabBtnControls.classList.toggle('active', tab === 'controls');
    this.elTabBtnAudio.classList.toggle('active', tab === 'audio');
    this.elTabBtnSubtitles?.classList.toggle('active', tab === 'subtitles');
    this.elTabBtnGraphics.classList.toggle('active', tab === 'graphics');
    this.elTabBtnMobile.classList.toggle('active', tab === 'mobile');
    this.elPanelControls.classList.toggle('active', tab === 'controls');
    this.elPanelAudio.classList.toggle('active', tab === 'audio');
    this.elPanelSubtitles?.classList.toggle('active', tab === 'subtitles');
    this.elPanelGraphics.classList.toggle('active', tab === 'graphics');
    this.elPanelMobile.classList.toggle('active', tab === 'mobile');
    const scrollEl = this.elSettings.querySelector<HTMLElement>('.settings-scroll');
    if (scrollEl) scrollEl.scrollTop = 0;
  }

  private openSettings(
    returnTo: 'title' | 'paused',
    initialTab: 'controls' | 'graphics' | 'audio' | 'subtitles' | 'mobile' = 'graphics'
  ): void {
    if (this.startInProgress) return;
    this.settingsOpen = true;
    this.settingsReturnScreen = returnTo;
    this.rebindingAction = null;
    this.mobileCtrl?.clearAllInputs();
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

  private renderSubtitleSettingsUI(): void {
    const sub = this.settings.subtitles;
    if (this.elOptSubEnabled) {
      this.elOptSubEnabled.textContent = sub.enabled ? 'ON' : 'OFF';
      this.elOptSubEnabled.classList.toggle('listening', sub.enabled);
    }
    if (this.elOptSubSize) this.elOptSubSize.value = sub.size;
    if (this.elOptSubSpeakers) {
      this.elOptSubSpeakers.textContent = sub.showSpeakerNames ? 'ON' : 'OFF';
      this.elOptSubSpeakers.classList.toggle('listening', sub.showSpeakerNames);
    }
    if (this.elOptSubBg) this.elOptSubBg.value = sub.background;
    if (this.elOptSubPos) this.elOptSubPos.value = sub.position;
    if (this.elSubPreviewBox) {
      this.elSubPreviewBox.dataset.size = sub.size;
      this.elSubPreviewBox.dataset.bg = sub.background;
      this.elSubPreviewBox.style.opacity = sub.enabled ? '1' : '0.35';
    }
    if (this.elSubPreviewSpeaker) {
      this.elSubPreviewSpeaker.style.display = sub.showSpeakerNames ? 'inline' : 'none';
    }
  }

  private refreshQuestJournalUi(): void {
    if (!this.questJournalOpen || !this.elQuestJournal) return;
    const snap = this.worldStorytelling?.getSnapshot();
    renderQuestJournalDom(
      {
        powerOn: this.powerOn,
        echoStarted: this.echoStarted,
        echoCompleted: this.echoCompleted,
        echoCluesFound: this.echoCluesFound.size,
        echoCluesTotal: this.facility?.projectEcho?.clues?.length ?? 3,
        blackbox: this.blackboxState,
        genesis: this.genesisMgr ? this.genesisMgr.getSnapshot(this.getGenesisExternalState()) : null,
        vanceDefeated: this.overloadedCtrl?.isDefeatedPermanently() ?? false,
        thorneDefeated: this.ascendantCtrl?.isDefeatedPermanently() ?? false,
        hintBundle: this.getActiveQuestHintBundle(),
        hintTier: this.questHintTier,
        hudTrackerVisible: this.questTrackerVisible,
        activeTab: this.questJournalTab,
        discoveredAudioLogIds: new Set(snap?.discoveredAudioLogIds ?? []),
        discoveredDocumentIds: new Set(snap?.discoveredDocumentIds ?? []),
        activeAudioLogId: snap?.activeAudioLogId ?? null,
      },
      {
        onSelectTier: (tier) => {
          this.setQuestHintTier(tier);
          this.refreshQuestJournalUi();
        },
        onSelectTab: (tab) => {
          this.questJournalTab = tab;
          this.refreshQuestJournalUi();
        },
        onPlayOrStopAudioLog: (logId) => {
          this.sound.unlock();
          this.worldStorytelling?.interactWithAudioLog(logId);
          this.refreshQuestJournalUi();
        },
        onOpenDocument: (docId) => {
          const doc = FACILITY_DOCUMENT_DEFS.find((d) => d.id === docId);
          if (doc) {
            this.openDocumentViewer(doc, true);
          }
        },
      }
    );
  }

  private openDocumentViewer(doc: FacilityDocumentDef, fromJournal = false): void {
    this.documentViewerOpen = true;
    this.documentViewerOpenedFromJournal = fromJournal;
    this.activeInputs.clear();
    this.mobileCtrl?.clearAllInputs();
    if (this.controls.isLocked) {
      this.controls.unlock();
    }
    renderDocumentViewerDom(doc);
  }

  private closeDocumentViewer(): void {
    if (!this.documentViewerOpen) return;
    this.documentViewerOpen = false;
    this.worldStorytelling?.closeDocumentViewer();
    renderDocumentViewerDom(null);
    if (!this.documentViewerOpenedFromJournal && !this.questJournalOpen && this.screen === 'playing' && !this.mobileCtrl?.isActive()) {
      this.safeLockPointer();
    }
    this.documentViewerOpenedFromJournal = false;
  }

  private registerStorytellingDevTab(): void {
    this.devController.registerCustomTab({
      id: 'world_lore',
      label: 'WORLD / LORE',
      render: (container) => {
        const ws = this.worldStorytelling;
        if (!ws) return;
        const snap = ws.getSnapshot();
        const curZone = this.facility.getZoneAt(this.playerX, this.playerZ);
        const ambProfile = this.sound.getDepartmentAmbientProfile(curZone);

        const wrap = document.createElement('div');
        wrap.style.cssText = 'display:flex;flex-direction:column;gap:12px;';

        // Section 1: Summary & Quick Actions
        const s1 = document.createElement('div');
        s1.className = 'dev-section';
        s1.innerHTML = `<div class="dev-section-title">PHASE 6.7.18 // WORLD IMMERSION & STORYTELLING</div>
          <div style="font-size:11.5px;color:#b8c8d4;margin-bottom:8px;">
            Audio Logs: <b>${snap.discoveredAudioLogIds.length}/${snap.totalAudioLogs}</b> |
            Documents: <b>${snap.discoveredDocumentIds.length}/${snap.totalDocuments}</b> |
            Active Tape: <b>${snap.activeAudioLogId ?? 'NONE'}</b><br/>
            Department Ambience: <b>${ambProfile.label}</b> (${ambProfile.description})<br/>
            Next Reactivity Event: <b>${snap.nextEventCooldownSec}s</b> | History: <b>${snap.eventHistoryCount}</b>
            ${snap.lastEvent ? ` | Last: <b>${snap.lastEvent.kind}</b> (${snap.lastEvent.zone})` : ''}
          </div>`;

        const quickRow = document.createElement('div');
        quickRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        const mkBtn = (label: string, onClick: () => void, accent = false) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `dev-btn sm${accent ? ' accent' : ''}`;
          b.textContent = label;
          b.onclick = onClick;
          return b;
        };
        quickRow.appendChild(
          mkBtn('UNLOCK ALL LORE', () => {
            ws.unlockAllDiscoveriesDev();
            this.devController.onPanelOpened();
          }, true)
        );
        quickRow.appendChild(
          mkBtn('STOP ACTIVE TAPE', () => {
            ws.stopActiveAudioLog(true);
            this.devController.onPanelOpened();
          })
        );
        quickRow.appendChild(
          mkBtn(snap.autoEventsEnabled ? 'AUTO EVENTS: ON' : 'AUTO EVENTS: OFF', () => {
            ws.setAutoEventsEnabled(!snap.autoEventsEnabled);
            this.devController.onPanelOpened();
          })
        );
        quickRow.appendChild(
          mkBtn('OPEN DOSSIER [J]', () => {
            this.toggleDeveloperPanel(false);
            this.openQuestJournal(false);
          })
        );
        s1.appendChild(quickRow);
        wrap.appendChild(s1);

        // Section 2: Environmental Events Trigger
        const sEv = document.createElement('div');
        sEv.className = 'dev-section';
        sEv.innerHTML = '<div class="dev-section-title">ENVIRONMENTAL REACTIVITY EVENTS (TEST TRIGGERS)</div>';
        const evRow = document.createElement('div');
        evRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
        const evKinds: EnvironmentalEventKind[] = [
          'distant_machinery',
          'fluorescent_flicker',
          'emergency_indicator',
          'pa_radio_fragment',
          'display_state_shift',
          'sealed_bulkhead_knock',
        ];
        for (const k of evKinds) {
          evRow.appendChild(
            mkBtn(k.replace(/_/g, ' ').toUpperCase(), () => {
              this.sound.unlock();
              const rec = ws.triggerEnvironmentalEvent(k, curZone, this.round, true);
              this.showToast(`ENV EVENT: ${rec.kind.toUpperCase()}`);
              this.devController.onPanelOpened();
            })
          );
        }
        sEv.appendChild(evRow);
        wrap.appendChild(sEv);

        // Section 3: Audio Logs (Teleport + Play)
        const sLogs = document.createElement('div');
        sLogs.className = 'dev-section';
        sLogs.innerHTML = '<div class="dev-section-title">OPTIONAL AUDIO LOGS (10 STATIONS)</div>';
        for (const log of AUDIO_LOG_DEFS) {
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,0.06);font-size:11px;';
          const disc = ws.isAudioLogDiscovered(log.id);
          row.innerHTML = `<span><b>${log.code}</b> — ${log.speakerName} (${log.sectorLabel}) ${disc ? '<span style="color:#6ce89e;">[FOUND]</span>' : ''}</span>`;
          const btns = document.createElement('div');
          btns.style.cssText = 'display:flex;gap:4px;';
          btns.appendChild(
            mkBtn('TP', () => {
              this.teleportToCoords(log.teleportPos.x, log.teleportPos.z, log.teleportPos.yaw);
              this.toggleDeveloperPanel(false);
            })
          );
          btns.appendChild(
            mkBtn(snap.activeAudioLogId === log.id ? 'STOP' : 'PLAY', () => {
              this.sound.unlock();
              ws.interactWithAudioLog(log.id);
              this.devController.onPanelOpened();
            })
          );
          row.appendChild(btns);
          sLogs.appendChild(row);
        }
        wrap.appendChild(sLogs);

        // Section 4: Classified Documents (Teleport + Open)
        const sDocs = document.createElement('div');
        sDocs.className = 'dev-section';
        sDocs.innerHTML = '<div class="dev-section-title">CLASSIFIED DOCUMENTS (14 PHYSICAL RECORDS)</div>';
        for (const doc of FACILITY_DOCUMENT_DEFS) {
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:6px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,0.06);font-size:11px;';
          const disc = ws.isDocumentDiscovered(doc.id);
          row.innerHTML = `<span><b>${doc.code}</b> — ${doc.title} (${doc.sectorLabel}) ${disc ? '<span style="color:#72d2e6;">[FOUND]</span>' : ''}</span>`;
          const btns = document.createElement('div');
          btns.style.cssText = 'display:flex;gap:4px;';
          btns.appendChild(
            mkBtn('TP', () => {
              this.teleportToCoords(doc.teleportPos.x, doc.teleportPos.z, doc.teleportPos.yaw);
              this.toggleDeveloperPanel(false);
            })
          );
          btns.appendChild(
            mkBtn('READ', () => {
              this.toggleDeveloperPanel(false);
              ws.interactWithDocument(doc.id);
            })
          );
          row.appendChild(btns);
          sDocs.appendChild(row);
        }
        wrap.appendChild(sDocs);

        container.appendChild(wrap);
      },
    });
  }

  private openQuestJournal(fromPause = false): void {
    if (this.screen !== 'playing' && this.screen !== 'paused') return;
    this.questJournalOpen = true;
    this.questJournalOpenedFromPause = fromPause;
    this.activeInputs.clear();
    this.mobileCtrl?.clearAllInputs();
    if (fromPause) {
      this.elPause.classList.remove('visible');
    } else if (this.controls.isLocked) {
      this.controls.unlock();
    }
    this.elQuestJournal?.classList.add('visible');
    this.refreshQuestJournalUi();
  }

  private closeQuestJournal(): void {
    if (!this.questJournalOpen) return;
    this.questJournalOpen = false;
    this.elQuestJournal?.classList.remove('visible');
    if (this.questJournalOpenedFromPause && this.screen === 'paused') {
      this.elPause.classList.add('visible');
    } else if (this.screen === 'playing' && !this.mobileCtrl?.isActive()) {
      this.safeLockPointer();
    }
    this.questJournalOpenedFromPause = false;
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
    if (this.elOptDialogueVol) this.elOptDialogueVol.value = this.settings.dialogueVolume.toFixed(2);
    if (this.elValDialogueVol) this.elValDialogueVol.textContent = `${Math.round(this.settings.dialogueVolume * 100)}%`;
    if (this.elOptSubtitles) {
      this.elOptSubtitles.textContent = this.settings.subtitles.enabled ? 'ON' : 'OFF';
      this.elOptSubtitles.classList.toggle('listening', this.settings.subtitles.enabled);
    }
    this.renderSubtitleSettingsUI();
    this.elOptMuteAudio.textContent = this.settings.muted ? 'MUTED' : 'OFF';
    this.elOptMuteAudio.classList.toggle('listening', this.settings.muted);

    // Graphics controls sync
    const g = this.settings.graphics;
    if (this.elTitlePresetLabel) {
      this.elTitlePresetLabel.textContent = getPresetLabel(g.preset);
    }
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

    this.renderMobileSettingsUI();
  }

  private renderMobileSettingsUI(): void {
    const m = this.settings.mobile;
    const env = this.mobileCtrl ? this.mobileCtrl.getEnvironment() : null;
    const statusEl = document.getElementById('mob-env-status');
    if (statusEl && env) {
      const modeLabel = this.mobileCtrl.isActive() ? 'ACTIVE' : 'INACTIVE';
      statusEl.textContent = `Detected: ${env.platformLabel} • Touch HUD: ${modeLabel} (Browser-Based Support)`;
    }
    const modeSel = document.getElementById('opt-mob-mode') as HTMLSelectElement | null;
    if (modeSel) modeSel.value = m.inputMode;
    const presetSel = document.getElementById('opt-mob-preset') as HTMLSelectElement | null;
    if (presetSel) presetSel.value = m.layoutPreset;

    const camSens = document.getElementById('opt-mob-cam-sens') as HTMLInputElement | null;
    const camVal = document.getElementById('val-mob-cam-sens');
    if (camSens) camSens.value = m.cameraSensitivity.toFixed(2);
    if (camVal) camVal.textContent = m.cameraSensitivity.toFixed(2);

    const adsSens = document.getElementById('opt-mob-ads-sens') as HTMLInputElement | null;
    const adsVal = document.getElementById('val-mob-ads-sens');
    if (adsSens) adsSens.value = m.adsSensitivity.toFixed(2);
    if (adsVal) adsVal.textContent = m.adsSensitivity.toFixed(2);

    const accel = document.getElementById('opt-mob-accel') as HTMLInputElement | null;
    const accelVal = document.getElementById('val-mob-accel');
    if (accel) accel.value = m.aimAcceleration.toFixed(2);
    if (accelVal) accelVal.textContent = `${Math.round(m.aimAcceleration * 100)}%`;

    const gyroBtn = document.getElementById('opt-mob-gyro');
    if (gyroBtn) {
      gyroBtn.textContent = m.gyroscopeEnabled ? 'ON' : 'OFF';
      gyroBtn.classList.toggle('listening', m.gyroscopeEnabled);
    }

    const joySz = document.getElementById('opt-mob-joy-size') as HTMLInputElement | null;
    const joySzVal = document.getElementById('val-mob-joy-size');
    if (joySz) joySz.value = m.joystickSize.toFixed(2);
    if (joySzVal) joySzVal.textContent = `${Math.round(m.joystickSize * 100)}%`;

    const joyOp = document.getElementById('opt-mob-joy-op') as HTMLInputElement | null;
    const joyOpVal = document.getElementById('val-mob-joy-op');
    if (joyOp) joyOp.value = m.joystickOpacity.toFixed(2);
    if (joyOpVal) joyOpVal.textContent = `${Math.round(m.joystickOpacity * 100)}%`;

    const btnSz = document.getElementById('opt-mob-btn-size') as HTMLInputElement | null;
    const btnSzVal = document.getElementById('val-mob-btn-size');
    if (btnSz) btnSz.value = m.buttonSize.toFixed(2);
    if (btnSzVal) btnSzVal.textContent = `${Math.round(m.buttonSize * 100)}%`;

    const btnOp = document.getElementById('opt-mob-btn-op') as HTMLInputElement | null;
    const btnOpVal = document.getElementById('val-mob-btn-op');
    if (btnOp) btnOp.value = m.buttonOpacity.toFixed(2);
    if (btnOpVal) btnOpVal.textContent = `${Math.round(m.buttonOpacity * 100)}%`;

    const autoSprintBtn = document.getElementById('opt-mob-autosprint');
    if (autoSprintBtn) {
      autoSprintBtn.textContent = m.autoSprint ? 'ON' : 'OFF';
      autoSprintBtn.classList.toggle('listening', m.autoSprint);
    }

    const adsModeSel = document.getElementById('opt-mob-adsmode') as HTMLSelectElement | null;
    if (adsModeSel) adsModeSel.value = m.adsMode;

    const fireModeSel = document.getElementById('opt-mob-firemode') as HTMLSelectElement | null;
    if (fireModeSel) fireModeSel.value = m.fireButtonBehavior;

    const leftBtn = document.getElementById('opt-mob-lefthand');
    if (leftBtn) {
      leftBtn.textContent = m.leftHanded ? 'ON' : 'OFF';
      leftBtn.classList.toggle('listening', m.leftHanded);
    }

    const hapBtn = document.getElementById('opt-mob-haptics');
    if (hapBtn) {
      hapBtn.textContent = m.hapticsEnabled ? 'ON' : 'OFF';
      hapBtn.classList.toggle('listening', m.hapticsEnabled);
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
    const titlePresetPillBtn = document.getElementById('btn-title-preset-pill');
    const creditsPanel = document.getElementById('credits-panel');
    const pauseJournalBtn = document.getElementById('btn-pause-journal');
    const pauseSettingsBtn = document.getElementById('btn-pause-settings')!;
    const pauseControlsBtn = document.getElementById('btn-pause-controls');
    const pauseDevModeBtn = document.getElementById('btn-pause-devmode')!;
    const settingsBackBtn = document.getElementById('btn-settings-back')!;
    const settingsApplyBtn = document.getElementById('btn-settings-apply')!;
    const settingsResetBtn = document.getElementById('btn-settings-reset')!;
    const qjCloseBtn = document.getElementById('qj-btn-close');
    const qjHudTrackerBtn = document.getElementById('qj-btn-hud-tracker');

    const hidePauseConfirm = () => {
      this.pausePendingConfirm = null;
      pauseConfirmBar?.classList.remove('visible');
    };

    startBtn.addEventListener('click', () => {
      if (!this.ready || this.startInProgress) return;
      this.sound.unlock();
      void this.launchMatchWithLoadingScreen();
    });
    resumeBtn.addEventListener('click', () => {
      hidePauseConfirm();
      this.sound.unlock();
      this.resumeGame();
    });
    pauseJournalBtn?.addEventListener('click', () => {
      hidePauseConfirm();
      this.openQuestJournal(true);
    });
    qjCloseBtn?.addEventListener('click', () => this.closeQuestJournal());
    const docCloseBtn = document.getElementById('doc-v-close');
    docCloseBtn?.addEventListener('click', () => this.closeDocumentViewer());
    qjHudTrackerBtn?.addEventListener('click', () => {
      this.questTrackerVisible = !this.questTrackerVisible;
      this.updateHUD();
      this.refreshQuestJournalUi();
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
        void this.launchMatchWithLoadingScreen();
      } else if (action === 'mainmenu') {
        this.returnToMainMenu();
      }
    });
    restartBtn.addEventListener('click', () => {
      if (this.startInProgress) return;
      this.sound.unlock();
      void this.launchMatchWithLoadingScreen();
    });
    gameoverMainMenuBtn?.addEventListener('click', () => {
      this.returnToMainMenu();
    });
    titleSettingsBtn.addEventListener('click', () => this.openSettings('title', 'graphics'));
    titlePresetPillBtn?.addEventListener('click', () => this.openSettings('title', 'graphics'));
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
      this.mobileCtrl?.refreshActivation();
      this.mobileCtrl?.applyLayout();
      this.renderSettingsUI();
      this.refreshKeybindLabels();
    });

    // Settings tab switches
    this.elTabBtnControls.addEventListener('click', () => this.setSettingsTab('controls'));
    this.elTabBtnAudio.addEventListener('click', () => this.setSettingsTab('audio'));
    this.elTabBtnSubtitles?.addEventListener('click', () => this.setSettingsTab('subtitles'));
    this.elTabBtnGraphics.addEventListener('click', () => this.setSettingsTab('graphics'));
    this.elTabBtnMobile.addEventListener('click', () => this.setSettingsTab('mobile'));

    // Subtitle Settings controls (persisted immediately)
    this.elOptSubEnabled?.addEventListener('click', () => {
      const next = !this.settings.subtitles.enabled;
      this.settings.subtitles.enabled = next;
      this.settings.subtitlesEnabled = next;
      this.applySettings();
      savePlayerSettings(this.settings);
      this.renderSettingsUI();
    });
    this.elOptSubSize?.addEventListener('change', () => {
      if (!this.elOptSubSize) return;
      this.settings.subtitles.size = this.elOptSubSize.value as SubtitleSize;
      this.applySettings();
      savePlayerSettings(this.settings);
      this.renderSubtitleSettingsUI();
    });
    this.elOptSubSpeakers?.addEventListener('click', () => {
      this.settings.subtitles.showSpeakerNames = !this.settings.subtitles.showSpeakerNames;
      this.applySettings();
      savePlayerSettings(this.settings);
      this.renderSubtitleSettingsUI();
    });
    this.elOptSubBg?.addEventListener('change', () => {
      if (!this.elOptSubBg) return;
      this.settings.subtitles.background = this.elOptSubBg.value as SubtitleBackground;
      this.applySettings();
      savePlayerSettings(this.settings);
      this.renderSubtitleSettingsUI();
    });
    this.elOptSubPos?.addEventListener('change', () => {
      if (!this.elOptSubPos) return;
      this.settings.subtitles.position = this.elOptSubPos.value as SubtitlePosition;
      this.applySettings();
      savePlayerSettings(this.settings);
      this.renderSubtitleSettingsUI();
    });

    // Mobile Controls Settings bindings
    document.getElementById('btn-mob-open-editor')?.addEventListener('click', () => {
      this.mobileCtrl?.openHudEditor();
    });
    document.getElementById('opt-mob-mode')?.addEventListener('change', (e) => {
      const val = (e.target as HTMLSelectElement).value as MobileInputMode;
      this.settings.mobile.inputMode = val;
      savePlayerSettings(this.settings);
      this.mobileCtrl?.refreshActivation();
      this.mobileCtrl?.applyLayout();
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-preset')?.addEventListener('change', (e) => {
      const val = (e.target as HTMLSelectElement).value as MobileHudPresetId;
      this.settings.mobile.layoutPreset = val;
      savePlayerSettings(this.settings);
      this.mobileCtrl?.applyLayout();
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-cam-sens')?.addEventListener('input', (e) => {
      this.settings.mobile.cameraSensitivity = Number((e.target as HTMLInputElement).value);
      savePlayerSettings(this.settings);
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-ads-sens')?.addEventListener('input', (e) => {
      this.settings.mobile.adsSensitivity = Number((e.target as HTMLInputElement).value);
      savePlayerSettings(this.settings);
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-accel')?.addEventListener('input', (e) => {
      this.settings.mobile.aimAcceleration = Number((e.target as HTMLInputElement).value);
      savePlayerSettings(this.settings);
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-gyro')?.addEventListener('click', async () => {
      const next = !this.settings.mobile.gyroscopeEnabled;
      await this.mobileCtrl?.setGyroscopeEnabled(next);
      savePlayerSettings(this.settings);
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-joy-size')?.addEventListener('input', (e) => {
      this.settings.mobile.joystickSize = Number((e.target as HTMLInputElement).value);
      savePlayerSettings(this.settings);
      this.mobileCtrl?.applyLayout();
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-joy-op')?.addEventListener('input', (e) => {
      this.settings.mobile.joystickOpacity = Number((e.target as HTMLInputElement).value);
      savePlayerSettings(this.settings);
      this.mobileCtrl?.applyLayout();
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-btn-size')?.addEventListener('input', (e) => {
      this.settings.mobile.buttonSize = Number((e.target as HTMLInputElement).value);
      savePlayerSettings(this.settings);
      this.mobileCtrl?.applyLayout();
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-btn-op')?.addEventListener('input', (e) => {
      this.settings.mobile.buttonOpacity = Number((e.target as HTMLInputElement).value);
      savePlayerSettings(this.settings);
      this.mobileCtrl?.applyLayout();
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-autosprint')?.addEventListener('click', () => {
      this.settings.mobile.autoSprint = !this.settings.mobile.autoSprint;
      savePlayerSettings(this.settings);
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-adsmode')?.addEventListener('change', (e) => {
      this.settings.mobile.adsMode = (e.target as HTMLSelectElement).value as MobileAdsMode;
      savePlayerSettings(this.settings);
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-firemode')?.addEventListener('change', (e) => {
      this.settings.mobile.fireButtonBehavior = (e.target as HTMLSelectElement).value as MobileFireBehavior;
      savePlayerSettings(this.settings);
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-lefthand')?.addEventListener('click', () => {
      this.settings.mobile.leftHanded = !this.settings.mobile.leftHanded;
      savePlayerSettings(this.settings);
      this.mobileCtrl?.applyLayout();
      this.renderMobileSettingsUI();
    });
    document.getElementById('opt-mob-haptics')?.addEventListener('click', () => {
      this.settings.mobile.hapticsEnabled = !this.settings.mobile.hapticsEnabled;
      savePlayerSettings(this.settings);
      this.renderMobileSettingsUI();
    });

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
    this.elOptDialogueVol?.addEventListener('input', () => {
      if (!this.elOptDialogueVol) return;
      this.settings.dialogueVolume = Number(this.elOptDialogueVol.value);
      if (this.elValDialogueVol) {
        this.elValDialogueVol.textContent = `${Math.round(this.settings.dialogueVolume * 100)}%`;
      }
      this.applySettings();
      savePlayerSettings(this.settings);
    });
    this.elOptSubtitles?.addEventListener('click', () => {
      const next = !this.settings.subtitles.enabled;
      this.settings.subtitles.enabled = next;
      this.settings.subtitlesEnabled = next;
      this.applySettings();
      savePlayerSettings(this.settings);
      this.renderSettingsUI();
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
      if (
        this.screen !== 'playing' ||
        this.settingsOpen ||
        this.devPanelOpen ||
        this.downed ||
        this.lastStandActive ||
        this.loadout.length < 2
      ) {
        return;
      }
      if (Math.abs(e.deltaY) > 4) {
        const dir = e.deltaY > 0 ? 1 : this.loadout.length - 1;
        this.switchWeapon((this.activeSlot + dir) % this.loadout.length);
      }
    }, { passive: true });

    this.bindQuestHintAndFreqModal();
    window.addEventListener('keydown', (e) => {
      const code = e.code;

      if (this.devController.isRebindingShortcut()) {
        e.preventDefault();
        this.devController.handleShortcutRebindKey(code);
        return;
      }

      if (this.cinematicDirector?.isActive()) {
        if (code === 'Space' || code === 'Enter' || code === 'Escape') {
          e.preventDefault();
          this.cinematicDirector.requestSkip('local');
          this.syncCinematicOverlayDom();
        }
        return;
      }

      if (this.finalChoiceCtrl?.isChoosing() || this.finalChoiceCtrl?.isCinematicActive()) {
        if (code === 'Escape' && this.finalChoiceCtrl.isChoosing()) {
          e.preventDefault();
          if (this.finalChoiceCtrl.cancelSoloChoice()) {
            this.syncFinalChoiceDom();
            this.safeLockPointer();
          }
        }
        return;
      }

      if (this.xr9PathModalOpen) {
        if (code === 'Escape') {
          e.preventDefault();
          this.closeXr9PathModal();
          return;
        }
        const digitMap: Record<string, Xr9UpgradeVariant> = {
          Digit1: 'borealis',
          Digit2: 'voltaic',
          Digit3: 'helios',
          Digit4: 'singularity',
        };
        const chosen = digitMap[code];
        if (chosen) {
          e.preventDefault();
          const btn = this.elXr9PathGrid?.querySelector(`[data-xr9-select-path="${chosen}"]`) as HTMLButtonElement | null;
          btn?.click();
          return;
        }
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
        if (this.documentViewerOpen) {
          this.closeDocumentViewer();
        } else if (this.questJournalOpen) {
          this.closeQuestJournal();
        } else if (this.bbFreqModalOpen) {
          this.closeBlackboxFreqModal();
        } else if (this.mobileCtrl?.isEditorOpen()) {
          this.mobileCtrl.closeHudEditor(false);
        } else if (this.devPanelOpen) {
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

      if (this.documentViewerOpen && this.matchesAction(code, 'interact')) {
        e.preventDefault();
        this.closeDocumentViewer();
        return;
      }

      if (this.questJournalOpen && code === 'KeyJ') {
        e.preventDefault();
        this.closeQuestJournal();
        return;
      }

      if (this.screen !== 'playing' || this.settingsOpen || this.devPanelOpen || this.questJournalOpen || this.documentViewerOpen) return;

      // Polished Quest Journal toggle (J), Progressive 3-Tier Hint cycle (H), & Deploy Crafted Buildable Equipment (B)
      if (code === 'KeyJ') {
        e.preventDefault();
        this.openQuestJournal(false);
        return;
      }
      if (code === 'KeyH') {
        this.cycleQuestHintTier();
        return;
      }
      if (code === 'KeyT' && this.blackboxState.stage === 2 && !this.blackboxState.frequencyCalibrated) {
        const fc = this.facility.blackbox.freqConsole;
        if (Math.hypot(this.playerX - fc.x, this.playerZ - fc.z) <= 3.8) {
          this.openBlackboxFreqModal();
          return;
        }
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
      this.mobileCtrl?.clearAllInputs();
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
      if (this.screen === 'playing' && !this.settingsOpen && !this.devPanelOpen && !this.mobileCtrl?.isActive()) {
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
    if (this.mobileCtrl?.isActive()) return;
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

  /**
   * Phase 6.7.14: Dedicated Atmospheric Loading Screen & Staged Initialization.
   * Spreads heavy match-start work across frames and warms WebGL2 shaders/materials
   * so pressing Start transitions smoothly into gameplay without first-frame stutter.
   */
  private async launchMatchWithLoadingScreen(): Promise<void> {
    if (!this.ready || this.startInProgress) return;
    this.startInProgress = true;
    this.questJournalOpen = false;
    this.elQuestJournal?.classList.remove('visible');
    this.elTitle.classList.remove('visible');
    this.elPause.classList.remove('visible');
    this.elSettings.classList.remove('visible');
    this.elGameOver.classList.remove('visible');
    this.elHud.classList.remove('visible');

    const tasks = [
      {
        id: 'nav_colliders',
        label: 'CALIBRATING SECTOR COLLIDERS & NAVIGATION GRID',
        weight: 20,
        run: () => {
          this.openDoors = new Set<string>();
          this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
        },
      },
      {
        id: 'weapons_arms',
        label: 'PREPARING ARSENAL & VIEWMODEL ASSETS',
        weight: 20,
        run: () => {
          this.loadout = [createWeaponInstance('m9_pistol')];
          this.activeSlot = 0;
          this.meleeWeaponId = 'combat_knife';
          this.rebuildViewmodel();
          this.rebuildMeleeModel();
        },
      },
      ...(!this.loadingCtrl.isShadersWarmed()
        ? [
            {
              id: 'shader_warmup',
              label: 'COMPILING WEBGL2 SHADERS & FACILITY MATERIALS',
              weight: 40,
              run: async () => {
                this.camera.position.set(0, 1.65, 3.6);
                this.camera.rotation.set(0, 0, 0, 'YXZ');
                this.camera.updateMatrixWorld(true);
                await this.graphicsPipeline.warmupShaders();
                this.loadingCtrl.markShadersWarmed();
              },
            },
          ]
        : []),
      {
        id: 'containment_init',
        label: 'INITIALIZING CONTAINMENT SECTORS & ROUND 1',
        weight: 20,
        run: () => {
          this.startNewGame(true);
        },
      },
    ];

    try {
      await this.loadingCtrl.runStagedLoad({
        mapName: 'SITE 09 // UNDERGROUND RESEARCH FACILITY',
        modeLabel: this.gameMode === 'coop' ? 'CO-OP SURVIVAL PROTOCOL' : 'SOLO SURVIVAL PROTOCOL',
        preset: this.settings.graphics.preset,
        tasks,
        onShowDialogue: (entry) => {
          this.captionCtrl.show(entry);
          this.sound.playDialogueVoiceCadence(
            entry.speaker === 'THORNE' || entry.speaker === 'VANCE' || entry.speaker === 'JULIAN'
              ? entry.speaker
              : 'SYSTEM'
          );
        },
        onFramePaint: () => {
          this.graphicsPipeline?.render();
        },
      });
    } finally {
      this.startInProgress = false;
    }
  }

  private startNewGame(fromStagedLoader = false): void {
    this.screen = 'playing';
    this.settingsOpen = false;
    this.questJournalOpen = false;
    this.elQuestJournal?.classList.remove('visible');
    this.rebindingAction = null;
    this.scoreboardVisible = false;
    this.activeInputs.clear();
    if (!fromStagedLoader) {
      this.loadingCtrl.forceHide();
      this.captionCtrl.clear();
    }
    this.points = 500;
    this.totalPointsEarned = 500;
    this.resetPointsFeedback();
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
    this.perkBadgeEls.clear();
    this.shieldChipEl = null;
    this.deployableChipEl = null;
    this.elStimBar.innerHTML = '';
    this.lastInteractPromptHtml = '';
    this.emergencyDefibPurchases = 0;
    this.defibMachineRemoved = false;
    this.downedWithDefib = false;
    this.startingPistolOverclocked = false;
    this.roundRepairPointsEarned = 0;
    this.setEmergencyDefibMachineRemoved(false);
    this.dataCoresFound = 0;
    this.harvesterMgr?.reset(['local']);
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
    this.xr9WorkbenchMgr.resetAll();
    this.xr9QuestMgr?.resetAll();
    this.genesisMgr?.reset();
    this.facility?.subLevelZero?.environmentalReactions.resetAll();
    this.worldStorytelling?.resetForNewMatch();
    this.documentViewerOpen = false;
    this.documentViewerOpenedFromJournal = false;
    renderDocumentViewerDom(null);
    this.overloadedCtrl?.reset();
    this.ascendantCtrl?.reset();
    this.finalChoiceCtrl?.resetForNewMatch();
    this.cinematicDirector?.forceStopAndResetForNewMatch();
    this.cinematicEnvFrame = null;
    this.elCineOverlay?.classList.remove('visible');
    this.elFinalChoiceOverlay?.classList.remove('visible');
    this.elFinalCineOverlay?.classList.remove('visible');
    this.facility?.julian?.relocateToPosition(
      JULIAN_CELL_B_HOME_POS.x,
      JULIAN_CELL_B_HOME_POS.y,
      JULIAN_CELL_B_HOME_POS.z,
      JULIAN_CELL_B_HOME_POS.yaw
    );
    this.renderGenesisDialogue(null);
    this.closeXr9PathModal();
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
    if (!fromStagedLoader) {
      this.rebuildViewmodel();
      this.rebuildMeleeModel();
    }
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
    this.resetBlackbox(true);
    const loc0 = this.facility.ordnanceLocations[0];
    const ol = this.facility.ordnanceLocker;
    ol.locationIndex = 0;
    ol.usesAtLocation = 0;
    ol.totalRelocations = 0;
    ol.activeUserId = null;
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
    if (ol.rarityRing) ol.rarityRing.visible = false;

    const oc = this.facility.overclockStation;
    oc.state = 'idle';
    oc.timer = 0;
    oc.storedWeapon = null;
    oc.transformedMeshShown = false;
    oc.previewGroup.clear();
    if (oc.forgeRing) oc.forgeRing.visible = false;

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
    this.questJournalOpen = false;
    this.elQuestJournal?.classList.remove('visible');
    this.loadingCtrl.forceHide();
    this.captionCtrl.clear();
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
    this.questJournalOpen = false;
    this.elQuestJournal?.classList.remove('visible');
    this.sound.setPaused(true);
    this.worldStorytelling?.setPaused(true);
    if (window.game) window.game.state.audio = this.sound.getAudioState();
    this.devPanelOpen = false;
    this.elDevPanel.classList.remove('visible');
    this.scoreboardVisible = false;
    this.activeInputs.clear();
    this.mobileCtrl?.clearAllInputs();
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
    this.questJournalOpen = false;
    this.elQuestJournal?.classList.remove('visible');
    this.rebindingAction = null;
    this.devPanelOpen = false;
    this.elDevPanel.classList.remove('visible');
    this.screen = 'playing';
    this.sound.setPaused(false);
    this.worldStorytelling?.setPaused(false);
    if (window.game) window.game.state.audio = this.sound.getAudioState();
    this.elPause.classList.remove('visible');
    this.elSettings.classList.remove('visible');
    try {
      this.safeLockPointer();
    } catch {
      // Ignore if rejected
    }
  }

  private triggerGameOver(storyCompleted = false): void {
    this.screen = 'gameover';
    this.mobileCtrl?.clearAllInputs();
    this.sound.stopBlackboxFinalTransmission();
    this.bossMgr?.onPlayerGameOver();
    this.devPanelOpen = false;
    this.elDevPanel.classList.remove('visible');
    this.elFinalChoiceOverlay?.classList.remove('visible');
    this.elFinalCineOverlay?.classList.remove('visible');
    this.scoreboardVisible = false;
    this.elScoreboard.classList.remove('visible');
    this.elDowned.classList.remove('visible');
    this.elHud.classList.remove('visible');
    this.elGameOver.classList.add('visible');
    if (this.controls.isLocked) {
      this.controls.unlock();
    }
    if (this.elGoHeaderStatus) {
      this.elGoHeaderStatus.textContent = storyCompleted
        ? 'PROTOCOL: GENESIS // SUB-LEVEL ZERO SEALED'
        : 'SIGNAL LOST // OPERATIVE DOWN';
      this.elGoHeaderStatus.style.color = storyCompleted ? '#6ce8ff' : '#e6463a';
    }
    if (this.elGoTitle) {
      this.elGoTitle.textContent = storyCompleted ? 'STORY COMPLETE' : 'GAME OVER';
      this.elGoTitle.style.color = storyCompleted ? '#52eab8' : '#e6463a';
    }
    const mins = Math.floor(this.timeSurvived / 60);
    const secs = Math.floor(this.timeSurvived % 60);
    document.getElementById('go-round')!.textContent = String(this.round);
    document.getElementById('go-kills')!.textContent = String(this.kills);
    document.getElementById('go-points')!.textContent = String(this.totalPointsEarned);
    document.getElementById('go-time')!.textContent =
      `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    if (this.elGoGenesisBadge) {
      const rec = this.finalChoiceCtrl?.getCompletionRecord() ?? loadGenesisCompletionRecordSync();
      this.elGoGenesisBadge.style.display = rec.completed ? 'block' : 'none';
      this.elGoGenesisBadge.textContent = rec.badgeLabel;
    }
    if (this.elGoBlackboxBadge) {
      this.elGoBlackboxBadge.style.display = this.blackboxState.completed ? 'block' : 'none';
    }
    if (!this.devModeUsedInSession) {
      saveBestRound(this.round).catch(() => {});
    }
  }

  // =========================================================================
  // PHASE 6.7.9: THE FINAL CHOICE — UI, REWARDS & CINEMATIC INTEGRATION
  // =========================================================================
  private syncFinalChoicePrerequisites(): boolean {
    if (!this.finalChoiceCtrl) return false;
    const ascSnap = this.ascendantCtrl?.getSyncSnapshot();
    const genSnap = this.genesisMgr?.getSnapshot(this.getGenesisExternalState());
    return this.finalChoiceCtrl.syncPrerequisites({
      overloadedDefeated: Boolean(this.overloadedCtrl?.isDefeatedPermanently() || genSnap?.overloadedDefeated),
      ascendantDefeated: Boolean(ascSnap?.defeatedPermanently || genSnap?.ascendantDefeated),
      pylonStabilized: Boolean(ascSnap?.pylonStabilized),
      mainEasterEggCompletionReady: Boolean(
        ascSnap?.mainEasterEggCompletionReady || genSnap?.mainEasterEggCompletionReady
      ),
    });
  }

  private bindFinalChoiceUiEvents(): void {
    this.elFcOptStory?.addEventListener('click', () => {
      const snap = this.finalChoiceCtrl.getSnapshot();
      if (snap.vote.mode === 'coop') {
        this.finalChoiceCtrl.castCoopVote('local', 'complete_story');
      } else {
        this.finalChoiceCtrl.selectSoloOption('complete_story');
      }
      this.syncFinalChoiceDom();
    });

    this.elFcOptSurvival?.addEventListener('click', () => {
      const snap = this.finalChoiceCtrl.getSnapshot();
      if (snap.vote.mode === 'coop') {
        this.finalChoiceCtrl.castCoopVote('local', 'continue_survival');
      } else {
        this.finalChoiceCtrl.selectSoloOption('continue_survival');
      }
      this.syncFinalChoiceDom();
    });

    this.elFcBtnCancel?.addEventListener('click', () => {
      if (this.finalChoiceCtrl.cancelSoloChoice()) {
        this.syncFinalChoiceDom();
        this.safeLockPointer();
      }
    });

    this.elFcBtnConfirm?.addEventListener('click', () => {
      const res = this.finalChoiceCtrl.confirmSoloSelection(this.round);
      if (!res.success) {
        this.sound.playError();
      }
      this.syncFinalChoiceDom();
    });
  }

  private openFinalChoiceTerminal(opts?: {
    mode?: 'solo' | 'coop';
    playerIds?: string[];
    hostPlayerId?: string;
  }): { success: boolean; reason: string; message: string } {
    this.syncFinalChoicePrerequisites();
    const res = this.finalChoiceCtrl.openChoiceTerminal({
      mode: opts?.mode ?? this.gameMode,
      playerIds: opts?.playerIds,
      hostPlayerId: opts?.hostPlayerId,
      currentRound: this.round,
    });
    if (res.success) {
      this.mobileCtrl?.clearAllInputs();
      if (this.controls.isLocked) {
        this.controls.unlock();
      }
      this.syncFinalChoiceDom();
    } else {
      this.sound.playError();
      this.showToast(res.message);
    }
    return res;
  }

  private syncFinalChoiceDom(): void {
    if (!this.finalChoiceCtrl) return;
    const snap = this.finalChoiceCtrl.getSnapshot();
    const showChoice = snap.phase === 'choosing';
    const showCine = snap.phase === 'cinematic' && snap.cinematic.active;
    this.elFinalChoiceOverlay?.classList.toggle('visible', showChoice);

    if (showChoice || showCine) {
      this.elHud.classList.remove('visible');
      this.renderGenesisDialogue(null);
      document.getElementById('boss-hud')?.classList.remove('visible');
      document.getElementById('boss-result-banner')?.classList.remove('show', 'victory', 'defeat');
    } else if (this.screen === 'playing') {
      this.elHud.classList.add('visible');
    }

    if (!showChoice) return;

    const isCoop = snap.vote.mode === 'coop';
    const localVote = isCoop ? snap.vote.votes['local'] ?? null : snap.vote.soloPendingSelection;

    this.elFcCoopBar?.classList.toggle('visible', isCoop);
    if (isCoop && this.elFcCoopTally && this.elFcCoopTimer) {
      this.elFcCoopTally.textContent = `CO-OP VOTE • STORY: ${snap.vote.tally.complete_story} • SURVIVAL: ${snap.vote.tally.continue_survival} • ABSTAINED: ${snap.vote.tally.abstained} (TIE: HOST / DEFAULT SURVIVAL)`;
      this.elFcCoopTimer.textContent = `${snap.vote.timerSec.toFixed(1)}s`;
    }

    this.elFcVotesStory?.classList.toggle('visible', isCoop);
    this.elFcVotesSurvival?.classList.toggle('visible', isCoop);
    if (this.elFcVotesStory) {
      this.elFcVotesStory.textContent = `${snap.vote.tally.complete_story} VOTE${snap.vote.tally.complete_story === 1 ? '' : 'S'}`;
    }
    if (this.elFcVotesSurvival) {
      this.elFcVotesSurvival.textContent = `${snap.vote.tally.continue_survival} VOTE${snap.vote.tally.continue_survival === 1 ? '' : 'S'}`;
    }

    this.elFcOptStory?.classList.toggle('selected-story', localVote === 'complete_story');
    this.elFcOptSurvival?.classList.toggle('selected-survival', localVote === 'continue_survival');

    if (this.elFcBtnCancel) {
      this.elFcBtnCancel.style.display = isCoop ? 'none' : 'inline-block';
    }
    if (this.elFcBtnConfirm) {
      this.elFcBtnConfirm.style.display = isCoop ? 'none' : 'inline-block';
      this.elFcBtnConfirm.disabled = !localVote;
      this.elFcBtnConfirm.textContent =
        localVote === 'complete_story'
          ? 'CONFIRM: COMPLETE STORY'
          : localVote === 'continue_survival'
            ? 'CONFIRM: CONTINUE SURVIVAL'
            : 'CONFIRM SELECTION';
    }
    if (this.elFcStatusLine) {
      if (isCoop) {
        this.elFcStatusLine.textContent = localVote
          ? `YOUR VOTE: ${localVote === 'complete_story' ? 'COMPLETE THE STORY' : 'CONTINUE SURVIVAL'} (CLICK EITHER OPTION TO CHANGE BEFORE TIMER EXPIRES)`
          : 'CAST YOUR VOTE BEFORE THE 20-SECOND TIMER EXPIRES (NON-RESPONSE ABSTAINS).';
      } else {
        this.elFcStatusLine.textContent = localVote
          ? `SELECTED: ${localVote === 'complete_story' ? 'COMPLETE THE STORY' : 'CONTINUE SURVIVAL'} — CLICK CONFIRM TO COMMIT.`
          : 'SELECT AN OUTCOME AND CONFIRM TO COMMIT.';
      }
    }
  }

  private renderFinalChoiceCinematic(
    beat: FinalChoiceCinematicBeat | null,
    index: number,
    total: number
  ): void {
    const show = Boolean(beat);
    this.elFinalCineOverlay?.classList.toggle('visible', show);
    if (!beat) {
      this.captionCtrl.clear('ending');
      return;
    }

    const snap = this.finalChoiceCtrl.getSnapshot();
    if (this.elFcCineTitle) this.elFcCineTitle.textContent = beat.title;
    if (this.elFcCineSub) this.elFcCineSub.textContent = beat.subtitle;
    if (this.elFcCineMeta) this.elFcCineMeta.textContent = beat.meta || `STAGE ${index + 1} / ${total}`;
    if (this.elFcCineSpeaker) this.elFcCineSpeaker.textContent = beat.speaker;
    if (this.elFcCineDialogue) this.elFcCineDialogue.textContent = beat.dialogue;
    this.captionCtrl.show({
      id: `fc_ending_${index}_${beat.visualMode}`,
      speaker: normalizeSpeakerId(beat.speaker),
      speakerName: beat.speaker,
      text: beat.dialogue,
      context: 'ending',
      priority: 3,
    });
    if (this.elFcCineCode) {
      this.elFcCineCode.textContent =
        snap.selectedOutcome === 'complete_story'
          ? 'PROTOCOL: GENESIS // FINAL CONTAINMENT'
          : 'PROTOCOL: GENESIS // EMERGENCY OVERRIDE';
    }
    if (this.elFcCineBanner) {
      const bannerMap: Record<FinalChoiceCinematicBeat['visualMode'], string> = {
        pylon_calm: 'CONTAINMENT PYLON STABILIZED',
        seal_bulkhead: 'SUB-LEVEL ZERO BULKHEADS SEALED',
        julian_emerge: 'JULIAN EMERGES FROM SUB-LEVEL ZERO',
        story_closure: 'PROTOCOL: GENESIS: COMPLETED',
        override_pulse: 'FACILITY SURVIVAL SYSTEMS RESTORED',
        safe_room_transfer: 'JULIAN SECURED IN SAFE ROOM',
      };
      this.elFcCineBanner.textContent = bannerMap[beat.visualMode];
    }
    if (this.elFcCineProgress) {
      this.elFcCineProgress.style.width = `${Math.round(snap.cinematic.progress * 100)}%`;
    }
  }

  private applyLocalFinalChoiceRewards(): FinalChoiceRewardPackage | null {
    const pkg = this.finalChoiceCtrl.claimRewardForPlayer({
      playerId: 'local',
      ownedStims: this.ownedStims,
      gameMode: this.gameMode,
    });
    if (!pkg || pkg.alreadyRewarded) return pkg;

    // 1. Points bonus (+5,000 base; +2,500 additional if 4-perk Max Ammo fallback on Continue Survival)
    if (pkg.totalBonusPoints > 0) {
      this.addPoints(pkg.totalBonusPoints, false, 'bonus');
    }

    // 2. Continue Survival perk fill (up to 4 slots) OR Max Ammo fallback
    if (pkg.outcome === 'continue_survival') {
      for (const stimId of pkg.grantedStims) {
        if (this.ownedStims.size >= 4) break;
        if (this.ownedStims.has(stimId)) continue;
        this.ownedStims.add(stimId);
        if (stimId === 'vitality') {
          this.maxHealth = 250;
          this.health = 250;
        } else if (stimId === 'emergency_defib' && this.gameMode === 'solo') {
          this.soloRevivesLeft = Math.min(3, this.soloRevivesLeft + 1);
        }
      }

      if (pkg.grantMaxAmmo) {
        for (const w of this.loadout) {
          const st = this.getStatsFor(w);
          w.mag = st.magSize;
          w.reserve = st.reserveMax;
        }
        this.grenades = this.maxGrenades;
        this.reloading = false;
      }
    }

    this.refreshGenesisLoreUi();
    this.updateHUD();
    return pkg;
  }

  // =========================================================================
  // PHASE 6.7.13: ORIGINAL IN-ENGINE CINEMATIC DIRECTOR INTEGRATION
  // =========================================================================
  private initCinematicDirector(): void {
    this.cinematicDirector = new CinematicDirector({
      onStart: (seq) => {
        this.devController?.log('info', 'CINEMATIC', `Started sequence ${seq.id} (${seq.durationSec}s).`);
        this.mobileCtrl?.clearAllInputs();
        this.activeInputs.clear();
        this.adsOverride = false;
        this.viewmodelPivot.visible = false;
        this.elHud.classList.remove('visible');
        this.renderGenesisDialogue(null);
        this.elEchoLog.classList.remove('visible');
        this.elFinalCineOverlay?.classList.remove('visible');
        this.elCineOverlay?.classList.add('visible');
        if (this.elCineQuestTag) this.elCineQuestTag.textContent = seq.questTag;
        if (this.elCineTitle) this.elCineTitle.textContent = seq.title;
        this.syncCinematicOverlayDom();
      },
      onComplete: (seqId, skipped) => {
        this.handleInEngineCinematicComplete(seqId, skipped);
      },
      onAudioCue: (cue) => {
        this.sound.playCinematicCue(cue);
      },
      onDialogueChange: (line) => {
        this.renderCinematicSubtitle(line);
        if (line) {
          this.sound.playDialogueVoiceCadence(line.speaker);
          if (this.facility?.julian) {
            if (line.speaker === 'JULIAN') {
              this.facility.julian.setDialogueState(true, line.julianMood ?? 'determined');
              this.facility.julian.triggerDialogueGesture(line.julianMood ?? 'determined');
            } else if (line.julianMood) {
              this.facility.julian.setDialogueState(false, line.julianMood);
            }
          }
          if (this.normalThorneCtrl && line.speaker === 'THORNE' && this.normalThorneCtrl.group.visible) {
            this.normalThorneCtrl.setDialogueState(true, line.thorneMood ?? 'analytical');
            this.normalThorneCtrl.triggerDialogueGesture(line.thorneMood ?? 'analytical');
          }
        } else {
          this.facility?.julian?.setDialogueState(false, 'composed');
          this.normalThorneCtrl?.setDialogueState(false, 'composed');
        }
      },
      onEnvironmentFrame: (env) => {
        this.applyCinematicEnvironmentFrame(env);
      },
    });
    this.cinematicDirector.setGraphicsPreset(this.settings.graphics.preset);
    this.elCineSkipBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cinematicDirector?.requestSkip('local');
      this.syncCinematicOverlayDom();
    });
  }

  private startInEngineCinematic(id: CinematicSequenceId, allowReplay = false): boolean {
    if (!this.cinematicDirector || this.screen !== 'playing') return false;
    this.cinematicDirector.setGraphicsPreset(this.settings.graphics.preset);
    return this.cinematicDirector.playSequence(
      id,
      {
        cameraPos: { x: this.camera.position.x, y: this.camera.position.y, z: this.camera.position.z },
        cameraQuat: {
          x: this.camera.quaternion.x,
          y: this.camera.quaternion.y,
          z: this.camera.quaternion.z,
          w: this.camera.quaternion.w,
        },
        cameraFov: this.settings.fov,
        wasPointerLocked: Boolean(this.controls?.isLocked),
        viewmodelVisible: this.viewmodelPivot.visible,
        hudVisible: this.elHud.classList.contains('visible'),
      },
      { allowReplay }
    );
  }

  private renderCinematicSubtitle(line: CinematicDialogueLine | null): void {
    if (!line || !this.settings.subtitles.enabled) {
      this.captionCtrl.clear('cinematic');
      this.elCineSubPlate?.classList.add('hidden');
      return;
    }
    this.captionCtrl.show({
      id: line.id,
      speaker: normalizeSpeakerId(line.speaker),
      speakerName: line.speakerLabel,
      text: line.text,
      context: 'cinematic',
      priority: 3,
    });
    if (this.elCineDlgSpeaker) this.elCineDlgSpeaker.textContent = line.speakerLabel;
    if (this.elCineDlgText) this.elCineDlgText.textContent = line.text;
    if (this.elCineDlgMeta) this.elCineDlgMeta.textContent = line.meta;
  }

  private syncCinematicOverlayDom(): void {
    if (!this.cinematicDirector) return;
    const snap = this.cinematicDirector.getSnapshot();
    this.elCineOverlay?.classList.toggle('visible', snap.active);
    if (!snap.active) return;
    if (this.elCineBanner) this.elCineBanner.textContent = snap.bannerText;
    if (this.elCineProgressFill) {
      this.elCineProgressFill.style.width = `${Math.round(snap.progress * 100)}%`;
    }
    if (this.elCineCutVeil) {
      this.elCineCutVeil.style.opacity = String(snap.cutFadeAlpha);
    }
    if (this.elCineSkipBtn) {
      const isTouch = this.mobileCtrl?.isActive() ?? false;
      if (snap.skipVote.mode === 'coop') {
        this.elCineSkipBtn.textContent = `VOTE SKIP (${snap.skipVote.votes.length}/${snap.skipVote.requiredVotes})`;
      } else {
        this.elCineSkipBtn.textContent = isTouch ? 'SKIP' : 'SKIP [SPACE]';
      }
    }
    if (this.elCineSkipVote) {
      const showVote = snap.skipVote.mode === 'coop' && snap.skipVote.voteActive;
      this.elCineSkipVote.classList.toggle('visible', showVote);
      if (showVote) {
        this.elCineSkipVote.textContent = `SKIP VOTE: ${snap.skipVote.votes.length}/${snap.skipVote.requiredVotes} (${snap.skipVote.timeoutRemainingSec.toFixed(1)}s)`;
      }
    }
  }

  private applyCinematicEnvironmentFrame(env: CinematicEnvironmentFrame): void {
    this.cinematicEnvFrame = env.active ? env : null;
    if (!env.active) {
      if (this.jianCinematicCtrl) this.jianCinematicCtrl.group.visible = false;
      return;
    }
    const t = performance.now() * 0.001;
    const slz = this.facility?.subLevelZero;
    if (slz) {
      if (env.containmentMode) {
        slz.setContainmentEnergyVisual(env.containmentMode, 0.8, t);
      }
      if (env.sanctumPylonMode) {
        slz.setSanctumPylonVisual(env.sanctumPylonMode, 0.9, t);
      }
      if (env.sanctumDoorProgress !== null) {
        slz.setSanctumDoorProgress(env.sanctumDoorProgress);
      }
    }

    // Phase 6.7.17: Drive approved Jian Loca full-body model ONLY when explicitly directed (Ending A finale)
    if (this.jianCinematicCtrl) {
      if (env.jianFrame && env.jianFrame.visible) {
        this.jianCinematicCtrl.group.visible = true;
        this.jianCinematicCtrl.syncFromPlayerMotion(
          {
            position: { x: env.jianFrame.x, y: env.jianFrame.y, z: env.jianFrame.z },
            yaw: env.jianFrame.yaw,
            pitch: 0,
            speed: env.jianFrame.speed,
            stance: env.jianFrame.stance,
            sprinting: false,
            grounded: true,
          },
          0.016
        );
      } else {
        this.jianCinematicCtrl.group.visible = false;
      }
    }

    const seqId = this.cinematicDirector?.getActiveSequenceId();
    const preset = this.settings.graphics.preset;

    // Phase 6.7.17: Ensure Julian is cleanly staged at Starting Lab Safe Room for both Ending cinematics (including isolated DevMode replays)
    if (
      (seqId === 'genesis_ending_complete_story' || seqId === 'genesis_ending_continue_survival') &&
      this.facility?.julian
    ) {
      const jPos = this.facility.julian.group.position;
      const distFromSafeRoom = Math.hypot(jPos.x - JULIAN_SAFE_ROOM_POS.x, jPos.z - JULIAN_SAFE_ROOM_POS.z);
      if (distFromSafeRoom > 0.5) {
        if (!this.cineSavedJulianPos && !this.finalChoiceCtrl?.isOutcomeCommitted()) {
          this.cineSavedJulianPos = {
            x: jPos.x,
            y: jPos.y,
            z: jPos.z,
            yaw: this.facility.julian.group.rotation.y,
          };
        }
        this.facility.julian.relocateToPosition(
          JULIAN_SAFE_ROOM_POS.x,
          JULIAN_SAFE_ROOM_POS.y,
          JULIAN_SAFE_ROOM_POS.z,
          JULIAN_SAFE_ROOM_POS.yaw
        );
      }
    }

    // Phase 6.7.15 & 6.7.16: Continuous Vance Cell A breach, glass fracture/shatter & X-09 extraction animation
    if (seqId === 'genesis_vance_cell_breach_transform' && env.vanceBreachFrame && this.facility?.vance) {
      const vb = env.vanceBreachFrame;
      this.facility.vance.setOverloadedBossMode(vb.phase !== 'confined');
      this.facility.vance.updateOverloadedBossState({
        dt: 0.016,
        x: vb.x,
        y: vb.y,
        z: vb.z,
        yaw: vb.yaw,
        pose: vb.phase === 'emerging' ? 'instability' : 'transforming',
        poseProgress: vb.shotProgress,
        energyIntensity: vb.energy,
        instabilityActive: vb.phase === 'extracting' || vb.phase === 'emerging',
        hitFlash: vb.phase === 'failing' ? 0.25 : 0,
      });
      slz?.environmentalReactions.updateCellABreach(vb.phase, vb.shotProgress, t, preset, {
        x: vb.x,
        y: vb.y,
        z: vb.z,
      });
    }

    // Phase 6.7.17: Character continuity — guarantee normal Dr. Aris Thorne is visible (and ASCENDANT hidden) during Thorne Reveal
    if (seqId === 'genesis_vance_aftermath_to_sanctum') {
      if (this.normalThorneCtrl) this.normalThorneCtrl.group.visible = true;
      if (this.ascendantModelCtrl) this.ascendantModelCtrl.setVisible(false);
    }

    // Phase 6.7.16 & 6.7.17: Continuous X-12 apparatus activation & normal Thorne -> ASCENDANT continuity across all Sanctum cinematics
    if (seqId === 'genesis_thorne_x12_transform') {
      const isTransformBeat = env.thorneTransformReveal && env.ascendantPose === 'transforming';
      const isHandoffBeat = env.thorneTransformReveal && env.ascendantPose === 'shield_channel';
      // Cross-reveal at midpoint of Beat 2 while refraction lens & harmonic lattice peak (zero opaque smoke!)
      const showAscendant = isHandoffBeat || (isTransformBeat && env.thorneTransformProgress >= 0.36);

      if (this.normalThorneCtrl) {
        this.normalThorneCtrl.group.visible = !showAscendant;
      }
      if (this.ascendantModelCtrl) {
        this.ascendantModelCtrl.setVisible(showAscendant);
        if (showAscendant) {
          this.ascendantModelCtrl.updateVisualState({
            dt: 0.016,
            x: ASCENDANT_SPAWN_POS.x,
            y: ASCENDANT_SPAWN_POS.y,
            z: ASCENDANT_SPAWN_POS.z,
            yaw: -Math.PI / 2,
            pose: env.ascendantPose ?? 'transforming',
            poseProgress: env.thorneTransformProgress,
            energyIntensity: 0.85 + env.thorneTransformProgress * 0.55,
            shieldActive: env.ascendantPose === 'shield_channel',
            shieldIntegrityRatio: 1.0,
            tetheredToPylon: false,
            coreExposed: env.ascendantPose === 'transforming',
            hitFlash: 0,
          });
        }
      }
      slz?.environmentalReactions.updateThorneX12Apparatus(
        isHandoffBeat ? 'active_combat' : isTransformBeat ? 'transforming' : 'prepare',
        env.thorneTransformProgress,
        t,
        preset
      );
    } else if (
      (seqId === 'genesis_ascendant_purge_reveal' || seqId === 'genesis_ending_complete_story') &&
      env.thorneTransformReveal &&
      env.ascendantPose
    ) {
      if (this.normalThorneCtrl) this.normalThorneCtrl.group.visible = false;
      if (this.ascendantModelCtrl) {
        this.ascendantModelCtrl.setVisible(true);
        this.ascendantModelCtrl.updateVisualState({
          dt: 0.016,
          x: ASCENDANT_SPAWN_POS.x,
          y: ASCENDANT_SPAWN_POS.y,
          z: ASCENDANT_SPAWN_POS.z,
          yaw: -Math.PI / 2,
          pose: env.ascendantPose,
          poseProgress: env.thorneTransformProgress,
          energyIntensity: env.ascendantPose === 'defeated' ? 0.12 : 0.95,
          shieldActive: false,
          shieldIntegrityRatio: 0,
          tetheredToPylon: env.ascendantPose === 'tethered',
          coreExposed: env.ascendantPose === 'core_exposed',
          hitFlash: 0,
        });
      }
      slz?.environmentalReactions.updateThorneX12Apparatus(
        env.sanctumPylonMode === 'stabilized' ? 'stabilized' : 'active_combat',
        env.thorneTransformProgress,
        t,
        preset
      );
    } else if (slz) {
      slz.environmentalReactions.updateThorneX12Apparatus(
        env.sanctumPylonMode === 'stabilized'
          ? 'stabilized'
          : env.sanctumPylonMode === 'tethered' || env.sanctumPylonMode === 'ascendant_charge'
            ? 'prepare'
            : 'idle',
        0.5,
        t,
        preset
      );
    }
  }

  private handleInEngineCinematicComplete(seqId: CinematicSequenceId, skipped: boolean): void {
    this.devController?.log('info', 'CINEMATIC', `Completed ${seqId} (skipped=${skipped}).`);
    this.cinematicEnvFrame = null;
    if (this.jianCinematicCtrl) {
      this.jianCinematicCtrl.group.visible = false;
    }
    if (this.elCineCutVeil) {
      this.elCineCutVeil.style.opacity = '0';
    }
    if (this.cineSavedJulianPos && !this.finalChoiceCtrl?.isOutcomeCommitted() && this.facility?.julian) {
      this.facility.julian.relocateToPosition(
        this.cineSavedJulianPos.x,
        this.cineSavedJulianPos.y,
        this.cineSavedJulianPos.z,
        this.cineSavedJulianPos.yaw
      );
    }
    this.cineSavedJulianPos = null;
    this.captionCtrl.clear('cinematic');
    this.elCineOverlay?.classList.remove('visible');
    this.elCineSubPlate?.classList.add('hidden');

    // Restore exact saved camera, FOV, viewmodel, and HUD state for non-ending cinematics
    const saved = this.cinematicDirector?.getSavedControlState();
    const isEnding = seqId === 'genesis_ending_complete_story' || seqId === 'genesis_ending_continue_survival';
    if (!isEnding && saved) {
      this.camera.position.set(saved.cameraPos.x, saved.cameraPos.y, saved.cameraPos.z);
      this.camera.quaternion.set(saved.cameraQuat.x, saved.cameraQuat.y, saved.cameraQuat.z, saved.cameraQuat.w);
      this.camera.fov = saved.cameraFov;
      this.camera.updateProjectionMatrix();
      this.viewmodelPivot.visible = saved.viewmodelVisible;
      if (this.screen === 'playing') {
        this.elHud.classList.add('visible');
      }
      if (saved.wasPointerLocked && !this.mobileCtrl?.isActive()) {
        this.safeLockPointer();
      }
    } else if (!isEnding) {
      this.viewmodelPivot.visible = true;
      if (this.screen === 'playing') this.elHud.classList.add('visible');
    }

    // Guarantee required quest/boss progression side effects ALWAYS complete (never softlocked by skip!)
    const nowSec = performance.now() * 0.001;
    if (seqId === 'genesis_vance_cell_breach_transform') {
      this.facility?.subLevelZero?.environmentalReactions.updateCellABreach('breached', 1, nowSec, this.settings.graphics.preset);
      if (this.overloadedCtrl?.getStage() === 'transforming') {
        this.overloadedCtrl.finishTransformationNow();
      }
      this.showToast('VANCE — THE OVERLOADED ENGAGED! STRIKE EXPOSED CONTAINMENT NODES');
    } else if (seqId === 'genesis_vance_aftermath_to_sanctum') {
      this.openDoors.add(SANCTUM_DOOR_ID);
      this.facility?.subLevelZero?.setSanctumUnlocked(true);
      this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
      this.showToast('OBSERVATION SANCTUM OPEN — ENTER SANCTUM & ENGAGE OVERRIDE CONSOLE');
    } else if (seqId === 'genesis_thorne_x12_transform') {
      this.facility?.subLevelZero?.environmentalReactions.updateThorneX12Apparatus('active_combat', 1, nowSec, this.settings.graphics.preset);
      this.ascendantCtrl?.finishTransformationNow();
      this.showToast('DR. ARIS THORNE — ASCENDANT ENGAGED! PHASE A — KINETIC SHIELD');
    } else if (seqId === 'genesis_ascendant_purge_reveal') {
      this.showToast('EMERGENCY PURGE — ACTIVATE BOTH PURGE RELAYS OR STRIKE EXPOSED CORE!');
    } else if (seqId === 'genesis_ending_complete_story') {
      this.facility?.subLevelZero?.setSanctumDoorProgress(0);
      this.facility?.subLevelZero?.environmentalReactions.updateThorneX12Apparatus('stabilized', 1, nowSec, this.settings.graphics.preset);
      this.viewmodelPivot.visible = true;
      if (this.finalChoiceCtrl?.isOutcomeCommitted()) {
        this.finalChoiceCtrl.finishCinematicNow();
        this.handleFinalChoiceCinematicFinished('complete_story');
      } else if (saved) {
        this.camera.position.set(saved.cameraPos.x, saved.cameraPos.y, saved.cameraPos.z);
        this.camera.quaternion.set(saved.cameraQuat.x, saved.cameraQuat.y, saved.cameraQuat.z, saved.cameraQuat.w);
        this.camera.fov = saved.cameraFov;
        this.camera.updateProjectionMatrix();
        if (this.screen === 'playing') this.elHud.classList.add('visible');
      }
    } else if (seqId === 'genesis_ending_continue_survival') {
      this.facility?.subLevelZero?.setSanctumDoorProgress(0);
      this.facility?.subLevelZero?.environmentalReactions.updateThorneX12Apparatus('stabilized', 1, nowSec, this.settings.graphics.preset);
      this.viewmodelPivot.visible = true;
      this.camera.fov = this.settings.fov;
      this.camera.updateProjectionMatrix();
      if (this.finalChoiceCtrl?.isOutcomeCommitted()) {
        this.finalChoiceCtrl.finishCinematicNow();
        this.handleFinalChoiceCinematicFinished('continue_survival');
      } else if (saved) {
        this.camera.position.set(saved.cameraPos.x, saved.cameraPos.y, saved.cameraPos.z);
        this.camera.quaternion.set(saved.cameraQuat.x, saved.cameraQuat.y, saved.cameraQuat.z, saved.cameraQuat.w);
        if (this.screen === 'playing') this.elHud.classList.add('visible');
      }
    }
    this.updateHUD();
  }

  private handleFinalChoiceOutcomeCommitted(outcome: FinalChoiceOutcome): void {
    this.elFinalChoiceOverlay?.classList.remove('visible');
    this.elFinalCineOverlay?.classList.remove('visible');
    const pkg = this.applyLocalFinalChoiceRewards();

    // Keep Pylon calm & stabilized
    this.facility?.subLevelZero?.setSanctumPylonVisual('stabilized', 0, performance.now() * 0.001);
    this.facility?.subLevelZero?.setContainmentEnergyVisual('restored', 0, performance.now() * 0.001);

    // Stage Julian cleanly at upper Starting Lab Safe Room for both endings (emergence / watch) without altering his model
    this.facility?.julian?.relocateToPosition(
      JULIAN_SAFE_ROOM_POS.x,
      JULIAN_SAFE_ROOM_POS.y,
      JULIAN_SAFE_ROOM_POS.z,
      JULIAN_SAFE_ROOM_POS.yaw
    );

    if (outcome === 'continue_survival') {
      if (pkg && !pkg.alreadyRewarded) {
        const rewardNote = pkg.grantMaxAmmo
          ? `+${pkg.totalBonusPoints.toLocaleString('en-US')} PTS + MAX AMMO (4-PERK BONUS)`
          : `+${pkg.totalBonusPoints.toLocaleString('en-US')} PTS + ${pkg.grantedStims.length} BIO-STIM${pkg.grantedStims.length === 1 ? '' : 'S'}`;
        this.showToast(`EMERGENCY OVERRIDE ACTIVE • ${rewardNote}`);
      }
      this.startInEngineCinematic('genesis_ending_continue_survival', true);
    } else {
      if (pkg && !pkg.alreadyRewarded) {
        this.showToast(`PROTOCOL: GENESIS: COMPLETED • +${pkg.totalBonusPoints.toLocaleString('en-US')} BONUS PTS`);
      }
      this.startInEngineCinematic('genesis_ending_complete_story', true);
    }
    this.refreshGenesisLoreUi();
    this.updateHUD();
  }

  private handleFinalChoiceCinematicFinished(outcome: FinalChoiceOutcome): void {
    this.elFinalCineOverlay?.classList.remove('visible');
    if (outcome === 'complete_story') {
      this.triggerGameOver(true);
      return;
    }

    // CONTINUE SURVIVAL: cleanly return to active survival match at current round without resetting!
    if (this.playerY < -2.0) {
      this.playerX = SURVIVAL_RESUME_EVAC_POS.x;
      this.playerZ = SURVIVAL_RESUME_EVAC_POS.z;
      this.playerY = SURVIVAL_RESUME_EVAC_POS.y + 1.65;
      this.playerVelY = 0;
      this.camera.position.set(this.playerX, this.playerY, this.playerZ);
      this.camera.rotation.set(0, SURVIVAL_RESUME_EVAC_POS.yaw, 0, 'YXZ');
      this.camera.updateMatrixWorld(true);
    }
    this.showToast(`SURVIVAL RESUMED — ROUND ${this.round} • JULIAN IN SAFE ROOM`);
    this.updateHUD();
    this.safeLockPointer();
  }

  private refreshGenesisLoreUi(): void {
    const rec = this.finalChoiceCtrl?.getCompletionRecord() ?? loadGenesisCompletionRecordSync();
    if (this.elLoreGenesisEntry) {
      this.elLoreGenesisEntry.style.display = rec.completed && rec.loreUnlocked ? 'block' : 'none';
    }
    if (this.elLoreGenesisTitle) {
      this.elLoreGenesisTitle.textContent = `${rec.badgeLabel} // ${rec.loreTitle}`;
    }
    if (this.elLoreGenesisBody) {
      this.elLoreGenesisBody.textContent = rec.loreBody;
    }
  }

  private beginRound(r: number, forceSpecial = false): void {
    this.round = r;
    this.roundRepairPointsEarned = 0;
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

  private ensurePointsFeedPool(): void {
    if (this.pointsFeedPool.length > 0 || !this.elPointsFeed) return;
    const poolSize = 16;
    for (let i = 0; i < poolSize; i++) {
      const el = document.createElement('div');
      el.className = 'pts-float';
      this.elPointsFeed.appendChild(el);
      this.pointsFeedPool.push({
        el,
        active: false,
        age: 0,
        duration: 1.0,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        amount: 0,
        category: 'hit',
      });
    }
  }

  private resetPointsFeedback(): void {
    this.displayedPoints = this.points;
    this.lastHudPoints = this.points;
    this.pointsCounterAnimState = 'idle';
    this.pointsCascadeSlot = 0;
    this.lastPointsSpawnTime = -10;
    this.elPoints.textContent = this.points.toLocaleString('en-US');
    this.elPoints.classList.remove('earning', 'spending', 'bump');
    for (const item of this.pointsFeedPool) {
      item.active = false;
      item.age = 0;
      item.el.classList.remove('active');
      item.el.style.opacity = '0';
    }
  }

  private getMaxConcurrentPointFloats(): number {
    return this.settings?.graphics.particleQuality === 'minimal' ? 8 : 16;
  }

  private spawnFloatingPoints(finalAmount: number, category: PointFeedbackCategory): void {
    if (finalAmount === 0) return;
    this.ensurePointsFeedPool();
    if (this.pointsFeedPool.length === 0) return;

    const maxConcurrent = Math.min(this.pointsFeedPool.length, this.getMaxConcurrentPointFloats());

    // Pick first inactive slot within current performance cap, or recycle oldest active slot
    let slot = this.pointsFeedPool.find((p, idx) => idx < maxConcurrent && !p.active);
    if (!slot) {
      let oldest = this.pointsFeedPool[0];
      for (let i = 1; i < maxConcurrent; i++) {
        if (this.pointsFeedPool[i].age > oldest.age) {
          oldest = this.pointsFeedPool[i];
        }
      }
      slot = oldest;
    }

    // Controlled cascade staggering when multiple rewards occur rapidly
    const now = this.timeSurvived;
    const rapid = now - this.lastPointsSpawnTime < 0.42;
    this.lastPointsSpawnTime = now;
    if (rapid) {
      this.pointsCascadeSlot = (this.pointsCascadeSlot + 1) % 5;
    } else {
      this.pointsCascadeSlot = 0;
    }

    const isSpend = finalAmount < 0 || category === 'spend';
    const laneOffsetsX = [0, 56, 16, 72, 32];
    const startX = laneOffsetsX[this.pointsCascadeSlot];
    let startY = isSpend ? 6 : -4;

    // Guarantee clean vertical separation from all active floats so simultaneous rewards never overlap
    for (let pass = 0; pass < 8; pass++) {
      let collided = false;
      for (let i = 0; i < maxConcurrent; i++) {
        const other = this.pointsFeedPool[i];
        if (!other.active || other === slot) continue;
        if (Math.abs(other.x - startX) < 110 && Math.abs(other.y - startY) < 22) {
          startY = isSpend ? Math.max(startY + 22, other.y + 22) : Math.min(startY - 22, other.y - 22);
          collided = true;
          break;
        }
      }
      if (!collided) break;
    }

    // Clamp vertical start so rapid cascades stay in lower-left HUD and never approach crosshair
    startY = Math.max(-150, Math.min(34, startY));

    const isEmphasized = category === 'headshot' || category === 'melee' || category === 'powerup';
    slot.active = true;
    slot.age = 0;
    slot.duration = isSpend ? 0.92 : isEmphasized ? 1.15 : 0.98;
    slot.x = startX;
    slot.y = startY;
    slot.vx = isSpend ? 6 : 12;
    // Uniform upward velocity ensures newer floats never overtake older floats mid-flight
    slot.vy = isSpend ? 22 : -44;
    slot.amount = finalAmount;
    slot.category = category;

    const sign = finalAmount > 0 ? '+' : '';
    const formatted = `${sign}${finalAmount.toLocaleString('en-US')}`;
    const tag =
      category === 'headshot'
        ? '<span class="pts-tag">HS</span>'
        : category === 'melee'
        ? '<span class="pts-tag">MELEE</span>'
        : category === 'repair'
        ? '<span class="pts-tag">REPAIR</span>'
        : category === 'powerup'
        ? '<span class="pts-tag">BONUS</span>'
        : '';

    slot.el.className = `pts-float active cat-${category}`;
    slot.el.innerHTML = `${formatted}${tag}`;
    slot.el.style.opacity = '0';
    slot.el.style.transform = `translate3d(${slot.x.toFixed(1)}px, ${slot.y.toFixed(1)}px, 0) scale(0.82)`;
  }

  private updatePointsFeedback(dt: number): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));

    // 1. Smoothly animate displayed HUD score toward authoritative this.points
    const diff = this.points - this.displayedPoints;
    if (Math.abs(diff) > 0.01) {
      const rate = Math.max(36, Math.abs(diff) * 14.5);
      const step = rate * safeDt;
      if (Math.abs(diff) <= step || safeDt <= 0) {
        this.displayedPoints = this.points;
      } else {
        this.displayedPoints += Math.sign(diff) * step;
      }
      const nextState: 'earning' | 'spending' = diff > 0 ? 'earning' : 'spending';
      if (this.pointsCounterAnimState !== nextState) {
        this.pointsCounterAnimState = nextState;
        this.elPoints.classList.toggle('earning', nextState === 'earning');
        this.elPoints.classList.toggle('spending', nextState === 'spending');
      }
    } else if (this.pointsCounterAnimState !== 'idle') {
      this.displayedPoints = this.points;
      this.pointsCounterAnimState = 'idle';
      this.elPoints.classList.remove('earning', 'spending');
    }

    const roundedDisplay = Math.round(this.displayedPoints);
    if (this.lastHudPoints !== roundedDisplay) {
      this.elPoints.textContent = roundedDisplay.toLocaleString('en-US');
      this.lastHudPoints = roundedDisplay;
    }

    // 2. Step pooled floating point notifications with GPU-composited transforms
    for (let i = 0; i < this.pointsFeedPool.length; i++) {
      const p = this.pointsFeedPool[i];
      if (!p.active) continue;
      p.age += safeDt;
      if (p.age >= p.duration) {
        p.active = false;
        p.el.classList.remove('active');
        p.el.style.opacity = '0';
        continue;
      }
      const t = p.age / p.duration;
      // Gentle deceleration as the number drifts upward/outward
      const drag = Math.max(0.28, 1 - t * 0.72);
      p.x += p.vx * drag * safeDt;
      p.y += p.vy * drag * safeDt;

      // Subtle scale pop on entry, crisp hold, natural fade-out
      let scale = 1.0;
      let opacity = 1.0;
      if (t < 0.14) {
        const u = t / 0.14;
        scale = 0.8 + 0.3 * Math.sin(u * Math.PI * 0.65);
        opacity = Math.min(1, u * 1.4);
      } else if (t < 0.26) {
        const u = (t - 0.14) / 0.12;
        scale = 1.08 - 0.08 * u;
        opacity = 1.0;
      } else if (t > 0.64) {
        const u = (t - 0.64) / 0.36;
        opacity = Math.max(0, 1 - u * u);
        scale = 1.0 - 0.06 * u;
      }

      p.el.style.opacity = opacity.toFixed(3);
      p.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    }
  }

  private addPoints(
    amount: number,
    eligibleForDouble = true,
    category?: PointFeedbackCategory
  ): void {
    const mult = amount > 0 && eligibleForDouble && this.powerUpMgr?.isActive('double_points') ? 2 : 1;
    const finalAmount = amount * mult;
    // Award authoritative points immediately (animation is strictly visual)
    this.points += finalAmount;
    if (finalAmount > 0) this.totalPointsEarned += finalAmount;
    const resolvedCategory: PointFeedbackCategory =
      category ?? (finalAmount < 0 ? 'spend' : finalAmount <= 10 ? 'hit' : 'bonus');
    this.spawnFloatingPoints(finalAmount, resolvedCategory);
  }

  private getOrdnanceLockerCost(): number {
    return this.powerUpMgr?.isActive('fire_sale') ? 10 : this.facility.ordnanceLocker.cost;
  }

  private getPowerUpDropContext(): PowerUpDropContext {
    let damagedWindowsCount = 0;
    let missingPlanksTotal = 0;
    if (this.facility) {
      for (const win of this.facility.windows) {
        const missing = Math.max(0, win.maxPlanks - win.planks);
        if (missing > 0) {
          damagedWindowsCount += 1;
          missingPlanksTotal += missing;
        }
      }
    }
    return {
      damagedWindowsCount,
      missingPlanksTotal,
      ordnanceRelocated: Boolean(this.facility && this.facility.ordnanceLocker.totalRelocations > 0),
    };
  }

  private maybeDropPowerUpFromKill(canDrop: boolean, pos: THREE.Vector3): void {
    if (!canDrop || !this.powerUpMgr) return;
    const dropped = this.powerUpMgr.tryRollDropAt(pos.x, pos.z, this.getPowerUpDropContext());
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
        this.addPoints(400, true, 'powerup');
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
        this.addPoints(200, true, 'powerup');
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
    const mobileActive = this.mobileCtrl?.isActive() ?? false;
    const holdingObjective =
      this.lastMobileInteraction.visible &&
      this.lastMobileInteraction.holdMode &&
      (this.isActionHeld('interact') || (mobileActive && this.mobileCtrl.interactHeld));
    if (
      this.screen !== 'playing' ||
      this.downed ||
      this.lastStandActive ||
      this.diving ||
      this.reloading ||
      this.meleeAnimTimer > 0 ||
      this.grenadeAnimTimer > 0 ||
      this.cookingFrag ||
      this.adsOverride ||
      this.adsBlend > 0.15 ||
      holdingObjective ||
      !this.loadout[this.activeSlot]
    ) {
      return false;
    }
    const activeW = this.loadout[this.activeSlot];
    this.inspectDuration = getWeaponInspectDuration(activeW.id);
    this.inspectTimer = this.inspectDuration;
    if (activeW && isXr9Weapon(activeW.id)) {
      this.sound.playXr9Inspect();
    }
    return true;
  }

  private enterLastStand(explosiveVariant: boolean): void {
    this.downed = true;
    this.mobileCtrl?.clearAllInputs();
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
      this.viewmodelMesh = buildDualPistolMesh(this.lastStandExplosive, false);
      this.viewmodelPivot.add(this.viewmodelMesh);
      this.muzzleFlashMesh.visible = false;
      return;
    }
    const inst = this.loadout[this.activeSlot];
    if (!inst) {
      this.muzzleFlashMesh.visible = false;
      return;
    }
    this.viewmodelMesh = buildWeaponMesh(inst.id, inst.overclocked, false, this.settings.graphics.preset);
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
      xr9_resonance: -0.64,
      xr9_borealis: -0.65,
      xr9_voltaic: -0.70,
      xr9_helios: -0.65,
      xr9_singularity: -0.69,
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
              this.addPoints(meleeDef.hitPoints, true, 'melee');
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
      this.addPoints(30, true, 'bonus');
    }

    if (res.killed) {
      this.kills += 1;
      this.meleeKills += 1;
      const killBonus =
        res.enemyType === 'armored_unit' ? 200 : res.enemyType === 'agile_subject' ? 140 : meleeDef.killPoints;
      this.addPoints(killBonus, true, 'melee');
      if (res.enemyType === 'ember_hound') {
        this.lastHoundKillPos = res.pos.clone();
        this.spawnImpactSparks(new THREE.Vector3(res.pos.x, 0.55, res.pos.z), 0xff6e1a, 14);
      }
      this.onQuestEnemyEliminated(res.pos);
      this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
    } else {
      this.addPoints(meleeDef.hitPoints, true, 'melee');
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
    this.reloadMagSeatPlayed = false;
    this.inspectTimer = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    const nextInst = this.loadout[this.activeSlot];
    const handling = nextInst ? getWeaponHandlingProfile(nextInst.id) : null;
    this.weaponDrawDuration = handling ? handling.drawDuration : 0.20;
    this.fireCooldown = Math.min(0.22, this.weaponDrawDuration);
    this.weaponDrawTimer = this.weaponDrawDuration;
    this.rebuildViewmodel();
    if (nextInst && isXr9Weapon(nextInst.id)) {
      this.sound.playXr9Charge(getXr9Variant(nextInst.id));
    }
  }

  private giveWeapon(weaponId: WeaponId, overclocked = false): void {
    const isXr9 = isXr9Weapon(weaponId);
    const effectiveOverclocked = isXr9 ? false : overclocked;
    if (weaponId === 'm9_pistol' && effectiveOverclocked) {
      this.startingPistolOverclocked = true;
    }
    const existingIdx = this.loadout.findIndex((w) => w.id === weaponId);
    if (existingIdx !== -1) {
      const w = this.loadout[existingIdx];
      if (effectiveOverclocked) w.overclocked = true;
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
    const inst = createWeaponInstance(weaponId, effectiveOverclocked);
    // Prevent carrying multiple XR-9 variants simultaneously: upgrade/swap replaces existing XR-9 slot
    const existingOtherXr9Idx = isXr9 ? this.loadout.findIndex((w) => isXr9Weapon(w.id)) : -1;
    const maxSlots = this.getMaxWeaponSlots();
    if (existingOtherXr9Idx !== -1) {
      this.loadout[existingOtherXr9Idx] = inst;
      this.activeSlot = existingOtherXr9Idx;
    } else if (this.loadout.length < maxSlots) {
      this.loadout.push(inst);
      this.activeSlot = this.loadout.length - 1;
    } else {
      this.loadout[this.activeSlot] = inst;
    }
    this.reloading = false;
    this.reloadTimer = 0;
    this.reloadMagSeatPlayed = false;
    this.inspectTimer = 0;
    this.burstRemaining = 0;
    this.burstTimer = 0;
    this.weaponDrawDuration = getWeaponHandlingProfile(weaponId).drawDuration;
    this.weaponDrawTimer = this.weaponDrawDuration;
    this.rebuildViewmodel();
    if (isXr9) {
      this.sound.playXr9Charge(getXr9Variant(weaponId));
    }
  }

  private giveWeaponInstance(inst: WeaponInstance): void {
    if (inst.id === 'm9_pistol' && inst.overclocked) {
      this.startingPistolOverclocked = true;
    }
    const existingIdx = this.loadout.findIndex((w) => w.id === inst.id);
    if (existingIdx !== -1) {
      const existing = this.loadout[existingIdx];
      existing.overclocked = existing.overclocked || inst.overclocked;
      const stats = this.getStatsFor(existing);
      existing.mag = Math.min(stats.magSize, Math.max(existing.mag, inst.mag));
      existing.reserve = Math.min(stats.reserveMax, Math.max(existing.reserve, inst.reserve));
      this.activeSlot = existingIdx;
    } else {
      const maxSlots = this.getMaxWeaponSlots();
      if (this.loadout.length < maxSlots) {
        this.loadout.push(inst);
        this.activeSlot = this.loadout.length - 1;
      } else {
        this.activeSlot = Math.max(0, Math.min(this.activeSlot, this.loadout.length - 1));
        this.loadout[this.activeSlot] = inst;
      }
    }
    if (!this.downed && !this.lastStandActive) {
      this.reloading = false;
      this.reloadTimer = 0;
      this.reloadMagSeatPlayed = false;
      this.inspectTimer = 0;
      this.burstRemaining = 0;
      this.burstTimer = 0;
      this.weaponDrawDuration = getWeaponHandlingProfile(inst.id).drawDuration;
      this.weaponDrawTimer = this.weaponDrawDuration;
    }
    this.rebuildViewmodel();
  }

  private tryStartReload(): void {
    if (this.reloading || this.diving || this.meleeAnimTimer > 0 || this.grenadeAnimTimer > 0 || this.cookingFrag) return;
    this.inspectTimer = 0;
    if (this.downed && this.lastStandActive) {
      if (this.lastStandMag >= this.lastStandMagSize || (!this.devUnlimitedAmmo && this.lastStandReserve <= 0)) return;
      this.reloading = true;
      this.reloadMagSeatPlayed = false;
      this.reloadDurationTotal = this.lastStandExplosive ? 1.85 : 1.55;
      this.reloadTimer = this.reloadDurationTotal;
      this.sound.playReloadStart('pistol');
      return;
    }
    const inst = this.loadout[this.activeSlot];
    if (!inst) return;
    const stats = this.getStatsFor(inst);
    if (inst.mag >= stats.magSize || (!this.devUnlimitedAmmo && inst.reserve <= 0)) return;
    this.reloading = true;
    this.reloadMagSeatPlayed = false;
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
      this.sound.playReloadStart(stats.def.category);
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
    } else if (!isDownedDual && inst && inst.mag === 0 && inst.reserve > 0 && !this.devUnlimitedAmmo) {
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
      lightColor: primaryColor,
      lightIntensity: upgraded ? 10.0 : 7.5,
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
    // Strictly prevent shooting while reloading, inspecting, mid-dive, meleeing, cooking/throwing a grenade, or unarmed
    if (
      this.reloading ||
      this.inspectTimer > 0 ||
      this.diving ||
      (!isBurstFollowup && this.fireCooldown > 0) ||
      this.meleeAnimTimer > 0 ||
      this.grenadeAnimTimer > 0 ||
      this.cookingFrag
    ) {
      return emptyResult;
    }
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

    // Experimental Prototype bespoke projectile mechanics (Cryo-Vortex, Singularity Rift, Vortex Pulse Pistol & XR-9 + 4 Upgrade Variants)
    const protoCfg = getPrototypeConfig(inst.id);
    const isXr9Mechanic =
      protoCfg &&
      (protoCfg.mechanic === 'xr9_bolt' ||
        protoCfg.mechanic === 'xr9_borealis' ||
        protoCfg.mechanic === 'xr9_voltaic' ||
        protoCfg.mechanic === 'xr9_helios' ||
        protoCfg.mechanic === 'xr9_singularity');
    if (
      protoCfg &&
      (protoCfg.mechanic === 'cryo_orb' ||
        protoCfg.mechanic === 'singularity_orb' ||
        protoCfg.mechanic === 'vortex_pulse_orb' ||
        isXr9Mechanic)
    ) {
      let sx = 0;
      let sy = 0;
      if (isXr9Mechanic && spread > 0) {
        const r = Math.sqrt(Math.random()) * spread;
        const ang = Math.random() * Math.PI * 2;
        sx = Math.cos(ang) * r;
        sy = Math.sin(ang) * r;
      }
      const camDir = new THREE.Vector3(sx, sy, -1).normalize().applyQuaternion(this.camera.quaternion).normalize();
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

      let emittedCount = 1;
      if (protoCfg.mechanic === 'cryo_orb') {
        this.spawnCryoOrb(muzzleWorld, aimDir, stats.damage, inst.overclocked);
      } else if (protoCfg.mechanic === 'singularity_orb') {
        this.spawnSingularityOrb(muzzleWorld, aimDir, stats.damage, inst.overclocked);
      } else if (isXr9Mechanic) {
        const variant = getXr9Variant(inst.id);
        if (variant === 'borealis') {
          // Borealis fires concentrated cryogenic shards in a controlled 5-shard cone (1 center + 4 surrounding)
          emittedCount = XR9_BOREALIS_SHARD_COUNT;
          const shardRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
          const shardUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
          const coneOffsets: Array<[number, number]> = [
            [0, 0],
            [XR9_BOREALIS_CONE_SPREAD, 0.018],
            [-XR9_BOREALIS_CONE_SPREAD, 0.018],
            [0.032, -XR9_BOREALIS_CONE_SPREAD * 0.72],
            [-0.032, XR9_BOREALIS_CONE_SPREAD * 0.72],
          ];
          const perShardDamage = Math.max(1, Math.round(stats.damage * 0.42));
          for (let s = 0; s < emittedCount; s++) {
            const [ox, oy] = coneOffsets[s] ?? [0, 0];
            const shardDir = aimDir
              .clone()
              .addScaledVector(shardRight, ox)
              .addScaledVector(shardUp, oy)
              .normalize();
            this.spawnXr9Bolt(
              muzzleWorld,
              shardDir,
              perShardDamage,
              stats.headshotMult,
              stats.effectiveRange,
              stats.maxFalloffRange,
              stats.minDamageMult,
              'borealis',
              inst.id as Xr9WeaponId
            );
          }
        } else {
          this.spawnXr9Bolt(
            muzzleWorld,
            aimDir,
            stats.damage,
            stats.headshotMult,
            stats.effectiveRange,
            stats.maxFalloffRange,
            stats.minDamageMult,
            variant,
            inst.id as Xr9WeaponId
          );
        }
      } else {
        this.spawnVortexPulseOrb(muzzleWorld, aimDir, stats.damage, inst.overclocked);
      }
      if (inst.mag === 0 && inst.reserve > 0 && !this.devUnlimitedAmmo) {
        this.burstRemaining = 0;
        this.burstTimer = 0;
        this.tryStartReload();
      }
      return { fired: true, hits: [], totalDamage: 0, pelletCount: emittedCount, blockedByWall: false };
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
            this.addPoints(10, true, 'hit');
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
            this.addPoints(30, true, 'bonus');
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
            this.addPoints(killPts, true, entry.isHead || res.weakPointHit ? 'headshot' : 'kill');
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
                this.addPoints(10, true, 'hit');
                const cPt = new THREE.Vector3(
                  ct.root.position.x,
                  ct.isCrawler ? 0.35 : ct.type === 'ember_hound' ? 0.55 : 1.15,
                  ct.root.position.z
                );
                this.spawnTracer(entry.point, cPt, 0xb85cff);
                this.spawnImpactSparks(cPt, 0x38f2ff, 5);
                if (cRes.killed) {
                  this.kills += 1;
                  this.addPoints(60, true, 'kill');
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
            const dmgPayload = {
              rawDamage: Math.max(1, Math.round(rawDmg)),
              category: WEAPON_DEFS[inst.id].category as BossDamageCategory,
              weakSpotId,
              hitPoint: chosenHit.point,
              overclocked: inst.overclocked,
              instaKillActive: instaKill,
              weaponId: inst.id,
            };
            const bRes =
              this.overloadedCtrl?.getStage() === 'active'
                ? this.overloadedCtrl.applyBossDamage(dmgPayload)
                : this.ascendantCtrl?.getStage() === 'active'
                  ? this.ascendantCtrl.applyBossDamage(dmgPayload)
                  : this.bossMgr.applyDamage(dmgPayload);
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
    if (!inst || !isPrototypeWeapon(inst.id) || isXr9Weapon(inst.id)) return false;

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

    const speed = overclocked ? 26.0 : 21.0;
    const baseRadius = this.prototypeTuning.cryoAoeRadius;
    const baseDur = this.prototypeTuning.cryoFreezeDuration;
    this.prototypeProjectiles.push({
      kind: 'cryo_orb',
      mesh: g,
      lightColor: coreColor,
      lightIntensity: overclocked ? 9.0 : 6.5,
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
      lightColor: overclocked ? 0xff5ce6 : 0xb84dff,
      lightIntensity: 10,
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
      lightColor: coreColor,
      lightIntensity: overclocked ? 11.0 : 8.0,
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
      const playerChest = new THREE.Vector3(this.playerX, this.playerY - 0.35, this.playerZ);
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

  private xr9BoltCoreGeo: THREE.CylinderGeometry | null = null;
  private xr9BoltHaloGeo: THREE.CylinderGeometry | null = null;
  private xr9BoltMats = new Map<Xr9VariantId, { core: THREE.MeshBasicMaterial; halo: THREE.MeshBasicMaterial }>();
  private xr9ZoneRingGeo: THREE.RingGeometry | null = null;
  private xr9ZoneDiscGeo: THREE.CircleGeometry | null = null;
  private xr9ThermalOuterMat: THREE.MeshBasicMaterial | null = null;
  private xr9ThermalInnerMat: THREE.MeshBasicMaterial | null = null;
  private xr9GravityRingGeo: THREE.TorusGeometry | null = null;
  private xr9GravityCoreGeo: THREE.OctahedronGeometry | null = null;
  private xr9GravityOuterMat: THREE.MeshBasicMaterial | null = null;
  private xr9GravityCoreMat: THREE.MeshBasicMaterial | null = null;

  private getXr9BoltMaterials(variant: Xr9VariantId): { core: THREE.MeshBasicMaterial; halo: THREE.MeshBasicMaterial } {
    const cached = this.xr9BoltMats.get(variant);
    if (cached) return cached;
    const coreHex =
      variant === 'borealis'
        ? 0xe8fbff
        : variant === 'voltaic'
        ? 0xfff4b0
        : variant === 'helios'
        ? 0xffe4a0
        : variant === 'singularity'
        ? 0xead6ff
        : 0xdffbff;
    const haloHex =
      variant === 'borealis'
        ? 0x6ce8ff
        : variant === 'voltaic'
        ? 0x4ca8ff
        : variant === 'helios'
        ? 0xff7b29
        : variant === 'singularity'
        ? 0xa462ff
        : 0x58d8e8;
    const pair = {
      core: new THREE.MeshBasicMaterial({ color: coreHex }),
      halo: new THREE.MeshBasicMaterial({
        color: haloHex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
    };
    this.xr9BoltMats.set(variant, pair);
    return pair;
  }

  private acquireXr9BoltMesh(variant: Xr9VariantId): THREE.Group {
    const mats = this.getXr9BoltMaterials(variant);
    const recycled = this.xr9BoltPool.pop();
    if (recycled) {
      const c = recycled.children[0] as THREE.Mesh | undefined;
      const h = recycled.children[1] as THREE.Mesh | undefined;
      if (c) c.material = mats.core;
      if (h) h.material = mats.halo;
      const scale = variant === 'borealis' ? 0.72 : variant === 'helios' || variant === 'singularity' ? 1.35 : 1.0;
      recycled.scale.setScalar(scale);
      recycled.visible = true;
      return recycled;
    }
    if (!this.xr9BoltCoreGeo) {
      this.xr9BoltCoreGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6);
      this.xr9BoltCoreGeo.rotateX(Math.PI / 2);
      this.xr9BoltHaloGeo = new THREE.CylinderGeometry(0.032, 0.022, 0.52, 6);
      this.xr9BoltHaloGeo.rotateX(Math.PI / 2);
    }
    const g = new THREE.Group();
    const core = new THREE.Mesh(this.xr9BoltCoreGeo, mats.core);
    const halo = new THREE.Mesh(this.xr9BoltHaloGeo!, mats.halo);
    g.add(core, halo);
    const scale = variant === 'borealis' ? 0.72 : variant === 'helios' || variant === 'singularity' ? 1.35 : 1.0;
    g.scale.setScalar(scale);
    this.scene.add(g);
    return g;
  }

  private releaseXr9BoltMesh(mesh: THREE.Group): void {
    mesh.visible = false;
    if (this.xr9BoltPool.length < 24) {
      this.xr9BoltPool.push(mesh);
    } else {
      this.scene.remove(mesh);
    }
  }

  private acquireXr9ThermalZoneMesh(): THREE.Group {
    const recycled = this.xr9ThermalZonePool.pop();
    if (recycled) {
      recycled.visible = true;
      return recycled;
    }
    if (!this.xr9ZoneRingGeo) {
      this.xr9ZoneRingGeo = new THREE.RingGeometry(0.76, 1.0, 20);
      this.xr9ZoneRingGeo.rotateX(-Math.PI / 2);
      this.xr9ZoneDiscGeo = new THREE.CircleGeometry(0.76, 18);
      this.xr9ZoneDiscGeo.rotateX(-Math.PI / 2);
      this.xr9ThermalOuterMat = new THREE.MeshBasicMaterial({
        color: 0xff6e1c,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.xr9ThermalInnerMat = new THREE.MeshBasicMaterial({
        color: 0xffa838,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    }
    const g = new THREE.Group();
    const outer = new THREE.Mesh(this.xr9ZoneRingGeo, this.xr9ThermalOuterMat!);
    const inner = new THREE.Mesh(this.xr9ZoneDiscGeo!, this.xr9ThermalInnerMat!);
    inner.position.y = 0.01;
    g.add(outer, inner);
    this.scene.add(g);
    return g;
  }

  private releaseXr9ThermalZoneMesh(mesh: THREE.Group): void {
    mesh.visible = false;
    if (this.xr9ThermalZonePool.length < XR9_HELIOS_MAX_ACTIVE_ZONES + 2) {
      this.xr9ThermalZonePool.push(mesh);
    } else {
      this.scene.remove(mesh);
    }
  }

  private acquireXr9GravityPulseMesh(): THREE.Group {
    const recycled = this.xr9GravityPulsePool.pop();
    if (recycled) {
      recycled.visible = true;
      return recycled;
    }
    if (!this.xr9GravityRingGeo) {
      this.xr9GravityRingGeo = new THREE.TorusGeometry(0.85, 0.06, 8, 22);
      this.xr9GravityCoreGeo = new THREE.OctahedronGeometry(0.28, 1);
      this.xr9GravityOuterMat = new THREE.MeshBasicMaterial({
        color: 0xa462ff,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      });
      this.xr9GravityCoreMat = new THREE.MeshBasicMaterial({
        color: 0x2a0e4f,
        transparent: true,
        opacity: 0.85,
      });
    }
    const g = new THREE.Group();
    const ringA = new THREE.Mesh(this.xr9GravityRingGeo, this.xr9GravityOuterMat!);
    ringA.rotation.x = Math.PI / 2;
    const ringB = new THREE.Mesh(this.xr9GravityRingGeo, this.xr9GravityOuterMat!);
    ringB.scale.setScalar(0.68);
    const core = new THREE.Mesh(this.xr9GravityCoreGeo!, this.xr9GravityCoreMat!);
    g.add(ringA, ringB, core);
    this.scene.add(g);
    return g;
  }

  private releaseXr9GravityPulseMesh(mesh: THREE.Group): void {
    mesh.visible = false;
    if (this.xr9GravityPulsePool.length < XR9_SINGULARITY_MAX_ACTIVE_PULSES + 2) {
      this.xr9GravityPulsePool.push(mesh);
    } else {
      this.scene.remove(mesh);
    }
  }

  private spawnXr9HeliosThermalZone(impactPt: THREE.Vector3): void {
    // Strictly cap active thermal zones (never allow infinite damage zones)
    while (this.xr9ThermalZones.length >= XR9_HELIOS_MAX_ACTIVE_ZONES) {
      const oldest = this.xr9ThermalZones.shift();
      if (oldest) this.releaseXr9ThermalZoneMesh(oldest.mesh);
    }
    const groundY = this.facility.getSurfaceHeightAt(impactPt.x, impactPt.z);
    const mesh = this.acquireXr9ThermalZoneMesh();
    mesh.position.set(impactPt.x, groundY + 0.04, impactPt.z);
    mesh.scale.set(XR9_HELIOS_ZONE_RADIUS, 1, XR9_HELIOS_ZONE_RADIUS);
    this.xr9ThermalZones.push({
      x: impactPt.x,
      y: groundY,
      z: impactPt.z,
      radius: XR9_HELIOS_ZONE_RADIUS,
      life: XR9_HELIOS_ZONE_DURATION,
      maxLife: XR9_HELIOS_ZONE_DURATION,
      tickTimer: 0.08, // First burn tick applies promptly on zone creation
      mesh,
    });
  }

  private spawnXr9SingularityPulse(impactPt: THREE.Vector3): void {
    // Strictly cap active gravity pulses (never allow unbounded gravity effects)
    while (this.xr9GravityPulses.length >= XR9_SINGULARITY_MAX_ACTIVE_PULSES) {
      const oldest = this.xr9GravityPulses.shift();
      if (oldest) this.releaseXr9GravityPulseMesh(oldest.mesh);
    }
    const groundY = this.facility.getSurfaceHeightAt(impactPt.x, impactPt.z);
    const mesh = this.acquireXr9GravityPulseMesh();
    mesh.position.set(impactPt.x, groundY + 0.85, impactPt.z);
    mesh.scale.setScalar(1.0);
    this.xr9GravityPulses.push({
      x: impactPt.x,
      y: groundY,
      z: impactPt.z,
      pullRadius: XR9_SINGULARITY_PULL_RADIUS,
      shockwaveRadius: XR9_SINGULARITY_SHOCKWAVE_RADIUS,
      life: XR9_SINGULARITY_PULL_DURATION,
      maxLife: XR9_SINGULARITY_PULL_DURATION,
      tickTimer: 0.25,
      mesh,
    });
  }

  private updateXr9PersistentEffects(dt: number): void {
    const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
    const isMinimal = this.settings.graphics.particleQuality === 'minimal';

    // 1. Update Helios Thermal-Plasma Zones (~4s localized area denial)
    for (let i = this.xr9ThermalZones.length - 1; i >= 0; i--) {
      const zone = this.xr9ThermalZones[i];
      zone.life -= dt;
      zone.tickTimer -= dt;
      const fadeRatio = Math.max(0.15, Math.min(1, zone.life / Math.max(0.1, zone.maxLife)));
      zone.mesh.rotation.y += dt * 1.1;
      const pulse = 1.0 + Math.sin(this.timeSurvived * 9.0 + i) * 0.04;
      zone.mesh.scale.set(zone.radius * pulse, 1, zone.radius * pulse);

      if (zone.tickTimer <= 0) {
        zone.tickTimer = XR9_HELIOS_ZONE_TICK_INTERVAL;
        const targets = this.zombieMgr.findNearbyLivingZombies(new Set(), zone.x, zone.z, zone.radius, 18);
        if (targets.length > 0) {
          this.sound.playXr9HeliosTick();
        }
        for (const z of targets) {
          const mult = computeXr9EnemyDamageMult('helios', z.type, 'zone_or_shockwave');
          const tickDmg = Math.max(1, Math.round(XR9_HELIOS_ZONE_TICK_DAMAGE * mult));
          const res = this.zombieMgr.applyDamage(z.id, tickDmg, false, 0.08, instaKill);
          if (res.hit) {
            this.addPoints(10, true, 'hit');
            if (res.killed) {
              this.kills += 1;
              const killPts =
                res.enemyType === 'armored_unit' ? 150 : res.enemyType === 'agile_subject' ? 100 : 60;
              this.addPoints(killPts, true, 'kill');
              if (res.enemyType === 'ember_hound') {
                this.lastHoundKillPos = res.pos.clone();
              }
              this.onQuestEnemyEliminated(res.pos);
              this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
            }
          }
        }
        if (!isMinimal && fadeRatio > 0.25) {
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.random() * zone.radius * 0.72;
          this.spawnImpactSparks(
            new THREE.Vector3(zone.x + Math.cos(ang) * dist, zone.y + 0.18, zone.z + Math.sin(ang) * dist),
            0xff8c2b,
            2
          );
        }
      }

      if (zone.life <= 0) {
        this.releaseXr9ThermalZoneMesh(zone.mesh);
        this.xr9ThermalZones.splice(i, 1);
      }
    }

    // 2. Update Singularity Gravity-Shear Pulses (~1.5s pull -> high-penetration resonance shockwave)
    for (let i = this.xr9GravityPulses.length - 1; i >= 0; i--) {
      const pulse = this.xr9GravityPulses[i];
      pulse.life -= dt;
      pulse.tickTimer -= dt;

      // Animate counter-rotating shear rings
      pulse.mesh.rotation.y += dt * 4.5;
      if (pulse.mesh.children[1]) {
        pulse.mesh.children[1].rotation.x += dt * 5.8;
        pulse.mesh.children[1].rotation.z -= dt * 3.6;
      }
      const progress = 1 - Math.max(0, pulse.life / Math.max(0.1, pulse.maxLife));
      const scale = 0.85 + Math.sin(progress * Math.PI) * 0.45;
      pulse.mesh.scale.setScalar(scale);

      // Pull eligible nearby enemies inward; Armored Units resist pull; Agile Test Subject lunges are interrupted
      this.zombieMgr.pullZombiesToward(
        pulse.x,
        pulse.z,
        pulse.pullRadius,
        XR9_SINGULARITY_PULL_SPEED,
        dt,
        this.facility.colliders,
        this.openDoors,
        { armoredResistsPull: true, interruptAgileLunge: true }
      );

      if (pulse.tickTimer <= 0 && pulse.life > 0) {
        pulse.tickTimer = XR9_SINGULARITY_TICK_INTERVAL;
        const pullTargets = this.zombieMgr.findNearbyLivingZombies(new Set(), pulse.x, pulse.z, pulse.pullRadius, 16);
        for (const z of pullTargets) {
          const mult = computeXr9EnemyDamageMult('singularity', z.type, 'direct');
          const tickDmg = Math.max(1, Math.round(XR9_SINGULARITY_TICK_DAMAGE * mult));
          const res = this.zombieMgr.applyDamage(z.id, tickDmg, false, 0.14, instaKill);
          if (res.hit && res.killed) {
            this.kills += 1;
            const killPts =
              res.enemyType === 'armored_unit' ? 150 : res.enemyType === 'agile_subject' ? 100 : 60;
            this.addPoints(killPts, true, 'kill');
            this.onQuestEnemyEliminated(res.pos);
            this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
          }
        }
      }

      if (pulse.life <= 0) {
        // High-penetration resonance shockwave at end of 1.5s compression
        const centerVec = new THREE.Vector3(pulse.x, pulse.y + 0.65, pulse.z);
        this.sound.playXr9SingularityShockwave();
        this.vfxMgr?.spawnSurfaceImpact(centerVec, null, 'energy', 0xa462ff);
        this.spawnImpactSparks(centerVec, 0xc88aff, isMinimal ? 4 : 12);

        const waveTargets = this.zombieMgr.findNearbyLivingZombies(
          new Set(),
          pulse.x,
          pulse.z,
          pulse.shockwaveRadius,
          24
        );
        for (const z of waveTargets) {
          const mult = computeXr9EnemyDamageMult('singularity', z.type, 'zone_or_shockwave');
          const waveDmg = Math.max(1, Math.round(XR9_SINGULARITY_SHOCKWAVE_DAMAGE * mult));
          const res = this.zombieMgr.applyDamage(
            z.id,
            waveDmg,
            false,
            0.55,
            instaKill,
            false,
            z.type === 'armored_unit'
              ? { armorBonusMult: 1.45, armorBypassRatio: XR9_SINGULARITY_ARMORED_BYPASS_RATIO }
              : undefined
          );
          if (res.hit) {
            this.addPoints(10, true, 'hit');
            if (res.armorBrokenNow) this.addPoints(30, true, 'bonus');
            if (res.killed) {
              this.kills += 1;
              const killPts =
                res.enemyType === 'armored_unit' ? 150 : res.enemyType === 'agile_subject' ? 100 : 60;
              this.addPoints(killPts, true, 'kill');
              if (res.enemyType === 'ember_hound') {
                this.lastHoundKillPos = res.pos.clone();
              }
              this.onQuestEnemyEliminated(res.pos);
              this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
            }
          }
        }

        if (this.bossMgr) {
          this.bossMgr.applyExplosiveDamage(
            pulse.x,
            pulse.z,
            pulse.shockwaveRadius,
            XR9_SINGULARITY_SHOCKWAVE_DAMAGE,
            'resonance' as BossDamageCategory,
            instaKill
          );
        }

        this.releaseXr9GravityPulseMesh(pulse.mesh);
        this.xr9GravityPulses.splice(i, 1);
      }
    }
  }

  private spawnXr9Bolt(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    damage: number,
    headshotMult: number,
    effectiveRange: number,
    maxFalloffRange: number,
    minDamageMult: number,
    variant: Xr9VariantId = 'base',
    weaponId: Xr9WeaponId = XR9_WEAPON_ID
  ): void {
    const meta = XR9_VARIANT_META[weaponId];
    const speed =
      variant === 'borealis'
        ? XR9_BOREALIS_BOLT_SPEED
        : variant === 'voltaic'
        ? XR9_VOLTAIC_BOLT_SPEED
        : variant === 'helios'
        ? XR9_HELIOS_BOLT_SPEED
        : variant === 'singularity'
        ? XR9_SINGULARITY_BOLT_SPEED
        : XR9_BOLT_SPEED;
    const life =
      variant === 'borealis'
        ? XR9_BOREALIS_BOLT_LIFE
        : variant === 'voltaic'
        ? XR9_VOLTAIC_BOLT_LIFE
        : variant === 'helios'
        ? XR9_HELIOS_BOLT_LIFE
        : variant === 'singularity'
        ? XR9_SINGULARITY_BOLT_LIFE
        : XR9_BOLT_MAX_LIFE;

    const mesh = this.acquireXr9BoltMesh(variant);
    mesh.position.copy(origin);
    mesh.lookAt(origin.x + dir.x, origin.y + dir.y, origin.z + dir.z);

    this.prototypeProjectiles.push({
      kind: 'xr9_bolt',
      variant,
      weaponId,
      mesh,
      pooled: true,
      lightColor: meta.accentHex,
      lightIntensity: 0, // Zero extra dynamic light overhead — relies on emissive bolt + pooled VFX
      pos: origin.clone(),
      origin: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      life,
      damage,
      headshotMult,
      effectiveRange,
      maxFalloffRange,
      minDamageMult,
      trailTimer: 0,
    });
  }

  private resolveXr9BoltImpact(
    proj: Xr9BoltProjectile,
    hitObj: THREE.Object3D | null,
    impactPt: THREE.Vector3,
    solidTargets: THREE.Object3D[]
  ): void {
    const variant = proj.variant;
    const meta = XR9_VARIANT_META[proj.weaponId];
    const travelDist = proj.origin.distanceTo(impactPt);
    const rangeFalloff = computeRangeFalloff(
      travelDist,
      proj.effectiveRange,
      proj.maxFalloffRange,
      proj.minDamageMult
    );
    const instaKill = Boolean(this.powerUpMgr?.isActive('insta_kill'));
    const isMinimal = this.settings.graphics.particleQuality === 'minimal';

    // Variant-specific pooled impact VFX (zero dynamic light creation)
    this.vfxMgr?.spawnSurfaceImpact(impactPt, null, 'energy', meta.accentHex);
    this.spawnImpactSparks(impactPt, meta.accentHex, isMinimal ? 2 : variant === 'borealis' ? 3 : 5);
    this.sound.playXr9Impact(variant);

    // Helios & Singularity always deploy their localized field on impact (world or enemy)
    if (variant === 'helios') {
      this.spawnXr9HeliosThermalZone(impactPt);
    } else if (variant === 'singularity') {
      this.spawnXr9SingularityPulse(impactPt);
    }

    const shotHits: ShotHitRecord[] = [];
    let totalDamage = 0;
    let anyHeadshot = false;
    let anyHeadshotKill = false;
    let anyHit = false;

    const bossWeakSpotId = (hitObj?.userData?.bossWeakSpotId as string | null) ?? null;
    const isBossHit = Boolean(hitObj && (hitObj.userData?.bossHitbox || hitObj.userData?.isBossHitbox || bossWeakSpotId));

    if (isBossHit && this.bossMgr) {
      const dmg = Math.max(1, Math.round(proj.damage * rangeFalloff));
      const xr9Payload = {
        rawDamage: dmg,
        category: 'resonance' as BossDamageCategory,
        weakSpotId: bossWeakSpotId,
        hitPoint: impactPt,
        weaponId: proj.weaponId,
      };
      const bRes =
        this.overloadedCtrl?.getStage() === 'active'
          ? this.overloadedCtrl.applyBossDamage(xr9Payload)
          : this.ascendantCtrl?.getStage() === 'active'
            ? this.ascendantCtrl.applyBossDamage(xr9Payload)
            : this.bossMgr.applyDamage(xr9Payload);
      if (bRes.hit) {
        anyHit = true;
        totalDamage += bRes.appliedDamage;
        if (bRes.weakSpotHit) anyHeadshot = true;
        this.addPoints(bRes.weakSpotHit ? 25 : 15, true, 'hit');
        shotHits.push({
          zombieId: -999,
          damage: bRes.appliedDamage,
          headshot: bRes.weakSpotHit,
          killed: bRes.killed,
          penetrationIndex: 0,
          pelletIndex: 0,
          distance: Number(travelDist.toFixed(2)),
        });
      }
    } else if (hitObj && typeof hitObj.userData?.zombieId === 'number') {
      const zombieId = hitObj.userData.zombieId as number;
      const isHead = Boolean(hitObj.userData.isHead);
      const isWeakPoint = Boolean(hitObj.userData.isWeakPoint);
      const targetZombie = this.zombieMgr.zombies.find((z) => z.id === zombieId);
      const enemyType = targetZombie?.type ?? 'standard';
      const classMult = computeXr9EnemyDamageMult(variant, enemyType, 'direct');

      let staggerDuration: number | undefined;
      if (variant === 'base') {
        staggerDuration = enemyType === 'standard' ? XR9_STANDARD_STAGGER_DURATION : undefined;
      } else if (variant === 'voltaic') {
        staggerDuration = XR9_VOLTAIC_STUN_PRIMARY;
      } else if (variant === 'borealis') {
        staggerDuration = enemyType === 'standard' || enemyType === 'agile_subject' ? 0.34 : 0.16;
      } else if (variant === 'singularity') {
        staggerDuration = enemyType === 'armored_unit' ? 0.22 : 0.44;
      }

      const armorOpts =
        variant === 'voltaic' && enemyType === 'armored_unit'
          ? { armorBonusMult: XR9_VOLTAIC_ARMOR_SHRED_MULT, armorBypassRatio: 0.30 }
          : undefined;

      const baseDmg = (isHead ? proj.damage * proj.headshotMult : proj.damage) * classMult;
      const primaryDmg = Math.max(1, Math.round(baseDmg * rangeFalloff));
      const res = this.zombieMgr.applyDamage(
        zombieId,
        primaryDmg,
        isHead,
        staggerDuration,
        instaKill,
        isWeakPoint,
        armorOpts
      );

      if (res.hit) {
        anyHit = true;
        totalDamage += res.appliedDamage;
        if (res.weakPointHit) anyHeadshot = true;
        this.addPoints(10, true, 'hit');
        if (res.armorBrokenNow) {
          this.addPoints(30, true, 'bonus');
        }

        // BOREALIS: Cryo chill / freeze + restrained shattering effect on follow-up hit against frozen targets
        if (variant === 'borealis') {
          if (res.wasFrozen) {
            this.zombieMgr.consumeFreezeShatter(zombieId, XR9_BOREALIS_FREEZE_IMMUNITY_SEC);
            this.sound.playXr9BorealisShatter();
            this.spawnImpactSparks(impactPt, 0xbef7ff, isMinimal ? 3 : 8);
            const shatterCandidates = this.zombieMgr.findNearbyLivingZombies(
              new Set([zombieId]),
              res.pos.x,
              res.pos.z,
              XR9_BOREALIS_SHATTER_RADIUS,
              4
            );
            for (const st of shatterCandidates) {
              const sMult = computeXr9EnemyDamageMult('borealis', st.type, 'zone_or_shockwave');
              const sDmg = Math.max(1, Math.round(XR9_BOREALIS_SHATTER_DAMAGE * sMult));
              const sRes = this.zombieMgr.applyDamage(st.id, sDmg, false, 0.26, instaKill);
              if (sRes.hit) {
                totalDamage += sRes.appliedDamage;
                this.addPoints(10, true, 'hit');
                if (!sRes.killed) {
                  const sChillDur =
                    st.type === 'armored_unit' ? XR9_BOREALIS_ARMORED_CHILL_DURATION : XR9_BOREALIS_CHILL_DURATION * 0.7;
                  this.zombieMgr.applyChill(st.id, sChillDur, 0.55, false);
                } else {
                  this.kills += 1;
                  const sPts = sRes.enemyType === 'armored_unit' ? 150 : sRes.enemyType === 'agile_subject' ? 100 : 60;
                  this.addPoints(sPts, true, 'kill');
                  this.onQuestEnemyEliminated(sRes.pos);
                  this.maybeDropPowerUpFromKill(sRes.canDrop, sRes.dropPos);
                }
              }
            }
          } else if (!res.killed && targetZombie) {
            const chillDur =
              enemyType === 'armored_unit' ? XR9_BOREALIS_ARMORED_CHILL_DURATION : XR9_BOREALIS_CHILL_DURATION;
            const shouldFreeze =
              res.wasChilled &&
              (enemyType !== 'armored_unit' || targetZombie.armorBroken);
            const slowVal = enemyType === 'armored_unit' ? 0.52 : shouldFreeze ? 0.94 : 0.62;
            this.zombieMgr.applyChill(
              zombieId,
              shouldFreeze ? XR9_BOREALIS_FREEZE_DURATION : chillDur,
              slowVal,
              shouldFreeze
            );
          }
        }

        if (res.killed) {
          this.kills += 1;
          if (isHead) {
            this.headshots += 1;
            anyHeadshotKill = true;
          }
          const killPts =
            res.enemyType === 'armored_unit'
              ? res.weakPointHit
                ? 200
                : 150
              : res.enemyType === 'agile_subject'
              ? isHead
                ? 130
                : 100
              : isHead
              ? 100
              : 60;
          this.addPoints(killPts, true, isHead || res.weakPointHit ? 'headshot' : 'kill');
          if (res.enemyType === 'ember_hound') {
            this.lastHoundKillPos = res.pos.clone();
            this.spawnImpactSparks(new THREE.Vector3(res.pos.x, 0.55, res.pos.z), 0xff6e1a, 10);
          }
          if (res.wasChilled && variant !== 'borealis') {
            this.triggerCryoShatter(res.pos.x, res.pos.z, 3.2, 340, false);
          }
          this.onQuestEnemyEliminated(res.pos);
          this.maybeDropPowerUpFromKill(res.canDrop, res.dropPos);
        }

        shotHits.push({
          zombieId,
          damage: res.appliedDamage,
          headshot: isHead,
          killed: res.killed,
          penetrationIndex: 0,
          pelletIndex: 0,
          distance: Number(travelDist.toFixed(2)),
        });

        // CHAIN REACTIONS:
        // - Base XR-9: strictly at most 1 nearby eligible target (Phase 6.7.2)
        // - Voltaic: chains sequentially across up to 5 additional targets (6 total max); Agile may evade secondary hops
        if (variant === 'base' || variant === 'voltaic') {
          const maxChains = variant === 'voltaic' ? XR9_VOLTAIC_CHAIN_MAX_TARGETS : XR9_CHAIN_MAX_TARGETS;
          const chainRadius = variant === 'voltaic' ? XR9_VOLTAIC_CHAIN_RADIUS : XR9_CHAIN_RADIUS;
          const visited = new Set<number>([zombieId]);
          let currentOrigin = impactPt.clone();
          let currentX = res.pos.x;
          let currentZ = res.pos.z;

          for (let hop = 0; hop < maxChains; hop++) {
            const candidates = this.zombieMgr.findNearbyLivingZombies(
              visited,
              currentX,
              currentZ,
              chainRadius,
              6
            );
            let hopped = false;
            for (const ct of candidates) {
              visited.add(ct.id);
              const cPt = new THREE.Vector3(
                ct.root.position.x,
                ct.root.position.y + (ct.isCrawler ? 0.35 : ct.type === 'ember_hound' ? 0.55 : 1.15),
                ct.root.position.z
              );
              if (this.isPathBlockedByWorld(currentOrigin, cPt, solidTargets)) continue;

              // Agile Test Subjects may avoid some secondary Voltaic chain effects
              if (variant === 'voltaic' && ct.type === 'agile_subject' && Math.random() < XR9_VOLTAIC_AGILE_CHAIN_EVADE_CHANCE) {
                this.spawnImpactSparks(cPt, 0xffe066, isMinimal ? 1 : 2);
                continue;
              }

              const hopMult =
                variant === 'voltaic'
                  ? (XR9_VOLTAIC_CHAIN_DECAY[hop] ?? 0.36) * computeXr9EnemyDamageMult('voltaic', ct.type, 'direct')
                  : XR9_CHAIN_DAMAGE_MULT;
              const chainDmg = Math.max(1, Math.round(primaryDmg * hopMult));
              const chainStagger =
                variant === 'voltaic'
                  ? XR9_VOLTAIC_STUN_CHAIN
                  : ct.type === 'standard'
                  ? XR9_CHAIN_STANDARD_STAGGER_DURATION
                  : undefined;
              const chainArmorOpts =
                variant === 'voltaic' && ct.type === 'armored_unit'
                  ? { armorBonusMult: XR9_VOLTAIC_ARMOR_SHRED_MULT, armorBypassRatio: 0.25 }
                  : undefined;

              const cRes = this.zombieMgr.applyDamage(ct.id, chainDmg, false, chainStagger, instaKill, false, chainArmorOpts);
              if (cRes.hit) {
                hopped = true;
                totalDamage += cRes.appliedDamage;
                this.addPoints(10, true, 'hit');
                if (cRes.armorBrokenNow) this.addPoints(30, true, 'bonus');
                this.spawnTracer(currentOrigin, cPt, variant === 'voltaic' ? 0x66c2ff : 0x62e2f2);
                this.spawnImpactSparks(cPt, meta.accentHex, isMinimal ? 1 : 3);
                if (hop < 2) {
                  this.sound.playXr9Chain(1.0 - hop * 0.2);
                }
                if (cRes.killed) {
                  this.kills += 1;
                  const cKillPts =
                    cRes.enemyType === 'armored_unit' ? 150 : cRes.enemyType === 'agile_subject' ? 100 : 60;
                  this.addPoints(cKillPts, true, 'kill');
                  if (cRes.enemyType === 'ember_hound') {
                    this.lastHoundKillPos = cRes.pos.clone();
                  }
                  this.onQuestEnemyEliminated(cRes.pos);
                  this.maybeDropPowerUpFromKill(cRes.canDrop, cRes.dropPos);
                }
                shotHits.push({
                  zombieId: ct.id,
                  damage: cRes.appliedDamage,
                  headshot: false,
                  killed: cRes.killed,
                  penetrationIndex: hop + 1,
                  pelletIndex: 0,
                  distance: Number(currentOrigin.distanceTo(cPt).toFixed(2)),
                });
                currentOrigin = cPt;
                currentX = cRes.pos.x;
                currentZ = cRes.pos.z;
                break;
              }
            }
            if (!hopped) break;
          }
        }
      }
    }

    if (anyHit) {
      this.hitmarkerTimer = anyHeadshot ? 0.22 : 0.14;
      this.hitmarkerHead = anyHeadshot;
      this.hitmarkerHeadKill = anyHeadshotKill;
      this.hitmarkerMelee = false;
      this.sound.playHitmarker(anyHeadshot, anyHeadshotKill);
    }

    this.lastShotTelemetry = {
      weaponId: proj.weaponId,
      overclocked: false,
      hitCount: shotHits.length,
      headshotCount: shotHits.filter((h) => h.headshot).length,
      maxPenetrationDepth: shotHits.reduce((m, h) => Math.max(m, h.penetrationIndex + 1), 0),
      totalDamage,
      blockedByWall: !anyHit,
      timestamp: this.timeSurvived,
    };
  }

  private clearPrototypeProjectiles(): void {
    for (const p of this.prototypeProjectiles) {
      if (p.kind === 'xr9_bolt' && p.pooled) {
        this.releaseXr9BoltMesh(p.mesh);
      } else {
        this.scene.remove(p.mesh);
      }
    }
    this.prototypeProjectiles = [];
    for (const z of this.xr9ThermalZones) {
      this.releaseXr9ThermalZoneMesh(z.mesh);
    }
    this.xr9ThermalZones = [];
    for (const g of this.xr9GravityPulses) {
      this.releaseXr9GravityPulseMesh(g.mesh);
    }
    this.xr9GravityPulses = [];
    for (let i = 0; i < this.projectileLightPool.length; i++) {
      this.projectileLightPool[i].intensity = 0;
    }
  }

  private updatePrototypeProjectiles(dt: number): void {
    // Always tick Helios thermal zones and Singularity gravity pulses even when no bolts are in flight
    if (this.xr9ThermalZones.length > 0 || this.xr9GravityPulses.length > 0) {
      this.updateXr9PersistentEffects(dt);
    }
    if (this.prototypeProjectiles.length === 0) {
      for (let i = 0; i < this.projectileLightPool.length; i++) {
        if (this.projectileLightPool[i].intensity > 0) this.projectileLightPool[i].intensity = 0;
      }
      return;
    }
    const solidTargets = this.facility.getSolidRaycastTargets();
    const bossTargets = this.bossMgr ? this.bossMgr.getRaycastTargets() : [];
    const zombieHitboxes =
      bossTargets.length > 0
        ? [...this.zombieMgr.getRaycastTargets(), ...bossTargets]
        : this.zombieMgr.getRaycastTargets();

    for (let i = this.prototypeProjectiles.length - 1; i >= 0; i--) {
      const p = this.prototypeProjectiles[i];
      if (p.kind === 'xr9_bolt') {
        p.life -= dt;
        const prevPos = p.pos.clone();
        const stepDist = p.vel.length() * dt;
        const dir = p.vel.clone().normalize();
        this.raycaster.set(p.pos, dir);
        this.raycaster.near = 0.01;
        this.raycaster.far = stepDist + 0.14;

        const wallHits = this.raycaster.intersectObjects(solidTargets, true);
        const zHits = this.raycaster.intersectObjects(zombieHitboxes, false);
        const hitWall = wallHits.length > 0;
        const hitZombie = zHits.length > 0;
        const trailCol = p.lightColor;

        if (hitZombie || hitWall || p.life <= 0) {
          let hitObj: THREE.Object3D | null = null;
          if (hitZombie && (!hitWall || zHits[0].distance <= wallHits[0].distance)) {
            p.pos.copy(zHits[0].point);
            hitObj = zHits[0].object;
          } else if (hitWall) {
            p.pos.copy(wallHits[0].point).addScaledVector(dir, -0.05);
          }
          this.spawnTracer(prevPos, p.pos, trailCol);
          this.resolveXr9BoltImpact(p, hitObj, p.pos.clone(), solidTargets);
          this.releaseXr9BoltMesh(p.mesh);
          this.prototypeProjectiles.splice(i, 1);
          continue;
        }

        p.pos.addScaledVector(p.vel, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.z += dt * 14.0;
        this.spawnTracer(prevPos, p.pos, trailCol);
      } else if (p.kind === 'vortex_pulse_orb') {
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
          this.prototypeProjectiles.splice(i, 1);
          continue;
        }

        p.pos.addScaledVector(p.vel, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.x += dt * 10.0;
        p.mesh.rotation.y += dt * 12.0;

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
          this.prototypeProjectiles.splice(i, 1);
          continue;
        }

        p.pos.addScaledVector(p.vel, dt);
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.x += dt * 7.5;
        p.mesh.rotation.y += dt * 9.0;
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
        } else {
          // Active gravity well: pull zombies inward and deal periodic void tick damage before imploding
          p.activeTimer -= dt;
          const progress = 1 - Math.max(0, p.activeTimer / p.maxActiveDuration);
          const pulseScale = 1.0 + progress * 0.85 + Math.sin(this.timeSurvived * 18) * 0.14;
          p.mesh.scale.setScalar(pulseScale);
          p.mesh.rotation.y += dt * (7.0 + progress * 10.0);
          p.ringMesh.rotation.x += dt * (9.0 + progress * 12.0);
          p.lightIntensity = 12 + progress * 16;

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
            this.prototypeProjectiles.splice(i, 1);
          }
        }
      }
    }

    // Sync pooled projectile lights (permanently attached; intensity=0 when unused)
    const lightScale = this.settings.graphics.lightingQuality === 'low' ? 0.55 : 1.0;
    for (let li = 0; li < this.projectileLightPool.length; li++) {
      const pl = this.projectileLightPool[li];
      const proj = this.prototypeProjectiles[li];
      if (proj) {
        pl.position.copy(proj.pos);
        pl.color.setHex(proj.lightColor);
        pl.intensity = proj.lightIntensity * lightScale;
      } else {
        pl.intensity = 0;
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
   * Shortens the target endpoint toward the player so wall-mounted items are not self-occluded,
   * and optionally ignores a target door or window's own collider so standing directly against
   * a door or window never self-occludes its interaction prompt.
   */
  private hasInteractionLOS(tx: number, tz: number, ignoreDoorId?: string, ignoreColliderTag?: string): boolean {
    const dx = tx - this.playerX;
    const dz = tz - this.playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.52) return true;
    if (ignoreDoorId || ignoreColliderTag) {
      return this.navGrid.hasLineOfSight(this.playerX, this.playerZ, tx, tz, 0.02, true, ignoreDoorId, ignoreColliderTag);
    }
    const shrink = Math.min(0.42, dist * 0.45);
    const ex = tx - (dx / dist) * shrink;
    const ez = tz - (dz / dist) * shrink;
    return this.navGrid.hasLineOfSight(this.playerX, this.playerZ, ex, ez, 0.04, true);
  }

  /**
   * Projects the player's position onto a door's usable face span so standing anywhere
   * along the 3.2m-wide blast door (center, edge, or pressed right against it) yields
   * an accurate distance, angle, and unobstructed LOS target.
   */
  private getDoorInteractionPoint(d: FacilityMap['doors'][number], px: number, pz: number): [number, number] {
    const halfSpan = Math.max(0.25, d.width * 0.5 - 0.35);
    if (d.orientation === 'EW') {
      return [THREE.MathUtils.clamp(px, d.x - halfSpan, d.x + halfSpan), d.z];
    }
    return [d.x, THREE.MathUtils.clamp(pz, d.z - halfSpan, d.z + halfSpan)];
  }

  /**
   * Projects the player's position onto a window barricade's usable 2.0m interior face span
   * so standing directly against the window, near either jamb, or approaching at an angle
   * yields an accurate distance, look alignment, and unobstructed LOS target.
   */
  private getWindowInteractionPoint(win: FacilityMap['windows'][number], px: number, pz: number): [number, number] {
    const isEW = Math.abs(win.inwardZ) > 0.5;
    const halfSpan = 0.78;
    const faceOffset = 0.12;
    if (isEW) {
      return [THREE.MathUtils.clamp(px, win.x - halfSpan, win.x + halfSpan), win.z + win.inwardZ * faceOffset];
    }
    return [win.x + win.inwardX * faceOffset, THREE.MathUtils.clamp(pz, win.z - halfSpan, win.z + halfSpan)];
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
      status: string,
      ignoreDoorId?: string,
      ignoreColliderTag?: string
    ) => {
      const distance = Math.hypot(px - x, pz - z);
      const inRange = distance < range;
      const hasLineOfSight = this.hasInteractionLOS(x, z, ignoreDoorId, ignoreColliderTag);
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
      const [dxPt, dzPt] = this.getDoorInteractionPoint(d, px, pz);
      push(
        d.id,
        d.label,
        'door',
        d.connects[0],
        dxPt,
        1.4,
        dzPt,
        2.8,
        true,
        !d.requiresPower || this.powerOn,
        d.requiresPower && !this.powerOn ? 'NEEDS POWER' : `${d.cost} PTS`,
        d.id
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
      const wbY = (wb.y ?? 0) + 1.0;
      if (wb.isXr9Workbench) {
        const xr9Inst = this.loadout.find((w) => isXr9Weapon(w.id)) ?? null;
        const xr9Meta = xr9Inst ? getXr9VariantMeta(xr9Inst.id) : XR9_VARIANT_META.xr9_resonance;
        const st = this.xr9WorkbenchMgr.getPromptState(
          'local',
          this.round,
          Boolean(xr9Inst),
          xr9Inst ? xr9Inst.mag : 0,
          xr9Inst ? xr9Inst.reserve : 0,
          xr9Meta.magSize,
          xr9Meta.reserveMax,
          this.points,
          Date.now(),
          xr9Inst ? xr9Inst.id : null
        );
        push(wb.id, wb.label, 'workbench', wb.zone, wb.x, wbY, wb.z, 2.6, reg, st.canTrigger, st.action.toUpperCase());
      } else {
        const ready = reg && ALL_BUILDABLE_IDS.some((id) => this.buildableMgr.canCraft(id));
        push(wb.id, wb.label, 'workbench', wb.zone, wb.x, wbY, wb.z, 2.6, reg, ready, ready ? 'READY TO CRAFT' : 'NEED PARTS');
      }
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

    if (this.facility.blackbox) {
      const bb = this.blackboxState;
      for (const tape of this.facility.blackbox.tapes) {
        const col = bb.tapesCollected.includes(tape.id);
        push(
          tape.id,
          tape.label,
          'blackbox_tape',
          tape.zone,
          tape.x,
          tape.y,
          tape.z,
          2.4,
          true,
          bb.started && !col,
          col ? 'COLLECTED' : bb.started ? 'AVAILABLE' : 'LOCKED'
        );
      }
      const td = this.facility.blackbox.tapeDeck;
      push(
        td.id,
        td.label,
        'blackbox_tapedeck',
        td.zone,
        td.x,
        td.y,
        td.z,
        2.5,
        true,
        bb.started && (bb.tapesCollected.length >= 3 || bb.tapesLoaded),
        bb.tapesLoaded ? 'DECODED' : `${bb.tapesCollected.length}/3 REELS`
      );
      for (const g of this.facility.blackbox.gauges) {
        push(
          g.id,
          g.label,
          'blackbox_gauge',
          g.zone,
          g.x,
          g.y,
          g.z,
          2.6,
          true,
          bb.stage >= 2,
          bb.stage >= 2 ? `FREQ ${bb.frequencySolution[g.channelIndex]}` : 'STANDBY'
        );
      }
      const fc = this.facility.blackbox.freqConsole;
      push(
        fc.id,
        fc.label,
        'blackbox_console',
        fc.zone,
        fc.x,
        fc.y,
        fc.z,
        2.6,
        true,
        bb.stage === 2 && !bb.frequencyCalibrated,
        bb.frequencyCalibrated ? 'CALIBRATED' : bb.stage >= 2 ? `DIALS ${bb.dialInputs.join('-')}` : 'LOCKED'
      );
      for (const v of this.facility.blackbox.valves) {
        const act = bb.valvesActivated.includes(v.id);
        push(
          v.id,
          v.label,
          'blackbox_valve',
          v.zone,
          v.x,
          v.y,
          v.z,
          2.3,
          true,
          bb.stage === 3 && !act,
          act ? 'LOCKED IN' : bb.stage === 3 ? 'ARMED' : 'SEALED'
        );
      }
      const up = this.facility.blackbox.uploadConsole;
      push(
        up.id,
        up.label,
        'blackbox_upload',
        up.zone,
        up.x,
        up.y,
        up.z,
        2.5,
        true,
        bb.stage === 4 && !bb.uploadActive && !bb.uploadCompleted,
        bb.uploadCompleted ? 'COMPLETE' : bb.uploadActive ? (bb.uploadPaused ? 'PAUSED' : 'UPLOADING') : bb.stage === 4 ? 'READY' : 'LOCKED'
      );
    }

    if (this.harvesterMgr) {
      for (const spec of HARVESTER_SPECS) {
        const u = this.harvesterMgr.getUnitState(spec.id);
        push(
          spec.id,
          `${spec.code} ${spec.name}`,
          'bio_kinetic_harvester',
          spec.zone,
          spec.x,
          1.15,
          spec.z,
          2.6,
          true,
          u.status === 'inactive',
          u.status === 'completed'
            ? `CHARGED (${u.currentKills}/${u.lockedRequiredKills})`
            : u.status === 'active'
              ? `CHARGING (${u.currentKills}/${u.lockedRequiredKills})`
              : `STANDBY (0/${u.lockedRequiredKills})`,
          spec.id
        );
      }
    }

    if (this.xr9QuestMgr && this.facility.xr9UpgradeNodes) {
      for (const node of this.facility.xr9UpgradeNodes) {
        const info = this.xr9QuestMgr.getNodePromptInfo('local', node.id);
        if (!info || !info.relevant) continue;
        push(
          node.id,
          node.label,
          'xr9_upgrade_node',
          node.zone,
          node.x,
          node.y + 1.15,
          node.z,
          2.6,
          true,
          info.canTrigger,
          info.statusLabel
        );
      }
    }

    if (this.genesisMgr && this.playerY < -2.5) {
      const ext = this.getGenesisExternalState();
      const termInfo = this.genesisMgr.getTerminalPromptInfo(ext);
      push(
        GENESIS_TERMINAL_POS.id,
        'Sub-Level Zero Mainframe (PROTOCOL: GENESIS)',
        'genesis_terminal',
        'sublevel_zero',
        GENESIS_TERMINAL_POS.x,
        GENESIS_TERMINAL_POS.y + 1.15,
        GENESIS_TERMINAL_POS.z,
        2.8,
        true,
        termInfo.canTrigger,
        termInfo.statusLabel
      );
      const stageInfo = this.genesisMgr.getEncounterConsolePromptInfo();
      if (stageInfo.visible) {
        push(
          GENESIS_ENCOUNTER_CONSOLE_POS.id,
          'Central Testing Chamber Staging Console',
          'genesis_staging_console',
          'sublevel_zero',
          GENESIS_ENCOUNTER_CONSOLE_POS.x,
          GENESIS_ENCOUNTER_CONSOLE_POS.y + 1.15,
          GENESIS_ENCOUNTER_CONSOLE_POS.z,
          2.8,
          true,
          stageInfo.canTrigger,
          stageInfo.statusLabel
        );
      }
    }

    for (const win of this.facility.windows) {
      const sideDot = (px - win.x) * win.inwardX + (pz - win.z) * win.inwardZ;
      if (sideDot <= -0.05) continue;
      const [wxPt, wzPt] = this.getWindowInteractionPoint(win, px, pz);
      push(
        win.id,
        `Window Barricade (${win.id})`,
        'window',
        win.zone,
        wxPt,
        1.2,
        wzPt,
        2.4,
        true,
        win.planks < win.maxPlanks,
        `${win.planks}/${win.maxPlanks} PLANKS`,
        undefined,
        win.id
      );
    }

    list.sort((a, b) => a.distance - b.distance);
    return list;
  }

  private openXr9PathModal(): void {
    if (!this.elXr9PathModal || !this.elXr9PathGrid || !this.xr9QuestMgr) return;
    const carryingBase = this.loadout.some((w) => w.id === XR9_WEAPON_ID);
    if (!this.xr9QuestMgr.canSelectPath('local', carryingBase)) {
      this.sound.playError();
      return;
    }

    this.xr9PathModalOpen = true;
    this.elXr9PathModal.classList.add('visible');
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }

    this.elXr9PathGrid.innerHTML = '';
    const variants: Xr9UpgradeVariant[] = ['borealis', 'voltaic', 'helios', 'singularity'];
    variants.forEach((v, idx) => {
      const pDef = XR9_QUEST_PATHS[v];
      const hStat = this.xr9QuestMgr.getHarvesterStatusSummary(pDef.assignedHarvesterId);
      const hText =
        hStat.status === 'completed'
          ? `${hStat.code} (${hStat.zoneLabel}): CHARGED ✓`
          : `${hStat.code} (${hStat.zoneLabel}): ${hStat.currentKills}/${hStat.requiredKills}`;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'xr9-path-card';
      btn.style.borderLeftColor = pDef.cssAccent;
      btn.dataset.xr9SelectPath = v;
      btn.innerHTML = `
        <div class="xr9-path-card-top" style="color:${pDef.cssAccent};">
          <span>[${idx + 1}] ${pDef.name.toUpperCase()}</span>
          <span>${pDef.roleLabel}</span>
        </div>
        <div class="xr9-path-card-role">${pDef.subtitle} • CLUE: ${pDef.steps[0].locationLabel}</div>
        <div class="xr9-path-card-harv">${hText}</div>
      `;
      btn.addEventListener('click', () => {
        const res = this.xr9QuestMgr.selectPath('local', v, true);
        if (res.ok) {
          this.sound.playXr9Charge(v);
          this.sound.playQuestStep();
          this.closeXr9PathModal();
          this.showToast(
            `${pDef.name.toUpperCase()} PATH LOCKED — STEP 1: ${pDef.steps[0].title.toUpperCase()} (${pDef.steps[0].locationLabel})`
          );
          this.devController?.log('info', 'XR-9 QUEST', `Selected & locked ${pDef.name} upgrade quest.`);
          this.updateHUD();
        } else {
          this.sound.playError();
        }
      });
      this.elXr9PathGrid!.appendChild(btn);
    });

    // Show optional Base XR-9 recharge button inside the modal if ammo is below 100%
    if (this.elXr9PathRecharge) {
      const baseInst = this.loadout.find((w) => w.id === XR9_WEAPON_ID) ?? null;
      const meta = XR9_VARIANT_META.xr9_resonance;
      const canRec =
        baseInst &&
        this.xr9WorkbenchMgr.canRecharge(
          'local',
          this.round,
          true,
          baseInst.mag,
          baseInst.reserve,
          meta.magSize,
          meta.reserveMax,
          this.points,
          Date.now(),
          XR9_WEAPON_ID
        ).ok;
      this.elXr9PathRecharge.style.display = canRec ? 'inline-block' : 'none';
    }
  }

  private closeXr9PathModal(): void {
    if (!this.xr9PathModalOpen) return;
    this.xr9PathModalOpen = false;
    this.elXr9PathModal?.classList.remove('visible');
  }

  private tryRechargeLocalBaseXr9FromModal(): void {
    const baseInst = this.loadout.find((w) => w.id === XR9_WEAPON_ID);
    if (!baseInst) return;
    const meta = XR9_VARIANT_META.xr9_resonance;
    const res = this.xr9WorkbenchMgr.executeRecharge(
      'local',
      this.round,
      true,
      baseInst.mag,
      baseInst.reserve,
      meta.magSize,
      meta.reserveMax,
      this.points,
      (cost) => {
        if (this.points < cost) return false;
        this.addPoints(-cost, false, 'spend');
        return true;
      },
      Date.now(),
      XR9_WEAPON_ID
    );
    if (res.success) {
      baseInst.mag = meta.magSize;
      baseInst.reserve = meta.reserveMax;
      this.reloading = false;
      this.reloadTimer = 0;
      this.sound.playXr9Charge('base');
      this.sound.playPurchase();
      this.showToast(`XR-9 BASE CELLS RECHARGED (100% • -${res.costDeducted} PTS)`);
      this.closeXr9PathModal();
      this.updateHUD();
    } else {
      this.sound.playError();
    }
  }

  private handleXr9QuestNodeInteraction(node: import('./xr9UpgradeInfrastructure').Xr9UpgradeInfraNode): void {
    const res = this.xr9QuestMgr.interactWithNode('local', node.id, Date.now());
    if (!res.success) {
      this.sound.playError();
      if (res.reason === 'harvester_required') {
        this.showToast(res.message.toUpperCase());
      }
      return;
    }

    const accent = res.variant ? XR9_QUEST_PATHS[res.variant].accentHex : 0x6ce8ff;
    this.spawnImpactSparks(new THREE.Vector3(node.x, node.y + 1.15, node.z), accent, 16);

    if (res.variant === 'borealis') this.sound.playCryoImpact();
    else if (res.variant === 'voltaic') this.sound.playLightningStrike();
    else if (res.variant === 'singularity') this.sound.playSingularityPulse();
    else this.sound.playQuestStep();

    if (res.clueTitle && res.clueLore) {
      this.showEchoLog(res.clueTitle, res.clueLore, `${res.variant?.toUpperCase()} STEP 1/5`, 8.5, true);
    }

    // Spawn bounded quest-tagged encounter enemies (never pollute Bio-Kinetic Harvesters!)
    if (res.reason === 'encounter_triggered' && res.spawnEncounterType && res.spawnEncounterCount) {
      const count = Math.max(1, Math.min(3, res.spawnEncounterCount));
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + 0.6;
        const dist = 3.2 + i * 0.9;
        const rawX = node.x + Math.cos(angle) * dist;
        const rawZ = node.z + Math.sin(angle) * dist;
        const [rx, rz] = resolveCircleColliders(rawX, rawZ, 0.45, this.facility.colliders, this.openDoors);
        const yaw = Math.atan2(this.playerX - rx, this.playerZ - rz);
        if (res.spawnEncounterType === 'ember_hound') {
          const hound = this.zombieMgr.spawnEmberHoundAt(rx, rz, yaw, Math.max(1, this.specialRoundCount));
          hound.spawnSource = 'quest';
          hound.questTag = 'xr9_helios_surge';
        } else {
          const armored = this.zombieMgr.spawnArmoredUnitAt(rx, rz, yaw, Math.max(4, this.round));
          armored.spawnSource = 'quest';
          armored.questTag = 'xr9_singularity_calibration';
        }
      }
    }

    this.showToast(res.message.toUpperCase());
    this.devController?.log('info', 'XR-9 QUEST', res.message);
    this.updateHUD();
  }

  private teleportToXr9QuestObjective(): void {
    const nodeId = this.xr9QuestMgr?.getNextActiveNodeId('local');
    if (!nodeId) {
      this.teleportToXr9Workbench();
      return;
    }
    const node = this.facility.xr9UpgradeNodes.find((n) => n.id === nodeId);
    if (!node) {
      this.teleportToXr9Workbench();
      return;
    }
    this.unlockedZones.add(node.zone);
    const [tx, tz] = resolveCircleColliders(node.x, node.z + 1.5, 0.42, this.facility.colliders, this.openDoors);
    const ty = this.facility.getSurfaceHeightAt(tx, tz) + 1.65;
    this.playerX = tx;
    this.playerZ = tz;
    this.playerY = ty;
    this.playerVelY = 0;
    const yaw = Math.atan2(-(node.x - tx), -(node.z - tz));
    this.camera.position.set(tx, ty, tz);
    this.camera.rotation.set(-0.14, yaw, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
    this.updateHUD();
  }

  private teleportToXr9Workbench(): void {
    this.unlockedZones.add('sublevel_zero');
    const wb = this.facility.workbenches.find((w) => w.isXr9Workbench);
    const tx = wb ? wb.x : 33.6;
    const ty = wb?.y ?? -8.0;
    const tz = wb ? wb.z - 1.55 : -81.4;
    this.playerX = tx;
    this.playerZ = tz;
    this.playerY = ty + 1.65;
    this.playerVelY = 0;
    this.camera.position.set(this.playerX, this.playerY, this.playerZ);
    this.camera.rotation.set(-0.15, Math.PI, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
    this.updateHUD();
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
    const playerFeetY = this.playerY - stanceOffset;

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
      build: () => { promptHtml: string; canTrigger: boolean; onTrigger: () => void; holdMode?: boolean } | null,
      ignoreDoorId?: string,
      ignoreColliderTag?: string
    ) => {
      const dx = tx - px;
      const dz = tz - pz;
      const dist = Math.hypot(dx, dz);
      if (dist >= range) return;
      const targetFloorY = this.facility.getSurfaceHeightAt(tx, tz);
      if (Math.abs(playerFeetY - targetFloorY) > 1.65) return;
      if (!this.hasInteractionLOS(tx, tz, ignoreDoorId, ignoreColliderTag)) return;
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

    // 2. Doors (project onto door face & ignore own collider so standing directly against a door stays reliable)
    for (const d of this.facility.doors) {
      if (d.open) continue;
      const [doorTx, doorTz] = this.getDoorInteractionPoint(d, px, pz);
      consider(
        d.id,
        doorTx,
        doorTz,
        2.8,
        () => {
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
        },
        d.id
      );
    }

    // 3. Ordnance Locker
    const ol = this.facility.ordnanceLocker;
    const localPlayerId = 'player_1';
    consider('ordnance_locker', ol.x, ol.z, 2.6, () => {
      if (this.downed || this.lastStandActive) return null;
      if (ol.state === 'idle') {
        const currentCost = this.getOrdnanceLockerCost();
        const isFireSale = this.powerUpMgr?.isActive('fire_sale');
        const afford = this.points >= currentCost;
        const costLabel = isFireSale ? `${currentCost} PTS • FIRE SALE` : `${currentCost} PTS`;
        return {
          promptHtml: `<span class="key-cap">F</span> OPEN ORDNANCE LOCKER <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${costLabel}]</span>`,
          canTrigger: true,
          onTrigger: () => {
            if (ol.state !== 'idle' || this.downed || this.lastStandActive) return;
            const costNow = this.getOrdnanceLockerCost();
            if (this.points < costNow) {
              this.sound.playError();
              return;
            }
            this.addPoints(-costNow, false, 'spend');
            ol.state = 'rolling';
            ol.activeUserId = localPlayerId;
            ol.timer = 2.6;
            ol.previewGroup.userData.lastBucket = -1;
            const excludedIds: WeaponId[] = this.loadout.map((w) => w.id);
            if (this.facility.overclockStation.storedWeapon) {
              excludedIds.push(this.facility.overclockStation.storedWeapon.id);
            }
            ol.rolledWeaponId = rollOrdnanceWeapon(excludedIds, this.round);
            ol.rolledIsPrototype = isPrototypeWeapon(ol.rolledWeaponId);
            ol.prototypeBeam.visible = false;
            if (ol.rarityRing) {
              ol.rarityRing.visible = true;
              (ol.rarityRing.material as THREE.MeshBasicMaterial).color.setHex(0xffaa33);
            }
            this.sound.playLockerOpen();
          },
        };
      } else if (ol.state === 'rolling') {
        return {
          promptHtml: `ORDNANCE LOCKER CYCLING...`,
          canTrigger: false,
          onTrigger: () => {},
        };
      } else if (ol.state === 'ready' && ol.rolledWeaponId) {
        const secsLeft = Math.max(1, Math.ceil(ol.timer));
        if (ol.activeUserId && ol.activeUserId !== localPlayerId) {
          return {
            promptHtml: `ORDNANCE LOCKER RESERVED <span class="cost-tag">[${ol.activeUserId.toUpperCase()} • ${secsLeft}s]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        const wDef = WEAPON_DEFS[ol.rolledWeaponId];
        const rarity = getWeaponRarityTier(ol.rolledWeaponId);
        const tierTag =
          rarity.tier === 'prototype'
            ? ` <span class="cost-tag">[PROTOTYPE]</span>`
            : ` <span class="cost-tag">[${rarity.label}]</span>`;
        const maxSlots = this.getMaxWeaponSlots();
        const curHeld = this.loadout[this.activeSlot];
        const replaceHint =
          this.loadout.length >= maxSlots && curHeld && !this.loadout.some((w) => w.id === ol.rolledWeaponId)
            ? ` • REPLACE ${this.getStatsFor(curHeld).displayName.toUpperCase()}`
            : '';
        return {
          promptHtml: `<span class="key-cap">F</span> TAKE ${wDef.name.toUpperCase()}${tierTag} <span class="cost-tag">[${secsLeft}s${replaceHint}]</span>`,
          canTrigger: true,
          onTrigger: () => {
            if (!ol.rolledWeaponId || this.downed || this.lastStandActive) return;
            if (ol.activeUserId && ol.activeUserId !== localPlayerId) return;
            const picked = ol.rolledWeaponId;
            const wasProto = ol.rolledIsPrototype;
            this.giveWeapon(picked);
            this.sound.playPurchase();
            this.sound.playLockerClose();
            this.showToast(
              wasProto
                ? `PROTOTYPE EQUIPPED: ${WEAPON_DEFS[picked].name.toUpperCase()}`
                : `EQUIPPED ${WEAPON_DEFS[picked].name.toUpperCase()}`
            );
            ol.state = 'idle';
            ol.activeUserId = null;
            ol.rolledWeaponId = null;
            ol.rolledIsPrototype = false;
            ol.previewGroup.clear();
            ol.prototypeBeam.visible = false;
            if (ol.rarityRing) ol.rarityRing.visible = false;
            this.evaluateOrdnanceRelocation();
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
        const up = WEAPON_DEFS[oc.storedWeapon.id].overclock;
        const secsLeft = Math.max(1, Math.ceil(oc.timer));
        return {
          promptHtml: `<span class="key-cap">F</span> TAKE ${up.name} <span class="cost-tag">[${up.description} • ${secsLeft}s]</span>`,
          canTrigger: true,
          onTrigger: () => {
            if (!oc.storedWeapon) return;
            const upgraded = oc.storedWeapon;
            const desc = WEAPON_DEFS[upgraded.id].overclock.description;
            oc.storedWeapon = null;
            oc.state = 'idle';
            oc.timer = 0;
            oc.transformedMeshShown = false;
            oc.previewGroup.clear();
            if (oc.forgeRing) oc.forgeRing.visible = false;
            oc.light.intensity = this.powerOn ? 6.5 : 0.4;
            this.giveWeaponInstance(upgraded);
            this.sound.playPurchase();
            this.showToast(`OVERCLOCK COMPLETE: ${WEAPON_DEFS[upgraded.id].overclock.name} — ${desc}`);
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
      if (isXr9Weapon(cur.id)) {
        const meta = getXr9VariantMeta(cur.id);
        return {
          promptHtml: `${meta.displayName.toUpperCase()} <span class="cost-tag">[INCOMPATIBLE WITH OVERCLOCK FORGE]</span>`,
          canTrigger: false,
          onTrigger: () => this.sound.playError(),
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
          this.reloadMagSeatPlayed = false;
          this.burstRemaining = 0;
          this.burstTimer = 0;
          this.rebuildViewmodel();

          oc.storedWeapon = inserted;
          oc.state = 'upgrading';
          oc.timer = 3.5;
          oc.transformedMeshShown = false;
          oc.previewGroup.clear();
          const m = buildWeaponMesh(inserted.id, false);
          m.scale.setScalar(1.35);
          oc.previewGroup.add(m);
          oc.previewGroup.position.set(0, 1.24, 0.44);
          oc.previewGroup.rotation.set(0, Math.PI * 0.5, 0);
          if (oc.forgeRing) {
            oc.forgeRing.visible = true;
            oc.forgeRing.scale.setScalar(0.5);
            (oc.forgeRing.material as THREE.MeshBasicMaterial).color.setHex(0x38e8ff);
          }
          this.sound.playOverclockStart();
          this.showToast(`INSERTING ${WEAPON_DEFS[inserted.id].name.toUpperCase()} INTO OVERCLOCK FORGE...`);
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
            stim.powerPulse = 1.0;
            this.sound.playStimPurchase(stim.id);
            this.sound.playBioStimDispense(stim.id);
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
          const w = this.loadout[ownedIdx];
          const stats = this.getStatsFor(w);
          const isFull = w.mag >= stats.magSize && w.reserve >= stats.reserveMax;
          if (isFull) {
            return {
              promptHtml: `${stats.displayName.toUpperCase()} <span class="cost-tag">[FULL AMMO]</span>`,
              canTrigger: false,
              onTrigger: () => {},
            };
          }
          const afford = this.points >= wb.ammoCost;
          return {
            promptHtml: `<span class="key-cap">F</span> REFILL ${stats.displayName.toUpperCase()} AMMO <span class="cost-tag ${afford ? '' : 'cant-afford'}">[${wb.ammoCost} PTS]</span>`,
            canTrigger: true,
            onTrigger: () => {
              if (this.points < wb.ammoCost) {
                this.sound.playError();
                return;
              }
              const curW = this.loadout[ownedIdx];
              if (!curW) return;
              const curStats = this.getStatsFor(curW);
              if (curW.mag >= curStats.magSize && curW.reserve >= curStats.reserveMax) return;
              this.addPoints(-wb.ammoCost);
              curW.mag = curStats.magSize;
              curW.reserve = curStats.reserveMax;
              this.sound.playPurchase();
              this.showToast(`AMMO REFILLED: ${curStats.displayName.toUpperCase()}`);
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
    // 7a. PROJECT ECHO — Research Wing Terminal (Easy Quest + BLACKBOX Stage 1 & Stage 6)
    const echoTerm = this.facility.projectEcho.terminal;
    consider(echoTerm.id, echoTerm.x, echoTerm.z, 2.6, () => {
      if (this.echoCompleted) {
        const bb = this.blackboxState;
        // Stage 6 complete — BLACKBOX: DECRYPTED
        if (bb.completed) {
          return {
            promptHtml: `<span class="key-cap">F</span> REPLAY BLACKBOX LOG <span class="cost-tag">[BLACKBOX: DECRYPTED]</span>`,
            canTrigger: true,
            onTrigger: () => {
              this.showEchoLog(
                BLACKBOX_LORE_ENTRY.title,
                BLACKBOX_LORE_ENTRY.body,
                'BLACKBOX: DECRYPTED',
                10.0,
                true
              );
            },
          };
        }
        // Stage 6 ready — Final Blackbox Playback
        if (bb.stage === 5 && bb.uploadCompleted) {
          return {
            promptHtml: `<span class="key-cap">F</span> DECRYPT BLACKBOX TRANSMISSION <span class="cost-tag">[STAGE 6]</span>`,
            canTrigger: true,
            onTrigger: () => {
              this.completeBlackboxFinalPlayback();
            },
          };
        }
        // Stage 1 — Secondary Carrier trigger (requires Easy Echo complete + Main Power ON)
        if (!bb.started) {
          if (!this.powerOn) {
            return {
              promptHtml: `${echoTerm.label} <span class="cost-tag cant-afford">[SECONDARY CARRIER — RESTORE MAIN POWER]</span>`,
              canTrigger: false,
              onTrigger: () => this.sound.playError(),
            };
          }
          return {
            promptHtml: `<span class="key-cap">F</span> TUNE SECONDARY CARRIER <span class="cost-tag">[BAND 09]</span>`,
            canTrigger: true,
            onTrigger: () => {
              this.startBlackboxQuest(false);
            },
          };
        }
        // Active BLACKBOX reminder without leaking later puzzle solutions
        return {
          promptHtml: `<span class="key-cap">F</span> INSPECT ${echoTerm.label} <span class="cost-tag">[BLACKBOX STAGE ${bb.stage}/6]</span>`,
          canTrigger: true,
          onTrigger: () => {
            this.sound.playEchoStatic();
            this.showEchoLog(
              'PROJECT ECHO // SECONDARY CARRIER ACTIVE',
              getBlackboxStageLabel(this.blackboxState),
              `BLACKBOX STAGE ${this.blackboxState.stage}/6`,
              5.5,
              false
            );
          },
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

    // 7b2. PROJECT ECHO: BLACKBOX — Stages 2–5 Interactables
    if (this.facility.blackbox) {
      const bb = this.blackboxState;

      // Stage 2: Three Reel-to-Reel Telemetry Tapes
      for (const tape of this.facility.blackbox.tapes) {
        if (bb.tapesCollected.includes(tape.id)) continue;
        consider(tape.id, tape.x, tape.z, 2.4, () => {
          if (!bb.started) {
            return {
              promptHtml: `${tape.label} <span class="cost-tag">[SEALED ARCHIVE REEL]</span>`,
              canTrigger: false,
              onTrigger: () => {},
            };
          }
          return {
            promptHtml: `<span class="key-cap">F</span> RECOVER ${tape.label}`,
            canTrigger: true,
            onTrigger: () => this.collectBlackboxTape(tape.id),
          };
        });
      }

      // Stage 2: Research Wing Tape Deck
      const td = this.facility.blackbox.tapeDeck;
      consider(td.id, td.x, td.z, 2.5, () => {
        if (!bb.started) {
          return {
            promptHtml: `${td.label} <span class="cost-tag">[OFFLINE]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        if (bb.tapesLoaded) {
          return {
            promptHtml: `<span class="key-cap">F</span> REVIEW DECODED VALVE ORDER <span class="cost-tag">[PLAYED]</span>`,
            canTrigger: true,
            onTrigger: () => {
              this.sound.playEchoClue();
              this.showEchoLog(
                'DECODED DEPARTMENT ORDER // LOCKDOWN VALVES',
                '1. CONTAINMENT WING  →  2. LOADING BAY  →  3. EXTERIOR CHECKPOINT 04. Calibrate the carrier frequency in Auxiliary Research first.',
                'CLUE ACCESSIBLE ANYTIME (TAB SCOREBOARD)',
                7.0,
                false
              );
            },
          };
        }
        if (bb.tapesCollected.length < 3) {
          return {
            promptHtml: `${td.label} <span class="cost-tag">[${bb.tapesCollected.length}/3 REELS RECOVERED]</span>`,
            canTrigger: false,
            onTrigger: () => this.sound.playError(),
          };
        }
        return {
          promptHtml: `<span class="key-cap">F</span> LOAD &amp; PLAY TELEMETRY REELS <span class="cost-tag">[3/3]</span>`,
          canTrigger: true,
          onTrigger: () => this.loadBlackboxTapeDeck(),
        };
      });

      // Stage 3: Three Analog Frequency Gauge Banks (inspectable to log/confirm reading)
      for (const g of this.facility.blackbox.gauges) {
        consider(g.id, g.x, g.z, 2.6, () => {
          if (bb.stage < 2) {
            return {
              promptHtml: `${g.label} <span class="cost-tag">[STANDBY]</span>`,
              canTrigger: false,
              onTrigger: () => {},
            };
          }
          const digit = bb.frequencySolution[g.channelIndex];
          return {
            promptHtml: `<span class="key-cap">F</span> READ ${g.label}`,
            canTrigger: true,
            onTrigger: () => this.inspectBlackboxGauge(g.id, digit),
          };
        });
      }

      // Stage 3: Auxiliary Research Three-Dial Calibration Console (3 dials + Calibrate lever)
      const fc = this.facility.blackbox.freqConsole;
      if (bb.stage === 2 && !bb.frequencyCalibrated) {
        for (const d of fc.dials) {
          consider(d.id, d.x, d.z, 2.5, () => ({
            promptHtml: `<span class="key-cap">F</span> TURN ${d.label} <span class="cost-tag">[SET: ${bb.dialInputs[d.index]}]</span>`,
            canTrigger: true,
            onTrigger: () => this.cycleBlackboxDial(d.index),
          }), undefined, 'bb_freq_console');
        }
        consider('bb_freq_submit', fc.submitPos.x, fc.submitPos.z, 2.5, () => ({
          promptHtml: `<span class="key-cap">F</span> TRANSMIT CALIBRATION <span class="cost-tag">[${bb.dialInputs.join('-')} • T: TERMINAL]</span>`,
          canTrigger: true,
          onTrigger: () => this.submitBlackboxFrequency(),
        }), undefined, 'bb_freq_console');
      } else {
        consider(fc.id, fc.x, fc.z, 2.5, () => ({
          promptHtml: bb.frequencyCalibrated
            ? `${fc.label} <span class="cost-tag">[CALIBRATED]</span>`
            : `${fc.label} <span class="cost-tag">[AWAITING TAPE DECODING]</span>`,
          canTrigger: false,
          onTrigger: () => {},
        }), undefined, 'bb_freq_console');
      }

      // Stage 4: Three Containment Lockdown Valves (requires deliberate look + F press within 2.2m)
      for (const v of this.facility.blackbox.valves) {
        consider(v.id, v.x, v.z, 2.25, () => {
          if (bb.stage < 3) {
            return {
              promptHtml: `${v.label} <span class="cost-tag">[SEALED]</span>`,
              canTrigger: false,
              onTrigger: () => {},
            };
          }
          if (bb.valvesCompleted || bb.valvesActivated.includes(v.id)) {
            return {
              promptHtml: `${v.label} <span class="cost-tag">[ENGAGED]</span>`,
              canTrigger: false,
              onTrigger: () => {},
            };
          }
          return {
            promptHtml: `<span class="key-cap">F</span> TURN ${v.label}`,
            canTrigger: true,
            onTrigger: () => this.activateBlackboxValve(v.id),
          };
        });
      }

      // Stage 5: Central Testing Chamber Blackbox Upload Console
      const up = this.facility.blackbox.uploadConsole;
      consider(up.id, up.x, up.z, 2.5, () => {
        if (bb.stage < 4) {
          return {
            promptHtml: `${up.label} <span class="cost-tag">[LOCKDOWN VALVES REQUIRED]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        if (bb.uploadCompleted) {
          return {
            promptHtml: `${up.label} <span class="cost-tag">[UPLOAD COMPLETE — RETURN TO RESEARCH WING]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        if (bb.uploadActive) {
          const pct = Math.min(100, Math.round((bb.uploadProgress / bb.uploadDuration) * 100));
          return {
            promptHtml: `${up.label} <span class="cost-tag">[${bb.uploadPaused ? 'PAUSED' : 'UPLOADING'} ${pct}%]</span>`,
            canTrigger: false,
            onTrigger: () => {},
          };
        }
        return {
          promptHtml: `<span class="key-cap">F</span> INITIATE BLACKBOX UPLOAD <span class="cost-tag">[60s DEFENSE]</span>`,
          canTrigger: true,
          onTrigger: () => this.startBlackboxUpload(),
        };
      }, undefined, 'bb_upload_console');
    }

    // 7d. Phase 6.7.4: Bio-Kinetic Harvesters (Research Wing, Reactor Complex, Central Testing Chamber)
    if (this.harvesterMgr) {
      for (const spec of HARVESTER_SPECS) {
        const u = this.harvesterMgr.getUnitState(spec.id);
        consider(
          spec.id,
          spec.x,
          spec.z,
          2.6,
          () => {
            const pct = u.lockedRequiredKills > 0 ? Math.round((u.currentKills / u.lockedRequiredKills) * 100) : 0;
            if (u.status === 'completed') {
              return {
                promptHtml: `${spec.code} ${spec.name.toUpperCase()} <span class="cost-tag">[CHARGED — LOCKED ${u.currentKills}/${u.lockedRequiredKills}]</span>`,
                canTrigger: false,
                onTrigger: () => {},
              };
            }
            if (u.status === 'active') {
              return {
                promptHtml: `${spec.code} CHARGING <span class="cost-tag">[${u.currentKills}/${u.lockedRequiredKills} • ${pct}%]</span>`,
                canTrigger: false,
                onTrigger: () => {},
              };
            }
            return {
              promptHtml: `<span class="key-cap">F</span> ACTIVATE ${spec.code} HARVESTER <span class="cost-tag">[0/${u.lockedRequiredKills} KILLS]</span>`,
              canTrigger: true,
              onTrigger: () => {
                this.harvesterMgr.activateHarvester(spec.id, this.round, 'local');
                this.updateHUD();
              },
            };
          },
          undefined,
          spec.id
        );
      }
    }

    // 7e. Phase 6.7.5: XR-9 Four-Path Upgrade Quest Infrastructure Nodes
    if (this.xr9QuestMgr && this.facility.xr9UpgradeNodes) {
      for (const node of this.facility.xr9UpgradeNodes) {
        const info = this.xr9QuestMgr.getNodePromptInfo('local', node.id);
        if (!info || !info.relevant) continue;
        consider(node.id, node.x, node.z, 2.6, () => ({
          promptHtml: info.promptHtml,
          canTrigger: info.canTrigger,
          onTrigger: () => this.handleXr9QuestNodeInteraction(node),
        }));
      }
    }

    // 7f. Phase 6.7.6: PROTOCOL: GENESIS — Sub-Level Zero Terminal, Cell Intercoms & Encounter Staging Console
    if (this.genesisMgr && this.playerY < -2.5) {
      const ext = this.getGenesisExternalState();
      const termInfo = this.genesisMgr.getTerminalPromptInfo(ext);
      consider(
        GENESIS_TERMINAL_POS.id,
        GENESIS_TERMINAL_POS.x,
        GENESIS_TERMINAL_POS.z,
        2.8,
        () => ({
          promptHtml: termInfo.promptHtml,
          canTrigger: true, // Always allow explicit inspection for clear prerequisite/status feedback
          onTrigger: () => {
            const res = this.genesisMgr.interactWithSubLevelTerminal('local', this.getGenesisExternalState(), Date.now());
            if (!res.success) {
              this.sound.playError();
              this.showEchoLog(
                'SUB-LEVEL ZERO MAINFRAME // PROTOCOL: GENESIS',
                res.message,
                res.missingLabels?.length
                  ? `REQUIRED: ${res.missingLabels.join(' • ')}`
                  : `STAGE ${res.stage}/5`,
                5.5,
                false
              );
            }
            this.updateHUD();
          },
        }),
        undefined,
        'slz_ops_mainframe_w'
      );

      if (this.genesisMgr.isActivated()) {
        consider(GENESIS_CELL_A_INTERCOM_POS.id, GENESIS_CELL_A_INTERCOM_POS.x, GENESIS_CELL_A_INTERCOM_POS.z, 2.4, () => ({
          promptHtml: `<span class="key-cap">F</span> INTERCOM — VANCE <span class="cost-tag">[CELL A • SUBJECT 04]</span>`,
          canTrigger: true,
          onTrigger: () => {
            const res = this.genesisMgr.interactWithCellIntercom('vance', 'local', Date.now());
            if (!res.success && res.reason !== 'debrief_playing') this.sound.playError();
          },
        }));

        consider(GENESIS_CELL_B_INTERCOM_POS.id, GENESIS_CELL_B_INTERCOM_POS.x, GENESIS_CELL_B_INTERCOM_POS.z, 2.4, () => ({
          promptHtml: `<span class="key-cap">F</span> INTERCOM — JULIAN <span class="cost-tag">[CELL B • SUBJECT 07]</span>`,
          canTrigger: true,
          onTrigger: () => {
            const res = this.genesisMgr.interactWithCellIntercom('julian', 'local', Date.now());
            if (!res.success && res.reason !== 'debrief_playing') this.sound.playError();
          },
        }));

        // Phase 6.7.16: 3 Optional Chimera-0 / X-12 Investigation Logs (non-mandatory lore discovery)
        for (const log of GENESIS_INVESTIGATION_LOGS) {
          if (Math.abs(this.playerY - 1.65 - log.y) > 2.2) continue;
          consider(log.id, log.x, log.z, 2.2, () => ({
            promptHtml: `<span class="key-cap">F</span> PLAY ${log.title} <span class="cost-tag">[${log.locationLabel}]</span>`,
            canTrigger: true,
            onTrigger: () => {
              const res = this.genesisMgr.interactInvestigationLog(log.id);
              if (res.log) {
                this.sound.playEchoClue();
                if (res.discovered) {
                  this.showToast(
                    `INVESTIGATION LOG DISCOVERED (${this.genesisMgr.getDiscoveredInvestigationLogCount()}/${GENESIS_INVESTIGATION_LOGS.length}): ${res.log.title}`
                  );
                }
              }
            },
          }));
        }

        // Phase 6.7.16: Stage 7 Observation Sanctum threshold proximity taunt (after Vance aftermath)
        if (
          this.genesisMgr.getStage() === 7 &&
          this.playerX >= 29.0 &&
          this.playerX <= 33.8 &&
          this.playerZ >= -94.8 &&
          this.playerZ <= -91.0 &&
          this.playerY < -4.0
        ) {
          this.genesisMgr.triggerSanctumApproachTaunt();
        }
      }

      const stageInfo = this.genesisMgr.getEncounterConsolePromptInfo();
      if (stageInfo.visible) {
        consider(
          GENESIS_ENCOUNTER_CONSOLE_POS.id,
          GENESIS_ENCOUNTER_CONSOLE_POS.x,
          GENESIS_ENCOUNTER_CONSOLE_POS.z,
          2.8,
          () => ({
            promptHtml: stageInfo.promptHtml,
            canTrigger: stageInfo.canTrigger,
            onTrigger: () => {
              const res = this.genesisMgr.interactWithEncounterStagingConsole('local', Date.now());
              if (res.success) {
                this.overloadedCtrl?.beginTransformation();
              } else {
                this.sound.playError();
              }
              this.updateHUD();
            },
          }),
          undefined,
          'slz_testing_obs_console'
        );
      }
    }

    // 7b-ii. Phase 6.7.8: Observation Sanctum Final Encounter Console, Shield Disruptor & Emergency Purge Relays
    if (this.ascendantCtrl) {
      const ascSnap = this.ascendantCtrl.getSyncSnapshot();
      const genSnap = this.genesisMgr?.getSnapshot(this.getGenesisExternalState());
      const gate = {
        overloadedDefeated: Boolean(this.overloadedCtrl?.isDefeatedPermanently() || genSnap?.overloadedDefeated),
        sanctumUnlocked: Boolean(this.overloadedCtrl?.isSanctumUnlocked() || genSnap?.sanctumUnlocked || this.openDoors.has(SANCTUM_DOOR_ID)),
      };

      // Sanctum Override Console (mounted on Thorne's desk at (27.35, -8.0, -98.0))
      if (gate.sanctumUnlocked) {
        consider(
          'ascendant_sanctum_console',
          ASCENDANT_CONSOLE_POS.x,
          ASCENDANT_CONSOLE_POS.z,
          2.6,
          () => {
            if (ascSnap.stage === 'idle' && !ascSnap.defeatedPermanently) {
              return {
                promptHtml: gate.overloadedDefeated
                  ? `<span class="key-cap">F</span> OVERRIDE SANCTUM CONTAINMENT LOCK <span class="cost-tag">[ENGAGE DR. ARIS THORNE]</span>`
                  : `SANCTUM CONSOLE <span class="cost-tag cant-afford">[DEFEAT THE OVERLOADED FIRST]</span>`,
                canTrigger: gate.overloadedDefeated,
                onTrigger: () => {
                  const res = this.ascendantCtrl.beginEncounter(gate);
                  if (!res.success) {
                    this.sound.playError();
                    this.showToast(res.message);
                  }
                  this.updateHUD();
                },
              };
            }
            if (ascSnap.stage === 'active' && ascSnap.bossPhaseIndex === 0) {
              const ready = ascSnap.shieldActive && ascSnap.shieldDisruptorCooldownSec <= 0;
              return {
                promptHtml: !ascSnap.shieldActive
                  ? `SHIELD DISRUPTOR <span class="cost-tag">[SHIELD DESTABILIZED — ATTACK CORE]</span>`
                  : ready
                    ? `<span class="key-cap">F</span> ACTIVATE SHIELD DISRUPTOR <span class="cost-tag">[DESTABILIZE KINETIC SHIELD]</span>`
                    : `SHIELD DISRUPTOR <span class="cost-tag cant-afford">[RECHARGING ${ascSnap.shieldDisruptorCooldownSec.toFixed(1)}s]</span>`,
                canTrigger: ready,
                onTrigger: () => {
                  const res = this.ascendantCtrl.triggerShieldDisruptor();
                  if (!res.success) this.sound.playError();
                  this.updateHUD();
                },
              };
            }
            if (ascSnap.stage === 'active' && ascSnap.fallbackPurgeAvailable) {
              return {
                promptHtml: `<span class="key-cap">F</span> EMERGENCY FALLBACK PURGE <span class="cost-tag">[BYPASS BLOCKED RELAY]</span>`,
                canTrigger: true,
                onTrigger: () => {
                  const res = this.ascendantCtrl.triggerFallbackPurge('local');
                  if (!res.success) this.sound.playError();
                  this.updateHUD();
                },
              };
            }
            if (ascSnap.mainEasterEggCompletionReady) {
              const fcSnap = this.finalChoiceCtrl?.getSnapshot();
              if (fcSnap && !fcSnap.outcomeCommitted && fcSnap.prerequisitesMet) {
                return {
                  promptHtml: `<span class="key-cap">F</span> SANCTUM FINAL OVERRIDE <span class="cost-tag">[THE FINAL CHOICE]</span>`,
                  canTrigger: true,
                  onTrigger: () => {
                    this.openFinalChoiceTerminal();
                  },
                };
              }
              return {
                promptHtml:
                  fcSnap?.selectedOutcome === 'complete_story'
                    ? `SANCTUM CONSOLE <span class="cost-tag">[SUB-LEVEL ZERO SEALED • COMPLETE]</span>`
                    : fcSnap?.selectedOutcome === 'continue_survival'
                      ? `SANCTUM CONSOLE <span class="cost-tag">[EMERGENCY OVERRIDE ACTIVE]</span>`
                      : `SANCTUM CONSOLE <span class="cost-tag">[CONTAINMENT STABILIZED • COMPLETION READY]</span>`,
                canTrigger: false,
                onTrigger: () => {},
              };
            }
            return {
              promptHtml: `SANCTUM CONSOLE <span class="cost-tag">[ASCENDANT ENCOUNTER ACTIVE]</span>`,
              canTrigger: false,
              onTrigger: () => {},
            };
          },
          undefined,
          'slz_sanctum_desk'
        );
      }

      // Two Wall-Flush Emergency Purge Relays (armed at <=25% HP)
      if (ascSnap.stage === 'active' && ascSnap.finalSequenceActive) {
        const relayDefs = [
          { id: 'nw' as const, label: 'EMERGENCY PURGE RELAY A', pos: ASCENDANT_RELAY_NW_POS },
          { id: 'se' as const, label: 'EMERGENCY PURGE RELAY B', pos: ASCENDANT_RELAY_SE_POS },
        ];
        for (const r of relayDefs) {
          const rState = ascSnap.relays[r.id];
          consider(r.pos.id, r.pos.x, r.pos.z, 2.5, () => ({
            promptHtml: rState.activated
              ? `${r.label} <span class="cost-tag">[PURGED]</span>`
              : rState.unavailable
                ? `${r.label} <span class="cost-tag cant-afford">[OBSTRUCTED — USE CONSOLE FALLBACK]</span>`
                : `<span class="key-cap">F</span> ACTIVATE ${r.label} <span class="cost-tag">[${ascSnap.relaysActivatedCount}/2]</span>`,
            canTrigger: rState.armed && !rState.activated && !rState.unavailable,
            onTrigger: () => {
              const res = this.ascendantCtrl.activatePurgeRelay(r.id, 'local');
              if (!res.success) this.sound.playError();
              this.updateHUD();
            },
          }));
        }
      }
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
          const wbBaseY = wb.y ?? 0;
          if (wb.isXr9Workbench) {
            const xr9Inst = this.loadout.find((w) => isXr9Weapon(w.id)) ?? null;
            const carryingXr9 = Boolean(xr9Inst);
            const carryingBaseXr9 = Boolean(xr9Inst && xr9Inst.id === XR9_WEAPON_ID);
            const xr9Meta = xr9Inst ? getXr9VariantMeta(xr9Inst.id) : XR9_VARIANT_META.xr9_resonance;

            // Phase 6.7.5 Priority 1: Final Step 5 Weapon Stabilization at Sub-Level Zero Workbench
            if (this.xr9QuestMgr && carryingBaseXr9 && this.xr9QuestMgr.isReadyToStabilize('local')) {
              const qSnap = this.xr9QuestMgr.getPlayerSnapshot('local');
              const pDef = qSnap.selectedPath ? XR9_QUEST_PATHS[qSnap.selectedPath] : null;
              if (pDef) {
                return {
                  promptHtml: `<span class="key-cap">F</span> STABILIZE ${pDef.name.toUpperCase()} <span class="cost-tag">[FINAL STEP 5/5 • PERMANENT LOCK]</span>`,
                  canTrigger: true,
                  onTrigger: () => {
                    const stRes = this.xr9QuestMgr.completeFinalStabilization('local', true);
                    if (stRes.success && stRes.weaponId && stRes.variant) {
                      this.giveWeapon(stRes.weaponId, false);
                      this.sound.playQuestComplete();
                      this.sound.playXr9Charge(stRes.variant);
                      this.spawnImpactSparks(new THREE.Vector3(wb.x, wbBaseY + 1.15, wb.z), pDef.accentHex, 24);
                      this.showToast(`${pDef.name.toUpperCase()} STABILIZED — UPGRADE COMPLETE!`);
                      this.devController?.log('info', 'XR-9 QUEST', `Completed ${pDef.name} upgrade quest at Sub-Level Zero workbench.`);
                      this.updateHUD();
                    } else {
                      this.sound.playError();
                    }
                  },
                };
              }
            }

            // Phase 6.7.5 Priority 2: Quest Activation (Select & Lock 1 of 4 Upgrade Paths)
            if (this.xr9QuestMgr && carryingBaseXr9 && this.xr9QuestMgr.canSelectPath('local', true)) {
              return {
                promptHtml: `<span class="key-cap">F</span> CALIBRATE XR-9 UPGRADE PATH <span class="cost-tag">[4 PATHS • SUB-LEVEL WORKBENCH]</span>`,
                canTrigger: true,
                onTrigger: () => {
                  this.openXr9PathModal();
                },
              };
            }

            const promptState = this.xr9WorkbenchMgr.getPromptState(
              'local',
              this.round,
              carryingXr9,
              xr9Inst ? xr9Inst.mag : 0,
              xr9Inst ? xr9Inst.reserve : 0,
              xr9Meta.magSize,
              xr9Meta.reserveMax,
              this.points,
              Date.now(),
              xr9Inst ? xr9Inst.id : null
            );
            if (promptState.action === 'recharge') {
              return {
                promptHtml: promptState.promptHtml,
                canTrigger: true,
                onTrigger: () => {
                  const targetInst = this.loadout.find((w) => isXr9Weapon(w.id));
                  if (!targetInst) return;
                  const tMeta = getXr9VariantMeta(targetInst.id);
                  const res = this.xr9WorkbenchMgr.executeRecharge(
                    'local',
                    this.round,
                    true,
                    targetInst.mag,
                    targetInst.reserve,
                    tMeta.magSize,
                    tMeta.reserveMax,
                    this.points,
                    (cost) => {
                      if (this.points < cost) return false;
                      this.addPoints(-cost, false, 'spend');
                      return true;
                    },
                    Date.now(),
                    targetInst.id
                  );
                  if (res.success) {
                    targetInst.mag = tMeta.magSize;
                    targetInst.reserve = tMeta.reserveMax;
                    this.reloading = false;
                    this.reloadTimer = 0;
                    this.sound.playXr9Charge(tMeta.variant);
                    this.sound.playPurchase();
                    this.spawnImpactSparks(new THREE.Vector3(wb.x, wbBaseY + 1.15, wb.z), tMeta.accentHex, 14);
                    this.showToast(`${tMeta.shortName} CELLS RECHARGED (100% • -${res.costDeducted} PTS)`);
                    this.devController?.log('info', 'XR-9', `Recharged ${tMeta.displayName} cells at ${wb.label} (-${res.costDeducted} pts, R${this.round}).`);
                  } else {
                    this.sound.playError();
                  }
                },
              };
            }
            if (promptState.action === 'reclaim') {
              return {
                promptHtml: promptState.promptHtml,
                canTrigger: true,
                onTrigger: () => {
                  if (!this.xr9WorkbenchMgr.canReclaim('local', this.loadout.some((w) => isXr9Weapon(w.id)))) return;
                  const reclaimId = promptState.reclaimWeaponId ?? this.xr9WorkbenchMgr.getOwnedWeaponId('local');
                  const rMeta = XR9_VARIANT_META[reclaimId];
                  this.giveWeapon(reclaimId, false);
                  this.sound.playBuildableCraft();
                  this.spawnImpactSparks(new THREE.Vector3(wb.x, wbBaseY + 1.15, wb.z), rMeta.accentHex, 14);
                  this.showToast(`RECLAIMED ${rMeta.displayName.toUpperCase()} — ${XR9_AMMO_TYPE_LABEL}`);
                  this.devController?.log('info', 'XR-9', `Reclaimed ${rMeta.displayName} at ${wb.label}.`);
                },
              };
            }
            if (promptState.action === 'craft') {
              return {
                promptHtml: promptState.promptHtml,
                canTrigger: true,
                onTrigger: () => {
                  if (!this.xr9WorkbenchMgr.markCrafted('local')) return;
                  this.giveWeapon(XR9_WEAPON_ID, false);
                  this.sound.playBuildableCraft();
                  this.spawnImpactSparks(new THREE.Vector3(wb.x, wbBaseY + 1.15, wb.z), 0x62e2f2, 18);
                  this.showToast(`ASSEMBLED ${XR9_DISPLAY_NAME.toUpperCase()} — ${XR9_AMMO_TYPE_LABEL}`);
                  this.devController?.log('info', 'XR-9', `Assembled XR-9 Resonance Emitter at ${wb.label}.`);
                },
              };
            }
            if (
              promptState.action === 'recharged_this_round' ||
              promptState.action === 'insufficient_points' ||
              promptState.action === 'owned_full'
            ) {
              return {
                promptHtml: promptState.promptHtml,
                canTrigger: false,
                onTrigger: () => this.sound.playError(),
              };
            }
            // If XR-9 components are not yet ready, still allow standard buildables if ready; otherwise show XR-9 prompt
            const readyStdId = ALL_BUILDABLE_IDS.find((id) => {
              if (!this.buildableMgr.canCraft(id)) return false;
              if (id === 'defensive_shield') return this.buildableMgr.shieldHp < this.buildableMgr.shieldMaxHp;
              return this.buildableMgr.deployableCharges < 2 || this.buildableMgr.activeDeployable !== id;
            });
            if (!readyStdId) {
              return {
                promptHtml: promptState.promptHtml,
                canTrigger: false,
                onTrigger: () => {},
              };
            }
          }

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
                  this.spawnImpactSparks(new THREE.Vector3(wb.x, wbBaseY + 1.15, wb.z), recipe.accentColor, 16);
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
    // Project onto the 2.0m interior window face & ignore own sill collider so standing directly
    // against a window or approaching at an angle never self-occludes the repair prompt.
    for (const win of this.facility.windows) {
      if (win.planks >= win.maxPlanks) continue;
      const sideDot = (px - win.x) * win.inwardX + (pz - win.z) * win.inwardZ;
      if (sideDot <= -0.05) continue;
      const [winTx, winTz] = this.getWindowInteractionPoint(win, px, pz);
      consider(
        win.id,
        winTx,
        winTz,
        2.4,
        () => {
          const repairCap = Math.min(500, 40 + (this.round - 1) * 50);
          const canEarnPts = this.roundRepairPointsEarned < repairCap;
          const repairPts = this.powerUpMgr?.isActive('double_points') ? 20 : 10;
          return {
            promptHtml: canEarnPts
              ? `<span class="key-cap">HOLD E/F</span> REPAIR BARRICADE (+${repairPts} PTS)`
              : `<span class="key-cap">HOLD E/F</span> REPAIR BARRICADE [ROUND CAP]`,
            canTrigger: true,
            holdMode: true,
            onTrigger: () => {
              if (win.repairCooldown <= 0 && win.planks < win.maxPlanks) {
                win.plankMeshes[win.planks].visible = true;
                win.planks += 1;
                win.repairCooldown = 0.55;
                if (this.roundRepairPointsEarned < repairCap) {
                  this.roundRepairPointsEarned += 10;
                  this.addPoints(10, true, 'repair');
                }
                this.sound.playBarricadeRepair();
              }
            },
          };
        },
        undefined,
        win.id
      );
    }

    // Phase 6.7.18: Optional Audio Logs & Classified Documents (only considered when no critical gameplay prompt is closer)
    if (!best && this.worldStorytelling && !this.documentViewerOpen) {
      const ws = this.worldStorytelling;
      const activeLog = ws.getActiveAudioLog();
      for (const log of ws.getAudioStations()) {
        consider(`audiolog_${log.id}`, log.x, log.z, 2.35, () => {
          const isThisPlaying = activeLog?.id === log.id;
          return {
            promptHtml: isThisPlaying
              ? `<span class="key-cap">F</span> STOP RECORDING — ${log.code}`
              : `<span class="key-cap">F</span> PLAY AUDIO LOG — ${log.code} (${log.speakerName})`,
            canTrigger: true,
            onTrigger: () => {
              this.sound.unlock();
              ws.interactWithAudioLog(log.id);
            },
          };
        });
      }
      for (const doc of ws.getDocuments()) {
        consider(`doc_${doc.id}`, doc.x, doc.z, 2.35, () => ({
          promptHtml: `<span class="key-cap">F</span> READ RECORD — ${doc.code}`,
          canTrigger: true,
          onTrigger: () => {
            this.sound.unlock();
            ws.interactWithDocument(doc.id);
          },
        }));
      }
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

  private getGenesisExternalState(): GenesisExternalState {
    return {
      powerOn: this.powerOn,
      easyEchoCompleted: this.echoCompleted,
      mediumBlackboxCompleted: this.blackboxState.completed,
      currentRound: this.round,
    };
  }

  private renderGenesisDialogue(beat: GenesisDialogueBeat | null): void {
    if (!beat) {
      this.captionCtrl.clear('gameplay');
      this.elGenesisDlgBox?.classList.remove('visible');
      return;
    }
    this.elEchoLog.classList.remove('visible');
    this.echoLogTimer = 0;
    this.captionCtrl.show({
      id: beat.id,
      speaker: normalizeSpeakerId(beat.speaker),
      speakerName: beat.speakerLabel,
      text: beat.text,
      context: 'gameplay',
      priority: 2,
    });
    if (this.elGenesisDlgSpeaker) this.elGenesisDlgSpeaker.textContent = beat.speakerLabel;
    if (this.elGenesisDlgText) this.elGenesisDlgText.textContent = beat.text;
    if (this.elGenesisDlgMeta) this.elGenesisDlgMeta.textContent = beat.meta;
    this.sound.playDialogueVoiceCadence(beat.speaker);
  }

  private teleportToGenesisTerminal(): { x: number; y: number; z: number } {
    this.unlockedZones.add('containment');
    this.unlockedZones.add('sublevel_zero');
    const tp = GENESIS_TERMINAL_POS.teleportPos;
    this.playerX = tp.x;
    this.playerZ = tp.z;
    this.playerY = tp.y + 1.65;
    this.playerVelY = 0;
    this.camera.position.set(this.playerX, this.playerY, this.playerZ);
    this.camera.rotation.set(-0.08, tp.yaw, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
    this.updateHUD();
    return { x: this.playerX, y: this.playerY, z: this.playerZ };
  }

  private teleportToGenesisEncounterConsole(): { x: number; y: number; z: number } {
    this.unlockedZones.add('containment');
    this.unlockedZones.add('sublevel_zero');
    const tp = GENESIS_ENCOUNTER_CONSOLE_POS.teleportPos;
    this.playerX = tp.x;
    this.playerZ = tp.z;
    this.playerY = tp.y + 1.65;
    this.playerVelY = 0;
    this.camera.position.set(this.playerX, this.playerY, this.playerZ);
    this.camera.rotation.set(-0.06, tp.yaw, 0, 'YXZ');
    this.camera.updateMatrixWorld(true);
    this.updateHUD();
    return { x: this.playerX, y: this.playerY, z: this.playerZ };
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
      this.startInEngineCinematic('echo_intro');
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
    if (!forceAllClues) {
      this.startInEngineCinematic('echo_complete');
    }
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

  // =========================================================================
  // PROJECT ECHO: BLACKBOX (MEDIUM EASTER EGG — 6-STAGE QUEST)
  // =========================================================================

  private syncBlackboxVisuals(): void {
    const bb = this.blackboxState;
    const mapBb = this.facility?.blackbox;
    if (!mapBb) return;

    // Update 3 tapes
    for (const tape of mapBb.tapes) {
      const collected = bb.tapesCollected.includes(tape.id);
      tape.root.visible = !collected;
      tape.indicatorMat.emissiveIntensity = bb.started && !collected ? 1.8 : 0.45;
    }

    // Update Research Wing Tape Deck
    mapBb.tapeDeck.updateDeckVisual(bb.tapesCollected.length, bb.tapesLoaded);

    // Update 3 Frequency Gauges
    const gaugesActive = bb.stage >= 2;
    for (const g of mapBb.gauges) {
      g.updateDigit(bb.frequencySolution[g.channelIndex], gaugesActive);
    }

    // Update Auxiliary Research 3-Dial Console
    const consoleState = bb.frequencyCalibrated
      ? 'calibrated'
      : this.blackboxDialErrorTimer > 0
        ? 'error'
        : bb.stage >= 2
          ? 'ready'
          : 'locked';
    mapBb.freqConsole.updateConsoleVisual(bb.dialInputs, consoleState);

    // Update 3 Lockdown Valves
    for (const v of mapBb.valves) {
      if (bb.valvesCompleted || bb.valvesActivated.includes(v.id)) {
        v.setValveVisual('active');
      } else if (bb.stage === 3) {
        v.setValveVisual('pending');
      } else {
        v.setValveVisual('locked');
      }
    }

    // Update Central Testing Chamber Upload Console
    const upState = bb.uploadCompleted
      ? 'complete'
      : bb.uploadActive
        ? bb.uploadPaused
          ? 'paused'
          : 'uploading'
        : bb.stage === 4
          ? 'ready'
          : 'locked';
    mapBb.uploadConsole.updateUploadVisual(
      upState,
      bb.uploadProgress / Math.max(1, bb.uploadDuration),
      Math.max(0, bb.uploadDuration - bb.uploadProgress)
    );

    // Update Research Wing Terminal CRT for Blackbox states when Easy Echo is done
    const term = this.facility?.projectEcho?.terminal;
    if (term?.setBlackboxScreen && this.echoCompleted) {
      if (bb.completed) {
        term.setBlackboxScreen('BLACKBOX // DECRYPTED', 'TRANSMISSION ARCHIVED', 0x4ef2c8);
      } else if (bb.stage === 5 && bb.uploadCompleted) {
        term.setBlackboxScreen('BLACKBOX // READY', 'ENGAGE FINAL PLAYBACK', 0x48e6ff);
      } else if (bb.started) {
        term.setBlackboxScreen('SECONDARY CARRIER', `STAGE ${bb.stage}/6 ACTIVE`, 0xffaa38);
      }
    }

    // Update Facility Dossier lore entry visibility
    if (this.elLoreBlackboxEntry && this.elLoreBlackboxBody) {
      const unlocked = bb.loreUnlocked || this.blackboxLorePersisted;
      this.elLoreBlackboxEntry.style.display = unlocked ? 'block' : 'none';
      if (unlocked) {
        this.elLoreBlackboxBody.textContent = `${BLACKBOX_LORE_ENTRY.subtitle}: ${BLACKBOX_LORE_ENTRY.body}`;
      }
    }
  }

  private getBlackboxDevSnapshot(): BlackboxDevSnapshot {
    const bb = this.blackboxState;
    const mapBb = this.facility.blackbox;
    return {
      ...bb,
      tapesCollected: [...bb.tapesCollected],
      frequencySolution: [...bb.frequencySolution] as [number, number, number],
      dialInputs: [...bb.dialInputs] as [number, number, number],
      gaugesInspected: [...bb.gaugesInspected],
      valvesActivated: [...bb.valvesActivated],
      prerequisitesMet: this.echoCompleted && this.powerOn,
      easyEchoCompleted: this.echoCompleted,
      powerOn: this.powerOn,
      stageLabel: getBlackboxStageLabel(bb),
      tapes: mapBb.tapes.map((t) => ({
        id: t.id,
        label: t.label,
        zone: t.zone,
        collected: bb.tapesCollected.includes(t.id),
        x: t.teleportPos.x,
        z: t.teleportPos.z,
        yaw: t.teleportPos.yaw,
      })),
      tapeDeckPos: { ...mapBb.tapeDeck.teleportPos },
      gauges: mapBb.gauges.map((g) => ({
        id: g.id,
        label: g.label,
        zone: g.zone,
        digit: bb.frequencySolution[g.channelIndex],
        inspected: bb.gaugesInspected.includes(g.id),
        x: g.teleportPos.x,
        z: g.teleportPos.z,
        yaw: g.teleportPos.yaw,
      })),
      freqConsolePos: { ...mapBb.freqConsole.teleportPos },
      valves: mapBb.valves.map((v) => ({
        id: v.id,
        label: v.label,
        zone: v.zone,
        activated: bb.valvesActivated.includes(v.id),
        orderIndex: v.orderIndex,
        x: v.teleportPos.x,
        z: v.teleportPos.z,
        yaw: v.teleportPos.yaw,
      })),
      uploadConsolePos: { ...mapBb.uploadConsole.teleportPos },
    };
  }

  private startBlackboxQuest(forcePrereqs = false): boolean {
    if (this.blackboxState.started) return true;
    if (forcePrereqs) {
      if (!this.echoCompleted) this.completeProjectEcho(true);
      if (!this.powerOn) {
        this.powerOn = true;
        this.facility.setPowerState(true);
      }
    }
    if (!this.echoCompleted || !this.powerOn) {
      this.sound.playError();
      this.showToast('REQUIRES PROJECT ECHO COMPLETE & MAIN POWER ONLINE');
      return false;
    }
    this.blackboxState.started = true;
    this.blackboxState.stage = 1;
    this.sound.playBlackboxCarrier();
    this.showEchoLog(
      'SECONDARY CARRIER // BAND 09 DETECTED',
      '"...Backup analog telemetry reels were sealed before the 03:17 blackout. Begin recovery at the Research Archives mezzanine..."',
      'PROJECT ECHO: BLACKBOX — STAGE 1/6',
      7.5,
      false
    );
    this.showToast('SECONDARY CARRIER LOCKED — CHECK RESEARCH ARCHIVES MEZZANINE');
    if (!forcePrereqs) {
      this.startInEngineCinematic('blackbox_intro');
    }
    this.syncBlackboxVisuals();
    this.updateHUD();
    return true;
  }

  private collectBlackboxTape(tapeId: BlackboxTapeId, silent = false): boolean {
    const bb = this.blackboxState;
    if (!bb.started || bb.tapesCollected.includes(tapeId)) return false;
    const tape = this.facility.blackbox.tapes.find((t) => t.id === tapeId);
    if (!tape) return false;
    bb.tapesCollected.push(tapeId);
    this.syncBlackboxVisuals();
    if (!silent) {
      this.sound.playTapePickup();
      const count = bb.tapesCollected.length;
      const meta =
        count >= 3
          ? 'ALL 3 REELS RECOVERED — LOAD INTO RESEARCH WING TAPE DECK'
          : `TELEMETRY REELS: ${count}/3 RECOVERED`;
      this.showEchoLog(tape.logHeader, tape.logMessage, meta, 6.5, false);
      this.showToast(meta);
    }
    this.updateHUD();
    return true;
  }

  private loadBlackboxTapeDeck(silent = false): boolean {
    const bb = this.blackboxState;
    if (!bb.started || bb.tapesLoaded || bb.tapesCollected.length < 3) return false;
    bb.tapesLoaded = true;
    bb.departmentOrderRevealed = true;
    bb.stage = 2;
    this.blackboxTapeSpinTimer = 6.0;
    this.syncBlackboxVisuals();
    if (!silent) {
      this.sound.playTapeDeckPlayback();
      this.showEchoLog(
        'TAPE DECK PLAYBACK // DEPARTMENT ORDER DECODED',
        'LOCKDOWN VALVE SEQUENCE: 1. CONTAINMENT WING → 2. LOADING BAY → 3. EXTERIOR CHECKPOINT 04. Carrier gauges are now live in Power Station, Reactor Complex, and Maintenance Tunnels.',
        'STAGE 2 COMPLETE — CALIBRATE FREQUENCY IN AUXILIARY RESEARCH',
        9.0,
        false
      );
      this.showToast('REELS DECODED — INSPECT GAUGES & CALIBRATE IN AUXILIARY RESEARCH');
    }
    this.updateHUD();
    return true;
  }

  private inspectBlackboxGauge(gaugeId: BlackboxGaugeId, digit: number): void {
    const bb = this.blackboxState;
    if (bb.stage < 2) return;
    if (!bb.gaugesInspected.includes(gaugeId)) {
      bb.gaugesInspected.push(gaugeId);
    }
    const g = this.facility.blackbox.gauges.find((item) => item.id === gaugeId);
    this.sound.playDialClick(digit);
    this.showEchoLog(
      `${g ? g.label : 'ANALOG GAUGE'} // LIVE READING`,
      `Carrier channel ${g ? g.channelTag : ''} stabilized at digit [ ${digit} ]. Enter all three readings on the Auxiliary Research calibration console.`,
      `GAUGES INSPECTED: ${bb.gaugesInspected.length}/3`,
      5.2,
      false
    );
    this.updateHUD();
  }

  private cycleBlackboxDial(dialIndex: number): void {
    const bb = this.blackboxState;
    if (bb.stage !== 2 || bb.frequencyCalibrated) return;
    if (dialIndex < 0 || dialIndex > 2) return;
    bb.dialInputs[dialIndex] = bb.dialInputs[dialIndex] >= 9 ? 1 : bb.dialInputs[dialIndex] + 1;
    this.blackboxDialErrorTimer = 0;
    this.sound.playDialClick(bb.dialInputs[dialIndex]);
    this.syncBlackboxVisuals();
    this.updateHUD();
  }

  private submitBlackboxFrequency(): boolean {
    const bb = this.blackboxState;
    if (bb.stage !== 2 || bb.frequencyCalibrated) return false;
    const [s1, s2, s3] = bb.frequencySolution;
    const [d1, d2, d3] = bb.dialInputs;
    if (d1 === s1 && d2 === s2 && d3 === s3) {
      bb.frequencyCalibrated = true;
      bb.stage = 3;
      this.sound.playDialConfirm();
      this.showEchoLog(
        'FREQUENCY CALIBRATION // SIGNAL LOCKED',
        'Carrier harmonic matched. Lockdown valves are now armed across Containment Wing, Loading Bay, and Exterior Checkpoint 04.',
        'STAGE 3 COMPLETE — ENGAGE VALVES IN DEPARTMENT ORDER (90s)',
        7.5,
        true
      );
      this.showToast('FREQUENCY CALIBRATED — LOCKDOWN VALVES ARMED');
      this.syncBlackboxVisuals();
      this.updateHUD();
      return true;
    }
    // Wrong input: buzzer + reset ONLY the current dial inputs
    bb.dialInputs = [1, 1, 1];
    this.blackboxDialErrorTimer = 1.6;
    this.sound.playDialError();
    this.showToast('FREQUENCY MISMATCH — DIAL INPUT RESET');
    this.syncBlackboxVisuals();
    this.syncBlackboxFreqModalUI('MISMATCH DETECTED — INPUT DIALS RESET');
    this.updateHUD();
    return false;
  }

  private getActiveQuestHintBundle() {
    return resolveActiveQuestHint({
      powerOn: this.powerOn,
      echoStarted: this.echoStarted,
      echoCompleted: this.echoCompleted,
      echoCluesFoundIds: Array.from(this.echoCluesFound),
      blackbox: this.blackboxState,
      genesis: this.genesisMgr ? this.genesisMgr.getSnapshot({
        powerOn: this.powerOn,
        easyEchoCompleted: this.echoCompleted,
        mediumBlackboxCompleted: this.blackboxState.completed,
        currentRound: this.round,
      }) : null,
      vanceDefeated: this.overloadedCtrl?.isDefeatedPermanently() ?? false,
      thorneDefeated: this.ascendantCtrl?.isDefeatedPermanently() ?? false,
    });
  }

  private cycleQuestHintTier(): QuestHintTier {
    const next = ((this.questHintTier + 1) % 4) as QuestHintTier;
    return this.setQuestHintTier(next);
  }

  private setQuestHintTier(tier: QuestHintTier): QuestHintTier {
    this.questHintTier = tier;
    if (tier > 0) {
      this.questTrackerVisible = true;
    }
    this.updateHUD();
    return this.questHintTier;
  }

  private bindQuestHintAndFreqModal(): void {
    this.elQuestHintBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cycleQuestHintTier();
    });
    this.elBbFreqCloseBtn?.addEventListener('click', () => {
      this.closeBlackboxFreqModal();
    });
    this.elBbFreqSubmitBtn?.addEventListener('click', () => {
      const ok = this.submitBlackboxFrequency();
      if (ok) {
        this.closeBlackboxFreqModal();
      }
    });
    this.elBbFreqModal?.querySelectorAll<HTMLButtonElement>('[data-bb-dial]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.bbDial ?? '0');
        const delta = Number(btn.dataset.bbDelta ?? '1');
        const bb = this.blackboxState;
        if (bb.stage !== 2 || bb.frequencyCalibrated || idx < 0 || idx > 2) return;
        let v = bb.dialInputs[idx] + delta;
        if (v > 9) v = 1;
        if (v < 1) v = 9;
        bb.dialInputs[idx] = v;
        this.blackboxDialErrorTimer = 0;
        this.sound.playDialClick(v);
        this.syncBlackboxVisuals();
        this.syncBlackboxFreqModalUI();
        this.updateHUD();
      });
    });
  }

  private openBlackboxFreqModal(): void {
    if (!this.elBbFreqModal) return;
    this.bbFreqModalOpen = true;
    this.elBbFreqModal.classList.add('visible');
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore in headless/mobile environments
      }
    }
    this.syncBlackboxFreqModalUI();
  }

  private closeBlackboxFreqModal(): void {
    if (!this.elBbFreqModal) return;
    this.bbFreqModalOpen = false;
    this.elBbFreqModal.classList.remove('visible');
  }

  private syncBlackboxFreqModalUI(statusOverride?: string): void {
    const bb = this.blackboxState;
    for (let i = 0; i < 3; i++) {
      const el = document.getElementById(`bb-freq-val-${i}`);
      if (el) el.textContent = String(bb.dialInputs[i]);
    }
    if (this.elBbFreqStatus) {
      this.elBbFreqStatus.textContent =
        statusOverride ??
        (bb.frequencyCalibrated
          ? 'SIGNAL LOCKED // CONTAINMENT VALVES ARMED'
          : `CURRENT INPUT: ${bb.dialInputs.join('-')} • GAUGES READ: ${bb.gaugesInspected.length}/3`);
    }
  }

  private activateBlackboxValve(valveId: BlackboxValveId): boolean {
    const bb = this.blackboxState;
    if (bb.stage !== 3 || bb.valvesCompleted) return false;
    if (bb.valvesActivated.includes(valveId)) return false;

    const expectedId = BLACKBOX_VALVE_ORDER[bb.valvesActivated.length];
    if (valveId !== expectedId) {
      // Incorrect order: reset Stage 4 valve sequence cleanly without locking quest
      bb.valvesActivated = [];
      bb.valveTimerActive = false;
      bb.valveTimerRemaining = BLACKBOX_VALVE_TIMER_SEC;
      this.sound.playDialError();
      const vObj = this.facility.blackbox.valves.find((v) => v.id === valveId);
      vObj?.setValveVisual('error');
      this.showToast('WRONG VALVE ORDER — LOCKDOWN SEQUENCE RESET');
      this.syncBlackboxVisuals();
      this.updateHUD();
      return false;
    }

    if (bb.valvesActivated.length === 0) {
      bb.valveTimerActive = true;
      bb.valveTimerRemaining = BLACKBOX_VALVE_TIMER_SEC;
    }
    const stepIdx = bb.valvesActivated.length;
    bb.valvesActivated.push(valveId);
    this.sound.playBlackboxValve(stepIdx);

    if (bb.valvesActivated.length >= BLACKBOX_VALVE_ORDER.length) {
      bb.valveTimerActive = false;
      bb.valvesCompleted = true;
      bb.stage = 4;
      this.sound.playDialConfirm();
      this.showEchoLog(
        'CONTAINMENT VALVES // SEQUENCE COMPLETE',
        'All three sector pressure locks engaged in order. Blackbox Upload Module unlocked in the Central Testing Chamber.',
        'STAGE 4 COMPLETE — PROCEED TO CENTRAL TESTING CHAMBER',
        7.5,
        true
      );
      this.showToast('LOCKDOWN VALVES COMPLETE — UPLOAD MODULE READY IN TESTING CHAMBER');
    } else {
      const rem = Math.ceil(bb.valveTimerRemaining);
      this.showToast(`VALVE ${bb.valvesActivated.length}/3 ENGAGED — ${rem}s REMAINING`);
    }
    this.syncBlackboxVisuals();
    this.updateHUD();
    return true;
  }

  private startBlackboxUpload(): boolean {
    const bb = this.blackboxState;
    if (bb.stage !== 4 || bb.uploadActive || bb.uploadCompleted) return false;
    bb.uploadActive = true;
    bb.uploadPaused = false;
    bb.uploadProgress = 0;
    this.blackboxDefenseSpawnTimer = 2.0;
    this.sound.playBlackboxUploadStart();
    this.showEchoLog(
      'BLACKBOX UPLOAD // LOCKDOWN DEFENSE ACTIVE',
      'Telemetry uplink initiated (60 seconds). Hold the Central Testing Chamber against incoming Agile Test Subjects and Armored Containment Units.',
      'HOLD CHAMBER — UPLOAD PAUSES IF UNMANNED',
      6.5,
      false
    );
    this.showToast('BLACKBOX UPLOAD STARTED — HOLD CENTRAL TESTING CHAMBER (60s)');
    this.syncBlackboxVisuals();
    this.updateHUD();
    return true;
  }

  private spawnBlackboxDefenseEnemy(): void {
    const bb = this.blackboxState;
    // Scale defense cap cleanly for solo (1P) vs co-op (2-4P) without flooding or trapping players
    const playerScale = Math.max(1, Math.min(4, this.blackboxCoopPlayerCount));
    const maxDefenseAlive = 3 + playerScale * 2; // Solo: 5, 2P: 7, 3P: 9, 4P: 11
    const aliveSpecials = this.zombieMgr.zombies.filter(
      (z) => z.aiState !== 'DEAD' && (z.type === 'agile_subject' || z.type === 'armored_unit')
    ).length;
    if (aliveSpecials >= maxDefenseAlive) return;

    // Pick valid ground spawn points inside/adjacent to Testing Chamber without altering window or hound spawn rules
    const testingSpawns = this.facility.houndSpawns.filter(
      (sp) => sp.zone === 'testing' || sp.zone === 'research' || sp.zone === 'power'
    );
    const pool = testingSpawns.filter((sp) => Math.hypot(sp.x - this.playerX, sp.z - this.playerZ) > 5.0);
    const sp = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : testingSpawns[0];
    if (!sp) return;

    const yaw = Math.atan2(this.playerX - sp.x, this.playerZ - sp.z);
    const aliveArmored = this.zombieMgr.zombies.filter((z) => z.aiState !== 'DEAD' && z.type === 'armored_unit').length;
    const maxArmored = playerScale >= 3 ? 2 : 1;
    const spawnArmored = bb.defenseSpawned > 0 && bb.defenseSpawned % 3 === 2 && aliveArmored < maxArmored;
    if (spawnArmored) {
      this.zombieMgr.spawnArmoredUnitAt(sp.x, sp.z, yaw, Math.max(4, this.round));
      this.sound.playArmoredGroan();
    } else {
      this.zombieMgr.spawnAgileSubjectAt(sp.x, sp.z, yaw, Math.max(4, this.round));
      this.sound.playAgileHiss();
    }
    bb.defenseSpawned += 1;
  }

  private updateBlackboxQuest(dt: number): void {
    const bb = this.blackboxState;

    // Spin tape deck spools gently during playback
    if (this.blackboxTapeSpinTimer > 0 && this.facility?.blackbox) {
      this.blackboxTapeSpinTimer = Math.max(0, this.blackboxTapeSpinTimer - dt);
      this.facility.blackbox.tapeDeck.leftSpool.rotation.z -= dt * 4.5;
      this.facility.blackbox.tapeDeck.rightSpool.rotation.z -= dt * 4.5;
    }

    if (this.blackboxDialErrorTimer > 0) {
      this.blackboxDialErrorTimer = Math.max(0, this.blackboxDialErrorTimer - dt);
      if (this.blackboxDialErrorTimer === 0) {
        this.syncBlackboxVisuals();
      }
    }

    // Stage 4: 90-second Containment Valve sequence countdown
    if (bb.stage === 3 && bb.valveTimerActive && !bb.valvesCompleted) {
      bb.valveTimerRemaining = Math.max(0, bb.valveTimerRemaining - dt);
      if (bb.valveTimerRemaining <= 0) {
        bb.valvesActivated = [];
        bb.valveTimerActive = false;
        bb.valveTimerRemaining = BLACKBOX_VALVE_TIMER_SEC;
        this.sound.playDialError();
        this.showToast('VALVE TIMER EXPIRED — LOCKDOWN SEQUENCE RESET');
        this.syncBlackboxVisuals();
      }
    }

    // Stage 5: 60-second Telemetry Upload & Lockdown Defense
    if (bb.stage === 4 && bb.uploadActive && !bb.uploadCompleted) {
      const playerZone = this.facility.getZoneAt(this.playerX, this.playerZ);
      const localLivingInChamber = !this.downed && playerZone === 'testing';
      const wasPaused = bb.uploadPaused;

      if (localLivingInChamber) {
        bb.uploadPaused = false;
        bb.uploadProgress = Math.min(bb.uploadDuration, bb.uploadProgress + dt);
        if (wasPaused) {
          this.sound.playBlackboxUploadStart();
          this.showToast('BLACKBOX UPLOAD RESUMED');
        }
        // Controlled defense waves (Agile Test Subjects + Armored Containment Units)
        if (!this.zombieMgr.aiPaused) {
          this.blackboxDefenseSpawnTimer -= dt;
          if (this.blackboxDefenseSpawnTimer <= 0) {
            this.spawnBlackboxDefenseEnemy();
            const playerScale = Math.max(1, Math.min(4, this.blackboxCoopPlayerCount));
            this.blackboxDefenseSpawnTimer = Math.max(4.5, 9.0 - playerScale * 1.1);
          }
        }
      } else {
        // Pause (never reset!) when player leaves chamber or is downed
        bb.uploadPaused = true;
        if (!wasPaused) {
          this.sound.playBlackboxUploadPause();
          this.showToast('UPLOAD PAUSED — RETURN TO CENTRAL TESTING CHAMBER');
        }
      }

      this.syncBlackboxVisuals();

      if (bb.uploadProgress >= bb.uploadDuration) {
        bb.uploadActive = false;
        bb.uploadPaused = false;
        bb.uploadCompleted = true;
        bb.stage = 5;
        this.sound.playBlackboxUploadComplete();
        this.showEchoLog(
          'BLACKBOX UPLOAD // 100% COMPLETE',
          'Encrypted telemetry packet transferred to the Research Wing terminal. Return to the PROJECT ECHO terminal for final decryption.',
          'STAGE 5 COMPLETE — RETURN TO RESEARCH WING TERMINAL',
          8.0,
          true
        );
        this.showToast('UPLOAD COMPLETE — RETURN TO RESEARCH WING TERMINAL');
        this.startInEngineCinematic('blackbox_upload_reveal');
        this.syncBlackboxVisuals();
        this.updateHUD();
      }
    }
  }

  private grantBlackboxRewardsOnce(): string {
    const bb = this.blackboxState;
    if (bb.rewardGranted) return bb.rewardSummary;
    bb.rewardGranted = true;
    this.claimedQuestRewards.add('quest_project_echo_blackbox');

    // 1. +2,500 team-wide bonus points
    this.addPoints(BLACKBOX_BONUS_POINTS, false, 'bonus');

    // 2. One free random eligible Bio-Stim (if <4 perks and not owned), otherwise Max Ammo
    const chosenStim = pickEligibleRewardStim(this.ownedStims, this.gameMode, this.emergencyDefibPurchases);
    let perkOrAmmoText = 'MAX AMMO';
    if (chosenStim) {
      if (chosenStim === 'emergency_defib' && this.gameMode === 'solo') {
        this.emergencyDefibPurchases = Math.min(3, this.emergencyDefibPurchases + 1);
        this.soloRevivesLeft += 1;
      }
      this.ownedStims.add(chosenStim);
      if (chosenStim === 'vitality') {
        this.maxHealth = 250;
        this.health = this.maxHealth;
      }
      const def = this.facility.bioStims.find((s) => s.id === chosenStim);
      perkOrAmmoText = `FREE BIO-STIM: ${(def ? def.shortName : chosenStim).toUpperCase()}`;
    } else {
      for (const w of this.loadout) {
        const stats = this.getStatsFor(w);
        w.mag = stats.magSize;
        w.reserve = stats.reserveMax;
      }
      this.grenades = this.maxGrenades;
      perkOrAmmoText = 'MAX AMMO (4-PERK CAP)';
    }

    // 3. Unlock persistent PROJECT ECHO: BLACKBOX lore entry
    bb.loreUnlocked = true;
    this.blackboxLorePersisted = true;
    saveBlackboxLoreUnlocked();

    bb.rewardSummary = `+${BLACKBOX_BONUS_POINTS.toLocaleString('en-US')} PTS • ${perkOrAmmoText}`;
    return bb.rewardSummary;
  }

  private completeBlackboxFinalPlayback(forceFromDev = false): void {
    const bb = this.blackboxState;
    if (bb.completed) return;
    if (forceFromDev) {
      if (!this.echoCompleted) this.completeProjectEcho(true);
      if (!this.powerOn) {
        this.powerOn = true;
        this.facility.setPowerState(true);
      }
      bb.started = true;
      bb.tapesCollected = ['bb_tape_archives', 'bb_tape_annex', 'bb_tape_ops'];
      bb.tapesLoaded = true;
      bb.departmentOrderRevealed = true;
      bb.frequencyCalibrated = true;
      bb.valvesActivated = [...BLACKBOX_VALVE_ORDER];
      bb.valvesCompleted = true;
      bb.uploadActive = false;
      bb.uploadPaused = false;
      bb.uploadProgress = bb.uploadDuration;
      bb.uploadCompleted = true;
      bb.stage = 5;
    }
    if (bb.stage < 5 || !bb.uploadCompleted) return;

    bb.completed = true;
    bb.finalTransmissionPlayed = true;
    bb.stage = 6;
    const rewardText = this.grantBlackboxRewardsOnce();

    this.sound.playBlackboxFinalTransmission();
    this.showEchoLog(
      BLACKBOX_LORE_ENTRY.title,
      BLACKBOX_LORE_ENTRY.body,
      `BLACKBOX: DECRYPTED • ${rewardText}`,
      14.0,
      true
    );
    this.showToast(`BLACKBOX: DECRYPTED • ${rewardText}`);
    if (!forceFromDev) {
      this.startInEngineCinematic('blackbox_complete');
    }
    this.syncBlackboxVisuals();
    this.updateHUD();
  }

  private jumpBlackboxStageDev(targetStage: number): void {
    if (!this.echoCompleted) this.completeProjectEcho(true);
    if (!this.powerOn) {
      this.powerOn = true;
      this.facility.setPowerState(true);
    }
    const bb = this.blackboxState;
    bb.started = true;
    bb.completed = false;
    bb.uploadActive = false;
    bb.uploadPaused = false;
    bb.valveTimerActive = false;
    bb.valveTimerRemaining = BLACKBOX_VALVE_TIMER_SEC;

    if (targetStage <= 1) {
      bb.stage = 1;
      bb.tapesCollected = [];
      bb.tapesLoaded = false;
      bb.departmentOrderRevealed = false;
      bb.frequencyCalibrated = false;
      bb.valvesActivated = [];
      bb.valvesCompleted = false;
      bb.uploadProgress = 0;
      bb.uploadCompleted = false;
    } else if (targetStage === 2) {
      bb.stage = 2;
      bb.tapesCollected = ['bb_tape_archives', 'bb_tape_annex', 'bb_tape_ops'];
      bb.tapesLoaded = true;
      bb.departmentOrderRevealed = true;
      bb.frequencyCalibrated = false;
      bb.dialInputs = [1, 1, 1];
      bb.valvesActivated = [];
      bb.valvesCompleted = false;
      bb.uploadProgress = 0;
      bb.uploadCompleted = false;
    } else if (targetStage === 3) {
      bb.stage = 3;
      bb.tapesCollected = ['bb_tape_archives', 'bb_tape_annex', 'bb_tape_ops'];
      bb.tapesLoaded = true;
      bb.departmentOrderRevealed = true;
      bb.frequencyCalibrated = true;
      bb.dialInputs = [...bb.frequencySolution] as [number, number, number];
      bb.valvesActivated = [];
      bb.valvesCompleted = false;
      bb.uploadProgress = 0;
      bb.uploadCompleted = false;
    } else if (targetStage === 4) {
      bb.stage = 4;
      bb.tapesCollected = ['bb_tape_archives', 'bb_tape_annex', 'bb_tape_ops'];
      bb.tapesLoaded = true;
      bb.departmentOrderRevealed = true;
      bb.frequencyCalibrated = true;
      bb.valvesActivated = [...BLACKBOX_VALVE_ORDER];
      bb.valvesCompleted = true;
      bb.uploadProgress = 0;
      bb.uploadCompleted = false;
    } else {
      bb.stage = 5;
      bb.tapesCollected = ['bb_tape_archives', 'bb_tape_annex', 'bb_tape_ops'];
      bb.tapesLoaded = true;
      bb.departmentOrderRevealed = true;
      bb.frequencyCalibrated = true;
      bb.valvesActivated = [...BLACKBOX_VALVE_ORDER];
      bb.valvesCompleted = true;
      bb.uploadProgress = bb.uploadDuration;
      bb.uploadCompleted = true;
    }
    this.syncBlackboxVisuals();
    this.updateHUD();
  }

  private resetBlackbox(silent = false): void {
    this.sound.stopBlackboxFinalTransmission();
    this.blackboxState = createInitialBlackboxState();
    this.blackboxState.loreUnlocked = this.blackboxLorePersisted;
    this.blackboxDefenseSpawnTimer = 0;
    this.blackboxTapeSpinTimer = 0;
    this.blackboxDialErrorTimer = 0;
    this.claimedQuestRewards.delete('quest_project_echo_blackbox');
    if (this.elGoBlackboxBadge) {
      this.elGoBlackboxBadge.style.display = 'none';
    }
    this.syncBlackboxVisuals();
    if (!silent) {
      this.showToast('PROJECT ECHO: BLACKBOX RESET');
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

  private evaluateOrdnanceRelocation(): boolean {
    const ol = this.facility.ordnanceLocker;
    // Never interrupt an active roll or weapon pickup
    if (ol.state !== 'idle') return false;
    ol.usesAtLocation += 1;
    const fireSaleActive = Boolean(this.powerUpMgr?.isActive('fire_sale'));
    const chance = getOrdnanceRelocationChance(ol.usesAtLocation, fireSaleActive);
    if (chance > 0 && Math.random() < chance) {
      return this.relocateOrdnanceLocker(false);
    }
    return false;
  }

  private relocateOrdnanceLocker(forceSequential = false): boolean {
    const ol = this.facility.ordnanceLocker;
    const locs = this.facility.ordnanceLocations;
    if (locs.length <= 1) return false;
    if (!forceSequential && ol.state !== 'idle') return false;

    let nextIdx: number;
    if (forceSequential) {
      nextIdx = (ol.locationIndex + 1) % locs.length;
    } else {
      const otherIndices: number[] = [];
      const unlockedOtherIndices: number[] = [];
      for (let i = 0; i < locs.length; i++) {
        if (i === ol.locationIndex) continue;
        otherIndices.push(i);
        if (this.unlockedZones.has(locs[i].zone)) {
          unlockedOtherIndices.push(i);
        }
      }
      const pool = unlockedOtherIndices.length > 0 ? unlockedOtherIndices : otherIndices;
      nextIdx = pool[Math.floor(Math.random() * pool.length)];
    }

    ol.locationIndex = nextIdx;
    const next = locs[ol.locationIndex];
    ol.x = next.x;
    ol.z = next.z;
    ol.facing = next.facing;
    ol.usesAtLocation = 0;
    ol.totalRelocations += 1;
    ol.activeUserId = null;
    if (forceSequential) {
      ol.state = 'idle';
      ol.timer = 0;
      ol.rolledWeaponId = null;
      ol.rolledIsPrototype = false;
      ol.previewGroup.clear();
      ol.prototypeBeam.visible = false;
      if (ol.rarityRing) ol.rarityRing.visible = false;
    }
    ol.root.position.set(next.x, 0, next.z);
    ol.root.rotation.y = next.facing;
    this.updateOrdnanceCollider(next.x, next.z, next.facing);
    this.navGrid.setColliders(this.facility.colliders, this.openDoors);
    this.showToast(`ORDNANCE LOCKER RELOCATED TO ${next.zone.toUpperCase()}`);
    return true;
  }

  private stepSimulation(dt: number): void {
    if (!this.ready) return;

    this.captionCtrl.update(dt);

    // Title screen slow atmospheric camera pan inside Starting Lab framing corridor & lighting
    if (this.screen === 'title' || this.loadingCtrl.isActive()) {
      this.viewmodelPivot.visible = false;
      this.titleTime += dt;
      this.camera.position.set(
        Math.sin(this.titleTime * 0.18) * 2.4,
        1.82 + Math.sin(this.titleTime * 0.36) * 0.07,
        3.9 + Math.cos(this.titleTime * 0.14) * 0.9
      );
      this.camera.lookAt(Math.sin(this.titleTime * 0.12) * 0.7, 1.48, -6.8);
      this.updateAtmosphere(dt);
      return;
    }

    if (this.screen !== 'playing' || this.devPanelOpen || this.questJournalOpen) return;
    if (!this.cinematicDirector?.isActive()) {
      this.viewmodelPivot.visible = true;
    }

    // Phase 6.7.13: Noninteractive in-engine cinematic sequence playback
    // Locks player movement/weapons/interactions and pauses combat damage until completion or skip.
    if (this.cinematicDirector?.isActive()) {
      this.cinematicDirector.update(dt, this.camera);
      this.syncCinematicOverlayDom();
      this.updateAtmosphere(dt);
      if (this.facility?.julian) {
        this.facility.julian.update(dt, this.camera.position.x, this.camera.position.y, this.camera.position.z);
      }
      if (this.facility?.vance && !this.facility.vance.isOverloadedBossMode()) {
        this.facility.vance.update(dt, this.camera.position.x, this.camera.position.y, this.camera.position.z);
      }
      if (this.normalThorneCtrl && this.normalThorneCtrl.group.visible) {
        this.normalThorneCtrl.update(dt, this.camera.position.x, this.camera.position.y, this.camera.position.z);
      }
      this.interactPressedThisFrame = false;
      return;
    }

    this.timeSurvived += dt;
    if (this.echoLogTimer > 0) {
      this.echoLogTimer = Math.max(0, this.echoLogTimer - dt);
      if (this.echoLogTimer === 0) {
        this.elEchoLog.classList.remove('visible');
      }
    }
    this.updateAtmosphere(dt);
    this.updateDoorsAndMachines(dt);
    this.updateBlackboxQuest(dt);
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
    this.overloadedCtrl?.update(dt);
    this.ascendantCtrl?.update(dt);
    if (this.finalChoiceCtrl) {
      if (this.finalChoiceCtrl.getPhase() === 'locked') {
        this.syncFinalChoicePrerequisites();
      }
      this.finalChoiceCtrl.update(dt, this.round);
      if (this.finalChoiceCtrl.isChoosing()) {
        this.syncFinalChoiceDom();
      } else if (this.finalChoiceCtrl.isCinematicActive()) {
        const snap = this.finalChoiceCtrl.getSnapshot();
        if (this.elFcCineProgress) {
          this.elFcCineProgress.style.width = `${Math.round(snap.cinematic.progress * 100)}%`;
        }
      }
    }
    if (this.normalThorneCtrl && this.normalThorneCtrl.group.visible) {
      this.normalThorneCtrl.update(dt, this.playerX, this.playerY, this.playerZ);
    }
    if (
      this.ascendantCtrl &&
      this.ascendantCtrl.getStage() === 'idle' &&
      this.playerX >= 24.2 &&
      this.playerX <= 37.8 &&
      this.playerZ >= -102.8 &&
      this.playerZ <= -93.2 &&
      this.playerY <= -5.0
    ) {
      const genSnap = this.genesisMgr?.getSnapshot(this.getGenesisExternalState());
      this.ascendantCtrl.notifyPlayerEnteredSanctum({
        overloadedDefeated: Boolean(this.overloadedCtrl?.isDefeatedPermanently() || genSnap?.overloadedDefeated),
        sanctumUnlocked: Boolean(this.overloadedCtrl?.isSanctumUnlocked() || genSnap?.sanctumUnlocked || this.openDoors.has(SANCTUM_DOOR_ID)),
      });
    }
    this.harvesterMgr?.update(dt);
    if (this.genesisMgr) {
      this.genesisMgr.update(dt, this.getGenesisExternalState());
    }
    if (this.xr9QuestMgr && this.facility?.xr9UpgradeNodes) {
      this.xr9QuestMgr.updateNodeVisuals(
        this.facility.xr9UpgradeNodes,
        'local',
        performance.now() * 0.001,
        this.settings.graphics.preset
      );
    }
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
    if (this.screen === 'playing') {
      this.worldStorytelling?.update(dt, curZone, this.round, this.cinematicDirector?.isActive() ?? false);
    }

    // Phase 4.1: Continuous global lighting, doorway/exterior blending, light-leak prevention & exposure adaptation
    if (this.lightingCtrl) {
      this.lightingCtrl.update(dt, refX, refZ, this.powerOn, ab, gfx, t);
    }

    // Phase 6.7.6: Original Protocol: Genesis containment alarm lighting shift (zero extra PointLights; safe on all 4 presets)
    if (this.genesisMgr && this.screen === 'playing') {
      const gl = this.genesisMgr.getLightingState();
      if (gl.alertIntensity > 0.01) {
        const pulseAmt = isPotato ? 0.22 : 0.16 + gl.alarmPulse * 0.22;
        const blend = gl.alertIntensity * pulseAmt;
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.lerp(this.genesisAlarmFogColor, blend);
        }
        this.facility.hemiLight.color.lerp(this.genesisAlarmFogColor, blend * 0.45);
      }
    }
    // Phase 6.7.13: ASCENDANT phase-specific environmental mood (Phase A -> B -> C -> 25% Purge)
    if (this.ascendantCtrl && this.screen === 'playing') {
      const ascAtmo = this.ascendantCtrl.getPhaseAtmosphereState();
      if (ascAtmo.active && ascAtmo.intensity > 0.01) {
        const scale = isPotato ? 0.55 : 1.0;
        this.cineFogTintColor.setHex(ascAtmo.fogTintHex);
        this.cineTintColor.setHex(ascAtmo.lightTintHex);
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.color.lerp(this.cineFogTintColor, ascAtmo.intensity * scale);
        }
        this.facility.hemiLight.color.lerp(this.cineTintColor, ascAtmo.intensity * 0.48 * scale);
      }
    }
    // Phase 6.7.13: Active in-engine cinematic scripted lighting/fog modulation
    if (this.cinematicEnvFrame?.active) {
      const scale = isPotato ? 0.5 : 1.0;
      if (this.cinematicEnvFrame.fogTintHex !== null && this.scene.fog instanceof THREE.FogExp2) {
        this.cineFogTintColor.setHex(this.cinematicEnvFrame.fogTintHex);
        this.scene.fog.color.lerp(this.cineFogTintColor, this.cinematicEnvFrame.fogBlend * scale);
      }
      if (this.cinematicEnvFrame.lightingTintHex !== null) {
        this.cineTintColor.setHex(this.cinematicEnvFrame.lightingTintHex);
        this.facility.hemiLight.color.lerp(this.cineTintColor, this.cinematicEnvFrame.lightingBlend * scale);
      }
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

    // Overclock Station 3-stage cinematic forge animation (Insertion -> Transformation -> Ejection)
    const oc = this.facility.overclockStation;
    if (oc.state === 'upgrading' && oc.storedWeapon) {
      oc.timer -= dt;
      const progress = 1 - Math.max(0, oc.timer / 3.5);
      const isMinimalVfx = this.settings.graphics.particleQuality === 'minimal';

      if (progress < 0.22) {
        // Stage 1: Smooth mechanical insertion into forge bay
        const t = progress / 0.22;
        const ease = t * t * (3 - 2 * t);
        oc.previewGroup.position.set(0, 1.24, THREE.MathUtils.lerp(0.44, 0.08, ease));
        oc.previewGroup.rotation.y += dt * (2.5 + ease * 4.0);
        oc.light.color.setHex(0x38e8ff);
        oc.light.intensity = 5.0 + ease * 4.5;
        if (oc.forgeRing) {
          oc.forgeRing.visible = true;
          oc.forgeRing.scale.setScalar(0.5 + ease * 0.55);
          oc.forgeRing.rotation.z += dt * (4.0 + ease * 6.0);
          oc.forgeRing.rotation.y += dt * 2.5;
        }
      } else if (progress < 0.82) {
        // Stage 2: Electromagnetic overclock transformation + live MK-II mesh swap at 72%
        const midT = (progress - 0.22) / 0.60;
        oc.previewGroup.position.set(0, 1.24 + Math.sin(midT * Math.PI) * 0.20, 0.08);
        oc.previewGroup.rotation.y += dt * (7.0 + midT * 9.5);
        const pulse = Math.sin(progress * Math.PI * 14) * 0.5 + 0.5;
        oc.light.color.setHex(0x38e8ff).lerp(new THREE.Color(0xc05cff), midT * 0.65);
        oc.light.intensity = 7.5 + pulse * 5.5 + midT * 4.0;
        if (oc.forgeRing) {
          oc.forgeRing.visible = true;
          oc.forgeRing.scale.setScalar(1.0 + Math.sin(midT * Math.PI * 4) * 0.12);
          oc.forgeRing.rotation.z += dt * (10.0 + midT * 10.0);
          oc.forgeRing.rotation.x = Math.sin(this.timeSurvived * 6.0) * 0.45;
          (oc.forgeRing.material as THREE.MeshBasicMaterial).color.setHex(midT > 0.65 ? 0xd078ff : 0x38e8ff);
        }
        if (!isMinimalVfx && Math.random() < dt * 12) {
          this.spawnImpactSparks(
            new THREE.Vector3(oc.x + (Math.random() - 0.5) * 0.45, 1.32 + (Math.random() - 0.5) * 0.25, oc.z + 0.14),
            midT > 0.65 ? 0xd078ff : 0x38e8ff,
            2
          );
        }
        // Live visual transformation flash into the Overclocked MK-II weapon model at 72%
        if (!oc.transformedMeshShown && progress >= 0.72) {
          oc.transformedMeshShown = true;
          oc.previewGroup.clear();
          const upMesh = buildWeaponMesh(oc.storedWeapon.id, true);
          upMesh.scale.setScalar(1.42);
          oc.previewGroup.add(upMesh);
          this.sound.playOverclockTransform();
          this.spawnImpactSparks(new THREE.Vector3(oc.x, 1.35, oc.z + 0.18), 0x38e8ff, isMinimalVfx ? 6 : 16);
          this.spawnImpactSparks(new THREE.Vector3(oc.x, 1.35, oc.z + 0.18), 0xd078ff, isMinimalVfx ? 4 : 12);
          this.vfxMgr?.spawnShockwaveRing(oc.x, 1.34, oc.z + 0.22, 1.15, 0x38e8ff, 0.30, false);
        }
      } else {
        // Stage 3: Smooth ejection & presentation forward toward the player
        const endT = (progress - 0.82) / 0.18;
        const ease = endT * endT * (3 - 2 * endT);
        oc.previewGroup.position.set(
          0,
          THREE.MathUtils.lerp(1.24, 1.38, ease),
          THREE.MathUtils.lerp(0.08, 0.30, ease)
        );
        oc.previewGroup.rotation.y += dt * THREE.MathUtils.lerp(10.0, 2.2, ease);
        oc.light.color.setHex(0x45f0ff);
        oc.light.intensity = 10.5 + (1 - ease) * 3.5;
        if (oc.forgeRing) {
          oc.forgeRing.visible = true;
          oc.forgeRing.scale.setScalar(THREE.MathUtils.lerp(1.1, 0.92, ease));
          oc.forgeRing.rotation.z += dt * 4.5;
          oc.forgeRing.rotation.x = THREE.MathUtils.lerp(oc.forgeRing.rotation.x, 0, Math.min(1, dt * 8));
        }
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
        if (!oc.transformedMeshShown) {
          oc.previewGroup.clear();
          const upMesh = buildWeaponMesh(oc.storedWeapon.id, true);
          upMesh.scale.setScalar(1.45);
          oc.previewGroup.add(upMesh);
          oc.transformedMeshShown = true;
        }
        oc.previewGroup.position.set(0, 1.38, 0.30);
        oc.light.color.setHex(stats.tracerColor);
        oc.light.intensity = 10.5;
        if (oc.forgeRing) {
          oc.forgeRing.visible = true;
          (oc.forgeRing.material as THREE.MeshBasicMaterial).color.setHex(stats.tracerColor);
        }
        this.vfxMgr?.spawnShockwaveRing(oc.x, 1.38, oc.z + 0.30, 1.35, stats.tracerColor, 0.35, false);
        this.sound.playOverclockReady();
        this.showToast(`OVERCLOCK READY — RETRIEVE ${stats.displayName}!`);
      }
    } else if (oc.state === 'ready' && oc.storedWeapon) {
      oc.timer -= dt;
      oc.previewGroup.rotation.y += dt * 1.8;
      oc.previewGroup.position.y = 1.38 + Math.sin(this.timeSurvived * 3.5) * 0.05;
      oc.light.intensity = 7.8 + Math.sin(this.timeSurvived * 6.0) * 1.6;
      if (oc.forgeRing) {
        oc.forgeRing.visible = true;
        oc.forgeRing.rotation.z += dt * 2.2;
        oc.forgeRing.position.y = oc.previewGroup.position.y;
      }
      if (oc.timer <= 0) {
        // Auto-return upgraded weapon so player never loses a 5000-pt investment
        const upgraded = oc.storedWeapon;
        oc.storedWeapon = null;
        oc.state = 'idle';
        oc.transformedMeshShown = false;
        oc.previewGroup.clear();
        if (oc.forgeRing) oc.forgeRing.visible = false;
        oc.light.color.setHex(0x22d6ff);
        oc.light.intensity = this.powerOn ? 6.5 : 0.4;
        this.giveWeaponInstance(upgraded);
        this.showToast(`AUTO-RETURNED ${WEAPON_DEFS[upgraded.id].overclock.name}`);
      }
    } else if (oc.forgeRing && oc.forgeRing.visible) {
      oc.forgeRing.visible = false;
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

    // Phase 6.7.1A: Vance (Subject 04) idle, tracking, turning & dialogue animation controller
    this.facility.vance?.update(dt, this.playerX, this.playerY, this.playerZ);
    // Julian (Subject 07) standalone idle, turning & player-tracking animation controller (Containment Cell B)
    this.facility.julian?.update(dt, this.playerX, this.playerY, this.playerZ);

    // Ordnance Locker cinematic decelerating roll & tier-colored reveal
    const ol = this.facility.ordnanceLocker;
    const displayPool = getOrdnanceDisplayPoolIds();
    const isMinimalLockerVfx = this.settings.graphics.particleQuality === 'minimal';
    if (ol.state === 'rolling') {
      ol.timer -= dt;
      const rollProgress = THREE.MathUtils.clamp(1 - ol.timer / 2.6, 0, 1);
      if (ol.lid) ol.lid.rotation.x = THREE.MathUtils.lerp(ol.lid.rotation.x, -1.48, Math.min(1, dt * 7.5));
      // Eased decelerating cycle: rapid early ticks slowing cleanly into suspenseful final ticks
      const easedTicks = Math.floor(17 * (1 - Math.pow(1 - rollProgress, 1.75)));
      if (ol.previewGroup.userData.lastBucket !== easedTicks && displayPool.length > 0) {
        ol.previewGroup.userData.lastBucket = easedTicks;
        ol.previewGroup.clear();
        const randId = displayPool[Math.abs(easedTicks) % displayPool.length];
        const m = buildWeaponMesh(randId, false);
        m.scale.setScalar(1.35);
        ol.previewGroup.add(m);
        if (ol.rarityRing) {
          const tickTier = getWeaponRarityTier(randId);
          (ol.rarityRing.material as THREE.MeshBasicMaterial).color.setHex(tickTier.glowHex);
        }
        this.sound.playLockerTick(rollProgress);
      }
      const riseEase = 1 - Math.pow(1 - rollProgress, 2);
      ol.previewGroup.position.y = 0.85 + riseEase * 0.48;
      ol.previewGroup.rotation.y += dt * THREE.MathUtils.lerp(5.2, 2.2, rollProgress);
      if (ol.rarityRing) {
        ol.rarityRing.visible = true;
        ol.rarityRing.rotation.z += dt * (4.0 + rollProgress * 4.0);
        ol.rarityRing.scale.setScalar(0.85 + riseEase * 0.25);
      }

      if (ol.timer <= 0 && ol.rolledWeaponId) {
        ol.state = 'ready';
        ol.timer = 12.0; // 12s to claim
        ol.previewGroup.clear();
        const rarity = getWeaponRarityTier(ol.rolledWeaponId);
        const finalMesh = buildWeaponMesh(ol.rolledWeaponId, false);
        finalMesh.scale.setScalar(ol.rolledIsPrototype ? 1.55 : rarity.tier === 'heavy' ? 1.48 : 1.44);
        ol.previewGroup.add(finalMesh);
        if (ol.rarityRing) {
          ol.rarityRing.visible = true;
          (ol.rarityRing.material as THREE.MeshBasicMaterial).color.setHex(rarity.glowHex);
          ol.rarityRing.scale.setScalar(ol.rolledIsPrototype ? 1.25 : 1.05);
        }
        this.sound.playLockerReveal(rarity.tier);
        if (ol.rolledIsPrototype) {
          ol.prototypeBeam.visible = true;
          const protoCfg = getPrototypeConfig(ol.rolledWeaponId);
          const accentHex = protoCfg ? protoCfg.accentColor : 0x38f2ff;
          (ol.prototypeBeam.material as THREE.MeshBasicMaterial).color.setHex(0xffd84d);
          this.spawnImpactSparks(new THREE.Vector3(ol.x, 1.35, ol.z), 0xffd84d, isMinimalLockerVfx ? 8 : 20);
          this.spawnImpactSparks(new THREE.Vector3(ol.x, 1.35, ol.z), accentHex, isMinimalLockerVfx ? 6 : 18);
          this.vfxMgr?.spawnShockwaveRing(ol.x, 1.05, ol.z, 1.45, 0xffd84d, 0.38, true);
          this.showToast(`EXPERIMENTAL PROTOTYPE ROLLED: ${WEAPON_DEFS[ol.rolledWeaponId].name.toUpperCase()}!`);
        } else {
          ol.prototypeBeam.visible = false;
          if (!isMinimalLockerVfx) {
            this.spawnImpactSparks(new THREE.Vector3(ol.x, 1.25, ol.z), rarity.glowHex, rarity.tier === 'heavy' ? 12 : 7);
          }
        }
      }
    } else if (ol.state === 'ready') {
      ol.timer -= dt;
      ol.previewGroup.rotation.y += dt * (ol.rolledIsPrototype ? 2.4 : 1.7);
      ol.previewGroup.position.y = 1.33 + Math.sin(this.timeSurvived * (ol.rolledIsPrototype ? 4.5 : 3.2)) * 0.045;
      if (ol.rarityRing) {
        ol.rarityRing.visible = true;
        ol.rarityRing.rotation.z += dt * (ol.rolledIsPrototype ? 3.2 : 1.6);
      }
      if (ol.rolledIsPrototype) {
        ol.prototypeBeam.rotation.y += dt * 2.0;
        if (!isMinimalLockerVfx && Math.random() < dt * 8) {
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
        ol.activeUserId = null;
        ol.rolledWeaponId = null;
        ol.rolledIsPrototype = false;
        ol.previewGroup.clear();
        ol.prototypeBeam.visible = false;
        if (ol.rarityRing) ol.rarityRing.visible = false;
        this.sound.playLockerClose();
        this.evaluateOrdnanceRelocation();
      }
    } else {
      ol.prototypeBeam.visible = false;
      if (ol.rarityRing) ol.rarityRing.visible = false;
      if (ol.lid) ol.lid.rotation.x = THREE.MathUtils.lerp(ol.lid.rotation.x, 0, Math.min(1, dt * 6));
    }
    if (ol.state === 'ready' && ol.rolledIsPrototype) {
      // Shimmering golden-cyan prototype spotlight aura
      const pulse = Math.sin(this.timeSurvived * 7.0) * 0.5 + 0.5;
      ol.light.color.setHex(0xffd84d).lerp(new THREE.Color(0x38f2ff), pulse * 0.55);
      ol.light.intensity = 10.5 + pulse * 4.5;
    } else if (ol.state === 'ready' && ol.rolledWeaponId) {
      const rarity = getWeaponRarityTier(ol.rolledWeaponId);
      const pulse = Math.sin(this.timeSurvived * 5.0) * 0.5 + 0.5;
      ol.light.color.setHex(rarity.glowHex);
      ol.light.intensity = (rarity.tier === 'heavy' ? 7.8 : 6.2) + pulse * 1.8;
    } else if (this.powerUpMgr?.isActive('fire_sale')) {
      ol.light.color.setHex(0xc06bff);
      ol.light.intensity = 7.5 + Math.sin(this.timeSurvived * 8.0) * 2.5;
    } else {
      ol.light.color.setHex(0xffaa33);
      ol.light.intensity = ol.state === 'idle' ? 3.5 : 6.5;
    }
  }

  private updatePlayer(dt: number): void {
    // PC Keyboard & Mouse directional input (rebindable via Settings) + additive Mobile Joystick layer
    let inF = 0;
    let inR = 0;
    if (this.isActionHeld('moveForward') || this.activeInputs.has('ArrowUp')) inF += 1;
    if (this.isActionHeld('moveBack') || this.activeInputs.has('ArrowDown')) inF -= 1;
    if (this.isActionHeld('moveRight') || this.activeInputs.has('ArrowRight')) inR += 1;
    if (this.isActionHeld('moveLeft') || this.activeInputs.has('ArrowLeft')) inR -= 1;
    const mobileActive = this.mobileCtrl?.isActive() ?? false;
    if (mobileActive) {
      inF = THREE.MathUtils.clamp(inF + this.mobileCtrl.moveY, -1, 1);
      inR = THREE.MathUtils.clamp(inR + this.mobileCtrl.moveX, -1, 1);
    }
    const moving = Math.hypot(inF, inR) > 0.05;
    const interactHeld = this.isActionHeld('interact') || (mobileActive && this.mobileCtrl.interactHeld);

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

      // Smoothly lower camera to crawling height above current floor surface with subtle crawl sway
      const downedFloorY = this.facility.getSurfaceHeightAt(this.playerX, this.playerZ);
      this.playerY = THREE.MathUtils.lerp(this.playerY, downedFloorY + 0.62, Math.min(1, dt * 8));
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
      (this.adsOverride || this.isActionHeld('ads') || (mobileActive && this.mobileCtrl.isAdsRequested())) &&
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
      (this.isActionHeld('sprint') || (mobileActive && this.mobileCtrl.isSprinting())) &&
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
    const curEntityMinY = this.playerY - curEyeOffset;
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
        const impactSpeed = Math.abs(this.playerVelY);
        this.playerY = targetEyeY;
        this.playerVelY = 0;
        this.grounded = true;
        if (!wasDiving && impactSpeed > 1.8) {
          this.viewmodelLandDip = Math.min(0.048, impactSpeed * 0.0055);
        }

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
    if (this.clearanceAuditVis && this.devModeActive) {
      this.clearanceAuditVis.update(dt);
    }

    // Handle Interaction prompt & F trigger
    const interaction = this.getCurrentInteraction();
    if (interaction) {
      if (interaction.promptHtml !== this.lastInteractPromptHtml) {
        this.lastInteractPromptHtml = interaction.promptHtml;
        this.elInteract.innerHTML = interaction.promptHtml;
        const parsed = parsePromptForMobile(interaction.promptHtml);
        this.lastMobileInteraction = {
          visible: true,
          label: parsed.label,
          costText: parsed.costText,
          holdMode: Boolean(interaction.holdMode),
          canTrigger: interaction.canTrigger,
          isRevive: false,
          revivePct: 0,
        };
      } else {
        this.lastMobileInteraction.visible = true;
        this.lastMobileInteraction.holdMode = Boolean(interaction.holdMode);
        this.lastMobileInteraction.canTrigger = interaction.canTrigger;
        this.lastMobileInteraction.isRevive = false;
      }
      this.elInteract.classList.add('visible');
      if (interaction.holdMode && interactHeld) {
        if (this.inspectTimer > 0) this.inspectTimer = 0;
        if (this.interactGestureTimer <= 0 && interaction.canTrigger) {
          this.interactGestureTimer = this.interactGestureDuration;
        }
        interaction.onTrigger();
      } else if (!interaction.holdMode && this.interactPressedThisFrame) {
        if (this.inspectTimer > 0) this.inspectTimer = 0;
        if (interaction.canTrigger) {
          this.interactGestureTimer = this.interactGestureDuration;
        }
        interaction.onTrigger();
      }
    } else {
      this.elInteract.classList.remove('visible');
      this.lastMobileInteraction.visible = false;
    }

    // Handle ADS, dynamic ADS sensitivity & custom FOV (with subtle speed boost FOV during Tactical Dive)
    if (isAds && this.inspectTimer > 0) {
      this.inspectTimer = 0;
      this.inspectBlend = 0;
    }
    const wantAds = isAds && !this.reloading && !this.diving && this.meleeAnimTimer <= 0 && this.grenadeAnimTimer <= 0 && !this.cookingFrag;
    const adsRate = activeInst ? getWeaponHandlingProfile(activeInst.id).adsSpeed : 13;
    this.adsBlend = THREE.MathUtils.lerp(this.adsBlend, wantAds ? 1 : 0, Math.min(1, dt * adsRate));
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

    if (activeStats && !this.diving && !this.isDualWieldActive()) {
      if (this.isActionHeld('shoot')) {
        if (activeStats.automatic || !this.fireTriggerConsumed) {
          this.fireCurrentWeapon();
          this.fireTriggerConsumed = true;
        }
      } else if (mobileActive && this.mobileCtrl.fireHeld) {
        if (activeStats.automatic || !this.mobileCtrl.fireTriggerConsumed) {
          this.fireCurrentWeapon();
          this.mobileCtrl.fireTriggerConsumed = true;
        }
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
      const rProg = 1 - Math.max(0, this.reloadTimer) / Math.max(0.1, this.reloadDurationTotal);
      if (!this.reloadMagSeatPlayed && rProg >= 0.65) {
        this.reloadMagSeatPlayed = true;
        const curW = this.loadout[this.activeSlot];
        const cat = this.downed && this.lastStandActive ? 'pistol' : curW ? WEAPON_DEFS[curW.id].category : undefined;
        this.sound.playReloadMagSeat(cat);
      }
      if (this.reloadTimer <= 0) {
        let finishedCat: (typeof WEAPON_DEFS)[WeaponId]['category'] | undefined;
        if (this.downed && this.lastStandActive) {
          const needed = this.lastStandMagSize - this.lastStandMag;
          const take = this.devUnlimitedAmmo ? needed : Math.min(needed, this.lastStandReserve);
          this.lastStandMag += take;
          if (!this.devUnlimitedAmmo) this.lastStandReserve -= take;
          finishedCat = 'pistol';
        } else {
          const inst = this.loadout[this.activeSlot];
          if (inst) {
            const stats = this.getStatsFor(inst);
            const needed = stats.magSize - inst.mag;
            const take = this.devUnlimitedAmmo ? needed : Math.min(needed, inst.reserve);
            inst.mag += take;
            if (!this.devUnlimitedAmmo) inst.reserve -= take;
            finishedCat = stats.def.category;
          }
        }
        this.reloading = false;
        this.reloadMagSeatPlayed = false;
        this.sound.playReloadFinish(finishedCat);
      }
    }

    if (this.inspectTimer > 0) {
      if (this.isSprintingForward() || this.reloading || this.diving || this.meleeAnimTimer > 0 || this.grenadeAnimTimer > 0) {
        this.inspectTimer = 0;
      } else {
        this.inspectTimer = Math.max(0, this.inspectTimer - dt);
      }
    }
    const wantInspect = this.inspectTimer > 0 && !this.reloading && !this.downed && this.adsBlend < 0.05;
    if (this.adsBlend > 0.05) {
      this.inspectBlend = 0;
    } else {
      this.inspectBlend = THREE.MathUtils.lerp(
        this.inspectBlend,
        wantInspect ? 1 : 0,
        Math.min(1, dt * (wantInspect ? 12 : 18))
      );
    }

    // Viewmodel positioning & procedural animations (Phase 5.2 + 6.3 + Jian Loca Phase 2:
    // idle breathing, sprint low-ready, weapon draw, category-tuned recoil recovery,
    // airborne/landing inertia, family-differentiated reload & inspect, physical ammo sync, ADS, dive, dual-wield)
    const activeWInst = this.loadout[this.activeSlot] ?? null;
    const handling = activeWInst ? getWeaponHandlingProfile(activeWInst.id) : null;
    const recZ = handling ? handling.recoilRecoverZ : 16;
    const recP = handling ? handling.recoilRecoverPitch : 14;
    const recR = handling ? handling.recoilRecoverRoll : 15;
    this.recoilOffset = THREE.MathUtils.lerp(this.recoilOffset, 0, Math.min(1, dt * recZ));
    this.recoilPitch = THREE.MathUtils.lerp(this.recoilPitch, 0, Math.min(1, dt * recP));
    this.recoilRoll = THREE.MathUtils.lerp(this.recoilRoll, 0, Math.min(1, dt * recR));
    this.slideBlowback = Math.max(0, this.slideBlowback - dt * 14);
    if (this.weaponDrawTimer > 0) this.weaponDrawTimer = Math.max(0, this.weaponDrawTimer - dt);
    if (this.actionCycleTimer > 0) this.actionCycleTimer = Math.max(0, this.actionCycleTimer - dt);

    // Smooth jump/airborne inertia & weighted landing dip
    const targetAirOff = !this.grounded && !this.diving ? THREE.MathUtils.clamp(-this.playerVelY * 0.0042, -0.024, 0.024) : 0;
    this.viewmodelAirOffset = THREE.MathUtils.lerp(this.viewmodelAirOffset, targetAirOff, Math.min(1, dt * 10));
    this.viewmodelLandDip = THREE.MathUtils.lerp(this.viewmodelLandDip, 0, Math.min(1, dt * 11));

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

    let inspectLeftHandTilt = 0;

    if (this.downed && this.lastStandActive) {
      // Dedicated First-Person Last Stand Dual-Wield Animation (zero clipping, independent recoil, reload & ammo sync)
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
        const dualAmmoReport = syncDualPistolPhysicalAmmo(
          this.viewmodelMesh,
          this.lastStandMag,
          this.lastStandMagSize,
          this.reloading
        );
        this.lastPhysicalAmmoReport = dualAmmoReport;
        const emptyLockZ = dualAmmoReport.slideOrBoltLockedEmpty ? 0.032 : 0;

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
          if (lSlide) lSlide.position.z = Math.max(emptyLockZ, Math.min(0.038, this.lastStandLeftRecoil * 0.55));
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
          if (rSlide) rSlide.position.z = Math.max(emptyLockZ, Math.min(0.038, this.lastStandRightRecoil * 0.55));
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
      const curStats = curInst ? this.getStatsFor(curInst) : null;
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

      // Snappy weapon draw transition (matches existing swap cooldown — zero extra delay)
      const drawT = this.weaponDrawTimer / Math.max(0.01, this.weaponDrawDuration);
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

      // Family-differentiated reload curves (Phase 2 overhaul)
      const reloadPose = this.reloading
        ? evaluateReloadAnimation(curInst?.id ?? null, Boolean(curInst?.overclocked), reloadProg)
        : { dip: 0, pitch: 0, roll: 0, yaw: 0, magDrop: 0 };
      const reloadDip = reloadPose.dip;
      const reloadPitch = reloadPose.pitch;
      const reloadRoll = reloadPose.roll;
      const reloadYaw = reloadPose.yaw;

      // Shared family + weapon-specific & XR-9 variant inspect choreography (Phase 2 overhaul)
      const inspectIp =
        this.inspectDuration > 0.05
          ? THREE.MathUtils.clamp(1 - this.inspectTimer / this.inspectDuration, 0, 1)
          : 0;
      const inspectPose = evaluateInspectAnimation(curInst?.id ?? null, inspectIp, this.inspectBlend);
      const inspectX = inspectPose.x;
      const inspectY = inspectPose.y;
      const inspectZ = inspectPose.z;
      const inspectRx = inspectPose.rx;
      const inspectRy = inspectPose.ry;
      const inspectRz = inspectPose.rz;
      inspectLeftHandTilt = inspectPose.leftHandTilt;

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
      const airLandY = (this.viewmodelAirOffset - this.viewmodelLandDip) * adsSwayScale;
      const airLandPitch = (this.viewmodelAirOffset * 1.4 - this.viewmodelLandDip * 2.2) * adsSwayScale;

      this.viewmodelPivot.position.set(
        THREE.MathUtils.lerp(hipX, adsX, adsT) + swayX + sprintX + actionTuck * 0.14 + diveX + inspectX,
        THREE.MathUtils.lerp(hipY, adsY, adsT) - swayY + airLandY + sprintY + drawY + reloadDip - actionTuck * 0.26 + diveY + specKick * 0.03 + inspectY,
        THREE.MathUtils.lerp(hipZ, adsZ, adsT) + effectiveRecoilZ + sprintZ + drawZ + actionTuck * 0.08 + diveZ + specKick * 0.07 + inspectZ
      );
      this.viewmodelPivot.rotation.set(
        effectiveRecoilPitch + airLandPitch + reloadPitch + drawPitch + sprintPitch - actionTuck * 0.45 + divePitch + specKick * 0.16 + inspectRx,
        -actionTuck * 0.35 + diveSmooth * 0.14 + sprintYaw + inspectRy + reloadYaw,
        reloadRoll + drawRoll + sprintRoll + effectiveRecoilRoll - actionTuck * 0.32 + stanceRoll * (1 - adsT) + diveRoll + specKick * 0.12 + inspectRz
      );

      // Mechanical weapon part, physical ammo sync & prototype animations
      if (this.viewmodelMesh && curInst && curStats) {
        const ammoReport = syncWeaponPhysicalAmmo({
          weaponMesh: this.viewmodelMesh,
          weaponId: curInst.id,
          mag: curInst.mag,
          magSize: curStats.magSize,
          reserve: curInst.reserve,
          reloading: this.reloading,
          reloadProgress: reloadProg,
          actionCycleTimer: this.actionCycleTimer,
          actionCycleDuration: this.actionCycleDuration,
          overclocked: curInst.overclocked,
          elapsed: this.protoAnimTime,
          recoilOffset: this.recoilOffset,
          inspectDetailPulse: inspectPose.detailPulse,
        });
        this.lastPhysicalAmmoReport = ammoReport;

        // 1. Magazine drop / re-insert animation during reload
        const magObj = this.viewmodelMesh.getObjectByName('WeaponMag');
        if (magObj) {
          magObj.position.y = -reloadPose.magDrop * 0.14;
        }

        // 2. Pistol slide blowback on fire, empty slide lock-back, & rack at end of reload
        const slideObj = this.viewmodelMesh.getObjectByName('WeaponSlide');
        if (slideObj) {
          let rack = 0;
          if (this.reloading && reloadProg >= 0.76 && reloadProg < 0.92) {
            rack = Math.sin(((reloadProg - 0.76) / 0.16) * Math.PI);
          }
          const emptyLock = ammoReport.slideOrBoltLockedEmpty ? 0.032 : 0;
          slideObj.position.z = Math.max(emptyLock, this.slideBlowback * 0.036, rack * 0.038);
        }

        // 3. Pump-action shotgun forend cycle after shot & during reload
        const pumpObj = this.viewmodelMesh.getObjectByName('PumpForend');
        if (pumpObj) {
          let pumpPull = 0;
          if (this.actionCycleTimer > 0 && curInst.id === 'breacher_shotgun') {
            const p = 1 - this.actionCycleTimer / Math.max(0.05, this.actionCycleDuration);
            if (p > 0.18 && p < 0.88) {
              pumpPull = Math.sin(((p - 0.18) / 0.70) * Math.PI);
            }
          } else if (this.reloading && reloadProg >= 0.76 && reloadProg < 0.94) {
            pumpPull = Math.sin(((reloadProg - 0.76) / 0.18) * Math.PI);
          }
          pumpObj.position.z = pumpPull * 0.085;
        }

        // 4. Bolt-action / charging handle reciprocation + Valkyrie .50 chamber/bolt state
        const boltObj = this.viewmodelMesh.getObjectByName('BoltHandle');
        if (boltObj) {
          if (curInst.id === 'valkyrie_sniper') {
            // Articulated bolt lift -> pull back -> push forward -> lock down (or open on empty)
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
            } else if (ammoReport.slideOrBoltLockedEmpty) {
              // Empty chamber visual cue: bolt handle rests slightly unlocked
              lift = 0.65;
              pull = 0.35;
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

        // 5. Prototype / experimental energy & XR-9 variant component animations
        const inspectBoost = inspectPose.detailPulse;
        const surge = 1 + this.recoilOffset * 18 + specKick * 4.5 + (this.reloading ? 2.5 : 0) + inspectBoost * 2.2;
        const core = this.viewmodelMesh.getObjectByName('ProtoCore');
        const curIsXr9 = isXr9Weapon(curInst.id);
        if (core) {
          if (curIsXr9) {
            // Protected Cold-War resonance core: variant-appropriate pulse, dims during cell swap or empty
            const magFactor = curInst.mag > 0 ? 0.82 + 0.18 * (curInst.mag / Math.max(1, curStats.magSize)) : 0.42;
            const reloadDim = this.reloading && reloadProg > 0.22 && reloadProg < 0.72 ? 0.65 : 1.0;
            if (curInst.id === 'xr9_singularity') {
              core.rotation.y += dt * 2.8 * surge;
              core.rotation.x += dt * 1.9 * surge;
              const pulse = (0.94 + Math.sin(this.protoAnimTime * 5.2) * 0.08 + this.recoilOffset * 2.4 + inspectBoost * 0.12) * reloadDim * magFactor;
              core.scale.setScalar(pulse);
            } else {
              const pulse = (0.94 + Math.sin(this.protoAnimTime * 4.2) * 0.05 + this.recoilOffset * 2.2 + inspectBoost * 0.10) * reloadDim * magFactor;
              core.scale.set(pulse, 1.0, pulse);
            }
          } else if (curInst.id !== 'singularity_rift' || curInst.mag > 0) {
            core.rotation.y += dt * 2.2 * surge;
            core.rotation.x += dt * 1.4 * surge;
            const pulse = 1 + Math.sin(this.protoAnimTime * 5.0) * 0.08 + specKick * 0.35 + inspectBoost * 0.12;
            core.scale.setScalar(pulse);
          }
        }
        const xr9Needle = this.viewmodelMesh.getObjectByName('Xr9GaugeNeedle');
        if (xr9Needle && curIsXr9) {
          const vMeta = getXr9VariantMeta(curInst.id);
          // Analog resonance meter needle reflects authoritative cell charge + firing spike + inspect diagnostic sweep
          const magRatio = THREE.MathUtils.clamp(curInst.mag / Math.max(1, vMeta.magSize), 0, 1);
          const reloadDrop = this.reloading && reloadProg > 0.20 && reloadProg < 0.72 ? 0 : 1;
          const jitter = Math.sin(this.protoAnimTime * 11.5) * 0.04;
          const spike = Math.min(0.65, this.recoilOffset * 9.5 + inspectBoost * 0.22);
          const targetRotZ = 0.85 - (magRatio * reloadDrop * 1.35 + spike) + jitter;
          xr9Needle.rotation.z = THREE.MathUtils.lerp(xr9Needle.rotation.z, THREE.MathUtils.clamp(targetRotZ, -1.05, 0.95), Math.min(1, dt * 18));
        }
        const r1 = this.viewmodelMesh.getObjectByName('ProtoRing1');
        if (r1 && !curIsXr9) r1.rotation.z += dt * 2.6 * surge;
        const r2 = this.viewmodelMesh.getObjectByName('ProtoRing2');
        if (r2) r2.rotation.z -= dt * (curInst.id === 'xr9_singularity' ? 4.4 : 3.4) * surge;
        const r3 = this.viewmodelMesh.getObjectByName('ProtoRing3');
        if (r3) r3.rotation.z += dt * (curInst.id === 'xr9_singularity' ? 5.2 : 4.2) * surge;
        const canL = this.viewmodelMesh.getObjectByName('ProtoCanL');
        const canR = this.viewmodelMesh.getObjectByName('ProtoCanR');
        if (canL && canR) {
          const baseCanX = curInst.id === 'xr9_borealis' ? 0.044 : curInst.id === 'xr9_helios' ? 0.048 : 0.062;
          const ventOffset = this.reloading
            ? Math.sin(this.protoAnimTime * 12) * 0.012
            : specKick * 0.018 + (curInst.id === 'xr9_helios' || curInst.id === 'xr9_borealis' ? inspectBoost * 0.006 : 0);
          canL.position.x = -baseCanX - ventOffset;
          canR.position.x = baseCanX + ventOffset;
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

    if (this.interactGestureTimer > 0) {
      this.interactGestureTimer = Math.max(0, this.interactGestureTimer - dt);
    }
    const activeWeaponInst = this.loadout[this.activeSlot] ?? null;
    this.fpArmsCtrl.update({
      dt,
      camera: this.camera,
      viewmodelPivot: this.viewmodelPivot,
      viewmodelMesh: this.viewmodelMesh,
      weaponId: activeWeaponInst ? activeWeaponInst.id : null,
      overclocked: Boolean(activeWeaponInst?.overclocked),
      dualWieldActive: Boolean(this.downed && this.lastStandActive),
      adsBlend: this.adsBlend,
      sprintBlend: this.sprintAnimBlend,
      stance: this.stance,
      reloading: this.reloading,
      reloadProgress: reloadProg,
      recoilOffset: this.recoilOffset,
      recoilPitch: this.recoilPitch,
      actionCycleTimer: this.actionCycleTimer,
      actionCycleDuration: this.actionCycleDuration,
      interactGestureTimer: this.interactGestureTimer,
      interactGestureDuration: this.interactGestureDuration,
      meleeActive: this.meleeAnimTimer > 0,
      grenadeActive: this.grenadeAnimTimer > 0 || this.cookingFrag,
      inspectLeftHandTilt,
      elapsed: this.protoAnimTime,
    });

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
    this.updatePointsFeedback(dt);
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
        const hound = this.zombieMgr.spawnEmberHoundAt(rx, rz, yaw, specialIdx);
        hound.spawnSource = this.isSpecialRound ? 'special_round' : 'dev';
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

  private trimLoadoutToMaxSlots(): void {
    const maxSlots = this.getMaxWeaponSlots();
    if (this.loadout.length > maxSlots) {
      this.loadout.splice(maxSlots);
      if (this.activeSlot >= this.loadout.length) {
        this.activeSlot = Math.max(0, this.loadout.length - 1);
      }
      this.rebuildViewmodel();
    }
  }

  private clearOwnedStimsOnDown(): void {
    const hadStims = this.ownedStims.size > 0;
    this.ownedStims.clear();
    this.maxHealth = 100;
    if (this.health > this.maxHealth) this.health = this.maxHealth;

    // Lose 3rd weapon slot if Tactical Holster was lost
    this.trimLoadoutToMaxSlots();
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
    if (this.elSbBlackboxRow && this.elSbBlackboxStatus) {
      const bb = this.blackboxState;
      this.elSbBlackboxRow.classList.toggle('completed', bb.completed);
      this.elSbBlackboxRow.classList.toggle('active', bb.started && !bb.completed);
      this.elSbBlackboxStatus.textContent = bb.completed
        ? 'BLACKBOX: DECRYPTED'
        : bb.started
          ? `STAGE ${bb.stage}/6`
          : this.echoCompleted && this.powerOn
            ? 'CARRIER DETECTED'
            : 'LOCKED';
    }
    if (this.elSbBlackboxClueRow) {
      this.elSbBlackboxClueRow.style.display = this.blackboxState.departmentOrderRevealed ? 'flex' : 'none';
    }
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

    const roundedPts = Math.round(this.displayedPoints);
    if (this.lastHudPoints !== roundedPts) {
      this.elPoints.textContent = roundedPts.toLocaleString('en-US');
      this.lastHudPoints = roundedPts;
    }

    const hpInt = Math.ceil(this.health);
    const hpPct = Math.max(0, Math.min(100, (this.health / this.maxHealth) * 100));
    this.elHealthNum.textContent = `${hpInt} / ${this.maxHealth}`;

    if (this.harvesterMgr && this.elHarvesterHud) {
      const prox = this.harvesterMgr.getProximityHudHarvester(this.playerX, this.playerZ);
      if (prox && this.screen === 'playing') {
        const ratio = prox.lockedRequiredKills > 0 ? Math.min(1, prox.currentKills / prox.lockedRequiredKills) : 0;
        const pct = Math.round(ratio * 100);
        const nearFull = prox.status === 'active' && ratio >= 0.8;
        this.elHarvesterHud.classList.add('visible');
        this.elHarvesterHud.classList.toggle('completed', prox.status === 'completed');
        this.elHarvesterHud.classList.toggle('near-full', nearFull);
        if (this.elHarvesterHudTitle) {
          this.elHarvesterHudTitle.textContent = `${prox.code} // ${prox.zoneLabel}`;
        }
        if (this.elHarvesterHudCount) {
          this.elHarvesterHudCount.textContent = `${prox.currentKills} / ${prox.lockedRequiredKills} (${pct}%)`;
        }
        if (this.elHarvesterHudFill) {
          this.elHarvesterHudFill.style.width = `${pct}%`;
        }
        if (this.elHarvesterHudStatus) {
          this.elHarvesterHudStatus.textContent =
            prox.status === 'completed'
              ? 'CHARGED // LOCKED'
              : nearFull
                ? 'APPROACHING CAPACITY'
                : prox.status === 'active'
                  ? 'CHARGING — ELIMINATE HOSTILES'
                  : 'STANDBY — ENGAGE TO ACTIVATE';
        }
        if (this.elHarvesterHudTotal) {
          this.elHarvesterHudTotal.textContent = `${this.harvesterMgr.getCompletedCount()} / 3 CHARGED`;
        }
      } else {
        this.elHarvesterHud.classList.remove('visible', 'completed', 'near-full');
      }
    }
    if (this.xr9QuestMgr && this.elXr9QuestHud) {
      const qSnap = this.xr9QuestMgr.getPlayerSnapshot('local');
      if (this.screen === 'playing' && qSnap.selectedPath && qSnap.step >= 1 && qSnap.step <= 5) {
        const pDef = XR9_QUEST_PATHS[qSnap.selectedPath];
        this.elXr9QuestHud.classList.add('visible');
        this.elXr9QuestHud.classList.remove('completed');
        this.elXr9QuestHud.style.borderLeftColor = pDef.cssAccent;
        if (this.elXr9QuestHudTitle) {
          this.elXr9QuestHudTitle.textContent = pDef.name.toUpperCase();
          this.elXr9QuestHudTitle.style.color = pDef.cssAccent;
        }
        if (this.elXr9QuestHudProgress) {
          this.elXr9QuestHudProgress.textContent = qSnap.activeStepProgressText;
        }
        if (this.elXr9QuestHudStep) {
          this.elXr9QuestHudStep.textContent = qSnap.activeStepTitle.toUpperCase();
        }
        if (this.elXr9QuestHudLoc) {
          this.elXr9QuestHudLoc.textContent = qSnap.activeStepLocation;
        }
        if (this.elXr9QuestHudHarv && qSnap.assignedHarvesterCode) {
          this.elXr9QuestHudHarv.textContent = qSnap.assignedHarvesterCompleted
            ? `${qSnap.assignedHarvesterCode}: CHARGED ✓`
            : `${qSnap.assignedHarvesterCode}: NEEDED`;
        }
      } else {
        this.elXr9QuestHud.classList.remove('visible', 'completed');
      }
    }
    if (this.genesisMgr && this.elGenesisHud) {
      const gSnap = this.genesisMgr.getSnapshot(this.getGenesisExternalState());
      if (this.screen === 'playing' && gSnap.activated) {
        this.elGenesisHud.classList.add('visible');
        this.elGenesisHud.classList.toggle('alarm', gSnap.stage === 4 || gSnap.stage === 5);
        this.elGenesisHud.classList.toggle('staged', gSnap.stage >= 6);
        if (this.elGenesisHudTitle) this.elGenesisHudTitle.textContent = `PROTOCOL: GENESIS`;
        if (this.elGenesisHudStage) this.elGenesisHudStage.textContent = gSnap.stageCode;
        if (this.elGenesisHudObj) this.elGenesisHudObj.textContent = gSnap.objectiveText.toUpperCase();
        if (this.elGenesisHudHarv) {
          this.elGenesisHudHarv.textContent = `HARVESTERS ${gSnap.progress.harvestersCompletedCount}/${gSnap.progress.harvestersTotalCount}`;
        }
        if (this.elGenesisHudXr9) {
          this.elGenesisHudXr9.textContent = gSnap.progress.teamHasUpgradedXr9
            ? `XR-9 UPGRADED: READY ✓`
            : `XR-9 UPGRADED: 0/1`;
        }
      } else {
        this.elGenesisHud.classList.remove('visible', 'alarm', 'staged');
      }
    }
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
    // Reconcile persistent perk badge DOM nodes (never recreate existing badges on HUD refresh)
    for (const [id, el] of Array.from(this.perkBadgeEls.entries())) {
      if (!this.ownedStims.has(id)) {
        this.perkBadgeEls.delete(id);
        el.classList.remove('perk-entering');
        el.classList.add('perk-losing');
        const removeEl = () => {
          if (el.parentNode) el.parentNode.removeChild(el);
        };
        el.addEventListener('animationend', removeEl, { once: true });
        window.setTimeout(removeEl, 320);
      }
    }

    const firstAuxChip = this.shieldChipEl ?? this.deployableChipEl;
    for (const id of this.ownedStims) {
      if (!this.perkBadgeEls.has(id)) {
        const m = stimMeta[id];
        const badge = document.createElement('div');
        badge.className = 'perk-badge perk-entering';
        badge.dataset.stimId = id;
        badge.style.setProperty('--stim-col', m.color);
        badge.title = m.label;
        badge.innerHTML = `${m.icon}<span class="perk-badge-code">${m.code}</span>`;
        const finishEnter = () => badge.classList.remove('perk-entering');
        badge.addEventListener('animationend', finishEnter, { once: true });
        window.setTimeout(finishEnter, 340);
        if (firstAuxChip && firstAuxChip.parentNode === this.elStimBar) {
          this.elStimBar.insertBefore(badge, firstAuxChip);
        } else {
          this.elStimBar.appendChild(badge);
        }
        this.perkBadgeEls.set(id, badge);
      }
    }

    // Update auxiliary buildable chips in-place without disturbing perk badges
    const shieldHp = this.buildableMgr ? this.buildableMgr.shieldHp : 0;
    if (shieldHp > 0) {
      const shieldText = `SHIELD ${shieldHp}`;
      if (!this.shieldChipEl) {
        const chip = document.createElement('div');
        chip.className = 'perk-badge aux-chip perk-entering';
        chip.style.setProperty('--stim-col', '#38b8cf');
        const span = document.createElement('span');
        span.className = 'perk-badge-code';
        span.textContent = shieldText;
        chip.appendChild(span);
        const finishChip = () => chip.classList.remove('perk-entering');
        chip.addEventListener('animationend', finishChip, { once: true });
        window.setTimeout(finishChip, 340);
        if (this.deployableChipEl && this.deployableChipEl.parentNode === this.elStimBar) {
          this.elStimBar.insertBefore(chip, this.deployableChipEl);
        } else {
          this.elStimBar.appendChild(chip);
        }
        this.shieldChipEl = chip;
      } else {
        const span = this.shieldChipEl.firstElementChild;
        if (span && span.textContent !== shieldText) {
          span.textContent = shieldText;
        }
      }
    } else if (this.shieldChipEl) {
      if (this.shieldChipEl.parentNode) this.shieldChipEl.parentNode.removeChild(this.shieldChipEl);
      this.shieldChipEl = null;
    }

    const activeDep = this.buildableMgr?.activeDeployable;
    const depCharges = this.buildableMgr?.deployableCharges ?? 0;
    if (activeDep && depCharges > 0) {
      const r = BUILDABLE_RECIPES[activeDep];
      const col = `#${r.accentColor.toString(16).padStart(6, '0')}`;
      const depText = `[B] ${r.shortName} ×${depCharges}`;
      if (!this.deployableChipEl) {
        const chip = document.createElement('div');
        chip.className = 'perk-badge aux-chip perk-entering';
        chip.style.setProperty('--stim-col', col);
        const span = document.createElement('span');
        span.className = 'perk-badge-code';
        span.textContent = depText;
        chip.appendChild(span);
        const finishChip = () => chip.classList.remove('perk-entering');
        chip.addEventListener('animationend', finishChip, { once: true });
        window.setTimeout(finishChip, 340);
        this.elStimBar.appendChild(chip);
        this.deployableChipEl = chip;
      } else {
        if (this.deployableChipEl.style.getPropertyValue('--stim-col') !== col) {
          this.deployableChipEl.style.setProperty('--stim-col', col);
        }
        const span = this.deployableChipEl.firstElementChild;
        if (span && span.textContent !== depText) {
          span.textContent = depText;
        }
      }
    } else if (this.deployableChipEl) {
      if (this.deployableChipEl.parentNode) this.deployableChipEl.parentNode.removeChild(this.deployableChipEl);
      this.deployableChipEl = null;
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
      const isXr9 = isXr9Weapon(inst.id);
      this.elAmmoReserve.textContent = this.devUnlimitedAmmo ? '∞' : String(inst.reserve);
      this.elReloadStatus.textContent = this.reloading
        ? isXr9
          ? 'RELOADING CELLS...'
          : 'RELOADING...'
        : this.reviveRecoveryTimer > 0
        ? 'RECOVERING...'
        : !this.devUnlimitedAmmo && inst.mag === 0 && inst.reserve === 0
        ? isXr9
          ? 'OUT OF CELLS'
          : 'OUT OF AMMO'
        : !this.devUnlimitedAmmo && inst.mag === 0 && inst.reserve > 0
        ? isXr9
          ? 'PRESS R — LOAD CELL'
          : 'PRESS R TO RELOAD'
        : isLowAmmo
        ? isXr9
          ? 'LOW CELLS'
          : 'LOW AMMO'
        : isXr9
        ? XR9_AMMO_TYPE_LABEL
        : '';

      if (isPrototypeWeapon(inst.id) && !isXr9) {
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

    // Reload progress bar (smoothly fills during active reload, hidden otherwise)
    if (this.reloading && this.reloadDurationTotal > 0.05) {
      const rPct = Math.round(
        THREE.MathUtils.clamp(1 - this.reloadTimer / this.reloadDurationTotal, 0, 1) * 100
      );
      this.elReloadBarWrap.classList.add('visible');
      this.elReloadBarFill.style.width = `${rPct}%`;
    } else {
      this.elReloadBarWrap.classList.remove('visible');
    }

    // Dual-wield indicator badge (shown during Last Stand dual pistols or any dual-wield weapon)
    const dualActive = this.isDualWieldActive();
    this.elDualBadge.classList.toggle('visible', dualActive);

    // Compact weapon slot strip ([1], [2], [3]) when carrying multiple weapons
    if (!dualActive && this.loadout.length > 1) {
      const slotsHtml = this.loadout
        .map((w, idx) => {
          const cls = [
            'weapon-slot-pill',
            idx === this.activeSlot ? 'active' : '',
            w.overclocked ? 'overclocked' : '',
            isPrototypeWeapon(w.id) ? 'prototype' : '',
          ]
            .filter(Boolean)
            .join(' ');
          const tag = WEAPON_DEFS[w.id].category.slice(0, 3).toUpperCase();
          return `<span class="${cls}">[${idx + 1}] ${tag}</span>`;
        })
        .join('');
      if (slotsHtml !== this.lastHudSlotsHtml) {
        this.lastHudSlotsHtml = slotsHtml;
        this.elWeaponSlots.innerHTML = slotsHtml;
      }
    } else if (this.lastHudSlotsHtml !== '') {
      this.lastHudSlotsHtml = '';
      this.elWeaponSlots.innerHTML = '';
    }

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

    // Optional subtle HUD quest tracker (press J to toggle, H to cycle progressive 3-tier hints)
    const questStates = this.getQuestStates();
    const activeQuest = questStates.find((q) => q.discovered && !q.completed);
    const bb = this.blackboxState;
    const hintBundle = this.getActiveQuestHintBundle();
    if (hintBundle && hintBundle.stageKey !== this.lastHintStageKey) {
      this.lastHintStageKey = hintBundle.stageKey;
      this.questHintTier = 0;
    }
    if (bb.started && !bb.completed && this.questTrackerVisible) {
      this.elQuestTracker.classList.add('visible');
      this.elQuestTitle.textContent = `PROJECT ECHO: BLACKBOX (STAGE ${bb.stage}/6)`;
      this.elQuestStep.textContent = getBlackboxStageLabel(bb);
    } else if (activeQuest && this.questTrackerVisible) {
      this.elQuestTracker.classList.add('visible');
      this.elQuestTitle.textContent = `${activeQuest.title} (${activeQuest.progressCount}/${activeQuest.progressTarget})`;
      this.elQuestStep.textContent = activeQuest.statusLabel;
    } else if (hintBundle && this.questHintTier > 0 && this.questTrackerVisible) {
      this.elQuestTracker.classList.add('visible');
      this.elQuestTitle.textContent = hintBundle.questLabel;
      this.elQuestStep.textContent = 'INVESTIGATION ACTIVE';
    } else {
      this.elQuestTracker.classList.remove('visible');
    }
    if (this.elQuestHintTier && this.elQuestHintText && this.elQuestHintBtn) {
      const hasHint = Boolean(hintBundle);
      this.elQuestHintBtn.style.display = hasHint ? 'inline-block' : 'none';
      const tierLabels = ['OFF', 'TIER 1 // CLUE', 'TIER 2 // GUIDE', 'TIER 3 // DIRECT'];
      this.elQuestHintTier.textContent = hasHint ? tierLabels[this.questHintTier] : '';
      if (hasHint && hintBundle && this.questHintTier > 0) {
        this.elQuestHintText.textContent =
          this.questHintTier === 1
            ? hintBundle.tier1
            : this.questHintTier === 2
              ? hintBundle.tier2
              : hintBundle.tier3;
        this.elQuestHintText.classList.add('visible');
      } else {
        this.elQuestHintText.textContent = '';
        this.elQuestHintText.classList.remove('visible');
      }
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
    if (this.elSbBlackboxRow && this.elSbBlackboxStatus) {
      this.elSbBlackboxRow.classList.toggle('completed', bb.completed);
      this.elSbBlackboxRow.classList.toggle('active', bb.started && !bb.completed);
      this.elSbBlackboxStatus.textContent = bb.completed
        ? 'BLACKBOX: DECRYPTED'
        : bb.started
          ? `STAGE ${bb.stage}/6`
          : this.echoCompleted && this.powerOn
            ? 'CARRIER DETECTED'
            : 'LOCKED';
    }
    if (this.elSbBlackboxClueRow) {
      this.elSbBlackboxClueRow.style.display = bb.departmentOrderRevealed ? 'flex' : 'none';
    }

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

    this.syncMobileHud();
  }

  private syncMobileHud(): void {
    if (!this.mobileCtrl) return;
    const activeInst = this.loadout[this.activeSlot] ?? null;
    const isProto = activeInst ? isPrototypeWeapon(activeInst.id) && !isXr9Weapon(activeInst.id) : false;
    const protoLabel = activeInst
      ? activeInst.id === 'cryo_vortex'
        ? 'CRYO'
        : activeInst.id === 'plasma_carbine'
        ? 'BEAM'
        : activeInst.id === 'vortex_pulse_pistol'
        ? 'NOVA'
        : 'PULSE'
      : 'SPEC';
    const hasDeployable = Boolean(this.buildableMgr?.activeDeployable && !this.downed);
    const deployLabel =
      this.buildableMgr?.activeDeployable === 'portable_defense'
        ? 'TURRET'
        : this.buildableMgr?.activeDeployable === 'experimental_equipment'
        ? 'PULSE'
        : 'DEPLOY';
    const specDef = this.specialGrenadeType ? SPECIAL_GRENADE_DEFS[this.specialGrenadeType] : null;
    const interaction: MobileInteractionInfo =
      this.downed && !this.downedWithDefib
        ? {
            visible: true,
            label: 'REVIVE',
            costText: '',
            holdMode: true,
            canTrigger: true,
            isRevive: true,
            revivePct: Math.round(this.reviveProgress * 100),
          }
        : this.lastMobileInteraction;

    this.mobileCtrl.syncState({
      screen: this.screen,
      settingsOpen: this.settingsOpen,
      devPanelOpen: this.devPanelOpen,
      devModeActive: this.devModeActive,
      downed: this.downed,
      downedWithDefib: this.downedWithDefib,
      reviveProgress: this.reviveProgress,
      lastStandActive: this.lastStandActive,
      dualWieldActive: this.isDualWieldActive(),
      adsActive: this.adsBlend > 0.25,
      adsBlend: this.adsBlend,
      reloading: this.reloading,
      stance: this.stance,
      diving: this.diving,
      cookingFrag: this.cookingFrag,
      fragCookFraction: this.fragFuseDuration > 0 ? this.fragCookTimer / this.fragFuseDuration : 0,
      grenades: this.grenades,
      specialGrenades: this.specialGrenades,
      specialGrenadeLabel: specDef ? specDef.shortName.split(' ')[0] : 'SPEC',
      activeSlot: this.activeSlot,
      loadout: this.loadout.map((w) => {
        const def = WEAPON_DEFS[w.id];
        const shortName = def.name.split(' ')[0].toUpperCase().slice(0, 8);
        return {
          name: def.name,
          shortName,
          mag: w.mag,
          reserve: w.reserve,
          overclocked: w.overclocked,
        };
      }),
      protoSpecialVisible: isProto && !this.downed,
      protoSpecialReady: isProto && this.specialAttackCooldown <= 0.05,
      protoSpecialLabel: protoLabel,
      deployableVisible: hasDeployable,
      deployableLabel: deployLabel,
      inspecting: this.inspectTimer > 0,
      scoreboardVisible: this.scoreboardVisible,
      interaction,
    });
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
      blackbox: {
        stage: this.blackboxState.stage,
        started: this.blackboxState.started,
        completed: this.blackboxState.completed,
        rewardGranted: this.blackboxState.rewardGranted,
        loreUnlocked: this.blackboxState.loreUnlocked || this.blackboxLorePersisted,
        tapesCollected: [...this.blackboxState.tapesCollected],
        tapesLoaded: this.blackboxState.tapesLoaded,
        frequencySolution: [...this.blackboxState.frequencySolution] as [number, number, number],
        dialInputs: [...this.blackboxState.dialInputs] as [number, number, number],
        frequencyCalibrated: this.blackboxState.frequencyCalibrated,
        valvesActivated: [...this.blackboxState.valvesActivated],
        valveTimerActive: this.blackboxState.valveTimerActive,
        valveTimerRemaining: Number(this.blackboxState.valveTimerRemaining.toFixed(2)),
        valvesCompleted: this.blackboxState.valvesCompleted,
        uploadActive: this.blackboxState.uploadActive,
        uploadPaused: this.blackboxState.uploadPaused,
        uploadProgress: Number(this.blackboxState.uploadProgress.toFixed(2)),
        uploadDuration: this.blackboxState.uploadDuration,
        uploadCompleted: this.blackboxState.uploadCompleted,
        rewardSummary: this.blackboxState.rewardSummary,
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
      harvesters: this.harvesterMgr
        ? {
            completedCount: this.harvesterMgr.getCompletedCount(),
            totalCount: HARVESTER_IDS.length,
            allCompleted: this.harvesterMgr.areAllCompleted(),
            genesisStageReady: this.harvesterMgr.areAllCompleted(),
            activePlayerCount: this.harvesterMgr.getActivePlayerCount(),
            units: this.harvesterMgr.getAllUnitStates().map((u) => ({
              id: u.id,
              code: u.code,
              name: u.name,
              zone: u.zone,
              status: u.status,
              currentKills: u.currentKills,
              lockedRequiredKills: u.lockedRequiredKills,
              x: u.x,
              z: u.z,
              collectionRadius: u.collectionRadius,
            })),
          }
        : undefined,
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
          sublevel_zero: [22.0, -76.0, 0],
        };
        const [x, z, yaw] = coords[zone];
        this.playerX = x;
        this.playerZ = z;
        this.playerY = this.facility.getSurfaceHeightAt(x, z) + 1.65;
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
        this.playerY = this.facility.getSurfaceHeightAt(x, z) + 1.65;
        this.camera.position.set(x, this.playerY, z);
        this.camera.rotation.set(pitch, yaw, 0, 'YXZ');
        this.camera.updateMatrixWorld(true);
        this.updateHUD();
      },
      auditEasterEggs: () => auditEasterEggClearance(this.facility),
      runEnvironmentClearanceAudit: () => {
        this.lastClearanceReport = runEnvironmentClearanceAudit(this.facility, this.scene);
        if (this.clearanceAuditVis?.enabled) {
          this.clearanceAuditVis.rebuild(this.lastClearanceReport);
        }
        return this.lastClearanceReport;
      },
      setClearanceAuditOverlay: (enabled: boolean) => {
        if (!this.lastClearanceReport) {
          this.lastClearanceReport = runEnvironmentClearanceAudit(this.facility, this.scene);
        }
        this.clearanceAuditVis.setEnabled(enabled, this.lastClearanceReport);
        return this.clearanceAuditVis.enabled;
      },
      hints: {
        getActive: () => ({ tier: this.questHintTier, bundle: this.getActiveQuestHintBundle() }),
        cycleTier: () => this.cycleQuestHintTier(),
        setTier: (tier: 0 | 1 | 2 | 3) => this.setQuestHintTier(tier),
      },
      setStance: (stance: PlayerStance) => {
        this.diving = false;
        this.diveSpeed = 0;
        this.diveRecoveryTimer = 0;
        this.grounded = true;
        this.playerVelY = 0;
        this.stance = stance;
        const floorY = this.facility.getSurfaceHeightAt(this.playerX, this.playerZ);
        this.playerY = floorY + (stance === 'prone' ? 0.55 : stance === 'crouching' ? 1.10 : 1.65);
        this.camera.position.y = this.playerY;
        this.updateHUD();
      },
      triggerDive: () => {
        const ok = this.tryInitiateTacticalDive();
        this.updateHUD();
        return ok;
      },
      grantStim: (id: StimId) => {
        if (id === 'emergency_defib' && this.gameMode === 'solo') {
          this.soloRevivesLeft = Math.min(3, Math.max(1, this.soloRevivesLeft + 1));
          this.updateHUD();
          return true;
        }
        this.ownedStims.add(id);
        if (id === 'vitality') {
          this.maxHealth = 250;
          this.health = 250;
        }
        this.updateHUD();
        return true;
      },
      removeStim: (id: StimId) => {
        this.ownedStims.delete(id);
        if (id === 'vitality') {
          this.maxHealth = 100;
          this.health = Math.min(this.health, 100);
        } else if (id === 'tactical_holster') {
          this.trimLoadoutToMaxSlots();
        } else if (id === 'emergency_defib') {
          this.soloRevivesLeft = 0;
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
        const wasDowned = this.downed || this.lastStandActive;
        this.zombieMgr.clearAll();
        this.health = this.maxHealth;
        this.downed = false;
        this.downedWithDefib = false;
        this.lastStandActive = false;
        this.lastStandExplosive = false;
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
          this.rebuildViewmodel();
        }
        this.beginRound(Math.max(1, Math.floor(round)));
        this.updateHUD();
      },
      heal: () => {
        const wasDowned = this.downed || this.lastStandActive;
        this.health = this.maxHealth;
        this.downed = false;
        this.downedWithDefib = false;
        this.lastStandActive = false;
        this.lastStandExplosive = false;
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
          this.rebuildViewmodel();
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
          inwardX: w.inwardX,
          inwardZ: w.inwardZ,
          spawnX: w.spawnX,
          spawnY: w.spawnY,
          spawnZ: w.spawnZ,
          entranceType: w.entranceType,
          planks: w.planks,
        })),
      }),
      setWindowPlanks: (id: string, planks: number) => {
        const w = this.facility.windows.find((win) => win.id === id);
        if (!w) return false;
        const clamped = Math.max(0, Math.min(w.maxPlanks, Math.floor(planks)));
        w.planks = clamped;
        w.repairCooldown = 0;
        for (let i = 0; i < w.plankMeshes.length; i++) {
          w.plankMeshes[i].visible = i < clamped;
        }
        return true;
      },
      spawnAtWindow: (id: string) => {
        const w = this.facility.windows.find((win) => win.id === id);
        if (!w) return null;
        const z = this.zombieMgr.spawnAtWindow(w, Math.max(1, this.round));
        return {
          id: z.id,
          x: Number(z.root.position.x.toFixed(2)),
          y: Number(z.root.position.y.toFixed(2)),
          z: Number(z.root.position.z.toFixed(2)),
          entryPhase: z.entryPhase,
        };
      },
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
        z.spawnSource = 'dev';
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
        z.spawnSource = 'dev';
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
          h.spawnSource = 'dev';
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
      cancelInspect: () => {
        this.inspectTimer = 0;
        this.inspectBlend = 0;
        this.updateHUD();
      },
      interruptReload: () => {
        this.reloading = false;
        this.reloadTimer = 0;
        this.reloadMagSeatPlayed = false;
        this.updateHUD();
      },
      getWeaponAnimationDiagnostics: () => {
        const dualActive = Boolean(this.downed && this.lastStandActive);
        const inst = this.loadout[this.activeSlot] ?? null;
        const stats = inst ? this.getStatsFor(inst) : null;
        const fam = inst ? getWeaponFamilyProfile(inst.id) : null;
        const hudMag = dualActive ? this.lastStandMag : inst ? inst.mag : 0;
        const hudMagSize = dualActive ? this.lastStandMagSize : stats ? stats.magSize : 0;
        const hudReserve = dualActive ? this.lastStandReserve : inst ? inst.reserve : 0;
        const hudReserveMax = dualActive ? (this.lastStandExplosive ? 24 : 32) : stats ? stats.reserveMax : 0;
        const phys = this.lastPhysicalAmmoReport;
        const hudModelSynced = Boolean(
          phys &&
            phys.synchronized &&
            phys.authoritativeMag === hudMag &&
            phys.authoritativeMagSize === hudMagSize
        );
        return {
          weaponId: dualActive ? 'dual_pistols' : inst ? inst.id : 'none',
          overclocked: dualActive ? this.lastStandExplosive : Boolean(inst?.overclocked),
          dualWieldActive: dualActive,
          family: dualActive ? 'pistol' : fam ? fam.family : 'none',
          inspectLabel: dualActive ? 'Last Stand Dual Energy Pistols' : fam ? fam.inspectLabel : 'none',
          inspecting: this.inspectTimer > 0,
          inspectTimer: Number(this.inspectTimer.toFixed(3)),
          inspectDuration: Number(this.inspectDuration.toFixed(3)),
          inspectBlend: Number(this.inspectBlend.toFixed(3)),
          reloading: this.reloading,
          reloadTimer: Number(this.reloadTimer.toFixed(3)),
          hudAmmo: { mag: hudMag, magSize: hudMagSize, reserve: hudReserve, reserveMax: hudReserveMax },
          physicalAmmo: phys,
          hudModelSynced,
          fpArms: this.fpArmsCtrl.getDiagnostics(this.camera),
        };
      },
      xr9: {
        setComponentsReady: (ready: boolean, playerId = 'local') => {
          this.xr9WorkbenchMgr.setComponentsReady(playerId, ready);
          this.updateHUD();
        },
        equipVariant: (variant: Xr9VariantId) => {
          const weaponId = getXr9WeaponIdForVariant(variant);
          if (variant === 'base') {
            this.xr9WorkbenchMgr.markCraftedDev('local');
          } else {
            this.xr9WorkbenchMgr.lockUpgradeDev('local', variant);
          }
          this.giveWeapon(weaponId, false);
          this.updateHUD();
          return weaponId;
        },
        lockUpgrade: (variant: Xr9UpgradeVariant, playerId = 'local') => {
          const ok = this.xr9WorkbenchMgr.lockUpgrade(playerId, variant);
          if (ok && playerId === 'local') {
            this.giveWeapon(getXr9WeaponIdForVariant(variant), false);
            this.updateHUD();
          }
          return ok;
        },
        getWorkbenchState: (playerId = 'local') => {
          const claim = this.xr9WorkbenchMgr.getPlayerClaim(playerId);
          const xr9Inst = playerId === 'local' ? this.loadout.find((w) => isXr9Weapon(w.id)) ?? null : null;
          const xr9Meta = xr9Inst ? getXr9VariantMeta(xr9Inst.id) : XR9_VARIANT_META.xr9_resonance;
          const prompt = this.xr9WorkbenchMgr.getPromptState(
            playerId,
            this.round,
            Boolean(xr9Inst),
            xr9Inst ? xr9Inst.mag : 0,
            xr9Inst ? xr9Inst.reserve : 0,
            xr9Meta.magSize,
            xr9Meta.reserveMax,
            this.points,
            Date.now(),
            xr9Inst ? xr9Inst.id : null
          );
          return {
            playerId,
            componentsReady: claim.componentsReady,
            crafted: claim.crafted,
            upgradedVariant: claim.upgradedVariant,
            teamHasUpgradedXr9: this.xr9WorkbenchMgr.hasAnyTeamUpgradedXr9(),
            lastRechargeRound: claim.lastRechargeRound,
            carryingXr9: Boolean(xr9Inst),
            carriedWeaponId: xr9Inst ? xr9Inst.id : null,
            rechargeCost: getXr9RechargeCost(xr9Inst ? xr9Inst.id : null),
            mag: xr9Inst ? xr9Inst.mag : 0,
            reserve: xr9Inst ? xr9Inst.reserve : 0,
            prompt: prompt.promptHtml,
            action: prompt.action,
            canTrigger: prompt.canTrigger,
          };
        },
        getUpgradeInfrastructure: () =>
          summarizeXr9UpgradeInfrastructure(this.facility?.xr9UpgradeNodes ?? []),
        getActiveEffects: () => ({
          thermalZones: this.xr9ThermalZones.length,
          gravityPulses: this.xr9GravityPulses.length,
        }),
        teleportToWorkbench: () => {
          this.unlockedZones.add('sublevel_zero');
          const wb = this.facility.workbenches.find((w) => w.isXr9Workbench);
          const tx = wb ? wb.x : 33.6;
          const ty = wb?.y ?? -8.0;
          const tz = wb ? wb.z - 1.55 : -81.4;
          this.playerX = tx;
          this.playerZ = tz;
          this.playerY = ty + 1.65;
          this.playerVelY = 0;
          this.camera.position.set(this.playerX, this.playerY, this.playerZ);
          this.camera.rotation.set(-0.15, Math.PI, 0, 'YXZ');
          this.camera.updateMatrixWorld(true);
          this.updateHUD();
          return { x: this.playerX, y: this.playerY, z: this.playerZ };
        },
        validateSystem: () => runXr9SystemValidation(),
      },
      xr9Quests: {
        getState: (playerId = 'local') => this.xr9QuestMgr.getPlayerSnapshot(playerId),
        getSyncSnapshot: () => this.xr9QuestMgr.getSyncSnapshot(),
        selectPath: (variant: Xr9UpgradeVariant, playerId = 'local') => {
          const carryingBase =
            playerId === 'local' ? this.loadout.some((w) => w.id === XR9_WEAPON_ID) : true;
          const res = this.xr9QuestMgr.selectPath(playerId, variant, carryingBase);
          this.updateHUD();
          return res;
        },
        interactNode: (nodeId: string, playerId = 'local') => {
          if (playerId === 'local') {
            const node = this.facility.xr9UpgradeNodes.find((n) => n.id === nodeId);
            if (node) {
              this.handleXr9QuestNodeInteraction(node);
              return this.xr9QuestMgr.getPlayerSnapshot('local');
            }
          }
          const res = this.xr9QuestMgr.interactWithNode(playerId, nodeId, Date.now());
          this.updateHUD();
          return res;
        },
        completeStabilization: (playerId = 'local') => {
          const carryingBase =
            playerId === 'local' ? this.loadout.some((w) => w.id === XR9_WEAPON_ID) : true;
          const res = this.xr9QuestMgr.completeFinalStabilization(playerId, carryingBase);
          if (res.success && res.weaponId && playerId === 'local') {
            this.giveWeapon(res.weaponId, false);
            this.sound.playQuestComplete();
          }
          this.updateHUD();
          return res;
        },
        openPathModal: () => this.openXr9PathModal(),
        closePathModal: () => this.closeXr9PathModal(),
        isPathModalOpen: () => this.xr9PathModalOpen,
        teleportToObjective: () => this.teleportToXr9QuestObjective(),
        validateSystem: () => runXr9UpgradeQuestValidation(),
      },
      genesis: {
        getState: () => this.genesisMgr.getSnapshot(this.getGenesisExternalState()),
        getTerminalPrompt: () => this.genesisMgr.getTerminalPromptInfo(this.getGenesisExternalState()),
        getEncounterConsolePrompt: () => this.genesisMgr.getEncounterConsolePromptInfo(),
        interactTerminal: (playerId = 'local') => {
          const res = this.genesisMgr.interactWithSubLevelTerminal(playerId, this.getGenesisExternalState(), Date.now());
          this.updateHUD();
          return res;
        },
        interactEncounterConsole: (playerId = 'local') => {
          const res = this.genesisMgr.interactWithEncounterStagingConsole(playerId, Date.now());
          if (res.success) {
            this.overloadedCtrl?.beginTransformation();
          }
          this.updateHUD();
          return res;
        },
        interactCellIntercom: (cell: 'vance' | 'julian', playerId = 'local') => {
          const res = this.genesisMgr.interactWithCellIntercom(cell, playerId, Date.now());
          this.updateHUD();
          return res;
        },
        grantPrerequisites: () => {
          if (!this.powerOn) {
            this.powerOn = true;
            this.facility.setPowerState(true);
            this.sound.playPowerOn();
          }
          if (!this.echoCompleted) this.completeProjectEcho(true);
          if (!this.blackboxState.completed) this.completeBlackboxFinalPlayback(true);
          this.updateHUD();
          return this.genesisMgr.getSnapshot(this.getGenesisExternalState());
        },
        jumpStage: (stage: GenesisStage) => {
          const snap = this.genesisMgr.devJumpToStage(stage, this.getGenesisExternalState());
          this.updateHUD();
          return snap;
        },
        skipDialogue: () => {
          this.genesisMgr.skipActiveDialogue(this.getGenesisExternalState());
          this.overloadedCtrl?.skipActiveDialogue();
          this.updateHUD();
          return this.genesisMgr.getSnapshot(this.getGenesisExternalState());
        },
        reset: () => {
          this.genesisMgr.reset();
          this.facility?.subLevelZero?.environmentalReactions.resetAll();
          this.overloadedCtrl?.reset();
          this.openDoors.delete(SANCTUM_DOOR_ID);
          this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
          this.renderGenesisDialogue(null);
          this.updateHUD();
        },
        teleportToTerminal: () => this.teleportToGenesisTerminal(),
        teleportToEncounterConsole: () => this.teleportToGenesisEncounterConsole(),
        validateSystem: () => runProtocolGenesisValidation(this.settings.graphics.preset),
      },
      overloaded: {
        getState: () => this.overloadedCtrl.getSyncSnapshot(),
        beginTransformation: (playerCount?: number) => this.overloadedCtrl.beginTransformation(playerCount),
        finishTransformationNow: () => this.overloadedCtrl.finishTransformationNow(),
        forceBehavior: (behavior: 'containment_surge' | 'overloaded_charge' | 'containment_instability') =>
          this.overloadedCtrl.forceBehavior(behavior),
        triggerInstability: (durationSec?: number) => this.overloadedCtrl.triggerContainmentInstability(durationSec),
        applyDamage: (rawDamage: number, weakSpotId?: string | null, weaponId?: string, overclocked?: boolean, eventId?: string) =>
          this.overloadedCtrl.applyBossDamage({
            rawDamage,
            category: weaponId && weaponId.startsWith('xr9_') ? 'resonance' : 'ar',
            weakSpotId: weakSpotId ?? null,
            weaponId,
            overclocked,
            damageEventId: eventId,
          }),
        defeatNow: () => {
          const b = this.bossMgr.getActiveBoss();
          if (!b) return false;
          const r = this.overloadedCtrl.applyBossDamage({
            rawDamage: b.maxHealth * 10,
            category: 'resonance',
          });
          return r.killed;
        },
        reset: () => {
          this.bossMgr.resetEncounter(true);
          this.overloadedCtrl.reset();
          this.openDoors.delete(SANCTUM_DOOR_ID);
          this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
          this.updateHUD();
        },
        teleportToArena: () => {
          this.unlockedZones.add('containment');
          this.unlockedZones.add('sublevel_zero');
          this.playerX = 13.6;
          this.playerZ = -88.2;
          this.playerY = -8.0 + 1.65;
          this.playerVelY = 0;
          const dx = OVERLOADED_SPAWN_POS.x - this.playerX;
          const dz = OVERLOADED_SPAWN_POS.z - this.playerZ;
          const yaw = Math.atan2(-dx, -dz);
          this.camera.position.set(this.playerX, this.playerY, this.playerZ);
          this.camera.rotation.set(-0.05, yaw, 0, 'YXZ');
          this.camera.updateMatrixWorld(true);
          this.updateHUD();
          return { x: this.playerX, y: this.playerY, z: this.playerZ };
        },
        teleportToSanctumDoor: () => {
          this.unlockedZones.add('containment');
          this.unlockedZones.add('sublevel_zero');
          this.playerX = 31.2;
          this.playerZ = -90.4;
          this.playerY = -8.0 + 1.65;
          this.playerVelY = 0;
          this.camera.position.set(this.playerX, this.playerY, this.playerZ);
          this.camera.rotation.set(-0.04, 0, 0, 'YXZ');
          this.camera.updateMatrixWorld(true);
          this.updateHUD();
          return { x: this.playerX, y: this.playerY, z: this.playerZ };
        },
        isSanctumReachable: () =>
          this.navGrid.isPointReachableFrom(30.0, -98.0, 31.2, -90.4, 0.45),
        validateSystem: () => runOverloadedBossValidation(this.settings.graphics.preset),
      },
      ascendant: {
        getState: () => this.ascendantCtrl.getSyncSnapshot(),
        beginEncounter: (playerCount?: number) => {
          const genSnap = this.genesisMgr?.getSnapshot(this.getGenesisExternalState());
          return this.ascendantCtrl.beginEncounter(
            {
              overloadedDefeated: Boolean(this.overloadedCtrl?.isDefeatedPermanently() || genSnap?.overloadedDefeated),
              sanctumUnlocked: Boolean(
                this.overloadedCtrl?.isSanctumUnlocked() || genSnap?.sanctumUnlocked || this.openDoors.has(SANCTUM_DOOR_ID)
              ),
            },
            playerCount
          );
        },
        finishTransformationNow: () => this.ascendantCtrl.finishTransformationNow(),
        forcePhase: (phaseIndex: 0 | 1 | 2) => this.ascendantCtrl.forcePhase(phaseIndex),
        triggerShieldDisruptor: () => this.ascendantCtrl.triggerShieldDisruptor(),
        triggerFinalSequence: () => this.ascendantCtrl.activateFinalVulnerabilitySequence(),
        activateRelay: (relayId: 'nw' | 'se', playerId = 'local') =>
          this.ascendantCtrl.activatePurgeRelay(relayId, playerId),
        setRelayUnavailable: (relayId: 'nw' | 'se', unavailable: boolean) =>
          this.ascendantCtrl.setRelayUnavailable(relayId, unavailable),
        triggerFallbackPurge: (playerId = 'local') => this.ascendantCtrl.triggerFallbackPurge(playerId),
        applyDamage: (
          rawDamage: number,
          weakSpotId?: string | null,
          weaponId?: string,
          overclocked?: boolean,
          eventId?: string
        ) =>
          this.ascendantCtrl.applyBossDamage({
            rawDamage,
            category: weaponId && weaponId.startsWith('xr9_') ? 'resonance' : 'ar',
            weakSpotId: weakSpotId ?? null,
            weaponId,
            overclocked,
            damageEventId: eventId,
          }),
        simulateDisconnect: (playerId: string) => this.ascendantCtrl.handlePlayerDisconnect(playerId),
        simulateJoinInProgress: (playerId: string) => this.ascendantCtrl.handlePlayerJoinInProgress(playerId),
        defeatNow: () => {
          const b = this.bossMgr.getActiveBoss();
          if (!b) return false;
          if (!this.ascendantCtrl.getSyncSnapshot().finalSequenceActive) {
            this.ascendantCtrl.activateFinalVulnerabilitySequence();
          }
          const r = this.ascendantCtrl.applyBossDamage({
            rawDamage: b.maxHealth * 10,
            category: 'resonance',
            weakSpotId: 'thorne_x12_chest_core',
          });
          return r.killed;
        },
        reset: () => {
          this.bossMgr.resetEncounter(true);
          this.ascendantCtrl.reset();
          this.updateHUD();
        },
        teleportToSanctum: () => {
          this.unlockedZones.add('containment');
          this.unlockedZones.add('sublevel_zero');
          this.openDoors.add(SANCTUM_DOOR_ID);
          this.facility?.subLevelZero?.setSanctumUnlocked(true);
          this.playerX = 28.4;
          this.playerZ = -98.0;
          this.playerY = -8.0 + 1.65;
          this.playerVelY = 0;
          const dx = ASCENDANT_SPAWN_POS.x - this.playerX;
          const dz = ASCENDANT_SPAWN_POS.z - this.playerZ;
          const yaw = Math.atan2(-dx, -dz);
          this.camera.position.set(this.playerX, this.playerY, this.playerZ);
          this.camera.rotation.set(-0.04, yaw, 0, 'YXZ');
          this.camera.updateMatrixWorld(true);
          this.updateHUD();
          return { x: this.playerX, y: this.playerY, z: this.playerZ };
        },
        validateSystem: () => runAscendantValidation(),
      },
      finalChoice: {
        getState: () => this.finalChoiceCtrl.getSnapshot(),
        prepareCompletionReady: () => {
          this.genesisMgr?.markOverloadedDefeated();
          this.openDoors.add(SANCTUM_DOOR_ID);
          this.facility?.subLevelZero?.setSanctumUnlocked(true);
          this.ascendantCtrl.beginEncounter({ overloadedDefeated: true, sanctumUnlocked: true }, 1);
          this.ascendantCtrl.finishTransformationNow();
          const b = this.bossMgr.getActiveBoss();
          if (b) {
            if (!this.ascendantCtrl.getSyncSnapshot().finalSequenceActive) {
              this.ascendantCtrl.activateFinalVulnerabilitySequence();
            }
            this.ascendantCtrl.applyBossDamage({
              rawDamage: b.maxHealth * 10,
              category: 'resonance',
              weakSpotId: 'thorne_x12_chest_core',
            });
          }
          // Advance defeat transition smoothly to completion-ready
          for (let i = 0; i < 70; i++) {
            this.ascendantCtrl.update(0.05);
          }
          this.syncFinalChoicePrerequisites();
          this.updateHUD();
          return this.finalChoiceCtrl.getSnapshot();
        },
        openTerminal: (opts?: { mode?: 'solo' | 'coop'; playerIds?: string[]; hostPlayerId?: string }) =>
          this.openFinalChoiceTerminal(opts),
        selectSolo: (outcome: FinalChoiceOutcome) => {
          const ok = this.finalChoiceCtrl.selectSoloOption(outcome);
          this.syncFinalChoiceDom();
          return ok;
        },
        confirmSolo: () => {
          const res = this.finalChoiceCtrl.confirmSoloSelection(this.round);
          this.syncFinalChoiceDom();
          return res;
        },
        cancelSolo: () => {
          const ok = this.finalChoiceCtrl.cancelSoloChoice();
          this.syncFinalChoiceDom();
          return ok;
        },
        castCoopVote: (playerId: string, outcome: FinalChoiceOutcome) => {
          const res = this.finalChoiceCtrl.castCoopVote(playerId, outcome);
          this.syncFinalChoiceDom();
          return res;
        },
        simulateDisconnect: (playerId: string) => {
          this.finalChoiceCtrl.handlePlayerDisconnect(playerId);
          this.syncFinalChoiceDom();
          return this.finalChoiceCtrl.getSnapshot();
        },
        simulateReconnect: (playerId: string) => {
          const res = this.finalChoiceCtrl.handlePlayerReconnect(playerId);
          this.syncFinalChoiceDom();
          return res;
        },
        finalizeCoopVoteNow: () => {
          const out = this.finalChoiceCtrl.finalizeCoopVoteNow();
          this.syncFinalChoiceDom();
          return out;
        },
        finishCinematicNow: () => {
          this.finalChoiceCtrl.finishCinematicNow();
          this.updateHUD();
          return this.finalChoiceCtrl.getSnapshot();
        },
        resetMatchState: () => {
          this.finalChoiceCtrl.resetForNewMatch();
          this.elFinalChoiceOverlay?.classList.remove('visible');
          this.elFinalCineOverlay?.classList.remove('visible');
          this.facility?.julian?.relocateToPosition(
            JULIAN_CELL_B_HOME_POS.x,
            JULIAN_CELL_B_HOME_POS.y,
            JULIAN_CELL_B_HOME_POS.z,
            JULIAN_CELL_B_HOME_POS.yaw
          );
          this.syncFinalChoicePrerequisites();
          this.updateHUD();
          return this.finalChoiceCtrl.getSnapshot();
        },
        getJulianState: () => this.facility?.julian?.getState() ?? null,
        validateSystem: () => runFinalChoiceValidation(),
      },
      cinematics: {
        getState: () => this.cinematicDirector?.getSnapshot() ?? null,
        play: (id: string, allowReplay = true) =>
          this.startInEngineCinematic(id as CinematicSequenceId, allowReplay),
        skip: (playerId = 'local') => this.cinematicDirector?.requestSkip(playerId) ?? null,
        setRoster: (playerIds: string[], mode?: 'solo' | 'coop') => {
          this.cinematicDirector?.setPlayerRoster(playerIds, mode);
          return this.cinematicDirector?.getSnapshot() ?? null;
        },
        disconnect: (playerId: string) => this.cinematicDirector?.handlePlayerDisconnect(playerId) ?? null,
        lateJoin: (playerId: string) => this.cinematicDirector?.handlePlayerLateJoin(playerId) ?? null,
        setSubtitlesEnabled: (enabled: boolean) => {
          const next = Boolean(enabled);
          this.settings.subtitles.enabled = next;
          this.settings.subtitlesEnabled = next;
          this.applySettings();
          savePlayerSettings(this.settings);
          this.renderSettingsUI();
          return this.settings.subtitles.enabled;
        },
        setDialogueVolume: (vol: number) => {
          this.settings.dialogueVolume = Math.max(0, Math.min(1, vol));
          this.applySettings();
          return this.settings.dialogueVolume;
        },
        validateSystem: () => runCinematicSyncValidation(),
      },
      ui: {
        getSubtitleSettings: () => ({ ...this.settings.subtitles }),
        setSubtitleSettings: (partial: Partial<SubtitleSettings>) => {
          if (typeof partial.enabled === 'boolean') {
            this.settings.subtitles.enabled = partial.enabled;
            this.settings.subtitlesEnabled = partial.enabled;
          }
          if (partial.size) this.settings.subtitles.size = partial.size;
          if (typeof partial.showSpeakerNames === 'boolean') {
            this.settings.subtitles.showSpeakerNames = partial.showSpeakerNames;
          }
          if (partial.background) this.settings.subtitles.background = partial.background;
          if (partial.position) this.settings.subtitles.position = partial.position;
          this.applySettings();
          savePlayerSettings(this.settings);
          this.renderSettingsUI();
          return { ...this.settings.subtitles };
        },
        getCaptionState: () => this.captionCtrl.getSnapshot(),
        showCaption: (entry: CaptionEntry) => {
          this.captionCtrl.show(entry);
          return this.captionCtrl.getSnapshot();
        },
        clearCaptions: () => {
          this.captionCtrl.clear();
          return this.captionCtrl.getSnapshot();
        },
        getLoadingState: () => this.loadingCtrl.getSnapshot(),
        openQuestJournal: () => {
          this.openQuestJournal(this.screen === 'paused');
          return this.questJournalOpen;
        },
        closeQuestJournal: () => {
          this.closeQuestJournal();
          return this.questJournalOpen;
        },
        isQuestJournalOpen: () => this.questJournalOpen,
        openSettings: (tab: 'controls' | 'graphics' | 'audio' | 'subtitles' | 'mobile' = 'graphics') => {
          this.openSettings(this.screen === 'title' ? 'title' : 'paused', tab);
          return this.settingsTab;
        },
        closeSettings: () => {
          this.closeSettings();
          return this.settingsOpen;
        },
      },
      storytelling: {
        getSnapshot: () => this.worldStorytelling?.getSnapshot() ?? null,
        getAudioLogs: () => AUDIO_LOG_DEFS.map((l) => ({ id: l.id, code: l.code, zone: l.zone, speakerName: l.speakerName })),
        getDocuments: () => FACILITY_DOCUMENT_DEFS.map((d) => ({ id: d.id, code: d.code, zone: d.zone, title: d.title })),
        playAudioLog: (id: string) => this.worldStorytelling?.playAudioLog(id) ?? false,
        stopAudioLog: () => this.worldStorytelling?.stopActiveAudioLog(true),
        openDocument: (id: string) => {
          const doc = this.worldStorytelling?.interactWithDocument(id);
          return Boolean(doc);
        },
        closeDocument: () => {
          this.closeDocumentViewer();
          return !this.documentViewerOpen;
        },
        isDocumentViewerOpen: () => this.documentViewerOpen,
        setJournalTab: (tab: DossierCategoryId) => {
          this.questJournalTab = tab;
          if (this.questJournalOpen) this.refreshQuestJournalUi();
          return this.questJournalTab;
        },
        unlockAll: () => {
          this.worldStorytelling?.unlockAllDiscoveriesDev();
          return this.worldStorytelling?.getSnapshot() ?? null;
        },
        triggerEvent: (kind: EnvironmentalEventKind) => {
          const curZone = this.facility.getZoneAt(this.playerX, this.playerZ);
          return this.worldStorytelling?.triggerEnvironmentalEvent(kind, curZone, this.round, true) ?? null;
        },
        getDepartmentAmbience: () => {
          const curZone = this.facility.getZoneAt(this.playerX, this.playerZ);
          return this.sound.getDepartmentAmbientProfile(curZone);
        },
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
        unit.spawnSource = 'dev';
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
        const poolWeights = getOrdnancePoolWeights(excludedIds, this.round);
        const rolled = forceWeaponId ?? rollOrdnanceWeapon(excludedIds, this.round);
        const ol = this.facility.ordnanceLocker;
        ol.state = 'rolling';
        ol.activeUserId = 'player_1';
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
      getOrdnanceLockerTelemetry: () => {
        const ol = this.facility.ordnanceLocker;
        const excludedIds: WeaponId[] = this.loadout.map((w) => w.id);
        if (this.facility.overclockStation.storedWeapon) {
          excludedIds.push(this.facility.overclockStation.storedWeapon.id);
        }
        const pool = getOrdnancePoolWeights(excludedIds, this.round);
        const categorySharesPct: Record<OrdnanceRewardCategory, number> = {
          standard: 0,
          heavy_precision: 0,
          experimental: 0,
          special_rare: 0,
        };
        let probSum = 0;
        for (const entry of pool) {
          probSum += entry.probability;
          categorySharesPct[entry.category] += entry.probability * 100;
        }
        for (const k of Object.keys(categorySharesPct) as OrdnanceRewardCategory[]) {
          categorySharesPct[k] = Number(categorySharesPct[k].toFixed(2));
        }
        const fireSaleActive = Boolean(this.powerUpMgr?.isActive('fire_sale'));
        const curLoc = this.facility.ordnanceLocations[ol.locationIndex] ?? this.facility.ordnanceLocations[0];
        return {
          state: ol.state,
          locationIndex: ol.locationIndex,
          locationZone: curLoc.zone,
          totalLocations: this.facility.ordnanceLocations.length,
          usesAtLocation: ol.usesAtLocation,
          totalRelocations: ol.totalRelocations,
          relocationChance: getOrdnanceRelocationChance(ol.usesAtLocation + 1, fireSaleActive),
          fireSaleActive,
          activeUserId: ol.activeUserId,
          rolledWeaponId: ol.rolledWeaponId,
          round: this.round,
          roundTier: getOrdnanceRoundTier(this.round),
          poolCount: pool.length,
          probabilitySumPct: Number((probSum * 100).toFixed(4)),
          categorySharesPct,
          pool,
        };
      },
      simulateOrdnanceCoop: (playerCount: number, rollsPerPlayer = 12, round = this.round) => {
        const nPlayers = Math.max(1, Math.min(4, Math.floor(playerCount || 1)));
        const nRolls = Math.max(1, Math.min(200, Math.floor(rollsPerPlayer || 12)));
        const simRound = Math.max(1, Math.floor(round || 1));
        const loadouts: Record<string, WeaponId[]> = {};
        const perPlayerCounts: Record<string, number> = {};
        for (let i = 1; i <= nPlayers; i++) {
          const pid = `player_${i}`;
          loadouts[pid] = ['m9_pistol'];
          perPlayerCounts[pid] = 0;
        }
        const categoryCounts: Record<OrdnanceRewardCategory, number> = {
          standard: 0,
          heavy_precision: 0,
          experimental: 0,
          special_rare: 0,
        };
        let interruptAttemptsBlocked = 0;
        let duplicateWeaponsGranted = 0;
        let invalidWeaponsGranted = 0;
        let relocationsTriggered = 0;
        let usesAtLoc = 0;
        let maxUsesBeforeRelocation = 0;
        let minUsesBeforeRelocation: number | null = null;
        let locIdx = 0;
        const locCount = Math.max(2, this.facility.ordnanceLocations.length);

        for (let r = 0; r < nRolls; r++) {
          for (let i = 1; i <= nPlayers; i++) {
            const pid = `player_${i}`;
            const owned = loadouts[pid];
            // Simulate active owner lock while rolling/ready
            const ownerLock: string = pid;
            if (nPlayers > 1) {
              const otherPid = `player_${(i % nPlayers) + 1}`;
              // Another player attempting to claim or start roll while owned by pid must be blocked
              if (ownerLock !== otherPid) {
                interruptAttemptsBlocked += 1;
              }
            }
            const rolled = rollOrdnanceWeapon(owned, simRound);
            if (!WEAPON_DEFS[rolled]) {
              invalidWeaponsGranted += 1;
            }
            if (owned.includes(rolled)) {
              duplicateWeaponsGranted += 1;
            }
            // Replace slot cleanly (max 2 slots)
            if (owned.length < 2) {
              owned.push(rolled);
            } else {
              owned[1] = rolled;
            }
            categoryCounts[getOrdnanceRewardCategory(rolled)] += 1;
            perPlayerCounts[pid] += 1;

            // Evaluate usage-based relocation after pickup completes
            usesAtLoc += 1;
            const chance = getOrdnanceRelocationChance(usesAtLoc, false);
            if (chance > 0 && Math.random() < chance) {
              relocationsTriggered += 1;
              maxUsesBeforeRelocation = Math.max(maxUsesBeforeRelocation, usesAtLoc);
              minUsesBeforeRelocation =
                minUsesBeforeRelocation === null ? usesAtLoc : Math.min(minUsesBeforeRelocation, usesAtLoc);
              usesAtLoc = 0;
              locIdx = (locIdx + 1 + Math.floor(Math.random() * (locCount - 1))) % locCount;
            }
          }
        }
        return {
          playerCount: nPlayers,
          rollsPerPlayer: nRolls,
          round: simRound,
          totalRolls: nPlayers * nRolls,
          interruptAttemptsBlocked,
          duplicateWeaponsGranted,
          invalidWeaponsGranted,
          relocationsTriggered,
          maxUsesBeforeRelocation,
          minUsesBeforeRelocation,
          categoryCounts,
          perPlayerCounts,
        };
      },
      getPointsFeedbackState: () => ({
        points: this.points,
        displayedPoints: Number(this.displayedPoints.toFixed(2)),
        poolSize: this.pointsFeedPool.length,
        maxConcurrent: this.getMaxConcurrentPointFloats(),
        activeFloats: this.pointsFeedPool
          .filter((p) => p.active)
          .map((p) => ({
            amount: p.amount,
            category: p.category,
            x: Number(p.x.toFixed(1)),
            y: Number(p.y.toFixed(1)),
            age: Number(p.age.toFixed(3)),
            duration: p.duration,
          })),
      }),
      triggerPointsReward: (amount: number, category?: PointFeedbackCategory) => {
        this.addPoints(amount, true, category);
      },
      fireDualWieldHand: (hand: DualHand, zeroSpread = true) => {
        const res = this.fireDualWieldHand(hand, zeroSpread);
        this.updateHUD();
        return res;
      },
      getPowerUpEligibility: () => {
        const ctx = this.getPowerUpDropContext();
        const eligible = {} as Record<PowerUpType, boolean>;
        for (const t of ALL_POWERUP_TYPES) {
          eligible[t] = this.powerUpMgr ? this.powerUpMgr.isEligible(t, ctx) : true;
        }
        return {
          damagedWindowsCount: ctx.damagedWindowsCount ?? 0,
          missingPlanksTotal: ctx.missingPlanksTotal ?? 0,
          ordnanceRelocated: Boolean(ctx.ordnanceRelocated),
          eligible,
          dropStats: this.powerUpMgr
            ? this.powerUpMgr.getDropStats()
            : { dropsThisRound: 0, maxDropsPerRound: 4, killsSinceLastDrop: 0, dropCooldown: 0, activeFloorDrops: 0 },
        };
      },
      simulateSurvivalCoop: (playerCount: number) => runSurvivalCoopValidation(playerCount),
      simulateBlackboxCoop: (playerCount: number, seed?: number) => runBlackboxCoopValidation(playerCount, seed),
      getBlackboxSnapshot: () => this.getBlackboxDevSnapshot(),
      blackboxActions: {
        start: (force = false) => this.startBlackboxQuest(force),
        collectTape: (id: BlackboxTapeId) => this.collectBlackboxTape(id, false),
        loadDeck: () => this.loadBlackboxTapeDeck(false),
        cycleDial: (idx: number) => this.cycleBlackboxDial(idx),
        submitFreq: () => this.submitBlackboxFrequency(),
        activateValve: (id: BlackboxValveId) => this.activateBlackboxValve(id),
        startUpload: () => this.startBlackboxUpload(),
        completeFinal: (force = false) => this.completeBlackboxFinalPlayback(force),
        jumpStage: (stage: number) => this.jumpBlackboxStageDev(stage),
        reset: () => this.resetBlackbox(false),
        openFreqModal: () => this.openBlackboxFreqModal(),
        closeFreqModal: () => this.closeBlackboxFreqModal(),
      },
      mobile: {
        isActive: () => this.mobileCtrl?.isActive() ?? false,
        getEnvironment: () => (this.mobileCtrl ? { ...this.mobileCtrl.getEnvironment() } : {}),
        getSettings: () => ({ ...this.settings.mobile }),
        setInputMode: (mode: MobileInputMode) => {
          this.settings.mobile.inputMode = mode;
          savePlayerSettings(this.settings);
          this.mobileCtrl?.refreshActivation();
          this.mobileCtrl?.applyLayout();
          this.renderMobileSettingsUI();
          this.syncMobileHud();
        },
        setLayoutPreset: (preset: MobileHudPresetId) => {
          this.settings.mobile.layoutPreset = preset;
          savePlayerSettings(this.settings);
          this.mobileCtrl?.applyLayout();
          this.renderMobileSettingsUI();
        },
        openHudEditor: () => this.mobileCtrl?.openHudEditor(),
        closeHudEditor: (save: boolean) => this.mobileCtrl?.closeHudEditor(save),
        getActiveTouchCount: () => this.mobileCtrl?.getActiveTouchCount() ?? 0,
        getJoystickVector: () => ({
          x: this.mobileCtrl?.moveX ?? 0,
          y: this.mobileCtrl?.moveY ?? 0,
          sprinting: this.mobileCtrl?.isSprinting() ?? false,
        }),
        simulateJoystick: (x: number, y: number) => this.mobileCtrl?.simulateJoystick(x, y),
        simulateCameraDelta: (dx: number, dy: number) => this.mobileCtrl?.applyCameraSwipeDelta(dx, dy),
        clearInputs: () => this.mobileCtrl?.clearAllInputs(),
      },
      vance: {
        getState: () => this.facility?.vance?.getState() ?? null,
        setLod: (tier: 'ultra' | 'medium' | 'low' | 'potato') => {
          this.facility?.vance?.setLodTier(tier);
        },
        setDialogue: (active: boolean, mood: 'neutral' | 'serious' | 'pragmatic' | 'alert' = 'serious') => {
          this.facility?.vance?.setDialogueState(active, mood);
        },
        triggerGesture: (mood: 'neutral' | 'serious' | 'pragmatic' | 'alert' = 'pragmatic') => {
          this.facility?.vance?.triggerDialogueGesture(mood);
        },
        teleportToObservation: (offsetX = 0) => {
          const x = 29.1 + Math.max(-2.0, Math.min(2.0, offsetX));
          const z = -74.35;
          const dx = 29.1 - x;
          const dz = -70.6 - z;
          const yaw = Math.atan2(-dx, -dz);
          this.playerX = x;
          this.playerZ = z;
          this.playerY = this.facility.getSurfaceHeightAt(x, z) + 1.65;
          this.unlockedZones.add('containment');
          this.unlockedZones.add('sublevel_zero');
          this.camera.position.set(x, this.playerY, z);
          this.camera.rotation.set(-0.08, yaw, 0, 'YXZ');
          this.camera.updateMatrixWorld(true);
          this.updateHUD();
        },
      },
      julian: {
        getState: () => this.facility?.julian?.getState() ?? null,
        setLod: (tier: 'ultra' | 'medium' | 'low' | 'potato') => {
          this.facility?.julian?.setLodTier(tier);
        },
        setDialogue: (
          active: boolean,
          mood: 'analytical' | 'composed' | 'concerned' | 'urgent' | 'somber' | 'determined' = 'analytical'
        ) => {
          this.facility?.julian?.setDialogueState(active, mood);
        },
        triggerGesture: (
          mood: 'analytical' | 'composed' | 'concerned' | 'urgent' | 'somber' | 'determined' = 'analytical'
        ) => {
          this.facility?.julian?.triggerDialogueGesture(mood);
        },
        teleportToObservation: (offsetX = 0) => {
          const x = 13.5 + Math.max(-2.0, Math.min(2.0, offsetX));
          const z = -74.35;
          const dx = 13.5 - x;
          const dz = -70.6 - z;
          const yaw = Math.atan2(-dx, -dz);
          this.playerX = x;
          this.playerZ = z;
          this.playerY = this.facility.getSurfaceHeightAt(x, z) + 1.65;
          this.unlockedZones.add('containment');
          this.unlockedZones.add('sublevel_zero');
          this.camera.position.set(x, this.playerY, z);
          this.camera.rotation.set(-0.08, yaw, 0, 'YXZ');
          this.camera.updateMatrixWorld(true);
          this.updateHUD();
        },
      },
      subLevelZero: {
        teleportToArea: (
          area:
            | 'entrance'
            | 'descent_top'
            | 'descent_mid'
            | 'vestibule'
            | 'corridor'
            | 'cellA_north'
            | 'cellB_north'
            | 'operations'
            | 'testing'
            | 'sanctum_view'
        ) => {
          const views: Record<string, [number, number, number, number]> = {
            entrance: [18.2, -45.2, 0, -0.05],
            descent_top: [18.1, -48.2, 0, -0.34],
            descent_mid: [18.1, -58.5, 0, -0.32],
            vestibule: [18.1, -69.5, 0, -0.04],
            corridor: [22.0, -75.7, 0, -0.04],
            cellA_north: [29.1, -74.3, Math.PI, -0.06],
            cellB_north: [13.5, -74.3, Math.PI, -0.06],
            operations: [30.2, -83.2, -Math.PI * 0.35, -0.05],
            testing: [9.0, -82.5, 0, -0.04],
            sanctum_view: [17.8, -98.0, -Math.PI / 2, 0.08],
          };
          const [x, z, yaw, pitch] = views[area] ?? views.corridor;
          this.playerX = x;
          this.playerZ = z;
          this.playerY = this.facility.getSurfaceHeightAt(x, z) + 1.65;
          this.unlockedZones.add('containment');
          this.unlockedZones.add('sublevel_zero');
          this.camera.position.set(x, this.playerY, z);
          this.camera.rotation.set(pitch, yaw, 0, 'YXZ');
          this.camera.updateMatrixWorld(true);
          this.updateHUD();
        },
        unlockEntrance: () => {
          const door = this.facility.doors.find((d) => d.id === 'door_sublevel_entrance');
          if (door && !door.open) {
            door.open = true;
            door.openProgress = 1;
            door.mesh.position.y = 3.4;
            this.openDoors.add(door.id);
            this.unlockedZones.add('containment');
            this.unlockedZones.add('sublevel_zero');
            this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
          }
        },
        verifyConnectivity: () => {
          const check = (x: number, z: number) => this.navGrid.isPointReachableFrom(x, z, 18.2, -45.2, 0.45);
          return {
            surfaceY: this.facility.getSurfaceHeightAt(18.2, -45.2),
            midLandingY: this.facility.getSurfaceHeightAt(18.1, -58.5),
            subLevelFloorY: this.facility.getSurfaceHeightAt(22.0, -76.0),
            testingObsPlatformY: this.facility.getSurfaceHeightAt(-3.6, -91.0),
            descentTopWalkable: check(18.1, -48.2),
            descentMidWalkable: check(18.1, -58.5),
            entranceWalkable: check(18.1, -70.2),
            corridorWalkable: check(22.0, -76.0),
            operationsWalkable: check(30.0, -85.5),
            testingWalkable: check(9.0, -85.0),
            testingObsPlatformWalkable: check(-3.6, -91.0),
            sanctumSealed: !this.navGrid.isPointReachableFrom(30.0, -98.0, 18.2, -45.2, 0.45),
            cellASealed: !this.navGrid.isPointReachableFrom(29.1, -70.2, 18.2, -45.2, 0.45),
            cellBSealed: !this.navGrid.isPointReachableFrom(13.5, -70.2, 18.2, -45.2, 0.45),
          };
        },
      },
      harvesters: {
        getSnapshot: () => this.harvesterMgr?.getSyncSnapshot() ?? null,
        getGenesisReadiness: () =>
          this.harvesterMgr?.getGenesisReadiness() ?? {
            completedCount: 0,
            totalCount: 3,
            allCompleted: false,
            genesisStageReady: false,
            xr9UpgradeQuestsActivated: false as const,
            completedIds: [],
          },
        activate: (id: HarvesterId, playerId = 'local') => {
          const res = this.harvesterMgr.activateHarvester(id, this.round, playerId);
          this.updateHUD();
          return res;
        },
        setActivePlayers: (playerIds: string[]) => {
          this.harvesterMgr.setActivePlayers(playerIds);
          this.updateHUD();
        },
        handlePlayerDisconnect: (playerId: string) => {
          const snap = this.harvesterMgr.handlePlayerDisconnect(playerId);
          this.updateHUD();
          return snap;
        },
        handlePlayerJoin: (playerId: string) => {
          const snap = this.harvesterMgr.handlePlayerJoin(playerId);
          this.updateHUD();
          return snap;
        },
        teleportTo: (id: HarvesterId) => {
          const spec = HARVESTER_SPECS.find((s) => s.id === id) ?? HARVESTER_SPECS[0];
          this.unlockedZones.add(spec.zone);
          this.playerX = spec.teleportPos.x;
          this.playerZ = spec.teleportPos.z;
          this.playerY = this.facility.getSurfaceHeightAt(spec.teleportPos.x, spec.teleportPos.z) + 1.65;
          this.playerVelY = 0;
          const dx = spec.x - this.playerX;
          const dz = spec.z - this.playerZ;
          const yaw = Math.atan2(-dx, -dz);
          this.camera.position.set(this.playerX, this.playerY, this.playerZ);
          this.camera.rotation.set(-0.14, yaw, 0, 'YXZ');
          this.camera.updateMatrixWorld(true);
          this.updateHUD();
          return { x: this.playerX, z: this.playerZ, yaw };
        },
        spawnRoundEnemyNear: (
          id: HarvesterId,
          type: 'standard' | 'agile_subject' | 'armored_unit' | 'ember_hound' = 'standard',
          distanceOffset = 2.4
        ) => {
          const spec = HARVESTER_SPECS.find((s) => s.id === id) ?? HARVESTER_SPECS[0];
          const dirX = Math.sin(spec.facing);
          const dirZ = Math.cos(spec.facing);
          const rawX = spec.x + dirX * distanceOffset;
          const rawZ = spec.z + dirZ * distanceOffset;
          const [rx, rz] = resolveCircleColliders(rawX, rawZ, 0.45, this.facility.colliders, this.openDoors);
          const yaw = Math.atan2(this.playerX - rx, this.playerZ - rz);
          let unit;
          if (type === 'ember_hound') {
            unit = this.zombieMgr.spawnEmberHoundAt(rx, rz, yaw, Math.max(1, this.specialRoundCount));
            unit.spawnSource = this.isSpecialRound ? 'special_round' : 'round';
          } else if (type === 'armored_unit') {
            unit = this.zombieMgr.spawnArmoredUnitAt(rx, rz, yaw, this.round);
            unit.spawnSource = 'round';
          } else if (type === 'agile_subject') {
            unit = this.zombieMgr.spawnAgileSubjectAt(rx, rz, yaw, this.round);
            unit.spawnSource = 'round';
          } else {
            unit = this.zombieMgr.spawnStandardAtPosition(rx, rz, yaw, this.round, this.facility.windows[0]);
            unit.spawnSource = 'round';
          }
          this.updateHUD();
          return {
            id: unit.id,
            type: unit.type,
            spawnSource: unit.spawnSource ?? 'round',
            x: Number(rx.toFixed(2)),
            z: Number(rz.toFixed(2)),
          };
        },
        validateSystem: () => runHarvesterSystemValidation(),
      },
      jianLoca: {
        getOperatorMetadata: () => ({ ...OPERATOR_CHARACTER_METADATA }),
        getDiagnostics: () => this.fpArmsCtrl.getDiagnostics(this.camera),
        setLod: (tier: 'ultra' | 'medium' | 'low' | 'potato') => {
          this.fpArmsCtrl.setLodTier(tier);
        },
        triggerInteractGesture: () => {
          this.interactGestureTimer = this.interactGestureDuration;
        },
        getGripProfile: (id: WeaponId) => getWeaponGripProfile(id),
        getAllGripProfiles: () => ({ ...WEAPON_GRIP_PROFILES }),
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
    this.clearanceAuditVis?.setEnabled(false);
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
    ol.totalRelocations = 0;
    ol.activeUserId = null;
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
    if (ol.rarityRing) ol.rarityRing.visible = false;
    const oc = this.facility.overclockStation;
    oc.state = 'idle';
    oc.timer = 0;
    oc.storedWeapon = null;
    oc.transformedMeshShown = false;
    oc.previewGroup.clear();
    if (oc.forgeRing) oc.forgeRing.visible = false;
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
          : p.kind === 'xr9_bolt'
          ? XR9_CHAIN_RADIUS
          : p.pullRadius;
      const col =
        p.kind === 'cryo_orb'
          ? 0x6beeff
          : p.kind === 'vortex_pulse_orb'
          ? 0x39ff7a
          : p.kind === 'xr9_bolt'
          ? 0x58d8e8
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
          } else if (id === 'tactical_holster') {
            this.trimLoadoutToMaxSlots();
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
        this.trimLoadoutToMaxSlots();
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
        this.relocateOrdnanceLocker(true);
        this.updateHUD();
      },
      resetOrdnanceLocker: () => {
        const loc0 = this.facility.ordnanceLocations[0];
        const ol = this.facility.ordnanceLocker;
        ol.locationIndex = 0;
        ol.usesAtLocation = 0;
        ol.totalRelocations = 0;
        ol.activeUserId = null;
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
        const rolled = weaponId ?? rollOrdnanceWeapon(this.loadout.map((w) => w.id), this.round);
        ol.state = 'rolling';
        ol.activeUserId = 'player_1';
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
      getBlackboxState: () => this.getBlackboxDevSnapshot(),
      startBlackboxDev: () => {
        this.startBlackboxQuest(true);
      },
      jumpBlackboxStageDev: (stage) => {
        this.jumpBlackboxStageDev(stage);
      },
      completeBlackboxDev: () => {
        this.completeBlackboxFinalPlayback(true);
      },
      resetBlackboxDev: () => {
        this.resetBlackbox(false);
      },
      testBlackboxUploadDefenseDev: () => {
        this.jumpBlackboxStageDev(4);
        const tp = this.facility.blackbox.uploadConsole.teleportPos;
        this.playerX = tp.x;
        this.playerZ = tp.z;
        this.playerY = this.facility.getSurfaceHeightAt(tp.x, tp.z) + 1.65;
        this.camera.position.set(this.playerX, this.playerY, this.playerZ);
        this.camera.rotation.y = tp.yaw;
        this.startBlackboxUpload();
      },
      runBlackboxCoopSimDev: (playerCount) => runBlackboxCoopValidation(playerCount),
      getXr9UpgradeQuestState: () => this.xr9QuestMgr.getPlayerSnapshot('local'),
      getXr9UpgradeQuestSync: () => this.xr9QuestMgr.getSyncSnapshot(),
      selectXr9UpgradePathDev: (variant) => {
        if (!this.loadout.some((w) => w.id === XR9_WEAPON_ID)) {
          this.giveWeapon(XR9_WEAPON_ID, false);
        }
        this.xr9QuestMgr.devSelectPath('local', variant);
        this.updateHUD();
      },
      advanceXr9UpgradeQuestDev: () => {
        this.xr9QuestMgr.devAdvanceStep('local');
        this.updateHUD();
      },
      completeXr9UpgradeQuestDev: () => {
        const snap = this.xr9QuestMgr.getPlayerSnapshot('local');
        const variant = snap.selectedPath ?? 'borealis';
        if (!snap.selectedPath) {
          this.xr9QuestMgr.devSelectPath('local', variant);
        }
        while (this.xr9QuestMgr.getPlayerSnapshot('local').step < 5) {
          this.xr9QuestMgr.devAdvanceStep('local');
        }
        const res = this.xr9QuestMgr.completeFinalStabilization('local', true);
        if (res.success && res.weaponId) {
          this.giveWeapon(res.weaponId, false);
          this.sound.playQuestComplete();
        }
        this.updateHUD();
      },
      resetXr9UpgradeQuestDev: () => {
        this.xr9QuestMgr.devResetPlayerQuest('local');
        this.updateHUD();
      },
      completeAssignedHarvesterDev: () => {
        const snap = this.xr9QuestMgr.getPlayerSnapshot('local');
        const hId = snap.assignedHarvesterId ?? 'harvester_research';
        const spec = HARVESTER_SPECS.find((s) => s.id === hId) ?? HARVESTER_SPECS[0];
        this.harvesterMgr.activateHarvester(hId, this.round, 'local');
        const u = this.harvesterMgr.getUnitState(hId);
        const needed = Math.max(0, u.lockedRequiredKills - u.currentKills);
        const baseId = 900000 + Math.floor(Math.random() * 50000);
        for (let i = 0; i < needed; i++) {
          this.harvesterMgr.recordAuthoritativeEnemyDefeat({
            enemyId: baseId + i,
            enemyType: 'standard',
            spawnSource: 'round',
            x: spec.x + 0.8,
            y: 0,
            z: spec.z + 0.8,
            currentRound: this.round,
            isSpecialRound: false,
            killerPlayerId: 'local',
          });
        }
        this.updateHUD();
      },
      teleportToXr9QuestObjectiveDev: () => this.teleportToXr9QuestObjective(),
      teleportToXr9WorkbenchDev: () => this.teleportToXr9Workbench(),
      runXr9UpgradeQuestValidationDev: () => runXr9UpgradeQuestValidation(),
      getProtocolGenesisState: () => this.genesisMgr.getSnapshot(this.getGenesisExternalState()),
      grantGenesisPrerequisitesDev: () => {
        if (!this.powerOn) {
          this.powerOn = true;
          this.facility.setPowerState(true);
          this.sound.playPowerOn();
        }
        if (!this.echoCompleted) this.completeProjectEcho(true);
        if (!this.blackboxState.completed) this.completeBlackboxFinalPlayback(true);
        this.updateHUD();
      },
      jumpProtocolGenesisStageDev: (stage) => {
        this.genesisMgr.devJumpToStage(stage, this.getGenesisExternalState());
        this.updateHUD();
      },
      skipGenesisDialogueDev: () => {
        this.genesisMgr.skipActiveDialogue(this.getGenesisExternalState());
        this.updateHUD();
      },
      resetProtocolGenesisDev: () => {
        this.genesisMgr.reset();
        this.facility?.subLevelZero?.environmentalReactions.resetAll();
        this.renderGenesisDialogue(null);
        this.updateHUD();
      },
      teleportToGenesisTerminalDev: () => {
        this.teleportToGenesisTerminal();
      },
      teleportToGenesisEncounterConsoleDev: () => {
        this.teleportToGenesisEncounterConsole();
      },
      runProtocolGenesisValidationDev: () => runProtocolGenesisValidation(this.settings.graphics.preset),
      getOverloadedStateDev: () => this.overloadedCtrl.getSyncSnapshot(),
      startOverloadedEncounterDev: (playerCount?: number) => {
        this.unlockedZones.add('containment');
        this.unlockedZones.add('sublevel_zero');
        this.playerX = OVERLOADED_ARENA_CENTER.x;
        this.playerZ = -97.5;
        this.playerY = -8.0 + 1.65;
        this.playerVelY = 0;
        this.camera.position.set(this.playerX, this.playerY, this.playerZ);
        this.camera.rotation.set(-0.04, Math.PI, 0, 'YXZ');
        this.camera.updateMatrixWorld(true);
        this.overloadedCtrl.beginTransformation(playerCount);
        this.updateHUD();
      },
      finishOverloadedTransformDev: () => {
        this.overloadedCtrl.finishTransformationNow();
        this.updateHUD();
      },
      forceOverloadedBehaviorDev: (behavior) => {
        this.overloadedCtrl.forceBehavior(behavior);
      },
      defeatOverloadedDev: () => {
        const b = this.bossMgr.getActiveBoss();
        if (b) {
          this.overloadedCtrl.applyBossDamage({ rawDamage: b.maxHealth * 10, category: 'resonance' });
        }
      },
      resetOverloadedDev: () => {
        this.bossMgr.resetEncounter(true);
        this.overloadedCtrl.reset();
        this.openDoors.delete(SANCTUM_DOOR_ID);
        this.navGrid.setColliders(this.facility.colliders, this.openDoors, this.facility.getSurfaceHeightAt);
        this.updateHUD();
      },
      runOverloadedValidationDev: () => runOverloadedBossValidation(this.settings.graphics.preset),
      getAscendantStateDev: () => this.ascendantCtrl.getSyncSnapshot(),
      startAscendantEncounterDev: (playerCount?: number) => {
        this.unlockedZones.add('containment');
        this.unlockedZones.add('sublevel_zero');
        this.openDoors.add(SANCTUM_DOOR_ID);
        this.facility?.subLevelZero?.setSanctumUnlocked(true);
        this.genesisMgr?.markOverloadedDefeated();
        this.playerX = 28.4;
        this.playerZ = -98.0;
        this.playerY = -8.0 + 1.65;
        this.playerVelY = 0;
        const dx = ASCENDANT_SPAWN_POS.x - this.playerX;
        const dz = ASCENDANT_SPAWN_POS.z - this.playerZ;
        const yaw = Math.atan2(-dx, -dz);
        this.camera.position.set(this.playerX, this.playerY, this.playerZ);
        this.camera.rotation.set(-0.04, yaw, 0, 'YXZ');
        this.camera.updateMatrixWorld(true);
        this.ascendantCtrl.beginEncounter({ overloadedDefeated: true, sanctumUnlocked: true }, playerCount);
        this.updateHUD();
      },
      finishAscendantTransformDev: () => {
        this.ascendantCtrl.finishTransformationNow();
        this.updateHUD();
      },
      forceAscendantPhaseDev: (phaseIndex) => {
        this.ascendantCtrl.forcePhase(phaseIndex);
        this.updateHUD();
      },
      destabilizeAscendantShieldDev: () => {
        this.ascendantCtrl.triggerShieldDisruptor();
        this.updateHUD();
      },
      triggerAscendantFinalSequenceDev: () => {
        this.ascendantCtrl.activateFinalVulnerabilitySequence();
        this.updateHUD();
      },
      activateAscendantRelayDev: (relayId) => {
        this.ascendantCtrl.activatePurgeRelay(relayId, 'local');
        this.updateHUD();
      },
      defeatAscendantDev: () => {
        const b = this.bossMgr.getActiveBoss();
        if (b) {
          if (!this.ascendantCtrl.getSyncSnapshot().finalSequenceActive) {
            this.ascendantCtrl.activateFinalVulnerabilitySequence();
          }
          this.ascendantCtrl.applyBossDamage({
            rawDamage: b.maxHealth * 10,
            category: 'resonance',
            weakSpotId: 'thorne_x12_chest_core',
          });
        }
        this.updateHUD();
      },
      resetAscendantDev: () => {
        this.bossMgr.resetEncounter(true);
        this.ascendantCtrl.reset();
        this.updateHUD();
      },
      teleportToObservationSanctumDev: () => {
        this.unlockedZones.add('containment');
        this.unlockedZones.add('sublevel_zero');
        this.openDoors.add(SANCTUM_DOOR_ID);
        this.facility?.subLevelZero?.setSanctumUnlocked(true);
        this.playerX = 28.4;
        this.playerZ = -98.0;
        this.playerY = -8.0 + 1.65;
        this.playerVelY = 0;
        const dx = ASCENDANT_SPAWN_POS.x - this.playerX;
        const dz = ASCENDANT_SPAWN_POS.z - this.playerZ;
        const yaw = Math.atan2(-dx, -dz);
        this.camera.position.set(this.playerX, this.playerY, this.playerZ);
        this.camera.rotation.set(-0.04, yaw, 0, 'YXZ');
        this.camera.updateMatrixWorld(true);
        this.updateHUD();
      },
      runAscendantValidationDev: () => runAscendantValidation(),
      getFinalChoiceStateDev: () => this.finalChoiceCtrl.getSnapshot(),
      prepareFinalChoiceReadyDev: () => {
        this.genesisMgr?.markOverloadedDefeated();
        this.openDoors.add(SANCTUM_DOOR_ID);
        this.facility?.subLevelZero?.setSanctumUnlocked(true);
        this.ascendantCtrl.beginEncounter({ overloadedDefeated: true, sanctumUnlocked: true }, 1);
        this.ascendantCtrl.finishTransformationNow();
        const b = this.bossMgr.getActiveBoss();
        if (b) {
          if (!this.ascendantCtrl.getSyncSnapshot().finalSequenceActive) {
            this.ascendantCtrl.activateFinalVulnerabilitySequence();
          }
          this.ascendantCtrl.applyBossDamage({
            rawDamage: b.maxHealth * 10,
            category: 'resonance',
            weakSpotId: 'thorne_x12_chest_core',
          });
        }
        for (let i = 0; i < 70; i++) {
          this.ascendantCtrl.update(0.05);
        }
        this.syncFinalChoicePrerequisites();
        this.updateHUD();
      },
      openFinalChoiceTerminalDev: (mode = 'solo') => {
        if (!this.finalChoiceCtrl.hasPrerequisitesMet()) {
          this.genesisMgr?.markOverloadedDefeated();
          this.ascendantCtrl.beginEncounter({ overloadedDefeated: true, sanctumUnlocked: true }, 1);
          this.ascendantCtrl.finishTransformationNow();
          const b = this.bossMgr.getActiveBoss();
          if (b) {
            if (!this.ascendantCtrl.getSyncSnapshot().finalSequenceActive) {
              this.ascendantCtrl.activateFinalVulnerabilitySequence();
            }
            this.ascendantCtrl.applyBossDamage({
              rawDamage: b.maxHealth * 10,
              category: 'resonance',
              weakSpotId: 'thorne_x12_chest_core',
            });
          }
          for (let i = 0; i < 70; i++) {
            this.ascendantCtrl.update(0.05);
          }
          this.syncFinalChoicePrerequisites();
        }
        if (mode === 'coop') {
          this.openFinalChoiceTerminal({
            mode: 'coop',
            playerIds: ['local', 'sim_p2', 'sim_p3', 'sim_p4'],
            hostPlayerId: 'local',
          });
        } else {
          this.openFinalChoiceTerminal({ mode: 'solo', playerIds: ['local'], hostPlayerId: 'local' });
        }
      },
      triggerFinalChoiceOutcomeDev: (outcome) => {
        if (this.finalChoiceCtrl.isOutcomeCommitted()) {
          this.finalChoiceCtrl.resetForNewMatch();
        }
        this.syncFinalChoicePrerequisites();
        if (!this.finalChoiceCtrl.hasPrerequisitesMet()) {
          this.genesisMgr?.markOverloadedDefeated();
          this.genesisMgr?.markAscendantDefeated();
          this.finalChoiceCtrl.syncPrerequisites({
            overloadedDefeated: true,
            ascendantDefeated: true,
            pylonStabilized: true,
            mainEasterEggCompletionReady: true,
          });
        }
        this.openFinalChoiceTerminal({ mode: 'solo', playerIds: ['local'], hostPlayerId: 'local' });
        this.finalChoiceCtrl.selectSoloOption(outcome);
        this.finalChoiceCtrl.confirmSoloSelection(this.round);
        this.syncFinalChoiceDom();
      },
      finishFinalChoiceCinematicDev: () => {
        this.finalChoiceCtrl.finishCinematicNow();
        this.updateHUD();
      },
      resetFinalChoiceDev: () => {
        this.finalChoiceCtrl.resetForNewMatch();
        this.elFinalChoiceOverlay?.classList.remove('visible');
        this.elFinalCineOverlay?.classList.remove('visible');
        this.facility?.julian?.relocateToPosition(
          JULIAN_CELL_B_HOME_POS.x,
          JULIAN_CELL_B_HOME_POS.y,
          JULIAN_CELL_B_HOME_POS.z,
          JULIAN_CELL_B_HOME_POS.yaw
        );
        this.syncFinalChoicePrerequisites();
        this.updateHUD();
      },
      runFinalChoiceValidationDev: () => runFinalChoiceValidation(),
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
              : p.kind === 'xr9_bolt'
              ? `Xr9Bolt(${p.pos.x.toFixed(1)},${p.pos.z.toFixed(1)} dmg=${p.damage})`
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
      runEnvironmentClearanceAudit: () => {
        this.lastClearanceReport = runEnvironmentClearanceAudit(this.facility, this.scene);
        if (this.clearanceAuditVis?.enabled) {
          this.clearanceAuditVis.rebuild(this.lastClearanceReport);
        }
        return this.lastClearanceReport;
      },
      getClearanceAuditOverlayEnabled: () => Boolean(this.clearanceAuditVis?.enabled),
      setClearanceAuditOverlayEnabled: (enabled: boolean) => {
        if (!this.clearanceAuditVis) return;
        if (enabled && !this.lastClearanceReport) {
          this.lastClearanceReport = runEnvironmentClearanceAudit(this.facility, this.scene);
        }
        this.clearanceAuditVis.setEnabled(enabled, this.lastClearanceReport);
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
      playCinematicDev: (id) => this.startInEngineCinematic(id, true),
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
    this.mobileCtrl?.dispose();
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
