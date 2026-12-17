import {
  GraphicsSettings,
  KeybindAction,
  KeybindConfig,
  MobileSettings,
  PlayerSettings,
  SpecialGrenadeDef,
  SpecialGrenadeId,
  SubtitleBackground,
  SubtitlePosition,
  SubtitleSettings,
  SubtitleSize,
} from './types';
import { loadSettingsJsonAsync, loadSettingsJsonSync, saveSettingsJson } from './platform';
import { cloneDefaultGraphicsSettings, sanitizeGraphicsSettings } from './graphics';
import { cloneDefaultMobileSettings, sanitizeMobileSettings } from './mobileControls';

export const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  enabled: true,
  size: 'medium',
  showSpeakerNames: true,
  background: 'subtle',
  position: 'default',
};

export function cloneDefaultSubtitleSettings(): SubtitleSettings {
  return { ...DEFAULT_SUBTITLE_SETTINGS };
}

const VALID_SUBTITLE_SIZES = new Set<SubtitleSize>(['small', 'medium', 'large']);
const VALID_SUBTITLE_BACKGROUNDS = new Set<SubtitleBackground>(['off', 'subtle', 'strong']);
const VALID_SUBTITLE_POSITIONS = new Set<SubtitlePosition>(['default', 'higher']);

export function sanitizeSubtitleSettings(
  raw: Partial<SubtitleSettings> | null | undefined,
  legacyEnabled?: boolean
): SubtitleSettings {
  const base = cloneDefaultSubtitleSettings();
  if (typeof legacyEnabled === 'boolean') {
    base.enabled = legacyEnabled;
  }
  if (!raw || typeof raw !== 'object') return base;
  if (typeof raw.enabled === 'boolean') base.enabled = raw.enabled;
  if (raw.size && VALID_SUBTITLE_SIZES.has(raw.size)) base.size = raw.size;
  if (typeof raw.showSpeakerNames === 'boolean') base.showSpeakerNames = raw.showSpeakerNames;
  if (raw.background && VALID_SUBTITLE_BACKGROUNDS.has(raw.background)) base.background = raw.background;
  if (raw.position && VALID_SUBTITLE_POSITIONS.has(raw.position)) base.position = raw.position;
  return base;
}

export const DEFAULT_KEYBINDS: KeybindConfig = {
  moveForward: 'KeyW',
  moveBack: 'KeyS',
  moveLeft: 'KeyA',
  moveRight: 'KeyD',
  shoot: 'Mouse0',
  ads: 'Mouse2',
  jump: 'Space',
  crouch: 'KeyC',
  prone: 'ControlLeft',
  sprint: 'ShiftLeft',
  tacticalDive: 'AltLeft',
  melee: 'KeyV',
  weapon1: 'Digit1',
  weapon2: 'Digit2',
  weapon3: 'Digit3',
  reload: 'KeyR',
  interact: 'KeyF',
  frag: 'KeyG',
  fragAlt: 'Mouse1',
  specialGrenade: 'Digit4',
  specialAttack: 'KeyQ',
  inspectWeapon: 'KeyI',
  devPanel: 'F9',
  scoreboard: 'Tab',
};

export const DEFAULT_SETTINGS: PlayerSettings = {
  sensitivity: 1.0,
  adsSensitivity: 0.65,
  invertY: false,
  fov: 74,
  masterVolume: 1.0,
  ambientVolume: 0.75,
  dialogueVolume: 0.9,
  subtitlesEnabled: true,
  subtitles: cloneDefaultSubtitleSettings(),
  muted: false,
  keybinds: { ...DEFAULT_KEYBINDS },
  graphics: cloneDefaultGraphicsSettings(),
  mobile: cloneDefaultMobileSettings(),
};

export const KEYBIND_ACTION_LIST: Array<{ action: KeybindAction; label: string }> = [
  { action: 'moveForward', label: 'Move Forward' },
  { action: 'moveBack', label: 'Move Backward' },
  { action: 'moveLeft', label: 'Move Left' },
  { action: 'moveRight', label: 'Move Right' },
  { action: 'shoot', label: 'Fire Weapon' },
  { action: 'ads', label: 'Aim Down Sights' },
  { action: 'jump', label: 'Jump / Stand Up' },
  { action: 'crouch', label: 'Toggle Crouch' },
  { action: 'prone', label: 'Toggle Prone' },
  { action: 'sprint', label: 'Sprint' },
  { action: 'tacticalDive', label: 'Tactical Dive' },
  { action: 'melee', label: 'Melee / Knife' },
  { action: 'weapon1', label: 'Primary Weapon' },
  { action: 'weapon2', label: 'Secondary Weapon' },
  { action: 'weapon3', label: 'Third Weapon (Holster)' },
  { action: 'reload', label: 'Reload' },
  { action: 'interact', label: 'Interact / Buy / Revive' },
  { action: 'frag', label: 'Frag Grenade' },
  { action: 'fragAlt', label: 'Frag Grenade (Alt)' },
  { action: 'specialGrenade', label: 'Special Grenade' },
  { action: 'specialAttack', label: 'Prototype Special Attack' },
  { action: 'inspectWeapon', label: 'Inspect Weapon' },
  { action: 'devPanel', label: 'Developer Panel (When Enabled)' },
  { action: 'scoreboard', label: 'Scoreboard' },
];

export const SPECIAL_GRENADE_DEFS: Record<SpecialGrenadeId, SpecialGrenadeDef> = {
  pulse_lure: {
    id: 'pulse_lure',
    name: 'Pulse Lure Beacon',
    shortName: 'PULSE LURE',
    fuseTime: 5.2,
    lureRadius: 18.0,
    blastRadius: 5.5,
    maxDamage: 320,
    color: 0x38d6f0,
  },
  cryo_burst: {
    id: 'cryo_burst',
    name: 'Cryo Burst Charge',
    shortName: 'CRYO BURST',
    fuseTime: 1.8,
    lureRadius: 0,
    blastRadius: 5.2,
    maxDamage: 220,
    color: 0x70e4ff,
  },
};

export function formatBindingCode(code: string): string {
  if (!code) return '---';
  if (code === 'Mouse0') return 'LMB';
  if (code === 'Mouse1') return 'MMB';
  if (code === 'Mouse2') return 'RMB';
  if (code.startsWith('Mouse')) return `MB${Number(code.slice(5)) + 1}`;
  if (code === 'Space') return 'SPACE';
  if (code === 'ControlLeft') return 'L-CTRL';
  if (code === 'ControlRight') return 'R-CTRL';
  if (code === 'ShiftLeft') return 'L-SHIFT';
  if (code === 'ShiftRight') return 'R-SHIFT';
  if (code === 'AltLeft') return 'L-ALT';
  if (code === 'AltRight') return 'R-ALT';
  if (code === 'Tab') return 'TAB';
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  return code.toUpperCase();
}

export function cloneDefaultSettings(): PlayerSettings {
  return {
    ...DEFAULT_SETTINGS,
    subtitles: cloneDefaultSubtitleSettings(),
    keybinds: { ...DEFAULT_KEYBINDS },
    graphics: cloneDefaultGraphicsSettings(),
    mobile: cloneDefaultMobileSettings(),
  };
}

let lastLoadedHadGraphics = false;

export function hadSavedGraphicsSettings(): boolean {
  return lastLoadedHadGraphics;
}

const WEAPON_SWITCH_ACTIONS: readonly KeybindAction[] = ['weapon1', 'weapon2', 'weapon3'];

export function isForbiddenWeaponSwitchBinding(action: KeybindAction, code: string): boolean {
  if (!WEAPON_SWITCH_ACTIONS.includes(action)) return false;
  return code === 'Mouse0' || code === 'Mouse2';
}

export function sanitizeKeybinds(keybinds: KeybindConfig): KeybindConfig {
  const clean: KeybindConfig = { ...keybinds };
  if (!clean.shoot) clean.shoot = DEFAULT_KEYBINDS.shoot;
  if (!clean.ads) clean.ads = DEFAULT_KEYBINDS.ads;
  if (clean.shoot === clean.ads) {
    clean.shoot = DEFAULT_KEYBINDS.shoot;
    clean.ads = DEFAULT_KEYBINDS.ads;
  }
  for (const action of WEAPON_SWITCH_ACTIONS) {
    const code = clean[action];
    if (
      !code ||
      isForbiddenWeaponSwitchBinding(action, code) ||
      code === clean.shoot ||
      code === clean.ads
    ) {
      clean[action] = DEFAULT_KEYBINDS[action];
    }
  }
  return clean;
}

function mergeParsedSettings(raw: string | null): PlayerSettings {
  const base = cloneDefaultSettings();
  if (!raw) {
    lastLoadedHadGraphics = false;
    return base;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PlayerSettings> & {
      graphics?: Partial<GraphicsSettings>;
      mobile?: Partial<MobileSettings>;
      subtitles?: Partial<SubtitleSettings>;
    };
    if (typeof parsed.sensitivity === 'number' && Number.isFinite(parsed.sensitivity)) {
      base.sensitivity = Math.max(0.2, Math.min(3.0, parsed.sensitivity));
    }
    if (typeof parsed.adsSensitivity === 'number' && Number.isFinite(parsed.adsSensitivity)) {
      base.adsSensitivity = Math.max(0.2, Math.min(1.5, parsed.adsSensitivity));
    }
    if (typeof parsed.invertY === 'boolean') {
      base.invertY = parsed.invertY;
    }
    if (typeof parsed.fov === 'number' && Number.isFinite(parsed.fov)) {
      base.fov = Math.max(60, Math.min(105, Math.round(parsed.fov)));
    }
    if (typeof parsed.masterVolume === 'number' && Number.isFinite(parsed.masterVolume)) {
      base.masterVolume = Math.max(0, Math.min(1, parsed.masterVolume));
    }
    if (typeof parsed.ambientVolume === 'number' && Number.isFinite(parsed.ambientVolume)) {
      base.ambientVolume = Math.max(0, Math.min(1, parsed.ambientVolume));
    }
    if (typeof parsed.dialogueVolume === 'number' && Number.isFinite(parsed.dialogueVolume)) {
      base.dialogueVolume = Math.max(0, Math.min(1, parsed.dialogueVolume));
    }
    if (typeof parsed.subtitlesEnabled === 'boolean') {
      base.subtitlesEnabled = parsed.subtitlesEnabled;
    }
    base.subtitles = sanitizeSubtitleSettings(parsed.subtitles, parsed.subtitlesEnabled);
    base.subtitlesEnabled = base.subtitles.enabled;
    if (typeof parsed.muted === 'boolean') {
      base.muted = parsed.muted;
    }
    if (parsed.keybinds && typeof parsed.keybinds === 'object') {
      for (const { action } of KEYBIND_ACTION_LIST) {
        const val = (parsed.keybinds as Record<string, unknown>)[action];
        if (typeof val === 'string' && val.length > 0) {
          base.keybinds[action] = val;
        }
      }
      base.keybinds = sanitizeKeybinds(base.keybinds);
    }
    if (parsed.graphics && typeof parsed.graphics === 'object') {
      lastLoadedHadGraphics = true;
      base.graphics = sanitizeGraphicsSettings(parsed.graphics);
    } else {
      lastLoadedHadGraphics = false;
    }
    if (parsed.mobile && typeof parsed.mobile === 'object') {
      base.mobile = sanitizeMobileSettings(parsed.mobile);
    }
  } catch {
    lastLoadedHadGraphics = false;
  }
  return base;
}

export function loadPlayerSettingsSync(): PlayerSettings {
  return mergeParsedSettings(loadSettingsJsonSync());
}

export async function loadPlayerSettingsAsync(): Promise<PlayerSettings> {
  return mergeParsedSettings(await loadSettingsJsonAsync());
}

export function savePlayerSettings(settings: PlayerSettings): void {
  saveSettingsJson(JSON.stringify(settings));
}
