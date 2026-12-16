import * as THREE from 'three';
import {
  GraphicsPresetId,
  MeleeWeaponDef,
  MeleeWeaponId,
  OverclockEffect,
  WeaponDef,
  WeaponFireMode,
  WeaponId,
  WeaponInstance,
  WeaponOpticConfig,
  WeaponReticleStyle,
} from './types';
import { PROTOTYPE_REGISTRY, getPrototypeConfig, isPrototypeWeapon } from './prototypes';
import { buildOverhauledDualPistolMesh, buildOverhauledWeaponMesh } from './weaponModels';
import {
  XR9_BOREALIS_MAG_SIZE,
  XR9_BOREALIS_RESERVE_MAX,
  XR9_DISPLAY_NAME,
  XR9_HELIOS_MAG_SIZE,
  XR9_HELIOS_RESERVE_MAX,
  XR9_MAG_SIZE,
  XR9_RESERVE_MAX,
  XR9_SINGULARITY_MAG_SIZE,
  XR9_SINGULARITY_RESERVE_MAX,
  XR9_VOLTAIC_MAG_SIZE,
  XR9_VOLTAIC_RESERVE_MAX,
} from './xr9Resonance';

/**
 * Centralized Weapon Balancing Configuration for PROJECT AFTERMATH.
 *
 * Tuned to classic round-based survival progression:
 * - Round 1: 150 HP | Round 5: 550 HP | Round 10: 1045 HP | Round 15: 1683 HP | Round 20: 2710 HP
 * Each weapon class has a distinct identity, headshot multiplier, range falloff curve,
 * penetration profile, handling speed, and bespoke Overclock Station MK-II transformation.
 */
export const WEAPON_DEFS: Record<WeaponId, WeaponDef> = {
  // =========================================================================
  // PISTOLS — Agile early-round sidearms; huge Overclock transformations
  // =========================================================================
  m9_pistol: {
    id: 'm9_pistol',
    name: 'M9 Service Pistol',
    overclockedName: 'M9-X HYPERION',
    category: 'pistol',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 30, // 5 body / 2 head on R1 (classic point-building sidearm)
    headshotMult: 2.5,
    rpm: 400,
    magSize: 8,
    reserveMax: 80,
    reloadTime: 1.30,
    pellets: 1,
    effectiveRange: 12,
    maxFalloffRange: 28,
    minDamageMult: 0.55,
    spreadHip: 0.015,
    spreadAds: 0.0035,
    recoilKick: 0.028,
    adsFov: 64,
    moveSpeedMult: 1.04,
    maxPenetration: 2,
    penetrationFalloff: 0.55,
    rarityWeight: 6,
    tracerColor: 0xffd27d,
    overclockedTracerColor: 0xff6a2b,
    overclock: {
      name: 'M9-X HYPERION',
      description: 'MICRO-EXPLOSIVE ORDNANCE ROUNDS',
      damage: 480,
      headshotMult: 1.5,
      rpm: 300,
      magSize: 12,
      reserveMax: 120,
      reloadTime: 1.45,
      effectiveRange: 24,
      maxFalloffRange: 45,
      minDamageMult: 0.85,
      maxPenetration: 3,
      penetrationFalloff: 0.68,
      fireMode: 'semi',
      tracerColor: 0xff6a2b,
      specialEffect: 'explosive_rounds',
    },
  },
  burst_pistol: {
    id: 'burst_pistol',
    name: 'Kestrel-3 Burst Pistol',
    overclockedName: 'KESTREL-9 NOVA',
    category: 'pistol',
    fireMode: 'burst',
    automatic: false,
    burstCount: 3,
    burstDelay: 0.058,
    damage: 42, // 126 per 3-rd body burst / 353 per 3-rd head burst
    headshotMult: 2.8,
    rpm: 440,
    magSize: 18,
    reserveMax: 162,
    reloadTime: 1.45,
    pellets: 1,
    effectiveRange: 14,
    maxFalloffRange: 30,
    minDamageMult: 0.58,
    spreadHip: 0.018,
    spreadAds: 0.004,
    recoilKick: 0.022,
    adsFov: 63,
    moveSpeedMult: 1.03,
    maxPenetration: 2,
    penetrationFalloff: 0.60,
    rarityWeight: 14,
    tracerColor: 0xffe08a,
    overclockedTracerColor: 0x38e8ff,
    overclock: {
      name: 'KESTREL-9 NOVA',
      description: 'FULL-AUTO THERMAL SIDEARM',
      damage: 112,
      headshotMult: 3.2,
      rpm: 740,
      magSize: 36,
      reserveMax: 360,
      reloadTime: 1.25,
      effectiveRange: 19,
      maxFalloffRange: 36,
      minDamageMult: 0.66,
      maxPenetration: 3,
      penetrationFalloff: 0.74,
      fireMode: 'auto',
      burstCount: 1,
      tracerColor: 0x38e8ff,
      specialEffect: 'incendiary',
    },
  },

  // =========================================================================
  // SHOTGUNS — Devastating close-range multi-pellet buckshot with range falloff
  // =========================================================================
  breacher_shotgun: {
    id: 'breacher_shotgun',
    name: 'Breacher Pump Shotgun',
    overclockedName: 'BREACHER MK-II',
    category: 'shotgun',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 72, // x8 pellets = 576 body / 1,382 full headshot up close!
    headshotMult: 2.4,
    rpm: 78,
    magSize: 6,
    reserveMax: 48,
    reloadTime: 2.25,
    pellets: 8,
    effectiveRange: 6.5,
    maxFalloffRange: 19.0,
    minDamageMult: 0.25,
    spreadHip: 0.064,
    spreadAds: 0.036,
    recoilKick: 0.095,
    adsFov: 62,
    moveSpeedMult: 0.98,
    maxPenetration: 2,
    penetrationFalloff: 0.65,
    rarityWeight: 18,
    tracerColor: 0xffb866,
    overclockedTracerColor: 0x38e8ff,
    overclock: {
      name: 'BREACHER MK-II',
      description: '10-PELLET FLECHETTE BREACHER',
      damage: 145, // x10 pellets = 1,450 body / 3,915 full headshot!
      headshotMult: 2.7,
      rpm: 112,
      magSize: 12,
      reserveMax: 96,
      reloadTime: 1.65,
      pellets: 10,
      effectiveRange: 9.5,
      maxFalloffRange: 25.0,
      minDamageMult: 0.35,
      spreadMult: 0.82,
      maxPenetration: 3,
      penetrationFalloff: 0.75,
      tracerColor: 0x38e8ff,
      specialEffect: 'flechette_pierce',
    },
  },
  sweeper_shotgun: {
    id: 'sweeper_shotgun',
    name: 'Sweeper Auto-Shotgun',
    overclockedName: 'SWEEPER STORM-12',
    category: 'shotgun',
    fireMode: 'auto',
    automatic: true,
    burstCount: 1,
    burstDelay: 0,
    damage: 55, // x6 pellets = 330 body / 726 full headshot at 215 RPM!
    headshotMult: 2.2,
    rpm: 215,
    magSize: 12,
    reserveMax: 72,
    reloadTime: 2.65,
    pellets: 6,
    effectiveRange: 5.5,
    maxFalloffRange: 16.5,
    minDamageMult: 0.22,
    spreadHip: 0.082,
    spreadAds: 0.050,
    recoilKick: 0.068,
    adsFov: 62,
    moveSpeedMult: 0.96,
    maxPenetration: 2,
    penetrationFalloff: 0.60,
    rarityWeight: 16,
    tracerColor: 0xffa855,
    overclockedTracerColor: 0x38e8ff,
    overclock: {
      name: 'SWEEPER STORM-12',
      description: 'RAPID-FIRE 8-PELLET FLECHETTE DRUM',
      damage: 110, // x8 pellets = 880 body / 2,200 full headshot at 285 RPM!
      headshotMult: 2.5,
      rpm: 285,
      magSize: 20,
      reserveMax: 140,
      reloadTime: 2.0,
      pellets: 8,
      effectiveRange: 8.0,
      maxFalloffRange: 22.0,
      minDamageMult: 0.32,
      spreadMult: 0.84,
      maxPenetration: 3,
      penetrationFalloff: 0.72,
      tracerColor: 0x38e8ff,
      specialEffect: 'flechette_pierce',
    },
  },

  // =========================================================================
  // SUBMACHINE GUNS — High fire rate, agile handling, close-mid shredder
  // =========================================================================
  tactical_smg: {
    id: 'tactical_smg',
    name: 'Tactical SMG',
    overclockedName: 'VIPER-9 OVERCLOCK',
    category: 'smg',
    fireMode: 'auto',
    automatic: true,
    burstCount: 1,
    burstDelay: 0,
    damage: 46, // 120 HS at 820 RPM
    headshotMult: 2.6,
    rpm: 820,
    magSize: 32,
    reserveMax: 288,
    reloadTime: 1.55,
    pellets: 1,
    effectiveRange: 14,
    maxFalloffRange: 30,
    minDamageMult: 0.50,
    spreadHip: 0.024,
    spreadAds: 0.008,
    recoilKick: 0.019,
    adsFov: 60,
    moveSpeedMult: 1.03,
    maxPenetration: 3,
    penetrationFalloff: 0.68,
    rarityWeight: 20,
    tracerColor: 0xffd888,
    overclockedTracerColor: 0x38e8ff,
    overclock: {
      name: 'VIPER-9 OVERCLOCK',
      description: 'HYPER-ROF THERMAL SUBMACHINE GUN',
      damage: 108, // 324 HS at 960 RPM
      headshotMult: 3.0,
      rpm: 960,
      magSize: 56,
      reserveMax: 560,
      reloadTime: 1.25,
      effectiveRange: 18,
      maxFalloffRange: 36,
      minDamageMult: 0.60,
      maxPenetration: 4,
      penetrationFalloff: 0.78,
      tracerColor: 0x38e8ff,
      specialEffect: 'incendiary',
    },
  },

  // =========================================================================
  // ASSAULT RIFLES — Reliable medium-range workhorses with strong headshots
  // =========================================================================
  vanguard_ar15: {
    id: 'vanguard_ar15',
    name: 'Vanguard AR-15',
    overclockedName: 'VANGUARD APEX',
    category: 'ar',
    fireMode: 'auto',
    automatic: true,
    burstCount: 1,
    burstDelay: 0,
    damage: 72, // 202 HS at 650 RPM
    headshotMult: 2.8,
    rpm: 650,
    magSize: 30,
    reserveMax: 270,
    reloadTime: 1.85,
    pellets: 1,
    effectiveRange: 22,
    maxFalloffRange: 44,
    minDamageMult: 0.68,
    spreadHip: 0.020,
    spreadAds: 0.004,
    recoilKick: 0.024,
    adsFov: 56,
    moveSpeedMult: 0.97,
    maxPenetration: 3,
    penetrationFalloff: 0.78,
    rarityWeight: 20,
    tracerColor: 0xffe099,
    overclockedTracerColor: 0x38e8ff,
    overclock: {
      name: 'VANGUARD APEX',
      description: 'THERMAL-TIPPED ASSAULT CARBINE',
      damage: 175, // 578 HS at 760 RPM
      headshotMult: 3.3,
      rpm: 760,
      magSize: 48,
      reserveMax: 480,
      reloadTime: 1.45,
      effectiveRange: 28,
      maxFalloffRange: 50,
      minDamageMult: 0.76,
      maxPenetration: 5,
      penetrationFalloff: 0.84,
      tracerColor: 0x38e8ff,
      specialEffect: 'incendiary',
    },
  },
  phantom_carbine: {
    id: 'phantom_carbine',
    name: 'Phantom Carbine',
    overclockedName: 'PHANTOM SPECTRE',
    category: 'ar',
    fireMode: 'auto',
    automatic: true,
    burstCount: 1,
    burstDelay: 0,
    damage: 95, // 285 HS at 540 RPM (heavier caliber, slower RoF, higher precision)
    headshotMult: 3.0,
    rpm: 540,
    magSize: 28,
    reserveMax: 252,
    reloadTime: 2.05,
    pellets: 1,
    effectiveRange: 26,
    maxFalloffRange: 48,
    minDamageMult: 0.74,
    spreadHip: 0.022,
    spreadAds: 0.003,
    recoilKick: 0.032,
    adsFov: 54,
    moveSpeedMult: 0.95,
    maxPenetration: 4,
    penetrationFalloff: 0.82,
    rarityWeight: 16,
    tracerColor: 0xffe6a8,
    overclockedTracerColor: 0x38e8ff,
    overclock: {
      name: 'PHANTOM SPECTRE',
      description: 'HEAVY ARMOR-PIERCING CARBINE',
      damage: 230, // 828 HS at 640 RPM
      headshotMult: 3.6,
      rpm: 640,
      magSize: 42,
      reserveMax: 420,
      reloadTime: 1.60,
      effectiveRange: 34,
      maxFalloffRange: 55,
      minDamageMult: 0.82,
      maxPenetration: 6,
      penetrationFalloff: 0.88,
      tracerColor: 0x38e8ff,
      specialEffect: 'high_caliber_stagger',
    },
  },

  // =========================================================================
  // SNIPER RIFLES — Extreme precision, massive headshots, deep penetration
  // =========================================================================
  sentinel_marksman: {
    id: 'sentinel_marksman',
    name: 'Sentinel Marksman',
    overclockedName: 'SENTINEL RAIL-X',
    category: 'sniper',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 240, // 960 HS (1-shot HS through R9)
    headshotMult: 4.0,
    rpm: 165,
    magSize: 8,
    reserveMax: 64,
    reloadTime: 2.40,
    pellets: 1,
    effectiveRange: 38,
    maxFalloffRange: 60,
    minDamageMult: 0.88,
    spreadHip: 0.032,
    spreadAds: 0.0008,
    recoilKick: 0.072,
    adsFov: 38,
    moveSpeedMult: 0.92,
    maxPenetration: 5,
    penetrationFalloff: 0.86,
    rarityWeight: 14,
    tracerColor: 0xfff0bb,
    overclockedTracerColor: 0x38e8ff,
    overclock: {
      name: 'SENTINEL RAIL-X',
      description: 'HIGH-VELOCITY PIERCING RAIL DMR',
      damage: 560, // 2,800 HS (1-shot HS through R20)
      headshotMult: 5.0,
      rpm: 215,
      magSize: 14,
      reserveMax: 112,
      reloadTime: 1.85,
      effectiveRange: 50,
      maxFalloffRange: 70,
      minDamageMult: 0.94,
      maxPenetration: 8,
      penetrationFalloff: 0.92,
      tracerColor: 0x38e8ff,
      specialEffect: 'high_caliber_stagger',
    },
  },
  valkyrie_sniper: {
    id: 'valkyrie_sniper',
    name: 'Valkyrie .50 Bolt-Action',
    overclockedName: 'VALKYRIE RAIL-50',
    category: 'sniper',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 420, // 2,100 HS (1-shot HS through R17 unupgraded!)
    headshotMult: 5.0,
    rpm: 56,
    magSize: 5,
    reserveMax: 40,
    reloadTime: 2.95,
    pellets: 1,
    effectiveRange: 48,
    maxFalloffRange: 75,
    minDamageMult: 0.92,
    spreadHip: 0.044,
    spreadAds: 0.0004,
    recoilKick: 0.115,
    adsFov: 30,
    moveSpeedMult: 0.88,
    maxPenetration: 8,
    penetrationFalloff: 0.90,
    rarityWeight: 12,
    tracerColor: 0xfff5cc,
    overclockedTracerColor: 0x55f0ff,
    overclock: {
      name: 'VALKYRIE RAIL-50',
      description: 'ANTI-MATERIEL 12-TARGET RAILCANNON',
      damage: 980, // 6,370 HS (1-shot HS through R29!)
      headshotMult: 6.5,
      rpm: 78,
      magSize: 8,
      reserveMax: 72,
      reloadTime: 2.25,
      effectiveRange: 60,
      maxFalloffRange: 90,
      minDamageMult: 0.96,
      maxPenetration: 12,
      penetrationFalloff: 0.95,
      tracerColor: 0x55f0ff,
      specialEffect: 'high_caliber_stagger',
    },
  },

  // =========================================================================
  // LIGHT MACHINE GUNS — Huge mags & reserves, sustained horde suppression
  // =========================================================================
  vulcan_lmg: {
    id: 'vulcan_lmg',
    name: 'Vulcan LMG',
    overclockedName: 'VULCAN TEMPEST',
    category: 'lmg',
    fireMode: 'auto',
    automatic: true,
    burstCount: 1,
    burstDelay: 0,
    damage: 92, // 239 HS at 700 RPM with 100-rd drum
    headshotMult: 2.6,
    rpm: 700,
    magSize: 100,
    reserveMax: 400,
    reloadTime: 3.45,
    pellets: 1,
    effectiveRange: 25,
    maxFalloffRange: 48,
    minDamageMult: 0.72,
    spreadHip: 0.036,
    spreadAds: 0.009,
    recoilKick: 0.030,
    adsFov: 56,
    moveSpeedMult: 0.86,
    maxPenetration: 5,
    penetrationFalloff: 0.84,
    rarityWeight: 12,
    tracerColor: 0xffcf70,
    overclockedTracerColor: 0x38e8ff,
    overclock: {
      name: 'VULCAN TEMPEST',
      description: '150-ROUND HEAVY SUPPRESSION DRUM',
      damage: 215, // 667 HS at 820 RPM
      headshotMult: 3.1,
      rpm: 820,
      magSize: 150,
      reserveMax: 600,
      reloadTime: 2.75,
      effectiveRange: 32,
      maxFalloffRange: 55,
      minDamageMult: 0.80,
      maxPenetration: 7,
      penetrationFalloff: 0.90,
      tracerColor: 0x38e8ff,
      specialEffect: 'high_caliber_stagger',
    },
  },

  // =========================================================================
  // PROTOTYPE ENERGY — High-tier experimental rifle with arc-chain Overclock
  // =========================================================================
  plasma_carbine: {
    id: 'plasma_carbine',
    name: 'Prototype Plasma Carbine',
    overclockedName: 'ARC-PLASMA OMEGA',
    category: 'plasma',
    fireMode: 'auto',
    automatic: true,
    burstCount: 1,
    burstDelay: 0,
    damage: 185, // 518 HS
    headshotMult: 2.8,
    rpm: 480,
    magSize: 28,
    reserveMax: 196,
    reloadTime: 2.05,
    pellets: 1,
    effectiveRange: 28,
    maxFalloffRange: 52,
    minDamageMult: 0.82,
    spreadHip: 0.012,
    spreadAds: 0.002,
    recoilKick: 0.024,
    adsFov: 54,
    moveSpeedMult: 0.98,
    maxPenetration: 4,
    penetrationFalloff: 0.86,
    rarityWeight: 6,
    tracerColor: 0x38f2ff,
    overclockedTracerColor: 0xb85cff,
    overclock: {
      name: 'ARC-PLASMA OMEGA',
      description: 'CHAIN-ARC DISCHARGE PLASMA RIFLE',
      damage: 420, // 1,386 HS + 45% chain arc to 2 nearby targets!
      headshotMult: 3.3,
      rpm: 560,
      magSize: 44,
      reserveMax: 308,
      reloadTime: 1.65,
      effectiveRange: 36,
      maxFalloffRange: 60,
      minDamageMult: 0.88,
      maxPenetration: 6,
      penetrationFalloff: 0.90,
      tracerColor: 0xb85cff,
      specialEffect: 'arc_chain',
    },
  },

  // =========================================================================
  // EXPERIMENTAL PROTOTYPE: CRYO-VORTEX PROJECTOR
  // Fires freezing cryo orbs that chill zombies & trigger icy shatter AoE on kill
  // =========================================================================
  cryo_vortex: {
    id: 'cryo_vortex',
    name: 'Cryo-Vortex Projector',
    overclockedName: 'ABSOLUTE ZERO CORE',
    category: 'cryo',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 460, // High direct + frost AoE burst; chills targets & shatters on elimination
    headshotMult: 1.4,
    rpm: 115,
    magSize: 10,
    reserveMax: 70,
    reloadTime: 2.35,
    pellets: 1,
    effectiveRange: 26,
    maxFalloffRange: 48,
    minDamageMult: 0.85,
    spreadHip: 0.010,
    spreadAds: 0.002,
    recoilKick: 0.048,
    adsFov: 58,
    moveSpeedMult: 0.96,
    maxPenetration: 1,
    penetrationFalloff: 1.0,
    rarityWeight: 3.0, // Driven by PROTOTYPE_REGISTRY.cryo_vortex.ordnanceLockerWeight
    tracerColor: 0x6beeff,
    overclockedTracerColor: 0xb8fbff,
    overclock: {
      name: 'ABSOLUTE ZERO CORE',
      description: 'DEEP-FREEZE SHATTER NOVA PROJECTOR',
      damage: 1180,
      headshotMult: 1.6,
      rpm: 150,
      magSize: 18,
      reserveMax: 126,
      reloadTime: 1.80,
      effectiveRange: 34,
      maxFalloffRange: 58,
      minDamageMult: 0.92,
      maxPenetration: 1,
      penetrationFalloff: 1.0,
      tracerColor: 0xb8fbff,
      specialEffect: 'cryo_shatter_nova',
    },
  },

  // =========================================================================
  // EXPERIMENTAL PROTOTYPE: SINGULARITY RIFT LAUNCHER (QUEST-EXCLUSIVE)
  // Fires a brief gravity-well orb that pulls nearby zombies inward before imploding
  // =========================================================================
  singularity_rift: {
    id: 'singularity_rift',
    name: 'Singularity Rift Launcher',
    overclockedName: 'EVENT HORIZON MK-II',
    category: 'singularity',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 980, // Gravity-well tick + massive collapse implosion (scales deep into high rounds)
    headshotMult: 1.0,
    rpm: 52,
    magSize: 1,
    reserveMax: 9,
    reloadTime: 2.75,
    pellets: 1,
    effectiveRange: 30,
    maxFalloffRange: 55,
    minDamageMult: 1.0,
    spreadHip: 0.008,
    spreadAds: 0.001,
    recoilKick: 0.085,
    adsFov: 60,
    moveSpeedMult: 0.92,
    maxPenetration: 1,
    penetrationFalloff: 1.0,
    rarityWeight: 0, // Quest-exclusive (inOrdnanceLocker = false in PROTOTYPE_REGISTRY)
    tracerColor: 0xc05cff,
    overclockedTracerColor: 0xff5ce6,
    overclock: {
      name: 'EVENT HORIZON MK-II',
      description: 'DUAL-CHARGE COLLAPSING SINGULARITY CANNON',
      damage: 2450,
      headshotMult: 1.0,
      rpm: 68,
      magSize: 2,
      reserveMax: 16,
      reloadTime: 2.15,
      effectiveRange: 38,
      maxFalloffRange: 65,
      minDamageMult: 1.0,
      maxPenetration: 1,
      penetrationFalloff: 1.0,
      tracerColor: 0xff5ce6,
      specialEffect: 'event_horizon_collapse',
    },
  },

  // =========================================================================
  // EXPERIMENTAL PROTOTYPE: VORTEX PULSE PISTOL
  // Retro-futuristic explosive green energy pistol with direct + splash AoE
  // =========================================================================
  vortex_pulse_pistol: {
    id: 'vortex_pulse_pistol',
    name: 'Vortex Pulse Pistol',
    overclockedName: 'VORTEX PULSE OVERDRIVE',
    category: 'vortex_pulse',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 950, // High direct-hit energy damage (scales with rounds); splash configured separately
    headshotMult: 1.5,
    rpm: 165, // Semi-automatic, deliberate retro-energy cadence
    magSize: 20,
    reserveMax: 160,
    reloadTime: 3.0,
    pellets: 1,
    effectiveRange: 30,
    maxFalloffRange: 58,
    minDamageMult: 0.92,
    spreadHip: 0.012,
    spreadAds: 0.002,
    recoilKick: 0.056,
    adsFov: 60,
    moveSpeedMult: 1.02,
    maxPenetration: 1,
    penetrationFalloff: 1.0,
    rarityWeight: 2.8, // Driven by PROTOTYPE_REGISTRY.vortex_pulse_pistol.ordnanceLockerWeight
    tracerColor: 0x39ff7a,
    overclockedTracerColor: 0x00ffaa,
    overclock: {
      name: 'VORTEX PULSE OVERDRIVE',
      description: 'OVERDRIVEN PULSE CORE + LINGERING SHOCKWAVE & CHAIN PULSE',
      damage: 1850,
      headshotMult: 1.65,
      rpm: 200,
      magSize: 40,
      reserveMax: 200,
      reloadTime: 2.6,
      effectiveRange: 38,
      maxFalloffRange: 68,
      minDamageMult: 0.96,
      maxPenetration: 1,
      penetrationFalloff: 1.0,
      tracerColor: 0x00ffaa,
      specialEffect: 'vortex_overdrive_pulse',
    },
  },

  // =========================================================================
  // PROJECT CHIMERA-0 PROTOTYPE: XR-9 RESONANCE EMITTER (BASE PROTOTYPE)
  // Heavy Cold-War electromagnetic carbine firing kinetic-resonance bolts.
  // Dedicated Resonance Cells ammo; base prototype only (Phase 6.7.2).
  // =========================================================================
  xr9_resonance: {
    id: 'xr9_resonance',
    name: XR9_DISPLAY_NAME,
    overclockedName: XR9_DISPLAY_NAME,
    category: 'resonance',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 340, // High-impact kinetic-resonance bolt; briefly staggers Standard Zombies + chains to 1 target at 55% dmg
    headshotMult: 2.2,
    rpm: 185, // Heavy, deliberate Cold-War experimental carbine cadence
    magSize: XR9_MAG_SIZE,
    reserveMax: XR9_RESERVE_MAX,
    reloadTime: 2.25,
    pellets: 1,
    effectiveRange: 28,
    maxFalloffRange: 54,
    minDamageMult: 0.80,
    spreadHip: 0.011,
    spreadAds: 0.0018,
    recoilKick: 0.044,
    adsFov: 58,
    moveSpeedMult: 0.94,
    maxPenetration: 1,
    penetrationFalloff: 1.0,
    rarityWeight: 0, // Sub-Level Zero Workbench prototype only (not in Ordnance Locker)
    tracerColor: 0x58d8e8,
    overclockedTracerColor: 0x58d8e8,
    overclock: {
      name: XR9_DISPLAY_NAME,
      description: 'BASE CHIMERA-0 ELECTROMAGNETIC PROTOTYPE',
      damage: 340,
      headshotMult: 2.2,
      rpm: 185,
      magSize: XR9_MAG_SIZE,
      reserveMax: XR9_RESERVE_MAX,
      reloadTime: 2.25,
      effectiveRange: 28,
      maxFalloffRange: 54,
      minDamageMult: 0.80,
      maxPenetration: 1,
      penetrationFalloff: 1.0,
      tracerColor: 0x58d8e8,
      specialEffect: 'none',
    },
  },
  // =========================================================================
  // PHASE 6.7.3 — XR-9 FOUR-PATH UPGRADE VARIANTS
  // =========================================================================
  xr9_borealis: {
    id: 'xr9_borealis',
    name: 'XR-9 Borealis',
    overclockedName: 'XR-9 Borealis',
    category: 'resonance',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 245, // 5 concentrated cryogenic shards in a controlled cone; chills/freezes & triggers restrained shatter
    headshotMult: 1.85,
    rpm: 155,
    magSize: XR9_BOREALIS_MAG_SIZE,
    reserveMax: XR9_BOREALIS_RESERVE_MAX,
    reloadTime: 2.35,
    pellets: 5,
    effectiveRange: 18,
    maxFalloffRange: 34,
    minDamageMult: 0.65,
    spreadHip: 0.016,
    spreadAds: 0.005,
    recoilKick: 0.048,
    adsFov: 58,
    moveSpeedMult: 0.94,
    maxPenetration: 1,
    penetrationFalloff: 1.0,
    rarityWeight: 0,
    tracerColor: 0x6ce8ff,
    overclockedTracerColor: 0x6ce8ff,
    overclock: {
      name: 'XR-9 Borealis',
      description: 'CRYO-STATIC CONVERTER — CROWD CONTROL',
      damage: 245,
      headshotMult: 1.85,
      rpm: 155,
      magSize: XR9_BOREALIS_MAG_SIZE,
      reserveMax: XR9_BOREALIS_RESERVE_MAX,
      reloadTime: 2.35,
      effectiveRange: 18,
      maxFalloffRange: 34,
      minDamageMult: 0.65,
      maxPenetration: 1,
      penetrationFalloff: 1.0,
      tracerColor: 0x6ce8ff,
      specialEffect: 'none',
    },
  },
  xr9_voltaic: {
    id: 'xr9_voltaic',
    name: 'XR-9 Voltaic',
    overclockedName: 'XR-9 Voltaic',
    category: 'resonance',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 380, // High-voltage electrical resonance bolt; anti-armor + chains 5-6 eligible targets + brief stun
    headshotMult: 2.1,
    rpm: 170,
    magSize: XR9_VOLTAIC_MAG_SIZE,
    reserveMax: XR9_VOLTAIC_RESERVE_MAX,
    reloadTime: 2.30,
    pellets: 1,
    effectiveRange: 30,
    maxFalloffRange: 56,
    minDamageMult: 0.82,
    spreadHip: 0.010,
    spreadAds: 0.0016,
    recoilKick: 0.046,
    adsFov: 58,
    moveSpeedMult: 0.94,
    maxPenetration: 1,
    penetrationFalloff: 1.0,
    rarityWeight: 0,
    tracerColor: 0x4ca8ff,
    overclockedTracerColor: 0x4ca8ff,
    overclock: {
      name: 'XR-9 Voltaic',
      description: 'ARC-TESLA RESONATOR — ANTI-ARMOR & CHAIN',
      damage: 380,
      headshotMult: 2.1,
      rpm: 170,
      magSize: XR9_VOLTAIC_MAG_SIZE,
      reserveMax: XR9_VOLTAIC_RESERVE_MAX,
      reloadTime: 2.30,
      effectiveRange: 30,
      maxFalloffRange: 56,
      minDamageMult: 0.82,
      maxPenetration: 1,
      penetrationFalloff: 1.0,
      tracerColor: 0x4ca8ff,
      specialEffect: 'none',
    },
  },
  xr9_helios: {
    id: 'xr9_helios',
    name: 'XR-9 Helios',
    overclockedName: 'XR-9 Helios',
    category: 'resonance',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 310, // Thermal-plasma projectile; impact produces ~4s localized thermal zone
    headshotMult: 1.65,
    rpm: 135,
    magSize: XR9_HELIOS_MAG_SIZE,
    reserveMax: XR9_HELIOS_RESERVE_MAX,
    reloadTime: 2.45,
    pellets: 1,
    effectiveRange: 26,
    maxFalloffRange: 50,
    minDamageMult: 0.80,
    spreadHip: 0.013,
    spreadAds: 0.0024,
    recoilKick: 0.054,
    adsFov: 58,
    moveSpeedMult: 0.93,
    maxPenetration: 1,
    penetrationFalloff: 1.0,
    rarityWeight: 0,
    tracerColor: 0xff7b29,
    overclockedTracerColor: 0xff7b29,
    overclock: {
      name: 'XR-9 Helios',
      description: 'THERMAL-PLASMA EMITTER — AREA DENIAL',
      damage: 310,
      headshotMult: 1.65,
      rpm: 135,
      magSize: XR9_HELIOS_MAG_SIZE,
      reserveMax: XR9_HELIOS_RESERVE_MAX,
      reloadTime: 2.45,
      effectiveRange: 26,
      maxFalloffRange: 50,
      minDamageMult: 0.80,
      maxPenetration: 1,
      penetrationFalloff: 1.0,
      tracerColor: 0xff7b29,
      specialEffect: 'none',
    },
  },
  xr9_singularity: {
    id: 'xr9_singularity',
    name: 'XR-9 Singularity',
    overclockedName: 'XR-9 Singularity',
    category: 'resonance',
    fireMode: 'semi',
    automatic: false,
    burstCount: 1,
    burstDelay: 0,
    damage: 220, // Gravity-shear pulse; pulls ~1.5s then releases 640-dmg high-penetration resonance shockwave
    headshotMult: 1.4,
    rpm: 95,
    magSize: XR9_SINGULARITY_MAG_SIZE,
    reserveMax: XR9_SINGULARITY_RESERVE_MAX,
    reloadTime: 2.60,
    pellets: 1,
    effectiveRange: 28,
    maxFalloffRange: 54,
    minDamageMult: 0.85,
    spreadHip: 0.012,
    spreadAds: 0.0020,
    recoilKick: 0.062,
    adsFov: 58,
    moveSpeedMult: 0.92,
    maxPenetration: 1,
    penetrationFalloff: 1.0,
    rarityWeight: 0,
    tracerColor: 0xa462ff,
    overclockedTracerColor: 0xa462ff,
    overclock: {
      name: 'XR-9 Singularity',
      description: 'GRAVITY-SHEAR PROJECTOR — HORDE COMPRESSION',
      damage: 220,
      headshotMult: 1.4,
      rpm: 95,
      magSize: XR9_SINGULARITY_MAG_SIZE,
      reserveMax: XR9_SINGULARITY_RESERVE_MAX,
      reloadTime: 2.60,
      effectiveRange: 28,
      maxFalloffRange: 54,
      minDamageMult: 0.85,
      maxPenetration: 1,
      penetrationFalloff: 1.0,
      tracerColor: 0xa462ff,
      specialEffect: 'none',
    },
  },
};

export const ALL_WEAPON_IDS: WeaponId[] = Object.keys(WEAPON_DEFS) as WeaponId[];

export interface WeaponHandlingProfile {
  adsSpeed: number;
  drawDuration: number;
  recoilRecoverZ: number;
  recoilRecoverPitch: number;
  recoilRecoverRoll: number;
  cameraKickPitch: number;
  cameraKickRoll: number;
  swayScale: number;
}

/**
 * Category-tuned weapon handling & feel profiles (Phase 6.3).
 * Keeps controls crisp and responsive while giving each weapon class distinct weight,
 * ADS transition cadence, recoil recovery, and subtle self-recovering camera kick.
 */
export function getWeaponHandlingProfile(id: WeaponId): WeaponHandlingProfile {
  const def = WEAPON_DEFS[id];
  switch (def.category) {
    case 'pistol':
      return {
        adsSpeed: 18.0,
        drawDuration: 0.16,
        recoilRecoverZ: 18.5,
        recoilRecoverPitch: 16.5,
        recoilRecoverRoll: 17.0,
        cameraKickPitch: 0.0085,
        cameraKickRoll: 0.0035,
        swayScale: 0.85,
      };
    case 'smg':
      return {
        adsSpeed: 16.5,
        drawDuration: 0.18,
        recoilRecoverZ: 19.0,
        recoilRecoverPitch: 16.0,
        recoilRecoverRoll: 16.5,
        cameraKickPitch: 0.0065,
        cameraKickRoll: 0.0045,
        swayScale: 0.90,
      };
    case 'shotgun':
      return {
        adsSpeed: 13.0,
        drawDuration: 0.23,
        recoilRecoverZ: 12.0,
        recoilRecoverPitch: 10.5,
        recoilRecoverRoll: 12.0,
        cameraKickPitch: id === 'breacher_shotgun' ? 0.026 : 0.019,
        cameraKickRoll: 0.0085,
        swayScale: 1.05,
      };
    case 'ar':
      return {
        adsSpeed: 14.0,
        drawDuration: 0.21,
        recoilRecoverZ: 16.0,
        recoilRecoverPitch: 14.0,
        recoilRecoverRoll: 15.0,
        cameraKickPitch: id === 'phantom_carbine' ? 0.0125 : 0.0095,
        cameraKickRoll: 0.0045,
        swayScale: 1.0,
      };
    case 'sniper':
      return {
        adsSpeed: id === 'valkyrie_sniper' ? 10.5 : 12.0,
        drawDuration: id === 'valkyrie_sniper' ? 0.27 : 0.24,
        recoilRecoverZ: 10.5,
        recoilRecoverPitch: 9.5,
        recoilRecoverRoll: 11.0,
        cameraKickPitch: id === 'valkyrie_sniper' ? 0.032 : 0.018,
        cameraKickRoll: 0.007,
        swayScale: 1.08,
      };
    case 'lmg':
      return {
        adsSpeed: 10.0,
        drawDuration: 0.28,
        recoilRecoverZ: 13.5,
        recoilRecoverPitch: 12.0,
        recoilRecoverRoll: 13.0,
        cameraKickPitch: 0.013,
        cameraKickRoll: 0.0065,
        swayScale: 1.15,
      };
    case 'vortex_pulse':
      return {
        adsSpeed: 16.5,
        drawDuration: 0.17,
        recoilRecoverZ: 16.0,
        recoilRecoverPitch: 14.5,
        recoilRecoverRoll: 15.0,
        cameraKickPitch: 0.015,
        cameraKickRoll: 0.005,
        swayScale: 0.90,
      };
    case 'plasma':
    case 'cryo':
    case 'singularity':
      return {
        adsSpeed: 13.5,
        drawDuration: 0.23,
        recoilRecoverZ: 14.5,
        recoilRecoverPitch: 13.0,
        recoilRecoverRoll: 14.0,
        cameraKickPitch: def.category === 'singularity' ? 0.024 : 0.012,
        cameraKickRoll: 0.005,
        swayScale: 1.02,
      };
    case 'resonance':
      // Heavy, deliberate Cold-War experimental carbine handling
      return {
        adsSpeed: 12.8,
        drawDuration: 0.25,
        recoilRecoverZ: 14.0,
        recoilRecoverPitch: 12.5,
        recoilRecoverRoll: 13.5,
        cameraKickPitch: 0.014,
        cameraKickRoll: 0.005,
        swayScale: 1.04,
      };
  }
}

export type WeaponRarityTier = 'standard' | 'heavy' | 'prototype';

export function getWeaponRarityTier(id: WeaponId): {
  tier: WeaponRarityTier;
  label: string;
  glowHex: number;
} {
  if (isPrototypeWeapon(id)) {
    const cfg = PROTOTYPE_REGISTRY[id];
    return {
      tier: 'prototype',
      label: 'EXPERIMENTAL PROTOTYPE',
      glowHex: cfg ? cfg.accentColor : 0xffd84d,
    };
  }
  const cat = WEAPON_DEFS[id].category;
  if (cat === 'sniper' || cat === 'lmg' || id === 'sweeper_shotgun' || id === 'phantom_carbine') {
    return {
      tier: 'heavy',
      label: cat === 'sniper' ? 'PRECISION RIFLE' : cat === 'lmg' ? 'HEAVY ORDNANCE' : 'TACTICAL HEAVY',
      glowHex: 0x38c8ff,
    };
  }
  return {
    tier: 'standard',
    label: cat === 'shotgun' ? 'CLOSE-QUARTERS' : cat === 'smg' ? 'SUBMACHINE GUN' : cat === 'ar' ? 'ASSAULT RIFLE' : 'SIDEARM',
    glowHex: 0xffaa33,
  };
}

/**
 * Computes distance-based damage multiplier along a weapon's range falloff curve.
 * Full 1.0x damage up to `effectiveRange`, linearly tapering down to `minDamageMult` at `maxFalloffRange`.
 */
export function computeRangeFalloff(
  distance: number,
  effectiveRange: number,
  maxFalloffRange: number,
  minDamageMult: number
): number {
  if (distance <= effectiveRange) return 1.0;
  if (distance >= maxFalloffRange || maxFalloffRange <= effectiveRange) {
    return minDamageMult;
  }
  const t = (distance - effectiveRange) / (maxFalloffRange - effectiveRange);
  return 1.0 - t * (1.0 - minDamageMult);
}

export function createWeaponInstance(id: WeaponId, overclocked = false): WeaponInstance {
  const def = WEAPON_DEFS[id];
  return {
    id,
    mag: overclocked ? def.overclock.magSize : def.magSize,
    reserve: overclocked ? def.overclock.reserveMax : def.reserveMax,
    overclocked,
  };
}

export interface EffectiveWeaponStats {
  def: WeaponDef;
  displayName: string;
  fireMode: WeaponFireMode;
  automatic: boolean;
  dualWield: boolean;
  burstCount: number;
  burstDelay: number;
  damage: number;
  headshotMult: number;
  rpm: number;
  magSize: number;
  reserveMax: number;
  reloadTime: number;
  pellets: number;
  effectiveRange: number;
  maxFalloffRange: number;
  minDamageMult: number;
  spreadHip: number;
  spreadAds: number;
  moveSpeedMult: number;
  maxPenetration: number;
  penetrationFalloff: number;
  tracerColor: number;
  specialEffect: OverclockEffect;
}

export function getEffectiveStats(
  inst: WeaponInstance,
  hasRapidFire: boolean,
  hasReloadStim: boolean,
  hasPrecisionOptics = false
): EffectiveWeaponStats {
  const def = WEAPON_DEFS[inst.id];
  const oc = inst.overclocked;
  const up = def.overclock;
  const fireMode: WeaponFireMode = oc && up.fireMode ? up.fireMode : def.fireMode;
  const spreadMult = (oc && up.spreadMult ? up.spreadMult : 1.0) * (hasPrecisionOptics ? 0.65 : 1.0);
  const baseRpm = oc ? up.rpm : def.rpm;
  const baseReload = oc ? up.reloadTime : def.reloadTime;
  const baseDamage = oc ? up.damage : def.damage;
  const baseHeadshotMult = oc ? up.headshotMult : def.headshotMult;

  return {
    def,
    displayName: oc ? up.name : def.name,
    fireMode,
    automatic: fireMode === 'auto',
    dualWield: Boolean(def.dualWield),
    burstCount: oc && up.burstCount !== undefined ? up.burstCount : def.burstCount,
    burstDelay: def.burstDelay,
    damage: Math.round(baseDamage * (hasRapidFire ? 1.25 : 1.0)),
    headshotMult: Number((baseHeadshotMult * (hasPrecisionOptics ? 1.35 : 1.0)).toFixed(2)),
    rpm: baseRpm * (hasRapidFire ? 1.33 : 1.0),
    magSize: oc ? up.magSize : def.magSize,
    reserveMax: oc ? up.reserveMax : def.reserveMax,
    reloadTime: baseReload * (hasReloadStim ? 0.5 : 1.0),
    pellets: oc && up.pellets ? up.pellets : def.pellets,
    effectiveRange: oc ? up.effectiveRange : def.effectiveRange,
    maxFalloffRange: oc ? up.maxFalloffRange : def.maxFalloffRange,
    minDamageMult: oc ? up.minDamageMult : def.minDamageMult,
    spreadHip: def.spreadHip * spreadMult,
    spreadAds: def.spreadAds * spreadMult,
    moveSpeedMult: def.moveSpeedMult,
    maxPenetration: oc ? up.maxPenetration : def.maxPenetration,
    penetrationFalloff: oc ? up.penetrationFalloff : def.penetrationFalloff,
    tracerColor: oc ? up.tracerColor : def.tracerColor,
    specialEffect: oc ? up.specialEffect : 'none',
  };
}

export type OrdnanceRewardCategory =
  | 'standard'
  | 'heavy_precision'
  | 'experimental'
  | 'special_rare';

export interface OrdnancePoolEntry {
  id: WeaponId;
  weight: number; // Normalized percentage points summing strictly to 100.0
  probability: number; // Normalized [0..1] probability summing strictly to 1.0
  category: OrdnanceRewardCategory;
  isPrototype: boolean;
}

/**
 * Phase 6.3.1 — Usage-based Ordnance Locker relocation probability curve.
 * - Uses 1–3 at a location: 0% (reliable early window to acquire weapons)
 * - Use 4: 15%
 * - Use 5: 30%
 * - Use 6: 50%
 * - Use 7: 75%
 * - Use 8+: 100% (guaranteed relocation; expected ~5.82 uses per location)
 * Suppressed (0%) while Fire Sale is active.
 */
export const ORDNANCE_RELOCATION_CURVE: readonly number[] = [
  0.0, // Use 1
  0.0, // Use 2
  0.0, // Use 3
  0.15, // Use 4
  0.3, // Use 5
  0.5, // Use 6
  0.75, // Use 7
  1.0, // Use 8+
];

export function getOrdnanceRelocationChance(usesAtLocation: number, fireSaleActive = false): number {
  if (fireSaleActive) return 0;
  if (usesAtLocation <= 0) return 0;
  const idx = Math.min(usesAtLocation - 1, ORDNANCE_RELOCATION_CURVE.length - 1);
  return ORDNANCE_RELOCATION_CURVE[idx];
}

/**
 * Classifies every weapon into its Ordnance Locker reward category.
 */
export function getOrdnanceRewardCategory(id: WeaponId): OrdnanceRewardCategory {
  if (id === 'vortex_pulse_pistol') return 'special_rare';
  if (isPrototypeWeapon(id)) return 'experimental';
  const cat = WEAPON_DEFS[id].category;
  if (cat === 'sniper' || cat === 'lmg' || id === 'sweeper_shotgun' || id === 'phantom_carbine') {
    return 'heavy_precision';
  }
  return 'standard';
}

/**
 * Category target shares (summing strictly to 100.0) across survival progression tiers.
 * Modestly increases Heavy/Precision, Experimental Prototype, and Special/Rare availability
 * in later rounds without making powerful weapons guaranteed or excessively common.
 */
export const ORDNANCE_CATEGORY_PROFILES: Record<
  'early' | 'mid' | 'late',
  Record<OrdnanceRewardCategory, number>
> = {
  // Rounds 1–5 (92% conventional, 8% prototype/special)
  early: {
    standard: 50.0,
    heavy_precision: 42.0,
    experimental: 5.5,
    special_rare: 2.5,
  },
  // Rounds 6–12 (89% conventional, 11% prototype/special)
  mid: {
    standard: 44.0,
    heavy_precision: 45.0,
    experimental: 7.5,
    special_rare: 3.5,
  },
  // Rounds 13+ (85% conventional, 15% prototype/special)
  late: {
    standard: 38.0,
    heavy_precision: 47.0,
    experimental: 10.5,
    special_rare: 4.5,
  },
};

export function getOrdnanceRoundTier(round: number): 'early' | 'mid' | 'late' {
  const r = Math.max(1, Math.floor(round || 1));
  if (r <= 5) return 'early';
  if (r <= 12) return 'mid';
  return 'late';
}

// Intra-category relative weights (normalized per category; quest-exclusive weapons have 0)
const INTRA_CATEGORY_WEIGHTS: Record<WeaponId, number> = {
  // Standard Firearms (sum = 100)
  m9_pistol: 4,
  burst_pistol: 16,
  breacher_shotgun: 24,
  tactical_smg: 28,
  vanguard_ar15: 28,
  // Heavy & Precision (sum = 100)
  sweeper_shotgun: 22,
  phantom_carbine: 22,
  sentinel_marksman: 20,
  valkyrie_sniper: 18,
  vulcan_lmg: 18,
  // Experimental Prototypes (scaled dynamically by PROTOTYPE_REGISTRY.ordnanceLockerWeight)
  plasma_carbine: 3.5,
  cryo_vortex: 3.0,
  singularity_rift: 0, // Quest-exclusive
  xr9_resonance: 0, // Sub-Level Zero Workbench prototype only
  xr9_borealis: 0, // XR-9 Upgrade path only
  xr9_voltaic: 0, // XR-9 Upgrade path only
  xr9_helios: 0, // XR-9 Upgrade path only
  xr9_singularity: 0, // XR-9 Upgrade path only
  // Special / Rare Signature Weapon (scaled dynamically by PROTOTYPE_REGISTRY.ordnanceLockerWeight)
  vortex_pulse_pistol: 2.8,
};

export function getOrdnancePoolWeights(
  excludeIds: WeaponId[],
  round = 1
): OrdnancePoolEntry[] {
  const tier = getOrdnanceRoundTier(round);
  const baseProfile = ORDNANCE_CATEGORY_PROFILES[tier];
  const excludedSet = new Set<WeaponId>(excludeIds);

  const collectCandidates = (respectExclusions: boolean): Array<{
    id: WeaponId;
    category: OrdnanceRewardCategory;
    intraWeight: number;
    isPrototype: boolean;
    protoScale: number;
  }> => {
    const list: Array<{
      id: WeaponId;
      category: OrdnanceRewardCategory;
      intraWeight: number;
      isPrototype: boolean;
      protoScale: number;
    }> = [];
    for (const id of ALL_WEAPON_IDS) {
      if (respectExclusions && excludedSet.has(id)) continue;
      const proto = getPrototypeConfig(id);
      if (proto) {
        if (!proto.inOrdnanceLocker || proto.ordnanceLockerWeight <= 0) continue;
        // Never duplicate an already-owned prototype even during fallback
        if (!respectExclusions && excludedSet.has(id)) continue;
        const defaultProtoW = INTRA_CATEGORY_WEIGHTS[id] || 3.0;
        const protoScale = proto.ordnanceLockerWeight / defaultProtoW;
        list.push({
          id,
          category: getOrdnanceRewardCategory(id),
          intraWeight: proto.ordnanceLockerWeight,
          isPrototype: true,
          protoScale,
        });
      } else {
        const w = INTRA_CATEGORY_WEIGHTS[id] ?? WEAPON_DEFS[id].rarityWeight;
        if (w <= 0) continue;
        list.push({
          id,
          category: getOrdnanceRewardCategory(id),
          intraWeight: w,
          isPrototype: false,
          protoScale: 1,
        });
      }
    }
    return list;
  };

  let raw = collectCandidates(true);
  if (raw.length === 0) {
    raw = collectCandidates(false);
  }
  if (raw.length === 0) return [];

  // Group eligible weapons by category and compute effective category share
  const byCategory: Record<OrdnanceRewardCategory, typeof raw> = {
    standard: [],
    heavy_precision: [],
    experimental: [],
    special_rare: [],
  };
  for (const item of raw) {
    byCategory[item.category].push(item);
  }

  const effectiveCategoryShares: Record<OrdnanceRewardCategory, number> = {
    standard: 0,
    heavy_precision: 0,
    experimental: 0,
    special_rare: 0,
  };
  let totalCategoryShare = 0;

  const categories: OrdnanceRewardCategory[] = ['standard', 'heavy_precision', 'experimental', 'special_rare'];
  for (const cat of categories) {
    const items = byCategory[cat];
    if (items.length === 0) continue;
    // Respect devmode prototype weight overrides proportionally if modified from default
    let avgScale = 1;
    if (cat === 'experimental' || cat === 'special_rare') {
      avgScale = items.reduce((acc, it) => acc + it.protoScale, 0) / items.length;
    }
    const share = Math.max(0, baseProfile[cat] * avgScale);
    effectiveCategoryShares[cat] = share;
    totalCategoryShare += share;
  }

  if (totalCategoryShare <= 0) {
    const uniformProb = 1 / raw.length;
    return raw.map((it) => ({
      id: it.id,
      weight: Number((uniformProb * 100).toFixed(4)),
      probability: uniformProb,
      category: it.category,
      isPrototype: it.isPrototype,
    }));
  }

  const result: OrdnancePoolEntry[] = [];
  for (const cat of categories) {
    const items = byCategory[cat];
    if (items.length === 0) continue;
    const catProb = effectiveCategoryShares[cat] / totalCategoryShare;
    const intraTotal = items.reduce((acc, it) => acc + it.intraWeight, 0);
    for (const it of items) {
      const prob = intraTotal > 0 ? catProb * (it.intraWeight / intraTotal) : catProb / items.length;
      result.push({
        id: it.id,
        weight: Number((prob * 100).toFixed(4)),
        probability: prob,
        category: cat,
        isPrototype: it.isPrototype,
      });
    }
  }
  return result;
}

export function getOrdnanceDisplayPoolIds(): WeaponId[] {
  return ALL_WEAPON_IDS.filter((id) => {
    const proto = getPrototypeConfig(id);
    if (proto) return proto.inOrdnanceLocker && proto.ordnanceLockerWeight > 0;
    return (INTRA_CATEGORY_WEIGHTS[id] ?? WEAPON_DEFS[id].rarityWeight) > 0;
  });
}

export function rollOrdnanceWeapon(excludeIds: WeaponId[], round = 1): WeaponId {
  const candidates = getOrdnancePoolWeights(excludeIds, round);
  if (candidates.length === 0) return 'vanguard_ar15';
  let total = 0;
  for (const c of candidates) total += c.probability;
  let r = Math.random() * total;
  for (const c of candidates) {
    r -= c.probability;
    if (r <= 0) return c.id;
  }
  return candidates[candidates.length - 1].id;
}

/**
 * Phase 5.1 Functional Optics & ADS Alignment Configuration.
 * Each weapon's `adsOffset.y` is calibrated to `-opticCenterY` so the 3D optic reticle
 * aligns with the camera's forward firing ray `(0, 0, -1)` during ADS without near-plane clipping.
 */
export const WEAPON_OPTIC_CONFIGS: Record<WeaponId, WeaponOpticConfig> = {
  m9_pistol: {
    opticType: 'iron',
    opticLabel: 'Illuminated Iron Sights',
    magnified: false,
    opticCenterY: 0.068,
    opticCenterZ: -0.16,
    rearOpticZ: 0.06,
    adsOffset: { x: 0, y: -0.072, z: -0.32 },
    reticleStyle: 'iron',
    reticleColor: 0x55ff88,
    overclockReticleColor: 0xff6a2b,
    lensTint: 0x000000,
    lensOpacity: 0,
    hideHipCrosshairInAds: false,
  },
  burst_pistol: {
    opticType: 'micro_reflex',
    opticLabel: 'Micro Reflex Sight',
    magnified: false,
    opticCenterY: 0.074,
    opticCenterZ: -0.02,
    rearOpticZ: 0.005,
    adsOffset: { x: 0, y: -0.074, z: -0.26 },
    adsFovOverride: 65,
    reticleStyle: 'red_dot',
    reticleColor: 0xff3b3b,
    overclockReticleColor: 0x38e8ff,
    lensTint: 0x7fd8ff,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  breacher_shotgun: {
    opticType: 'iron',
    opticLabel: 'Luminous Bead Sight',
    magnified: false,
    opticCenterY: 0.060,
    opticCenterZ: -0.58,
    rearOpticZ: 0.05,
    adsOffset: { x: 0, y: -0.064, z: -0.32 },
    reticleStyle: 'iron',
    reticleColor: 0x55ff88,
    overclockReticleColor: 0x38e8ff,
    lensTint: 0x000000,
    lensOpacity: 0,
    hideHipCrosshairInAds: false,
  },
  sweeper_shotgun: {
    opticType: 'iron',
    opticLabel: 'Ghost-Ring Iron Sights',
    magnified: false,
    opticCenterY: 0.078,
    opticCenterZ: -0.14,
    rearOpticZ: 0.05,
    adsOffset: { x: 0, y: -0.082, z: -0.32 },
    reticleStyle: 'iron',
    reticleColor: 0x55ff88,
    overclockReticleColor: 0x38e8ff,
    lensTint: 0x000000,
    lensOpacity: 0,
    hideHipCrosshairInAds: false,
  },
  tactical_smg: {
    opticType: 'iron',
    opticLabel: 'Tactical Rail Iron Sights',
    magnified: false,
    opticCenterY: 0.082,
    opticCenterZ: -0.15,
    rearOpticZ: 0.05,
    adsOffset: { x: 0, y: -0.086, z: -0.32 },
    reticleStyle: 'iron',
    reticleColor: 0x55ff88,
    overclockReticleColor: 0x38e8ff,
    lensTint: 0x000000,
    lensOpacity: 0,
    hideHipCrosshairInAds: false,
  },
  vanguard_ar15: {
    opticType: 'reflex',
    opticLabel: 'Tactical Reflex Sight',
    magnified: false,
    opticCenterY: 0.080,
    opticCenterZ: -0.04,
    rearOpticZ: -0.005,
    adsOffset: { x: 0, y: -0.080, z: -0.25 },
    adsFovOverride: 64,
    reticleStyle: 'red_dot',
    reticleColor: 0xff3b3b,
    overclockReticleColor: 0x38e8ff,
    lensTint: 0x7fd8ff,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  phantom_carbine: {
    opticType: 'reflex',
    opticLabel: 'Precision Red-Dot Sight',
    magnified: false,
    opticCenterY: 0.080,
    opticCenterZ: -0.04,
    rearOpticZ: -0.005,
    adsOffset: { x: 0, y: -0.080, z: -0.25 },
    adsFovOverride: 62,
    reticleStyle: 'red_dot',
    reticleColor: 0x45ff7a,
    overclockReticleColor: 0x38e8ff,
    lensTint: 0x8ae8ff,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  sentinel_marksman: {
    opticType: 'telescopic',
    opticLabel: '4x Marksman Scope',
    magnified: true,
    opticCenterY: 0.098,
    opticCenterZ: -0.05,
    rearOpticZ: 0.0125,
    adsOffset: { x: 0, y: -0.098, z: -0.23 },
    adsFovOverride: 38,
    reticleStyle: 'chevron_dmr',
    reticleColor: 0x62ff96,
    overclockReticleColor: 0x38e8ff,
    lensTint: 0x99dfff,
    lensOpacity: 0.05,
    hideHipCrosshairInAds: true,
  },
  valkyrie_sniper: {
    opticType: 'telescopic',
    opticLabel: '8x Ballistic Telescopic Scope',
    magnified: true,
    opticCenterY: 0.102,
    opticCenterZ: -0.06,
    rearOpticZ: 0.0075,
    adsOffset: { x: 0, y: -0.102, z: -0.23 },
    adsFovOverride: 28,
    reticleStyle: 'mil_dot',
    reticleColor: 0xff5242,
    overclockReticleColor: 0x55f0ff,
    lensTint: 0x99dfff,
    lensOpacity: 0.05,
    hideHipCrosshairInAds: true,
  },
  vulcan_lmg: {
    opticType: 'iron',
    opticLabel: 'Heavy Suppressor Iron Sights',
    magnified: false,
    opticCenterY: 0.084,
    opticCenterZ: -0.22,
    rearOpticZ: 0.05,
    adsOffset: { x: 0, y: -0.088, z: -0.32 },
    reticleStyle: 'iron',
    reticleColor: 0x55ff88,
    overclockReticleColor: 0x38e8ff,
    lensTint: 0x000000,
    lensOpacity: 0,
    hideHipCrosshairInAds: false,
  },
  plasma_carbine: {
    opticType: 'holographic',
    opticLabel: 'Plasma Holographic Sight',
    magnified: false,
    opticCenterY: 0.084,
    opticCenterZ: -0.10,
    rearOpticZ: -0.075,
    adsOffset: { x: 0, y: -0.084, z: -0.22 },
    adsFovOverride: 62,
    reticleStyle: 'holo_plasma',
    reticleColor: 0x38f2ff,
    overclockReticleColor: 0xd070ff,
    lensTint: 0x55e8ff,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  cryo_vortex: {
    opticType: 'holographic',
    opticLabel: 'Cryo Holographic Sight',
    magnified: false,
    opticCenterY: 0.090,
    opticCenterZ: -0.10,
    rearOpticZ: -0.075,
    adsOffset: { x: 0, y: -0.090, z: -0.22 },
    adsFovOverride: 62,
    reticleStyle: 'holo_cryo',
    reticleColor: 0x72f8ff,
    overclockReticleColor: 0xc8ffff,
    lensTint: 0x80f2ff,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  singularity_rift: {
    opticType: 'holographic',
    opticLabel: 'Singularity Holographic Sight',
    magnified: false,
    opticCenterY: 0.104,
    opticCenterZ: -0.12,
    rearOpticZ: -0.095,
    adsOffset: { x: 0, y: -0.104, z: -0.20 },
    adsFovOverride: 62,
    reticleStyle: 'holo_singularity',
    reticleColor: 0xd070ff,
    overclockReticleColor: 0xff70eb,
    lensTint: 0xc480ff,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  vortex_pulse_pistol: {
    opticType: 'ring_optic',
    opticLabel: 'Retro Emerald Ring Optic',
    magnified: false,
    opticCenterY: 0.092,
    opticCenterZ: 0.04,
    rearOpticZ: 0.044,
    adsOffset: { x: 0, y: -0.092, z: -0.29 },
    adsFovOverride: 64,
    reticleStyle: 'emerald_ring',
    reticleColor: 0x4dff88,
    overclockReticleColor: 0x00ffaa,
    lensTint: 0x55ffaa,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  xr9_resonance: {
    opticType: 'reflex',
    opticLabel: 'Chimera-0 Collimator Sight',
    magnified: false,
    opticCenterY: 0.088,
    opticCenterZ: -0.035,
    rearOpticZ: -0.002,
    adsOffset: { x: 0, y: -0.088, z: -0.25 },
    adsFovOverride: 60,
    reticleStyle: 'xr9_resonance',
    reticleColor: 0x62e2f2,
    overclockReticleColor: 0x62e2f2,
    lensTint: 0x82d4e4,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  xr9_borealis: {
    opticType: 'reflex',
    opticLabel: 'Borealis Cryo-Collimator',
    magnified: false,
    opticCenterY: 0.088,
    opticCenterZ: -0.035,
    rearOpticZ: -0.002,
    adsOffset: { x: 0, y: -0.088, z: -0.25 },
    adsFovOverride: 60,
    reticleStyle: 'xr9_borealis',
    reticleColor: 0x6ce8ff,
    overclockReticleColor: 0x6ce8ff,
    lensTint: 0xaaf4ff,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  xr9_voltaic: {
    opticType: 'reflex',
    opticLabel: 'Voltaic Arc-Collimator',
    magnified: false,
    opticCenterY: 0.088,
    opticCenterZ: -0.035,
    rearOpticZ: -0.002,
    adsOffset: { x: 0, y: -0.088, z: -0.25 },
    adsFovOverride: 60,
    reticleStyle: 'xr9_voltaic',
    reticleColor: 0x4ca8ff,
    overclockReticleColor: 0x4ca8ff,
    lensTint: 0x8cc8ff,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  xr9_helios: {
    opticType: 'reflex',
    opticLabel: 'Helios Thermal-Collimator',
    magnified: false,
    opticCenterY: 0.088,
    opticCenterZ: -0.035,
    rearOpticZ: -0.002,
    adsOffset: { x: 0, y: -0.088, z: -0.25 },
    adsFovOverride: 60,
    reticleStyle: 'xr9_helios',
    reticleColor: 0xff7b29,
    overclockReticleColor: 0xff7b29,
    lensTint: 0xffb880,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
  xr9_singularity: {
    opticType: 'reflex',
    opticLabel: 'Singularity Shear-Collimator',
    magnified: false,
    opticCenterY: 0.088,
    opticCenterZ: -0.035,
    rearOpticZ: -0.002,
    adsOffset: { x: 0, y: -0.088, z: -0.25 },
    adsFovOverride: 60,
    reticleStyle: 'xr9_singularity',
    reticleColor: 0xa462ff,
    overclockReticleColor: 0xa462ff,
    lensTint: 0xc298ff,
    lensOpacity: 0.06,
    hideHipCrosshairInAds: true,
  },
};

export function getWeaponOpticConfig(id: WeaponId): WeaponOpticConfig {
  return WEAPON_OPTIC_CONFIGS[id];
}

// Cached procedural reticle textures keyed by `<style>_<hexColor>`
const RETICLE_TEXTURE_CACHE = new Map<string, THREE.CanvasTexture>();

function hexToCss(hex: number): string {
  return '#' + (hex & 0xffffff).toString(16).padStart(6, '0');
}

function getReticleTexture(style: WeaponReticleStyle, colorHex: number): THREE.CanvasTexture {
  const key = `${style}_${colorHex.toString(16)}`;
  const cached = RETICLE_TEXTURE_CACHE.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const css = hexToCss(colorHex);

  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (style === 'mil_dot') {
    // Precision ballistic telescopic scope reticle: thin outer stadia, fine hairlines, mil-dots, illuminated center dot
    ctx.strokeStyle = 'rgba(18, 24, 30, 0.88)';
    ctx.lineWidth = 4.5;
    // Outer thick stadia bars (leave wide clean center open)
    ctx.beginPath();
    ctx.moveTo(6, c); ctx.lineTo(54, c);
    ctx.moveTo(size - 6, c); ctx.lineTo(size - 54, c);
    ctx.moveTo(c, size - 6); ctx.lineTo(c, size - 54);
    ctx.stroke();

    // Fine inner hairlines
    ctx.strokeStyle = 'rgba(20, 28, 34, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(54, c); ctx.lineTo(c - 10, c);
    ctx.moveTo(c + 10, c); ctx.lineTo(size - 54, c);
    ctx.moveTo(c, 22); ctx.lineTo(c, c - 10);
    ctx.moveTo(c, c + 10); ctx.lineTo(c, size - 54);
    ctx.stroke();

    // Subtle mil-dot ticks along horizontal and lower vertical hairlines
    ctx.fillStyle = 'rgba(20, 28, 34, 0.85)';
    for (const off of [24, 42, 60]) {
      ctx.beginPath(); ctx.arc(c - off, c, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(c + off, c, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(c, c + off, 2.3, 0, Math.PI * 2); ctx.fill();
    }

    // Crisp illuminated center aiming dot with subtle glow
    ctx.shadowColor = css;
    ctx.shadowBlur = 8;
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.arc(c, c, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c, c, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'chevron_dmr') {
    // 4x DMR rangefinder chevron reticle
    ctx.strokeStyle = 'rgba(18, 24, 30, 0.82)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(22, c); ctx.lineTo(c - 20, c);
    ctx.moveTo(c + 20, c); ctx.lineTo(size - 22, c);
    ctx.moveTo(c, c + 18); ctx.lineTo(c, size - 24);
    ctx.stroke();

    // Rangefinder drop ticks
    ctx.lineWidth = 1.8;
    for (let i = 1; i <= 3; i++) {
      const y = c + 18 + i * 20;
      const hw = 14 - i * 3;
      ctx.beginPath();
      ctx.moveTo(c - hw, y);
      ctx.lineTo(c + hw, y);
      ctx.stroke();
    }

    // Illuminated center chevron (apex dead-center at (c, c))
    ctx.shadowColor = css;
    ctx.shadowBlur = 9;
    ctx.strokeStyle = css;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(c - 14, c + 12);
    ctx.lineTo(c, c);
    ctx.lineTo(c + 14, c + 12);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c, c, 2.0, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'red_dot') {
    // Clean reflex / red-dot reticle: subtle outer segmented arc + crisp center dot
    ctx.shadowColor = css;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = css;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.55;
    for (const startDeg of [-35, 55, 145, 235]) {
      ctx.beginPath();
      ctx.arc(c, c, 36, (startDeg * Math.PI) / 180, ((startDeg + 40) * Math.PI) / 180);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.arc(c, c, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c, c, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'holo_plasma') {
    // Sci-fi plasma holographic ring + 4 cardinal ticks + center dot
    ctx.shadowColor = css;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = css;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(c, c, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c - 64, c); ctx.lineTo(c - 44, c);
    ctx.moveTo(c + 44, c); ctx.lineTo(c + 64, c);
    ctx.moveTo(c, c - 64); ctx.lineTo(c, c - 44);
    ctx.moveTo(c, c + 44); ctx.lineTo(c, c + 64);
    ctx.stroke();
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.arc(c, c, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c, c, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'holo_cryo') {
    // Crystalline diamond/hex cryo holographic reticle
    ctx.shadowColor = css;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = css;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const x = c + Math.cos(a) * 44;
      const y = c + Math.sin(a) * 44;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c - 60, c); ctx.lineTo(c - 44, c);
    ctx.moveTo(c + 44, c); ctx.lineTo(c + 60, c);
    ctx.stroke();
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.arc(c, c, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c, c, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'holo_singularity') {
    // Gravity-well concentric arcs + center dot
    ctx.shadowColor = css;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = css;
    ctx.lineWidth = 3.0;
    for (let i = 0; i < 3; i++) {
      const a0 = (i * Math.PI * 2) / 3 + 0.25;
      ctx.beginPath();
      ctx.arc(c, c, 46, a0, a0 + 1.35);
      ctx.stroke();
    }
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(c, c, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.arc(c, c, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c, c, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'emerald_ring') {
    // Retro circular emitter optic: fine crosshairs + bright emerald center pip
    ctx.shadowColor = css;
    ctx.shadowBlur = 9;
    ctx.strokeStyle = css;
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(c - 54, c); ctx.lineTo(c - 18, c);
    ctx.moveTo(c + 18, c); ctx.lineTo(c + 54, c);
    ctx.moveTo(c, c - 54); ctx.lineTo(c, c - 18);
    ctx.moveTo(c, c + 18); ctx.lineTo(c, c + 54);
    ctx.stroke();
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.arc(c, c, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c, c, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (
    style === 'xr9_resonance' ||
    style === 'xr9_borealis' ||
    style === 'xr9_voltaic' ||
    style === 'xr9_helios' ||
    style === 'xr9_singularity'
  ) {
    // Cold-War Chimera-0 laboratory collimator reticles with distinct variant geometry
    ctx.shadowColor = css;
    ctx.shadowBlur = 7;
    ctx.strokeStyle = css;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.80;
    if (style === 'xr9_borealis') {
      // Hexagonal cryo-cone brackets + frost ticks
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
        const x1 = c + Math.cos(a) * 26;
        const y1 = c + Math.sin(a) * 26;
        const x2 = c + Math.cos(a) * 44;
        const y2 = c + Math.sin(a) * 44;
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
    } else if (style === 'xr9_voltaic') {
      // Twin high-voltage arc chevron prongs
      ctx.beginPath();
      ctx.moveTo(c - 48, c - 14); ctx.lineTo(c - 22, c); ctx.lineTo(c - 48, c + 14);
      ctx.moveTo(c + 48, c - 14); ctx.lineTo(c + 22, c); ctx.lineTo(c + 48, c + 14);
      ctx.moveTo(c, c - 36); ctx.lineTo(c, c - 18);
      ctx.moveTo(c, c + 18); ctx.lineTo(c, c + 36);
      ctx.stroke();
    } else if (style === 'xr9_helios') {
      // Thermal zone concentric segmented rings
      ctx.beginPath();
      ctx.arc(c, c, 36, -Math.PI * 0.22, Math.PI * 0.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, 36, Math.PI * 0.78, Math.PI * 1.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, 22, Math.PI * 0.28, Math.PI * 0.72);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, 22, -Math.PI * 0.72, -Math.PI * 0.28);
      ctx.stroke();
    } else if (style === 'xr9_singularity') {
      // Gravity-shear inward convergence ticks + outer horizon arc
      ctx.beginPath();
      ctx.arc(c, c, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        ctx.moveTo(c + Math.cos(a) * 48, c + Math.sin(a) * 48);
        ctx.lineTo(c + Math.cos(a) * 18, c + Math.sin(a) * 18);
      }
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(c - 48, c); ctx.lineTo(c - 18, c);
      ctx.moveTo(c + 18, c); ctx.lineTo(c + 48, c);
      ctx.moveTo(c, c + 18); ctx.lineTo(c, c + 42);
      ctx.arc(c, c, 34, -Math.PI * 0.28, Math.PI * 0.28);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c, c, 34, Math.PI * 0.72, Math.PI * 1.28);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = css;
    ctx.beginPath();
    ctx.arc(c, c, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c, c, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  RETICLE_TEXTURE_CACHE.set(key, tex);
  return tex;
}

function createOpticalLensMaterial(tintHex: number, opacity: number): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: tintHex,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.userData.isOpticMaterial = true;
  mat.userData.isOpticLens = true;
  return mat;
}

function createReticleMaterial(style: WeaponReticleStyle, colorHex: number): THREE.MeshBasicMaterial {
  const tex = getReticleTexture(style, colorHex);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.userData.isOpticMaterial = true;
  mat.userData.isOpticReticle = true;
  return mat;
}

/**
 * Builds a genuinely hollow 3D telescopic scope (open-ended outer tube + dark inner liner,
 * open bezel rings, external turrets, mounting stanchions below bore, transparent optical
 * front/rear lenses, and a centered illuminated reticle).
 */
function buildTelescopicScope(
  parent: THREE.Group,
  housingMat: THREE.Material,
  trimMat: THREE.Material,
  optic: WeaponOpticConfig,
  overclocked: boolean,
  rRear: number,
  rFront: number,
  length: number
): void {
  const cy = optic.opticCenterY;
  const cz = optic.opticCenterZ;
  const zRear = cz + length * 0.5;
  const zFront = cz - length * 0.5;
  const reticleColor = overclocked ? optic.overclockReticleColor : optic.reticleColor;

  // 1. Hollow outer tube (openEnded = true!)
  const outerGeo = new THREE.CylinderGeometry(rFront, rRear, length, 24, 1, true);
  const outerTube = new THREE.Mesh(outerGeo, housingMat);
  outerTube.rotation.x = Math.PI / 2;
  outerTube.position.set(0, cy, cz);
  outerTube.name = 'ScopeOuterTube';
  parent.add(outerTube);

  // 2. Hollow inner matte anti-glare liner (BackSide so interior walls are visible when looking through)
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0x0d1015,
    side: THREE.BackSide,
  });
  innerMat.userData.isOpticMaterial = true;
  const innerGeo = new THREE.CylinderGeometry(rFront - 0.0025, rRear - 0.0025, length - 0.002, 24, 1, true);
  const innerTube = new THREE.Mesh(innerGeo, innerMat);
  innerTube.rotation.x = Math.PI / 2;
  innerTube.position.set(0, cy, cz);
  innerTube.name = 'ScopeInnerLiner';
  parent.add(innerTube);

  // 3. Open bezel rings at ocular (rear) and objective (front) ends
  const rearBezel = new THREE.Mesh(new THREE.TorusGeometry(rRear, 0.0032, 10, 28), trimMat);
  rearBezel.position.set(0, cy, zRear);
  parent.add(rearBezel);

  const frontBezel = new THREE.Mesh(new THREE.TorusGeometry(rFront, 0.0036, 10, 28), trimMat);
  frontBezel.position.set(0, cy, zFront);
  parent.add(frontBezel);

  // 4. External mounting stanchions (strictly below the optical bore)
  const mountH = Math.max(0.012, cy - rRear - 0.048);
  const mountY = 0.050 + mountH * 0.5;
  for (const mz of [cz + length * 0.25, cz - length * 0.25]) {
    const stanchion = new THREE.Mesh(new THREE.BoxGeometry(0.022, mountH, 0.020), housingMat);
    stanchion.position.set(0, mountY, mz);
    parent.add(stanchion);
  }

  // 5. External elevation (top) and windage (right) adjustment turrets
  const midR = (rRear + rFront) * 0.5;
  const elevTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.014, 10), trimMat);
  elevTurret.position.set(0, cy + midR + 0.005, cz);
  parent.add(elevTurret);

  const windTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.014, 10), trimMat);
  windTurret.rotation.z = Math.PI / 2;
  windTurret.position.set(midR + 0.005, cy, cz);
  parent.add(windTurret);

  // 6. Transparent optical lenses (front & rear) — subtle glass tint, depthWrite: false
  const lensMat = createOpticalLensMaterial(optic.lensTint, optic.lensOpacity);
  const rearLens = new THREE.Mesh(new THREE.CircleGeometry(rRear - 0.0025, 24), lensMat);
  rearLens.position.set(0, cy, zRear - 0.004);
  rearLens.renderOrder = 10;
  rearLens.name = 'OpticLensRear';
  parent.add(rearLens);

  const frontLens = new THREE.Mesh(new THREE.CircleGeometry(rFront - 0.0025, 24), lensMat);
  frontLens.position.set(0, cy, zFront + 0.004);
  frontLens.renderOrder = 10;
  frontLens.name = 'OpticLensFront';
  parent.add(frontLens);

  // 7. Centered illuminated optical reticle inside the scope tube
  const reticleSize = (rRear - 0.003) * 1.92;
  const reticleMat = createReticleMaterial(optic.reticleStyle, reticleColor);
  const reticleMesh = new THREE.Mesh(new THREE.PlaneGeometry(reticleSize, reticleSize), reticleMat);
  reticleMesh.position.set(0, cy, cz + length * 0.14);
  reticleMesh.renderOrder = 12;
  reticleMesh.name = 'OpticReticle';
  parent.add(reticleMesh);
}

/**
 * Builds an open-frame Reflex / Micro-Reflex sight with a transparent glass window
 * and centered glowing reticle (zero opaque box obstruction).
 */
function buildOpenReflexSight(
  parent: THREE.Group,
  housingMat: THREE.Material,
  trimMat: THREE.Material,
  optic: WeaponOpticConfig,
  overclocked: boolean,
  winW: number,
  winH: number,
  depth: number,
  frameThick: number
): void {
  const cy = optic.opticCenterY;
  const cz = optic.opticCenterZ;
  const reticleColor = overclocked ? optic.overclockReticleColor : optic.reticleColor;
  const halfW = winW * 0.5;
  const halfH = winH * 0.5;

  // Low rail base below the window
  const baseH = 0.008;
  const base = new THREE.Mesh(new THREE.BoxGeometry(winW + frameThick * 2, baseH, depth), housingMat);
  base.position.set(0, cy - halfH - baseH * 0.5, cz);
  parent.add(base);

  // Thin left & right side walls framing the open aperture
  const wallGeo = new THREE.BoxGeometry(frameThick, winH + frameThick, depth * 0.52);
  const leftWall = new THREE.Mesh(wallGeo, housingMat);
  leftWall.position.set(-(halfW + frameThick * 0.5), cy + frameThick * 0.5, cz);
  parent.add(leftWall);

  const rightWall = new THREE.Mesh(wallGeo, housingMat);
  rightWall.position.set(halfW + frameThick * 0.5, cy + frameThick * 0.5, cz);
  parent.add(rightWall);

  // Thin top hood bridge
  const topBridge = new THREE.Mesh(new THREE.BoxGeometry(winW + frameThick * 2, frameThick, depth * 0.52), trimMat);
  topBridge.position.set(0, cy + halfH + frameThick * 0.5, cz);
  parent.add(topBridge);

  // Transparent optical glass pane
  const lensMat = createOpticalLensMaterial(optic.lensTint, optic.lensOpacity);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), lensMat);
  lens.position.set(0, cy, cz);
  lens.renderOrder = 10;
  lens.name = 'OpticLens';
  parent.add(lens);

  // Centered reticle plane
  const reticleSize = Math.min(winW, winH) * 0.92;
  const reticleMat = createReticleMaterial(optic.reticleStyle, reticleColor);
  const reticle = new THREE.Mesh(new THREE.PlaneGeometry(reticleSize, reticleSize), reticleMat);
  reticle.position.set(0, cy, cz + 0.001);
  reticle.renderOrder = 12;
  reticle.name = 'OpticReticle';
  parent.add(reticle);
}

/**
 * Builds a sleek open-top sci-fi Holographic Sight for prototype energy weapons.
 */
function buildHoloSight(
  parent: THREE.Group,
  housingMat: THREE.Material,
  trimMat: THREE.Material,
  optic: WeaponOpticConfig,
  overclocked: boolean,
  winW: number,
  winH: number,
  depth: number
): void {
  const cy = optic.opticCenterY;
  const cz = optic.opticCenterZ;
  const reticleColor = overclocked ? optic.overclockReticleColor : optic.reticleColor;
  const halfW = winW * 0.5;
  const halfH = winH * 0.5;
  const postT = 0.0038;

  // Holographic projector base
  const base = new THREE.Mesh(new THREE.BoxGeometry(winW + postT * 2.4, 0.009, depth), housingMat);
  base.position.set(0, cy - halfH - 0.0045, cz);
  parent.add(base);

  // Angled side emitter prongs (open top for maximum peripheral clarity!)
  const prongGeo = new THREE.BoxGeometry(postT, winH * 0.88, depth * 0.45);
  const leftProng = new THREE.Mesh(prongGeo, trimMat);
  leftProng.position.set(-(halfW + postT * 0.5), cy - winH * 0.04, cz);
  parent.add(leftProng);

  const rightProng = new THREE.Mesh(prongGeo, trimMat);
  rightProng.position.set(halfW + postT * 0.5, cy - winH * 0.04, cz);
  parent.add(rightProng);

  // Transparent optical projection pane
  const lensMat = createOpticalLensMaterial(optic.lensTint, optic.lensOpacity);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), lensMat);
  lens.position.set(0, cy, cz);
  lens.renderOrder = 10;
  lens.name = 'OpticLens';
  parent.add(lens);

  // Centered holographic reticle
  const reticleSize = Math.min(winW, winH) * 0.96;
  const reticleMat = createReticleMaterial(optic.reticleStyle, reticleColor);
  const reticle = new THREE.Mesh(new THREE.PlaneGeometry(reticleSize, reticleSize), reticleMat);
  reticle.position.set(0, cy, cz + 0.001);
  reticle.renderOrder = 12;
  reticle.name = 'OpticReticle';
  parent.add(reticle);
}

/**
 * Builds the retro circular ring optic for the Vortex Pulse Pistol:
 * hollow chrome ring, subtle emerald optical lens, and crisp centered emerald reticle.
 */
function buildRingOptic(
  parent: THREE.Group,
  ringMat: THREE.Material,
  optic: WeaponOpticConfig,
  overclocked: boolean,
  radius: number
): void {
  const cy = optic.opticCenterY;
  const cz = optic.opticCenterZ;
  const reticleColor = overclocked ? optic.overclockReticleColor : optic.reticleColor;

  // Hollow circular chrome bezel
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0032, 10, 24), ringMat);
  ring.position.set(0, cy, cz);
  parent.add(ring);

  // Small mounting stem connecting ring bottom to top receiver
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.010), ringMat);
  stem.position.set(0, cy - radius - 0.005, cz);
  parent.add(stem);

  // Transparent circular emerald optical lens
  const lensMat = createOpticalLensMaterial(optic.lensTint, optic.lensOpacity);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(radius - 0.0025, 24), lensMat);
  lens.position.set(0, cy, cz - 0.0005);
  lens.renderOrder = 10;
  lens.name = 'OpticLens';
  parent.add(lens);

  // Crisp centered emerald reticle
  const reticleSize = (radius - 0.002) * 1.75;
  const reticleMat = createReticleMaterial(optic.reticleStyle, reticleColor);
  const reticle = new THREE.Mesh(new THREE.PlaneGeometry(reticleSize, reticleSize), reticleMat);
  reticle.position.set(0, cy, cz + 0.0008);
  reticle.renderOrder = 12;
  reticle.name = 'OpticReticle';
  parent.add(reticle);
}

/**
 * Builds an upgraded 1980s-1990s Cold-War 3D weapon mesh for both the first-person viewmodel
 * (`includeHands = true`) and Ordnance Locker / Fabrication Pedestal floating weapon previews (`includeHands = false`).
 */
export function buildWeaponMesh(
  id: WeaponId,
  overclocked: boolean,
  includeHands = false,
  graphicsPreset: GraphicsPresetId = 'medium'
): THREE.Group {
  const def = WEAPON_DEFS[id];
  const optic = WEAPON_OPTIC_CONFIGS[id];
  const protoCfg = isPrototypeWeapon(id) ? PROTOTYPE_REGISTRY[id] : null;
  const accentColor = overclocked
    ? def.overclock.tracerColor
    : protoCfg
    ? protoCfg.accentColor
    : 0x7a8592;

  return buildOverhauledWeaponMesh(
    id,
    def,
    optic,
    overclocked,
    accentColor,
    {
      buildTelescopicScope,
      buildOpenReflexSight,
      buildHoloSight,
      buildRingOptic,
    },
    includeHands,
    graphicsPreset
  );
}

/**
 * Builds a dedicated first-person dual-wield explosive energy pistol viewmodel.
 * Standard variant: PULSE-9 Twin Energy Pistols (amber-cyan plasma emitter rails).
 * Upgraded variant (when starting pistol was Overclocked): HYPERION-X Dual Energy Cores (crimson-gold overcharged coils).
 */
export function buildDualPistolMesh(upgraded: boolean, includeHands = true): THREE.Group {
  return buildOverhauledDualPistolMesh(upgraded, includeHands);
}

export const MELEE_WEAPON_DEFS: Record<MeleeWeaponId, MeleeWeaponDef> = {
  combat_knife: {
    id: 'combat_knife',
    name: 'Combat Knife',
    range: 2.45,
    coneAngleDeg: 32,
    cooldown: 0.68,
    animDuration: 0.42,
    baseDamage: 150,
    roundScaling: 'exact_round',
    hitPoints: 10,
    killPoints: 130,
    knockback: 0.55,
  },
  tactical_bowie: {
    id: 'tactical_bowie',
    name: 'Tactical Bowie Knife',
    range: 2.7,
    coneAngleDeg: 36,
    cooldown: 0.72,
    animDuration: 0.46,
    baseDamage: 1000,
    roundScaling: 'flat',
    hitPoints: 10,
    killPoints: 130,
    knockback: 0.75,
  },
  arc_blade: {
    id: 'arc_blade',
    name: 'Arc-Edge Vibroblade',
    range: 2.85,
    coneAngleDeg: 38,
    cooldown: 0.64,
    animDuration: 0.40,
    baseDamage: 2400,
    roundScaling: 'flat',
    hitPoints: 10,
    killPoints: 130,
    knockback: 0.9,
  },
};

/**
 * Builds a 3D first-person melee weapon mesh (combat knife or upgraded variants).
 */
export function buildMeleeMesh(id: MeleeWeaponId): THREE.Group {
  const g = new THREE.Group();
  const isArc = id === 'arc_blade';
  const isBowie = id === 'tactical_bowie';

  const bladeMat = new THREE.MeshStandardMaterial({
    color: isArc ? 0x9bd8ea : 0xb8c2cc,
    roughness: isArc ? 0.18 : 0.26,
    metalness: 0.85,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0x3b424c,
    roughness: 0.48,
    metalness: 0.65,
  });
  const edgeGlowMat = new THREE.MeshStandardMaterial({
    color: isArc ? 0x38e8ff : 0xdce4ec,
    roughness: 0.15,
    metalness: 0.9,
    emissive: isArc ? 0x16b8e0 : 0x000000,
    emissiveIntensity: isArc ? 1.6 : 0,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x20242a,
    roughness: 0.78,
    metalness: 0.18,
  });
  const guardMat = new THREE.MeshStandardMaterial({
    color: isBowie ? 0x9e7d43 : 0x454d58,
    roughness: 0.36,
    metalness: 0.72,
  });

  const bladeLen = isBowie ? 0.30 : isArc ? 0.32 : 0.23;

  // Handle / grip (oriented along -Z forward, pivot near hand)
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.125, 10), gripMat);
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0, 0, 0.055);
  g.add(grip);

  // Tactile grip rings
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0185, 0.0028, 6, 12), spineMat);
    ring.position.set(0, 0, 0.018 + i * 0.024);
    g.add(ring);
  }

  // Pommel cap
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.016, 0.022, 10), guardMat);
  pommel.rotation.x = Math.PI / 2;
  pommel.position.set(0, 0, 0.125);
  g.add(pommel);

  // Crossguard
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.068, 0.014), guardMat);
  guard.position.set(0, 0.004, -0.01);
  g.add(guard);

  // Main blade body
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.036, bladeLen), bladeMat);
  blade.position.set(0, 0.003, -0.018 - bladeLen * 0.5);
  g.add(blade);

  // Darkened spine along top of blade
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.009, bladeLen * 0.92), spineMat);
  spine.position.set(0, 0.018, -0.018 - bladeLen * 0.46);
  g.add(spine);

  // Bright sharpened cutting edge along bottom
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.007, bladeLen * 0.96), edgeGlowMat);
  edge.position.set(0, -0.014, -0.018 - bladeLen * 0.48);
  g.add(edge);

  // Tapered clip-point tip (4-sided cone flattened into a blade point)
  const tipGeo = new THREE.ConeGeometry(0.024, 0.075, 4);
  tipGeo.scale(0.28, 1, 1);
  const tip = new THREE.Mesh(tipGeo, bladeMat);
  tip.rotation.x = -Math.PI / 2;
  tip.rotation.z = Math.PI / 4;
  tip.position.set(0, 0.003, -0.018 - bladeLen - 0.034);
  g.add(tip);

  return g;
}
