import { SubtitleSettings } from './types';
import { cloneDefaultSubtitleSettings } from './settings';

/**
 * PROJECT AFTERMATH — PHASE 6.7.14
 * UNIFIED MODERN DIALOGUE CAPTION SYSTEM
 *
 * Single consistent caption renderer for:
 * - Loading-screen dialogue
 * - In-game character dialogue (Protocol: Genesis, Vance, Julian, Thorne)
 * - Boss introductions & boss dialogue
 * - Phase 6.7.13 Easter Egg cinematics
 * - Ending cinematics
 * - Important story notifications
 *
 * Design principles:
 * - Clean lower-center presentation with high contrast and readability.
 * - Distinct speaker name in restrained character accent color + crisp white text.
 * - Smooth fade-in and fade-out transitions without jarring pops.
 * - Supports timed queues, explicit clear on skip/interrupt, and full SubtitleSettings.
 */

export type CaptionSpeakerId =
  | 'THORNE'
  | 'VANCE'
  | 'JULIAN'
  | 'SYSTEM'
  | 'OPERATOR'
  | 'RESEARCH'
  | 'SECURITY'
  | 'MILITARY'
  | 'MAINTENANCE'
  | 'MEDICAL';
export type CaptionContext = 'loading' | 'gameplay' | 'cinematic' | 'ending';

export interface CaptionEntry {
  id: string;
  speaker: CaptionSpeakerId;
  /** Short clean speaker name (e.g. "THORNE", "VANCE", "JULIAN", "SYSTEM"). */
  speakerName?: string;
  text: string;
  /** Optional auto-hide duration in seconds (omit or <= 0 when externally synchronized). */
  durationSec?: number;
  context?: CaptionContext;
  /** Priority prevents lower-priority ambient lines from overwriting active cinematics. */
  priority?: number;
}

export interface CaptionSnapshot {
  visible: boolean;
  activeId: string | null;
  speaker: CaptionSpeakerId | null;
  speakerDisplay: string;
  text: string;
  context: CaptionContext;
  remainingSec: number | null;
  queueLength: number;
  settings: SubtitleSettings;
}

const SPEAKER_DISPLAY_DEFAULTS: Record<CaptionSpeakerId, string> = {
  THORNE: 'THORNE',
  VANCE: 'VANCE',
  JULIAN: 'JULIAN',
  SYSTEM: 'FACILITY PA',
  OPERATOR: 'OPERATIVE',
  RESEARCH: 'RESEARCH',
  SECURITY: 'SECURITY',
  MILITARY: 'COMMAND',
  MAINTENANCE: 'MAINTENANCE',
  MEDICAL: 'MEDICAL',
};

const SPEAKER_ACCENT_COLORS: Record<CaptionSpeakerId, string> = {
  THORNE: '#e25446', // Restrained crimson-red
  VANCE: '#e4a63e', // Warm industrial amber
  JULIAN: '#5ec8e5', // Cool steel-cyan
  SYSTEM: '#6cd4a2', // Muted Cold-War terminal green
  OPERATOR: '#dcd7c9', // Muted off-white
  RESEARCH: '#78d4ee', // Soft laboratory cyan
  SECURITY: '#8ab4e8', // Steel security blue
  MILITARY: '#98c47a', // Muted olive tactical green
  MAINTENANCE: '#e2aa56', // Warm turbine amber
  MEDICAL: '#76d8b4', // Clinical seafoam
};

export function normalizeSpeakerId(raw: string | null | undefined): CaptionSpeakerId {
  const upper = (raw || '').toUpperCase();
  if (upper.includes('THORNE')) return 'THORNE';
  if (upper.includes('VANCE')) return 'VANCE';
  if (upper.includes('JULIAN')) return 'JULIAN';
  if (upper.includes('SATO') || upper.includes('KOWALSKI') || upper.includes('RESEARCH')) return 'RESEARCH';
  if (upper.includes('MERCER') || upper.includes('SECURITY')) return 'SECURITY';
  if (upper.includes('HARROW') || upper.includes('MILITARY') || upper.includes('COLONEL')) return 'MILITARY';
  if (upper.includes('LINDQVIST') || upper.includes('MAINT')) return 'MAINTENANCE';
  if (upper.includes('OKAFOR') || upper.includes('MEDICAL')) return 'MEDICAL';
  if (upper.includes('OPERATOR') || upper.includes('OPERATIVE')) return 'OPERATOR';
  return 'SYSTEM';
}

export function getSpeakerAccentColor(speaker: CaptionSpeakerId): string {
  return SPEAKER_ACCENT_COLORS[speaker] ?? SPEAKER_ACCENT_COLORS.SYSTEM;
}

export function formatShortSpeakerName(speaker: CaptionSpeakerId, rawLabel?: string): string {
  if (rawLabel) {
    const trimmed = rawLabel.trim();
    const upper = trimmed.toUpperCase();
    if (upper.startsWith('DR. ARIS THORNE') || upper.startsWith('THORNE')) return 'THORNE';
    if (upper.startsWith('VANCE') || upper.startsWith('DR. VANCE')) return 'VANCE';
    if (upper.startsWith('JULIAN')) return 'JULIAN';
    if (upper.startsWith('RESEARCH TERMINAL') || upper.startsWith('ARCHIVE')) return 'ARCHIVE';
    if (upper.startsWith('BLACKBOX')) return 'BLACKBOX';
    if (trimmed.length <= 22) return upper;
  }
  return SPEAKER_DISPLAY_DEFAULTS[speaker] ?? 'SYSTEM';
}

export class DialogueCaptionController {
  private elRoot: HTMLElement | null = null;
  private elBox: HTMLElement | null = null;
  private elSpeaker: HTMLElement | null = null;
  private elText: HTMLElement | null = null;

  private settings: SubtitleSettings = cloneDefaultSubtitleSettings();
  private active: CaptionEntry | null = null;
  private activeContext: CaptionContext = 'gameplay';
  private remainingSec: number | null = null;
  private queue: CaptionEntry[] = [];
  private visible = false;
  private transitionOutTimer = 0;
  private onLineStartCallback: ((entry: CaptionEntry) => void) | null = null;

  constructor(opts?: { onLineStart?: (entry: CaptionEntry) => void }) {
    this.onLineStartCallback = opts?.onLineStart ?? null;
    this.bindDom();
  }

  public bindDom(): void {
    this.elRoot = document.getElementById('caption-layer');
    this.elBox = document.getElementById('caption-box');
    this.elSpeaker = document.getElementById('caption-speaker');
    this.elText = document.getElementById('caption-text');
    this.applySettingsToDom();
  }

  public applySettings(settings: SubtitleSettings): void {
    this.settings = { ...settings };
    this.applySettingsToDom();
    if (!this.settings.enabled) {
      this.setDomVisible(false);
    } else if (this.active) {
      this.renderActiveToDom();
      this.setDomVisible(true);
    }
  }

  public getSettings(): SubtitleSettings {
    return { ...this.settings };
  }

  /**
   * Immediately display a single caption line (replaces current line if priority >= active).
   * When durationSec is omitted or <= 0, the caption stays visible until replaced or cleared.
   */
  public show(entry: CaptionEntry): void {
    const incomingPriority = entry.priority ?? 1;
    const activePriority = this.active?.priority ?? 0;
    if (this.active && incomingPriority < activePriority) {
      return;
    }
    this.queue = [];
    this.transitionOutTimer = 0;
    this.activateEntry(entry);
  }

  /**
   * Queue one or more consecutive dialogue lines to play in sequence.
   */
  public enqueueSequence(entries: CaptionEntry[], replaceExisting = true): void {
    if (entries.length === 0) return;
    if (replaceExisting) {
      this.queue = entries.slice(1);
      this.transitionOutTimer = 0;
      this.activateEntry(entries[0]);
    } else {
      if (!this.active) {
        this.queue = entries.slice(1);
        this.activateEntry(entries[0]);
      } else {
        this.queue.push(...entries);
      }
    }
  }

  /**
   * Immediately clear active captions and pending queue (e.g. on skip, pause-exit, or match reset).
   * Guarantees zero stale captions left on screen.
   */
  public clear(contextFilter?: CaptionContext): void {
    if (contextFilter && this.active && this.activeContext !== contextFilter) {
      this.queue = this.queue.filter((q) => (q.context ?? 'gameplay') !== contextFilter);
      return;
    }
    this.active = null;
    this.remainingSec = null;
    this.queue = [];
    this.transitionOutTimer = 0;
    this.setDomVisible(false);
  }

  /**
   * Advance timed captions smoothly at simulation/render dt.
   */
  public update(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    if (this.transitionOutTimer > 0) {
      this.transitionOutTimer = Math.max(0, this.transitionOutTimer - dt);
      if (this.transitionOutTimer === 0 && this.queue.length > 0) {
        const next = this.queue.shift()!;
        this.activateEntry(next);
      }
      return;
    }
    if (!this.active || this.remainingSec === null) return;
    this.remainingSec -= dt;
    if (this.remainingSec <= 0) {
      this.active = null;
      this.remainingSec = null;
      this.setDomVisible(false);
      if (this.queue.length > 0) {
        // Brief natural 0.20s breath between consecutive caption lines
        this.transitionOutTimer = 0.2;
      }
    }
  }

  public getSnapshot(): CaptionSnapshot {
    return {
      visible: this.visible && this.settings.enabled,
      activeId: this.active?.id ?? null,
      speaker: this.active?.speaker ?? null,
      speakerDisplay: this.active
        ? formatShortSpeakerName(this.active.speaker, this.active.speakerName)
        : '',
      text: this.active?.text ?? '',
      context: this.activeContext,
      remainingSec: this.remainingSec,
      queueLength: this.queue.length,
      settings: { ...this.settings },
    };
  }

  private activateEntry(entry: CaptionEntry): void {
    this.active = entry;
    this.activeContext = entry.context ?? 'gameplay';
    this.remainingSec =
      typeof entry.durationSec === 'number' && entry.durationSec > 0 ? entry.durationSec : null;
    this.renderActiveToDom();
    this.setDomVisible(this.settings.enabled);
    this.onLineStartCallback?.(entry);
  }

  private renderActiveToDom(): void {
    if (!this.elRoot || !this.elBox || !this.elSpeaker || !this.elText || !this.active) return;

    const speaker = this.active.speaker;
    const accent = getSpeakerAccentColor(speaker);
    const shortName = formatShortSpeakerName(speaker, this.active.speakerName);

    this.elRoot.dataset.context = this.activeContext;
    this.elBox.style.setProperty('--caption-accent', accent);

    if (this.settings.showSpeakerNames) {
      this.elSpeaker.textContent = `${shortName}: `;
      this.elSpeaker.style.display = 'inline';
    } else {
      this.elSpeaker.textContent = '';
      this.elSpeaker.style.display = 'none';
    }
    this.elText.textContent = this.active.text;
  }

  private setDomVisible(show: boolean): void {
    this.visible = show;
    if (!this.elRoot || !this.elBox) return;
    this.elRoot.classList.toggle('visible', show);
    this.elBox.classList.toggle('visible', show);
  }

  private applySettingsToDom(): void {
    if (!this.elRoot || !this.elBox) return;
    this.elRoot.dataset.size = this.settings.size;
    this.elRoot.dataset.bg = this.settings.background;
    this.elRoot.dataset.pos = this.settings.position;
    this.elRoot.dataset.speakers = this.settings.showSpeakerNames ? 'on' : 'off';
  }
}
