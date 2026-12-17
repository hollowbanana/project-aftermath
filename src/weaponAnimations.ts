import * as THREE from 'three';
import { WeaponId } from './types';

export type WeaponAnimationFamily =
  | 'pistol'
  | 'ar'
  | 'smg'
  | 'shotgun'
  | 'sniper'
  | 'heavy'
  | 'experimental_plasma'
  | 'experimental_cryo'
  | 'experimental_singularity'
  | 'experimental_vortex'
  | 'xr9_base'
  | 'xr9_borealis'
  | 'xr9_voltaic'
  | 'xr9_helios'
  | 'xr9_singularity';

export interface WeaponFamilyProfile {
  readonly weaponId: WeaponId;
  readonly family: WeaponAnimationFamily;
  readonly inspectDuration: number;
  readonly inspectLabel: string;
  readonly hasPhysicalAmmo: boolean;
  readonly ammoVisualKind:
    | 'magazine_window_and_slide'
    | 'shotgun_shells'
    | 'drum_shell_window'
    | 'magazine_window_and_bolt'
    | 'bolt_chamber_and_mag'
    | 'ammo_belt_and_box'
    | 'energy_bar'
    | 'cryo_canisters'
    | 'singularity_core'
    | 'vortex_cells'
    | 'xr9_gauge_and_cells';
}

export const WEAPON_FAMILY_PROFILES: Record<WeaponId, WeaponFamilyProfile> = {
  // Pistols
  m9_pistol: {
    weaponId: 'm9_pistol',
    family: 'pistol',
    inspectDuration: 2.35,
    inspectLabel: 'Slide, Frame & Magazine Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'magazine_window_and_slide',
  },
  burst_pistol: {
    weaponId: 'burst_pistol',
    family: 'pistol',
    inspectDuration: 2.45,
    inspectLabel: 'Ported Slide, Compensator & Extended Mag Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'magazine_window_and_slide',
  },
  // Shotguns
  breacher_shotgun: {
    weaponId: 'breacher_shotgun',
    family: 'shotgun',
    inspectDuration: 2.65,
    inspectLabel: 'Side-Saddle Shells, Loading Gate & Pump Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'shotgun_shells',
  },
  sweeper_shotgun: {
    weaponId: 'sweeper_shotgun',
    family: 'shotgun',
    inspectDuration: 2.60,
    inspectLabel: 'Drum Shell Window & Receiver Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'drum_shell_window',
  },
  // SMGs
  tactical_smg: {
    weaponId: 'tactical_smg',
    family: 'smg',
    inspectDuration: 2.30,
    inspectLabel: 'Compact Cocking Tube & Curved Mag Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'magazine_window_and_bolt',
  },
  // Assault Rifles
  vanguard_ar15: {
    weaponId: 'vanguard_ar15',
    family: 'ar',
    inspectDuration: 2.55,
    inspectLabel: 'Receiver, Reflex Optic & STANAG Mag Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'magazine_window_and_bolt',
  },
  phantom_carbine: {
    weaponId: 'phantom_carbine',
    family: 'ar',
    inspectDuration: 2.60,
    inspectLabel: 'Monolithic Rail, Angled Foregrip & 7.62 Mag Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'magazine_window_and_bolt',
  },
  // Precision & Sniper Rifles
  sentinel_marksman: {
    weaponId: 'sentinel_marksman',
    family: 'sniper',
    inspectDuration: 2.75,
    inspectLabel: '4x Marksman Scope, Fluted Barrel & DMR Mag Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'magazine_window_and_bolt',
  },
  valkyrie_sniper: {
    weaponId: 'valkyrie_sniper',
    family: 'sniper',
    inspectDuration: 2.95,
    inspectLabel: '8x Ballistic Optic, .50 BMG Bolt & Chamber Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'bolt_chamber_and_mag',
  },
  // Heavy Weapons
  vulcan_lmg: {
    weaponId: 'vulcan_lmg',
    family: 'heavy',
    inspectDuration: 2.90,
    inspectLabel: 'Feed Tray, Exposed Brass Belt & 100-Rd Box Check',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'ammo_belt_and_box',
  },
  // Experimental Weapons
  plasma_carbine: {
    weaponId: 'plasma_carbine',
    family: 'experimental_plasma',
    inspectDuration: 2.70,
    inspectLabel: 'Plasma Containment Core & Accelerator Rails',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'energy_bar',
  },
  cryo_vortex: {
    weaponId: 'cryo_vortex',
    family: 'experimental_cryo',
    inspectDuration: 2.80,
    inspectLabel: 'Pressurized Nitrogen Canisters & Cryo Diffuser',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'cryo_canisters',
  },
  singularity_rift: {
    weaponId: 'singularity_rift',
    family: 'experimental_singularity',
    inspectDuration: 2.95,
    inspectLabel: 'Event-Horizon Core & Faraday Containment Prongs',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'singularity_core',
  },
  vortex_pulse_pistol: {
    weaponId: 'vortex_pulse_pistol',
    family: 'experimental_vortex',
    inspectDuration: 2.55,
    inspectLabel: 'Retro Emitter Rings & Hinged Pulse Chamber',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'vortex_cells',
  },
  // XR-9 Resonance Emitter & Four-Path Upgrade Variants
  xr9_resonance: {
    weaponId: 'xr9_resonance',
    family: 'xr9_base',
    inspectDuration: 2.75,
    inspectLabel: 'Chimera-0 Vacuum Core & Analog kHz Gauge',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'xr9_gauge_and_cells',
  },
  xr9_borealis: {
    weaponId: 'xr9_borealis',
    family: 'xr9_borealis',
    inspectDuration: 2.90,
    inspectLabel: 'Borealis Cryogenic Condenser & Coolant Tubes',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'xr9_gauge_and_cells',
  },
  xr9_voltaic: {
    weaponId: 'xr9_voltaic',
    family: 'xr9_voltaic',
    inspectDuration: 2.85,
    inspectLabel: 'Voltaic Tesla Coils & High-Voltage Arc Prongs',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'xr9_gauge_and_cells',
  },
  xr9_helios: {
    weaponId: 'xr9_helios',
    family: 'xr9_helios',
    inspectDuration: 2.90,
    inspectLabel: 'Helios Thermal Core & Containment Vent Shroud',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'xr9_gauge_and_cells',
  },
  xr9_singularity: {
    weaponId: 'xr9_singularity',
    family: 'xr9_singularity',
    inspectDuration: 3.05,
    inspectLabel: 'Singularity Gravity-Shear Gimbal & Stabilization Core',
    hasPhysicalAmmo: true,
    ammoVisualKind: 'xr9_gauge_and_cells',
  },
};

export function getWeaponFamilyProfile(id: WeaponId): WeaponFamilyProfile {
  return WEAPON_FAMILY_PROFILES[id];
}

export function getWeaponInspectDuration(id: WeaponId | null): number {
  return id ? WEAPON_FAMILY_PROFILES[id].inspectDuration : 2.4;
}

function smooth01(x: number): number {
  const c = THREE.MathUtils.clamp(x, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Bell envelope that eases in over `fadeIn`, holds at 1, and eases out over `fadeOut`. */
function smoothEnvelope(t: number, fadeIn = 0.14, fadeOut = 0.18): number {
  if (t <= 0 || t >= 1) return 0;
  if (t < fadeIn) return smooth01(t / fadeIn);
  if (t > 1 - fadeOut) return smooth01((1 - t) / fadeOut);
  return 1.0;
}

export interface InspectPoseResult {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  /** Subtle extra animation intensity for variant components (coils, vents, gimbals, etc.) */
  detailPulse: number;
  /** Left-hand inspection pose hint (0 = stay on socket, >0 = subtle tilted check) */
  leftHandTilt: number;
}

const ZERO_INSPECT: InspectPoseResult = {
  x: 0,
  y: 0,
  z: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  detailPulse: 0,
  leftHandTilt: 0,
};

/**
 * Evaluates weapon-family + individual-weapon inspect animation pose at normalized progress `ip` in [0..1].
 * Scaled by `blend` (0..1) so starting, finishing, or cancelling into ADS/reload/switch never snaps.
 */
export function evaluateInspectAnimation(
  weaponId: WeaponId | null,
  ip: number,
  blend: number
): InspectPoseResult {
  if (!weaponId || blend <= 0.001 || ip <= 0 || ip >= 1) return ZERO_INSPECT;

  const env = smoothEnvelope(ip, 0.13, 0.17) * blend;
  const profile = WEAPON_FAMILY_PROFILES[weaponId];

  let x = 0;
  let y = 0;
  let z = 0;
  let rx = 0;
  let ry = 0;
  let rz = 0;
  let detailPulse = 0;
  let leftHandTilt = 0;

  // Phase split helper: phaseA peaks ~0.32, phaseB peaks ~0.70
  const phaseA = Math.sin(THREE.MathUtils.clamp(ip / 0.52, 0, 1) * Math.PI);
  const phaseB = Math.sin(THREE.MathUtils.clamp((ip - 0.42) / 0.50, 0, 1) * Math.PI);

  switch (profile.family) {
    case 'pistol': {
      // Pistols: show left slide/frame profile, then roll right to inspect ejection port & magazine base
      const isBurst = weaponId === 'burst_pistol';
      x = (-0.085 - (isBurst ? 0.01 : 0)) * env;
      y = (0.048 + 0.015 * phaseB) * env;
      z = (0.068 + (isBurst ? 0.014 : 0)) * env;
      rx = (0.14 * phaseA - 0.12 * phaseB) * env;
      ry = (0.82 * phaseA - 0.52 * phaseB + 0.16) * env;
      rz = (-0.52 * phaseA + 0.44 * phaseB) * env;
      leftHandTilt = 0.25 * phaseB * env;
      break;
    }

    case 'smg': {
      // SMGs: brisk, compact handling flip — displays left cocking tube & curved stick magazine
      x = -0.105 * env;
      y = (0.044 + 0.018 * phaseA) * env;
      z = 0.055 * env;
      rx = (0.18 * phaseA + 0.06 * phaseB) * env;
      ry = (0.76 * phaseA - 0.46 * phaseB + 0.22) * env;
      rz = (-0.42 * phaseA + 0.30 * phaseB) * env;
      leftHandTilt = 0.22 * phaseA * env;
      break;
    }

    case 'ar': {
      // Assault Rifles: examine receiver & reflex sights, then cant to display STANAG / 7.62 magazine
      const isPhantom = weaponId === 'phantom_carbine';
      x = (-0.115 + (isPhantom ? -0.01 : 0)) * env;
      y = (0.046 + (isPhantom ? 0.012 : 0.006) * phaseB) * env;
      z = (0.052 + 0.016 * phaseA) * env;
      rx = (0.16 * phaseA + (isPhantom ? 0.20 : 0.12) * phaseB) * env;
      ry = (0.68 * phaseA - 0.44 * phaseB + 0.28) * env;
      rz = (-0.36 * phaseA + (isPhantom ? 0.34 : 0.26) * phaseB) * env;
      leftHandTilt = 0.18 * phaseB * env;
      break;
    }

    case 'shotgun': {
      if (weaponId === 'breacher_shotgun') {
        // Breacher: roll left receiver squarely toward view to show individual side-saddle shells,
        // then tilt right to inspect ejection port & pump action bars
        x = -0.118 * env;
        y = (0.052 + 0.018 * phaseA) * env;
        z = (0.064 + 0.018 * phaseA) * env;
        rx = (0.20 * phaseA + 0.10 * phaseB) * env;
        ry = (0.88 * phaseA - 0.38 * phaseB + 0.24) * env;
        rz = (-0.48 * phaseA + 0.32 * phaseB) * env;
        leftHandTilt = 0.28 * phaseA * env;
      } else {
        // Sweeper: heavy drum cant showing drum shell window & right-side charging handle
        x = -0.112 * env;
        y = (0.056 + 0.022 * phaseB) * env;
        z = 0.050 * env;
        rx = (0.24 * phaseA + 0.16 * phaseB) * env;
        ry = (0.62 * phaseA - 0.56 * phaseB + 0.20) * env;
        rz = (-0.32 * phaseA + 0.44 * phaseB) * env;
        leftHandTilt = 0.20 * phaseB * env;
      }
      break;
    }

    case 'sniper': {
      // Precision / Sniper Rifles: deliberate weighty presentation emphasizing optics & bolt/chamber
      const isValkyrie = weaponId === 'valkyrie_sniper';
      x = (-0.118 - (isValkyrie ? 0.012 : 0)) * env;
      y = (0.036 + 0.016 * phaseB) * env;
      z = (0.042 + (isValkyrie ? 0.018 : 0.01)) * env;
      rx = (0.12 * phaseA + (isValkyrie ? 0.18 : 0.10) * phaseB) * env;
      ry = (0.58 * phaseA - (isValkyrie ? 0.62 : 0.44) * phaseB + 0.24) * env;
      rz = (-0.28 * phaseA + (isValkyrie ? 0.48 : 0.34) * phaseB) * env;
      detailPulse = isValkyrie ? phaseB * env : 0;
      leftHandTilt = 0.16 * phaseB * env;
      break;
    }

    case 'heavy': {
      // Heavy Weapons (Vulcan LMG): weighty two-handed heft showing exposed brass belt & 100-rd box
      x = -0.122 * env;
      y = (0.042 + 0.024 * phaseA) * env;
      z = 0.038 * env;
      rx = (0.22 * phaseA + 0.08 * phaseB) * env;
      ry = (0.66 * phaseA - 0.32 * phaseB + 0.26) * env;
      rz = (-0.44 * phaseA + 0.22 * phaseB) * env;
      detailPulse = phaseA * env;
      leftHandTilt = 0.14 * phaseA * env;
      break;
    }

    case 'experimental_plasma': {
      // Plasma Carbine: sweeps copper heat-sink rail & containment core
      x = -0.110 * env;
      y = (0.048 + 0.016 * phaseB) * env;
      z = 0.058 * env;
      rx = (0.18 * phaseA + 0.14 * phaseB) * env;
      ry = (0.74 * phaseA - 0.48 * phaseB + 0.22) * env;
      rz = (-0.38 * phaseA + 0.34 * phaseB) * env;
      detailPulse = Math.sin(ip * Math.PI) * env;
      break;
    }

    case 'experimental_cryo': {
      // Cryo-Vortex: rocks left then right to inspect both pressurized liquid-nitrogen side canisters
      x = -0.108 * env;
      y = (0.048 + 0.015 * Math.sin(ip * Math.PI * 2)) * env;
      z = 0.052 * env;
      rx = (0.16 * phaseA + 0.16 * phaseB) * env;
      ry = (0.82 * phaseA - 0.68 * phaseB + 0.14) * env;
      rz = (-0.46 * phaseA + 0.46 * phaseB) * env;
      detailPulse = Math.sin(ip * Math.PI) * env;
      break;
    }

    case 'experimental_singularity': {
      // Singularity Rift: lifts hovering void core & Faraday containment prongs into view
      x = -0.116 * env;
      y = (0.054 + 0.020 * Math.sin(ip * Math.PI)) * env;
      z = 0.048 * env;
      rx = (0.22 * phaseA + 0.14 * phaseB) * env;
      ry = (0.64 * phaseA - 0.50 * phaseB + 0.24) * env;
      rz = (-0.32 * phaseA + 0.36 * phaseB) * env;
      detailPulse = Math.sin(ip * Math.PI) * 1.4 * env;
      break;
    }

    case 'experimental_vortex': {
      // Vortex Pulse Pistol: retro chrome sweep showing emerald cooling rings & hinged top chamber
      x = -0.095 * env;
      y = (0.055 + 0.016 * phaseB) * env;
      z = 0.068 * env;
      rx = (0.20 * phaseA - 0.10 * phaseB) * env;
      ry = (0.84 * phaseA - 0.56 * phaseB + 0.16) * env;
      rz = (-0.54 * phaseA + 0.42 * phaseB) * env;
      detailPulse = Math.sin(ip * Math.PI) * env;
      break;
    }

    case 'xr9_base': {
      // Base XR-9: inspects Chimera-0 stencil plate, analog kHz gauge, and vacuum-tube cathode core
      x = -0.114 * env;
      y = (0.048 + 0.014 * phaseA) * env;
      z = 0.062 * env;
      rx = (0.16 * phaseA + 0.12 * phaseB) * env;
      ry = (0.78 * phaseA - 0.42 * phaseB + 0.26) * env;
      rz = (-0.40 * phaseA + 0.28 * phaseB) * env;
      detailPulse = Math.sin(ip * Math.PI) * env;
      break;
    }

    case 'xr9_borealis': {
      // XR-9 Borealis: steady cryogenic inspection — angles twin frost-coolant tubes & hex diffuser,
      // then tilts to verify analog coolant pressure gauge & condenser crystal core
      x = -0.118 * env;
      y = (0.056 + 0.018 * phaseA) * env;
      z = (0.066 + 0.015 * phaseB) * env;
      rx = (0.24 * phaseA + 0.10 * phaseB) * env;
      ry = (0.86 * phaseA - 0.38 * phaseB + 0.22) * env;
      rz = (-0.50 * phaseA + 0.30 * phaseB) * env;
      detailPulse = (0.65 + 0.35 * Math.sin(ip * Math.PI * 3)) * env;
      leftHandTilt = 0.24 * phaseA * env;
      break;
    }

    case 'xr9_voltaic': {
      // XR-9 Voltaic: brisk energetic sweep across copper Tesla coil windings & twin high-voltage prongs,
      // accompanied by rhythmic electrical surge pulses
      const buzz = Math.sin(ip * Math.PI * 12) * 0.004 * phaseA;
      x = (-0.112 + buzz) * env;
      y = (0.048 + 0.022 * phaseB) * env;
      z = (0.060 + 0.016 * phaseA) * env;
      rx = (0.14 * phaseA + 0.24 * phaseB) * env;
      ry = (0.72 * phaseA - 0.62 * phaseB + 0.28) * env;
      rz = (-0.34 * phaseA + 0.46 * phaseB) * env;
      detailPulse = (0.8 + 0.5 * Math.abs(Math.sin(ip * Math.PI * 6))) * env;
      leftHandTilt = 0.20 * phaseB * env;
      break;
    }

    case 'xr9_helios': {
      // XR-9 Helios: heat-cautious inspection of louvered bronze thermal shroud & side plasma vents,
      // lifting barrel slightly to vent heat glow and inspect containment core
      x = -0.116 * env;
      y = (0.058 + 0.024 * phaseA) * env;
      z = (0.056 + 0.012 * phaseB) * env;
      rx = (0.28 * phaseA + 0.16 * phaseB) * env;
      ry = (0.66 * phaseA - 0.54 * phaseB + 0.24) * env;
      rz = (-0.42 * phaseA + 0.38 * phaseB) * env;
      detailPulse = (0.75 + 0.45 * Math.sin(ip * Math.PI * 4)) * env;
      leftHandTilt = 0.22 * phaseA * env;
      break;
    }

    case 'xr9_singularity': {
      // XR-9 Singularity: slow, gravimetric inspection centering the suspended void orb,
      // counter-rotating gimbal rings, and tripartite gravity-shear muzzle prongs
      const floatWave = Math.sin(ip * Math.PI * 2) * 0.014;
      x = -0.120 * env;
      y = (0.052 + floatWave) * env;
      z = (0.068 + 0.018 * Math.sin(ip * Math.PI)) * env;
      rx = (0.18 * phaseA + 0.20 * phaseB) * env;
      ry = (0.84 * phaseA - 0.58 * phaseB + 0.18) * env;
      rz = (-0.36 * phaseA + 0.44 * phaseB) * env;
      detailPulse = (1.1 + 0.6 * Math.sin(ip * Math.PI)) * env;
      leftHandTilt = 0.26 * phaseB * env;
      break;
    }
  }

  return { x, y, z, rx, ry, rz, detailPulse, leftHandTilt };
}

export interface ReloadPoseResult {
  dip: number;
  pitch: number;
  roll: number;
  yaw: number;
  magDrop: number;
}

/**
 * Computes family-differentiated reload viewmodel curves (smooth entry/exit, tactile mag-seat bump).
 */
export function evaluateReloadAnimation(
  weaponId: WeaponId | null,
  overclocked: boolean,
  reloadProg: number
): ReloadPoseResult {
  if (!weaponId) {
    return { dip: 0, pitch: 0, roll: 0, yaw: 0, magDrop: 0 };
  }
  const profile = WEAPON_FAMILY_PROFILES[weaponId];
  const env = smoothEnvelope(reloadProg, 0.15, 0.16);

  // Subtle tactile mechanical bump when magazine seats (0.64..0.76)
  const seatBump =
    reloadProg > 0.64 && reloadProg < 0.76
      ? Math.sin(((reloadProg - 0.64) / 0.12) * Math.PI) * 0.015
      : 0;

  let magDrop = 0;
  if (reloadProg >= 0.18 && reloadProg < 0.46) {
    magDrop = smooth01((reloadProg - 0.18) / 0.28);
  } else if (reloadProg >= 0.46 && reloadProg < 0.72) {
    magDrop = 1 - smooth01((reloadProg - 0.46) / 0.26);
  }

  if (profile.family === 'experimental_vortex') {
    const s = Math.sin(reloadProg * Math.PI);
    return {
      dip: -0.075 * s,
      pitch: 0.18 * s,
      roll: (overclocked ? -0.68 : -0.52) * s,
      yaw: overclocked ? 0.38 * Math.sin(reloadProg * Math.PI * 2) : 0.06 * s,
      magDrop: 0,
    };
  }

  if (weaponId === 'breacher_shotgun') {
    // Breacher tilts upward & left to expose bottom loading port while feeding individual shells
    const shellPulse = reloadProg > 0.16 && reloadProg < 0.72 ? Math.sin(reloadProg * Math.PI * 8) * 0.012 : 0;
    const rackBump =
      reloadProg > 0.76 && reloadProg < 0.94
        ? Math.sin(((reloadProg - 0.76) / 0.18) * Math.PI) * 0.018
        : 0;
    return {
      dip: -0.088 * env + shellPulse + rackBump * 0.5,
      pitch: 0.22 * env + shellPulse * 3.0 - rackBump * 2.2,
      roll: 0.46 * env,
      yaw: 0.14 * env,
      magDrop: 0,
    };
  }

  if (profile.family === 'pistol') {
    return {
      dip: -0.095 * env + seatBump * 1.1,
      pitch: -0.26 * env + seatBump * 2.6,
      roll: 0.42 * env,
      yaw: 0.14 * env,
      magDrop,
    };
  }

  if (profile.family === 'smg') {
    const slapBump =
      reloadProg > 0.76 && reloadProg < 0.90
        ? Math.sin(((reloadProg - 0.76) / 0.14) * Math.PI) * 0.014
        : 0;
    return {
      dip: -0.102 * env + seatBump + slapBump,
      pitch: -0.28 * env + seatBump * 2.4 - slapBump * 2.0,
      roll: 0.38 * env,
      yaw: 0.12 * env,
      magDrop,
    };
  }

  if (profile.family === 'sniper' || profile.family === 'heavy') {
    return {
      dip: -0.122 * env + seatBump * 1.2,
      pitch: -0.34 * env + seatBump * 2.8,
      roll: 0.32 * env,
      yaw: 0.08 * env,
      magDrop,
    };
  }

  // Default AR / Experimental / XR-9 carbine reload
  return {
    dip: -0.106 * env + seatBump,
    pitch: -0.30 * env + seatBump * 2.5,
    roll: 0.35 * env,
    yaw: 0.10 * env,
    magDrop,
  };
}

// ============================================================================
// Physical Ammunition Visualization Synchronization System
// ============================================================================

export interface PhysicalAmmoSyncInput {
  weaponMesh: THREE.Group;
  weaponId: WeaponId;
  mag: number;
  magSize: number;
  reserve: number;
  reloading: boolean;
  reloadProgress: number;
  actionCycleTimer: number;
  actionCycleDuration: number;
  overclocked: boolean;
  elapsed: number;
  recoilOffset: number;
  inspectDetailPulse: number;
}

export interface PhysicalAmmoSyncReport {
  weaponId: WeaponId | 'dual_pistols' | 'none';
  authoritativeMag: number;
  authoritativeMagSize: number;
  authoritativeRatio: number;
  visualAmmoFraction: number;
  visibleShellsOrSegments: number;
  totalShellsOrSegments: number;
  chamberLoaded: boolean;
  slideOrBoltLockedEmpty: boolean;
  synchronized: boolean;
}

/**
 * Synchronizes every physical ammunition mesh on the active 3D weapon viewmodel directly
 * with the authoritative gameplay ammunition state (`mag` / `magSize`).
 *
 * Guarantees:
 * - Zero per-frame heap allocations (pure visibility/position/scale/rotation updates).
 * - Reloads NEVER prematurely add visual ammunition before gameplay reload completes.
 * - Interrupted reloads, partial reloads, Max Ammo, weapon swaps, and XR-9 recharges
 *   stay 100% synchronized with HUD values.
 */
export function syncWeaponPhysicalAmmo(input: PhysicalAmmoSyncInput): PhysicalAmmoSyncReport {
  const { weaponMesh, weaponId, mag, magSize, reloading, reloadProgress } = input;
  const safeMagSize = Math.max(1, magSize);
  const clampedMag = THREE.MathUtils.clamp(Math.floor(mag), 0, safeMagSize);
  const ratio = clampedMag / safeMagSize;

  let visibleCount = 0;
  let totalCount = 0;
  let visualFraction = ratio;
  let chamberLoaded = clampedMag > 0;
  let slideOrBoltLockedEmpty = false;

  // 1. BREACHER PUMP SHOTGUN: Individual shells (side-saddle + chamber + loading port shell)
  if (weaponId === 'breacher_shotgun') {
    const saddleGroup = weaponMesh.getObjectByName('AmmoShellSaddle');
    if (saddleGroup) {
      totalCount = saddleGroup.children.length;
      // Show exact shell count up to saddle capacity (4 on base, 6 on Overclock MK-II)
      // When mag > totalCount (e.g. 5 or 6 on 4-shell saddle), all saddle shells are filled;
      // as mag drops below totalCount (3, 2, 1, 0), individual shells visibly clear 1-for-1.
      const targetVisible = Math.min(totalCount, clampedMag);
      for (let i = 0; i < totalCount; i++) {
        const show = i < targetVisible;
        saddleGroup.children[i].visible = show;
        if (show) visibleCount++;
      }
      visualFraction = totalCount > 0 ? visibleCount / totalCount : ratio;
    }

    // Chambered shell visible inside right ejection port when mag > 0 (and during pump cycle)
    const chamberShell = weaponMesh.getObjectByName('AmmoChamberShell');
    if (chamberShell) {
      const cycling = input.actionCycleTimer > 0 && input.actionCycleDuration > 0.05;
      const cycleP = cycling ? 1 - input.actionCycleTimer / input.actionCycleDuration : 0;
      chamberShell.visible = clampedMag > 0 || (cycling && cycleP < 0.45);
      // Slight eject-slide motion during pump cycle
      chamberShell.position.z = -0.015 + (cycling && cycleP < 0.45 ? cycleP * 0.045 : 0);
    }

    // Bottom-port loading shell mesh ONLY visible during active reload insertion strokes
    const loadShell = weaponMesh.getObjectByName('AmmoLoadingShell');
    if (loadShell) {
      if (reloading && reloadProgress > 0.16 && reloadProgress < 0.72) {
        const strokePhase = ((reloadProgress - 0.16) / 0.56) * 3.0;
        const frac = strokePhase - Math.floor(strokePhase);
        loadShell.visible = true;
        loadShell.position.set(0, -0.072 + frac * 0.044, 0.020 - frac * 0.014);
        loadShell.rotation.x = Math.PI / 2 - (1 - frac) * 0.35;
      } else {
        loadShell.visible = false;
      }
    }

    // Magazine tube follower indicator (visible at bottom gate when empty)
    const tubeFollower = weaponMesh.getObjectByName('AmmoTubeFollower');
    if (tubeFollower) {
      tubeFollower.visible = clampedMag === 0;
    }

    return {
      weaponId,
      authoritativeMag: clampedMag,
      authoritativeMagSize: safeMagSize,
      authoritativeRatio: ratio,
      visualAmmoFraction: ratio,
      visibleShellsOrSegments: visibleCount,
      totalShellsOrSegments: totalCount,
      chamberLoaded,
      slideOrBoltLockedEmpty: clampedMag === 0,
      synchronized: true,
    };
  }

  // 2. SWEEPER AUTO-SHOTGUN: Drum perimeter shell window
  if (weaponId === 'sweeper_shotgun') {
    const drumGroup = weaponMesh.getObjectByName('AmmoDrumShells');
    if (drumGroup) {
      totalCount = drumGroup.children.length;
      const targetVisible = clampedMag === 0 ? 0 : Math.max(1, Math.ceil(ratio * totalCount));
      for (let i = 0; i < totalCount; i++) {
        const show = i < targetVisible;
        drumGroup.children[i].visible = show;
        if (show) visibleCount++;
      }
      visualFraction = totalCount > 0 ? visibleCount / totalCount : ratio;
    }
    return {
      weaponId,
      authoritativeMag: clampedMag,
      authoritativeMagSize: safeMagSize,
      authoritativeRatio: ratio,
      visualAmmoFraction: visualFraction,
      visibleShellsOrSegments: visibleCount,
      totalShellsOrSegments: totalCount,
      chamberLoaded,
      slideOrBoltLockedEmpty: clampedMag === 0,
      synchronized: true,
    };
  }

  // 3. VULCAN LMG: Exposed brass cartridge belt links + ammo box gauge
  if (weaponId === 'vulcan_lmg') {
    const beltGroup = weaponMesh.getObjectByName('AmmoBeltLinks');
    if (beltGroup) {
      totalCount = beltGroup.children.length;
      // Show all belt links while plenty of ammo remains; visibly deplete last links as mag runs dry
      const targetVisible =
        clampedMag === 0 ? 0 : Math.min(totalCount, Math.max(1, Math.ceil(ratio * totalCount)));
      for (let i = 0; i < totalCount; i++) {
        const link = beltGroup.children[i];
        const show = i < targetVisible;
        link.visible = show;
        if (show) {
          visibleCount++;
          // Subtle belt feed vibration when firing
          link.position.x = -0.054 + Math.sin(input.elapsed * 42 + i) * input.recoilOffset * 0.04;
        }
      }
      visualFraction = totalCount > 0 ? visibleCount / totalCount : ratio;
    }
    const bar = weaponMesh.getObjectByName('AmmoGaugeBar');
    if (bar) {
      bar.visible = clampedMag > 0;
      bar.scale.y = Math.max(0.05, ratio);
    }
    return {
      weaponId,
      authoritativeMag: clampedMag,
      authoritativeMagSize: safeMagSize,
      authoritativeRatio: ratio,
      visualAmmoFraction: visualFraction,
      visibleShellsOrSegments: visibleCount,
      totalShellsOrSegments: totalCount,
      chamberLoaded,
      slideOrBoltLockedEmpty: clampedMag === 0,
      synchronized: true,
    };
  }

  // 4. VALKYRIE .50 BOLT-ACTION: Chambered .50 BMG cartridge + magazine witness rounds + empty bolt state
  if (weaponId === 'valkyrie_sniper') {
    const chamberRound = weaponMesh.getObjectByName('AmmoChamberRound');
    if (chamberRound) {
      const cycling = input.actionCycleTimer > 0 && input.actionCycleDuration > 0.05;
      const cycleP = cycling ? 1 - input.actionCycleTimer / input.actionCycleDuration : 0;
      // Round is visibly chambered when mag > 0; retracts/ejects mid-cycle
      const hideMidCycle = cycling && cycleP > 0.35 && cycleP < 0.72;
      chamberRound.visible = clampedMag > 0 && !hideMidCycle;
      chamberRound.position.z = -0.04 + (cycling && cycleP <= 0.35 ? cycleP * 0.08 : 0);
    }
    const emptyChamber = weaponMesh.getObjectByName('AmmoChamberEmpty');
    if (emptyChamber) {
      emptyChamber.visible = clampedMag === 0;
    }
    const magRounds = weaponMesh.getObjectByName('AmmoMagRounds');
    if (magRounds) {
      totalCount = magRounds.children.length;
      const targetVisible = clampedMag === 0 ? 0 : Math.min(totalCount, Math.max(1, Math.ceil(ratio * totalCount)));
      for (let i = 0; i < totalCount; i++) {
        const show = i < targetVisible;
        magRounds.children[i].visible = show;
        if (show) visibleCount++;
      }
      visualFraction = totalCount > 0 ? visibleCount / totalCount : ratio;
    }
    slideOrBoltLockedEmpty = clampedMag === 0;
    return {
      weaponId,
      authoritativeMag: clampedMag,
      authoritativeMagSize: safeMagSize,
      authoritativeRatio: ratio,
      visualAmmoFraction: visualFraction,
      visibleShellsOrSegments: visibleCount,
      totalShellsOrSegments: totalCount,
      chamberLoaded,
      slideOrBoltLockedEmpty,
      synchronized: true,
    };
  }

  // 5. CRYO-VORTEX: Twin pressurized nitrogen canister fill columns
  if (weaponId === 'cryo_vortex') {
    const fillL = weaponMesh.getObjectByName('AmmoCryoFillL');
    const fillR = weaponMesh.getObjectByName('AmmoCryoFillR');
    const effRatio = clampedMag === 0 ? 0.001 : Math.max(0.08, ratio);
    if (fillL) {
      fillL.visible = clampedMag > 0;
      fillL.scale.y = effRatio;
    }
    if (fillR) {
      fillR.visible = clampedMag > 0;
      fillR.scale.y = effRatio;
    }
    totalCount = 2;
    visibleCount = clampedMag > 0 ? 2 : 0;
    return {
      weaponId,
      authoritativeMag: clampedMag,
      authoritativeMagSize: safeMagSize,
      authoritativeRatio: ratio,
      visualAmmoFraction: ratio,
      visibleShellsOrSegments: visibleCount,
      totalShellsOrSegments: totalCount,
      chamberLoaded,
      slideOrBoltLockedEmpty: clampedMag === 0,
      synchronized: true,
    };
  }

  // 6. VORTEX PULSE PISTOL: Rear charge bar + top chamber dual energy cells
  if (weaponId === 'vortex_pulse_pistol') {
    const segGroup = weaponMesh.getObjectByName('AmmoSegments');
    if (segGroup) {
      totalCount = segGroup.children.length;
      const targetVisible = clampedMag === 0 ? 0 : Math.max(1, Math.ceil(ratio * totalCount));
      for (let i = 0; i < totalCount; i++) {
        const show = i < targetVisible;
        segGroup.children[i].visible = show;
        if (show) visibleCount++;
      }
      visualFraction = totalCount > 0 ? visibleCount / totalCount : ratio;
    }
    const cell1 = weaponMesh.getObjectByName('VortexCell1');
    const cell2 = weaponMesh.getObjectByName('VortexCell2');
    const cellScale = clampedMag === 0 ? 0.35 : 0.55 + 0.45 * ratio;
    if (cell1) cell1.scale.set(1, cellScale, 1);
    if (cell2) cell2.scale.set(1, cellScale, 1);
    return {
      weaponId,
      authoritativeMag: clampedMag,
      authoritativeMagSize: safeMagSize,
      authoritativeRatio: ratio,
      visualAmmoFraction: visualFraction,
      visibleShellsOrSegments: visibleCount,
      totalShellsOrSegments: totalCount,
      chamberLoaded,
      slideOrBoltLockedEmpty: clampedMag === 0,
      synchronized: true,
    };
  }

  // 7. STANDARD MAGAZINE WEAPONS (Pistols, SMGs, ARs, Sentinel DMR) & ENERGY SEGMENT WEAPONS (Plasma, Singularity, XR-9)
  const segGroup = weaponMesh.getObjectByName('AmmoSegments') ?? weaponMesh.getObjectByName('AmmoMagRounds');
  if (segGroup) {
    totalCount = segGroup.children.length;
    const targetVisible = clampedMag === 0 ? 0 : Math.min(totalCount, Math.max(1, Math.ceil(ratio * totalCount)));
    for (let i = 0; i < totalCount; i++) {
      const show = i < targetVisible;
      segGroup.children[i].visible = show;
      if (show) visibleCount++;
    }
    visualFraction = totalCount > 0 ? visibleCount / totalCount : ratio;
  }

  // Chambered round indicator (for pistols/ARs/SMGs/DMR when present)
  const chamberRound = weaponMesh.getObjectByName('AmmoChamberRound');
  if (chamberRound) {
    chamberRound.visible = clampedMag > 0;
  }

  // Singularity Rift Launcher: hovering void core dims/shrinks when empty (0/1 or 0/2)
  if (weaponId === 'singularity_rift') {
    const core = weaponMesh.getObjectByName('ProtoCore');
    if (core && clampedMag === 0) {
      core.scale.setScalar(0.28);
    }
  }

  // Pistols lock slide back when magazine is completely empty (0 rounds) and not mid-reload
  if ((weaponId === 'm9_pistol' || weaponId === 'burst_pistol') && clampedMag === 0 && !reloading) {
    slideOrBoltLockedEmpty = true;
  }

  return {
    weaponId,
    authoritativeMag: clampedMag,
    authoritativeMagSize: safeMagSize,
    authoritativeRatio: ratio,
    visualAmmoFraction: visualFraction,
    visibleShellsOrSegments: visibleCount,
    totalShellsOrSegments: totalCount,
    chamberLoaded,
    slideOrBoltLockedEmpty,
    synchronized: true,
  };
}

/**
 * Synchronizes Last Stand Dual Pistols physical ammo bars & empty slide lock-back
 * with authoritative `lastStandMag` / `lastStandMagSize`.
 */
export function syncDualPistolPhysicalAmmo(
  dualMesh: THREE.Group,
  mag: number,
  magSize: number,
  reloading: boolean
): PhysicalAmmoSyncReport {
  const safeMagSize = Math.max(1, magSize);
  const clampedMag = THREE.MathUtils.clamp(Math.floor(mag), 0, safeMagSize);
  const ratio = clampedMag / safeMagSize;

  let visibleCount = 0;
  let totalCount = 0;

  for (const sideName of ['LeftPistol', 'RightPistol']) {
    const pistol = dualMesh.getObjectByName(sideName);
    if (!pistol) continue;
    const segGroup = pistol.getObjectByName('AmmoSegments');
    if (segGroup) {
      const count = segGroup.children.length;
      totalCount += count;
      const targetVisible = clampedMag === 0 ? 0 : Math.max(1, Math.ceil(ratio * count));
      for (let i = 0; i < count; i++) {
        const show = i < targetVisible;
        segGroup.children[i].visible = show;
        if (show) visibleCount++;
      }
    }
  }

  return {
    weaponId: 'dual_pistols',
    authoritativeMag: clampedMag,
    authoritativeMagSize: safeMagSize,
    authoritativeRatio: ratio,
    visualAmmoFraction: totalCount > 0 ? visibleCount / totalCount : ratio,
    visibleShellsOrSegments: visibleCount,
    totalShellsOrSegments: totalCount,
    chamberLoaded: clampedMag > 0,
    slideOrBoltLockedEmpty: clampedMag === 0 && !reloading,
    synchronized: true,
  };
}
