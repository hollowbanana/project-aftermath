import { WeaponId, ZoneId } from './types';

export type PrototypeWeaponId =
  | 'plasma_carbine'
  | 'cryo_vortex'
  | 'singularity_rift'
  | 'vortex_pulse_pistol';

export type PrototypeFiringMechanic =
  | 'hitscan_plasma'
  | 'cryo_orb'
  | 'singularity_orb'
  | 'vortex_pulse_orb';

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
  rewardWeaponId: PrototypeWeaponId;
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
  rewardWeaponId: PrototypeWeaponId;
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
    questId: 'quest_vortex_pulse',
    acquisitionHint: 'Ordnance Locker (Rare) or Easy Quest: Project Vortex Recovery',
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
    questId: 'quest_cryo_override',
    acquisitionHint: 'Ordnance Locker (Rare) or Medium Quest: Thermal Purge Protocol',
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
 * Active Optional Easter Egg & Quest Definitions (2 Implemented Experiences):
 * - EASY (5 stages)  -> Vortex Pulse Pistol (Project Vortex Recovery)
 * - MEDIUM (8 stages) -> Cryo-Vortex Projector (Thermal Purge Protocol)
 *
 * NOTE: Hard Main Story Easter Egg is intentionally reserved for a future
 * development stage. The QuestDifficulty ('easy' | 'medium' | 'hard') and
 * PROTOTYPE_QUEST_DEFS registry remain extensible so it can be added later
 * without modifying the Easy or Medium Easter Eggs.
 */
export const PROTOTYPE_QUEST_DEFS: Record<string, PrototypeQuestDef> = {
  quest_vortex_pulse: {
    id: 'quest_vortex_pulse',
    title: 'PROJECT VORTEX RECOVERY',
    difficulty: 'easy',
    rewardWeaponId: 'vortex_pulse_pistol',
    requiresPower: false,
    requiredZones: ['lab', 'barracks', 'power'],
    steps: [
      {
        id: 'vortex_dossier',
        label: 'RECOVER FIELD DOSSIER #04',
        hint: 'Inspect the encrypted research dossier in Starting Laboratory',
        zone: 'lab',
        teleportPos: { x: -3.2, z: 2.2, yaw: Math.PI * 0.5 },
      },
      {
        id: 'vortex_relays',
        label: 'ACTIVATE 3 RESONANCE NODES',
        hint: 'Locate and activate 3 glowing Data/Resonance Nodes across Lab, Power Station, and Testing Chamber',
        zone: 'lab',
        teleportPos: { x: -3.2, z: -3.5, yaw: Math.PI * 0.5 },
      },
      {
        id: 'vortex_terminal',
        label: 'DECODE BARRACKS LOCKBOX TERMINAL',
        hint: 'Enter the frequency sync at the Barracks Security Terminal',
        zone: 'barracks',
        teleportPos: { x: -7.8, z: -13.5, yaw: Math.PI * 0.5 },
      },
      {
        id: 'vortex_ambush',
        label: 'SURVIVE STALKER CONTAINMENT AMBUSH',
        hint: 'Eliminate the Experimental Stalkers triggered by the lockbox breach',
        zone: 'barracks',
        teleportPos: { x: 0, z: -14.0, yaw: 0 },
      },
      {
        id: 'vortex_claim',
        label: 'CLAIM VORTEX PULSE PISTOL',
        hint: 'Retrieve the Vortex Pulse Pistol from the unlocked Barracks Vortex Pedestal',
        zone: 'barracks',
        teleportPos: { x: 6.8, z: -12.6, yaw: -Math.PI * 0.5 },
      },
    ],
  },

  quest_cryo_override: {
    id: 'quest_cryo_override',
    title: 'THERMAL PURGE PROTOCOL',
    difficulty: 'medium',
    rewardWeaponId: 'cryo_vortex',
    requiresPower: true,
    requiredZones: ['power', 'research', 'barracks'],
    steps: [
      {
        id: 'cryo_power',
        label: 'RESTORE MAIN FACILITY POWER',
        hint: 'Flip the Main Power Breaker in Underground Power Station',
        zone: 'power',
        teleportPos: { x: -21.2, z: -24.5, yaw: Math.PI * 0.5 },
      },
      {
        id: 'cryo_schematic',
        label: 'RECOVER CRYO-THERMAL SCHEMATIC',
        hint: 'Inspect the Cryo Schematic terminal log in Research Wing',
        zone: 'research',
        teleportPos: { x: 14.2, z: -16.6, yaw: Math.PI },
      },
      {
        id: 'cryo_valve_alpha',
        label: 'PURGE CRYO VALVE ALPHA',
        hint: 'Vent the Cryo-Coolant Valve in Power Station',
        zone: 'power',
        teleportPos: { x: -21.6, z: -15.2, yaw: Math.PI * 0.5 },
      },
      {
        id: 'cryo_valve_beta',
        label: 'PURGE CRYO VALVE BETA',
        hint: 'Vent the Cryo-Coolant Valve in Research Wing',
        zone: 'research',
        teleportPos: { x: 17.6, z: -24.5, yaw: Math.PI * 0.5 },
      },
      {
        id: 'cryo_valve_gamma',
        label: 'PURGE CRYO VALVE GAMMA',
        hint: 'Vent the Cryo-Coolant Valve in Military Barracks',
        zone: 'barracks',
        teleportPos: { x: -2.8, z: -18.8, yaw: 0 },
      },
      {
        id: 'cryo_sequence',
        label: 'ALIGN THERMAL CONDUIT SWITCHES (I → II → III)',
        hint: 'Activate the 3 numbered Thermal Conduit Switches in Research Wing & Power Station in order 1 → 2 → 3',
        zone: 'research',
        teleportPos: { x: 20.0, z: -20.0, yaw: -Math.PI * 0.5 },
      },
      {
        id: 'cryo_boss',
        label: 'NEUTRALIZE CRYO-WARD HEAVY SUBJECT',
        hint: 'Defeat the Heavy Containment Subject that breached the Cryo Ward',
        zone: 'research',
        teleportPos: { x: 17.5, z: -21.0, yaw: 0 },
      },
      {
        id: 'cryo_claim',
        label: 'CLAIM CRYO-VORTEX PROJECTOR',
        hint: 'Retrieve the Cryo-Vortex Projector from the Research Wing Cryo Containment Pedestal',
        zone: 'research',
        teleportPos: { x: 16.8, z: -25.8, yaw: -Math.PI * 0.5 },
      },
    ],
  },
};
