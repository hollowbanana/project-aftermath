import * as THREE from 'three';
import {
  MeleeWeaponDef,
  MeleeWeaponId,
  OverclockEffect,
  WeaponDef,
  WeaponFireMode,
  WeaponId,
  WeaponInstance,
} from './types';
import { PROTOTYPE_REGISTRY, getPrototypeConfig, isPrototypeWeapon } from './prototypes';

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
    overclockedName: 'Vortex Pulse Pistol – Overdrive',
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
      name: 'Vortex Pulse Pistol – Overdrive',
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
 * Builds a clean, distinct 3D weapon mesh for both the first-person viewmodel
 * and the Ordnance Locker / Fabrication Pedestal floating weapon preview.
 */
export function buildWeaponMesh(id: WeaponId, overclocked: boolean): THREE.Group {
  const g = new THREE.Group();
  const def = WEAPON_DEFS[id];
  const protoCfg = isPrototypeWeapon(id) ? PROTOTYPE_REGISTRY[id] : null;

  const gunMetal = new THREE.MeshStandardMaterial({
    color: overclocked ? 0x455872 : protoCfg ? 0x3f4a58 : 0x545d68,
    roughness: overclocked ? 0.25 : 0.36,
    metalness: protoCfg ? 0.64 : 0.52,
  });
  const darkPolymer = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.62,
    metalness: 0.24,
  });
  const accentColor = overclocked
    ? def.overclock.tracerColor
    : protoCfg
    ? protoCfg.accentColor
    : 0x7a8592;
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.26,
    metalness: 0.58,
    emissive: overclocked || protoCfg ? accentColor : 0x000000,
    emissiveIntensity: overclocked ? 1.55 : protoCfg ? 1.35 : 0,
  });
  const sightMat = new THREE.MeshStandardMaterial({
    color: protoCfg ? accentColor : 0x55ff88,
    emissive: protoCfg ? accentColor : 0x33ee66,
    emissiveIntensity: 1.7,
  });

  const addPart = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    m.rotation.z = rz;
    g.add(m);
    return m;
  };

  if (def.category === 'pistol') {
    const isBurst = id === 'burst_pistol';
    addPart(new THREE.BoxGeometry(0.052, 0.068, isBurst ? 0.32 : 0.28), gunMetal, 0, 0.02, -0.05); // slide
    addPart(new THREE.BoxGeometry(0.044, 0.042, isBurst ? 0.26 : 0.22), darkPolymer, 0, -0.02, -0.03); // frame
    addPart(new THREE.BoxGeometry(0.042, isBurst ? 0.16 : 0.13, 0.07), darkPolymer, 0, -0.095, 0.06, 0.22); // grip
    addPart(new THREE.CylinderGeometry(0.011, 0.011, isBurst ? 0.09 : 0.06, 8), gunMetal, 0, 0.022, isBurst ? -0.23 : -0.19, Math.PI / 2);
    if (isBurst) {
      addPart(new THREE.BoxGeometry(0.048, 0.036, 0.055), accentMat, 0, 0.02, -0.22); // compensator
      addPart(new THREE.BoxGeometry(0.034, 0.024, 0.05), darkPolymer, 0, 0.062, -0.02); // micro reflex
    }
    addPart(new THREE.BoxGeometry(0.012, 0.014, 0.012), sightMat, 0, 0.064, -0.16);
    if (overclocked) {
      addPart(new THREE.BoxGeometry(0.056, 0.012, 0.24), accentMat, 0, 0.025, -0.05);
    }
  } else if (def.category === 'shotgun') {
    const isSweeper = id === 'sweeper_shotgun';
    if (isSweeper) {
      // Tactical Auto-Shotgun with cylindrical drum mag
      addPart(new THREE.BoxGeometry(0.078, 0.092, 0.34), gunMetal, 0, 0.015, -0.02); // heavy receiver
      addPart(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 10), gunMetal, 0, 0.034, -0.34, Math.PI / 2); // barrel
      addPart(new THREE.BoxGeometry(0.072, 0.068, 0.24), darkPolymer, 0, 0.012, -0.28); // ventilated shroud
      addPart(new THREE.CylinderGeometry(0.072, 0.072, 0.095, 14), darkPolymer, 0, -0.088, -0.10, Math.PI / 2); // drum mag
      addPart(new THREE.CylinderGeometry(0.058, 0.058, 0.10, 12), accentMat, 0, -0.088, -0.10, Math.PI / 2); // drum trim
      addPart(new THREE.BoxGeometry(0.048, 0.11, 0.062), darkPolymer, 0, -0.08, 0.10, 0.20); // pistol grip
      addPart(new THREE.BoxGeometry(0.058, 0.092, 0.22), darkPolymer, 0, -0.015, 0.26); // stock
      addPart(new THREE.BoxGeometry(0.016, 0.016, 0.016), sightMat, 0, 0.074, -0.14);
    } else {
      // Breacher Pump-Action Shotgun
      addPart(new THREE.BoxGeometry(0.065, 0.082, 0.26), gunMetal, 0, 0.01, 0.02); // receiver
      addPart(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 10), gunMetal, 0, 0.032, -0.34, Math.PI / 2); // barrel
      addPart(new THREE.CylinderGeometry(0.015, 0.015, 0.46, 10), darkPolymer, 0, -0.008, -0.29, Math.PI / 2); // mag tube
      addPart(new THREE.BoxGeometry(0.068, 0.055, 0.20), accentMat, 0, -0.012, -0.26); // pump forend
      addPart(new THREE.BoxGeometry(0.054, 0.09, 0.24), darkPolymer, 0, -0.03, 0.24, 0.12); // stock
      addPart(new THREE.BoxGeometry(0.014, 0.014, 0.014), sightMat, 0, 0.056, -0.58);
    }
  } else if (def.category === 'smg') {
    addPart(new THREE.BoxGeometry(0.062, 0.082, 0.34), gunMetal, 0, 0.015, -0.04); // receiver
    addPart(new THREE.CylinderGeometry(0.013, 0.013, 0.18, 8), gunMetal, 0, 0.02, -0.28, Math.PI / 2); // barrel
    addPart(new THREE.BoxGeometry(0.036, 0.18, 0.045), darkPolymer, 0, -0.11, -0.11, -0.12); // stick mag
    addPart(new THREE.BoxGeometry(0.044, 0.11, 0.06), darkPolymer, 0, -0.08, 0.07, 0.2); // grip
    addPart(new THREE.BoxGeometry(0.068, 0.018, 0.22), accentMat, 0, 0.062, -0.05); // top rail
    addPart(new THREE.BoxGeometry(0.012, 0.016, 0.012), sightMat, 0, 0.078, -0.15);
  } else if (def.category === 'sniper') {
    const isBolt = id === 'valkyrie_sniper';
    addPart(new THREE.BoxGeometry(0.068, 0.088, isBolt ? 0.40 : 0.36), gunMetal, 0, 0.01, -0.02); // receiver
    addPart(new THREE.CylinderGeometry(isBolt ? 0.018 : 0.014, isBolt ? 0.020 : 0.016, isBolt ? 0.76 : 0.64, 10), gunMetal, 0, 0.028, isBolt ? -0.52 : -0.46, Math.PI / 2); // long barrel
    if (isBolt) {
      addPart(new THREE.BoxGeometry(0.058, 0.036, 0.075), accentMat, 0, 0.028, -0.90); // heavy muzzle brake
      addPart(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8), accentMat, 0.048, 0.02, 0.04, 0); // bolt handle
    }
    addPart(new THREE.BoxGeometry(0.060, 0.056, 0.34), darkPolymer, 0, 0.0, -0.28); // handguard
    addPart(new THREE.CylinderGeometry(isBolt ? 0.030 : 0.024, isBolt ? 0.034 : 0.028, isBolt ? 0.32 : 0.26, 12), darkPolymer, 0, 0.095, -0.06, Math.PI / 2); // optic scope
    addPart(new THREE.CylinderGeometry(isBolt ? 0.025 : 0.020, isBolt ? 0.025 : 0.020, 0.02, 12), accentMat, 0, 0.095, isBolt ? -0.22 : -0.18, Math.PI / 2); // lens ring
    addPart(new THREE.BoxGeometry(0.044, 0.12, 0.08), darkPolymer, 0, -0.09, -0.06); // box mag
    addPart(new THREE.BoxGeometry(0.054, 0.098, 0.30), darkPolymer, 0, -0.015, 0.28); // stock
  } else if (def.category === 'lmg') {
    addPart(new THREE.BoxGeometry(0.092, 0.105, 0.44), gunMetal, 0, 0.015, -0.04); // heavy body
    addPart(new THREE.CylinderGeometry(0.020, 0.020, 0.50, 10), gunMetal, 0, 0.03, -0.45, Math.PI / 2); // heavy barrel
    addPart(new THREE.BoxGeometry(0.085, 0.072, 0.26), accentMat, 0, 0.01, -0.32); // perforated shroud
    addPart(new THREE.CylinderGeometry(0.068, 0.068, 0.13, 12), darkPolymer, 0, -0.095, -0.08, 0); // drum mag
    addPart(new THREE.BoxGeometry(0.055, 0.11, 0.065), darkPolymer, 0, -0.085, 0.12, 0.18); // grip
    addPart(new THREE.BoxGeometry(0.068, 0.10, 0.24), darkPolymer, 0, -0.01, 0.28); // stock
    addPart(new THREE.BoxGeometry(0.016, 0.016, 0.016), sightMat, 0, 0.08, -0.22);
  } else if (def.category === 'plasma') {
    // Prototype Plasma Carbine / ARC-PLASMA OMEGA
    const coilMat = new THREE.MeshStandardMaterial({
      color: overclocked ? 0xd980ff : 0x38f2ff,
      emissive: overclocked ? 0xb85cff : 0x22d8ff,
      emissiveIntensity: overclocked ? 2.4 : 1.7,
      roughness: 0.16,
      metalness: 0.65,
    });
    addPart(new THREE.BoxGeometry(0.076, 0.095, 0.44), gunMetal, 0, 0.015, -0.08);
    addPart(new THREE.BoxGeometry(0.086, 0.030, 0.36), accentMat, 0, 0.032, -0.25); // upper plasma rails
    const core = addPart(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 12), coilMat, 0, 0.01, -0.15, Math.PI / 2);
    core.name = 'ProtoCore';
    const ring1 = addPart(new THREE.TorusGeometry(0.044, 0.007, 8, 16), coilMat, 0, 0.02, -0.38);
    ring1.name = 'ProtoRing1';
    addPart(new THREE.BoxGeometry(0.046, 0.12, 0.06), darkPolymer, 0, -0.085, 0.08, 0.2);
    addPart(new THREE.BoxGeometry(0.056, 0.09, 0.22), darkPolymer, 0, -0.01, 0.24);
    addPart(new THREE.BoxGeometry(0.022, 0.022, 0.012), sightMat, 0, 0.078, -0.12);
    if (overclocked) {
      // ARC-PLASMA OMEGA: dual glowing arc-conduit fins & secondary harmonic ring
      const finL = addPart(new THREE.BoxGeometry(0.014, 0.042, 0.34), coilMat, -0.056, 0.026, -0.26, 0, 0.22);
      finL.name = 'OverclockFinL';
      const finR = addPart(new THREE.BoxGeometry(0.014, 0.042, 0.34), coilMat, 0.056, 0.026, -0.26, 0, -0.22);
      finR.name = 'OverclockFinR';
      const ring2 = addPart(new THREE.TorusGeometry(0.052, 0.008, 8, 16), accentMat, 0, 0.02, -0.46);
      ring2.name = 'ProtoRing2';
    }
  } else if (def.category === 'cryo') {
    // Cryo-Vortex Projector / ABSOLUTE ZERO CORE
    const frostMat = new THREE.MeshStandardMaterial({
      color: overclocked ? 0xe8ffff : 0x9cf2ff,
      emissive: overclocked ? 0x72f8ff : 0x2cc8ee,
      emissiveIntensity: overclocked ? 2.2 : 1.45,
      roughness: 0.15,
      metalness: 0.38,
    });
    addPart(new THREE.BoxGeometry(0.088, 0.102, 0.38), gunMetal, 0, 0.015, -0.04); // main cryo chassis
    addPart(new THREE.CylinderGeometry(0.036, 0.044, 0.28, 12), darkPolymer, 0, 0.024, -0.30, Math.PI / 2); // emitter shroud
    addPart(new THREE.CylinderGeometry(0.056, 0.034, 0.11, 12), accentMat, 0, 0.024, -0.47, Math.PI / 2); // flared cryo nozzle
    const ring1 = addPart(new THREE.TorusGeometry(0.050, 0.009, 8, 16), frostMat, 0, 0.024, -0.43);
    ring1.name = 'ProtoRing1';
    const ring2 = addPart(new THREE.TorusGeometry(0.042, 0.008, 8, 16), frostMat, 0, 0.024, -0.32);
    ring2.name = 'ProtoRing2';
    // Dual pressurized liquid-nitrogen side canisters
    const canL = addPart(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 10), frostMat, -0.062, -0.008, -0.12, Math.PI / 2);
    canL.name = 'ProtoCanL';
    const canR = addPart(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 10), frostMat, 0.062, -0.008, -0.12, Math.PI / 2);
    canR.name = 'ProtoCanR';
    // Rotating frost crystal core inside emitter mouth
    const core = addPart(new THREE.OctahedronGeometry(0.026, 0), frostMat, 0, 0.024, -0.46);
    core.name = 'ProtoCore';
    addPart(new THREE.BoxGeometry(0.048, 0.12, 0.062), darkPolymer, 0, -0.085, 0.08, 0.22); // grip
    addPart(new THREE.BoxGeometry(0.060, 0.095, 0.22), darkPolymer, 0, -0.01, 0.24); // stock
    addPart(new THREE.BoxGeometry(0.030, 0.022, 0.018), sightMat, 0, 0.082, -0.12); // holo cryo sight
    if (overclocked) {
      // ABSOLUTE ZERO CORE: triple crystalline thermal fins + radiant emitter halo
      addPart(new THREE.BoxGeometry(0.012, 0.038, 0.26), frostMat, -0.058, 0.052, -0.34, 0, 0.45);
      addPart(new THREE.BoxGeometry(0.012, 0.038, 0.26), frostMat, 0.058, 0.052, -0.34, 0, -0.45);
      addPart(new THREE.TorusGeometry(0.064, 0.007, 8, 18), frostMat, 0, 0.024, -0.50);
    }
  } else if (def.category === 'singularity') {
    // Singularity Rift Launcher / EVENT HORIZON MK-II
    const voidCoreMat = new THREE.MeshStandardMaterial({
      color: 0x160422,
      emissive: overclocked ? 0xff44e8 : 0x9c32ff,
      emissiveIntensity: overclocked ? 2.9 : 2.1,
      roughness: 0.10,
      metalness: 0.88,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: overclocked ? 0xffd85c : 0xe6b84c,
      emissive: overclocked ? 0xc88a18 : 0x000000,
      emissiveIntensity: overclocked ? 0.65 : 0,
      roughness: 0.25,
      metalness: 0.85,
    });
    addPart(new THREE.BoxGeometry(0.098, 0.115, 0.42), gunMetal, 0, 0.015, -0.02); // heavy containment body
    addPart(new THREE.BoxGeometry(0.11, 0.022, 0.34), goldTrimMat, 0, 0.072, -0.06); // top stabilizer rail
    // 3 Magnetic accelerator rings along barrel (animated spin)
    const ring1 = addPart(new THREE.TorusGeometry(0.056, 0.010, 8, 18), accentMat, 0, 0.024, -0.26);
    ring1.name = 'ProtoRing1';
    const ring2 = addPart(new THREE.TorusGeometry(0.064, 0.010, 8, 18), accentMat, 0, 0.024, -0.37);
    ring2.name = 'ProtoRing2';
    const ring3 = addPart(new THREE.TorusGeometry(0.056, 0.009, 8, 18), goldTrimMat, 0, 0.024, -0.47);
    ring3.name = 'ProtoRing3';
    // Triple containment prongs framing the floating singularity core
    addPart(new THREE.BoxGeometry(0.018, 0.018, 0.30), darkPolymer, -0.056, 0.024, -0.38);
    addPart(new THREE.BoxGeometry(0.018, 0.018, 0.30), darkPolymer, 0.056, 0.024, -0.38);
    addPart(new THREE.BoxGeometry(0.018, 0.018, 0.30), darkPolymer, 0, -0.036, -0.38);
    // Hovering gravity-well singularity orb inside the prongs
    const core = addPart(new THREE.OctahedronGeometry(overclocked ? 0.042 : 0.034, 1), voidCoreMat, 0, 0.024, -0.42);
    core.name = 'ProtoCore';
    // Rear battery pack, grip, stock, and sight
    addPart(new THREE.BoxGeometry(0.052, 0.125, 0.066), darkPolymer, 0, -0.088, 0.10, 0.2);
    addPart(new THREE.BoxGeometry(0.074, 0.105, 0.24), darkPolymer, 0, -0.005, 0.26);
    addPart(new THREE.BoxGeometry(0.026, 0.022, 0.016), sightMat, 0, 0.095, -0.14);
    if (overclocked) {
      // EVENT HORIZON MK-II: outer accretion halo & dual golden stabilizer vanes
      addPart(new THREE.TorusGeometry(0.078, 0.006, 8, 20), goldTrimMat, 0, 0.024, -0.42, Math.PI / 3, 0);
      addPart(new THREE.BoxGeometry(0.014, 0.048, 0.32), goldTrimMat, -0.068, 0.036, -0.28, 0, 0.3);
      addPart(new THREE.BoxGeometry(0.014, 0.048, 0.32), goldTrimMat, 0.068, 0.036, -0.28, 0, -0.3);
    }
  } else if (def.category === 'vortex_pulse') {
    // Retro-Futuristic Vortex Pulse Pistol / Vortex Pulse Pistol – Overdrive
    const chromeMetal = new THREE.MeshStandardMaterial({
      color: overclocked ? 0x627c7a : 0x9aa6b2,
      roughness: overclocked ? 0.18 : 0.24,
      metalness: 0.86,
    });
    const darkAlloy = new THREE.MeshStandardMaterial({
      color: overclocked ? 0x1b2b28 : 0x2a313a,
      roughness: 0.42,
      metalness: 0.72,
    });
    const emeraldGlow = new THREE.MeshStandardMaterial({
      color: overclocked ? 0x66ffcc : 0x4dff88,
      emissive: overclocked ? 0x00ffaa : 0x22ee66,
      emissiveIntensity: overclocked ? 2.8 : 2.1,
      roughness: 0.14,
      metalness: 0.45,
    });
    const chamberGlass = new THREE.MeshStandardMaterial({
      color: overclocked ? 0x88ffdd : 0x77ffaa,
      emissive: overclocked ? 0x00e899 : 0x1acc55,
      emissiveIntensity: overclocked ? 1.6 : 1.1,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.78,
    });

    // Tapered retro-futuristic metallic body & lower frame
    addPart(new THREE.CylinderGeometry(0.034, 0.044, 0.24, 14), chromeMetal, 0, 0.024, -0.04, Math.PI / 2);
    addPart(new THREE.BoxGeometry(0.062, 0.044, 0.20), darkAlloy, 0, -0.012, -0.02);
    // Tapered emitter barrel cone
    addPart(new THREE.CylinderGeometry(0.016, 0.030, 0.22, 14), chromeMetal, 0, 0.024, -0.26, Math.PI / 2);
    // Three ribbed cooling / accelerator rings along the barrel
    const r1 = addPart(new THREE.TorusGeometry(0.034, 0.006, 8, 18), emeraldGlow, 0, 0.024, -0.19);
    r1.name = 'ProtoRing1';
    const r2 = addPart(new THREE.TorusGeometry(0.029, 0.0055, 8, 18), chromeMetal, 0, 0.024, -0.25);
    r2.name = 'ProtoRing2';
    const r3 = addPart(new THREE.TorusGeometry(0.024, 0.0055, 8, 18), emeraldGlow, 0, 0.024, -0.31);
    r3.name = 'ProtoRing3';

    // Flared retro emitter muzzle dish + glowing energy orb core
    addPart(new THREE.CylinderGeometry(0.030, 0.016, 0.045, 14), darkAlloy, 0, 0.024, -0.38, Math.PI / 2);
    const core = addPart(new THREE.OctahedronGeometry(overclocked ? 0.022 : 0.018, 1), emeraldGlow, 0, 0.024, -0.40);
    core.name = 'ProtoCore';

    // Glowing emerald side conduit rails
    addPart(new THREE.BoxGeometry(0.008, 0.012, 0.24), emeraldGlow, -0.038, 0.022, -0.10);
    addPart(new THREE.BoxGeometry(0.008, 0.012, 0.24), emeraldGlow, 0.038, 0.022, -0.10);

    // Articulated Hinged Top Energy Chamber (animated during reload!)
    const chamberPivot = new THREE.Group();
    chamberPivot.name = 'VortexChamber';
    chamberPivot.position.set(0, 0.052, -0.06);
    const chamberHood = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.026, 0.14), chromeMetal);
    chamberHood.position.set(0, 0.014, 0);
    chamberPivot.add(chamberHood);
    const cell1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 10), emeraldGlow);
    cell1.name = 'VortexCell1';
    cell1.rotation.x = Math.PI / 2;
    cell1.position.set(-0.014, 0.0, 0);
    chamberPivot.add(cell1);
    const cell2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 10), chamberGlass);
    cell2.name = 'VortexCell2';
    cell2.rotation.x = Math.PI / 2;
    cell2.position.set(0.014, 0.0, 0);
    chamberPivot.add(cell2);
    g.add(chamberPivot);

    // Classic retro circular ring rear iron-sight with glowing green center pip
    addPart(new THREE.TorusGeometry(0.022, 0.004, 8, 16), chromeMetal, 0, 0.088, 0.04);
    addPart(new THREE.SphereGeometry(0.005, 8, 8), emeraldGlow, 0, 0.088, 0.04);

    // Ergonomic swept retro grip + glowing pommel charge gauge
    addPart(new THREE.BoxGeometry(0.042, 0.135, 0.066), darkAlloy, 0, -0.095, 0.055, 0.28);
    addPart(new THREE.BoxGeometry(0.046, 0.020, 0.070), chromeMetal, 0, -0.155, 0.075, 0.28);
    addPart(new THREE.BoxGeometry(0.016, 0.014, 0.014), emeraldGlow, 0, 0.024, 0.085); // rear charge meter

    if (overclocked) {
      // Vortex Pulse Pistol – Overdrive: dual glowing accelerator vanes & front overdrive halo
      addPart(new THREE.BoxGeometry(0.010, 0.032, 0.24), emeraldGlow, -0.046, 0.044, -0.20, 0, 0.32);
      addPart(new THREE.BoxGeometry(0.010, 0.032, 0.24), emeraldGlow, 0.046, 0.044, -0.20, 0, -0.32);
      addPart(new THREE.TorusGeometry(0.042, 0.005, 8, 20), emeraldGlow, 0, 0.024, -0.38);
    }
  } else {
    // Assault rifles (Vanguard AR-15 / Phantom Carbine)
    const isPhantom = id === 'phantom_carbine';
    addPart(new THREE.BoxGeometry(0.064, 0.084, 0.34), gunMetal, 0, 0.012, -0.02);
    addPart(new THREE.BoxGeometry(0.058, 0.064, 0.28), isPhantom ? accentMat : darkPolymer, 0, 0.014, -0.28); // handguard
    addPart(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 8), gunMetal, 0, 0.02, -0.48, Math.PI / 2); // barrel
    addPart(new THREE.BoxGeometry(0.038, 0.17, 0.068), darkPolymer, 0, -0.11, -0.10, -0.18); // curved mag
    addPart(new THREE.BoxGeometry(0.044, 0.11, 0.06), darkPolymer, 0, -0.08, 0.09, 0.22); // grip
    addPart(new THREE.BoxGeometry(0.050, 0.095, 0.24), darkPolymer, 0, -0.01, 0.26); // stock
    addPart(new THREE.BoxGeometry(0.036, 0.036, 0.08), darkPolymer, 0, 0.072, -0.04); // reflex sight housing
    addPart(new THREE.BoxGeometry(0.010, 0.010, 0.010), sightMat, 0, 0.074, -0.06); // red/green dot
    if (overclocked) {
      addPart(new THREE.BoxGeometry(0.070, 0.014, 0.30), accentMat, 0, 0.035, -0.22);
    }
  }

  return g;
}

/**
 * Builds a dedicated first-person dual-wield explosive energy pistol viewmodel.
 * Standard variant: PULSE-9 Twin Energy Pistols (amber-cyan plasma emitter rails).
 * Upgraded variant (when starting pistol was Overclocked): HYPERION-X Dual Energy Cores (crimson-gold overcharged coils).
 */
export function buildDualPistolMesh(upgraded: boolean): THREE.Group {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: upgraded ? 0x3b2c32 : 0x35424f,
    roughness: 0.28,
    metalness: 0.78,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x1d2229,
    roughness: 0.68,
    metalness: 0.25,
  });
  const energyColor = upgraded ? 0xff5a1f : 0xffaa2b;
  const secondaryColor = upgraded ? 0xffd24d : 0x38e8ff;
  const energyMat = new THREE.MeshStandardMaterial({
    color: energyColor,
    emissive: energyColor,
    emissiveIntensity: upgraded ? 2.6 : 1.9,
    roughness: 0.16,
    metalness: 0.5,
  });
  const coilMat = new THREE.MeshStandardMaterial({
    color: secondaryColor,
    emissive: secondaryColor,
    emissiveIntensity: upgraded ? 2.0 : 1.5,
    roughness: 0.2,
    metalness: 0.6,
  });

  const buildOne = (name: string, xOffset: number, flashName: string) => {
    const hand = new THREE.Group();
    hand.name = name;
    hand.position.set(xOffset, 0, 0);

    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      hand.add(m);
      return m;
    };

    // Main energy receiver & shroud
    add(new THREE.BoxGeometry(0.056, 0.068, 0.29), bodyMat, 0, 0.02, -0.06);
    add(new THREE.BoxGeometry(0.046, 0.040, 0.24), gripMat, 0, -0.02, -0.04);
    add(new THREE.BoxGeometry(0.042, 0.135, 0.068), gripMat, 0, -0.095, 0.055, 0.24);
    // Twin side plasma rails
    add(new THREE.BoxGeometry(0.010, 0.014, 0.24), energyMat, -0.032, 0.024, -0.08);
    add(new THREE.BoxGeometry(0.010, 0.014, 0.24), energyMat, 0.032, 0.024, -0.08);
    // Top energy cell core
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 10), coilMat, 0, 0.058, -0.04, Math.PI / 2);
    // Forward emitter barrel + accelerator ring
    add(new THREE.CylinderGeometry(0.015, 0.019, 0.12, 10), bodyMat, 0, 0.022, -0.24, Math.PI / 2);
    add(new THREE.TorusGeometry(0.024, 0.0055, 8, 16), energyMat, 0, 0.022, -0.26);
    if (upgraded) {
      add(new THREE.TorusGeometry(0.030, 0.0055, 8, 16), coilMat, 0, 0.022, -0.21);
      add(new THREE.BoxGeometry(0.062, 0.016, 0.08), energyMat, 0, 0.062, -0.18);
    }

    const flash = new THREE.Mesh(
      new THREE.OctahedronGeometry(upgraded ? 0.105 : 0.078, 0),
      new THREE.MeshBasicMaterial({
        color: upgraded ? 0xff6a22 : 0xffbb44,
        transparent: true,
        opacity: 0.94,
      })
    );
    flash.name = flashName;
    flash.position.set(0, 0.024, -0.32);
    flash.visible = false;
    hand.add(flash);

    root.add(hand);
  };

  buildOne('LeftPistol', -0.23, 'LeftMuzzle');
  buildOne('RightPistol', 0.23, 'RightMuzzle');
  return root;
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
