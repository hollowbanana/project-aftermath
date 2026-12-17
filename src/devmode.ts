import {
  BuildableId,
  DiagnosticEntry,
  GameplayIntegrityReport,
  GraphicsPresetId,
  GraphicsSettings,
  HardwareDetectionResult,
  LastShotTelemetry,
  MeleeWeaponId,
  OpticDiagnosticsSnapshot,
  PowerUpType,
  ProjectEchoClueId,
  ProjectEchoRuntimeState,
  PrototypeTuningConfig,
  SpecialGrenadeId,
  StimId,
  WeaponId,
  ZoneId,
} from './types';
import { ALL_WEAPON_IDS, MELEE_WEAPON_DEFS, WEAPON_DEFS } from './weapons';
import { isPrototypeWeapon, QuestRuntimeState } from './prototypes';
import { ALL_POWERUP_TYPES, POWERUP_META } from './powerups';
import { formatBindingCode } from './settings';
import { CORE_PRESET_ORDER, CoreGraphicsPresetId, GRAPHICS_PRESET_PROFILES } from './graphics';
import {
  createDefaultManualChecklist,
  ManualChecklistItem,
  MapDebugVisFlags,
  MapValidationReport,
} from './mapDebug';
import { ClearanceAuditReport } from './clearanceAudit';
import {
  BalanceConfigPatch,
  BalanceEnemyKey,
  EnemyBalanceConfig,
  EnemyMultiplierConfig,
  RoundPlanSummary,
} from './balance';
import {
  ExposureConfig,
  LIGHTING_TRANSITION_TEST_POINTS,
  LightingDebugVisFlags,
  LightingTelemetry,
} from './lighting';
import {
  CustomDevPreset,
  deleteCustomPreset,
  DEV_SCENARIO_PRESETS,
  loadCustomPresets,
  PRESET_CATEGORIES,
  PresetCategoryId,
  PresetHistoryEntry,
  saveCustomPreset,
} from './devPresets';
import type { CinematicSequenceId } from './cinematicSystem';

export type DevTabId = 'weapons' | 'zombies' | 'balancing' | 'rounds' | 'player' | 'map' | 'mapdebug' | 'quests' | 'graphics' | 'diagnostics' | 'presets' | string;

export type DevWeaponFilter =
  | 'all'
  | 'pistol'
  | 'smg'
  | 'ar'
  | 'shotgun'
  | 'sniper'
  | 'lmg'
  | 'prototype'
  | 'overclocked';

export type DevEnemyType = 'standard' | 'sprinter' | 'crawler' | 'ember_hound' | 'armored_unit' | 'agile_subject';

export type DevSpawnLocation =
  | 'front'
  | 'window'
  | 'lab'
  | 'barracks'
  | 'power'
  | 'research'
  | 'testing'
  | 'loading'
  | 'ops'
  | 'archives'
  | 'containment'
  | 'tunnels'
  | 'reactor'
  | 'exterior'
  | 'security_annex'
  | 'warehouse'
  | 'aux_research'
  | 'service_tunnel'
  | 'hound_spawn';

export interface DevCustomTab {
  id: string;
  label: string;
  render: (container: HTMLElement, bridge: DevBridge) => void;
}

export interface DevDiagnosticsSnapshot {
  fps: number;
  frameMs: number;
  drawCalls: number;
  geometries: number;
  weaponName: string;
  weaponId: string;
  overclocked: boolean;
  mag: number;
  magSize: number;
  reserve: number;
  reserveMax: number;
  unlimitedAmmo: boolean;
  invulnerable: boolean;
  round: number;
  isSpecialRound: boolean;
  roundQueue: number;
  roundPaused: boolean;
  zombiesAlive: number;
  zombiesChase: number;
  zombiesAttack: number;
  zombiesWander: number;
  zombiesFrozen: number;
  zombiesStuck: number;
  nearestZombieSummary: string;
  aiPaused: boolean;
  zone: ZoneId;
  unlockedZones: ZoneId[];
  openDoorsCount: number;
  totalDoorsCount: number;
  powerOn: boolean;
  activeStims: StimId[];
  powerUpTimers: { insta_kill: number; double_points: number; fire_sale: number };
  projectilesSummary: string[];
  lastShot: LastShotTelemetry | null;
  playerPos: { x: number; y: number; z: number };
  optics: OpticDiagnosticsSnapshot;
}

export interface DevDebugVisFlags {
  hitboxes: boolean;
  projectiles: boolean;
  spawns: boolean;
  navBounds: boolean;
  perfHud: boolean;
}

export interface DevBridge {
  // Lifecycle & Isolation
  isDevModeActive(): boolean;
  isDevPanelOpen(): boolean;
  closeDevPanel(): void;
  exitDevModeToNormal(): void;
  resetTestSession(): void;
  getDevShortcutCode(): string;
  setDevShortcutCode(code: string): void;

  // Weapons
  getEquippedWeapon(): { id: WeaponId; overclocked: boolean; mag: number; reserve: number; magSize: number; reserveMax: number } | null;
  equipWeapon(id: WeaponId, overclocked: boolean): void;
  toggleEquippedOverclock(): void;
  setEquippedAmmo(mag: number, reserve: number): void;
  isUnlimitedAmmo(): boolean;
  setUnlimitedAmmo(enabled: boolean): void;
  instantReload(): void;
  removeEquippedWeapon(): void;
  getPrototypeTuning(): PrototypeTuningConfig;
  setPrototypeTuning(partial: Partial<PrototypeTuningConfig>): void;

  // Zombies
  spawnDevEnemies(type: DevEnemyType, count: number, location: DevSpawnLocation, customHp?: number, customArmor?: number): number;
  breakAllEnemyArmor(): number;
  getSpecialEnemySummary(): { armoredUnits: number; intactArmor: number; brokenArmor: number; agileSubjects: number };
  isAiPaused(): boolean;
  setAiPaused(paused: boolean): void;
  clearAllEnemies(): void;
  getAliveEnemyCount(): number;

  // Rounds
  getRoundState(): { round: number; isSpecial: boolean; queue: number; paused: boolean };
  startRound(round: number): void;
  endCurrentRound(): void;
  startEmberHoundRound(): void;
  setWaveEnemyCount(count: number): void;
  setRoundPaused(paused: boolean): void;
  resetCurrentRound(): void;

  // Player
  getPlayerState(): {
    points: number;
    health: number;
    maxHealth: number;
    stims: StimId[];
    invulnerable: boolean;
    grenades: number;
    specialGrenades: number;
    specialGrenadeType: SpecialGrenadeId | null;
    meleeWeapon: MeleeWeaponId;
    defibCharges: number;
    defibPurchases: number;
    defibMachineRemoved: boolean;
    downed: boolean;
    lastStandExplosive: boolean;
    startingPistolOverclocked: boolean;
  };
  setPoints(points: number): void;
  addPoints(delta: number): void;
  toggleStim(id: StimId): void;
  grantAllStims(): void;
  removeAllStims(): void;
  setGrenades(count: number): void;
  grantSpecialGrenades(type: SpecialGrenadeId, count: number): void;
  equipMelee(id: MeleeWeaponId): void;
  refillAllAmmo(): void;
  restorePlayerHealth(): void;
  downPlayer(): void;
  grantDefibCharge(): void;
  setDefibCharges(count: number): void;
  triggerLastStand(explosive: boolean): void;
  completeReviveNow(): void;
  testFinalDownZeroCharges(): void;
  resetDefibLimit(): void;
  setInvulnerable(enabled: boolean): void;
  resetPlayerState(): void;

  // Map, Traps, Buildables & Quests
  isPowerOn(): boolean;
  setPower(on: boolean): void;
  getDoors(): Array<{ id: string; label: string; open: boolean; requiresPower: boolean }>;
  unlockDoor(id: string): void;
  unlockAllDoors(): void;
  relocateOrdnanceLocker(): void;
  resetOrdnanceLocker(): void;
  forceRollOrdnanceLocker(weaponId?: WeaponId): void;
  spawnPowerUp(type: PowerUpType): void;
  pulseAllBioStims(): void;
  instantOverclockHeld(): void;
  resetOverclockStation(): void;
  teleportToLocation(locId: string): void;
  teleportToCoords(x: number, z: number, yaw?: number): void;
  resetMapState(): void;
  // Traps, Buildables & Quests
  getTraps(): Array<{
    id: string;
    kind: string;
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
  toggleTrap(trapId: string): void;
  resetAllTraps(): void;
  spawnZombieAtTrap(trapId: string): void;
  getBuildables(): Array<{ id: BuildableId; name: string; collected: number; required: number; crafted: boolean }>;
  getBuildableRuntimeState(): { shieldHp: number; shieldMaxHp: number; activeDeployable: BuildableId | null; deployableCharges: number; deployedCount: number };
  collectBuildablePartsOnly(id: BuildableId): void;
  completeBuildable(id: BuildableId): void;
  deployBuildableDev(): boolean;
  resetAllBuildables(): void;
  getQuests(): QuestRuntimeState[];
  advanceQuestStage(questId: string): void;
  completeQuestStage(questId: string, stageId: string): void;
  triggerQuestEncounter(questId: string): void;
  completeQuest(questId: string): void;
  resetQuest(questId: string): void;
  getProjectEchoState(): ProjectEchoRuntimeState;
  startProjectEcho(): void;
  completeProjectEchoClue(clueId: ProjectEchoClueId): void;
  resetProjectEcho(): void;
  completeProjectEcho(): void;
  // PROJECT ECHO: BLACKBOX (Medium Easter Egg — Dev Testing)
  getBlackboxState(): import('./blackboxQuest').BlackboxDevSnapshot;
  startBlackboxDev(): void;
  jumpBlackboxStageDev(stage: number): void;
  completeBlackboxDev(): void;
  resetBlackboxDev(): void;
  testBlackboxUploadDefenseDev(): void;
  runBlackboxCoopSimDev(playerCount: number): import('./blackboxQuest').BlackboxValidationReport;
  // XR-9 FOUR-PATH UPGRADE QUESTS (Phase 6.7.5 — Dev Testing)
  getXr9UpgradeQuestState(): import('./xr9UpgradeQuests').Xr9PlayerQuestSnapshot;
  getXr9UpgradeQuestSync(): import('./xr9UpgradeQuests').Xr9QuestSyncSnapshot;
  selectXr9UpgradePathDev(variant: import('./xr9Resonance').Xr9UpgradeVariant): void;
  advanceXr9UpgradeQuestDev(): void;
  completeXr9UpgradeQuestDev(): void;
  resetXr9UpgradeQuestDev(): void;
  completeAssignedHarvesterDev(): void;
  teleportToXr9QuestObjectiveDev(): void;
  teleportToXr9WorkbenchDev(): void;
  runXr9UpgradeQuestValidationDev(): import('./xr9UpgradeQuests').Xr9UpgradeQuestValidationReport;
  // PROTOCOL: GENESIS (Main Easter Egg Progression — Phase 6.7.6 Dev Testing)
  getProtocolGenesisState(): import('./protocolGenesis').GenesisRuntimeSnapshot;
  grantGenesisPrerequisitesDev(): void;
  jumpProtocolGenesisStageDev(stage: import('./protocolGenesis').GenesisStage): void;
  skipGenesisDialogueDev(): void;
  resetProtocolGenesisDev(): void;
  teleportToGenesisTerminalDev(): void;
  teleportToGenesisEncounterConsoleDev(): void;
  runProtocolGenesisValidationDev(): import('./protocolGenesis').GenesisValidationReport;
  getOverloadedStateDev(): import('./vanceOverloaded').OverloadedSyncSnapshot;
  startOverloadedEncounterDev(playerCount?: number): void;
  finishOverloadedTransformDev(): void;
  forceOverloadedBehaviorDev(behavior: 'containment_surge' | 'overloaded_charge' | 'containment_instability'): void;
  defeatOverloadedDev(): void;
  resetOverloadedDev(): void;
  runOverloadedValidationDev(): import('./vanceOverloaded').OverloadedValidationReport;
  // PHASE 6.7.8: DR. ARIS THORNE — ASCENDANT (Dev Testing)
  getAscendantStateDev(): import('./thorneAscendant').AscendantSyncSnapshot;
  startAscendantEncounterDev(playerCount?: number): void;
  finishAscendantTransformDev(): void;
  forceAscendantPhaseDev(phaseIndex: 0 | 1 | 2): void;
  destabilizeAscendantShieldDev(): void;
  triggerAscendantFinalSequenceDev(): void;
  activateAscendantRelayDev(relayId: 'nw' | 'se'): void;
  defeatAscendantDev(): void;
  resetAscendantDev(): void;
  teleportToObservationSanctumDev(): void;
  runAscendantValidationDev(): import('./thorneAscendant').AscendantValidationReport;
  // PHASE 6.7.9: THE FINAL CHOICE (Dev Diagnostics & Testing)
  getFinalChoiceStateDev(): import('./finalChoice').FinalChoiceSnapshot;
  prepareFinalChoiceReadyDev(): void;
  openFinalChoiceTerminalDev(mode?: 'solo' | 'coop'): void;
  triggerFinalChoiceOutcomeDev(outcome: import('./finalChoice').FinalChoiceOutcome): void;
  finishFinalChoiceCinematicDev(): void;
  resetFinalChoiceDev(): void;
  runFinalChoiceValidationDev(): import('./finalChoice').FinalChoiceValidationReport;

  // Developer Movement Modes (Flight & Noclip — Dev Mode Only)
  getDevMovementState(): { flightMode: boolean; noclipMode: boolean; flightSpeed: number; noclipSpeed: number };
  setFlightMode(enabled: boolean): void;
  setNoclipMode(enabled: boolean): void;
  setFlightSpeed(speed: number): void;
  setNoclipSpeed(speed: number): void;
  snapToSafeGround(): void;

  // Diagnostics & Debug Vis
  getDiagnosticsSnapshot(): DevDiagnosticsSnapshot;
  getOpticDiagnostics(): OpticDiagnosticsSnapshot;
  setAdsLock(locked: boolean): void;
  getDebugVisFlags(): DevDebugVisFlags;
  setDebugVisFlag(key: keyof DevDebugVisFlags, value: boolean): void;

  // Map Debugging, Interactable Inspection & Automated Validation
  runMapValidation(): MapValidationReport;
  getMapDebugVisFlags(): MapDebugVisFlags;
  setMapDebugVisFlag(key: keyof MapDebugVisFlags, value: boolean): void;
  runEnvironmentClearanceAudit(): ClearanceAuditReport;
  getClearanceAuditOverlayEnabled(): boolean;
  setClearanceAuditOverlayEnabled(enabled: boolean): void;
  getPlayerFloorAlignment(): { x: number; y: number; z: number; floorY: number; zone: ZoneId };
  inspectNearbyInteractables(): Array<{
    id: string;
    label: string;
    kind: string;
    zone: ZoneId;
    distance: number;
    range: number;
    inRange: boolean;
    hasLineOfSight: boolean;
    registered: boolean;
    canTrigger: boolean;
    status: string;
    selected: boolean;
    x: number;
    z: number;
  }>;

  // Graphics & Performance Testing (Dev Mode)
  getGraphicsSettings(): GraphicsSettings;
  setGraphicsPreset(preset: CoreGraphicsPresetId): void;
  updateGraphicsSettings(partial: Partial<GraphicsSettings>): void;
  autoDetectGraphics(): HardwareDetectionResult;
  triggerParticleStressTest(): void;
  verifyGameplayIntegrity(): GameplayIntegrityReport;
  getGraphicsMetrics(): {
    fps: number;
    frameMs: number;
    drawCalls: number;
    triangles: number;
    activeLights: number;
    totalLights: number;
    activeParticles: number;
    pixelRatio: number;
    postFxActive: boolean;
  };

  // Phase 4.1 Global Lighting & Environmental Transitions (Dev Mode)
  getLightingTelemetry(): LightingTelemetry | null;
  getExposureConfig(): ExposureConfig | null;
  setExposureConfig(partial: Partial<ExposureConfig>): ExposureConfig | null;
  resetExposureDefaults(): ExposureConfig | null;
  getLightingVisFlags(): LightingDebugVisFlags;
  setLightingVisFlag(key: keyof LightingDebugVisFlags, enabled: boolean): void;
  teleportToLightingTransition(transitionId: string): void;

  // Boss Encounter Framework (Developer-Only Test Controls)
  getBossState(): {
    status: string;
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
    elapsedTime: number;
    aiPaused: boolean;
  };
  startBossTestEncounter(trainingDummy: boolean, maxHealth?: number): boolean;
  endBossEncounter(reason?: 'aborted' | 'defeat'): void;
  resetBossEncounter(): void;
  setBossHealth(hp: number): boolean;
  setBossDamageResistance(resistance: number): boolean;
  setBossPhase(phaseIndex: number): boolean;
  triggerBossAttack(attackId: string): boolean;
  resetBossCooldowns(): void;
  applyBossTestDamage(amount: number, weakSpotId?: string): { hit: boolean; appliedDamage: number; weakSpotHit: boolean; killed: boolean };
  defeatBossNow(): boolean;
  setBossAiPaused(paused: boolean): void;
  setBossWeakSpotHighlight(enabled: boolean): void;

  // Enemy Balancing & Round Simulation (Developer Mode)
  getBalanceConfig(): EnemyBalanceConfig;
  setBalanceConfig(partial: BalanceConfigPatch, applyToActive?: boolean): EnemyBalanceConfig;
  resetBalanceConfig(): EnemyBalanceConfig;
  getRoundPlanSummary(round: number, isSpecial?: boolean): RoundPlanSummary;
  simulateRound(round: number, forceSpecial?: boolean): RoundPlanSummary;
  runAiNavigationCheck(): {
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

  // Presets & Isolated Cinematic Replay
  runPreset(presetId: string, selectedWeaponId: WeaponId, hordeCount: number): void;
  playCinematicDev?: (id: CinematicSequenceId) => boolean;
}

const ALL_STIM_LIST: Array<{ id: StimId; name: string; desc: string; color: string }> = [
  { id: 'vitality', name: 'Vitality Serum', desc: '250 Max HP', color: '#e63946' },
  { id: 'reload_stim', name: 'Kinetic Loader', desc: '2x Reload Speed', color: '#45d178' },
  { id: 'rapid_fire', name: 'Rapid-Fire Surge', desc: '+33% RoF, +25% DMG', color: '#f4a236' },
  { id: 'emergency_defib', name: 'Emergency Defib', desc: 'Solo Self-Revive', color: '#38d6f0' },
  { id: 'adrenaline_surge', name: 'Adrenaline Surge', desc: '+22% Move/Sprint', color: '#f2e249' },
  { id: 'tactical_holster', name: 'Tactical Holster', desc: '3rd Weapon Slot', color: '#2dd4bf' },
  { id: 'precision_optics', name: 'Precision Optics', desc: '+35% HS, Tighter Spread', color: '#b85cff' },
  { id: 'blast_shield', name: 'Blast Shield', desc: 'Explosive Immunity + Dive Shockwave', color: '#ff6b2b' },
];

const TELEPORT_LOCATIONS: Array<{ id: string; label: string }> = [
  { id: 'lab', label: 'Starting Lab' },
  { id: 'barracks', label: 'Military Barracks' },
  { id: 'power', label: 'Power Station' },
  { id: 'power_switch', label: 'Main Power Switch' },
  { id: 'research', label: 'Research Wing' },
  { id: 'testing', label: 'Testing Chamber' },
  { id: 'loading', label: 'Loading Bay' },
  { id: 'ops', label: 'Military Ops' },
  { id: 'archives', label: 'Research Archives' },
  { id: 'containment', label: 'Containment Wing' },
  { id: 'tunnels', label: 'Maint. Tunnels' },
  { id: 'reactor', label: 'Reactor Complex' },
  { id: 'exterior', label: 'Exterior Grounds' },
  { id: 'security_annex', label: 'Security Annex' },
  { id: 'warehouse', label: 'Industrial Warehouse' },
  { id: 'aux_research', label: 'Aux Research Bldg' },
  { id: 'service_tunnel', label: 'Service Tunnel' },
  { id: 'overclock', label: 'Overclock Station' },
  { id: 'locker', label: 'Ordnance Locker' },
];

export class DevModeController {
  private bridge: DevBridge;
  private rootEl: HTMLElement;
  private bodyEl: HTMLElement;
  private tabsEl: HTMLElement;
  private shortcutBtnEl: HTMLButtonElement;
  private confirmBarEl: HTMLElement;
  private customTabs: DevCustomTab[] = [];

  private activeTab: DevTabId = 'weapons';
  private weaponSearch = '';
  private weaponFilter: DevWeaponFilter = 'all';
  private selectedWeaponId: WeaponId = 'cryo_vortex';
  private rebindingShortcut = false;

  // Persistent Zombie test form state
  private zombieType: DevEnemyType = 'standard';
  private zombieCount = 5;
  private zombieLocation: DevSpawnLocation = 'front';
  private zombieCustomHp = '';
  private zombieCustomArmor = '';
  private lastSpawnConfig: { type: DevEnemyType; count: number; location: DevSpawnLocation; customHp?: number; customArmor?: number } | null = null;

  // Phase 6.7.15 Addendum: Test Preset & Scenario Library state (strictly isolated)
  private presetHordeCount = 15;
  private presetStartRound = 10;
  private presetCategory: PresetCategoryId = 'all';
  private presetSearch = '';
  private activePresetName: string | null = null;
  private activePresetSummary = '';
  private presetHistory: PresetHistoryEntry[] = [];
  private customPresets: CustomDevPreset[] = loadCustomPresets();

  // Rolling Diagnostics Log
  private logs: DiagnosticEntry[] = [];
  private readonly maxLogs = 80;
  private liveRefreshTimer = 0;

  // Map Debugging & Validation state
  private lastMapReport: MapValidationReport | null = null;
  private lastClearanceReport: ClearanceAuditReport | null = null;
  private manualChecklist: ManualChecklistItem[] = createDefaultManualChecklist();

  constructor(bridge: DevBridge) {
    this.bridge = bridge;
    this.rootEl = document.getElementById('dev-panel')!;
    this.bodyEl = document.getElementById('dev-panel-body')!;
    this.tabsEl = document.getElementById('dev-panel-tabs')!;
    this.shortcutBtnEl = document.getElementById('dev-btn-shortcut') as HTMLButtonElement;
    this.confirmBarEl = document.getElementById('dev-reset-confirm')!;

    this.bindHeaderEvents();
    this.captureGlobalErrors();
    this.renderTabs();
  }

  /**
   * Expandability hook: future game systems (traps, buildables, bosses, new maps)
   * can register their own testing tab without editing core Developer Mode UI.
   */
  public registerCustomTab(tab: DevCustomTab): void {
    const idx = this.customTabs.findIndex((t) => t.id === tab.id);
    if (idx >= 0) this.customTabs[idx] = tab;
    else this.customTabs.push(tab);
    this.renderTabs();
  }

  public isRebindingShortcut(): boolean {
    return this.rebindingShortcut;
  }

  public handleShortcutRebindKey(code: string): boolean {
    if (!this.rebindingShortcut) return false;
    this.rebindingShortcut = false;
    if (code !== 'Escape') {
      this.bridge.setDevShortcutCode(code);
      this.log('info', 'DEV', `Developer Panel shortcut bound to ${formatBindingCode(code)}`);
    }
    this.updateShortcutButton();
    return true;
  }

  public log(level: DiagnosticEntry['level'], source: string, message: string): void {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    this.logs.unshift({ time, level, source, message });
    if (this.logs.length > this.maxLogs) {
      this.logs.length = this.maxLogs;
    }
    if (this.bridge.isDevPanelOpen() && this.activeTab === 'diagnostics') {
      this.refreshLiveDiagnostics();
    }
  }

  public clearLogs(): void {
    this.logs = [];
    if (this.bridge.isDevPanelOpen() && this.activeTab === 'diagnostics') {
      this.refreshLiveDiagnostics();
    }
  }

  public onPanelOpened(): void {
    this.rebindingShortcut = false;
    this.confirmBarEl.classList.remove('visible');
    this.updateShortcutButton();
    this.renderTabs();
    this.renderActiveTab();
  }

  public tick(dt: number): void {
    if (!this.bridge.isDevPanelOpen()) return;
    this.liveRefreshTimer += dt;
    if (this.liveRefreshTimer >= 0.25) {
      this.liveRefreshTimer = 0;
      if (this.activeTab === 'diagnostics') {
        this.refreshLiveDiagnostics();
      } else if (this.activeTab === 'graphics') {
        this.refreshLiveGraphicsMetrics();
      } else if (this.activeTab === 'weapons') {
        this.refreshWeaponQuickSummary();
      } else if (this.activeTab === 'boss') {
        this.refreshLiveBossTelemetry();
      }
    }
  }

  private captureGlobalErrors(): void {
    window.addEventListener('error', (ev) => {
      this.log('error', 'RUNTIME', ev.message || 'Uncaught runtime error');
    });
    window.addEventListener('unhandledrejection', (ev) => {
      this.log('error', 'PROMISE', String(ev.reason || 'Unhandled promise rejection'));
    });
  }

  private bindHeaderEvents(): void {
    document.getElementById('dev-btn-close')?.addEventListener('click', () => {
      this.bridge.closeDevPanel();
    });
    document.getElementById('dev-btn-exit-normal')?.addEventListener('click', () => {
      this.confirmBarEl.classList.remove('visible');
      this.bridge.exitDevModeToNormal();
    });
    document.getElementById('dev-btn-reset-req')?.addEventListener('click', () => {
      this.confirmBarEl.classList.add('visible');
    });
    document.getElementById('dev-btn-reset-cancel')?.addEventListener('click', () => {
      this.confirmBarEl.classList.remove('visible');
    });
    document.getElementById('dev-btn-reset-confirm')?.addEventListener('click', () => {
      this.confirmBarEl.classList.remove('visible');
      this.bridge.resetTestSession();
      this.log('info', 'SANDBOX', 'Test session reset to clean initial state.');
      this.renderActiveTab();
    });
    this.shortcutBtnEl?.addEventListener('click', () => {
      this.rebindingShortcut = !this.rebindingShortcut;
      this.updateShortcutButton();
    });
  }

  private updateShortcutButton(): void {
    if (!this.shortcutBtnEl) return;
    if (this.rebindingShortcut) {
      this.shortcutBtnEl.textContent = 'PRESS KEY...';
      this.shortcutBtnEl.classList.add('active');
    } else {
      this.shortcutBtnEl.textContent = `KEY: ${formatBindingCode(this.bridge.getDevShortcutCode())}`;
      this.shortcutBtnEl.classList.remove('active');
    }
  }

  private renderTabs(): void {
    const coreTabs: Array<{ id: DevTabId; label: string }> = [
      { id: 'weapons', label: 'WEAPONS' },
      { id: 'zombies', label: 'ZOMBIES' },
      { id: 'balancing', label: 'BALANCING' },
      { id: 'boss', label: 'BOSS FRAMEWORK' },
      { id: 'rounds', label: 'ROUNDS' },
      { id: 'player', label: 'PLAYER' },
      { id: 'map', label: 'MAP & TRAPS' },
      { id: 'mapdebug', label: 'MAP DEBUG' },
      { id: 'quests', label: 'QUESTS' },
      { id: 'graphics', label: 'GRAPHICS' },
      { id: 'diagnostics', label: 'DIAGNOSTICS' },
      { id: 'presets', label: 'PRESETS' },
    ];
    const allTabs = [...coreTabs, ...this.customTabs.map((t) => ({ id: t.id, label: t.label }))];
    this.tabsEl.innerHTML = '';
    for (const tab of allTabs) {
      const btn = document.createElement('button');
      btn.className = 'dev-tab' + (this.activeTab === tab.id ? ' active' : '');
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        this.activeTab = tab.id;
        this.renderTabs();
        this.renderActiveTab();
      });
      this.tabsEl.appendChild(btn);
    }
  }

  public renderActiveTab(): void {
    this.bodyEl.innerHTML = '';
    switch (this.activeTab) {
      case 'weapons':
        this.renderWeaponsTab();
        break;
      case 'zombies':
        this.renderZombiesTab();
        break;
      case 'balancing':
        this.renderBalancingTab();
        break;
      case 'boss':
        this.renderBossTab();
        break;
      case 'rounds':
        this.renderRoundsTab();
        break;
      case 'player':
        this.renderPlayerTab();
        break;
      case 'map':
        this.renderMapTab();
        break;
      case 'mapdebug':
        this.renderMapDebugTab();
        break;
      case 'quests':
        this.renderQuestsTab();
        break;
      case 'graphics':
        this.renderGraphicsTab();
        break;
      case 'diagnostics':
        this.renderDiagnosticsTab();
        break;
      case 'presets':
        this.renderPresetsTab();
        break;
      default: {
        const custom = this.customTabs.find((t) => t.id === this.activeTab);
        if (custom) custom.render(this.bodyEl, this.bridge);
        break;
      }
    }
  }

  // =========================================================================
  // TAB 1: WEAPONS
  // =========================================================================
  private matchesWeaponCategory(id: WeaponId, filter: DevWeaponFilter): boolean {
    if (filter === 'all' || filter === 'overclocked') return true;
    const def = WEAPON_DEFS[id];
    if (filter === 'prototype') return isPrototypeWeapon(id);
    return def.category === filter;
  }

  private refreshWeaponQuickSummary(): void {
    const el = document.getElementById('dev-equipped-summary');
    if (!el) return;
    const eq = this.bridge.getEquippedWeapon();
    if (!eq) {
      el.textContent = 'EQUIPPED: UNARMED';
      return;
    }
    const def = WEAPON_DEFS[eq.id];
    const name = eq.overclocked ? def.overclock.name : def.name;
    el.textContent = `EQUIPPED: ${name} (${eq.overclocked ? 'OVERCLOCKED' : 'STANDARD'}) • AMMO ${eq.mag}/${eq.reserve}`;
  }

  private renderWeaponsTab(): void {
    const eq = this.bridge.getEquippedWeapon();
    const unlim = this.bridge.isUnlimitedAmmo();
    const tuning = this.bridge.getPrototypeTuning();

    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    // Currently Equipped Weapon Controls
    const eqBox = document.createElement('div');
    eqBox.className = 'dev-card';
    eqBox.innerHTML = `
      <div class="dev-card-title" id="dev-equipped-summary">EQUIPPED: ${
        eq ? `${eq.overclocked ? WEAPON_DEFS[eq.id].overclock.name : WEAPON_DEFS[eq.id].name} • AMMO ${eq.mag}/${eq.reserve}` : 'UNARMED'
      }</div>
      <div class="dev-row-wrap">
        <button class="dev-btn accent" id="dw-toggle-oc">TOGGLE NORMAL / OVERCLOCKED</button>
        <button class="dev-btn" id="dw-instant-reload">INSTANT RELOAD</button>
        <button class="dev-btn ${unlim ? 'on' : ''}" id="dw-unlim-ammo">UNLIMITED AMMO: ${unlim ? 'ON' : 'OFF'}</button>
        <button class="dev-btn danger" id="dw-remove-eq">REMOVE EQUIPPED</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:8px;">
        <label class="dev-inline-field">MAG <input type="number" id="dw-mag-in" min="0" max="999" value="${eq ? eq.mag : 0}"></label>
        <label class="dev-inline-field">RESERVE <input type="number" id="dw-res-in" min="0" max="9999" value="${eq ? eq.reserve : 0}"></label>
        <button class="dev-btn" id="dw-apply-ammo">SET AMMO</button>
      </div>
    `;
    wrap.appendChild(eqBox);

    // Search + Category Filter Bar
    const filterBox = document.createElement('div');
    filterBox.className = 'dev-card';
    const categories: Array<{ id: DevWeaponFilter; label: string }> = [
      { id: 'all', label: 'All' },
      { id: 'pistol', label: 'Pistols' },
      { id: 'smg', label: 'SMGs' },
      { id: 'ar', label: 'Assault Rifles' },
      { id: 'shotgun', label: 'Shotguns' },
      { id: 'sniper', label: 'Snipers' },
      { id: 'lmg', label: 'LMGs' },
      { id: 'prototype', label: 'Experimental Prototypes' },
      { id: 'overclocked', label: 'Overclocked Weapons' },
    ];
    filterBox.innerHTML = `
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <input type="text" id="dw-search" class="dev-input" placeholder="Search all weapons & Overclocked names..." value="${this.weaponSearch}">
      </div>
      <div class="dev-chip-row" id="dw-cats"></div>
      <div class="dev-weapon-grid" id="dw-list"></div>
    `;
    wrap.appendChild(filterBox);

    // Prototype Tuning Card (Singularity, Cryo & Vortex Pulse)
    const tuneBox = document.createElement('div');
    tuneBox.className = 'dev-card';
    tuneBox.innerHTML = `
      <div class="dev-card-title">EXPERIMENTAL PROTOTYPE TUNING (LIVE)</div>
      <div class="dev-grid-2">
        <label class="dev-inline-field">Singularity Radius (m) <input type="number" step="0.5" min="2" max="14" id="dt-sing-rad" value="${tuning.singularityRadius}"></label>
        <label class="dev-inline-field">Singularity Duration (s) <input type="number" step="0.2" min="1" max="8" id="dt-sing-dur" value="${tuning.singularityDuration}"></label>
        <label class="dev-inline-field">Overclock Singularity Radius <input type="number" step="0.5" min="3" max="16" id="dt-sing-oc-rad" value="${tuning.singularityOverclockRadius}"></label>
        <label class="dev-inline-field">Overclock Singularity Dur <input type="number" step="0.2" min="1" max="10" id="dt-sing-oc-dur" value="${tuning.singularityOverclockDuration}"></label>
        <label class="dev-inline-field">Cryo Freeze Duration (s) <input type="number" step="0.5" min="1" max="12" id="dt-cryo-dur" value="${tuning.cryoFreezeDuration}"></label>
        <label class="dev-inline-field">Cryo AoE Radius (m) <input type="number" step="0.5" min="2" max="10" id="dt-cryo-rad" value="${tuning.cryoAoeRadius}"></label>
        <label class="dev-inline-field">Vortex Splash DMG <input type="number" step="25" min="50" max="5000" id="dt-vortex-splash" value="${tuning.vortexSplashDamage}"></label>
        <label class="dev-inline-field">Vortex Splash Radius (m) <input type="number" step="0.2" min="1.5" max="10" id="dt-vortex-rad" value="${tuning.vortexSplashRadius}"></label>
        <label class="dev-inline-field">Vortex Self-DMG Max <input type="number" step="5" min="0" max="100" id="dt-vortex-self" value="${tuning.vortexSelfDamageMax}"></label>
      </div>
      <div class="dev-row-wrap" style="margin-top:8px;">
        <button class="dev-btn accent" id="dt-apply-tuning">APPLY PROTOTYPE TUNING</button>
      </div>
    `;
    wrap.appendChild(tuneBox);

    this.bodyEl.appendChild(wrap);

    // Wire Equipped Actions
    document.getElementById('dw-toggle-oc')?.addEventListener('click', () => {
      this.bridge.toggleEquippedOverclock();
      this.renderActiveTab();
    });
    document.getElementById('dw-instant-reload')?.addEventListener('click', () => {
      this.bridge.instantReload();
      this.renderActiveTab();
    });
    document.getElementById('dw-unlim-ammo')?.addEventListener('click', () => {
      this.bridge.setUnlimitedAmmo(!this.bridge.isUnlimitedAmmo());
      this.renderActiveTab();
    });
    document.getElementById('dw-remove-eq')?.addEventListener('click', () => {
      this.bridge.removeEquippedWeapon();
      this.renderActiveTab();
    });
    document.getElementById('dw-apply-ammo')?.addEventListener('click', () => {
      const mag = Math.max(0, parseInt((document.getElementById('dw-mag-in') as HTMLInputElement).value, 10) || 0);
      const res = Math.max(0, parseInt((document.getElementById('dw-res-in') as HTMLInputElement).value, 10) || 0);
      this.bridge.setEquippedAmmo(mag, res);
      this.renderActiveTab();
    });
    document.getElementById('dt-apply-tuning')?.addEventListener('click', () => {
      this.bridge.setPrototypeTuning({
        singularityRadius: parseFloat((document.getElementById('dt-sing-rad') as HTMLInputElement).value) || 5.8,
        singularityDuration: parseFloat((document.getElementById('dt-sing-dur') as HTMLInputElement).value) || 2.8,
        singularityOverclockRadius: parseFloat((document.getElementById('dt-sing-oc-rad') as HTMLInputElement).value) || 7.8,
        singularityOverclockDuration: parseFloat((document.getElementById('dt-sing-oc-dur') as HTMLInputElement).value) || 3.8,
        cryoFreezeDuration: parseFloat((document.getElementById('dt-cryo-dur') as HTMLInputElement).value) || 4.5,
        cryoAoeRadius: parseFloat((document.getElementById('dt-cryo-rad') as HTMLInputElement).value) || 3.8,
        vortexSplashDamage: parseFloat((document.getElementById('dt-vortex-splash') as HTMLInputElement).value) || 550,
        vortexSplashRadius: parseFloat((document.getElementById('dt-vortex-rad') as HTMLInputElement).value) || 3.6,
        vortexSelfDamageMax: parseFloat((document.getElementById('dt-vortex-self') as HTMLInputElement).value) || 45,
      });
      this.log('info', 'PROTOTYPE', 'Updated Singularity, Cryo & Vortex Pulse tuning parameters.');
    });

    const catsEl = document.getElementById('dw-cats')!;
    const listEl = document.getElementById('dw-list')!;
    const renderWeaponList = () => {
      catsEl.innerHTML = '';
      for (const c of categories) {
        const chip = document.createElement('button');
        chip.className = 'dev-chip' + (this.weaponFilter === c.id ? ' active' : '');
        chip.textContent = c.label;
        chip.addEventListener('click', () => {
          this.weaponFilter = c.id;
          renderWeaponList();
        });
        catsEl.appendChild(chip);
      }

      listEl.innerHTML = '';
      const q = this.weaponSearch.trim().toLowerCase();
      const ids = ALL_WEAPON_IDS.filter((id) => {
        if (!this.matchesWeaponCategory(id, this.weaponFilter)) return false;
        if (!q) return true;
        const def = WEAPON_DEFS[id];
        return (
          def.name.toLowerCase().includes(q) ||
          def.overclock.name.toLowerCase().includes(q) ||
          def.category.toLowerCase().includes(q) ||
          id.toLowerCase().includes(q)
        );
      });

      if (ids.length === 0) {
        listEl.innerHTML = '<div class="dev-empty">No matching weapons found.</div>';
        return;
      }

      const overclockOnly = this.weaponFilter === 'overclocked';
      for (const id of ids) {
        const isXr9Any =
          id === 'xr9_resonance' ||
          id === 'xr9_borealis' ||
          id === 'xr9_voltaic' ||
          id === 'xr9_helios' ||
          id === 'xr9_singularity';
        if (overclockOnly && isXr9Any) continue;
        const def = WEAPON_DEFS[id];
        const proto = isPrototypeWeapon(id);
        const isXr9Upgrade = isXr9Any && id !== 'xr9_resonance';
        const card = document.createElement('div');
        card.className = 'dev-weapon-card' + (proto ? ' proto' : '') + (this.selectedWeaponId === id ? ' selected' : '');
        card.innerHTML = `
          <div class="dw-head">
            <span class="dw-name">${overclockOnly ? def.overclock.name : def.name}</span>
            <span class="dw-cat">${isXr9Upgrade ? 'XR-9 UPGRADE' : isXr9Any ? 'CHIMERA-0 BASE' : proto ? 'PROTOTYPE' : def.category.toUpperCase()}</span>
          </div>
          <div class="dw-sub">${
            isXr9Any
              ? `${def.overclock.description} • CELLS ${def.magSize}/${def.reserveMax}`
              : `${overclockOnly ? def.overclock.description : `MK-II: ${def.overclock.name}`} • DMG ${overclockOnly ? def.overclock.damage : def.damage} • MAG ${overclockOnly ? def.overclock.magSize : def.magSize}`
          }</div>
          <div class="dw-actions">
            ${overclockOnly ? '' : '<button class="dev-btn sm" data-mode="normal">EQUIP</button>'}
            ${isXr9Any ? '' : `<button class="dev-btn sm accent" data-mode="oc">${overclockOnly ? 'EQUIP OVERCLOCKED' : 'OVERCLOCKED'}</button>`}
          </div>
        `;
        card.querySelector('[data-mode="normal"]')?.addEventListener('click', () => {
          this.selectedWeaponId = id;
          this.bridge.equipWeapon(id, false);
          this.renderActiveTab();
        });
        card.querySelector('[data-mode="oc"]')?.addEventListener('click', () => {
          this.selectedWeaponId = id;
          this.bridge.equipWeapon(id, true);
          this.renderActiveTab();
        });
        listEl.appendChild(card);
      }
    };

    const searchInput = document.getElementById('dw-search') as HTMLInputElement;
    searchInput.addEventListener('input', () => {
      this.weaponSearch = searchInput.value;
      renderWeaponList();
    });
    renderWeaponList();
  }

  // =========================================================================
  // TAB 2: ZOMBIES
  // =========================================================================
  private renderZombiesTab(): void {
    const aiPaused = this.bridge.isAiPaused();
    const alive = this.bridge.getAliveEnemyCount();
    const special = this.bridge.getSpecialEnemySummary();
    const visFlags = this.bridge.getDebugVisFlags();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    const card = document.createElement('div');
    card.className = 'dev-card';
    card.innerHTML = `
      <div class="dev-card-title">ENEMY SPAWNER (REAL AI, COLLISION &amp; HIT DETECTION) — ALIVE: ${alive}</div>
      <div class="dev-grid-2">
        <label class="dev-inline-field">TYPE
          <select id="dz-type" class="dev-select">
            <option value="standard" ${this.zombieType === 'standard' ? 'selected' : ''}>Standard Zombie</option>
            <option value="sprinter" ${this.zombieType === 'sprinter' ? 'selected' : ''}>Sprinter</option>
            <option value="crawler" ${this.zombieType === 'crawler' ? 'selected' : ''}>Crawler</option>
            <option value="ember_hound" ${this.zombieType === 'ember_hound' ? 'selected' : ''}>Ember Hound</option>
            <option value="armored_unit" ${this.zombieType === 'armored_unit' ? 'selected' : ''}>Armored Containment Unit</option>
            <option value="agile_subject" ${this.zombieType === 'agile_subject' ? 'selected' : ''}>Agile Test Subject</option>
          </select>
        </label>
        <label class="dev-inline-field">LOCATION
          <select id="dz-loc" class="dev-select">
            <option value="front" ${this.zombieLocation === 'front' ? 'selected' : ''}>In Front of Player</option>
            <option value="window" ${this.zombieLocation === 'window' ? 'selected' : ''}>Nearest Window</option>
            <option value="lab" ${this.zombieLocation === 'lab' ? 'selected' : ''}>Starting Lab</option>
            <option value="barracks" ${this.zombieLocation === 'barracks' ? 'selected' : ''}>Military Barracks</option>
            <option value="power" ${this.zombieLocation === 'power' ? 'selected' : ''}>Power Station</option>
            <option value="research" ${this.zombieLocation === 'research' ? 'selected' : ''}>Research Wing</option>
            <option value="testing" ${this.zombieLocation === 'testing' ? 'selected' : ''}>Testing Chamber</option>
            <option value="loading" ${this.zombieLocation === 'loading' ? 'selected' : ''}>Loading Bay</option>
            <option value="ops" ${this.zombieLocation === 'ops' ? 'selected' : ''}>Military Ops</option>
            <option value="archives" ${this.zombieLocation === 'archives' ? 'selected' : ''}>Research Archives</option>
            <option value="containment" ${this.zombieLocation === 'containment' ? 'selected' : ''}>Containment Wing</option>
            <option value="tunnels" ${this.zombieLocation === 'tunnels' ? 'selected' : ''}>Maint. Tunnels</option>
            <option value="reactor" ${this.zombieLocation === 'reactor' ? 'selected' : ''}>Reactor Complex</option>
            <option value="exterior" ${this.zombieLocation === 'exterior' ? 'selected' : ''}>Exterior Grounds</option>
            <option value="security_annex" ${this.zombieLocation === 'security_annex' ? 'selected' : ''}>Security Annex</option>
            <option value="warehouse" ${this.zombieLocation === 'warehouse' ? 'selected' : ''}>Industrial Warehouse</option>
            <option value="aux_research" ${this.zombieLocation === 'aux_research' ? 'selected' : ''}>Aux Research Bldg</option>
            <option value="service_tunnel" ${this.zombieLocation === 'service_tunnel' ? 'selected' : ''}>Service Tunnel</option>
            <option value="hound_spawn" ${this.zombieLocation === 'hound_spawn' ? 'selected' : ''}>Valid Hound Spawn</option>
          </select>
        </label>
        <label class="dev-inline-field">COUNT <input type="number" id="dz-count" min="1" max="30" value="${this.zombieCount}"></label>
        <label class="dev-inline-field">CUSTOM HP (OPTIONAL) <input type="number" id="dz-hp" min="1" max="99999" placeholder="Round Default" value="${this.zombieCustomHp}"></label>
        <label class="dev-inline-field">CUSTOM ARMOR (ARMORED UNIT) <input type="number" id="dz-armor" min="0" max="99999" placeholder="Round Default" value="${this.zombieCustomArmor}"></label>
      </div>
      <div class="dev-row-wrap" style="margin-top:10px;">
        <button class="dev-btn accent" id="dz-spawn">SPAWN SELECTED</button>
        <button class="dev-btn" id="dz-spawn-1">+1 SINGLE</button>
        <button class="dev-btn" id="dz-spawn-5">+5 GROUP</button>
        <button class="dev-btn" id="dz-spawn-15">+15 HORDE</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:8px;">
        <button class="dev-btn" id="dz-quick-armored">+1 ARMORED UNIT</button>
        <button class="dev-btn" id="dz-quick-agile">+1 AGILE SUBJECT</button>
        <button class="dev-btn" id="dz-break-armor">BREAK ALL ARMOR (${special.intactArmor} INTACT)</button>
        <button class="dev-btn ${visFlags.hitboxes ? 'on' : ''}" id="dz-hitboxes">${visFlags.hitboxes ? 'HITBOXES: ON (RED=HEAD / CYAN=CORE)' : 'SHOW HITBOXES (ARMOR &amp; WEAK POINTS)'}</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:8px;">
        <button class="dev-btn ${aiPaused ? 'on' : ''}" id="dz-ai-toggle">${aiPaused ? 'RESUME ZOMBIE AI' : 'PAUSE ZOMBIE AI'}</button>
        <button class="dev-btn" id="dz-reset-last">RESET SPAWNED ENEMIES</button>
        <button class="dev-btn danger" id="dz-clear-all">CLEAR ALL ENEMIES</button>
      </div>
      <div style="margin-top:8px;font-size:11px;color:#9ab0c4;">
        ACTIVE SPECIALS — ARMORED UNITS: <strong>${special.armoredUnits}</strong> (Intact: ${special.intactArmor} / Broken: ${special.brokenArmor}) &nbsp;|&nbsp; AGILE TEST SUBJECTS: <strong>${special.agileSubjects}</strong>
      </div>
    `;
    wrap.appendChild(card);
    this.bodyEl.appendChild(wrap);

    const readForm = () => {
      this.zombieType = (document.getElementById('dz-type') as HTMLSelectElement).value as DevEnemyType;
      this.zombieLocation = (document.getElementById('dz-loc') as HTMLSelectElement).value as DevSpawnLocation;
      this.zombieCount = Math.max(1, Math.min(30, parseInt((document.getElementById('dz-count') as HTMLInputElement).value, 10) || 1));
      this.zombieCustomHp = (document.getElementById('dz-hp') as HTMLInputElement).value.trim();
      this.zombieCustomArmor = (document.getElementById('dz-armor') as HTMLInputElement).value.trim();
      const hpNum = this.zombieCustomHp ? Math.max(1, parseInt(this.zombieCustomHp, 10) || 0) : undefined;
      const armorNum = this.zombieCustomArmor !== '' ? Math.max(0, parseInt(this.zombieCustomArmor, 10) || 0) : undefined;
      return { type: this.zombieType, count: this.zombieCount, location: this.zombieLocation, customHp: hpNum, customArmor: armorNum };
    };

    const doSpawn = (countOverride?: number, typeOverride?: DevEnemyType) => {
      const cfg = readForm();
      const type = typeOverride ?? cfg.type;
      const count = countOverride ?? cfg.count;
      this.lastSpawnConfig = { ...cfg, type, count };
      const spawned = this.bridge.spawnDevEnemies(type, count, cfg.location, cfg.customHp, cfg.customArmor);
      this.log(
        'info',
        'ZOMBIES',
        `Spawned ${spawned}x ${type} at ${cfg.location}${cfg.customHp ? ` (HP=${cfg.customHp})` : ''}${cfg.customArmor !== undefined ? ` (ARMOR=${cfg.customArmor})` : ''}`
      );
      this.renderActiveTab();
    };

    document.getElementById('dz-spawn')?.addEventListener('click', () => doSpawn());
    document.getElementById('dz-spawn-1')?.addEventListener('click', () => doSpawn(1));
    document.getElementById('dz-spawn-5')?.addEventListener('click', () => doSpawn(5));
    document.getElementById('dz-spawn-15')?.addEventListener('click', () => doSpawn(15));
    document.getElementById('dz-quick-armored')?.addEventListener('click', () => doSpawn(1, 'armored_unit'));
    document.getElementById('dz-quick-agile')?.addEventListener('click', () => doSpawn(1, 'agile_subject'));
    document.getElementById('dz-break-armor')?.addEventListener('click', () => {
      const broken = this.bridge.breakAllEnemyArmor();
      this.log('info', 'ZOMBIES', `Shattered containment armor on ${broken} Armored Containment Unit(s).`);
      this.renderActiveTab();
    });
    document.getElementById('dz-hitboxes')?.addEventListener('click', () => {
      this.bridge.setDebugVisFlag('hitboxes', !this.bridge.getDebugVisFlags().hitboxes);
      this.renderActiveTab();
    });
    document.getElementById('dz-ai-toggle')?.addEventListener('click', () => {
      this.bridge.setAiPaused(!this.bridge.isAiPaused());
      this.renderActiveTab();
    });
    document.getElementById('dz-reset-last')?.addEventListener('click', () => {
      this.bridge.clearAllEnemies();
      if (this.lastSpawnConfig) {
        this.bridge.spawnDevEnemies(
          this.lastSpawnConfig.type,
          this.lastSpawnConfig.count,
          this.lastSpawnConfig.location,
          this.lastSpawnConfig.customHp,
          this.lastSpawnConfig.customArmor
        );
      }
      this.renderActiveTab();
    });
    document.getElementById('dz-clear-all')?.addEventListener('click', () => {
      this.bridge.clearAllEnemies();
      this.renderActiveTab();
    });
  }

  // =========================================================================
  // TAB 3: ROUNDS
  // =========================================================================
  private renderRoundsTab(): void {
    const rs = this.bridge.getRoundState();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    const card = document.createElement('div');
    card.className = 'dev-card';
    card.innerHTML = `
      <div class="dev-card-title">REAL ROUND CONTROLLER — ROUND ${rs.round} ${rs.isSpecial ? '(EMBER HOUNDS)' : ''} • QUEUE: ${rs.queue}</div>
      <div class="dev-row-wrap">
        <label class="dev-inline-field">TARGET ROUND <input type="number" id="dr-round-in" min="1" max="100" value="${rs.round}"></label>
        <button class="dev-btn accent" id="dr-start-round">START ROUND NOW</button>
        <button class="dev-btn" id="dr-end-round">END CURRENT ROUND</button>
        <button class="dev-btn" id="dr-reset-round">RESET ROUND</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:10px;">
        <button class="dev-btn accent" id="dr-hound-round">START EMBER HOUND ROUND</button>
        <button class="dev-btn ${rs.paused ? 'on' : ''}" id="dr-pause-round">${rs.paused ? 'RESUME ROUND PROGRESSION' : 'PAUSE ROUND PROGRESSION'}</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:10px;">
        <label class="dev-inline-field">WAVE QUEUE COUNT <input type="number" id="dr-queue-in" min="0" max="100" value="${rs.queue}"></label>
        <button class="dev-btn" id="dr-set-queue">SET WAVE COUNT</button>
      </div>
    `;
    wrap.appendChild(card);
    this.bodyEl.appendChild(wrap);

    document.getElementById('dr-start-round')?.addEventListener('click', () => {
      const r = Math.max(1, parseInt((document.getElementById('dr-round-in') as HTMLInputElement).value, 10) || 1);
      this.bridge.startRound(r);
      this.renderActiveTab();
    });
    document.getElementById('dr-end-round')?.addEventListener('click', () => {
      this.bridge.endCurrentRound();
      this.renderActiveTab();
    });
    document.getElementById('dr-reset-round')?.addEventListener('click', () => {
      this.bridge.resetCurrentRound();
      this.renderActiveTab();
    });
    document.getElementById('dr-hound-round')?.addEventListener('click', () => {
      this.bridge.startEmberHoundRound();
      this.renderActiveTab();
    });
    document.getElementById('dr-pause-round')?.addEventListener('click', () => {
      this.bridge.setRoundPaused(!this.bridge.getRoundState().paused);
      this.renderActiveTab();
    });
    document.getElementById('dr-set-queue')?.addEventListener('click', () => {
      const q = Math.max(0, parseInt((document.getElementById('dr-queue-in') as HTMLInputElement).value, 10) || 0);
      this.bridge.setWaveEnemyCount(q);
      this.renderActiveTab();
    });
  }

  // =========================================================================
  // TAB 4: PLAYER
  // =========================================================================
  private renderPlayerTab(): void {
    const ps = this.bridge.getPlayerState();
    const unlim = this.bridge.isUnlimitedAmmo();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    const coreCard = document.createElement('div');
    coreCard.className = 'dev-card';
    const mov = this.bridge.getDevMovementState();
    coreCard.innerHTML = `
      <div class="dev-card-title">PLAYER VITALS, POINTS &amp; TESTING TOGGLES</div>
      <div class="dev-row-wrap">
        <label class="dev-inline-field">POINTS <input type="number" id="dp-pts-in" min="0" max="999999" value="${ps.points}"></label>
        <button class="dev-btn accent" id="dp-set-pts">SET POINTS</button>
        <button class="dev-btn" id="dp-add-5k">+5,000</button>
        <button class="dev-btn" id="dp-add-50k">+50,000</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:8px;">
        <button class="dev-btn" id="dp-heal">RESTORE HEALTH (${ps.health}/${ps.maxHealth})</button>
        <button class="dev-btn" id="dp-refill">REFILL ALL AMMO</button>
        <button class="dev-btn ${ps.invulnerable ? 'on' : ''}" id="dp-invuln">INVULNERABILITY (TEST ONLY): ${ps.invulnerable ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${unlim ? 'on' : ''}" id="dp-unlim">UNLIMITED AMMO: ${unlim ? 'ON' : 'OFF'}</button>
        <button class="dev-btn danger" id="dp-down">DOWN PLAYER</button>
        <button class="dev-btn danger" id="dp-reset">RESET PLAYER STATE</button>
      </div>
    `;
    wrap.appendChild(coreCard);

    // Developer Movement Modes (Flight Mode & Noclip Mode — Dev Mode Only)
    const moveCard = document.createElement('div');
    moveCard.className = 'dev-card';
    moveCard.innerHTML = `
      <div class="dev-card-title">DEVELOPER MOVEMENT (FLIGHT &amp; NOCLIP — DEV MODE ONLY)</div>
      <div class="dev-row-wrap">
        <button class="dev-btn ${mov.flightMode ? 'on' : 'accent'}" id="dp-flight">FLIGHT MODE: ${mov.flightMode ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${mov.noclipMode ? 'on' : 'accent'}" id="dp-noclip">NOCLIP MODE: ${mov.noclipMode ? 'ON' : 'OFF'}</button>
        <button class="dev-btn" id="dp-safe-ground">SNAP TO SAFE GROUND</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:8px;">
        <label class="dev-inline-field">FLIGHT SPEED (m/s) <input type="number" id="dp-flight-spd" min="2" max="30" step="1" value="${mov.flightSpeed}"></label>
        <label class="dev-inline-field">NOCLIP SPEED (m/s) <input type="number" id="dp-noclip-spd" min="2" max="35" step="1" value="${mov.noclipSpeed}"></label>
        <button class="dev-btn" id="dp-apply-spd">APPLY SPEEDS</button>
      </div>
      <div class="dq-status" style="margin-top:6px;font-size:11px;">Flight: WASD moves in camera direction • SPACE ascend • CTRL/C descend • SHIFT boost. Interactions paused while Flight/Noclip is active.</div>
    `;
    wrap.appendChild(moveCard);

    // Bio-Stim Enhancements
    const stimCard = document.createElement('div');
    stimCard.className = 'dev-card';
    stimCard.innerHTML = `
      <div class="dev-card-title">BIO-STIM ENHANCEMENTS (${ps.stims.length}/8 ACTIVE — DEV MODE BYPASSES 4-LIMIT)</div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <button class="dev-btn accent" id="dp-all-stims">GRANT ALL BIO-STIMS</button>
        <button class="dev-btn danger" id="dp-clear-stims">REMOVE ALL BIO-STIMS</button>
      </div>
      <div class="dev-stim-grid" id="dp-stim-grid"></div>
    `;
    wrap.appendChild(stimCard);

    // Equipment & Melee
    const eqCard = document.createElement('div');
    eqCard.className = 'dev-card';
    eqCard.innerHTML = `
      <div class="dev-card-title">EQUIPMENT &amp; MELEE</div>
      <div class="dev-row-wrap">
        <button class="dev-btn" id="dp-frags-full">GRANT 4 FRAGS</button>
        <button class="dev-btn" id="dp-frags-0">REMOVE FRAGS</button>
        <button class="dev-btn" id="dp-lure">GRANT PULSE LURE (3)</button>
        <button class="dev-btn" id="dp-cryo-g">GRANT CRYO BURST (3)</button>
        <button class="dev-btn" id="dp-spec-0">REMOVE SPECIAL</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:8px;">
        ${(Object.keys(MELEE_WEAPON_DEFS) as MeleeWeaponId[])
          .map(
            (mid) =>
              `<button class="dev-btn ${ps.meleeWeapon === mid ? 'on' : ''}" data-melee="${mid}">${MELEE_WEAPON_DEFS[mid].name}</button>`
          )
          .join('')}
      </div>
    `;
    wrap.appendChild(eqCard);

    this.bodyEl.appendChild(wrap);

    const stimGrid = document.getElementById('dp-stim-grid')!;
    for (const s of ALL_STIM_LIST) {
      const owned = ps.stims.includes(s.id);
      const btn = document.createElement('button');
      btn.className = 'dev-stim-btn' + (owned ? ' owned' : '');
      btn.style.setProperty('--sc', s.color);
      btn.innerHTML = `<strong>${s.name}</strong><span>${s.desc}</span>`;
      btn.addEventListener('click', () => {
        this.bridge.toggleStim(s.id);
        this.renderActiveTab();
      });
      stimGrid.appendChild(btn);
    }

    document.getElementById('dp-set-pts')?.addEventListener('click', () => {
      const p = Math.max(0, parseInt((document.getElementById('dp-pts-in') as HTMLInputElement).value, 10) || 0);
      this.bridge.setPoints(p);
      this.renderActiveTab();
    });
    document.getElementById('dp-add-5k')?.addEventListener('click', () => {
      this.bridge.addPoints(5000);
      this.renderActiveTab();
    });
    document.getElementById('dp-add-50k')?.addEventListener('click', () => {
      this.bridge.addPoints(50000);
      this.renderActiveTab();
    });
    document.getElementById('dp-heal')?.addEventListener('click', () => {
      this.bridge.restorePlayerHealth();
      this.renderActiveTab();
    });
    document.getElementById('dp-refill')?.addEventListener('click', () => {
      this.bridge.refillAllAmmo();
      this.renderActiveTab();
    });
    document.getElementById('dp-invuln')?.addEventListener('click', () => {
      this.bridge.setInvulnerable(!ps.invulnerable);
      this.renderActiveTab();
    });
    document.getElementById('dp-unlim')?.addEventListener('click', () => {
      this.bridge.setUnlimitedAmmo(!this.bridge.isUnlimitedAmmo());
      this.renderActiveTab();
    });
    document.getElementById('dp-down')?.addEventListener('click', () => {
      this.bridge.downPlayer();
      this.renderActiveTab();
    });
    document.getElementById('dp-reset')?.addEventListener('click', () => {
      this.bridge.resetPlayerState();
      this.renderActiveTab();
    });
    document.getElementById('dp-all-stims')?.addEventListener('click', () => {
      this.bridge.grantAllStims();
      this.renderActiveTab();
    });
    document.getElementById('dp-clear-stims')?.addEventListener('click', () => {
      this.bridge.removeAllStims();
      this.renderActiveTab();
    });
    document.getElementById('dp-frags-full')?.addEventListener('click', () => {
      this.bridge.setGrenades(4);
      this.renderActiveTab();
    });
    document.getElementById('dp-frags-0')?.addEventListener('click', () => {
      this.bridge.setGrenades(0);
      this.renderActiveTab();
    });
    document.getElementById('dp-lure')?.addEventListener('click', () => {
      this.bridge.grantSpecialGrenades('pulse_lure', 3);
      this.renderActiveTab();
    });
    document.getElementById('dp-cryo-g')?.addEventListener('click', () => {
      this.bridge.grantSpecialGrenades('cryo_burst', 3);
      this.renderActiveTab();
    });
    document.getElementById('dp-spec-0')?.addEventListener('click', () => {
      this.bridge.grantSpecialGrenades('pulse_lure', 0);
      this.renderActiveTab();
    });
    eqCard.querySelectorAll('[data-melee]').forEach((el) => {
      el.addEventListener('click', () => {
        this.bridge.equipMelee((el as HTMLElement).dataset.melee as MeleeWeaponId);
        this.renderActiveTab();
      });
    });

    document.getElementById('dp-flight')?.addEventListener('click', () => {
      const cur = this.bridge.getDevMovementState();
      this.bridge.setFlightMode(!cur.flightMode);
      this.log('info', 'MOVEMENT', `Flight Mode ${!cur.flightMode ? 'ENABLED' : 'DISABLED'}`);
      this.renderActiveTab();
    });
    document.getElementById('dp-noclip')?.addEventListener('click', () => {
      const cur = this.bridge.getDevMovementState();
      this.bridge.setNoclipMode(!cur.noclipMode);
      this.log('info', 'MOVEMENT', `Noclip Mode ${!cur.noclipMode ? 'ENABLED' : 'DISABLED'}`);
      this.renderActiveTab();
    });
    document.getElementById('dp-safe-ground')?.addEventListener('click', () => {
      this.bridge.snapToSafeGround();
      this.log('info', 'MOVEMENT', 'Snapped player to nearest safe navigable ground');
      this.renderActiveTab();
    });
    document.getElementById('dp-apply-spd')?.addEventListener('click', () => {
      const fSpd = Math.max(2, Math.min(30, parseFloat((document.getElementById('dp-flight-spd') as HTMLInputElement).value) || 10));
      const nSpd = Math.max(2, Math.min(35, parseFloat((document.getElementById('dp-noclip-spd') as HTMLInputElement).value) || 12));
      this.bridge.setFlightSpeed(fSpd);
      this.bridge.setNoclipSpeed(nSpd);
      this.log('info', 'MOVEMENT', `Updated speeds: Flight=${fSpd} m/s, Noclip=${nSpd} m/s`);
      this.renderActiveTab();
    });
  }

  // =========================================================================
  // TAB 5: MAP, TRAPS & BUILDABLES
  // =========================================================================
  private renderMapTab(): void {
    const powerOn = this.bridge.isPowerOn();
    const doors = this.bridge.getDoors();
    const traps = this.bridge.getTraps();
    const buildables = this.bridge.getBuildables();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    // Power & Doors
    const mapCard = document.createElement('div');
    mapCard.className = 'dev-card';
    mapCard.innerHTML = `
      <div class="dev-card-title">FACILITY POWER &amp; DOORS (${doors.filter((d) => d.open).length}/${doors.length} OPEN)</div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <button class="dev-btn ${powerOn ? 'on' : 'accent'}" id="dm-power">FACILITY POWER: ${powerOn ? 'ONLINE' : 'OFFLINE'}</button>
        <button class="dev-btn accent" id="dm-unlock-all">UNLOCK ALL DOORS</button>
        <button class="dev-btn danger" id="dm-reset-map">RESET MAP TO ORIGINAL</button>
      </div>
      <div class="dev-row-wrap" id="dm-doors">
        ${doors
          .map(
            (d) =>
              `<button class="dev-btn sm ${d.open ? 'on' : ''}" data-door="${d.id}">${d.label} ${d.open ? '[OPEN]' : '[LOCKED]'}</button>`
          )
          .join('')}
      </div>
    `;
    wrap.appendChild(mapCard);

    // Traps & Turrets Testing
    const trapCard = document.createElement('div');
    trapCard.className = 'dev-card';
    trapCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div class="dev-card-title" style="margin:0;">TURRETS &amp; ENVIRONMENTAL TRAPS (${traps.length} REGISTERED)</div>
        <button class="dev-btn sm danger" id="dm-traps-reset">RESET ALL TRAPS</button>
      </div>
      <div class="dev-section-stack" style="gap:4px;">
        ${traps
          .map((t) => {
            const stateTag = t.active
              ? `ACTIVE ${Math.ceil(t.activeTimer)}s${t.kind === 'auto_turret' ? ` • AMMO ${t.turretAmmo ?? 0}` : ''}`
              : t.cooldownTimer > 0
              ? `COOLDOWN ${Math.ceil(t.cooldownTimer)}s`
              : t.requiresPower && !powerOn
              ? 'NEEDS POWER'
              : 'READY';
            return `
            <div class="dev-quest-row" style="padding:5px 8px;">
              <div>
                <div class="dq-title" style="font-size:12px;">${t.name} <span style="opacity:0.7;">[${t.kind.toUpperCase()} • ${t.zone.toUpperCase()} • ${t.cost} PTS]</span></div>
                <div class="dq-status" style="font-size:11px;color:${t.active ? '#45d178' : t.cooldownTimer > 0 ? '#ff6b4a' : '#e6a832'};">${stateTag}</div>
              </div>
              <div class="dev-row-wrap">
                <button class="dev-btn sm" data-trap-tp="${t.consoleX},${t.consoleZ}">TP</button>
                <button class="dev-btn sm" data-trap-z="${t.id}">SPAWN TARGET</button>
                <button class="dev-btn sm ${t.active ? 'on' : 'accent'}" data-trap="${t.id}">${t.active ? 'DEACTIVATE' : 'TEST ACTIVATE'}</button>
              </div>
            </div>
          `;
          })
          .join('')}
      </div>
    `;
    wrap.appendChild(trapCard);

    // Buildables & Workbenches Testing
    const bState = this.bridge.getBuildableRuntimeState();
    const buildCard = document.createElement('div');
    buildCard.className = 'dev-card';
    buildCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">BUILDABLES &amp; WORKBENCHES</div>
          <div class="dq-status" style="font-size:11px;">Shield: ${bState.shieldHp}/${bState.shieldMaxHp} HP • Deployable: ${bState.activeDeployable ?? 'NONE'} (${bState.deployableCharges} charges) • Deployed: ${bState.deployedCount}</div>
        </div>
        <div class="dev-row-wrap">
          <button class="dev-btn sm accent" id="dm-build-deploy">DEPLOY TEST [B]</button>
          <button class="dev-btn sm danger" id="dm-build-reset">RESET ALL</button>
        </div>
      </div>
      <div class="dev-section-stack" style="gap:4px;">
        ${buildables
          .map(
            (b) => `
          <div class="dev-quest-row" style="padding:5px 8px;">
            <div>
              <div class="dq-title" style="font-size:12px;">${b.name}</div>
              <div class="dq-status" style="font-size:11px;color:${b.crafted ? '#45d178' : b.collected >= b.required ? '#38d6f0' : '#b4c0ca'};">Parts: ${b.collected}/${b.required} • ${b.crafted ? 'ASSEMBLED' : b.collected >= b.required ? 'READY AT WORKBENCH' : 'COLLECTING'}</div>
            </div>
            <div class="dev-row-wrap">
              <button class="dev-btn sm" data-build-parts="${b.id}">COLLECT PARTS</button>
              <button class="dev-btn sm ${b.crafted ? 'on' : 'accent'}" data-build="${b.id}">${b.crafted ? 'RE-CRAFT' : 'ASSEMBLE'}</button>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
    wrap.appendChild(buildCard);

    // Machines & Power-Ups
    const machCard = document.createElement('div');
    machCard.className = 'dev-card';
    machCard.innerHTML = `
      <div class="dev-card-title">MACHINES &amp; POWER-UPS</div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <button class="dev-btn" id="dm-locker-move">NEXT LOCKER LOCATION</button>
        <button class="dev-btn" id="dm-locker-reset">RESET LOCKER</button>
        <button class="dev-btn" id="dm-locker-roll">ROLL LOCKER NOW</button>
        <button class="dev-btn" id="dm-stims-pulse">ACTIVATE BIO-STIM DISPENSERS</button>
        <button class="dev-btn accent" id="dm-oc-instant">OVERCLOCK HELD WEAPON</button>
        <button class="dev-btn" id="dm-oc-reset">RESET OVERCLOCK STATION</button>
      </div>
      <div class="dev-row-wrap">
        ${ALL_POWERUP_TYPES.map((t) => `<button class="dev-btn sm" data-pu="${t}">SPAWN ${POWERUP_META[t].label}</button>`).join('')}
      </div>
    `;
    wrap.appendChild(machCard);

    // Teleports (All 11 Sectors + Key Machines)
    const tpCard = document.createElement('div');
    tpCard.className = 'dev-card';
    tpCard.innerHTML = `
      <div class="dev-card-title">TELEPORT TO ALL FACILITY SECTORS &amp; MACHINES</div>
      <div class="dev-row-wrap">
        ${TELEPORT_LOCATIONS.map((l) => `<button class="dev-btn sm" data-tp="${l.id}">${l.label}</button>`).join('')}
      </div>
    `;
    wrap.appendChild(tpCard);

    this.bodyEl.appendChild(wrap);

    document.getElementById('dm-power')?.addEventListener('click', () => {
      this.bridge.setPower(!powerOn);
      this.renderActiveTab();
    });
    document.getElementById('dm-unlock-all')?.addEventListener('click', () => {
      this.bridge.unlockAllDoors();
      this.renderActiveTab();
    });
    document.getElementById('dm-reset-map')?.addEventListener('click', () => {
      this.bridge.resetMapState();
      this.renderActiveTab();
    });
    mapCard.querySelectorAll('[data-door]').forEach((el) => {
      el.addEventListener('click', () => {
        this.bridge.unlockDoor((el as HTMLElement).dataset.door!);
        this.renderActiveTab();
      });
    });
    document.getElementById('dm-traps-reset')?.addEventListener('click', () => {
      this.bridge.resetAllTraps();
      this.renderActiveTab();
    });
    trapCard.querySelectorAll('[data-trap]').forEach((el) => {
      el.addEventListener('click', () => {
        this.bridge.toggleTrap((el as HTMLElement).dataset.trap!);
        this.renderActiveTab();
      });
    });
    trapCard.querySelectorAll('[data-trap-tp]').forEach((el) => {
      el.addEventListener('click', () => {
        const [xStr, zStr] = ((el as HTMLElement).dataset.trapTp || '0,0').split(',');
        this.bridge.teleportToCoords((Number(xStr) || 0) + 1.2, (Number(zStr) || 0) + 1.2, 0);
        this.bridge.closeDevPanel();
      });
    });
    trapCard.querySelectorAll('[data-trap-z]').forEach((el) => {
      el.addEventListener('click', () => {
        const tid = (el as HTMLElement).dataset.trapZ!;
        this.bridge.spawnZombieAtTrap(tid);
        this.log('info', 'TRAP-TEST', `Spawned target zombie at trap/turret "${tid}"`);
      });
    });
    document.getElementById('dm-build-deploy')?.addEventListener('click', () => {
      const ok = this.bridge.deployBuildableDev();
      this.log(ok ? 'info' : 'warn', 'BUILDABLE', ok ? 'Deployed crafted buildable equipment.' : 'No crafted deployable charge ready.');
      this.renderActiveTab();
    });
    document.getElementById('dm-build-reset')?.addEventListener('click', () => {
      this.bridge.resetAllBuildables();
      this.renderActiveTab();
    });
    buildCard.querySelectorAll('[data-build-parts]').forEach((el) => {
      el.addEventListener('click', () => {
        const bid = (el as HTMLElement).dataset.buildParts as BuildableId;
        this.bridge.collectBuildablePartsOnly(bid);
        this.log('info', 'BUILDABLE', `Collected all parts for "${bid}" — ready for workbench assembly.`);
        this.renderActiveTab();
      });
    });
    buildCard.querySelectorAll('[data-build]').forEach((el) => {
      el.addEventListener('click', () => {
        this.bridge.completeBuildable((el as HTMLElement).dataset.build as BuildableId);
        this.renderActiveTab();
      });
    });
    document.getElementById('dm-locker-move')?.addEventListener('click', () => this.bridge.relocateOrdnanceLocker());
    document.getElementById('dm-locker-reset')?.addEventListener('click', () => this.bridge.resetOrdnanceLocker());
    document.getElementById('dm-locker-roll')?.addEventListener('click', () => this.bridge.forceRollOrdnanceLocker());
    document.getElementById('dm-stims-pulse')?.addEventListener('click', () => this.bridge.pulseAllBioStims());
    document.getElementById('dm-oc-instant')?.addEventListener('click', () => this.bridge.instantOverclockHeld());
    document.getElementById('dm-oc-reset')?.addEventListener('click', () => this.bridge.resetOverclockStation());
    machCard.querySelectorAll('[data-pu]').forEach((el) => {
      el.addEventListener('click', () => this.bridge.spawnPowerUp((el as HTMLElement).dataset.pu as PowerUpType));
    });
    tpCard.querySelectorAll('[data-tp]').forEach((el) => {
      el.addEventListener('click', () => this.bridge.teleportToLocation((el as HTMLElement).dataset.tp!));
    });
  }

  // =========================================================================
  // TAB 5B: MAP DEBUGGING & AUTOMATED MAP VALIDATION
  // =========================================================================
  private renderMapDebugTab(): void {
    const mVis = this.bridge.getMapDebugVisFlags();
    const dVis = this.bridge.getDebugVisFlags();
    const align = this.bridge.getPlayerFloorAlignment();
    if (!this.lastMapReport) {
      this.lastMapReport = this.bridge.runMapValidation();
    }
    if (!this.lastClearanceReport) {
      this.lastClearanceReport = this.bridge.runEnvironmentClearanceAudit();
    }
    const rep = this.lastMapReport;
    const clr = this.lastClearanceReport;
    const clrOverlayOn = this.bridge.getClearanceAuditOverlayEnabled();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    // 0. Dedicated Environment Clearance Audit (Phase 6.7.18 Addendum)
    const clrCard = document.createElement('div');
    clrCard.className = 'dev-card';
    const clrColor = clr.passed ? '#45d178' : '#ff4d4d';
    const clrBadge = clr.passed
      ? `PASS — 0 CRITICAL (${clr.warnings} WARNINGS)`
      : `FAIL — ${clr.criticalFailures} CRITICAL • ${clr.warnings} WARNINGS`;
    clrCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">ENVIRONMENT CLEARANCE AUDIT — <span style="color:${clrColor};">${clrBadge}</span></div>
          <div class="dq-status" style="font-size:11px;">
            Audited ${clr.timestamp} • ${clr.sectorsAudited}/17 Sectors • ${clr.totalPassagesInspected} Passages
            (${clr.breakdown.purchasableDoors} Doors • ${clr.breakdown.openPassages} Open • ${clr.breakdown.lockedDoors} Locked • ${clr.breakdown.windows} Windows • ${clr.breakdown.stairsAndRamps} Stairs • ${clr.breakdown.catwalksAndBridges} Decks)
          </div>
        </div>
        <div class="dev-row-wrap" style="gap:6px;">
          <button class="dev-btn ${clrOverlayOn ? 'on' : ''}" id="dmd-clr-overlay">3D CLEARANCE VOLUMES: ${clrOverlayOn ? 'ON' : 'OFF'}</button>
          <button class="dev-btn accent" id="dmd-run-clr">RUN CLEARANCE AUDIT</button>
        </div>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:8px;font-size:11px;color:#b4c0ca;">
        <span>Visual Overlaps: <b>${clr.countsByKind.visual_overlap}</b></span>
        <span>Door Anim Conflicts: <b>${clr.countsByKind.door_animation_conflict}</b></span>
        <span>Collider Obstructions: <b>${clr.countsByKind.collider_obstruction}</b></span>
        <span>Window Obstructions: <b>${clr.countsByKind.window_obstruction}</b></span>
        <span>Corridor/Stair: <b>${clr.countsByKind.corridor_obstruction}</b></span>
        <span>Nav Blocked: <b>${clr.countsByKind.nav_blocked}</b></span>
        <span>Doors 2-Sided OK: <b>${clr.doorInteractionChecks.filter((d) => d.passed).length}/${clr.doorInteractionChecks.length}</b></span>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:8px;font-size:11px;color:#b4c0ca;padding:5px 8px;border-radius:4px;background:rgba(20,30,38,0.55);border:1px solid rgba(120,170,200,0.22);">
        <span>Records: <b style="color:${clr.recordAudit.passed ? '#7ff0a8' : '#ff9494'};">${clr.recordAudit.passedCount}/${clr.recordAudit.totalInspected} PASS</b></span>
        <span>Floating: <b>${clr.recordAudit.floatingCount}</b></span>
        <span>Clipping: <b>${clr.recordAudit.clippingCount}</b></span>
        <span>Unsupported: <b>${clr.recordAudit.unsupportedCount}</b></span>
        <span>Passage Block: <b>${clr.recordAudit.passageObstructionCount}</b></span>
        <span>Interactable: <b>${clr.recordAudit.interactableObstructionCount}</b></span>
        <span>Cell A (Vance): <b style="color:${clr.recordAudit.cellAUnobstructed ? '#7ff0a8' : '#ff9494'};">${clr.recordAudit.cellAUnobstructed ? 'UNOBSTRUCTED' : 'OBSTRUCTED'}</b></span>
        <span>Cell B (Julian): <b style="color:${clr.recordAudit.cellBUnobstructed ? '#7ff0a8' : '#ff9494'};">${clr.recordAudit.cellBUnobstructed ? 'UNOBSTRUCTED' : 'OBSTRUCTED'}</b></span>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:8px;gap:4px;">
        ${clr.sectorSummary
          .map(
            (s) =>
              `<span style="font-size:10px;padding:2px 6px;border-radius:3px;border:1px solid ${s.status === 'PASS' ? 'rgba(69,209,120,0.45)' : 'rgba(255,77,77,0.75)'};background:${s.status === 'PASS' ? 'rgba(69,209,120,0.12)' : 'rgba(255,77,77,0.22)'};color:${s.status === 'PASS' ? '#7ff0a8' : '#ff9494'};">${s.label}: ${s.status}</span>`
          )
          .join('')}
      </div>
      <div class="dev-log-list" style="max-height:170px;" id="dmd-clr-list">
        ${
          clr.failures.length === 0
            ? `<div class="dev-log-entry info">ALL 17 SECTORS & ${clr.recordAudit.totalInspected} STORYTELLING OBJECTS PASS: 0 floating, 0 clipping, 0 doorway/window blockers, Cell A (Vance) & Cell B (Julian) 100% unobstructed across all ${clr.totalPassagesInspected} inspected passages.</div>`
            : clr.failures
                .map(
                  (f) => `
              <div class="dev-log-entry ${f.severity === 'critical' ? 'error' : 'warn'}" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span>[${f.kind.toUpperCase()}][${f.sector.toUpperCase()}] <b>${f.objectName}</b> -> ${f.passageLabel} (${f.x}, ${f.y}, ${f.z})</span>
                <button class="dev-btn sm" data-clr-inspect="${f.inspectPos.x},${f.inspectPos.z},${f.inspectPos.yaw}">INSPECT</button>
              </div>
            `
                )
                .join('')
        }
      </div>
      <div class="dev-log-list" style="max-height:140px;margin-top:6px;" id="dmd-rec-list">
        ${clr.recordAudit.items
          .map(
            (r) => `
          <div class="dev-log-entry ${r.status === 'PASS' ? 'info' : 'error'}" style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px;">
            <span>[${r.status}][${r.sector.toUpperCase()}] <b>${r.code}</b> — gap:${r.gapMeters !== null ? `${r.gapMeters.toFixed(3)}m` : 'N/A'} cov:${Math.round(r.supportCoverage * 100)}% ${r.issues.length > 0 ? `• ${r.issues.join(' | ')}` : `• grounded on ${r.supportName.slice(0, 38)}`}</span>
            <button class="dev-btn sm" data-clr-inspect="${r.inspectPos.x},${r.inspectPos.z},${r.inspectPos.yaw}">INSPECT</button>
          </div>
        `
          )
          .join('')}
      </div>
    `;
    wrap.appendChild(clrCard);

    // 1. Automated Map Validation Pass
    const valCard = document.createElement('div');
    valCard.className = 'dev-card';
    const statusColor = rep.errors === 0 ? '#45d178' : '#ff4d4d';
    const statusText = rep.errors === 0
      ? `PASS — 0 ERRORS (${rep.warnings} WARNINGS)`
      : `${rep.errors} ERRORS • ${rep.warnings} WARNINGS`;
    valCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">AUTOMATED MAP VALIDATION — <span style="color:${statusColor};">${statusText}</span></div>
          <div class="dq-status" style="font-size:11px;">Last audit ${rep.timestamp} • Sectors: ${rep.stats.sectorsReachable}/${rep.stats.sectorsAudited} reachable • Interactables: ${rep.stats.interactablesAccessible}/${rep.stats.interactablesTotal} accessible • Windows: ${rep.stats.windowsValid}/${rep.stats.windowsTotal} • Hound Spawns: ${rep.stats.houndSpawnsValid}/${rep.stats.houndSpawnsTotal}</div>
        </div>
        <button class="dev-btn accent" id="dmd-run-val">RUN MAP VALIDATION</button>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:8px;font-size:11px;color:#b4c0ca;">
        <span>Collision: <b>${rep.byCategory.collision}</b></span>
        <span>Floating: <b>${rep.byCategory.floating}</b></span>
        <span>Intersections: <b>${rep.byCategory.intersection}</b></span>
        <span>Doorways: <b>${rep.byCategory.doorway}</b></span>
        <span>Interactions: <b>${rep.byCategory.interaction}</b></span>
        <span>Overlaps: <b>${rep.byCategory.overlap}</b></span>
        <span>Spawns: <b>${rep.byCategory.spawn}</b></span>
        <span>Nav: <b>${rep.byCategory.navigation}</b></span>
        <span>Bounds: <b>${rep.byCategory.bounds}</b></span>
      </div>
      <div class="dev-log-list" style="max-height:150px;" id="dmd-issue-list">
        ${
          rep.issues.length === 0
            ? '<div class="dev-log-entry info">All automated checks passed: 0 missing colliders, 0 floating objects, 0 doorway blockers, 0 invalid spawns, all 17 sectors connected.</div>'
            : rep.issues
                .map(
                  (iss) => `
              <div class="dev-log-entry ${iss.severity === 'error' ? 'error' : 'warn'}" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span>[${iss.category.toUpperCase()}][${iss.zone.toUpperCase()}] ${iss.message} (${iss.x}, ${iss.z})</span>
                <button class="dev-btn sm" data-iss-tp="${iss.x},${iss.z}">TP</button>
              </div>
            `
                )
                .join('')
        }
      </div>
    `;
    wrap.appendChild(valCard);

    // 2. Collision, Placement, Interaction & Movement Visualization
    const mov = this.bridge.getDevMovementState();
    const visCard = document.createElement('div');
    visCard.className = 'dev-card';
    visCard.innerHTML = `
      <div class="dev-card-title">COLLISION, PLACEMENT, INTERACTION &amp; MOVEMENT TOOLS</div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <button class="dev-btn ${mov.flightMode ? 'on' : 'accent'}" id="dmd-flight">FLIGHT MODE: ${mov.flightMode ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${mov.noclipMode ? 'on' : 'accent'}" id="dmd-noclip">NOCLIP MODE: ${mov.noclipMode ? 'ON' : 'OFF'}</button>
        <button class="dev-btn" id="dmd-safe-ground">SNAP SAFE GROUND</button>
      </div>
      <div class="dev-row-wrap">
        <button class="dev-btn ${mVis.colliders ? 'on' : ''}" id="dmd-vis-col">COLLISION BOUNDARIES (WALLS / RAILINGS / MACHINES / BUILDABLES): ${mVis.colliders ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${mVis.placementIssues ? 'on' : ''}" id="dmd-vis-iss">PLACEMENT &amp; FLOATING ISSUE BEACONS: ${mVis.placementIssues ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${mVis.interactions ? 'on' : ''}" id="dmd-vis-int">INTERACTION RANGES &amp; ACCESSIBILITY: ${mVis.interactions ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${mVis.doorwayZones ? 'on' : ''}" id="dmd-vis-door">DOORWAY &amp; WINDOW CLEARANCE ZONES: ${mVis.doorwayZones ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${mVis.navPaths ? 'on' : ''}" id="dmd-vis-nav">ZOMBIE NAV PATHS: ${mVis.navPaths ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${dVis.navBounds ? 'on' : ''}" id="dmd-vis-grid">BLOCKED NAV GRID: ${dVis.navBounds ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${dVis.spawns ? 'on' : ''}" id="dmd-vis-spawns">SPAWN MARKERS: ${dVis.spawns ? 'ON' : 'OFF'}</button>
      </div>
    `;
    wrap.appendChild(visCard);

    // 2b. Live Interactable Object State Inspector (closest 12 objects)
    const nearbyInter = this.bridge.inspectNearbyInteractables().slice(0, 12);
    const inspCard = document.createElement('div');
    inspCard.className = 'dev-card';
    inspCard.innerHTML = `
      <div class="dev-card-title">INTERACTABLE OBJECT INSPECTOR (NEAREST ${nearbyInter.length} REGISTERED OBJECTS)</div>
      <div class="dev-log-list" style="max-height:170px;">
        ${nearbyInter
          .map(
            (it) => `
          <div class="dev-log-entry ${it.selected ? 'info' : !it.registered || (it.inRange && !it.hasLineOfSight) ? 'warn' : ''}" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span>${it.selected ? '▶ ' : ''}[${it.kind.toUpperCase()}] <b>${it.label}</b> (${it.distance.toFixed(1)}m / ${it.range.toFixed(1)}m) • REG:${it.registered ? 'YES' : 'NO'} • LOS:${it.hasLineOfSight ? 'OK' : 'BLOCKED'} • ${it.status}</span>
            <button class="dev-btn sm" data-insp-tp="${it.x},${it.z}">TP</button>
          </div>
        `
          )
          .join('')}
      </div>
    `;
    wrap.appendChild(inspCard);

    // 3. Player Floor Alignment & Navigation Testing
    const navCard = document.createElement('div');
    navCard.className = 'dev-card';
    navCard.innerHTML = `
      <div class="dev-card-title">FLOOR ALIGNMENT &amp; NAVIGATION TESTING — ZONE: ${align.zone.toUpperCase()} (${align.x.toFixed(2)}, Y:${align.y.toFixed(2)}, Z:${align.z.toFixed(2)} | FLOOR:${align.floorY.toFixed(2)}m)</div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <button class="dev-btn accent" id="dmd-spawn-z">SPAWN TEST ZOMBIE HERE</button>
        <button class="dev-btn" id="dmd-spawn-h">SPAWN TEST EMBER HOUND</button>
        <button class="dev-btn" id="dmd-unlock-all">UNLOCK ALL DOORS (FULL NAV TEST)</button>
        <button class="dev-btn danger" id="dmd-clear-z">CLEAR TEST ENEMIES</button>
        <button class="dev-btn danger" id="dmd-reset-map">RESET MAP &amp; OBJECTS</button>
      </div>
      <div class="dev-row-wrap">
        ${TELEPORT_LOCATIONS.map((l) => `<button class="dev-btn sm" data-md-tp="${l.id}">${l.label}</button>`).join('')}
      </div>
    `;
    wrap.appendChild(navCard);

    // 4. Manual Visual Inspection Checklist
    const checkCard = document.createElement('div');
    checkCard.className = 'dev-card';
    const doneCount = this.manualChecklist.filter((c) => c.checked).length;
    checkCard.innerHTML = `
      <div class="dev-card-title">MANUAL VISUAL INSPECTION CHECKLIST (${doneCount}/${this.manualChecklist.length} VERIFIED)</div>
      <div class="dev-section-stack" style="gap:4px;">
        ${this.manualChecklist
          .map(
            (item) => `
          <label class="dev-quest-row" style="padding:5px 8px;cursor:pointer;justify-content:flex-start;gap:10px;">
            <input type="checkbox" data-mc-id="${item.id}" ${item.checked ? 'checked' : ''}>
            <span style="font-size:12px;"><b>[${item.area}]</b> ${item.label}</span>
          </label>
        `
          )
          .join('')}
      </div>
    `;
    wrap.appendChild(checkCard);

    this.bodyEl.appendChild(wrap);

    // Wire events
    document.getElementById('dmd-run-clr')?.addEventListener('click', () => {
      this.lastClearanceReport = this.bridge.runEnvironmentClearanceAudit();
      this.log(
        this.lastClearanceReport.passed ? 'info' : 'warn',
        'CLEARANCE',
        `Clearance Audit [${this.lastClearanceReport.passed ? 'PASS' : 'FAIL'}]: ${this.lastClearanceReport.totalPassagesInspected} passages across ${this.lastClearanceReport.sectorsAudited} sectors — ${this.lastClearanceReport.criticalFailures} critical, ${this.lastClearanceReport.warnings} warnings.`
      );
      this.renderActiveTab();
    });
    document.getElementById('dmd-clr-overlay')?.addEventListener('click', () => {
      const next = !this.bridge.getClearanceAuditOverlayEnabled();
      this.bridge.setClearanceAuditOverlayEnabled(next);
      this.log('info', 'CLEARANCE', `3D Clearance Volumes Overlay ${next ? 'ENABLED' : 'DISABLED'}`);
      this.renderActiveTab();
    });
    clrCard.querySelectorAll('[data-clr-inspect]').forEach((el) => {
      el.addEventListener('click', () => {
        const [xStr, zStr, yawStr] = ((el as HTMLElement).dataset.clrInspect || '0,0,0').split(',');
        this.bridge.setClearanceAuditOverlayEnabled(true);
        this.bridge.teleportToCoords(Number(xStr) || 0, Number(zStr) || 0, Number(yawStr) || 0);
        this.bridge.closeDevPanel();
      });
    });

    document.getElementById('dmd-run-val')?.addEventListener('click', () => {
      this.lastMapReport = this.bridge.runMapValidation();
      this.log(
        this.lastMapReport.errors === 0 ? 'info' : 'warn',
        'MAP-VAL',
        `Validation complete: ${this.lastMapReport.errors} errors, ${this.lastMapReport.warnings} warnings across ${this.lastMapReport.stats.sectorsAudited} sectors.`
      );
      this.renderActiveTab();
    });
    valCard.querySelectorAll('[data-iss-tp]').forEach((el) => {
      el.addEventListener('click', () => {
        const [xStr, zStr] = ((el as HTMLElement).dataset.issTp || '0,0').split(',');
        this.bridge.teleportToCoords(Number(xStr) || 0, Number(zStr) || 0, 0);
        this.bridge.closeDevPanel();
      });
    });

    document.getElementById('dmd-flight')?.addEventListener('click', () => {
      const cur = this.bridge.getDevMovementState();
      this.bridge.setFlightMode(!cur.flightMode);
      this.log('info', 'MOVEMENT', `Flight Mode ${!cur.flightMode ? 'ENABLED' : 'DISABLED'}`);
      this.renderActiveTab();
    });
    document.getElementById('dmd-noclip')?.addEventListener('click', () => {
      const cur = this.bridge.getDevMovementState();
      this.bridge.setNoclipMode(!cur.noclipMode);
      this.log('info', 'MOVEMENT', `Noclip Mode ${!cur.noclipMode ? 'ENABLED' : 'DISABLED'}`);
      this.renderActiveTab();
    });
    document.getElementById('dmd-safe-ground')?.addEventListener('click', () => {
      this.bridge.snapToSafeGround();
      this.renderActiveTab();
    });
    inspCard.querySelectorAll('[data-insp-tp]').forEach((el) => {
      el.addEventListener('click', () => {
        const [xStr, zStr] = ((el as HTMLElement).dataset.inspTp || '0,0').split(',');
        this.bridge.teleportToCoords((Number(xStr) || 0) + 1.1, (Number(zStr) || 0) + 1.1, 0);
        this.bridge.closeDevPanel();
      });
    });

    document.getElementById('dmd-vis-col')?.addEventListener('click', () => {
      this.bridge.setMapDebugVisFlag('colliders', !mVis.colliders);
      this.renderActiveTab();
    });
    document.getElementById('dmd-vis-iss')?.addEventListener('click', () => {
      this.bridge.setMapDebugVisFlag('placementIssues', !mVis.placementIssues);
      this.renderActiveTab();
    });
    document.getElementById('dmd-vis-int')?.addEventListener('click', () => {
      this.bridge.setMapDebugVisFlag('interactions', !mVis.interactions);
      this.renderActiveTab();
    });
    document.getElementById('dmd-vis-door')?.addEventListener('click', () => {
      this.bridge.setMapDebugVisFlag('doorwayZones', !mVis.doorwayZones);
      this.renderActiveTab();
    });
    document.getElementById('dmd-vis-nav')?.addEventListener('click', () => {
      this.bridge.setMapDebugVisFlag('navPaths', !mVis.navPaths);
      this.renderActiveTab();
    });
    document.getElementById('dmd-vis-grid')?.addEventListener('click', () => {
      this.bridge.setDebugVisFlag('navBounds', !dVis.navBounds);
      this.renderActiveTab();
    });
    document.getElementById('dmd-vis-spawns')?.addEventListener('click', () => {
      this.bridge.setDebugVisFlag('spawns', !dVis.spawns);
      this.renderActiveTab();
    });

    document.getElementById('dmd-spawn-z')?.addEventListener('click', () => {
      this.bridge.spawnDevEnemies('standard', 2, 'front');
      this.log('info', 'MAP-NAV', `Spawned 2 test zombies in ${align.zone}`);
    });
    document.getElementById('dmd-spawn-h')?.addEventListener('click', () => {
      this.bridge.spawnDevEnemies('ember_hound', 1, 'hound_spawn');
      this.log('info', 'MAP-NAV', 'Spawned 1 test Ember Hound via lightning spawn');
    });
    document.getElementById('dmd-unlock-all')?.addEventListener('click', () => {
      this.bridge.unlockAllDoors();
      this.lastMapReport = this.bridge.runMapValidation();
      this.renderActiveTab();
    });
    document.getElementById('dmd-clear-z')?.addEventListener('click', () => {
      this.bridge.clearAllEnemies();
    });
    document.getElementById('dmd-reset-map')?.addEventListener('click', () => {
      this.bridge.clearAllEnemies();
      this.bridge.resetMapState();
      this.lastMapReport = this.bridge.runMapValidation();
      this.renderActiveTab();
    });
    navCard.querySelectorAll('[data-md-tp]').forEach((el) => {
      el.addEventListener('click', () => {
        this.bridge.teleportToLocation((el as HTMLElement).dataset.mdTp!);
        this.renderActiveTab();
      });
    });
    checkCard.querySelectorAll('[data-mc-id]').forEach((el) => {
      el.addEventListener('change', () => {
        const id = (el as HTMLInputElement).dataset.mcId!;
        const item = this.manualChecklist.find((c) => c.id === id);
        if (item) item.checked = (el as HTMLInputElement).checked;
        this.renderActiveTab();
      });
    });
  }

  // =========================================================================
  // TAB 6: DEDICATED QUEST TESTING (EASY / MEDIUM)
  // =========================================================================
  private renderQuestsTab(): void {
    const echo = this.bridge.getProjectEchoState();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    const statusText = echo.completed
      ? 'COMPLETED (+500 PTS AWARDED)'
      : echo.started
        ? echo.cluesFoundCount >= echo.totalClues
          ? `READY TO COMPLETE (${echo.cluesFoundCount}/${echo.totalClues}) — RETURN TO TERMINAL`
          : `ACTIVE — CLUES ${echo.cluesFoundCount}/${echo.totalClues}`
        : 'INACTIVE (NOT STARTED)';
    const statusColor = echo.completed ? '#4ef2c8' : echo.started ? '#f4a236' : '#8899aa';

    const echoCard = document.createElement('div');
    echoCard.className = 'dev-card';
    echoCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">[EASY] PROJECT ECHO — ${echo.cluesFoundCount}/${echo.totalClues} CLUES</div>
          <div class="dq-status" style="color:${statusColor};">Status: ${statusText} • Reward: +500 PTS &amp; Match Record</div>
        </div>
        <div class="dev-row-wrap">
          <button class="dev-btn sm accent" id="dev-echo-start">START PROJECT ECHO</button>
          <button class="dev-btn sm" id="dev-echo-tp-term">TP TERMINAL</button>
          <button class="dev-btn sm" id="dev-echo-complete">COMPLETE QUEST</button>
          <button class="dev-btn sm danger" id="dev-echo-reset">RESET QUEST</button>
        </div>
      </div>
      <div class="dev-section-stack" style="gap:4px;">
        ${echo.clues
          .map(
            (clue, idx) => `
          <div class="dev-quest-row" style="padding:5px 8px;">
            <div>
              <div class="dq-title" style="font-size:12px;">${idx + 1}. ${clue.label} <span style="opacity:0.7;">[${clue.zone.toUpperCase()}]</span></div>
              <div class="dq-status" style="font-size:11px;color:${clue.found ? '#45d178' : '#f4a236'};">${clue.found ? 'DISCOVERED' : 'PENDING'}</div>
            </div>
            <div class="dev-row-wrap">
              <button class="dev-btn sm" data-tp-x="${clue.x}" data-tp-z="${clue.z}" data-tp-yaw="${clue.yaw}">TP</button>
              <button class="dev-btn sm accent" data-echo-clue="${clue.id}" ${clue.found ? 'disabled' : ''}>${clue.found ? 'DONE' : 'COMPLETE CLUE'}</button>
            </div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
    wrap.appendChild(echoCard);

    const bb = this.bridge.getBlackboxState();
    const bbStatusColor = bb.completed ? '#4ef2c8' : bb.started ? '#f4a236' : '#8899aa';
    const medCard = document.createElement('div');
    medCard.className = 'dev-card';
    medCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">[MEDIUM] PROJECT ECHO: BLACKBOX — STAGE ${bb.stage}/6</div>
          <div class="dq-status" style="color:${bbStatusColor};">Status: ${bb.stageLabel}</div>
          <div class="dq-status" style="font-size:11px;opacity:0.85;">
            Prereqs: Easy Echo ${bb.easyEchoCompleted ? 'DONE' : 'PENDING'} • Main Power ${bb.powerOn ? 'ON' : 'OFF'} •
            [DEV ONLY] Match Freq: <strong style="color:#ffcb6b;">${bb.frequencySolution.join('-')}</strong> •
            Dials: ${bb.dialInputs.join('-')}
          </div>
        </div>
        <div class="dev-row-wrap">
          <button class="dev-btn sm accent" id="dev-bb-start">START BLACKBOX</button>
          <button class="dev-btn sm" id="dev-bb-defense">TEST UPLOAD DEFENSE</button>
          <button class="dev-btn sm" id="dev-bb-complete">COMPLETE BLACKBOX</button>
          <button class="dev-btn sm danger" id="dev-bb-reset">RESET BLACKBOX</button>
        </div>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:8px;gap:4px;">
        <button class="dev-btn sm" data-bb-jump="1">JUMP S1/S2 (TAPES)</button>
        <button class="dev-btn sm" data-bb-jump="2">JUMP S3 (FREQ)</button>
        <button class="dev-btn sm" data-bb-jump="3">JUMP S4 (VALVES)</button>
        <button class="dev-btn sm" data-bb-jump="4">JUMP S5 (UPLOAD)</button>
        <button class="dev-btn sm" data-bb-jump="5">JUMP S6 (FINAL)</button>
      </div>
      <div class="dev-section-stack" style="gap:4px;">
        <div class="dev-quest-row" style="padding:5px 8px;">
          <div class="dq-title" style="font-size:11px;">STAGE 2 TAPES (${bb.tapesCollected.length}/3) &amp; DECK ${bb.tapesLoaded ? '[DECODED]' : '[PENDING]'}</div>
          <div class="dev-row-wrap">
            ${bb.tapes
              .map(
                (t, i) =>
                  `<button class="dev-btn sm" data-tp-x="${t.x}" data-tp-z="${t.z}" data-tp-yaw="${t.yaw}">TP T${i + 1}${t.collected ? ' ✓' : ''}</button>`
              )
              .join('')}
            <button class="dev-btn sm" data-tp-x="${bb.tapeDeckPos.x}" data-tp-z="${bb.tapeDeckPos.z}" data-tp-yaw="${bb.tapeDeckPos.yaw}">TP DECK</button>
          </div>
        </div>
        <div class="dev-quest-row" style="padding:5px 8px;">
          <div class="dq-title" style="font-size:11px;">STAGE 3 GAUGES &amp; CONSOLE ${bb.frequencyCalibrated ? '[LOCKED]' : '[PENDING]'}</div>
          <div class="dev-row-wrap">
            ${bb.gauges
              .map(
                (g, i) =>
                  `<button class="dev-btn sm" data-tp-x="${g.x}" data-tp-z="${g.z}" data-tp-yaw="${g.yaw}">TP G${i + 1} (${g.digit})</button>`
              )
              .join('')}
            <button class="dev-btn sm" data-tp-x="${bb.freqConsolePos.x}" data-tp-z="${bb.freqConsolePos.z}" data-tp-yaw="${bb.freqConsolePos.yaw}">TP CONSOLE</button>
          </div>
        </div>
        <div class="dev-quest-row" style="padding:5px 8px;">
          <div class="dq-title" style="font-size:11px;">STAGE 4 VALVES (${bb.valvesActivated.length}/3${bb.valveTimerActive ? ` • ${Math.ceil(bb.valveTimerRemaining)}s` : ''})</div>
          <div class="dev-row-wrap">
            ${bb.valves
              .map(
                (v, i) =>
                  `<button class="dev-btn sm" data-tp-x="${v.x}" data-tp-z="${v.z}" data-tp-yaw="${v.yaw}">TP V${i + 1}${v.activated ? ' ✓' : ''}</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="dev-quest-row" style="padding:5px 8px;">
          <div class="dq-title" style="font-size:11px;">STAGE 5 UPLOAD (${Math.round(bb.uploadProgress)}s / ${bb.uploadDuration}s${bb.uploadPaused ? ' • PAUSED' : ''})</div>
          <div class="dev-row-wrap">
            <button class="dev-btn sm" data-tp-x="${bb.uploadConsolePos.x}" data-tp-z="${bb.uploadConsolePos.z}" data-tp-yaw="${bb.uploadConsolePos.yaw}">TP UPLOAD CONSOLE</button>
          </div>
        </div>
        <div class="dev-quest-row" style="padding:5px 8px;">
          <div class="dq-title" style="font-size:11px;">CO-OP QUEST VALIDATION (1–4P)</div>
          <div class="dev-row-wrap">
            <button class="dev-btn sm" data-bb-sim="1">SIM 1P</button>
            <button class="dev-btn sm" data-bb-sim="2">SIM 2P</button>
            <button class="dev-btn sm" data-bb-sim="3">SIM 3P</button>
            <button class="dev-btn sm" data-bb-sim="4">SIM 4P</button>
          </div>
        </div>
        <div id="dev-bb-sim-out" class="dq-status" style="font-size:11px;color:#88d8f0;"></div>
      </div>
    `;
    wrap.appendChild(medCard);

    const xr9q = this.bridge.getXr9UpgradeQuestState();
    const xr9Sync = this.bridge.getXr9UpgradeQuestSync();
    const xr9Card = document.createElement('div');
    xr9Card.className = 'dev-card';
    xr9Card.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">[PROTOCOL: GENESIS] XR-9 FOUR-PATH UPGRADE QUESTS</div>
          <div class="dq-status" style="color:${xr9q.completed ? '#4ef2c8' : xr9q.selectedPath ? '#6ce8ff' : '#8899aa'};">
            Path: ${xr9q.selectedPath ? xr9q.selectedPath.toUpperCase() : 'NONE'} • ${xr9q.activeStepProgressText} • ${xr9q.activeStepTitle}
          </div>
          <div class="dq-status" style="font-size:11px;opacity:0.85;">
            Location: ${xr9q.activeStepLocation} • Harvesters: BKH-01 ${xr9Sync.harvestersCompleted.harvester_research ? '✓' : '—'} | BKH-02 ${xr9Sync.harvestersCompleted.harvester_reactor ? '✓' : '—'} | BKH-03 ${xr9Sync.harvestersCompleted.harvester_testing ? '✓' : '—'} • Team Upgraded: ${xr9Sync.teamUpgradedCount}
          </div>
        </div>
        <div class="dev-row-wrap">
          <button class="dev-btn sm" id="dev-xr9q-tp-wb">TP WORKBENCH</button>
          <button class="dev-btn sm" id="dev-xr9q-tp-obj">TP OBJECTIVE</button>
          <button class="dev-btn sm accent" id="dev-xr9q-adv">ADVANCE STEP</button>
          <button class="dev-btn sm" id="dev-xr9q-harv">CHARGE HARVESTER</button>
          <button class="dev-btn sm accent" id="dev-xr9q-complete">COMPLETE UPGRADE</button>
          <button class="dev-btn sm danger" id="dev-xr9q-reset">RESET QUEST</button>
        </div>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:6px;gap:4px;">
        <button class="dev-btn sm" data-xr9-path="borealis">START BOREALIS</button>
        <button class="dev-btn sm" data-xr9-path="voltaic">START VOLTAIC</button>
        <button class="dev-btn sm" data-xr9-path="helios">START HELIOS</button>
        <button class="dev-btn sm" data-xr9-path="singularity">START SINGULARITY</button>
        <button class="dev-btn sm accent" id="dev-xr9q-validate">RUN 1-4P QUEST VALIDATION</button>
      </div>
      <div id="dev-xr9q-val-out" class="dq-status" style="font-size:11px;color:#6ce8ff;"></div>
    `;
    wrap.appendChild(xr9Card);

    const gen = this.bridge.getProtocolGenesisState();
    const genColor = gen.stage >= 6 ? '#4ef2c8' : gen.stage >= 4 ? '#ff6b57' : gen.activated ? '#f4a236' : '#8899aa';
    const genesisCard = document.createElement('div');
    genesisCard.className = 'dev-card';
    genesisCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">[HARD] PROTOCOL: GENESIS — ${gen.stageCode} (${gen.stageTitle})</div>
          <div class="dq-status" style="color:${genColor};">${gen.objectiveText}</div>
          <div class="dq-status" style="font-size:11px;opacity:0.85;">
            Prereqs: Power ${gen.prerequisites.powerOn ? 'ON' : 'OFF'} • Easy Echo ${gen.prerequisites.easyEchoCompleted ? 'DONE' : 'PENDING'} • Blackbox ${gen.prerequisites.mediumBlackboxCompleted ? 'DONE' : 'PENDING'} |
            Harvesters ${gen.progress.harvestersCompletedCount}/3 • Team XR-9 Upgraded: ${gen.progress.teamHasUpgradedXr9 ? 'YES' : 'NO'} • Boss AI Spawned: ${gen.bossSpawned ? 'YES' : 'NO (LOCKED 6.7.6)'}
          </div>
        </div>
        <div class="dev-row-wrap">
          <button class="dev-btn sm accent" id="dev-gen-prereqs">GRANT PREREQS</button>
          <button class="dev-btn sm" id="dev-gen-tp-term">TP SLZ TERMINAL</button>
          <button class="dev-btn sm" id="dev-gen-tp-stage">TP TESTING CONSOLE</button>
          <button class="dev-btn sm" id="dev-gen-skip-dlg">SKIP DIALOGUE</button>
          <button class="dev-btn sm danger" id="dev-gen-reset">RESET GENESIS</button>
        </div>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:6px;gap:4px;">
        <button class="dev-btn sm" data-gen-stage="1">S1: DEBRIEF</button>
        <button class="dev-btn sm" data-gen-stage="2">S2: STABILIZE PREP</button>
        <button class="dev-btn sm" data-gen-stage="3">S3: ROUTING READY</button>
        <button class="dev-btn sm" data-gen-stage="4">S4: THORNE BETRAYAL</button>
        <button class="dev-btn sm" data-gen-stage="5">S5: PREP WINDOW</button>
        <button class="dev-btn sm" data-gen-stage="6">S6: STAGED</button>
        <button class="dev-btn sm accent" id="dev-gen-validate">RUN GENESIS VALIDATION</button>
      </div>
      <div id="dev-gen-val-out" class="dq-status" style="font-size:11px;color:#4ef2c8;"></div>
    `;
    wrap.appendChild(genesisCard);

    const ovl = this.bridge.getOverloadedStateDev();
    const ovlColor = ovl.sanctumUnlocked ? '#4ef2c8' : ovl.stage === 'active' ? '#ff8c24' : ovl.stage === 'transforming' ? '#ff6b57' : '#8899aa';
    const overloadedCard = document.createElement('div');
    overloadedCard.className = 'dev-card';
    overloadedCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">[PHASE 6.7.7] VANCE — THE OVERLOADED (${ovl.stage.toUpperCase()})</div>
          <div class="dq-status" style="color:${ovlColor};">
            HP: ${ovl.bossHealth.toLocaleString()} / ${ovl.bossMaxHealth.toLocaleString()} (${ovl.playerCount}P) • Phase: ${ovl.bossPhaseName ?? 'IDLE'} • Instability: ${ovl.instabilityActive ? 'EXPOSED (' + ovl.instabilityRemainingSec + 's)' : 'SHIELDED'}
          </div>
          <div class="dq-status" style="font-size:11px;opacity:0.85;">
            Attack: ${ovl.activeAttackId ?? 'NONE'} (${ovl.attackState}) • Hazard Zones: ${ovl.activeHazardZones.length} • Sanctum Unlocked: ${ovl.sanctumUnlocked ? 'YES' : 'SEALED'} • Defeat Lockout: ${ovl.defeatedPermanently ? 'LOCKED' : 'NO'}
          </div>
        </div>
        <div class="dev-row-wrap">
          <button class="dev-btn sm accent" id="dev-ovl-start">START TRANSFORM</button>
          <button class="dev-btn sm" id="dev-ovl-finish-tr">SKIP TRANSFORM</button>
          <button class="dev-btn sm danger" id="dev-ovl-defeat">DEFEAT VANCE</button>
          <button class="dev-btn sm danger" id="dev-ovl-reset">RESET BOSS</button>
        </div>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:6px;gap:4px;">
        <button class="dev-btn sm" id="dev-ovl-surge">FORCE SURGE</button>
        <button class="dev-btn sm" id="dev-ovl-charge">FORCE CHARGE</button>
        <button class="dev-btn sm" id="dev-ovl-instab">EXPOSE NODES</button>
        <button class="dev-btn sm accent" id="dev-ovl-validate">RUN 6.7.7 QA SUITE</button>
      </div>
      <div id="dev-ovl-val-out" class="dq-status" style="font-size:11px;color:#4ef2c8;"></div>
    `;
    wrap.appendChild(overloadedCard);

    const asc = this.bridge.getAscendantStateDev();
    const ascColor = asc.mainEasterEggCompletionReady ? '#4ef2c8' : asc.stage === 'active' ? '#52e8ff' : asc.stage === 'transforming' ? '#ff9f43' : '#8899aa';
    const ascendantCard = document.createElement('div');
    ascendantCard.className = 'dev-card';
    ascendantCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">[PHASE 6.7.8] DR. ARIS THORNE — ASCENDANT (${asc.stage.toUpperCase()})</div>
          <div class="dq-status" style="color:${ascColor};">
            HP: ${asc.bossHealth.toLocaleString()} / ${asc.bossMaxHealth.toLocaleString()} (${asc.playerCount}P) • Phase ${asc.bossPhaseCode}: ${asc.bossPhaseName ?? 'IDLE'} • LOD: ${asc.activeLod.toUpperCase()}
          </div>
          <div class="dq-status" style="font-size:11px;opacity:0.85;">
            Shield: ${asc.shieldActive ? Math.round(asc.shieldIntegrity) + '%' : 'BROKEN'} • Tethered: ${asc.tetheredToPylon ? 'YES' : 'NO'} • Relays: ${asc.relaysActivatedCount}/2 • Core Window: ${asc.coreWindowActive ? asc.coreWindowRemainingSec + 's' : 'CLOSED'} • Completion-Ready: ${asc.mainEasterEggCompletionReady ? 'YES' : 'NO'}
          </div>
        </div>
        <div class="dev-row-wrap">
          <button class="dev-btn sm" id="dev-asc-tp">TP SANCTUM</button>
          <button class="dev-btn sm accent" id="dev-asc-start">START ASCENDANT</button>
          <button class="dev-btn sm" id="dev-asc-skip-tr">SKIP TRANSFORM</button>
          <button class="dev-btn sm danger" id="dev-asc-defeat">DEFEAT THORNE</button>
          <button class="dev-btn sm danger" id="dev-asc-reset">RESET ASCENDANT</button>
        </div>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:6px;gap:4px;">
        <button class="dev-btn sm" id="dev-asc-p0">PHASE A</button>
        <button class="dev-btn sm" id="dev-asc-p1">PHASE B</button>
        <button class="dev-btn sm" id="dev-asc-p2">PHASE C</button>
        <button class="dev-btn sm" id="dev-asc-shield">BREAK SHIELD</button>
        <button class="dev-btn sm" id="dev-asc-final">25% TETHER</button>
        <button class="dev-btn sm" id="dev-asc-rnw">RELAY A</button>
        <button class="dev-btn sm" id="dev-asc-rse">RELAY B</button>
        <button class="dev-btn sm accent" id="dev-asc-validate">RUN 6.7.8 QA SUITE</button>
      </div>
      <div id="dev-asc-val-out" class="dq-status" style="font-size:11px;color:#4ef2c8;"></div>
    `;
    wrap.appendChild(ascendantCard);

    const fc = this.bridge.getFinalChoiceStateDev();
    const fcColor =
      fc.phase === 'completed_story' || fc.phase === 'resumed_survival'
        ? '#4ef2c8'
        : fc.phase === 'choosing' || fc.phase === 'cinematic'
          ? '#6ce8ff'
          : fc.prerequisitesMet
            ? '#ffbe55'
            : '#8899aa';
    const fcReward = fc.lastLocalReward;
    const fcRewardText = fcReward
      ? `Last Reward: +${fcReward.totalBonusPoints} PTS${fcReward.grantedStims.length ? ` • +${fcReward.grantedStims.length} Stims (${fcReward.grantedStims.join(', ')})` : ''}${fcReward.grantMaxAmmo ? ' • MAX AMMO (+2,500 FULL-PERK BONUS)' : ''}`
      : 'Last Reward: NONE';
    const finalChoiceCard = document.createElement('div');
    finalChoiceCard.className = 'dev-card';
    finalChoiceCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div class="dev-card-title" style="margin:0;">[PHASE 6.7.9] THE FINAL CHOICE (${fc.phase.toUpperCase()})</div>
          <div class="dq-status" style="color:${fcColor};">
            Prereqs: ${fc.prerequisitesMet ? 'ALL MET' : 'LOCKED'} • Outcome: ${fc.selectedOutcome ? fc.selectedOutcome.toUpperCase() : 'UNDECIDED'} • SLZ Sealed: ${fc.subLevelZeroSealed ? 'YES' : 'NO'} • Julian Safe Room: ${fc.julianInSafeRoom ? 'YES' : 'NO'}
          </div>
          <div class="dq-status" style="font-size:11px;opacity:0.88;">
            Badge: ${fc.completionRecord.completed ? fc.completionRecord.badgeLabel : 'NOT EARNED'} (Completions: ${fc.completionRecord.completionsCount}) • ${fcRewardText}
          </div>
        </div>
        <div class="dev-row-wrap">
          <button class="dev-btn sm" id="dev-fc-ready">SET COMPLETION-READY</button>
          <button class="dev-btn sm accent" id="dev-fc-open-solo">OPEN SOLO CHOICE</button>
          <button class="dev-btn sm" id="dev-fc-open-coop">OPEN 20s CO-OP VOTE</button>
        </div>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:6px;gap:4px;">
        <button class="dev-btn sm accent" id="dev-fc-story">TEST COMPLETE STORY</button>
        <button class="dev-btn sm accent" id="dev-fc-survival">TEST CONTINUE SURVIVAL</button>
        <button class="dev-btn sm" id="dev-fc-skip-cine">FINISH CINEMATIC</button>
        <button class="dev-btn sm danger" id="dev-fc-reset">RESET MATCH CHOICE</button>
        <button class="dev-btn sm accent" id="dev-fc-validate">RUN 6.7.9 QA SUITE</button>
      </div>
      <div id="dev-fc-val-out" class="dq-status" style="font-size:11px;color:#4ef2c8;"></div>
    `;
    wrap.appendChild(finalChoiceCard);

    this.bodyEl.appendChild(wrap);

    wrap.querySelector('#dev-echo-start')?.addEventListener('click', () => {
      this.bridge.startProjectEcho();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-echo-tp-term')?.addEventListener('click', () => {
      const tp = echo.terminalPos;
      this.bridge.teleportToCoords(tp.x, tp.z, tp.yaw);
    });
    wrap.querySelector('#dev-echo-complete')?.addEventListener('click', () => {
      this.bridge.completeProjectEcho();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-echo-reset')?.addEventListener('click', () => {
      this.bridge.resetProjectEcho();
      this.renderActiveTab();
    });
    wrap.querySelectorAll('[data-echo-clue]').forEach((el) => {
      el.addEventListener('click', () => {
        const cid = (el as HTMLElement).dataset.echoClue as ProjectEchoClueId;
        if (cid) {
          this.bridge.completeProjectEchoClue(cid);
          this.renderActiveTab();
        }
      });
    });
    wrap.querySelector('#dev-bb-start')?.addEventListener('click', () => {
      this.bridge.startBlackboxDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-bb-defense')?.addEventListener('click', () => {
      this.bridge.testBlackboxUploadDefenseDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-bb-complete')?.addEventListener('click', () => {
      this.bridge.completeBlackboxDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-bb-reset')?.addEventListener('click', () => {
      this.bridge.resetBlackboxDev();
      this.renderActiveTab();
    });
    wrap.querySelectorAll('[data-bb-jump]').forEach((el) => {
      el.addEventListener('click', () => {
        const st = Number((el as HTMLElement).dataset.bbJump || 1);
        this.bridge.jumpBlackboxStageDev(st);
        this.renderActiveTab();
      });
    });
    wrap.querySelectorAll('[data-bb-sim]').forEach((el) => {
      el.addEventListener('click', () => {
        const count = Number((el as HTMLElement).dataset.bbSim || 1);
        const rep = this.bridge.runBlackboxCoopSimDev(count);
        const out = wrap.querySelector('#dev-bb-sim-out');
        if (out) {
          out.textContent = `${count}P (${rep.mode.toUpperCase()}): ${rep.passed ? 'ALL 14 CHECKS PASSED' : 'FAILED: ' + rep.notes.join('; ')} • Freq ${rep.frequencySolution.join('-')}`;
        }
        this.log(rep.passed ? 'info' : 'error', 'BLACKBOX', `Sim ${count}P: ${rep.passed ? 'PASS' : 'FAIL'}`);
      });
    });
    wrap.querySelectorAll('[data-xr9-path]').forEach((el) => {
      el.addEventListener('click', () => {
        const variant = (el as HTMLElement).dataset.xr9Path as import('./xr9Resonance').Xr9UpgradeVariant;
        if (variant) {
          this.bridge.selectXr9UpgradePathDev(variant);
          this.renderActiveTab();
        }
      });
    });
    wrap.querySelector('#dev-xr9q-adv')?.addEventListener('click', () => {
      this.bridge.advanceXr9UpgradeQuestDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-xr9q-harv')?.addEventListener('click', () => {
      this.bridge.completeAssignedHarvesterDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-xr9q-complete')?.addEventListener('click', () => {
      this.bridge.completeXr9UpgradeQuestDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-xr9q-reset')?.addEventListener('click', () => {
      this.bridge.resetXr9UpgradeQuestDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-xr9q-tp-obj')?.addEventListener('click', () => {
      this.bridge.teleportToXr9QuestObjectiveDev();
    });
    wrap.querySelector('#dev-xr9q-tp-wb')?.addEventListener('click', () => {
      this.bridge.teleportToXr9WorkbenchDev();
    });
    wrap.querySelector('#dev-xr9q-validate')?.addEventListener('click', () => {
      const rep = this.bridge.runXr9UpgradeQuestValidationDev();
      const out = wrap.querySelector('#dev-xr9q-val-out');
      if (out) {
        const count = Object.keys(rep.checks).length;
        out.textContent = rep.passed
          ? `PASS (${count}/${count} XR-9 1-4P Quest & Harvester Checks Passed)`
          : `FAIL: ${rep.notes.join('; ')}`;
      }
      this.log(rep.passed ? 'info' : 'error', 'XR-9 QUEST', `Validation: ${rep.passed ? 'PASS' : 'FAIL'}`);
    });
    wrap.querySelector('#dev-gen-prereqs')?.addEventListener('click', () => {
      this.bridge.grantGenesisPrerequisitesDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-gen-tp-term')?.addEventListener('click', () => {
      this.bridge.teleportToGenesisTerminalDev();
    });
    wrap.querySelector('#dev-gen-tp-stage')?.addEventListener('click', () => {
      this.bridge.teleportToGenesisEncounterConsoleDev();
    });
    wrap.querySelector('#dev-gen-skip-dlg')?.addEventListener('click', () => {
      this.bridge.skipGenesisDialogueDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-gen-reset')?.addEventListener('click', () => {
      this.bridge.resetProtocolGenesisDev();
      this.renderActiveTab();
    });
    wrap.querySelectorAll('[data-gen-stage]').forEach((el) => {
      el.addEventListener('click', () => {
        const st = Number((el as HTMLElement).dataset.genStage || 0) as import('./protocolGenesis').GenesisStage;
        this.bridge.jumpProtocolGenesisStageDev(st);
        this.renderActiveTab();
      });
    });
    wrap.querySelector('#dev-gen-validate')?.addEventListener('click', () => {
      const rep = this.bridge.runProtocolGenesisValidationDev();
      const out = wrap.querySelector('#dev-gen-val-out');
      if (out) {
        const count = Object.keys(rep.checks).length;
        out.textContent = rep.passed
          ? `PASS (${count}/${count} Protocol: Genesis Checks Passed)`
          : `FAIL: ${rep.notes.join('; ')}`;
      }
      this.log(rep.passed ? 'info' : 'error', 'GENESIS', `Validation: ${rep.passed ? 'PASS' : 'FAIL'}`);
    });
    wrap.querySelector('#dev-ovl-start')?.addEventListener('click', () => {
      this.bridge.startOverloadedEncounterDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-ovl-finish-tr')?.addEventListener('click', () => {
      this.bridge.finishOverloadedTransformDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-ovl-surge')?.addEventListener('click', () => {
      this.bridge.forceOverloadedBehaviorDev('containment_surge');
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-ovl-charge')?.addEventListener('click', () => {
      this.bridge.forceOverloadedBehaviorDev('overloaded_charge');
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-ovl-instab')?.addEventListener('click', () => {
      this.bridge.forceOverloadedBehaviorDev('containment_instability');
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-ovl-defeat')?.addEventListener('click', () => {
      this.bridge.defeatOverloadedDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-ovl-reset')?.addEventListener('click', () => {
      this.bridge.resetOverloadedDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-ovl-validate')?.addEventListener('click', () => {
      const rep = this.bridge.runOverloadedValidationDev();
      const out = wrap.querySelector('#dev-ovl-val-out');
      if (out) {
        const count = Object.keys(rep.checks).length;
        out.textContent = rep.passed
          ? `PASS (${count}/${count} Phase 6.7.7 Overloaded Checks Passed • 1P-4P HP: ${rep.metrics.healthByPlayerCount[1]}/${rep.metrics.healthByPlayerCount[2]}/${rep.metrics.healthByPlayerCount[3]}/${rep.metrics.healthByPlayerCount[4]})`
          : `FAIL: ${rep.notes.join('; ')}`;
      }
      this.log(rep.passed ? 'info' : 'error', 'OVERLOADED', `Validation: ${rep.passed ? 'PASS' : 'FAIL'}`);
    });
    wrap.querySelector('#dev-asc-tp')?.addEventListener('click', () => {
      this.bridge.teleportToObservationSanctumDev();
    });
    wrap.querySelector('#dev-asc-start')?.addEventListener('click', () => {
      this.bridge.startAscendantEncounterDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-skip-tr')?.addEventListener('click', () => {
      this.bridge.finishAscendantTransformDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-p0')?.addEventListener('click', () => {
      this.bridge.forceAscendantPhaseDev(0);
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-p1')?.addEventListener('click', () => {
      this.bridge.forceAscendantPhaseDev(1);
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-p2')?.addEventListener('click', () => {
      this.bridge.forceAscendantPhaseDev(2);
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-shield')?.addEventListener('click', () => {
      this.bridge.destabilizeAscendantShieldDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-final')?.addEventListener('click', () => {
      this.bridge.triggerAscendantFinalSequenceDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-rnw')?.addEventListener('click', () => {
      this.bridge.activateAscendantRelayDev('nw');
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-rse')?.addEventListener('click', () => {
      this.bridge.activateAscendantRelayDev('se');
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-defeat')?.addEventListener('click', () => {
      this.bridge.defeatAscendantDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-reset')?.addEventListener('click', () => {
      this.bridge.resetAscendantDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-asc-validate')?.addEventListener('click', () => {
      const rep = this.bridge.runAscendantValidationDev();
      const out = wrap.querySelector('#dev-asc-val-out');
      if (out) {
        const count = Object.keys(rep.checks).length;
        out.textContent = rep.passed
          ? `PASS (${count}/${count} Phase 6.7.8 Ascendant Checks Passed • 1P-4P HP: ${rep.metrics.healthByPlayerCount[1]}/${rep.metrics.healthByPlayerCount[2]}/${rep.metrics.healthByPlayerCount[3]}/${rep.metrics.healthByPlayerCount[4]})`
          : `FAIL: ${rep.notes.join('; ')}`;
      }
      this.log(rep.passed ? 'info' : 'error', 'ASCENDANT', `Validation: ${rep.passed ? 'PASS' : 'FAIL'}`);
    });
    wrap.querySelector('#dev-fc-ready')?.addEventListener('click', () => {
      this.bridge.prepareFinalChoiceReadyDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-fc-open-solo')?.addEventListener('click', () => {
      this.bridge.openFinalChoiceTerminalDev('solo');
      this.bridge.closeDevPanel();
    });
    wrap.querySelector('#dev-fc-open-coop')?.addEventListener('click', () => {
      this.bridge.openFinalChoiceTerminalDev('coop');
      this.bridge.closeDevPanel();
    });
    wrap.querySelector('#dev-fc-story')?.addEventListener('click', () => {
      this.bridge.triggerFinalChoiceOutcomeDev('complete_story');
      this.bridge.closeDevPanel();
    });
    wrap.querySelector('#dev-fc-survival')?.addEventListener('click', () => {
      this.bridge.triggerFinalChoiceOutcomeDev('continue_survival');
      this.bridge.closeDevPanel();
    });
    wrap.querySelector('#dev-fc-skip-cine')?.addEventListener('click', () => {
      this.bridge.finishFinalChoiceCinematicDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-fc-reset')?.addEventListener('click', () => {
      this.bridge.resetFinalChoiceDev();
      this.renderActiveTab();
    });
    wrap.querySelector('#dev-fc-validate')?.addEventListener('click', () => {
      const rep = this.bridge.runFinalChoiceValidationDev();
      const out = wrap.querySelector('#dev-fc-val-out');
      if (out) {
        const count = Object.keys(rep.checks).length;
        out.textContent = rep.passed
          ? `PASS (${count}/${count} Phase 6.7.9 Final Choice, Reward & Co-op Vote Checks Passed)`
          : `FAIL: ${rep.notes.join('; ')}`;
      }
      this.log(rep.passed ? 'info' : 'error', 'FINAL CHOICE', `Validation: ${rep.passed ? 'PASS' : 'FAIL'}`);
    });
    wrap.querySelectorAll('[data-tp-x]').forEach((el) => {
      el.addEventListener('click', () => {
        const ds = (el as HTMLElement).dataset;
        this.bridge.teleportToCoords(Number(ds.tpX || 0), Number(ds.tpZ || 0), Number(ds.tpYaw || 0));
      });
    });
  }

  // =========================================================================
  // TAB 7: GRAPHICS & PERFORMANCE TESTING
  // =========================================================================
  private lastIntegrityReport: GameplayIntegrityReport | null = null;
  private lastDevDetect: HardwareDetectionResult | null = null;

  private renderGraphicsTab(): void {
    const g = this.bridge.getGraphicsSettings();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    // Preset switcher card
    const presetCard = document.createElement('div');
    presetCard.className = 'dev-card';
    presetCard.innerHTML = `
      <div class="dev-card-title">INSTANT GRAPHICS PRESET SWITCHER (ACTIVE: ${g.preset.toUpperCase()})</div>
      <div class="dev-row-wrap">
        ${CORE_PRESET_ORDER.map(
          (pid) =>
            `<button class="dev-btn ${g.preset === pid ? 'on' : ''}" data-dg-preset="${pid}">${GRAPHICS_PRESET_PROFILES[pid].shortLabel}</button>`
        ).join('')}
        <button class="dev-btn accent" id="dg-autodetect">RUN AUTO-DETECT</button>
        <button class="dev-btn ${g.showFpsCounter ? 'on' : ''}" id="dg-toggle-fps">PLAYER FPS HUD: ${g.showFpsCounter ? 'ON' : 'OFF'}</button>
      </div>
      ${
        this.lastDevDetect
          ? `<div class="dev-empty" style="margin-top:6px;">Detected: ${this.lastDevDetect.gpuName} • ${this.lastDevDetect.cores} cores • Score ${this.lastDevDetect.score}/100 → Recommended: <b>${this.lastDevDetect.recommendedPreset.toUpperCase()}</b></div>`
          : ''
      }
    `;
    wrap.appendChild(presetCard);

    // Live metrics card
    const metricsCard = document.createElement('div');
    metricsCard.className = 'dev-card';
    metricsCard.innerHTML = `
      <div class="dev-card-title">LIVE RENDERING &amp; PERFORMANCE METRICS</div>
      <div class="dev-diag-grid" id="dg-metrics-grid"></div>
    `;
    wrap.appendChild(metricsCard);

    // Individual setting quick controls
    const indCard = document.createElement('div');
    indCard.className = 'dev-card';
    indCard.innerHTML = `
      <div class="dev-card-title">INDIVIDUAL GRAPHICS OVERRIDES</div>
      <div class="dev-grid-2">
        <label class="dev-inline-field">RENDER SCALE (${Math.round(g.renderScale * 100)}%)
          <input type="range" id="dg-scale" min="0.50" max="1.00" step="0.05" value="${g.renderScale.toFixed(2)}">
        </label>
        <label class="dev-inline-field">SHADOWS
          <select id="dg-shadows" class="dev-select">
            <option value="off" ${g.shadowQuality === 'off' ? 'selected' : ''}>OFF</option>
            <option value="low" ${g.shadowQuality === 'low' ? 'selected' : ''}>LOW (512)</option>
            <option value="medium" ${g.shadowQuality === 'medium' ? 'selected' : ''}>MEDIUM (1024)</option>
            <option value="high" ${g.shadowQuality === 'high' ? 'selected' : ''}>HIGH (2048)</option>
          </select>
        </label>
        <label class="dev-inline-field">LIGHTING
          <select id="dg-lighting" class="dev-select">
            <option value="low" ${g.lightingQuality === 'low' ? 'selected' : ''}>LOW</option>
            <option value="medium" ${g.lightingQuality === 'medium' ? 'selected' : ''}>MEDIUM</option>
            <option value="high" ${g.lightingQuality === 'high' ? 'selected' : ''}>HIGH</option>
          </select>
        </label>
        <label class="dev-inline-field">PARTICLES
          <select id="dg-particles" class="dev-select">
            <option value="minimal" ${g.particleQuality === 'minimal' ? 'selected' : ''}>MINIMAL</option>
            <option value="low" ${g.particleQuality === 'low' ? 'selected' : ''}>LOW</option>
            <option value="medium" ${g.particleQuality === 'medium' ? 'selected' : ''}>MEDIUM</option>
            <option value="high" ${g.particleQuality === 'high' ? 'selected' : ''}>HIGH</option>
          </select>
        </label>
        <label class="dev-inline-field">EFFECTS / POST-FX
          <select id="dg-effects" class="dev-select">
            <option value="off" ${g.effectsQuality === 'off' ? 'selected' : ''}>OFF</option>
            <option value="low" ${g.effectsQuality === 'low' ? 'selected' : ''}>LOW</option>
            <option value="medium" ${g.effectsQuality === 'medium' ? 'selected' : ''}>MEDIUM</option>
            <option value="high" ${g.effectsQuality === 'high' ? 'selected' : ''}>HIGH (BLOOM)</option>
          </select>
        </label>
        <label class="dev-inline-field">VIEW DISTANCE
          <select id="dg-viewdist" class="dev-select">
            <option value="near" ${g.viewDistance === 'near' ? 'selected' : ''}>NEAR</option>
            <option value="medium" ${g.viewDistance === 'medium' ? 'selected' : ''}>MEDIUM</option>
            <option value="far" ${g.viewDistance === 'far' ? 'selected' : ''}>FAR</option>
          </select>
        </label>
        <label class="dev-inline-field">FPS LIMIT
          <select id="dg-fpslimit" class="dev-select">
            <option value="0" ${g.fpsLimit === 0 ? 'selected' : ''}>UNLIMITED</option>
            <option value="30" ${g.fpsLimit === 30 ? 'selected' : ''}>30 FPS</option>
            <option value="60" ${g.fpsLimit === 60 ? 'selected' : ''}>60 FPS</option>
            <option value="120" ${g.fpsLimit === 120 ? 'selected' : ''}>120 FPS</option>
          </select>
        </label>
        <label class="dev-inline-field">ANTI-ALIASING
          <button class="dev-btn sm ${g.antiAliasing ? 'on' : ''}" id="dg-aa">${g.antiAliasing ? 'ON' : 'OFF'}</button>
        </label>
      </div>
    `;
    wrap.appendChild(indCard);

    // Phase 4.1: Global Lighting, Exposure Adaptation & Transition Testing Card
    const expCfg = this.bridge.getExposureConfig();
    const lightVis = this.bridge.getLightingVisFlags();
    const pwrOn = this.bridge.isPowerOn();
    const extTransitions = LIGHTING_TRANSITION_TEST_POINTS.filter((p) => p.category === 'interior_exterior');
    const roomTransitions = LIGHTING_TRANSITION_TEST_POINTS.filter((p) => p.category === 'room_to_room');

    const lightingCard = document.createElement('div');
    lightingCard.className = 'dev-card';
    lightingCard.innerHTML = `
      <div class="dev-card-title">GLOBAL LIGHTING, EXPOSURE &amp; TRANSITION TESTING</div>
      <div class="dev-diag-grid" id="dg-lighting-grid" style="margin-bottom:10px;"></div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <button class="dev-btn ${pwrOn ? 'on' : ''}" id="dl-toggle-power">FACILITY POWER: ${pwrOn ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${expCfg?.enabled ? 'on' : ''}" id="dl-toggle-autoexp">AUTO EXPOSURE: ${expCfg?.enabled ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${lightVis.activeLights ? 'on' : ''}" id="dl-vis-lights">ACTIVE LIGHTS VIS: ${lightVis.activeLights ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${lightVis.lightingBoundaries ? 'on' : ''}" id="dl-vis-bounds">LIGHTING BOUNDARIES: ${lightVis.lightingBoundaries ? 'ON' : 'OFF'}</button>
        <button class="dev-btn" id="dl-reset-exp">RESET EXPOSURE</button>
      </div>
      ${
        expCfg
          ? `
      <div class="dev-grid-2" style="margin-bottom:10px;">
        <label class="dev-inline-field">ADAPTATION SPEED (<span id="dl-val-speed">${expCfg.adaptationSpeed.toFixed(2)}</span>)
          <input type="range" id="dl-exp-speed" min="0.20" max="4.00" step="0.05" value="${expCfg.adaptationSpeed.toFixed(2)}">
        </label>
        <label class="dev-inline-field">MIN EXPOSURE (<span id="dl-val-min">${expCfg.minExposure.toFixed(2)}</span>)
          <input type="range" id="dl-exp-min" min="0.70" max="1.20" step="0.02" value="${expCfg.minExposure.toFixed(2)}">
        </label>
        <label class="dev-inline-field">MAX EXPOSURE (<span id="dl-val-max">${expCfg.maxExposure.toFixed(2)}</span>)
          <input type="range" id="dl-exp-max" min="1.20" max="1.80" step="0.02" value="${expCfg.maxExposure.toFixed(2)}">
        </label>
        <label class="dev-inline-field">MANUAL EXPOSURE (<span id="dl-val-manual">${expCfg.manualExposure.toFixed(2)}</span>)
          <input type="range" id="dl-exp-manual" min="0.70" max="1.80" step="0.02" value="${expCfg.manualExposure.toFixed(2)}">
        </label>
      </div>`
          : ''
      }
      <div class="dev-card-title" style="margin-top:4px;font-size:11px;">INTERIOR ↔ EXTERIOR TRANSITION TEST POINTS</div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        ${extTransitions.map((tp) => `<button class="dev-btn sm accent" data-dl-trans="${tp.id}">${tp.label}</button>`).join('')}
      </div>
      <div class="dev-card-title" style="margin-top:4px;font-size:11px;">ROOM-TO-ROOM DEPARTMENT TRANSITION TEST POINTS</div>
      <div class="dev-row-wrap">
        ${roomTransitions.map((tp) => `<button class="dev-btn sm" data-dl-trans="${tp.id}">${tp.label}</button>`).join('')}
      </div>
    `;
    wrap.appendChild(lightingCard);

    // Stress tests & Integrity verification
    const stressCard = document.createElement('div');
    stressCard.className = 'dev-card';
    stressCard.innerHTML = `
      <div class="dev-card-title">STRESS TESTING &amp; GAMEPLAY INTEGRITY VERIFICATION</div>
      <div class="dev-row-wrap">
        <button class="dev-btn accent" id="dg-stress-zombies">STRESS: +24 ZOMBIES</button>
        <button class="dev-btn accent" id="dg-stress-particles">STRESS: PARTICLE BURST</button>
        <button class="dev-btn" id="dg-verify-integrity">VERIFY COLLISION &amp; INTERACTABLES</button>
        <button class="dev-btn danger" id="dg-stress-clear">CLEAR ENEMIES</button>
      </div>
      <div id="dg-integrity-out" class="dev-empty" style="margin-top:8px;">${
        this.lastIntegrityReport
          ? `${this.lastIntegrityReport.ok ? 'PASS' : 'FAIL'} [${this.lastIntegrityReport.preset.toUpperCase()}] • Colliders:${this.lastIntegrityReport.collidersCount} • Doors:${this.lastIntegrityReport.doorsCount} • Stims:${this.lastIntegrityReport.bioStimsCount} • Traps:${this.lastIntegrityReport.trapsCount} • Workbenches:${this.lastIntegrityReport.workbenchesCount} • Windows:${this.lastIntegrityReport.windowsCount} • HoundSpawns:${this.lastIntegrityReport.houndSpawnsCount}`
          : 'Run verification after switching presets to confirm collision, doors, machines, and navgrid remain 100% intact.'
      }</div>
    `;
    wrap.appendChild(stressCard);

    this.bodyEl.appendChild(wrap);

    // Bind Phase 4.1 Lighting events
    document.getElementById('dl-toggle-power')?.addEventListener('click', () => {
      const next = !this.bridge.isPowerOn();
      this.bridge.setPower(next);
      this.log('info', 'LIGHTING', `Facility Power toggled ${next ? 'ON' : 'OFF'}`);
      this.renderActiveTab();
    });
    document.getElementById('dl-toggle-autoexp')?.addEventListener('click', () => {
      const cur = this.bridge.getExposureConfig();
      if (cur) {
        this.bridge.setExposureConfig({ enabled: !cur.enabled });
        this.log('info', 'LIGHTING', `Auto Exposure ${!cur.enabled ? 'ENABLED' : 'MANUAL OVERRIDE'}`);
        this.renderActiveTab();
      }
    });
    document.getElementById('dl-vis-lights')?.addEventListener('click', () => {
      const cur = this.bridge.getLightingVisFlags();
      this.bridge.setLightingVisFlag('activeLights', !cur.activeLights);
      this.log('info', 'LIGHTING', `Active Light Sources visualizer ${!cur.activeLights ? 'ON' : 'OFF'}`);
      this.renderActiveTab();
    });
    document.getElementById('dl-vis-bounds')?.addEventListener('click', () => {
      const cur = this.bridge.getLightingVisFlags();
      this.bridge.setLightingVisFlag('lightingBoundaries', !cur.lightingBoundaries);
      this.log('info', 'LIGHTING', `Lighting Boundaries visualizer ${!cur.lightingBoundaries ? 'ON' : 'OFF'}`);
      this.renderActiveTab();
    });
    document.getElementById('dl-reset-exp')?.addEventListener('click', () => {
      this.bridge.resetExposureDefaults();
      this.log('info', 'LIGHTING', 'Reset exposure adaptation to default parameters.');
      this.renderActiveTab();
    });
    document.getElementById('dl-exp-speed')?.addEventListener('input', (ev) => {
      const v = parseFloat((ev.target as HTMLInputElement).value);
      this.bridge.setExposureConfig({ adaptationSpeed: v });
      const lbl = document.getElementById('dl-val-speed');
      if (lbl) lbl.textContent = v.toFixed(2);
    });
    document.getElementById('dl-exp-min')?.addEventListener('input', (ev) => {
      const v = parseFloat((ev.target as HTMLInputElement).value);
      this.bridge.setExposureConfig({ minExposure: v });
      const lbl = document.getElementById('dl-val-min');
      if (lbl) lbl.textContent = v.toFixed(2);
    });
    document.getElementById('dl-exp-max')?.addEventListener('input', (ev) => {
      const v = parseFloat((ev.target as HTMLInputElement).value);
      this.bridge.setExposureConfig({ maxExposure: v });
      const lbl = document.getElementById('dl-val-max');
      if (lbl) lbl.textContent = v.toFixed(2);
    });
    document.getElementById('dl-exp-manual')?.addEventListener('input', (ev) => {
      const v = parseFloat((ev.target as HTMLInputElement).value);
      this.bridge.setExposureConfig({ manualExposure: v, enabled: false });
      const lbl = document.getElementById('dl-val-manual');
      if (lbl) lbl.textContent = v.toFixed(2);
    });
    wrap.querySelectorAll('[data-dl-trans]').forEach((el) => {
      el.addEventListener('click', () => {
        const tid = (el as HTMLElement).dataset.dlTrans || '';
        this.bridge.teleportToLightingTransition(tid);
        this.log('info', 'LIGHTING', `Teleported to lighting transition test point: ${tid}`);
        this.bridge.closeDevPanel();
      });
    });

    // Bind events
    wrap.querySelectorAll('[data-dg-preset]').forEach((el) => {
      el.addEventListener('click', () => {
        const pid = (el as HTMLElement).dataset.dgPreset as CoreGraphicsPresetId;
        this.bridge.setGraphicsPreset(pid);
        this.log('info', 'GRAPHICS', `Switched graphics preset to ${pid.toUpperCase()}`);
        this.renderActiveTab();
      });
    });
    document.getElementById('dg-autodetect')?.addEventListener('click', () => {
      this.lastDevDetect = this.bridge.autoDetectGraphics();
      this.log('info', 'GRAPHICS', `Auto-detect: ${this.lastDevDetect.recommendedPreset.toUpperCase()} (${this.lastDevDetect.reason})`);
      this.renderActiveTab();
    });
    document.getElementById('dg-toggle-fps')?.addEventListener('click', () => {
      this.bridge.updateGraphicsSettings({ showFpsCounter: !g.showFpsCounter });
      this.renderActiveTab();
    });
    document.getElementById('dg-scale')?.addEventListener('input', (ev) => {
      const v = parseFloat((ev.target as HTMLInputElement).value);
      this.bridge.updateGraphicsSettings({ renderScale: v });
      this.renderActiveTab();
    });
    document.getElementById('dg-shadows')?.addEventListener('change', (ev) => {
      this.bridge.updateGraphicsSettings({ shadowQuality: (ev.target as HTMLSelectElement).value as GraphicsSettings['shadowQuality'] });
      this.renderActiveTab();
    });
    document.getElementById('dg-lighting')?.addEventListener('change', (ev) => {
      this.bridge.updateGraphicsSettings({ lightingQuality: (ev.target as HTMLSelectElement).value as GraphicsSettings['lightingQuality'] });
      this.renderActiveTab();
    });
    document.getElementById('dg-particles')?.addEventListener('change', (ev) => {
      this.bridge.updateGraphicsSettings({ particleQuality: (ev.target as HTMLSelectElement).value as GraphicsSettings['particleQuality'] });
      this.renderActiveTab();
    });
    document.getElementById('dg-effects')?.addEventListener('change', (ev) => {
      this.bridge.updateGraphicsSettings({ effectsQuality: (ev.target as HTMLSelectElement).value as GraphicsSettings['effectsQuality'] });
      this.renderActiveTab();
    });
    document.getElementById('dg-viewdist')?.addEventListener('change', (ev) => {
      this.bridge.updateGraphicsSettings({ viewDistance: (ev.target as HTMLSelectElement).value as GraphicsSettings['viewDistance'] });
      this.renderActiveTab();
    });
    document.getElementById('dg-fpslimit')?.addEventListener('change', (ev) => {
      this.bridge.updateGraphicsSettings({ fpsLimit: Number((ev.target as HTMLSelectElement).value) as GraphicsSettings['fpsLimit'] });
      this.renderActiveTab();
    });
    document.getElementById('dg-aa')?.addEventListener('click', () => {
      this.bridge.updateGraphicsSettings({ antiAliasing: !g.antiAliasing });
      this.renderActiveTab();
    });
    document.getElementById('dg-stress-zombies')?.addEventListener('click', () => {
      const spawned = this.bridge.spawnDevEnemies('standard', 18, 'window') + this.bridge.spawnDevEnemies('sprinter', 6, 'front');
      this.log('info', 'STRESS', `Spawned ${spawned} stress-test zombies.`);
      this.refreshLiveGraphicsMetrics();
    });
    document.getElementById('dg-stress-particles')?.addEventListener('click', () => {
      this.bridge.triggerParticleStressTest();
      this.log('info', 'STRESS', 'Triggered particle-heavy burst stress test.');
      this.refreshLiveGraphicsMetrics();
    });
    document.getElementById('dg-stress-clear')?.addEventListener('click', () => {
      this.bridge.clearAllEnemies();
      this.refreshLiveGraphicsMetrics();
    });
    document.getElementById('dg-verify-integrity')?.addEventListener('click', () => {
      this.lastIntegrityReport = this.bridge.verifyGameplayIntegrity();
      this.log(
        this.lastIntegrityReport.ok ? 'info' : 'error',
        'INTEGRITY',
        `Integrity check [${this.lastIntegrityReport.preset.toUpperCase()}]: ${this.lastIntegrityReport.ok ? 'ALL SYSTEMS INTACT' : this.lastIntegrityReport.notes.join('; ')}`
      );
      this.renderActiveTab();
    });

    this.refreshLiveGraphicsMetrics();
  }

  private refreshLiveGraphicsMetrics(): void {
    const gridEl = document.getElementById('dg-metrics-grid');
    if (gridEl) {
      const m = this.bridge.getGraphicsMetrics();
      const g = this.bridge.getGraphicsSettings();
      gridEl.innerHTML = `
        <div class="dd-cell"><b>FPS &amp; FRAME TIME</b><span>${m.fps} FPS (${m.frameMs.toFixed(1)} ms) • Cap: ${g.fpsLimit === 0 ? 'UNLIMITED' : g.fpsLimit + ' FPS'}</span></div>
        <div class="dd-cell"><b>RENDER PIPELINE</b><span>Preset: ${g.preset.toUpperCase()} • DPR: ${m.pixelRatio.toFixed(2)} • Post-FX: ${m.postFxActive ? 'BLOOM+FXAA' : 'DIRECT'}</span></div>
        <div class="dd-cell"><b>GPU DRAW CALLS</b><span>Calls: ${m.drawCalls} • Triangles: ${m.triangles.toLocaleString()}</span></div>
        <div class="dd-cell"><b>LIGHTS &amp; PARTICLES</b><span>Active Lights: ${m.activeLights}/${m.totalLights} • Dynamic VFX: ${m.activeParticles} • Zombies: ${this.bridge.getAliveEnemyCount()}</span></div>
      `;
    }
    const lightEl = document.getElementById('dg-lighting-grid');
    if (lightEl) {
      const lt = this.bridge.getLightingTelemetry();
      if (lt) {
        lightEl.innerHTML = `
          <div class="dd-cell"><b>EXPOSURE ADAPTATION</b><span>Cur: ${lt.currentExposure.toFixed(3)} → Target: ${lt.targetExposure.toFixed(3)} • Env Lum: ${lt.envLuminance.toFixed(2)}</span></div>
          <div class="dd-cell"><b>ZONE &amp; TRANSITION</b><span>${lt.zone.toUpperCase()} (${lt.department.toUpperCase()}) • Exterior Blend: ${Math.round(lt.exteriorBlend * 100)}%</span></div>
          <div class="dd-cell"><b>ATMOSPHERE &amp; BOUNCE</b><span>Fog: ${lt.fogDensity.toFixed(4)} (${lt.fogColorHex}) • Hemi: ${lt.hemiIntensity.toFixed(2)} • Dir: ${lt.dirIntensity.toFixed(2)}</span></div>
          <div class="dd-cell"><b>LIGHT BUDGET &amp; IBL</b><span>Ceiling: ${lt.activeCeilingLights}/${lt.totalCeilingLights} (Spill: ${lt.spillingLights}) • Props: ${lt.activePropLights} • IBL: ${lt.envMapIntensity.toFixed(2)}</span></div>
        `;
      }
    }
  }

  // =========================================================================
  // TAB 8: DIAGNOSTICS
  // =========================================================================
  private renderDiagnosticsTab(): void {
    const vis = this.bridge.getDebugVisFlags();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    const visCard = document.createElement('div');
    visCard.className = 'dev-card';
    visCard.innerHTML = `
      <div class="dev-card-title">DEBUG VISUALIZATIONS (OFF BY DEFAULT IN NORMAL GAMEPLAY)</div>
      <div class="dev-row-wrap">
        <button class="dev-btn ${vis.hitboxes ? 'on' : ''}" id="dd-vis-hit">ZOMBIE HITBOXES: ${vis.hitboxes ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${vis.projectiles ? 'on' : ''}" id="dd-vis-proj">PROJECTILE / RIFT RADII: ${vis.projectiles ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${vis.spawns ? 'on' : ''}" id="dd-vis-spawn">SPAWN &amp; MACHINE MARKERS: ${vis.spawns ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${vis.navBounds ? 'on' : ''}" id="dd-vis-nav">COLLISION &amp; NAV BOUNDARIES: ${vis.navBounds ? 'ON' : 'OFF'}</button>
        <button class="dev-btn ${vis.perfHud ? 'on' : ''}" id="dd-vis-perf">HUD FPS / TELEMETRY BAR: ${vis.perfHud ? 'ON' : 'OFF'}</button>
      </div>
    `;
    wrap.appendChild(visCard);

    const teleCard = document.createElement('div');
    teleCard.className = 'dev-card';
    teleCard.innerHTML = `
      <div class="dev-card-title">LIVE TELEMETRY INSPECTOR</div>
      <div class="dev-diag-grid" id="dd-live-grid"></div>
    `;
    wrap.appendChild(teleCard);

    const optInit = this.bridge.getOpticDiagnostics();
    const opticCard = document.createElement('div');
    opticCard.className = 'dev-card';
    opticCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:6px;">
        <div class="dev-card-title" style="margin:0;">OPTICS &amp; ADS ALIGNMENT DIAGNOSTICS</div>
        <button class="dev-btn sm ${optInit.adsActive ? 'on' : ''}" id="dd-toggle-ads">ADS LOCK: ${optInit.adsActive ? 'ON' : 'OFF'}</button>
      </div>
      <div class="dev-diag-grid" id="dd-optic-grid"></div>
    `;
    wrap.appendChild(opticCard);

    const logCard = document.createElement('div');
    logCard.className = 'dev-card';
    logCard.innerHTML = `
      <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:6px;">
        <div class="dev-card-title" style="margin:0;">ERRORS, WARNINGS &amp; DIAGNOSTIC LOG</div>
        <button class="dev-btn sm" id="dd-clear-logs">CLEAR LOG</button>
      </div>
      <div class="dev-log-list" id="dd-log-list"></div>
    `;
    wrap.appendChild(logCard);

    this.bodyEl.appendChild(wrap);

    document.getElementById('dd-vis-hit')?.addEventListener('click', () => {
      this.bridge.setDebugVisFlag('hitboxes', !vis.hitboxes);
      this.renderActiveTab();
    });
    document.getElementById('dd-vis-proj')?.addEventListener('click', () => {
      this.bridge.setDebugVisFlag('projectiles', !vis.projectiles);
      this.renderActiveTab();
    });
    document.getElementById('dd-vis-spawn')?.addEventListener('click', () => {
      this.bridge.setDebugVisFlag('spawns', !vis.spawns);
      this.renderActiveTab();
    });
    document.getElementById('dd-vis-nav')?.addEventListener('click', () => {
      this.bridge.setDebugVisFlag('navBounds', !vis.navBounds);
      this.renderActiveTab();
    });
    document.getElementById('dd-vis-perf')?.addEventListener('click', () => {
      this.bridge.setDebugVisFlag('perfHud', !vis.perfHud);
      this.renderActiveTab();
    });
    document.getElementById('dd-toggle-ads')?.addEventListener('click', () => {
      const cur = this.bridge.getOpticDiagnostics();
      this.bridge.setAdsLock(!cur.adsActive);
      this.renderActiveTab();
    });
    document.getElementById('dd-clear-logs')?.addEventListener('click', () => {
      this.clearLogs();
    });

    this.refreshLiveDiagnostics();
  }

  private refreshLiveDiagnostics(): void {
    const gridEl = document.getElementById('dd-live-grid');
    const opticEl = document.getElementById('dd-optic-grid');
    const s = gridEl || opticEl ? this.bridge.getDiagnosticsSnapshot() : null;
    if (gridEl && s) {
      const shotStr = s.lastShot
        ? `${s.lastShot.weaponId}${s.lastShot.overclocked ? ' [OC]' : ''} • Hits:${s.lastShot.hitCount} • HS:${s.lastShot.headshotCount} • Pen:${s.lastShot.maxPenetrationDepth} • DMG:${s.lastShot.totalDamage}${s.lastShot.blockedByWall ? ' • WallHit' : ''}`
        : 'No shots fired yet';
      const puStr = `Insta:${s.powerUpTimers.insta_kill}s • 2X:${s.powerUpTimers.double_points}s • Sale:${s.powerUpTimers.fire_sale}s`;
      const projStr = s.projectilesSummary.length > 0 ? s.projectilesSummary.join(' | ') : 'None active';

      gridEl.innerHTML = `
        <div class="dd-cell"><b>PERFORMANCE</b><span>${s.fps} FPS (${s.frameMs.toFixed(1)} ms) • Calls: ${s.drawCalls} • Geo: ${s.geometries}</span></div>
        <div class="dd-cell"><b>WEAPON &amp; AMMO</b><span>${s.weaponName} • ${s.mag}/${s.magSize} | Res ${s.reserve}/${s.reserveMax} ${s.unlimitedAmmo ? '[INF]' : ''}</span></div>
        <div class="dd-cell"><b>ZOMBIES &amp; AI</b><span>Alive:${s.zombiesAlive} (C:${s.zombiesChase} A:${s.zombiesAttack} W:${s.zombiesWander}) • Frozen:${s.zombiesFrozen} • Stuck:${s.zombiesStuck} • AI:${s.aiPaused ? 'PAUSED' : 'ACTIVE'}</span></div>
        <div class="dd-cell"><b>NEAREST HOSTILE</b><span>${s.nearestZombieSummary}</span></div>
        <div class="dd-cell"><b>NAVIGATION</b><span>Zone:${s.zone} (${s.playerPos.x}, ${s.playerPos.z}) • Doors:${s.openDoorsCount}/${s.totalDoorsCount} • Power:${s.powerOn ? 'ON' : 'OFF'}</span></div>
        <div class="dd-cell"><b>LAST SHOT / PENETRATION</b><span>${shotStr}</span></div>
        <div class="dd-cell"><b>PROJECTILES</b><span>${projStr}</span></div>
        <div class="dd-cell"><b>ROUND &amp; EFFECTS</b><span>R${s.round}${s.isSpecialRound ? ' [HOUNDS]' : ''} Q:${s.roundQueue} ${s.roundPaused ? '[PAUSED]' : ''} • Stims:${s.activeStims.length} • ${puStr}</span></div>
      `;
    }

    if (opticEl && s) {
      const o = s.optics;
      const ndcStr = o.reticleNdc ? `(${o.reticleNdc.x.toFixed(3)}, ${o.reticleNdc.y.toFixed(3)})` : 'N/A';
      const errStr = o.reticleErrorDeg !== null ? `${o.reticleErrorDeg.toFixed(2)}°` : 'N/A';
      const rayStr = o.firingRayErrorDeg !== null ? `${o.firingRayErrorDeg.toFixed(2)}°` : 'N/A';
      const clipStr =
        o.nearClipMargin !== null
          ? `${o.nearClipMargin.toFixed(3)}m (${o.nearClipSafe ? 'SAFE' : 'CLIP!'})`
          : 'N/A';
      const lensStr =
        o.lensCount > 0
          ? `${o.lensCount} lens(es) • Transparent:${o.allLensesTransparent ? 'YES' : 'NO'} • Opacity:${o.maxLensOpacity.toFixed(2)}`
          : 'No glass lens (iron / dual)';

      opticEl.innerHTML = `
        <div class="dd-cell"><b>OPTIC &amp; MODE</b><span>${o.opticLabel} [${o.opticType}] • ADS:${o.adsActive ? 'ON' : 'OFF'} (${Math.round(o.adsBlend * 100)}%)${o.dualWieldActive ? ' • DUAL-WIELD (NO ADS)' : ''}</span></div>
        <div class="dd-cell"><b>MAGNIFICATION</b><span>${o.magnification.toFixed(2)}x • FOV ${o.currentFov.toFixed(1)}° / ${o.baseFov.toFixed(0)}° • Scope:${o.magnifiedScope ? 'MAGNIFIED' : '1x / UNMAG'}</span></div>
        <div class="dd-cell"><b>ADS CAMERA POS</b><span>Cam (${o.cameraPos.x.toFixed(2)}, ${o.cameraPos.y.toFixed(2)}, ${o.cameraPos.z.toFixed(2)}) • Near:${o.cameraNear.toFixed(2)}m • Margin:${clipStr}</span></div>
        <div class="dd-cell"><b>VIEWMODEL OFFSET</b><span>VM (${o.viewmodelPos.x.toFixed(3)}, ${o.viewmodelPos.y.toFixed(3)}, ${o.viewmodelPos.z.toFixed(3)}) • RearZ:${o.rearOpticCameraZ !== null ? o.rearOpticCameraZ.toFixed(3) : 'N/A'}</span></div>
        <div class="dd-cell"><b>RETICLE ALIGNMENT</b><span>Found:${o.reticleFound ? 'YES' : 'NO'} • Vis:${o.reticleVisible ? 'YES' : 'NO'} • NDC ${ndcStr} • Err:${errStr}</span></div>
        <div class="dd-cell"><b>FIRING RAY &amp; LENS</b><span>RayErr:${rayStr} • ${lensStr} • Preset:${o.graphicsPreset.toUpperCase()}</span></div>
      `;
    }

    const logEl = document.getElementById('dd-log-list');
    if (logEl) {
      if (this.logs.length === 0) {
        logEl.innerHTML = '<div class="dev-empty">No diagnostics logged yet.</div>';
      } else {
        logEl.innerHTML = this.logs
          .map(
            (l) =>
              `<div class="dev-log-entry ${l.level}"><span>[${l.time}] [${l.source}]</span> ${l.message}</div>`
          )
          .join('');
      }
    }
  }

  // =========================================================================
  // TAB 8: PHASE 6.7.15 ADDENDUM — TEST PRESET & SCENARIO LIBRARY
  // =========================================================================
  private recordPresetHistory(presetId: string, presetName: string, category: string, summary: string): void {
    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    this.activePresetName = presetName;
    this.activePresetSummary = summary;
    this.presetHistory.unshift({ presetId, presetName, category, timestamp, summary });
    if (this.presetHistory.length > 15) this.presetHistory.length = 15;
  }

  private renderPresetsTab(): void {
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    const diag = this.bridge.getDiagnosticsSnapshot();
    const bossState = this.bridge.getBossState();

    // 1. Active Test Session & Isolation Status Banner + Diagnostics Summary
    const statusCard = document.createElement('div');
    statusCard.className = 'dev-card';
    statusCard.innerHTML = `
      <div class="dev-card-title">TEST PRESET &amp; SCENARIO LIBRARY (${DEV_SCENARIO_PRESETS.length} PRESETS • ISOLATED DEV SESSION)</div>
      <div class="dev-grid-2" style="margin-bottom:8px;">
        <div class="dd-cell">
          <b>ACTIVE TEST PRESET</b>
          <span>${this.activePresetName ? `${this.activePresetName}` : 'NONE (BASELINE)'}</span>
        </div>
        <div class="dd-cell">
          <b>ISOLATION STATUS</b>
          <span>ISOLATED SANDBOX • NORMAL SAVES &amp; EE RECORDS PROTECTED</span>
        </div>
        <div class="dd-cell">
          <b>LIVE DIAGNOSTICS</b>
          <span>${Math.round(diag.fps)} FPS (${diag.frameMs.toFixed(1)}ms) • Enemies: ${diag.zombiesAlive} (Stuck: ${diag.zombiesStuck}) • Zone: ${diag.zone}</span>
        </div>
        <div class="dd-cell">
          <b>BOSS / LAST RESULT</b>
          <span>${bossState.active ? `${bossState.name} (${Math.round(bossState.healthRatio * 100)}%)` : (this.activePresetSummary || 'Ready')}</span>
        </div>
      </div>
      <div class="dev-row-wrap">
        <button class="dev-btn danger" id="dp-reset-session">ONE-CLICK RESET TEST SESSION</button>
        <button class="dev-btn" id="dp-run-nav-audit">AI NAV CHECK</button>
        <button class="dev-btn" id="dp-run-map-audit">MAP CLEARANCE AUDIT</button>
      </div>
    `;
    wrap.appendChild(statusCard);

    // 2. Search, Category Navigation & Configurable Parameters
    const filterCard = document.createElement('div');
    filterCard.className = 'dev-card';
    filterCard.innerHTML = `
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <input type="text" id="dp-search" class="dev-input" placeholder="Search presets by name, system, boss, Easter Egg, or category..." value="${this.presetSearch}">
      </div>
      <div class="dev-chip-row" id="dp-cat-chips" style="margin-bottom:8px;"></div>
      <div class="dev-row-wrap">
        <label class="dev-inline-field">START ROUND <input type="number" id="dp-preset-round" min="1" max="100" value="${this.presetStartRound}"></label>
        <label class="dev-inline-field">ENEMY COUNT <input type="number" id="dp-preset-horde" min="1" max="36" value="${this.presetHordeCount}"></label>
        <label class="dev-inline-field">TARGET WEAPON
          <select id="dp-preset-weapon" class="dev-select">
            ${ALL_WEAPON_IDS.map((id) => `<option value="${id}" ${this.selectedWeaponId === id ? 'selected' : ''}>${WEAPON_DEFS[id].name}</option>`).join('')}
          </select>
        </label>
      </div>
    `;
    wrap.appendChild(filterCard);

    // 3. Preset Library Grid (Filtered)
    const listCard = document.createElement('div');
    listCard.className = 'dev-card';
    listCard.innerHTML = `
      <div class="dev-card-title" id="dp-list-title">SCENARIO PRESETS</div>
      <div class="dev-preset-grid" id="dp-preset-grid"></div>
    `;
    wrap.appendChild(listCard);

    // 4. Save Custom Preset Card
    const customCard = document.createElement('div');
    customCard.className = 'dev-card';
    customCard.innerHTML = `
      <div class="dev-card-title">SAVE CUSTOM PERSONAL TEST PRESET (DEV-ONLY ISOLATED)</div>
      <div class="dev-row-wrap" style="margin-bottom:6px;">
        <input type="text" id="dp-custom-name" class="dev-input" placeholder="Custom preset name (e.g. Sub-Level Zero XR-9 Test)">
        <button class="dev-btn accent" id="dp-custom-save">SAVE CURRENT CONFIG</button>
      </div>
      <div style="font-size:11px;opacity:0.75;">Captures current Round, Enemy Count, Target Weapon, Power, Doors, and Bio-Stim state into an isolated personal test preset.</div>
    `;
    wrap.appendChild(customCard);

    // 5. Recent Test History
    const histCard = document.createElement('div');
    histCard.className = 'dev-card';
    histCard.innerHTML = `
      <div class="dev-card-title">RECENT TEST HISTORY (${this.presetHistory.length})</div>
      <div id="dp-history-list" style="display:flex;flex-direction:column;gap:4px;font-size:11px;">
        ${
          this.presetHistory.length === 0
            ? '<span style="opacity:0.65;">No presets executed in this test session yet.</span>'
            : this.presetHistory
                .map(
                  (h) =>
                    `<div style="padding:4px 6px;background:rgba(255,255,255,0.04);border-left:2px solid #48d6ff;"><strong>[${h.timestamp}] ${h.presetName}</strong> (${h.category.toUpperCase()}) — ${h.summary}</div>`
                )
                .join('')
        }
      </div>
    `;
    wrap.appendChild(histCard);

    this.bodyEl.appendChild(wrap);

    // Bind top action buttons
    document.getElementById('dp-reset-session')?.addEventListener('click', () => {
      this.bridge.resetTestSession();
      this.activePresetName = null;
      this.activePresetSummary = 'Test session reset cleanly.';
      this.log('info', 'PRESET', 'Reset isolated test session to clean baseline.');
      this.renderActiveTab();
    });
    document.getElementById('dp-run-nav-audit')?.addEventListener('click', () => {
      const rep = this.bridge.runAiNavigationCheck();
      const msg = `AI Nav Check: ${rep.totalAlive} alive, ${rep.stuckCount} stuck, ${rep.invalidGeometryCount} geometry issues.`;
      this.recordPresetHistory('quick_nav_audit', 'AI Navigation Check', 'ai_nav', msg);
      this.log('info', 'AI_NAV', msg);
      this.renderActiveTab();
    });
    document.getElementById('dp-run-map-audit')?.addEventListener('click', () => {
      const rep = this.bridge.runMapValidation();
      const msg = `Map Clearance Audit: ${rep.errors === 0 ? 'PASS' : 'ISSUES'} (${rep.stats.sectorsReachable}/${rep.stats.sectorsAudited} sectors, ${rep.errors} errors).`;
      this.recordPresetHistory('quick_map_audit', 'Map Clearance Audit', 'environment', msg);
      this.log('info', 'MAP_AUDIT', msg);
      this.renderActiveTab();
    });

    const readCfg = () => {
      const roundIn = document.getElementById('dp-preset-round') as HTMLInputElement | null;
      const hordeIn = document.getElementById('dp-preset-horde') as HTMLInputElement | null;
      const wpnSel = document.getElementById('dp-preset-weapon') as HTMLSelectElement | null;
      this.presetStartRound = Math.max(1, Math.min(100, parseInt(roundIn?.value || '10', 10) || 10));
      this.presetHordeCount = Math.max(1, Math.min(36, parseInt(hordeIn?.value || '15', 10) || 15));
      if (wpnSel) this.selectedWeaponId = wpnSel.value as WeaponId;
      return { round: this.presetStartRound, enemyCount: this.presetHordeCount, weaponId: this.selectedWeaponId };
    };

    const renderFilteredList = () => {
      const grid = document.getElementById('dp-preset-grid');
      const titleEl = document.getElementById('dp-list-title');
      if (!grid) return;
      grid.innerHTML = '';
      const q = this.presetSearch.trim().toLowerCase();

      if (this.presetCategory === 'custom') {
        this.customPresets = loadCustomPresets();
        const filteredCustom = this.customPresets.filter(
          (cp) => !q || cp.name.toLowerCase().includes(q) || cp.description.toLowerCase().includes(q)
        );
        if (titleEl) titleEl.textContent = `CUSTOM PERSONAL PRESETS (${filteredCustom.length})`;
        if (filteredCustom.length === 0) {
          grid.innerHTML = '<div style="opacity:0.7;font-size:12px;">No saved custom presets yet. Use the form below to save one.</div>';
          return;
        }
        for (const cp of filteredCustom) {
          const card = document.createElement('div');
          card.className = 'dev-preset-btn';
          card.style.cursor = 'default';
          card.innerHTML = `
            <strong>${cp.name}</strong>
            <span>${cp.description}</span>
            <span style="font-size:10px;opacity:0.75;">Round ${cp.round} • ${cp.weaponId} (${cp.overclocked ? 'OC' : 'Base'}) • Power ${cp.powerOn ? 'ON' : 'OFF'}</span>
            <div class="dev-row-wrap" style="margin-top:6px;">
              <button class="dev-btn sm accent" data-run-custom="${cp.id}">RUN</button>
              <button class="dev-btn sm danger" data-del-custom="${cp.id}">DELETE</button>
            </div>
          `;
          card.querySelector('[data-run-custom]')?.addEventListener('click', () => {
            this.bridge.setPower(cp.powerOn);
            if (cp.unlockAllDoors) this.bridge.unlockAllDoors();
            if (cp.grantAllStims) this.bridge.grantAllStims();
            this.bridge.equipWeapon(cp.weaponId, cp.overclocked);
            this.bridge.startRound(cp.round);
            if (cp.teleportTo) this.bridge.teleportToLocation(cp.teleportTo);
            const sum = `Applied custom preset "${cp.name}" (R${cp.round}, ${cp.weaponId}).`;
            this.recordPresetHistory(cp.id, cp.name, 'custom', sum);
            this.log('info', 'PRESET', sum);
            this.bridge.closeDevPanel();
          });
          card.querySelector('[data-del-custom]')?.addEventListener('click', () => {
            this.customPresets = deleteCustomPreset(cp.id);
            renderFilteredList();
          });
          grid.appendChild(card);
        }
        return;
      }

      const filtered = DEV_SCENARIO_PRESETS.filter((p) => {
        if (this.presetCategory !== 'all' && p.category !== this.presetCategory) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.modifies.some((m) => m.toLowerCase().includes(q))
        );
      });

      if (titleEl) titleEl.textContent = `SCENARIO PRESETS (${filtered.length} MATCHING)`;
      for (const p of filtered) {
        const btn = document.createElement('button');
        btn.className = 'dev-preset-btn';
        const activeMark = this.activePresetName === p.name ? ' [ACTIVE]' : '';
        const simBadge = p.simulatedProfileLabel ? ` • ${p.simulatedProfileLabel}` : '';
        btn.innerHTML = `
          <strong>${p.name}${activeMark}</strong>
          <span>${p.description}</span>
          <span style="font-size:10px;opacity:0.78;color:#7fd4ea;">Modifies: ${p.modifies.join(', ')} • ${p.startingConditions}${simBadge}</span>
        `;
        btn.addEventListener('click', () => {
          const cfg = readCfg();
          const summary = p.run(this.bridge, cfg);
          this.recordPresetHistory(p.id, p.name, p.category, summary);
          this.log('info', 'PRESET', `[${p.category.toUpperCase()}] ${p.name}: ${summary}`);
          if (p.category === 'cinematics' || p.category === 'boss' || p.category === 'gameplay' || p.category === 'weapons') {
            this.bridge.closeDevPanel();
          } else {
            this.renderActiveTab();
          }
        });
        grid.appendChild(btn);
      }
    };

    // Category chips
    const chipsEl = document.getElementById('dp-cat-chips');
    if (chipsEl) {
      for (const cat of PRESET_CATEGORIES) {
        const chip = document.createElement('button');
        chip.className = 'dev-chip' + (this.presetCategory === cat.id ? ' active' : '');
        chip.textContent = cat.label;
        chip.addEventListener('click', () => {
          this.presetCategory = cat.id;
          chipsEl.querySelectorAll('.dev-chip').forEach((c) => c.classList.remove('active'));
          chip.classList.add('active');
          renderFilteredList();
        });
        chipsEl.appendChild(chip);
      }
    }

    // Search input
    document.getElementById('dp-search')?.addEventListener('input', (e) => {
      this.presetSearch = (e.target as HTMLInputElement).value;
      renderFilteredList();
    });

    // Save custom preset button
    document.getElementById('dp-custom-save')?.addEventListener('click', () => {
      const nameInput = document.getElementById('dp-custom-name') as HTMLInputElement | null;
      const cfg = readCfg();
      const eq = this.bridge.getEquippedWeapon();
      const player = this.bridge.getPlayerState();
      const name = (nameInput?.value || '').trim() || `Custom Preset R${cfg.round}`;
      const created: CustomDevPreset = {
        id: `custom_${Date.now()}`,
        name,
        description: `Saved dev configuration (${eq?.id ?? cfg.weaponId}, Round ${cfg.round}, ${player.stims.length} stims).`,
        round: cfg.round,
        enemyCount: cfg.enemyCount,
        weaponId: eq?.id ?? cfg.weaponId,
        overclocked: Boolean(eq?.overclocked),
        powerOn: this.bridge.isPowerOn(),
        unlockAllDoors: true,
        grantAllStims: player.stims.length >= 4,
        teleportTo: 'lab',
        createdAt: new Date().toISOString(),
      };
      this.customPresets = saveCustomPreset(created);
      if (nameInput) nameInput.value = '';
      this.log('info', 'PRESET', `Saved custom dev preset "${name}".`);
      this.presetCategory = 'custom';
      this.renderActiveTab();
    });

    renderFilteredList();
  }

  // =========================================================================
  // TAB: BOSS ENCOUNTER FRAMEWORK (DEVELOPER-ONLY TESTING)
  // =========================================================================
  private refreshLiveBossTelemetry(): void {
    const el = document.getElementById('db-telemetry-grid');
    if (!el) return;
    const s = this.bridge.getBossState();
    const posStr = s.position ? `${s.position.x}, ${s.position.y}, ${s.position.z}` : 'N/A';
    const cdEntries = Object.entries(s.attackCooldowns)
      .map(([k, v]) => `${k}:${v.toFixed(1)}s`)
      .join(' | ');
    el.innerHTML = `
      <div class="dd-cell"><b>ENCOUNTER STATUS</b><span>${s.status.toUpperCase()} • HUD: ${s.hudVisible ? 'VISIBLE' : 'HIDDEN'} • AI: ${s.aiPaused ? 'PAUSED' : 'ACTIVE'}</span></div>
      <div class="dd-cell"><b>ACTIVE ENTITY</b><span>${s.name || 'NONE'} ${s.trainingDummy ? '(TRAINING TARGET)' : ''}</span></div>
      <div class="dd-cell"><b>HEALTH &amp; RESIST</b><span>${s.health} / ${s.maxHealth} (${Math.round(s.healthRatio * 100)}%) • RESIST ${Math.round(s.damageResistance * 100)}%</span></div>
      <div class="dd-cell"><b>PHASE</b><span>${s.active ? `Phase ${s.phaseIndex + 1}/${s.phaseCount} — ${s.phaseName || ''}${s.isTransitioning ? ' [TRANSITIONING]' : ''}` : 'N/A'}</span></div>
      <div class="dd-cell"><b>ATTACK STATE</b><span>${s.attackState.toUpperCase()} ${s.activeAttackId ? `(${s.activeAttackId})` : ''} • ${cdEntries || 'No cooldowns'}</span></div>
      <div class="dd-cell"><b>DAMAGE &amp; REWARDS</b><span>Total DMG: ${s.totalDamageDealt} • Weak-Spot Hits: ${s.weakSpotHits} • Rewards: ${s.rewardsGranted.join(', ') || 'None'} • Pos: (${posStr})</span></div>
    `;
  }

  private renderBossTab(): void {
    const s = this.bridge.getBossState();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    const statusCard = document.createElement('div');
    statusCard.className = 'dev-card';
    statusCard.innerHTML = `
      <div class="dev-card-title">BOSS ENCOUNTER FRAMEWORK — DEVELOPER TEST SUITE</div>
      <div class="dev-grid-2" id="db-telemetry-grid" style="margin-bottom:10px;"></div>
      <div class="dev-row-wrap">
        <button class="dev-btn accent" id="db-start-boss">START TEST ENCOUNTER</button>
        <button class="dev-btn" id="db-spawn-dummy">SPAWN TRAINING TARGET</button>
        <button class="dev-btn ${s.aiPaused ? 'on' : ''}" id="db-toggle-ai">BOSS AI: ${s.aiPaused ? 'PAUSED' : 'ACTIVE'}</button>
        <button class="dev-btn danger" id="db-end-encounter">END ENCOUNTER</button>
        <button class="dev-btn" id="db-reset-encounter">RESET ENCOUNTER &amp; REWARDS</button>
      </div>
    `;
    wrap.appendChild(statusCard);

    const hpCard = document.createElement('div');
    hpCard.className = 'dev-card';
    hpCard.innerHTML = `
      <div class="dev-card-title">HEALTH, RESISTANCE &amp; DAMAGE REGISTRATION</div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <label class="dev-inline-field">SET HEALTH <input type="number" id="db-hp-input" min="1" max="50000" value="${s.active ? s.health : 5000}"></label>
        <button class="dev-btn" id="db-apply-hp">APPLY HP</button>
        <button class="dev-btn sm" id="db-hp-100">100%</button>
        <button class="dev-btn sm" id="db-hp-60">60% (P2)</button>
        <button class="dev-btn sm" id="db-hp-25">25% (P3)</button>
        <button class="dev-btn sm" id="db-hp-50">50 HP</button>
      </div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <label class="dev-inline-field">DAMAGE RESISTANCE (%) <input type="number" id="db-res-input" min="0" max="90" step="5" value="${Math.round(s.damageResistance * 100)}"></label>
        <button class="dev-btn" id="db-apply-res">SET RESISTANCE</button>
        <button class="dev-btn sm" id="db-ws-on">WEAK-SPOT GLOW ON</button>
        <button class="dev-btn sm" id="db-ws-off">WEAK-SPOT GLOW OFF</button>
      </div>
      <div class="dev-row-wrap">
        <button class="dev-btn" id="db-dmg-body">TEST BODY DMG (250)</button>
        <button class="dev-btn accent" id="db-dmg-visor">TEST VISOR WEAK-SPOT (250)</button>
        <button class="dev-btn accent" id="db-dmg-core">TEST CORE WEAK-SPOT (250)</button>
        <button class="dev-btn danger" id="db-defeat-now">TEST DEFEAT &amp; REWARDS</button>
      </div>
    `;
    wrap.appendChild(hpCard);

    const phaseCard = document.createElement('div');
    phaseCard.className = 'dev-card';
    phaseCard.innerHTML = `
      <div class="dev-card-title">PHASE TRANSITIONS &amp; ATTACK TELEGRAPH TESTING</div>
      <div class="dev-row-wrap" style="margin-bottom:8px;">
        <button class="dev-btn" id="db-phase-0">SET PHASE 1</button>
        <button class="dev-btn accent" id="db-phase-1">SET PHASE 2</button>
        <button class="dev-btn danger" id="db-phase-2">SET PHASE 3</button>
        <button class="dev-btn" id="db-reset-cds">RESET ATTACK COOLDOWNS</button>
      </div>
      <div class="dev-row-wrap">
        <button class="dev-btn" id="db-atk-sweep">TEST HEAVY SWEEP</button>
        <button class="dev-btn" id="db-atk-slam">TEST SEISMIC SLAM</button>
        <button class="dev-btn" id="db-atk-barrage">TEST PLASMA VOLLEY</button>
        <button class="dev-btn" id="db-atk-lunge">TEST ARMORED CHARGE</button>
      </div>
    `;
    wrap.appendChild(phaseCard);

    this.bodyEl.appendChild(wrap);
    this.refreshLiveBossTelemetry();

    document.getElementById('db-start-boss')?.addEventListener('click', () => {
      const ok = this.bridge.startBossTestEncounter(false, 5000);
      this.log(ok ? 'info' : 'warn', 'BOSS', ok ? 'Started Developer Test Boss Encounter.' : 'Encounter already active (duplicate blocked).');
      this.renderActiveTab();
    });
    document.getElementById('db-spawn-dummy')?.addEventListener('click', () => {
      const ok = this.bridge.startBossTestEncounter(true, 5000);
      this.log(ok ? 'info' : 'warn', 'BOSS', ok ? 'Spawned passive Boss Training Target.' : 'Encounter already active (duplicate blocked).');
      this.renderActiveTab();
    });
    document.getElementById('db-toggle-ai')?.addEventListener('click', () => {
      const cur = this.bridge.getBossState();
      this.bridge.setBossAiPaused(!cur.aiPaused);
      this.log('info', 'BOSS', `Boss AI ${!cur.aiPaused ? 'paused' : 'resumed'}.`);
      this.renderActiveTab();
    });
    document.getElementById('db-end-encounter')?.addEventListener('click', () => {
      this.bridge.endBossEncounter('aborted');
      this.log('info', 'BOSS', 'Ended active boss test encounter.');
      this.renderActiveTab();
    });
    document.getElementById('db-reset-encounter')?.addEventListener('click', () => {
      this.bridge.resetBossEncounter();
      this.log('info', 'BOSS', 'Reset boss encounter manager & cleared reward history.');
      this.renderActiveTab();
    });

    document.getElementById('db-apply-hp')?.addEventListener('click', () => {
      const val = Math.max(1, parseInt((document.getElementById('db-hp-input') as HTMLInputElement).value, 10) || 1000);
      this.bridge.setBossHealth(val);
      this.refreshLiveBossTelemetry();
    });
    document.getElementById('db-hp-100')?.addEventListener('click', () => {
      const st = this.bridge.getBossState();
      if (st.active) this.bridge.setBossHealth(st.maxHealth);
      this.refreshLiveBossTelemetry();
    });
    document.getElementById('db-hp-60')?.addEventListener('click', () => {
      const st = this.bridge.getBossState();
      if (st.active) this.bridge.setBossHealth(Math.round(st.maxHealth * 0.60));
      this.refreshLiveBossTelemetry();
    });
    document.getElementById('db-hp-25')?.addEventListener('click', () => {
      const st = this.bridge.getBossState();
      if (st.active) this.bridge.setBossHealth(Math.round(st.maxHealth * 0.25));
      this.refreshLiveBossTelemetry();
    });
    document.getElementById('db-hp-50')?.addEventListener('click', () => {
      this.bridge.setBossHealth(50);
      this.refreshLiveBossTelemetry();
    });
    document.getElementById('db-apply-res')?.addEventListener('click', () => {
      const pct = Math.max(0, Math.min(90, parseFloat((document.getElementById('db-res-input') as HTMLInputElement).value) || 0));
      this.bridge.setBossDamageResistance(pct / 100);
      this.log('info', 'BOSS', `Set boss base damage resistance to ${pct}%.`);
      this.refreshLiveBossTelemetry();
    });
    document.getElementById('db-ws-on')?.addEventListener('click', () => this.bridge.setBossWeakSpotHighlight(true));
    document.getElementById('db-ws-off')?.addEventListener('click', () => this.bridge.setBossWeakSpotHighlight(false));

    document.getElementById('db-dmg-body')?.addEventListener('click', () => {
      const r = this.bridge.applyBossTestDamage(250);
      this.log('info', 'BOSS', `Body test hit: ${r.appliedDamage} dmg (killed=${r.killed})`);
      this.refreshLiveBossTelemetry();
    });
    document.getElementById('db-dmg-visor')?.addEventListener('click', () => {
      const r = this.bridge.applyBossTestDamage(250, 'head_visor');
      this.log('info', 'BOSS', `Visor weak-spot hit: ${r.appliedDamage} dmg (ws=${r.weakSpotHit}, killed=${r.killed})`);
      this.refreshLiveBossTelemetry();
    });
    document.getElementById('db-dmg-core')?.addEventListener('click', () => {
      const r = this.bridge.applyBossTestDamage(250, 'reactor_core');
      this.log('info', 'BOSS', `Core weak-spot hit: ${r.appliedDamage} dmg (ws=${r.weakSpotHit}, killed=${r.killed})`);
      this.refreshLiveBossTelemetry();
    });
    document.getElementById('db-defeat-now')?.addEventListener('click', () => {
      this.bridge.defeatBossNow();
      this.log('info', 'BOSS', 'Triggered boss defeat & reward verification.');
      this.refreshLiveBossTelemetry();
    });

    document.getElementById('db-phase-0')?.addEventListener('click', () => { this.bridge.setBossPhase(0); this.refreshLiveBossTelemetry(); });
    document.getElementById('db-phase-1')?.addEventListener('click', () => { this.bridge.setBossPhase(1); this.refreshLiveBossTelemetry(); });
    document.getElementById('db-phase-2')?.addEventListener('click', () => { this.bridge.setBossPhase(2); this.refreshLiveBossTelemetry(); });
    document.getElementById('db-reset-cds')?.addEventListener('click', () => { this.bridge.resetBossCooldowns(); this.refreshLiveBossTelemetry(); });

    document.getElementById('db-atk-sweep')?.addEventListener('click', () => { this.bridge.triggerBossAttack('sweeping_strike'); this.refreshLiveBossTelemetry(); });
    document.getElementById('db-atk-slam')?.addEventListener('click', () => { this.bridge.triggerBossAttack('ground_slam'); this.refreshLiveBossTelemetry(); });
    document.getElementById('db-atk-barrage')?.addEventListener('click', () => { this.bridge.triggerBossAttack('energy_barrage'); this.refreshLiveBossTelemetry(); });
    document.getElementById('db-atk-lunge')?.addEventListener('click', () => { this.bridge.triggerBossAttack('charge_lunge'); this.refreshLiveBossTelemetry(); });
  }

  // =========================================================================
  // TAB: ENEMY BALANCING & ROUND SIMULATOR
  // =========================================================================
  private renderBalancingTab(): void {
    const cfg = this.bridge.getBalanceConfig();
    const rs = this.bridge.getRoundState();
    const preview = this.bridge.getRoundPlanSummary(rs.round, rs.isSpecial);

    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    // 1. Round Simulator & Quick Test Scenarios
    const simCard = document.createElement('div');
    simCard.className = 'dev-card';
    simCard.innerHTML = `
      <div class="dev-card-title">ROUND SIMULATOR — ACTIVE: ROUND ${rs.round}${rs.isSpecial ? ' (EMBER HOUNDS)' : ''} • QUEUE ${rs.queue}</div>
      <div class="dev-row-wrap">
        <button class="dev-btn sm" data-sim-r="1">R1 (Early)</button>
        <button class="dev-btn sm" data-sim-r="3">R3 (Early)</button>
        <button class="dev-btn sm accent" data-sim-r="5" data-sim-sp="1">R5 (Hellhounds)</button>
        <button class="dev-btn sm" data-sim-r="7">R7 (Mid + Armored)</button>
        <button class="dev-btn sm" data-sim-r="10">R10 (Mid-Late)</button>
        <button class="dev-btn sm" data-sim-r="15">R15 (Late)</button>
        <button class="dev-btn sm" data-sim-r="20">R20 (Endgame)</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:8px;">
        <label class="dev-inline-field">SIMULATE ROUND <input type="number" id="bal-sim-round" min="1" max="100" value="${rs.round}"></label>
        <button class="dev-btn accent" id="bal-sim-normal">SIMULATE NORMAL</button>
        <button class="dev-btn" id="bal-sim-hound">TRIGGER HELLHOUND ROUND</button>
        <button class="dev-btn" id="bal-spawn-crawlers">TEST CRAWLERS (+3)</button>
        <button class="dev-btn" id="bal-nav-check">AI NAV &amp; COLLISION CHECK</button>
      </div>
      <div id="bal-round-preview" style="margin-top:8px;font-size:11px;color:#9ab0c4;line-height:1.45;">
        WAVE PLAN (R${preview.round}): Total <strong>${preview.totalEnemies}</strong> • Max Active <strong>${preview.maxSimultaneous}</strong> • Spawn <strong>${preview.spawnIntervalSec}s</strong><br>
        Standard: <strong>${preview.standardHp} HP</strong> / ${preview.standardSpeed} m/s / ${preview.standardDamage} dmg &nbsp;|&nbsp;
        Sprinter: <strong>${Math.round(preview.sprinterChance * 100)}%</strong> (Cap ${preview.maxSimultaneousSprinters}) / ${preview.sprinterSpeed} m/s / ${preview.sprinterDamage} dmg<br>
        Armored: <strong>${preview.armoredCount}</strong> (Cap ${preview.maxSimultaneousArmored}) • ${preview.armoredHp} HP + ${preview.armoredArmor} ARM • ${preview.armoredSpeed} m/s &nbsp;|&nbsp;
        Agile: <strong>${preview.agileCount}</strong> (Cap ${preview.maxSimultaneousAgile}) • ${preview.agileHp} HP • ${preview.agileSpeed} m/s<br>
        Ember Hound (SR#${preview.specialRoundIndex}): <strong>${preview.houndHp} HP</strong> / ${preview.houndSpeed} m/s / ${preview.houndDamage} dmg &nbsp;|&nbsp;
        Crawler: ${preview.crawlerSpeed} m/s / ${preview.crawlerDamage} dmg
      </div>
      <div id="bal-nav-result" style="margin-top:6px;font-size:11px;color:#7de6b8;"></div>
    `;
    wrap.appendChild(simCard);

    // 2. Global Round Scaling & Spawn Frequency Controls
    const globalCard = document.createElement('div');
    globalCard.className = 'dev-card';
    globalCard.innerHTML = `
      <div class="dev-card-title">ROUND SCALING, SPAWN FREQUENCY &amp; SPECIAL CAPS</div>
      <div class="dev-grid-2">
        <label class="dev-inline-field">Round Difficulty Scale (0.25–3.0) <input type="number" step="0.05" min="0.25" max="3.0" id="bal-diff-scale" value="${cfg.roundDifficultyScale}"></label>
        <label class="dev-inline-field">Spawn Frequency Mult (0.25–3.0) <input type="number" step="0.05" min="0.25" max="3.0" id="bal-spawn-freq" value="${cfg.spawnFrequencyMult}"></label>
        <label class="dev-inline-field">Max Simultaneous Enemies (4–32) <input type="number" step="1" min="4" max="32" id="bal-max-sim" value="${cfg.maxSimultaneousEnemies}"></label>
        <label class="dev-inline-field">Special Enemy Freq Mult (0–3.0) <input type="number" step="0.1" min="0" max="3.0" id="bal-special-freq" value="${cfg.specialEnemyFrequencyMult}"></label>
        <label class="dev-inline-field">Max Simultaneous Sprinters (0–12) <input type="number" step="1" min="0" max="12" id="bal-max-sprint" value="${cfg.maxSimultaneousSprintersCap}"></label>
        <label class="dev-inline-field">Hellhound Wave Scale (0.4–2.5) <input type="number" step="0.1" min="0.4" max="2.5" id="bal-hound-wave" value="${cfg.houndWaveScale}"></label>
        <label class="dev-inline-field">Max Simultaneous Hounds (1–8) <input type="number" step="1" min="1" max="8" id="bal-max-hounds" value="${cfg.maxSimultaneousHoundsCap}"></label>
        <label class="dev-inline-field">Crawler Transform Mult (0–2.5) <input type="number" step="0.1" min="0" max="2.5" id="bal-crawler-chance" value="${cfg.crawlerTransformChanceMult}"></label>
      </div>
    `;
    wrap.appendChild(globalCard);

    // 3. Per-Enemy Multipliers Matrix
    const enemyCard = document.createElement('div');
    enemyCard.className = 'dev-card';
    const enemyRows: Array<{ key: BalanceEnemyKey; label: string; hasArmor?: boolean }> = [
      { key: 'standard', label: 'Standard Zombie' },
      { key: 'sprinter', label: 'Sprinter' },
      { key: 'armored_unit', label: 'Heavy Containment Subject', hasArmor: true },
      { key: 'agile_subject', label: 'Experimental Stalker' },
      { key: 'ember_hound', label: 'Ember Hound (Hellhound)' },
      { key: 'crawler', label: 'Crawler' },
    ];
    let rowsHtml = '';
    for (const row of enemyRows) {
      const m = cfg.enemies[row.key];
      rowsHtml += `
        <div class="dev-row-wrap" style="margin-bottom:6px;padding:6px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:4px;">
          <div style="width:100%;font-size:11px;font-weight:700;color:#e6eef6;margin-bottom:4px;">${row.label}</div>
          <label class="dev-inline-field">HP× <input type="number" step="0.1" min="0.2" max="4.0" id="bal-${row.key}-hp" value="${m.healthMult}"></label>
          <label class="dev-inline-field">DMG× <input type="number" step="0.1" min="0.2" max="4.0" id="bal-${row.key}-dmg" value="${m.damageMult}"></label>
          <label class="dev-inline-field">SPD× <input type="number" step="0.05" min="0.25" max="2.5" id="bal-${row.key}-spd" value="${m.speedMult}"></label>
          ${row.hasArmor ? `<label class="dev-inline-field">ARMOR× <input type="number" step="0.1" min="0.1" max="4.0" id="bal-${row.key}-arm" value="${m.armorMult ?? 1.0}"></label>` : ''}
        </div>
      `;
    }
    enemyCard.innerHTML = `
      <div class="dev-card-title">PER-ENEMY LIVE MULTIPLIERS (HEALTH / DAMAGE / SPEED / ARMOR)</div>
      ${rowsHtml}
      <div class="dev-row-wrap" style="margin-top:8px;">
        <button class="dev-btn accent" id="bal-apply-all">APPLY BALANCING LIVE</button>
        <button class="dev-btn danger" id="bal-reset-all">RESET TO DEFAULTS</button>
      </div>
    `;
    wrap.appendChild(enemyCard);

    this.bodyEl.appendChild(wrap);

    // Wire Simulator Buttons
    simCard.querySelectorAll<HTMLButtonElement>('[data-sim-r]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetR = parseInt(btn.dataset.simR || '1', 10);
        const forceSp = btn.dataset.simSp === '1';
        const res = this.bridge.simulateRound(targetR, forceSp);
        this.log('info', 'BALANCE', `Simulated Round ${res.round}${res.isSpecialRound ? ' (Ember Hounds)' : ''}: ${res.totalEnemies} enemies, HP=${res.standardHp}`);
        this.renderActiveTab();
      });
    });

    document.getElementById('bal-sim-normal')?.addEventListener('click', () => {
      const r = Math.max(1, parseInt((document.getElementById('bal-sim-round') as HTMLInputElement).value, 10) || 1);
      const res = this.bridge.simulateRound(r, false);
      this.log('info', 'BALANCE', `Simulated Normal Round ${res.round} (${res.totalEnemies} enemies, Armored=${res.armoredCount}, Agile=${res.agileCount})`);
      this.renderActiveTab();
    });

    document.getElementById('bal-sim-hound')?.addEventListener('click', () => {
      const r = Math.max(5, parseInt((document.getElementById('bal-sim-round') as HTMLInputElement).value, 10) || 5);
      const res = this.bridge.simulateRound(r, true);
      this.log('info', 'BALANCE', `Simulated Hellhound Round ${res.round} (${res.totalEnemies} Ember Hounds via lightning teleport)`);
      this.renderActiveTab();
    });

    document.getElementById('bal-spawn-crawlers')?.addEventListener('click', () => {
      const spawned = this.bridge.spawnDevEnemies('crawler', 3, 'front');
      this.log('info', 'BALANCE', `Spawned ${spawned} Crawlers for collision, hitbox & round-tracking test.`);
    });

    document.getElementById('bal-nav-check')?.addEventListener('click', () => {
      const check = this.bridge.runAiNavigationCheck();
      const out = document.getElementById('bal-nav-result');
      if (out) {
        out.textContent = `ALIVE: ${check.totalAlive} (Sprinters ${check.sprintersCount}, Crawlers ${check.crawlersCount}, Armored ${check.armoredCount}, Agile ${check.agileCount}, Hounds ${check.houndsCount}) • STUCK: ${check.stuckCount} • INVALID POS: ${check.invalidGeometryCount} — ${check.notes.join(' | ')}`;
      }
      this.log(check.stuckCount > 0 || check.invalidGeometryCount > 0 ? 'warn' : 'info', 'AI_NAV', `AI Nav Check: alive=${check.totalAlive}, stuck=${check.stuckCount}, invalid=${check.invalidGeometryCount}`);
    });

    // Wire Apply / Reset Balancing
    document.getElementById('bal-apply-all')?.addEventListener('click', () => {
      const readNum = (id: string, fb: number) => {
        const v = parseFloat((document.getElementById(id) as HTMLInputElement)?.value);
        return Number.isFinite(v) ? v : fb;
      };
      const enemies: Partial<Record<BalanceEnemyKey, Partial<EnemyMultiplierConfig>>> = {};
      for (const row of enemyRows) {
        enemies[row.key] = {
          healthMult: readNum(`bal-${row.key}-hp`, 1.0),
          damageMult: readNum(`bal-${row.key}-dmg`, 1.0),
          speedMult: readNum(`bal-${row.key}-spd`, 1.0),
          ...(row.hasArmor ? { armorMult: readNum(`bal-${row.key}-arm`, 1.0) } : {}),
        };
      }
      this.bridge.setBalanceConfig(
        {
          roundDifficultyScale: readNum('bal-diff-scale', 1.0),
          spawnFrequencyMult: readNum('bal-spawn-freq', 1.0),
          maxSimultaneousEnemies: readNum('bal-max-sim', 20),
          specialEnemyFrequencyMult: readNum('bal-special-freq', 1.0),
          maxSimultaneousSprintersCap: readNum('bal-max-sprint', 5),
          houndWaveScale: readNum('bal-hound-wave', 1.0),
          maxSimultaneousHoundsCap: readNum('bal-max-hounds', 4),
          crawlerTransformChanceMult: readNum('bal-crawler-chance', 1.0),
          enemies,
        },
        true
      );
      this.log('info', 'BALANCE', 'Applied live enemy balancing & round scaling configuration.');
      this.renderActiveTab();
    });

    document.getElementById('bal-reset-all')?.addEventListener('click', () => {
      this.bridge.resetBalanceConfig();
      this.log('info', 'BALANCE', 'Reset all enemy balancing & round scaling parameters to defaults.');
      this.renderActiveTab();
    });
  }
}
