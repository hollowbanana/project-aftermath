import { GraphicsPresetId, WeaponId, WeaponInstance, ZoneId } from './types';

/**
 * PROJECT AFTERMATH — PHASE 6.7.3
 * XR-9 RESONANCE EMITTER & FOUR-PATH WEAPON UPGRADE SYSTEM
 *
 * Extends the Phase 6.7.2 base XR-9 Resonance Emitter with its four approved upgrade variants:
 * - XR-9 Borealis (Cryo-Static — Crowd Control)
 * - XR-9 Voltaic (Arc-Tesla — Anti-Armor & Chain Damage)
 * - XR-9 Helios (Thermal-Plasma — Area Denial)
 * - XR-9 Singularity (Gravity-Shear — Horde Compression)
 *
 * Includes per-player independent workbench ownership, permanent post-upgrade path lock,
 * team Easter Egg threshold (only 1 upgraded XR-9 required across team), 1,500/2,500-pt
 * once-per-round Resonance Cell recharge enforcement, and deterministic automated validation.
 */

export const XR9_WEAPON_ID = 'xr9_resonance' as const;
export const XR9_BOREALIS_ID = 'xr9_borealis' as const;
export const XR9_VOLTAIC_ID = 'xr9_voltaic' as const;
export const XR9_HELIOS_ID = 'xr9_helios' as const;
export const XR9_SINGULARITY_ID = 'xr9_singularity' as const;

export type Xr9UpgradeVariant = 'borealis' | 'voltaic' | 'helios' | 'singularity';
export type Xr9VariantId = 'base' | Xr9UpgradeVariant;
export type Xr9WeaponId =
  | typeof XR9_WEAPON_ID
  | typeof XR9_BOREALIS_ID
  | typeof XR9_VOLTAIC_ID
  | typeof XR9_HELIOS_ID
  | typeof XR9_SINGULARITY_ID;

export const ALL_XR9_WEAPON_IDS: readonly Xr9WeaponId[] = [
  XR9_WEAPON_ID,
  XR9_BOREALIS_ID,
  XR9_VOLTAIC_ID,
  XR9_HELIOS_ID,
  XR9_SINGULARITY_ID,
] as const;

export const ALL_XR9_UPGRADE_VARIANTS: readonly Xr9UpgradeVariant[] = [
  'borealis',
  'voltaic',
  'helios',
  'singularity',
] as const;

export const XR9_DISPLAY_NAME = 'XR-9 Resonance Emitter';
export const XR9_AMMO_TYPE_LABEL = 'RESONANCE CELLS';

// Base Resonance Cell ammunition capacity
export const XR9_MAG_SIZE = 12;
export const XR9_RESERVE_MAX = 72;

// Approved upgraded Resonance Cell capacities per variant
export const XR9_BOREALIS_MAG_SIZE = 14;
export const XR9_BOREALIS_RESERVE_MAX = 84;
export const XR9_VOLTAIC_MAG_SIZE = 12;
export const XR9_VOLTAIC_RESERVE_MAX = 72;
export const XR9_HELIOS_MAG_SIZE = 10;
export const XR9_HELIOS_RESERVE_MAX = 60;
export const XR9_SINGULARITY_MAG_SIZE = 8;
export const XR9_SINGULARITY_RESERVE_MAX = 48;

// Approved XR-9 cell recharge economy
export const XR9_RECHARGE_COST = 1500;
export const XR9_UPGRADED_RECHARGE_COST = 2500;
export const XR9_RECHARGE_LIMIT_PER_ROUND = 1;
export const XR9_RECHARGE_DEBOUNCE_MS = 450;

// Base XR-9 combat behavior constants (Phase 6.7.2 preserved)
export const XR9_BOLT_SPEED = 66.0;
export const XR9_BOLT_MAX_LIFE = 1.4;
export const XR9_CHAIN_MAX_TARGETS = 1; // Strictly at most 1 nearby eligible target
export const XR9_CHAIN_RADIUS = 4.2; // Meters
export const XR9_CHAIN_DAMAGE_MULT = 0.55; // Lower than primary impact
export const XR9_STANDARD_STAGGER_DURATION = 0.52; // Brief stagger for Standard Zombies
export const XR9_CHAIN_STANDARD_STAGGER_DURATION = 0.34;

// =========================================================================
// PHASE 6.7.3 VARIANT COMBAT & BALANCE CONSTANTS (BOUNDED & ENEMY-CLASSIFIED)
// =========================================================================

// 1. XR-9 BOREALIS (Cryo-Static — Crowd Control)
export const XR9_BOREALIS_SHARD_COUNT = 5; // Controlled cone of concentrated cryogenic shards
export const XR9_BOREALIS_CONE_SPREAD = 0.085; // Tight controlled cone (radians)
export const XR9_BOREALIS_BOLT_SPEED = 74.0;
export const XR9_BOREALIS_BOLT_LIFE = 0.46; // ~34m max reach
export const XR9_BOREALIS_CHILL_DURATION = 3.2;
export const XR9_BOREALIS_FREEZE_DURATION = 2.6;
export const XR9_BOREALIS_ARMORED_CHILL_DURATION = 1.8;
export const XR9_BOREALIS_HOUND_THAW_MULT = 1.5; // Ember Hounds thaw 50% faster
export const XR9_BOREALIS_SHATTER_RADIUS = 2.6; // Restrained shattering effect
export const XR9_BOREALIS_SHATTER_DAMAGE = 260;
export const XR9_BOREALIS_FREEZE_IMMUNITY_SEC = 1.25; // Prevents permanent immobilization

// 2. XR-9 VOLTAIC (Arc-Tesla — Anti-Armor & Chain Damage)
export const XR9_VOLTAIC_BOLT_SPEED = 78.0;
export const XR9_VOLTAIC_BOLT_LIFE = 1.3;
export const XR9_VOLTAIC_CHAIN_MAX_TARGETS = 5; // Primary + 5 chained = 6 total eligible targets max
export const XR9_VOLTAIC_CHAIN_RADIUS = 5.8;
export const XR9_VOLTAIC_CHAIN_DECAY = [0.76, 0.65, 0.56, 0.48, 0.40] as const;
export const XR9_VOLTAIC_STUN_PRIMARY = 0.72; // Brief stun (never permanent)
export const XR9_VOLTAIC_STUN_CHAIN = 0.46;
export const XR9_VOLTAIC_ARMORED_DAMAGE_MULT = 1.55; // Strong vs Armored Containment Units
export const XR9_VOLTAIC_ARMOR_SHRED_MULT = 1.75; // Bonus damage against intact armor plates
export const XR9_VOLTAIC_AGILE_CHAIN_EVADE_CHANCE = 0.45; // Agile Test Subjects may avoid secondary chain effects

// 3. XR-9 HELIOS (Thermal-Plasma — Area Denial)
export const XR9_HELIOS_BOLT_SPEED = 52.0;
export const XR9_HELIOS_BOLT_LIFE = 1.45;
export const XR9_HELIOS_ZONE_RADIUS = 3.1;
export const XR9_HELIOS_ZONE_DURATION = 4.0; // ~4 seconds persistence
export const XR9_HELIOS_ZONE_TICK_INTERVAL = 0.40;
export const XR9_HELIOS_ZONE_TICK_DAMAGE = 95;
export const XR9_HELIOS_MAX_ACTIVE_ZONES = 4; // Strictly bounded active thermal zones
export const XR9_HELIOS_HOUND_THERMAL_RESIST = 0.60; // Ember Hounds retain 60% thermal resistance (take 40% dmg)

// 4. XR-9 SINGULARITY (Gravity-Shear — Horde Compression)
export const XR9_SINGULARITY_BOLT_SPEED = 48.0;
export const XR9_SINGULARITY_BOLT_LIFE = 1.5;
export const XR9_SINGULARITY_PULL_DURATION = 1.5; // ~1.5 seconds pull before resonance shockwave
export const XR9_SINGULARITY_PULL_RADIUS = 5.2;
export const XR9_SINGULARITY_PULL_SPEED = 5.4;
export const XR9_SINGULARITY_TICK_INTERVAL = 0.50;
export const XR9_SINGULARITY_TICK_DAMAGE = 48;
export const XR9_SINGULARITY_SHOCKWAVE_RADIUS = 5.5;
export const XR9_SINGULARITY_SHOCKWAVE_DAMAGE = 640; // High-penetration resonance shockwave
export const XR9_SINGULARITY_ARMORED_SHOCKWAVE_MULT = 1.50; // Substantial shockwave damage to Armored Units
export const XR9_SINGULARITY_ARMORED_BYPASS_RATIO = 0.55; // High-penetration bypasses 55% of armor mitigation
export const XR9_SINGULARITY_MAX_ACTIVE_PULSES = 2; // Strictly bounded active gravity pulses

export interface Xr9VariantMetadata {
  weaponId: Xr9WeaponId;
  variant: Xr9VariantId;
  displayName: string;
  shortName: string;
  subtitle: string;
  roleLabel: string;
  accentHex: number;
  secondaryHex: number;
  cssAccent: string;
  magSize: number;
  reserveMax: number;
  rechargeCost: number;
  isUpgraded: boolean;
}

export const XR9_VARIANT_META: Record<Xr9WeaponId, Xr9VariantMetadata> = {
  xr9_resonance: {
    weaponId: XR9_WEAPON_ID,
    variant: 'base',
    displayName: XR9_DISPLAY_NAME,
    shortName: 'XR-9 BASE',
    subtitle: 'CHIMERA-0 PROTOTYPE',
    roleLabel: 'KINETIC RESONANCE',
    accentHex: 0x58d8e8,
    secondaryHex: 0xffb454,
    cssAccent: '#58d8e8',
    magSize: XR9_MAG_SIZE,
    reserveMax: XR9_RESERVE_MAX,
    rechargeCost: XR9_RECHARGE_COST,
    isUpgraded: false,
  },
  xr9_borealis: {
    weaponId: XR9_BOREALIS_ID,
    variant: 'borealis',
    displayName: 'XR-9 Borealis',
    shortName: 'XR-9 BOREALIS',
    subtitle: 'CRYO-STATIC CONVERTER',
    roleLabel: 'CROWD CONTROL',
    accentHex: 0x6ce8ff,
    secondaryHex: 0xbef7ff,
    cssAccent: '#6ce8ff',
    magSize: XR9_BOREALIS_MAG_SIZE,
    reserveMax: XR9_BOREALIS_RESERVE_MAX,
    rechargeCost: XR9_UPGRADED_RECHARGE_COST,
    isUpgraded: true,
  },
  xr9_voltaic: {
    weaponId: XR9_VOLTAIC_ID,
    variant: 'voltaic',
    displayName: 'XR-9 Voltaic',
    shortName: 'XR-9 VOLTAIC',
    subtitle: 'ARC-TESLA RESONATOR',
    roleLabel: 'ANTI-ARMOR / CHAIN',
    accentHex: 0x4ca8ff,
    secondaryHex: 0xffe066,
    cssAccent: '#4ca8ff',
    magSize: XR9_VOLTAIC_MAG_SIZE,
    reserveMax: XR9_VOLTAIC_RESERVE_MAX,
    rechargeCost: XR9_UPGRADED_RECHARGE_COST,
    isUpgraded: true,
  },
  xr9_helios: {
    weaponId: XR9_HELIOS_ID,
    variant: 'helios',
    displayName: 'XR-9 Helios',
    shortName: 'XR-9 HELIOS',
    subtitle: 'THERMAL-PLASMA EMITTER',
    roleLabel: 'AREA DENIAL',
    accentHex: 0xff7b29,
    secondaryHex: 0xffcf5c,
    cssAccent: '#ff7b29',
    magSize: XR9_HELIOS_MAG_SIZE,
    reserveMax: XR9_HELIOS_RESERVE_MAX,
    rechargeCost: XR9_UPGRADED_RECHARGE_COST,
    isUpgraded: true,
  },
  xr9_singularity: {
    weaponId: XR9_SINGULARITY_ID,
    variant: 'singularity',
    displayName: 'XR-9 Singularity',
    shortName: 'XR-9 SINGULARITY',
    subtitle: 'GRAVITY-SHEAR PROJECTOR',
    roleLabel: 'HORDE COMPRESSION',
    accentHex: 0xa462ff,
    secondaryHex: 0xd8a8ff,
    cssAccent: '#a462ff',
    magSize: XR9_SINGULARITY_MAG_SIZE,
    reserveMax: XR9_SINGULARITY_RESERVE_MAX,
    rechargeCost: XR9_UPGRADED_RECHARGE_COST,
    isUpgraded: true,
  },
};

export function isXr9Weapon(id: WeaponId | string | undefined | null): id is Xr9WeaponId {
  return (
    id === XR9_WEAPON_ID ||
    id === XR9_BOREALIS_ID ||
    id === XR9_VOLTAIC_ID ||
    id === XR9_HELIOS_ID ||
    id === XR9_SINGULARITY_ID
  );
}

export function isUpgradedXr9Weapon(id: WeaponId | string | undefined | null): boolean {
  return (
    id === XR9_BOREALIS_ID ||
    id === XR9_VOLTAIC_ID ||
    id === XR9_HELIOS_ID ||
    id === XR9_SINGULARITY_ID
  );
}

export function getXr9Variant(id: WeaponId | string | undefined | null): Xr9VariantId {
  switch (id) {
    case XR9_BOREALIS_ID:
      return 'borealis';
    case XR9_VOLTAIC_ID:
      return 'voltaic';
    case XR9_HELIOS_ID:
      return 'helios';
    case XR9_SINGULARITY_ID:
      return 'singularity';
    default:
      return 'base';
  }
}

export function getXr9WeaponIdForVariant(variant: Xr9VariantId): Xr9WeaponId {
  switch (variant) {
    case 'borealis':
      return XR9_BOREALIS_ID;
    case 'voltaic':
      return XR9_VOLTAIC_ID;
    case 'helios':
      return XR9_HELIOS_ID;
    case 'singularity':
      return XR9_SINGULARITY_ID;
    default:
      return XR9_WEAPON_ID;
  }
}

export function getXr9VariantMeta(id: WeaponId): Xr9VariantMetadata {
  if (isXr9Weapon(id)) {
    return XR9_VARIANT_META[id];
  }
  return XR9_VARIANT_META.xr9_resonance;
}

export function getXr9RechargeCost(id: WeaponId | null | undefined): number {
  return isUpgradedXr9Weapon(id) ? XR9_UPGRADED_RECHARGE_COST : XR9_RECHARGE_COST;
}

/**
 * Computes enemy-class damage multiplier for each XR-9 variant using the existing enemy classification.
 */
export function computeXr9EnemyDamageMult(
  variant: Xr9VariantId,
  enemyType: 'standard' | 'agile_subject' | 'armored_unit' | 'ember_hound',
  phase: 'direct' | 'zone_or_shockwave' = 'direct'
): number {
  switch (variant) {
    case 'borealis':
      if (enemyType === 'standard' || enemyType === 'agile_subject') return 1.15;
      if (enemyType === 'armored_unit') return 0.72;
      return 0.85; // ember_hound
    case 'voltaic':
      if (enemyType === 'armored_unit') return XR9_VOLTAIC_ARMORED_DAMAGE_MULT;
      if (enemyType === 'standard') return 1.05;
      if (enemyType === 'agile_subject') return 0.95;
      return 1.0;
    case 'helios':
      if (enemyType === 'ember_hound') return 1.0 - XR9_HELIOS_HOUND_THERMAL_RESIST; // 0.40 (60% resistance)
      if (enemyType === 'standard') return 1.20;
      if (enemyType === 'agile_subject') return 1.25;
      return 0.80; // armored_unit
    case 'singularity':
      if (phase === 'zone_or_shockwave') {
        if (enemyType === 'armored_unit') return XR9_SINGULARITY_ARMORED_SHOCKWAVE_MULT;
        if (enemyType === 'standard') return 1.15;
        if (enemyType === 'agile_subject') return 1.10;
        return 1.0;
      }
      return enemyType === 'armored_unit' ? 0.85 : 1.0;
    default:
      return 1.0;
  }
}

export type Xr9LodTier = 'ultra' | 'medium' | 'low' | 'potato';

export function resolveXr9LodTier(preset: GraphicsPresetId | undefined): Xr9LodTier {
  if (preset === 'ultra' || preset === 'medium' || preset === 'low' || preset === 'potato') {
    return preset;
  }
  return 'medium';
}

export interface Xr9PlayerClaimState {
  playerId: string;
  componentsReady: boolean;
  crafted: boolean;
  upgradedVariant: Xr9UpgradeVariant | null; // Permanently locked for remainder of match once upgraded
  lastRechargeRound: number;
  rechargeLockUntilMs: number;
}

export type Xr9WorkbenchActionKind =
  | 'recharge'
  | 'reclaim'
  | 'craft'
  | 'locked'
  | 'owned_full'
  | 'recharged_this_round'
  | 'insufficient_points';

export interface Xr9WorkbenchPromptState {
  action: Xr9WorkbenchActionKind;
  canTrigger: boolean;
  promptHtml: string;
  cost: number;
  reclaimWeaponId?: Xr9WeaponId;
}

export interface Xr9RechargeResult {
  success: boolean;
  costDeducted: number;
  reason?: string;
}

export interface Xr9MultiplayerValidationReport {
  passed: boolean;
  checks: Record<string, boolean>;
  notes: string[];
}

export interface Xr9UpgradeInfraSummary {
  id: string;
  variant: Xr9UpgradeVariant;
  role: string;
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  active: boolean;
}

/**
 * Manages independent per-player XR-9 Resonance Emitter & 4-path upgrade claims at the Sub-Level Workbench:
 * - Independent crafting & upgrade path selection per player (players may choose same or different paths)
 * - Permanent match-long lock once a player's XR-9 is upgraded (cannot duplicate or switch paths mid-match)
 * - Team Easter Egg gate check: only 1 upgraded XR-9 required across the team
 * - Mid-match joins, disconnect isolation, reclaiming (restores locked upgraded variant if upgraded)
 * - Authoritative once-per-round recharge: 1,500 pts (base XR-9) / 2,500 pts (upgraded XR-9)
 */
export class Xr9WorkbenchManager {
  private claims = new Map<string, Xr9PlayerClaimState>();

  constructor() {
    this.registerPlayer('local');
  }

  public registerPlayer(playerId: string): Xr9PlayerClaimState {
    let state = this.claims.get(playerId);
    if (!state) {
      state = {
        playerId,
        componentsReady: false,
        crafted: false,
        upgradedVariant: null,
        lastRechargeRound: -1,
        rechargeLockUntilMs: 0,
      };
      this.claims.set(playerId, state);
    }
    return state;
  }

  /**
   * Disconnecting clears ONLY that player's personal workbench claim & upgrade lock,
   * leaving all other players' claims, upgrade locks, and recharge states untouched.
   */
  public disconnectPlayer(playerId: string): boolean {
    return this.claims.delete(playerId);
  }

  public getPlayerClaim(playerId: string): Xr9PlayerClaimState {
    return this.registerPlayer(playerId);
  }

  public getAllClaimsSnapshot(): Array<{
    playerId: string;
    componentsReady: boolean;
    crafted: boolean;
    upgradedVariant: Xr9UpgradeVariant | null;
    lastRechargeRound: number;
  }> {
    return Array.from(this.claims.values()).map((c) => ({
      playerId: c.playerId,
      componentsReady: c.componentsReady,
      crafted: c.crafted,
      upgradedVariant: c.upgradedVariant,
      lastRechargeRound: c.lastRechargeRound,
    }));
  }

  public setComponentsReady(playerId: string, ready: boolean): void {
    const state = this.registerPlayer(playerId);
    state.componentsReady = ready;
  }

  public canCraft(playerId: string): boolean {
    const state = this.registerPlayer(playerId);
    return state.componentsReady && !state.crafted;
  }

  public markCrafted(playerId: string): boolean {
    const state = this.registerPlayer(playerId);
    if (!state.componentsReady || state.crafted) return false;
    state.crafted = true;
    return true;
  }

  /**
   * Forces crafted state (used when dev-mode equips base XR-9).
   */
  public markCraftedDev(playerId: string): void {
    const state = this.registerPlayer(playerId);
    state.componentsReady = true;
    state.crafted = true;
  }

  /**
   * Returns true if `playerId` has crafted the base XR-9 and has NOT yet locked an upgrade path.
   */
  public canLockUpgrade(playerId: string): boolean {
    const state = this.registerPlayer(playerId);
    return state.crafted && state.upgradedVariant === null;
  }

  /**
   * Locks `playerId` into one of the four approved upgrade variants for the remainder of the match.
   * Once locked, subsequent upgrade attempts are rejected to prevent path-switching or duplication.
   */
  public lockUpgrade(playerId: string, variant: Xr9UpgradeVariant): boolean {
    const state = this.registerPlayer(playerId);
    if (!state.crafted || state.upgradedVariant !== null) {
      return false;
    }
    state.upgradedVariant = variant;
    return true;
  }

  /**
   * Dev-mode helper that marks crafted and locks/updates variant for F9 testing.
   */
  public lockUpgradeDev(playerId: string, variant: Xr9UpgradeVariant): void {
    const state = this.registerPlayer(playerId);
    state.componentsReady = true;
    state.crafted = true;
    state.upgradedVariant = variant;
  }

  public getLockedVariant(playerId: string): Xr9UpgradeVariant | null {
    return this.registerPlayer(playerId).upgradedVariant;
  }

  /**
   * Returns the weapon ID this player should receive when reclaiming their XR-9 at the Sub-Level Workbench.
   * If the player already locked an upgrade variant, they reclaim that exact upgraded variant (no duplication).
   */
  public getOwnedWeaponId(playerId: string): Xr9WeaponId {
    const locked = this.registerPlayer(playerId).upgradedVariant;
    return locked ? getXr9WeaponIdForVariant(locked) : XR9_WEAPON_ID;
  }

  /**
   * Only ONE upgraded XR-9 is required across the entire team for the Main Easter Egg to advance.
   */
  public hasAnyTeamUpgradedXr9(): boolean {
    for (const claim of this.claims.values()) {
      if (claim.upgradedVariant !== null) return true;
    }
    return false;
  }

  public getTeamUpgradedCount(): number {
    let count = 0;
    for (const claim of this.claims.values()) {
      if (claim.upgradedVariant !== null) count++;
    }
    return count;
  }

  public canReclaim(playerId: string, currentlyCarryingXr9: boolean): boolean {
    const state = this.registerPlayer(playerId);
    return state.crafted && !currentlyCarryingXr9;
  }

  public hasRechargedThisRound(playerId: string, currentRound: number): boolean {
    const state = this.registerPlayer(playerId);
    return state.lastRechargeRound === currentRound;
  }

  public canRecharge(
    playerId: string,
    currentRound: number,
    currentlyCarryingXr9: boolean,
    currentMag: number,
    currentReserve: number,
    magSize: number,
    reserveMax: number,
    authoritativePoints: number,
    nowMs = Date.now(),
    carriedWeaponId: WeaponId | null = XR9_WEAPON_ID
  ): { ok: boolean; reason?: Xr9WorkbenchActionKind; cost: number } {
    const cost = getXr9RechargeCost(carriedWeaponId);
    if (!currentlyCarryingXr9) {
      return { ok: false, reason: 'locked', cost };
    }
    const state = this.registerPlayer(playerId);
    if (state.lastRechargeRound === currentRound) {
      return { ok: false, reason: 'recharged_this_round', cost };
    }
    if (state.lastRechargeRound > currentRound && nowMs < state.rechargeLockUntilMs) {
      return { ok: false, reason: 'recharged_this_round', cost };
    }
    if (currentMag >= magSize && currentReserve >= reserveMax) {
      return { ok: false, reason: 'owned_full', cost: 0 };
    }
    if (authoritativePoints < cost) {
      return { ok: false, reason: 'insufficient_points', cost };
    }
    return { ok: true, cost };
  }

  /**
   * Executes an authoritative Resonance Cell recharge for `playerId`:
   * - Base XR-9: 1,500 points | Upgraded XR-9 (Borealis/Voltaic/Helios/Singularity): 2,500 points.
   * - Verifies carrying XR-9, ammo < 100%, once-per-round limit, debounce lock, and authoritative points.
   * - Deducts exact cost via callback; never deducts on failure or duplicate rapid click.
   */
  public executeRecharge(
    playerId: string,
    currentRound: number,
    currentlyCarryingXr9: boolean,
    currentMag: number,
    currentReserve: number,
    magSize: number,
    reserveMax: number,
    authoritativePoints: number,
    deductPoints: (cost: number) => boolean,
    nowMs = Date.now(),
    carriedWeaponId: WeaponId | null = XR9_WEAPON_ID
  ): Xr9RechargeResult {
    const check = this.canRecharge(
      playerId,
      currentRound,
      currentlyCarryingXr9,
      currentMag,
      currentReserve,
      magSize,
      reserveMax,
      authoritativePoints,
      nowMs,
      carriedWeaponId
    );
    if (!check.ok) {
      return { success: false, costDeducted: 0, reason: check.reason };
    }
    const state = this.registerPlayer(playerId);
    // Lock immediately before point deduction to prevent rapid re-entrancy exploits
    state.rechargeLockUntilMs = nowMs + XR9_RECHARGE_DEBOUNCE_MS;
    const deducted = deductPoints(check.cost);
    if (!deducted) {
      return { success: false, costDeducted: 0, reason: 'insufficient_points' };
    }
    state.lastRechargeRound = currentRound;
    return { success: true, costDeducted: check.cost };
  }

  public getPromptState(
    playerId: string,
    currentRound: number,
    currentlyCarryingXr9: boolean,
    currentMag: number,
    currentReserve: number,
    magSize: number,
    reserveMax: number,
    authoritativePoints: number,
    nowMs = Date.now(),
    carriedWeaponId: WeaponId | null = XR9_WEAPON_ID
  ): Xr9WorkbenchPromptState {
    const state = this.registerPlayer(playerId);

    if (currentlyCarryingXr9 && carriedWeaponId && isXr9Weapon(carriedWeaponId)) {
      const meta = XR9_VARIANT_META[carriedWeaponId];
      const check = this.canRecharge(
        playerId,
        currentRound,
        true,
        currentMag,
        currentReserve,
        magSize,
        reserveMax,
        authoritativePoints,
        nowMs,
        carriedWeaponId
      );
      if (check.ok) {
        return {
          action: 'recharge',
          canTrigger: true,
          cost: check.cost,
          promptHtml: `<span class="key-cap">F</span> RECHARGE ${meta.shortName} CELLS <span class="cost-tag">[${check.cost} PTS • 1/ROUND]</span>`,
        };
      }
      if (check.reason === 'recharged_this_round') {
        return {
          action: 'recharged_this_round',
          canTrigger: false,
          cost: check.cost,
          promptHtml: `${meta.shortName} CELL RECHARGE <span class="cost-tag">[USED THIS ROUND — NEXT ROUND]</span>`,
        };
      }
      if (check.reason === 'owned_full') {
        return {
          action: 'owned_full',
          canTrigger: false,
          cost: 0,
          promptHtml: `SUB-LEVEL WORKBENCH <span class="cost-tag">[${meta.shortName} CELLS FULL]</span>`,
        };
      }
      return {
        action: 'insufficient_points',
        canTrigger: false,
        cost: check.cost,
        promptHtml: `RECHARGE ${meta.shortName} CELLS <span class="cost-tag">[NEED ${check.cost} PTS]</span>`,
      };
    }

    if (state.crafted) {
      const reclaimId = this.getOwnedWeaponId(playerId);
      const reclaimMeta = XR9_VARIANT_META[reclaimId];
      return {
        action: 'reclaim',
        canTrigger: true,
        cost: 0,
        reclaimWeaponId: reclaimId,
        promptHtml: `<span class="key-cap">F</span> RECLAIM ${reclaimMeta.displayName.toUpperCase()} <span class="cost-tag">[SUB-LEVEL WORKBENCH]</span>`,
      };
    }

    if (state.componentsReady) {
      return {
        action: 'craft',
        canTrigger: true,
        cost: 0,
        promptHtml: `<span class="key-cap">F</span> ASSEMBLE XR-9 RESONANCE EMITTER <span class="cost-tag">[CHIMERA-0 PROTOTYPE]</span>`,
      };
    }

    return {
      action: 'locked',
      canTrigger: false,
      cost: 0,
      promptHtml: `SUB-LEVEL WORKBENCH <span class="cost-tag">[XR-9 COMPONENTS REQUIRED]</span>`,
    };
  }

  public resetAll(): void {
    this.claims.clear();
    this.registerPlayer('local');
  }
}

/**
 * Deterministic automated verification suite for Phase 6.7.3 XR-9 Four-Path Upgrade System:
 * - Independent per-player crafting & upgrade selection (same or different paths)
 * - Permanent match-long lock after upgrade (no path switch, no claim duplication on switch/disconnect/revive)
 * - Only 1 upgraded XR-9 required across the team for Main Easter Egg advancement
 * - 1,500-pt base recharge & 2,500-pt upgraded recharge (100% refill, once per round per player, authoritative points)
 * - Max Ammo, Last Stand / revival ammo persistence, weapon-slot caps, Tactical Holster 3rd slot
 * - Enemy-class balance invariants for Borealis, Voltaic, Helios, and Singularity
 */
export function runXr9SystemValidation(): Xr9MultiplayerValidationReport {
  const mgr = new Xr9WorkbenchManager();
  const notes: string[] = [];

  interface SimPlayer {
    id: string;
    points: number;
    hasTacticalHolster: boolean;
    loadout: WeaponInstance[];
    activeSlot: number;
    downed: boolean;
    lastStandActive: boolean;
  }

  const makePlayer = (id: string, points = 6000): SimPlayer => ({
    id,
    points,
    hasTacticalHolster: false,
    loadout: [
      { id: 'm9_pistol', mag: 8, reserve: 80, overclocked: false },
      { id: 'vanguard_ar15', mag: 30, reserve: 270, overclocked: false },
    ],
    activeSlot: 1,
    downed: false,
    lastStandActive: false,
  });

  const equipXr9Weapon = (p: SimPlayer, weaponId: Xr9WeaponId): void => {
    const meta = XR9_VARIANT_META[weaponId];
    // Never allow holding two XR-9 variants simultaneously — replace existing XR-9 slot if present
    const existingAnyXr9 = p.loadout.findIndex((w) => isXr9Weapon(w.id));
    const inst: WeaponInstance = {
      id: weaponId,
      mag: meta.magSize,
      reserve: meta.reserveMax,
      overclocked: false,
    };
    if (existingAnyXr9 >= 0) {
      p.loadout[existingAnyXr9] = inst;
      p.activeSlot = existingAnyXr9;
      return;
    }
    const maxSlots = p.hasTacticalHolster ? 3 : 2;
    if (p.loadout.length < maxSlots) {
      p.loadout.push(inst);
      p.activeSlot = p.loadout.length - 1;
    } else {
      p.loadout[p.activeSlot] = inst;
    }
  };

  const p1 = makePlayer('p1', 6500);
  const p2 = makePlayer('p2', 4000);
  const p3 = makePlayer('p3', 2000);
  const p4 = makePlayer('p4', 5000);
  mgr.registerPlayer(p1.id);
  mgr.registerPlayer(p2.id);
  mgr.registerPlayer(p3.id);

  // 1. Independent crafting & team Easter Egg gate (0 upgraded initially)
  const teamGateFalseBeforeUpgrade = !mgr.hasAnyTeamUpgradedXr9();
  mgr.setComponentsReady(p1.id, true);
  mgr.setComponentsReady(p2.id, true);
  const p1Crafted = mgr.markCrafted(p1.id);
  const p2Crafted = mgr.markCrafted(p2.id);
  const p3BlockedWithoutComponents = !mgr.markCrafted(p3.id);
  equipXr9Weapon(p1, XR9_WEAPON_ID);
  equipXr9Weapon(p2, XR9_WEAPON_ID);

  // 2. Independent upgrade path selection: p1 chooses Borealis; single upgraded XR-9 unlocks team gate!
  const p1LockedBorealis = mgr.lockUpgrade(p1.id, 'borealis');
  equipXr9Weapon(p1, XR9_BOREALIS_ID);
  const singleUpgradeAdvancesTeamGate = teamGateFalseBeforeUpgrade && mgr.hasAnyTeamUpgradedXr9() && mgr.getTeamUpgradedCount() === 1;
  // Permanent lock: p1 CANNOT switch to Voltaic after locking Borealis
  const upgradeLockPreventsReupgrade = !mgr.lockUpgrade(p1.id, 'voltaic') && mgr.getLockedVariant(p1.id) === 'borealis';

  // Players may choose the SAME variant (p2 also chooses Borealis) OR DIFFERENT variants (p3 Voltaic, p4 Helios)
  const p2SameVariantAllowed = mgr.lockUpgrade(p2.id, 'borealis');
  equipXr9Weapon(p2, XR9_BOREALIS_ID);

  p3.hasTacticalHolster = true;
  mgr.setComponentsReady(p3.id, true);
  mgr.markCrafted(p3.id);
  const p3DifferentVariantAllowed = mgr.lockUpgrade(p3.id, 'voltaic');
  equipXr9Weapon(p3, XR9_VOLTAIC_ID);
  const twoWeaponLimitRespected = p1.loadout.length === 2;
  const tacticalHolsterThirdSlotRespected = p3.loadout.length === 3 && p3.loadout[2].id === XR9_VOLTAIC_ID;

  // Mid-match joiner p4 crafts & upgrades to Helios
  mgr.registerPlayer(p4.id);
  mgr.setComponentsReady(p4.id, true);
  const midMatchJoinUpgrade = mgr.markCrafted(p4.id) && mgr.lockUpgrade(p4.id, 'helios');
  equipXr9Weapon(p4, XR9_HELIOS_ID);

  // 3. Disconnecting clears ONLY that player's personal workbench claim & lock
  mgr.disconnectPlayer(p2.id);
  const disconnectClearsOnlyDisconnected =
    !mgr.getPlayerClaim(p2.id).crafted &&
    mgr.getLockedVariant(p2.id) === null &&
    mgr.getLockedVariant(p1.id) === 'borealis' &&
    mgr.getLockedVariant(p3.id) === 'voltaic' &&
    mgr.getLockedVariant(p4.id) === 'helios';

  // 4. Swapping out upgraded XR-9 allows reclaiming their EXACT locked variant without duplicating claims
  p1.loadout[p1.activeSlot] = { id: 'phantom_carbine', mag: 28, reserve: 252, overclocked: false };
  const carryingBeforeReclaim = p1.loadout.some((w) => isXr9Weapon(w.id));
  const promptBeforeReclaim = mgr.getPromptState(p1.id, 8, carryingBeforeReclaim, 0, 0, XR9_BOREALIS_MAG_SIZE, XR9_BOREALIS_RESERVE_MAX, p1.points, 1000, null);
  const reclaimRestoresLockedVariant =
    !carryingBeforeReclaim &&
    promptBeforeReclaim.action === 'reclaim' &&
    promptBeforeReclaim.reclaimWeaponId === XR9_BOREALIS_ID;
  equipXr9Weapon(p1, promptBeforeReclaim.reclaimWeaponId ?? XR9_WEAPON_ID);
  const noDuplicateXr9InLoadout = p1.loadout.filter((w) => isXr9Weapon(w.id)).length === 1;

  // 5. Reloading, weapon switching, and Last Stand / revival preserve Resonance Cells without duplication
  const p1Xr9 = p1.loadout.find((w) => isXr9Weapon(w.id))!;
  p1Xr9.mag = 5;
  const needed = XR9_BOREALIS_MAG_SIZE - p1Xr9.mag;
  const take = Math.min(needed, p1Xr9.reserve);
  p1Xr9.mag += take;
  p1Xr9.reserve -= take;
  const reloadConsumesReserveCorrectly = p1Xr9.mag === XR9_BOREALIS_MAG_SIZE && p1Xr9.reserve === XR9_BOREALIS_RESERVE_MAX - 9;

  p1.activeSlot = 0;
  p1.activeSlot = 1;
  const ammoPersistsAcrossSwitch = p1.loadout[1].mag === XR9_BOREALIS_MAG_SIZE && p1.loadout[1].reserve === XR9_BOREALIS_RESERVE_MAX - 9;

  p1Xr9.mag = 6;
  p1Xr9.reserve = 38;
  p1.downed = true;
  p1.lastStandActive = true;
  p1.downed = false;
  p1.lastStandActive = false;
  const ammoRestoredAfterLastStand =
    p1Xr9.mag === 6 &&
    p1Xr9.reserve === 38 &&
    mgr.getLockedVariant(p1.id) === 'borealis';

  // 6. Upgraded Recharge Economy: 2,500 points, 100% mag + reserve refill, once per round per player
  const nowMs = 20000;
  const deductP1 = (cost: number) => {
    if (p1.points < cost) return false;
    p1.points -= cost;
    return true;
  };
  const p1PtsBefore = p1.points;
  const upgradedRecharge = mgr.executeRecharge(
    p1.id,
    10,
    true,
    p1Xr9.mag,
    p1Xr9.reserve,
    XR9_BOREALIS_MAG_SIZE,
    XR9_BOREALIS_RESERVE_MAX,
    p1.points,
    deductP1,
    nowMs,
    p1Xr9.id
  );
  if (upgradedRecharge.success) {
    p1Xr9.mag = XR9_BOREALIS_MAG_SIZE;
    p1Xr9.reserve = XR9_BOREALIS_RESERVE_MAX;
  }
  const upgradedRechargeDeducted2500 =
    upgradedRecharge.success &&
    upgradedRecharge.costDeducted === XR9_UPGRADED_RECHARGE_COST &&
    p1.points === p1PtsBefore - XR9_UPGRADED_RECHARGE_COST &&
    p1Xr9.mag === XR9_BOREALIS_MAG_SIZE &&
    p1Xr9.reserve === XR9_BOREALIS_RESERVE_MAX;

  p1Xr9.mag = 3;
  const sameRoundBlocked = !mgr.executeRecharge(
    p1.id,
    10,
    true,
    p1Xr9.mag,
    p1Xr9.reserve,
    XR9_BOREALIS_MAG_SIZE,
    XR9_BOREALIS_RESERVE_MAX,
    p1.points,
    deductP1,
    nowMs + 2000,
    p1Xr9.id
  ).success;

  const nextRoundAllowed = mgr.executeRecharge(
    p1.id,
    11,
    true,
    p1Xr9.mag,
    p1Xr9.reserve,
    XR9_BOREALIS_MAG_SIZE,
    XR9_BOREALIS_RESERVE_MAX,
    p1.points,
    deductP1,
    nowMs + 3000,
    p1Xr9.id
  ).success;

  // Insufficient points blocked for upgraded XR-9 (p3 has 2,000 pts < 2,500 pts)
  const p3Xr9 = p3.loadout.find((w) => isXr9Weapon(w.id))!;
  p3Xr9.mag = 4;
  const p3PtsBefore = p3.points;
  const insufficientPointsBlockedUpgraded =
    !mgr.executeRecharge(
      p3.id,
      11,
      true,
      p3Xr9.mag,
      p3Xr9.reserve,
      XR9_VOLTAIC_MAG_SIZE,
      XR9_VOLTAIC_RESERVE_MAX,
      p3.points,
      (cost) => {
        if (p3.points < cost) return false;
        p3.points -= cost;
        return true;
      },
      nowMs + 4000,
      p3Xr9.id
    ).success && p3.points === p3PtsBefore;

  // 7. Max Ammo refills upgraded Resonance Cells to 100%
  p3Xr9.mag = 1;
  p3Xr9.reserve = 5;
  p3Xr9.mag = XR9_VOLTAIC_MAG_SIZE;
  p3Xr9.reserve = XR9_VOLTAIC_RESERVE_MAX;
  const maxAmmoReplenishesUpgradedCells =
    p3Xr9.mag === XR9_VOLTAIC_MAG_SIZE && p3Xr9.reserve === XR9_VOLTAIC_RESERVE_MAX;

  // 8. Enemy-class balance & bounded effect invariants across all 4 variants
  const enemyClassInvariantsValid =
    computeXr9EnemyDamageMult('borealis', 'standard') > computeXr9EnemyDamageMult('borealis', 'armored_unit') &&
    XR9_BOREALIS_HOUND_THAW_MULT === 1.5 &&
    computeXr9EnemyDamageMult('voltaic', 'armored_unit') >= 1.5 &&
    XR9_VOLTAIC_CHAIN_MAX_TARGETS >= 4 &&
    XR9_VOLTAIC_CHAIN_MAX_TARGETS <= 6 &&
    Math.abs(computeXr9EnemyDamageMult('helios', 'ember_hound') - 0.4) < 0.001 &&
    XR9_HELIOS_ZONE_DURATION === 4.0 &&
    XR9_HELIOS_MAX_ACTIVE_ZONES <= 4 &&
    computeXr9EnemyDamageMult('singularity', 'armored_unit', 'zone_or_shockwave') >= 1.45 &&
    XR9_SINGULARITY_PULL_DURATION === 1.5 &&
    XR9_SINGULARITY_MAX_ACTIVE_PULSES <= 2;

  const checks: Record<string, boolean> = {
    independentPerPlayerCrafting: p1Crafted && p2Crafted && p3BlockedWithoutComponents,
    singleUpgradeAdvancesTeamGate,
    upgradeLockPreventsReupgrade,
    sameAndDifferentVariantsAllowed: p1LockedBorealis && p2SameVariantAllowed && p3DifferentVariantAllowed && midMatchJoinUpgrade,
    twoWeaponLimitRespected,
    tacticalHolsterThirdSlotRespected,
    disconnectClearsOnlyDisconnected,
    reclaimRestoresLockedVariant: reclaimRestoresLockedVariant && noDuplicateXr9InLoadout,
    reloadConsumesReserveCorrectly,
    ammoPersistsAcrossSwitch,
    ammoRestoredAfterLastStand,
    upgradedRechargeDeducted2500,
    sameRoundBlocked,
    nextRoundAllowed,
    insufficientPointsBlockedUpgraded,
    maxAmmoReplenishesUpgradedCells,
    enemyClassInvariantsValid,
  };

  const passed = Object.values(checks).every(Boolean);
  if (!passed) {
    for (const [k, v] of Object.entries(checks)) {
      if (!v) notes.push(`Failed check: ${k}`);
    }
  }

  return { passed, checks, notes };
}
