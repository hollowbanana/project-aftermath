/**
 * Centralized Enemy Balancing & Round Progression System for PROJECT AFTERMATH.
 *
 * Single source of truth for:
 * - Standard Zombies, Sprinters, Heavy Containment Subjects (Armored Units),
 *   Experimental Stalkers (Agile Subjects), Ember Hounds (Hellhounds), and Crawlers.
 * - Round difficulty progression curves (wave size, spawn cadence, simultaneous caps,
 *   gradual special-enemy introduction, and Hellhound special round scaling).
 * - Live Developer Mode tuning overrides with one-click reset to defaults.
 */

export type BalanceEnemyKey =
  | 'standard'
  | 'sprinter'
  | 'armored_unit'
  | 'agile_subject'
  | 'ember_hound'
  | 'crawler';

export interface EnemyMultiplierConfig {
  healthMult: number;
  damageMult: number;
  speedMult: number;
  armorMult?: number;
}

export interface EnemyBalanceConfig {
  /** Global round difficulty scaling multiplier (applies to round HP & wave pressure). */
  roundDifficultyScale: number;
  /** Global spawn rate multiplier (>1 spawns faster, <1 spawns slower). */
  spawnFrequencyMult: number;
  /** Maximum simultaneous active enemies on normal rounds (performance-safe cap). */
  maxSimultaneousEnemies: number;
  /** Multiplier for special enemy (Armored + Agile) wave budget and chance. */
  specialEnemyFrequencyMult: number;
  /** Maximum simultaneous Sprinters allowed on the map at once. */
  maxSimultaneousSprintersCap: number;
  /** Multiplier for Hellhound special-round wave size. */
  houndWaveScale: number;
  /** Maximum simultaneous Ember Hounds during a Hellhound round. */
  maxSimultaneousHoundsCap: number;
  /** Explosive crawler transformation probability multiplier (0 = disabled, 1 = default). */
  crawlerTransformChanceMult: number;
  /** Per-enemy live tuning multipliers. */
  enemies: Record<BalanceEnemyKey, EnemyMultiplierConfig>;
}

export interface RoundPlanSummary {
  round: number;
  isSpecialRound: boolean;
  specialRoundIndex: number;
  totalEnemies: number;
  maxSimultaneous: number;
  spawnIntervalSec: number;
  standardHp: number;
  standardSpeed: number;
  standardDamage: number;
  sprinterChance: number;
  maxSimultaneousSprinters: number;
  sprinterSpeed: number;
  sprinterDamage: number;
  armoredCount: number;
  maxSimultaneousArmored: number;
  armoredHp: number;
  armoredArmor: number;
  armoredSpeed: number;
  armoredDamage: number;
  agileCount: number;
  maxSimultaneousAgile: number;
  agileHp: number;
  agileSpeed: number;
  agileDamage: number;
  houndHp: number;
  houndSpeed: number;
  houndDamage: number;
  crawlerSpeed: number;
  crawlerDamage: number;
}

/**
 * Preserved Phase 6.1 baseline balance configuration for before-and-after comparison.
 */
export const BASELINE_PHASE_6_1_CONFIG: Readonly<EnemyBalanceConfig> = Object.freeze({
  roundDifficultyScale: 1.0,
  spawnFrequencyMult: 1.0,
  maxSimultaneousEnemies: 20,
  specialEnemyFrequencyMult: 1.0,
  maxSimultaneousSprintersCap: 5,
  houndWaveScale: 1.0,
  maxSimultaneousHoundsCap: 4,
  crawlerTransformChanceMult: 1.0,
  enemies: Object.freeze({
    standard: Object.freeze({ healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 }),
    sprinter: Object.freeze({ healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 }),
    armored_unit: Object.freeze({ healthMult: 1.0, damageMult: 1.0, speedMult: 1.0, armorMult: 1.0 }),
    agile_subject: Object.freeze({ healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 }),
    ember_hound: Object.freeze({ healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 }),
    crawler: Object.freeze({ healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 }),
  }),
});

export function createDefaultBalanceConfig(): EnemyBalanceConfig {
  return {
    roundDifficultyScale: 1.0,
    spawnFrequencyMult: 1.0,
    maxSimultaneousEnemies: 24,
    specialEnemyFrequencyMult: 1.0,
    maxSimultaneousSprintersCap: 5,
    houndWaveScale: 1.0,
    maxSimultaneousHoundsCap: 4,
    crawlerTransformChanceMult: 1.0,
    enemies: {
      standard: { healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 },
      sprinter: { healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 },
      armored_unit: { healthMult: 1.0, damageMult: 1.0, speedMult: 1.0, armorMult: 1.0 },
      agile_subject: { healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 },
      ember_hound: { healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 },
      crawler: { healthMult: 1.0, damageMult: 1.0, speedMult: 1.0 },
    },
  };
}

export function cloneBalanceConfig(cfg: EnemyBalanceConfig): EnemyBalanceConfig {
  return {
    ...cfg,
    enemies: {
      standard: { ...cfg.enemies.standard },
      sprinter: { ...cfg.enemies.sprinter },
      armored_unit: { ...cfg.enemies.armored_unit },
      agile_subject: { ...cfg.enemies.agile_subject },
      ember_hound: { ...cfg.enemies.ember_hound },
      crawler: { ...cfg.enemies.crawler },
    },
  };
}

function clamp(v: number, min: number, max: number): number {
  return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min;
}

export type BalanceConfigPatch = Omit<Partial<EnemyBalanceConfig>, 'enemies'> & {
  enemies?: Partial<Record<BalanceEnemyKey, Partial<EnemyMultiplierConfig>>>;
};

export function sanitizeBalanceConfig(
  current: EnemyBalanceConfig,
  partial: BalanceConfigPatch
): EnemyBalanceConfig {
  const next = cloneBalanceConfig(current);
  if (partial.roundDifficultyScale !== undefined) {
    next.roundDifficultyScale = clamp(partial.roundDifficultyScale, 0.25, 3.0);
  }
  if (partial.spawnFrequencyMult !== undefined) {
    next.spawnFrequencyMult = clamp(partial.spawnFrequencyMult, 0.25, 3.0);
  }
  if (partial.maxSimultaneousEnemies !== undefined) {
    next.maxSimultaneousEnemies = Math.round(clamp(partial.maxSimultaneousEnemies, 4, 32));
  }
  if (partial.specialEnemyFrequencyMult !== undefined) {
    next.specialEnemyFrequencyMult = clamp(partial.specialEnemyFrequencyMult, 0, 3.0);
  }
  if (partial.maxSimultaneousSprintersCap !== undefined) {
    next.maxSimultaneousSprintersCap = Math.round(clamp(partial.maxSimultaneousSprintersCap, 0, 12));
  }
  if (partial.houndWaveScale !== undefined) {
    next.houndWaveScale = clamp(partial.houndWaveScale, 0.4, 2.5);
  }
  if (partial.maxSimultaneousHoundsCap !== undefined) {
    next.maxSimultaneousHoundsCap = Math.round(clamp(partial.maxSimultaneousHoundsCap, 1, 8));
  }
  if (partial.crawlerTransformChanceMult !== undefined) {
    next.crawlerTransformChanceMult = clamp(partial.crawlerTransformChanceMult, 0, 2.5);
  }
  if (partial.enemies) {
    const keys: BalanceEnemyKey[] = [
      'standard',
      'sprinter',
      'armored_unit',
      'agile_subject',
      'ember_hound',
      'crawler',
    ];
    for (const k of keys) {
      const p = partial.enemies[k];
      if (!p) continue;
      if (p.healthMult !== undefined) next.enemies[k].healthMult = clamp(p.healthMult, 0.2, 4.0);
      if (p.damageMult !== undefined) next.enemies[k].damageMult = clamp(p.damageMult, 0.2, 4.0);
      if (p.speedMult !== undefined) next.enemies[k].speedMult = clamp(p.speedMult, 0.25, 2.5);
      if (k === 'armored_unit' && p.armorMult !== undefined) {
        next.enemies[k].armorMult = clamp(p.armorMult, 0.1, 4.0);
      }
    }
  }
  return next;
}

// ============================================================================
// CORE SCALING FORMULAS
// ============================================================================

/**
 * Standard Zombie base health curve:
 * - R1–R9: 150 + (round - 1) * 100 (150, 250, 350, ..., 950)
 * - R10+: 950 * 1.10^(round - 9) (1045 at R10, 1683 at R15, 2710 at R20)
 */
export function computeStandardHealth(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  const base = r <= 9 ? 150 + (r - 1) * 100 : 950 * Math.pow(1.10, r - 9);
  return Math.max(10, Math.round(base * cfg.roundDifficultyScale * cfg.enemies.standard.healthMult));
}

export function computeSprinterHealth(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  // Sprinters share standard durability curve scaled by their dedicated multiplier
  const base = r <= 9 ? 150 + (r - 1) * 100 : 950 * Math.pow(1.10, r - 9);
  return Math.max(10, Math.round(base * 0.92 * cfg.roundDifficultyScale * cfg.enemies.sprinter.healthMult));
}

/**
 * Heavy Containment Subject (Armored Unit) health & armor:
 * Meaningful armor durability without becoming overly spongey; vulnerable areas bypass armor.
 */
export function computeArmoredHealth(round: number, cfg: EnemyBalanceConfig): number {
  const stdBase = computeStandardHealth(round, { ...cfg, enemies: { ...cfg.enemies, standard: { ...cfg.enemies.standard, healthMult: 1.0 } } });
  const raw = stdBase * 2.1 + 260 * cfg.roundDifficultyScale;
  return Math.max(50, Math.round(raw * cfg.enemies.armored_unit.healthMult));
}

export function computeArmoredArmor(round: number, cfg: EnemyBalanceConfig): number {
  const stdBase = computeStandardHealth(round, { ...cfg, enemies: { ...cfg.enemies, standard: { ...cfg.enemies.standard, healthMult: 1.0 } } });
  const raw = stdBase * 1.25 + 220 * cfg.roundDifficultyScale;
  const armorMult = cfg.enemies.armored_unit.armorMult ?? 1.0;
  return Math.max(0, Math.round(raw * armorMult));
}

/**
 * Experimental Stalker (Agile Test Subject) health:
 * Leaner agile threat — slightly less durable than a late-round heavy, rewarding quick target acquisition.
 */
export function computeAgileHealth(round: number, cfg: EnemyBalanceConfig): number {
  const stdBase = computeStandardHealth(round, { ...cfg, enemies: { ...cfg.enemies, standard: { ...cfg.enemies.standard, healthMult: 1.0 } } });
  const raw = stdBase * 0.92 + 45 * cfg.roundDifficultyScale;
  return Math.max(30, Math.round(raw * cfg.enemies.agile_subject.healthMult));
}

/**
 * Ember Hound (Hellhound) health across special rounds:
 * - SR1 (R5): 160 HP
 * - SR2 (R9-10): 340 HP
 * - SR3 (R14-15): 600 HP
 * - SR4+: 600 * 1.25^(idx - 3)
 */
export function computeEmberHoundHealth(specialRoundIndex: number, cfg: EnemyBalanceConfig): number {
  const idx = Math.max(1, Math.floor(specialRoundIndex));
  let base: number;
  if (idx === 1) base = 160;
  else if (idx === 2) base = 340;
  else if (idx === 3) base = 600;
  else base = 600 * Math.pow(1.25, idx - 3);
  return Math.max(25, Math.round(base * cfg.roundDifficultyScale * cfg.enemies.ember_hound.healthMult));
}

// ============================================================================
// MOVEMENT SPEEDS (m/s) — Player walk ~4.5 m/s, sprint ~7.2 m/s
// ============================================================================

export function computeStandardSpeedBase(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  // Approachable shambling on R1 (1.15 m/s), smooth ramp (+0.095/round) capped at 2.30 m/s
  const base = Math.min(2.30, 1.15 + (r - 1) * 0.095);
  return clamp(base * cfg.enemies.standard.speedMult, 0.45, 5.2);
}

export function computeSprinterSpeedBase(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  // Distinct brisk run starting at 2.55 m/s on R2, capped at 3.75 m/s (well below player sprint)
  const base = Math.min(3.75, 2.45 + Math.max(0, r - 1) * 0.10);
  return clamp(base * cfg.enemies.sprinter.speedMult, 0.8, 6.2);
}

export function computeCrawlerSpeedBase(cfg: EnemyBalanceConfig): number {
  // Permanently slow ground-level drag speed regardless of round
  return clamp(0.74 * cfg.enemies.crawler.speedMult, 0.30, 1.85);
}

export function computeArmoredSpeedBase(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  const base = Math.min(1.88, 1.32 + Math.max(0, r - 6) * 0.04);
  return clamp(base * cfg.enemies.armored_unit.speedMult, 0.5, 3.8);
}

export function computeAgileSpeedBase(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  const base = Math.min(4.90, 3.85 + Math.max(0, r - 4) * 0.08);
  return clamp(base * cfg.enemies.agile_subject.speedMult, 1.0, 6.4);
}

export function computeEmberHoundSpeedBase(specialRoundIndex: number, cfg: EnemyBalanceConfig): number {
  const idx = Math.max(1, Math.floor(specialRoundIndex));
  const base = Math.min(6.15, 5.0 + (idx - 1) * 0.22);
  return clamp(base * cfg.enemies.ember_hound.speedMult, 1.5, 6.85);
}

// ============================================================================
// ATTACK DAMAGE & COOLDOWNS
// ============================================================================

export function computeEnemyAttackDamage(
  key: BalanceEnemyKey,
  specialRoundIndex: number,
  cfg: EnemyBalanceConfig
): number {
  let base: number;
  switch (key) {
    case 'standard':
      base = 34;
      break;
    case 'sprinter':
      base = 28;
      break;
    case 'crawler':
      base = 22;
      break;
    case 'armored_unit':
      base = 48;
      break;
    case 'agile_subject':
      base = 28;
      break;
    case 'ember_hound':
      base = Math.min(38, 26 + Math.max(0, specialRoundIndex - 1) * 3);
      break;
  }
  return Math.max(5, Math.round(base * cfg.enemies[key].damageMult));
}

// ============================================================================
// ROUND PROGRESSION, SPRINTER FREQUENCY & SPECIAL ENEMY BUDGETING
// ============================================================================

/**
 * Sprinter roll probability for normal window spawns:
 * - R1: 0% (pure standard walkers teach core mechanics)
 * - R2: 6%
 * - R3: 12%
 * - R4+: smoothly +3.5%/round up to 36% cap (standard walkers always remain the clear majority)
 */
export function computeSprinterChance(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  if (r <= 1) return 0;
  let base: number;
  if (r === 2) base = 0.06;
  else if (r === 3) base = 0.12;
  else base = Math.min(0.36, 0.12 + (r - 3) * 0.035);
  return clamp(base * Math.sqrt(cfg.roundDifficultyScale), 0, 0.65);
}

/**
 * Caps simultaneous Sprinters so players are never swarmed by a large pack of fast zombies.
 */
export function computeMaxSimultaneousSprinters(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  if (r <= 1 || cfg.maxSimultaneousSprintersCap <= 0) return 0;
  let naturalCap: number;
  if (r <= 3) naturalCap = 2;
  else if (r <= 6) naturalCap = 3;
  else if (r <= 10) naturalCap = 4;
  else naturalCap = 5;
  return Math.min(cfg.maxSimultaneousSprintersCap, naturalCap);
}

/**
 * Smooth wave sizing for normal rounds (no sudden spikes):
 * R1: 6, R2: 9, R3: 12, R4: 16, R6: 23, R8: 31, R10: 39, R15: 58, R20: 77 (capped at 96)
 */
export function computeNormalRoundTotalEnemies(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  const base = r <= 3 ? 6 + (r - 1) * 3 : Math.min(96, Math.round(12 + (r - 3) * 3.8));
  return Math.max(4, Math.min(120, Math.round(base * Math.pow(cfg.roundDifficultyScale, 0.45))));
}

/**
 * Performance-safe simultaneous enemy cap on normal rounds.
 * Scales smoothly from 8 on R1 to 13 on R5, 19 on R10, and 24 on R14+.
 */
export function computeMaxSimultaneousNormal(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  const natural = Math.min(24, 7 + Math.floor(r * 1.25));
  return Math.max(4, Math.min(cfg.maxSimultaneousEnemies, Math.round(natural * (cfg.maxSimultaneousEnemies / 24))));
}

/**
 * Spawn interval (seconds) on normal rounds.
 */
export function computeNormalSpawnInterval(round: number, cfg: EnemyBalanceConfig): number {
  const r = Math.max(1, Math.floor(round));
  const base = Math.max(0.70, 2.30 - (r - 1) * 0.11);
  return clamp(base / cfg.spawnFrequencyMult, 0.30, 5.0);
}

/**
 * Special enemy wave counts & simultaneous caps for normal rounds.
 * Keeps standard zombies >= 78% of normal waves and introduces specials gradually:
 * - Experimental Stalker (Agile): introduced at R4 (1 unit), scales gently up to 4 (max 2 active)
 * - Heavy Containment Subject (Armored): introduced at R7 (1 unit), scales gently up to 3 (max 1 active R7-11, max 2 R12+)
 */
export function computeSpecialRoundBudget(
  round: number,
  totalWaveEnemies: number,
  cfg: EnemyBalanceConfig
): {
  armoredCount: number;
  maxSimultaneousArmored: number;
  agileCount: number;
  maxSimultaneousAgile: number;
} {
  const r = Math.max(1, Math.floor(round));
  const freq = cfg.specialEnemyFrequencyMult;
  if (freq <= 0) {
    return { armoredCount: 0, maxSimultaneousArmored: 0, agileCount: 0, maxSimultaneousAgile: 0 };
  }

  // Never exceed 22% of normal wave (unless Dev Mode cranks specialEnemyFrequencyMult > 1.5)
  const maxSpecialFraction = Math.min(0.45, 0.22 * Math.max(1, freq));
  const maxSpecialBudget = Math.floor(totalWaveEnemies * maxSpecialFraction);

  const rawArmored = r >= 7 ? Math.min(3, 1 + Math.floor((r - 7) / 4)) : 0;
  const rawAgile = r >= 4 ? Math.min(4, 1 + Math.floor((r - 4) / 3)) : 0;

  const armoredCount = Math.min(maxSpecialBudget, Math.round(rawArmored * freq));
  const agileCount = Math.min(Math.max(0, maxSpecialBudget - armoredCount), Math.round(rawAgile * freq));

  const maxSimultaneousArmored = armoredCount > 0 ? (r >= 12 ? 2 : 1) : 0;
  const maxSimultaneousAgile = agileCount > 0 ? (r >= 8 ? 2 : 1) : 0;

  return {
    armoredCount,
    maxSimultaneousArmored,
    agileCount,
    maxSimultaneousAgile,
  };
}

/**
 * Ember Hound special-round wave count, simultaneous cap, and spawn cadence.
 */
export function computeHoundRoundPlan(
  specialRoundIndex: number,
  cfg: EnemyBalanceConfig
): {
  totalHounds: number;
  maxSimultaneousHounds: number;
  spawnIntervalSec: number;
} {
  const idx = Math.max(1, Math.floor(specialRoundIndex));
  const rawTotal = Math.min(16, 6 + (idx - 1) * 3);
  const totalHounds = Math.max(3, Math.min(24, Math.round(rawTotal * cfg.houndWaveScale)));
  const naturalSim = idx === 1 ? 2 : idx <= 3 ? 3 : 4;
  const maxSimultaneousHounds = Math.max(1, Math.min(cfg.maxSimultaneousHoundsCap, naturalSim));
  const baseInterval = Math.max(1.35, 2.40 - (idx - 1) * 0.22);
  const spawnIntervalSec = clamp(baseInterval / cfg.spawnFrequencyMult, 0.55, 5.0);
  return { totalHounds, maxSimultaneousHounds, spawnIntervalSec };
}

/**
 * Builds a complete human-readable & telemetry-friendly summary of any round's balanced stats.
 */
export function computeRoundPlanSummary(
  round: number,
  isSpecialRound: boolean,
  specialRoundIndex: number,
  cfg: EnemyBalanceConfig
): RoundPlanSummary {
  const r = Math.max(1, Math.floor(round));
  const srIdx = Math.max(1, Math.floor(specialRoundIndex || Math.max(1, Math.floor(r / 5))));
  const houndPlan = computeHoundRoundPlan(srIdx, cfg);
  const normalTotal = computeNormalRoundTotalEnemies(r, cfg);
  const specials = computeSpecialRoundBudget(r, normalTotal, cfg);

  return {
    round: r,
    isSpecialRound,
    specialRoundIndex: srIdx,
    totalEnemies: isSpecialRound ? houndPlan.totalHounds : normalTotal,
    maxSimultaneous: isSpecialRound
      ? houndPlan.maxSimultaneousHounds
      : computeMaxSimultaneousNormal(r, cfg),
    spawnIntervalSec: Number(
      (isSpecialRound ? houndPlan.spawnIntervalSec : computeNormalSpawnInterval(r, cfg)).toFixed(2)
    ),
    standardHp: computeStandardHealth(r, cfg),
    standardSpeed: Number(computeStandardSpeedBase(r, cfg).toFixed(2)),
    standardDamage: computeEnemyAttackDamage('standard', srIdx, cfg),
    sprinterChance: Number(computeSprinterChance(r, cfg).toFixed(3)),
    maxSimultaneousSprinters: computeMaxSimultaneousSprinters(r, cfg),
    sprinterSpeed: Number(computeSprinterSpeedBase(r, cfg).toFixed(2)),
    sprinterDamage: computeEnemyAttackDamage('sprinter', srIdx, cfg),
    armoredCount: isSpecialRound ? 0 : specials.armoredCount,
    maxSimultaneousArmored: isSpecialRound ? 0 : specials.maxSimultaneousArmored,
    armoredHp: computeArmoredHealth(r, cfg),
    armoredArmor: computeArmoredArmor(r, cfg),
    armoredSpeed: Number(computeArmoredSpeedBase(r, cfg).toFixed(2)),
    armoredDamage: computeEnemyAttackDamage('armored_unit', srIdx, cfg),
    agileCount: isSpecialRound ? 0 : specials.agileCount,
    maxSimultaneousAgile: isSpecialRound ? 0 : specials.maxSimultaneousAgile,
    agileHp: computeAgileHealth(r, cfg),
    agileSpeed: Number(computeAgileSpeedBase(r, cfg).toFixed(2)),
    agileDamage: computeEnemyAttackDamage('agile_subject', srIdx, cfg),
    houndHp: computeEmberHoundHealth(srIdx, cfg),
    houndSpeed: Number(computeEmberHoundSpeedBase(srIdx, cfg).toFixed(2)),
    houndDamage: computeEnemyAttackDamage('ember_hound', srIdx, cfg),
    crawlerSpeed: Number(computeCrawlerSpeedBase(cfg).toFixed(2)),
    crawlerDamage: computeEnemyAttackDamage('crawler', srIdx, cfg),
  };
}
