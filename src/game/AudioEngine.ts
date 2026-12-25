/**
 * Broadcast-grade Web Audio API stadium & match sound synthesizer.
 * Uses a master DynamicsCompressorNode, multi-band stadium crowd murmur,
 * layered leather-on-boot kick transients, skill swooshes, glove saves,
 * metallic post harmonics, referee pea-whistle echo, and goal fanfare.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private muted = false;
  private backgrounded = false;
  private crowdCheerBuffer: AudioBuffer | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private netSwishBuffer: AudioBuffer | null = null;
  private whistleDelay: DelayNode | null = null;

  public unlock(): void {
    if (this.muted || this.backgrounded) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      const master = this.ctx.createGain();
      master.gain.value = 0.92;
      comp.connect(master);
      master.connect(this.ctx.destination);

      this.compressor = comp;
      this.masterGain = master;
      this.noiseBuffer = this.createNoiseBuffer(1.0);
      this.netSwishBuffer = this.createDecayingNoiseBuffer(0.38);

      const delay = this.ctx.createDelay();
      delay.delayTime.value = 0.115;
      const echoGain = this.ctx.createGain();
      echoGain.gain.value = 0.3;
      delay.connect(echoGain);
      echoGain.connect(comp);
      this.whistleDelay = delay;
      this.crowdCheerBuffer = this.createDecayingCheerBuffer(2.4);
    }
    if (this.ctx.state === 'suspended' && !this.backgrounded) {
      this.ctx.resume().catch(() => {});
    }
  }

  public suspend(): void {
    this.backgrounded = true;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  public resume(): void {
    this.backgrounded = false;
    if (!this.muted && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getOutputNode(): AudioNode | null {
    return this.compressor ?? this.ctx?.destination ?? null;
  }

  private createNoiseBuffer(seconds: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createDecayingNoiseBuffer(seconds: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.34));
    }
    return buf;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.92, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  // One-shot decaying stadium cheer buffer (no continuous background noise / fan sound)
  private createDecayingCheerBuffer(seconds: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.05 * white) / 1.05;
      const t = i / len;
      const env = Math.min(1, t / 0.08) * Math.pow(Math.max(0, 1 - t), 1.6);
      data[i] = lastOut * 2.2 * env;
    }
    return buf;
  }

  public playKick(power = 0.6): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;
    const p = Math.min(1.2, Math.max(0.15, power));

    // 1) Hollow pressurized ball-bladder resonance
    const bodyOsc = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(102 + p * 38, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(42, now + 0.145);
    bodyGain.gain.setValueAtTime(Math.min(0.48, 0.18 + p * 0.28), now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(out);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.16);

    // 2) Boot-to-leather punch transient
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    const startFreq = 165 + p * 85;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.105);

    const subVol = Math.min(0.46, 0.16 + p * 0.28);
    oscGain.gain.setValueAtTime(subVol, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.115);

    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);

    // 3) Crisp leather impact & air whip burst
    if (this.noiseBuffer) {
      const snapSrc = this.ctx.createBufferSource();
      snapSrc.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150 + p * 1250, now);
      bp.Q.value = 1.25;

      const snapGain = this.ctx.createGain();
      snapGain.gain.setValueAtTime(0.18 + p * 0.26, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);

      snapSrc.connect(bp);
      bp.connect(snapGain);
      snapGain.connect(out);
      snapSrc.start(now);
      snapSrc.stop(now + 0.06);
    }
  }

  public playPowerShotBoom(): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;

    // Deep thunderbolt sub-bass punch layered with whip crack
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.24);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.27);

    if (this.noiseBuffer) {
      const whip = this.ctx.createBufferSource();
      whip.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now);
      bp.frequency.exponentialRampToValueAtTime(620, now + 0.16);
      bp.Q.value = 1.4;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.32, now);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      whip.connect(bp);
      bp.connect(wg);
      wg.connect(out);
      whip.start(now);
      whip.stop(now + 0.18);
    }
  }

  public playTriggerRunCue(): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.085);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playBounce(intensity = 0.5): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;
    const lvl = Math.min(1, Math.max(0.12, intensity));

    // Soft hollow turf-and-leather bounce
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112 + lvl * 28, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.095);
    g.gain.setValueAtTime(0.08 + lvl * 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.11);

    if (this.noiseBuffer) {
      const turf = this.ctx.createBufferSource();
      turf.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.05 + lvl * 0.08, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      turf.connect(lp);
      lp.connect(tg);
      tg.connect(out);
      turf.start(now);
      turf.stop(now + 0.06);
    }
  }

  public playTackle(): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;

    // Turf slide & boot contact thud
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(175, now);
    thud.frequency.exponentialRampToValueAtTime(46, now + 0.12);
    thudGain.gain.setValueAtTime(0.28, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thud.connect(thudGain);
    thudGain.connect(out);
    thud.start(now);
    thud.stop(now + 0.14);

    if (this.noiseBuffer) {
      const grass = this.ctx.createBufferSource();
      grass.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1050, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.18);
      bp.Q.value = 1.1;

      const gg = this.ctx.createGain();
      gg.gain.setValueAtTime(0.001, now);
      gg.gain.linearRampToValueAtTime(0.22, now + 0.025);
      gg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      grass.connect(bp);
      bp.connect(gg);
      gg.connect(out);
      grass.start(now);
      grass.stop(now + 0.22);
    }
  }

  public playSkillFlick(): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;

    // Air swoosh + double heel flick tap
    if (this.noiseBuffer) {
      const whoosh = this.ctx.createBufferSource();
      whoosh.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(420, now);
      filt.frequency.exponentialRampToValueAtTime(1950, now + 0.18);
      filt.Q.value = 1.8;

      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.001, now);
      wg.gain.linearRampToValueAtTime(0.18, now + 0.06);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      whoosh.connect(filt);
      filt.connect(wg);
      wg.connect(out);
      whoosh.start(now);
      whoosh.stop(now + 0.24);
    }

    const tap = this.ctx.createOscillator();
    const tapGain = this.ctx.createGain();
    tap.type = 'sine';
    tap.frequency.setValueAtTime(290, now + 0.09);
    tap.frequency.exponentialRampToValueAtTime(95, now + 0.17);
    tapGain.gain.setValueAtTime(0.24, now + 0.09);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    tap.connect(tapGain);
    tapGain.connect(out);
    tap.start(now + 0.09);
    tap.stop(now + 0.19);
  }

  public playSave(): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;

    // Padded latex glove thump
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(255, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.175);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.18);

    // Glove slap & quick stadium reaction
    if (this.noiseBuffer) {
      const slap = this.ctx.createBufferSource();
      slap.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 1580;
      lp.Q.value = 1.05;

      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.28, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      slap.connect(lp);
      lp.connect(sg);
      sg.connect(out);
      slap.start(now);
      slap.stop(now + 0.1);
    }
  }

  public playPostClang(): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;
    const freqs = [412, 658, 1085, 1690, 2340];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.22 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.68 - idx * 0.07);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.7);
    });
  }

  public playNetSwish(): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out || !this.netSwishBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.netSwishBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.36);
    filter.Q.value = 0.85;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);

    // Crisp net mesh snap thump
    const snapOsc = this.ctx.createOscillator();
    const snapGain = this.ctx.createGain();
    snapOsc.type = 'triangle';
    snapOsc.frequency.setValueAtTime(160, now);
    snapOsc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
    snapGain.gain.setValueAtTime(0.24, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    snapOsc.connect(snapGain);
    snapGain.connect(out);
    snapOsc.start(now);
    snapOsc.stop(now + 0.13);
  }

  public playGoalFanfare(): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;

    // 1. Deep punchy stadium sub-drop on impact (visceral goal satisfaction)
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(158, now);
    sub.frequency.exponentialRampToValueAtTime(40, now + 0.38);
    subGain.gain.setValueAtTime(0.45, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.48);

    // 2. Warm stadium brass bass root
    const bass = this.ctx.createOscillator();
    const bassFilt = this.ctx.createBiquadFilter();
    const bassGain = this.ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(130.81, now);
    bassFilt.type = 'lowpass';
    bassFilt.frequency.setValueAtTime(840, now);
    bassGain.gain.setValueAtTime(0.001, now);
    bassGain.gain.linearRampToValueAtTime(0.155, now + 0.05);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    bass.connect(bassFilt);
    bassFilt.connect(bassGain);
    bassGain.connect(out);
    bass.start(now);
    bass.stop(now + 1.5);

    // 3. Ascending triumphant brass triad + octave apex (C4 -> E4 -> G4 -> C5 -> E5)
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const t0 = now + idx * 0.05;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = idx >= 3 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(f, t0);

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(1600, t0);
      filt.frequency.exponentialRampToValueAtTime(4600, t0 + 0.3);

      const peak = idx >= 3 ? 0.125 : 0.105;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.032);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 1.35);

      osc.connect(filt);
      filt.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 1.4);
    });

    // 4. Crisp sparkling broadcast bell confirmation (G5 -> C6)
    [783.99, 1046.5].forEach((f, idx) => {
      if (!this.ctx) return;
      const t0 = now + 0.1 + idx * 0.075;
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(f, t0);
      cg.gain.setValueAtTime(0.001, t0);
      cg.gain.linearRampToValueAtTime(0.105, t0 + 0.015);
      cg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.72);
      chime.connect(cg);
      cg.connect(out);
      chime.start(t0);
      chime.stop(t0 + 0.75);
    });
  }

  public playWhistle(kind: 'short' | 'double' | 'fulltime' = 'short'): void {
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const bursts =
      kind === 'short' ? [0.22] : kind === 'double' ? [0.16, 0.26] : [0.18, 0.18, 0.48];
    let offset = 0;

    bursts.forEach((dur) => {
      if (!this.ctx) return;
      const start = this.ctx.currentTime + offset;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const master = this.ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(2820, start);
      osc2.frequency.setValueAtTime(3010, start);

      lfo.frequency.setValueAtTime(42, start);
      lfoGain.gain.setValueAtTime(115, start);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      master.gain.setValueAtTime(0.001, start);
      master.gain.linearRampToValueAtTime(0.125, start + 0.016);
      master.gain.setValueAtTime(0.125, start + dur - 0.03);
      master.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc1.connect(master);
      osc2.connect(master);
      master.connect(out);
      if (this.whistleDelay) master.connect(this.whistleDelay);

      osc1.start(start);
      osc2.start(start);
      lfo.start(start);
      osc1.stop(start + dur + 0.02);
      osc2.stop(start + dur + 0.02);
      lfo.stop(start + dur + 0.02);

      // Subtle airy breath transient on pea-whistle blow
      if (this.noiseBuffer) {
        const air = this.ctx.createBufferSource();
        air.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 3200;
        hp.Q.value = 2.0;
        const ag = this.ctx.createGain();
        ag.gain.setValueAtTime(0.001, start);
        ag.gain.linearRampToValueAtTime(0.04, start + 0.02);
        ag.gain.exponentialRampToValueAtTime(0.001, start + dur);
        air.connect(hp);
        hp.connect(ag);
        ag.connect(out);
        air.start(start);
        air.stop(start + dur + 0.01);
      }

      offset += dur + 0.11;
    });
  }

  public playCardWhistle(isRed: boolean): void {
    this.playWhistle(isRed ? 'double' : 'short');
    const out = this.getOutputNode();
    if (this.muted || !this.ctx || !out) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isRed ? 190 : 260, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(isRed ? 82 : 140, now + 0.34);
    g.gain.setValueAtTime(0.001, now + 0.08);
    g.gain.linearRampToValueAtTime(isRed ? 0.24 : 0.16, now + 0.11);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(out);
    osc.start(now + 0.08);
    osc.stop(now + 0.38);
  }

  public triggerCrowdRoar(intensity = 1): void {
    // Play a short warm chordal stadium swell ONLY on big moments (never a continuous fan hiss)
    const out = this.getOutputNode();
    if (this.muted || this.backgrounded || !this.ctx || !out || !this.crowdCheerBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.crowdCheerBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(720, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(300, now + 2.2);
    filter.Q.value = 0.75;

    const gain = this.ctx.createGain();
    const peak = Math.min(0.18, 0.08 + intensity * 0.07);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.35);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + 2.4);
  }

  public playRewardChime(): void {
    if (this.muted) return;
    this.unlock();
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playPackReveal(tier: 'icon' | 'hero' | 'gold'): void {
    if (this.muted) return;
    this.unlock();
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(tier === 'icon' ? 112 : 90, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.58);
    subGain.gain.setValueAtTime(0.42, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.65);

    const chord =
      tier === 'icon'
        ? [261.63, 329.63, 392.0, 523.25, 659.25]
        : tier === 'hero'
        ? [246.94, 311.13, 369.99, 493.88]
        : [220.0, 277.18, 329.63];

    chord.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = tier === 'icon' ? 'sawtooth' : 'triangle';

      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(920, now);
      filt.frequency.exponentialRampToValueAtTime(3500, now + 0.35);

      const start = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(tier === 'icon' ? 0.1 : 0.078, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, start + (tier === 'icon' ? 1.45 : 0.92));

      osc.connect(filt);
      filt.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 1.5);
    });
  }

  public playPackLaserSweep(): void {
    if (this.muted) return;
    this.unlock();
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.28);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(450, now);
    bp.frequency.exponentialRampToValueAtTime(3200, now + 0.28);
    bp.Q.value = 3.5;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playPackPyroBlast(): void {
    if (this.muted) return;
    this.unlock();
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;
    const now = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const pyro = this.ctx.createBufferSource();
      pyro.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(800, now);
      hp.frequency.linearRampToValueAtTime(300, now + 0.45);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.35, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      pyro.connect(hp);
      hp.connect(gain);
      gain.connect(out);
      pyro.start(now);
      pyro.stop(now + 0.6);
    }

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(120, now);
    sub.frequency.exponentialRampToValueAtTime(35, now + 0.3);
    subGain.gain.setValueAtTime(0.4, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.35);
  }

  public playPackWalkoutExplosion(): void {
    if (this.muted) return;
    this.unlock();
    const out = this.getOutputNode();
    if (!this.ctx || !out) return;
    const now = this.ctx.currentTime;

    // Heavy bass drop
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.85);
    subGain.gain.setValueAtTime(0.55, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.95);

    // Strobe explosion noise
    if (this.noiseBuffer) {
      const boom = this.ctx.createBufferSource();
      boom.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2800, now);
      lp.frequency.exponentialRampToValueAtTime(450, now + 0.65);

      const boomGain = this.ctx.createGain();
      boomGain.gain.setValueAtTime(0.38, now);
      boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

      boom.connect(lp);
      lp.connect(boomGain);
      boomGain.connect(out);
      boom.start(now);
      boom.stop(now + 0.8);
    }

    // Celebratory stadium fanfare chord
    const fanfareNotes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    fanfareNotes.forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + 0.08 + i * 0.035;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);

      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(1800, t);
      filt.frequency.exponentialRampToValueAtTime(4200, t + 0.3);

      osc.connect(filt);
      filt.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 1.7);
    });

    this.triggerCrowdRoar(1.3);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
