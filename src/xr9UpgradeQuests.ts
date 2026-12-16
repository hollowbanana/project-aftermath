import * as THREE from 'three';
import { GraphicsPresetId, ZoneId } from './types';
import {
  ALL_XR9_UPGRADE_VARIANTS,
  getXr9WeaponIdForVariant,
  XR9_UPGRADED_RECHARGE_COST,
  XR9_VARIANT_META,
  XR9_WEAPON_ID,
  Xr9UpgradeVariant,
  Xr9WeaponId,
  Xr9WorkbenchManager,
} from './xr9Resonance';
import {
  BioKineticHarvesterManager,
  HARVESTER_SPECS,
  HarvesterEnemyType,
  HarvesterId,
} from './bioKineticHarvester';
import { Xr9UpgradeInfraNode } from './xr9UpgradeInfrastructure';

/**
 * PROJECT AFTERMATH — PHASE 6.7.5
 * XR-9 FOUR-PATH UPGRADE QUEST SYSTEM (PROTOCOL: GENESIS)
 *
 * Implements the four independent 5-step upgrade quests for the XR-9 Resonance Emitter:
 *  1) Borealis    (Cryo-Static — Crowd Control)         [Assigned Harvester: BKH-01 Research Wing]
 *  2) Voltaic     (Arc-Tesla — Anti-Armor & Chain)      [Assigned Harvester: BKH-02 Reactor Complex]
 *  3) Helios      (Thermal-Plasma — Area Denial)        [Assigned Harvester: BKH-02 Reactor Complex]
 *  4) Singularity (Gravity-Shear — Horde Compression)   [Assigned Harvester: BKH-03 Testing Chamber]
 *
 * Strict scope: XR-9 upgrade quests, Sub-Level Zero workbench activation & final stabilization,
 * Bio-Kinetic Harvester read-only recognition, per-player lock & multiplayer sync.
 * Does NOT implement Vance's mini-boss, Dr. Thorne's boss, Observation Sanctum boss, or endings.
 */

export type Xr9QuestStepNumber = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Xr9QuestStepDef {
  step: 1 | 2 | 3 | 4 | 5;
  code: string;
  title: string;
  locationLabel: string;
  zone: ZoneId;
  nodeIds: readonly string[];
  requiredNodeCount: number;
  requiresAssignedHarvester?: boolean;
  combatRequirement?: {
    enemyType: 'ember_hound' | 'armored_unit';
    count: number;
    encounterNodeIds: readonly string[];
  };
  useWorkbench?: boolean;
}

export interface Xr9QuestPathDef {
  variant: Xr9UpgradeVariant;
  weaponId: Xr9WeaponId;
  name: string;
  shortName: string;
  subtitle: string;
  roleLabel: string;
  accentHex: number;
  cssAccent: string;
  assignedHarvesterId: HarvesterId;
  assignedHarvesterCode: string;
  assignedHarvesterZoneLabel: string;
  clueTitle: string;
  clueLore: string;
  steps: readonly [
    Xr9QuestStepDef,
    Xr9QuestStepDef,
    Xr9QuestStepDef,
    Xr9QuestStepDef,
    Xr9QuestStepDef,
  ];
}

export const XR9_QUEST_PATHS: Readonly<Record<Xr9UpgradeVariant, Xr9QuestPathDef>> = {
  borealis: {
    variant: 'borealis',
    weaponId: 'xr9_borealis',
    name: 'XR-9 Borealis',
    shortName: 'BOREALIS',
    subtitle: 'CRYO-STATIC CONVERTER',
    roleLabel: 'CROWD CONTROL',
    accentHex: 0x6ce8ff,
    cssAccent: '#6ce8ff',
    assignedHarvesterId: 'harvester_research',
    assignedHarvesterCode: 'BKH-01',
    assignedHarvesterZoneLabel: 'RESEARCH WING',
    clueTitle: 'BOREALIS RESEARCH LOG // FILE CR-09',
    clueLore:
      'Cryo-Static emitters require supercooled manifold pressure from the Maintenance Tunnels, the Cryo Core vaulted in Auxiliary Research, and BKH-01 resonance stabilization in Containment.',
    steps: [
      {
        step: 1,
        code: 'clue',
        title: 'Discover Borealis Research Clue',
        locationLabel: 'RESEARCH WING',
        zone: 'research',
        nodeIds: ['xr9_clue_borealis'],
        requiredNodeCount: 1,
      },
      {
        step: 2,
        code: 'coolant_infra',
        title: 'Purge Coolant Infrastructure (3 Valves)',
        locationLabel: 'MAINTENANCE TUNNELS',
        zone: 'tunnels',
        nodeIds: ['borealis_pipe_1', 'borealis_pipe_2', 'borealis_pipe_3'],
        requiredNodeCount: 3,
      },
      {
        step: 3,
        code: 'cryo_core',
        title: 'Recover Cryo Core',
        locationLabel: 'AUXILIARY RESEARCH',
        zone: 'aux_research',
        nodeIds: ['borealis_cryo_core'],
        requiredNodeCount: 1,
      },
      {
        step: 4,
        code: 'cryo_containment',
        title: 'Install Cryo Core at Containment Cradle',
        locationLabel: 'CONTAINMENT WING',
        zone: 'containment',
        nodeIds: ['borealis_charging_cradle'],
        requiredNodeCount: 1,
        requiresAssignedHarvester: true,
      },
      {
        step: 5,
        code: 'stabilize',
        title: 'Stabilize XR-9 Borealis at Workbench',
        locationLabel: 'SUB-LEVEL ZERO WORKBENCH',
        zone: 'sublevel_zero',
        nodeIds: [],
        requiredNodeCount: 0,
        useWorkbench: true,
      },
    ],
  },
  voltaic: {
    variant: 'voltaic',
    weaponId: 'xr9_voltaic',
    name: 'XR-9 Voltaic',
    shortName: 'VOLTAIC',
    subtitle: 'ARC-TESLA RESONATOR',
    roleLabel: 'ANTI-ARMOR / CHAIN',
    accentHex: 0x4ca8ff,
    cssAccent: '#4ca8ff',
    assignedHarvesterId: 'harvester_reactor',
    assignedHarvesterCode: 'BKH-02',
    assignedHarvesterZoneLabel: 'REACTOR COMPLEX',
    clueTitle: 'VOLTAIC SCHEMATIC // FILE VT-14',
    clueLore:
      'Arc-Tesla conversion routes high-voltage discharge through Power Station junction boxes, Reactor Complex lightning rods (fed by BKH-02), and the Industrial Warehouse Arc Coil.',
    steps: [
      {
        step: 1,
        code: 'clue',
        title: 'Discover Voltaic Research Clue',
        locationLabel: 'POWER STATION',
        zone: 'power',
        nodeIds: ['xr9_clue_voltaic'],
        requiredNodeCount: 1,
      },
      {
        step: 2,
        code: 'electrical_junctions',
        title: 'Activate Electrical Junctions (3 Boxes)',
        locationLabel: 'POWER STATION',
        zone: 'power',
        nodeIds: ['voltaic_junction_1', 'voltaic_junction_2', 'voltaic_junction_3'],
        requiredNodeCount: 3,
      },
      {
        step: 3,
        code: 'lightning_rods',
        title: 'Charge Lightning Collection Rods (2 Rods)',
        locationLabel: 'REACTOR COMPLEX',
        zone: 'reactor',
        nodeIds: ['voltaic_lightning_rod_1', 'voltaic_lightning_rod_2'],
        requiredNodeCount: 2,
        requiresAssignedHarvester: true,
      },
      {
        step: 4,
        code: 'arc_coil',
        title: 'Recover Arc Coil',
        locationLabel: 'INDUSTRIAL WAREHOUSE',
        zone: 'warehouse',
        nodeIds: ['voltaic_arc_coil'],
        requiredNodeCount: 1,
      },
      {
        step: 5,
        code: 'stabilize',
        title: 'Install & Stabilize Arc Coil at Workbench',
        locationLabel: 'SUB-LEVEL ZERO WORKBENCH',
        zone: 'sublevel_zero',
        nodeIds: [],
        requiredNodeCount: 0,
        useWorkbench: true,
      },
    ],
  },
  helios: {
    variant: 'helios',
    weaponId: 'xr9_helios',
    name: 'XR-9 Helios',
    shortName: 'HELIOS',
    subtitle: 'THERMAL-PLASMA EMITTER',
    roleLabel: 'AREA DENIAL',
    accentHex: 0xff7b29,
    cssAccent: '#ff7b29',
    assignedHarvesterId: 'harvester_reactor',
    assignedHarvesterCode: 'BKH-02',
    assignedHarvesterZoneLabel: 'REACTOR COMPLEX',
    clueTitle: 'HELIOS FIELD LOG // FILE HL-22',
    clueLore:
      'Thermal-Plasma containment draws igniter fuel from Loading Bay & Exterior canisters, calibrates against Ember Hound thermal signatures in Military Ops, and harvests the Reactor Thermal Matrix via BKH-02.',
    steps: [
      {
        step: 1,
        code: 'clue',
        title: 'Discover Helios Research Clue',
        locationLabel: 'MILITARY OPS',
        zone: 'ops',
        nodeIds: ['xr9_clue_helios'],
        requiredNodeCount: 1,
      },
      {
        step: 2,
        code: 'thermal_canisters',
        title: 'Activate Thermal Canisters (3 Units)',
        locationLabel: 'LOADING BAY / EXTERIOR',
        zone: 'loading',
        nodeIds: ['helios_canister_1', 'helios_canister_2', 'helios_canister_3'],
        requiredNodeCount: 3,
      },
      {
        step: 3,
        code: 'ember_hound_surge',
        title: 'Complete Ember Hound Thermal Surge (3 Hounds)',
        locationLabel: 'MILITARY OPS',
        zone: 'ops',
        nodeIds: ['helios_ops_surge'],
        requiredNodeCount: 1,
        combatRequirement: {
          enemyType: 'ember_hound',
          count: 3,
          encounterNodeIds: ['helios_ops_surge'],
        },
      },
      {
        step: 4,
        code: 'thermal_matrix',
        title: 'Recover Thermal Matrix',
        locationLabel: 'REACTOR COMPLEX',
        zone: 'reactor',
        nodeIds: ['helios_thermal_matrix'],
        requiredNodeCount: 1,
        requiresAssignedHarvester: true,
      },
      {
        step: 5,
        code: 'stabilize',
        title: 'Install & Stabilize Thermal Matrix at Workbench',
        locationLabel: 'SUB-LEVEL ZERO WORKBENCH',
        zone: 'sublevel_zero',
        nodeIds: [],
        requiredNodeCount: 0,
        useWorkbench: true,
      },
    ],
  },
  singularity: {
    variant: 'singularity',
    weaponId: 'xr9_singularity',
    name: 'XR-9 Singularity',
    shortName: 'SINGULARITY',
    subtitle: 'GRAVITY-SHEAR PROJECTOR',
    roleLabel: 'HORDE COMPRESSION',
    accentHex: 0xa462ff,
    cssAccent: '#a462ff',
    assignedHarvesterId: 'harvester_testing',
    assignedHarvesterCode: 'BKH-03',
    assignedHarvesterZoneLabel: 'CENTRAL TESTING CHAMBER',
    clueTitle: 'SINGULARITY ARCHIVE // FILE SG-00',
    clueLore:
      'Gravity-Shear projection aligns Research Archives gravimetric sensors, captures an Armored Containment Unit kinetic signature in Central Testing (powered by BKH-03), and extracts the Shear Core beside Overclock.',
    steps: [
      {
        step: 1,
        code: 'clue',
        title: 'Discover Singularity Research Clue',
        locationLabel: 'RESEARCH ARCHIVES',
        zone: 'archives',
        nodeIds: ['xr9_clue_singularity'],
        requiredNodeCount: 1,
      },
      {
        step: 2,
        code: 'gravity_sensors',
        title: 'Calibrate Gravity Sensors (3 Sensors)',
        locationLabel: 'RESEARCH ARCHIVES',
        zone: 'archives',
        nodeIds: ['singularity_sensor_1', 'singularity_sensor_2', 'singularity_sensor_3'],
        requiredNodeCount: 3,
      },
      {
        step: 3,
        code: 'armored_unit_objective',
        title: 'Neutralize Armored Containment Unit at Receptor',
        locationLabel: 'CENTRAL TESTING CHAMBER',
        zone: 'testing',
        nodeIds: ['singularity_testing_receptor', 'singularity_sublevel_receptor'],
        requiredNodeCount: 1,
        requiresAssignedHarvester: true,
        combatRequirement: {
          enemyType: 'armored_unit',
          count: 1,
          encounterNodeIds: ['singularity_testing_receptor', 'singularity_sublevel_receptor'],
        },
      },
      {
        step: 4,
        code: 'shear_core',
        title: 'Recover Shear Core',
        locationLabel: 'OVERCLOCK STATION',
        zone: 'testing',
        nodeIds: ['singularity_shear_core'],
        requiredNodeCount: 1,
      },
      {
        step: 5,
        code: 'stabilize',
        title: 'Install & Stabilize Shear Core at Workbench',
        locationLabel: 'SUB-LEVEL ZERO WORKBENCH',
        zone: 'sublevel_zero',
        nodeIds: [],
        requiredNodeCount: 0,
        useWorkbench: true,
      },
    ],
  },
};

export interface Xr9PlayerQuestState {
  playerId: string;
  selectedPath: Xr9UpgradeVariant | null;
  step: Xr9QuestStepNumber; // 0 = not started, 1..5 = active step, 6 = completed
  completedNodeIds: Set<string>;
  combatEncounterTriggered: boolean;
  combatProgress: number;
  combatTarget: number;
  countedCombatEnemyIds: Set<number>;
  upgradeRewardGranted: boolean;
  lastInteractAtMs: number;
}

export interface Xr9PlayerQuestSnapshot {
  playerId: string;
  selectedPath: Xr9UpgradeVariant | null;
  step: Xr9QuestStepNumber;
  completed: boolean;
  upgradeRewardGranted: boolean;
  completedNodeIds: string[];
  combatEncounterTriggered: boolean;
  combatProgress: number;
  combatTarget: number;
  assignedHarvesterId: HarvesterId | null;
  assignedHarvesterCode: string | null;
  assignedHarvesterCompleted: boolean;
  activeStepTitle: string;
  activeStepLocation: string;
  activeStepProgressText: string;
  readyToStabilize: boolean;
}

export interface Xr9QuestSyncSnapshot {
  revision: number;
  teamHasUpgradedXr9: boolean;
  teamUpgradedCount: number;
  harvestersCompleted: Record<HarvesterId, boolean>;
  players: Record<string, Xr9PlayerQuestSnapshot>;
}

export interface Xr9QuestNodeInteractionResult {
  success: boolean;
  reason:
    | 'step_progressed'
    | 'step_completed'
    | 'encounter_triggered'
    | 'harvester_required'
    | 'already_completed'
    | 'wrong_path_or_step'
    | 'no_active_quest'
    | 'debounced';
  variant: Xr9UpgradeVariant | null;
  stepBefore: Xr9QuestStepNumber;
  stepAfter: Xr9QuestStepNumber;
  spawnEncounterType?: 'ember_hound' | 'armored_unit';
  spawnEncounterCount?: number;
  requiredHarvesterCode?: string;
  requiredHarvesterZone?: string;
  clueTitle?: string;
  clueLore?: string;
  message: string;
}

export interface Xr9QuestCombatCreditResult {
  creditedPlayers: Array<{
    playerId: string;
    variant: Xr9UpgradeVariant;
    progress: number;
    target: number;
    stepCompleted: boolean;
  }>;
}

export interface Xr9QuestStabilizeResult {
  success: boolean;
  reason:
    | 'upgraded'
    | 'already_upgraded'
    | 'not_ready'
    | 'no_base_xr9'
    | 'lock_rejected';
  variant: Xr9UpgradeVariant | null;
  weaponId: Xr9WeaponId | null;
}

export interface Xr9UpgradeQuestValidationReport {
  passed: boolean;
  checks: Record<string, boolean>;
  notes: string[];
}

const INTERACT_DEBOUNCE_MS = 180;

/**
 * Authoritative manager for Phase 6.7.5 XR-9 Four-Path Upgrade Quests.
 * Supports independent per-player path selection & permanent lock, simultaneous
 * same-path and different-path progression, duplicate-interaction protection,
 * read-only Bio-Kinetic Harvester recognition, disconnect/join-in-progress isolation,
 * and match-level state synchronization.
 */
export class Xr9UpgradeQuestManager {
  private states = new Map<string, Xr9PlayerQuestState>();
  private revision = 0;

  constructor(
    private workbenchMgr: Xr9WorkbenchManager,
    private harvesterMgr: BioKineticHarvesterManager
  ) {
    this.registerPlayer('local');
  }

  public registerPlayer(playerId: string): Xr9PlayerQuestState {
    let st = this.states.get(playerId);
    if (!st) {
      st = {
        playerId,
        selectedPath: null,
        step: 0,
        completedNodeIds: new Set<string>(),
        combatEncounterTriggered: false,
        combatProgress: 0,
        combatTarget: 0,
        countedCombatEnemyIds: new Set<number>(),
        upgradeRewardGranted: false,
        lastInteractAtMs: 0,
      };
      this.states.set(playerId, st);
    }
    return st;
  }

  /**
   * Disconnect clears ONLY that player's personal quest state (and leaves all other players
   * and all Bio-Kinetic Harvesters completely untouched).
   */
  public handlePlayerDisconnect(playerId: string): Xr9QuestSyncSnapshot {
    this.states.delete(playerId);
    this.revision += 1;
    return this.getSyncSnapshot();
  }

  /**
   * Join-in-progress registers the new player with a fresh personal quest state
   * and returns the current match-level sync snapshot.
   */
  public handlePlayerJoin(playerId: string): Xr9QuestSyncSnapshot {
    this.registerPlayer(playerId);
    this.revision += 1;
    return this.getSyncSnapshot();
  }

  public isHarvesterCompleted(id: HarvesterId): boolean {
    return this.harvesterMgr.getUnitState(id).status === 'completed';
  }

  public getHarvesterStatusSummary(id: HarvesterId): {
    code: string;
    zoneLabel: string;
    status: 'inactive' | 'active' | 'completed';
    currentKills: number;
    requiredKills: number;
  } {
    const u = this.harvesterMgr.getUnitState(id);
    return {
      code: u.code,
      zoneLabel: u.zoneLabel,
      status: u.status,
      currentKills: u.currentKills,
      requiredKills: u.lockedRequiredKills,
    };
  }

  /**
   * Returns true if `playerId` owns the base XR-9 (crafted & not yet upgraded) and has not yet
   * selected an upgrade path.
   */
  public canSelectPath(playerId: string, currentlyCarryingBaseXr9?: boolean): boolean {
    const claim = this.workbenchMgr.getPlayerClaim(playerId);
    if (!claim.crafted || claim.upgradedVariant !== null) return false;
    if (currentlyCarryingBaseXr9 === false) return false;
    const st = this.registerPlayer(playerId);
    return st.selectedPath === null && st.step === 0 && !st.upgradeRewardGranted;
  }

  /**
   * Selects and permanently locks one of the four upgrade paths for `playerId` for the match.
   * Requires base XR-9 ownership. Rejects if already locked or upgraded.
   */
  public selectPath(
    playerId: string,
    variant: Xr9UpgradeVariant,
    currentlyCarryingBaseXr9?: boolean
  ): { ok: boolean; reason?: string; state: Xr9PlayerQuestSnapshot } {
    if (!this.canSelectPath(playerId, currentlyCarryingBaseXr9)) {
      const claim = this.workbenchMgr.getPlayerClaim(playerId);
      const st = this.registerPlayer(playerId);
      const reason = !claim.crafted
        ? 'base_xr9_required'
        : claim.upgradedVariant !== null || st.upgradeRewardGranted
          ? 'already_upgraded'
          : st.selectedPath !== null
            ? 'path_already_locked'
            : 'not_carrying_base_xr9';
      return { ok: false, reason, state: this.getPlayerSnapshot(playerId) };
    }

    const st = this.registerPlayer(playerId);
    st.selectedPath = variant;
    st.step = 1;
    st.completedNodeIds.clear();
    st.combatEncounterTriggered = false;
    st.combatProgress = 0;
    st.combatTarget = 0;
    st.countedCombatEnemyIds.clear();
    this.revision += 1;
    return { ok: true, state: this.getPlayerSnapshot(playerId) };
  }

  public getActiveStepDef(playerId: string): Xr9QuestStepDef | null {
    const st = this.registerPlayer(playerId);
    if (!st.selectedPath || st.step < 1 || st.step > 5) return null;
    return XR9_QUEST_PATHS[st.selectedPath].steps[st.step - 1] ?? null;
  }

  /**
   * Evaluates whether a world infrastructure node is relevant/interactive for `playerId` right now.
   */
  public getNodePromptInfo(
    playerId: string,
    nodeId: string
  ): {
    relevant: boolean;
    canTrigger: boolean;
    promptHtml: string;
    statusLabel: string;
  } | null {
    const st = this.registerPlayer(playerId);
    if (!st.selectedPath || st.step < 1 || st.step > 5) return null;

    const pathDef = XR9_QUEST_PATHS[st.selectedPath];
    const stepDef = pathDef.steps[st.step - 1];
    if (!stepDef || !stepDef.nodeIds.includes(nodeId)) return null;

    // Check if already completed by this player
    if (st.completedNodeIds.has(nodeId)) {
      // For combat encounter relay nodes (Step 3 Helios / Singularity), show combat progress while active
      if (stepDef.combatRequirement && st.combatEncounterTriggered) {
        return {
          relevant: true,
          canTrigger: false,
          promptHtml: `${pathDef.shortName} STEP ${st.step}/5 <span class="cost-tag">[${stepDef.combatRequirement.enemyType === 'ember_hound' ? 'EMBER HOUNDS' : 'ARMORED UNIT'} ${st.combatProgress}/${st.combatTarget}]</span>`,
          statusLabel: `COMBAT ${st.combatProgress}/${st.combatTarget}`,
        };
      }
      return {
        relevant: true,
        canTrigger: false,
        promptHtml: `${pathDef.shortName} NODE <span class="cost-tag">[COMPLETED]</span>`,
        statusLabel: 'COMPLETED',
      };
    }

    // Check assigned Bio-Kinetic Harvester readiness (read-only!)
    if (stepDef.requiresAssignedHarvester && !this.isHarvesterCompleted(pathDef.assignedHarvesterId)) {
      const h = this.getHarvesterStatusSummary(pathDef.assignedHarvesterId);
      return {
        relevant: true,
        canTrigger: false,
        promptHtml: `${pathDef.shortName}: ${stepDef.title.toUpperCase()} <span class="cost-tag cant-afford">[CHARGE ${h.code} IN ${h.zoneLabel} ${h.currentKills}/${h.requiredKills}]</span>`,
        statusLabel: `NEEDS ${h.code}`,
      };
    }

    // Actionable!
    const doneInStep = stepDef.nodeIds.filter((id) => st.completedNodeIds.has(id)).length;
    const progressTag =
      stepDef.requiredNodeCount > 1
        ? ` [${doneInStep}/${stepDef.requiredNodeCount}]`
        : '';

    const verb =
      stepDef.step === 1
        ? 'INSPECT'
        : stepDef.combatRequirement
          ? 'INITIATE'
          : stepDef.code.includes('core') || stepDef.code.includes('coil') || stepDef.code.includes('matrix')
            ? 'RECOVER'
            : stepDef.code === 'cryo_containment'
              ? 'INSTALL CORE'
              : 'ACTIVATE';

    return {
      relevant: true,
      canTrigger: true,
      promptHtml: `<span class="key-cap">F</span> ${verb} — ${pathDef.shortName} STEP ${st.step}/5 <span class="cost-tag">[${stepDef.title.toUpperCase()}${progressTag}]</span>`,
      statusLabel: 'READY',
    };
  }

  /**
   * Authoritatively processes an interaction with an XR-9 upgrade quest infrastructure node.
   * Guards against duplicate clicks, wrong step/path, and incomplete assigned Harvesters.
   */
  public interactWithNode(
    playerId: string,
    nodeId: string,
    nowMs = Date.now()
  ): Xr9QuestNodeInteractionResult {
    const st = this.registerPlayer(playerId);
    if (!st.selectedPath || st.step < 1 || st.step > 5) {
      return {
        success: false,
        reason: 'no_active_quest',
        variant: st.selectedPath,
        stepBefore: st.step,
        stepAfter: st.step,
        message: 'No active XR-9 upgrade quest.',
      };
    }

    if (nowMs - st.lastInteractAtMs < INTERACT_DEBOUNCE_MS) {
      return {
        success: false,
        reason: 'debounced',
        variant: st.selectedPath,
        stepBefore: st.step,
        stepAfter: st.step,
        message: 'Interaction debounced.',
      };
    }

    const pathDef = XR9_QUEST_PATHS[st.selectedPath];
    const stepDef = pathDef.steps[st.step - 1];
    if (!stepDef || !stepDef.nodeIds.includes(nodeId)) {
      return {
        success: false,
        reason: 'wrong_path_or_step',
        variant: st.selectedPath,
        stepBefore: st.step,
        stepAfter: st.step,
        message: `Node ${nodeId} is not active for ${pathDef.shortName} Step ${st.step}.`,
      };
    }

    if (st.completedNodeIds.has(nodeId)) {
      return {
        success: false,
        reason: 'already_completed',
        variant: st.selectedPath,
        stepBefore: st.step,
        stepAfter: st.step,
        message: 'Objective node already completed.',
      };
    }

    // Strict read-only Harvester check (never mutates or falsely completes Harvester!)
    if (stepDef.requiresAssignedHarvester && !this.isHarvesterCompleted(pathDef.assignedHarvesterId)) {
      const h = this.getHarvesterStatusSummary(pathDef.assignedHarvesterId);
      return {
        success: false,
        reason: 'harvester_required',
        variant: st.selectedPath,
        stepBefore: st.step,
        stepAfter: st.step,
        requiredHarvesterCode: h.code,
        requiredHarvesterZone: h.zoneLabel,
        message: `Requires ${h.code} (${h.zoneLabel}) fully charged (${h.currentKills}/${h.requiredKills}).`,
      };
    }

    st.lastInteractAtMs = nowMs;
    const stepBefore = st.step;

    // Combat encounter step (Helios Step 3 Ember Hounds / Singularity Step 3 Armored Unit)
    if (stepDef.combatRequirement) {
      for (const encId of stepDef.combatRequirement.encounterNodeIds) {
        st.completedNodeIds.add(encId);
      }
      st.combatEncounterTriggered = true;
      st.combatTarget = stepDef.combatRequirement.count;
      this.revision += 1;

      // If the player already fulfilled the kill count via natural combat before triggering, advance immediately
      if (st.combatProgress >= st.combatTarget) {
        st.step = (st.step + 1) as Xr9QuestStepNumber;
        st.combatEncounterTriggered = false;
        this.revision += 1;
        return {
          success: true,
          reason: 'step_completed',
          variant: st.selectedPath,
          stepBefore,
          stepAfter: st.step,
          message: `${pathDef.shortName} Step ${stepBefore} complete — proceed to ${pathDef.steps[st.step - 1].locationLabel}.`,
        };
      }

      return {
        success: true,
        reason: 'encounter_triggered',
        variant: st.selectedPath,
        stepBefore,
        stepAfter: st.step,
        spawnEncounterType: stepDef.combatRequirement.enemyType,
        spawnEncounterCount: stepDef.combatRequirement.count - st.combatProgress,
        message:
          stepDef.combatRequirement.enemyType === 'ember_hound'
            ? `HELIOS SURGE ACTIVE — ELIMINATE ${stepDef.combatRequirement.count} EMBER HOUNDS`
            : `SINGULARITY CALIBRATION ACTIVE — ELIMINATE ARMORED CONTAINMENT UNIT`,
      };
    }

    // Standard single or multi-node step
    st.completedNodeIds.add(nodeId);
    const doneCount = stepDef.nodeIds.filter((id) => st.completedNodeIds.has(id)).length;
    this.revision += 1;

    if (doneCount >= stepDef.requiredNodeCount) {
      st.step = (st.step + 1) as Xr9QuestStepNumber;
      st.combatEncounterTriggered = false;
      st.combatProgress = 0;
      st.combatTarget = 0;
      this.revision += 1;
      const nextStep = st.step <= 5 ? pathDef.steps[st.step - 1] : null;
      return {
        success: true,
        reason: 'step_completed',
        variant: st.selectedPath,
        stepBefore,
        stepAfter: st.step,
        clueTitle: stepBefore === 1 ? pathDef.clueTitle : undefined,
        clueLore: stepBefore === 1 ? pathDef.clueLore : undefined,
        message: nextStep
          ? `${pathDef.shortName} STEP ${stepBefore}/5 COMPLETE — NEXT: ${nextStep.title.toUpperCase()} (${nextStep.locationLabel})`
          : `${pathDef.shortName} READY TO STABILIZE AT SUB-LEVEL ZERO WORKBENCH`,
      };
    }

    return {
      success: true,
      reason: 'step_progressed',
      variant: st.selectedPath,
      stepBefore,
      stepAfter: st.step,
      message: `${pathDef.shortName} STEP ${st.step}/5 — ${doneCount}/${stepDef.requiredNodeCount} COMPLETE`,
    };
  }

  /**
   * Credits Ember Hound (Helios Step 3) or Armored Containment Unit (Singularity Step 3)
   * eliminations for active quest players with strict enemyId deduplication.
   * Note: Quest-spawned enemies use spawnSource: 'quest' so they never affect Bio-Kinetic Harvesters.
   */
  public recordEnemyDefeatForQuests(
    enemyId: number,
    enemyType: HarvesterEnemyType,
    killerPlayerId = 'local'
  ): Xr9QuestCombatCreditResult {
    const creditedPlayers: Xr9QuestCombatCreditResult['creditedPlayers'] = [];

    for (const st of this.states.values()) {
      if (!st.selectedPath || st.step !== 3) continue;
      const pathDef = XR9_QUEST_PATHS[st.selectedPath];
      const stepDef = pathDef.steps[2];
      const req = stepDef.combatRequirement;
      if (!req || req.enemyType !== enemyType) continue;

      // Credit the killer (or any player on this active combat objective in co-op if encounter was triggered)
      if (st.playerId !== killerPlayerId && !st.combatEncounterTriggered) continue;

      // If Harvester is required for this step (Singularity Step 3), require it to be charged before crediting
      if (stepDef.requiresAssignedHarvester && !this.isHarvesterCompleted(pathDef.assignedHarvesterId)) {
        continue;
      }

      // Deduplicate by enemyId per player
      if (st.countedCombatEnemyIds.has(enemyId)) continue;
      st.countedCombatEnemyIds.add(enemyId);

      st.combatTarget = req.count;
      st.combatProgress = Math.min(req.count, st.combatProgress + 1);
      let stepCompleted = false;
      if (st.combatProgress >= req.count) {
        st.step = 4;
        st.combatEncounterTriggered = false;
        stepCompleted = true;
      }
      this.revision += 1;
      creditedPlayers.push({
        playerId: st.playerId,
        variant: st.selectedPath,
        progress: st.combatProgress,
        target: req.count,
        stepCompleted,
      });
    }

    return { creditedPlayers };
  }

  public isReadyToStabilize(playerId: string): boolean {
    const st = this.registerPlayer(playerId);
    return st.selectedPath !== null && st.step === 5 && !st.upgradeRewardGranted;
  }

  /**
   * Completes Step 5 at the Sub-Level Zero Workbench:
   * - Locks the player's XR-9 upgrade permanently in Xr9WorkbenchManager
   * - Prevents duplicate upgrade rewards
   * - Returns the upgraded weapon ID so the caller upgrades ONLY that player's XR-9
   */
  public completeFinalStabilization(
    playerId: string,
    currentlyCarryingBaseXr9?: boolean
  ): Xr9QuestStabilizeResult {
    const st = this.registerPlayer(playerId);
    if (st.upgradeRewardGranted || st.step === 6) {
      return {
        success: false,
        reason: 'already_upgraded',
        variant: st.selectedPath,
        weaponId: st.selectedPath ? getXr9WeaponIdForVariant(st.selectedPath) : null,
      };
    }
    if (!st.selectedPath || st.step !== 5) {
      return {
        success: false,
        reason: 'not_ready',
        variant: st.selectedPath,
        weaponId: null,
      };
    }
    const claim = this.workbenchMgr.getPlayerClaim(playerId);
    if (!claim.crafted || currentlyCarryingBaseXr9 === false) {
      return {
        success: false,
        reason: 'no_base_xr9',
        variant: st.selectedPath,
        weaponId: null,
      };
    }

    const locked = this.workbenchMgr.lockUpgrade(playerId, st.selectedPath);
    if (!locked) {
      return {
        success: false,
        reason: 'lock_rejected',
        variant: st.selectedPath,
        weaponId: null,
      };
    }

    st.step = 6;
    st.upgradeRewardGranted = true;
    this.revision += 1;
    return {
      success: true,
      reason: 'upgraded',
      variant: st.selectedPath,
      weaponId: getXr9WeaponIdForVariant(st.selectedPath),
    };
  }

  // =========================================================================
  // DEV MODE TESTING HELPERS (F9 DEVELOPER PANEL ONLY)
  // =========================================================================

  public devSelectPath(playerId: string, variant: Xr9UpgradeVariant): Xr9PlayerQuestSnapshot {
    this.workbenchMgr.markCraftedDev(playerId);
    const st = this.registerPlayer(playerId);
    // Allow switching in dev mode by resetting personal quest state cleanly (never touches Harvesters!)
    const claim = this.workbenchMgr.getPlayerClaim(playerId);
    claim.upgradedVariant = null;
    st.selectedPath = variant;
    st.step = 1;
    st.completedNodeIds.clear();
    st.combatEncounterTriggered = false;
    st.combatProgress = 0;
    st.combatTarget = 0;
    st.countedCombatEnemyIds.clear();
    st.upgradeRewardGranted = false;
    this.revision += 1;
    return this.getPlayerSnapshot(playerId);
  }

  public devAdvanceStep(playerId: string): Xr9PlayerQuestSnapshot {
    const st = this.registerPlayer(playerId);
    if (!st.selectedPath) {
      return this.devSelectPath(playerId, 'borealis');
    }
    if (st.step >= 5) return this.getPlayerSnapshot(playerId);
    const pathDef = XR9_QUEST_PATHS[st.selectedPath];
    const stepDef = pathDef.steps[st.step - 1];
    if (stepDef) {
      for (const nid of stepDef.nodeIds) st.completedNodeIds.add(nid);
      if (stepDef.combatRequirement) {
        st.combatTarget = stepDef.combatRequirement.count;
        st.combatProgress = stepDef.combatRequirement.count;
      }
    }
    st.step = Math.min(5, st.step + 1) as Xr9QuestStepNumber;
    st.combatEncounterTriggered = false;
    this.revision += 1;
    return this.getPlayerSnapshot(playerId);
  }

  public devResetPlayerQuest(playerId: string): Xr9PlayerQuestSnapshot {
    const st = this.registerPlayer(playerId);
    const claim = this.workbenchMgr.getPlayerClaim(playerId);
    claim.upgradedVariant = null;
    st.selectedPath = null;
    st.step = 0;
    st.completedNodeIds.clear();
    st.combatEncounterTriggered = false;
    st.combatProgress = 0;
    st.combatTarget = 0;
    st.countedCombatEnemyIds.clear();
    st.upgradeRewardGranted = false;
    this.revision += 1;
    return this.getPlayerSnapshot(playerId);
  }

  public resetAll(): void {
    this.states.clear();
    this.registerPlayer('local');
    this.revision += 1;
  }

  // =========================================================================
  // SNAPSHOTS & DIEGETIC 3D NODE FEEDBACK
  // =========================================================================

  public getPlayerSnapshot(playerId = 'local'): Xr9PlayerQuestSnapshot {
    const st = this.registerPlayer(playerId);
    const pathDef = st.selectedPath ? XR9_QUEST_PATHS[st.selectedPath] : null;
    const assignedHarvesterId = pathDef ? pathDef.assignedHarvesterId : null;
    const assignedHarvesterCompleted = assignedHarvesterId ? this.isHarvesterCompleted(assignedHarvesterId) : false;

    let activeStepTitle = 'Select an Upgrade Path at Sub-Level Zero Workbench';
    let activeStepLocation = 'SUB-LEVEL ZERO WORKBENCH';
    let activeStepProgressText = '0 / 5';

    if (pathDef) {
      if (st.step === 6) {
        activeStepTitle = `${pathDef.name} Stabilized`;
        activeStepLocation = 'UPGRADE COMPLETE';
        activeStepProgressText = '5 / 5 COMPLETE';
      } else if (st.step >= 1 && st.step <= 5) {
        const stepDef = pathDef.steps[st.step - 1];
        activeStepTitle = stepDef.title;
        activeStepLocation = stepDef.locationLabel;
        if (stepDef.combatRequirement) {
          activeStepProgressText = `STEP ${st.step}/5 • ${st.combatProgress}/${stepDef.combatRequirement.count}`;
        } else if (stepDef.requiredNodeCount > 1) {
          const done = stepDef.nodeIds.filter((id) => st.completedNodeIds.has(id)).length;
          activeStepProgressText = `STEP ${st.step}/5 • ${done}/${stepDef.requiredNodeCount}`;
        } else if (stepDef.requiresAssignedHarvester && !assignedHarvesterCompleted) {
          activeStepProgressText = `STEP ${st.step}/5 • NEEDS ${pathDef.assignedHarvesterCode}`;
        } else {
          activeStepProgressText = `STEP ${st.step}/5`;
        }
      }
    }

    return {
      playerId: st.playerId,
      selectedPath: st.selectedPath,
      step: st.step,
      completed: st.step === 6 && st.upgradeRewardGranted,
      upgradeRewardGranted: st.upgradeRewardGranted,
      completedNodeIds: Array.from(st.completedNodeIds),
      combatEncounterTriggered: st.combatEncounterTriggered,
      combatProgress: st.combatProgress,
      combatTarget: st.combatTarget,
      assignedHarvesterId,
      assignedHarvesterCode: pathDef ? pathDef.assignedHarvesterCode : null,
      assignedHarvesterCompleted,
      activeStepTitle,
      activeStepLocation,
      activeStepProgressText,
      readyToStabilize: st.step === 5 && !st.upgradeRewardGranted,
    };
  }

  public getSyncSnapshot(): Xr9QuestSyncSnapshot {
    const players: Record<string, Xr9PlayerQuestSnapshot> = {};
    for (const pid of this.states.keys()) {
      players[pid] = this.getPlayerSnapshot(pid);
    }
    return {
      revision: this.revision,
      teamHasUpgradedXr9: this.workbenchMgr.hasAnyTeamUpgradedXr9(),
      teamUpgradedCount: this.workbenchMgr.getTeamUpgradedCount(),
      harvestersCompleted: {
        harvester_research: this.isHarvesterCompleted('harvester_research'),
        harvester_reactor: this.isHarvesterCompleted('harvester_reactor'),
        harvester_testing: this.isHarvesterCompleted('harvester_testing'),
      },
      players,
    };
  }

  /**
   * Returns the next actionable infrastructure node ID for `playerId` (useful for F9 teleport testing).
   */
  public getNextActiveNodeId(playerId = 'local'): string | null {
    const st = this.registerPlayer(playerId);
    if (!st.selectedPath || st.step < 1 || st.step > 4) return null;
    const stepDef = XR9_QUEST_PATHS[st.selectedPath].steps[st.step - 1];
    for (const nid of stepDef.nodeIds) {
      if (!st.completedNodeIds.has(nid)) return nid;
    }
    return stepDef.nodeIds[0] ?? null;
  }

  /**
   * Updates diegetic 3D emissive feedback on all XR-9 upgrade infrastructure nodes
   * for the local player's active quest step (zero allocations, zero dynamic lights).
   */
  public updateNodeVisuals(
    nodes: Xr9UpgradeInfraNode[],
    localPlayerId: string,
    elapsedSec: number,
    graphicsPreset: GraphicsPresetId
  ): void {
    const st = this.registerPlayer(localPlayerId);
    const activeStepDef =
      st.selectedPath && st.step >= 1 && st.step <= 5
        ? XR9_QUEST_PATHS[st.selectedPath].steps[st.step - 1]
        : null;
    const reducedMotion = graphicsPreset === 'potato';
    const pulse = reducedMotion ? 0 : Math.sin(elapsedSec * 4.2) * 0.35;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const isPlayerVariant = st.selectedPath === node.variant;
      const isCompletedByLocal = isPlayerVariant && st.completedNodeIds.has(node.id);
      const isActiveObjective =
        Boolean(activeStepDef) &&
        isPlayerVariant &&
        !isCompletedByLocal &&
        activeStepDef!.nodeIds.includes(node.id);

      node.active = isActiveObjective;

      if (isCompletedByLocal) {
        node.indicatorMat.color.setHex(0x4ef2c8);
        node.indicatorMat.emissive.setHex(0x4ef2c8);
        node.indicatorMat.emissiveIntensity = 0.95;
      } else if (isActiveObjective) {
        const accent = XR9_QUEST_PATHS[node.variant].accentHex;
        node.indicatorMat.color.setHex(accent);
        node.indicatorMat.emissive.setHex(accent);
        node.indicatorMat.emissiveIntensity = 1.45 + pulse;
      } else {
        const accent = XR9_QUEST_PATHS[node.variant].accentHex;
        node.indicatorMat.color.setHex(accent);
        node.indicatorMat.emissive.setHex(accent);
        node.indicatorMat.emissiveIntensity = 0.24;
      }
    }
  }
}

/**
 * Deterministic automated & 1-4 player co-op validation suite for Phase 6.7.5.
 * Verifies:
 *  - Base XR-9 prerequisite & per-player path locking
 *  - All four 5-step upgrade quests (Borealis, Voltaic, Helios, Singularity)
 *  - Same-path & different-path multiplayer concurrency
 *  - Simultaneous objective interactions & duplicate interaction protection
 *  - Bio-Kinetic Harvester recognition (never resets Harvester, never falsely marks complete)
 *  - Disconnect & join-in-progress isolation
 *  - Personal-only weapon completion, duplicate reward prevention, 2,500-pt recharge cost,
 *    and single-player team Easter Egg gate advancement.
 */
export function runXr9UpgradeQuestValidation(): Xr9UpgradeQuestValidationReport {
  const wbMgr = new Xr9WorkbenchManager();
  const hMgr = new BioKineticHarvesterManager();
  const qMgr = new Xr9UpgradeQuestManager(wbMgr, hMgr);
  const notes: string[] = [];

  hMgr.setActivePlayers(['p1', 'p2', 'p3', 'p4']);
  for (const pid of ['p1', 'p2', 'p3', 'p4']) {
    wbMgr.registerPlayer(pid);
    qMgr.registerPlayer(pid);
  }

  // Helper to legitimately complete a Harvester via authoritative round kills
  const completeHarvesterLegit = (hId: HarvesterId, startEnemyId: number) => {
    const spec = HARVESTER_SPECS.find((s) => s.id === hId)!;
    hMgr.activateHarvester(hId, 6, 'p1');
    const req = hMgr.getUnitState(hId).lockedRequiredKills;
    for (let i = 0; i < req; i++) {
      hMgr.recordAuthoritativeEnemyDefeat({
        enemyId: startEnemyId + i,
        enemyType: 'standard',
        spawnSource: 'round',
        x: spec.x + 1.0,
        y: 0,
        z: spec.z + 1.0,
        currentRound: 6,
        isSpecialRound: false,
        killerPlayerId: 'p1',
      });
    }
  };

  // 1. Prerequisite: player without base XR-9 CANNOT start a quest
  const blockedWithoutBaseXr9 = !qMgr.selectPath('p1', 'borealis').ok;

  // Give all 4 players base XR-9
  for (const pid of ['p1', 'p2', 'p3', 'p4']) {
    wbMgr.setComponentsReady(pid, true);
    wbMgr.markCrafted(pid);
  }

  // 2. Different paths selected simultaneously + permanent lock enforcement
  const p1Start = qMgr.selectPath('p1', 'borealis', true).ok;
  const p1SwitchBlocked = !qMgr.selectPath('p1', 'voltaic', true).ok;
  const p2Start = qMgr.selectPath('p2', 'voltaic', true).ok;
  const p3Start = qMgr.selectPath('p3', 'helios', true).ok;
  const p4Start = qMgr.selectPath('p4', 'singularity', true).ok;

  let t = 10000;
  const tickMs = () => {
    t += 300;
    return t;
  };

  // 3. Borealis full 5-step sequence (including Harvester BKH-01 gate & non-reset check)
  const b1 = qMgr.interactWithNode('p1', 'xr9_clue_borealis', tickMs());
  // Duplicate click immediately blocked
  const bDupBlocked = !qMgr.interactWithNode('p1', 'xr9_clue_borealis', tickMs()).success;
  const b2a = qMgr.interactWithNode('p1', 'borealis_pipe_1', tickMs());
  const b2b = qMgr.interactWithNode('p1', 'borealis_pipe_2', tickMs());
  const b2c = qMgr.interactWithNode('p1', 'borealis_pipe_3', tickMs());
  const b3 = qMgr.interactWithNode('p1', 'borealis_cryo_core', tickMs());
  // Step 4 must be BLOCKED while BKH-01 is incomplete and must NOT falsely complete BKH-01!
  const b4BlockedBeforeHarvester =
    !qMgr.interactWithNode('p1', 'borealis_charging_cradle', tickMs()).success &&
    hMgr.getUnitState('harvester_research').status !== 'completed';
  // Now legitimately charge BKH-01
  completeHarvesterLegit('harvester_research', 5000);
  const bkh1KillsBefore = hMgr.getUnitState('harvester_research').currentKills;
  const b4 = qMgr.interactWithNode('p1', 'borealis_charging_cradle', tickMs());
  const bkh1NotResetByQuest =
    hMgr.getUnitState('harvester_research').status === 'completed' &&
    hMgr.getUnitState('harvester_research').currentKills === bkh1KillsBefore;
  const b5 = qMgr.completeFinalStabilization('p1', true);
  // Duplicate reward protection
  const b5DupBlocked = !qMgr.completeFinalStabilization('p1', true).success;
  // Single upgraded player unlocks team Easter Egg gate while others remain un-upgraded
  const singleUpgradeUnlocksTeamGate =
    wbMgr.hasAnyTeamUpgradedXr9() &&
    wbMgr.getTeamUpgradedCount() === 1 &&
    wbMgr.getLockedVariant('p1') === 'borealis' &&
    wbMgr.getLockedVariant('p2') === null;

  const borealisQuestComplete =
    b1.success &&
    bDupBlocked &&
    b2a.success &&
    b2b.success &&
    b2c.stepAfter === 3 &&
    b3.stepAfter === 4 &&
    b4BlockedBeforeHarvester &&
    b4.stepAfter === 5 &&
    bkh1NotResetByQuest &&
    b5.success &&
    b5.weaponId === 'xr9_borealis' &&
    b5DupBlocked;

  // 4. Voltaic full 5-step sequence (requires BKH-02)
  completeHarvesterLegit('harvester_reactor', 6000);
  const v1 = qMgr.interactWithNode('p2', 'xr9_clue_voltaic', tickMs());
  const v2a = qMgr.interactWithNode('p2', 'voltaic_junction_1', tickMs());
  const v2b = qMgr.interactWithNode('p2', 'voltaic_junction_2', tickMs());
  const v2c = qMgr.interactWithNode('p2', 'voltaic_junction_3', tickMs());
  const v3a = qMgr.interactWithNode('p2', 'voltaic_lightning_rod_1', tickMs());
  const v3b = qMgr.interactWithNode('p2', 'voltaic_lightning_rod_2', tickMs());
  const v4 = qMgr.interactWithNode('p2', 'voltaic_arc_coil', tickMs());
  const v5 = qMgr.completeFinalStabilization('p2', true);
  const voltaicQuestComplete =
    v1.stepAfter === 2 &&
    v2a.success &&
    v2b.success &&
    v2c.stepAfter === 3 &&
    v3a.success &&
    v3b.stepAfter === 4 &&
    v4.stepAfter === 5 &&
    v5.success &&
    v5.weaponId === 'xr9_voltaic';

  // 5. Helios full 5-step sequence (Ember Hound surge + already-completed BKH-02 recognition!)
  const h1 = qMgr.interactWithNode('p3', 'xr9_clue_helios', tickMs());
  const h2a = qMgr.interactWithNode('p3', 'helios_canister_1', tickMs());
  const h2b = qMgr.interactWithNode('p3', 'helios_canister_2', tickMs());
  const h2c = qMgr.interactWithNode('p3', 'helios_canister_3', tickMs());
  const h3Trigger = qMgr.interactWithNode('p3', 'helios_ops_surge', tickMs());
  qMgr.recordEnemyDefeatForQuests(8001, 'ember_hound', 'p3');
  // Duplicate enemyId must not double-count
  qMgr.recordEnemyDefeatForQuests(8001, 'ember_hound', 'p3');
  qMgr.recordEnemyDefeatForQuests(8002, 'ember_hound', 'p3');
  qMgr.recordEnemyDefeatForQuests(8003, 'ember_hound', 'p3');
  const h3Advanced = qMgr.getPlayerSnapshot('p3').step === 4;
  // BKH-02 was ALREADY completed earlier — Helios Step 4 must immediately recognize it!
  const h4 = qMgr.interactWithNode('p3', 'helios_thermal_matrix', tickMs());
  const h5 = qMgr.completeFinalStabilization('p3', true);
  const heliosQuestComplete =
    h1.stepAfter === 2 &&
    h2a.success &&
    h2b.success &&
    h2c.stepAfter === 3 &&
    h3Trigger.reason === 'encounter_triggered' &&
    h3Advanced &&
    h4.stepAfter === 5 &&
    h5.success &&
    h5.weaponId === 'xr9_helios';

  // 6. Singularity full 5-step sequence (BKH-03 + Armored Containment Unit)
  completeHarvesterLegit('harvester_testing', 7000);
  const s1 = qMgr.interactWithNode('p4', 'xr9_clue_singularity', tickMs());
  const s2a = qMgr.interactWithNode('p4', 'singularity_sensor_1', tickMs());
  const s2b = qMgr.interactWithNode('p4', 'singularity_sensor_2', tickMs());
  const s2c = qMgr.interactWithNode('p4', 'singularity_sensor_3', tickMs());
  const s3Trigger = qMgr.interactWithNode('p4', 'singularity_testing_receptor', tickMs());
  qMgr.recordEnemyDefeatForQuests(9001, 'armored_unit', 'p4');
  const s3Advanced = qMgr.getPlayerSnapshot('p4').step === 4;
  const s4 = qMgr.interactWithNode('p4', 'singularity_shear_core', tickMs());
  const s5 = qMgr.completeFinalStabilization('p4', true);
  const singularityQuestComplete =
    s1.stepAfter === 2 &&
    s2a.success &&
    s2b.success &&
    s2c.stepAfter === 3 &&
    s3Trigger.reason === 'encounter_triggered' &&
    s3Advanced &&
    s4.stepAfter === 5 &&
    s5.success &&
    s5.weaponId === 'xr9_singularity';

  // 7. Same-path concurrency, disconnect isolation, and join-in-progress
  const wb2 = new Xr9WorkbenchManager();
  const h2 = new BioKineticHarvesterManager();
  const q2 = new Xr9UpgradeQuestManager(wb2, h2);
  h2.setActivePlayers(['a', 'b']);
  wb2.setComponentsReady('a', true);
  wb2.markCrafted('a');
  wb2.setComponentsReady('b', true);
  wb2.markCrafted('b');
  const bothSelectSamePath = q2.selectPath('a', 'borealis', true).ok && q2.selectPath('b', 'borealis', true).ok;
  const aClue = q2.interactWithNode('a', 'xr9_clue_borealis', 20000);
  const bClue = q2.interactWithNode('b', 'xr9_clue_borealis', 20000);
  const samePathConcurrentNodes =
    bothSelectSamePath &&
    aClue.stepAfter === 2 &&
    bClue.stepAfter === 2 &&
    q2.interactWithNode('a', 'borealis_pipe_1', 20300).success &&
    q2.interactWithNode('b', 'borealis_pipe_1', 20300).success;

  // Disconnect 'b' leaves 'a' intact; join-in-progress 'c' starts cleanly
  q2.handlePlayerDisconnect('b');
  wb2.disconnectPlayer('b');
  const snapAfterDc = q2.handlePlayerJoin('c');
  wb2.registerPlayer('c');
  wb2.setComponentsReady('c', true);
  wb2.markCrafted('c');
  const disconnectAndJoinClean =
    snapAfterDc.players['a']?.selectedPath === 'borealis' &&
    snapAfterDc.players['a']?.step === 2 &&
    !snapAfterDc.players['b'] &&
    snapAfterDc.players['c']?.step === 0 &&
    q2.selectPath('c', 'helios', true).ok;

  // 8. Upgraded recharge cost preserved at 2,500 pts
  const upgradedCostPreserved =
    ALL_XR9_UPGRADE_VARIANTS.every(
      (v) => XR9_VARIANT_META[getXr9WeaponIdForVariant(v)].rechargeCost === XR9_UPGRADED_RECHARGE_COST
    ) && XR9_VARIANT_META[XR9_WEAPON_ID].rechargeCost === 1500;

  const checks: Record<string, boolean> = {
    blockedWithoutBaseXr9,
    allFourPathsStartedAndLocked: p1Start && p1SwitchBlocked && p2Start && p3Start && p4Start,
    borealisQuestComplete,
    voltaicQuestComplete,
    heliosQuestComplete,
    singularityQuestComplete,
    singleUpgradeUnlocksTeamGate,
    harvestersRecognizedWithoutReset: b4BlockedBeforeHarvester && bkh1NotResetByQuest,
    samePathConcurrentNodes,
    disconnectAndJoinClean,
    upgradedCostPreserved,
  };

  const passed = Object.values(checks).every(Boolean);
  if (!passed) {
    for (const [k, v] of Object.entries(checks)) {
      if (!v) notes.push(`Failed check: ${k}`);
    }
  }

  return { passed, checks, notes };
}
