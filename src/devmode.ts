import {
  BuildableId,
  DiagnosticEntry,
  GameplayIntegrityReport,
  GraphicsPresetId,
  GraphicsSettings,
  HardwareDetectionResult,
  LastShotTelemetry,
  MeleeWeaponId,
  PowerUpType,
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

export type DevTabId = 'weapons' | 'zombies' | 'rounds' | 'player' | 'map' | 'mapdebug' | 'quests' | 'graphics' | 'diagnostics' | 'presets' | string;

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

export type DevEnemyType = 'standard' | 'sprinter' | 'crawler' | 'ember_hound' | 'heavy_subject' | 'stalker';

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
  spawnDevEnemies(type: DevEnemyType, count: number, location: DevSpawnLocation, customHp?: number): number;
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

  // Developer Movement Modes (Flight & Noclip — Dev Mode Only)
  getDevMovementState(): { flightMode: boolean; noclipMode: boolean; flightSpeed: number; noclipSpeed: number };
  setFlightMode(enabled: boolean): void;
  setNoclipMode(enabled: boolean): void;
  setFlightSpeed(speed: number): void;
  setNoclipSpeed(speed: number): void;
  snapToSafeGround(): void;

  // Diagnostics & Debug Vis
  getDiagnosticsSnapshot(): DevDiagnosticsSnapshot;
  getDebugVisFlags(): DevDebugVisFlags;
  setDebugVisFlag(key: keyof DevDebugVisFlags, value: boolean): void;

  // Map Debugging, Interactable Inspection & Automated Validation
  runMapValidation(): MapValidationReport;
  getMapDebugVisFlags(): MapDebugVisFlags;
  setMapDebugVisFlag(key: keyof MapDebugVisFlags, value: boolean): void;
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

  // Presets
  runPreset(presetId: string, selectedWeaponId: WeaponId, hordeCount: number): void;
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
  private lastSpawnConfig: { type: DevEnemyType; count: number; location: DevSpawnLocation; customHp?: number } | null = null;

  // Persistent Horde preset count
  private presetHordeCount = 15;

  // Rolling Diagnostics Log
  private logs: DiagnosticEntry[] = [];
  private readonly maxLogs = 80;
  private liveRefreshTimer = 0;

  // Map Debugging & Validation state
  private lastMapReport: MapValidationReport | null = null;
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
        const def = WEAPON_DEFS[id];
        const proto = isPrototypeWeapon(id);
        const card = document.createElement('div');
        card.className = 'dev-weapon-card' + (proto ? ' proto' : '') + (this.selectedWeaponId === id ? ' selected' : '');
        card.innerHTML = `
          <div class="dw-head">
            <span class="dw-name">${overclockOnly ? def.overclock.name : def.name}</span>
            <span class="dw-cat">${proto ? 'PROTOTYPE' : def.category.toUpperCase()}</span>
          </div>
          <div class="dw-sub">${overclockOnly ? def.overclock.description : `MK-II: ${def.overclock.name}`} • DMG ${overclockOnly ? def.overclock.damage : def.damage} • MAG ${overclockOnly ? def.overclock.magSize : def.magSize}</div>
          <div class="dw-actions">
            ${overclockOnly ? '' : '<button class="dev-btn sm" data-mode="normal">EQUIP</button>'}
            <button class="dev-btn sm accent" data-mode="oc">${overclockOnly ? 'EQUIP OVERCLOCKED' : 'OVERCLOCKED'}</button>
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
            <option value="heavy_subject" ${this.zombieType === 'heavy_subject' ? 'selected' : ''}>Heavy Containment Subject</option>
            <option value="stalker" ${this.zombieType === 'stalker' ? 'selected' : ''}>Experimental Stalker</option>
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
      </div>
      <div class="dev-row-wrap" style="margin-top:10px;">
        <button class="dev-btn accent" id="dz-spawn">SPAWN SELECTED</button>
        <button class="dev-btn" id="dz-spawn-1">+1 SINGLE</button>
        <button class="dev-btn" id="dz-spawn-5">+5 GROUP</button>
        <button class="dev-btn" id="dz-spawn-15">+15 HORDE</button>
      </div>
      <div class="dev-row-wrap" style="margin-top:8px;">
        <button class="dev-btn ${aiPaused ? 'on' : ''}" id="dz-ai-toggle">${aiPaused ? 'RESUME ZOMBIE AI' : 'PAUSE ZOMBIE AI'}</button>
        <button class="dev-btn" id="dz-reset-last">RESET SPAWNED ENEMIES</button>
        <button class="dev-btn danger" id="dz-clear-all">CLEAR ALL ENEMIES</button>
      </div>
    `;
    wrap.appendChild(card);
    this.bodyEl.appendChild(wrap);

    const readForm = () => {
      this.zombieType = (document.getElementById('dz-type') as HTMLSelectElement).value as DevEnemyType;
      this.zombieLocation = (document.getElementById('dz-loc') as HTMLSelectElement).value as DevSpawnLocation;
      this.zombieCount = Math.max(1, Math.min(30, parseInt((document.getElementById('dz-count') as HTMLInputElement).value, 10) || 1));
      this.zombieCustomHp = (document.getElementById('dz-hp') as HTMLInputElement).value.trim();
      const hpNum = this.zombieCustomHp ? Math.max(1, parseInt(this.zombieCustomHp, 10) || 0) : undefined;
      return { type: this.zombieType, count: this.zombieCount, location: this.zombieLocation, customHp: hpNum };
    };

    const doSpawn = (countOverride?: number) => {
      const cfg = readForm();
      const count = countOverride ?? cfg.count;
      this.lastSpawnConfig = { ...cfg, count };
      const spawned = this.bridge.spawnDevEnemies(cfg.type, count, cfg.location, cfg.customHp);
      this.log('info', 'ZOMBIES', `Spawned ${spawned}x ${cfg.type} at ${cfg.location}${cfg.customHp ? ` (HP=${cfg.customHp})` : ''}`);
      this.renderActiveTab();
    };

    document.getElementById('dz-spawn')?.addEventListener('click', () => doSpawn());
    document.getElementById('dz-spawn-1')?.addEventListener('click', () => doSpawn(1));
    document.getElementById('dz-spawn-5')?.addEventListener('click', () => doSpawn(5));
    document.getElementById('dz-spawn-15')?.addEventListener('click', () => doSpawn(15));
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
          this.lastSpawnConfig.customHp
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
    const rep = this.lastMapReport;
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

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
            ? '<div class="dev-log-entry info">All automated checks passed: 0 missing colliders, 0 floating objects, 0 doorway blockers, 0 invalid spawns, all 11 sectors connected.</div>'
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
    const quests = this.bridge.getQuests();
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    for (const q of quests) {
      const card = document.createElement('div');
      card.className = 'dev-card';
      const diffBadge = q.difficulty.toUpperCase();
      card.innerHTML = `
        <div class="dev-row-wrap" style="justify-content:space-between;margin-bottom:8px;">
          <div>
            <div class="dev-card-title" style="margin:0;">[${diffBadge}] ${q.title} — ${q.stepIndex}/${q.totalSteps}</div>
            <div class="dq-status">Reward: ${WEAPON_DEFS[q.rewardWeaponId].name} • ${q.statusLabel}</div>
          </div>
          <div class="dev-row-wrap">
            <button class="dev-btn sm accent" data-q-adv="${q.id}">ADVANCE STAGE</button>
            <button class="dev-btn sm" data-q-enc="${q.id}">TEST ENCOUNTER</button>
            <button class="dev-btn sm" data-q-comp="${q.id}">COMPLETE ALL</button>
            <button class="dev-btn sm danger" data-q-reset="${q.id}">RESET</button>
          </div>
        </div>
        <div class="dev-section-stack" style="gap:4px;">
          ${q.stages
            .map(
              (st, idx) => `
            <div class="dev-quest-row" style="padding:5px 8px;">
              <div>
                <div class="dq-title" style="font-size:12px;">${idx + 1}. ${st.label} <span style="opacity:0.7;">[${st.zone.toUpperCase()}]</span></div>
                <div class="dq-status" style="font-size:11px;color:${st.status === 'done' ? '#45d178' : st.status === 'active' ? '#f4a236' : '#8899aa'};">${st.status.toUpperCase()}</div>
              </div>
              <div class="dev-row-wrap">
                <button class="dev-btn sm" data-tp-x="${st.teleportPos.x}" data-tp-z="${st.teleportPos.z}" data-tp-yaw="${st.teleportPos.yaw ?? 0}">TP</button>
                <button class="dev-btn sm accent" data-q-stage="${q.id}::${st.id}">TRIGGER</button>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `;
      wrap.appendChild(card);
    }

    const futureCard = document.createElement('div');
    futureCard.className = 'dev-card';
    futureCard.innerHTML = `
      <div class="dev-card-title" style="margin-bottom:4px;">[HARD] MAIN STORY EASTER EGG — RESERVED</div>
      <div class="dq-status">Reserved for a future development stage. Only Easy and Medium Easter Eggs are active in this build.</div>
    `;
    wrap.appendChild(futureCard);

    this.bodyEl.appendChild(wrap);

    wrap.querySelectorAll('[data-q-adv]').forEach((el) => {
      el.addEventListener('click', () => {
        this.bridge.advanceQuestStage((el as HTMLElement).dataset.qAdv!);
        this.renderActiveTab();
      });
    });
    wrap.querySelectorAll('[data-q-enc]').forEach((el) => {
      el.addEventListener('click', () => {
        this.bridge.triggerQuestEncounter((el as HTMLElement).dataset.qEnc!);
        this.bridge.closeDevPanel();
      });
    });
    wrap.querySelectorAll('[data-q-comp]').forEach((el) => {
      el.addEventListener('click', () => {
        this.bridge.completeQuest((el as HTMLElement).dataset.qComp!);
        this.renderActiveTab();
      });
    });
    wrap.querySelectorAll('[data-q-reset]').forEach((el) => {
      el.addEventListener('click', () => {
        this.bridge.resetQuest((el as HTMLElement).dataset.qReset!);
        this.renderActiveTab();
      });
    });
    wrap.querySelectorAll('[data-q-stage]').forEach((el) => {
      el.addEventListener('click', () => {
        const [qid, sid] = ((el as HTMLElement).dataset.qStage || '').split('::');
        if (qid && sid) {
          this.bridge.completeQuestStage(qid, sid);
          this.renderActiveTab();
        }
      });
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
    if (!gridEl) return;
    const m = this.bridge.getGraphicsMetrics();
    const g = this.bridge.getGraphicsSettings();
    gridEl.innerHTML = `
      <div class="dd-cell"><b>FPS &amp; FRAME TIME</b><span>${m.fps} FPS (${m.frameMs.toFixed(1)} ms) • Cap: ${g.fpsLimit === 0 ? 'UNLIMITED' : g.fpsLimit + ' FPS'}</span></div>
      <div class="dd-cell"><b>RENDER PIPELINE</b><span>Preset: ${g.preset.toUpperCase()} • DPR: ${m.pixelRatio.toFixed(2)} • Post-FX: ${m.postFxActive ? 'BLOOM+FXAA' : 'DIRECT'}</span></div>
      <div class="dd-cell"><b>GPU DRAW CALLS</b><span>Calls: ${m.drawCalls} • Triangles: ${m.triangles.toLocaleString()}</span></div>
      <div class="dd-cell"><b>LIGHTS &amp; PARTICLES</b><span>Active Lights: ${m.activeLights}/${m.totalLights} • Dynamic VFX: ${m.activeParticles} • Zombies: ${this.bridge.getAliveEnemyCount()}</span></div>
    `;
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
    document.getElementById('dd-clear-logs')?.addEventListener('click', () => {
      this.clearLogs();
    });

    this.refreshLiveDiagnostics();
  }

  private refreshLiveDiagnostics(): void {
    const gridEl = document.getElementById('dd-live-grid');
    if (gridEl) {
      const s = this.bridge.getDiagnosticsSnapshot();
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
  // TAB 8: QUICK TESTING PRESETS
  // =========================================================================
  private renderPresetsTab(): void {
    const wrap = document.createElement('div');
    wrap.className = 'dev-section-stack';

    const cfgCard = document.createElement('div');
    cfgCard.className = 'dev-card';
    cfgCard.innerHTML = `
      <div class="dev-card-title">QUICK TESTING PRESETS (USES REAL GAMEPLAY SYSTEMS)</div>
      <div class="dev-row-wrap" style="margin-bottom:10px;">
        <label class="dev-inline-field">WEAPON TEST TARGET
          <select id="dp-preset-weapon" class="dev-select">
            ${ALL_WEAPON_IDS.map((id) => `<option value="${id}" ${this.selectedWeaponId === id ? 'selected' : ''}>${WEAPON_DEFS[id].name}</option>`).join('')}
          </select>
        </label>
        <label class="dev-inline-field">HORDE COUNT <input type="number" id="dp-preset-horde" min="5" max="30" value="${this.presetHordeCount}"></label>
      </div>
      <div class="dev-preset-grid" id="dp-preset-grid"></div>
    `;
    wrap.appendChild(cfgCard);
    this.bodyEl.appendChild(wrap);

    const presets: Array<{ id: string; title: string; desc: string }> = [
      { id: 'dual_wield_test', title: 'Dual-Wield Explosive Test', desc: 'Triggers Emergency Protocol with Overclocked Explosive Dual Pistols (LMB=Left, RMB=Right) + targets.' },
      { id: 'special_enemies_test', title: 'Special Enemies Test', desc: 'Spawns 1 Heavy Containment Subject + 2 Experimental Stalkers ahead with full loadout.' },
      { id: 'quest_easy_test', title: 'Easy Quest Preset (Vortex)', desc: 'Unlocks path & prepares Project Vortex Recovery (5 stages) for instant testing.' },
      { id: 'quest_medium_test', title: 'Medium Quest Preset (Cryo)', desc: 'Powers facility & prepares Thermal Purge Protocol (8 stages) for Cryo-Vortex Projector.' },
      { id: 'traps_buildables_test', title: 'Traps & Buildables Test', desc: 'Powers facility, unlocks all 16 sectors, grants 20,000 pts, crafts all 3 buildables, teleports to Reactor.' },
      { id: 'weapon_test', title: 'Weapon Test', desc: 'Equips selected weapon with full ammo & pauses round progression.' },
      { id: 'vortex_pulse_test', title: 'Vortex Pulse Pistol Test', desc: 'Equips Vortex Pulse Pistol (slot 1) + Overdrive (slot 2) and spawns a zombie group.' },
      { id: 'prototype_test', title: 'Prototype Weapon Test', desc: 'Grants Tactical Holster + all Experimental Prototypes & full ammo.' },
      { id: 'headshot_test', title: 'Headshot Test', desc: 'Spawns a clean horizontal row of 5 standard zombies with AI paused for headshot calibration.' },
      { id: 'horde_test', title: 'Horde Test', desc: 'Spawns a live horde of mixed normal + sprinter zombies with active AI.' },
      { id: 'ember_hound_test', title: 'Ember Hound Test', desc: 'Immediately initiates a real Ember Hound special round and queues a lightning strike.' },
    ];

    const grid = document.getElementById('dp-preset-grid')!;
    for (const p of presets) {
      const btn = document.createElement('button');
      btn.className = 'dev-preset-btn';
      btn.innerHTML = `<strong>${p.title}</strong><span>${p.desc}</span>`;
      btn.addEventListener('click', () => {
        this.selectedWeaponId = (document.getElementById('dp-preset-weapon') as HTMLSelectElement).value as WeaponId;
        this.presetHordeCount = Math.max(5, Math.min(30, parseInt((document.getElementById('dp-preset-horde') as HTMLInputElement).value, 10) || 15));
        this.bridge.runPreset(p.id, this.selectedWeaponId, this.presetHordeCount);
        this.log('info', 'PRESET', `Executed preset: ${p.title}`);
        this.bridge.closeDevPanel();
      });
      grid.appendChild(btn);
    }
  }
}
