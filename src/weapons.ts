import * as THREE from 'three';
import {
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
      reserveMax: 96,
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
    reserveMax: 144,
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
      reserveMax: 288,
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
    reserveMax: 256,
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
      reserveMax: 448,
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
    reserveMax: 240,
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
      reserveMax: 384,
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
    reserveMax: 224,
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
      reserveMax: 336,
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
    reserveMax: 60,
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
      reserveMax: 108,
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
};

export const ALL_WEAPON_IDS: WeaponId[] = Object.keys(WEAPON_DEFS) as WeaponId[];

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

export function getOrdnancePoolWeights(
  excludeIds: WeaponId[]
): Array<{ id: WeaponId; weight: number; isPrototype: boolean }> {
  const result: Array<{ id: WeaponId; weight: number; isPrototype: boolean }> = [];
  for (const id of ALL_WEAPON_IDS) {
    if (excludeIds.includes(id)) continue;
    const proto = getPrototypeConfig(id);
    if (proto) {
      if (!proto.inOrdnanceLocker || proto.ordnanceLockerWeight <= 0) continue;
      result.push({ id, weight: proto.ordnanceLockerWeight, isPrototype: true });
    } else {
      const w = WEAPON_DEFS[id].rarityWeight;
      if (w <= 0) continue;
      result.push({ id, weight: w, isPrototype: false });
    }
  }
  if (result.length > 0) return result;
  // Fallback if player somehow carries every eligible standard+locker weapon:
  // still strictly exclude quest-exclusive prototypes and any currently owned prototypes whenever possible.
  for (const id of ALL_WEAPON_IDS) {
    const proto = getPrototypeConfig(id);
    if (proto) {
      if (!proto.inOrdnanceLocker || proto.ordnanceLockerWeight <= 0 || excludeIds.includes(id)) continue;
      result.push({ id, weight: proto.ordnanceLockerWeight, isPrototype: true });
    } else if (WEAPON_DEFS[id].rarityWeight > 0) {
      result.push({ id, weight: WEAPON_DEFS[id].rarityWeight, isPrototype: false });
    }
  }
  return result;
}

export function getOrdnanceDisplayPoolIds(): WeaponId[] {
  return ALL_WEAPON_IDS.filter((id) => {
    const proto = getPrototypeConfig(id);
    if (proto) return proto.inOrdnanceLocker && proto.ordnanceLockerWeight > 0;
    return WEAPON_DEFS[id].rarityWeight > 0;
  });
}

export function rollOrdnanceWeapon(excludeIds: WeaponId[]): WeaponId {
  const candidates = getOrdnancePoolWeights(excludeIds);
  if (candidates.length === 0) return 'vanguard_ar15';
  let total = 0;
  for (const c of candidates) total += c.weight;
  let r = Math.random() * total;
  for (const c of candidates) {
    r -= c.weight;
    if (r <= 0) return c.id;
  }
  return candidates[0].id;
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
export function buildWeaponMesh(id: WeaponId, overclocked: boolean, includeHands = false): THREE.Group {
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
    includeHands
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
