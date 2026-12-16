import { WeaponId, ZoneId } from './types';

export type PrototypeWeaponId =
  | 'plasma_carbine'
  | 'cryo_vortex'
  | 'singularity_rift'
  | 'vortex_pulse_pistol'
  | 'xr9_resonance'
  | 'xr9_borealis'
  | 'xr9_voltaic'
  | 'xr9_helios'
  | 'xr9_singularity';

export type PrototypeFiringMechanic =
  | 'hitscan_plasma'
  | 'cryo_orb'
  | 'singularity_orb'
  | 'vortex_pulse_orb'
  | 'xr9_bolt'
  | 'xr9_borealis'
  | 'xr9_voltaic'
  | 'xr9_helios'
  | 'xr9_singularity';

export type QuestDifficulty = 'easy' | 'medium' | 'hard';

export interface PrototypeWeaponConfig {
  id: PrototypeWeaponId;
  codeName: string;
  tierLabel: string;
  inOrdnanceLocker: boolean;
  ordnanceLockerWeight: number;
  mechanic: PrototypeFiringMechanic;
  accentColor: number;
  overclockAccentColor: number;
  cssAccent: string;
  questId: string | null;
  acquisitionHint: string;
}

export interface QuestStageDef {
  id: string;
  label: string;
  hint: string;
  zone: ZoneId;
  teleportPos: { x: number; z: number; yaw?: number };
}

export interface PrototypeQuestDef {
  id: string;
  title: string;
  difficulty: QuestDifficulty;
  rewardWeaponId: PrototypeWeaponId | null;
  rewardLabel: string;
  requiresPower: boolean;
  requiredZones: ZoneId[];
  steps: QuestStageDef[];
}

export interface QuestStageStatus {
  id: string;
  label: string;
  zone: ZoneId;
  status: 'done' | 'active' | 'locked';
  teleportPos: { x: number; z: number; yaw?: number };
}

export interface QuestRuntimeState {
  id: string;
  title: string;
  difficulty: QuestDifficulty;
  rewardWeaponId: PrototypeWeaponId | null;
  rewardLabel: string;
  discovered: boolean;
  stepIndex: number;
  totalSteps: number;
  progressCount: number;
  progressTarget: number;
  statusLabel: string;
  completed: boolean;
  rewardClaimed: boolean;
  stages: QuestStageStatus[];
}

/**
 * Data-driven registry for all Experimental Prototype Weapons.
 */
export const PROTOTYPE_REGISTRY: Record<PrototypeWeaponId, PrototypeWeaponConfig> = {
  plasma_carbine: {
    id: 'plasma_carbine',
    codeName: 'EXP-01 PLASMA',
    tierLabel: 'EXPERIMENTAL PROTOTYPE',
    inOrdnanceLocker: true,
    ordnanceLockerWeight: 3.5,
    mechanic: 'hitscan_plasma',
    accentColor: 0x38f2ff,
    overclockAccentColor: 0xb85cff,
    cssAccent: '#38f2ff',
    questId: null,
    acquisitionHint: 'Ordnance Locker (Rare Prototype)',
  },
  vortex_pulse_pistol: {
    id: 'vortex_pulse_pistol',
    codeName: 'EXP-04 VORTEX PULSE',
    tierLabel: 'EXPERIMENTAL PROTOTYPE',
    inOrdnanceLocker: true,
    ordnanceLockerWeight: 2.8,
    mechanic: 'vortex_pulse_orb',
    accentColor: 0x39ff7a,
    overclockAccentColor: 0x00ffaa,
    cssAccent: '#39ff7a',
    questId: null,
    acquisitionHint: 'Ordnance Locker (Rare Prototype)',
  },
  cryo_vortex: {
    id: 'cryo_vortex',
    codeName: 'EXP-02 CRYO',
    tierLabel: 'EXPERIMENTAL PROTOTYPE',
    inOrdnanceLocker: true,
    ordnanceLockerWeight: 3.0,
    mechanic: 'cryo_orb',
    accentColor: 0x6beeff,
    overclockAccentColor: 0xa8f9ff,
    cssAccent: '#6beeff',
    questId: null,
    acquisitionHint: 'Ordnance Locker (Rare Prototype)',
  },
  singularity_rift: {
    id: 'singularity_rift',
    codeName: 'EXP-03 SINGULARITY',
    tierLabel: 'CLASSIFIED PROTOTYPE',
    inOrdnanceLocker: false,
    ordnanceLockerWeight: 0,
    mechanic: 'singularity_orb',
    accentColor: 0xc05cff,
    overclockAccentColor: 0xff5ce6,
    cssAccent: '#c05cff',
    questId: null,
    acquisitionHint: 'Reserved for Future Main Story Quest',
  },
  xr9_resonance: {
    id: 'xr9_resonance',
    codeName: 'XR-9 CHIMERA-0',
    tierLabel: 'CHIMERA-0 PROTOTYPE',
    inOrdnanceLocker: false,
    ordnanceLockerWeight: 0,
    mechanic: 'xr9_bolt',
    accentColor: 0x58d8e8,
    overclockAccentColor: 0x58d8e8,
    cssAccent: '#58d8e8',
    questId: null,
    acquisitionHint: 'Sub-Level Zero Workbench (Protocol: Genesis)',
  },
  xr9_borealis: {
    id: 'xr9_borealis',
    codeName: 'XR-9 BOREALIS',
    tierLabel: 'CHIMERA-0 CRYO-STATIC',
    inOrdnanceLocker: false,
    ordnanceLockerWeight: 0,
    mechanic: 'xr9_borealis',
    accentColor: 0x6ce8ff,
    overclockAccentColor: 0x6ce8ff,
    cssAccent: '#6ce8ff',
    questId: null,
    acquisitionHint: 'XR-9 Upgrade Path: Borealis (Cryo-Static)',
  },
  xr9_voltaic: {
    id: 'xr9_voltaic',
    codeName: 'XR-9 VOLTAIC',
    tierLabel: 'CHIMERA-0 ARC-TESLA',
    inOrdnanceLocker: false,
    ordnanceLockerWeight: 0,
    mechanic: 'xr9_voltaic',
    accentColor: 0x4ca8ff,
    overclockAccentColor: 0x4ca8ff,
    cssAccent: '#4ca8ff',
    questId: null,
    acquisitionHint: 'XR-9 Upgrade Path: Voltaic (Arc-Tesla)',
  },
  xr9_helios: {
    id: 'xr9_helios',
    codeName: 'XR-9 HELIOS',
    tierLabel: 'CHIMERA-0 THERMAL-PLASMA',
    inOrdnanceLocker: false,
    ordnanceLockerWeight: 0,
    mechanic: 'xr9_helios',
    accentColor: 0xff7b29,
    overclockAccentColor: 0xff7b29,
    cssAccent: '#ff7b29',
    questId: null,
    acquisitionHint: 'XR-9 Upgrade Path: Helios (Thermal-Plasma)',
  },
  xr9_singularity: {
    id: 'xr9_singularity',
    codeName: 'XR-9 SINGULARITY',
    tierLabel: 'CHIMERA-0 GRAVITY-SHEAR',
    inOrdnanceLocker: false,
    ordnanceLockerWeight: 0,
    mechanic: 'xr9_singularity',
    accentColor: 0xa462ff,
    overclockAccentColor: 0xa462ff,
    cssAccent: '#a462ff',
    questId: null,
    acquisitionHint: 'XR-9 Upgrade Path: Singularity (Gravity-Shear)',
  },
};

export const ALL_PROTOTYPE_IDS: PrototypeWeaponId[] = Object.keys(PROTOTYPE_REGISTRY) as PrototypeWeaponId[];

export function isPrototypeWeapon(id: WeaponId): id is PrototypeWeaponId {
  return id in PROTOTYPE_REGISTRY;
}

export function getPrototypeConfig(id: WeaponId): PrototypeWeaponConfig | null {
  if (isPrototypeWeapon(id)) {
    return PROTOTYPE_REGISTRY[id];
  }
  return null;
}

export function setPrototypeLockerWeight(
  id: PrototypeWeaponId,
  weight: number,
  allowInLocker?: boolean
): PrototypeWeaponConfig {
  const cfg = PROTOTYPE_REGISTRY[id];
  cfg.ordnanceLockerWeight = Math.max(0, weight);
  if (typeof allowInLocker === 'boolean') {
    cfg.inOrdnanceLocker = allowInLocker;
  }
  return cfg;
}

/**
 * Active Optional Easter Egg Definitions:
 * - EASY: PROJECT ECHO (Research Terminal -> 3 Facility Clues -> Restore Terminal -> +500 PTS)
 * - MEDIUM: Reserved / Not Implemented Yet
 * - HARD (Main Story): Reserved / Not Implemented Yet
 */
export const PROTOTYPE_QUEST_DEFS: Record<string, PrototypeQuestDef> = {
  quest_project_echo: {
    id: 'quest_project_echo',
    title: 'PROJECT ECHO',
    difficulty: 'easy',
    rewardWeaponId: null,
    rewardLabel: '500 BONUS POINTS + MATCH RECORD',
    requiresPower: false,
    requiredZones: ['research', 'barracks', 'power'],
    steps: [
      {
        id: 'echo_start',
        label: 'ACCESS RESEARCH TERMINAL',
        hint: 'Discover and inspect the abandoned research terminal in the Research Wing',
        zone: 'research',
        teleportPos: { x: 19.6, z: -24.8, yaw: 0 },
      },
      {
        id: 'echo_clue_research',
        label: 'RESEARCH DOCUMENT (RESEARCH WING)',
        hint: 'Inspect Experiment Log #14-B on the laboratory desk in Research Wing',
        zone: 'research',
        teleportPos: { x: 12.2, z: -16.1, yaw: Math.PI },
      },
      {
        id: 'echo_clue_barracks',
        label: 'PERSONNEL RECORD (MILITARY BARRACKS)',
        hint: 'Inspect the personnel manifest on the mess table in Military Barracks',
        zone: 'barracks',
        teleportPos: { x: 7.8, z: -9.8, yaw: Math.PI },
      },
      {
        id: 'echo_clue_power',
        label: 'TECHNICAL RECORD (POWER STATION)',
        hint: 'Inspect the grid shutdown log near the switchgear in Underground Power Station',
        zone: 'power',
        teleportPos: { x: -13.9, z: -23.0, yaw: -Math.PI * 0.5 },
      },
      {
        id: 'echo_complete',
        label: 'RESTORE RESEARCH TERMINAL',
        hint: 'Return to the Research Wing terminal with all 3 clues to restore the archive',
        zone: 'research',
        teleportPos: { x: 19.6, z: -24.8, yaw: 0 },
      },
    ],
  },
};
