import { CaptionEntry, CaptionSpeakerId } from './captionSystem';
import { GraphicsPresetId } from './types';

/**
 * PROJECT AFTERMATH — PHASE 6.7.14
 * DEDICATED LOADING SCREEN & STAGED INITIALIZATION COORDINATOR
 *
 * - Represents honest, measurable initialization stages (zero fake percentages, zero artificial delays).
 * - Spreads heavy match-start work across animation frames (colliders/navgrid, arsenal/viewmodels,
 *   WebGL2 shader compileAsync + priming draw, containment reset) to eliminate Start stutter.
 * - Presents original atmospheric dialogue from Dr. Aris Thorne, Vance, or Julian via the unified
 *   CaptionSystem, alongside Site-09 lore fragments and tactical tips.
 * - Releases temporary loading references cleanly after gameplay begins.
 */

export interface LoadingStageTask {
  id: string;
  label: string;
  weight: number;
  run: () => void | Promise<void>;
}

export interface LoadingDialogueLine {
  id: string;
  speaker: CaptionSpeakerId;
  speakerName: string;
  text: string;
  durationSec: number;
}

export interface LoadingStateSnapshot {
  active: boolean;
  progress: number; // 0..1 honest completed weight ratio
  indeterminate: boolean;
  stageLabel: string;
  completedStages: string[];
  mapName: string;
  modeLabel: string;
  tipText: string;
  dialogueId: string | null;
  lastLoadDurationMs: number;
  shadersWarmed: boolean;
}

export const SITE09_LOADING_TIPS: readonly string[] = [
  'RESTORE MAIN POWER IN THE UNDERGROUND POWER STATION TO UNLOCK BIO-STIM DISPENSERS AND HEAVY BULKHEADS.',
  'REPAIRING BREACHED WINDOWS EARNS EARLY POINTS AND DELAYS FLANKING WAVES INSIDE THE STARTING LABORATORY.',
  'THE ORDNANCE LOCKER ROTATES BETWEEN SECTORS — WATCH FOR THE VERTICAL SIGNAL COLUMN AFTER RELOCATION.',
  'AIM FOR CRITICAL HEADSHOTS TO CONSERVE AMMUNITION AND MAXIMIZE POINT YIELD IN EARLY ROUNDS.',
  'PRESS [J] TO OPEN THE QUEST JOURNAL OR [H] TO CYCLE THE PROGRESSIVE 3-TIER INVESTIGATION HINTS.',
  'SUB-LEVEL ZERO REMAINS SEALED UNTIL ARCHIVAL TELEMETRY FROM RESEARCH WING IS RECONSTRUCTED.',
];

export const SITE09_LOADING_DIALOGUES: readonly LoadingDialogueLine[] = [
  {
    id: 'load_thorne_01',
    speaker: 'THORNE',
    speakerName: 'THORNE',
    text: 'The containment systems were never designed to hold this. When the breakers trip, seal the upper wings and let the lattice settle.',
    durationSec: 5.4,
  },
  {
    id: 'load_julian_01',
    speaker: 'JULIAN',
    speakerName: 'JULIAN',
    text: 'If you are hearing this on the emergency band, stay out of the dark corridors until Main Power is back online. Site-09 is still awake.',
    durationSec: 5.4,
  },
  {
    id: 'load_vance_01',
    speaker: 'VANCE',
    speakerName: 'VANCE',
    text: 'We pulled the primary breakers at 03:17 for a reason. Keep your weapon up, watch the perimeter windows, and do not trust the intercom.',
    durationSec: 5.4,
  },
  {
    id: 'load_thorne_02',
    speaker: 'THORNE',
    speakerName: 'THORNE',
    text: 'Every sector in this facility was calibrated for controlled observation. Your arrival simply introduces an unscheduled variable.',
    durationSec: 5.4,
  },
];

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 16);
    }
  });
}

export class LoadingScreenController {
  private elRoot: HTMLElement | null = null;
  private elMapName: HTMLElement | null = null;
  private elModeLabel: HTMLElement | null = null;
  private elPresetBadge: HTMLElement | null = null;
  private elStageLabel: HTMLElement | null = null;
  private elProgressFill: HTMLElement | null = null;
  private elProgressTrack: HTMLElement | null = null;
  private elProgressMeta: HTMLElement | null = null;
  private elTipText: HTMLElement | null = null;

  private active = false;
  private progress = 0;
  private indeterminate = false;
  private stageLabel = 'STANDBY';
  private completedStages: string[] = [];
  private mapName = 'SITE 09 // UNDERGROUND RESEARCH FACILITY';
  private modeLabel = 'SOLO SURVIVAL PROTOCOL';
  private tipText = SITE09_LOADING_TIPS[0];
  private dialogueId: string | null = null;
  private lastLoadDurationMs = 0;
  private shadersWarmed = false;
  private launchCount = 0;

  constructor() {
    this.bindDom();
  }

  public bindDom(): void {
    this.elRoot = document.getElementById('loading-screen');
    this.elMapName = document.getElementById('loading-map-name');
    this.elModeLabel = document.getElementById('loading-mode-label');
    this.elPresetBadge = document.getElementById('loading-preset-badge');
    this.elStageLabel = document.getElementById('loading-stage-label');
    this.elProgressFill = document.getElementById('loading-progress-fill');
    this.elProgressTrack = document.getElementById('loading-progress-track');
    this.elProgressMeta = document.getElementById('loading-progress-meta');
    this.elTipText = document.getElementById('loading-tip-text');
  }

  public isActive(): boolean {
    return this.active;
  }

  public markShadersWarmed(): void {
    this.shadersWarmed = true;
  }

  public isShadersWarmed(): boolean {
    return this.shadersWarmed;
  }

  public getSnapshot(): LoadingStateSnapshot {
    return {
      active: this.active,
      progress: this.progress,
      indeterminate: this.indeterminate,
      stageLabel: this.stageLabel,
      completedStages: [...this.completedStages],
      mapName: this.mapName,
      modeLabel: this.modeLabel,
      tipText: this.tipText,
      dialogueId: this.dialogueId,
      lastLoadDurationMs: this.lastLoadDurationMs,
      shadersWarmed: this.shadersWarmed,
    };
  }

  public pickOpeningDialogue(): CaptionEntry {
    const line = SITE09_LOADING_DIALOGUES[this.launchCount % SITE09_LOADING_DIALOGUES.length];
    this.dialogueId = line.id;
    return {
      id: line.id,
      speaker: line.speaker,
      speakerName: line.speakerName,
      text: line.text,
      durationSec: line.durationSec,
      context: 'loading',
      priority: 2,
    };
  }

  /**
   * Runs measurable staged loading tasks across animation frames without blocking the UI thread
   * and without injecting any artificial delays.
   */
  public async runStagedLoad(opts: {
    mapName: string;
    modeLabel: string;
    preset: GraphicsPresetId;
    tasks: LoadingStageTask[];
    onShowDialogue?: (entry: CaptionEntry) => void;
    onFramePaint?: () => void;
  }): Promise<void> {
    const startMs = performance.now();
    this.launchCount += 1;
    this.active = true;
    this.progress = 0;
    this.indeterminate = opts.tasks.length === 0;
    this.completedStages = [];
    this.mapName = opts.mapName;
    this.modeLabel = opts.modeLabel;
    this.tipText = SITE09_LOADING_TIPS[(this.launchCount - 1) % SITE09_LOADING_TIPS.length];
    this.stageLabel = opts.tasks[0]?.label ?? 'INITIALIZING FACILITY';

    if (this.elMapName) this.elMapName.textContent = this.mapName;
    if (this.elModeLabel) this.elModeLabel.textContent = this.modeLabel;
    if (this.elPresetBadge) this.elPresetBadge.textContent = `PRESET // ${opts.preset.toUpperCase()}`;
    if (this.elTipText) this.elTipText.textContent = this.tipText;

    this.syncProgressDom();
    this.elRoot?.setAttribute('data-gate', 'loading');
    this.elRoot?.classList.add('visible');

    // Trigger original atmospheric dialogue caption during loading
    const openingDialogue = this.pickOpeningDialogue();
    opts.onShowDialogue?.(openingDialogue);

    // Yield one frame so the loading screen paints immediately before heavy work starts
    opts.onFramePaint?.();
    await nextAnimationFrame();

    const totalWeight = opts.tasks.reduce((sum, t) => sum + Math.max(1, t.weight), 0);
    let completedWeight = 0;

    try {
      for (const task of opts.tasks) {
        this.stageLabel = task.label;
        this.syncProgressDom();
        await nextAnimationFrame();

        await task.run();

        completedWeight += Math.max(1, task.weight);
        this.completedStages.push(task.id);
        this.progress = totalWeight > 0 ? Math.min(1, completedWeight / totalWeight) : 1;
        this.syncProgressDom();
      }
      this.stageLabel = 'DEPLOYMENT READY';
      this.progress = 1;
      this.syncProgressDom();
      await nextAnimationFrame();
    } finally {
      this.lastLoadDurationMs = Math.round(performance.now() - startMs);
      this.active = false;
      this.elRoot?.setAttribute('data-gate', 'ready');
      this.elRoot?.classList.remove('visible');
    }
  }

  public forceHide(): void {
    this.active = false;
    this.elRoot?.setAttribute('data-gate', 'ready');
    this.elRoot?.classList.remove('visible');
  }

  private syncProgressDom(): void {
    if (this.elStageLabel) {
      this.elStageLabel.textContent = this.stageLabel;
    }
    if (this.elProgressTrack) {
      this.elProgressTrack.classList.toggle('indeterminate', this.indeterminate);
    }
    if (this.elProgressFill && !this.indeterminate) {
      this.elProgressFill.style.width = `${Math.round(this.progress * 100)}%`;
    }
    if (this.elProgressMeta) {
      this.elProgressMeta.textContent = this.indeterminate
        ? 'INITIALIZING...'
        : `${Math.round(this.progress * 100)}%`;
    }
  }
}
