import { WeaponDef, ZoneId } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientAudio: HTMLAudioElement | null = null;
  private voHoundStart: HTMLAudioElement | null = null;
  private voHoundClear: HTMLAudioElement | null = null;
  private unlocked = false;
  private muted = false;
  private zoneAmbienceTimer = 2.5;
  private lastAmbienceZone: ZoneId | null = null;

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.ambientAudio && this.ambientAudio.paused && !this.muted) {
        this.ambientAudio.play().catch(() => {});
      }
      return;
    }
    this.unlocked = true;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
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
    }

    try {
      this.ambientAudio = new Audio('assets/audio/ambient_bunker.mp3');
      this.ambientAudio.loop = true;
      this.ambientAudio.volume = 0.32;
      this.ambientAudio.play().catch(() => {});
    } catch {
      this.ambientAudio = null;
    }

    try {
      this.voHoundStart = new Audio('assets/audio/vo_hound_start.mp3');
      this.voHoundStart.volume = 0.72;
      this.voHoundClear = new Audio('assets/audio/vo_hound_clear.mp3');
      this.voHoundClear.volume = 0.72;
    } catch {
      this.voHoundStart = null;
      this.voHoundClear = null;
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || !this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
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
    src.connect(filter).connect(gain).connect(ctx.destination);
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
    osc.connect(gain).connect(ctx.destination);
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
        this.playNoise(0.13, 1250, 'bandpass', 0.30);
        this.playTone(185, 52, 0.11, 'sawtooth', 0.22);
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
        this.playNoise(0.14, 900, 'lowpass', 0.34);
        this.playTone(150, 44, 0.12, 'sawtooth', 0.26);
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
    }
    if (overclocked) {
      // Distinctive high-energy Overclocked MK-II harmonic
      this.playTone(1320, 310, 0.13, 'sine', 0.16);
      this.playTone(660, 190, 0.11, 'triangle', 0.12);
    }
  }

  public playDryFire(): void {
    this.playTone(850, 320, 0.03, 'square', 0.08);
  }

  public playReloadStart(): void {
    this.playNoise(0.06, 1600, 'bandpass', 0.12);
    this.playTone(420, 260, 0.05, 'triangle', 0.09);
  }

  public playReloadFinish(): void {
    this.playNoise(0.05, 2200, 'bandpass', 0.14);
    this.playTone(340, 620, 0.07, 'triangle', 0.11, 0.05);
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
    src.connect(filter).connect(gain).connect(ctx.destination);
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

  public playLockerTick(): void {
    this.playTone(740, 620, 0.03, 'triangle', 0.07);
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
    src.connect(filter).connect(gain).connect(ctx.destination);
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

  public playOverclockReady(): void {
    // Crisp high-energy completion fanfare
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

  public playHeavyGroan(): void {
    // Deep armored metallic resonant bellow
    const base = 54 + Math.random() * 14;
    this.playTone(base, base * 0.72, 0.72, 'sawtooth', 0.22);
    this.playTone(base * 1.5, base * 1.1, 0.60, 'triangle', 0.14, 0.04);
    this.playNoise(0.48, 260, 'lowpass', 0.18);
  }

  public playHeavySlam(): void {
    // Massive seismic ground slam impact
    this.playNoise(0.65, 220, 'lowpass', 0.56);
    this.playNoise(0.26, 980, 'bandpass', 0.28, 0.02);
    this.playTone(92, 22, 0.58, 'sawtooth', 0.42);
    this.playTone(58, 18, 0.64, 'sine', 0.38, 0.02);
  }

  public playHeavyDeath(): void {
    // Heavy armor collapse + reactor vent hiss
    this.playTone(110, 28, 0.65, 'sawtooth', 0.26);
    this.playNoise(0.55, 340, 'lowpass', 0.30);
    this.playNoise(0.45, 2400, 'highpass', 0.16, 0.18);
  }

  public playStalkerHiss(): void {
    // Sharp bio-mutant predator hiss/chitter
    this.playNoise(0.22, 3200, 'bandpass', 0.20);
    this.playTone(920, 1480, 0.12, 'sawtooth', 0.11);
    this.playTone(1320, 640, 0.16, 'triangle', 0.10, 0.08);
  }

  public playStalkerLunge(): void {
    // Rapid slashing lunge shriek + air tear
    this.playNoise(0.18, 2400, 'bandpass', 0.28);
    this.playTone(680, 220, 0.16, 'sawtooth', 0.22);
    this.playTone(1480, 520, 0.12, 'square', 0.10);
  }

  public playStalkerDeath(): void {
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

  /**
   * Subtle, zone-specific environmental audio cues (electrical hums, lab HVAC,
   * exterior night wind, industrial vents, and distant alarms when power is off).
   */
  public updateZoneAmbience(zone: ZoneId, powerOn: boolean, dt: number): void {
    if (!this.unlocked || this.muted || !this.ctx || this.ctx.state !== 'running') return;

    // Slightly lower bunker drone volume outdoors so open-air wind stands out
    if (this.ambientAudio) {
      const targetVol = zone === 'exterior' ? 0.18 : 0.30;
      if (Math.abs(this.ambientAudio.volume - targetVol) > 0.01) {
        this.ambientAudio.volume += (targetVol - this.ambientAudio.volume) * Math.min(1, dt * 2.5);
      }
    }

    if (this.lastAmbienceZone !== zone) {
      this.lastAmbienceZone = zone;
      this.zoneAmbienceTimer = Math.min(this.zoneAmbienceTimer, 1.4);
    }

    this.zoneAmbienceTimer -= dt;
    if (this.zoneAmbienceTimer > 0) return;

    // Schedule next subtle cue 5.5 - 10.5 seconds later
    this.zoneAmbienceTimer = 5.5 + Math.random() * 5.0;

    if (zone === 'power' || zone === 'reactor' || zone === 'tunnels' || zone === 'service_tunnel') {
      // Low 60Hz/120Hz electrical transformer hum or steam pipe hiss
      if (powerOn && Math.random() < 0.65) {
        this.playTone(60, 62, 1.4, 'sine', 0.032);
        this.playTone(120, 118, 1.2, 'triangle', 0.016, 0.05);
      } else {
        this.playNoise(0.85, 1100, 'bandpass', 0.028);
      }
    } else if (zone === 'exterior') {
      // Soft open-air night wind gust + distant perimeter beacon when unpowered
      this.playNoise(1.35, 380, 'lowpass', 0.034);
      if (!powerOn && Math.random() < 0.35) {
        this.playTone(520, 480, 0.32, 'sine', 0.018, 0.25);
      }
    } else if (
      zone === 'lab' ||
      zone === 'research' ||
      zone === 'containment' ||
      zone === 'archives' ||
      zone === 'aux_research' ||
      zone === 'testing'
    ) {
      // Clean-room ventilation airflow or subtle telemetry console blip
      if (powerOn && Math.random() < 0.5) {
        this.playTone(880, 880, 0.06, 'sine', 0.015);
        this.playTone(1174, 1174, 0.05, 'sine', 0.012, 0.12);
      } else {
        this.playNoise(1.05, 620, 'bandpass', 0.022);
      }
    } else {
      // Barracks / Ops / Security Annex / Warehouse / Loading Bay: ventilation & distant creak
      if (Math.random() < 0.45) {
        this.playTone(92, 64, 0.65, 'triangle', 0.022);
      } else {
        this.playNoise(0.95, 480, 'lowpass', 0.024);
      }
    }
  }
}
