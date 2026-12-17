import * as THREE from 'three';
import { GraphicsPresetId } from './types';
import type { GenesisSpeaker } from './protocolGenesis';
import type { JulianDialogueMood } from './julianCharacter';
import type { VanceDialogueMood } from './vanceCharacter';
import type { ThorneDialogueMood } from './thorneCharacter';
import type { AscendantPose } from './thorneAscendant';

/**
 * PROJECT AFTERMATH — PHASE 6.7.13
 * ORIGINAL IN-ENGINE CINEMATIC & CUTSCENE DIRECTOR
 *
 * Reusable, deterministic, multiplayer-safe cutscene system for:
 * - PROJECT ECHO (Easy Easter Egg)
 * - PROJECT ECHO: BLACKBOX (Medium Easter Egg)
 * - PROTOCOL: GENESIS (Main Easter Egg — Vance Aftermath, Thorne Intervention,
 *   Observation Sanctum Opening, Compound X-12 Transformation, 25% Emergency Purge,
 *   and both Ending Cinematics: COMPLETE THE STORY & CONTINUE SURVIVAL)
 *
 * STRICT GUARANTEES:
 * - Uses actual in-engine 3D environments & existing approved character models.
 * - Zero extra PointLights (modulates fog/ambient/emissive only — safe on Ultra..Potato).
 * - Saves and restores exact player camera, FOV, pointer-lock, and HUD state.
 * - Solo instant skip + Co-op majority-vote skip with 4.0s timeout.
 * - Disconnect & late-join safe: skipping never skips required quest progression.
 */

export type CinematicSequenceId =
  | 'echo_intro'
  | 'echo_complete'
  | 'blackbox_intro'
  | 'blackbox_upload_reveal'
  | 'blackbox_complete'
  | 'genesis_vance_cell_breach_transform'
  | 'genesis_vance_aftermath_to_sanctum'
  | 'genesis_thorne_x12_transform'
  | 'genesis_ascendant_purge_reveal'
  | 'genesis_ending_complete_story'
  | 'genesis_ending_continue_survival';

export type CinematicAudioCue =
  | 'echo_mystery_swell'
  | 'echo_archive_chord'
  | 'blackbox_carrier_pulse'
  | 'blackbox_uplink_reveal'
  | 'vance_cell_alarm'
  | 'vance_cell_breach'
  | 'vance_glass_shatter'
  | 'vance_x09_extract'
  | 'vance_overload_emerge'
  | 'vance_aftermath_settle'
  | 'thorne_intercom_override'
  | 'sanctum_lockdown_release'
  | 'sanctum_door_hydraulic'
  | 'x12_infusion_charge'
  | 'x12_spatial_refraction'
  | 'x12_ascension_climax'
  | 'purge_tether_alarm'
  | 'ending_seal_bulkhead'
  | 'ending_story_finale'
  | 'ending_survival_override';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface JianCinematicDirective {
  visible: boolean;
  posFrom: Vec3Tuple;
  posTo?: Vec3Tuple;
  yaw: number;
  stance?: 'standing' | 'crouching';
  mode?: 'idle' | 'walking' | 'alert' | 'interacting';
}

export interface VanceCinematicDirective {
  phase: 'confined' | 'failing' | 'extracting' | 'emerging';
  posFrom: Vec3Tuple;
  posTo?: Vec3Tuple;
  yaw: number;
  energyFrom: number;
  energyTo: number;
}

export interface CinematicShot {
  id: string;
  startSec: number;
  endSec: number;
  posFrom: Vec3Tuple;
  posTo: Vec3Tuple;
  lookFrom: Vec3Tuple;
  lookTo: Vec3Tuple;
  fovFrom?: number;
  fovTo?: number;
  swayAmp?: number;
  lightingTintHex?: number;
  lightingBlend?: number;
  fogTintHex?: number;
  fogBlend?: number;
  containmentMode?: 'nominal' | 'overload' | 'instability' | 'restored';
  sanctumPylonMode?: 'nominal' | 'ascendant_charge' | 'tethered' | 'stabilized';
  sanctumDoorFrom?: number; // 0 = sealed, 1 = open
  sanctumDoorTo?: number;
  thorneTransformReveal?: boolean; // Smooth staged normal Thorne -> Ascendant transition
  ascendantPose?: AscendantPose;
  thorneMood?: ThorneDialogueMood;
  julianMood?: JulianDialogueMood;
  vanceMood?: VanceDialogueMood;
  /** Phase 6.7.15: Approved Jian Loca full-body operator appearance & blocking in shot (used only when narratively earned) */
  jian?: JianCinematicDirective;
  /** Phase 6.7.15: Continuous Vance Cell A breach & X-09 extraction staging */
  vanceBreach?: VanceCinematicDirective;
  /** Phase 6.7.17: Subtle brief dissolve veil on cross-room location cuts to prevent abrupt visual snaps */
  cutFade?: boolean;
  bannerText?: string;
}

export interface CinematicDialogueLine {
  id: string;
  startSec: number;
  endSec: number;
  speaker: GenesisSpeaker;
  speakerLabel: string;
  text: string;
  meta: string;
  julianMood?: JulianDialogueMood;
  vanceMood?: VanceDialogueMood;
  thorneMood?: ThorneDialogueMood;
}

export interface CinematicCueTrigger {
  id: string;
  atSec: number;
  cue: CinematicAudioCue;
}

export interface CinematicSequenceDef {
  id: CinematicSequenceId;
  questTag: string;
  title: string;
  durationSec: number;
  skippable: boolean;
  letterbox: boolean;
  /** Optional post-cinematic camera/player handoff (otherwise exact pre-cinematic state is restored). */
  restoreExactCamera: boolean;
  shots: readonly CinematicShot[];
  dialogue: readonly CinematicDialogueLine[];
  cues: readonly CinematicCueTrigger[];
}

export interface SavedPlayerControlState {
  cameraPos: { x: number; y: number; z: number };
  cameraQuat: { x: number; y: number; z: number; w: number };
  cameraFov: number;
  wasPointerLocked: boolean;
  viewmodelVisible: boolean;
  hudVisible: boolean;
}

export interface CinematicSkipVoteState {
  mode: 'solo' | 'coop';
  activePlayers: string[];
  votes: string[];
  requiredVotes: number;
  voteActive: boolean;
  timeoutRemainingSec: number;
  canSkipNow: boolean;
}

export interface CinematicEnvironmentFrame {
  active: boolean;
  lightingTintHex: number | null;
  lightingBlend: number;
  fogTintHex: number | null;
  fogBlend: number;
  containmentMode: 'nominal' | 'overload' | 'instability' | 'restored' | null;
  sanctumPylonMode: 'nominal' | 'ascendant_charge' | 'tethered' | 'stabilized' | null;
  sanctumDoorProgress: number | null;
  thorneTransformReveal: boolean;
  thorneTransformProgress: number;
  ascendantPose: AscendantPose | null;
  thorneMood: ThorneDialogueMood | null;
  julianMood: JulianDialogueMood | null;
  vanceMood: VanceDialogueMood | null;
  jianFrame: {
    visible: boolean;
    x: number;
    y: number;
    z: number;
    yaw: number;
    stance: 'standing' | 'crouching';
    mode: 'idle' | 'walking' | 'alert' | 'interacting';
    speed: number;
  } | null;
  vanceBreachFrame: {
    phase: 'confined' | 'failing' | 'extracting' | 'emerging';
    x: number;
    y: number;
    z: number;
    yaw: number;
    energy: number;
    shotProgress: number;
  } | null;
}

export interface CinematicSnapshot {
  revision: number;
  active: boolean;
  sequenceId: CinematicSequenceId | null;
  questTag: string;
  title: string;
  elapsedSec: number;
  durationSec: number;
  progress: number;
  shotId: string | null;
  bannerText: string;
  cutFadeAlpha: number;
  letterbox: boolean;
  skippable: boolean;
  activeDialogue: CinematicDialogueLine | null;
  skipVote: CinematicSkipVoteState;
  completedSequenceIds: CinematicSequenceId[];
  graphicsPreset: GraphicsPresetId;
}

export interface CinematicDirectorCallbacks {
  onStart?: (seq: CinematicSequenceDef) => void;
  onComplete?: (seqId: CinematicSequenceId, skipped: boolean) => void;
  onAudioCue?: (cue: CinematicAudioCue) => void;
  onDialogueChange?: (line: CinematicDialogueLine | null) => void;
  onEnvironmentFrame?: (env: CinematicEnvironmentFrame) => void;
}

const SKIP_GUARD_SEC = 0.35;
const COOP_SKIP_VOTE_TIMEOUT_SEC = 4.0;

function smoothstep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// ============================================================================
// ORIGINAL IN-ENGINE CINEMATIC SEQUENCE LIBRARY (ALL 3 EASTER EGGS)
// Coordinates match verified map.ts & subLevelZero.ts geometry
// ============================================================================

export const CINEMATIC_SEQUENCES: Record<CinematicSequenceId, CinematicSequenceDef> = {
  // 1. PROJECT ECHO (EASY) — INTRO
  echo_intro: {
    id: 'echo_intro',
    questTag: 'PROJECT ECHO // SIGNAL INTERCEPT',
    title: 'CORRUPTED ARCHIVE TRANSMISSION',
    durationSec: 4.0,
    skippable: true,
    letterbox: true,
    restoreExactCamera: true,
    shots: [
      {
        id: 'echo_intro_01',
        startSec: 0,
        endSec: 4.0,
        posFrom: { x: 18.8, y: 1.75, z: -20.5 },
        posTo: { x: 18.0, y: 1.55, z: -22.2 },
        lookFrom: { x: 18.0, y: 1.25, z: -24.4 },
        lookTo: { x: 18.0, y: 1.32, z: -24.4 },
        fovFrom: 66,
        fovTo: 58,
        swayAmp: 0.012,
        lightingTintHex: 0x38b8d8,
        lightingBlend: 0.16,
        bannerText: '03:17 CORRUPTED CARRIER DETECTED',
      },
    ],
    dialogue: [
      {
        id: 'cine_echo_intro_01',
        startSec: 0.2,
        endSec: 3.9,
        speaker: 'SYSTEM',
        speakerLabel: 'RESEARCH TERMINAL // PROJECT ECHO',
        text: 'Archive fragments detected across Research Wing, Military Barracks, and Power Station. Reconstruct the 03:17 shutdown record to unlock upper sector telemetry.',
        meta: 'PROJECT ECHO INITIATED • RECOVER 3 ARCHIVE FRAGMENTS',
      },
    ],
    cues: [{ id: 'cue_echo_intro', atSec: 0.05, cue: 'echo_mystery_swell' }],
  },

  // 2. PROJECT ECHO (EASY) — COMPLETION REVEAL
  echo_complete: {
    id: 'echo_complete',
    questTag: 'PROJECT ECHO // ARCHIVE RESTORED',
    title: 'THE 03:17 SHUTDOWN RECORD',
    durationSec: 4.8,
    skippable: true,
    letterbox: true,
    restoreExactCamera: true,
    shots: [
      {
        id: 'echo_comp_01',
        startSec: 0,
        endSec: 4.8,
        posFrom: { x: 16.4, y: 1.8, z: -21.0 },
        posTo: { x: 19.6, y: 2.15, z: -21.2 },
        lookFrom: { x: 18.0, y: 1.35, z: -24.4 },
        lookTo: { x: 18.0, y: 1.7, z: -24.4 },
        fovFrom: 64,
        fovTo: 60,
        swayAmp: 0.01,
        lightingTintHex: 0x4ef2c8,
        lightingBlend: 0.20,
        bannerText: 'PROJECT ECHO RESTORED • +500 PTS',
      },
    ],
    dialogue: [
      {
        id: 'cine_echo_comp_01',
        startSec: 0.2,
        endSec: 4.7,
        speaker: 'SYSTEM',
        speakerLabel: 'ARCHIVE RESTORED // 03:17 BREAKER LOG',
        text: 'Final log verified: Dr. Vance and Col. Harrow tripped Main Power at 03:17 to contain an anomalous resonance inside Containment Wing. Restoring Main Power unseals deeper research archives.',
        meta: 'PROJECT ECHO COMPLETE • MAIN POWER & BLACKBOX LINKED',
      },
    ],
    cues: [{ id: 'cue_echo_comp', atSec: 0.08, cue: 'echo_archive_chord' }],
  },

  // 3. PROJECT ECHO: BLACKBOX (MEDIUM) — INTRO
  blackbox_intro: {
    id: 'blackbox_intro',
    questTag: 'PROJECT ECHO: BLACKBOX // BAND 09',
    title: 'SEALED ANALOG TELEMETRY',
    durationSec: 4.2,
    skippable: true,
    letterbox: true,
    restoreExactCamera: true,
    shots: [
      {
        id: 'bb_intro_01',
        startSec: 0,
        endSec: 4.2,
        posFrom: { x: 17.5, y: 1.85, z: -20.8 },
        posTo: { x: 18.6, y: 1.60, z: -22.4 },
        lookFrom: { x: 18.0, y: 1.30, z: -24.4 },
        lookTo: { x: 18.0, y: 1.35, z: -24.4 },
        fovFrom: 65,
        fovTo: 56,
        swayAmp: 0.014,
        lightingTintHex: 0xffaa38,
        lightingBlend: 0.18,
        bannerText: 'BAND 09 SECONDARY CARRIER LOCKED',
      },
    ],
    dialogue: [
      {
        id: 'cine_bb_intro_01',
        startSec: 0.2,
        endSec: 4.1,
        speaker: 'SYSTEM',
        speakerLabel: 'BLACKBOX RELAY // BAND 09',
        text: 'Secondary analog telemetry reels were pulled from the mainframe seconds before the 03:17 blackout. Recover all three reels to trace where the core power was actually diverted.',
        meta: 'PROJECT ECHO: BLACKBOX • STAGE 1 / 6',
      },
    ],
    cues: [{ id: 'cue_bb_intro', atSec: 0.05, cue: 'blackbox_carrier_pulse' }],
  },

  // 4. PROJECT ECHO: BLACKBOX — UPLOAD COMPLETE / SUB-LEVEL ZERO CONNECTION
  blackbox_upload_reveal: {
    id: 'blackbox_upload_reveal',
    questTag: 'PROJECT ECHO: BLACKBOX // UPLINK 100%',
    title: 'SUB-LEVEL ZERO RESONANCE TRACE',
    durationSec: 4.6,
    skippable: true,
    letterbox: true,
    restoreExactCamera: true,
    shots: [
      {
        id: 'bb_upload_01',
        startSec: 0,
        endSec: 4.6,
        posFrom: { x: 0.0, y: 2.3, z: -31.5 },
        posTo: { x: 0.0, y: 2.8, z: -35.8 },
        lookFrom: { x: 0.0, y: 1.2, z: -39.5 },
        lookTo: { x: 0.0, y: 0.8, z: -42.5 },
        fovFrom: 68,
        fovTo: 58,
        swayAmp: 0.014,
        lightingTintHex: 0x4ef2c8,
        lightingBlend: 0.22,
        bannerText: 'TELEMETRY UPLINK COMPLETE • RETURN TO RESEARCH WING',
      },
    ],
    dialogue: [
      {
        id: 'cine_bb_upload_01',
        startSec: 0.25,
        endSec: 4.5,
        speaker: 'SYSTEM',
        speakerLabel: 'BLACKBOX UPLINK // SUBTERRANEAN TRACE',
        text: 'Telemetry verified: the anomalous draw did not originate on the surface floor. One encrypted channel remains active directly beneath Containment Wing — Sector Zero.',
        meta: 'STAGE 5 COMPLETE • RETURN TO RESEARCH WING TERMINAL',
      },
    ],
    cues: [{ id: 'cue_bb_upload', atSec: 0.08, cue: 'blackbox_uplink_reveal' }],
  },

  // 5. PROJECT ECHO: BLACKBOX — COMPLETION REVEAL
  blackbox_complete: {
    id: 'blackbox_complete',
    questTag: 'BLACKBOX: DECRYPTED',
    title: 'TRANSMISSION 03:16:42 UNLOCKED',
    durationSec: 5.2,
    skippable: true,
    letterbox: true,
    restoreExactCamera: true,
    shots: [
      {
        id: 'bb_comp_01',
        startSec: 0,
        endSec: 5.2,
        posFrom: { x: 16.5, y: 1.75, z: -21.2 },
        posTo: { x: 19.4, y: 1.95, z: -21.6 },
        lookFrom: { x: 18.0, y: 1.35, z: -24.4 },
        lookTo: { x: 18.0, y: 1.45, z: -24.4 },
        fovFrom: 64,
        fovTo: 56,
        swayAmp: 0.012,
        lightingTintHex: 0x4ef2c8,
        lightingBlend: 0.24,
        bannerText: 'BLACKBOX: DECRYPTED • SECTOR ZERO CHANNEL LIVE',
      },
    ],
    dialogue: [
      {
        id: 'cine_bb_comp_01',
        startSec: 0.2,
        endSec: 5.1,
        speaker: 'SYSTEM',
        speakerLabel: 'BLACKBOX // DECRYPTED RECORD 03:16:42',
        text: 'Col. Harrow sealed the upper wings to stop Subject Echo from answering a return signal. With Blackbox decrypted, the Sub-Level Zero operations terminal can now accept PROTOCOL: GENESIS.',
        meta: 'BLACKBOX COMPLETE • +2,500 PTS & BIO-STIM REWARD',
      },
    ],
    cues: [{ id: 'cue_bb_comp', atSec: 0.06, cue: 'echo_archive_chord' }],
  },

  // 6. PROTOCOL: GENESIS — VANCE CONTAINMENT CELL A BREACH & X-09 TRANSFORMATION (4-BEAT CONTINUOUS SEQUENCE)
  // Phase 6.7.17: Focuses strictly on Vance (Subject 04), Cell A containment failure, and X-09 extraction. Jian Loca omitted.
  genesis_vance_cell_breach_transform: {
    id: 'genesis_vance_cell_breach_transform',
    questTag: 'PROTOCOL: GENESIS // CONTAINMENT BREACH',
    title: 'CELL A FAILURE — THE OVERLOADED',
    durationSec: 12.8,
    skippable: true,
    letterbox: true,
    restoreExactCamera: true,
    shots: [
      // Beat A: Establish Containment Cell A — Vance physically inside behind intact glass & observation machinery
      {
        id: 'gen_vbreach_01_cell_fail',
        startSec: 0.0,
        endSec: 3.2,
        posFrom: { x: 27.6, y: -6.35, z: -74.9 },
        posTo: { x: 28.9, y: -6.42, z: -73.7 },
        lookFrom: { x: 29.1, y: -6.65, z: -70.6 },
        lookTo: { x: 29.1, y: -6.58, z: -70.9 },
        fovFrom: 56,
        fovTo: 48,
        swayAmp: 0.010,
        lightingTintHex: 0xd98428,
        lightingBlend: 0.24,
        fogTintHex: 0x22160c,
        fogBlend: 0.26,
        containmentMode: 'overload',
        vanceMood: 'alert',
        vanceBreach: {
          phase: 'confined',
          posFrom: { x: 29.1, y: -8.0, z: -70.6 },
          posTo: { x: 29.1, y: -8.0, z: -70.9 },
          yaw: Math.PI,
          energyFrom: 0.14,
          energyTo: 0.42,
        },
        bannerText: 'CONTAINMENT CELL A — PRESSURE & INTERLOCK FAULT',
      },
      // Beat B: Continuous pullback from Beat A end — 4 locks disengage, glass fractures web across pane & shatters outward
      {
        id: 'gen_vbreach_02_breakdown',
        startSec: 3.2,
        endSec: 6.6,
        posFrom: { x: 28.9, y: -6.42, z: -73.7 },
        posTo: { x: 25.6, y: -6.20, z: -75.8 },
        lookFrom: { x: 29.1, y: -6.58, z: -70.9 },
        lookTo: { x: 28.7, y: -6.62, z: -73.2 },
        fovFrom: 48,
        fovTo: 62,
        swayAmp: 0.022,
        lightingTintHex: 0xff6e24,
        lightingBlend: 0.36,
        fogTintHex: 0x2a140c,
        fogBlend: 0.34,
        containmentMode: 'instability',
        vanceMood: 'alert',
        vanceBreach: {
          phase: 'failing',
          posFrom: { x: 29.1, y: -8.0, z: -70.9 },
          posTo: { x: 28.6, y: -8.0, z: -73.4 },
          yaw: Math.PI + 0.18,
          energyFrom: 0.42,
          energyTo: 0.78,
        },
        bannerText: 'CELL A BARRIER SHATTERED — CONTAINMENT BREACH',
      },
      // Beat C: Cross-room cut into Testing Chamber — X-09 conduits draw Vance toward the central core
      {
        id: 'gen_vbreach_03_extraction',
        startSec: 6.6,
        endSec: 9.8,
        posFrom: { x: 18.8, y: -5.65, z: -77.6 },
        posTo: { x: 13.8, y: -5.85, z: -81.8 },
        lookFrom: { x: 16.5, y: -6.60, z: -79.2 },
        lookTo: { x: 9.6, y: -6.55, z: -84.4 },
        fovFrom: 62,
        fovTo: 54,
        swayAmp: 0.020,
        lightingTintHex: 0x58e2ff,
        lightingBlend: 0.38,
        fogTintHex: 0x0c2230,
        fogBlend: 0.36,
        containmentMode: 'instability',
        cutFade: true,
        vanceBreach: {
          phase: 'extracting',
          posFrom: { x: 16.5, y: -8.0, z: -79.2 },
          posTo: { x: 9.6, y: -8.0, z: -84.4 },
          yaw: Math.PI,
          energyFrom: 0.78,
          energyTo: 0.96,
        },
        bannerText: 'COMPOUND X-09 EXTRACTION FEED ACTIVE',
      },
      // Beat D: Continuous hero reveal of THE OVERLOADED rising in the Testing Chamber before combat handoff
      {
        id: 'gen_vbreach_04_emerge',
        startSec: 9.8,
        endSec: 12.8,
        posFrom: { x: 13.8, y: -5.85, z: -81.8 },
        posTo: { x: 9.0, y: -6.28, z: -79.8 },
        lookFrom: { x: 9.6, y: -6.55, z: -84.4 },
        lookTo: { x: 9.0, y: -6.50, z: -84.8 },
        fovFrom: 54,
        fovTo: 70,
        swayAmp: 0.012,
        lightingTintHex: 0xff8c24,
        lightingBlend: 0.30,
        fogTintHex: 0x20130c,
        fogBlend: 0.28,
        containmentMode: 'overload',
        julianMood: 'urgent',
        vanceBreach: {
          phase: 'emerging',
          posFrom: { x: 9.6, y: -8.0, z: -84.4 },
          posTo: { x: 9.0, y: -8.0, z: -84.8 },
          yaw: 0.0,
          energyFrom: 0.96,
          energyTo: 1.0,
        },
        bannerText: 'VANCE — THE OVERLOADED // CONTAINMENT BREACH',
      },
    ],
    dialogue: [
      {
        id: 'cine_vbr_d1_thorne',
        startSec: 0.15,
        endSec: 3.1,
        speaker: 'THORNE',
        speakerLabel: 'DR. ARIS THORNE // OBSERVATION SANCTUM',
        text: 'Cell A interlocks disengaged. Routing auxiliary Compound X-09 extraction load directly into Subject 04—let us observe full containment saturation.',
        meta: 'CELL A // CONTAINMENT SYSTEM OVERRIDE',
        thorneMood: 'analytical',
      },
      {
        id: 'cine_vbr_d2_vance',
        startSec: 3.3,
        endSec: 6.45,
        speaker: 'VANCE',
        speakerLabel: 'VANCE // CELL A — SUBJECT 04',
        text: 'Step back from the glass—! The locks just blew and the pane is fracturing—I can’t hold the surge!',
        meta: 'CELL A // BARRIER SHATTER IN PROGRESS',
        vanceMood: 'alert',
      },
      {
        id: 'cine_vbr_d3_julian',
        startSec: 6.75,
        endSec: 9.65,
        speaker: 'JULIAN',
        speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
        text: 'The extraction conduits are pulling him straight into the Testing Chamber core! Don’t let him corner you—watch for his glowing Containment Nodes!',
        meta: 'CENTRAL TESTING CHAMBER // X-09 EXTRACTION',
        julianMood: 'urgent',
      },
      {
        id: 'cine_vbr_d4_julian',
        startSec: 9.9,
        endSec: 12.6,
        speaker: 'JULIAN',
        speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
        text: 'He’s overloaded—stay mobile, use the pillars for cover, and strike the exposed Containment Nodes whenever his field destabilizes!',
        meta: 'COMBAT ENGAGED // VANCE — THE OVERLOADED',
        julianMood: 'urgent',
      },
    ],
    cues: [
      { id: 'cue_vbr_alarm', atSec: 0.05, cue: 'vance_cell_alarm' },
      { id: 'cue_vbr_breach', atSec: 3.25, cue: 'vance_cell_breach' },
      { id: 'cue_vbr_shatter', atSec: 4.95, cue: 'vance_glass_shatter' },
      { id: 'cue_vbr_extract', atSec: 6.65, cue: 'vance_x09_extract' },
      { id: 'cue_vbr_emerge', atSec: 9.85, cue: 'vance_overload_emerge' },
    ],
  },

  // 7. PROTOCOL: GENESIS — VANCE DEFEAT TO THORNE REVEAL & SANCTUM OPENING
  // Phase 6.7.17: Focuses on stabilized Testing Chamber, Dr. Aris Thorne behind Sanctum glass, and Sanctum bulkhead opening. Jian Loca omitted.
  genesis_vance_aftermath_to_sanctum: {
    id: 'genesis_vance_aftermath_to_sanctum',
    questTag: 'PROTOCOL: GENESIS // ACT II — THE DIRECTOR',
    title: 'AFTERMATH & THE OBSERVATION SANCTUM',
    durationSec: 15.6,
    skippable: true,
    letterbox: true,
    restoreExactCamera: true,
    shots: [
      // Beat A: Arena settles — Testing Chamber containment core returning to baseline after Vance stabilizes
      {
        id: 'gen_v2t_01_aftermath',
        startSec: 0.0,
        endSec: 4.2,
        posFrom: { x: 4.8, y: -6.05, z: -85.8 },
        posTo: { x: 7.4, y: -6.25, z: -87.4 },
        lookFrom: { x: 9.0, y: -7.0, z: -88.6 },
        lookTo: { x: 9.0, y: -6.5, z: -91.2 },
        fovFrom: 62,
        fovTo: 55,
        swayAmp: 0.012,
        lightingTintHex: 0x4aa8c8,
        lightingBlend: 0.24,
        fogTintHex: 0x10222c,
        fogBlend: 0.30,
        containmentMode: 'restored',
        sanctumPylonMode: 'nominal',
        sanctumDoorFrom: 0,
        sanctumDoorTo: 0,
        julianMood: 'somber',
        vanceMood: 'serious',
        bannerText: 'SUBJECT 04 STABILIZED • CONTAINMENT SURGE RECEDING',
      },
      // Beat B: Unobstructed angled push-in on Dr. Aris Thorne behind Observation Sanctum glass & monitors (clears Pylon sightline)
      {
        id: 'gen_v2t_02_thorne_overlook',
        startSec: 4.2,
        endSec: 9.0,
        posFrom: { x: 19.8, y: -5.88, z: -94.6 },
        posTo: { x: 22.8, y: -5.98, z: -94.8 },
        lookFrom: { x: 31.5, y: -6.40, z: -98.0 },
        lookTo: { x: 34.4, y: -6.45, z: -98.0 },
        fovFrom: 54,
        fovTo: 44,
        swayAmp: 0.009,
        lightingTintHex: 0xd94832,
        lightingBlend: 0.26,
        fogTintHex: 0x241012,
        fogBlend: 0.32,
        containmentMode: 'restored',
        sanctumPylonMode: 'ascendant_charge',
        sanctumDoorFrom: 0,
        sanctumDoorTo: 0,
        thorneMood: 'analytical',
        julianMood: 'concerned',
        cutFade: true,
        bannerText: 'OBSERVATION SANCTUM // DR. ARIS THORNE',
      },
      // Beat C: Architectural shot of the heavy Observation Sanctum bulkhead door mechanically unsealing
      {
        id: 'gen_v2t_03_sanctum_open',
        startSec: 9.0,
        endSec: 12.6,
        posFrom: { x: 31.2, y: -6.15, z: -87.8 },
        posTo: { x: 31.2, y: -6.10, z: -91.2 },
        lookFrom: { x: 31.2, y: -6.50, z: -93.0 },
        lookTo: { x: 31.8, y: -6.35, z: -98.0 },
        fovFrom: 60,
        fovTo: 54,
        swayAmp: 0.014,
        lightingTintHex: 0x62d8ff,
        lightingBlend: 0.26,
        fogTintHex: 0x0e1f2a,
        fogBlend: 0.28,
        containmentMode: 'restored',
        sanctumPylonMode: 'ascendant_charge',
        sanctumDoorFrom: 0,
        sanctumDoorTo: 1,
        thorneMood: 'composed',
        julianMood: 'urgent',
        cutFade: true,
        bannerText: 'SANCTUM LOCKDOWN RELEASED — BULKHEAD UNSEALING',
      },
      // Beat D: Continuous glide through the open Sanctum threshold framing the charging X-12 Pylon & Thorne
      {
        id: 'gen_v2t_04_sanctum_heart',
        startSec: 12.6,
        endSec: 15.6,
        posFrom: { x: 31.2, y: -6.10, z: -91.2 },
        posTo: { x: 28.6, y: -6.18, z: -95.2 },
        lookFrom: { x: 31.8, y: -6.35, z: -98.0 },
        lookTo: { x: 34.4, y: -6.40, z: -98.0 },
        fovFrom: 54,
        fovTo: 58,
        swayAmp: 0.010,
        lightingTintHex: 0x5ae2ff,
        lightingBlend: 0.24,
        fogTintHex: 0x0d1e28,
        fogBlend: 0.25,
        containmentMode: 'restored',
        sanctumPylonMode: 'ascendant_charge',
        sanctumDoorFrom: 1,
        sanctumDoorTo: 1,
        thorneMood: 'composed',
        julianMood: 'determined',
        bannerText: 'OBSERVATION SANCTUM OPEN — REGROUP & ENGAGE',
      },
    ],
    dialogue: [
      {
        id: 'cine_v2t_d1_julian',
        startSec: 0.2,
        endSec: 4.05,
        speaker: 'JULIAN',
        speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
        text: 'Hold fire—the X-09 spike collapsed! Vance is unconscious, but his pulse is steady. Wait... the main power bus didn’t drop. Something behind the Sanctum glass is still pulling full load.',
        meta: 'TESTING CHAMBER // SUBJECT 04 STABILIZED',
        julianMood: 'somber',
      },
      {
        id: 'cine_v2t_d2_thorne',
        startSec: 4.35,
        endSec: 8.85,
        speaker: 'THORNE',
        speakerLabel: 'DR. ARIS THORNE // OBSERVATION SANCTUM',
        text: 'Impressive restraint. You assumed neutralizing Subject 04 would halt the trial. Vance’s overload was merely the calibration load I needed to stabilize the Compound X-12 lattice.',
        meta: 'SANCTUM BROADCAST // CHIMERA-0 DIRECTOR',
        thorneMood: 'analytical',
        julianMood: 'concerned',
      },
      {
        id: 'cine_v2t_d3_thorne',
        startSec: 9.15,
        endSec: 12.45,
        speaker: 'THORNE',
        speakerLabel: 'DR. ARIS THORNE // OBSERVATION SANCTUM',
        text: 'Releasing the Sanctum bulkhead interlocks now. Step inside—if you intend to dismantle ten years of work, do it in front of the machine.',
        meta: 'LOCKDOWN OVERRIDE // OBSERVATION SANCTUM UNSEALED',
        thorneMood: 'composed',
        julianMood: 'urgent',
      },
      {
        id: 'cine_v2t_d4_julian',
        startSec: 12.75,
        endSec: 15.45,
        speaker: 'JULIAN',
        speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
        text: 'He’s baiting us into his Sanctum, but there’s no other way to shut down the Pylon. Check your ammo and Bio-Stims—when you’re ready, enter the Sanctum and hit his override console.',
        meta: 'OBJECTIVE // ENTER OBSERVATION SANCTUM',
        julianMood: 'determined',
      },
    ],
    cues: [
      { id: 'cue_v2t_settle', atSec: 0.05, cue: 'vance_aftermath_settle' },
      { id: 'cue_v2t_thorne', atSec: 4.25, cue: 'thorne_intercom_override' },
      { id: 'cue_v2t_unlock', atSec: 9.0, cue: 'sanctum_lockdown_release' },
      { id: 'cue_v2t_door', atSec: 9.3, cue: 'sanctum_door_hydraulic' },
    ],
  },

  // 8. PROTOCOL: GENESIS — DR. ARIS THORNE X-12 TRANSFORMATION INTO ASCENDANT
  // Phase 6.7.17: Focuses 100% on Dr. Aris Thorne, the X-12 apparatus, and the ASCENDANT transformation. Jian Loca omitted.
  genesis_thorne_x12_transform: {
    id: 'genesis_thorne_x12_transform',
    questTag: 'PROTOCOL: GENESIS // COMPOUND X-12',
    title: 'DR. ARIS THORNE — ASCENDANT',
    durationSec: 11.2,
    skippable: true,
    letterbox: true,
    restoreExactCamera: true,
    shots: [
      // Beat 1: Establish Thorne physically operating his X-12 Control Harness beside the spinning Sanctum Pylon
      {
        id: 'gen_x12_01_prepare',
        startSec: 0.0,
        endSec: 3.6,
        posFrom: { x: 28.6, y: -6.22, z: -94.6 },
        posTo: { x: 31.0, y: -6.30, z: -95.4 },
        lookFrom: { x: 34.4, y: -6.58, z: -98.0 },
        lookTo: { x: 34.4, y: -6.56, z: -98.0 },
        fovFrom: 54,
        fovTo: 46,
        swayAmp: 0.010,
        lightingTintHex: 0x3ac8f0,
        lightingBlend: 0.25,
        fogTintHex: 0x0c202c,
        fogBlend: 0.30,
        sanctumPylonMode: 'ascendant_charge',
        thorneTransformReveal: false,
        thorneMood: 'analytical',
        bannerText: 'COMPOUND X-12 APPARATUS ACTIVATED',
      },
      // Beat 2: Continuous camera arc from Beat 1 — energy transfer & spatial-distortion refraction -> ASCENDANT emerges cleanly
      {
        id: 'gen_x12_02_ascension',
        startSec: 3.6,
        endSec: 8.0,
        posFrom: { x: 31.0, y: -6.30, z: -95.4 },
        posTo: { x: 29.8, y: -5.95, z: -95.2 },
        lookFrom: { x: 34.4, y: -6.56, z: -98.0 },
        lookTo: { x: 34.4, y: -6.36, z: -98.0 },
        fovFrom: 46,
        fovTo: 60,
        swayAmp: 0.020,
        lightingTintHex: 0x62f2ff,
        lightingBlend: 0.42,
        fogTintHex: 0x0a2838,
        fogBlend: 0.40,
        sanctumPylonMode: 'tethered',
        thorneTransformReveal: true,
        ascendantPose: 'transforming',
        bannerText: 'DR. ARIS THORNE — ASCENDANT',
      },
      // Beat 3: Continuous pullback to combat framing as ASCENDANT channels his Kinetic Shield
      {
        id: 'gen_x12_03_handoff',
        startSec: 8.0,
        endSec: 11.2,
        posFrom: { x: 29.8, y: -5.95, z: -95.2 },
        posTo: { x: 27.8, y: -6.30, z: -97.6 },
        lookFrom: { x: 34.4, y: -6.36, z: -98.0 },
        lookTo: { x: 34.4, y: -6.56, z: -98.0 },
        fovFrom: 60,
        fovTo: 72,
        swayAmp: 0.011,
        lightingTintHex: 0x4ae0ff,
        lightingBlend: 0.28,
        fogTintHex: 0x0c202c,
        fogBlend: 0.25,
        sanctumPylonMode: 'ascendant_charge',
        thorneTransformReveal: true,
        ascendantPose: 'shield_channel',
        julianMood: 'urgent',
        bannerText: 'PHASE A — KINETIC SHIELD: THE EXPERIMENT',
      },
    ],
    dialogue: [
      {
        id: 'cine_x12_d1_thorne',
        startSec: 0.15,
        endSec: 3.5,
        speaker: 'THORNE',
        speakerLabel: 'DR. ARIS THORNE // CHIMERA-0 DIRECTOR',
        text: 'Subject 04 fractured because his nervous system fought the resonance. Compound X-12 was never meant for a reluctant host—it requires a mind that understands the architecture.',
        meta: 'OBSERVATION SANCTUM // X-12 HARNESS ACTIVE',
        thorneMood: 'analytical',
      },
      {
        id: 'cine_x12_d2_thorne',
        startSec: 3.75,
        endSec: 7.85,
        speaker: 'THORNE',
        speakerLabel: 'DR. ARIS THORNE — ASCENDANT',
        text: 'Ah—yes! Every conduit in Sub-Level Zero is answering in harmonic lock. Now let us measure how long your conventional firepower endures against perfected containment.',
        meta: 'COMPOUND X-12 ASCENSION COMPLETE',
      },
      {
        id: 'cine_x12_d3_julian',
        startSec: 8.15,
        endSec: 11.05,
        speaker: 'JULIAN',
        speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
        text: 'He’s linked straight into the kinetic barrier! Use the Shield Disruptor on his desk or pour XR-9 and Overclocked fire into the shield to expose his X-12 chest core!',
        meta: 'COMBAT ENGAGED // BREAK KINETIC SHIELD',
        julianMood: 'urgent',
      },
    ],
    cues: [
      { id: 'cue_x12_charge', atSec: 0.1, cue: 'x12_infusion_charge' },
      { id: 'cue_x12_refract', atSec: 3.65, cue: 'x12_spatial_refraction' },
      { id: 'cue_x12_climax', atSec: 5.8, cue: 'x12_ascension_climax' },
    ],
  },

  // 9. ASCENDANT — 25% EMERGENCY PURGE SEQUENCE REVEAL
  // Phase 6.7.17: Concise tactical reveal focused strictly on ASCENDANT's Pylon tether and the armed Purge Relays. Jian Loca omitted.
  genesis_ascendant_purge_reveal: {
    id: 'genesis_ascendant_purge_reveal',
    questTag: 'ASCENDANT // CRITICAL 25% THRESHOLD',
    title: 'EMERGENCY PURGE SEQUENCE',
    durationSec: 3.8,
    skippable: true,
    letterbox: true,
    restoreExactCamera: true,
    shots: [
      {
        id: 'gen_purge_01',
        startSec: 0.0,
        endSec: 2.0,
        posFrom: { x: 28.6, y: -6.15, z: -95.2 },
        posTo: { x: 29.8, y: -6.05, z: -95.8 },
        lookFrom: { x: 33.4, y: -6.4, z: -98.0 },
        lookTo: { x: 31.8, y: -6.2, z: -98.0 },
        fovFrom: 60,
        fovTo: 54,
        swayAmp: 0.018,
        lightingTintHex: 0xff5a3c,
        lightingBlend: 0.34,
        fogTintHex: 0x261216,
        fogBlend: 0.34,
        sanctumPylonMode: 'tethered',
        thorneTransformReveal: true,
        ascendantPose: 'tethered',
        bannerText: 'PYLON TETHER ACTIVE — PURGE RELAYS ARMED',
      },
      {
        id: 'gen_purge_02',
        startSec: 2.0,
        endSec: 3.8,
        posFrom: { x: 29.8, y: -6.05, z: -95.8 },
        posTo: { x: 28.4, y: -6.30, z: -97.4 },
        lookFrom: { x: 25.6, y: -6.6, z: -102.4 },
        lookTo: { x: 33.8, y: -6.4, z: -98.0 },
        fovFrom: 54,
        fovTo: 70,
        swayAmp: 0.014,
        lightingTintHex: 0x62f2ff,
        lightingBlend: 0.26,
        sanctumPylonMode: 'tethered',
        thorneTransformReveal: true,
        ascendantPose: 'core_exposed',
        julianMood: 'urgent',
        bannerText: 'ACTIVATE BOTH PURGE RELAYS — STRIKE CHEST CORE',
      },
    ],
    dialogue: [
      {
        id: 'cine_purge_d1',
        startSec: 0.1,
        endSec: 3.7,
        speaker: 'JULIAN',
        speakerLabel: 'JULIAN // CELL B — SUBJECT 07',
        text: 'Thorne is siphoning the Central Pylon to stay alive! I just armed both wall Emergency Purge Relays—hit both relays (or the Sanctum Console fallback) to blow his chest core wide open!',
        meta: 'FINAL 25% // EMERGENCY PURGE RELAYS ARMED',
        julianMood: 'urgent',
      },
    ],
    cues: [{ id: 'cue_purge_alarm', atSec: 0.05, cue: 'purge_tether_alarm' }],
  },

  // 10. ENDING A — COMPLETE THE STORY
  // Phase 6.7.17: Beats 1-2 focus on the stabilized Sanctum & sealing bulkhead (environmental closure); Beat 3 features Jian Loca & Julian together in the Starting Lab finale.
  genesis_ending_complete_story: {
    id: 'genesis_ending_complete_story',
    questTag: 'PROTOCOL: GENESIS // COMPLETE THE STORY',
    title: 'SUB-LEVEL ZERO PERMANENT SEAL',
    durationSec: 12.0,
    skippable: true,
    letterbox: true,
    restoreExactCamera: false,
    shots: [
      // Beat 1: Quiet aftermath — stabilized Sanctum Pylon & defeated ASCENDANT
      {
        id: 'end_story_01_sanctum',
        startSec: 0.0,
        endSec: 3.6,
        posFrom: { x: 27.6, y: -6.10, z: -94.8 },
        posTo: { x: 29.6, y: -5.92, z: -95.4 },
        lookFrom: { x: 31.8, y: -6.30, z: -98.0 },
        lookTo: { x: 34.0, y: -6.85, z: -98.0 },
        fovFrom: 60,
        fovTo: 54,
        swayAmp: 0.008,
        lightingTintHex: 0x52eab8,
        lightingBlend: 0.24,
        fogTintHex: 0x0d221e,
        fogBlend: 0.24,
        containmentMode: 'restored',
        sanctumPylonMode: 'stabilized',
        thorneTransformReveal: true,
        ascendantPose: 'defeated',
        bannerText: 'CHIMERA-0 CORE STABILIZED',
      },
      // Beat 2: Architectural closing — Sub-Level Zero steel bulkhead sealing shut permanently
      {
        id: 'end_story_02_seal',
        startSec: 3.6,
        endSec: 7.2,
        posFrom: { x: 31.2, y: -6.10, z: -87.8 },
        posTo: { x: 31.2, y: -5.85, z: -85.4 },
        lookFrom: { x: 31.2, y: -6.50, z: -93.0 },
        lookTo: { x: 31.2, y: -6.50, z: -93.0 },
        fovFrom: 58,
        fovTo: 64,
        swayAmp: 0.010,
        lightingTintHex: 0x62b8c8,
        lightingBlend: 0.20,
        containmentMode: 'restored',
        sanctumPylonMode: 'stabilized',
        sanctumDoorFrom: 1,
        sanctumDoorTo: 0,
        cutFade: true,
        bannerText: 'SUB-LEVEL ZERO PERMANENTLY SEALED',
      },
      // Beat 3: Earned finale two-shot — Jian Loca & Julian together in Starting Lab Safe Room
      {
        id: 'end_story_03_julian',
        startSec: 7.2,
        endSec: 12.0,
        posFrom: { x: 1.5, y: 1.75, z: 1.7 },
        posTo: { x: 2.35, y: 1.65, z: 2.45 },
        lookFrom: { x: 4.05, y: 1.42, z: 4.35 },
        lookTo: { x: 4.15, y: 1.46, z: 4.42 },
        fovFrom: 56,
        fovTo: 48,
        swayAmp: 0.007,
        lightingTintHex: 0x7ae8ff,
        lightingBlend: 0.16,
        julianMood: 'determined',
        cutFade: true,
        jian: {
          visible: true,
          posFrom: { x: 3.35, y: 0.0, z: 4.15 },
          posTo: { x: 3.40, y: 0.0, z: 4.18 },
          yaw: 1.22,
          stance: 'standing',
          mode: 'idle',
        },
        bannerText: 'PROTOCOL: GENESIS: COMPLETED • +5,000 BONUS PTS',
      },
    ],
    dialogue: [
      {
        id: 'cine_story_d1',
        startSec: 0.15,
        endSec: 3.5,
        speaker: 'SYSTEM',
        speakerLabel: 'SYSTEM // PROTOCOL: GENESIS',
        text: 'Compound X-12 feedback loop extinguished. Central Containment Pylon returning to nominal baseline across Sub-Level Zero.',
        meta: 'STAGE 1 / 3 • CONTAINMENT STABILIZED',
      },
      {
        id: 'cine_story_d2',
        startSec: 3.75,
        endSec: 7.05,
        speaker: 'SYSTEM',
        speakerLabel: 'CONTAINMENT LOCKDOWN // SITE 09',
        text: 'Permanent steel bulkhead seals engaged. Compound X-09 and X-12 chambers isolated beneath Research Operations.',
        meta: 'STAGE 2 / 3 • SUB-LEVEL ZERO SEALED',
      },
      {
        id: 'cine_story_d3',
        startSec: 7.35,
        endSec: 11.8,
        speaker: 'JULIAN',
        speakerLabel: 'JULIAN // SUBJECT 07',
        text: 'The shaft is sealed behind us. Vance is stabilized in recovery stasis, and Thorne’s falsified CHIMERA-0 logs are finally out of the dark. Thank you for pulling us out of the deep.',
        meta: 'PROTOCOL: GENESIS: COMPLETED • CHIMERA-0 ARCHIVE UNLOCKED',
        julianMood: 'determined',
      },
    ],
    cues: [
      { id: 'cue_story_seal', atSec: 3.65, cue: 'ending_seal_bulkhead' },
      { id: 'cue_story_fin', atSec: 7.25, cue: 'ending_story_finale' },
    ],
  },

  // 11. ENDING B — CONTINUE SURVIVAL
  // Phase 6.7.17: Focuses on the Sanctum Pylon override & Julian in the Starting Lab Safe Room, gliding seamlessly into 1P resume position. Jian Loca omitted to avoid 3P->1P pop.
  genesis_ending_continue_survival: {
    id: 'genesis_ending_continue_survival',
    questTag: 'PROTOCOL: GENESIS // CONTINUE SURVIVAL',
    title: 'EMERGENCY OVERRIDE & SAFE ROOM TRANSFER',
    durationSec: 8.2,
    skippable: true,
    letterbox: true,
    restoreExactCamera: false,
    shots: [
      // Beat 1: Emergency override surging through the stabilized Sanctum Pylon while bulkhead seals
      {
        id: 'end_surv_01_override',
        startSec: 0.0,
        endSec: 4.0,
        posFrom: { x: 26.8, y: -6.10, z: -95.2 },
        posTo: { x: 29.4, y: -5.92, z: -96.2 },
        lookFrom: { x: 31.8, y: -6.30, z: -98.0 },
        lookTo: { x: 31.8, y: -6.10, z: -98.0 },
        fovFrom: 62,
        fovTo: 55,
        swayAmp: 0.012,
        lightingTintHex: 0x4ef2c8,
        lightingBlend: 0.28,
        containmentMode: 'restored',
        sanctumPylonMode: 'stabilized',
        sanctumDoorFrom: 1,
        sanctumDoorTo: 0,
        bannerText: 'EMERGENCY OVERRIDE ACTIVE • SUB-LEVEL ZERO SEALED',
      },
      // Beat 2: Julian relocated to Starting Lab Safe Room, gliding cleanly into 1P survival resume point (0, 1.65, 1.5)
      {
        id: 'end_surv_02_saferoom',
        startSec: 4.0,
        endSec: 8.2,
        posFrom: { x: 1.8, y: 1.85, z: 2.2 },
        posTo: { x: 0.0, y: 1.65, z: 1.5 },
        lookFrom: { x: 4.6, y: 1.48, z: 4.6 },
        lookTo: { x: 4.4, y: 1.48, z: 4.4 },
        fovFrom: 56,
        fovTo: 72,
        swayAmp: 0.008,
        lightingTintHex: 0x7ae8ff,
        lightingBlend: 0.14,
        julianMood: 'determined',
        cutFade: true,
        bannerText: 'STARTING LAB SAFE ROOM • RESUMING SURVIVAL MATCH',
      },
    ],
    dialogue: [
      {
        id: 'cine_surv_d1',
        startSec: 0.15,
        endSec: 3.9,
        speaker: 'JULIAN',
        speakerLabel: 'JULIAN // SUBJECT 07',
        text: 'Routing the emergency override through the stabilized Pylon! Sub-Level Zero is locked down, and survival power is surging back across the upper sectors—but the infected are still closing in.',
        meta: 'STAGE 1 / 2 • EMERGENCY OVERRIDE ACTIVE',
        julianMood: 'determined',
      },
      {
        id: 'cine_surv_d2',
        startSec: 4.15,
        endSec: 8.05,
        speaker: 'JULIAN',
        speakerLabel: 'JULIAN // STARTING LAB SAFE ROOM',
        text: 'I’ve secured the Sector 01 Safe Room with Vance’s telemetry feed. Your XR-9, Bio-Stims, and combat bonuses are locked in—hold the line as long as you can.',
        meta: 'STAGE 2 / 2 • RESUMING CURRENT ROUND (+5,000 PTS)',
        julianMood: 'determined',
      },
    ],
    cues: [
      { id: 'cue_surv_ov', atSec: 0.1, cue: 'ending_survival_override' },
    ],
  },
};

// ============================================================================
// CINEMATIC DIRECTOR — REUSABLE RUNTIME CONTROLLER
// ============================================================================

export class CinematicDirector {
  private revision = 0;
  private activeSeq: CinematicSequenceDef | null = null;
  private elapsedSec = 0;
  private activeDialogueId: string | null = null;
  private activeDialogue: CinematicDialogueLine | null = null;
  private firedCueIds = new Set<string>();
  private completedSequences = new Set<CinematicSequenceId>();

  // Saved exact control state for clean restoration
  private savedControlState: SavedPlayerControlState | null = null;

  // Co-op skip vote & roster state
  private mode: 'solo' | 'coop' = 'solo';
  private activePlayers = new Set<string>(['local']);
  private skipVotes = new Set<string>();
  private skipVoteTimerSec = 0;

  // Graphics scalability
  private graphicsPreset: GraphicsPresetId = 'ultra';

  private callbacks: CinematicDirectorCallbacks;
  private tmpPos = new THREE.Vector3();
  private tmpLook = new THREE.Vector3();

  constructor(callbacks: CinematicDirectorCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public setCallbacks(callbacks: CinematicDirectorCallbacks): void {
    this.callbacks = callbacks;
  }

  public setGraphicsPreset(preset: GraphicsPresetId): void {
    this.graphicsPreset = preset;
  }

  public setPlayerRoster(playerIds: string[], mode?: 'solo' | 'coop'): void {
    const clean = playerIds.length > 0 ? playerIds : ['local'];
    this.activePlayers = new Set(clean);
    this.mode = mode ?? (clean.length > 1 ? 'coop' : 'solo');
    // Prune votes from players no longer connected
    for (const v of Array.from(this.skipVotes)) {
      if (!this.activePlayers.has(v)) this.skipVotes.delete(v);
    }
    this.evaluateCoopSkipMajority();
    this.revision += 1;
  }

  public isActive(): boolean {
    return this.activeSeq !== null;
  }

  public getActiveSequenceId(): CinematicSequenceId | null {
    return this.activeSeq?.id ?? null;
  }

  public hasCompletedSequence(id: CinematicSequenceId): boolean {
    return this.completedSequences.has(id);
  }

  public getSavedControlState(): SavedPlayerControlState | null {
    return this.savedControlState;
  }

  /**
   * Starts an original in-engine cinematic sequence.
   * Deduplicates against already-active same sequence; saves exact player control state.
   */
  public playSequence(
    id: CinematicSequenceId,
    savedState?: SavedPlayerControlState,
    options?: { allowReplay?: boolean }
  ): boolean {
    const def = CINEMATIC_SEQUENCES[id];
    if (!def) return false;
    if (this.activeSeq && this.activeSeq.id === id) return false;
    if (!options?.allowReplay && this.completedSequences.has(id)) return false;

    // If another sequence was active, complete it cleanly first so no progression callback is dropped
    if (this.activeSeq) {
      this.finishCurrentSequence(true);
    }

    this.activeSeq = def;
    this.elapsedSec = 0;
    this.activeDialogueId = null;
    this.activeDialogue = null;
    this.firedCueIds.clear();
    this.skipVotes.clear();
    this.skipVoteTimerSec = 0;
    if (savedState) {
      this.savedControlState = {
        cameraPos: { ...savedState.cameraPos },
        cameraQuat: { ...savedState.cameraQuat },
        cameraFov: savedState.cameraFov,
        wasPointerLocked: savedState.wasPointerLocked,
        viewmodelVisible: savedState.viewmodelVisible,
        hudVisible: savedState.hudVisible,
      };
    }

    this.revision += 1;
    this.callbacks.onStart?.(def);
    return true;
  }

  /**
   * Requests skip for a player.
   * - Solo: instant skip once 0.35s guard passes.
   * - Co-op: casts skip vote; strict majority skips for all players in sync; 4.0s timeout resets vote.
   */
  public requestSkip(playerId = 'local'): {
    skipped: boolean;
    voteRecorded: boolean;
    reason: string;
  } {
    if (!this.activeSeq) {
      return { skipped: false, voteRecorded: false, reason: 'no_active_cinematic' };
    }
    if (!this.activeSeq.skippable) {
      return { skipped: false, voteRecorded: false, reason: 'not_skippable' };
    }
    if (this.elapsedSec < SKIP_GUARD_SEC) {
      return { skipped: false, voteRecorded: false, reason: 'guard_window' };
    }

    if (this.mode === 'solo' || this.activePlayers.size <= 1) {
      this.finishCurrentSequence(true);
      return { skipped: true, voteRecorded: true, reason: 'solo_skipped' };
    }

    if (!this.activePlayers.has(playerId)) {
      this.activePlayers.add(playerId);
    }
    if (this.skipVotes.size === 0) {
      this.skipVoteTimerSec = COOP_SKIP_VOTE_TIMEOUT_SEC;
    }
    this.skipVotes.add(playerId);
    this.revision += 1;

    if (this.evaluateCoopSkipMajority()) {
      return { skipped: true, voteRecorded: true, reason: 'coop_majority_skipped' };
    }
    return { skipped: false, voteRecorded: true, reason: 'coop_vote_recorded' };
  }

  /**
   * Handles a disconnecting player during an active cinematic without breaking progression.
   */
  public handlePlayerDisconnect(playerId: string): { majorityTriggered: boolean } {
    this.activePlayers.delete(playerId);
    this.skipVotes.delete(playerId);
    if (this.activePlayers.size === 0) {
      this.activePlayers.add('local');
      this.mode = 'solo';
    } else if (this.activePlayers.size === 1) {
      this.mode = 'solo';
    }
    this.revision += 1;
    const triggered = this.evaluateCoopSkipMajority();
    return { majorityTriggered: triggered };
  }

  /**
   * Syncs a late-joining player to the authoritative timeline without resetting or double-triggering.
   */
  public handlePlayerLateJoin(playerId: string): {
    joinedActiveCinematic: boolean;
    sequenceId: CinematicSequenceId | null;
    elapsedSec: number;
    revision: number;
  } {
    this.activePlayers.add(playerId);
    if (this.activePlayers.size > 1) {
      this.mode = 'coop';
    }
    this.revision += 1;
    return {
      joinedActiveCinematic: this.activeSeq !== null,
      sequenceId: this.activeSeq?.id ?? null,
      elapsedSec: Number(this.elapsedSec.toFixed(3)),
      revision: this.revision,
    };
  }

  private getRequiredSkipVotes(): number {
    const n = Math.max(1, this.activePlayers.size);
    return Math.floor(n / 2) + 1;
  }

  private evaluateCoopSkipMajority(): boolean {
    if (!this.activeSeq || this.skipVotes.size === 0) return false;
    const req = this.getRequiredSkipVotes();
    if (this.skipVotes.size >= req) {
      this.finishCurrentSequence(true);
      return true;
    }
    return false;
  }

  /**
   * Advances the active cinematic timeline and applies scripted camera/lighting/dialogue updates.
   */
  public update(dt: number, camera?: THREE.PerspectiveCamera): void {
    if (!this.activeSeq) return;
    const step = Math.min(0.05, Math.max(0, dt));
    this.elapsedSec += step;

    // Co-op skip vote timeout handling
    if (this.skipVotes.size > 0 && this.skipVoteTimerSec > 0) {
      this.skipVoteTimerSec = Math.max(0, this.skipVoteTimerSec - step);
      if (this.skipVoteTimerSec <= 0) {
        this.skipVotes.clear();
        this.revision += 1;
      }
    }

    const seq = this.activeSeq;

    // 1. Fire timed WebAudio musical/SFX cues (deduplicated)
    for (const c of seq.cues) {
      if (this.elapsedSec >= c.atSec && !this.firedCueIds.has(c.id)) {
        this.firedCueIds.add(c.id);
        this.callbacks.onAudioCue?.(c.cue);
      }
    }

    // 2. Sync active dialogue line
    let matchedLine: CinematicDialogueLine | null = null;
    for (const line of seq.dialogue) {
      if (this.elapsedSec >= line.startSec && this.elapsedSec <= line.endSec) {
        matchedLine = line;
        break;
      }
    }
    const nextId = matchedLine?.id ?? null;
    if (nextId !== this.activeDialogueId) {
      this.activeDialogueId = nextId;
      this.activeDialogue = matchedLine;
      this.callbacks.onDialogueChange?.(matchedLine);
      this.revision += 1;
    }

    // 3. Evaluate active camera shot & environmental directives
    const shot = this.resolveActiveShot(seq, this.elapsedSec);
    if (shot) {
      const dur = Math.max(0.001, shot.endSec - shot.startSec);
      const rawT = Math.max(0, Math.min(1, (this.elapsedSec - shot.startSec) / dur));
      const t = smoothstep(rawT);

      if (camera) {
        const px = lerp(shot.posFrom.x, shot.posTo.x, t);
        const py = lerp(shot.posFrom.y, shot.posTo.y, t);
        const pz = lerp(shot.posFrom.z, shot.posTo.z, t);
        const swayScale =
          this.graphicsPreset === 'potato' ? 0 : this.graphicsPreset === 'low' ? 0.45 : 1.0;
        const sway = (shot.swayAmp ?? 0.01) * swayScale;
        const ox = sway > 0 ? Math.sin(this.elapsedSec * 1.45) * sway : 0;
        const oy = sway > 0 ? Math.cos(this.elapsedSec * 1.15) * sway * 0.7 : 0;

        this.tmpPos.set(px + ox, py + oy, pz);
        this.tmpLook.set(
          lerp(shot.lookFrom.x, shot.lookTo.x, t),
          lerp(shot.lookFrom.y, shot.lookTo.y, t),
          lerp(shot.lookFrom.z, shot.lookTo.z, t)
        );
        camera.position.copy(this.tmpPos);
        camera.lookAt(this.tmpLook);

        const fov = lerp(shot.fovFrom ?? 62, shot.fovTo ?? 58, t);
        if (Math.abs(camera.fov - fov) > 0.05) {
          camera.fov = fov;
          camera.updateProjectionMatrix();
        }
      }

      const sanctumDoorProgress =
        typeof shot.sanctumDoorFrom === 'number' && typeof shot.sanctumDoorTo === 'number'
          ? lerp(shot.sanctumDoorFrom, shot.sanctumDoorTo, t)
          : null;

      let jianFrame: CinematicEnvironmentFrame['jianFrame'] = null;
      if (shot.jian) {
        const jTo = shot.jian.posTo ?? shot.jian.posFrom;
        const jx = lerp(shot.jian.posFrom.x, jTo.x, t);
        const jy = lerp(shot.jian.posFrom.y, jTo.y, t);
        const jz = lerp(shot.jian.posFrom.z, jTo.z, t);
        const moveDist = Math.hypot(jTo.x - shot.jian.posFrom.x, jTo.z - shot.jian.posFrom.z);
        jianFrame = {
          visible: shot.jian.visible,
          x: jx,
          y: jy,
          z: jz,
          yaw: shot.jian.yaw,
          stance: shot.jian.stance ?? 'standing',
          mode: shot.jian.mode ?? (moveDist > 0.15 ? 'walking' : 'idle'),
          speed: moveDist > 0.15 ? Math.min(3.5, moveDist / dur) : 0,
        };
      }

      let vanceBreachFrame: CinematicEnvironmentFrame['vanceBreachFrame'] = null;
      if (shot.vanceBreach) {
        const vTo = shot.vanceBreach.posTo ?? shot.vanceBreach.posFrom;
        vanceBreachFrame = {
          phase: shot.vanceBreach.phase,
          x: lerp(shot.vanceBreach.posFrom.x, vTo.x, t),
          y: lerp(shot.vanceBreach.posFrom.y, vTo.y, t),
          z: lerp(shot.vanceBreach.posFrom.z, vTo.z, t),
          yaw: shot.vanceBreach.yaw,
          energy: lerp(shot.vanceBreach.energyFrom, shot.vanceBreach.energyTo, t),
          shotProgress: t,
        };
      }

      this.callbacks.onEnvironmentFrame?.({
        active: true,
        lightingTintHex: shot.lightingTintHex ?? null,
        lightingBlend: shot.lightingBlend ?? 0,
        fogTintHex: shot.fogTintHex ?? null,
        fogBlend: shot.fogBlend ?? 0,
        containmentMode: shot.containmentMode ?? null,
        sanctumPylonMode: shot.sanctumPylonMode ?? null,
        sanctumDoorProgress,
        thorneTransformReveal: Boolean(shot.thorneTransformReveal),
        thorneTransformProgress: shot.thorneTransformReveal ? t : 0,
        ascendantPose: shot.ascendantPose ?? null,
        thorneMood: matchedLine?.thorneMood ?? shot.thorneMood ?? null,
        julianMood: matchedLine?.julianMood ?? shot.julianMood ?? null,
        vanceMood: matchedLine?.vanceMood ?? shot.vanceMood ?? null,
        jianFrame,
        vanceBreachFrame,
      });
    }

    // 4. Finish sequence deterministically at end
    if (this.elapsedSec >= seq.durationSec) {
      this.finishCurrentSequence(false);
    }
  }

  private resolveActiveShot(seq: CinematicSequenceDef, sec: number): CinematicShot | null {
    for (const s of seq.shots) {
      if (sec >= s.startSec && sec <= s.endSec) return s;
    }
    return seq.shots[seq.shots.length - 1] ?? null;
  }

  private finishCurrentSequence(skipped: boolean): void {
    const finished = this.activeSeq;
    if (!finished) return;
    this.completedSequences.add(finished.id);
    this.activeSeq = null;
    this.elapsedSec = 0;
    this.activeDialogueId = null;
    this.activeDialogue = null;
    this.firedCueIds.clear();
    this.skipVotes.clear();
    this.skipVoteTimerSec = 0;
    this.revision += 1;

    this.callbacks.onDialogueChange?.(null);
    this.callbacks.onEnvironmentFrame?.({
      active: false,
      lightingTintHex: null,
      lightingBlend: 0,
      fogTintHex: null,
      fogBlend: 0,
      containmentMode: null,
      sanctumPylonMode: null,
      sanctumDoorProgress: null,
      thorneTransformReveal: false,
      thorneTransformProgress: 0,
      ascendantPose: null,
      thorneMood: null,
      julianMood: null,
      vanceMood: null,
      jianFrame: null,
      vanceBreachFrame: null,
    });
    this.callbacks.onComplete?.(finished.id, skipped);
  }

  public forceStopAndResetForNewMatch(): void {
    this.activeSeq = null;
    this.elapsedSec = 0;
    this.activeDialogueId = null;
    this.activeDialogue = null;
    this.firedCueIds.clear();
    this.completedSequences.clear();
    this.savedControlState = null;
    this.skipVotes.clear();
    this.skipVoteTimerSec = 0;
    this.revision += 1;
    this.callbacks.onDialogueChange?.(null);
  }

  private computeCutFadeAlpha(seq: CinematicSequenceDef | null, sec: number): number {
    if (!seq) return 0;
    const HALF_WINDOW = 0.16;
    let peak = 0;
    for (const s of seq.shots) {
      if (!s.cutFade) continue;
      const dist = Math.abs(sec - s.startSec);
      if (dist < HALF_WINDOW) {
        const a = (1 - dist / HALF_WINDOW) * 0.88;
        if (a > peak) peak = a;
      }
    }
    return Number(peak.toFixed(3));
  }

  public getSnapshot(): CinematicSnapshot {
    const seq = this.activeSeq;
    const shot = seq ? this.resolveActiveShot(seq, this.elapsedSec) : null;
    return {
      revision: this.revision,
      active: seq !== null,
      sequenceId: seq?.id ?? null,
      questTag: seq?.questTag ?? '',
      title: seq?.title ?? '',
      elapsedSec: Number(this.elapsedSec.toFixed(2)),
      durationSec: seq?.durationSec ?? 0,
      progress: seq ? Math.max(0, Math.min(1, this.elapsedSec / Math.max(0.01, seq.durationSec))) : 0,
      shotId: shot?.id ?? null,
      bannerText: shot?.bannerText ?? '',
      cutFadeAlpha: this.computeCutFadeAlpha(seq, this.elapsedSec),
      letterbox: seq?.letterbox ?? false,
      skippable: seq?.skippable ?? false,
      activeDialogue: this.activeDialogue,
      skipVote: {
        mode: this.mode,
        activePlayers: Array.from(this.activePlayers),
        votes: Array.from(this.skipVotes),
        requiredVotes: this.getRequiredSkipVotes(),
        voteActive: this.skipVotes.size > 0,
        timeoutRemainingSec: Number(this.skipVoteTimerSec.toFixed(2)),
        canSkipNow: Boolean(seq && seq.skippable && this.elapsedSec >= SKIP_GUARD_SEC),
      },
      completedSequenceIds: Array.from(this.completedSequences),
      graphicsPreset: this.graphicsPreset,
    };
  }
}

/**
 * Deterministic automated validation for Phase 6.7.17 Cinematic System:
 * Verifies solo progression, solo skip, 2-4P co-op majority skip vote,
 * timeout reset, disconnect handling, late-join sync, intentional Jian Loca presence,
 * and all 11 sequences.
 */
export function runCinematicSyncValidation(): {
  passed: boolean;
  checks: Record<string, boolean>;
  notes: string[];
} {
  const checks: Record<string, boolean> = {};
  const notes: string[] = [];

  // 1. Solo playback & completion callback (Thorne Reveal — Jian must NOT appear)
  let completedId: CinematicSequenceId | null = null;
  let wasSkipped = true;
  let sawJianInThorneReveal = false;
  const dir = new CinematicDirector({
    onComplete: (id, skipped) => {
      completedId = id;
      wasSkipped = skipped;
    },
    onEnvironmentFrame: (env) => {
      if (env.jianFrame?.visible) sawJianInThorneReveal = true;
    },
  });
  dir.setPlayerRoster(['p1'], 'solo');
  const started = dir.playSequence('genesis_vance_aftermath_to_sanctum', {
    cameraPos: { x: 9, y: -6.35, z: -85 },
    cameraQuat: { x: 0, y: 0, z: 0, w: 1 },
    cameraFov: 74,
    wasPointerLocked: true,
    viewmodelVisible: true,
    hudVisible: true,
  });
  for (let i = 0; i < 400; i++) dir.update(0.05);
  checks.solo_playback_completes = started && completedId === 'genesis_vance_aftermath_to_sanctum' && !wasSkipped && !dir.isActive();

  // 1b. Phase 6.7.17: Intentional Jian Loca presence — absent from non-ending & Continue Survival scenes, present ONLY in Ending A finale
  const jianExcludedSeqs: CinematicSequenceId[] = [
    'echo_intro',
    'echo_complete',
    'blackbox_intro',
    'blackbox_upload_reveal',
    'blackbox_complete',
    'genesis_vance_cell_breach_transform',
    'genesis_vance_aftermath_to_sanctum',
    'genesis_thorne_x12_transform',
    'genesis_ascendant_purge_reveal',
    'genesis_ending_continue_survival',
  ];
  const jianAbsentWhereExcluded =
    !sawJianInThorneReveal &&
    jianExcludedSeqs.every((id) => CINEMATIC_SEQUENCES[id].shots.every((s) => !s.jian?.visible));

  let sawJianInEndingFinale = false;
  let jianHiddenAfterEnding = false;
  const dirEnding = new CinematicDirector({
    onEnvironmentFrame: (env) => {
      if (env.active && env.jianFrame?.visible) sawJianInEndingFinale = true;
      if (!env.active) jianHiddenAfterEnding = env.jianFrame === null;
    },
  });
  dirEnding.setPlayerRoster(['p1'], 'solo');
  dirEnding.playSequence('genesis_ending_complete_story');
  for (let i = 0; i < 300; i++) dirEnding.update(0.05);
  checks.jian_loca_intentional_presence = jianAbsentWhereExcluded && sawJianInEndingFinale && jianHiddenAfterEnding;

  // 2. Solo skip respects guard window & runs onComplete (never softlocks progression)
  let skipCompleted = false;
  const dir2 = new CinematicDirector({
    onComplete: (_id, skipped) => {
      skipCompleted = skipped;
    },
  });
  dir2.setPlayerRoster(['p1'], 'solo');
  dir2.playSequence('genesis_thorne_x12_transform');
  const earlySkip = dir2.requestSkip('p1');
  for (let i = 0; i < 10; i++) dir2.update(0.05);
  const validSkip = dir2.requestSkip('p1');
  checks.solo_skip_guard_and_progression = !earlySkip.skipped && validSkip.skipped && skipCompleted && !dir2.isActive();

  // 3. 4-player Co-op majority vote skip (requires 3 of 4 votes) + timeout reset
  const dir3 = new CinematicDirector();
  dir3.setPlayerRoster(['p1', 'p2', 'p3', 'p4'], 'coop');
  dir3.playSequence('genesis_vance_cell_breach_transform');
  for (let i = 0; i < 10; i++) dir3.update(0.05);
  const v1 = dir3.requestSkip('p1');
  const v2 = dir3.requestSkip('p2');
  const stillRunningAt2of4 = dir3.isActive() && !v1.skipped && !v2.skipped;
  for (let i = 0; i < 90; i++) dir3.update(0.05);
  const votesResetOnTimeout = dir3.isActive() && dir3.getSnapshot().skipVote.votes.length === 0;
  dir3.requestSkip('p1');
  dir3.requestSkip('p2');
  const v3 = dir3.requestSkip('p3');
  checks.coop_4p_majority_skip_and_timeout = stillRunningAt2of4 && votesResetOnTimeout && v3.skipped && !dir3.isActive();

  // 4. Disconnect during co-op skip vote recalculates majority safely (2 of 3 left -> skips)
  const dir4 = new CinematicDirector();
  dir4.setPlayerRoster(['p1', 'p2', 'p3', 'p4'], 'coop');
  dir4.playSequence('genesis_ending_complete_story');
  for (let i = 0; i < 10; i++) dir4.update(0.05);
  dir4.requestSkip('p1');
  dir4.requestSkip('p2');
  const dcRes = dir4.handlePlayerDisconnect('p4');
  checks.coop_disconnect_recalculates_majority = dcRes.majorityTriggered && !dir4.isActive();

  // 5. Late join syncs to authoritative elapsed time without restarting
  const dir5 = new CinematicDirector();
  dir5.setPlayerRoster(['p1', 'p2'], 'coop');
  dir5.playSequence('genesis_vance_aftermath_to_sanctum');
  for (let i = 0; i < 60; i++) dir5.update(0.05);
  const lj = dir5.handlePlayerLateJoin('p3');
  checks.coop_late_join_sync =
    lj.joinedActiveCinematic &&
    lj.sequenceId === 'genesis_vance_aftermath_to_sanctum' &&
    Math.abs(lj.elapsedSec - 3.0) < 0.05;

  // 6. All 11 sequences defined & valid (with aligned dialogue windows inside sequence duration)
  const allIds = Object.keys(CINEMATIC_SEQUENCES) as CinematicSequenceId[];
  checks.all_11_sequences_valid =
    allIds.length === 11 &&
    allIds.every((k) => {
      const s = CINEMATIC_SEQUENCES[k];
      const shotsValid = s.shots.length > 0 && s.shots[s.shots.length - 1].endSec <= s.durationSec + 0.01;
      const dlgValid = s.dialogue.length > 0 && s.dialogue.every((d) => d.startSec < d.endSec && d.endSec <= s.durationSec + 0.01);
      return s.durationSec > 0 && shotsValid && dlgValid;
    });

  const passed = Object.values(checks).every(Boolean);
  if (!passed) {
    notes.push('One or more cinematic sync checks failed: ' + JSON.stringify(checks));
  } else {
    notes.push('All 7 deterministic cinematic sync, Phase 6.7.17 intentional Jian Loca presence, Vance Cell A breach, skip-vote & late-join checks passed.');
  }
  return { passed, checks, notes };
}
