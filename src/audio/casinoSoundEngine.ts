class CasinoAudioSynthesizer {
  private ctx: AudioContext | null = null;
  enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationMs: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.14,
    delayMs = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delayMs / 1000;
      const dur = durationMs / 1000;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // ignore audio context errors
    }
  }

  playChipClick() {
    this.playTone(980, 45, 'triangle', 0.12);
  }

  playCardDeal() {
    this.playTone(420, 65, 'triangle', 0.1, 0, 260);
  }

  playReelSpinTick() {
    this.playTone(540, 30, 'square', 0.06);
  }

  playReelStop() {
    this.playTone(300, 75, 'sine', 0.13);
  }

  playWheelSpinTick() {
    this.playTone(760, 28, 'triangle', 0.09);
  }

  playTakeoff() {
    this.playTone(180, 320, 'sawtooth', 0.1, 0, 640);
  }

  playCashoutChime() {
    this.playTone(660, 110, 'sine', 0.15, 0);
    this.playTone(880, 120, 'sine', 0.16, 95);
    this.playTone(1320, 220, 'sine', 0.18, 190);
  }

  playWinFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => this.playTone(f, 160, 'triangle', 0.14, idx * 85));
  }

  playCrashBoom() {
    this.playTone(190, 340, 'sawtooth', 0.16, 0, 52);
  }

  playLossThud() {
    this.playTone(165, 190, 'sine', 0.12, 0, 75);
  }

  playGoalHorn() {
    this.playTone(330, 220, 'sawtooth', 0.14, 0);
    this.playTone(440, 300, 'sawtooth', 0.14, 180);
  }
}

export const CasinoSoundEngine = new CasinoAudioSynthesizer();
