import { StimId } from './types';
import type { GenesisDialogueBeat } from './protocolGenesis';
import {
  GenesisCompletionRecord,
  loadGenesisCompletionRecordSync,
  saveGenesisCompletionRecord,
} from './platform';

/**
 * PROJECT AFTERMATH — PHASE 6.7.9
 * THE FINAL CHOICE: COMPLETE THE STORY vs. CONTINUE SURVIVAL
 * PROTOCOL: GENESIS — Post-Boss Ending & Survival Override System
 *
 * STRICT PRESERVATION:
 * - Does NOT modify Vance, Julian, Dr. Thorne, or ASCENDANT models.
 * - Does NOT modify the completed boss encounter or reset completion-ready state.
 * - Does NOT alter XR-9 weapons/upgrades, Harvesters, Easy/Medium Easter Eggs, or map geometry.
 */

export type FinalChoiceOutcome = 'complete_story' | 'continue_survival';

export type FinalChoicePhase =
  | 'locked'
  | 'ready'
  | 'choosing'
  | 'cinematic'
  | 'completed_story'
  | 'resumed_survival';

export type FinalChoiceAudioCue =
  | 'pylon_calm'
  | 'terminal_open'
  | 'vote_cast'
  | 'vote_tick'
  | 'story_seal'
  | 'story_finale'
  | 'survival_override'
  | 'survival_resume';

export const FINAL_CHOICE_BASE_BONUS_POINTS = 5000;
export const FINAL_CHOICE_FULL_PERK_EXTRA_POINTS = 2500;
export const FINAL_CHOICE_MAX_PERK_SLOTS = 4;
export const FINAL_CHOICE_COOP_VOTE_DURATION_SEC = 20.0;

// Julian's designated Safe Room position (Starting Lab corner — safe, visible, unobstructed)
export const JULIAN_SAFE_ROOM_POS = {
  x: 4.6,
  y: 0.0,
  z: 4.6,
  yaw: -Math.PI * 0.75,
  zoneLabel: 'SECTOR 01 — STARTING LAB SAFE ROOM',
} as const;

// Julian's original Sub-Level Zero Cell B home anchor (restored only on full match reset)
export const JULIAN_CELL_B_HOME_POS = {
  x: 13.5,
  y: -8.0,
  z: -70.6,
  yaw: Math.PI,
} as const;

// Safe surface evacuation point for players emerging from Sub-Level Zero on Continue Survival
export const SURVIVAL_RESUME_EVAC_POS = {
  x: 0.0,
  y: 0.0,
  z: 1.5,
  yaw: 0,
} as const;

export const ALL_REWARD_STIM_IDS: readonly StimId[] = [
  'vitality',
  'reload_stim',
  'rapid_fire',
  'emergency_defib',
  'adrenaline_surge',
  'tactical_holster',
  'precision_optics',
  'blast_shield',
];

export interface FinalChoicePrerequisites {
  overloadedDefeated: boolean;
  ascendantDefeated: boolean;
  pylonStabilized: boolean;
  mainEasterEggCompletionReady: boolean;
}

export interface FinalChoiceRewardPackage {
  playerId: string;
  outcome: FinalChoiceOutcome;
  baseBonusPoints: number;
  fullPerkBonusPoints: number;
  totalBonusPoints: number;
  occupiedSlotsBefore: number;
  grantedStims: StimId[];
  grantMaxAmmo: boolean;
  xr9Preserved: boolean;
  badgeAwarded: string;
  loreUnlocked: boolean;
  alreadyRewarded: boolean;
}

export interface FinalChoiceCinematicBeat {
  id: string;
  title: string;
  subtitle: string;
  speaker: string;
  dialogue: string;
  meta: string;
  durationSec: number;
  visualMode: 'pylon_calm' | 'seal_bulkhead' | 'julian_emerge' | 'story_closure' | 'override_pulse' | 'safe_room_transfer';
  audioCue?: FinalChoiceAudioCue;
}

export interface FinalChoiceVoteState {
  mode: 'solo' | 'coop';
  active: boolean;
  timerSec: number;
  durationSec: number;
  hostPlayerId: string;
  activeVoters: string[];
  disconnectedVoters: string[];
  votes: Record<string, FinalChoiceOutcome>;
  tally: {
    complete_story: number;
    continue_survival: number;
    abstained: number;
  };
  soloPendingSelection: FinalChoiceOutcome | null;
  tieBreakerApplied: 'none' | 'host_selection' | 'host_abstain_default_survival';
}

export interface FinalChoiceSnapshot {
  revision: number;
  matchId: string;
  phase: FinalChoicePhase;
  prerequisitesMet: boolean;
  prerequisites: FinalChoicePrerequisites;
  sanctumCalm: boolean;
  subLevelZeroSealed: boolean;
  julianInSafeRoom: boolean;
  outcomeCommitted: boolean;
  selectedOutcome: FinalChoiceOutcome | null;
  vote: FinalChoiceVoteState;
  cinematic: {
    active: boolean;
    beatIndex: number;
    totalBeats: number;
    progress: number;
    currentBeat: FinalChoiceCinematicBeat | null;
  };
  rewardedPlayerIds: string[];
  lastLocalReward: FinalChoiceRewardPackage | null;
  completionRecord: GenesisCompletionRecord;
}

export interface FinalChoiceCallbacks {
  onPhaseChanged?: (next: FinalChoicePhase, prev: FinalChoicePhase) => void;
  onAudioCue?: (cue: FinalChoiceAudioCue) => void;
  onDialogueBeat?: (beat: GenesisDialogueBeat) => void;
  onOutcomeCommitted?: (outcome: FinalChoiceOutcome, matchId: string, round: number) => void;
  onCinematicBeatChanged?: (beat: FinalChoiceCinematicBeat | null, index: number, total: number) => void;
  onCinematicFinished?: (outcome: FinalChoiceOutcome) => void;
  onToast?: (msg: string) => void;
}

export const FINAL_CHOICE_JULIAN_PROMPT_BEAT: GenesisDialogueBeat = {
  id: 'fc_julian_post_defeat_choice',
  speaker: 'JULIAN',
  speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
  text: 'The Sanctum Pylon is stable and the alarms are down. Access the Sanctum Override Console on Thorne’s desk—we can seal Sub-Level Zero permanently to close this chapter, or trigger the emergency override to restore facility survival systems and keep fighting.',
  meta: 'THE FINAL CHOICE // INTERACT WITH SANCTUM OVERRIDE CONSOLE',
  durationSec: 7.0,
  julianMood: 'determined',
  audioCue: 'intercom',
};

export const STORY_CINEMATIC_BEATS: readonly FinalChoiceCinematicBeat[] = [
  {
    id: 'story_01_seal',
    title: 'SUB-LEVEL ZERO LOCKDOWN INITIATED',
    subtitle: 'CENTRAL CONTAINMENT PYLON // PERMANENT CONTAINMENT SEAL',
    speaker: 'SYSTEM // PROTOCOL: GENESIS',
    dialogue:
      'Containment bulkhead locks engaged across Sub-Level Zero. Compound X-09 and X-12 chambers isolated behind reinforced steel.',
    meta: 'SEALING SUB-LEVEL ZERO • STAGE 1 / 3',
    durationSec: 3.4,
    visualMode: 'seal_bulkhead',
    audioCue: 'story_seal',
  },
  {
    id: 'story_02_julian',
    title: 'JULIAN EMERGES FROM SUB-LEVEL ZERO',
    subtitle: 'SUBJECT 07 // ACCESS STAIRWELL 00 — ELEVATION 0.0M',
    speaker: 'JULIAN',
    dialogue:
      'The shaft doors are locked behind us. Vance’s vitals are stabilized in recovery stasis, and Thorne’s CHIMERA-0 logs are secured. After everything they buried down here, the truth makes it out.',
    meta: 'JULIAN EVACUATED • STAGE 2 / 3',
    durationSec: 4.2,
    visualMode: 'julian_emerge',
    audioCue: 'pylon_calm',
  },
  {
    id: 'story_03_closure',
    title: 'PROTOCOL: GENESIS — COMPLETE',
    subtitle: 'SUB-LEVEL ZERO SEALED • SITE 09 STORYLINE CONCLUDED',
    speaker: 'JULIAN',
    dialogue:
      'Sub-Level Zero is silent. Whatever else remains in the dark, Dr. Thorne’s work ends here. Thank you for pulling us out of the deep.',
    meta: 'PROTOCOL: GENESIS: COMPLETED • +5,000 BONUS PTS',
    durationSec: 3.8,
    visualMode: 'story_closure',
    audioCue: 'story_finale',
  },
];

export const SURVIVAL_CINEMATIC_BEATS: readonly FinalChoiceCinematicBeat[] = [
  {
    id: 'surv_01_override',
    title: 'EMERGENCY OVERRIDE ACTIVATED',
    subtitle: 'SUB-LEVEL ZERO SEALED • FACILITY SURVIVAL SYSTEMS RESTORED',
    speaker: 'JULIAN',
    dialogue:
      'Routing emergency override through the stabilized Pylon! Sub-Level Zero is locked down, and primary survival power is back online across the upper sectors.',
    meta: 'EMERGENCY OVERRIDE • STAGE 1 / 2',
    durationSec: 3.0,
    visualMode: 'override_pulse',
    audioCue: 'survival_override',
  },
  {
    id: 'surv_02_saferoom',
    title: 'JULIAN RELOCATED TO SAFE ROOM',
    subtitle: 'STARTING LAB SAFE ROOM // RESUMING SURVIVAL MATCH',
    speaker: 'JULIAN',
    dialogue:
      'I’ve secured the Sector 01 Safe Room with Vance’s telemetry feed. Your XR-9, perks, and combat bonuses are locked in—hold the line as long as you can.',
    meta: 'RESUMING CURRENT ROUND • +5,000 PTS + BIO-STIM BOOST',
    durationSec: 2.8,
    visualMode: 'safe_room_transfer',
    audioCue: 'survival_resume',
  },
];

/**
 * Pure deterministic reward calculator for Continue Survival (and Complete the Story).
 * Guarantees:
 * - Never grants perks beyond 4 slots.
 * - Never duplicates already-owned Bio-Stims.
 * - If all 4 perk slots are already occupied, awards Max Ammo + exact 2,500 additional points (7,500 total).
 * - Complete the Story awards exact 5,000 bonus points (never grants Continue Survival perk/Max Ammo package).
 */
export function computeFinalChoiceRewardPackage(params: {
  playerId: string;
  outcome: FinalChoiceOutcome;
  ownedStims: ReadonlySet<StimId>;
  gameMode: 'solo' | 'coop';
  alreadyRewarded: boolean;
  rng?: () => number;
}): FinalChoiceRewardPackage {
  const { playerId, outcome, ownedStims, alreadyRewarded } = params;
  const rng = params.rng ?? Math.random;
  const occupiedSlotsBefore = ownedStims.size;

  if (alreadyRewarded) {
    return {
      playerId,
      outcome,
      baseBonusPoints: 0,
      fullPerkBonusPoints: 0,
      totalBonusPoints: 0,
      occupiedSlotsBefore,
      grantedStims: [],
      grantMaxAmmo: false,
      xr9Preserved: true,
      badgeAwarded: 'PROTOCOL: GENESIS: COMPLETED',
      loreUnlocked: true,
      alreadyRewarded: true,
    };
  }

  if (outcome === 'complete_story') {
    return {
      playerId,
      outcome,
      baseBonusPoints: FINAL_CHOICE_BASE_BONUS_POINTS,
      fullPerkBonusPoints: 0,
      totalBonusPoints: FINAL_CHOICE_BASE_BONUS_POINTS,
      occupiedSlotsBefore,
      grantedStims: [],
      grantMaxAmmo: false,
      xr9Preserved: true,
      badgeAwarded: 'PROTOCOL: GENESIS: COMPLETED',
      loreUnlocked: true,
      alreadyRewarded: false,
    };
  }

  // CONTINUE SURVIVAL outcome
  const emptySlots = Math.max(0, FINAL_CHOICE_MAX_PERK_SLOTS - occupiedSlotsBefore);
  if (emptySlots === 0) {
    return {
      playerId,
      outcome,
      baseBonusPoints: FINAL_CHOICE_BASE_BONUS_POINTS,
      fullPerkBonusPoints: FINAL_CHOICE_FULL_PERK_EXTRA_POINTS,
      totalBonusPoints: FINAL_CHOICE_BASE_BONUS_POINTS + FINAL_CHOICE_FULL_PERK_EXTRA_POINTS,
      occupiedSlotsBefore,
      grantedStims: [],
      grantMaxAmmo: true,
      xr9Preserved: true,
      badgeAwarded: 'PROTOCOL: GENESIS: COMPLETED',
      loreUnlocked: true,
      alreadyRewarded: false,
    };
  }

  const eligiblePool = ALL_REWARD_STIM_IDS.filter((id) => !ownedStims.has(id));
  // Fisher-Yates shuffle on copy using provided rng
  const shuffled = [...eligiblePool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }
  const grantedStims = shuffled.slice(0, emptySlots);

  return {
    playerId,
    outcome,
    baseBonusPoints: FINAL_CHOICE_BASE_BONUS_POINTS,
    fullPerkBonusPoints: 0,
    totalBonusPoints: FINAL_CHOICE_BASE_BONUS_POINTS,
    occupiedSlotsBefore,
    grantedStims,
    grantMaxAmmo: false,
    xr9Preserved: true,
    badgeAwarded: 'PROTOCOL: GENESIS: COMPLETED',
    loreUnlocked: true,
    alreadyRewarded: false,
  };
}

/**
 * Resolves a co-op vote tally with deterministic tie-breaking:
 * 1. Majority (strictly higher count) wins.
 * 2. Tie (including 0-0) -> host's vote decides if host voted.
 * 3. If host abstained -> defaults to 'continue_survival'.
 */
export function resolveCoopVoteOutcome(
  activeVoters: readonly string[],
  votes: Readonly<Record<string, FinalChoiceOutcome>>,
  hostPlayerId: string
): {
  outcome: FinalChoiceOutcome;
  tally: { complete_story: number; continue_survival: number; abstained: number };
  tieBreakerApplied: 'none' | 'host_selection' | 'host_abstain_default_survival';
} {
  let completeStory = 0;
  let continueSurvival = 0;
  let abstained = 0;

  for (const pid of activeVoters) {
    const v = votes[pid];
    if (v === 'complete_story') completeStory += 1;
    else if (v === 'continue_survival') continueSurvival += 1;
    else abstained += 1;
  }

  const tally = {
    complete_story: completeStory,
    continue_survival: continueSurvival,
    abstained,
  };

  if (completeStory > continueSurvival) {
    return { outcome: 'complete_story', tally, tieBreakerApplied: 'none' };
  }
  if (continueSurvival > completeStory) {
    return { outcome: 'continue_survival', tally, tieBreakerApplied: 'none' };
  }

  // Tie (including 0-0)
  const hostVote = activeVoters.includes(hostPlayerId) ? votes[hostPlayerId] : undefined;
  if (hostVote === 'complete_story' || hostVote === 'continue_survival') {
    return { outcome: hostVote, tally, tieBreakerApplied: 'host_selection' };
  }

  return {
    outcome: 'continue_survival',
    tally,
    tieBreakerApplied: 'host_abstain_default_survival',
  };
}

function generateMatchId(): string {
  return `match_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export class FinalChoiceController {
  private matchId: string = generateMatchId();
  private revision = 0;
  private phase: FinalChoicePhase = 'locked';
  private prerequisites: FinalChoicePrerequisites = {
    overloadedDefeated: false,
    ascendantDefeated: false,
    pylonStabilized: false,
    mainEasterEggCompletionReady: false,
  };

  private sanctumCalm = false;
  private subLevelZeroSealed = false;
  private julianInSafeRoom = false;
  private outcomeCommitted = false;
  private selectedOutcome: FinalChoiceOutcome | null = null;
  private postDefeatPromptSent = false;

  // Voting state
  private voteMode: 'solo' | 'coop' = 'solo';
  private voteActive = false;
  private voteTimerSec = 0;
  private lastTickWholeSec = -1;
  private hostPlayerId = 'local';
  private activeVoters = new Set<string>(['local']);
  private disconnectedVoters = new Set<string>();
  private votes: Record<string, FinalChoiceOutcome> = {};
  private soloPendingSelection: FinalChoiceOutcome | null = null;
  private tieBreakerApplied: 'none' | 'host_selection' | 'host_abstain_default_survival' = 'none';

  // Cinematic state
  private cinematicBeats: readonly FinalChoiceCinematicBeat[] = [];
  private cinematicIndex = 0;
  private cinematicBeatElapsed = 0;
  private cinematicActive = false;

  // One-time reward ledger & persistent completion record
  private rewardedPlayerIds = new Set<string>();
  private lastLocalReward: FinalChoiceRewardPackage | null = null;
  private completionRecord: GenesisCompletionRecord = loadGenesisCompletionRecordSync();
  private currentRoundAtCommit = 1;

  private callbacks: FinalChoiceCallbacks;

  constructor(callbacks: FinalChoiceCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public setCompletionRecord(record: GenesisCompletionRecord): void {
    this.completionRecord = record;
    this.revision += 1;
  }

  public getCompletionRecord(): GenesisCompletionRecord {
    return this.completionRecord;
  }

  public getPhase(): FinalChoicePhase {
    return this.phase;
  }

  public isChoosing(): boolean {
    return this.phase === 'choosing';
  }

  public isCinematicActive(): boolean {
    return this.phase === 'cinematic' && this.cinematicActive;
  }

  public isOutcomeCommitted(): boolean {
    return this.outcomeCommitted;
  }

  public isSubLevelZeroSealed(): boolean {
    return this.subLevelZeroSealed;
  }

  public isJulianInSafeRoom(): boolean {
    return this.julianInSafeRoom;
  }

  public hasPrerequisitesMet(): boolean {
    return (
      this.prerequisites.overloadedDefeated &&
      this.prerequisites.ascendantDefeated &&
      this.prerequisites.pylonStabilized &&
      this.prerequisites.mainEasterEggCompletionReady
    );
  }

  /**
   * Synchronizes prerequisite flags from Vance, Ascendant, and Protocol: Genesis.
   * Transitions from 'locked' -> 'ready' once all 4 conditions are satisfied.
   */
  public syncPrerequisites(prereqs: FinalChoicePrerequisites): boolean {
    this.prerequisites = { ...prereqs };
    const met = this.hasPrerequisitesMet();
    if (met && this.phase === 'locked') {
      this.sanctumCalm = true;
      this.setPhase('ready');
      this.callbacks.onAudioCue?.('pylon_calm');
      if (!this.postDefeatPromptSent) {
        this.postDefeatPromptSent = true;
        this.callbacks.onDialogueBeat?.(FINAL_CHOICE_JULIAN_PROMPT_BEAT);
      }
      return true;
    }
    return met;
  }

  /**
   * Opens the Final Choice interface from the Observation Sanctum Override Console.
   * Prevents activation before prerequisites or duplicate activation after commitment.
   */
  public openChoiceTerminal(options?: {
    mode?: 'solo' | 'coop';
    playerIds?: string[];
    hostPlayerId?: string;
    currentRound?: number;
  }): { success: boolean; reason: string; message: string } {
    if (!this.hasPrerequisitesMet()) {
      return {
        success: false,
        reason: 'prerequisites_not_met',
        message: 'FINAL PROTOCOL LOCKED — COMPLETE PROTOCOL: GENESIS FIRST',
      };
    }
    if (this.outcomeCommitted || this.phase === 'cinematic' || this.phase === 'completed_story' || this.phase === 'resumed_survival') {
      return {
        success: false,
        reason: 'already_committed',
        message:
          this.selectedOutcome === 'complete_story'
            ? 'SUB-LEVEL ZERO ALREADY SEALED — STORY COMPLETE'
            : 'EMERGENCY OVERRIDE ALREADY ACTIVE — SURVIVAL RESUMED',
      };
    }
    if (this.phase === 'choosing') {
      return {
        success: false,
        reason: 'already_open',
        message: 'Final Choice terminal already active.',
      };
    }

    const mode = options?.mode ?? 'solo';
    const roster = options?.playerIds && options.playerIds.length > 0 ? options.playerIds : ['local'];
    this.voteMode = mode === 'coop' || roster.length > 1 ? 'coop' : 'solo';
    this.hostPlayerId = options?.hostPlayerId ?? roster[0] ?? 'local';
    this.currentRoundAtCommit = Math.max(1, options?.currentRound ?? 1);
    this.activeVoters = new Set(roster);
    this.disconnectedVoters.clear();
    this.votes = {};
    this.soloPendingSelection = null;
    this.tieBreakerApplied = 'none';
    this.voteActive = true;
    this.voteTimerSec = this.voteMode === 'coop' ? FINAL_CHOICE_COOP_VOTE_DURATION_SEC : 0;
    this.lastTickWholeSec = Math.ceil(this.voteTimerSec);

    this.setPhase('choosing');
    this.callbacks.onAudioCue?.('terminal_open');
    return {
      success: true,
      reason: 'opened',
      message:
        this.voteMode === 'coop'
          ? 'FINAL CHOICE VOTE INITIATED — 20 SECONDS REMAINING'
          : 'SANCTUM OVERRIDE TERMINAL READY — SELECT FINAL OUTCOME',
    };
  }

  /**
   * Cancels out of Solo choice terminal before confirmation (never cancels once committed or in co-op vote).
   */
  public cancelSoloChoice(): boolean {
    if (this.phase !== 'choosing' || this.voteMode !== 'solo' || this.outcomeCommitted) return false;
    this.voteActive = false;
    this.soloPendingSelection = null;
    this.setPhase('ready');
    return true;
  }

  /**
   * Solo Step 1: Select an ending (requires explicit confirmation before committing).
   */
  public selectSoloOption(outcome: FinalChoiceOutcome): boolean {
    if (this.phase !== 'choosing' || this.voteMode !== 'solo' || this.outcomeCommitted) return false;
    this.soloPendingSelection = outcome;
    this.callbacks.onAudioCue?.('vote_cast');
    this.revision += 1;
    return true;
  }

  /**
   * Solo Step 2: Confirm the pending selection and commit the final outcome.
   */
  public confirmSoloSelection(currentRound?: number): { success: boolean; outcome: FinalChoiceOutcome | null } {
    if (this.phase !== 'choosing' || this.voteMode !== 'solo' || this.outcomeCommitted) {
      return { success: false, outcome: this.selectedOutcome };
    }
    if (!this.soloPendingSelection) {
      return { success: false, outcome: null };
    }
    if (typeof currentRound === 'number') this.currentRoundAtCommit = Math.max(1, currentRound);
    const chosen = this.soloPendingSelection;
    this.commitOutcome(chosen, 'none');
    return { success: true, outcome: chosen };
  }

  /**
   * Co-op: Cast or change a player's vote before the 20-second timer expires.
   * Prevents duplicate votes by overwriting the player's single slot in `this.votes`.
   */
  public castCoopVote(
    playerId: string,
    outcome: FinalChoiceOutcome
  ): { success: boolean; changed: boolean; reason: string } {
    if (this.phase !== 'choosing' || this.voteMode !== 'coop' || !this.voteActive || this.outcomeCommitted) {
      return { success: false, changed: false, reason: 'vote_not_active' };
    }
    if (!this.activeVoters.has(playerId)) {
      return { success: false, changed: false, reason: 'not_in_voter_pool' };
    }
    const prev = this.votes[playerId];
    if (prev === outcome) {
      return { success: true, changed: false, reason: 'duplicate_same_vote' };
    }
    this.votes[playerId] = outcome;
    this.callbacks.onAudioCue?.('vote_cast');
    this.revision += 1;
    return { success: true, changed: prev !== undefined, reason: prev ? 'vote_changed' : 'vote_recorded' };
  }

  /**
   * Removes a disconnecting player from the active voter pool.
   * If they already earned completion (outcome committed), their persistent completion record is NOT revoked.
   */
  public handlePlayerDisconnect(playerId: string): void {
    if (this.activeVoters.has(playerId)) {
      this.activeVoters.delete(playerId);
      this.disconnectedVoters.add(playerId);
      delete this.votes[playerId];
      this.revision += 1;
    }
  }

  /**
   * Handles a player reconnecting during voting or after outcome commitment.
   * During voting: rejoins active voter pool (abstained until they vote).
   * After commitment: receives the committed outcome without duplicating rewards.
   */
  public handlePlayerReconnect(playerId: string): {
    rejoinedVoterPool: boolean;
    committedOutcome: FinalChoiceOutcome | null;
    alreadyRewarded: boolean;
  } {
    this.disconnectedVoters.delete(playerId);
    if (this.phase === 'choosing' && this.voteActive && !this.outcomeCommitted) {
      this.activeVoters.add(playerId);
      this.revision += 1;
      return {
        rejoinedVoterPool: true,
        committedOutcome: null,
        alreadyRewarded: this.rewardedPlayerIds.has(playerId),
      };
    }
    return {
      rejoinedVoterPool: false,
      committedOutcome: this.selectedOutcome,
      alreadyRewarded: this.rewardedPlayerIds.has(playerId),
    };
  }

  /**
   * Advances co-op vote timer and/or active cinematic sequence.
   */
  public update(dt: number, currentRound?: number): void {
    const step = Math.min(0.1, Math.max(0, dt));
    if (typeof currentRound === 'number') this.currentRoundAtCommit = Math.max(1, currentRound);

    if (this.phase === 'choosing' && this.voteMode === 'coop' && this.voteActive && !this.outcomeCommitted) {
      this.voteTimerSec = Math.max(0, this.voteTimerSec - step);
      const whole = Math.ceil(this.voteTimerSec);
      if (whole <= 5 && whole > 0 && whole !== this.lastTickWholeSec) {
        this.lastTickWholeSec = whole;
        this.callbacks.onAudioCue?.('vote_tick');
      }
      this.revision += 1;
      if (this.voteTimerSec <= 0) {
        this.finalizeCoopVoteNow();
      }
      return;
    }

    if (this.phase === 'cinematic' && this.cinematicActive) {
      const beat = this.cinematicBeats[this.cinematicIndex];
      if (!beat) {
        this.finishCinematic();
        return;
      }
      this.cinematicBeatElapsed += step;
      if (this.cinematicBeatElapsed >= beat.durationSec) {
        this.cinematicIndex += 1;
        this.cinematicBeatElapsed = 0;
        const nextBeat = this.cinematicBeats[this.cinematicIndex] ?? null;
        if (nextBeat) {
          this.callbacks.onCinematicBeatChanged?.(nextBeat, this.cinematicIndex, this.cinematicBeats.length);
          if (nextBeat.audioCue) this.callbacks.onAudioCue?.(nextBeat.audioCue);
        } else {
          this.finishCinematic();
        }
      }
      this.revision += 1;
    }
  }

  /**
   * Immediately finalizes an active co-op vote (used on timer expiry or deterministic QA).
   */
  public finalizeCoopVoteNow(): FinalChoiceOutcome | null {
    if (this.phase !== 'choosing' || this.voteMode !== 'coop' || this.outcomeCommitted) {
      return this.selectedOutcome;
    }
    const res = resolveCoopVoteOutcome(Array.from(this.activeVoters), this.votes, this.hostPlayerId);
    this.commitOutcome(res.outcome, res.tieBreakerApplied);
    return res.outcome;
  }

  /**
   * Skips/completes the active ending cinematic cleanly (for dev/automated QA or fast-forward).
   */
  public finishCinematicNow(): void {
    if (this.phase === 'cinematic' && this.cinematicActive) {
      this.finishCinematic();
    }
  }

  /**
   * Claims a player's one-time reward package for the committed outcome.
   * Guaranteed idempotent: calling multiple times (reconnect, reload, re-interaction) returns alreadyRewarded=true with 0 points/perks.
   */
  public claimRewardForPlayer(params: {
    playerId: string;
    ownedStims: ReadonlySet<StimId>;
    gameMode: 'solo' | 'coop';
    rng?: () => number;
  }): FinalChoiceRewardPackage | null {
    if (!this.outcomeCommitted || !this.selectedOutcome) return null;

    const alreadyInMatch = this.rewardedPlayerIds.has(params.playerId);
    const alreadyInPersist =
      params.playerId === 'local' && this.completionRecord.rewardedMatchIds.includes(this.matchId);
    const alreadyRewarded = alreadyInMatch || alreadyInPersist;

    const pkg = computeFinalChoiceRewardPackage({
      playerId: params.playerId,
      outcome: this.selectedOutcome,
      ownedStims: params.ownedStims,
      gameMode: params.gameMode,
      alreadyRewarded,
      rng: params.rng,
    });

    if (!alreadyRewarded) {
      this.rewardedPlayerIds.add(params.playerId);
      if (params.playerId === 'local') {
        this.lastLocalReward = pkg;
        if (!this.completionRecord.rewardedMatchIds.includes(this.matchId)) {
          this.completionRecord = {
            ...this.completionRecord,
            rewardedMatchIds: [...this.completionRecord.rewardedMatchIds, this.matchId].slice(-32),
          };
          saveGenesisCompletionRecord(this.completionRecord);
        }
      }
      this.revision += 1;
    }

    return pkg;
  }

  private commitOutcome(
    outcome: FinalChoiceOutcome,
    tieBreaker: 'none' | 'host_selection' | 'host_abstain_default_survival'
  ): void {
    if (this.outcomeCommitted) return;
    this.outcomeCommitted = true;
    this.voteActive = false;
    this.selectedOutcome = outcome;
    this.tieBreakerApplied = tieBreaker;
    this.subLevelZeroSealed = true;
    this.julianInSafeRoom = outcome === 'continue_survival';

    // Persist Main Easter Egg completion IMMEDIATELY (independent of chosen ending & safe against disconnects during cinematic)
    const now = Date.now();
    const prev = this.completionRecord;
    const alreadyRecordedMatch = prev.matchRecords.some((m) => m.matchId === this.matchId);
    const nextRecord: GenesisCompletionRecord = {
      ...prev,
      completed: true,
      loreUnlocked: true,
      completionsCount: alreadyRecordedMatch ? prev.completionsCount : prev.completionsCount + 1,
      firstCompletedAt: prev.firstCompletedAt ?? now,
      lastOutcome: outcome,
      lastMatchId: this.matchId,
      matchRecords: alreadyRecordedMatch
        ? prev.matchRecords
        : [
            ...prev.matchRecords,
            {
              matchId: this.matchId,
              outcome,
              round: this.currentRoundAtCommit,
              playerCount: Math.max(1, this.activeVoters.size),
              completedAt: now,
            },
          ].slice(-20),
    };
    this.completionRecord = nextRecord;
    saveGenesisCompletionRecord(nextRecord);

    this.callbacks.onOutcomeCommitted?.(outcome, this.matchId, this.currentRoundAtCommit);

    // Begin original cinematic sequence
    this.cinematicBeats = outcome === 'complete_story' ? STORY_CINEMATIC_BEATS : SURVIVAL_CINEMATIC_BEATS;
    this.cinematicIndex = 0;
    this.cinematicBeatElapsed = 0;
    this.cinematicActive = true;
    this.setPhase('cinematic');

    const firstBeat = this.cinematicBeats[0] ?? null;
    this.callbacks.onCinematicBeatChanged?.(firstBeat, 0, this.cinematicBeats.length);
    if (firstBeat?.audioCue) {
      this.callbacks.onAudioCue?.(firstBeat.audioCue);
    }
  }

  private finishCinematic(): void {
    if (!this.cinematicActive) return;
    this.cinematicActive = false;
    this.callbacks.onCinematicBeatChanged?.(null, this.cinematicBeats.length, this.cinematicBeats.length);
    const outcome = this.selectedOutcome ?? 'continue_survival';
    this.setPhase(outcome === 'complete_story' ? 'completed_story' : 'resumed_survival');
    this.callbacks.onCinematicFinished?.(outcome);
  }

  private setPhase(next: FinalChoicePhase): void {
    if (this.phase === next) return;
    const prev = this.phase;
    this.phase = next;
    this.revision += 1;
    this.callbacks.onPhaseChanged?.(next, prev);
  }

  /**
   * Resets match-scoped Final Choice state for a fresh deployment.
   * NEVER erases persistent Main Easter Egg completion records or badges.
   */
  public resetForNewMatch(): void {
    this.matchId = generateMatchId();
    this.phase = 'locked';
    this.prerequisites = {
      overloadedDefeated: false,
      ascendantDefeated: false,
      pylonStabilized: false,
      mainEasterEggCompletionReady: false,
    };
    this.sanctumCalm = false;
    this.subLevelZeroSealed = false;
    this.julianInSafeRoom = false;
    this.outcomeCommitted = false;
    this.selectedOutcome = null;
    this.postDefeatPromptSent = false;
    this.voteMode = 'solo';
    this.voteActive = false;
    this.voteTimerSec = 0;
    this.lastTickWholeSec = -1;
    this.hostPlayerId = 'local';
    this.activeVoters = new Set(['local']);
    this.disconnectedVoters.clear();
    this.votes = {};
    this.soloPendingSelection = null;
    this.tieBreakerApplied = 'none';
    this.cinematicBeats = [];
    this.cinematicIndex = 0;
    this.cinematicBeatElapsed = 0;
    this.cinematicActive = false;
    this.rewardedPlayerIds.clear();
    this.lastLocalReward = null;
    this.revision += 1;
  }

  public getSnapshot(): FinalChoiceSnapshot {
    const activeList = Array.from(this.activeVoters);
    const tallyRes = resolveCoopVoteOutcome(activeList, this.votes, this.hostPlayerId);
    const curBeat = this.cinematicActive ? (this.cinematicBeats[this.cinematicIndex] ?? null) : null;
    const totalDur = this.cinematicBeats.reduce((acc, b) => acc + b.durationSec, 0);
    const elapsedBefore = this.cinematicBeats
      .slice(0, this.cinematicIndex)
      .reduce((acc, b) => acc + b.durationSec, 0);
    const progress =
      this.cinematicActive && totalDur > 0
        ? Math.min(1, (elapsedBefore + this.cinematicBeatElapsed) / totalDur)
        : this.outcomeCommitted
          ? 1
          : 0;

    return {
      revision: this.revision,
      matchId: this.matchId,
      phase: this.phase,
      prerequisitesMet: this.hasPrerequisitesMet(),
      prerequisites: { ...this.prerequisites },
      sanctumCalm: this.sanctumCalm,
      subLevelZeroSealed: this.subLevelZeroSealed,
      julianInSafeRoom: this.julianInSafeRoom,
      outcomeCommitted: this.outcomeCommitted,
      selectedOutcome: this.selectedOutcome,
      vote: {
        mode: this.voteMode,
        active: this.voteActive,
        timerSec: Number(this.voteTimerSec.toFixed(2)),
        durationSec: this.voteMode === 'coop' ? FINAL_CHOICE_COOP_VOTE_DURATION_SEC : 0,
        hostPlayerId: this.hostPlayerId,
        activeVoters: activeList,
        disconnectedVoters: Array.from(this.disconnectedVoters),
        votes: { ...this.votes },
        tally: tallyRes.tally,
        soloPendingSelection: this.soloPendingSelection,
        tieBreakerApplied: this.tieBreakerApplied,
      },
      cinematic: {
        active: this.cinematicActive,
        beatIndex: this.cinematicIndex,
        totalBeats: this.cinematicBeats.length,
        progress: Number(progress.toFixed(3)),
        currentBeat: curBeat,
      },
      rewardedPlayerIds: Array.from(this.rewardedPlayerIds),
      lastLocalReward: this.lastLocalReward,
      completionRecord: this.completionRecord,
    };
  }
}

// ============================================================================
// DETERMINISTIC AUTOMATED VERIFICATION SUITE (SOLO & CO-OP SIMULATION)
// ============================================================================

export interface FinalChoiceValidationReport {
  passed: boolean;
  checks: Record<string, boolean>;
  perkSlotResults: Record<
    number,
    {
      occupiedBefore: number;
      grantedCount: number;
      totalAfter: number;
      maxAmmo: boolean;
      bonusPoints: number;
      noDuplicates: boolean;
    }
  >;
  coopVotingResults: {
    majorityStory: FinalChoiceOutcome | null;
    majoritySurvival: FinalChoiceOutcome | null;
    tieHostStory: FinalChoiceOutcome | null;
    tieHostSurvival: FinalChoiceOutcome | null;
    tieHostAbstainDefault: FinalChoiceOutcome | null;
    allAbstainDefault: FinalChoiceOutcome | null;
    disconnectRemovedVoter: boolean;
    voteChangeBeforeExpiry: boolean;
    duplicateVotePrevented: boolean;
    reconnectNoDuplicateReward: boolean;
  };
  notes: string[];
}

export function runFinalChoiceValidation(): FinalChoiceValidationReport {
  const checks: Record<string, boolean> = {};
  const notes: string[] = [];

  const allPrereqs: FinalChoicePrerequisites = {
    overloadedDefeated: true,
    ascendantDefeated: true,
    pylonStabilized: true,
    mainEasterEggCompletionReady: true,
  };

  // 1. Prerequisite gating
  const gateCtrl = new FinalChoiceController();
  const lockedAttempt = gateCtrl.openChoiceTerminal({ mode: 'solo', currentRound: 12 });
  gateCtrl.syncPrerequisites({ ...allPrereqs, pylonStabilized: false });
  const partialAttempt = gateCtrl.openChoiceTerminal({ mode: 'solo', currentRound: 12 });
  gateCtrl.syncPrerequisites(allPrereqs);
  const readyAttempt = gateCtrl.openChoiceTerminal({ mode: 'solo', currentRound: 12 });
  checks.prerequisiteGatingStrict = !lockedAttempt.success && !partialAttempt.success && readyAttempt.success;

  // 2. Solo Complete the Story + Confirmation + Anti-Duplicate
  const soloStory = new FinalChoiceController();
  soloStory.syncPrerequisites(allPrereqs);
  soloStory.openChoiceTerminal({ mode: 'solo', currentRound: 14 });
  const unconfirmed = soloStory.confirmSoloSelection(14);
  soloStory.selectSoloOption('complete_story');
  const confirmedStory = soloStory.confirmSoloSelection(14);
  const dupOpenStory = soloStory.openChoiceTerminal({ mode: 'solo', currentRound: 14 });
  const storyPkg1 = soloStory.claimRewardForPlayer({
    playerId: 'p_solo_story',
    ownedStims: new Set(['vitality']),
    gameMode: 'solo',
  });
  const storyPkg2 = soloStory.claimRewardForPlayer({
    playerId: 'p_solo_story',
    ownedStims: new Set(['vitality']),
    gameMode: 'solo',
  });
  soloStory.finishCinematicNow();
  checks.soloCompleteStoryAndConfirm =
    !unconfirmed.success &&
    confirmedStory.success &&
    confirmedStory.outcome === 'complete_story' &&
    !dupOpenStory.success &&
    soloStory.getPhase() === 'completed_story' &&
    storyPkg1?.totalBonusPoints === 5000 &&
    storyPkg1?.grantedStims.length === 0 &&
    storyPkg1?.grantMaxAmmo === false &&
    storyPkg2?.alreadyRewarded === true &&
    storyPkg2?.totalBonusPoints === 0;

  // 3. Solo Continue Survival + Safe Room + Mutual Exclusion
  const soloSurv = new FinalChoiceController();
  soloSurv.syncPrerequisites(allPrereqs);
  soloSurv.openChoiceTerminal({ mode: 'solo', currentRound: 15 });
  soloSurv.selectSoloOption('complete_story');
  // Switch before confirm (accidental selection protection)
  soloSurv.selectSoloOption('continue_survival');
  const confirmedSurv = soloSurv.confirmSoloSelection(15);
  soloSurv.finishCinematicNow();
  checks.soloContinueSurvivalAndSwitch =
    confirmedSurv.success &&
    confirmedSurv.outcome === 'continue_survival' &&
    soloSurv.getPhase() === 'resumed_survival' &&
    soloSurv.isJulianInSafeRoom() &&
    soloSurv.isSubLevelZeroSealed();

  // 4. Perk slot reward verification (0, 1, 2, 3, 4 occupied slots)
  const perkSlotResults = {} as FinalChoiceValidationReport['perkSlotResults'];
  const baseStimOrder: StimId[] = ['vitality', 'reload_stim', 'rapid_fire', 'adrenaline_surge'];
  let seeded = 42;
  const detRng = () => {
    seeded = (seeded * 1664525 + 1013904223) % 4294967296;
    return seeded / 4294967296;
  };
  let allPerkCasesValid = true;
  for (let occupied = 0; occupied <= 4; occupied++) {
    const owned = new Set<StimId>(baseStimOrder.slice(0, occupied));
    const pkg = computeFinalChoiceRewardPackage({
      playerId: `p_perk_${occupied}`,
      outcome: 'continue_survival',
      ownedStims: owned,
      gameMode: 'solo',
      alreadyRewarded: false,
      rng: detRng,
    });
    const combined = new Set<StimId>([...owned, ...pkg.grantedStims]);
    const noDuplicates =
      pkg.grantedStims.every((s) => !owned.has(s)) &&
      combined.size === owned.size + pkg.grantedStims.length;

    perkSlotResults[occupied] = {
      occupiedBefore: occupied,
      grantedCount: pkg.grantedStims.length,
      totalAfter: combined.size,
      maxAmmo: pkg.grantMaxAmmo,
      bonusPoints: pkg.totalBonusPoints,
      noDuplicates,
    };

    if (occupied < 4) {
      if (
        pkg.grantedStims.length !== 4 - occupied ||
        combined.size !== 4 ||
        pkg.grantMaxAmmo !== false ||
        pkg.totalBonusPoints !== 5000 ||
        !noDuplicates
      ) {
        allPerkCasesValid = false;
      }
    } else {
      if (
        pkg.grantedStims.length !== 0 ||
        combined.size !== 4 ||
        pkg.grantMaxAmmo !== true ||
        pkg.fullPerkBonusPoints !== 2500 ||
        pkg.totalBonusPoints !== 7500
      ) {
        allPerkCasesValid = false;
      }
    }
  }
  checks.perkSlots0Through4Exact = allPerkCasesValid;

  // 5. Co-op Voting: Majority Story, Majority Survival, Tie Host Story, Tie Host Survival, Tie Host Abstain, All Abstain, Vote Change, Duplicate Prevention, Disconnect & Reconnect
  // 5a. Majority Story (3-1) + vote change + duplicate prevention
  const coopMajStory = new FinalChoiceController();
  coopMajStory.syncPrerequisites(allPrereqs);
  coopMajStory.openChoiceTerminal({
    mode: 'coop',
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    hostPlayerId: 'p1',
    currentRound: 16,
  });
  coopMajStory.castCoopVote('p1', 'continue_survival');
  const changeRes = coopMajStory.castCoopVote('p1', 'complete_story');
  const dupRes = coopMajStory.castCoopVote('p1', 'complete_story');
  coopMajStory.castCoopVote('p2', 'complete_story');
  coopMajStory.castCoopVote('p3', 'complete_story');
  coopMajStory.castCoopVote('p4', 'continue_survival');
  const snapBeforeExpire = coopMajStory.getSnapshot();
  const majorityStory = coopMajStory.finalizeCoopVoteNow();
  const voteChangeBeforeExpiry = changeRes.success && changeRes.changed;
  const duplicateVotePrevented = dupRes.success && !dupRes.changed && snapBeforeExpire.vote.tally.complete_story === 3;

  // 5b. Majority Survival (2-1, 1 abstain)
  const coopMajSurv = new FinalChoiceController();
  coopMajSurv.syncPrerequisites(allPrereqs);
  coopMajSurv.openChoiceTerminal({
    mode: 'coop',
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    hostPlayerId: 'p1',
    currentRound: 16,
  });
  coopMajSurv.castCoopVote('p1', 'complete_story');
  coopMajSurv.castCoopVote('p2', 'continue_survival');
  coopMajSurv.castCoopVote('p3', 'continue_survival');
  // p4 abstains
  const majoritySurvival = coopMajSurv.finalizeCoopVoteNow();

  // 5c. Tie 2-2 -> Host voted complete_story
  const coopTieStory = new FinalChoiceController();
  coopTieStory.syncPrerequisites(allPrereqs);
  coopTieStory.openChoiceTerminal({
    mode: 'coop',
    playerIds: ['p1', 'p2', 'p3', 'p4'],
    hostPlayerId: 'p1',
    currentRound: 16,
  });
  coopTieStory.castCoopVote('p1', 'complete_story');
  coopTieStory.castCoopVote('p2', 'complete_story');
  coopTieStory.castCoopVote('p3', 'continue_survival');
  coopTieStory.castCoopVote('p4', 'continue_survival');
  const tieHostStory = coopTieStory.finalizeCoopVoteNow();

  // 5d. Tie 1-1 -> Host voted continue_survival
  const coopTieSurv = new FinalChoiceController();
  coopTieSurv.syncPrerequisites(allPrereqs);
  coopTieSurv.openChoiceTerminal({
    mode: 'coop',
    playerIds: ['p1', 'p2'],
    hostPlayerId: 'p1',
    currentRound: 16,
  });
  coopTieSurv.castCoopVote('p1', 'continue_survival');
  coopTieSurv.castCoopVote('p2', 'complete_story');
  const tieHostSurvival = coopTieSurv.finalizeCoopVoteNow();

  // 5e. Tie 1-1 with Host abstaining -> defaults to continue_survival
  const coopTieHostAbstain = new FinalChoiceController();
  coopTieHostAbstain.syncPrerequisites(allPrereqs);
  coopTieHostAbstain.openChoiceTerminal({
    mode: 'coop',
    playerIds: ['p1', 'p2', 'p3'],
    hostPlayerId: 'p1',
    currentRound: 16,
  });
  // p1 (host) abstains
  coopTieHostAbstain.castCoopVote('p2', 'complete_story');
  coopTieHostAbstain.castCoopVote('p3', 'continue_survival');
  const tieHostAbstainDefault = coopTieHostAbstain.finalizeCoopVoteNow();

  // 5f. All players non-responding (0-0) -> defaults to continue_survival
  const coopAllAbstain = new FinalChoiceController();
  coopAllAbstain.syncPrerequisites(allPrereqs);
  coopAllAbstain.openChoiceTerminal({
    mode: 'coop',
    playerIds: ['p1', 'p2', 'p3'],
    hostPlayerId: 'p1',
    currentRound: 16,
  });
  // Advance 20 seconds deterministically
  for (let i = 0; i < 205; i++) coopAllAbstain.update(0.1, 16);
  const allAbstainDefault = coopAllAbstain.getSnapshot().selectedOutcome;

  // 5g. Disconnect during voting & reconnect during/after reward distribution
  const coopDisc = new FinalChoiceController();
  coopDisc.syncPrerequisites(allPrereqs);
  coopDisc.openChoiceTerminal({
    mode: 'coop',
    playerIds: ['p1', 'p2', 'p3'],
    hostPlayerId: 'p1',
    currentRound: 16,
  });
  coopDisc.castCoopVote('p1', 'complete_story');
  coopDisc.castCoopVote('p2', 'continue_survival');
  coopDisc.castCoopVote('p3', 'continue_survival');
  // p3 disconnects before timer expires -> pool shrinks to [p1, p2] (1-1 tie -> host p1 wins complete_story!)
  coopDisc.handlePlayerDisconnect('p3');
  const discSnap = coopDisc.getSnapshot();
  const disconnectRemovedVoter =
    !discSnap.vote.activeVoters.includes('p3') && discSnap.vote.tally.continue_survival === 1;
  const discOutcome = coopDisc.finalizeCoopVoteNow();
  const p2Rew1 = coopDisc.claimRewardForPlayer({
    playerId: 'p2',
    ownedStims: new Set(),
    gameMode: 'coop',
  });
  coopDisc.handlePlayerDisconnect('p2');
  const reconRes = coopDisc.handlePlayerReconnect('p2');
  const p2Rew2 = coopDisc.claimRewardForPlayer({
    playerId: 'p2',
    ownedStims: new Set(),
    gameMode: 'coop',
  });
  const reconnectNoDuplicateReward =
    discOutcome === 'complete_story' &&
    p2Rew1?.totalBonusPoints === 5000 &&
    reconRes.alreadyRewarded === true &&
    p2Rew2?.alreadyRewarded === true &&
    p2Rew2?.totalBonusPoints === 0 &&
    coopDisc.getCompletionRecord().completed === true;

  checks.coopMajorityAndTieBreaking =
    majorityStory === 'complete_story' &&
    majoritySurvival === 'continue_survival' &&
    tieHostStory === 'complete_story' &&
    tieHostSurvival === 'continue_survival' &&
    tieHostAbstainDefault === 'continue_survival' &&
    allAbstainDefault === 'continue_survival';
  checks.coopVoteSafetyAndDisconnect =
    voteChangeBeforeExpiry &&
    duplicateVotePrevented &&
    disconnectRemovedVoter &&
    reconnectNoDuplicateReward;

  // 6. Persistent completion record survives new match reset
  const persCtrl = new FinalChoiceController();
  persCtrl.syncPrerequisites(allPrereqs);
  persCtrl.openChoiceTerminal({ mode: 'solo', currentRound: 18 });
  persCtrl.selectSoloOption('continue_survival');
  persCtrl.confirmSoloSelection(18);
  persCtrl.resetForNewMatch();
  const persistedAfterReset = persCtrl.getCompletionRecord();
  checks.persistentCompletionPreserved =
    persistedAfterReset.completed &&
    persistedAfterReset.loreUnlocked &&
    persistedAfterReset.badgeLabel === 'PROTOCOL: GENESIS: COMPLETED' &&
    persistedAfterReset.lastOutcome === 'continue_survival';

  const passed = Object.values(checks).every(Boolean);
  notes.push('Deterministic Phase 6.7.9 Final Choice, Reward, and Co-op Voting simulation complete.');
  notes.push('Note: Multi-player voting, disconnects, and reconnects are verified via deterministic simulation (not live networked multiplayer).');

  return {
    passed,
    checks,
    perkSlotResults,
    coopVotingResults: {
      majorityStory,
      majoritySurvival,
      tieHostStory,
      tieHostSurvival,
      tieHostAbstainDefault,
      allAbstainDefault,
      disconnectRemovedVoter,
      voteChangeBeforeExpiry,
      duplicateVotePrevented,
      reconnectNoDuplicateReward,
    },
    notes,
  };
}
