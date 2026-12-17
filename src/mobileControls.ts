import {
  MobileControlId,
  MobileControlLayoutItem,
  MobileHudPresetId,
  MobileInputMode,
  MobileSettings,
} from './types';

export interface MobileEnvironmentInfo {
  isTouchCapable: boolean;
  isCoarsePointer: boolean;
  isMobileUA: boolean;
  isSmallViewport: boolean;
  isMobileBrowser: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isPortrait: boolean;
  platformLabel: string;
}

export interface MobileInteractionInfo {
  visible: boolean;
  label: string;
  costText: string;
  holdMode: boolean;
  canTrigger: boolean;
  isRevive: boolean;
  revivePct: number;
}

export interface MobileHudSyncState {
  screen: 'title' | 'playing' | 'paused' | 'gameover';
  settingsOpen: boolean;
  devPanelOpen: boolean;
  devModeActive: boolean;
  downed: boolean;
  downedWithDefib: boolean;
  reviveProgress: number;
  lastStandActive: boolean;
  dualWieldActive: boolean;
  adsActive: boolean;
  adsBlend: number;
  reloading: boolean;
  stance: 'standing' | 'crouching' | 'prone';
  diving: boolean;
  cookingFrag: boolean;
  fragCookFraction: number;
  grenades: number;
  specialGrenades: number;
  specialGrenadeLabel: string;
  activeSlot: number;
  loadout: Array<{ name: string; shortName: string; mag: number; reserve: number; overclocked: boolean }>;
  protoSpecialVisible: boolean;
  protoSpecialReady: boolean;
  protoSpecialLabel: string;
  deployableVisible: boolean;
  deployableLabel: string;
  inspecting: boolean;
  scoreboardVisible: boolean;
  interaction: MobileInteractionInfo;
}

export interface MobileGameBridge {
  getSettings: () => MobileSettings;
  saveSettings: () => void;
  getInvertY: () => boolean;
  isPlaying: () => boolean;
  unlockAudio: () => void;
  rotateCamera: (deltaYaw: number, deltaPitch: number) => void;
  fireDualWieldHand: (hand: 'left' | 'right') => void;
  triggerReload: () => void;
  triggerJump: () => void;
  triggerCrouch: () => void;
  triggerProne: () => void;
  triggerMelee: () => void;
  triggerInteractTap: () => void;
  switchWeaponSlot: (slot: number) => void;
  startCookFrag: () => void;
  releaseCookedFrag: () => void;
  triggerSpecialGrenade: () => void;
  triggerProtoSpecial: () => void;
  triggerDeployBuildable: () => void;
  triggerInspect: () => void;
  triggerPause: () => void;
  toggleScoreboard: () => void;
  toggleDevPanel: () => void;
  onMobileActiveChanged: (active: boolean) => void;
}

export const MOBILE_CONTROL_META: Record<
  MobileControlId,
  { label: string; optional: boolean; defaultW: number; defaultH: number }
> = {
  joystick: { label: 'Move Joystick', optional: false, defaultW: 112, defaultH: 112 },
  sprint: { label: 'Sprint Lock', optional: true, defaultW: 46, defaultH: 46 },
  fire: { label: 'Primary Fire', optional: false, defaultW: 68, defaultH: 68 },
  fire_left: { label: 'Dual Left Fire', optional: false, defaultW: 64, defaultH: 64 },
  ads: { label: 'Aim (ADS)', optional: false, defaultW: 54, defaultH: 54 },
  reload: { label: 'Reload', optional: false, defaultW: 48, defaultH: 48 },
  jump: { label: 'Jump', optional: false, defaultW: 48, defaultH: 48 },
  crouch: { label: 'Crouch / Dive', optional: false, defaultW: 48, defaultH: 48 },
  prone: { label: 'Prone', optional: true, defaultW: 44, defaultH: 44 },
  melee: { label: 'Melee', optional: true, defaultW: 48, defaultH: 48 },
  interact: { label: 'Interact / Buy', optional: false, defaultW: 148, defaultH: 46 },
  weapons: { label: 'Weapon Slots', optional: false, defaultW: 156, defaultH: 42 },
  frag: { label: 'Frag Grenade', optional: true, defaultW: 46, defaultH: 46 },
  special: { label: 'Special Grenade', optional: true, defaultW: 46, defaultH: 46 },
  proto_special: { label: 'Proto Special', optional: true, defaultW: 48, defaultH: 48 },
  deployable: { label: 'Deployable', optional: true, defaultW: 48, defaultH: 48 },
  inspect: { label: 'Inspect Weapon', optional: true, defaultW: 44, defaultH: 44 },
  pause: { label: 'Pause', optional: false, defaultW: 42, defaultH: 42 },
  scoreboard: { label: 'Scoreboard', optional: true, defaultW: 42, defaultH: 42 },
};

export const ALL_MOBILE_CONTROL_IDS = Object.keys(MOBILE_CONTROL_META) as MobileControlId[];

export function getPresetMobileLayout(preset: 'simple' | 'advanced'): Record<MobileControlId, MobileControlLayoutItem> {
  if (preset === 'simple') {
    return {
      joystick: { x: 13, y: 70, scale: 1.08, opacity: 0.78, visible: true },
      sprint: { x: 13, y: 36, scale: 0.95, opacity: 0.75, visible: false },
      fire: { x: 88, y: 69, scale: 1.12, opacity: 0.88, visible: true },
      fire_left: { x: 26, y: 46, scale: 1.0, opacity: 0.88, visible: true },
      ads: { x: 76, y: 55, scale: 1.0, opacity: 0.84, visible: true },
      reload: { x: 76, y: 80, scale: 0.98, opacity: 0.84, visible: true },
      jump: { x: 92, y: 38, scale: 0.98, opacity: 0.84, visible: true },
      crouch: { x: 83, y: 38, scale: 0.96, opacity: 0.82, visible: true },
      prone: { x: 74, y: 31, scale: 0.9, opacity: 0.78, visible: false },
      melee: { x: 66, y: 66, scale: 0.96, opacity: 0.82, visible: true },
      interact: { x: 50, y: 63, scale: 1.0, opacity: 0.92, visible: true },
      weapons: { x: 50, y: 87, scale: 0.96, opacity: 0.88, visible: true },
      frag: { x: 66, y: 87, scale: 0.94, opacity: 0.82, visible: true },
      special: { x: 34, y: 87, scale: 0.94, opacity: 0.82, visible: true },
      proto_special: { x: 65, y: 43, scale: 0.92, opacity: 0.86, visible: true },
      deployable: { x: 34, y: 66, scale: 0.92, opacity: 0.86, visible: true },
      inspect: { x: 65, y: 26, scale: 0.88, opacity: 0.76, visible: false },
      pause: { x: 95, y: 11, scale: 1.0, opacity: 0.84, visible: true },
      scoreboard: { x: 87, y: 11, scale: 1.0, opacity: 0.82, visible: true },
    };
  }
  // CODM-inspired Advanced layout
  return {
    joystick: { x: 13, y: 70, scale: 1.0, opacity: 0.75, visible: true },
    sprint: { x: 13, y: 35, scale: 0.94, opacity: 0.78, visible: true },
    fire: { x: 88, y: 69, scale: 1.04, opacity: 0.86, visible: true },
    fire_left: { x: 26, y: 46, scale: 0.96, opacity: 0.86, visible: true },
    ads: { x: 76.5, y: 55, scale: 0.98, opacity: 0.84, visible: true },
    reload: { x: 76.5, y: 81, scale: 0.96, opacity: 0.84, visible: true },
    jump: { x: 92, y: 38, scale: 0.96, opacity: 0.82, visible: true },
    crouch: { x: 83.5, y: 38, scale: 0.94, opacity: 0.82, visible: true },
    prone: { x: 75, y: 30, scale: 0.92, opacity: 0.78, visible: true },
    melee: { x: 66, y: 66, scale: 0.94, opacity: 0.82, visible: true },
    interact: { x: 50, y: 63, scale: 0.98, opacity: 0.92, visible: true },
    weapons: { x: 50, y: 87, scale: 0.94, opacity: 0.88, visible: true },
    frag: { x: 66, y: 87, scale: 0.92, opacity: 0.82, visible: true },
    special: { x: 34, y: 87, scale: 0.92, opacity: 0.82, visible: true },
    proto_special: { x: 65, y: 42, scale: 0.92, opacity: 0.86, visible: true },
    deployable: { x: 34, y: 66, scale: 0.92, opacity: 0.86, visible: true },
    inspect: { x: 65, y: 26, scale: 0.88, opacity: 0.78, visible: true },
    pause: { x: 95, y: 11, scale: 1.0, opacity: 0.84, visible: true },
    scoreboard: { x: 87, y: 11, scale: 1.0, opacity: 0.82, visible: true },
  };
}

export function cloneDefaultMobileSettings(): MobileSettings {
  return {
    inputMode: 'auto',
    cameraSensitivity: 1.0,
    adsSensitivity: 0.65,
    aimAcceleration: 0.25,
    joystickSize: 1.0,
    joystickOpacity: 0.75,
    buttonSize: 1.0,
    buttonOpacity: 0.82,
    autoSprint: true,
    adsMode: 'toggle',
    fireButtonBehavior: 'hold',
    gyroscopeEnabled: false,
    leftHanded: false,
    hapticsEnabled: true,
    layoutPreset: 'advanced',
    customLayout: {},
  };
}

export function sanitizeMobileSettings(raw: Partial<MobileSettings> | null | undefined): MobileSettings {
  const base = cloneDefaultMobileSettings();
  if (!raw || typeof raw !== 'object') return base;

  if (raw.inputMode === 'auto' || raw.inputMode === 'desktop' || raw.inputMode === 'mobile') {
    base.inputMode = raw.inputMode;
  }
  if (typeof raw.cameraSensitivity === 'number' && Number.isFinite(raw.cameraSensitivity)) {
    base.cameraSensitivity = Math.max(0.3, Math.min(2.5, raw.cameraSensitivity));
  }
  if (typeof raw.adsSensitivity === 'number' && Number.isFinite(raw.adsSensitivity)) {
    base.adsSensitivity = Math.max(0.2, Math.min(1.5, raw.adsSensitivity));
  }
  if (typeof raw.aimAcceleration === 'number' && Number.isFinite(raw.aimAcceleration)) {
    base.aimAcceleration = Math.max(0, Math.min(1.0, raw.aimAcceleration));
  }
  if (typeof raw.joystickSize === 'number' && Number.isFinite(raw.joystickSize)) {
    base.joystickSize = Math.max(0.7, Math.min(1.4, raw.joystickSize));
  }
  if (typeof raw.joystickOpacity === 'number' && Number.isFinite(raw.joystickOpacity)) {
    base.joystickOpacity = Math.max(0.25, Math.min(1.0, raw.joystickOpacity));
  }
  if (typeof raw.buttonSize === 'number' && Number.isFinite(raw.buttonSize)) {
    base.buttonSize = Math.max(0.7, Math.min(1.4, raw.buttonSize));
  }
  if (typeof raw.buttonOpacity === 'number' && Number.isFinite(raw.buttonOpacity)) {
    base.buttonOpacity = Math.max(0.25, Math.min(1.0, raw.buttonOpacity));
  }
  if (typeof raw.autoSprint === 'boolean') base.autoSprint = raw.autoSprint;
  if (raw.adsMode === 'toggle' || raw.adsMode === 'hold') base.adsMode = raw.adsMode;
  if (raw.fireButtonBehavior === 'hold' || raw.fireButtonBehavior === 'tap_ads') {
    base.fireButtonBehavior = raw.fireButtonBehavior;
  }
  if (typeof raw.gyroscopeEnabled === 'boolean') base.gyroscopeEnabled = raw.gyroscopeEnabled;
  if (typeof raw.leftHanded === 'boolean') base.leftHanded = raw.leftHanded;
  if (typeof raw.hapticsEnabled === 'boolean') base.hapticsEnabled = raw.hapticsEnabled;
  if (raw.layoutPreset === 'simple' || raw.layoutPreset === 'advanced' || raw.layoutPreset === 'custom') {
    base.layoutPreset = raw.layoutPreset;
  }

  if (raw.customLayout && typeof raw.customLayout === 'object') {
    const cleanLayout: Partial<Record<MobileControlId, MobileControlLayoutItem>> = {};
    for (const id of ALL_MOBILE_CONTROL_IDS) {
      const item = (raw.customLayout as Record<string, unknown>)[id] as Partial<MobileControlLayoutItem> | undefined;
      if (!item || typeof item !== 'object') continue;
      cleanLayout[id] = {
        x: typeof item.x === 'number' && Number.isFinite(item.x) ? Math.max(4, Math.min(96, item.x)) : 50,
        y: typeof item.y === 'number' && Number.isFinite(item.y) ? Math.max(6, Math.min(94, item.y)) : 50,
        scale: typeof item.scale === 'number' && Number.isFinite(item.scale) ? Math.max(0.6, Math.min(1.5, item.scale)) : 1.0,
        opacity: typeof item.opacity === 'number' && Number.isFinite(item.opacity) ? Math.max(0.25, Math.min(1.0, item.opacity)) : 0.85,
        visible: typeof item.visible === 'boolean' ? item.visible : true,
      };
    }
    base.customLayout = cleanLayout;
  }

  return base;
}

export function detectMobileEnvironment(): MobileEnvironmentInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const hasTouchEvent = typeof window !== 'undefined' && ('ontouchstart' in window || maxTouchPoints > 0);
  const isCoarsePointer =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(any-pointer: coarse)').matches
      : false;
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobileUA = isIOS || isAndroid || /Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const h = typeof window !== 'undefined' ? window.innerHeight : 720;
  const minDim = Math.min(w, h);
  const isSmallViewport = minDim <= 900;
  const isPortrait = h > w;

  // Do not force mobile controls on desktop touchscreen laptops:
  // require mobile UA OR (coarse primary pointer + mobile/tablet viewport size)
  const primaryCoarse =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(pointer: coarse)').matches
      : false;
  const isMobileBrowser = hasTouchEvent && (isMobileUA || (primaryCoarse && isSmallViewport));

  let platformLabel = 'Desktop Browser';
  if (isIOS) platformLabel = 'iOS Mobile Browser';
  else if (isAndroid) platformLabel = 'Android Mobile Browser';
  else if (isMobileBrowser) platformLabel = 'Touch Mobile Browser';

  return {
    isTouchCapable: hasTouchEvent,
    isCoarsePointer,
    isMobileUA,
    isSmallViewport,
    isMobileBrowser,
    isIOS,
    isAndroid,
    isPortrait,
    platformLabel,
  };
}

export function shouldUseMobileControls(mode: MobileInputMode): boolean {
  if (mode === 'mobile') return true;
  if (mode === 'desktop') return false;
  return detectMobileEnvironment().isMobileBrowser;
}

export function parsePromptForMobile(promptHtml: string): { label: string; costText: string } {
  const tmp = document.createElement('div');
  tmp.innerHTML = promptHtml;
  // Remove desktop key badges like <span class="key-badge">F</span>
  tmp.querySelectorAll('.key-badge').forEach((el) => el.remove());
  const rawText = (tmp.textContent || '').replace(/\s+/g, ' ').trim();
  const costMatch = rawText.match(/(\[\s*[\d,]+\s*PTS\s*\]|[\d,]+\s*PTS)/i);
  let costText = '';
  let label = rawText;
  if (costMatch) {
    costText = costMatch[0].replace(/^\[|\]$/g, '').trim().toUpperCase();
    label = rawText.replace(costMatch[0], '').replace(/[—–\-•|]+$/g, '').trim();
  }
  label = label.replace(/^PRESS\s+/i, '').replace(/^HOLD\s+/i, '').trim();
  if (label.length > 34) {
    label = label.slice(0, 32).trim() + '…';
  }
  return {
    label: label || 'INTERACT',
    costText,
  };
}

export class MobileControlsController {
  private bridge: MobileGameBridge;
  private active = false;
  private env: MobileEnvironmentInfo;
  private portraitDismissed = false;

  // Live movement & action input state read by main.ts
  public moveX = 0; // -1..1 (right positive)
  public moveY = 0; // -1..1 (forward positive)
  public sprintLock = false;
  public autoSprintEngaged = false;
  public fireHeld = false;
  public fireTriggerConsumed = false;
  public adsToggled = false;
  public adsHeld = false;
  public interactHeld = false;

  // Multi-touch tracking (by touch.identifier; -1 reserved for mouse simulation)
  private joystickTouchId: number | null = null;
  private joystickOriginX = 0;
  private joystickOriginY = 0;
  private cameraTouchId: number | null = null;
  private cameraLastX = 0;
  private cameraLastY = 0;
  private buttonTouchIds = new Map<string, number>();
  private lastInteractTapTime = 0;
  private lastAdsBlend = 0;
  private lastDualWield = false;
  private lastStand = false;
  private lastLoadoutSig = '';
  private lastSyncScreen: MobileHudSyncState['screen'] = 'title';

  // Gyroscope tracking
  private gyroLastAlpha: number | null = null;
  private gyroLastBeta: number | null = null;
  private gyroBound = false;

  // DOM elements
  private rootEl: HTMLDivElement;
  private cameraZoneEl: HTMLDivElement;
  private joystickBaseEl: HTMLDivElement;
  private joystickKnobEl: HTMLDivElement;
  private joystickSprintArcEl: HTMLDivElement;
  private controlEls = new Map<MobileControlId, HTMLElement>();
  private devBtnEl: HTMLButtonElement;
  private interactLabelEl: HTMLSpanElement;
  private interactCostEl: HTMLSpanElement;
  private interactModeEl: HTMLSpanElement;
  private fragCountEl: HTMLSpanElement;
  private fragRingEl: HTMLDivElement;
  private specialCountEl: HTMLSpanElement;
  private specialNameEl: HTMLSpanElement;
  private protoBtnEl: HTMLButtonElement;
  private deployBtnEl: HTMLButtonElement;
  private weaponsBarEl: HTMLDivElement;
  private orientationOverlayEl: HTMLDivElement;

  // HUD Editor elements & state
  private editorOpen = false;
  private editorEl: HTMLDivElement;
  private editorStageEl: HTMLDivElement;
  private editorSelectedId: MobileControlId = 'fire';
  private editorDraftLayout: Record<MobileControlId, MobileControlLayoutItem>;
  private editorDraftPreset: MobileHudPresetId = 'advanced';
  private editorDragId: MobileControlId | null = null;
  private editorDragPointerId: number | null = null;
  private editorControlsEls = new Map<MobileControlId, HTMLDivElement>();
  private editorSelNameEl!: HTMLSpanElement;
  private editorScaleInput!: HTMLInputElement;
  private editorScaleVal!: HTMLSpanElement;
  private editorOpacityInput!: HTMLInputElement;
  private editorOpacityVal!: HTMLSpanElement;
  private editorVisibleBtn!: HTMLButtonElement;
  private editorPresetSelect!: HTMLSelectElement;

  private resizeListener: () => void;
  private blurListener: () => void;
  private gyroListener: (e: DeviceOrientationEvent) => void;

  constructor(bridge: MobileGameBridge) {
    this.bridge = bridge;
    this.env = detectMobileEnvironment();
    this.editorDraftLayout = getPresetMobileLayout('advanced');

    this.rootEl = document.createElement('div');
    this.rootEl.id = 'mobile-hud-layer';
    this.rootEl.setAttribute('aria-hidden', 'true');

    this.cameraZoneEl = document.createElement('div');
    this.cameraZoneEl.id = 'mobile-camera-zone';
    this.rootEl.appendChild(this.cameraZoneEl);

    // Build Joystick
    this.joystickBaseEl = document.createElement('div');
    this.joystickBaseEl.className = 'mob-ctrl mob-joystick';
    this.joystickBaseEl.dataset.ctrlId = 'joystick';
    this.joystickSprintArcEl = document.createElement('div');
    this.joystickSprintArcEl.className = 'mob-joystick-sprint-arc';
    this.joystickKnobEl = document.createElement('div');
    this.joystickKnobEl.className = 'mob-joystick-knob';
    this.joystickBaseEl.appendChild(this.joystickSprintArcEl);
    this.joystickBaseEl.appendChild(this.joystickKnobEl);
    this.rootEl.appendChild(this.joystickBaseEl);
    this.controlEls.set('joystick', this.joystickBaseEl);

    // Sprint Lock
    const sprintBtn = this.createActionButton('sprint', 'SPRINT', 'mob-btn-round mob-btn-sm');
    this.bindButtonTouch(sprintBtn, 'sprint', () => {
      this.sprintLock = !this.sprintLock;
      sprintBtn.classList.toggle('active', this.sprintLock);
      this.vibrate(10);
    });

    // Primary Fire (also Right Fire in Dual-Wield)
    const fireBtn = this.createActionButton('fire', 'FIRE', 'mob-btn-round mob-btn-fire');
    this.bindButtonTouch(
      fireBtn,
      'fire',
      () => {
        this.bridge.unlockAudio();
        if (this.lastDualWield) {
          this.bridge.fireDualWieldHand('right');
          this.vibrate(14);
          return;
        }
        this.fireHeld = true;
        this.fireTriggerConsumed = false;
        if (this.bridge.getSettings().fireButtonBehavior === 'tap_ads') {
          this.adsHeld = true;
        }
        this.vibrate(12);
      },
      () => {
        this.fireHeld = false;
        this.fireTriggerConsumed = false;
        if (this.bridge.getSettings().fireButtonBehavior === 'tap_ads') {
          this.adsHeld = false;
        }
      }
    );

    // Dual-Wield Left Fire
    const fireLeftBtn = this.createActionButton('fire_left', 'FIRE L', 'mob-btn-round mob-btn-fire-left');
    this.bindButtonTouch(fireLeftBtn, 'fire_left', () => {
      this.bridge.unlockAudio();
      if (this.lastDualWield) {
        this.bridge.fireDualWieldHand('left');
        this.vibrate(14);
      }
    });

    // ADS
    const adsBtn = this.createActionButton('ads', 'ADS', 'mob-btn-round mob-btn-ads');
    this.bindButtonTouch(
      adsBtn,
      'ads',
      () => {
        if (this.lastDualWield) return;
        const mode = this.bridge.getSettings().adsMode;
        if (mode === 'toggle') {
          this.adsToggled = !this.adsToggled;
        } else {
          this.adsHeld = true;
        }
        this.vibrate(8);
      },
      () => {
        if (this.bridge.getSettings().adsMode === 'hold') {
          this.adsHeld = false;
        }
      }
    );

    // Reload
    const reloadBtn = this.createActionButton('reload', 'RLD', 'mob-btn-round mob-btn-sm');
    this.bindButtonTouch(reloadBtn, 'reload', () => {
      this.bridge.triggerReload();
      this.vibrate(10);
    });

    // Jump
    const jumpBtn = this.createActionButton('jump', 'JUMP', 'mob-btn-round mob-btn-sm');
    this.bindButtonTouch(jumpBtn, 'jump', () => {
      this.bridge.triggerJump();
      this.vibrate(10);
    });

    // Crouch / Dolphin Dive
    const crouchBtn = this.createActionButton('crouch', 'CROUCH', 'mob-btn-round mob-btn-sm');
    this.bindButtonTouch(crouchBtn, 'crouch', () => {
      this.bridge.triggerCrouch();
      this.vibrate(10);
    });

    // Prone
    const proneBtn = this.createActionButton('prone', 'PRONE', 'mob-btn-round mob-btn-xs');
    this.bindButtonTouch(proneBtn, 'prone', () => {
      this.bridge.triggerProne();
      this.vibrate(10);
    });

    // Melee
    const meleeBtn = this.createActionButton('melee', 'KNIFE', 'mob-btn-round mob-btn-sm mob-btn-melee');
    this.bindButtonTouch(meleeBtn, 'melee', () => {
      this.bridge.triggerMelee();
      this.vibrate(16);
    });

    // Contextual Interact / Buy / Revive
    const interactBtn = document.createElement('button');
    interactBtn.type = 'button';
    interactBtn.className = 'mob-ctrl mob-btn-interact';
    interactBtn.dataset.ctrlId = 'interact';
    this.interactModeEl = document.createElement('span');
    this.interactModeEl.className = 'mob-interact-mode';
    this.interactModeEl.textContent = 'TAP';
    this.interactLabelEl = document.createElement('span');
    this.interactLabelEl.className = 'mob-interact-label';
    this.interactLabelEl.textContent = 'INTERACT';
    this.interactCostEl = document.createElement('span');
    this.interactCostEl.className = 'mob-interact-cost';
    interactBtn.appendChild(this.interactModeEl);
    interactBtn.appendChild(this.interactLabelEl);
    interactBtn.appendChild(this.interactCostEl);
    this.rootEl.appendChild(interactBtn);
    this.controlEls.set('interact', interactBtn);
    this.bindButtonTouch(
      interactBtn,
      'interact',
      () => {
        this.interactHeld = true;
        const now = performance.now();
        if (now - this.lastInteractTapTime > 240) {
          this.lastInteractTapTime = now;
          this.bridge.triggerInteractTap();
          this.vibrate(14);
        }
      },
      () => {
        this.interactHeld = false;
      }
    );

    // Weapon Slots Bar
    this.weaponsBarEl = document.createElement('div');
    this.weaponsBarEl.className = 'mob-ctrl mob-weapons-bar';
    this.weaponsBarEl.dataset.ctrlId = 'weapons';
    this.rootEl.appendChild(this.weaponsBarEl);
    this.controlEls.set('weapons', this.weaponsBarEl);

    // Frag Grenade (hold to cook, release to throw)
    const fragBtn = document.createElement('button');
    fragBtn.type = 'button';
    fragBtn.className = 'mob-ctrl mob-btn-round mob-btn-sm mob-btn-equip';
    fragBtn.dataset.ctrlId = 'frag';
    this.fragRingEl = document.createElement('div');
    this.fragRingEl.className = 'mob-cook-ring';
    const fragLbl = document.createElement('span');
    fragLbl.className = 'mob-equip-lbl';
    fragLbl.textContent = 'FRAG';
    this.fragCountEl = document.createElement('span');
    this.fragCountEl.className = 'mob-equip-cnt';
    this.fragCountEl.textContent = '4';
    fragBtn.appendChild(this.fragRingEl);
    fragBtn.appendChild(fragLbl);
    fragBtn.appendChild(this.fragCountEl);
    this.rootEl.appendChild(fragBtn);
    this.controlEls.set('frag', fragBtn);
    this.bindButtonTouch(
      fragBtn,
      'frag',
      () => {
        this.bridge.startCookFrag();
        this.vibrate(12);
      },
      () => {
        this.bridge.releaseCookedFrag();
      }
    );

    // Special Grenade
    const specBtn = document.createElement('button');
    specBtn.type = 'button';
    specBtn.className = 'mob-ctrl mob-btn-round mob-btn-sm mob-btn-equip mob-btn-spec';
    specBtn.dataset.ctrlId = 'special';
    this.specialNameEl = document.createElement('span');
    this.specialNameEl.className = 'mob-equip-lbl';
    this.specialNameEl.textContent = 'SPEC';
    this.specialCountEl = document.createElement('span');
    this.specialCountEl.className = 'mob-equip-cnt';
    this.specialCountEl.textContent = '0';
    specBtn.appendChild(this.specialNameEl);
    specBtn.appendChild(this.specialCountEl);
    this.rootEl.appendChild(specBtn);
    this.controlEls.set('special', specBtn);
    this.bindButtonTouch(specBtn, 'special', () => {
      this.bridge.triggerSpecialGrenade();
      this.vibrate(12);
    });

    // Prototype Special Attack
    this.protoBtnEl = this.createActionButton('proto_special', 'OVERDRIVE', 'mob-btn-round mob-btn-sm mob-btn-proto');
    this.bindButtonTouch(this.protoBtnEl, 'proto_special', () => {
      this.bridge.triggerProtoSpecial();
      this.vibrate(18);
    });

    // Deployable Buildable
    this.deployBtnEl = this.createActionButton('deployable', 'DEPLOY', 'mob-btn-round mob-btn-sm mob-btn-deploy');
    this.bindButtonTouch(this.deployBtnEl, 'deployable', () => {
      this.bridge.triggerDeployBuildable();
      this.vibrate(14);
    });

    // Optional Weapon Inspect (repositionable & toggleable in Mobile HUD Editor)
    const inspectBtn = this.createActionButton('inspect', 'INSP', 'mob-btn-round mob-btn-xs');
    this.bindButtonTouch(inspectBtn, 'inspect', () => {
      this.bridge.triggerInspect();
      this.vibrate(8);
    });

    // Pause & Scoreboard
    const pauseBtn = this.createActionButton('pause', 'II', 'mob-btn-util');
    this.bindButtonTouch(pauseBtn, 'pause', () => {
      this.clearAllInputs();
      this.bridge.triggerPause();
    });

    const statsBtn = this.createActionButton('scoreboard', 'TAB', 'mob-btn-util');
    this.bindButtonTouch(statsBtn, 'scoreboard', () => {
      this.bridge.toggleScoreboard();
    });

    // Optional Developer Mode trigger (only shown when F9 Dev Mode is active)
    this.devBtnEl = document.createElement('button');
    this.devBtnEl.type = 'button';
    this.devBtnEl.className = 'mob-btn-util mob-btn-dev';
    this.devBtnEl.textContent = 'DEV';
    this.devBtnEl.style.display = 'none';
    this.rootEl.appendChild(this.devBtnEl);
    this.bindButtonTouch(this.devBtnEl, 'dev', () => {
      this.clearAllInputs();
      this.bridge.toggleDevPanel();
    });

    // Orientation Guidance Overlay (non-destructive)
    this.orientationOverlayEl = document.createElement('div');
    this.orientationOverlayEl.id = 'mobile-orientation-overlay';
    this.orientationOverlayEl.innerHTML = `
      <div class="mob-orient-card">
        <div class="mob-orient-icon" aria-hidden="true">⟳</div>
        <div class="mob-orient-title">LANDSCAPE RECOMMENDED</div>
        <div class="mob-orient-sub">Rotate your device horizontally for full CODM-style combat controls and unobstructed tactical visibility.</div>
        <button type="button" id="mob-orient-dismiss" class="mob-orient-btn">CONTINUE IN PORTRAIT</button>
      </div>
    `;
    this.orientationOverlayEl.querySelector('#mob-orient-dismiss')?.addEventListener('click', () => {
      this.portraitDismissed = true;
      this.updateOrientationOverlay();
    });

    // HUD Editor Overlay
    this.editorEl = document.createElement('div');
    this.editorEl.id = 'mobile-hud-editor';
    this.editorStageEl = document.createElement('div');
    this.editorStageEl.className = 'mob-editor-stage';
    this.buildEditorUI();

    document.body.appendChild(this.rootEl);
    document.body.appendChild(this.orientationOverlayEl);
    document.body.appendChild(this.editorEl);

    this.bindJoystickAndCameraTouch();

    this.resizeListener = () => {
      this.env = detectMobileEnvironment();
      if (!this.env.isPortrait) {
        this.portraitDismissed = false;
      }
      this.refreshActivation();
      this.applyLayout();
      this.updateOrientationOverlay();
    };
    this.blurListener = () => this.clearAllInputs();
    this.gyroListener = (e: DeviceOrientationEvent) => this.handleGyro(e);

    window.addEventListener('resize', this.resizeListener);
    window.addEventListener('orientationchange', this.resizeListener);
    window.addEventListener('blur', this.blurListener);

    this.refreshActivation();
    this.applyLayout();
  }

  private createActionButton(id: MobileControlId, label: string, extraClass: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mob-ctrl ${extraClass}`;
    btn.dataset.ctrlId = id;
    btn.textContent = label;
    this.rootEl.appendChild(btn);
    this.controlEls.set(id, btn);
    return btn;
  }

  private vibrate(ms: number): void {
    if (!this.bridge.getSettings().hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch {
      // iOS / unsupported browsers safely ignore
    }
  }

  private bindButtonTouch(
    el: HTMLElement,
    roleKey: string,
    onDown: () => void,
    onUp?: () => void
  ): void {
    el.addEventListener(
      'touchstart',
      (e) => {
        if (!this.active || !this.bridge.isPlaying()) return;
        e.preventDefault();
        e.stopPropagation();
        const t = e.changedTouches[0];
        if (!t) return;
        if (this.buttonTouchIds.has(roleKey)) return;
        this.buttonTouchIds.set(roleKey, t.identifier);
        el.classList.add('pressed');
        onDown();
      },
      { passive: false }
    );

    const endTouch = (e: TouchEvent) => {
      const trackedId = this.buttonTouchIds.get(roleKey);
      if (trackedId === undefined) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === trackedId) {
          e.preventDefault();
          e.stopPropagation();
          this.buttonTouchIds.delete(roleKey);
          el.classList.remove('pressed');
          onUp?.();
          break;
        }
      }
    };
    el.addEventListener('touchend', endTouch, { passive: false });
    el.addEventListener('touchcancel', endTouch, { passive: false });

    // Mouse pointer fallback when user explicitly selects Mobile Mode on desktop for testing
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      if (!this.active || !this.bridge.isPlaying()) return;
      e.preventDefault();
      e.stopPropagation();
      this.buttonTouchIds.set(roleKey, -1);
      el.classList.add('pressed');
      onDown();
    });
    const endPointer = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if (this.buttonTouchIds.get(roleKey) !== -1) return;
      this.buttonTouchIds.delete(roleKey);
      el.classList.remove('pressed');
      onUp?.();
    };
    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
    el.addEventListener('pointerleave', endPointer);
  }

  private bindJoystickAndCameraTouch(): void {
    // Joystick touch handling
    const startJoystick = (id: number, clientX: number, clientY: number) => {
      if (this.joystickTouchId !== null) return;
      const rect = this.joystickBaseEl.getBoundingClientRect();
      this.joystickTouchId = id;
      this.joystickOriginX = rect.left + rect.width * 0.5;
      this.joystickOriginY = rect.top + rect.height * 0.5;
      this.joystickBaseEl.classList.add('active');
      this.updateJoystickFromPoint(clientX, clientY);
    };

    const moveJoystick = (clientX: number, clientY: number) => {
      this.updateJoystickFromPoint(clientX, clientY);
    };

    const endJoystick = () => {
      this.joystickTouchId = null;
      this.moveX = 0;
      this.moveY = 0;
      this.autoSprintEngaged = false;
      this.joystickBaseEl.classList.remove('active', 'sprinting');
      this.joystickKnobEl.style.transform = 'translate(-50%, -50%)';
    };

    this.joystickBaseEl.addEventListener(
      'touchstart',
      (e) => {
        if (!this.active || !this.bridge.isPlaying()) return;
        e.preventDefault();
        e.stopPropagation();
        this.bridge.unlockAudio();
        const t = e.changedTouches[0];
        if (t) startJoystick(t.identifier, t.clientX, t.clientY);
      },
      { passive: false }
    );

    // Camera look zone (handles touches anywhere not captured by a button/joystick)
    this.cameraZoneEl.addEventListener(
      'touchstart',
      (e) => {
        if (!this.active || !this.bridge.isPlaying()) return;
        e.preventDefault();
        this.bridge.unlockAudio();
        const leftHanded = this.bridge.getSettings().leftHanded;
        const halfW = window.innerWidth * 0.5;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          const isMoveSide = leftHanded ? t.clientX > halfW : t.clientX < halfW;
          if (isMoveSide && this.joystickTouchId === null && t.clientY > window.innerHeight * 0.35) {
            // Dynamic thumbstick engagement on movement side
            this.joystickTouchId = t.identifier;
            this.joystickOriginX = t.clientX;
            this.joystickOriginY = t.clientY;
            this.joystickBaseEl.classList.add('active');
            this.updateJoystickFromPoint(t.clientX, t.clientY);
          } else if (this.cameraTouchId === null) {
            this.cameraTouchId = t.identifier;
            this.cameraLastX = t.clientX;
            this.cameraLastY = t.clientY;
          }
        }
      },
      { passive: false }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        if (!this.active || !this.bridge.isPlaying()) return;
        let handled = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.joystickTouchId) {
            moveJoystick(t.clientX, t.clientY);
            handled = true;
          } else if (t.identifier === this.cameraTouchId) {
            const dx = t.clientX - this.cameraLastX;
            const dy = t.clientY - this.cameraLastY;
            this.cameraLastX = t.clientX;
            this.cameraLastY = t.clientY;
            this.applyCameraSwipeDelta(dx, dy);
            handled = true;
          }
        }
        if (handled) e.preventDefault();
      },
      { passive: false }
    );

    const onGlobalTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const id = e.changedTouches[i].identifier;
        if (id === this.joystickTouchId) {
          endJoystick();
        } else if (id === this.cameraTouchId) {
          this.cameraTouchId = null;
        }
      }
    };
    window.addEventListener('touchend', onGlobalTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onGlobalTouchEnd, { passive: true });

    // Mouse pointer drag fallback for testing Mobile Mode on desktop
    this.joystickBaseEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || !this.active || !this.bridge.isPlaying()) return;
      e.preventDefault();
      e.stopPropagation();
      startJoystick(-1, e.clientX, e.clientY);
    });
    this.cameraZoneEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || !this.active || !this.bridge.isPlaying()) return;
      e.preventDefault();
      this.cameraTouchId = -1;
      this.cameraLastX = e.clientX;
      this.cameraLastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !this.active || !this.bridge.isPlaying()) return;
      if (this.joystickTouchId === -1) {
        moveJoystick(e.clientX, e.clientY);
      } else if (this.cameraTouchId === -1) {
        const dx = e.clientX - this.cameraLastX;
        const dy = e.clientY - this.cameraLastY;
        this.cameraLastX = e.clientX;
        this.cameraLastY = e.clientY;
        this.applyCameraSwipeDelta(dx, dy);
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'touch') return;
      if (this.joystickTouchId === -1) endJoystick();
      if (this.cameraTouchId === -1) this.cameraTouchId = null;
    });
  }

  private updateJoystickFromPoint(clientX: number, clientY: number): void {
    const settings = this.bridge.getSettings();
    const maxRadius = 46 * settings.joystickSize;
    const dx = clientX - this.joystickOriginX;
    const dy = clientY - this.joystickOriginY;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clampedDist;
    const oy = Math.sin(angle) * clampedDist;

    this.joystickKnobEl.style.transform = `translate(calc(-50% + ${ox.toFixed(1)}px), calc(-50% + ${oy.toFixed(1)}px))`;

    const normMag = clampedDist / Math.max(1, maxRadius);
    if (normMag < 0.12) {
      this.moveX = 0;
      this.moveY = 0;
      this.autoSprintEngaged = false;
      this.joystickBaseEl.classList.remove('sprinting');
      return;
    }

    const scaledMag = (normMag - 0.12) / 0.88;
    this.moveX = Math.cos(angle) * scaledMag;
    this.moveY = -Math.sin(angle) * scaledMag; // Up on screen = forward (+1)

    this.autoSprintEngaged = settings.autoSprint && this.moveY > 0.82 && Math.abs(this.moveX) < 0.55;
    this.joystickBaseEl.classList.toggle('sprinting', this.autoSprintEngaged || this.sprintLock);
  }

  public applyCameraSwipeDelta(dx: number, dy: number): void {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const settings = this.bridge.getSettings();
    const speed = Math.hypot(dx, dy);
    const accelMult = 1 + Math.min(1.5, (speed / 28) * settings.aimAcceleration);
    const adsMult = 1 + (settings.adsSensitivity - 1) * this.lastAdsBlend;
    const baseRadPerPx = 0.0042 * settings.cameraSensitivity * adsMult * accelMult;
    const invertSign = this.bridge.getInvertY() ? -1 : 1;
    const deltaYaw = -dx * baseRadPerPx;
    const deltaPitch = -dy * baseRadPerPx * invertSign;
    this.bridge.rotateCamera(deltaYaw, deltaPitch);
  }

  private handleGyro(e: DeviceOrientationEvent): void {
    if (!this.active || !this.bridge.isPlaying()) return;
    const settings = this.bridge.getSettings();
    if (!settings.gyroscopeEnabled) return;
    if (typeof e.alpha !== 'number' || typeof e.beta !== 'number') return;
    if (this.gyroLastAlpha === null || this.gyroLastBeta === null) {
      this.gyroLastAlpha = e.alpha;
      this.gyroLastBeta = e.beta;
      return;
    }
    let dAlpha = e.alpha - this.gyroLastAlpha;
    if (dAlpha > 180) dAlpha -= 360;
    if (dAlpha < -180) dAlpha += 360;
    const dBeta = e.beta - this.gyroLastBeta;
    this.gyroLastAlpha = e.alpha;
    this.gyroLastBeta = e.beta;

    const scale = 0.012 * settings.cameraSensitivity * (1 + (settings.adsSensitivity - 1) * this.lastAdsBlend);
    this.bridge.rotateCamera(dAlpha * scale, dBeta * scale * (this.bridge.getInvertY() ? -1 : 1));
  }

  public async setGyroscopeEnabled(enabled: boolean): Promise<boolean> {
    const settings = this.bridge.getSettings();
    if (enabled && typeof window !== 'undefined' && typeof DeviceOrientationEvent !== 'undefined') {
      const reqPerm = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
        .requestPermission;
      if (typeof reqPerm === 'function') {
        try {
          const res = await reqPerm();
          if (res !== 'granted') {
            settings.gyroscopeEnabled = false;
            return false;
          }
        } catch {
          settings.gyroscopeEnabled = false;
          return false;
        }
      }
      if (!this.gyroBound) {
        window.addEventListener('deviceorientation', this.gyroListener);
        this.gyroBound = true;
      }
    }
    settings.gyroscopeEnabled = enabled;
    this.gyroLastAlpha = null;
    this.gyroLastBeta = null;
    return enabled;
  }

  public isActive(): boolean {
    return this.active;
  }

  public isEditorOpen(): boolean {
    return this.editorOpen;
  }

  public getEnvironment(): MobileEnvironmentInfo {
    this.env = detectMobileEnvironment();
    return { ...this.env };
  }

  public isSprinting(): boolean {
    return this.active && (this.autoSprintEngaged || this.sprintLock) && this.moveY > 0.25;
  }

  public isAdsRequested(): boolean {
    if (!this.active || this.lastDualWield) return false;
    return this.adsToggled || this.adsHeld;
  }

  public getActiveTouchCount(): number {
    let count = this.buttonTouchIds.size;
    if (this.joystickTouchId !== null) count++;
    if (this.cameraTouchId !== null) count++;
    return count;
  }

  public simulateJoystick(x: number, y: number): void {
    this.moveX = Math.max(-1, Math.min(1, x));
    this.moveY = Math.max(-1, Math.min(1, y));
    this.autoSprintEngaged = this.bridge.getSettings().autoSprint && this.moveY > 0.82;
  }

  public clearAllInputs(): void {
    this.moveX = 0;
    this.moveY = 0;
    this.autoSprintEngaged = false;
    this.fireHeld = false;
    this.fireTriggerConsumed = false;
    this.adsHeld = false;
    this.adsToggled = false;
    this.interactHeld = false;
    this.joystickTouchId = null;
    this.cameraTouchId = null;
    this.buttonTouchIds.clear();
    this.joystickBaseEl.classList.remove('active', 'sprinting');
    this.joystickKnobEl.style.transform = 'translate(-50%, -50%)';
    this.controlEls.forEach((el) => el.classList.remove('pressed'));
  }

  public refreshActivation(): void {
    const settings = this.bridge.getSettings();
    const shouldBeActive = shouldUseMobileControls(settings.inputMode);
    const changed = shouldBeActive !== this.active;
    this.active = shouldBeActive;
    document.body.classList.toggle('mobile-hud-active', this.active);
    if (!this.active) {
      this.clearAllInputs();
      this.rootEl.classList.remove('visible');
    }
    this.updateOrientationOverlay();
    if (changed) {
      this.bridge.onMobileActiveChanged(this.active);
    }
  }

  private updateOrientationOverlay(): void {
    const show =
      this.active &&
      this.env.isPortrait &&
      !this.portraitDismissed &&
      !this.editorOpen;
    this.orientationOverlayEl.classList.toggle('visible', show);
  }

  public getEffectiveLayout(): Record<MobileControlId, MobileControlLayoutItem> {
    const settings = this.bridge.getSettings();
    const basePreset: 'simple' | 'advanced' = settings.layoutPreset === 'simple' ? 'simple' : 'advanced';
    const base = getPresetMobileLayout(basePreset);
    if (settings.layoutPreset === 'custom' && settings.customLayout) {
      for (const id of ALL_MOBILE_CONTROL_IDS) {
        const override = settings.customLayout[id];
        if (override) {
          base[id] = { ...override };
        }
      }
    }
    return base;
  }

  public applyLayout(): void {
    const settings = this.bridge.getSettings();
    const layout = this.getEffectiveLayout();
    const leftHanded = settings.leftHanded;

    for (const id of ALL_MOBILE_CONTROL_IDS) {
      const el = this.controlEls.get(id);
      if (!el) continue;
      const item = layout[id];
      const meta = MOBILE_CONTROL_META[id];
      const xPct = leftHanded ? 100 - item.x : item.x;
      const globalSize = id === 'joystick' ? settings.joystickSize : settings.buttonSize;
      const globalOpacity = id === 'joystick' ? settings.joystickOpacity : settings.buttonOpacity;
      const finalScale = Math.max(0.55, Math.min(1.6, item.scale * globalSize));
      const finalOpacity = Math.max(0.2, Math.min(1.0, item.opacity * globalOpacity));

      el.style.left = `${xPct.toFixed(1)}%`;
      el.style.top = `${item.y.toFixed(1)}%`;
      el.style.width = `${Math.round(meta.defaultW * finalScale)}px`;
      el.style.height = `${Math.round(meta.defaultH * finalScale)}px`;
      el.style.opacity = finalOpacity.toFixed(2);
      el.dataset.layoutVisible = item.visible ? '1' : '0';
      if (!item.visible) {
        el.style.display = 'none';
      } else if (id !== 'interact' && id !== 'fire_left' && id !== 'proto_special' && id !== 'deployable') {
        el.style.display = '';
      }
    }

    // Position Dev button next to Scoreboard when active
    const statsLayout = layout.scoreboard;
    const devX = leftHanded ? 100 - Math.max(6, statsLayout.x - 7) : Math.max(6, statsLayout.x - 7);
    this.devBtnEl.style.left = `${devX.toFixed(1)}%`;
    this.devBtnEl.style.top = `${statsLayout.y.toFixed(1)}%`;
  }

  public syncState(state: MobileHudSyncState): void {
    this.lastAdsBlend = state.adsBlend;
    this.lastDualWield = state.dualWieldActive;
    this.lastStand = state.lastStandActive;

    const shouldShowHud =
      this.active &&
      state.screen === 'playing' &&
      !state.settingsOpen &&
      !state.devPanelOpen &&
      !this.editorOpen;

    if (!shouldShowHud && this.lastSyncScreen === 'playing') {
      this.clearAllInputs();
    }
    this.lastSyncScreen = state.screen;
    this.rootEl.classList.toggle('visible', shouldShowHud);
    if (!shouldShowHud) return;

    // Dual-wield & ADS visibility
    const fireBtn = this.controlEls.get('fire');
    const fireLeftBtn = this.controlEls.get('fire_left');
    const adsBtn = this.controlEls.get('ads');
    if (fireBtn) {
      fireBtn.textContent = state.dualWieldActive ? 'FIRE R' : 'FIRE';
      fireBtn.classList.toggle('dual-active', state.dualWieldActive);
    }
    if (fireLeftBtn) {
      fireLeftBtn.style.display = state.dualWieldActive ? 'flex' : 'none';
    }
    if (adsBtn) {
      const layoutVisible = adsBtn.dataset.layoutVisible !== '0';
      adsBtn.style.display = !state.dualWieldActive && layoutVisible ? 'flex' : 'none';
      adsBtn.classList.toggle('active', state.adsActive);
      if (state.dualWieldActive) {
        this.adsToggled = false;
        this.adsHeld = false;
      }
    }

    // Stance indicators
    const crouchBtn = this.controlEls.get('crouch');
    const proneBtn = this.controlEls.get('prone');
    const reloadBtn = this.controlEls.get('reload');
    const sprintBtn = this.controlEls.get('sprint');
    const statsBtn = this.controlEls.get('scoreboard');
    if (crouchBtn) {
      crouchBtn.classList.toggle('active', state.stance === 'crouching' || state.diving);
      crouchBtn.textContent = state.diving ? 'DIVE' : 'CROUCH';
    }
    if (proneBtn) {
      proneBtn.classList.toggle('active', state.stance === 'prone');
    }
    if (reloadBtn) {
      reloadBtn.classList.toggle('active', state.reloading);
    }
    if (sprintBtn) {
      sprintBtn.classList.toggle('active', this.sprintLock || this.autoSprintEngaged);
    }
    if (statsBtn) {
      statsBtn.classList.toggle('active', state.scoreboardVisible);
    }
    const inspectBtn = this.controlEls.get('inspect');
    if (inspectBtn) {
      const layoutVisible = inspectBtn.dataset.layoutVisible !== '0';
      const canShowInspect = layoutVisible && !state.dualWieldActive && !state.downed;
      inspectBtn.style.display = canShowInspect ? 'flex' : 'none';
      inspectBtn.classList.toggle('active', state.inspecting);
    }

    // Dev mode button
    this.devBtnEl.style.display = state.devModeActive ? 'flex' : 'none';

    // Frag Grenade count & cook ring
    const fragBtn = this.controlEls.get('frag');
    if (fragBtn) {
      this.fragCountEl.textContent = String(state.grenades);
      fragBtn.classList.toggle('empty', state.grenades <= 0 && !state.cookingFrag);
      fragBtn.classList.toggle('cooking', state.cookingFrag);
      if (state.cookingFrag) {
        const pct = Math.round(Math.max(0, Math.min(1, state.fragCookFraction)) * 100);
        this.fragRingEl.style.background = `conic-gradient(#d9382e ${pct}%, rgba(255,255,255,0.12) ${pct}%)`;
      } else {
        this.fragRingEl.style.background = 'none';
      }
    }

    // Special Grenade
    const specBtn = this.controlEls.get('special');
    if (specBtn) {
      this.specialCountEl.textContent = String(state.specialGrenades);
      this.specialNameEl.textContent = state.specialGrenadeLabel;
      specBtn.classList.toggle('empty', state.specialGrenades <= 0);
    }

    // Prototype Special Attack & Deployable
    const protoLayoutOk = this.protoBtnEl.dataset.layoutVisible !== '0';
    this.protoBtnEl.style.display = state.protoSpecialVisible && protoLayoutOk ? 'flex' : 'none';
    this.protoBtnEl.classList.toggle('ready', state.protoSpecialReady);
    this.protoBtnEl.textContent = state.protoSpecialLabel;

    const deployLayoutOk = this.deployBtnEl.dataset.layoutVisible !== '0';
    this.deployBtnEl.style.display = state.deployableVisible && deployLayoutOk ? 'flex' : 'none';
    this.deployBtnEl.textContent = state.deployableLabel;

    // Contextual Interact / Revive button
    const interactBtn = this.controlEls.get('interact');
    if (interactBtn) {
      const info = state.interaction;
      if (info.visible) {
        interactBtn.style.display = 'flex';
        interactBtn.classList.toggle('disabled', !info.canTrigger && !info.isRevive);
        interactBtn.classList.toggle('revive', info.isRevive);
        this.interactModeEl.textContent = info.holdMode || info.isRevive ? 'HOLD' : 'TAP';
        this.interactLabelEl.textContent = info.isRevive
          ? `REVIVE ${info.revivePct}%`
          : info.label;
        this.interactCostEl.textContent = info.costText;
        this.interactCostEl.style.display = info.costText ? 'inline-block' : 'none';
      } else {
        interactBtn.style.display = 'none';
      }
    }

    // Weapon Slots Bar
    const sig = `${state.activeSlot}|${state.lastStandActive ? 1 : 0}|${state.loadout
      .map((w) => `${w.shortName}:${w.mag}/${w.reserve}:${w.overclocked ? 1 : 0}`)
      .join(',')}`;
    if (sig !== this.lastLoadoutSig) {
      this.lastLoadoutSig = sig;
      this.renderWeaponSlotsBar(state);
    }
  }

  private renderWeaponSlotsBar(state: MobileHudSyncState): void {
    this.weaponsBarEl.innerHTML = '';
    this.weaponsBarEl.classList.toggle('locked', state.lastStandActive);
    state.loadout.forEach((w, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mob-wpn-slot${idx === state.activeSlot ? ' active' : ''}${w.overclocked ? ' mk2' : ''}`;
      btn.innerHTML = `<span class="mob-wpn-idx">${idx + 1}</span><span class="mob-wpn-name">${w.shortName}</span><span class="mob-wpn-ammo">${w.mag}/${w.reserve}</span>`;
      const onSwitch = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.lastStand) return;
        this.bridge.switchWeaponSlot(idx);
        this.vibrate(8);
      };
      btn.addEventListener('touchstart', onSwitch, { passive: false });
      btn.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return;
        onSwitch(e);
      });
      this.weaponsBarEl.appendChild(btn);
    });
  }

  // ==================== CUSTOMIZABLE HUD EDITOR ====================

  private buildEditorUI(): void {
    const toolbar = document.createElement('div');
    toolbar.className = 'mob-editor-toolbar';
    toolbar.innerHTML = `
      <div class="mob-editor-header">
        <span class="mob-editor-title">MOBILE HUD EDITOR</span>
        <span class="mob-editor-hint">DRAG CONTROLS TO REPOSITION • TAP TO CONFIGURE</span>
      </div>
      <div class="mob-editor-controls-row">
        <div class="mob-ed-field">
          <label>PRESET</label>
          <select id="mob-ed-preset" class="setting-select">
            <option value="simple">SIMPLE</option>
            <option value="advanced">ADVANCED (CODM)</option>
            <option value="custom">CUSTOM</option>
          </select>
        </div>
        <div class="mob-ed-field">
          <label>SELECTED</label>
          <span id="mob-ed-selected" class="mob-ed-badge">PRIMARY FIRE</span>
        </div>
        <div class="mob-ed-field">
          <label>SCALE <span id="mob-ed-scale-val">100%</span></label>
          <input id="mob-ed-scale" type="range" min="0.65" max="1.45" step="0.05" value="1.0">
        </div>
        <div class="mob-ed-field">
          <label>OPACITY <span id="mob-ed-opacity-val">85%</span></label>
          <input id="mob-ed-opacity" type="range" min="0.25" max="1.0" step="0.05" value="0.85">
        </div>
        <button type="button" id="mob-ed-visible" class="dev-btn sm">VISIBLE: ON</button>
      </div>
      <div class="mob-editor-actions">
        <button type="button" id="mob-ed-reset" class="dev-btn sm danger">RESET DEFAULT</button>
        <button type="button" id="mob-ed-cancel" class="dev-btn sm">CANCEL</button>
        <button type="button" id="mob-ed-save" class="dev-btn sm accent">SAVE LAYOUT</button>
      </div>
    `;

    this.editorEl.appendChild(this.editorStageEl);
    this.editorEl.appendChild(toolbar);

    this.editorPresetSelect = toolbar.querySelector('#mob-ed-preset') as HTMLSelectElement;
    this.editorSelNameEl = toolbar.querySelector('#mob-ed-selected') as HTMLSpanElement;
    this.editorScaleInput = toolbar.querySelector('#mob-ed-scale') as HTMLInputElement;
    this.editorScaleVal = toolbar.querySelector('#mob-ed-scale-val') as HTMLSpanElement;
    this.editorOpacityInput = toolbar.querySelector('#mob-ed-opacity') as HTMLInputElement;
    this.editorOpacityVal = toolbar.querySelector('#mob-ed-opacity-val') as HTMLSpanElement;
    this.editorVisibleBtn = toolbar.querySelector('#mob-ed-visible') as HTMLButtonElement;

    this.editorPresetSelect.addEventListener('change', () => {
      const val = this.editorPresetSelect.value as MobileHudPresetId;
      this.editorDraftPreset = val;
      if (val === 'simple' || val === 'advanced') {
        this.editorDraftLayout = getPresetMobileLayout(val);
      }
      this.renderEditorStage();
    });

    this.editorScaleInput.addEventListener('input', () => {
      const item = this.editorDraftLayout[this.editorSelectedId];
      if (!item) return;
      item.scale = Number(this.editorScaleInput.value);
      this.editorDraftPreset = 'custom';
      this.editorPresetSelect.value = 'custom';
      this.renderEditorStage();
    });

    this.editorOpacityInput.addEventListener('input', () => {
      const item = this.editorDraftLayout[this.editorSelectedId];
      if (!item) return;
      item.opacity = Number(this.editorOpacityInput.value);
      this.editorDraftPreset = 'custom';
      this.editorPresetSelect.value = 'custom';
      this.renderEditorStage();
    });

    this.editorVisibleBtn.addEventListener('click', () => {
      const meta = MOBILE_CONTROL_META[this.editorSelectedId];
      if (!meta.optional) return;
      const item = this.editorDraftLayout[this.editorSelectedId];
      item.visible = !item.visible;
      this.editorDraftPreset = 'custom';
      this.editorPresetSelect.value = 'custom';
      this.renderEditorStage();
    });

    toolbar.querySelector('#mob-ed-reset')?.addEventListener('click', () => {
      this.editorDraftPreset = 'advanced';
      this.editorDraftLayout = getPresetMobileLayout('advanced');
      this.editorPresetSelect.value = 'advanced';
      this.renderEditorStage();
    });

    toolbar.querySelector('#mob-ed-cancel')?.addEventListener('click', () => {
      this.closeHudEditor(false);
    });

    toolbar.querySelector('#mob-ed-save')?.addEventListener('click', () => {
      this.closeHudEditor(true);
    });

    // Build draggable proxy elements for every control
    for (const id of ALL_MOBILE_CONTROL_IDS) {
      const el = document.createElement('div');
      el.className = 'mob-ed-item';
      el.dataset.ctrlId = id;
      el.textContent = MOBILE_CONTROL_META[id].label.toUpperCase();
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.editorSelectedId = id;
        this.editorDragId = id;
        this.editorDragPointerId = e.pointerId;
        el.setPointerCapture?.(e.pointerId);
        this.renderEditorStage();
      });
      this.editorStageEl.appendChild(el);
      this.editorControlsEls.set(id, el);
    }

    this.editorStageEl.addEventListener('pointermove', (e) => {
      if (!this.editorOpen || !this.editorDragId || e.pointerId !== this.editorDragPointerId) return;
      e.preventDefault();
      const rect = this.editorStageEl.getBoundingClientRect();
      const rawX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
      const rawY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
      const leftHanded = this.bridge.getSettings().leftHanded;
      const logicalX = leftHanded ? 100 - rawX : rawX;
      const item = this.editorDraftLayout[this.editorDragId];
      item.x = Math.max(5, Math.min(95, Math.round(logicalX * 2) / 2));
      item.y = Math.max(8, Math.min(93, Math.round(rawY * 2) / 2));
      this.editorDraftPreset = 'custom';
      this.editorPresetSelect.value = 'custom';
      this.renderEditorStage();
    });

    const endDrag = (e: PointerEvent) => {
      if (e.pointerId === this.editorDragPointerId) {
        this.editorDragId = null;
        this.editorDragPointerId = null;
      }
    };
    this.editorStageEl.addEventListener('pointerup', endDrag);
    this.editorStageEl.addEventListener('pointercancel', endDrag);
  }

  public openHudEditor(): void {
    this.clearAllInputs();
    const settings = this.bridge.getSettings();
    this.editorDraftPreset = settings.layoutPreset;
    this.editorDraftLayout = this.getEffectiveLayout();
    this.editorPresetSelect.value = this.editorDraftPreset;
    this.editorOpen = true;
    const settingsEl = document.getElementById('settings-screen');
    if (settingsEl && settingsEl.classList.contains('visible')) {
      settingsEl.dataset.hiddenByHudEditor = '1';
      settingsEl.classList.remove('visible');
    }
    this.editorEl.classList.add('visible');
    this.rootEl.classList.remove('visible');
    this.updateOrientationOverlay();
    this.renderEditorStage();
  }

  public closeHudEditor(save: boolean): void {
    if (save) {
      const settings = this.bridge.getSettings();
      settings.layoutPreset = this.editorDraftPreset;
      settings.customLayout = {};
      for (const id of ALL_MOBILE_CONTROL_IDS) {
        settings.customLayout[id] = { ...this.editorDraftLayout[id] };
      }
      this.bridge.saveSettings();
      this.applyLayout();
    }
    this.editorOpen = false;
    this.editorDragId = null;
    this.editorDragPointerId = null;
    this.editorEl.classList.remove('visible');
    const settingsEl = document.getElementById('settings-screen');
    if (settingsEl && settingsEl.dataset.hiddenByHudEditor === '1') {
      delete settingsEl.dataset.hiddenByHudEditor;
      settingsEl.classList.add('visible');
    }
    this.updateOrientationOverlay();
  }

  private renderEditorStage(): void {
    const leftHanded = this.bridge.getSettings().leftHanded;
    for (const id of ALL_MOBILE_CONTROL_IDS) {
      const el = this.editorControlsEls.get(id);
      if (!el) continue;
      const item = this.editorDraftLayout[id];
      const meta = MOBILE_CONTROL_META[id];
      const xPct = leftHanded ? 100 - item.x : item.x;
      el.style.left = `${xPct.toFixed(1)}%`;
      el.style.top = `${item.y.toFixed(1)}%`;
      el.style.width = `${Math.round(meta.defaultW * item.scale)}px`;
      el.style.height = `${Math.round(meta.defaultH * item.scale)}px`;
      el.style.opacity = item.visible ? item.opacity.toFixed(2) : '0.22';
      el.classList.toggle('selected', id === this.editorSelectedId);
      el.classList.toggle('hidden-item', !item.visible);
    }

    const selItem = this.editorDraftLayout[this.editorSelectedId];
    const selMeta = MOBILE_CONTROL_META[this.editorSelectedId];
    this.editorSelNameEl.textContent = selMeta.label.toUpperCase();
    this.editorScaleInput.value = selItem.scale.toFixed(2);
    this.editorScaleVal.textContent = `${Math.round(selItem.scale * 100)}%`;
    this.editorOpacityInput.value = selItem.opacity.toFixed(2);
    this.editorOpacityVal.textContent = `${Math.round(selItem.opacity * 100)}%`;
    this.editorVisibleBtn.disabled = !selMeta.optional;
    this.editorVisibleBtn.textContent = selMeta.optional
      ? `VISIBLE: ${selItem.visible ? 'ON' : 'OFF'}`
      : 'REQUIRED';
  }

  public dispose(): void {
    this.clearAllInputs();
    window.removeEventListener('resize', this.resizeListener);
    window.removeEventListener('orientationchange', this.resizeListener);
    window.removeEventListener('blur', this.blurListener);
    if (this.gyroBound) {
      window.removeEventListener('deviceorientation', this.gyroListener);
      this.gyroBound = false;
    }
    this.rootEl.remove();
    this.orientationOverlayEl.remove();
    this.editorEl.remove();
    document.body.classList.remove('mobile-hud-active');
  }
}
