type AudioListener = (muted: boolean) => void;

class CyberSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private listeners = new Set<AudioListener>();
  private lastHoverAt = 0;
  private lastTypeTickAt = 0;
  private lastScrollStepAt = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      channel[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public unlock(): void {
    void this.ensureContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    this.listeners.forEach((fn) => fn(this.muted));
    if (!next) {
      this.playClick();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public subscribe(fn: AudioListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  /** Tactile subtle UI click */
  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);

    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Subtle hover tick when gliding over interactive controls */
  public playHover(): void {
    const perfNow = performance.now();
    if (perfNow - this.lastHoverAt < 95) return;
    this.lastHoverAt = perfNow;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.025);

    gain.gain.setValueAtTime(0.012, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /** Soft keystroke micro-tick synchronized with typewriter animations */
  public playTypeTick(): void {
    const perfNow = performance.now();
    if (perfNow - this.lastTypeTickAt < 50) return;
    this.lastTypeTickAt = perfNow;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1240 + (perfNow % 180), now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.016);

    gain.gain.setValueAtTime(0.011, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.018);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  /** Tactile mechanical typewriter keystroke for developer floor name reveals */
  public playTypewriterKey(charIndex = 0): void {
    const perfNow = performance.now();
    if (perfNow - this.lastTypeTickAt < 24) return;
    this.lastTypeTickAt = perfNow;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitchOffset = ((charIndex * 37) % 140) - 70;

    // 1. Crisp keycap transient click
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = this.getNoiseBuffer(ctx);
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(2400 + pitchOffset * 2, now);
    clickFilter.Q.value = 2.6;
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.052, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.022);
    clickSrc.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickSrc.start(now);
    clickSrc.stop(now + 0.025);

    // 2. Warm mechanical key body knock
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(980 + pitchOffset, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(290, now + 0.022);
    bodyGain.gain.setValueAtTime(0.036, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.024);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.026);
  }

  /** Soft atmospheric pulse during scroll progression */
  public playScrollPulse(): void {
    const perfNow = performance.now();
    if (perfNow - this.lastScrollStepAt < 380) return;
    this.lastScrollStepAt = perfNow;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.08);

    gain.gain.setValueAtTime(0.012, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Optical focus chime when camera frames a wall display */
  public playProjectZoom(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.1);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  /** Guided tour activation tone */
  public playTourStart(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [440, 554.37, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.06;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.035, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  /**
   * Realistic architectural sliding glass-titanium lobby gate opening:
   * 1) crisp electric solenoid latch click
   * 2) brief pneumatic air-seal release
   * 3) smooth low-frequency motorized rail slide + subtle bearing friction
   * 4) damped soft-stop cushion thud
   */
  public playGateOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    // 1. Solenoid latch release click (0.00s - 0.06s)
    const latchOsc = ctx.createOscillator();
    const latchGain = ctx.createGain();
    latchOsc.type = 'triangle';
    latchOsc.frequency.setValueAtTime(1150, now);
    latchOsc.frequency.exponentialRampToValueAtTime(185, now + 0.038);
    latchGain.gain.setValueAtTime(0.09, now);
    latchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    latchOsc.connect(latchGain);
    latchGain.connect(ctx.destination);
    latchOsc.start(now);
    latchOsc.stop(now + 0.05);

    const clickNoise = ctx.createBufferSource();
    clickNoise.buffer = noiseBuf;
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(2400, now);
    clickFilter.Q.value = 3.2;
    const clickNoiseGain = ctx.createGain();
    clickNoiseGain.gain.setValueAtTime(0.075, now);
    clickNoiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    clickNoise.connect(clickFilter);
    clickFilter.connect(clickNoiseGain);
    clickNoiseGain.connect(ctx.destination);
    clickNoise.start(now);
    clickNoise.stop(now + 0.04);

    // 2. Pneumatic seal release whisper (0.04s - 0.34s)
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = noiseBuf;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(2600, now + 0.04);
    airFilter.frequency.exponentialRampToValueAtTime(520, now + 0.34);
    airFilter.Q.value = 1.6;
    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.001, now + 0.04);
    airGain.gain.linearRampToValueAtTime(0.045, now + 0.08);
    airGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    airSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(ctx.destination);
    airSrc.start(now + 0.04);
    airSrc.stop(now + 0.36);

    // 3. Smooth motorized belt-drive & track slide (0.09s - 1.26s)
    const motorOsc = ctx.createOscillator();
    const motorFilter = ctx.createBiquadFilter();
    const motorGain = ctx.createGain();
    motorOsc.type = 'triangle';
    motorOsc.frequency.setValueAtTime(56, now + 0.09);
    motorOsc.frequency.linearRampToValueAtTime(84, now + 0.35);
    motorOsc.frequency.linearRampToValueAtTime(76, now + 0.98);
    motorOsc.frequency.exponentialRampToValueAtTime(48, now + 1.25);

    motorFilter.type = 'lowpass';
    motorFilter.frequency.setValueAtTime(210, now + 0.09);

    motorGain.gain.setValueAtTime(0.001, now + 0.09);
    motorGain.gain.linearRampToValueAtTime(0.07, now + 0.24);
    motorGain.gain.setValueAtTime(0.065, now + 0.92);
    motorGain.gain.exponentialRampToValueAtTime(0.001, now + 1.26);

    motorOsc.connect(motorFilter);
    motorFilter.connect(motorGain);
    motorGain.connect(ctx.destination);
    motorOsc.start(now + 0.09);
    motorOsc.stop(now + 1.28);

    // Subtle track roller texture
    const railSrc = ctx.createBufferSource();
    railSrc.buffer = noiseBuf;
    const railFilter = ctx.createBiquadFilter();
    railFilter.type = 'lowpass';
    railFilter.frequency.setValueAtTime(340, now + 0.1);
    railFilter.frequency.linearRampToValueAtTime(480, now + 0.55);
    railFilter.frequency.linearRampToValueAtTime(220, now + 1.22);
    const railGain = ctx.createGain();
    railGain.gain.setValueAtTime(0.001, now + 0.1);
    railGain.gain.linearRampToValueAtTime(0.036, now + 0.26);
    railGain.gain.exponentialRampToValueAtTime(0.001, now + 1.24);
    railSrc.connect(railFilter);
    railFilter.connect(railGain);
    railGain.connect(ctx.destination);
    railSrc.start(now + 0.1);
    railSrc.stop(now + 1.26);

    // 4. Damped rubber bumper end-stop thud (1.18s)
    const stopOsc = ctx.createOscillator();
    const stopGain = ctx.createGain();
    stopOsc.type = 'sine';
    stopOsc.frequency.setValueAtTime(92, now + 1.18);
    stopOsc.frequency.exponentialRampToValueAtTime(38, now + 1.32);
    stopGain.gain.setValueAtTime(0.055, now + 1.18);
    stopGain.gain.exponentialRampToValueAtTime(0.001, now + 1.34);
    stopOsc.connect(stopGain);
    stopGain.connect(ctx.destination);
    stopOsc.start(now + 1.18);
    stopOsc.stop(now + 1.36);
  }

  /** Realistic motorized lobby door closing + magnetic lock thud */
  public playGateClose(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    const motorOsc = ctx.createOscillator();
    const motorFilter = ctx.createBiquadFilter();
    const motorGain = ctx.createGain();
    motorOsc.type = 'triangle';
    motorOsc.frequency.setValueAtTime(78, now);
    motorOsc.frequency.exponentialRampToValueAtTime(50, now + 0.78);
    motorFilter.type = 'lowpass';
    motorFilter.frequency.setValueAtTime(190, now);
    motorGain.gain.setValueAtTime(0.001, now);
    motorGain.gain.linearRampToValueAtTime(0.055, now + 0.12);
    motorGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    motorOsc.connect(motorFilter);
    motorFilter.connect(motorGain);
    motorGain.connect(ctx.destination);
    motorOsc.start(now);
    motorOsc.stop(now + 0.8);

    const railSrc = ctx.createBufferSource();
    railSrc.buffer = noiseBuf;
    const railFilter = ctx.createBiquadFilter();
    railFilter.type = 'lowpass';
    railFilter.frequency.setValueAtTime(320, now);
    const railGain = ctx.createGain();
    railGain.gain.setValueAtTime(0.025, now);
    railGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    railSrc.connect(railFilter);
    railFilter.connect(railGain);
    railGain.connect(ctx.destination);
    railSrc.start(now);
    railSrc.stop(now + 0.76);

    // Magnetic seal thud + lock engage
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(108, now + 0.74);
    thudOsc.frequency.exponentialRampToValueAtTime(42, now + 0.9);
    thudGain.gain.setValueAtTime(0.075, now + 0.74);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    thudOsc.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now + 0.74);
    thudOsc.stop(now + 0.94);
  }

  /** Architectural floor switch tone */
  public playRoomSelect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [528, 792].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.05;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.036, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.16);
    });
  }

  public playBreachSequence(): void {
    this.playRoomSelect();
  }

  /** Warm evening chord when arriving at the rooftop party deck */
  public playRooftopArrive(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [392, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.065;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.032, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  /** Optical telescope servo micro-chirp & sharp lunar focus lock chime */
  public playAutoFocusLock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.034, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  /** Soft magnetic panoramic lift cabin glide tone */
  public playLiftHum(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.36);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.022, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }
}

export const cyberAudio = new CyberSoundEngine();
