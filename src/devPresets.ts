import type { DevBridge } from './devmode';
import type { WeaponId } from './types';
import type { CinematicSequenceId } from './cinematicSystem';

export type PresetCategoryId =
  | 'all'
  | 'gameplay'
  | 'boss'
  | 'easter_egg'
  | 'weapons'
  | 'biostims'
  | 'cinematics'
  | 'ai_nav'
  | 'environment'
  | 'performance'
  | 'custom';

export interface DevScenarioPreset {
  id: string;
  category: Exclude<PresetCategoryId, 'all' | 'custom'>;
  name: string;
  description: string;
  modifies: string[];
  startingConditions: string;
  requiresRebuildNote?: string;
  simulatedProfileLabel?: string;
  run: (bridge: DevBridge, cfg: PresetRunConfig) => string;
}

export interface PresetRunConfig {
  round: number;
  enemyCount: number;
  weaponId: WeaponId;
}

export interface CustomDevPreset {
  id: string;
  name: string;
  description: string;
  round: number;
  enemyCount: number;
  weaponId: WeaponId;
  overclocked: boolean;
  powerOn: boolean;
  unlockAllDoors: boolean;
  grantAllStims: boolean;
  teleportTo: string;
  createdAt: string;
}

export interface PresetHistoryEntry {
  presetId: string;
  presetName: string;
  category: string;
  timestamp: string;
  summary: string;
}

export const PRESET_CATEGORIES: Array<{ id: PresetCategoryId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'gameplay', label: 'Gameplay' },
  { id: 'boss', label: 'Bosses' },
  { id: 'easter_egg', label: 'Easter Eggs' },
  { id: 'weapons', label: 'Weapons' },
  { id: 'biostims', label: 'Bio-Stims' },
  { id: 'cinematics', label: 'Cinematics' },
  { id: 'ai_nav', label: 'AI & Nav' },
  { id: 'environment', label: 'Environment' },
  { id: 'performance', label: 'Performance' },
  { id: 'custom', label: 'Custom' },
];

const CUSTOM_PRESETS_KEY = 'aftermath_dev_custom_presets_v1';
const inMemoryCustomPresets: CustomDevPreset[] = [];

export function loadCustomPresets(): CustomDevPreset[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Sandboxed iframe fallback
  }
  return [...inMemoryCustomPresets];
}

export function saveCustomPreset(preset: CustomDevPreset): CustomDevPreset[] {
  const existing = loadCustomPresets().filter((p) => p.id !== preset.id);
  existing.unshift(preset);
  inMemoryCustomPresets.length = 0;
  inMemoryCustomPresets.push(...existing);
  try {
    window.localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(existing.slice(0, 24)));
  } catch {
    // In-memory fallback already updated
  }
  return existing;
}

export function deleteCustomPreset(id: string): CustomDevPreset[] {
  const next = loadCustomPresets().filter((p) => p.id !== id);
  inMemoryCustomPresets.length = 0;
  inMemoryCustomPresets.push(...next);
  try {
    window.localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(next));
  } catch {
    // In-memory fallback already updated
  }
  return next;
}

function playCine(bridge: DevBridge, seqId: CinematicSequenceId): string {
  const anyBridge = bridge as DevBridge & { playCinematicDev?: (id: CinematicSequenceId) => boolean };
  if (anyBridge.playCinematicDev) {
    const ok = anyBridge.playCinematicDev(seqId);
    return ok ? `Playing cinematic: ${seqId} (isolated replay, quest records untouched)` : `Could not start ${seqId}`;
  }
  return `Cinematic replay hook ready for ${seqId}`;
}

export const DEV_SCENARIO_PRESETS: DevScenarioPreset[] = [
  // =========================================================================
  // A. GAMEPLAY PRESETS (8)
  // =========================================================================
  {
    id: 'gp_round1_start',
    category: 'gameplay',
    name: 'Round 1 Start',
    description: 'Clean Round 1 survival baseline in Starting Laboratory with standard starter kit.',
    modifies: ['Round', 'Player', 'Enemies'],
    startingConditions: 'Round 1 • 500 PTS • Starting Lab • Power OFF',
    run: (b) => {
      b.resetTestSession();
      b.startRound(1);
      b.teleportToLocation('lab');
      return 'Started clean Round 1 baseline in Starting Lab.';
    },
  },
  {
    id: 'gp_mid_round',
    category: 'gameplay',
    name: 'Mid-Round Testing',
    description: 'Configured mid-game survival scenario with Power ON, open doors, and upgraded gear.',
    modifies: ['Round', 'Power', 'Doors', 'Weapons', 'Points'],
    startingConditions: 'Configured Round (default 10) • Power ON • 15,000 PTS',
    run: (b, cfg) => {
      const r = Math.max(5, cfg.round);
      b.setPower(true);
      b.unlockAllDoors();
      b.setPoints(15000);
      b.equipWeapon(cfg.weaponId, false);
      b.startRound(r);
      return `Mid-round test active at Round ${r} with Power ON.`;
    },
  },
  {
    id: 'gp_high_round',
    category: 'gameplay',
    name: 'High-Round Survival',
    description: 'Round 25+ high-intensity survival with Overclocked loadout, full Bio-Stims, and open facility.',
    modifies: ['Round', 'Power', 'Doors', 'Bio-Stims', 'Weapons'],
    startingConditions: 'Round 25 • Power ON • Overclocked Weapon • Full Stims',
    run: (b, cfg) => {
      const r = Math.max(20, cfg.round);
      b.setPower(true);
      b.unlockAllDoors();
      b.grantAllStims();
      b.setPoints(50000);
      b.equipWeapon(cfg.weaponId, true);
      b.startRound(r);
      return `High-round survival active at Round ${r}.`;
    },
  },
  {
    id: 'gp_high_population',
    category: 'gameplay',
    name: 'High Enemy Population',
    description: 'Spawns a configurable high-density mixed horde (Standard, Sprinter, Agile, Armored) in Testing Chamber.',
    modifies: ['Enemies', 'Location'],
    startingConditions: 'Testing Chamber • Mixed Horde (configurable count)',
    run: (b, cfg) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.teleportToLocation('testing');
      b.clearAllEnemies();
      const total = Math.max(8, Math.min(36, cfg.enemyCount));
      b.spawnDevEnemies('standard', Math.ceil(total * 0.45), 'testing');
      b.spawnDevEnemies('sprinter', Math.ceil(total * 0.30), 'testing');
      b.spawnDevEnemies('agile_subject', Math.max(1, Math.floor(total * 0.15)), 'testing');
      b.spawnDevEnemies('armored_unit', Math.max(1, Math.floor(total * 0.10)), 'testing');
      return `Spawned ~${total} mixed enemies in Testing Chamber.`;
    },
  },
  {
    id: 'gp_special_round',
    category: 'gameplay',
    name: 'Special Round Testing',
    description: 'Triggers an Ember Hound special round immediately with clear Testing Chamber arena.',
    modifies: ['Round', 'Enemies'],
    startingConditions: 'Ember Hound Special Round • Power ON',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.startEmberHoundRound();
      return 'Triggered Ember Hound Special Round.';
    },
  },
  {
    id: 'gp_powerup_test',
    category: 'gameplay',
    name: 'Powerup Testing',
    description: 'Spawns Max Ammo, Double Points, Insta-Kill, and Fire Sale pickups right in front of the player.',
    modifies: ['PowerUps'],
    startingConditions: 'Current Location • 4 Active Pickups',
    run: (b) => {
      b.spawnPowerUp('max_ammo');
      b.spawnPowerUp('double_points');
      b.spawnPowerUp('insta_kill');
      b.spawnPowerUp('fire_sale');
      return 'Spawned 4 PowerUps (Max Ammo, Double Points, Insta-Kill, Fire Sale).';
    },
  },
  {
    id: 'gp_downed_revive',
    category: 'gameplay',
    name: 'Downed & Revive Testing',
    description: 'Grants Emergency Defib charge and triggers downed Last Stand state to verify solo/co-op revive flow.',
    modifies: ['Player Health', 'Bio-Stims', 'Downed State'],
    startingConditions: '1 Defib Charge • Downed Last Stand Active',
    run: (b) => {
      b.setInvulnerable(false);
      b.grantDefibCharge();
      b.downPlayer();
      return 'Triggered Downed & Revive test with Emergency Defib charge ready.';
    },
  },
  {
    id: 'gp_full_equipment',
    category: 'gameplay',
    name: 'Full Equipment Testing',
    description: 'Equips Overclocked weapon, max grenades, special grenades, melee, all Bio-Stims, and 50,000 PTS.',
    modifies: ['Weapons', 'Equipment', 'Bio-Stims', 'Points'],
    startingConditions: 'All Gear Maxed • Power ON • 50,000 PTS',
    run: (b, cfg) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.setPoints(50000);
      b.grantAllStims();
      b.setGrenades(4);
      b.grantSpecialGrenades('pulse_lure', 3);
      b.equipWeapon(cfg.weaponId, true);
      b.refillAllAmmo();
      return 'Equipped full endgame tactical kit.';
    },
  },

  // =========================================================================
  // B. BOSS ENCOUNTER PRESETS (8)
  // =========================================================================
  {
    id: 'boss_vance_start',
    category: 'boss',
    name: 'Vance — THE OVERLOADED: Start',
    description: 'Teleports to Sub-Level Zero with Overclocked kit and launches Vance Cell A breach & encounter.',
    modifies: ['Boss', 'Location', 'Sub-Level Zero'],
    startingConditions: 'Sub-Level Zero Testing Chamber • Vance Phase 1',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.grantAllStims();
      b.setPoints(25000);
      b.equipWeapon('xr9_voltaic', true);
      b.teleportToCoords(9.0, -81.0, Math.PI);
      b.resetOverloadedDev();
      b.startOverloadedEncounterDev(1);
      return 'Launched Vance — THE OVERLOADED encounter from Cell A breach.';
    },
  },
  {
    id: 'boss_vance_p2',
    category: 'boss',
    name: 'Vance — Phase 2 (X-09 Destabilization)',
    description: 'Jumps directly into Vance Phase 2 (65% HP) with X-09 Arc Barrage and combo chains unlocked.',
    modifies: ['Boss Phase', 'Boss HP', 'Location'],
    startingConditions: 'Testing Chamber • Vance Active • Phase 2',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.teleportToCoords(9.0, -81.0, Math.PI);
      b.resetOverloadedDev();
      b.startOverloadedEncounterDev(1);
      b.finishOverloadedTransformDev();
      b.setBossPhase(1);
      return 'Vance — THE OVERLOADED set to Phase 2 (X-09 Destabilization).';
    },
  },
  {
    id: 'boss_vance_p3',
    category: 'boss',
    name: 'Vance — Phase 3 (Critical Overload)',
    description: 'Jumps directly into Vance Phase 3 (32% HP) with maximum rush speed and instability discharge risk.',
    modifies: ['Boss Phase', 'Boss HP', 'Location'],
    startingConditions: 'Testing Chamber • Vance Active • Phase 3',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.teleportToCoords(9.0, -81.0, Math.PI);
      b.resetOverloadedDev();
      b.startOverloadedEncounterDev(1);
      b.finishOverloadedTransformDev();
      b.setBossPhase(2);
      return 'Vance — THE OVERLOADED set to Phase 3 (Critical Overload).';
    },
  },
  {
    id: 'boss_ascendant_pa',
    category: 'boss',
    name: 'ASCENDANT — Phase A (Kinetic Shield)',
    description: 'Teleports to Observation Sanctum and starts Dr. Aris Thorne — ASCENDANT in Phase A.',
    modifies: ['Boss', 'Location', 'Sanctum'],
    startingConditions: 'Observation Sanctum • Kinetic Shield Active',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.grantAllStims();
      b.equipWeapon('xr9_helios', true);
      b.teleportToObservationSanctumDev();
      b.resetAscendantDev();
      b.startAscendantEncounterDev(1);
      b.finishAscendantTransformDev();
      b.forceAscendantPhaseDev(0);
      return 'ASCENDANT active in Phase A (Kinetic Shield).';
    },
  },
  {
    id: 'boss_ascendant_pb',
    category: 'boss',
    name: 'ASCENDANT — Phase B (Reactor Surge)',
    description: 'Starts ASCENDANT directly in Phase B (Reactor Surge & Overload Sweep combos).',
    modifies: ['Boss Phase', 'Location'],
    startingConditions: 'Observation Sanctum • Phase B Active',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.teleportToObservationSanctumDev();
      b.resetAscendantDev();
      b.startAscendantEncounterDev(1);
      b.finishAscendantTransformDev();
      b.forceAscendantPhaseDev(1);
      return 'ASCENDANT active in Phase B (Reactor Surge).';
    },
  },
  {
    id: 'boss_ascendant_pc',
    category: 'boss',
    name: 'ASCENDANT — Phase C (X-12 Overload)',
    description: 'Starts ASCENDANT directly in Phase C (Vector Lunge + Overload Sweep combos).',
    modifies: ['Boss Phase', 'Location'],
    startingConditions: 'Observation Sanctum • Phase C Active',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.teleportToObservationSanctumDev();
      b.resetAscendantDev();
      b.startAscendantEncounterDev(1);
      b.finishAscendantTransformDev();
      b.forceAscendantPhaseDev(2);
      return 'ASCENDANT active in Phase C (X-12 Overload).';
    },
  },
  {
    id: 'boss_ascendant_purge',
    category: 'boss',
    name: 'ASCENDANT — Final 25% Purge',
    description: 'Triggers ASCENDANT Final 25% Emergency Purge with both wall Relays armed & 4.0s core window.',
    modifies: ['Boss Phase', 'Emergency Purge Relays'],
    startingConditions: 'Observation Sanctum • <=25% HP • Relays Armed',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.teleportToObservationSanctumDev();
      b.resetAscendantDev();
      b.startAscendantEncounterDev(1);
      b.finishAscendantTransformDev();
      b.triggerAscendantFinalSequenceDev();
      return 'ASCENDANT Final 25% Emergency Purge Sequence active.';
    },
  },
  {
    id: 'boss_full_encounter',
    category: 'boss',
    name: 'Boss Full Encounter (Genesis Act II)',
    description: 'Grants Genesis prerequisites, full endgame gear, and positions player at Sub-Level Zero Encounter Console.',
    modifies: ['Protocol Genesis', 'Weapons', 'Bio-Stims', 'Location'],
    startingConditions: 'Sub-Level Zero • Vance -> Thorne Ready',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.grantAllStims();
      b.equipWeapon('xr9_singularity', true);
      b.grantGenesisPrerequisitesDev();
      b.teleportToGenesisEncounterConsoleDev();
      return 'Positioned at Sub-Level Zero Encounter Console for full Vance -> Thorne gauntlet.';
    },
  },

  // =========================================================================
  // C. EASTER EGG PRESETS (10)
  // =========================================================================
  {
    id: 'ee_echo_start',
    category: 'easter_egg',
    name: 'PROJECT ECHO — Start',
    description: 'Resets and starts PROJECT ECHO (Easy Easter Egg) in isolated test session.',
    modifies: ['Project Echo'],
    startingConditions: 'Research Wing • Stage 1 / 3 Clues',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.resetProjectEcho();
      b.startProjectEcho();
      b.teleportToLocation('research');
      return 'Started PROJECT ECHO in Research Wing (isolated test session).';
    },
  },
  {
    id: 'ee_blackbox_freq',
    category: 'easter_egg',
    name: 'BLACKBOX — Frequency Puzzle',
    description: 'Jumps PROJECT ECHO: BLACKBOX directly to Stage 2 (Frequency Calibration Puzzle).',
    modifies: ['Blackbox Quest'],
    startingConditions: 'Blackbox Stage 2 • Power ON',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.startBlackboxDev();
      b.jumpBlackboxStageDev(2);
      return 'Jumped BLACKBOX to Stage 2 (Frequency Calibration).';
    },
  },
  {
    id: 'ee_blackbox_valve',
    category: 'easter_egg',
    name: 'BLACKBOX — Valve Sequence',
    description: 'Jumps PROJECT ECHO: BLACKBOX directly to Stage 3 (Maintenance Tunnels Valve Sequence).',
    modifies: ['Blackbox Quest', 'Location'],
    startingConditions: 'Maint. Tunnels • Blackbox Stage 3',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.startBlackboxDev();
      b.jumpBlackboxStageDev(3);
      b.teleportToLocation('tunnels');
      return 'Jumped BLACKBOX to Stage 3 (Valve Sequence) in Maint. Tunnels.';
    },
  },
  {
    id: 'ee_blackbox_upload',
    category: 'easter_egg',
    name: 'BLACKBOX — Upload Defense',
    description: 'Starts BLACKBOX Stage 5 Upload Defense in Testing Chamber.',
    modifies: ['Blackbox Quest', 'Enemies'],
    startingConditions: 'Testing Chamber • Blackbox Stage 5',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.testBlackboxUploadDefenseDev();
      return 'Started BLACKBOX Upload Defense test.';
    },
  },
  {
    id: 'ee_genesis_start',
    category: 'easter_egg',
    name: 'PROTOCOL: GENESIS — Main Quest Start',
    description: 'Grants prerequisites in test session and teleports to Sub-Level Zero Operations Terminal.',
    modifies: ['Protocol Genesis', 'Location'],
    startingConditions: 'Sub-Level Zero Ops Terminal',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.grantGenesisPrerequisitesDev();
      b.teleportToGenesisTerminalDev();
      return 'PROTOCOL: GENESIS prerequisites granted at Sub-Level Zero Terminal.';
    },
  },
  {
    id: 'ee_xr9_upgrade',
    category: 'easter_egg',
    name: 'XR-9 Upgrade Path Testing',
    description: 'Equips base XR-9, opens all sectors, and teleports to XR-9 Upgrade Workbench.',
    modifies: ['XR-9 Quest', 'Weapons', 'Location'],
    startingConditions: 'XR-9 Workbench • All 4 Paths Available',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.equipWeapon('xr9_resonance', false);
      b.teleportToXr9WorkbenchDev();
      return 'Positioned at XR-9 Upgrade Workbench with base XR-9.';
    },
  },
  {
    id: 'ee_harvester',
    category: 'easter_egg',
    name: 'Bio-Kinetic Harvester Testing',
    description: 'Selects Voltaic XR-9 path, teleports to active quest objective, and prepares Harvester soul capture.',
    modifies: ['XR-9 Quest', 'Harvesters', 'Location'],
    startingConditions: 'XR-9 Harvester Objective',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.selectXr9UpgradePathDev('voltaic');
      b.teleportToXr9QuestObjectiveDev();
      return 'Selected Voltaic path and teleported to Bio-Kinetic Harvester objective.';
    },
  },
  {
    id: 'ee_story_ending',
    category: 'easter_egg',
    name: 'Ending A — Complete Story (Isolated)',
    description: 'Previews Complete the Story ending sequence without writing permanent Easter Egg records.',
    modifies: ['Final Choice', 'Cinematic'],
    startingConditions: 'Isolated Test Session • Ending A',
    run: (b) => playCine(b, 'genesis_ending_complete_story'),
  },
  {
    id: 'ee_survival_ending',
    category: 'easter_egg',
    name: 'Ending B — Continue Survival (Isolated)',
    description: 'Previews Continue Survival ending transfer without altering persistent records.',
    modifies: ['Final Choice', 'Cinematic'],
    startingConditions: 'Isolated Test Session • Ending B',
    run: (b) => playCine(b, 'genesis_ending_continue_survival'),
  },

  // =========================================================================
  // D. WEAPON PRESETS (8)
  // =========================================================================
  {
    id: 'wpn_base_arsenal',
    category: 'weapons',
    name: 'Base Weapon Arsenal',
    description: 'Equips standard tactical rifle with unlimited ammo for recoil, spread, and reload testing.',
    modifies: ['Weapons', 'Ammo'],
    startingConditions: 'Base AR • Unlimited Ammo ON',
    run: (b, cfg) => {
      b.equipWeapon(cfg.weaponId, false);
      b.setUnlimitedAmmo(true);
      b.refillAllAmmo();
      return `Equipped base ${cfg.weaponId} with unlimited ammo.`;
    },
  },
  {
    id: 'wpn_overclock_arsenal',
    category: 'weapons',
    name: 'Overclock Arsenal',
    description: 'Equips Overclocked variant of selected weapon with full magazine & reserve.',
    modifies: ['Weapons', 'Overclock'],
    startingConditions: 'Selected Weapon Overclocked • Full Ammo',
    run: (b, cfg) => {
      b.equipWeapon(cfg.weaponId, true);
      b.refillAllAmmo();
      return `Equipped Overclocked ${cfg.weaponId}.`;
    },
  },
  {
    id: 'wpn_xr9_base',
    category: 'weapons',
    name: 'XR-9 Resonance Prototype (Base)',
    description: 'Equips base XR-9 Resonance Prototype with full energy cells.',
    modifies: ['Weapons'],
    startingConditions: 'XR-9 Base • Full Ammo',
    run: (b) => {
      b.equipWeapon('xr9_resonance', false);
      b.refillAllAmmo();
      return 'Equipped XR-9 Base Prototype.';
    },
  },
  {
    id: 'wpn_xr9_borealis',
    category: 'weapons',
    name: 'XR-9 Borealis (Cryo)',
    description: 'Equips XR-9 Borealis Overclocked cryo-resonance beam/burst variant.',
    modifies: ['Weapons'],
    startingConditions: 'XR-9 Borealis • Full Ammo',
    run: (b) => {
      b.equipWeapon('xr9_borealis', true);
      b.refillAllAmmo();
      return 'Equipped XR-9 Borealis.';
    },
  },
  {
    id: 'wpn_xr9_voltaic',
    category: 'weapons',
    name: 'XR-9 Voltaic (Arc)',
    description: 'Equips XR-9 Voltaic chain-arc resonance variant.',
    modifies: ['Weapons'],
    startingConditions: 'XR-9 Voltaic • Full Ammo',
    run: (b) => {
      b.equipWeapon('xr9_voltaic', true);
      b.refillAllAmmo();
      return 'Equipped XR-9 Voltaic.';
    },
  },
  {
    id: 'wpn_xr9_helios',
    category: 'weapons',
    name: 'XR-9 Helios (Thermal)',
    description: 'Equips XR-9 Helios thermal plasma-lance variant.',
    modifies: ['Weapons'],
    startingConditions: 'XR-9 Helios • Full Ammo',
    run: (b) => {
      b.equipWeapon('xr9_helios', true);
      b.refillAllAmmo();
      return 'Equipped XR-9 Helios.';
    },
  },
  {
    id: 'wpn_xr9_singularity',
    category: 'weapons',
    name: 'XR-9 Singularity (Gravity)',
    description: 'Equips XR-9 Singularity gravity-well resonance variant.',
    modifies: ['Weapons'],
    startingConditions: 'XR-9 Singularity • Full Ammo',
    run: (b) => {
      b.equipWeapon('xr9_singularity', true);
      b.refillAllAmmo();
      return 'Equipped XR-9 Singularity.';
    },
  },
  {
    id: 'wpn_reload_sync',
    category: 'weapons',
    name: 'Reload & Ammo Sync Testing',
    description: 'Sets magazine to 1 round with generous reserve to test physical mag reload animation & HUD sync.',
    modifies: ['Ammo', 'Viewmodel'],
    startingConditions: '1 Round in Mag • 180 Reserve • Unlimited OFF',
    run: (b) => {
      b.setUnlimitedAmmo(false);
      b.setEquippedAmmo(1, 180);
      return 'Set equipped weapon to 1/180 for reload & ammo sync testing.';
    },
  },

  // =========================================================================
  // E. BIO-STIM AND INTERACTION PRESETS (7)
  // =========================================================================
  {
    id: 'stim_all_avail',
    category: 'biostims',
    name: 'All Bio-Stims Powered & Available',
    description: 'Turns Main Power ON, unlocks all doors, removes active stims, and grants 25,000 PTS to test buying any machine.',
    modifies: ['Power', 'Doors', 'Bio-Stims', 'Points'],
    startingConditions: 'Power ON • 0 Active Stims • 25,000 PTS',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.removeAllStims();
      b.setPoints(25000);
      b.pulseAllBioStims();
      return 'All 8 Bio-Stim machines powered & ready for purchase testing (25,000 PTS).';
    },
  },
  {
    id: 'stim_four_cap',
    category: 'biostims',
    name: 'Four-Perk Limit Verification',
    description: 'Equips exactly 4 Bio-Stims (Vitality, Kinetic Loader, Rapid-Fire, Emergency Defib) to verify 4-perk cap.',
    modifies: ['Bio-Stims'],
    startingConditions: '4/4 Bio-Stims Active • 10,000 PTS',
    run: (b) => {
      b.setPower(true);
      b.removeAllStims();
      b.toggleStim('vitality');
      b.toggleStim('reload_stim');
      b.toggleStim('rapid_fire');
      b.toggleStim('emergency_defib');
      b.setPoints(10000);
      return 'Active Bio-Stims set to 4/4 cap for limit enforcement testing.';
    },
  },
  {
    id: 'stim_empty',
    category: 'biostims',
    name: 'Empty Perk Slots',
    description: 'Clears all active Bio-Stims and resets Emergency Defib purchase limit.',
    modifies: ['Bio-Stims'],
    startingConditions: '0 Active Bio-Stims',
    run: (b) => {
      b.removeAllStims();
      b.resetDefibLimit();
      return 'Cleared all Bio-Stims and reset Emergency Defib limit.';
    },
  },
  {
    id: 'stim_full',
    category: 'biostims',
    name: 'Full Perk Slots (All 8)',
    description: 'Grants all 8 Bio-Stims simultaneously for max-stat combat testing.',
    modifies: ['Bio-Stims'],
    startingConditions: 'All 8 Bio-Stims Active',
    run: (b) => {
      b.grantAllStims();
      return 'Granted all 8 Bio-Stims.';
    },
  },
  {
    id: 'stim_ordnance_locker',
    category: 'biostims',
    name: 'Ordnance Locker (Mystery Box)',
    description: 'Teleports directly to active Ordnance Locker with 15,000 PTS for randomized roll testing.',
    modifies: ['Location', 'Points'],
    startingConditions: 'Ordnance Locker • 15,000 PTS',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.setPoints(15000);
      b.teleportToLocation('locker');
      return 'Teleported to Ordnance Locker with 15,000 PTS.';
    },
  },
  {
    id: 'stim_overclock_station',
    category: 'biostims',
    name: 'Overclock Station (Pack-a-Punch)',
    description: 'Powers up facility and teleports to Overclock Station with 15,000 PTS.',
    modifies: ['Power', 'Location', 'Points'],
    startingConditions: 'Testing Chamber Overclock Station • 15,000 PTS',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.setPoints(15000);
      b.teleportToLocation('overclock');
      return 'Teleported to Overclock Station with Power ON & 15,000 PTS.';
    },
  },
  {
    id: 'stim_doors_test',
    category: 'biostims',
    name: 'Purchasable Door Testing',
    description: 'Resets map doors, turns Power ON, and grants 20,000 PTS in Starting Lab to test door prompts & clearance.',
    modifies: ['Doors', 'Points', 'Location'],
    startingConditions: 'Starting Lab • All Doors Closed • 20,000 PTS',
    run: (b) => {
      b.resetMapState();
      b.setPower(true);
      b.setPoints(20000);
      b.teleportToLocation('lab');
      return 'Reset doors in Starting Lab with 20,000 PTS for purchase testing.';
    },
  },

  // =========================================================================
  // F. CINEMATIC PRESETS (7)
  // =========================================================================
  {
    id: 'cine_jian_appearance',
    category: 'cinematics',
    name: 'Vance Aftermath -> Thorne Sanctum Reveal',
    description: 'Replays Vance Aftermath -> Dr. Aris Thorne behind Sanctum glass -> Bulkhead unsealing (Thorne & Sanctum focus).',
    modifies: ['Cinematic Camera', 'Thorne Rig', 'Sanctum Bulkhead'],
    startingConditions: 'Sub-Level Zero • Isolated Replay',
    run: (b) => playCine(b, 'genesis_vance_aftermath_to_sanctum'),
  },
  {
    id: 'cine_vance_breach',
    category: 'cinematics',
    name: 'Vance Containment Cell A Breach & Transform',
    description: 'Replays the 4-beat Cell A containment failure, glass shatter, X-09 extraction, and THE OVERLOADED emergence (Vance focus).',
    modifies: ['Cinematic Camera', 'Vance Rig', 'Cell A Containment'],
    startingConditions: 'Sub-Level Zero Cell A -> Testing Chamber',
    run: (b) => playCine(b, 'genesis_vance_cell_breach_transform'),
  },
  {
    id: 'cine_thorne_transform',
    category: 'cinematics',
    name: 'Thorne Sanctum Intro & X-12 Transformation',
    description: 'Replays Dr. Aris Thorne operating the X-12 apparatus and transforming into ASCENDANT.',
    modifies: ['Cinematic Camera', 'Thorne Rig', 'Ascendant Rig', 'X-12 Apparatus'],
    startingConditions: 'Observation Sanctum • Isolated Replay',
    run: (b) => playCine(b, 'genesis_thorne_x12_transform'),
  },
  {
    id: 'cine_purge_reveal',
    category: 'cinematics',
    name: 'Emergency Purge Sequence Reveal',
    description: 'Replays ASCENDANT 25% Pylon Tether & Emergency Purge Relay arming sequence.',
    modifies: ['Cinematic Camera', 'Ascendant Rig', 'Sanctum Pylon'],
    startingConditions: 'Observation Sanctum • Isolated Replay',
    run: (b) => playCine(b, 'genesis_ascendant_purge_reveal'),
  },
  {
    id: 'cine_ending_story',
    category: 'cinematics',
    name: 'Ending A — Complete Story Cinematic',
    description: 'Replays the in-engine 3D Complete Story ending (Sanctum stabilized -> Bulkhead seal -> Jian Loca & Julian finale).',
    modifies: ['Cinematic Camera', 'Jian Loca Rig', 'Julian Rig'],
    startingConditions: 'Isolated Replay • Quest Records Preserved',
    run: (b) => playCine(b, 'genesis_ending_complete_story'),
  },
  {
    id: 'cine_ending_survival',
    category: 'cinematics',
    name: 'Ending B — Continue Survival Cinematic',
    description: 'Replays the in-engine 3D Continue Survival override & Julian Safe Room transfer sequence.',
    modifies: ['Cinematic Camera', 'Sanctum Pylon', 'Julian Rig'],
    startingConditions: 'Isolated Replay • Quest Records Preserved',
    run: (b) => playCine(b, 'genesis_ending_continue_survival'),
  },
  {
    id: 'cine_echo_blackbox',
    category: 'cinematics',
    name: 'Blackbox Uplink Reveal (Subtitle & Skip Test)',
    description: 'Replays short 4.6s Blackbox Uplink Reveal to quickly test modern captions and SPACE skip behavior.',
    modifies: ['Cinematic Camera', 'Captions'],
    startingConditions: 'Testing Chamber • 4.6s Sequence',
    run: (b) => playCine(b, 'blackbox_upload_reveal'),
  },

  // =========================================================================
  // G. AI AND NAVIGATION PRESETS (7)
  // =========================================================================
  {
    id: 'ai_standard_nav',
    category: 'ai_nav',
    name: 'Standard & Sprinter Navigation',
    description: 'Spawns Standard Walkers and Sprinters with NavGrid bounds overlay enabled.',
    modifies: ['Enemies', 'Nav Debug Vis'],
    startingConditions: 'Current Zone • 4 Standard + 4 Sprinters • Nav Overlay ON',
    run: (b) => {
      b.clearAllEnemies();
      b.setDebugVisFlag('navBounds', true);
      b.spawnDevEnemies('standard', 4, 'front');
      b.spawnDevEnemies('sprinter', 4, 'front');
      return 'Spawned 4 Standard + 4 Sprinters with NavGrid visualization ON.';
    },
  },
  {
    id: 'ai_special_classes',
    category: 'ai_nav',
    name: 'Agile Subject & Armored Unit Nav',
    description: 'Spawns Agile Test Subjects and Armored Containment Units in Testing Chamber to verify special-class pathing.',
    modifies: ['Enemies', 'Location', 'Nav Debug Vis'],
    startingConditions: 'Testing Chamber • 3 Agile + 2 Armored',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.teleportToLocation('testing');
      b.clearAllEnemies();
      b.setDebugVisFlag('navBounds', true);
      b.spawnDevEnemies('agile_subject', 3, 'testing');
      b.spawnDevEnemies('armored_unit', 2, 'testing');
      return 'Spawned 3 Agile Subjects + 2 Armored Units in Testing Chamber.';
    },
  },
  {
    id: 'ai_catwalk_railing',
    category: 'ai_nav',
    name: 'Catwalk & Railing Navigation Test',
    description: 'Teleports player onto Reactor Complex upper catwalk and spawns mixed enemies below to verify railing obstacle & stair routing.',
    modifies: ['Location', 'Enemies', 'Nav Debug Vis'],
    startingConditions: 'Reactor Complex Upper Catwalk • 6 Mixed Enemies Below',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.setDebugVisFlag('navBounds', true);
      b.teleportToLocation('reactor');
      b.clearAllEnemies();
      b.spawnDevEnemies('standard', 2, 'reactor');
      b.spawnDevEnemies('sprinter', 2, 'reactor');
      b.spawnDevEnemies('agile_subject', 1, 'reactor');
      b.spawnDevEnemies('armored_unit', 1, 'reactor');
      return 'Reactor Complex catwalk/railing nav test live (6 mixed enemies).';
    },
  },
  {
    id: 'ai_staircase_slz',
    category: 'ai_nav',
    name: 'Multi-Level Stairwell Navigation',
    description: 'Teleports to Containment Wing stairwell descent (-8.0m Sub-Level Zero) and spawns pursuing enemies.',
    modifies: ['Location', 'Enemies', 'Nav Debug Vis'],
    startingConditions: 'Sub-Level Zero Stairwell • 5 Mixed Enemies',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.setDebugVisFlag('navBounds', true);
      b.teleportToCoords(18.1, -58.5, Math.PI);
      b.clearAllEnemies();
      b.spawnDevEnemies('standard', 3, 'containment');
      b.spawnDevEnemies('sprinter', 2, 'containment');
      return 'Multi-level stairwell descent navigation test active at Y=-4.0m mid-landing.';
    },
  },
  {
    id: 'ai_window_entry',
    category: 'ai_nav',
    name: 'Window Barrier Navigation',
    description: 'Spawns zombies at window barricades in Starting Lab to test plank tear-down & vaulting.',
    modifies: ['Location', 'Enemies'],
    startingConditions: 'Starting Lab • 5 Window Spawns',
    run: (b) => {
      b.teleportToLocation('lab');
      b.clearAllEnemies();
      b.spawnDevEnemies('standard', 5, 'window');
      return 'Spawned 5 zombies at Starting Lab window barriers.';
    },
  },
  {
    id: 'ai_nav_diagnostics',
    category: 'ai_nav',
    name: 'Run AI Navigation Audit',
    description: 'Executes live AI stuck-entity & invalid-geometry check across all active enemies.',
    modifies: ['Diagnostics'],
    startingConditions: 'Non-destructive live audit',
    run: (b) => {
      const rep = b.runAiNavigationCheck();
      return `AI Nav Audit: ${rep.totalAlive} alive, ${rep.stuckCount} stuck, ${rep.invalidGeometryCount} geometry errors.`;
    },
  },

  // =========================================================================
  // H. ENVIRONMENT AND ASSET PRESETS (6)
  // =========================================================================
  {
    id: 'env_clearance_audit',
    category: 'environment',
    name: 'Environment Clearance Audit',
    description:
      'Audits all 17 sectors for doorway/window obstructions AND storytelling record placement (floating, clipping, support, Cell A/B visibility, interactable clearance), displays 3D clearance volumes, and reports pass/fail summary.',
    modifies: ['Clearance Audit', 'Record Placement Audit', '3D Clearance Overlay', 'AI Paused'],
    startingConditions: 'All 17 Sectors • Clearance & Record Placement Audit • AI Paused',
    run: (b) => {
      b.setAiPaused(true);
      const clr = b.runEnvironmentClearanceAudit();
      const rep = b.runMapValidation();
      b.setClearanceAuditOverlayEnabled(true);
      b.setMapDebugVisFlag('colliders', true);
      const ra = clr.recordAudit;
      const status = clr.passed && rep.errors === 0 ? 'PASS' : 'FAIL';
      return `Environment Clearance Audit [${status}]: ${clr.totalPassagesInspected} passages & ${ra.totalInspected} storytelling objects (${ra.passedCount}/${ra.totalInspected} PASS, Floating:${ra.floatingCount}, Clipping:${ra.clippingCount}, CellA:${ra.cellAUnobstructed ? 'CLEAR' : 'BLOCKED'}, CellB:${ra.cellBUnobstructed ? 'CLEAR' : 'BLOCKED'}) • ${clr.criticalFailures} critical, ${clr.warnings} warnings, MapValErr:${rep.errors}.`;
    },
  },
  {
    id: 'env_biostim_inspect',
    category: 'environment',
    name: 'Bio-Stim Machine Inspection',
    description: 'Turns Power ON, unlocks all doors, and teleports to Research Wing beside Kinetic Loader & Precision Optics machines.',
    modifies: ['Power', 'Location', 'AI Paused'],
    startingConditions: 'Research Wing • AI Paused • Power ON',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.setAiPaused(true);
      b.clearAllEnemies();
      b.teleportToCoords(14.5, -24.5, -0.4);
      return 'AI paused in Research Wing for Bio-Stim machine & signage inspection.';
    },
  },
  {
    id: 'env_signage_inspect',
    category: 'environment',
    name: 'Facility Signage Inspection',
    description: 'Pauses AI and teleports to Starting Lab / Barracks hub to inspect Cold-War enamel signage plates.',
    modifies: ['Power', 'Location', 'AI Paused'],
    startingConditions: 'Starting Lab Hub • AI Paused',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.setAiPaused(true);
      b.clearAllEnemies();
      b.teleportToCoords(0.0, 2.5, Math.PI);
      return 'AI paused at Starting Lab hub for Cold-War facility signage inspection.';
    },
  },
  {
    id: 'env_collision_vis',
    category: 'environment',
    name: 'Prop Collision & Interactable Debug Vis',
    description: 'Enables collider wireframes, interactable ranges, and player floor alignment telemetry.',
    modifies: ['Map Debug Vis'],
    startingConditions: 'Collider & Interactable Overlays ON',
    run: (b) => {
      b.setMapDebugVisFlag('colliders', true);
      b.setMapDebugVisFlag('interactions', true);
      b.setMapDebugVisFlag('doorwayZones', true);
      return 'Enabled collider, interactable, and door-bound debug overlays.';
    },
  },
  {
    id: 'env_lighting_inspect',
    category: 'environment',
    name: 'Lighting & Transition Inspection',
    description: 'Enables lighting debug visualization and teleports to Sub-Level Zero Observation Corridor.',
    modifies: ['Lighting Vis', 'Location', 'AI Paused'],
    startingConditions: 'Sub-Level Zero • Lighting Debug ON',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.setAiPaused(true);
      b.setLightingVisFlag('lightingBoundaries', true);
      b.teleportToCoords(22.0, -75.5, 0);
      return 'Lighting inspection active in Sub-Level Zero Observation Corridor.';
    },
  },
  {
    id: 'env_noclip_fly',
    category: 'environment',
    name: 'Sector-by-Sector Free-Flight Audit',
    description: 'Pauses AI, enables Flight + Noclip (independent toggles preserved) for rapid 17-sector inspection.',
    modifies: ['Dev Movement', 'AI Paused'],
    startingConditions: 'Flight ON • Noclip ON • AI Paused',
    run: (b) => {
      b.setAiPaused(true);
      b.setFlightMode(true);
      b.setNoclipMode(true);
      return 'Enabled Flight + Noclip free-inspection mode (AI paused).';
    },
  },

  // =========================================================================
  // I. PERFORMANCE PRESETS (7)
  // =========================================================================
  {
    id: 'perf_ultra',
    category: 'performance',
    name: 'Ultra — Desktop Profile',
    description: 'Applies Ultra graphics preset and enables live performance telemetry HUD.',
    modifies: ['Graphics Preset', 'Perf HUD'],
    startingConditions: 'Ultra Preset • Perf HUD ON',
    simulatedProfileLabel: 'SIMULATED DESKTOP PROFILE',
    run: (b) => {
      b.setGraphicsPreset('ultra');
      b.setDebugVisFlag('perfHud', true);
      return 'Applied Ultra graphics preset (Desktop profile) with Perf HUD ON.';
    },
  },
  {
    id: 'perf_medium',
    category: 'performance',
    name: 'Medium — Desktop Profile',
    description: 'Applies Medium graphics preset and enables live performance telemetry HUD.',
    modifies: ['Graphics Preset', 'Perf HUD'],
    startingConditions: 'Medium Preset • Perf HUD ON',
    simulatedProfileLabel: 'SIMULATED DESKTOP PROFILE',
    run: (b) => {
      b.setGraphicsPreset('medium');
      b.setDebugVisFlag('perfHud', true);
      return 'Applied Medium graphics preset with Perf HUD ON.';
    },
  },
  {
    id: 'perf_low',
    category: 'performance',
    name: 'Low — Desktop Profile',
    description: 'Applies Low graphics preset and enables live performance telemetry HUD.',
    modifies: ['Graphics Preset', 'Perf HUD'],
    startingConditions: 'Low Preset • Perf HUD ON',
    simulatedProfileLabel: 'SIMULATED LOW-SPEC PROFILE',
    run: (b) => {
      b.setGraphicsPreset('low');
      b.setDebugVisFlag('perfHud', true);
      return 'Applied Low graphics preset with Perf HUD ON.';
    },
  },
  {
    id: 'perf_potato',
    category: 'performance',
    name: 'Potato — Chromebook Profile',
    description: 'Applies Potato / Chromebook preset with minimal shadows, lowest LODs, and Perf HUD.',
    modifies: ['Graphics Preset', 'Perf HUD'],
    startingConditions: 'Potato Preset • Perf HUD ON',
    simulatedProfileLabel: 'SIMULATED CHROMEBOOK PROFILE',
    run: (b) => {
      b.setGraphicsPreset('potato');
      b.setDebugVisFlag('perfHud', true);
      return 'Applied Potato / Chromebook preset with Perf HUD ON.';
    },
  },
  {
    id: 'perf_high_particle',
    category: 'performance',
    name: 'High Particle Stress Test',
    description: 'Triggers pooled VFX particle burst stress test with live FPS & frame-time HUD.',
    modifies: ['Particles', 'Perf HUD'],
    startingConditions: 'Pooled VFX Stress Burst • Perf HUD ON',
    simulatedProfileLabel: 'SIMULATED STRESS LOAD',
    run: (b) => {
      b.setDebugVisFlag('perfHud', true);
      b.triggerParticleStressTest();
      return 'Triggered particle stress test with Perf HUD ON.';
    },
  },
  {
    id: 'perf_high_enemy',
    category: 'performance',
    name: 'High Enemy Load Stress Test',
    description: 'Spawns 24 active enemies across Testing Chamber to measure AI + animation + draw-call budget.',
    modifies: ['Enemies', 'Perf HUD'],
    startingConditions: '24 Active Enemies • Perf HUD ON',
    simulatedProfileLabel: 'SIMULATED STRESS LOAD',
    run: (b) => {
      b.setPower(true);
      b.unlockAllDoors();
      b.setDebugVisFlag('perfHud', true);
      b.teleportToLocation('testing');
      b.clearAllEnemies();
      b.spawnDevEnemies('standard', 12, 'testing');
      b.spawnDevEnemies('sprinter', 8, 'testing');
      b.spawnDevEnemies('agile_subject', 2, 'testing');
      b.spawnDevEnemies('armored_unit', 2, 'testing');
      return 'Spawned 24-enemy performance stress load in Testing Chamber.';
    },
  },
  {
    id: 'perf_integrity_reset',
    category: 'performance',
    name: 'Gameplay Integrity & Cleanup Check',
    description: 'Verifies gameplay integrity and confirms zero duplicate entities or leaked pools.',
    modifies: ['Diagnostics'],
    startingConditions: 'Non-destructive Integrity Check',
    run: (b) => {
      const rep = b.verifyGameplayIntegrity();
      const m = b.getGraphicsMetrics();
      return `Integrity: ${rep.ok ? 'PASS' : 'CHECK'} • ${Math.round(m.fps)} FPS (${m.frameMs.toFixed(1)}ms) • ${m.drawCalls} draw calls.`;
    },
  },
];
