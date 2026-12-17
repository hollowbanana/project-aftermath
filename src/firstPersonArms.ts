import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GraphicsPresetId, GraphicsSettings, PlayerStance, WeaponId } from './types';
import { OPERATOR_CHARACTER_METADATA, OperatorLodTier } from './defaultOperatorCharacter';

export type WeaponAttachmentPointName =
  | 'Attach_PrimaryGrip'
  | 'Attach_SecondarySupport'
  | 'Attach_TriggerPosition'
  | 'Attach_MagInteraction'
  | 'Attach_ActionInteraction';

export type WeaponGripStyle =
  | 'pistol_twohand'
  | 'shotgun_stock_pump'
  | 'rifle_cradle'
  | 'angled_foregrip'
  | 'bolt_sniper'
  | 'heavy_lmg'
  | 'energy_carbine'
  | 'retro_pistol';

export type WeaponActionType =
  | 'slide'
  | 'pump'
  | 'bolt_right'
  | 'bolt_left'
  | 'charging_rear'
  | 'chamber_top'
  | 'none';

/** [proximalCurlX, distalCurlX, splayY] in radians. Negative X curls naturally into palm. */
export type FingerCurlTuple = readonly [number, number, number];

export interface HandFingerPose {
  readonly thumb: readonly [number, number, number]; // [pitchX, yawY, distalCurlX]
  readonly index: FingerCurlTuple;
  readonly middle: FingerCurlTuple;
  readonly ring: FingerCurlTuple;
  readonly pinky: FingerCurlTuple;
}

export interface WeaponGripProfile {
  readonly weaponId: WeaponId;
  readonly gripStyle: WeaponGripStyle;
  /** Right wrist position in weapon local space. */
  readonly primaryGripPos: readonly [number, number, number];
  /** Right hand Euler rotation (XYZ) in weapon local space. */
  readonly primaryGripRot: readonly [number, number, number];
  /** Left wrist position in weapon local space. */
  readonly secondarySupportPos: readonly [number, number, number];
  /** Left hand Euler rotation (XYZ) in weapon local space. */
  readonly secondarySupportRot: readonly [number, number, number];
  /** Trigger blade position in weapon local space. */
  readonly triggerPos: readonly [number, number, number];
  /** Magazine / cell reload interaction point in weapon local space. */
  readonly magInteractPos: readonly [number, number, number];
  /** Mechanical action point (slide, pump, bolt, charging handle, chamber) in weapon local space. */
  readonly actionInteractPos: readonly [number, number, number];
  readonly actionType: WeaponActionType;
  readonly rightFingers: HandFingerPose;
  readonly leftFingers: HandFingerPose;
  /** Camera-space elbow anchor for natural forearm orientation. */
  readonly rightElbowCamPos: readonly [number, number, number];
  readonly leftElbowCamPos: readonly [number, number, number];
  readonly overclockClearanceNote?: string;
  readonly customAdjustmentRequired: boolean;
}

// ============================================================================
// Reusable anatomically-tuned finger presets for different grip geometries
// ============================================================================

/** Standard pistol-grip right firing hand (index extended to trigger, middle/ring/pinky wrapped). */
const RIGHT_PISTOL_GRIP_FINGERS: HandFingerPose = {
  thumb: [-0.36, 0.56, -0.32],
  index: [-0.26, 0.08, -0.02],
  middle: [-1.18, -1.12, 0.0],
  ring: [-1.24, -1.16, -0.02],
  pinky: [-1.26, -1.14, -0.05],
};

/** Slightly wider grip wrap for heavy rifles / LMG / prototype housings. */
const RIGHT_HEAVY_GRIP_FINGERS: HandFingerPose = {
  thumb: [-0.30, 0.50, -0.28],
  index: [-0.24, 0.06, -0.02],
  middle: [-1.06, -1.04, 0.0],
  ring: [-1.12, -1.08, -0.02],
  pinky: [-1.14, -1.06, -0.05],
};

/** Shotgun stock wrist neck grip (shallower wrist angle, fingers wrapping contoured stock neck). */
const RIGHT_SHOTGUN_STOCK_FINGERS: HandFingerPose = {
  thumb: [-0.42, 0.58, -0.36],
  index: [-0.22, 0.04, -0.02],
  middle: [-1.02, -0.96, 0.0],
  ring: [-1.08, -1.02, -0.02],
  pinky: [-1.12, -1.00, -0.05],
};

/** Left hand modern thumbs-forward combat support grip for pistols. */
const LEFT_PISTOL_SUPPORT_FINGERS: HandFingerPose = {
  thumb: [-0.26, 0.22, -0.20],
  index: [-1.06, -1.02, 0.02],
  middle: [-1.12, -1.08, 0.0],
  ring: [-1.16, -1.10, -0.02],
  pinky: [-1.18, -1.08, -0.04],
};

/** Left hand cradling cylindrical or ribbed rifle/SMG/shotgun handguard from below. */
const LEFT_HANDGUARD_CRADLE_FINGERS: HandFingerPose = {
  thumb: [-0.36, -0.16, -0.28],
  index: [-0.72, -0.82, 0.06],
  middle: [-0.78, -0.86, 0.02],
  ring: [-0.82, -0.88, -0.02],
  pinky: [-0.86, -0.86, -0.06],
};

/** Left hand gripping angled tactical foregrip (Phantom Carbine). */
const LEFT_ANGLED_FOREGRIP_FINGERS: HandFingerPose = {
  thumb: [-0.40, -0.14, -0.32],
  index: [-0.88, -0.92, 0.04],
  middle: [-0.94, -0.96, 0.01],
  ring: [-0.98, -0.98, -0.02],
  pinky: [-1.02, -0.94, -0.05],
};

/** Left hand supporting wider chassis/shroud (LMG, Sniper, Cryo, Singularity). */
const LEFT_WIDE_CHASSIS_FINGERS: HandFingerPose = {
  thumb: [-0.20, -0.24, -0.16],
  index: [-0.56, -0.66, 0.08],
  middle: [-0.62, -0.72, 0.03],
  ring: [-0.66, -0.74, -0.02],
  pinky: [-0.70, -0.72, -0.06],
};

/** Left hand primary grip for Last Stand Dual-Wield Left Pistol. */
const LEFT_DUAL_PISTOL_FINGERS: HandFingerPose = {
  thumb: [-0.36, -0.56, -0.32],
  index: [-0.26, -0.08, 0.02],
  middle: [-1.18, -1.12, 0.0],
  ring: [-1.24, -1.16, 0.02],
  pinky: [-1.26, -1.14, 0.05],
};

/** Left hand reaching / grasping magazine or interacting. */
const LEFT_GRAB_FINGERS: HandFingerPose = {
  thumb: [-0.42, -0.46, -0.36],
  index: [-0.84, -0.88, 0.04],
  middle: [-0.92, -0.94, 0.01],
  ring: [-0.96, -0.96, -0.02],
  pinky: [-0.98, -0.92, -0.05],
};

// ============================================================================
// Standardized Weapon Grip Profiles for ALL 14 Base Weapons + XR-9 Variants
// (Matches exact weaponModels.ts geometry & preserves Phase 5.1 ADS alignment)
// ============================================================================
export const WEAPON_GRIP_PROFILES: Record<WeaponId, WeaponGripProfile> = {
  // 1. M9 Service Pistol / M9-X HYPERION
  m9_pistol: {
    weaponId: 'm9_pistol',
    gripStyle: 'pistol_twohand',
    primaryGripPos: [0.026, -0.072, 0.104],
    primaryGripRot: [-0.22, 0.10, -Math.PI / 2],
    secondarySupportPos: [-0.032, -0.078, 0.094],
    secondarySupportRot: [-0.22, -0.18, Math.PI / 2],
    triggerPos: [0, -0.030, -0.022],
    magInteractPos: [0, -0.135, 0.066],
    actionInteractPos: [0, 0.026, 0.040],
    actionType: 'slide',
    rightFingers: RIGHT_PISTOL_GRIP_FINGERS,
    leftFingers: LEFT_PISTOL_SUPPORT_FINGERS,
    rightElbowCamPos: [0.34, -0.36, 0.22],
    leftElbowCamPos: [-0.30, -0.38, 0.22],
    customAdjustmentRequired: false,
  },

  // 2. Kestrel-3 Burst Pistol / KESTREL-9 NOVA
  burst_pistol: {
    weaponId: 'burst_pistol',
    gripStyle: 'pistol_twohand',
    primaryGripPos: [0.027, -0.076, 0.106],
    primaryGripRot: [-0.20, 0.10, -Math.PI / 2],
    secondarySupportPos: [-0.033, -0.082, 0.096],
    secondarySupportRot: [-0.20, -0.18, Math.PI / 2],
    triggerPos: [0, -0.032, -0.020],
    magInteractPos: [0, -0.160, 0.074],
    actionInteractPos: [0, 0.026, 0.036],
    actionType: 'slide',
    rightFingers: RIGHT_PISTOL_GRIP_FINGERS,
    leftFingers: LEFT_PISTOL_SUPPORT_FINGERS,
    rightElbowCamPos: [0.34, -0.36, 0.22],
    leftElbowCamPos: [-0.30, -0.38, 0.22],
    customAdjustmentRequired: false,
  },

  // 3. Breacher Pump Shotgun / BREACHER MK-II (Left hand tracks PumpForend!)
  breacher_shotgun: {
    weaponId: 'breacher_shotgun',
    gripStyle: 'shotgun_stock_pump',
    primaryGripPos: [0.029, -0.044, 0.188],
    primaryGripRot: [-0.30, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.026, -0.046, -0.214],
    secondarySupportRot: [0.10, -0.38, 2.58],
    triggerPos: [0, -0.038, 0.064],
    magInteractPos: [0, -0.056, 0.015],
    actionInteractPos: [0, -0.010, -0.260],
    actionType: 'pump',
    rightFingers: RIGHT_SHOTGUN_STOCK_FINGERS,
    leftFingers: LEFT_HANDGUARD_CRADLE_FINGERS,
    rightElbowCamPos: [0.36, -0.34, 0.24],
    leftElbowCamPos: [-0.32, -0.36, 0.18],
    customAdjustmentRequired: false,
  },

  // 4. Sweeper Auto-Shotgun / SWEEPER STORM-12 (Left hand clears cylindrical drum)
  sweeper_shotgun: {
    weaponId: 'sweeper_shotgun',
    gripStyle: 'rifle_cradle',
    primaryGripPos: [0.029, -0.070, 0.152],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.032, -0.048, -0.236],
    secondarySupportRot: [0.10, -0.36, 2.55],
    triggerPos: [0, -0.040, 0.050],
    magInteractPos: [0, -0.108, -0.095],
    actionInteractPos: [0.058, 0.024, -0.080],
    actionType: 'bolt_right',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_WIDE_CHASSIS_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.34, -0.36, 0.16],
    customAdjustmentRequired: false,
  },

  // 5. Tactical SMG / VIPER-9 OVERCLOCK (MP5 angled forend + left-side charging handle)
  tactical_smg: {
    weaponId: 'tactical_smg',
    gripStyle: 'rifle_cradle',
    primaryGripPos: [0.027, -0.068, 0.114],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.026, -0.042, -0.178],
    secondarySupportRot: [0.10, -0.38, 2.58],
    triggerPos: [0, -0.036, 0.020],
    magInteractPos: [0, -0.130, -0.112],
    actionInteractPos: [-0.040, 0.044, -0.250],
    actionType: 'bolt_left',
    rightFingers: RIGHT_PISTOL_GRIP_FINGERS,
    leftFingers: LEFT_HANDGUARD_CRADLE_FINGERS,
    rightElbowCamPos: [0.34, -0.35, 0.24],
    leftElbowCamPos: [-0.30, -0.36, 0.18],
    customAdjustmentRequired: false,
  },

  // 6. Vanguard AR-15 / VANGUARD APEX (Ribbed CAR-15 handguard + rear T-charging handle)
  vanguard_ar15: {
    weaponId: 'vanguard_ar15',
    gripStyle: 'rifle_cradle',
    primaryGripPos: [0.027, -0.070, 0.134],
    primaryGripRot: [-0.22, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.026, -0.032, -0.248],
    secondarySupportRot: [0.10, -0.38, 2.60],
    triggerPos: [0, -0.038, 0.035],
    magInteractPos: [0, -0.125, -0.100],
    actionInteractPos: [0, 0.044, 0.132],
    actionType: 'charging_rear',
    rightFingers: RIGHT_PISTOL_GRIP_FINGERS,
    leftFingers: LEFT_HANDGUARD_CRADLE_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.32, -0.36, 0.16],
    customAdjustmentRequired: false,
  },

  // 7. Phantom Carbine / PHANTOM SPECTRE (Angled tactical foregrip + left charging handle)
  phantom_carbine: {
    weaponId: 'phantom_carbine',
    gripStyle: 'angled_foregrip',
    primaryGripPos: [0.028, -0.072, 0.138],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.028, -0.060, -0.254],
    secondarySupportRot: [0.18, -0.34, 2.46],
    triggerPos: [0, -0.040, 0.038],
    magInteractPos: [0, -0.135, -0.108],
    actionInteractPos: [-0.052, 0.026, -0.120],
    actionType: 'bolt_left',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_ANGLED_FOREGRIP_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.33, -0.36, 0.16],
    customAdjustmentRequired: false,
  },

  // 8. Sentinel Marksman / SENTINEL RAIL-X (Vented DMR handguard + right charging handle)
  sentinel_marksman: {
    weaponId: 'sentinel_marksman',
    gripStyle: 'rifle_cradle',
    primaryGripPos: [0.028, -0.070, 0.152],
    primaryGripRot: [-0.18, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.030, -0.044, -0.256],
    secondarySupportRot: [0.10, -0.36, 2.58],
    triggerPos: [0, -0.036, 0.050],
    magInteractPos: [0, -0.108, -0.070],
    actionInteractPos: [0.056, 0.022, -0.020],
    actionType: 'bolt_right',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_HANDGUARD_CRADLE_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.33, -0.36, 0.15],
    customAdjustmentRequired: false,
  },

  // 9. Valkyrie .50 Bolt-Action / VALKYRIE RAIL-50 (Right hand cycles BoltHandle after shot!)
  valkyrie_sniper: {
    weaponId: 'valkyrie_sniper',
    gripStyle: 'bolt_sniper',
    primaryGripPos: [0.029, -0.074, 0.172],
    primaryGripRot: [-0.18, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.034, -0.050, -0.275],
    secondarySupportRot: [0.08, -0.34, 2.54],
    triggerPos: [0, -0.040, 0.070],
    magInteractPos: [0, -0.120, -0.085],
    actionInteractPos: [0.078, 0.012, 0.052],
    actionType: 'bolt_right',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_WIDE_CHASSIS_FINGERS,
    rightElbowCamPos: [0.37, -0.35, 0.25],
    leftElbowCamPos: [-0.34, -0.36, 0.15],
    customAdjustmentRequired: false,
  },

  // 10. Vulcan LMG / VULCAN TEMPEST (Heavy shroud support clear of 100-rd drum & brass belt)
  vulcan_lmg: {
    weaponId: 'vulcan_lmg',
    gripStyle: 'heavy_lmg',
    primaryGripPos: [0.031, -0.076, 0.172],
    primaryGripRot: [-0.18, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.038, -0.052, -0.280],
    secondarySupportRot: [0.08, -0.32, 2.48],
    triggerPos: [0, -0.042, 0.070],
    magInteractPos: [0, -0.115, -0.085],
    actionInteractPos: [0.070, 0.016, -0.100],
    actionType: 'bolt_right',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_WIDE_CHASSIS_FINGERS,
    rightElbowCamPos: [0.38, -0.36, 0.25],
    leftElbowCamPos: [-0.36, -0.37, 0.15],
    customAdjustmentRequired: false,
  },

  // 11. Prototype Plasma Carbine / ARC-PLASMA OMEGA
  plasma_carbine: {
    weaponId: 'plasma_carbine',
    gripStyle: 'energy_carbine',
    primaryGripPos: [0.028, -0.070, 0.134],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.032, -0.046, -0.232],
    secondarySupportRot: [0.10, -0.36, 2.54],
    triggerPos: [0, -0.038, 0.040],
    magInteractPos: [0, -0.105, -0.095],
    actionInteractPos: [0, 0.014, -0.180],
    actionType: 'none',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_WIDE_CHASSIS_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.33, -0.36, 0.16],
    overclockClearanceNote: 'Left hand seated cleanly below OverclockFinL/R arc-conduit vanes.',
    customAdjustmentRequired: false,
  },

  // 12. Cryo-Vortex Projector / ABSOLUTE ZERO CORE (Left hand below emitter, clearing side canisters)
  cryo_vortex: {
    weaponId: 'cryo_vortex',
    gripStyle: 'energy_carbine',
    primaryGripPos: [0.029, -0.072, 0.134],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.034, -0.052, -0.240],
    secondarySupportRot: [0.10, -0.34, 2.50],
    triggerPos: [0, -0.040, 0.040],
    magInteractPos: [-0.062, -0.024, -0.120],
    actionInteractPos: [0, 0.022, -0.320],
    actionType: 'none',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_WIDE_CHASSIS_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.34, -0.37, 0.16],
    overclockClearanceNote: 'Left support clears dual side nitrogen canisters and Overclock cryo fins.',
    customAdjustmentRequired: false,
  },

  // 13. Singularity Rift Launcher / EVENT HORIZON MK-II (Wide chassis cradle)
  singularity_rift: {
    weaponId: 'singularity_rift',
    gripStyle: 'energy_carbine',
    primaryGripPos: [0.031, -0.076, 0.152],
    primaryGripRot: [-0.18, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.038, -0.064, -0.236],
    secondarySupportRot: [0.08, -0.32, 2.46],
    triggerPos: [0, -0.044, 0.050],
    magInteractPos: [0, -0.095, -0.080],
    actionInteractPos: [0, 0.022, -0.260],
    actionType: 'none',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_WIDE_CHASSIS_FINGERS,
    rightElbowCamPos: [0.37, -0.36, 0.25],
    leftElbowCamPos: [-0.36, -0.38, 0.16],
    overclockClearanceNote: 'Lowered secondary support clears heavy containment prongs and Overclock brass vanes.',
    customAdjustmentRequired: false,
  },

  // 14. Vortex Pulse Pistol / VORTEX PULSE OVERDRIVE (Steeper swept retro grip + top chamber reload)
  vortex_pulse_pistol: {
    weaponId: 'vortex_pulse_pistol',
    gripStyle: 'retro_pistol',
    primaryGripPos: [0.028, -0.078, 0.106],
    primaryGripRot: [-0.26, 0.10, -Math.PI / 2],
    secondarySupportPos: [-0.033, -0.084, 0.096],
    secondarySupportRot: [-0.26, -0.18, Math.PI / 2],
    triggerPos: [0, -0.032, -0.010],
    magInteractPos: [0, 0.068, -0.060],
    actionInteractPos: [0, 0.068, -0.060],
    actionType: 'chamber_top',
    rightFingers: RIGHT_PISTOL_GRIP_FINGERS,
    leftFingers: LEFT_PISTOL_SUPPORT_FINGERS,
    rightElbowCamPos: [0.34, -0.36, 0.22],
    leftElbowCamPos: [-0.30, -0.38, 0.22],
    overclockClearanceNote: 'Top chamber reload path clears Overdrive side fins and emerald ring optic.',
    customAdjustmentRequired: false,
  },

  // 15a–15e. XR-9 Resonance Emitter & 4 Upgrade Variants (Chimera-0 Cold-War Carbine)
  xr9_resonance: {
    weaponId: 'xr9_resonance',
    gripStyle: 'energy_carbine',
    primaryGripPos: [0.028, -0.074, 0.140],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.030, -0.056, -0.274],
    secondarySupportRot: [0.10, -0.36, 2.54],
    triggerPos: [0, -0.044, 0.040],
    magInteractPos: [0, -0.118, -0.094],
    actionInteractPos: [-0.064, 0.030, -0.090],
    actionType: 'bolt_left',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_HANDGUARD_CRADLE_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.33, -0.36, 0.15],
    customAdjustmentRequired: false,
  },
  xr9_borealis: {
    weaponId: 'xr9_borealis',
    gripStyle: 'energy_carbine',
    primaryGripPos: [0.028, -0.074, 0.140],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.030, -0.056, -0.274],
    secondarySupportRot: [0.10, -0.36, 2.54],
    triggerPos: [0, -0.044, 0.040],
    magInteractPos: [0, -0.118, -0.094],
    actionInteractPos: [-0.064, 0.030, -0.090],
    actionType: 'bolt_left',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_HANDGUARD_CRADLE_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.33, -0.36, 0.15],
    customAdjustmentRequired: false,
  },
  xr9_voltaic: {
    weaponId: 'xr9_voltaic',
    gripStyle: 'energy_carbine',
    primaryGripPos: [0.028, -0.074, 0.140],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.030, -0.056, -0.274],
    secondarySupportRot: [0.10, -0.36, 2.54],
    triggerPos: [0, -0.044, 0.040],
    magInteractPos: [0, -0.118, -0.094],
    actionInteractPos: [-0.064, 0.030, -0.090],
    actionType: 'bolt_left',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_HANDGUARD_CRADLE_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.33, -0.36, 0.15],
    customAdjustmentRequired: false,
  },
  xr9_helios: {
    weaponId: 'xr9_helios',
    gripStyle: 'energy_carbine',
    primaryGripPos: [0.028, -0.074, 0.140],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.030, -0.056, -0.274],
    secondarySupportRot: [0.10, -0.36, 2.54],
    triggerPos: [0, -0.044, 0.040],
    magInteractPos: [0, -0.118, -0.094],
    actionInteractPos: [-0.064, 0.030, -0.090],
    actionType: 'bolt_left',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_HANDGUARD_CRADLE_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.33, -0.36, 0.15],
    customAdjustmentRequired: false,
  },
  xr9_singularity: {
    weaponId: 'xr9_singularity',
    gripStyle: 'energy_carbine',
    primaryGripPos: [0.028, -0.074, 0.140],
    primaryGripRot: [-0.20, 0.08, -Math.PI / 2],
    secondarySupportPos: [-0.030, -0.056, -0.274],
    secondarySupportRot: [0.10, -0.36, 2.54],
    triggerPos: [0, -0.044, 0.040],
    magInteractPos: [0, -0.118, -0.094],
    actionInteractPos: [-0.064, 0.030, -0.090],
    actionType: 'bolt_left',
    rightFingers: RIGHT_HEAVY_GRIP_FINGERS,
    leftFingers: LEFT_HANDGUARD_CRADLE_FINGERS,
    rightElbowCamPos: [0.36, -0.35, 0.24],
    leftElbowCamPos: [-0.33, -0.36, 0.15],
    customAdjustmentRequired: false,
  },
};

export function getWeaponGripProfile(id: WeaponId): WeaponGripProfile {
  return WEAPON_GRIP_PROFILES[id];
}

/**
 * Attaches standardized weapon grip & interaction sockets directly onto a weapon mesh group.
 */
export function attachWeaponGripSockets(weaponGroup: THREE.Group, id: WeaponId): void {
  const profile = WEAPON_GRIP_PROFILES[id];
  if (!profile) return;

  const addSocket = (
    name: WeaponAttachmentPointName,
    pos: readonly [number, number, number],
    rot?: readonly [number, number, number]
  ) => {
    const existing = weaponGroup.getObjectByName(name);
    if (existing) weaponGroup.remove(existing);
    const s = new THREE.Object3D();
    s.name = name;
    s.position.set(pos[0], pos[1], pos[2]);
    if (rot) s.rotation.set(rot[0], rot[1], rot[2]);
    weaponGroup.add(s);
  };

  addSocket('Attach_PrimaryGrip', profile.primaryGripPos, profile.primaryGripRot);
  addSocket('Attach_SecondarySupport', profile.secondarySupportPos, profile.secondarySupportRot);
  addSocket('Attach_TriggerPosition', profile.triggerPos);
  addSocket('Attach_MagInteraction', profile.magInteractPos);
  addSocket('Attach_ActionInteraction', profile.actionInteractPos);
}

// ============================================================================
// First-Person Arms Material Set (Exact match to Jian Loca — Default Operator)
// ============================================================================

interface FpArmsMaterialSet {
  skin: THREE.MeshStandardMaterial;
  nail: THREE.MeshStandardMaterial;
  jacket: THREE.MeshStandardMaterial;
  belt: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
}

function makeFpJacketBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const twill = (x + y + 31) % 4 === 0 ? 14 : -7;
        const crease = Math.sin(x * 0.14 + y * 0.20 + 31) * 12;
        const v = Math.max(48, Math.min(212, Math.round(128 + twill + crease)));
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createFpArmsMaterialSet(simplified: boolean): FpArmsMaterialSet {
  const jacketBump = simplified ? null : makeFpJacketBumpTexture();

  // Exact match to OperatorSkin (0xd6ad90) in defaultOperatorCharacter.ts
  const skin = new THREE.MeshStandardMaterial({
    name: 'OperatorSkin',
    color: new THREE.Color(0xd6ad90),
    roughness: simplified ? 0.74 : 0.60,
    metalness: 0.02,
    vertexColors: true,
    flatShading: simplified,
  });

  const nail = new THREE.MeshStandardMaterial({
    name: 'OperatorNail',
    color: new THREE.Color(0xe6c8b6),
    roughness: 0.42,
    metalness: 0.02,
    vertexColors: true,
  });

  // Exact match to OperatorJacket (0x313834) charcoal-olive utility jacket
  const jacket = new THREE.MeshStandardMaterial({
    name: 'OperatorJacket',
    color: new THREE.Color(0x313834),
    roughness: simplified ? 0.92 : 0.84,
    metalness: 0.03,
    bumpMap: jacketBump,
    bumpScale: simplified ? 0 : 0.015,
    vertexColors: true,
    flatShading: simplified,
  });

  const belt = new THREE.MeshStandardMaterial({
    name: 'OperatorBelt',
    color: new THREE.Color(0x1f2022),
    roughness: 0.56,
    metalness: 0.12,
    vertexColors: true,
  });

  const metal = new THREE.MeshStandardMaterial({
    name: 'OperatorMetal',
    color: new THREE.Color(0x9ca4aa),
    roughness: 0.34,
    metalness: 0.66,
    vertexColors: true,
  });

  return { skin, nail, jacket, belt, metal };
}

function applyFpMaterials(root: THREE.Object3D, mats: FpArmsMaterialSet): void {
  const mapMat = (m: THREE.Material): THREE.Material => {
    switch (m.name) {
      case 'OperatorSkin':
        return mats.skin;
      case 'OperatorNail':
        return mats.nail;
      case 'OperatorJacket':
        return mats.jacket;
      case 'OperatorBelt':
        return mats.belt;
      case 'OperatorMetal':
        return mats.metal;
      default:
        return m;
    }
  };
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(mapMat);
    } else if (mesh.material) {
      mesh.material = mapMat(mesh.material);
    }
  });
}

// ============================================================================
// Rig Node Extraction & Finger Articulation
// ============================================================================

interface ArticulatedFingerNodes {
  seg1: THREE.Object3D | null;
  seg2: THREE.Object3D | null;
}

interface FpArmSideRig {
  forearm: THREE.Object3D;
  hand: THREE.Object3D;
  thumb: ArticulatedFingerNodes;
  index: ArticulatedFingerNodes;
  middle: ArticulatedFingerNodes;
  ring: ArticulatedFingerNodes;
  pinky: ArticulatedFingerNodes;
}

interface FpArmsLodRig {
  tier: OperatorLodTier;
  left: FpArmSideRig;
  right: FpArmSideRig;
  meshes: number;
  triangles: number;
}

function countStats(root: THREE.Object3D): { meshes: number; triangles: number } {
  let meshes = 0;
  let triangles = 0;
  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    meshes++;
    const geo = (obj as THREE.Mesh).geometry;
    if (geo.index) triangles += Math.floor(geo.index.count / 3);
    else if (geo.attributes.position) triangles += Math.floor(geo.attributes.position.count / 3);
  });
  return { meshes, triangles };
}

function extractSideRig(scene: THREE.Object3D, side: 'Left' | 'Right'): FpArmSideRig | null {
  const forearm = scene.getObjectByName(`FP_${side}Forearm`);
  const hand = scene.getObjectByName(`FP_${side}Hand`);
  if (!forearm || !hand) return null;

  const getFinger = (name: string): ArticulatedFingerNodes => ({
    seg1: hand.getObjectByName(`FP_${side}${name}1`) ?? null,
    seg2: hand.getObjectByName(`FP_${side}${name}2`) ?? null,
  });

  // Reset local positions to (0,0,0) so both forearm and hand pivot strictly at the wrist anchor
  forearm.position.set(0, 0, 0);
  forearm.rotation.set(0, 0, 0);
  hand.position.set(0, 0, 0);
  hand.rotation.set(0, 0, 0);

  return {
    forearm,
    hand,
    thumb: getFinger('Thumb'),
    index: getFinger('Index'),
    middle: getFinger('Middle'),
    ring: getFinger('Ring'),
    pinky: getFinger('Pinky'),
  };
}

function applyFingerPose(
  rig: FpArmSideRig,
  pose: HandFingerPose,
  triggerPull = 0
): void {
  // Thumb: [pitchX, yawY, distalCurlX]
  if (rig.thumb.seg1) {
    rig.thumb.seg1.rotation.set(pose.thumb[0], pose.thumb[1], 0);
  }
  if (rig.thumb.seg2) {
    rig.thumb.seg2.rotation.set(pose.thumb[2], 0, 0);
  }

  // Index (adds subtle trigger squeeze when firing)
  if (rig.index.seg1) {
    rig.index.seg1.rotation.set(pose.index[0] - triggerPull * 0.34, pose.index[2], 0);
  }
  if (rig.index.seg2) {
    rig.index.seg2.rotation.set(pose.index[1] - triggerPull * 0.42, 0, 0);
  }

  // Middle, Ring, Pinky
  const applyStd = (f: ArticulatedFingerNodes, t: FingerCurlTuple) => {
    if (f.seg1) f.seg1.rotation.set(t[0], t[2], 0);
    if (f.seg2) f.seg2.rotation.set(t[1], 0, 0);
  };
  applyStd(rig.middle, pose.middle);
  applyStd(rig.ring, pose.ring);
  applyStd(rig.pinky, pose.pinky);
}

function lerpFingerPose(a: HandFingerPose, b: HandFingerPose, t: number): HandFingerPose {
  const u = THREE.MathUtils.clamp(t, 0, 1);
  const lerp3 = (x: readonly [number, number, number], y: readonly [number, number, number]): [number, number, number] => [
    THREE.MathUtils.lerp(x[0], y[0], u),
    THREE.MathUtils.lerp(x[1], y[1], u),
    THREE.MathUtils.lerp(x[2], y[2], u),
  ];
  return {
    thumb: lerp3(a.thumb, b.thumb),
    index: lerp3(a.index, b.index),
    middle: lerp3(a.middle, b.middle),
    ring: lerp3(a.ring, b.ring),
    pinky: lerp3(a.pinky, b.pinky),
  };
}

function smooth01(x: number): number {
  const c = THREE.MathUtils.clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
}

function presetToLod(preset: GraphicsPresetId, effectsQuality?: string): OperatorLodTier {
  if (preset === 'ultra') return 'ultra';
  if (preset === 'medium') return 'medium';
  if (preset === 'low') return 'low';
  if (preset === 'potato') return 'potato';
  if (effectsQuality === 'high') return 'ultra';
  if (effectsQuality === 'medium') return 'medium';
  if (effectsQuality === 'low') return 'low';
  return 'potato';
}

// ============================================================================
// FirstPersonArmsController
// ============================================================================

export interface FirstPersonArmsUpdateInput {
  dt: number;
  camera: THREE.Camera;
  viewmodelPivot: THREE.Group;
  viewmodelMesh: THREE.Group | null;
  weaponId: WeaponId | null;
  overclocked: boolean;
  dualWieldActive: boolean;
  adsBlend: number;
  sprintBlend: number;
  stance: PlayerStance;
  reloading: boolean;
  reloadProgress: number;
  recoilOffset: number;
  recoilPitch: number;
  actionCycleTimer: number;
  actionCycleDuration: number;
  interactGestureTimer: number;
  interactGestureDuration: number;
  meleeActive: boolean;
  grenadeActive: boolean;
  inspectLeftHandTilt?: number;
  elapsed: number;
}

export interface FirstPersonArmsDiagnostics {
  operatorName: string;
  officialTitle: string;
  loaded: boolean;
  activeLod: OperatorLodTier;
  visible: boolean;
  weaponId: WeaponId | 'dual_pistols' | 'none';
  gripStyle: WeaponGripStyle | 'dual_wield' | 'none';
  rightWristAttached: boolean;
  leftWristAttached: boolean;
  rightWristGapMeters: number;
  leftWristGapMeters: number;
  nearClipSafe: boolean;
  minHandCameraZ: number | null;
  cameraNear: number;
  lodStats: Record<OperatorLodTier, { meshes: number; triangles: number }>;
  allWeaponsAudited: number;
  weaponsRequiringCustomAdjustment: WeaponId[];
}

export class FirstPersonArmsController {
  private lodRigs: Partial<Record<OperatorLodTier, FpArmsLodRig>> = {};
  private lodStats: Record<OperatorLodTier, { meshes: number; triangles: number }> = {
    ultra: { meshes: 0, triangles: 0 },
    medium: { meshes: 0, triangles: 0 },
    low: { meshes: 0, triangles: 0 },
    potato: { meshes: 0, triangles: 0 },
  };
  private activeLod: OperatorLodTier = 'medium';
  private loaded = false;

  // Dynamic wrist anchors mounted onto the active weapon or dual pistols
  public readonly rightWristAnchor = new THREE.Group();
  public readonly leftWristAnchor = new THREE.Group();

  // Reusable math scratch vectors (zero per-frame allocations)
  private readonly tmpVecA = new THREE.Vector3();
  private readonly tmpVecB = new THREE.Vector3();
  private readonly tmpElbowWorld = new THREE.Vector3();
  private readonly tmpUpWorld = new THREE.Vector3();
  private readonly tmpWristWorld = new THREE.Vector3();
  private readonly tmpBox = new THREE.Box3();

  private lastWeaponId: WeaponId | 'dual_pistols' | 'none' = 'none';
  private lastGripStyle: WeaponGripStyle | 'dual_wield' | 'none' = 'none';
  private lastCameraNear = 0.05;
  private lastMinHandCamZ: number | null = null;
  private lastVisible = false;

  constructor() {
    this.rightWristAnchor.name = 'JianLoca_RightWristAnchor';
    this.leftWristAnchor.name = 'JianLoca_LeftWristAnchor';
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public getActiveLod(): OperatorLodTier {
    return this.activeLod;
  }

  public async loadModels(gltfLoader: GLTFLoader): Promise<void> {
    const detailedMats = createFpArmsMaterialSet(false);
    const simplifiedMats = createFpArmsMaterialSet(true);

    const tiers: Array<{ tier: OperatorLodTier; url: string; simplified: boolean }> = [
      { tier: 'ultra', url: 'assets/models/jian_loca_fp_arms_ultra.glb', simplified: false },
      { tier: 'medium', url: 'assets/models/jian_loca_fp_arms_medium.glb', simplified: false },
      { tier: 'low', url: 'assets/models/jian_loca_fp_arms_low.glb', simplified: true },
      { tier: 'potato', url: 'assets/models/jian_loca_fp_arms_potato.glb', simplified: true },
    ];

    const results = await Promise.all(
      tiers.map(async (t) => {
        try {
          const gltf = await gltfLoader.loadAsync(t.url);
          const scene = gltf.scene;
          applyFpMaterials(scene, t.simplified ? simplifiedMats : detailedMats);
          const stats = countStats(scene);
          const left = extractSideRig(scene, 'Left');
          const right = extractSideRig(scene, 'Right');
          if (!left || !right) return null;
          return {
            tier: t.tier,
            left,
            right,
            meshes: stats.meshes,
            triangles: stats.triangles,
          } as FpArmsLodRig;
        } catch {
          return null;
        }
      })
    );

    for (const rig of results) {
      if (!rig) continue;
      this.lodRigs[rig.tier] = rig;
      this.lodStats[rig.tier] = { meshes: rig.meshes, triangles: rig.triangles };
      this.loaded = true;
    }

    this.mountActiveLodToAnchors();
  }

  public setLodTier(tier: OperatorLodTier): void {
    if (this.activeLod === tier && this.rightWristAnchor.children.length > 0) return;
    this.activeLod = tier;
    this.mountActiveLodToAnchors();
  }

  public applyGraphicsSettings(g: GraphicsSettings): void {
    this.setLodTier(presetToLod(g.preset, g.effectsQuality));
  }

  private mountActiveLodToAnchors(): void {
    // Clear previous LOD children from anchors without disposing shared cached rigs
    while (this.rightWristAnchor.children.length > 0) {
      this.rightWristAnchor.remove(this.rightWristAnchor.children[0]);
    }
    while (this.leftWristAnchor.children.length > 0) {
      this.leftWristAnchor.remove(this.leftWristAnchor.children[0]);
    }

    const rig =
      this.lodRigs[this.activeLod] ??
      this.lodRigs.medium ??
      this.lodRigs.low ??
      this.lodRigs.potato ??
      this.lodRigs.ultra;
    if (!rig) return;

    this.rightWristAnchor.add(rig.right.forearm);
    this.rightWristAnchor.add(rig.right.hand);
    this.leftWristAnchor.add(rig.left.forearm);
    this.leftWristAnchor.add(rig.left.hand);
  }

  private getActiveRig(): FpArmsLodRig | null {
    return (
      this.lodRigs[this.activeLod] ??
      this.lodRigs.medium ??
      this.lodRigs.low ??
      this.lodRigs.potato ??
      this.lodRigs.ultra ??
      null
    );
  }

  /**
   * Ensures both wrist anchors are parented to the appropriate weapon/pistol container.
   */
  private syncAnchorParents(
    viewmodelPivot: THREE.Group,
    viewmodelMesh: THREE.Group | null,
    dualWieldActive: boolean
  ): void {
    if (dualWieldActive && viewmodelMesh) {
      const leftP = viewmodelMesh.getObjectByName('LeftPistol') ?? viewmodelPivot;
      const rightP = viewmodelMesh.getObjectByName('RightPistol') ?? viewmodelPivot;
      if (this.leftWristAnchor.parent !== leftP) leftP.add(this.leftWristAnchor);
      if (this.rightWristAnchor.parent !== rightP) rightP.add(this.rightWristAnchor);
    } else {
      if (this.leftWristAnchor.parent !== viewmodelPivot) viewmodelPivot.add(this.leftWristAnchor);
      if (this.rightWristAnchor.parent !== viewmodelPivot) viewmodelPivot.add(this.rightWristAnchor);
    }
  }

  /**
   * Aims a forearm cleanly from its wrist pivot toward a camera-space elbow anchor.
   * Because forearm and hand share the exact wrist anchor pivot (0,0,0), wrist detachment is impossible.
   */
  private aimForearmToCameraElbow(
    forearm: THREE.Object3D,
    wristAnchor: THREE.Object3D,
    camera: THREE.Camera,
    elbowCamX: number,
    elbowCamY: number,
    elbowCamZ: number
  ): void {
    // Compute elbow world position from camera local space
    this.tmpElbowWorld.set(elbowCamX, elbowCamY, elbowCamZ).applyMatrix4(camera.matrixWorld);
    // Use camera's world up vector to prevent roll flip
    this.tmpUpWorld.set(0, 1, 0).transformDirection(camera.matrixWorld);
    forearm.up.copy(this.tmpUpWorld);
    // Ensure wrist anchor world matrix is current before lookAt
    wristAnchor.updateMatrixWorld(true);
    forearm.lookAt(this.tmpElbowWorld);
  }

  public update(input: FirstPersonArmsUpdateInput): void {
    const rig = this.getActiveRig();
    if (!this.loaded || !rig) return;

    if (input.camera instanceof THREE.PerspectiveCamera) {
      this.lastCameraNear = input.camera.near;
    }

    const shouldShow =
      Boolean(input.viewmodelMesh) &&
      input.viewmodelPivot.visible &&
      !input.meleeActive &&
      !input.grenadeActive;

    this.rightWristAnchor.visible = shouldShow;
    this.leftWristAnchor.visible = shouldShow;
    this.lastVisible = shouldShow;

    if (!shouldShow || !input.viewmodelMesh) {
      this.lastWeaponId = 'none';
      this.lastGripStyle = 'none';
      return;
    }

    this.syncAnchorParents(input.viewmodelPivot, input.viewmodelMesh, input.dualWieldActive);

    const triggerPull = THREE.MathUtils.clamp(input.recoilOffset * 14.0, 0, 1);
    const breath = Math.sin(input.elapsed * 1.65) * 0.002 * (1 - input.adsBlend * 0.85);

    // ------------------------------------------------------------------
    // CASE A: Last Stand Dual-Wield Pistols
    // ------------------------------------------------------------------
    if (input.dualWieldActive) {
      this.lastWeaponId = 'dual_pistols';
      this.lastGripStyle = 'dual_wield';

      this.rightWristAnchor.position.set(0.027, -0.076, 0.104);
      rig.right.hand.rotation.set(-0.22, 0.10, -Math.PI / 2);
      applyFingerPose(rig.right, RIGHT_PISTOL_GRIP_FINGERS, triggerPull);

      this.leftWristAnchor.position.set(-0.027, -0.076, 0.104);
      rig.left.hand.rotation.set(-0.22, -0.10, Math.PI / 2);
      applyFingerPose(rig.left, LEFT_DUAL_PISTOL_FINGERS, triggerPull);

      input.camera.updateMatrixWorld(true);
      this.aimForearmToCameraElbow(rig.right.forearm, this.rightWristAnchor, input.camera, 0.42, -0.34, 0.18);
      this.aimForearmToCameraElbow(rig.left.forearm, this.leftWristAnchor, input.camera, -0.42, -0.34, 0.18);
      return;
    }

    // ------------------------------------------------------------------
    // CASE B: Standard & Prototype Weapons (All 14 Base + XR-9 + Overclock)
    // ------------------------------------------------------------------
    const weaponId = input.weaponId;
    if (!weaponId) return;
    const profile = WEAPON_GRIP_PROFILES[weaponId];
    if (!profile) return;

    this.lastWeaponId = weaponId;
    this.lastGripStyle = profile.gripStyle;

    // 1. RIGHT HAND (Primary Firing Grip + Recoil Flex + Valkyrie Bolt Cycling)
    let rx = profile.primaryGripPos[0];
    let ry = profile.primaryGripPos[1] + breath;
    let rz = profile.primaryGripPos[2];
    let rRotX = profile.primaryGripRot[0] + input.recoilPitch * 0.25;
    let rRotY = profile.primaryGripRot[1];
    let rRotZ = profile.primaryGripRot[2];
    let rightPose: HandFingerPose = profile.rightFingers;

    // Valkyrie .50 Bolt-Action right-hand bolt cycle!
    if (weaponId === 'valkyrie_sniper' && input.actionCycleTimer > 0 && input.actionCycleDuration > 0.05) {
      const p = 1 - input.actionCycleTimer / input.actionCycleDuration;
      const boltEnv =
        p < 0.16
          ? smooth01(p / 0.16)
          : p > 0.84
          ? smooth01((1 - p) / 0.16)
          : 1.0;
      const boltObj = input.viewmodelMesh.getObjectByName('BoltHandle');
      const boltZ = boltObj ? boltObj.position.z : 0.048;
      const boltLift = boltObj ? boltObj.rotation.z : 0;
      const targetX = profile.actionInteractPos[0] + 0.014;
      const targetY = profile.actionInteractPos[1] + boltLift * 0.032;
      const targetZ = boltZ + 0.042;
      rx = THREE.MathUtils.lerp(rx, targetX, boltEnv);
      ry = THREE.MathUtils.lerp(ry, targetY, boltEnv);
      rz = THREE.MathUtils.lerp(rz, targetZ, boltEnv);
      rRotX = THREE.MathUtils.lerp(rRotX, -0.06, boltEnv);
      rRotY = THREE.MathUtils.lerp(rRotY, 0.28, boltEnv);
      rightPose = lerpFingerPose(profile.rightFingers, RIGHT_HEAVY_GRIP_FINGERS, boltEnv);
    }

    this.rightWristAnchor.position.set(rx, ry, rz);
    rig.right.hand.rotation.set(rRotX, rRotY, rRotZ);
    applyFingerPose(rig.right, rightPose, triggerPull);

    // 2. LEFT HAND (Secondary Support + Pump Tracking + Reload Interaction + Interact Gesture)
    let lx = profile.secondarySupportPos[0];
    let ly = profile.secondarySupportPos[1] + breath * 0.8;
    let lz = profile.secondarySupportPos[2];
    let lRotX = profile.secondarySupportRot[0];
    let lRotY = profile.secondarySupportRot[1];
    let lRotZ = profile.secondarySupportRot[2];
    let leftPose: HandFingerPose = profile.leftFingers;

    // Breacher Shotgun: left hand physically tracks PumpForend!
    if (profile.actionType === 'pump') {
      const pumpObj = input.viewmodelMesh.getObjectByName('PumpForend');
      if (pumpObj) {
        lz += pumpObj.position.z;
      }
    }

    // Reload left-hand choreography (compatible with existing reload animations!)
    if (input.reloading) {
      const rp = THREE.MathUtils.clamp(input.reloadProgress, 0, 1);
      if (profile.actionType === 'chamber_top') {
        // Vortex Pulse Pistol: left hand lifts top chamber, swaps cells, closes
        const env =
          rp < 0.18 ? smooth01(rp / 0.18) : rp > 0.82 ? smooth01((1 - rp) / 0.18) : 1.0;
        const cellArc = rp > 0.22 && rp < 0.78 ? Math.sin(((rp - 0.22) / 0.56) * Math.PI) * 0.045 : 0;
        lx = THREE.MathUtils.lerp(lx, -0.052, env);
        ly = THREE.MathUtils.lerp(ly, 0.044 + cellArc, env);
        lz = THREE.MathUtils.lerp(lz, -0.020, env);
        lRotX = THREE.MathUtils.lerp(lRotX, -0.20, env);
        lRotY = THREE.MathUtils.lerp(lRotY, -0.45, env);
        lRotZ = THREE.MathUtils.lerp(lRotZ, 0.55, env);
        leftPose = lerpFingerPose(profile.leftFingers, LEFT_GRAB_FINGERS, env);
      } else if (profile.actionType === 'pump') {
        // Breacher Shotgun: shell loading under receiver (0.16..0.72), then returns to pump (0.74..0.94)
        if (rp < 0.74) {
          const env =
            rp < 0.16 ? smooth01(rp / 0.16) : rp > 0.62 ? smooth01((0.74 - rp) / 0.12) : 1.0;
          const shellPulse = Math.sin(rp * Math.PI * 6) * 0.018;
          lx = THREE.MathUtils.lerp(lx, -0.032, env);
          ly = THREE.MathUtils.lerp(ly, profile.magInteractPos[1] - 0.022 + shellPulse, env);
          lz = THREE.MathUtils.lerp(lz, profile.magInteractPos[2] + 0.036, env);
          lRotX = THREE.MathUtils.lerp(lRotX, 0.25, env);
          lRotY = THREE.MathUtils.lerp(lRotY, -0.35, env);
          lRotZ = THREE.MathUtils.lerp(lRotZ, 2.75, env);
          leftPose = lerpFingerPose(profile.leftFingers, LEFT_GRAB_FINGERS, env);
        }
      } else {
        // Standard magazine/cell swap + optional slide/charging handle rack
        const magObj = input.viewmodelMesh.getObjectByName('WeaponMag');
        const magDropY = magObj ? magObj.position.y : 0;

        if (rp < 0.74) {
          const magEnv =
            rp < 0.15 ? smooth01(rp / 0.15) : rp > 0.64 ? smooth01((0.74 - rp) / 0.10) : 1.0;
          const tx = profile.magInteractPos[0] - 0.030;
          const ty = profile.magInteractPos[1] + magDropY * 0.85;
          const tz = profile.magInteractPos[2] + 0.044;
          lx = THREE.MathUtils.lerp(lx, tx, magEnv);
          ly = THREE.MathUtils.lerp(ly, ty, magEnv);
          lz = THREE.MathUtils.lerp(lz, tz, magEnv);
          lRotX = THREE.MathUtils.lerp(lRotX, -0.15, magEnv);
          lRotY = THREE.MathUtils.lerp(lRotY, -0.30, magEnv);
          lRotZ = THREE.MathUtils.lerp(lRotZ, 1.75, magEnv);
          leftPose = lerpFingerPose(profile.leftFingers, LEFT_GRAB_FINGERS, magEnv);
        } else if (
          profile.actionType === 'slide' ||
          profile.actionType === 'bolt_left' ||
          profile.actionType === 'charging_rear'
        ) {
          const rackEnv =
            rp < 0.80 ? smooth01((rp - 0.74) / 0.06) : rp > 0.92 ? smooth01((1.0 - rp) / 0.08) : 1.0;
          const actionNode =
            input.viewmodelMesh.getObjectByName('WeaponSlide') ??
            input.viewmodelMesh.getObjectByName('BoltHandle');
          const actionShiftZ = actionNode ? actionNode.position.z : 0;
          const tx = profile.actionInteractPos[0] - 0.028;
          const ty = profile.actionInteractPos[1] - 0.010;
          const tz = profile.actionInteractPos[2] + 0.042 + actionShiftZ;
          lx = THREE.MathUtils.lerp(lx, tx, rackEnv);
          ly = THREE.MathUtils.lerp(ly, ty, rackEnv);
          lz = THREE.MathUtils.lerp(lz, tz, rackEnv);
          lRotX = THREE.MathUtils.lerp(lRotX, -0.10, rackEnv);
          lRotY = THREE.MathUtils.lerp(lRotY, -0.35, rackEnv);
          lRotZ = THREE.MathUtils.lerp(lRotZ, 1.35, rackEnv);
          leftPose = lerpFingerPose(profile.leftFingers, LEFT_GRAB_FINGERS, rackEnv);
        }
      }
    } else if (input.interactGestureTimer > 0 && input.adsBlend < 0.35) {
      // Subtle responsive left-hand interact reach gesture (doors, switches, barriers, perks)
      const ip = 1 - input.interactGestureTimer / Math.max(0.05, input.interactGestureDuration);
      const env = Math.sin(THREE.MathUtils.clamp(ip, 0, 1) * Math.PI);
      lx -= 0.085 * env;
      ly += 0.045 * env;
      lz -= 0.115 * env;
      lRotX += 0.22 * env;
      lRotY -= 0.25 * env;
      lRotZ = THREE.MathUtils.lerp(lRotZ, 0.35, env * 0.7);
      leftPose = lerpFingerPose(profile.leftFingers, LEFT_GRAB_FINGERS, env * 0.65);
    } else if (input.inspectLeftHandTilt && input.inspectLeftHandTilt > 0.001 && input.adsBlend < 0.05) {
      // Subtle socket-anchored support-hand roll during weapon inspection (zero detachment)
      const tilt = THREE.MathUtils.clamp(input.inspectLeftHandTilt, 0, 1);
      lRotX += 0.14 * tilt;
      lRotY -= 0.12 * tilt;
    }

    this.leftWristAnchor.position.set(lx, ly, lz);
    rig.left.hand.rotation.set(lRotX, lRotY, lRotZ);
    applyFingerPose(rig.left, leftPose, 0);

    // 3. NATURAL FOREARM & ELBOW TRACKING (adjusts smoothly for ADS, sprint, crouch/prone)
    const stanceDrop = input.stance === 'prone' ? -0.05 : input.stance === 'crouching' ? -0.02 : 0;
    const adsInward = input.adsBlend * 0.06;
    const sprintShift = input.sprintBlend * (1 - input.adsBlend);

    input.camera.updateMatrixWorld(true);

    this.aimForearmToCameraElbow(
      rig.right.forearm,
      this.rightWristAnchor,
      input.camera,
      profile.rightElbowCamPos[0] - adsInward + sprintShift * 0.04,
      profile.rightElbowCamPos[1] + stanceDrop - input.adsBlend * 0.04,
      profile.rightElbowCamPos[2] + input.adsBlend * 0.06
    );

    this.aimForearmToCameraElbow(
      rig.left.forearm,
      this.leftWristAnchor,
      input.camera,
      profile.leftElbowCamPos[0] + adsInward - sprintShift * 0.03,
      profile.leftElbowCamPos[1] + stanceDrop - input.adsBlend * 0.03,
      profile.leftElbowCamPos[2] + input.adsBlend * 0.05
    );
  }

  /**
   * Computes live diagnostic metrics (wrist continuity, near-plane safety, active LOD stats)
   * for automated verification across all weapons and graphics presets.
   */
  public getDiagnostics(camera: THREE.Camera): FirstPersonArmsDiagnostics {
    const rig = this.getActiveRig();
    let rightGap = 0;
    let leftGap = 0;
    let minCamZ: number | null = null;

    if (rig && this.lastVisible) {
      camera.updateMatrixWorld(true);
      this.rightWristAnchor.updateMatrixWorld(true);
      this.leftWristAnchor.updateMatrixWorld(true);

      // Verify forearm and hand share the exact wrist pivot (0.000m detachment)
      rig.right.forearm.getWorldPosition(this.tmpVecA);
      rig.right.hand.getWorldPosition(this.tmpVecB);
      rightGap = this.tmpVecA.distanceTo(this.tmpVecB);

      rig.left.forearm.getWorldPosition(this.tmpVecA);
      rig.left.hand.getWorldPosition(this.tmpVecB);
      leftGap = this.tmpVecA.distanceTo(this.tmpVecB);

      // Check closest hand/wrist point in camera space against camera.near
      const invCam = camera.matrixWorldInverse;
      let maxZ = -Infinity; // In camera space, forward is -Z, so closer to near plane = larger (less negative) Z
      for (const anchor of [this.rightWristAnchor, this.leftWristAnchor]) {
        anchor.getWorldPosition(this.tmpWristWorld);
        this.tmpWristWorld.applyMatrix4(invCam);
        if (this.tmpWristWorld.z > maxZ) maxZ = this.tmpWristWorld.z;
      }
      if (Number.isFinite(maxZ)) {
        minCamZ = Number(maxZ.toFixed(4));
      }
    }

    const allIds = Object.keys(WEAPON_GRIP_PROFILES) as WeaponId[];
    const customNeeded = allIds.filter((id) => WEAPON_GRIP_PROFILES[id].customAdjustmentRequired);

    return {
      operatorName: OPERATOR_CHARACTER_METADATA.name,
      officialTitle: OPERATOR_CHARACTER_METADATA.officialTitle,
      loaded: this.loaded,
      activeLod: this.activeLod,
      visible: this.lastVisible,
      weaponId: this.lastWeaponId,
      gripStyle: this.lastGripStyle,
      rightWristAttached: this.loaded && rightGap < 0.002,
      leftWristAttached: this.loaded && leftGap < 0.002,
      rightWristGapMeters: Number(rightGap.toFixed(4)),
      leftWristGapMeters: Number(leftGap.toFixed(4)),
      nearClipSafe: minCamZ === null ? true : minCamZ < -this.lastCameraNear,
      minHandCameraZ: minCamZ,
      cameraNear: this.lastCameraNear,
      lodStats: {
        ultra: { ...this.lodStats.ultra },
        medium: { ...this.lodStats.medium },
        low: { ...this.lodStats.low },
        potato: { ...this.lodStats.potato },
      },
      allWeaponsAudited: allIds.length,
      weaponsRequiringCustomAdjustment: customNeeded,
    };
  }
}
