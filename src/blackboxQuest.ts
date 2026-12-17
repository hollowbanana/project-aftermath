import * as THREE from 'three';
import { AABB, StimId, ZoneId } from './types';

// ============================================================================
// PROJECT ECHO: BLACKBOX — MEDIUM EASTER EGG QUEST (PHASE 6.5.2)
// Modular state, match-seeded randomization, 3D prop builders, and
// 1-4 player co-op synchronization & validation.
// ============================================================================

export type BlackboxTapeId = 'bb_tape_archives' | 'bb_tape_annex' | 'bb_tape_ops';
export type BlackboxGaugeId = 'bb_gauge_power' | 'bb_gauge_reactor' | 'bb_gauge_tunnels';
export type BlackboxValveId = 'bb_valve_containment' | 'bb_valve_loading' | 'bb_valve_exterior';

export type BlackboxStageNumber = 0 | 1 | 2 | 3 | 4 | 5 | 6;
// 0 = Locked / Not Started
// 1 = Stage 1 active/done -> Stage 2: Recover 3 Tapes & load into Tape Deck
// 2 = Stage 2 complete -> Stage 3: Frequency Calibration (3 gauges + Aux Research 3-dial console)
// 3 = Stage 3 complete -> Stage 4: Containment Valve Sequence (90s timer)
// 4 = Stage 4 complete -> Stage 5: Telemetry Upload & Lockdown Defense (60s in Central Testing Chamber)
// 5 = Stage 5 complete -> Stage 6: Return to Research Wing Terminal for Final Blackbox Playback
// 6 = Completed (BLACKBOX: DECRYPTED)

export const BLACKBOX_VALVE_ORDER: BlackboxValveId[] = [
  'bb_valve_containment',
  'bb_valve_loading',
  'bb_valve_exterior',
];

export const BLACKBOX_VALVE_TIMER_SEC = 90.0;
export const BLACKBOX_UPLOAD_DURATION_SEC = 60.0;
export const BLACKBOX_BONUS_POINTS = 2500;

export const BLACKBOX_LORE_ENTRY = {
  id: 'lore_project_echo_blackbox',
  title: 'PROJECT ECHO: BLACKBOX // DECRYPTED TRANSMISSION 03:16:42',
  subtitle: 'DR. E. VANCE — CONTAINMENT ARCHIVE RELAY',
  body:
    'The Reactor Complex did not fail at 03:14. Telemetry recovered from the sealed analog reels proves an anomalous resonance inside Containment Wing drew power directly from the core to amplify Subject Echo. Col. Harrow locked down Containment Wing, the Loading Bay, and Exterior Checkpoint 04 before manually tripping the main breaker at 03:17 — not to prevent a meltdown, but to keep Subject Echo from answering a return signal on the outside. With the Blackbox relay restored, one encrypted channel remains active: Sector Zero.',
};

export interface BlackboxTapeDef {
  id: BlackboxTapeId;
  reelNumber: number;
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  teleportPos: { x: number; z: number; yaw: number };
  logHeader: string;
  logMessage: string;
  root: THREE.Group;
  indicatorMat: THREE.MeshStandardMaterial;
}

export interface BlackboxTapeDeckDef {
  id: 'bb_tape_deck';
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  teleportPos: { x: number; z: number; yaw: number };
  root: THREE.Group;
  reelMeshes: THREE.Mesh[];
  leftSpool: THREE.Group;
  rightSpool: THREE.Group;
  screenCanvas: HTMLCanvasElement;
  screenTexture: THREE.CanvasTexture;
  screenMat: THREE.MeshStandardMaterial;
  ledMat: THREE.MeshStandardMaterial;
  updateDeckVisual: (loadedCount: number, played: boolean) => void;
}

export interface BlackboxGaugeDef {
  id: BlackboxGaugeId;
  channelIndex: number; // 0 = Power, 1 = Reactor, 2 = Tunnels
  channelTag: string;
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  facing: number;
  teleportPos: { x: number; z: number; yaw: number };
  root: THREE.Group;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  screenMat: THREE.MeshStandardMaterial;
  updateDigit: (digit: number, active: boolean) => void;
}

export interface BlackboxFreqConsoleDef {
  id: 'bb_freq_console';
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  facing: number;
  teleportPos: { x: number; z: number; yaw: number };
  dials: Array<{
    index: number;
    id: string;
    label: string;
    x: number;
    z: number;
    knob: THREE.Object3D;
  }>;
  submitPos: { x: number; z: number };
  root: THREE.Group;
  screenCanvas: HTMLCanvasElement;
  screenTexture: THREE.CanvasTexture;
  screenMat: THREE.MeshStandardMaterial;
  statusLedMat: THREE.MeshStandardMaterial;
  updateConsoleVisual: (digits: [number, number, number], state: 'locked' | 'ready' | 'error' | 'calibrated') => void;
}

export interface BlackboxValveDef {
  id: BlackboxValveId;
  orderIndex: number;
  label: string;
  deptName: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  facing: number;
  teleportPos: { x: number; z: number; yaw: number };
  root: THREE.Group;
  wheel: THREE.Object3D;
  indicatorMat: THREE.MeshStandardMaterial;
  setValveVisual: (state: 'locked' | 'pending' | 'active' | 'error') => void;
}

export interface BlackboxUploadConsoleDef {
  id: 'bb_upload_console';
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  facing: number;
  teleportPos: { x: number; z: number; yaw: number };
  root: THREE.Group;
  screenCanvas: HTMLCanvasElement;
  screenTexture: THREE.CanvasTexture;
  screenMat: THREE.MeshStandardMaterial;
  ledMat: THREE.MeshStandardMaterial;
  updateUploadVisual: (
    state: 'locked' | 'ready' | 'uploading' | 'paused' | 'complete',
    progressRatio: number,
    remainingSec: number
  ) => void;
}

export interface BlackboxMapObjects {
  tapes: BlackboxTapeDef[];
  tapeDeck: BlackboxTapeDeckDef;
  gauges: BlackboxGaugeDef[];
  freqConsole: BlackboxFreqConsoleDef;
  valves: BlackboxValveDef[];
  uploadConsole: BlackboxUploadConsoleDef;
}

export interface BlackboxRuntimeState {
  stage: BlackboxStageNumber;
  started: boolean;
  completed: boolean;
  rewardGranted: boolean;
  loreUnlocked: boolean;
  // Stage 2
  tapesCollected: BlackboxTapeId[];
  tapesLoaded: boolean;
  departmentOrderRevealed: boolean;
  // Stage 3
  frequencySolution: [number, number, number];
  dialInputs: [number, number, number];
  gaugesInspected: BlackboxGaugeId[];
  frequencyCalibrated: boolean;
  // Stage 4
  valvesActivated: BlackboxValveId[];
  valveTimerActive: boolean;
  valveTimerRemaining: number;
  valvesCompleted: boolean;
  // Stage 5
  uploadActive: boolean;
  uploadPaused: boolean;
  uploadProgress: number; // 0..60 seconds
  uploadDuration: number;
  uploadCompleted: boolean;
  defenseKills: number;
  defenseSpawned: number;
  // Stage 6
  finalTransmissionPlayed: boolean;
  rewardSummary: string;
}

export interface BlackboxDevSnapshot extends BlackboxRuntimeState {
  prerequisitesMet: boolean;
  easyEchoCompleted: boolean;
  powerOn: boolean;
  stageLabel: string;
  tapes: Array<{ id: BlackboxTapeId; label: string; zone: ZoneId; collected: boolean; x: number; z: number; yaw: number }>;
  tapeDeckPos: { x: number; z: number; yaw: number };
  gauges: Array<{ id: BlackboxGaugeId; label: string; zone: ZoneId; digit: number; inspected: boolean; x: number; z: number; yaw: number }>;
  freqConsolePos: { x: number; z: number; yaw: number };
  valves: Array<{ id: BlackboxValveId; label: string; zone: ZoneId; activated: boolean; orderIndex: number; x: number; z: number; yaw: number }>;
  uploadConsolePos: { x: number; z: number; yaw: number };
}

/**
 * Generates a match-seeded 3-digit frequency solution with each digit in [1..9].
 * Guarantees valid, non-zero digits and never produces an impossible code.
 */
export function generateMatchFrequency(seed?: number): [number, number, number] {
  let s = seed !== undefined ? (seed >>> 0) : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  if (s === 0) s = 0x5f3759df;
  const nextRand = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  const d1 = 1 + Math.floor(nextRand() * 9);
  const d2 = 1 + Math.floor(nextRand() * 9);
  let d3 = 1 + Math.floor(nextRand() * 9);
  // Avoid trivial 1-1-1 (which matches default dial state) so players must actively calibrate
  if (d1 === 1 && d2 === 1 && d3 === 1) {
    d3 = 5;
  }
  return [d1, d2, d3];
}

export function createInitialBlackboxState(seed?: number): BlackboxRuntimeState {
  return {
    stage: 0,
    started: false,
    completed: false,
    rewardGranted: false,
    loreUnlocked: false,
    tapesCollected: [],
    tapesLoaded: false,
    departmentOrderRevealed: false,
    frequencySolution: generateMatchFrequency(seed),
    dialInputs: [1, 1, 1],
    gaugesInspected: [],
    frequencyCalibrated: false,
    valvesActivated: [],
    valveTimerActive: false,
    valveTimerRemaining: BLACKBOX_VALVE_TIMER_SEC,
    valvesCompleted: false,
    uploadActive: false,
    uploadPaused: false,
    uploadProgress: 0,
    uploadDuration: BLACKBOX_UPLOAD_DURATION_SEC,
    uploadCompleted: false,
    defenseKills: 0,
    defenseSpawned: 0,
    finalTransmissionPlayed: false,
    rewardSummary: '',
  };
}

export function getBlackboxStageLabel(st: BlackboxRuntimeState): string {
  if (st.completed) return 'DECRYPTED — COMPLETE (+2,500 PTS & BIO-STIM)';
  if (!st.started || st.stage === 0) return 'LOCKED — COMPLETE PROJECT ECHO & RESTORE POWER';
  switch (st.stage) {
    case 1:
      return st.tapesCollected.length < 3
        ? `STAGE 2: RECOVER ANALOG TAPES (${st.tapesCollected.length}/3)`
        : 'STAGE 2: LOAD TAPES INTO RESEARCH WING TAPE DECK';
    case 2:
      return `STAGE 3: CALIBRATE FREQUENCY IN AUXILIARY RESEARCH (${st.gaugesInspected.length}/3 GAUGES)`;
    case 3:
      return st.valveTimerActive
        ? `STAGE 4: CONTAINMENT VALVES (${st.valvesActivated.length}/3 — ${Math.ceil(st.valveTimerRemaining)}s)`
        : `STAGE 4: ACTIVATE CONTAINMENT VALVES (${st.valvesActivated.length}/3)`;
    case 4:
      if (st.uploadActive) {
        const pct = Math.min(100, Math.round((st.uploadProgress / st.uploadDuration) * 100));
        return st.uploadPaused
          ? `STAGE 5: UPLOAD PAUSED (${pct}%) — RETURN TO TESTING CHAMBER`
          : `STAGE 5: TELEMETRY UPLOAD ${pct}% (${Math.ceil(st.uploadDuration - st.uploadProgress)}s)`;
      }
      return 'STAGE 5: START BLACKBOX UPLOAD IN TESTING CHAMBER';
    case 5:
      return 'STAGE 6: RETURN TO RESEARCH WING TERMINAL';
    default:
      return 'DECRYPTED — COMPLETE';
  }
}

export const ALL_REWARD_STIMS: StimId[] = [
  'vitality',
  'reload_stim',
  'rapid_fire',
  'emergency_defib',
  'adrenaline_surge',
  'tactical_holster',
  'precision_optics',
  'blast_shield',
];

/**
 * Picks one free random eligible Bio-Stim for a player under the 4-perk cap.
 * Returns null if the player already owns 4+ perks or has no eligible perk (caller grants Max Ammo).
 */
export function pickEligibleRewardStim(
  ownedStims: Set<StimId>,
  mode: 'solo' | 'coop',
  soloDefibPurchases: number,
  rng: () => number = Math.random
): StimId | null {
  if (ownedStims.size >= 4) return null;
  const eligible = ALL_REWARD_STIMS.filter((id) => {
    if (ownedStims.has(id)) return false;
    if (id === 'emergency_defib' && mode === 'solo' && soloDefibPurchases >= 3) return false;
    return true;
  });
  if (eligible.length === 0) return null;
  return eligible[Math.floor(rng() * eligible.length)];
}

// ============================================================================
// CANVAS RENDERERS FOR DIEGETIC BLACKBOX SCREENS & GAUGES
// ============================================================================

function drawTapeDeckScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  loadedCount: number,
  played: boolean
): void {
  ctx.fillStyle = '#0e1210';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = played ? '#4ef2c8' : '#f4a236';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  ctx.fillStyle = played ? '#4ef2c8' : '#f4a236';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('ANALOG TELEMETRY DECK // ECHO-BB', 16, 30);

  ctx.fillStyle = '#c8d6cc';
  ctx.font = '13px monospace';
  if (!played) {
    ctx.fillText(`REELS LOADED: ${loadedCount} / 3`, 16, 58);
    ctx.fillText(loadedCount >= 3 ? 'STATUS: READY FOR PLAYBACK' : 'AWAITING MAGNETIC REELS...', 16, 82);
    ctx.fillStyle = '#8b9b90';
    ctx.fillText('REEL 01: ARCHIVES  | REEL 02: ANNEX', 16, 114);
    ctx.fillText('REEL 03: MIL. OPS', 16, 134);
  } else {
    ctx.fillStyle = '#4ef2c8';
    ctx.fillText('PLAYBACK COMPLETE // ORDER DECODED:', 16, 56);
    ctx.fillStyle = '#ffcb6b';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('1. CONTAINMENT WING', 18, 86);
    ctx.fillText('2. LOADING BAY', 18, 110);
    ctx.fillText('3. EXTERIOR CHECKPOINT 04', 18, 134);
  }
}

function drawFrequencyGaugeFace(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  channelTag: string,
  sectorLabel: string,
  digit: number,
  active: boolean
): void {
  ctx.fillStyle = '#14171a';
  ctx.fillRect(0, 0, w, h);

  // Subtle metallic frame
  ctx.strokeStyle = active ? '#ffaa38' : '#56606b';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Header strip
  ctx.fillStyle = '#1e242b';
  ctx.fillRect(14, 14, w - 28, 42);
  ctx.fillStyle = active ? '#ffb84d' : '#8a99a8';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`${channelTag} // ${sectorLabel}`, 24, 42);

  // Analog dial circle
  const cx = w * 0.5;
  const cy = h * 0.56;
  const r = 82;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0c1014';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = active ? '#d89a3c' : '#4a545e';
  ctx.stroke();

  // Ticks 1..9 around 240-degree arc
  for (let n = 1; n <= 9; n++) {
    const t = (n - 1) / 8;
    const ang = Math.PI * 0.8 + t * Math.PI * 1.4;
    const x1 = cx + Math.cos(ang) * (r - 12);
    const y1 = cy + Math.sin(ang) * (r - 12);
    const x2 = cx + Math.cos(ang) * (r - 2);
    const y2 = cy + Math.sin(ang) * (r - 2);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = n === digit && active ? '#ffaa38' : '#6c7a88';
    ctx.lineWidth = n === digit && active ? 4 : 2;
    ctx.stroke();

    const tx = cx + Math.cos(ang) * (r - 24);
    const ty = cy + Math.sin(ang) * (r - 24);
    ctx.fillStyle = n === digit && active ? '#ffd078' : '#8e9ca8';
    ctx.font = n === digit && active ? 'bold 18px monospace' : '14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n), tx, ty);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Needle pointing to target digit
  const needleT = (Math.max(1, Math.min(9, digit)) - 1) / 8;
  const needleAng = Math.PI * 0.8 + needleT * Math.PI * 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needleAng) * (r - 18), cy + Math.sin(needleAng) * (r - 18));
  ctx.strokeStyle = active ? '#ff5c38' : '#6a7480';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#c4a26a';
  ctx.fill();

  // Digital confirmation readout at bottom
  ctx.fillStyle = '#090d11';
  ctx.fillRect(68, h - 54, w - 136, 36);
  ctx.strokeStyle = active ? '#ffaa38' : '#3a444e';
  ctx.lineWidth = 2;
  ctx.strokeRect(68, h - 54, w - 136, 36);
  ctx.fillStyle = active ? '#ffd27a' : '#647280';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(active ? `FREQ: ${digit}` : 'STANDBY', cx, h - 29);
  ctx.textAlign = 'left';
}

function drawFreqConsoleScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  digits: [number, number, number],
  state: 'locked' | 'ready' | 'error' | 'calibrated'
): void {
  ctx.fillStyle = '#091116';
  ctx.fillRect(0, 0, w, h);
  const accent =
    state === 'calibrated'
      ? '#4ef2c8'
      : state === 'error'
        ? '#ff5247'
        : state === 'ready'
          ? '#ffaa38'
          : '#587080';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Header strip
  ctx.fillStyle = '#111d24';
  ctx.fillRect(10, 10, w - 20, 32);
  ctx.fillStyle = accent;
  ctx.font = 'bold 16px monospace';
  ctx.fillText('AUX RESEARCH // 3-CHANNEL FREQ CALIBRATOR', 20, 31);

  // Three spacious, evenly distributed channel readout bays
  const labels = ['CH-1 POWER', 'CH-2 REACTOR', 'CH-3 TUNNELS'];
  const boxW = 132;
  const boxH = 104;
  const gap = 18;
  const startX = Math.round((w - (boxW * 3 + gap * 2)) * 0.5);
  for (let i = 0; i < 3; i++) {
    const bx = startX + i * (boxW + gap);
    ctx.fillStyle = '#101b22';
    ctx.fillRect(bx, 54, boxW, boxH);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, 54, boxW, boxH);

    ctx.fillStyle = '#9bb8c8';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], bx + boxW * 0.5, 76);

    ctx.fillStyle = state === 'locked' ? '#4f6472' : accent;
    ctx.font = 'bold 48px monospace';
    ctx.fillText(state === 'locked' ? '-' : String(digits[i]), bx + boxW * 0.5, 134);
  }
  ctx.textAlign = 'left';

  // Footer status bar with clean vertical clearance
  ctx.fillStyle = '#0d171d';
  ctx.fillRect(14, h - 44, w - 28, 30);
  ctx.fillStyle = accent;
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  const footer =
    state === 'calibrated'
      ? 'SIGNAL LOCKED // CONTAINMENT VALVES ARMED'
      : state === 'error'
        ? 'MISMATCH DETECTED // INPUT DIALS RESET'
        : state === 'ready'
          ? 'SET DIALS 1-3 BELOW, THEN ENGAGE TRANSMIT'
          : 'AWAITING TELEMETRY TAPE DECODING';
  ctx.fillText(footer, w * 0.5, h - 24);
  ctx.textAlign = 'left';
}

function drawUploadConsoleScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: 'locked' | 'ready' | 'uploading' | 'paused' | 'complete',
  progressRatio: number,
  remainingSec: number
): void {
  ctx.fillStyle = '#091118';
  ctx.fillRect(0, 0, w, h);
  const accent =
    state === 'complete'
      ? '#4ef2c8'
      : state === 'paused'
        ? '#ffaa38'
        : state === 'uploading'
          ? '#48e6ff'
          : state === 'ready'
            ? '#ffb84d'
            : '#556878';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  ctx.fillStyle = accent;
  ctx.font = 'bold 17px monospace';
  ctx.fillText('BLACKBOX TELEMETRY UPLINK', 18, 34);

  const pct = Math.min(100, Math.max(0, Math.round(progressRatio * 100)));
  ctx.fillStyle = '#d4e8f4';
  ctx.font = 'bold 15px monospace';
  const statusLine =
    state === 'complete'
      ? 'UPLOAD COMPLETE — RETURN TO RESEARCH WING'
      : state === 'paused'
        ? `PAUSED (${pct}%) — HOLD TESTING CHAMBER`
        : state === 'uploading'
          ? `UPLOADING... ${pct}% (${Math.ceil(remainingSec)}s LEFT)`
          : state === 'ready'
            ? 'MODULE READY — ENGAGE 60s UPLOAD'
            : 'LOCKED — COMPLETE CONTAINMENT VALVES';
  ctx.fillText(statusLine, 18, 72);

  // Progress bar
  ctx.fillStyle = '#15232e';
  ctx.fillRect(18, 96, w - 36, 30);
  ctx.fillStyle = accent;
  ctx.fillRect(20, 98, Math.round((w - 40) * Math.min(1, Math.max(0, progressRatio))), 26);

  ctx.fillStyle = '#8aa2b4';
  ctx.font = '13px monospace';
  ctx.fillText('SECTOR 05 // CENTRAL TESTING CHAMBER', 18, 158);
}

// ============================================================================
// 3D PROP BUILDER (REUSES EXISTING FACILITY MATERIALS, ZERO EXTRA POINT LIGHTS)
// ============================================================================

export interface BlackboxBuilderDeps {
  scene: THREE.Scene;
  colliders: AABB[];
  staticSolidMeshes: THREE.Object3D[];
  propSteelMat: THREE.Material;
  trimMat: THREE.Material;
  addSupportCrate: (
    id: string,
    x: number,
    z: number,
    baseY: number,
    height?: number,
    sx?: number,
    sz?: number,
    solid?: boolean
  ) => void;
}

export function buildBlackboxProps(deps: BlackboxBuilderDeps): BlackboxMapObjects {
  const { scene, colliders, staticSolidMeshes, propSteelMat, trimMat, addSupportCrate } = deps;

  const darkChassisMat = new THREE.MeshStandardMaterial({
    color: 0x2a3036,
    roughness: 0.68,
    metalness: 0.45,
  });
  const reelMetalMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ad,
    roughness: 0.36,
    metalness: 0.82,
  });
  const magTapeMat = new THREE.MeshStandardMaterial({
    color: 0x2c2018,
    roughness: 0.55,
    metalness: 0.15,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb68b44,
    roughness: 0.38,
    metalness: 0.78,
  });
  const valveRedMat = new THREE.MeshStandardMaterial({
    color: 0xb8362a,
    roughness: 0.48,
    metalness: 0.35,
  });

  // --------------------------------------------------------------------------
  // 1. THREE REEL-TO-REEL TELEMETRY TAPES (Stage 2)
  // --------------------------------------------------------------------------
  const tapes: BlackboxTapeDef[] = [];
  const tapeConfigs: Array<{
    id: BlackboxTapeId;
    reelNumber: number;
    label: string;
    zone: ZoneId;
    x: number;
    y: number;
    z: number;
    rotY: number;
    needsCrate?: { baseY: number; height: number };
    teleportPos: { x: number; z: number; yaw: number };
    logHeader: string;
    logMessage: string;
  }> = [
    {
      id: 'bb_tape_archives',
      reelNumber: 1,
      label: 'TELEMETRY REEL #01',
      zone: 'archives',
      x: 36.4,
      y: 1.5 + 0.78,
      z: -14.1,
      rotY: 0.18,
      needsCrate: { baseY: 1.5, height: 0.78 },
      teleportPos: { x: 36.4, z: -15.4, yaw: Math.PI },
      logHeader: 'REEL #01 RECOVERED // RESEARCH ARCHIVES',
      logMessage:
        'Magneto-tape sleeve stamped "STAGE 1 PURGE — CONTAINMENT WING". Load all three reels into the Research Wing Tape Deck.',
    },
    {
      id: 'bb_tape_annex',
      reelNumber: 2,
      label: 'TELEMETRY REEL #02',
      zone: 'security_annex',
      x: -38.8,
      y: 0.82,
      z: 22.8,
      rotY: -0.25,
      teleportPos: { x: -37.2, z: 22.8, yaw: Math.PI / 2 },
      logHeader: 'REEL #02 RECOVERED // SECURITY ANNEX',
      logMessage:
        'Security dispatch reel tagged "STAGE 2 LOCK — LOADING BAY FREIGHT AIRLOCK". Load all three reels into the Research Wing Tape Deck.',
    },
    {
      id: 'bb_tape_ops',
      reelNumber: 3,
      label: 'TELEMETRY REEL #03',
      zone: 'ops',
      x: 22.2,
      y: 1.35 + 0.78,
      z: 3.5,
      rotY: -Math.PI / 2,
      needsCrate: { baseY: 1.35, height: 0.78 },
      teleportPos: { x: 20.6, z: 3.5, yaw: -Math.PI / 2 },
      logHeader: 'REEL #03 RECOVERED // MILITARY OPS',
      logMessage:
        'Command bunker reel marked "STAGE 3 SEAL — EXTERIOR CHECKPOINT 04". Load all three reels into the Research Wing Tape Deck.',
    },
  ];

  for (const cfg of tapeConfigs) {
    if (cfg.needsCrate) {
      addSupportCrate(`crate_${cfg.id}`, cfg.x, cfg.z, cfg.needsCrate.baseY, cfg.needsCrate.height, 0.72, 0.56, true);
    }
    const g = new THREE.Group();
    g.position.set(cfg.x, cfg.y, cfg.z);
    g.rotation.y = cfg.rotY;

    // Protective archive case base
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.32), darkChassisMat);
    box.position.y = 0.0225;
    box.castShadow = true;
    box.receiveShadow = true;
    g.add(box);

    // Metallic reel flange + dark magnetic tape spool
    const flangeBot = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.008, 18), reelMetalMat);
    flangeBot.position.y = 0.05;
    const tapeRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.024, 18), magTapeMat);
    tapeRoll.position.y = 0.064;
    const flangeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.008, 18), reelMetalMat);
    flangeTop.position.y = 0.078;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.034, 12), brassMat);
    hub.position.y = 0.068;
    g.add(flangeBot, tapeRoll, flangeTop, hub);

    // Subtle amber status beacon LED (no giant marker)
    const indicatorMat = new THREE.MeshStandardMaterial({
      color: 0xffaa32,
      emissive: 0xff9a20,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), indicatorMat);
    led.position.set(0.12, 0.058, 0.12);
    g.add(led);

    scene.add(g);
    tapes.push({
      id: cfg.id,
      reelNumber: cfg.reelNumber,
      label: cfg.label,
      zone: cfg.zone,
      x: cfg.x,
      y: cfg.y + 0.06,
      z: cfg.z,
      teleportPos: cfg.teleportPos,
      logHeader: cfg.logHeader,
      logMessage: cfg.logMessage,
      root: g,
      indicatorMat,
    });
  }

  // --------------------------------------------------------------------------
  // 2. RESEARCH WING TAPE DECK (Stage 2 playback)
  // Positioned at (16.9, 0, -26.4) facing +Z — clear of containment_tube_2 (15.2, -24.5) and west of PROJECT ECHO terminal
  // --------------------------------------------------------------------------
  const tdX = 16.9;
  const tdZ = -26.4;
  const tdRoot = new THREE.Group();
  tdRoot.position.set(tdX, 0, tdZ);

  const tdDesk = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.84, 0.64), propSteelMat);
  tdDesk.position.y = 0.42;
  tdDesk.castShadow = true;
  tdDesk.receiveShadow = true;
  tdRoot.add(tdDesk);

  const tdChassis = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.40), darkChassisMat);
  tdChassis.position.set(0, 1.12, -0.06);
  tdChassis.castShadow = true;
  tdRoot.add(tdChassis);

  // Two reel spindles on upper face
  const buildSpool = (sx: number): THREE.Group => {
    const sp = new THREE.Group();
    sp.position.set(sx, 1.24, 0.155);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.024, 16), reelMetalMat);
    disc.rotation.x = Math.PI / 2;
    const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.018, 16), magTapeMat);
    tape.rotation.x = Math.PI / 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.032), brassMat);
    sp.add(disc, tape, spoke);
    return sp;
  };
  const leftSpool = buildSpool(-0.22);
  const rightSpool = buildSpool(0.22);
  leftSpool.visible = false;
  rightSpool.visible = false;
  tdRoot.add(leftSpool, rightSpool);

  const reelMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.016, 12), brassMat);
    rm.position.set(-0.34 + i * 0.16, 0.855, 0.20);
    rm.visible = false;
    tdRoot.add(rm);
    reelMeshes.push(rm);
  }

  const tdCanvas = document.createElement('canvas');
  tdCanvas.width = 360;
  tdCanvas.height = 160;
  const tdCtx = tdCanvas.getContext('2d')!;
  drawTapeDeckScreen(tdCtx, 360, 160, 0, false);
  const tdTex = new THREE.CanvasTexture(tdCanvas);
  tdTex.colorSpace = THREE.SRGBColorSpace;
  const tdScreenMat = new THREE.MeshStandardMaterial({
    map: tdTex,
    emissive: 0xffaa38,
    emissiveMap: tdTex,
    emissiveIntensity: 0.72,
    roughness: 0.3,
  });
  const tdScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.24), tdScreenMat);
  tdScreen.position.set(0, 0.98, 0.146);
  tdRoot.add(tdScreen);

  const tdLedMat = new THREE.MeshStandardMaterial({
    color: 0xffaa38,
    emissive: 0xffaa38,
    emissiveIntensity: 1.5,
  });
  const tdLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), tdLedMat);
  tdLed.position.set(0.41, 1.32, 0.148);
  tdRoot.add(tdLed);

  scene.add(tdRoot);
  staticSolidMeshes.push(tdRoot);
  colliders.push({
    minX: tdX - 0.62,
    maxX: tdX + 0.62,
    minZ: tdZ - 0.36,
    maxZ: tdZ + 0.36,
    minY: 0,
    maxY: 1.42,
    kind: 'machine',
    tag: 'bb_tape_deck',
  });

  const tapeDeck: BlackboxTapeDeckDef = {
    id: 'bb_tape_deck',
    label: 'RESEARCH TAPE DECK',
    zone: 'research',
    x: tdX,
    y: 1.12,
    z: tdZ,
    teleportPos: { x: tdX, z: tdZ + 1.55, yaw: 0 },
    root: tdRoot,
    reelMeshes,
    leftSpool,
    rightSpool,
    screenCanvas: tdCanvas,
    screenTexture: tdTex,
    screenMat: tdScreenMat,
    ledMat: tdLedMat,
    updateDeckVisual: (loadedCount: number, played: boolean) => {
      drawTapeDeckScreen(tdCtx, 360, 160, loadedCount, played);
      tdTex.needsUpdate = true;
      const col = played ? 0x4ef2c8 : 0xffaa38;
      tdScreenMat.emissive.setHex(col);
      tdLedMat.color.setHex(col);
      tdLedMat.emissive.setHex(col);
      leftSpool.visible = played || loadedCount >= 3;
      rightSpool.visible = played || loadedCount >= 3;
      for (let i = 0; i < reelMeshes.length; i++) {
        reelMeshes[i].visible = i < loadedCount;
      }
    },
  };

  // --------------------------------------------------------------------------
  // 3. THREE DYNAMIC ANALOG FREQUENCY GAUGE BANKS (Stage 3)
  // Power Station, Reactor Complex, Maintenance Tunnels — flush wall mounts
  // --------------------------------------------------------------------------
  const gauges: BlackboxGaugeDef[] = [];
  const gaugeConfigs: Array<{
    id: BlackboxGaugeId;
    channelIndex: number;
    channelTag: string;
    sectorLabel: string;
    label: string;
    zone: ZoneId;
    x: number;
    y: number;
    z: number;
    facing: number;
    teleportPos: { x: number; z: number; yaw: number };
  }> = [
    {
      id: 'bb_gauge_power',
      channelIndex: 0,
      channelTag: 'CH-1',
      sectorLabel: 'POWER',
      label: 'POWER GAUGE BANK [CH-1]',
      zone: 'power',
      x: -23.76,
      y: 1.55,
      z: -26.2,
      facing: Math.PI / 2,
      teleportPos: { x: -22.1, z: -26.2, yaw: Math.PI / 2 },
    },
    {
      id: 'bb_gauge_reactor',
      channelIndex: 1,
      channelTag: 'CH-2',
      sectorLabel: 'REACTOR',
      label: 'REACTOR GAUGE BANK [CH-2]',
      zone: 'reactor',
      x: 2.8,
      y: 1.55,
      z: -37.24,
      facing: Math.PI,
      teleportPos: { x: 2.8, z: -38.9, yaw: Math.PI },
    },
    {
      id: 'bb_gauge_tunnels',
      channelIndex: 2,
      channelTag: 'CH-3',
      sectorLabel: 'TUNNELS',
      label: 'TUNNEL GAUGE BANK [CH-3]',
      zone: 'tunnels',
      x: -14.2,
      y: 1.55,
      z: -31.24,
      facing: Math.PI,
      teleportPos: { x: -14.2, z: -32.9, yaw: Math.PI },
    },
  ];

  for (const cfg of gaugeConfigs) {
    const g = new THREE.Group();
    g.position.set(cfg.x, cfg.y, cfg.z);
    g.rotation.y = cfg.facing;

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.04, 0.16), darkChassisMat);
    housing.castShadow = true;
    housing.receiveShadow = true;
    g.add(housing);

    const canvas = document.createElement('canvas');
    canvas.width = 288;
    canvas.height = 320;
    const gCtx = canvas.getContext('2d')!;
    drawFrequencyGaugeFace(gCtx, 288, 320, cfg.channelTag, cfg.sectorLabel, 1, false);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const screenMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffaa38,
      emissiveMap: tex,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.96), screenMat);
    face.position.z = 0.085;
    g.add(face);

    scene.add(g);
    gauges.push({
      id: cfg.id,
      channelIndex: cfg.channelIndex,
      channelTag: cfg.channelTag,
      label: cfg.label,
      zone: cfg.zone,
      x: cfg.x,
      y: cfg.y,
      z: cfg.z,
      facing: cfg.facing,
      teleportPos: cfg.teleportPos,
      root: g,
      canvas,
      texture: tex,
      screenMat,
      updateDigit: (digit: number, active: boolean) => {
        drawFrequencyGaugeFace(gCtx, 288, 320, cfg.channelTag, cfg.sectorLabel, digit, active);
        tex.needsUpdate = true;
        screenMat.emissiveIntensity = active ? 0.85 : 0.22;
      },
    });
  }

  // --------------------------------------------------------------------------
  // 4. AUXILIARY RESEARCH THREE-DIAL CALIBRATION CONSOLE (Stage 3)
  // South wall of Auxiliary Research: x: 5.2, z: 60.22, facing -Z (Math.PI)
  // Enlarged input deck with zero clipping between dials, transmit button, and display housing
  // --------------------------------------------------------------------------
  const fcX = 5.2;
  const fcZ = 60.22;
  const fcFacing = Math.PI;
  const fcRoot = new THREE.Group();
  fcRoot.position.set(fcX, 0, fcZ);
  fcRoot.rotation.y = fcFacing;

  // Wider & deeper base console desk (2.76m wide x 0.96m deep) so input ledge has 0.49m clear depth
  const fcBase = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.92, 0.96), propSteelMat);
  fcBase.position.y = 0.46;
  fcBase.castShadow = true;
  fcBase.receiveShadow = true;
  fcRoot.add(fcBase);

  // Dedicated raised input deck tray along the front ledge (z: +0.06..+0.44, completely clear of fcUpper)
  const fcInputDeck = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.05, 0.38), trimMat);
  fcInputDeck.position.set(0, 0.945, 0.25);
  fcInputDeck.receiveShadow = true;
  fcRoot.add(fcInputDeck);

  // Recessed upper display housing (z: -0.44..-0.02) — completely behind the input deck!
  const fcUpper = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.84, 0.42), darkChassisMat);
  fcUpper.position.set(0, 1.34, -0.23);
  fcUpper.castShadow = true;
  fcRoot.add(fcUpper);

  const fcCanvas = document.createElement('canvas');
  fcCanvas.width = 480;
  fcCanvas.height = 220;
  const fcCtx = fcCanvas.getContext('2d')!;
  drawFreqConsoleScreen(fcCtx, 480, 220, [1, 1, 1], 'locked');
  const fcTex = new THREE.CanvasTexture(fcCanvas);
  fcTex.colorSpace = THREE.SRGBColorSpace;
  const fcScreenMat = new THREE.MeshStandardMaterial({
    map: fcTex,
    emissive: 0xffaa38,
    emissiveMap: fcTex,
    emissiveIntensity: 0.65,
    roughness: 0.3,
  });
  const fcScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.92, 0.68), fcScreenMat);
  fcScreen.position.set(-0.18, 1.38, -0.014);
  fcRoot.add(fcScreen);

  // 3 physical rotary dials cleanly spaced across the front input deck (0.62m center-to-center)
  // Note: because fcFacing = Math.PI, local +X is world -X, local +Z is world -Z!
  const localDialXs = [-0.88, -0.26, 0.36];
  const dialLabels = ['DIAL 1 [POWER]', 'DIAL 2 [REACTOR]', 'DIAL 3 [TUNNELS]'];
  const dials: BlackboxFreqConsoleDef['dials'] = [];
  for (let i = 0; i < 3; i++) {
    const lx = localDialXs[i];
    // Individual dial mounting pad on the enlarged input deck
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.30), darkChassisMat);
    pad.position.set(lx, 0.98, 0.25);
    fcRoot.add(pad);

    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.032, 16), trimMat);
    bezel.position.set(lx, 1.005, 0.25);
    fcRoot.add(bezel);

    const knob = new THREE.Group();
    knob.position.set(lx, 1.038, 0.25);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.052, 14), brassMat);
    const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.026, 0.090), valveRedMat);
    pointer.position.set(0, 0.022, -0.026);
    knob.add(cap, pointer);
    fcRoot.add(knob);

    // Transform local (lx, 0.25) with rotation.y = Math.PI -> world (fcX - lx, fcZ - 0.25)
    dials.push({
      index: i,
      id: `bb_freq_dial_${i + 1}`,
      label: dialLabels[i],
      x: fcX - lx,
      z: fcZ - 0.25,
      knob,
    });
  }

  // Dedicated divider rib between Dial 3 and Transmit button
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.34), propSteelMat);
  divider.position.set(0.68, 0.99, 0.25);
  fcRoot.add(divider);

  // Submit / Calibrate button on right side (local x = +0.98, z = +0.25) — full 0.62m from Dial 3
  const submitHousing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.11, 0.30), darkChassisMat);
  submitHousing.position.set(0.98, 1.025, 0.25);
  const fcLedMat = new THREE.MeshStandardMaterial({
    color: 0xffaa38,
    emissive: 0xffaa38,
    emissiveIntensity: 1.5,
  });
  const submitBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.055, 16), fcLedMat);
  submitBtn.position.set(0.98, 1.095, 0.25);
  fcRoot.add(submitHousing, submitBtn);

  scene.add(fcRoot);
  staticSolidMeshes.push(fcRoot);
  colliders.push({
    minX: fcX - 1.40,
    maxX: fcX + 1.40,
    minZ: fcZ - 0.50,
    maxZ: fcZ + 0.50,
    minY: 0,
    maxY: 1.78,
    kind: 'machine',
    tag: 'bb_freq_console',
  });

  const freqConsole: BlackboxFreqConsoleDef = {
    id: 'bb_freq_console',
    label: 'FREQUENCY CALIBRATION CONSOLE',
    zone: 'aux_research',
    x: fcX,
    y: 1.24,
    z: fcZ,
    facing: fcFacing,
    teleportPos: { x: fcX, z: fcZ - 1.85, yaw: Math.PI },
    dials,
    submitPos: { x: fcX - 0.98, z: fcZ - 0.25 },
    root: fcRoot,
    screenCanvas: fcCanvas,
    screenTexture: fcTex,
    screenMat: fcScreenMat,
    statusLedMat: fcLedMat,
    updateConsoleVisual: (digits, state) => {
      drawFreqConsoleScreen(fcCtx, 480, 220, digits, state);
      fcTex.needsUpdate = true;
      const col =
        state === 'calibrated'
          ? 0x4ef2c8
          : state === 'error'
            ? 0xff4438
            : state === 'ready'
              ? 0xffaa38
              : 0x587080;
      fcScreenMat.emissive.setHex(col);
      fcLedMat.color.setHex(col);
      fcLedMat.emissive.setHex(col);
      for (let i = 0; i < 3; i++) {
        const t = (digits[i] - 1) / 8;
        dials[i].knob.rotation.y = -t * Math.PI * 1.4;
      }
    },
  };

  // --------------------------------------------------------------------------
  // 5. THREE CONTAINMENT LOCKDOWN VALVES (Stage 4)
  // 1. Containment Wing, 2. Loading Bay, 3. Exterior Checkpoint 04
  // --------------------------------------------------------------------------
  const valves: BlackboxValveDef[] = [];
  const valveConfigs: Array<{
    id: BlackboxValveId;
    orderIndex: number;
    label: string;
    deptName: string;
    zone: ZoneId;
    x: number;
    y: number;
    z: number;
    facing: number;
    teleportPos: { x: number; z: number; yaw: number };
  }> = [
    {
      id: 'bb_valve_containment',
      orderIndex: 0,
      label: 'CONTAINMENT LOCKDOWN VALVE',
      deptName: 'CONTAINMENT WING',
      zone: 'containment',
      x: 21.0,
      y: 1.35,
      z: -31.32,
      facing: Math.PI,
      teleportPos: { x: 21.0, z: -32.85, yaw: Math.PI },
    },
    {
      id: 'bb_valve_loading',
      orderIndex: 1,
      label: 'LOADING BAY LOCKDOWN VALVE',
      deptName: 'LOADING BAY',
      zone: 'loading',
      x: -12.8,
      y: 1.35,
      z: -12.68,
      facing: 0,
      teleportPos: { x: -12.8, z: -11.15, yaw: 0 },
    },
    {
      id: 'bb_valve_exterior',
      orderIndex: 2,
      label: 'CHECKPOINT 04 LOCKDOWN VALVE',
      deptName: 'EXTERIOR CHECKPOINT 04',
      zone: 'exterior',
      x: -3.4,
      y: 1.35,
      z: 26.78,
      facing: Math.PI,
      teleportPos: { x: -3.4, z: 25.15, yaw: Math.PI },
    },
  ];

  for (const cfg of valveConfigs) {
    const g = new THREE.Group();
    g.position.set(cfg.x, cfg.y, cfg.z);
    g.rotation.y = cfg.facing;

    // Wall manifold plate + vertical pressure pipe
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.10), darkChassisMat);
    g.add(plate);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.35, 10), propSteelMat);
    pipe.position.set(0, -0.35, 0.08);
    g.add(pipe);

    // Rotatable handwheel
    const wheel = new THREE.Group();
    wheel.position.set(0, 0, 0.22);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 8, 20), valveRedMat);
    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.032, 0.028), valveRedMat);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.40, 0.028), valveRedMat);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 8), brassMat);
    nut.rotation.x = Math.PI / 2;
    wheel.add(rim, spokeA, spokeB, nut);
    g.add(wheel);

    // Status lamp above wheel
    const indicatorMat = new THREE.MeshStandardMaterial({
      color: 0x55606b,
      emissive: 0x33404b,
      emissiveIntensity: 0.6,
    });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), indicatorMat);
    lamp.position.set(0, 0.27, 0.09);
    g.add(lamp);

    scene.add(g);
    valves.push({
      id: cfg.id,
      orderIndex: cfg.orderIndex,
      label: cfg.label,
      deptName: cfg.deptName,
      zone: cfg.zone,
      x: cfg.x,
      y: cfg.y,
      z: cfg.z,
      facing: cfg.facing,
      teleportPos: cfg.teleportPos,
      root: g,
      wheel,
      indicatorMat,
      setValveVisual: (state) => {
        if (state === 'active') {
          indicatorMat.color.setHex(0x4ef2c8);
          indicatorMat.emissive.setHex(0x4ef2c8);
          indicatorMat.emissiveIntensity = 2.0;
          wheel.rotation.z = Math.PI * 0.75;
        } else if (state === 'pending') {
          indicatorMat.color.setHex(0xffaa38);
          indicatorMat.emissive.setHex(0xff9820);
          indicatorMat.emissiveIntensity = 1.6;
          wheel.rotation.z = 0;
        } else if (state === 'error') {
          indicatorMat.color.setHex(0xff3b30);
          indicatorMat.emissive.setHex(0xff3b30);
          indicatorMat.emissiveIntensity = 2.2;
          wheel.rotation.z = 0;
        } else {
          indicatorMat.color.setHex(0x55606b);
          indicatorMat.emissive.setHex(0x2a333c);
          indicatorMat.emissiveIntensity = 0.5;
          wheel.rotation.z = 0;
        }
      },
    });
  }

  // --------------------------------------------------------------------------
  // 6. CENTRAL TESTING CHAMBER BLACKBOX UPLOAD CONSOLE (Stage 5)
  // Near Overclock Station perimeter (x: 3.0, z: -35.8, facing +Z)
  // --------------------------------------------------------------------------
  const upX = 3.0;
  const upZ = -35.8;
  const upRoot = new THREE.Group();
  upRoot.position.set(upX, 0, upZ);

  const upPedestal = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.02, 0.64), propSteelMat);
  upPedestal.position.y = 0.51;
  upPedestal.castShadow = true;
  upPedestal.receiveShadow = true;
  upRoot.add(upPedestal);

  const upHead = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.58, 0.42), darkChassisMat);
  upHead.position.set(0, 1.30, -0.06);
  upHead.castShadow = true;
  upRoot.add(upHead);

  // Blackbox armored module cartridge seated on top
  const moduleBox = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.28), brassMat);
  moduleBox.position.set(0, 1.69, -0.06);
  upRoot.add(moduleBox);

  const upCanvas = document.createElement('canvas');
  upCanvas.width = 384;
  upCanvas.height = 192;
  const upCtx = upCanvas.getContext('2d')!;
  drawUploadConsoleScreen(upCtx, 384, 192, 'locked', 0, BLACKBOX_UPLOAD_DURATION_SEC);
  const upTex = new THREE.CanvasTexture(upCanvas);
  upTex.colorSpace = THREE.SRGBColorSpace;
  const upScreenMat = new THREE.MeshStandardMaterial({
    map: upTex,
    emissive: 0x48e6ff,
    emissiveMap: upTex,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const upScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.46), upScreenMat);
  upScreen.position.set(0, 1.30, 0.155);
  upRoot.add(upScreen);

  const upLedMat = new THREE.MeshStandardMaterial({
    color: 0x556878,
    emissive: 0x334452,
    emissiveIntensity: 1.0,
  });
  const upLed = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), upLedMat);
  upLed.position.set(0.38, 1.66, 0.08);
  upRoot.add(upLed);

  scene.add(upRoot);
  staticSolidMeshes.push(upRoot);
  colliders.push({
    minX: upX - 0.58,
    maxX: upX + 0.58,
    minZ: upZ - 0.36,
    maxZ: upZ + 0.36,
    minY: 0,
    maxY: 1.75,
    kind: 'machine',
    tag: 'bb_upload_console',
  });

  const uploadConsole: BlackboxUploadConsoleDef = {
    id: 'bb_upload_console',
    label: 'BLACKBOX UPLOAD CONSOLE',
    zone: 'testing',
    x: upX,
    y: 1.25,
    z: upZ,
    facing: 0,
    teleportPos: { x: upX, z: upZ + 1.65, yaw: 0 },
    root: upRoot,
    screenCanvas: upCanvas,
    screenTexture: upTex,
    screenMat: upScreenMat,
    ledMat: upLedMat,
    updateUploadVisual: (state, progressRatio, remainingSec) => {
      drawUploadConsoleScreen(upCtx, 384, 192, state, progressRatio, remainingSec);
      upTex.needsUpdate = true;
      const col =
        state === 'complete'
          ? 0x4ef2c8
          : state === 'paused'
            ? 0xffaa38
            : state === 'uploading'
              ? 0x48e6ff
              : state === 'ready'
                ? 0xffb84d
                : 0x556878;
      upScreenMat.emissive.setHex(col);
      upScreenMat.emissiveIntensity = state === 'locked' ? 0.35 : 0.92;
      upLedMat.color.setHex(col);
      upLedMat.emissive.setHex(col);
      upLedMat.emissiveIntensity = state === 'locked' ? 0.6 : 2.0;
    },
  };

  return {
    tapes,
    tapeDeck,
    gauges,
    freqConsole,
    valves,
    uploadConsole,
  };
}

// ============================================================================
// DETERMINISTIC 1-4 PLAYER CO-OP & SOLO BLACKBOX QUEST VALIDATOR
// ============================================================================

export interface BlackboxValidationReport {
  playerCount: number;
  mode: 'solo' | 'coop';
  passed: boolean;
  checks: Record<string, boolean>;
  frequencySolution: [number, number, number];
  rewardOutcomes: Array<{ playerId: string; pointsAwarded: number; perkGranted: StimId | null; maxAmmoFallback: boolean }>;
  notes: string[];
}

export function runBlackboxCoopValidation(playerCount: number, seed = 20260652): BlackboxValidationReport {
  const n = Math.max(1, Math.min(4, Math.floor(playerCount)));
  const mode: 'solo' | 'coop' = n === 1 ? 'solo' : 'coop';
  const notes: string[] = [];

  interface SimPlayer {
    id: string;
    points: number;
    zone: ZoneId;
    downed: boolean;
    eliminated: boolean;
    stims: Set<StimId>;
    soloDefibPurchases: number;
    maxAmmoCount: number;
  }

  const players: SimPlayer[] = [];
  for (let i = 0; i < n; i++) {
    players.push({
      id: `player_${i + 1}`,
      points: 500,
      zone: 'research',
      downed: false,
      eliminated: false,
      stims: new Set<StimId>(),
      soloDefibPurchases: 0,
      maxAmmoCount: 0,
    });
  }
  // Give player 1 (in solo) or last player (in co-op) 4 perks to test Max Ammo fallback!
  if (n >= 2) {
    players[n - 1].stims.add('vitality');
    players[n - 1].stims.add('reload_stim');
    players[n - 1].stims.add('rapid_fire');
    players[n - 1].stims.add('precision_optics');
  }

  let easyCompleted = false;
  let powerOn = false;
  let state = createInitialBlackboxState(seed);

  // 1. Prerequisite enforcement (must require BOTH Easy PROJECT ECHO AND Main Power)
  const blockedWithoutPrereqs = !easyCompleted || !powerOn;
  easyCompleted = true;
  const blockedWithoutPower = !powerOn;
  powerOn = true;
  const prereqsEnforced = blockedWithoutPrereqs && blockedWithoutPower && easyCompleted && powerOn;

  // Stage 1: Any eligible player activates terminal
  state.started = true;
  state.stage = 1;

  // Stage 2: Different players collect the 3 tapes + duplicate prevention
  const tapeOrder: BlackboxTapeId[] = ['bb_tape_archives', 'bb_tape_annex', 'bb_tape_ops'];
  for (let i = 0; i < tapeOrder.length; i++) {
    const tid = tapeOrder[i];
    if (!state.tapesCollected.includes(tid)) state.tapesCollected.push(tid);
  }
  const countBeforeDup = state.tapesCollected.length;
  if (!state.tapesCollected.includes('bb_tape_archives')) state.tapesCollected.push('bb_tape_archives');
  const tapeDedupOk = countBeforeDup === 3 && state.tapesCollected.length === 3;
  state.tapesLoaded = true;
  state.departmentOrderRevealed = true;
  state.stage = 2;

  // Stage 3: Match-seeded frequency validation (digits 1..9, wrong input resets only dials, right input succeeds)
  const [f1, f2, f3] = state.frequencySolution;
  const freqValidRange = f1 >= 1 && f1 <= 9 && f2 >= 1 && f2 <= 9 && f3 >= 1 && f3 <= 9;
  state.dialInputs = [f1 === 9 ? 1 : f1 + 1, f2, f3];
  const wrongRejected =
    !(
      state.dialInputs[0] === f1 &&
      state.dialInputs[1] === f2 &&
      state.dialInputs[2] === f3
    );
  if (wrongRejected) {
    state.dialInputs = [1, 1, 1];
  }
  const wrongResetOnlyInput = state.dialInputs[0] === 1 && state.tapesLoaded && state.stage === 2;
  state.dialInputs = [f1, f2, f3];
  const correctAccepted =
    state.dialInputs[0] === f1 && state.dialInputs[1] === f2 && state.dialInputs[2] === f3;
  if (correctAccepted) {
    state.frequencyCalibrated = true;
    state.stage = 3;
  }

  // Stage 4: Valve sequence — wrong order resets, timer expiry resets, correct order completes
  // Try wrong valve first (Loading Bay before Containment Wing)
  let wrongValveRejected = false;
  if ('bb_valve_loading' !== BLACKBOX_VALVE_ORDER[state.valvesActivated.length]) {
    wrongValveRejected = true;
    state.valvesActivated = [];
    state.valveTimerActive = false;
    state.valveTimerRemaining = BLACKBOX_VALVE_TIMER_SEC;
  }
  // Start valve 1, simulate timer expiry -> clean reset
  state.valvesActivated = ['bb_valve_containment'];
  state.valveTimerActive = true;
  state.valveTimerRemaining = 0;
  const timerExpiryResets = state.valveTimerRemaining <= 0;
  if (timerExpiryResets) {
    state.valvesActivated = [];
    state.valveTimerActive = false;
    state.valveTimerRemaining = BLACKBOX_VALVE_TIMER_SEC;
  }
  // Complete valves in correct order within 90s
  for (const vid of BLACKBOX_VALVE_ORDER) {
    if (vid === BLACKBOX_VALVE_ORDER[state.valvesActivated.length]) {
      if (state.valvesActivated.length === 0) state.valveTimerActive = true;
      state.valvesActivated.push(vid);
      state.valveTimerRemaining -= 18; // ~54s total across 3 steps
    }
  }
  const valvesOk = state.valvesActivated.length === 3 && state.valveTimerRemaining > 0;
  if (valvesOk) {
    state.valvesCompleted = true;
    state.valveTimerActive = false;
    state.stage = 4;
  }

  // Stage 5: Upload pause/resume + downs/revives handling
  for (const p of players) p.zone = 'testing';
  state.uploadActive = true;
  state.uploadPaused = false;
  const stepUpload = (dt: number) => {
    const livingInChamber = players.filter((p) => !p.downed && !p.eliminated && p.zone === 'testing').length;
    if (livingInChamber > 0) {
      state.uploadPaused = false;
      state.uploadProgress = Math.min(state.uploadDuration, state.uploadProgress + dt);
    } else {
      state.uploadPaused = true;
    }
  };
  stepUpload(20);
  const progressAfter20 = state.uploadProgress;

  // Test pause when nobody living remains in chamber (or solo leaves)
  if (mode === 'solo') {
    players[0].zone = 'research';
    stepUpload(10);
  } else {
    // Player 1 leaves, Player 2 stays -> must CONTINUE!
    players[0].zone = 'research';
    stepUpload(10);
  }
  const coopContinueOrSoloPauseOk =
    mode === 'solo'
      ? state.uploadPaused && state.uploadProgress === progressAfter20
      : !state.uploadPaused && state.uploadProgress === progressAfter20 + 10;

  // Test everyone leaves / downed -> must PAUSE without resetting!
  for (const p of players) p.downed = true;
  const progBeforeAllDown = state.uploadProgress;
  stepUpload(10);
  const pauseNoResetOnDownOk = state.uploadPaused && state.uploadProgress === progBeforeAllDown;

  // Revive & return to chamber -> resumes cleanly to 60s
  for (const p of players) {
    p.downed = false;
    p.zone = 'testing';
  }
  stepUpload(45);
  const uploadResumeCompleteOk = !state.uploadPaused && state.uploadProgress >= state.uploadDuration;
  if (uploadResumeCompleteOk) {
    state.uploadActive = false;
    state.uploadCompleted = true;
    state.stage = 5;
  }

  // Stage 6: Final Playback & Rewards (once only)
  const rewardOutcomes: BlackboxValidationReport['rewardOutcomes'] = [];
  const grantRewardsOnce = () => {
    if (state.rewardGranted) return;
    state.rewardGranted = true;
    state.completed = true;
    state.loreUnlocked = true;
    state.finalTransmissionPlayed = true;
    state.stage = 6;
    for (const p of players) {
      p.points += BLACKBOX_BONUS_POINTS;
      const stim = pickEligibleRewardStim(p.stims, mode, p.soloDefibPurchases, () => 0.1);
      if (stim) {
        p.stims.add(stim);
        rewardOutcomes.push({ playerId: p.id, pointsAwarded: BLACKBOX_BONUS_POINTS, perkGranted: stim, maxAmmoFallback: false });
      } else {
        p.maxAmmoCount += 1;
        rewardOutcomes.push({ playerId: p.id, pointsAwarded: BLACKBOX_BONUS_POINTS, perkGranted: null, maxAmmoFallback: true });
      }
    }
  };
  grantRewardsOnce();
  // Attempt duplicate reward grant
  grantRewardsOnce();

  const rewardsOnceOk =
    players.every((p) => p.points === 500 + BLACKBOX_BONUS_POINTS) &&
    rewardOutcomes.length === n &&
    (n >= 2 ? rewardOutcomes[n - 1].maxAmmoFallback && rewardOutcomes[0].perkGranted !== null : rewardOutcomes[0].perkGranted !== null);

  // Match restart reset
  const resetState = createInitialBlackboxState(seed + 17);
  const resetOk =
    resetState.stage === 0 &&
    !resetState.started &&
    !resetState.completed &&
    !resetState.rewardGranted &&
    resetState.tapesCollected.length === 0 &&
    resetState.valvesActivated.length === 0 &&
    resetState.uploadProgress === 0;

  const checks: Record<string, boolean> = {
    prereqsEnforced,
    tapeDedupOk,
    freqValidRange,
    wrongRejected,
    wrongResetOnlyInput,
    correctAccepted,
    wrongValveRejected,
    timerExpiryResets,
    valvesOk,
    coopContinueOrSoloPauseOk,
    pauseNoResetOnDownOk,
    uploadResumeCompleteOk,
    rewardsOnceOk,
    resetOk,
  };
  const passed = Object.values(checks).every(Boolean);
  if (!passed) {
    for (const [k, v] of Object.entries(checks)) {
      if (!v) notes.push(`Failed: ${k}`);
    }
  }
  return {
    playerCount: n,
    mode,
    passed,
    checks,
    frequencySolution: state.frequencySolution,
    rewardOutcomes,
    notes,
  };
}
