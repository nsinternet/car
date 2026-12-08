export class RacingAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private driftGain: GainNode | null = null;
  private nitroGain: GainNode | null = null;

  private musicTimer: number | null = null;
  private musicStep = 0;
  private isRunning = false;

  private masterVol = 0.75;
  private sfxVol = 0.85;
  private musicVol = 0.55;

  public setVolumes(master: number, sfx: number, music: number): void {
    this.masterVol = master;
    this.sfxVol = sfx;
    this.musicVol = music;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(master, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(music * 0.22, this.ctx.currentTime, 0.05);
    }
  }

  public start(): void {
    if (this.isRunning) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.masterVol;
      this.masterGain.connect(ctx.destination);

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = this.musicVol * 0.22;
      this.musicGain.connect(this.masterGain);

      // Engine synth
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineFilter.Q.value = 3.2;

      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0.14;
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);

      this.engineOsc1 = ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 55;
      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc1.start();

      this.engineOsc2 = ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 110;
      this.engineOsc2.connect(this.engineFilter);
      this.engineOsc2.start();

      // Shared white-noise buffer for tire drift & nitro boost
      const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const driftSource = ctx.createBufferSource();
      driftSource.buffer = noiseBuf;
      driftSource.loop = true;
      const driftFilter = ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.value = 1400;
      driftFilter.Q.value = 5.0;
      this.driftGain = ctx.createGain();
      this.driftGain.gain.value = 0;
      driftSource.connect(driftFilter);
      driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.sfxGain);
      driftSource.start();

      const nitroSource = ctx.createBufferSource();
      nitroSource.buffer = noiseBuf;
      nitroSource.loop = true;
      const nitroFilter = ctx.createBiquadFilter();
      nitroFilter.type = 'lowpass';
      nitroFilter.frequency.value = 650;
      this.nitroGain = ctx.createGain();
      this.nitroGain.gain.value = 0;
      nitroSource.connect(nitroFilter);
      nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.sfxGain);
      nitroSource.start();

      this.startDrivingPulse();
      this.isRunning = true;
    } catch {
      // AudioContext blocked or unsupported
    }
  }

  private startDrivingPulse(): void {
    const bassNotes = [55, 55, 65.41, 73.42, 55, 55, 82.41, 73.42];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.musicVol <= 0.01) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const freq = bassNotes[this.musicStep % bassNotes.length];
      this.musicStep++;

      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.16);

      env.gain.setValueAtTime(0.18, now);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.18);
    }, 190);
  }

  public updateTelemetry(rpm: number, isDrifting: boolean, isBoosting: boolean, paused: boolean): void {
    if (!this.ctx || !this.isRunning) return;
    const now = this.ctx.currentTime;

    if (paused) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
      this.driftGain?.gain.setTargetAtTime(0, now, 0.05);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const baseFreq = 42 + (rpm / 8500) * 145 + (isBoosting ? 24 : 0);
    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engineFilter?.frequency.setTargetAtTime(220 + (rpm / 8500) * 1150, now, 0.05);
    this.engineGain?.gain.setTargetAtTime(0.16, now, 0.05);

    this.driftGain?.gain.setTargetAtTime(isDrifting ? 0.13 : 0, now, 0.06);
    this.nitroGain?.gain.setTargetAtTime(isBoosting ? 0.22 : 0, now, 0.06);
  }

  public playCountdownBeep(isGo: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    env.gain.setValueAtTime(0.28, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.42 : 0.18));
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.44 : 0.2));
  }

  public playCollision(intensity = 1): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    env.gain.setValueAtTime(Math.min(0.35, 0.18 * intensity), now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playUiClick(): void {
    this.start();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.05);
    env.gain.setValueAtTime(0.09, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.isRunning = false;
  }
}

export const sharedAudio = new RacingAudioEngine();
