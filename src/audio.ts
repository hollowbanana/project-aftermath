import { WeaponDef, ZoneId } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientAudio: HTMLAudioElement | null = null;
  private voHoundStart: HTMLAudioElement | null = null;
  private voHoundClear: HTMLAudioElement | null = null;
  private unlocked = false;
  private muted = false;
  private paused = false;
  private masterVolume = 1.0;
  private ambientVolume = 0.75;
  private dialogueVolume = 0.9;
  private ambientBaseVolume = 0.22;
  private dialogueDuckFactor = 1.0;
  private zoneAmbienceTimer = 2.5;
  private lastAmbienceZone: ZoneId | null = null;

  public setDialogueDucking(active: boolean): void {
    this.dialogueDuckFactor = active ? 0.55 : 1.0;
    this.syncAudioVolumes();
  }

  private computeTargetAmbientVolume(): number {
    if (this.muted) return 0;
    return Math.max(
      0,
      Math.min(1, this.ambientBaseVolume * this.ambientVolume * this.masterVolume * this.dialogueDuckFactor)
    );
  }

  private syncAudioVolumes(): void {
    const effMaster = this.muted ? 0 : this.masterVolume;
    const effDlg = this.muted ? 0 : this.dialogueVolume * this.masterVolume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(effMaster, this.ctx.currentTime, 0.02);
    }
    if (this.ambientAudio) {
      this.ambientAudio.muted = this.muted;
      this.ambientAudio.volume = this.computeTargetAmbientVolume();
    }
    if (this.voHoundStart) {
      this.voHoundStart.muted = this.muted;
      this.voHoundStart.volume = Math.max(0, Math.min(1, 0.72 * effDlg));
    }
    if (this.voHoundClear) {
      this.voHoundClear.muted = this.muted;
      this.voHoundClear.volume = Math.max(0, Math.min(1, 0.72 * effDlg));
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    this.syncAudioVolumes();
    if (this.ambientAudio) {
      if (this.muted) {
        if (!this.ambientAudio.paused) this.ambientAudio.pause();
      } else if (this.unlocked && !this.paused && this.ambientAudio.paused) {
        this.ambientAudio.play().catch(() => {});
      }
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 1.0));
    this.syncAudioVolumes();
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setAmbientVolume(vol: number): void {
    this.ambientVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.75));
    this.syncAudioVolumes();
  }

  public getAmbientVolume(): number {
    return this.ambientVolume;
  }

  public setDialogueVolume(vol: number): void {
    this.dialogueVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.9));
    this.syncAudioVolumes();
  }

  public getDialogueVolume(): number {
    return this.dialogueVolume;
  }

  public setPaused(paused: boolean): void {
    this.paused = Boolean(paused);
    if (this.paused) {
      if (this.ambientAudio && !this.ambientAudio.paused) {
        this.ambientAudio.pause();
      }
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } else {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        if (this.ambientAudio && !this.muted && this.ambientAudio.paused) {
          this.ambientAudio.volume = this.computeTargetAmbientVolume();
          this.ambientAudio.play().catch(() => {});
        }
      }
    }
  }

  public isAmbientPlaying(): boolean {
    return Boolean(this.ambientAudio && !this.ambientAudio.paused && !this.muted && !this.paused);
  }

  public getAudioState(): {
    unlocked: boolean;
    muted: boolean;
    paused: boolean;
    masterVolume: number;
    ambientVolume: number;
    ambientPlaying: boolean;
    currentZone: ZoneId | null;
  } {
    return {
      unlocked: this.unlocked,
      muted: this.muted,
      paused: this.paused,
      masterVolume: Number(this.masterVolume.toFixed(2)),
      ambientVolume: Number(this.ambientVolume.toFixed(2)),
      ambientPlaying: this.isAmbientPlaying(),
      currentZone: this.lastAmbienceZone,
    };
  }

  public unlock(): void {
    if (this.unlocked) {
      if (!this.paused) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        if (this.ambientAudio && this.ambientAudio.paused && !this.muted) {
          this.ambientAudio.volume = this.computeTargetAmbientVolume();
          this.ambientAudio.play().catch(() => {});
        }
      }
      return;
    }
    this.unlocked = true;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
      if (this.ctx.state === 'suspended' && !this.paused) {
        this.ctx.resume().catch(() => {});
      }
      // Create reusable 1.5s white noise buffer
      const length = Math.floor(this.ctx.sampleRate * 1.5);
      const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    } catch {
      this.ctx = null;
      this.masterGain = null;
    }

    try {
      this.ambientAudio = new Audio('assets/audio/ambient_bunker.mp3');
      this.ambientAudio.loop = true;
      this.ambientAudio.preload = 'auto';
      this.ambientAudio.muted = this.muted;
      this.ambientAudio.volume = this.computeTargetAmbientVolume();
      if (!this.muted && !this.paused) {
        this.ambientAudio.play().catch(() => {});
      }
    } catch {
      this.ambientAudio = null;
    }

    try {
      this.voHoundStart = new Audio('assets/audio/vo_hound_start.mp3');
      this.voHoundClear = new Audio('assets/audio/vo_hound_clear.mp3');
      this.syncAudioVolumes();
    } catch {
      this.voHoundStart = null;
      this.voHoundClear = null;
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || this.paused || !this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    return this.masterGain ?? ctx.destination;
  }

  private playNoise(duration: number, filterFreq: number, filterType: BiquadFilterType, gainVal: number, delay = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter).connect(gain).connect(this.getOutputNode(ctx));
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainVal: number,
    delay = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playGunshot(weapon: WeaponDef, overclocked: boolean): void {
    switch (weapon.category) {
      case 'pistol':
        if (weapon.id === 'burst_pistol') {
          this.playNoise(0.085, 1750, 'bandpass', 0.25);
          this.playTone(255, 74, 0.075, 'triangle', 0.20);
        } else {
          this.playNoise(0.11, 1400, 'bandpass', 0.28);
          this.playTone(210, 58, 0.09, 'triangle', 0.24);
        }
        break;
      case 'shotgun':
        if (weapon.id === 'sweeper_shotgun') {
          this.playNoise(0.21, 760, 'lowpass', 0.44);
          this.playNoise(0.10, 2400, 'highpass', 0.18);
          this.playTone(150, 38, 0.17, 'sawtooth', 0.30);
        } else {
          this.playNoise(0.28, 600, 'lowpass', 0.52);
          this.playNoise(0.14, 2200, 'highpass', 0.22);
          this.playTone(130, 32, 0.24, 'sawtooth', 0.36);
          // Subtle pump rack after shot
          this.playNoise(0.05, 1800, 'bandpass', 0.08, 0.22);
          this.playNoise(0.05, 1200, 'bandpass', 0.08, 0.30);
        }
        break;
      case 'smg':
        this.playNoise(0.075, 1900, 'bandpass', 0.22);
        this.playTone(260, 82, 0.065, 'square', 0.14);
        break;
      case 'ar':
        if (weapon.id === 'phantom_carbine') {
          // Heavier 7.62 battle carbine report — deeper punch and metallic bolt cycle
          this.playNoise(0.15, 980, 'bandpass', 0.34);
          this.playNoise(0.07, 2600, 'highpass', 0.14);
          this.playTone(155, 42, 0.13, 'sawtooth', 0.26);
        } else {
          // Crisp 5.56 Vanguard AR-15 crack
          this.playNoise(0.125, 1380, 'bandpass', 0.30);
          this.playTone(195, 56, 0.105, 'sawtooth', 0.21);
        }
        break;
      case 'sniper':
        if (weapon.id === 'valkyrie_sniper') {
          // Thunderous .50 cal anti-materiel crack + bolt cycle
          this.playNoise(0.36, 900, 'lowpass', 0.56);
          this.playNoise(0.18, 3400, 'highpass', 0.30);
          this.playTone(140, 26, 0.30, 'sawtooth', 0.38);
          this.playNoise(0.05, 2200, 'bandpass', 0.07, 0.36);
          this.playNoise(0.05, 1600, 'bandpass', 0.07, 0.46);
        } else {
          this.playNoise(0.28, 1050, 'lowpass', 0.45);
          this.playNoise(0.14, 3200, 'highpass', 0.24);
          this.playTone(160, 32, 0.24, 'sawtooth', 0.32);
        }
        break;
      case 'lmg':
        this.playNoise(0.15, 860, 'lowpass', 0.35);
        this.playNoise(0.045, 2800, 'bandpass', 0.10, 0.02); // metallic belt link clatter
        this.playTone(142, 40, 0.13, 'sawtooth', 0.28);
        break;
      case 'plasma':
        this.playTone(980, 180, 0.18, 'sawtooth', 0.24);
        this.playTone(1640, 420, 0.15, 'sine', 0.20);
        this.playNoise(0.10, 2600, 'highpass', 0.14);
        break;
      case 'cryo':
        // Pressurized cryogenic pulse + crystalline harmonic whistle
        this.playNoise(0.24, 2800, 'bandpass', 0.30);
        this.playTone(1480, 620, 0.22, 'sine', 0.22);
        this.playTone(2320, 1180, 0.18, 'triangle', 0.15, 0.02);
        this.playTone(220, 90, 0.16, 'triangle', 0.18);
        break;
      case 'singularity':
        // Deep sub-bass gravity-well launch + warped resonant sweep
        this.playTone(140, 36, 0.42, 'sawtooth', 0.34);
        this.playTone(680, 120, 0.36, 'sine', 0.22);
        this.playTone(340, 820, 0.26, 'triangle', 0.16, 0.05);
        this.playNoise(0.28, 520, 'lowpass', 0.28);
        break;
      case 'vortex_pulse':
        // Iconic retro-futuristic emerald energy pulse discharge
        this.playTone(overclocked ? 1680 : 1320, overclocked ? 210 : 180, 0.20, 'sawtooth', 0.24);
        this.playTone(overclocked ? 2480 : 1960, overclocked ? 360 : 290, 0.17, 'sine', 0.22, 0.01);
        this.playTone(overclocked ? 620 : 480, 110, 0.18, 'triangle', 0.18);
        this.playNoise(0.11, 2400, 'bandpass', 0.16);
        if (overclocked) {
          // Overdrive harmonic pulse shimmer
          this.playTone(3120, 740, 0.19, 'sine', 0.16, 0.02);
        }
        break;
      case 'resonance': {
        const v =
          weapon.id === 'xr9_borealis'
            ? 'borealis'
            : weapon.id === 'xr9_voltaic'
            ? 'voltaic'
            : weapon.id === 'xr9_helios'
            ? 'helios'
            : weapon.id === 'xr9_singularity'
            ? 'singularity'
            : 'base';
        this.playXr9Shot(v);
        break;
      }
    }
    if (overclocked) {
      // Distinctive high-energy Overclocked MK-II harmonic
      this.playTone(1320, 310, 0.13, 'sine', 0.16);
      this.playTone(660, 190, 0.11, 'triangle', 0.12);
      if (weapon.id === 'm9_pistol') {
        // M9-X HYPERION micro-ordnance punch
        this.playTone(210, 52, 0.14, 'sawtooth', 0.20);
      }
    }
  }

  public playDryFire(): void {
    // Crisp metallic firing-pin click
    this.playTone(960, 360, 0.026, 'square', 0.09);
    this.playNoise(0.025, 3200, 'highpass', 0.08, 0.005);
  }

  public playReloadStart(category?: WeaponDef['category']): void {
    if (category === 'resonance') {
      this.playXr9ReloadStart();
      return;
    }
    if (category === 'shotgun') {
      // Heavy shell latch release
      this.playNoise(0.07, 1150, 'bandpass', 0.15);
      this.playTone(280, 170, 0.06, 'triangle', 0.11);
    } else if (category === 'lmg') {
      // Heavy top feed-tray latch unclip + drum release
      this.playNoise(0.09, 900, 'bandpass', 0.17);
      this.playTone(220, 130, 0.09, 'sawtooth', 0.10);
      this.playNoise(0.05, 1900, 'bandpass', 0.10, 0.06);
    } else if (category === 'sniper') {
      // Precision mag release click
      this.playNoise(0.06, 1500, 'bandpass', 0.14);
      this.playTone(340, 210, 0.065, 'triangle', 0.11);
    } else if (category === 'pistol' || category === 'smg') {
      // Snappy mag eject slide
      this.playNoise(0.05, 2100, 'bandpass', 0.12);
      this.playTone(520, 310, 0.045, 'triangle', 0.09);
    } else {
      this.playNoise(0.06, 1600, 'bandpass', 0.12);
      this.playTone(420, 260, 0.05, 'triangle', 0.09);
    }
  }

  public playReloadMagSeat(category?: WeaponDef['category']): void {
    if (category === 'resonance') {
      this.playXr9ReloadSeat();
      return;
    }
    if (category === 'shotgun') {
      // Crisp shell insert click
      this.playNoise(0.045, 1800, 'bandpass', 0.13);
      this.playTone(380, 520, 0.045, 'triangle', 0.10);
    } else if (category === 'lmg') {
      // Heavy ammo box lock + belt seat
      this.playNoise(0.08, 1100, 'bandpass', 0.18);
      this.playTone(180, 320, 0.08, 'triangle', 0.14);
    } else if (category === 'plasma' || category === 'cryo' || category === 'singularity' || category === 'vortex_pulse') {
      // Energy cell magnetic snap-in
      this.playTone(480, 960, 0.08, 'sine', 0.11);
      this.playNoise(0.04, 2800, 'highpass', 0.09);
    } else {
      // Tactile magazine seat thud + latch snap
      this.playNoise(0.05, 1650, 'bandpass', 0.14);
      this.playTone(260, 440, 0.05, 'triangle', 0.11);
    }
  }

  public playReloadFinish(category?: WeaponDef['category']): void {
    if (category === 'resonance') {
      this.playXr9ReloadFinish();
      return;
    }
    if (category === 'shotgun') {
      // Distinct pump rack clack
      this.playNoise(0.055, 1850, 'bandpass', 0.16);
      this.playNoise(0.055, 1250, 'bandpass', 0.16, 0.075);
      this.playTone(320, 480, 0.06, 'triangle', 0.10, 0.075);
    } else if (category === 'lmg') {
      // Heavy feed-tray slam + charging handle rack
      this.playNoise(0.08, 1000, 'lowpass', 0.22);
      this.playNoise(0.06, 2100, 'bandpass', 0.16, 0.07);
      this.playTone(240, 520, 0.08, 'triangle', 0.12, 0.07);
    } else if (category === 'sniper') {
      // Crisp bolt-action lock
      this.playNoise(0.05, 2400, 'bandpass', 0.16);
      this.playTone(440, 740, 0.07, 'triangle', 0.12, 0.045);
    } else {
      this.playNoise(0.05, 2200, 'bandpass', 0.14);
      this.playTone(340, 620, 0.07, 'triangle', 0.11, 0.05);
    }
  }

  public playHitmarker(headshot: boolean, isKill = false): void {
    if (headshot) {
      // Crisp classic headshot ping + tactile crunch
      this.playTone(1850, 1480, 0.085, 'sine', 0.24);
      this.playTone(2680, 2200, 0.065, 'triangle', 0.18, 0.012);
      this.playNoise(0.045, 2400, 'bandpass', 0.16);
      if (isKill) {
        // Extra crisp headshot elimination confirmation pop
        this.playTone(3200, 2450, 0.075, 'sine', 0.16, 0.025);
        this.playNoise(0.06, 1600, 'bandpass', 0.18, 0.01);
      }
    } else {
      this.playNoise(0.035, 3000, 'highpass', 0.15);
      this.playTone(720, 480, 0.03, 'triangle', 0.10);
    }
  }

  public playMeleeSwing(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Swept bandpass air whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.2, now);
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 0.07);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    src.connect(filter).connect(gain).connect(this.getOutputNode(ctx));
    src.start(now);
    src.stop(now + 0.21);

    // Subtle metallic blade ring
    this.playTone(2150, 1480, 0.08, 'sine', 0.045, 0.02);
  }

  public playMeleeHit(killed: boolean): void {
    // Deep visceral impact thud
    this.playTone(155, 42, 0.14, 'triangle', 0.36);
    this.playTone(98, 34, 0.16, 'sine', 0.30);
    // Crisp flesh/armor slash crunch
    this.playNoise(0.085, 1150, 'bandpass', 0.32);
    this.playNoise(0.055, 2900, 'highpass', 0.18, 0.01);
    if (killed) {
      // Extra satisfying kill confirmation transient
      this.playTone(1480, 1120, 0.085, 'triangle', 0.18, 0.018);
      this.playTone(220, 56, 0.19, 'sawtooth', 0.16, 0.01);
    }
  }

  public playZombieGroan(): void {
    const base = 92 + Math.random() * 42;
    this.playTone(base, base * 0.68, 0.45, 'sawtooth', 0.08);
    this.playNoise(0.35, 420, 'bandpass', 0.05);
  }

  public playZombieAttack(): void {
    this.playNoise(0.14, 900, 'bandpass', 0.22);
    this.playTone(150, 65, 0.16, 'sawtooth', 0.18);
  }

  public playZombieDeath(): void {
    this.playTone(165, 48, 0.32, 'sawtooth', 0.12);
    this.playNoise(0.18, 520, 'lowpass', 0.10);
  }

  public playBarricadeBreak(): void {
    this.playNoise(0.16, 520, 'bandpass', 0.24);
    this.playTone(180, 72, 0.12, 'square', 0.12);
  }

  public playBarricadeRepair(): void {
    this.playNoise(0.06, 1400, 'bandpass', 0.18);
    this.playTone(520, 320, 0.05, 'triangle', 0.14);
    this.playTone(680, 460, 0.05, 'triangle', 0.12, 0.09);
  }

  public playPurchase(): void {
    this.playTone(520, 780, 0.09, 'triangle', 0.16);
    this.playTone(780, 1040, 0.12, 'sine', 0.16, 0.08);
  }

  public playError(): void {
    this.playTone(190, 140, 0.14, 'sawtooth', 0.14);
    this.playTone(150, 110, 0.14, 'sawtooth', 0.14, 0.11);
  }

  public playDoorOpen(): void {
    this.playNoise(0.55, 340, 'lowpass', 0.24);
    this.playTone(95, 165, 0.55, 'sawtooth', 0.16);
  }

  public playPowerOn(): void {
    // Heavy breaker clunk + electrical turbine spin-up
    this.playNoise(0.12, 600, 'lowpass', 0.34);
    this.playTone(65, 320, 1.35, 'sawtooth', 0.20, 0.12);
    this.playTone(130, 640, 1.25, 'triangle', 0.15, 0.18);
  }

  public playLockerOpen(): void {
    this.playNoise(0.25, 700, 'bandpass', 0.18);
    this.playTone(280, 560, 0.25, 'triangle', 0.14);
    this.playTone(420, 840, 0.25, 'sine', 0.12, 0.22);
    this.playTone(560, 1120, 0.35, 'sine', 0.14, 0.45);
  }

  public playLockerTick(progress = 0): void {
    // Rising-tension metallic detent tick as the locker roll decelerates
    const p = Math.max(0, Math.min(1, progress));
    const freq = 640 + p * 460;
    this.playTone(freq, freq * 0.84, 0.032, 'triangle', 0.065 + p * 0.03);
    this.playNoise(0.018, 2200 + p * 800, 'bandpass', 0.04);
  }

  public playLockerReveal(tier: 'standard' | 'heavy' | 'prototype'): void {
    if (tier === 'prototype') {
      this.playPrototypeRoll();
      return;
    }
    if (tier === 'heavy') {
      // Tactical cyan heavy-ordnance reveal chord
      this.playTone(392, 523.25, 0.14, 'triangle', 0.15);
      this.playTone(523.25, 783.99, 0.22, 'sine', 0.16, 0.09);
      this.playNoise(0.10, 2000, 'bandpass', 0.10, 0.02);
    } else {
      // Clean standard ballistic lock-in chime
      this.playTone(440, 659.25, 0.14, 'triangle', 0.14);
      this.playTone(659.25, 880, 0.18, 'sine', 0.13, 0.08);
    }
  }

  public playLockerClose(): void {
    // Heavy steel lid latch shut
    this.playNoise(0.14, 480, 'lowpass', 0.20);
    this.playTone(180, 82, 0.12, 'triangle', 0.14);
  }

  public playOverclock(): void {
    this.playTone(220, 880, 0.55, 'sawtooth', 0.18);
    this.playTone(440, 1320, 0.50, 'sine', 0.18, 0.15);
    this.playTone(880, 1760, 0.35, 'triangle', 0.16, 0.45);
  }

  public playRoundStart(): void {
    this.playTone(110, 82, 1.1, 'sawtooth', 0.20);
    this.playTone(165, 124, 1.0, 'triangle', 0.16, 0.12);
  }

  public playRoundEnd(): void {
    this.playTone(330, 440, 0.28, 'sine', 0.15);
    this.playTone(440, 660, 0.42, 'triangle', 0.15, 0.22);
  }

  public playPlayerHurt(): void {
    this.playNoise(0.16, 380, 'lowpass', 0.32);
    this.playTone(120, 48, 0.18, 'sawtooth', 0.22);
  }

  public playDataCore(): void {
    this.playTone(580, 1160, 0.18, 'sine', 0.18);
    this.playTone(870, 1740, 0.25, 'triangle', 0.16, 0.14);
  }

  public playGrenadePinPull(): void {
    this.playNoise(0.05, 2800, 'highpass', 0.16);
    this.playTone(1450, 1980, 0.06, 'triangle', 0.12);
    this.playTone(620, 420, 0.05, 'sine', 0.09, 0.04);
  }

  public playGrenadeCookTick(urgent = false): void {
    const freq = urgent ? 1560 : 1080;
    this.playTone(freq, freq * 0.92, 0.045, 'square', urgent ? 0.11 : 0.07);
  }

  public playGrenadeThrow(): void {
    this.playNoise(0.11, 1400, 'bandpass', 0.18);
    this.playTone(320, 180, 0.09, 'triangle', 0.10);
  }

  public playGrenadeBounce(): void {
    this.playTone(620, 290, 0.045, 'triangle', 0.11);
    this.playNoise(0.03, 1800, 'bandpass', 0.08);
  }

  public playExplosion(): void {
    // Deep concussive blast + sub-bass rumble + shrapnel crackle
    this.playNoise(0.75, 280, 'lowpass', 0.55);
    this.playNoise(0.32, 1300, 'bandpass', 0.32, 0.02);
    this.playTone(110, 24, 0.62, 'sawtooth', 0.42);
    this.playTone(68, 20, 0.72, 'sine', 0.38, 0.02);
  }

  public playDiveLaunch(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    // Swept forward leap air-rush whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.6, now);
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.10);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.28);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
    src.connect(filter).connect(gain).connect(this.getOutputNode(ctx));
    src.start(now);
    src.stop(now + 0.32);

    this.playTone(170, 95, 0.16, 'triangle', 0.12);
  }

  public playDiveLand(): void {
    // Heavy tactical body-to-floor thud + gear clack
    this.playTone(115, 34, 0.22, 'sine', 0.38);
    this.playTone(82, 28, 0.20, 'triangle', 0.26);
    this.playNoise(0.18, 420, 'lowpass', 0.32);
    this.playNoise(0.09, 1400, 'bandpass', 0.14, 0.03);
  }

  public playBlastDive(): void {
    this.playNoise(0.45, 420, 'lowpass', 0.45);
    this.playTone(220, 36, 0.42, 'sawtooth', 0.34);
    this.playTone(540, 110, 0.28, 'sine', 0.22, 0.02);
  }

  public playStimPurchase(stimId: string): void {
    // Distinct 4-note dispenser jingle per Bio-Stim
    const motifs: Record<string, [number, number, number, number, OscillatorType]> = {
      vitality: [262, 330, 392, 523, 'triangle'],
      reload_stim: [392, 494, 587, 784, 'sine'],
      rapid_fire: [330, 392, 494, 659, 'sawtooth'],
      emergency_defib: [440, 554, 659, 880, 'sine'],
      adrenaline_surge: [349, 440, 587, 740, 'triangle'],
      tactical_holster: [294, 370, 440, 587, 'square'],
      precision_optics: [523, 659, 784, 1046, 'sine'],
      blast_shield: [196, 262, 330, 392, 'sawtooth'],
    };
    const [n1, n2, n3, n4, oscType] = motifs[stimId] ?? [330, 440, 554, 659, 'triangle'];
    // Canister hiss + 4-note dispenser motif
    this.playNoise(0.14, 2400, 'highpass', 0.14);
    this.playTone(n1, n1 * 1.02, 0.11, oscType, 0.14, 0.06);
    this.playTone(n2, n2 * 1.02, 0.11, oscType, 0.14, 0.17);
    this.playTone(n3, n3 * 1.02, 0.12, oscType, 0.15, 0.28);
    this.playTone(n4, n4 * 1.04, 0.24, 'sine', 0.17, 0.40);
  }

  public playOverclockStart(): void {
    // Mechanical intake + electromagnetic coil charge-up
    this.playNoise(0.18, 900, 'bandpass', 0.22);
    this.playTone(160, 420, 0.65, 'sawtooth', 0.18, 0.05);
    this.playTone(320, 880, 0.85, 'triangle', 0.16, 0.25);
    this.playTone(540, 1240, 0.60, 'sine', 0.12, 0.70);
  }

  public playOverclockTransform(): void {
    // High-energy electromagnetic discharge as weapon transforms to MK-II inside the forge
    this.playNoise(0.24, 2400, 'bandpass', 0.24);
    this.playTone(260, 1180, 0.34, 'sawtooth', 0.18);
    this.playTone(880, 1760, 0.28, 'sine', 0.18, 0.05);
  }

  public playOverclockReady(): void {
    // Crisp high-energy completion fanfare + pneumatic release hiss
    this.playNoise(0.14, 2600, 'highpass', 0.14);
    this.playTone(523, 784, 0.14, 'triangle', 0.16);
    this.playTone(784, 1046, 0.16, 'sine', 0.17, 0.12);
    this.playTone(1046, 1568, 0.30, 'sine', 0.19, 0.24);
  }

  public playPowerUpDrop(): void {
    // Ethereal glowing drop shimmer chime
    this.playTone(660, 990, 0.18, 'sine', 0.12);
    this.playTone(990, 1320, 0.24, 'triangle', 0.10, 0.08);
  }

  public playPowerUpMaxAmmo(): void {
    // Crisp ammo-box metallic rack + triumphant ascending triad
    this.playNoise(0.08, 2200, 'bandpass', 0.22);
    this.playTone(392, 523, 0.12, 'triangle', 0.18, 0.04);
    this.playTone(523, 659, 0.14, 'triangle', 0.18, 0.13);
    this.playTone(659, 784, 0.28, 'sine', 0.22, 0.22);
    this.playTone(784, 1046, 0.34, 'sine', 0.16, 0.30);
  }

  public playPowerUpInstaKill(): void {
    // Deep ominous resonant impact + razor metallic harmonic
    this.playTone(130, 58, 0.42, 'sawtooth', 0.24);
    this.playTone(1760, 1320, 0.16, 'sine', 0.18, 0.04);
    this.playNoise(0.14, 3200, 'highpass', 0.18, 0.02);
    this.playTone(220, 110, 0.36, 'triangle', 0.18, 0.12);
  }

  public playPowerUpDoublePoints(): void {
    // Sparkling dual-octave golden chime fanfare
    this.playTone(587, 880, 0.11, 'sine', 0.18);
    this.playTone(880, 1175, 0.12, 'sine', 0.18, 0.09);
    this.playTone(1175, 1760, 0.26, 'triangle', 0.20, 0.18);
    this.playTone(1760, 2349, 0.30, 'sine', 0.14, 0.26);
  }

  public playPowerUpNuke(): void {
    // Rapid warning countdown tones + massive nuclear detonation shockwave
    this.playTone(980, 920, 0.07, 'square', 0.14, 0.00);
    this.playTone(1180, 1100, 0.07, 'square', 0.15, 0.09);
    this.playTone(1480, 1360, 0.09, 'square', 0.16, 0.18);
    // Detonation blast
    this.playNoise(1.25, 220, 'lowpass', 0.62, 0.24);
    this.playNoise(0.55, 1100, 'bandpass', 0.34, 0.26);
    this.playTone(92, 20, 1.15, 'sawtooth', 0.44, 0.24);
    this.playTone(58, 18, 1.30, 'sine', 0.42, 0.26);
  }

  public playPowerUpCarpenter(): void {
    // Rapid triple hammer-on-wood strikes + completion chime
    for (let i = 0; i < 3; i++) {
      const d = i * 0.11;
      this.playNoise(0.055, 1500, 'bandpass', 0.24, d);
      this.playTone(480 + i * 90, 260 + i * 40, 0.06, 'triangle', 0.18, d);
    }
    this.playTone(523, 784, 0.22, 'sine', 0.18, 0.34);
    this.playTone(784, 1046, 0.26, 'triangle', 0.16, 0.44);
  }

  public playPowerUpFireSale(): void {
    // Energetic ascending bargain-bin arpeggio jingle
    const notes = [523, 659, 784, 659, 1046, 1318];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.09, idx % 2 === 0 ? 'triangle' : 'sine', 0.17, idx * 0.075);
    });
  }

  public playHoundRoundStart(): void {
    // Deep ominous sub-bass rumble + distant thunder roll + announcer VO
    this.playTone(72, 34, 1.8, 'sawtooth', 0.24);
    this.playTone(108, 52, 1.5, 'triangle', 0.16, 0.12);
    this.playNoise(1.4, 240, 'lowpass', 0.34, 0.05);
    this.playNoise(0.45, 950, 'bandpass', 0.14, 0.28);
    if (!this.muted && this.unlocked && this.voHoundStart) {
      try {
        this.voHoundStart.currentTime = 0;
        this.voHoundStart.play().catch(() => {});
      } catch {
        // Ignore autoplay restrictions
      }
    }
  }

  public playHoundRoundClear(): void {
    // Relieved resonant all-clear triad + announcer VO
    this.playTone(293.66, 392.0, 0.34, 'triangle', 0.16);
    this.playTone(392.0, 587.33, 0.42, 'sine', 0.18, 0.18);
    this.playTone(587.33, 783.99, 0.55, 'sine', 0.16, 0.36);
    if (!this.muted && this.unlocked && this.voHoundClear) {
      try {
        this.voHoundClear.currentTime = 0;
        this.voHoundClear.play().catch(() => {});
      } catch {
        // Ignore autoplay restrictions
      }
    }
  }

  public playLightningStrike(): void {
    // Sharp high-voltage electric arc crack + concussive thunder boom
    this.playNoise(0.11, 3400, 'highpass', 0.48);
    this.playTone(1950, 260, 0.14, 'sawtooth', 0.22);
    this.playTone(980, 140, 0.18, 'square', 0.14, 0.02);
    // Deep thunder clap following the flash
    this.playNoise(0.95, 220, 'lowpass', 0.54, 0.04);
    this.playNoise(0.42, 780, 'bandpass', 0.26, 0.06);
    this.playTone(95, 24, 0.72, 'sawtooth', 0.32, 0.04);
  }

  public playHoundGrowl(): void {
    // Raspy low canine snarl/bark
    const base = 135 + Math.random() * 45;
    this.playTone(base, base * 0.62, 0.34, 'sawtooth', 0.16);
    this.playTone(base * 1.45, base * 0.85, 0.24, 'square', 0.08, 0.04);
    this.playNoise(0.28, 760, 'bandpass', 0.14);
  }

  public playHoundLunge(): void {
    // Ferocious snapping bark + aggressive forward leap whoosh
    this.playTone(290, 115, 0.17, 'sawtooth', 0.26);
    this.playTone(460, 180, 0.11, 'square', 0.14);
    this.playNoise(0.16, 1500, 'bandpass', 0.28);
  }

  public playHoundDeath(): void {
    // Sharp canine yelp fading into fiery ember burst/crackle
    this.playTone(540, 140, 0.34, 'sawtooth', 0.18);
    this.playTone(320, 75, 0.38, 'triangle', 0.15, 0.04);
    this.playNoise(0.32, 1800, 'bandpass', 0.22, 0.06);
    this.playNoise(0.45, 520, 'lowpass', 0.24, 0.08);
  }

  public playPrototypeRoll(): void {
    // Dramatic golden-cyan experimental prototype reveal fanfare
    const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.03, 0.28, idx % 2 === 0 ? 'sine' : 'triangle', 0.18, idx * 0.085);
    });
    this.playNoise(0.35, 3200, 'highpass', 0.12, 0.08);
    this.playTone(220, 440, 0.55, 'sawtooth', 0.10, 0.02);
  }

  public playCryoImpact(): void {
    // Frost burst + crystalline freeze ring
    this.playNoise(0.28, 3400, 'highpass', 0.28);
    this.playTone(1920, 960, 0.22, 'sine', 0.22);
    this.playTone(2840, 1620, 0.18, 'triangle', 0.16, 0.03);
    this.playTone(310, 140, 0.20, 'triangle', 0.14);
  }

  public playCryoShatter(): void {
    // Crisp shattering ice crystals
    this.playNoise(0.18, 4200, 'highpass', 0.30);
    this.playTone(3200, 1850, 0.11, 'sine', 0.20);
    this.playTone(2460, 1420, 0.13, 'triangle', 0.16, 0.035);
    this.playTone(3850, 2240, 0.10, 'sine', 0.14, 0.065);
  }

  public playSingularityPulse(): void {
    // Deep gravitational hum pulse
    this.playTone(96, 54, 0.34, 'sine', 0.22);
    this.playTone(192, 138, 0.28, 'triangle', 0.12, 0.02);
  }

  public playSingularityImplode(): void {
    // Reverse-vacuum collapse into massive sub-bass void implosion
    this.playTone(180, 620, 0.16, 'sine', 0.22);
    this.playNoise(0.90, 240, 'lowpass', 0.56, 0.12);
    this.playNoise(0.42, 1600, 'bandpass', 0.28, 0.14);
    this.playTone(115, 22, 0.78, 'sawtooth', 0.40, 0.12);
    this.playTone(72, 18, 0.85, 'sine', 0.38, 0.14);
    this.playTone(940, 220, 0.35, 'triangle', 0.16, 0.14);
  }

  public playValvePurge(): void {
    // Mechanical wheel turn + pressurized cryo steam hiss
    this.playTone(280, 420, 0.14, 'triangle', 0.14);
    this.playNoise(0.55, 2400, 'highpass', 0.24, 0.08);
    this.playTone(880, 1320, 0.24, 'sine', 0.14, 0.22);
  }

  public playQuestStep(): void {
    // Subtle, clear encrypted facility chime for clue/step discovery
    this.playTone(523.25, 659.25, 0.16, 'sine', 0.16);
    this.playTone(659.25, 987.77, 0.24, 'triangle', 0.16, 0.12);
  }

  public playQuestComplete(): void {
    // Triumphant facility fabrication / quest completion chord
    this.playTone(392.0, 523.25, 0.24, 'triangle', 0.18);
    this.playTone(523.25, 659.25, 0.28, 'sine', 0.18, 0.14);
    this.playTone(659.25, 783.99, 0.34, 'sine', 0.20, 0.28);
    this.playTone(783.99, 1046.5, 0.52, 'triangle', 0.22, 0.42);
  }

  public playEchoStatic(): void {
    // Original abandoned CRT terminal radio static burst + corrupted carrier warble
    this.playNoise(0.32, 1650, 'bandpass', 0.22);
    this.playNoise(0.18, 3200, 'highpass', 0.11, 0.14);
    this.playTone(440, 310, 0.16, 'sawtooth', 0.08, 0.04);
    this.playTone(920, 640, 0.14, 'sine', 0.10, 0.18);
    this.playTone(580, 740, 0.20, 'triangle', 0.10, 0.30);
  }

  public playEchoClue(): void {
    // Subtle environmental document / telemetry log discovery cue
    this.playNoise(0.08, 2200, 'bandpass', 0.12);
    this.playTone(587.33, 659.25, 0.14, 'sine', 0.14, 0.03);
    this.playTone(880.0, 987.77, 0.22, 'triangle', 0.13, 0.14);
  }

  public playEchoComplete(): void {
    // Clean signal lock + warm resolved archive restoration chord for PROJECT ECHO
    this.playNoise(0.14, 1900, 'bandpass', 0.12);
    this.playTone(329.63, 440.0, 0.22, 'triangle', 0.16, 0.04);
    this.playTone(440.0, 554.37, 0.26, 'sine', 0.16, 0.18);
    this.playTone(554.37, 659.25, 0.32, 'sine', 0.18, 0.32);
    this.playTone(659.25, 880.0, 0.56, 'triangle', 0.20, 0.46);
  }

  private lastHarvesterAbsorbMs = 0;

  public playHarvesterActivate(): void {
    // Heavy Cold-War relay engagement + rising bio-kinetic capacitor hum
    this.playNoise(0.08, 1250, 'bandpass', 0.15);
    this.playTone(130.81, 220.0, 0.28, 'sawtooth', 0.09, 0.02);
    this.playTone(261.63, 392.0, 0.26, 'triangle', 0.13, 0.10);
    this.playTone(523.25, 587.33, 0.22, 'sine', 0.11, 0.22);
  }

  public playHarvesterAbsorb(chargeRatio: number): void {
    // Rate-limited restrained siphon pulse; pitch rises smoothly with Harvester charge
    const now = performance.now();
    if (now - this.lastHarvesterAbsorbMs < 140) return;
    this.lastHarvesterAbsorbMs = now;
    const clamped = Math.max(0, Math.min(1, chargeRatio));
    const baseFreq = 280 + clamped * 260;
    this.playTone(baseFreq * 0.82, baseFreq * 1.18, 0.14, 'sine', 0.10);
    this.playTone(baseFreq * 1.5, baseFreq * 1.72, 0.10, 'triangle', 0.06, 0.04);
  }

  public playHarvesterNearComplete(): void {
    // Subtle harmonic alert when crossing 80% capacity
    this.playTone(440.0, 554.37, 0.18, 'triangle', 0.13);
    this.playTone(659.25, 880.0, 0.26, 'sine', 0.14, 0.12);
  }

  public playHarvesterComplete(): void {
    // Authoritative containment lock + resonant Cold-War completion chord (plays once)
    this.playNoise(0.14, 1400, 'bandpass', 0.14);
    this.playTone(196.0, 293.66, 0.26, 'triangle', 0.16, 0.02);
    this.playTone(293.66, 440.0, 0.30, 'sine', 0.16, 0.14);
    this.playTone(440.0, 587.33, 0.36, 'sine', 0.18, 0.28);
    this.playTone(587.33, 783.99, 0.54, 'triangle', 0.18, 0.42);
  }

  private blackboxVoAudio: HTMLAudioElement | null = null;

  public playBlackboxCarrier(): void {
    // Secondary encrypted carrier lock-on warble
    this.playNoise(0.24, 2100, 'bandpass', 0.18);
    this.playTone(380, 620, 0.18, 'triangle', 0.13, 0.02);
    this.playTone(760, 1140, 0.22, 'sine', 0.14, 0.16);
    this.playTone(1140, 960, 0.20, 'sine', 0.12, 0.34);
  }

  public playTapePickup(): void {
    // Tactile magnetic reel latch + subtle amber chirp
    this.playNoise(0.06, 2600, 'highpass', 0.14);
    this.playTone(420, 640, 0.09, 'triangle', 0.14, 0.01);
    this.playTone(840, 980, 0.14, 'sine', 0.12, 0.08);
  }

  public playTapeDeckPlayback(): void {
    // Reel-to-reel spin-up + analog tape hiss + carrier static decode
    this.playTone(140, 320, 0.38, 'sawtooth', 0.09, 0.0);
    this.playNoise(0.75, 1850, 'bandpass', 0.18, 0.06);
    this.playNoise(0.45, 3400, 'highpass', 0.09, 0.28);
    this.playTone(520, 780, 0.20, 'sine', 0.14, 0.46);
    this.playTone(780, 1040, 0.28, 'triangle', 0.15, 0.64);
  }

  public playDialClick(digit: number): void {
    // Mechanical rotary detent click pitched subtly by digit (1..9)
    const base = 300 + Math.max(1, Math.min(9, digit)) * 38;
    this.playNoise(0.03, 3200, 'highpass', 0.15);
    this.playTone(base, base * 0.85, 0.045, 'square', 0.09, 0.0);
  }

  public playDialConfirm(): void {
    // Analog frequency lock-in confirmation chord
    this.playNoise(0.09, 2200, 'bandpass', 0.10);
    this.playTone(440, 554.37, 0.18, 'triangle', 0.16, 0.02);
    this.playTone(659.25, 880.0, 0.28, 'sine', 0.18, 0.14);
    this.playTone(880.0, 1108.73, 0.36, 'triangle', 0.16, 0.28);
  }

  public playDialError(): void {
    // Distinct industrial calibration mismatch buzzer
    this.playTone(175, 130, 0.22, 'sawtooth', 0.20, 0.0);
    this.playTone(148, 110, 0.26, 'square', 0.16, 0.14);
    this.playNoise(0.18, 950, 'bandpass', 0.16, 0.04);
  }

  public playBlackboxValve(stepIndex: number): void {
    // Heavy steel handwheel turn + pressurized lockdown hiss
    const pitchBoost = 1 + stepIndex * 0.14;
    this.playTone(210 * pitchBoost, 340 * pitchBoost, 0.18, 'triangle', 0.16, 0.0);
    this.playNoise(0.52, 2300, 'highpass', 0.22, 0.08);
    this.playTone(640 * pitchBoost, 920 * pitchBoost, 0.24, 'sine', 0.14, 0.24);
  }

  public playBlackboxUploadStart(): void {
    // Deep relay engage + uplink carrier sweep
    this.playTone(120, 260, 0.32, 'sawtooth', 0.14, 0.0);
    this.playTone(480, 960, 0.28, 'sine', 0.15, 0.12);
    this.playNoise(0.22, 2400, 'bandpass', 0.14, 0.08);
  }

  public playBlackboxUploadPause(): void {
    // Subtle descending uplink pause warning tone
    this.playTone(540, 320, 0.20, 'triangle', 0.14, 0.0);
    this.playTone(320, 240, 0.22, 'sine', 0.12, 0.16);
  }

  public playBlackboxUploadComplete(): void {
    // Clean uplink lock chord
    this.playTone(392.0, 523.25, 0.20, 'triangle', 0.16, 0.0);
    this.playTone(523.25, 659.25, 0.24, 'sine', 0.17, 0.12);
    this.playTone(659.25, 987.77, 0.40, 'triangle', 0.18, 0.26);
  }

  public playBlackboxFinalTransmission(): void {
    // Carrier static intro + original Dr. Vance Blackbox voice transmission
    this.playNoise(0.35, 1900, 'bandpass', 0.16);
    this.playTone(440, 554.37, 0.24, 'triangle', 0.14, 0.06);
    this.playTone(659.25, 880.0, 0.38, 'sine', 0.15, 0.22);
    this.stopBlackboxFinalTransmission();
    if (this.muted || this.masterVolume <= 0.01) return;
    try {
      const audio = new Audio('assets/audio/vo_blackbox_final.mp3');
      audio.volume = Math.max(0, Math.min(1, this.masterVolume * 0.92));
      this.blackboxVoAudio = audio;
      audio.play().catch(() => {});
    } catch {
      // Headless or autoplay-blocked fallback already covered by synthesized chord
    }
  }

  public stopBlackboxFinalTransmission(): void {
    if (this.blackboxVoAudio) {
      try {
        this.blackboxVoAudio.pause();
        this.blackboxVoAudio.currentTime = 0;
      } catch {
        // Ignore cleanup errors
      }
      this.blackboxVoAudio = null;
    }
  }

  public playPlasmaOvercharge(overclocked = false): void {
    // High-voltage superheated plasma beam discharge
    this.playTone(overclocked ? 1850 : 1420, 260, 0.32, 'sawtooth', 0.26);
    this.playTone(overclocked ? 2640 : 2080, 540, 0.28, 'sine', 0.22, 0.02);
    this.playNoise(0.26, 2800, 'bandpass', 0.24);
    this.playTone(160, 48, 0.28, 'triangle', 0.24);
  }

  public playCryoBurst(overclocked = false): void {
    // Wide pressurized cryogenic blast wave + cascading frost chimes
    this.playNoise(0.42, 3200, 'highpass', 0.34);
    this.playNoise(0.32, 950, 'bandpass', 0.24, 0.02);
    this.playTone(overclocked ? 2800 : 2240, 920, 0.34, 'sine', 0.24);
    this.playTone(overclocked ? 3600 : 2980, 1480, 0.28, 'triangle', 0.18, 0.04);
    this.playTone(260, 68, 0.32, 'triangle', 0.22);
  }

  public playCryoThaw(): void {
    // Subtle crisp ice-crack recovery feedback
    this.playNoise(0.08, 3800, 'highpass', 0.12);
    this.playTone(2400, 1600, 0.07, 'sine', 0.09);
  }

  public playSingularitySpecial(overclocked = false): void {
    // Gravitational surge / forced collapse resonance
    this.playTone(overclocked ? 240 : 180, 42, 0.48, 'sawtooth', 0.32);
    this.playTone(880, 160, 0.36, 'sine', 0.22, 0.03);
    this.playNoise(0.38, 420, 'lowpass', 0.30);
  }

  public playPrototypeReload(category: 'plasma' | 'cryo' | 'singularity' | 'vortex_pulse', overclocked = false): void {
    if (category === 'cryo') {
      // Pressurized nitrogen canister hiss + lock click
      this.playNoise(0.24, 3000, 'highpass', 0.16);
      this.playTone(1120, 640, 0.14, 'sine', 0.11, 0.04);
    } else if (category === 'singularity') {
      // Magnetic containment hum discharge + recalibration
      this.playTone(260, 110, 0.26, 'sine', 0.16);
      this.playTone(440, 880, 0.20, 'triangle', 0.11, 0.14);
    } else if (category === 'vortex_pulse') {
      // Retro energy chamber unlatch, twin cell eject, recharge hum & magnetic snap
      this.playNoise(0.10, 2600, 'highpass', 0.14);
      this.playTone(720, 320, 0.16, 'triangle', 0.14, 0.03);
      this.playTone(420, 210, 0.14, 'sine', 0.11, 0.35);
      this.playTone(overclocked ? 360 : 280, overclocked ? 1280 : 940, 0.36, 'sine', 0.14, 0.72);
      if (overclocked) {
        this.playTone(640, 1640, 0.30, 'triangle', 0.10, 0.85);
      }
    } else {
      // Plasma battery cell vent
      this.playNoise(0.14, 2200, 'bandpass', 0.14);
      this.playTone(820, 380, 0.14, 'sawtooth', 0.10);
    }
  }

  // =========================================================================
  // XR-9 RESONANCE EMITTER & FOUR-PATH UPGRADE AUDIO (Phase 6.7.2 & 6.7.3)
  // Industrial / Mechanical / Experimental synthesis (zero external assets)
  // =========================================================================

  /** Heavy industrial electromagnetic capacitor discharge + mechanical coil snap */
  public playXr9Shot(variant: 'base' | 'borealis' | 'voltaic' | 'helios' | 'singularity' = 'base'): void {
    if (variant === 'borealis') {
      // Pressurized cryogenic manifold burst + crystalline shard crackle
      this.playNoise(0.20, 3400, 'highpass', 0.24);
      this.playNoise(0.16, 1650, 'bandpass', 0.26);
      this.playTone(980, 320, 0.14, 'triangle', 0.18);
      this.playTone(165, 52, 0.18, 'sine', 0.22);
      this.playTone(1480, 720, 0.08, 'sine', 0.11, 0.02);
      return;
    }
    if (variant === 'voltaic') {
      // High-voltage Tesla coil discharge + snapping transformer arc
      this.playTone(220, 58, 0.18, 'sawtooth', 0.28);
      this.playTone(1120, 280, 0.15, 'sawtooth', 0.18, 0.005);
      this.playNoise(0.14, 2900, 'bandpass', 0.30);
      this.playNoise(0.075, 4800, 'highpass', 0.20, 0.012);
      this.playTone(540, 880, 0.07, 'square', 0.07, 0.06);
      return;
    }
    if (variant === 'helios') {
      // Heavy thermal-plasma ignition thump + superheated vent roar
      this.playTone(145, 36, 0.24, 'sawtooth', 0.32);
      this.playTone(290, 92, 0.20, 'triangle', 0.22);
      this.playNoise(0.22, 820, 'lowpass', 0.34);
      this.playNoise(0.16, 2100, 'bandpass', 0.18, 0.02);
      return;
    }
    if (variant === 'singularity') {
      // Sub-bass gravimetric shear pulse + resonant metallic warp
      this.playTone(110, 28, 0.30, 'sine', 0.36);
      this.playTone(240, 62, 0.26, 'sawtooth', 0.20);
      this.playTone(620, 190, 0.20, 'triangle', 0.14, 0.02);
      this.playNoise(0.18, 640, 'bandpass', 0.24);
      return;
    }
    // Base XR-9
    this.playTone(175, 44, 0.19, 'sawtooth', 0.30);
    this.playTone(115, 38, 0.22, 'triangle', 0.26);
    this.playTone(540, 145, 0.14, 'sawtooth', 0.16, 0.005);
    this.playNoise(0.14, 1250, 'bandpass', 0.32);
    this.playNoise(0.065, 3100, 'highpass', 0.16, 0.01);
    this.playTone(260, 420, 0.09, 'triangle', 0.07, 0.09);
  }

  /** Mechanical coil charging hum & relay click (raise / handling) */
  public playXr9Charge(variant: 'base' | 'borealis' | 'voltaic' | 'helios' | 'singularity' = 'base'): void {
    this.playNoise(0.045, 1900, 'bandpass', 0.10);
    if (variant === 'borealis') {
      this.playNoise(0.12, 3200, 'highpass', 0.08, 0.02);
      this.playTone(340, 680, 0.20, 'sine', 0.10, 0.02);
    } else if (variant === 'voltaic') {
      this.playTone(260, 740, 0.18, 'sawtooth', 0.09, 0.02);
      this.playNoise(0.06, 4200, 'highpass', 0.09, 0.04);
    } else if (variant === 'helios') {
      this.playTone(140, 320, 0.24, 'sawtooth', 0.10, 0.02);
      this.playNoise(0.14, 900, 'lowpass', 0.10, 0.03);
    } else if (variant === 'singularity') {
      this.playTone(80, 190, 0.26, 'sine', 0.13, 0.02);
      this.playTone(420, 210, 0.22, 'triangle', 0.08, 0.04);
    } else {
      this.playTone(180, 460, 0.22, 'triangle', 0.11, 0.02);
      this.playTone(90, 230, 0.20, 'sine', 0.09, 0.02);
    }
  }

  /** Variant-specific impact sound */
  public playXr9Impact(variant: 'base' | 'borealis' | 'voltaic' | 'helios' | 'singularity' = 'base'): void {
    if (variant === 'borealis') {
      this.playNoise(0.10, 3600, 'highpass', 0.18);
      this.playTone(1240, 480, 0.09, 'triangle', 0.14);
      return;
    }
    if (variant === 'voltaic') {
      this.playNoise(0.11, 3200, 'bandpass', 0.22);
      this.playTone(920, 220, 0.12, 'sawtooth', 0.16);
      return;
    }
    if (variant === 'helios') {
      this.playNoise(0.24, 720, 'lowpass', 0.28);
      this.playTone(180, 48, 0.22, 'sawtooth', 0.20);
      this.playNoise(0.18, 2200, 'bandpass', 0.14, 0.03);
      return;
    }
    if (variant === 'singularity') {
      this.playTone(135, 38, 0.26, 'sine', 0.26);
      this.playTone(480, 140, 0.22, 'triangle', 0.15);
      return;
    }
    this.playNoise(0.13, 1450, 'bandpass', 0.22);
    this.playTone(320, 88, 0.12, 'triangle', 0.18);
    this.playNoise(0.07, 3400, 'highpass', 0.13, 0.01);
  }

  /** Restrained crystalline shatter when striking frozen Borealis targets */
  public playXr9BorealisShatter(): void {
    this.playNoise(0.18, 4200, 'highpass', 0.24);
    this.playTone(1820, 620, 0.14, 'triangle', 0.16);
    this.playTone(1340, 440, 0.12, 'sine', 0.12, 0.03);
  }

  /** Secondary electromagnetic / Voltaic arc chain */
  public playXr9Chain(intensity = 1.0): void {
    const vol = Math.min(1.2, Math.max(0.45, intensity));
    this.playNoise(0.09, 2800, 'bandpass', 0.18 * vol);
    this.playTone(840, 290, 0.11, 'sawtooth', 0.13 * vol);
    this.playTone(420, 660, 0.08, 'triangle', 0.09 * vol, 0.02);
  }

  /** Helios localized thermal zone crackling sizzle */
  public playXr9HeliosTick(): void {
    this.playNoise(0.12, 1400, 'bandpass', 0.09);
    this.playTone(190, 95, 0.10, 'sawtooth', 0.06);
  }

  /** Singularity high-penetration resonance shockwave release */
  public playXr9SingularityShockwave(): void {
    this.playTone(165, 26, 0.42, 'sawtooth', 0.36);
    this.playTone(92, 24, 0.46, 'sine', 0.34);
    this.playNoise(0.32, 620, 'lowpass', 0.34);
    this.playTone(760, 180, 0.24, 'triangle', 0.16, 0.02);
  }

  /** Resonance Cell cartridge release & capacitor vent */
  public playXr9ReloadStart(): void {
    this.playNoise(0.065, 1350, 'bandpass', 0.16);
    this.playTone(310, 140, 0.08, 'triangle', 0.13);
    this.playNoise(0.18, 2400, 'bandpass', 0.12, 0.05);
    this.playTone(460, 190, 0.16, 'sine', 0.09, 0.06);
  }

  /** Fresh Resonance Cell mechanical seat & contact snap */
  public playXr9ReloadSeat(): void {
    this.playNoise(0.06, 1180, 'bandpass', 0.18);
    this.playTone(210, 390, 0.07, 'triangle', 0.14);
    this.playNoise(0.04, 2900, 'highpass', 0.10, 0.03);
  }

  /** Charging lever lock + vacuum-tube coil stabilization hum */
  public playXr9ReloadFinish(): void {
    this.playNoise(0.06, 1950, 'bandpass', 0.16);
    this.playTone(280, 560, 0.18, 'triangle', 0.13, 0.03);
    this.playTone(140, 280, 0.20, 'sine', 0.11, 0.03);
  }

  /** Weapon inspection mechanical handling clack + subtle vacuum-tube hum */
  public playXr9Inspect(): void {
    this.playNoise(0.05, 1650, 'bandpass', 0.11);
    this.playTone(240, 310, 0.12, 'triangle', 0.08, 0.04);
    this.playTone(120, 145, 0.34, 'sine', 0.07, 0.14);
    this.playNoise(0.04, 2200, 'bandpass', 0.09, 0.55);
  }

  public playVortexImpact(overclocked = false): void {
    // Punchy emerald energy detonation + plasma crackle + harmonic decay
    this.playNoise(overclocked ? 0.56 : 0.44, 480, 'lowpass', overclocked ? 0.48 : 0.40);
    this.playNoise(0.22, 2200, 'bandpass', 0.26, 0.02);
    this.playTone(overclocked ? 210 : 170, 34, 0.42, 'sawtooth', 0.34);
    this.playTone(overclocked ? 1180 : 920, 160, 0.28, 'sine', 0.22);
    if (overclocked) {
      // Overdrive lingering shockwave & chain pulse shimmer
      this.playTone(1760, 440, 0.32, 'triangle', 0.18, 0.04);
      this.playTone(2340, 680, 0.28, 'sine', 0.14, 0.08);
    }
  }

  public playDualPistolShot(explosive = false): void {
    this.playDualEnergyShot('right', explosive);
  }

  public playDualEnergyShot(hand: 'left' | 'right', upgraded = false): void {
    // Distinct explosive energy dual-pistol discharge with subtle per-hand pitch separation
    const pitchMult = hand === 'left' ? 0.94 : 1.06;
    if (upgraded) {
      // Upgraded Overclocked Hyperion-X Dual Energy Cores
      this.playTone(1580 * pitchMult, 210 * pitchMult, 0.20, 'sawtooth', 0.24);
      this.playTone(2320 * pitchMult, 440 * pitchMult, 0.16, 'sine', 0.20, 0.01);
      this.playTone(260 * pitchMult, 52, 0.18, 'triangle', 0.26);
      this.playNoise(0.14, 1500, 'bandpass', 0.30);
    } else {
      // Standard Emergency Protocol Explosive Energy Dual Pistols
      this.playTone(1180 * pitchMult, 190 * pitchMult, 0.16, 'sawtooth', 0.20);
      this.playTone(1740 * pitchMult, 360 * pitchMult, 0.13, 'sine', 0.16, 0.01);
      this.playTone(220 * pitchMult, 58, 0.14, 'triangle', 0.22);
      this.playNoise(0.11, 1750, 'bandpass', 0.24);
    }
  }

  public playDualEnergyImpact(upgraded = false): void {
    this.playNoise(upgraded ? 0.52 : 0.38, 420, 'lowpass', upgraded ? 0.48 : 0.38);
    this.playNoise(0.20, 1950, 'bandpass', 0.24, 0.015);
    this.playTone(upgraded ? 185 : 155, 30, 0.38, 'sawtooth', 0.32);
    this.playTone(upgraded ? 1080 : 820, 150, 0.24, 'sine', 0.20);
  }

  public playArmoredGroan(): void {
    // Deep armored metallic resonant bellow
    const base = 54 + Math.random() * 14;
    this.playTone(base, base * 0.72, 0.72, 'sawtooth', 0.22);
    this.playTone(base * 1.5, base * 1.1, 0.60, 'triangle', 0.14, 0.04);
    this.playNoise(0.48, 260, 'lowpass', 0.18);
  }

  public playArmoredSlam(): void {
    // Massive seismic ground slam impact
    this.playNoise(0.65, 220, 'lowpass', 0.56);
    this.playNoise(0.26, 980, 'bandpass', 0.28, 0.02);
    this.playTone(92, 22, 0.58, 'sawtooth', 0.42);
    this.playTone(58, 18, 0.64, 'sine', 0.38, 0.02);
  }

  public playArmoredDeath(): void {
    // Heavy armor collapse + reactor vent hiss
    this.playTone(110, 28, 0.65, 'sawtooth', 0.26);
    this.playNoise(0.55, 340, 'lowpass', 0.30);
    this.playNoise(0.45, 2400, 'highpass', 0.16, 0.18);
  }

  public playArmorHit(): void {
    // Crisp metallic ricochet/clank when bullets strike intact containment armor
    const pitch = 1480 + Math.random() * 340;
    this.playTone(pitch, pitch * 0.62, 0.09, 'triangle', 0.20);
    this.playTone(pitch * 1.48, pitch * 1.15, 0.06, 'sine', 0.14, 0.01);
    this.playNoise(0.06, 3600, 'bandpass', 0.18);
  }

  public playArmorBreak(): void {
    // Heavy metallic plate shatter + pressurized hiss when containment armor breaks
    this.playNoise(0.32, 2800, 'bandpass', 0.38);
    this.playNoise(0.26, 480, 'lowpass', 0.34, 0.02);
    this.playTone(920, 220, 0.24, 'sawtooth', 0.24);
    this.playTone(1640, 680, 0.18, 'triangle', 0.20, 0.03);
    this.playNoise(0.36, 4200, 'highpass', 0.16, 0.12);
  }

  public playAgileHiss(): void {
    // Sharp agile test subject chitter/hiss
    this.playNoise(0.22, 3200, 'bandpass', 0.20);
    this.playTone(920, 1480, 0.12, 'sawtooth', 0.11);
    this.playTone(1320, 640, 0.16, 'triangle', 0.10, 0.08);
  }

  public playAgileLunge(): void {
    // Rapid slashing lunge shriek + air tear
    this.playNoise(0.18, 2400, 'bandpass', 0.28);
    this.playTone(680, 220, 0.16, 'sawtooth', 0.22);
    this.playTone(1480, 520, 0.12, 'square', 0.10);
  }

  public playAgileDeath(): void {
    this.playTone(840, 180, 0.32, 'sawtooth', 0.18);
    this.playNoise(0.24, 2100, 'bandpass', 0.18, 0.03);
  }

  public playTrapActivate(kind: string): void {
    if (kind === 'auto_turret') {
      this.playTone(440, 880, 0.18, 'triangle', 0.16);
      this.playTone(880, 1320, 0.22, 'sine', 0.14, 0.12);
    } else if (kind === 'reactor_purge') {
      this.playTone(120, 380, 0.65, 'sawtooth', 0.24);
      this.playNoise(0.55, 650, 'lowpass', 0.26, 0.08);
    } else {
      // Electric arc surge
      this.playNoise(0.32, 2600, 'bandpass', 0.26);
      this.playTone(220, 960, 0.28, 'sawtooth', 0.18);
      this.playTone(1420, 480, 0.24, 'square', 0.12, 0.06);
    }
  }

  public playTurretShot(): void {
    this.playNoise(0.055, 2200, 'bandpass', 0.18);
    this.playTone(420, 120, 0.05, 'square', 0.12);
  }

  public playBuildablePartPickup(): void {
    this.playTone(540, 810, 0.10, 'triangle', 0.16);
    this.playTone(810, 1080, 0.14, 'sine', 0.16, 0.08);
  }

  public playBuildableCraft(): void {
    // Mechanical wrench & assembly chime
    this.playNoise(0.08, 1800, 'bandpass', 0.20);
    this.playTone(392, 523.25, 0.14, 'triangle', 0.18, 0.06);
    this.playTone(523.25, 783.99, 0.22, 'sine', 0.18, 0.18);
    this.playTone(783.99, 1046.5, 0.30, 'triangle', 0.18, 0.32);
  }

  public playBuildableDeploy(): void {
    this.playNoise(0.10, 1200, 'lowpass', 0.24);
    this.playTone(260, 520, 0.18, 'triangle', 0.16, 0.04);
    this.playTone(520, 880, 0.22, 'sine', 0.14, 0.14);
  }

  public playDefibActivate(): void {
    // Emergency Defib capacitor whine + heartbeat pulse
    this.playTone(220, 740, 0.48, 'sine', 0.18);
    this.playTone(440, 980, 0.38, 'triangle', 0.12, 0.12);
    this.playNoise(0.14, 2400, 'highpass', 0.10, 0.05);
  }

  public playReviveComplete(): void {
    // Defibrillator discharge thump + uplifting recovery chord
    this.playTone(140, 48, 0.20, 'triangle', 0.32);
    this.playNoise(0.10, 2800, 'highpass', 0.18);
    this.playTone(440, 554.37, 0.16, 'sine', 0.18, 0.08);
    this.playTone(554.37, 659.25, 0.18, 'sine', 0.18, 0.18);
    this.playTone(659.25, 880, 0.34, 'triangle', 0.20, 0.28);
  }

  public playDefibMachineVanish(): void {
    // Power-down warp & decommission sequence after 3rd solo purchase
    this.playTone(880, 180, 0.65, 'sawtooth', 0.18);
    this.playTone(660, 110, 0.72, 'sine', 0.18, 0.08);
    this.playNoise(0.45, 1600, 'bandpass', 0.16, 0.05);
  }

  public playBossSpawn(): void {
    // Deep industrial horn + heavy mechanical deployment slam
    this.playTone(95, 52, 0.95, 'sawtooth', 0.24);
    this.playTone(142, 74, 0.85, 'triangle', 0.20, 0.06);
    this.playNoise(0.45, 380, 'lowpass', 0.30, 0.04);
    this.playTone(440, 220, 0.35, 'square', 0.09, 0.14);
  }

  public playBossHit(weakSpot: boolean, resisted: boolean): void {
    if (weakSpot) {
      this.playTone(1180, 1620, 0.08, 'triangle', 0.22);
      this.playTone(720, 460, 0.09, 'sine', 0.16, 0.01);
      this.playNoise(0.05, 3200, 'bandpass', 0.14);
    } else if (resisted) {
      this.playTone(820, 420, 0.07, 'square', 0.11);
      this.playNoise(0.06, 2600, 'bandpass', 0.15);
    } else {
      this.playTone(210, 95, 0.08, 'triangle', 0.18);
      this.playNoise(0.05, 900, 'lowpass', 0.14);
    }
  }

  public playBossPhaseTransition(phaseIndex: number): void {
    const pitchBoost = 1 + Math.min(3, phaseIndex) * 0.12;
    this.playTone(120 * pitchBoost, 58, 0.72, 'sawtooth', 0.28);
    this.playTone(260 * pitchBoost, 620 * pitchBoost, 0.42, 'triangle', 0.20, 0.05);
    this.playTone(520 * pitchBoost, 310 * pitchBoost, 0.48, 'sine', 0.18, 0.28);
    this.playNoise(0.42, 1200, 'bandpass', 0.26, 0.06);
  }

  public playBossTelegraph(kind: 'slam' | 'lunge' | 'projectile' | 'sweep'): void {
    if (kind === 'slam') {
      this.playTone(160, 420, 0.48, 'sawtooth', 0.20);
      this.playTone(90, 180, 0.50, 'triangle', 0.22, 0.04);
    } else if (kind === 'lunge') {
      this.playTone(240, 680, 0.36, 'sawtooth', 0.20);
      this.playNoise(0.28, 1800, 'bandpass', 0.18, 0.05);
    } else if (kind === 'projectile') {
      this.playTone(420, 980, 0.34, 'sine', 0.18);
      this.playTone(620, 1240, 0.28, 'triangle', 0.14, 0.06);
    } else {
      this.playTone(300, 140, 0.32, 'sawtooth', 0.18);
      this.playNoise(0.24, 1400, 'bandpass', 0.20, 0.02);
    }
  }

  public playBossAttackExecute(kind: 'slam' | 'lunge' | 'projectile' | 'sweep'): void {
    if (kind === 'slam') {
      this.playTone(110, 32, 0.46, 'triangle', 0.38);
      this.playNoise(0.38, 420, 'lowpass', 0.36);
      this.playNoise(0.20, 1600, 'bandpass', 0.20, 0.02);
    } else if (kind === 'lunge') {
      this.playNoise(0.24, 980, 'bandpass', 0.30);
      this.playTone(320, 92, 0.26, 'sawtooth', 0.26);
    } else if (kind === 'projectile') {
      this.playTone(880, 260, 0.16, 'sawtooth', 0.20);
      this.playNoise(0.10, 2600, 'highpass', 0.14);
    } else {
      this.playNoise(0.22, 1900, 'bandpass', 0.28);
      this.playTone(460, 150, 0.20, 'sawtooth', 0.22);
    }
  }

  public playBossDefeat(): void {
    this.playTone(260, 48, 0.95, 'sawtooth', 0.28);
    this.playNoise(0.55, 620, 'lowpass', 0.30, 0.04);
    this.playTone(392, 523.25, 0.22, 'triangle', 0.18, 0.35);
    this.playTone(523.25, 659.25, 0.26, 'sine', 0.20, 0.52);
    this.playTone(659.25, 783.99, 0.42, 'triangle', 0.22, 0.70);
  }

  private playMetallicCreak(scale = 1.0): void {
    const ambScale = this.ambientVolume * scale;
    if (ambScale <= 0.01) return;
    const baseFreq = 118 + Math.random() * 68;
    const endFreq = baseFreq * (0.62 + Math.random() * 0.22);
    const dur = 0.75 + Math.random() * 0.55;
    // Subtle groaning steel bulkhead stress + faint high metallic resonance
    this.playTone(baseFreq, endFreq, dur, 'triangle', 0.016 * ambScale);
    this.playTone(baseFreq * 2.7, endFreq * 2.5, dur * 0.72, 'sine', 0.008 * ambScale, 0.06);
    this.playNoise(dur * 0.65, 1650 + Math.random() * 550, 'bandpass', 0.009 * ambScale, 0.04);
  }

  private playFacilityEcho(scale = 1.0): void {
    const ambScale = this.ambientVolume * scale;
    if (ambScale <= 0.01) return;
    const freq = 240 + Math.random() * 190;
    // Soft hollow industrial knock/pipe resonance with 2 decaying corridor reflections
    this.playTone(freq, freq * 0.72, 0.22, 'sine', 0.015 * ambScale, 0);
    this.playNoise(0.18, 720, 'bandpass', 0.011 * ambScale, 0.01);
    this.playTone(freq * 0.96, freq * 0.68, 0.26, 'sine', 0.009 * ambScale, 0.24);
    this.playTone(freq * 0.92, freq * 0.64, 0.30, 'sine', 0.005 * ambScale, 0.50);
  }

  public getDepartmentAmbientProfile(zone: ZoneId): {
    id: 'research_wing' | 'military_barracks' | 'power_station' | 'testing_chamber' | 'sublevel_zero' | 'logistics' | 'exterior';
    label: string;
    description: string;
  } {
    switch (zone) {
      case 'lab':
      case 'research':
      case 'archives':
      case 'aux_research':
        return {
          id: 'research_wing',
          label: 'RESEARCH WING',
          description: 'Clean-room ventilation, electrical instrumentation hum, distant lab machinery',
        };
      case 'barracks':
      case 'ops':
      case 'security_annex':
        return {
          id: 'military_barracks',
          label: 'MILITARY OPERATIONS & BARRACKS',
          description: 'Restrained radio static, distant muffled PA chimes, quarters ventilation',
        };
      case 'power':
      case 'reactor':
      case 'tunnels':
      case 'service_tunnel':
        return {
          id: 'power_station',
          label: 'POWER & REACTOR COMPLEX',
          description: '60Hz/120Hz electrical transformer hum, turbine cadence, pressurized coolant lines',
        };
      case 'testing':
        return {
          id: 'testing_chamber',
          label: 'CENTRAL TESTING CHAMBER',
          description: 'Experimental emitter harmonics, subtle resonant field hum',
        };
      case 'sublevel_zero':
      case 'containment':
        return {
          id: 'sublevel_zero',
          label: 'SUB-LEVEL ZERO & CONTAINMENT',
          description: 'Subdued deep subterranean mechanical thrum, containment lock hum, structural creaks',
        };
      case 'exterior':
        return {
          id: 'exterior',
          label: 'SURFACE COMPOUND',
          description: 'Open-air night wind, distant perimeter beacon',
        };
      default:
        return {
          id: 'logistics',
          label: 'LOGISTICS & FREIGHT',
          description: 'Industrial freight bay ventilation, distant overhead crane resonance',
        };
    }
  }

  private playPannedNoise(
    duration: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    gainVal: number,
    pan = 0,
    delay = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0005, gainVal), now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);
    src.connect(filter).connect(gain);
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
      gain.connect(panner).connect(this.getOutputNode(ctx));
    } else {
      gain.connect(this.getOutputNode(ctx));
    }
    src.start(now);
    src.stop(now + duration + 0.03);
  }

  private playPannedTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainVal: number,
    pan = 0,
    delay = 0
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0005, gainVal), now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);
    osc.connect(gain);
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), now);
      gain.connect(panner).connect(this.getOutputNode(ctx));
    } else {
      gain.connect(this.getOutputNode(ctx));
    }
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  /**
   * Phase 6.7.18: Tactile Cold-War cassette / reel-to-reel deck click for Audio Logs.
   */
  public playTapeClick(start: boolean): void {
    const vol = Math.max(0.2, Math.min(1, this.dialogueVolume));
    if (start) {
      this.playNoise(0.045, 2400, 'bandpass', 0.12 * vol);
      this.playTone(340, 210, 0.055, 'triangle', 0.11 * vol, 0.01);
      this.playNoise(0.14, 1500, 'bandpass', 0.04 * vol, 0.05);
    } else {
      this.playNoise(0.035, 1900, 'bandpass', 0.10 * vol);
      this.playTone(220, 140, 0.045, 'triangle', 0.09 * vol);
    }
  }

  /**
   * Phase 6.7.18: Crisp manila folder / paper rustle when opening or closing a Classified Document.
   */
  public playPaperRustle(): void {
    this.playNoise(0.09, 2600, 'bandpass', 0.09);
    this.playNoise(0.07, 1600, 'highpass', 0.06, 0.04);
  }

  /**
   * Phase 6.7.18: Restrained, spatialized environmental event SFX (never overpowers combat or dialogue).
   */
  public playSpatialEnvironmentalCue(
    kind:
      | 'distant_machinery'
      | 'fluorescent_flicker'
      | 'emergency_indicator'
      | 'pa_radio_fragment'
      | 'display_state_shift'
      | 'sealed_bulkhead_knock',
    pan = 0,
    intensity = 1.0
  ): void {
    if (!this.unlocked || this.muted || this.paused) return;
    const scale = Math.max(0, Math.min(1, this.ambientVolume * this.dialogueDuckFactor * intensity));
    if (scale <= 0.01) return;

    switch (kind) {
      case 'distant_machinery':
        // Distant industrial pump / turbine spin-up & mechanical clank
        this.playPannedTone(58, 92, 1.85, 'sawtooth', 0.022 * scale, pan);
        this.playPannedNoise(1.4, 340, 'lowpass', 0.026 * scale, pan, 0.15);
        this.playPannedTone(140, 74, 0.24, 'triangle', 0.024 * scale, pan, 1.55);
        break;
      case 'fluorescent_flicker':
        // Subtle 120Hz ballast buzz & starter snap
        this.playPannedTone(120, 118, 0.18, 'sawtooth', 0.015 * scale, pan);
        this.playPannedNoise(0.045, 3200, 'bandpass', 0.018 * scale, pan, 0.04);
        this.playPannedTone(120, 122, 0.14, 'sawtooth', 0.013 * scale, pan, 0.22);
        break;
      case 'emergency_indicator':
        // Muted industrial status relay click + soft low-priority amber pulse
        this.playPannedTone(460, 440, 0.14, 'sine', 0.014 * scale, pan);
        this.playPannedNoise(0.03, 2100, 'bandpass', 0.012 * scale, pan);
        break;
      case 'pa_radio_fragment':
        // Distant hallway PA chime + brief muffled radio carrier squelch (strictly atmospheric)
        this.playPannedNoise(0.26, 1750, 'bandpass', 0.020 * scale, pan);
        this.playPannedTone(523.25, 523.25, 0.22, 'sine', 0.014 * scale, pan, 0.08);
        this.playPannedTone(392.0, 392.0, 0.28, 'sine', 0.012 * scale, pan, 0.30);
        this.playPannedNoise(0.18, 1300, 'bandpass', 0.014 * scale, pan, 0.56);
        break;
      case 'display_state_shift':
        // Cold-War CRT degauss hum & subtle telemetry chirp
        this.playPannedTone(180, 96, 0.28, 'triangle', 0.014 * scale, pan);
        this.playPannedTone(980, 1180, 0.06, 'sine', 0.011 * scale, pan, 0.12);
        break;
      case 'sealed_bulkhead_knock':
        // Three muffled heavy thuds behind a distant sealed bulkhead
        this.playPannedTone(76, 36, 0.26, 'sine', 0.040 * scale, pan, 0.0);
        this.playPannedNoise(0.14, 240, 'lowpass', 0.032 * scale, pan, 0.0);
        this.playPannedTone(72, 34, 0.26, 'sine', 0.036 * scale, pan, 0.52);
        this.playPannedNoise(0.14, 220, 'lowpass', 0.028 * scale, pan, 0.52);
        this.playPannedTone(68, 32, 0.30, 'sine', 0.032 * scale, pan, 1.06);
        break;
    }
  }

  /**
   * Subtle, department-specific environmental audio cues layered softly over
   * `ambient_bunker.mp3`. Respects ambient volume, dialogue ducking, and prevents
   * overlapping or stacking loops.
   */
  public updateZoneAmbience(zone: ZoneId, powerOn: boolean, dt: number): void {
    if (!this.unlocked || this.muted || this.paused) return;

    const profile = this.getDepartmentAmbientProfile(zone);
    const isDeepUnderground =
      profile.id === 'sublevel_zero' ||
      zone === 'tunnels' ||
      zone === 'service_tunnel' ||
      zone === 'reactor';
    this.ambientBaseVolume =
      profile.id === 'exterior'
        ? 0.09
        : profile.id === 'sublevel_zero'
          ? 0.24
          : profile.id === 'power_station'
            ? 0.23
            : 0.20;

    if (this.ambientAudio) {
      if (this.ambientAudio.paused) {
        this.ambientAudio.play().catch(() => {});
      }
      const targetVol = this.computeTargetAmbientVolume();
      if (Math.abs(this.ambientAudio.volume - targetVol) > 0.005) {
        this.ambientAudio.volume = Math.max(
          0,
          Math.min(1, this.ambientAudio.volume + (targetVol - this.ambientAudio.volume) * Math.min(1, dt * 2.5))
        );
      }
    }

    if (!this.ctx || this.ctx.state !== 'running' || this.ambientVolume <= 0.01) return;

    if (this.lastAmbienceZone !== zone) {
      this.lastAmbienceZone = zone;
      this.zoneAmbienceTimer = Math.min(this.zoneAmbienceTimer, 2.2);
    }

    this.zoneAmbienceTimer -= dt;
    if (this.zoneAmbienceTimer > 0) return;

    // Schedule next subtle department cue 6.5 - 12.0 seconds later so combat & dialogue always dominate
    this.zoneAmbienceTimer = 6.5 + Math.random() * 5.5;
    const ambScale = this.ambientVolume * this.dialogueDuckFactor;
    const pan = (Math.random() * 2 - 1) * 0.55;

    if (profile.id === 'exterior') {
      // Open-air night wind gust + distant perimeter beacon when unpowered
      this.playPannedNoise(1.45, 360, 'lowpass', 0.026 * ambScale, pan);
      if (!powerOn && Math.random() < 0.35) {
        this.playPannedTone(520, 480, 0.32, 'sine', 0.012 * ambScale, pan, 0.25);
      }
      return;
    }

    const roll = Math.random();
    if (roll < 0.22) {
      this.playMetallicCreak(isDeepUnderground ? 1.05 : 0.85);
      return;
    }
    if (roll < 0.38) {
      this.playFacilityEcho(isDeepUnderground ? 1.05 : 0.85);
      return;
    }

    switch (profile.id) {
      case 'power_station':
        // Electrical 60Hz/120Hz transformer hum, turbine pulse, or pressurized coolant hiss
        if (powerOn && Math.random() < 0.65) {
          this.playPannedTone(60, 61.5, 1.5, 'sine', 0.022 * ambScale, pan);
          this.playPannedTone(120, 118, 1.3, 'triangle', 0.011 * ambScale, pan, 0.05);
        } else {
          this.playPannedNoise(0.95, 1080, 'bandpass', 0.018 * ambScale, pan);
        }
        break;
      case 'research_wing':
        // Clean-room HVAC airflow, delicate electrical instrument hum, or distant lab telemetry
        if (powerOn && Math.random() < 0.52) {
          this.playPannedTone(880, 880, 0.055, 'sine', 0.010 * ambScale, pan);
          this.playPannedTone(1174, 1174, 0.045, 'sine', 0.008 * ambScale, pan, 0.14);
          this.playPannedTone(180, 182, 0.9, 'sine', 0.008 * ambScale, -pan * 0.5);
        } else {
          this.playPannedNoise(1.15, 640, 'bandpass', 0.016 * ambScale, pan);
        }
        break;
      case 'military_barracks':
        // Restrained radio squelch static, distant muffled PA relay, or quarters ventilation
        if (Math.random() < 0.45) {
          this.playPannedNoise(0.28, 1850, 'bandpass', 0.014 * ambScale, pan);
          this.playPannedTone(440, 420, 0.09, 'sine', 0.008 * ambScale, pan, 0.06);
        } else {
          this.playPannedNoise(1.05, 460, 'lowpass', 0.017 * ambScale, pan);
        }
        break;
      case 'testing_chamber':
        // Experimental apparatus harmonic hum & subtle resonant field shimmer
        if (powerOn) {
          this.playPannedTone(110, 114, 1.6, 'sine', 0.016 * ambScale, pan);
          this.playPannedTone(220, 224, 1.2, 'triangle', 0.009 * ambScale, -pan, 0.15);
        } else {
          this.playPannedNoise(1.1, 540, 'bandpass', 0.015 * ambScale, pan);
        }
        break;
      case 'sublevel_zero':
        // Subdued deep mechanical containment thrum & distant structural groan
        this.playPannedTone(52, 49, 1.8, 'sine', 0.022 * ambScale, pan);
        if (powerOn) {
          this.playPannedTone(156, 152, 1.1, 'triangle', 0.009 * ambScale, -pan * 0.6, 0.1);
        } else {
          this.playPannedNoise(1.2, 310, 'lowpass', 0.018 * ambScale, pan);
        }
        break;
      default:
        // Warehouse / Loading Bay: freight bay ventilation draft
        this.playPannedNoise(1.0, 440, 'lowpass', 0.017 * ambScale, pan);
        break;
    }
  }

  // =========================================================================
  // PHASE 6.7.6: PROTOCOL: GENESIS ORIGINAL ENVIRONMENTAL & INTERCOM AUDIO
  // =========================================================================
  public playGenesisCue(cue: 'intercom' | 'activation' | 'diversion' | 'alarm' | 'thorne_static'): void {
    switch (cue) {
      case 'activation':
        // Deep subterranean vault unseal + Cold-War terminal harmonic sequence
        this.playNoise(0.24, 520, 'lowpass', 0.22);
        this.playTone(196, 293.66, 0.24, 'triangle', 0.16);
        this.playTone(293.66, 440, 0.26, 'sine', 0.16, 0.14);
        this.playTone(440, 587.33, 0.36, 'sine', 0.18, 0.28);
        break;
      case 'intercom':
        // Crisp Cold-War magnetic intercom squelch click
        this.playNoise(0.065, 2200, 'bandpass', 0.12);
        this.playTone(920, 740, 0.055, 'triangle', 0.09);
        this.playTone(1240, 1180, 0.045, 'sine', 0.07, 0.045);
        break;
      case 'thorne_static':
        // Distinct Sanctum broadcast carrier tone + clinical static burst
        this.playNoise(0.18, 1650, 'bandpass', 0.14);
        this.playTone(540, 520, 0.18, 'sawtooth', 0.09);
        this.playTone(810, 780, 0.14, 'sine', 0.08, 0.08);
        break;
      case 'diversion':
        // Heavy high-voltage power bus reroute + conduit pressure surge
        this.playNoise(0.65, 340, 'lowpass', 0.28);
        this.playTone(95, 46, 0.72, 'sawtooth', 0.22);
        this.playTone(260, 110, 0.55, 'triangle', 0.16, 0.08);
        this.playNoise(0.28, 1900, 'bandpass', 0.14, 0.12);
        break;
      case 'alarm':
        // Original restrained subterranean containment klaxon (two-tone low industrial pulse)
        this.playTone(392, 311, 0.32, 'sawtooth', 0.13);
        this.playTone(311, 247, 0.36, 'triangle', 0.12, 0.34);
        this.playNoise(0.14, 900, 'bandpass', 0.06, 0.02);
        break;
    }
  }

  // =========================================================================
  // PHASE 6.7.7: VANCE — THE OVERLOADED ORIGINAL ENCOUNTER AUDIO CUES
  // =========================================================================
  public playOverloadedCue(
    cue: 'transform' | 'instability' | 'surge' | 'charge' | 'node_hit' | 'defeat' | 'sanctum_unlock'
  ): void {
    switch (cue) {
      case 'transform':
        // Deep subterranean containment overload swell + X-09 harmonic crackle
        this.playNoise(0.85, 420, 'lowpass', 0.28);
        this.playTone(72, 168, 0.95, 'sawtooth', 0.22);
        this.playTone(144, 340, 0.85, 'triangle', 0.18, 0.08);
        this.playNoise(0.38, 2200, 'bandpass', 0.14, 0.28);
        break;
      case 'instability':
        // Distinct high-contrast crystalline resonance vent signaling exposed Containment Nodes
        this.playTone(520, 1040, 0.26, 'sine', 0.18);
        this.playTone(780, 1560, 0.24, 'triangle', 0.16, 0.06);
        this.playNoise(0.22, 2800, 'bandpass', 0.14, 0.04);
        break;
      case 'surge':
        // Rising low-mid containment discharge charge-up
        this.playTone(135, 360, 0.55, 'sawtooth', 0.20);
        this.playTone(88, 176, 0.58, 'triangle', 0.20, 0.03);
        break;
      case 'charge':
        // Sharp kinetic acceleration cue for Overloaded Charge telegraph
        this.playTone(220, 620, 0.38, 'sawtooth', 0.20);
        this.playNoise(0.26, 1650, 'bandpass', 0.18, 0.04);
        break;
      case 'node_hit':
        // Crisp resonance feedback on vulnerable Containment Node damage
        this.playTone(1340, 1880, 0.09, 'triangle', 0.22);
        this.playTone(860, 540, 0.10, 'sine', 0.16, 0.015);
        this.playNoise(0.055, 3400, 'bandpass', 0.14);
        break;
      case 'defeat':
        // Containment power-down discharge + stabilizing harmonic release
        this.playTone(310, 54, 1.15, 'sawtooth', 0.26);
        this.playNoise(0.65, 580, 'lowpass', 0.26, 0.05);
        this.playTone(440, 220, 0.65, 'sine', 0.16, 0.22);
        break;
      case 'sanctum_unlock':
        // Heavy armored bulkhead mag-lock release + clearance chime
        this.playNoise(0.32, 360, 'lowpass', 0.24);
        this.playTone(165, 110, 0.30, 'triangle', 0.20);
        this.playTone(392, 523.25, 0.22, 'sine', 0.16, 0.26);
        this.playTone(523.25, 659.25, 0.34, 'triangle', 0.18, 0.44);
        break;
    }
  }

  // =========================================================================
  // PHASE 6.7.8: DR. ARIS THORNE — ASCENDANT ORIGINAL ENCOUNTER AUDIO CUES
  // =========================================================================
  public playAscendantCue(
    cue:
      | 'transform'
      | 'phase_shift'
      | 'telegraph'
      | 'shield_hit'
      | 'shield_break'
      | 'relay_activate'
      | 'tether'
      | 'core_exposed'
      | 'defeat'
  ): void {
    switch (cue) {
      case 'transform':
        // Clinical Cold-War containment surge ascending into harmonic X-12 resonance
        this.playNoise(0.95, 520, 'lowpass', 0.26);
        this.playTone(65, 196, 1.05, 'sawtooth', 0.20);
        this.playTone(196, 440, 0.90, 'triangle', 0.16, 0.12);
        this.playTone(392, 784, 0.75, 'sine', 0.14, 0.30);
        break;
      case 'phase_shift':
        // Distinct clinical containment frequency escalation between Phases A/B/C
        this.playTone(220, 440, 0.35, 'sawtooth', 0.18);
        this.playTone(330, 660, 0.42, 'triangle', 0.16, 0.08);
        this.playNoise(0.28, 1800, 'bandpass', 0.14, 0.05);
        break;
      case 'telegraph':
        // Crisp high-readability X-12 discharge telegraph
        this.playTone(310, 620, 0.32, 'triangle', 0.16);
        this.playNoise(0.18, 2200, 'bandpass', 0.12, 0.02);
        break;
      case 'shield_hit':
        // Metallic kinetic barrier deflection ring
        this.playTone(980, 740, 0.08, 'sine', 0.14);
        this.playNoise(0.05, 3200, 'bandpass', 0.10);
        break;
      case 'shield_break':
        // Shattering kinetic barrier collapse + vulnerability chime
        this.playNoise(0.35, 2400, 'bandpass', 0.22);
        this.playTone(1180, 290, 0.36, 'sawtooth', 0.20);
        this.playTone(587.33, 880, 0.22, 'sine', 0.16, 0.14);
        break;
      case 'relay_activate':
        // Heavy Emergency Purge Relay switch throw + capacitor discharge
        this.playNoise(0.16, 850, 'lowpass', 0.22);
        this.playTone(261.63, 392, 0.18, 'triangle', 0.18);
        this.playTone(523.25, 783.99, 0.26, 'sine', 0.16, 0.14);
        break;
      case 'tether':
        // Pylon tether lock-on hum + critical alert tone
        this.playTone(110, 220, 0.55, 'sawtooth', 0.20);
        this.playTone(440, 880, 0.38, 'triangle', 0.15, 0.10);
        this.playNoise(0.32, 1400, 'bandpass', 0.14, 0.06);
        break;
      case 'core_exposed':
        // Urgent 4-second chest core vulnerability chime
        this.playTone(659.25, 1318.5, 0.22, 'sine', 0.20);
        this.playTone(880, 1760, 0.20, 'triangle', 0.16, 0.08);
        break;
      case 'defeat':
        // Full X-12 containment discharge + facility stabilization chord
        this.playTone(293.66, 48, 1.35, 'sawtooth', 0.26);
        this.playNoise(0.75, 620, 'lowpass', 0.26, 0.06);
        this.playTone(392, 523.25, 0.55, 'sine', 0.16, 0.55);
        this.playTone(523.25, 659.25, 0.65, 'triangle', 0.14, 0.80);
        break;
    }
  }

  // =========================================================================
  // PHASE 6.7.9: THE FINAL CHOICE — ENDING & OVERRIDE AUDIO SEQUENCES
  // =========================================================================
  public playFinalChoiceCue(
    cue:
      | 'pylon_calm'
      | 'terminal_open'
      | 'vote_cast'
      | 'vote_tick'
      | 'story_seal'
      | 'story_finale'
      | 'survival_override'
      | 'survival_resume'
  ): void {
    switch (cue) {
      case 'pylon_calm':
        // Warm, low stabilized containment hum (calm post-boss atmosphere)
        this.playTone(130.81, 130.81, 1.4, 'sine', 0.10);
        this.playTone(196.0, 196.0, 1.4, 'triangle', 0.07, 0.08);
        this.playTone(261.63, 261.63, 1.2, 'sine', 0.06, 0.18);
        break;
      case 'terminal_open':
        // Crisp Cold-War override terminal handshake
        this.playTone(440, 659.25, 0.16, 'triangle', 0.14);
        this.playTone(659.25, 880, 0.22, 'sine', 0.12, 0.10);
        break;
      case 'vote_cast':
        // Confirmatory relay lock beep
        this.playTone(523.25, 783.99, 0.12, 'triangle', 0.14);
        break;
      case 'vote_tick':
        // Subtle 1-second final countdown tick
        this.playTone(720, 680, 0.05, 'sine', 0.09);
        break;
      case 'story_seal':
        // Heavy subterranean blast doors sealing Sub-Level Zero + hydraulic pressure release
        this.playNoise(0.95, 340, 'lowpass', 0.24);
        this.playTone(110, 55, 1.15, 'sawtooth', 0.18);
        this.playNoise(0.32, 1600, 'bandpass', 0.16, 0.72);
        this.playTone(220, 146.83, 0.45, 'triangle', 0.14, 0.85);
        break;
      case 'story_finale':
        // Somber yet resolute closure chord as Julian emerges from Sub-Level Zero
        this.playTone(220.0, 220.0, 1.8, 'sine', 0.13);
        this.playTone(277.18, 277.18, 1.8, 'triangle', 0.10, 0.18);
        this.playTone(329.63, 329.63, 1.8, 'sine', 0.11, 0.36);
        this.playTone(440.0, 440.0, 1.6, 'sine', 0.10, 0.62);
        break;
      case 'survival_override':
        // Emergency override ignition: power bus surge + survival relay reactivation
        this.playTone(146.83, 293.66, 0.48, 'sawtooth', 0.16);
        this.playTone(293.66, 587.33, 0.55, 'triangle', 0.15, 0.16);
        this.playNoise(0.28, 1200, 'bandpass', 0.14, 0.20);
        this.playTone(440, 880, 0.36, 'sine', 0.14, 0.45);
        break;
      case 'survival_resume':
        // Crisp tactical ready-up chime transitioning cleanly back into survival gameplay
        this.playTone(392.0, 523.25, 0.18, 'triangle', 0.16);
        this.playTone(523.25, 659.25, 0.24, 'sine', 0.16, 0.12);
        this.playTone(783.99, 783.99, 0.30, 'sine', 0.14, 0.24);
        break;
    }
  }

  // =========================================================================
  // PHASE 6.7.13: ORIGINAL IN-ENGINE CINEMATIC MUSIC & SFX CUES
  // =========================================================================
  public playDialogueVoiceCadence(speaker: 'SYSTEM' | 'VANCE' | 'JULIAN' | 'THORNE'): void {
    const vol = Math.max(0, Math.min(1, this.dialogueVolume));
    if (vol <= 0.01) return;
    switch (speaker) {
      case 'THORNE':
        // Cold clinical PA broadcast click + low resonant intercom hum
        this.playNoise(0.06, 2200, 'bandpass', 0.07 * vol);
        this.playTone(196.0, 185.0, 0.22, 'triangle', 0.08 * vol, 0.03);
        break;
      case 'JULIAN':
        // Crisp containment cell B intercom chirp
        this.playTone(523.25, 659.25, 0.09, 'sine', 0.09 * vol);
        this.playNoise(0.04, 1800, 'bandpass', 0.05 * vol, 0.02);
        break;
      case 'VANCE':
        // Gritty low-pass radio squelch
        this.playNoise(0.07, 1100, 'bandpass', 0.09 * vol);
        this.playTone(164.81, 146.83, 0.14, 'triangle', 0.07 * vol, 0.02);
        break;
      case 'SYSTEM':
        // Cold-War mainframe dual-tone telemetry ping
        this.playTone(783.99, 1046.5, 0.08, 'sine', 0.08 * vol);
        break;
    }
  }

  public playCinematicCue(
    cue:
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
      | 'ending_survival_override'
  ): void {
    const dlgScale = Math.max(0.35, Math.min(1.0, this.dialogueVolume));
    switch (cue) {
      case 'echo_mystery_swell':
        this.playTone(110, 146.83, 1.3, 'sine', 0.11 * dlgScale);
        this.playTone(220, 261.63, 1.1, 'triangle', 0.07 * dlgScale, 0.15);
        this.playNoise(0.4, 950, 'bandpass', 0.06 * dlgScale, 0.05);
        break;
      case 'echo_archive_chord':
        this.playTone(196.0, 196.0, 1.4, 'sine', 0.12 * dlgScale);
        this.playTone(293.66, 293.66, 1.4, 'triangle', 0.09 * dlgScale, 0.12);
        this.playTone(392.0, 440.0, 1.1, 'sine', 0.08 * dlgScale, 0.28);
        break;
      case 'blackbox_carrier_pulse':
        this.playTone(329.63, 440, 0.22, 'triangle', 0.12 * dlgScale);
        this.playNoise(0.28, 1600, 'bandpass', 0.09 * dlgScale, 0.08);
        this.playTone(146.83, 110, 1.1, 'sawtooth', 0.07 * dlgScale, 0.15);
        break;
      case 'blackbox_uplink_reveal':
        this.playTone(164.81, 329.63, 0.9, 'triangle', 0.12 * dlgScale);
        this.playTone(493.88, 659.25, 0.7, 'sine', 0.10 * dlgScale, 0.22);
        break;
      case 'vance_cell_alarm':
        // Containment Cell A pressure fault warning + relay chatter
        this.playTone(440, 392, 0.24, 'square', 0.10 * dlgScale);
        this.playTone(440, 392, 0.24, 'square', 0.10 * dlgScale, 0.42);
        this.playTone(92.5, 82.41, 1.6, 'sawtooth', 0.09 * dlgScale, 0.05);
        this.playNoise(0.45, 780, 'bandpass', 0.08 * dlgScale, 0.12);
        break;
      case 'vance_cell_breach':
        // Reinforced glass stress crack + hydraulic lock failure
        this.playNoise(0.16, 2800, 'highpass', 0.18 * dlgScale);
        this.playNoise(0.75, 420, 'lowpass', 0.22 * dlgScale, 0.08);
        this.playTone(130.81, 55.0, 0.95, 'sawtooth', 0.16 * dlgScale, 0.04);
        this.playNoise(0.32, 1850, 'bandpass', 0.14 * dlgScale, 0.35);
        break;
      case 'vance_glass_shatter':
        // Phase 6.7.16: Crystalline reinforced glass shatter + falling shard cascade + pressure vent
        this.playNoise(0.22, 3400, 'highpass', 0.24 * dlgScale);
        this.playNoise(0.45, 2200, 'bandpass', 0.18 * dlgScale, 0.06);
        this.playTone(1760, 1174.66, 0.14, 'triangle', 0.09 * dlgScale, 0.04);
        this.playTone(2349.32, 1567.98, 0.12, 'sine', 0.08 * dlgScale, 0.16);
        this.playNoise(0.35, 3100, 'highpass', 0.11 * dlgScale, 0.32);
        this.playNoise(0.85, 520, 'lowpass', 0.16 * dlgScale, 0.05);
        break;
      case 'vance_x09_extract':
        // Unstable X-09 conduit energy draw & spatial refraction hum
        this.playTone(73.42, 220.0, 2.2, 'sawtooth', 0.13 * dlgScale);
        this.playTone(146.83, 440.0, 2.0, 'triangle', 0.11 * dlgScale, 0.20);
        this.playNoise(1.4, 1100, 'bandpass', 0.11 * dlgScale, 0.15);
        break;
      case 'vance_overload_emerge':
        // Deep resonant shockwave as THE OVERLOADED stabilizes in Testing Chamber
        this.playTone(65.41, 48.99, 1.5, 'sawtooth', 0.19 * dlgScale);
        this.playNoise(0.75, 620, 'lowpass', 0.21 * dlgScale, 0.04);
        this.playTone(293.66, 146.83, 0.85, 'triangle', 0.13 * dlgScale, 0.18);
        break;
      case 'vance_aftermath_settle':
        // Deep containment discharge winding down into solemn silence
        this.playTone(146.83, 73.42, 1.8, 'sine', 0.14 * dlgScale);
        this.playNoise(0.85, 420, 'lowpass', 0.11 * dlgScale, 0.05);
        this.playTone(220.0, 196.0, 1.6, 'triangle', 0.07 * dlgScale, 0.55);
        break;
      case 'thorne_intercom_override':
        // Sharp PA hijack static + ominous low Cold-War brass/synth drone
        this.playNoise(0.18, 2400, 'bandpass', 0.14 * dlgScale);
        this.playTone(98.0, 92.5, 1.9, 'sawtooth', 0.09 * dlgScale, 0.10);
        this.playTone(146.83, 138.59, 1.7, 'triangle', 0.08 * dlgScale, 0.24);
        break;
      case 'sanctum_lockdown_release':
        // Heavy solenoid bolt disengagement + warning klaxon drop
        this.playNoise(0.22, 720, 'lowpass', 0.20 * dlgScale);
        this.playTone(587.33, 440, 0.25, 'square', 0.09 * dlgScale, 0.06);
        this.playTone(440, 293.66, 0.35, 'triangle', 0.11 * dlgScale, 0.28);
        break;
      case 'sanctum_door_hydraulic':
        // Heavy sliding reinforced steel bulkhead hiss + rumble
        this.playNoise(1.35, 360, 'lowpass', 0.19 * dlgScale);
        this.playTone(82.41, 65.41, 1.4, 'sawtooth', 0.10 * dlgScale, 0.05);
        this.playNoise(0.45, 1450, 'bandpass', 0.10 * dlgScale, 0.95);
        break;
      case 'x12_infusion_charge':
        // Rising harmonic containment pylon charge
        this.playTone(110, 330, 1.8, 'sawtooth', 0.12 * dlgScale);
        this.playTone(220, 660, 1.6, 'triangle', 0.10 * dlgScale, 0.18);
        this.playNoise(0.8, 1200, 'bandpass', 0.09 * dlgScale, 0.35);
        break;
      case 'x12_spatial_refraction':
        // Phase 6.7.16: Articulated Pylon ring lock + spatial refraction harmonic shimmer
        this.playTone(82.41, 164.81, 1.8, 'sawtooth', 0.13 * dlgScale);
        this.playTone(329.63, 659.25, 1.5, 'sine', 0.12 * dlgScale, 0.12);
        this.playTone(587.33, 1174.66, 1.2, 'triangle', 0.09 * dlgScale, 0.28);
        this.playNoise(1.1, 1650, 'bandpass', 0.10 * dlgScale, 0.10);
        break;
      case 'x12_ascension_climax':
        // Resonant X-12 transformation surge + kinetic shield ignition
        this.playTone(65.41, 130.81, 1.5, 'sawtooth', 0.18 * dlgScale);
        this.playNoise(0.65, 900, 'bandpass', 0.19 * dlgScale, 0.05);
        this.playTone(440, 880, 0.65, 'sine', 0.14 * dlgScale, 0.20);
        this.playTone(554.37, 1108.73, 0.70, 'triangle', 0.11 * dlgScale, 0.32);
        break;
      case 'purge_tether_alarm':
        // Urgent dual-relay containment purge alert
        this.playTone(110, 220, 0.55, 'sawtooth', 0.17 * dlgScale);
        this.playTone(659.25, 493.88, 0.28, 'square', 0.10 * dlgScale, 0.08);
        this.playTone(659.25, 880, 0.32, 'triangle', 0.12 * dlgScale, 0.36);
        break;
      case 'ending_seal_bulkhead':
        this.playFinalChoiceCue('story_seal');
        break;
      case 'ending_story_finale':
        this.playFinalChoiceCue('story_finale');
        break;
      case 'ending_survival_override':
        this.playFinalChoiceCue('survival_override');
        break;
    }
  }

  /**
   * Phase 6.7.15: Physical Bio-Stim dispenser machine activation & pressurized vial dispensing SFX.
   * Restrained pneumatic valve hiss, mechanical relay latch, and distinct harmonic signature per Bio-Stim.
   */
  public playBioStimDispense(stimId: string): void {
    // Mechanical relay click + pneumatic hiss
    this.playNoise(0.08, 1900, 'bandpass', 0.14);
    this.playNoise(0.24, 2400, 'highpass', 0.09, 0.07);
    // Distinct understated industrial chime chord per machine
    const baseFreqs: Record<string, [number, number, number]> = {
      vitality: [220, 277.18, 329.63],
      reload_stim: [293.66, 369.99, 440],
      rapid_fire: [246.94, 329.63, 392],
      emergency_defib: [329.63, 440, 523.25],
      adrenaline_surge: [349.23, 440, 587.33],
      tactical_holster: [261.63, 329.63, 392],
      precision_optics: [392, 493.88, 587.33],
      blast_shield: [196, 246.94, 293.66],
    };
    const [f1, f2, f3] = baseFreqs[stimId] ?? [261.63, 329.63, 392];
    this.playTone(f1, f1 * 1.02, 0.22, 'triangle', 0.12, 0.08);
    this.playTone(f2, f2 * 1.01, 0.26, 'sine', 0.11, 0.18);
    this.playTone(f3, f3, 0.34, 'sine', 0.10, 0.29);
    // Vial drop mechanical clunk
    this.playTone(130, 82, 0.10, 'triangle', 0.13, 0.36);
  }

  /**
   * Phase 6.7.15: Boss phase shift stinger (low sub-bass surge + industrial warning pulse).
   */
  public playBossPhaseStinger(boss: 'vance' | 'thorne'): void {
    if (boss === 'vance') {
      this.playTone(82.41, 55, 0.85, 'sawtooth', 0.18);
      this.playNoise(0.42, 650, 'bandpass', 0.16, 0.04);
      this.playTone(329.63, 220, 0.38, 'triangle', 0.12, 0.16);
    } else {
      this.playTone(110, 220, 0.72, 'sawtooth', 0.16);
      this.playTone(440, 659.25, 0.48, 'sine', 0.12, 0.14);
      this.playNoise(0.36, 1300, 'bandpass', 0.13, 0.08);
    }
  }
}


