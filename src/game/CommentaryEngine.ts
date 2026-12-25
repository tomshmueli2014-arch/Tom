/**
 * Authentic Human Broadcast Commentary Engine.
 * Zero AI / speechSynthesis: plays real human British commentator MP3 clips
 * stored in /public/audio/commentary/ via Web Audio API with seamless
 * multi-clip phrase chaining (player name + play-by-play call), smart cooldowns,
 * priority interruption, and clean mute handling.
 */

import { PLAYERS } from './legends';

export type CommentaryCueId =
  | 'kickoff'
  | 'kickoff_2'
  | 'goal_shout'
  | 'goal_net'
  | 'goal_net2'
  | 'goal_top_bins'
  | 'goal_siuuu'
  | 'goal_sky'
  | 'goal_clinical'
  | 'goal_rocket'
  | 'goal_golden'
  | 'goal_messi'
  | 'goal_messi_sky'
  | 'goal_ronaldo'
  | 'goal_ronaldo_siu'
  | 'goal_pele'
  | 'goal_kane'
  | 'goal_mbappe'
  | 'goal_haaland'
  | 'goal_bellingham'
  | 'goal_vinicius'
  | 'goal_neymar'
  | 'goal_maradona'
  | 'goal_yamal'
  | 'goal_salah'
  | 'goal_hojlund'
  | 'goal_garnacho'
  | 'save_great'
  | 'save_brilliant'
  | 'save_fingertip'
  | 'save_caught'
  | 'save_denied'
  | 'save_alisson'
  | 'save_courtois'
  | 'save_pickford'
  | 'post_hit'
  | 'post_bar'
  | 'shot_wide'
  | 'shot_just_over'
  | 'shot_driven'
  | 'pass_crisp'
  | 'pass_vision'
  | 'pass_through'
  | 'pass_tiki'
  | 'skill_rainbow'
  | 'skill_magic'
  | 'skill_beats'
  | 'tackle_clean'
  | 'tackle_strong'
  | 'intercept_great'
  | 'corner'
  | 'throw_in'
  | 'goal_kick'
  | 'full_time'
  | `name_${string}`;

const EVENT_CLIP_PATHS: Record<string, string> = {
  kickoff: '/audio/commentary/kickoff.mp3',
  kickoff_2: '/audio/commentary/kickoff_2.mp3',
  goal_shout: '/audio/commentary/goal_shout.mp3',
  goal_net: '/audio/commentary/goal_net.mp3',
  goal_net2: '/audio/commentary/goal_net2.mp3',
  goal_top_bins: '/audio/commentary/goal_top_bins.mp3',
  goal_siuuu: '/audio/commentary/goal_siuuu.mp3',
  goal_sky: '/audio/commentary/goal_sky.mp3',
  goal_clinical: '/audio/commentary/goal_clinical.mp3',
  goal_rocket: '/audio/commentary/goal_rocket.mp3',
  goal_golden: '/audio/commentary/goal_golden.mp3',
  goal_messi: '/audio/commentary/goal_messi.mp3',
  goal_messi_sky: '/audio/commentary/goal_messi_sky.mp3',
  goal_ronaldo: '/audio/commentary/goal_ronaldo.mp3',
  goal_ronaldo_siu: '/audio/commentary/goal_ronaldo_siu.mp3',
  goal_pele: '/audio/commentary/goal_pele.mp3',
  goal_kane: '/audio/commentary/goal_kane.mp3',
  goal_mbappe: '/audio/commentary/goal_mbappe.mp3',
  goal_haaland: '/audio/commentary/goal_haaland.mp3',
  goal_bellingham: '/audio/commentary/goal_bellingham.mp3',
  goal_vinicius: '/audio/commentary/goal_vinicius.mp3',
  goal_neymar: '/audio/commentary/goal_neymar.mp3',
  goal_maradona: '/audio/commentary/goal_maradona.mp3',
  goal_yamal: '/audio/commentary/goal_yamal.mp3',
  goal_salah: '/audio/commentary/goal_salah.mp3',
  goal_hojlund: '/audio/commentary/goal_hojlund.mp3',
  goal_garnacho: '/audio/commentary/goal_garnacho.mp3',
  save_great: '/audio/commentary/save_great.mp3',
  save_brilliant: '/audio/commentary/save_brilliant.mp3',
  save_fingertip: '/audio/commentary/save_fingertip.mp3',
  save_caught: '/audio/commentary/save_caught.mp3',
  save_denied: '/audio/commentary/save_denied.mp3',
  save_alisson: '/audio/commentary/save_alisson.mp3',
  save_courtois: '/audio/commentary/save_courtois.mp3',
  save_pickford: '/audio/commentary/save_pickford.mp3',
  post_hit: '/audio/commentary/post_hit.mp3',
  post_bar: '/audio/commentary/post_bar.mp3',
  shot_wide: '/audio/commentary/shot_wide.mp3',
  shot_just_over: '/audio/commentary/shot_just_over.mp3',
  shot_driven: '/audio/commentary/shot_driven.mp3',
  pass_crisp: '/audio/commentary/pass_crisp.mp3',
  pass_vision: '/audio/commentary/pass_vision.mp3',
  pass_through: '/audio/commentary/pass_through.mp3',
  pass_tiki: '/audio/commentary/pass_tiki.mp3',
  skill_rainbow: '/audio/commentary/skill_rainbow.mp3',
  skill_magic: '/audio/commentary/skill_magic.mp3',
  skill_beats: '/audio/commentary/skill_beats.mp3',
  tackle_clean: '/audio/commentary/tackle_clean.mp3',
  tackle_strong: '/audio/commentary/tackle_strong.mp3',
  intercept_great: '/audio/commentary/intercept_great.mp3',
  corner: '/audio/commentary/corner.mp3',
  throw_in: '/audio/commentary/throw_in.mp3',
  goal_kick: '/audio/commentary/goal_kick.mp3',
  full_time: '/audio/commentary/full_time.mp3',
};

const SINGLE_GOAL_CLIP_PLAYERS = new Set([
  'messi',
  'ronaldo',
  'pele',
  'kane',
  'mbappe',
  'haaland',
  'bellingham',
  'vinicius',
  'neymar',
  'maradona',
  'yamal',
  'salah',
  'hojlund',
  'garnacho',
]);

const SINGLE_SAVE_CLIP_GKS = new Set(['alisson', 'courtois', 'pickford']);

function normalizePlayerId(playerId?: string): string | null {
  if (!playerId) return null;
  const lower = playerId.toLowerCase();
  if (lower === 'gk_home' || lower.endsWith('_gk_alisson')) return 'alisson';
  if (lower === 'gk_away' || lower.endsWith('_gk_courtois')) return 'courtois';
  if (PLAYERS[lower]) return lower;
  // Support prefixed Career Mode IDs such as "career_home_1_yamal" or "career_away_0_mbappe"
  if (lower.startsWith('career_')) {
    const suffix = lower.split('_').pop() || '';
    if (PLAYERS[suffix]) return suffix;
  }
  return null;
}

function resolveNameCue(playerId?: string): CommentaryCueId | null {
  const normalized = normalizePlayerId(playerId);
  return normalized ? `name_${normalized}` : null;
}

function getClipPath(cue: CommentaryCueId): string | null {
  if (cue.startsWith('name_')) {
    const key = cue.slice(5);
    return PLAYERS[key] ? `/audio/commentary/name_${key}.mp3` : null;
  }
  return EVENT_CLIP_PATHS[cue] ?? null;
}

function humanizeVoiceBuffer(ctx: AudioContext, buf: AudioBuffer): AudioBuffer {
  const sr = buf.sampleRate;
  const chCount = buf.numberOfChannels;
  const len = buf.length;
  if (len < sr * 0.06) return buf;

  const chans: Float32Array[] = [];
  for (let c = 0; c < chCount; c++) {
    chans.push(buf.getChannelData(c));
  }

  const thresh = 0.011;
  let firstActive = -1;
  let lastActive = -1;
  for (let i = 0; i < len; i++) {
    let peak = 0;
    for (let c = 0; c < chCount; c++) {
      const a = Math.abs(chans[c][i]);
      if (a > peak) peak = a;
    }
    if (peak >= thresh) {
      if (firstActive === -1) firstActive = i;
      lastActive = i;
    }
  }
  if (firstActive === -1 || lastActive <= firstActive) return buf;

  const edgePad = Math.floor(sr * 0.008);
  const trimStart = Math.max(0, firstActive - edgePad);
  const trimEnd = Math.min(len, lastActive + edgePad);

  // Compact internal silent pauses > 130ms down to a tight 75ms breath pause
  const minSilentRun = Math.floor(sr * 0.13);
  const targetGap = Math.floor(sr * 0.075);
  const fadeSamples = Math.max(1, Math.floor(sr * 0.015));

  interface Segment {
    start: number;
    end: number;
    pauseSamples: number;
  }
  const segments: Segment[] = [];
  let segStart = trimStart;
  let silentRun = 0;
  let silentStart = -1;

  for (let i = trimStart; i < trimEnd; i++) {
    let peak = 0;
    for (let c = 0; c < chCount; c++) {
      const a = Math.abs(chans[c][i]);
      if (a > peak) peak = a;
    }
    if (peak < thresh) {
      if (silentStart === -1) silentStart = i;
      silentRun++;
    } else {
      if (silentRun >= minSilentRun && silentStart > segStart) {
        const segEnd = Math.min(trimEnd, silentStart + Math.floor(sr * 0.012));
        segments.push({ start: segStart, end: segEnd, pauseSamples: targetGap });
        segStart = Math.max(segEnd, i - Math.floor(sr * 0.008));
      }
      silentRun = 0;
      silentStart = -1;
    }
  }
  if (trimEnd > segStart) {
    segments.push({ start: segStart, end: trimEnd, pauseSamples: 0 });
  }
  if (segments.length === 0) return buf;

  let outLen = 0;
  for (const s of segments) {
    outLen += s.end - s.start + s.pauseSamples;
  }
  if (outLen < Math.floor(sr * 0.05)) return buf;

  const outBuf = ctx.createBuffer(chCount, outLen, sr);
  for (let c = 0; c < chCount; c++) {
    const src = chans[c];
    const dst = outBuf.getChannelData(c);
    let cursor = 0;
    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      const segLen = seg.end - seg.start;
      for (let k = 0; k < segLen; k++) {
        let sample = src[seg.start + k];
        if (k < fadeSamples) {
          sample *= k / fadeSamples;
        }
        if (k >= segLen - fadeSamples) {
          sample *= (segLen - 1 - k) / fadeSamples;
        }
        dst[cursor + k] = sample;
      }
      cursor += segLen + seg.pauseSamples;
    }
  }
  return outBuf;
}

export class CommentaryEngine {
  private enabled = true;
  private muted = false;
  private backgrounded = false;

  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private readonly buffers = new Map<CommentaryCueId, AudioBuffer>();
  private readonly inflight = new Map<CommentaryCueId, Promise<AudioBuffer | null>>();
  private activeSources: AudioBufferSourceNode[] = [];
  private activeFallbackEl: HTMLAudioElement | null = null;
  private isSpeaking = false;
  private sequenceGen = 0;

  private lastSpokenAt = 0;
  private lastSaveSpokenAt = 0;
  private lastSetPieceSpokenAt = 0;
  private lastPassSpokenAt = 0;
  private lastSkillSpokenAt = 0;
  private lastTackleSpokenAt = 0;
  private lastShotSpokenAt = 0;
  private goalToggle = 0;
  private saveToggle = 0;
  private kickoffToggle = 0;
  private passToggle = 0;
  private skillToggle = 0;
  private tackleToggle = 0;
  private postToggle = 0;
  private missToggle = 0;

  public suspend(): void {
    this.backgrounded = true;
    this.stopAll();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  public resume(): void {
    this.backgrounded = false;
    if (!this.muted && this.enabled && this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.backgrounded) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.muted || !this.enabled ? 0 : 0.96;

      // Broadcast studio EQ + gentle dynamics smoothing for warm human vocal presence
      const lowShelf = this.ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 170;
      lowShelf.gain.value = 2.5;

      const presencePeak = this.ctx.createBiquadFilter();
      presencePeak.type = 'peaking';
      presencePeak.frequency.value = 2900;
      presencePeak.Q.value = 0.85;
      presencePeak.gain.value = 3.0;

      const highShelf = this.ctx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.value = 7500;
      highShelf.gain.value = -1.5;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 12;
      compressor.ratio.value = 3.5;
      compressor.attack.value = 0.004;
      compressor.release.value = 0.16;

      this.gainNode.connect(lowShelf);
      lowShelf.connect(presencePeak);
      presencePeak.connect(highShelf);
      highShelf.connect(compressor);
      compressor.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended' && !this.backgrounded) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public preloadAll(): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    Object.keys(EVENT_CLIP_PATHS).forEach((cue) => {
      void this.loadCue(cue as CommentaryCueId);
    });
    // Preload default headline stars
    ['messi', 'ronaldo', 'pele', 'mbappe', 'haaland', 'bellingham', 'alisson', 'courtois'].forEach(
      (id) => {
        const cue = resolveNameCue(id);
        if (cue) void this.loadCue(cue);
      },
    );
  }

  public preloadPlayers(playerIds: string[]): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    playerIds.forEach((id) => {
      const cue = resolveNameCue(id);
      if (cue) void this.loadCue(cue);
    });
  }

  private loadCue(cue: CommentaryCueId): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(cue);
    if (cached) return Promise.resolve(cached);
    const existing = this.inflight.get(cue);
    if (existing) return existing;

    const ctx = this.ensureAudioContext();
    const path = getClipPath(cue);
    if (!ctx || !path) return Promise.resolve(null);

    const p = (async () => {
      try {
        const res = await fetch(path);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const rawDecoded = await ctx.decodeAudioData(arr);
        const decoded = humanizeVoiceBuffer(ctx, rawDecoded);
        this.buffers.set(cue, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.inflight.delete(cue);
      }
    })();

    this.inflight.set(cue, p);
    return p;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.stopAll();
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(enabled && !this.muted ? 0.96 : 0, this.ctx.currentTime, 0.04);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stopAll();
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.enabled && !muted ? 0.96 : 0, this.ctx.currentTime, 0.04);
    }
  }

  public stopAll(): void {
    this.sequenceGen++;
    for (const src of this.activeSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // ignore stop errors
      }
    }
    this.activeSources = [];

    if (this.activeFallbackEl) {
      try {
        this.activeFallbackEl.onended = null;
        this.activeFallbackEl.pause();
        this.activeFallbackEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.activeFallbackEl = null;
    }
    this.isSpeaking = false;
  }

  private playSequence(cues: CommentaryCueId[], priority: 'high' | 'normal' | 'low', volume = 0.95): void {
    if (!this.enabled || this.muted || typeof window === 'undefined' || cues.length === 0) return;

    const now = performance.now();
    if (priority === 'low' && (this.isSpeaking || now - this.lastSpokenAt < 3400)) {
      return;
    }
    if (priority === 'normal' && (this.isSpeaking || now - this.lastSpokenAt < 2100)) {
      return;
    }
    if (priority === 'high') {
      this.stopAll();
    }

    this.lastSpokenAt = now;
    const gen = ++this.sequenceGen;
    const ctx = this.ensureAudioContext();

    // Fast synchronous path if all buffers are already decoded
    const allDecoded = cues.every((c) => this.buffers.has(c));
    if (ctx && this.gainNode && allDecoded) {
      this.scheduleWebAudioSequence(ctx, cues, volume, gen);
      return;
    }

    // Async decode & play cleanly if still valid for this generation
    if (ctx && this.gainNode) {
      this.isSpeaking = true;
      void Promise.all(cues.map((c) => this.loadCue(c))).then((loaded) => {
        if (gen !== this.sequenceGen || !this.enabled || this.muted) return;
        const validCues = cues.filter((_, idx) => loaded[idx] !== null);
        if (validCues.length > 0 && this.ctx && this.gainNode) {
          this.scheduleWebAudioSequence(this.ctx, validCues, volume, gen);
        } else {
          this.isSpeaking = false;
        }
      });
      return;
    }

    // Fallback HTMLAudioElement chain
    this.playHtmlFallbackSequence(cues, 0, volume, gen);
  }

  private scheduleWebAudioSequence(
    ctx: AudioContext,
    cues: CommentaryCueId[],
    volume: number,
    gen: number,
  ): void {
    if (!this.gainNode) return;
    let startAt = ctx.currentTime + 0.015;
    const sources: AudioBufferSourceNode[] = [];

    for (let i = 0; i < cues.length; i++) {
      const buf = this.buffers.get(cues[i]);
      if (!buf) continue;
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const clipGain = ctx.createGain();
        clipGain.gain.value = volume;
        src.connect(clipGain);
        clipGain.connect(this.gainNode);
        src.start(startAt);
        sources.push(src);

        // Tight connected broadcast cadence between player name & call (~42ms)
        const overlap = i < cues.length - 1 ? Math.min(0.044, buf.duration * 0.14) : 0;
        startAt += Math.max(0.08, buf.duration - overlap);
      } catch {
        // ignore source schedule failure
      }
    }

    if (sources.length === 0) {
      this.isSpeaking = false;
      return;
    }

    this.activeSources = sources;
    this.isSpeaking = true;
    const lastSrc = sources[sources.length - 1];
    lastSrc.onended = () => {
      if (this.sequenceGen === gen) {
        this.activeSources = [];
        this.isSpeaking = false;
      }
    };
  }

  private playHtmlFallbackSequence(
    cues: CommentaryCueId[],
    idx: number,
    volume: number,
    gen: number,
  ): void {
    if (gen !== this.sequenceGen || idx >= cues.length || !this.enabled || this.muted) {
      if (gen === this.sequenceGen) this.isSpeaking = false;
      return;
    }
    const path = getClipPath(cues[idx]);
    if (!path) {
      this.playHtmlFallbackSequence(cues, idx + 1, volume, gen);
      return;
    }
    try {
      const audio = new Audio(path);
      audio.volume = volume;
      this.activeFallbackEl = audio;
      this.isSpeaking = true;
      audio.onended = () => {
        if (gen === this.sequenceGen) {
          this.activeFallbackEl = null;
          this.playHtmlFallbackSequence(cues, idx + 1, volume, gen);
        }
      };
      audio.play().catch(() => {
        if (gen === this.sequenceGen) this.isSpeaking = false;
      });
    } catch {
      this.isSpeaking = false;
    }
  }

  public announceKickoff(): void {
    this.preloadAll();
    const cue: CommentaryCueId = this.kickoffToggle++ % 2 === 0 ? 'kickoff' : 'kickoff_2';
    this.playSequence([cue], 'high', 0.92);
  }

  public announceWalkoutLineup(playerIds: string[]): void {
    this.preloadAll();
    this.preloadPlayers(playerIds);
    let headlineCue: CommentaryCueId | null = null;
    for (const id of playerIds) {
      const normalized = normalizePlayerId(id);
      if (normalized) {
        headlineCue = `name_${normalized}`;
        break;
      }
    }
    const callCue: CommentaryCueId = this.kickoffToggle++ % 2 === 0 ? 'kickoff' : 'kickoff_2';
    this.playSequence(headlineCue ? [headlineCue, callCue] : [callCue], 'high', 0.95);
  }

  public announceGoal(
    isTopBins: boolean,
    isGoldenGoal: boolean,
    scorerId?: string,
    celebration?: 'siuuu' | 'sky_point' | 'fist_pump',
  ): void {
    const normalized = normalizePlayerId(scorerId);
    const nameCue = resolveNameCue(scorerId);
    const idx = this.goalToggle++ % 4;

    if (!isGoldenGoal && !isTopBins && normalized && SINGLE_GOAL_CLIP_PLAYERS.has(normalized)) {
      if (normalized === 'messi' && (celebration === 'sky_point' || idx % 2 === 0)) {
        this.playSequence([idx === 0 ? 'goal_messi_sky' : 'goal_messi'], 'high', 0.96);
        return;
      }
      if (normalized === 'ronaldo' && (celebration === 'siuuu' || idx % 2 === 0)) {
        this.playSequence([idx === 0 ? 'goal_ronaldo_siu' : 'goal_ronaldo'], 'high', 0.96);
        return;
      }
      if (idx % 2 === 0) {
        this.playSequence([`goal_${normalized}` as CommentaryCueId], 'high', 0.96);
        return;
      }
    }

    let callCue: CommentaryCueId = 'goal_shout';
    if (isGoldenGoal) {
      callCue = 'goal_golden';
    } else if (isTopBins) {
      callCue = idx % 2 === 0 ? 'goal_top_bins' : 'goal_rocket';
    } else if (celebration === 'siuuu' && idx % 2 === 0) {
      callCue = 'goal_siuuu';
    } else if (celebration === 'sky_point' && idx % 2 === 0) {
      callCue = 'goal_sky';
    } else {
      const pool: CommentaryCueId[] = ['goal_shout', 'goal_clinical', 'goal_net', 'goal_net2'];
      callCue = pool[idx];
    }

    this.playSequence(nameCue ? [nameCue, callCue] : [callCue], 'high', 0.96);
  }

  public announceSave(gkId?: string, kind?: 'caught' | 'parried'): void {
    const now = performance.now();
    if (now - this.lastSaveSpokenAt < 2800) return;
    this.lastSaveSpokenAt = now;

    const idx = this.saveToggle++ % 4;
    const normalizedGk = normalizePlayerId(gkId);
    if (normalizedGk && SINGLE_SAVE_CLIP_GKS.has(normalizedGk) && idx % 2 === 0) {
      this.playSequence([`save_${normalizedGk}` as CommentaryCueId], 'normal', 0.94);
      return;
    }

    const gkCue = resolveNameCue(gkId);
    let saveCue: CommentaryCueId;

    if (kind === 'caught') {
      saveCue = idx % 2 === 0 ? 'save_caught' : 'save_denied';
    } else {
      const pool: CommentaryCueId[] = ['save_fingertip', 'save_brilliant', 'save_great', 'save_denied'];
      saveCue = pool[idx];
    }

    const cues: CommentaryCueId[] = gkCue && idx % 2 === 1 ? [gkCue, saveCue] : [saveCue];
    this.playSequence(cues, 'normal', 0.92);
  }

  public announcePostHit(): void {
    const cue: CommentaryCueId = this.postToggle++ % 2 === 0 ? 'post_hit' : 'post_bar';
    this.playSequence([cue], 'high', 0.95);
  }

  public announceNearMiss(shooterId?: string, overBar = false): void {
    const now = performance.now();
    if (now - this.lastShotSpokenAt < 2600) return;
    this.lastShotSpokenAt = now;
    const nameCue = resolveNameCue(shooterId);
    const missCue: CommentaryCueId = overBar
      ? 'shot_just_over'
      : this.missToggle++ % 2 === 0
      ? 'shot_wide'
      : 'shot_just_over';
    this.playSequence(nameCue ? [nameCue, missCue] : [missCue], 'normal', 0.92);
  }

  public announceShot(shooterId?: string): void {
    const now = performance.now();
    if (now - this.lastShotSpokenAt < 3800) return;
    this.lastShotSpokenAt = now;
    const nameCue = resolveNameCue(shooterId);
    this.playSequence(nameCue ? [nameCue, 'shot_driven'] : ['shot_driven'], 'low', 0.88);
  }

  public announcePass(passerId?: string, isThrough = false): void {
    const now = performance.now();
    if (now - this.lastPassSpokenAt < 3800) return;
    this.lastPassSpokenAt = now;

    const nameCue = resolveNameCue(passerId);
    const idx = this.passToggle++ % 3;
    const passCue: CommentaryCueId = isThrough
      ? 'pass_through'
      : idx === 0
      ? 'pass_crisp'
      : idx === 1
      ? 'pass_vision'
      : 'pass_tiki';

    const cues: CommentaryCueId[] = nameCue && idx !== 2 ? [nameCue, passCue] : [passCue];
    this.playSequence(cues, 'low', 0.88);
  }

  public announceSkill(playerId?: string, skillKind: 'rainbow' | 'dribble' = 'rainbow'): void {
    const now = performance.now();
    if (now - this.lastSkillSpokenAt < 3800) return;
    this.lastSkillSpokenAt = now;

    const nameCue = resolveNameCue(playerId);
    const idx = this.skillToggle++ % 3;
    const skillCue: CommentaryCueId =
      skillKind === 'rainbow' && idx === 0
        ? 'skill_rainbow'
        : idx === 1
        ? 'skill_magic'
        : 'skill_beats';
    this.playSequence(nameCue ? [nameCue, skillCue] : [skillCue], 'normal', 0.9);
  }

  public announceTackle(playerId?: string, isIntercept = false): void {
    const now = performance.now();
    if (now - this.lastTackleSpokenAt < 4000) return;
    this.lastTackleSpokenAt = now;

    const nameCue = resolveNameCue(playerId);
    const idx = this.tackleToggle++ % 2;
    const tackleCue: CommentaryCueId = isIntercept
      ? 'intercept_great'
      : idx === 0
      ? 'tackle_clean'
      : 'tackle_strong';
    this.playSequence(nameCue ? [nameCue, tackleCue] : [tackleCue], 'low', 0.88);
  }

  public announceSetPiece(kind: 'throw_in' | 'corner' | 'goal_kick' | 'free_kick' | 'penalty'): void {
    if (kind === 'free_kick' || kind === 'penalty') return;
    const now = performance.now();
    if (now - this.lastSetPieceSpokenAt < 1800) return;
    this.lastSetPieceSpokenAt = now;
    const cue: CommentaryCueId =
      kind === 'corner' ? 'corner' : kind === 'throw_in' ? 'throw_in' : 'goal_kick';
    this.playSequence([cue], 'normal', 0.9);
  }

  public announceFullTime(): void {
    this.playSequence(['full_time'], 'high', 0.95);
  }

  public dispose(): void {
    this.stopAll();
    this.buffers.clear();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
