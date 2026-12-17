import { GraphicsPresetId } from './types';
import {
  BioKineticHarvesterManager,
  HARVESTER_IDS,
  HarvesterId,
} from './bioKineticHarvester';
import {
  ALL_XR9_UPGRADE_VARIANTS,
  XR9_UPGRADED_RECHARGE_COST,
  XR9_WEAPON_ID,
  Xr9UpgradeVariant,
  Xr9WorkbenchManager,
} from './xr9Resonance';
import { Xr9UpgradeQuestManager } from './xr9UpgradeQuests';
import type { VanceDialogueMood } from './vanceCharacter';
import type { JulianDialogueMood } from './julianCharacter';

/**
 * PROJECT AFTERMATH — PHASE 6.7.6
 * PROTOCOL: GENESIS — MAIN EASTER EGG PROGRESSION INTEGRATION
 *
 * Integrates Main Power, PROJECT ECHO (Easy), PROJECT ECHO: BLACKBOX (Medium),
 * XR-9 Base & 4-Path Upgrade Quests, BKH-01/02/03 Bio-Kinetic Harvesters,
 * Vance (Cell A) & Julian (Cell B) story sequences, Dr. Aris Thorne's betrayal
 * setup, and the player-controlled transition into the Vance encounter area.
 *
 * STRICT SCOPE:
 * - Does NOT spawn or activate Vance boss AI or transform Vance into a boss.
 * - Does NOT implement Dr. Thorne's boss fight, final endings, or Story/Survival choice.
 * - Does NOT modify Easy or Medium Easter Egg logic or completion records.
 * - Does NOT alter Vance's or Julian's approved 3D models, appearance, or Cell A/B placements.
 * - Never resets completed Harvesters or XR-9 upgrade quests.
 */

export type GenesisStage =
  | 0 // Locked / Awaiting prerequisites
  | 1 // Activated — Vance & Julian Containment Debrief story sequence
  | 2 // Dr. Aris Thorne cooperative stabilization request (Harvesters BKH-01/02/03 + >=1 team XR-9 upgrade)
  | 3 // Ready for Stabilization Routing at Sub-Level Zero Terminal
  | 4 // Energy Diversion & Dr. Aris Thorne's Betrayal (Vance exposed to unstable X-09)
  | 5 // Containment Breach Imminent — Julian's reaction + Player-controlled preparation window
  | 6 // Encounter Transition Staged / The Overloaded Encounter Active (Phase 6.7.7)
  | 7 // The Overloaded Stabilized — Observation Sanctum Unlocked (handoff for Phase 6.7.8)
  | 8; // Dr. Aris Thorne — ASCENDANT Defeated — Main Easter Egg Completion-Ready (handoff for final choice phase)

export type GenesisSpeaker = 'SYSTEM' | 'VANCE' | 'JULIAN' | 'THORNE';

export interface GenesisDialogueBeat {
  id: string;
  speaker: GenesisSpeaker;
  speakerLabel: string;
  text: string;
  meta: string;
  durationSec: number;
  vanceMood?: VanceDialogueMood;
  julianMood?: JulianDialogueMood;
  audioCue?: 'intercom' | 'activation' | 'diversion' | 'alarm' | 'thorne_static';
}

export interface GenesisPrerequisiteStatus {
  powerOn: boolean;
  easyEchoCompleted: boolean;
  mediumBlackboxCompleted: boolean;
  baseXr9Accessible: boolean;
  harvestersAvailable: boolean;
  allMet: boolean;
  missingLabels: string[];
}

export interface GenesisObjectiveProgress {
  harvesters: Record<HarvesterId, boolean>;
  harvestersCompletedCount: number;
  harvestersTotalCount: number;
  allHarvestersCompleted: boolean;
  teamHasUpgradedXr9: boolean;
  teamUpgradedCount: number;
  upgradedVariantsPresent: Xr9UpgradeVariant[];
  stabilizationRequirementsMet: boolean;
}

export interface GenesisLightingState {
  alarmActive: boolean;
  diversionActive: boolean;
  alertIntensity: number; // 0..1 smooth blend
  alarmPulse: number; // 0..1 oscillating containment pulse
}

export interface GenesisRuntimeSnapshot {
  revision: number;
  stage: GenesisStage;
  stageCode: string;
  stageTitle: string;
  objectiveText: string;
  activated: boolean;
  activatedByPlayerId: string | null;
  activatedAtRound: number | null;
  storyDebriefCompleted: boolean;
  thorneCooperationPlayed: boolean;
  betrayalTriggered: boolean;
  vanceExposedToX09: boolean;
  encounterTransitionActive: boolean;
  encounterReadyConfirmed: boolean;
  bossSpawned: boolean;
  overloadedDefeated: boolean;
  sanctumUnlocked: boolean;
  ascendantDefeated: boolean;
  mainEasterEggCompletionReady: boolean;
  prerequisites: GenesisPrerequisiteStatus;
  progress: GenesisObjectiveProgress;
  activeDialogue: GenesisDialogueBeat | null;
  dialogueQueueLength: number;
  triggeredEventIds: string[];
  connectedPlayerIds: string[];
  lighting: GenesisLightingState;
}

export interface GenesisInteractionResult {
  success: boolean;
  reason:
    | 'activated'
    | 'prerequisites_missing'
    | 'debounced'
    | 'already_activated'
    | 'debrief_playing'
    | 'stabilization_incomplete'
    | 'routing_initiated'
    | 'betrayal_in_progress'
    | 'encounter_staged'
    | 'already_staged'
    | 'intercom_replayed';
  message: string;
  missingLabels?: string[];
  stage: GenesisStage;
}

export interface GenesisValidationReport {
  passed: boolean;
  checks: Record<string, boolean>;
  notes: string[];
}

// Sub-Level Zero canonical interaction points (using existing placed geometry)
export const GENESIS_TERMINAL_POS = {
  id: 'genesis_slz_terminal',
  x: 32.1,
  y: -8.0,
  z: -85.8,
  teleportPos: { x: 30.5, y: -8.0, z: -85.8, yaw: -Math.PI / 2 },
} as const;

export const GENESIS_CELL_A_INTERCOM_POS = {
  id: 'genesis_cell_a_intercom',
  x: 29.1,
  y: -8.0,
  z: -72.75,
  teleportPos: { x: 29.1, y: -8.0, z: -74.2, yaw: 0 },
} as const;

export const GENESIS_CELL_B_INTERCOM_POS = {
  id: 'genesis_cell_b_intercom',
  x: 13.5,
  y: -8.0,
  z: -72.75,
  teleportPos: { x: 13.5, y: -8.0, z: -74.2, yaw: 0 },
} as const;

export const GENESIS_ENCOUNTER_CONSOLE_POS = {
  id: 'genesis_testing_console',
  x: -4.5,
  y: -6.0,
  z: -91.0,
  teleportPos: { x: -3.2, y: -6.0, z: -91.0, yaw: Math.PI / 2 },
} as const;

// ============================================================================
// ORIGINAL CHARACTER-SPECIFIC STORY & DIALOGUE SEQUENCES
// Vance: pragmatic, guarded, protective.
// Julian: analytical, observant, composed.
// Dr. Aris Thorne: polished, clinical, deceptive -> coldly calculating.
// ============================================================================

const ACTIVATION_AND_DEBRIEF_BEATS: readonly GenesisDialogueBeat[] = [
  {
    id: 'gen_act_01_sys',
    speaker: 'SYSTEM',
    speakerLabel: 'SUB-LEVEL ZERO TERMINAL // PROTOCOL: GENESIS',
    text: 'Clearance verified. Main Power, Echo Relay, and Blackbox decryption confirmed. Containment intercom channels A-04 and B-07 unsealed.',
    meta: 'PROTOCOL: GENESIS ACTIVATED',
    durationSec: 5.0,
    audioCue: 'activation',
  },
  {
    id: 'gen_story_01_vance',
    speaker: 'VANCE',
    speakerLabel: 'VANCE // CELL A — SUBJECT 04',
    text: 'Keep your weapon up and stay back from the glass. I pulled night-shift security tech here for six years—if the Sub-Level terminal just unlocked, someone upstairs wants the cages opened for a reason.',
    meta: 'CELL A INTERCOM // FORMER SECURITY TECHNICIAN',
    durationSec: 6.2,
    vanceMood: 'pragmatic',
    julianMood: 'composed',
    audioCue: 'intercom',
  },
  {
    id: 'gen_story_02_julian',
    speaker: 'JULIAN',
    speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
    text: 'Easy, Vance. They bypassed the Blackbox lockout—that means they read the 03:17 telemetry. Listen to me: I audited Dr. Aris Thorne’s containment logs before the breach. Every shielding certification on Compound X-09 was falsified.',
    meta: 'CELL B INTERCOM // FALSIFIED SAFETY RECORDS',
    durationSec: 6.8,
    vanceMood: 'serious',
    julianMood: 'analytical',
    audioCue: 'intercom',
  },
  {
    id: 'gen_story_03_vance',
    speaker: 'VANCE',
    speakerLabel: 'VANCE // CELL A — SUBJECT 04',
    text: 'Julian brought me the discrepancies at two in the morning. I had master badge access to the archive relays, so I helped him copy the records and route them toward the surface.',
    meta: 'CELL A INTERCOM // ARCHIVE BREACH',
    durationSec: 5.8,
    vanceMood: 'serious',
    julianMood: 'composed',
    audioCue: 'intercom',
  },
  {
    id: 'gen_story_04_julian',
    speaker: 'JULIAN',
    speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
    text: 'Thorne caught the outbound packet before it cleared the shaft. Instead of firing us, he reclassified us as bio-exposure detainees and sealed us down here in Sub-Level Zero.',
    meta: 'CELL B INTERCOM // DETENTION RECORD',
    durationSec: 6.0,
    vanceMood: 'pragmatic',
    julianMood: 'analytical',
    audioCue: 'intercom',
  },
  {
    id: 'gen_story_05_vance',
    speaker: 'VANCE',
    speakerLabel: 'VANCE // CELL A — SUBJECT 04',
    text: 'I talked him into trusting my keycard, and it put him behind reinforced glass. Whatever Thorne built in this basement, I’m not letting it touch Julian. I promised I’d keep him breathing—and I’m holding that line.',
    meta: 'CELL A INTERCOM // PROTECTIVE VOW',
    durationSec: 6.4,
    vanceMood: 'alert',
    julianMood: 'somber',
    audioCue: 'intercom',
  },
];

const THORNE_COOPERATION_BEATS: readonly GenesisDialogueBeat[] = [
  {
    id: 'gen_thorne_01_coop',
    speaker: 'THORNE',
    speakerLabel: 'DR. ARIS THORNE // OBSERVATION SANCTUM INTERCOM',
    text: 'Survivors in Research Operations—this is Dr. Aris Thorne. Disregard the detainees’ speculation; the containment lattice is failing and Compound X-09 will vent across every sector unless we stabilize it together.',
    meta: 'SANCTUM BROADCAST // STABILIZATION REQUEST',
    durationSec: 6.6,
    vanceMood: 'alert',
    julianMood: 'concerned',
    audioCue: 'thorne_static',
  },
  {
    id: 'gen_thorne_02_task',
    speaker: 'THORNE',
    speakerLabel: 'DR. ARIS THORNE // OBSERVATION SANCTUM INTERCOM',
    text: 'Charge all three Bio-Kinetic Harvesters—BKH-01, BKH-02, and BKH-03—and calibrate at least one upgraded XR-9 Resonance Emitter at the Sub-Level workbench. Once the resonance key is ready, return to the Sub-Level Zero terminal.',
    meta: 'OBJECTIVE // HARVESTERS (3) + UPGRADED XR-9 (TEAM)',
    durationSec: 6.8,
    vanceMood: 'serious',
    julianMood: 'analytical',
    audioCue: 'intercom',
  },
  {
    id: 'gen_julian_03_caution',
    speaker: 'JULIAN',
    speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
    text: 'His math checks out on the Harvesters and the XR-9 resonance field, which makes this worse—if we don’t stabilize the pressure, the bunker collapses, and if we do, we’re handing him the power bus. Watch the telemetry when you route it.',
    meta: 'CELL B INTERCOM // TACTICAL ASSESSMENT',
    durationSec: 6.4,
    vanceMood: 'pragmatic',
    julianMood: 'analytical',
    audioCue: 'intercom',
  },
];

const STABILIZATION_READY_BEAT: GenesisDialogueBeat = {
  id: 'gen_ready_01_sys',
  speaker: 'SYSTEM',
  speakerLabel: 'SUB-LEVEL ZERO TERMINAL // RESONANCE KEY VERIFIED',
  text: 'All three Bio-Kinetic Harvesters at full charge and upgraded XR-9 harmonic signature detected. Return to the Sub-Level Zero Research Operations terminal to initiate stabilization routing.',
  meta: 'STAGE 3 READY // RETURN TO SUB-LEVEL ZERO TERMINAL',
  durationSec: 6.0,
  julianMood: 'analytical',
  audioCue: 'activation',
};

const THORNE_BETRAYAL_BEATS: readonly GenesisDialogueBeat[] = [
  {
    id: 'gen_betray_01_thorne',
    speaker: 'THORNE',
    speakerLabel: 'DR. ARIS THORNE // OBSERVATION SANCTUM',
    text: 'Routing accepted. Excellent work—your Harvester charge and upgraded XR-9 resonance signature just cleared the final safety interlock I could not bypass alone.',
    meta: 'POWER BUS OVERRIDE // SANCTUM AUTHORITY',
    durationSec: 5.6,
    vanceMood: 'alert',
    julianMood: 'concerned',
    audioCue: 'thorne_static',
  },
  {
    id: 'gen_betray_02_julian',
    speaker: 'JULIAN',
    speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
    text: 'Wait—stop the transfer! He isn’t feeding the stabilization dampeners! The conduit pressure is diverting straight off the main bus into Containment Cell A—',
    meta: 'TELEMETRY ANOMALY // CONDUIT DIVERSION',
    durationSec: 5.5,
    vanceMood: 'alert',
    julianMood: 'urgent',
    audioCue: 'diversion',
  },
  {
    id: 'gen_betray_03_thorne',
    speaker: 'THORNE',
    speakerLabel: 'DR. ARIS THORNE // OBSERVATION SANCTUM',
    text: 'Compound X-09 was never meant to be damped, Julian. Subject 04 showed anomalous cellular resistance during containment intake. Let us observe what concentrated exposure yields.',
    meta: 'PROTOCOL: GENESIS // X-09 INJECTION ACTIVE',
    durationSec: 6.4,
    vanceMood: 'alert',
    julianMood: 'urgent',
    audioCue: 'alarm',
  },
  {
    id: 'gen_betray_04_vance',
    speaker: 'VANCE',
    speakerLabel: 'VANCE // CELL A — SUBJECT 04',
    text: 'Agh—the vents are flooding! It’s burning through the manifold! Julian, seal your bulkhead—you people get clear of Cell A before this glass gives way!',
    meta: 'CONTAINMENT ALARM // CELL A X-09 EXPOSURE',
    durationSec: 5.8,
    vanceMood: 'alert',
    julianMood: 'somber',
    audioCue: 'diversion',
  },
];

const ENCOUNTER_TRANSITION_BEATS: readonly GenesisDialogueBeat[] = [
  {
    id: 'gen_trans_01_julian',
    speaker: 'JULIAN',
    speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
    text: 'Vance! Hold on—hear my voice! His vitals are spiking off the chart, and the X-09 pressure is forcing the Cell A transfer chute toward the Central Testing Chamber.',
    meta: 'CONTAINMENT BREACH IMMINENT // CELL A -> TESTING CHAMBER',
    durationSec: 6.2,
    vanceMood: 'alert',
    julianMood: 'somber',
    audioCue: 'alarm',
  },
  {
    id: 'gen_trans_02_julian',
    speaker: 'JULIAN',
    speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
    text: 'Listen carefully: you still have a window before the transfer lock releases. Reload, check your Bio-Stims and XR-9 cells, and regroup. When your team is ready, confirm staging at the Central Testing Chamber console.',
    meta: 'PREPARATION WINDOW OPEN // NO LOCKDOWN TRAP',
    durationSec: 6.8,
    vanceMood: 'alert',
    julianMood: 'determined',
    audioCue: 'intercom',
  },
];

// ============================================================================
// PHASE 6.7.16: ESCALATING HARVESTER STORY BEATS & OPTIONAL INVESTIGATION LOGS
// Deepens the mystery of Project Chimera-0 & Compound X-12 without adding grind.
// ============================================================================

const HARVESTER_ESCALATION_1_BEATS: readonly GenesisDialogueBeat[] = [
  {
    id: 'gen_harv_01_julian',
    speaker: 'JULIAN',
    speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
    text: 'First Bio-Kinetic Harvester is online—wait. My monitor shows the surplus charge bypassing the upper dampeners and routing deeper beneath Containment Wing.',
    meta: 'HARVESTER TELEMETRY // 1 OF 3 CHARGED',
    durationSec: 5.8,
    julianMood: 'analytical',
    audioCue: 'intercom',
  },
  {
    id: 'gen_harv_01_thorne',
    speaker: 'THORNE',
    speakerLabel: 'DR. ARIS THORNE // OBSERVATION SANCTUM',
    text: 'Merely baseline pressure equalization across the Sub-Level bus, Julian. Keep charging the remaining Harvesters—delays only increase structural shear.',
    meta: 'SANCTUM BROADCAST // PRESSURE EQUALIZATION',
    durationSec: 5.4,
    audioCue: 'thorne_static',
  },
];

const HARVESTER_ESCALATION_2_BEATS: readonly GenesisDialogueBeat[] = [
  {
    id: 'gen_harv_02_vance',
    speaker: 'VANCE',
    speakerLabel: 'VANCE // CELL A — SUBJECT 04',
    text: 'Hey—did you feel that? The X-09 manifold behind my wall just pressurized when that second Harvester locked in! Something down here is waking up, and it isn’t a safety dampener.',
    meta: 'CELL A INTERCOM // 2 OF 3 HARVESTERS CHARGED',
    durationSec: 6.2,
    vanceMood: 'alert',
    julianMood: 'concerned',
    audioCue: 'alarm',
  },
  {
    id: 'gen_harv_02_julian',
    speaker: 'JULIAN',
    speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
    text: 'I just pulled a buried circuit map from the 1989 archive: there is an unlisted secondary feed labeled “X-12” running straight into Thorne’s sealed Observation Sanctum.',
    meta: 'CHIMERA-0 AUDIT // HIDDEN X-12 BUS DETECTED',
    durationSec: 6.0,
    julianMood: 'urgent',
    audioCue: 'intercom',
  },
];

const HARVESTER_ESCALATION_3_BEATS: readonly GenesisDialogueBeat[] = [
  {
    id: 'gen_harv_03_julian',
    speaker: 'JULIAN',
    speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
    text: 'All three Harvesters are saturated—and Thorne’s Sanctum capacitor is pulling eighty percent of the total load. Be ready for a fight when you route that terminal.',
    meta: 'HARVESTER ARRAY FULL // 3 OF 3 CHARGED',
    durationSec: 6.0,
    julianMood: 'urgent',
    vanceMood: 'alert',
    audioCue: 'diversion',
  },
];

const SANCTUM_APPROACH_BEATS: readonly GenesisDialogueBeat[] = [
  {
    id: 'gen_sanctum_approach_thorne',
    speaker: 'THORNE',
    speakerLabel: 'DR. ARIS THORNE // OBSERVATION SANCTUM',
    text: 'Step across the threshold. Look at the Pylon—ten years of containment theory converging into a single harmonic lattice. Engage the override console whenever you are ready to witness Compound X-12.',
    meta: 'OBSERVATION SANCTUM // FINAL CONFRONTATION',
    durationSec: 6.4,
    julianMood: 'determined',
    audioCue: 'thorne_static',
  },
];

export interface GenesisInvestigationLogDef {
  id: string;
  title: string;
  locationLabel: string;
  x: number;
  y: number;
  z: number;
  beat: GenesisDialogueBeat;
}

export const GENESIS_INVESTIGATION_LOGS: readonly GenesisInvestigationLogDef[] = [
  {
    id: 'slz_lore_chimera_audit',
    title: 'CHIMERA-0 AUDIT LOG 89-B',
    locationLabel: 'RESEARCH OPERATIONS ARCHIVE',
    x: 37.2,
    y: -8.0,
    z: -79.9,
    beat: {
      id: 'lore_beat_chimera_audit',
      speaker: 'JULIAN',
      speakerLabel: 'RECORDED LOG // JULIAN — 03:17 AUDIT',
      text: 'Audio log 89-B. Dr. Thorne altered the shielding tables before command inspection. Compound X-09 wasn’t leaking by accident—he lowered the dampeners to measure human neural resistance under live load.',
      meta: 'OPTIONAL INVESTIGATION LOG (1/3) // CHIMERA-0 AUDIT',
      durationSec: 7.0,
      julianMood: 'analytical',
      audioCue: 'intercom',
    },
  },
  {
    id: 'slz_lore_vance_keycard',
    title: 'NIGHT-SHIFT BADGE OVERRIDE',
    locationLabel: 'OBSERVATION CORRIDOR DESK',
    x: 23.6,
    y: -8.0,
    z: -73.12,
    beat: {
      id: 'lore_beat_vance_keycard',
      speaker: 'VANCE',
      speakerLabel: 'RECORDED LOG // VANCE — SECURITY TECH',
      text: 'Badge override timestamp 02:44. Julian’s shaking, but his numbers are clean. If I swipe my master key on the surface relay, Thorne will trace it to me first. Good—maybe that buys the kid a way out.',
      meta: 'OPTIONAL INVESTIGATION LOG (2/3) // SECURITY OVERRIDE',
      durationSec: 6.8,
      vanceMood: 'serious',
      audioCue: 'intercom',
    },
  },
  {
    id: 'slz_lore_x12_directive',
    title: 'ENCRYPTED X-12 DIRECTIVE',
    locationLabel: 'TESTING CHAMBER OVERLOOK',
    x: -4.5,
    y: -6.0,
    z: -88.2,
    beat: {
      id: 'lore_beat_x12_directive',
      speaker: 'THORNE',
      speakerLabel: 'ENCRYPTED MEMO // DR. ARIS THORNE',
      text: 'Director’s addendum: Subject 04 will inevitably fracture under raw X-09 saturation, yet his containment surge will calibrate the Pylon’s harmonic phase—clearing the threshold for my own Compound X-12 integration.',
      meta: 'OPTIONAL INVESTIGATION LOG (3/3) // COMPOUND X-12',
      durationSec: 7.2,
      audioCue: 'thorne_static',
    },
  },
];

export interface GenesisExternalState {
  powerOn: boolean;
  easyEchoCompleted: boolean;
  mediumBlackboxCompleted: boolean;
  currentRound: number;
}

export interface GenesisCallbacks {
  onDialogueStart?: (beat: GenesisDialogueBeat) => void;
  onDialogueEnd?: () => void;
  onAudioCue?: (cue: NonNullable<GenesisDialogueBeat['audioCue']>) => void;
  onStageChanged?: (newStage: GenesisStage, prevStage: GenesisStage) => void;
  onBaseXr9AccessGranted?: () => void;
}

const INTERACT_DEBOUNCE_MS = 240;

/**
 * Authoritative match-level manager for PROTOCOL: GENESIS (Phase 6.7.6).
 * Handles prerequisites, Sub-Level Zero terminal activation, Vance/Julian story beats,
 * read-only XR-9 & Harvester integration, Dr. Aris Thorne betrayal sequence,
 * encounter transition & preparation window, and 1-4 player multiplayer sync.
 */
export class ProtocolGenesisManager {
  private stage: GenesisStage = 0;
  private revision = 0;
  private activated = false;
  private activatedByPlayerId: string | null = null;
  private activatedAtRound: number | null = null;
  private storyDebriefCompleted = false;
  private thorneCooperationPlayed = false;
  private betrayalTriggered = false;
  private vanceExposedToX09 = false;
  private encounterTransitionActive = false;
  private encounterReadyConfirmed = false;
  private bossSpawned = false;
  private overloadedDefeated = false;
  private sanctumUnlocked = false;
  private ascendantDefeated = false;
  private mainEasterEggCompletionReady = false;

  private connectedPlayers = new Set<string>(['local']);
  private triggeredEventIds = new Set<string>();
  private lastInteractAtMs = 0;

  // Shared match-level dialogue queue (never duplicated across players)
  private dialogueQueue: GenesisDialogueBeat[] = [];
  private activeDialogue: GenesisDialogueBeat | null = null;
  private activeDialogueTimer = 0;

  // Smooth lighting & alarm state (zero extra PointLights; modulates existing Sub-Level Zero lights)
  private alertIntensity = 0;
  private alarmPhase = 0;
  private alarmAudioTimer = 0;

  private callbacks: GenesisCallbacks = {};

  constructor(
    private harvesterMgr: BioKineticHarvesterManager,
    private workbenchMgr: Xr9WorkbenchManager,
    private xr9QuestMgr: Xr9UpgradeQuestManager,
    callbacks?: GenesisCallbacks
  ) {
    if (callbacks) this.callbacks = callbacks;
  }

  public setCallbacks(callbacks: GenesisCallbacks): void {
    this.callbacks = callbacks;
  }

  public getStage(): GenesisStage {
    return this.stage;
  }

  public isActivated(): boolean {
    return this.activated;
  }

  public getActiveDialogue(): GenesisDialogueBeat | null {
    return this.activeDialogue;
  }

  public markOverloadedStarted(): void {
    this.bossSpawned = true;
    this.revision += 1;
  }

  public markOverloadedDefeated(): void {
    this.bossSpawned = false;
    this.overloadedDefeated = true;
    this.sanctumUnlocked = true;
    if (this.stage < 7) {
      this.setStage(7);
    } else {
      this.revision += 1;
    }
  }

  public markAscendantStarted(): void {
    this.bossSpawned = true;
    this.revision += 1;
  }

  public markAscendantDefeated(): void {
    this.bossSpawned = false;
    this.overloadedDefeated = true;
    this.sanctumUnlocked = true;
    this.ascendantDefeated = true;
    this.mainEasterEggCompletionReady = true;
    this.setStage(8);
  }

  public getLightingState(): GenesisLightingState {
    const alarmActive = this.stage >= 4 && this.stage < 7;
    const diversionActive = this.stage === 4;
    const alarmPulse = alarmActive ? 0.5 + 0.5 * Math.sin(this.alarmPhase * 3.2) : 0;
    return {
      alarmActive,
      diversionActive,
      alertIntensity: this.alertIntensity,
      alarmPulse,
    };
  }

  public getPrerequisites(ext: GenesisExternalState): GenesisPrerequisiteStatus {
    const harvestersAvailable = HARVESTER_IDS.every((id) => Boolean(this.harvesterMgr.getUnitState(id)));
    const baseXr9Accessible = Boolean(this.workbenchMgr);
    const missingLabels: string[] = [];
    if (!ext.powerOn) missingLabels.push('MAIN POWER');
    if (!ext.easyEchoCompleted) missingLabels.push('PROJECT ECHO (EASY)');
    if (!ext.mediumBlackboxCompleted) missingLabels.push('BLACKBOX (MEDIUM)');
    if (!baseXr9Accessible) missingLabels.push('XR-9 WORKBENCH');
    if (!harvestersAvailable) missingLabels.push('HARVESTERS BKH-01/02/03');

    return {
      powerOn: ext.powerOn,
      easyEchoCompleted: ext.easyEchoCompleted,
      mediumBlackboxCompleted: ext.mediumBlackboxCompleted,
      baseXr9Accessible,
      harvestersAvailable,
      allMet:
        ext.powerOn &&
        ext.easyEchoCompleted &&
        ext.mediumBlackboxCompleted &&
        baseXr9Accessible &&
        harvestersAvailable,
      missingLabels,
    };
  }

  public getObjectiveProgress(): GenesisObjectiveProgress {
    const hSync = this.harvesterMgr.getSyncSnapshot();
    const harvesters: Record<HarvesterId, boolean> = {
      harvester_research: hSync.units.harvester_research.status === 'completed',
      harvester_reactor: hSync.units.harvester_reactor.status === 'completed',
      harvester_testing: hSync.units.harvester_testing.status === 'completed',
    };
    const harvestersCompletedCount = hSync.completedCount;
    const harvestersTotalCount = hSync.totalCount;
    const allHarvestersCompleted = hSync.allCompleted;

    // Recognize both workbench locked upgrades AND completed XR-9 upgrade quests (read-only; never resets either)
    const qSync = this.xr9QuestMgr.getSyncSnapshot();
    const claims = this.workbenchMgr.getAllClaimsSnapshot();
    const variantSet = new Set<Xr9UpgradeVariant>();
    for (const c of claims) {
      if (c.upgradedVariant) variantSet.add(c.upgradedVariant);
    }
    for (const pq of Object.values(qSync.players)) {
      if (pq.completed && pq.selectedPath) variantSet.add(pq.selectedPath);
    }
    const teamUpgradedCount = Math.max(
      this.workbenchMgr.getTeamUpgradedCount(),
      qSync.teamUpgradedCount,
      variantSet.size
    );
    const teamHasUpgradedXr9 =
      this.workbenchMgr.hasAnyTeamUpgradedXr9() || qSync.teamHasUpgradedXr9 || variantSet.size > 0;

    return {
      harvesters,
      harvestersCompletedCount,
      harvestersTotalCount,
      allHarvestersCompleted,
      teamHasUpgradedXr9,
      teamUpgradedCount,
      upgradedVariantsPresent: Array.from(variantSet),
      stabilizationRequirementsMet: allHarvestersCompleted && teamHasUpgradedXr9,
    };
  }

  private setStage(next: GenesisStage): void {
    if (this.stage === next) return;
    const prev = this.stage;
    this.stage = next;
    this.revision += 1;
    this.callbacks.onStageChanged?.(next, prev);
  }

  /**
   * Enqueues dialogue beats with strict match-level event-ID deduplication so
   * simultaneous multiplayer interactions never play duplicate dialogue or story triggers.
   */
  private enqueueUniqueBeats(beats: readonly GenesisDialogueBeat[]): number {
    let added = 0;
    for (const beat of beats) {
      if (this.triggeredEventIds.has(beat.id)) continue;
      this.triggeredEventIds.add(beat.id);
      this.dialogueQueue.push(beat);
      added++;
    }
    if (!this.activeDialogue && this.dialogueQueue.length > 0) {
      this.startNextDialogueBeat();
    }
    if (added > 0) this.revision += 1;
    return added;
  }

  private startNextDialogueBeat(): void {
    const next = this.dialogueQueue.shift() ?? null;
    this.activeDialogue = next;
    if (next) {
      this.activeDialogueTimer = next.durationSec;
      this.callbacks.onDialogueStart?.(next);
      if (next.audioCue) {
        this.callbacks.onAudioCue?.(next.audioCue);
      }
    } else {
      this.activeDialogueTimer = 0;
      this.callbacks.onDialogueEnd?.();
    }
  }

  /**
   * Explicit interaction with the Sub-Level Zero Main Terminal (slz_ops_mainframe_w).
   * Never triggered by proximity. Enforces debounce & multiplayer idempotency.
   */
  public interactWithSubLevelTerminal(
    playerId: string,
    ext: GenesisExternalState,
    nowMs = Date.now()
  ): GenesisInteractionResult {
    this.connectedPlayers.add(playerId);

    if (nowMs - this.lastInteractAtMs < INTERACT_DEBOUNCE_MS) {
      return {
        success: false,
        reason: 'debounced',
        message: 'Terminal processing...',
        stage: this.stage,
      };
    }

    // Stage 0: Check prerequisites & activate PROTOCOL: GENESIS
    if (this.stage === 0) {
      const prereqs = this.getPrerequisites(ext);
      if (!prereqs.allMet) {
        this.lastInteractAtMs = nowMs;
        return {
          success: false,
          reason: 'prerequisites_missing',
          missingLabels: prereqs.missingLabels,
          message: `PROTOCOL: GENESIS LOCKED — MISSING: ${prereqs.missingLabels.join(', ')}`,
          stage: this.stage,
        };
      }

      this.lastInteractAtMs = nowMs;
      this.activated = true;
      this.activatedByPlayerId = playerId;
      this.activatedAtRound = ext.currentRound;
      // Ensure base XR-9 progression is accessible at the Sub-Level Zero workbench for all connected players
      for (const pid of this.connectedPlayers) {
        this.workbenchMgr.setComponentsReady(pid, true);
      }
      this.callbacks.onBaseXr9AccessGranted?.();
      this.setStage(1);
      this.enqueueUniqueBeats(ACTIVATION_AND_DEBRIEF_BEATS);

      return {
        success: true,
        reason: 'activated',
        message: 'PROTOCOL: GENESIS ACTIVATED — SUB-LEVEL ZERO INTERCOMS UNSEALED',
        stage: this.stage,
      };
    }

    // Stage 1: Debrief currently playing
    if (this.stage === 1) {
      return {
        success: false,
        reason: 'debrief_playing',
        message: 'Containment debrief transmission in progress...',
        stage: this.stage,
      };
    }

    // Stage 2: Check whether Harvesters (3/3) + >=1 Upgraded XR-9 are complete
    if (this.stage === 2) {
      const prog = this.getObjectiveProgress();
      if (!prog.stabilizationRequirementsMet) {
        const missing: string[] = [];
        if (!prog.allHarvestersCompleted) {
          missing.push(`HARVESTERS ${prog.harvestersCompletedCount}/${prog.harvestersTotalCount}`);
        }
        if (!prog.teamHasUpgradedXr9) {
          missing.push('1 UPGRADED XR-9 (TEAM)');
        }
        this.lastInteractAtMs = nowMs;
        return {
          success: false,
          reason: 'stabilization_incomplete',
          missingLabels: missing,
          message: `STABILIZATION ROUTING LOCKED — NEED: ${missing.join(' + ')}`,
          stage: this.stage,
        };
      }
      // If somehow requirements were already met before tick promoted stage, promote & route cleanly
      this.setStage(3);
    }

    // Stage 3: Initiate Stabilization Routing -> Triggers Dr. Aris Thorne's Betrayal Sequence
    if (this.stage === 3) {
      const prog = this.getObjectiveProgress();
      if (!prog.stabilizationRequirementsMet) {
        return {
          success: false,
          reason: 'stabilization_incomplete',
          message: 'Requires all 3 Harvesters charged and at least 1 upgraded XR-9.',
          stage: this.stage,
        };
      }
      this.lastInteractAtMs = nowMs;
      this.betrayalTriggered = true;
      this.vanceExposedToX09 = true;
      this.setStage(4);
      this.enqueueUniqueBeats(THORNE_BETRAYAL_BEATS);
      return {
        success: true,
        reason: 'routing_initiated',
        message: 'STABILIZATION ROUTING INITIATED — ANOMALOUS POWER DIVERSION DETECTED!',
        stage: this.stage,
      };
    }

    if (this.stage === 4) {
      return {
        success: false,
        reason: 'betrayal_in_progress',
        message: 'CONTAINMENT OVERRIDE ACTIVE — ENERGY DIVERTING TO CELL A',
        stage: this.stage,
      };
    }

    return {
      success: false,
      reason: 'already_activated',
      message:
        this.stage === 5
          ? 'PREPARE SQUAD — CONFIRM STAGING AT CENTRAL TESTING CHAMBER CONSOLE'
          : 'PROTOCOL: GENESIS — VANCE ENCOUNTER STAGED (PHASE 6.7.6 COMPLETE)',
      stage: this.stage,
    };
  }

  /**
   * Explicit player-controlled interaction at the Central Testing Chamber Staging Console
   * during Stage 5 (Preparation Window). Never traps players; never spawns Vance boss AI.
   */
  public interactWithEncounterStagingConsole(
    playerId: string,
    nowMs = Date.now()
  ): GenesisInteractionResult {
    this.connectedPlayers.add(playerId);
    if (nowMs - this.lastInteractAtMs < INTERACT_DEBOUNCE_MS) {
      return {
        success: false,
        reason: 'debounced',
        message: 'Staging console busy...',
        stage: this.stage,
      };
    }
    if (this.stage < 5) {
      return {
        success: false,
        reason: 'prerequisites_missing',
        message: 'Testing Chamber staging console on standby.',
        stage: this.stage,
      };
    }
    if (this.stage === 6) {
      return {
        success: false,
        reason: 'already_staged',
        message: 'Vance encounter transition already confirmed (Phase 6.7.6 complete).',
        stage: this.stage,
      };
    }
    this.lastInteractAtMs = nowMs;
    this.encounterReadyConfirmed = true;
    this.setStage(6);
    this.callbacks.onAudioCue?.('activation');
    return {
      success: true,
      reason: 'encounter_staged',
      message: 'ENCOUNTER TRANSITION CONFIRMED — TESTING CHAMBER STAGED FOR NEXT PHASE',
      stage: this.stage,
    };
  }

  /**
   * Optional Cell A / Cell B intercom status check once Protocol: Genesis is active.
   * Never duplicates main story triggers.
   */
  public interactWithCellIntercom(
    cell: 'vance' | 'julian',
    playerId: string,
    nowMs = Date.now()
  ): GenesisInteractionResult {
    this.connectedPlayers.add(playerId);
    if (!this.activated) {
      return {
        success: false,
        reason: 'prerequisites_missing',
        message: 'Intercom sealed — activate PROTOCOL: GENESIS at Sub-Level Zero Terminal.',
        stage: this.stage,
      };
    }
    if (nowMs - this.lastInteractAtMs < INTERACT_DEBOUNCE_MS) {
      return { success: false, reason: 'debounced', message: 'Intercom busy.', stage: this.stage };
    }
    this.lastInteractAtMs = nowMs;
    if (this.activeDialogue) {
      return {
        success: false,
        reason: 'debrief_playing',
        message: 'Intercom channel currently active.',
        stage: this.stage,
      };
    }

    const beat: GenesisDialogueBeat =
      cell === 'vance'
        ? this.stage >= 4
          ? {
              id: `replay_vance_exposed_${nowMs}`,
              speaker: 'VANCE',
              speakerLabel: 'VANCE // CELL A — SUBJECT 04',
              text: 'Stay back from the chute... I can still hear Julian. Get into the Testing Chamber before Thorne drops the seal.',
              meta: 'CELL A INTERCOM // X-09 EXPOSURE',
              durationSec: 4.8,
              vanceMood: 'alert',
              audioCue: 'intercom',
            }
          : {
              id: `replay_vance_status_${nowMs}`,
              speaker: 'VANCE',
              speakerLabel: 'VANCE // CELL A — SUBJECT 04',
              text: 'Don’t trust Thorne’s tone. Charge those Harvesters, keep your XR-9 ready, and keep an eye on Cell B.',
              meta: 'CELL A INTERCOM // VANCE',
              durationSec: 4.8,
              vanceMood: 'pragmatic',
              audioCue: 'intercom',
            }
        : this.stage >= 5
          ? {
              id: `replay_julian_prep_${nowMs}`,
              speaker: 'JULIAN',
              speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
              text: 'Take the time you need to rearm. When your squad is ready, confirm staging at the Central Testing Chamber console.',
              meta: 'CELL B INTERCOM // PREPARATION WINDOW',
              durationSec: 5.0,
              julianMood: 'determined',
              audioCue: 'intercom',
            }
          : {
              id: `replay_julian_status_${nowMs}`,
              speaker: 'JULIAN',
              speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
              text: 'All three Harvesters—BKH-01, BKH-02, BKH-03—and at least one upgraded XR-9 will stabilize the resonance bus. Then route it from Research Operations.',
              meta: 'CELL B INTERCOM // JULIAN',
              durationSec: 5.2,
              julianMood: 'analytical',
              audioCue: 'intercom',
            };

    this.activeDialogue = beat;
    this.activeDialogueTimer = beat.durationSec;
    this.callbacks.onDialogueStart?.(beat);
    if (beat.audioCue) this.callbacks.onAudioCue?.(beat.audioCue);
    return {
      success: true,
      reason: 'intercom_replayed',
      message: beat.text,
      stage: this.stage,
    };
  }

  /**
   * Advances dialogue timers, automatic stage handoffs (debrief -> Thorne cooperation,
   * Harvesters+XR9 -> routing ready, betrayal -> encounter transition), and containment alarm pulses.
   */
  public update(dt: number, _ext: GenesisExternalState): void {
    const step = Math.min(0.05, Math.max(0, dt));

    // Advance active dialogue beat
    if (this.activeDialogue) {
      this.activeDialogueTimer -= step;
      if (this.activeDialogueTimer <= 0) {
        this.startNextDialogueBeat();
      }
    }

    // Stage 1 -> Stage 2 once Vance & Julian's debrief finishes
    if (this.stage === 1 && !this.activeDialogue && this.dialogueQueue.length === 0) {
      this.storyDebriefCompleted = true;
      this.thorneCooperationPlayed = true;
      this.setStage(2);
      this.enqueueUniqueBeats(THORNE_COOPERATION_BEATS);
    }

    // Stage 2 -> Stage 3 automatically once Harvesters (3/3) + >=1 Team Upgraded XR-9 are complete
    if (this.stage === 2) {
      const prog = this.getObjectiveProgress();
      if (prog.stabilizationRequirementsMet && !this.activeDialogue && this.dialogueQueue.length === 0) {
        this.setStage(3);
        this.enqueueUniqueBeats([STABILIZATION_READY_BEAT]);
      }
    }

    // Stage 4 -> Stage 5 once Dr. Thorne's betrayal & X-09 diversion beats finish
    if (this.stage === 4 && !this.activeDialogue && this.dialogueQueue.length === 0) {
      this.encounterTransitionActive = true;
      this.setStage(5);
      this.enqueueUniqueBeats(ENCOUNTER_TRANSITION_BEATS);
    }

    // Smooth containment alert lighting & periodic restrained alarm audio (restores cleanly at Stage 7)
    const targetAlert = this.stage >= 4 && this.stage < 7 ? 1.0 : 0.0;
    this.alertIntensity += (targetAlert - this.alertIntensity) * Math.min(1, step * 2.2);
    if (this.stage >= 4 && this.stage < 7) {
      this.alarmPhase += step;
      if (this.stage === 4 || this.stage === 5) {
        this.alarmAudioTimer -= step;
        if (this.alarmAudioTimer <= 0) {
          this.alarmAudioTimer = this.stage === 4 ? 4.5 : 8.5;
          this.callbacks.onAudioCue?.('alarm');
        }
      }
    }
  }

  /**
   * Phase 6.7.16: Escalating narrative & environmental reaction beats as Bio-Kinetic Harvesters complete (1/3, 2/3, 3/3).
   * Non-blocking and idempotent via triggeredEventIds.
   */
  public notifyHarvesterCompleted(completedCount: number): void {
    if (this.stage < 1 || this.stage >= 4) return;
    if (completedCount === 1) {
      this.enqueueUniqueBeats(HARVESTER_ESCALATION_1_BEATS);
    } else if (completedCount === 2) {
      this.enqueueUniqueBeats(HARVESTER_ESCALATION_2_BEATS);
    } else if (completedCount >= 3) {
      this.enqueueUniqueBeats(HARVESTER_ESCALATION_3_BEATS);
    }
  }

  /**
   * Phase 6.7.16: Optional Chimera-0 / X-12 investigation log discovery (never mandatory; enriches lore).
   */
  public interactInvestigationLog(logId: string): { discovered: boolean; log: GenesisInvestigationLogDef | null } {
    const log = GENESIS_INVESTIGATION_LOGS.find((l) => l.id === logId) ?? null;
    if (!log) return { discovered: false, log: null };
    const isNew = !this.triggeredEventIds.has(log.beat.id);
    this.triggeredEventIds.add(log.beat.id);
    this.activeDialogue = log.beat;
    this.activeDialogueTimer = log.beat.durationSec;
    this.callbacks.onDialogueStart?.(log.beat);
    if (log.beat.audioCue) this.callbacks.onAudioCue?.(log.beat.audioCue);
    this.revision += 1;
    return { discovered: isNew, log };
  }

  public getDiscoveredInvestigationLogCount(): number {
    let count = 0;
    for (const log of GENESIS_INVESTIGATION_LOGS) {
      if (this.triggeredEventIds.has(log.beat.id)) count += 1;
    }
    return count;
  }

  /**
   * Phase 6.7.16: Stage 7 Sanctum threshold proximity taunt after Vance's aftermath.
   */
  public triggerSanctumApproachTaunt(): boolean {
    if (this.stage !== 7 || this.bossSpawned) return false;
    if (this.triggeredEventIds.has('gen_sanctum_approach_thorne')) return false;
    this.enqueueUniqueBeats(SANCTUM_APPROACH_BEATS);
    return true;
  }

  /**
   * Multiplayer: Disconnect removes the player from roster without resetting match-level
   * Protocol: Genesis progression, Harvesters, or other players' XR-9 quests.
   */
  public handlePlayerDisconnect(playerId: string): GenesisRuntimeSnapshot {
    if (this.connectedPlayers.size > 1) {
      this.connectedPlayers.delete(playerId);
    }
    this.revision += 1;
    return this.getSnapshot({
      powerOn: true,
      easyEchoCompleted: true,
      mediumBlackboxCompleted: true,
      currentRound: this.activatedAtRound ?? 1,
    });
  }

  /**
   * Multiplayer: Join-in-progress registers the player, grants base XR-9 access if
   * Protocol: Genesis is already active, and returns full match-level state without
   * re-triggering already-played story events.
   */
  public handlePlayerJoin(playerId: string, ext: GenesisExternalState): GenesisRuntimeSnapshot {
    this.connectedPlayers.add(playerId);
    if (this.activated) {
      this.workbenchMgr.setComponentsReady(playerId, true);
    }
    this.revision += 1;
    return this.getSnapshot(ext);
  }

  public getTerminalPromptInfo(ext: GenesisExternalState): {
    canTrigger: boolean;
    promptHtml: string;
    statusLabel: string;
  } {
    if (this.stage === 0) {
      const prereqs = this.getPrerequisites(ext);
      if (!prereqs.allMet) {
        return {
          canTrigger: false,
          promptHtml: `PROTOCOL: GENESIS TERMINAL <span class="cost-tag cant-afford">[MISSING: ${prereqs.missingLabels.join(' • ')}]</span>`,
          statusLabel: `LOCKED (${prereqs.missingLabels.join(', ')})`,
        };
      }
      return {
        canTrigger: true,
        promptHtml: `<span class="key-cap">F</span> ACTIVATE PROTOCOL: GENESIS <span class="cost-tag">[SUB-LEVEL ZERO MAINFRAME]</span>`,
        statusLabel: 'READY TO ACTIVATE',
      };
    }

    if (this.stage === 1) {
      return {
        canTrigger: false,
        promptHtml: `PROTOCOL: GENESIS <span class="cost-tag">[CONTAINMENT DEBRIEF IN PROGRESS]</span>`,
        statusLabel: 'DEBRIEF ACTIVE',
      };
    }

    if (this.stage === 2) {
      const prog = this.getObjectiveProgress();
      if (!prog.stabilizationRequirementsMet) {
        return {
          canTrigger: false,
          promptHtml: `STABILIZATION ROUTING <span class="cost-tag cant-afford">[HARVESTERS ${prog.harvestersCompletedCount}/3 • XR-9 UPGRADED: ${prog.teamHasUpgradedXr9 ? 'YES' : '0/1'}]</span>`,
          statusLabel: 'AWAITING HARVESTERS + XR-9',
        };
      }
      return {
        canTrigger: true,
        promptHtml: `<span class="key-cap">F</span> INITIATE COMPOUND X-09 STABILIZATION <span class="cost-tag">[ROUTE HARVESTER ENERGY]</span>`,
        statusLabel: 'READY FOR ROUTING',
      };
    }

    if (this.stage === 3) {
      return {
        canTrigger: true,
        promptHtml: `<span class="key-cap">F</span> INITIATE COMPOUND X-09 STABILIZATION <span class="cost-tag">[ROUTE HARVESTER ENERGY]</span>`,
        statusLabel: 'READY FOR ROUTING',
      };
    }

    if (this.stage === 4) {
      return {
        canTrigger: false,
        promptHtml: `CONTAINMENT OVERRIDE <span class="cost-tag cant-afford">[ENERGY DIVERTING TO CELL A]</span>`,
        statusLabel: 'DIVERSION ACTIVE',
      };
    }

    if (this.stage === 5) {
      return {
        canTrigger: false,
        promptHtml: `PROTOCOL: GENESIS <span class="cost-tag">[REGROUP &amp; STAGE AT TESTING CHAMBER]</span>`,
        statusLabel: 'PREPARATION WINDOW',
      };
    }

    return {
      canTrigger: false,
      promptHtml: `PROTOCOL: GENESIS <span class="cost-tag">[VANCE ENCOUNTER STAGED]</span>`,
      statusLabel: 'ENCOUNTER STAGED',
    };
  }

  public getEncounterConsolePromptInfo(): {
    visible: boolean;
    canTrigger: boolean;
    promptHtml: string;
    statusLabel: string;
  } {
    if (this.stage < 5) {
      return {
        visible: false,
        canTrigger: false,
        promptHtml: '',
        statusLabel: 'STANDBY',
      };
    }
    if (this.stage === 5) {
      return {
        visible: true,
        canTrigger: true,
        promptHtml: `<span class="key-cap">F</span> CONFIRM SQUAD READY — TESTING CHAMBER <span class="cost-tag">[STAGE VANCE ENCOUNTER]</span>`,
        statusLabel: 'READY TO STAGE',
      };
    }
    return {
      visible: true,
      canTrigger: false,
      promptHtml: `CENTRAL TESTING CHAMBER <span class="cost-tag">[VANCE ENCOUNTER STAGED • PHASE 6.7.6 COMPLETE]</span>`,
      statusLabel: 'STAGED',
    };
  }

  public getSnapshot(ext: GenesisExternalState): GenesisRuntimeSnapshot {
    const prerequisites = this.getPrerequisites(ext);
    const progress = this.getObjectiveProgress();
    const stageInfo = this.describeStage(progress);

    return {
      revision: this.revision,
      stage: this.stage,
      stageCode: stageInfo.code,
      stageTitle: stageInfo.title,
      objectiveText: stageInfo.objective,
      activated: this.activated,
      activatedByPlayerId: this.activatedByPlayerId,
      activatedAtRound: this.activatedAtRound,
      storyDebriefCompleted: this.storyDebriefCompleted,
      thorneCooperationPlayed: this.thorneCooperationPlayed,
      betrayalTriggered: this.betrayalTriggered,
      vanceExposedToX09: this.vanceExposedToX09,
      encounterTransitionActive: this.encounterTransitionActive,
      encounterReadyConfirmed: this.encounterReadyConfirmed,
      bossSpawned: this.bossSpawned,
      overloadedDefeated: this.overloadedDefeated,
      sanctumUnlocked: this.sanctumUnlocked,
      ascendantDefeated: this.ascendantDefeated,
      mainEasterEggCompletionReady: this.mainEasterEggCompletionReady,
      prerequisites,
      progress,
      activeDialogue: this.activeDialogue,
      dialogueQueueLength: this.dialogueQueue.length,
      triggeredEventIds: Array.from(this.triggeredEventIds),
      connectedPlayerIds: Array.from(this.connectedPlayers),
      lighting: this.getLightingState(),
    };
  }

  private describeStage(prog: GenesisObjectiveProgress): { code: string; title: string; objective: string } {
    switch (this.stage) {
      case 0:
        return {
          code: 'LOCKED',
          title: 'AWAITING PREREQUISITES',
          objective: 'Restore Main Power, complete PROJECT ECHO & BLACKBOX, then access Sub-Level Zero Terminal.',
        };
      case 1:
        return {
          code: 'STAGE 1/5',
          title: 'CONTAINMENT DEBRIEF',
          objective: 'Listen to Vance (Cell A) and Julian (Cell B) inside Sub-Level Zero.',
        };
      case 2:
        return {
          code: 'STAGE 2/5',
          title: 'STABILIZE COMPOUND X-09',
          objective: `Charge Harvesters (${prog.harvestersCompletedCount}/3) & upgrade 1 team XR-9 (${prog.teamHasUpgradedXr9 ? '1/1' : '0/1'}).`,
        };
      case 3:
        return {
          code: 'STAGE 3/5',
          title: 'INITIATE STABILIZATION ROUTING',
          objective: 'Return to Sub-Level Zero Research Operations Terminal to route Harvester energy.',
        };
      case 4:
        return {
          code: 'STAGE 4/5',
          title: 'ENERGY DIVERSION — BETRAYAL',
          objective: 'Dr. Aris Thorne diverted facility power into Cell A — survive the containment alarm.',
        };
      case 5:
        return {
          code: 'STAGE 5/5',
          title: 'PREPARE FOR ENCOUNTER',
          objective: 'Rearm & regroup freely. Confirm readiness at the Central Testing Chamber console.',
        };
      case 6:
        return {
          code: this.bossSpawned ? 'BOSS ACTIVE' : 'STAGED',
          title: this.bossSpawned ? 'VANCE — THE OVERLOADED' : 'VANCE ENCOUNTER STAGED',
          objective: this.bossSpawned
            ? 'Stabilize Vance in the Central Testing Chamber — target exposed Containment Nodes.'
            : 'Central Testing Chamber staged — engage Vance in the Central Testing Chamber.',
        };
      case 7:
        return {
          code: this.bossSpawned ? 'FINAL BOSS' : 'SANCTUM OPEN',
          title: this.bossSpawned ? 'DR. ARIS THORNE — ASCENDANT' : 'OBSERVATION SANCTUM UNLOCKED',
          objective: this.bossSpawned
            ? 'Defeat Dr. Aris Thorne — ASCENDANT inside the Observation Sanctum.'
            : 'Vance stabilized. Enter Dr. Thorne’s Observation Sanctum and engage the Sanctum Console.',
        };
      case 8:
        return {
          code: 'COMPLETION READY',
          title: 'PROTOCOL: GENESIS — CONTAINMENT STABILIZED',
          objective: 'Dr. Aris Thorne neutralized. Main Easter Egg completion-ready state recorded.',
        };
    }
  }

  // ============================================================================
  // DEVELOPER MODE (F9) JUMP & RESET HELPERS
  // ============================================================================

  public devJumpToStage(targetStage: GenesisStage, ext: GenesisExternalState): GenesisRuntimeSnapshot {
    this.dialogueQueue = [];
    this.activeDialogue = null;
    this.activeDialogueTimer = 0;

    if (targetStage === 0) {
      this.reset();
      return this.getSnapshot(ext);
    }

    this.activated = true;
    this.activatedByPlayerId = this.activatedByPlayerId ?? 'local';
    this.activatedAtRound = this.activatedAtRound ?? ext.currentRound;
    for (const pid of this.connectedPlayers) {
      this.workbenchMgr.setComponentsReady(pid, true);
    }
    this.callbacks.onBaseXr9AccessGranted?.();

    this.storyDebriefCompleted = targetStage >= 2;
    this.thorneCooperationPlayed = targetStage >= 2;
    this.betrayalTriggered = targetStage >= 4;
    this.vanceExposedToX09 = targetStage >= 4;
    this.encounterTransitionActive = targetStage >= 5;
    this.encounterReadyConfirmed = targetStage >= 6;
    this.overloadedDefeated = targetStage >= 7;
    this.sanctumUnlocked = targetStage >= 7;
    this.ascendantDefeated = targetStage >= 8;
    this.mainEasterEggCompletionReady = targetStage >= 8;
    this.bossSpawned = false;
    this.alertIntensity = targetStage >= 4 && targetStage < 7 ? 1.0 : 0.0;

    this.setStage(targetStage);

    if (targetStage === 1) {
      for (const b of ACTIVATION_AND_DEBRIEF_BEATS) this.triggeredEventIds.delete(b.id);
      this.enqueueUniqueBeats(ACTIVATION_AND_DEBRIEF_BEATS);
    } else if (targetStage === 2) {
      for (const b of THORNE_COOPERATION_BEATS) this.triggeredEventIds.delete(b.id);
      this.enqueueUniqueBeats(THORNE_COOPERATION_BEATS);
    } else if (targetStage === 3) {
      this.triggeredEventIds.delete(STABILIZATION_READY_BEAT.id);
      this.enqueueUniqueBeats([STABILIZATION_READY_BEAT]);
    } else if (targetStage === 4) {
      for (const b of THORNE_BETRAYAL_BEATS) this.triggeredEventIds.delete(b.id);
      this.enqueueUniqueBeats(THORNE_BETRAYAL_BEATS);
    } else if (targetStage === 5) {
      for (const b of ENCOUNTER_TRANSITION_BEATS) this.triggeredEventIds.delete(b.id);
      this.enqueueUniqueBeats(ENCOUNTER_TRANSITION_BEATS);
    }

    return this.getSnapshot(ext);
  }

  public skipActiveDialogue(ext: GenesisExternalState): void {
    if (this.activeDialogue) {
      this.startNextDialogueBeat();
      this.update(0.05, ext);
    }
  }

  public reset(): void {
    this.stage = 0;
    this.revision += 1;
    this.activated = false;
    this.activatedByPlayerId = null;
    this.activatedAtRound = null;
    this.storyDebriefCompleted = false;
    this.thorneCooperationPlayed = false;
    this.betrayalTriggered = false;
    this.vanceExposedToX09 = false;
    this.encounterTransitionActive = false;
    this.encounterReadyConfirmed = false;
    this.bossSpawned = false;
    this.overloadedDefeated = false;
    this.sanctumUnlocked = false;
    this.ascendantDefeated = false;
    this.mainEasterEggCompletionReady = false;
    this.triggeredEventIds.clear();
    this.dialogueQueue = [];
    this.activeDialogue = null;
    this.activeDialogueTimer = 0;
    this.alertIntensity = 0;
    this.alarmPhase = 0;
    this.alarmAudioTimer = 0;
    this.lastInteractAtMs = 0;
    this.callbacks.onDialogueEnd?.();
  }
}

/**
 * Deterministic automated validation suite for Phase 6.7.6 PROTOCOL: GENESIS:
 * - Prerequisite gating (Power OFF, Easy missing, Medium missing, all met)
 * - Activation & Vance/Julian story sequence + dialogue deduplication
 * - All 4 XR-9 upgrade paths (Borealis, Voltaic, Helios, Singularity) recognized at team level (1 upgraded sufficient)
 * - All 3 Harvesters (BKH-01, BKH-02, BKH-03) recognized and NEVER reset
 * - Preserves 2,500-pt upgraded XR-9 recharge & independent player weapon ownership
 * - Dr. Aris Thorne cooperation -> stabilization routing -> betrayal -> encounter transition
 * - Player-controlled preparation window (no trap, bossSpawned === false)
 * - Multiplayer simultaneous interactions, disconnect isolation, and join-in-progress sync
 */
export function runProtocolGenesisValidation(
  _preset: GraphicsPresetId = 'medium'
): GenesisValidationReport {
  const notes: string[] = [];
  const checks: Record<string, boolean> = {};

  // Helper to run an isolated fresh harness
  const createHarness = () => {
    const harv = new BioKineticHarvesterManager();
    const wb = new Xr9WorkbenchManager();
    const qm = new Xr9UpgradeQuestManager(wb, harv);
    const dialogueIds: string[] = [];
    const gen = new ProtocolGenesisManager(harv, wb, qm, {
      onDialogueStart: (b) => dialogueIds.push(b.id),
    });
    return { harv, wb, qm, gen, dialogueIds };
  };

  // 1. Prerequisite tests
  {
    const { gen } = createHarness();
    const rPowerOff = gen.interactWithSubLevelTerminal('p1', {
      powerOn: false,
      easyEchoCompleted: true,
      mediumBlackboxCompleted: true,
      currentRound: 6,
    }, 1000);
    checks.prereqBlocksWithoutPower =
      !rPowerOff.success &&
      rPowerOff.reason === 'prerequisites_missing' &&
      Boolean(rPowerOff.missingLabels?.includes('MAIN POWER'));

    const rEasyMissing = gen.interactWithSubLevelTerminal('p1', {
      powerOn: true,
      easyEchoCompleted: false,
      mediumBlackboxCompleted: true,
      currentRound: 6,
    }, 2000);
    checks.prereqBlocksWithoutEasyEcho =
      !rEasyMissing.success &&
      Boolean(rEasyMissing.missingLabels?.includes('PROJECT ECHO (EASY)'));

    const rMedMissing = gen.interactWithSubLevelTerminal('p1', {
      powerOn: true,
      easyEchoCompleted: true,
      mediumBlackboxCompleted: false,
      currentRound: 6,
    }, 3000);
    checks.prereqBlocksWithoutBlackbox =
      !rMedMissing.success &&
      Boolean(rMedMissing.missingLabels?.includes('BLACKBOX (MEDIUM)'));

    const rAllMet = gen.interactWithSubLevelTerminal('p1', {
      powerOn: true,
      easyEchoCompleted: true,
      mediumBlackboxCompleted: true,
      currentRound: 6,
    }, 4000);
    checks.prereqActivatesWhenAllMet = rAllMet.success && rAllMet.reason === 'activated' && gen.getStage() === 1;

    // Simultaneous 2nd player terminal interaction must NOT duplicate activation or dialogue
    const rSimultaneous = gen.interactWithSubLevelTerminal('p2', {
      powerOn: true,
      easyEchoCompleted: true,
      mediumBlackboxCompleted: true,
      currentRound: 6,
    }, 4050);
    checks.simultaneousActivationDeduplicated = !rSimultaneous.success && gen.getStage() === 1;
  }

  // 2. Test all 4 XR-9 paths individually (each single upgraded XR-9 satisfies team threshold!)
  const extMet: GenesisExternalState = {
    powerOn: true,
    easyEchoCompleted: true,
    mediumBlackboxCompleted: true,
    currentRound: 10,
  };

  let nextEnemyId = 700000;
  const chargeHarvester = (harv: BioKineticHarvesterManager, hid: HarvesterId, round: number) => {
    harv.activateHarvester(hid, round, 'p1');
    const u = harv.getUnitState(hid);
    const needed = Math.max(0, u.lockedRequiredKills - u.currentKills);
    for (let i = 0; i < needed; i++) {
      harv.recordAuthoritativeEnemyDefeat({
        enemyId: nextEnemyId++,
        enemyType: 'standard',
        spawnSource: 'round',
        x: u.x + 0.5,
        y: 0,
        z: u.z + 0.5,
        currentRound: round,
        isSpecialRound: false,
        killerPlayerId: 'p1',
      });
    }
  };

  for (const variant of ALL_XR9_UPGRADE_VARIANTS) {
    const { harv, wb, qm, gen } = createHarness();
    harv.setActivePlayers(['p1', 'p2']);
    gen.interactWithSubLevelTerminal('p1', extMet, 1000);
    // Advance debrief -> Stage 2
    for (let i = 0; i < 800; i++) gen.update(0.05, extMet);

    // Charge all 3 Harvesters
    for (const hid of HARVESTER_IDS) {
      chargeHarvester(harv, hid, 10);
    }

    // Only p1 upgrades XR-9 along `variant`; p2 does NOT upgrade
    wb.setComponentsReady('p1', true);
    wb.markCrafted('p1');
    qm.selectPath('p1', variant, true);
    while (qm.getPlayerSnapshot('p1').step < 5) {
      qm.devAdvanceStep('p1');
    }
    const stab = qm.completeFinalStabilization('p1', true);

    // Tick so Stage 2 advances to Stage 3
    for (let i = 0; i < 600; i++) gen.update(0.05, extMet);
    const snap = gen.getSnapshot(extMet);

    checks[`xr9Path_${variant}_advancesGenesis`] =
      stab.success &&
      snap.progress.teamHasUpgradedXr9 &&
      snap.progress.upgradedVariantsPresent.includes(variant) &&
      snap.stage === 3;
  }

  // 3. Full progression + Harvester preservation + 2,500-pt recharge + Betrayal + Encounter Transition + Multiplayer Disconnect/JIP
  {
    const { harv, wb, qm, gen, dialogueIds } = createHarness();
    harv.setActivePlayers(['p1', 'p2', 'p3']);

    // Pre-complete BKH-01 BEFORE activating Protocol: Genesis to verify it is NEVER reset!
    chargeHarvester(harv, 'harvester_research', 5);
    const bkh01Before = harv.getUnitState('harvester_research').status;

    gen.interactWithSubLevelTerminal('p1', extMet, 1000);
    const bkh01AfterAct = harv.getUnitState('harvester_research').status;
    checks.preCompletedHarvesterNeverReset = bkh01Before === 'completed' && bkh01AfterAct === 'completed';

    // Advance Stage 1 -> Stage 2 (Vance & Julian story debrief)
    for (let i = 0; i < 900; i++) gen.update(0.05, extMet);
    checks.vanceJulianStoryPlayed =
      dialogueIds.includes('gen_story_01_vance') &&
      dialogueIds.includes('gen_story_02_julian') &&
      dialogueIds.includes('gen_story_05_vance') &&
      gen.getStage() === 2;

    // Drain Thorne cooperation beats
    for (let i = 0; i < 500; i++) gen.update(0.05, extMet);
    checks.thorneCooperationPlayed =
      dialogueIds.includes('gen_thorne_01_coop') && dialogueIds.includes('gen_thorne_02_task');

    // Verify Stage 2 rejects routing before BKH-02 & BKH-03 + upgraded XR-9
    const rIncomplete = gen.interactWithSubLevelTerminal('p1', extMet, 5000);
    checks.routingBlockedUntilHarvestersAndXr9Done =
      !rIncomplete.success && rIncomplete.reason === 'stabilization_incomplete';

    // Complete BKH-02 & BKH-03 + p1 upgrades XR-9 to Voltaic
    chargeHarvester(harv, 'harvester_reactor', 10);
    chargeHarvester(harv, 'harvester_testing', 10);
    wb.setComponentsReady('p1', true);
    wb.markCrafted('p1');
    wb.lockUpgrade('p1', 'voltaic');

    // Verify 2,500-pt upgraded recharge preserved
    let p1Pts = 3000;
    const rech = wb.executeRecharge(
      'p1',
      10,
      true,
      4,
      10,
      12,
      72,
      p1Pts,
      (c) => {
        if (p1Pts < c) return false;
        p1Pts -= c;
        return true;
      },
      6000,
      'xr9_voltaic'
    );
    checks.upgradedXr9Recharge2500Preserved =
      rech.success && rech.costDeducted === XR9_UPGRADED_RECHARGE_COST && p1Pts === 500;

    // Advance Stage 2 -> Stage 3
    for (let i = 0; i < 200; i++) gen.update(0.05, extMet);
    checks.allThreeHarvestersRecognized =
      gen.getObjectiveProgress().allHarvestersCompleted && gen.getStage() === 3;

    // Trigger Stabilization Routing -> Stage 4 (Dr. Thorne Betrayal)
    const rRoute = gen.interactWithSubLevelTerminal('p2', extMet, 8000);
    const rRouteDup = gen.interactWithSubLevelTerminal('p3', extMet, 8100);
    checks.betrayalTriggeredOnce =
      rRoute.success && rRoute.reason === 'routing_initiated' && !rRouteDup.success && gen.getStage() === 4;

    // Advance Stage 4 -> Stage 5 (Encounter Transition & Prep Window)
    for (let i = 0; i < 700; i++) gen.update(0.05, extMet);
    const snap5 = gen.getSnapshot(extMet);
    checks.betrayalAndVanceExposurePlayed =
      dialogueIds.includes('gen_betray_01_thorne') &&
      dialogueIds.includes('gen_betray_04_vance') &&
      snap5.vanceExposedToX09 &&
      snap5.stage === 5;
    checks.encounterTransitionAlarmAndJulianDialogue =
      snap5.lighting.alarmActive &&
      dialogueIds.includes('gen_trans_01_julian') &&
      !snap5.bossSpawned;

    // Multiplayer disconnect (p2 disconnects) & join-in-progress (p4 joins)
    gen.handlePlayerDisconnect('p2');
    const jipSnap = gen.handlePlayerJoin('p4', extMet);
    const p4HasBaseXr9Access = wb.getPlayerClaim('p4').componentsReady;
    const uniqueCount = new Set(dialogueIds).size;
    checks.noDuplicateDialogueTriggers = uniqueCount === dialogueIds.length;
    checks.disconnectAndJipPreservesMatchProgress =
      jipSnap.stage === 5 &&
      jipSnap.activated &&
      p4HasBaseXr9Access &&
      harv.areAllCompleted();

    // Player-controlled encounter staging confirmation -> Stage 6 (still NO boss AI spawned!)
    const rStage = gen.interactWithEncounterStagingConsole('p1', 12000);
    const snap6 = gen.getSnapshot(extMet);
    checks.playerControlledEncounterStagingNoBossSpawn =
      rStage.success &&
      rStage.reason === 'encounter_staged' &&
      snap6.stage === 6 &&
      snap6.encounterReadyConfirmed &&
      !snap6.bossSpawned;
  }

  const passed = Object.values(checks).every(Boolean);
  for (const [k, v] of Object.entries(checks)) {
    if (!v) notes.push(`Failed: ${k}`);
  }

  return { passed, checks, notes };
}
