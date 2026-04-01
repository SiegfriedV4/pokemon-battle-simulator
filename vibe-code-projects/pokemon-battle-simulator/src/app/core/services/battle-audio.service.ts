import { Injectable } from '@angular/core';

// ── Note helpers ──────────────────────────────────────────────────────
const C3=130.81, D3=146.83, Eb3=155.56, F3=174.61, G3=196.00, Ab3=207.65, Bb3=233.08;
const C4=261.63, D4=293.66, Eb4=311.13, F4=349.23, G4=392.00, Ab4=415.30, Bb4=466.16;
const C5=523.25, D5=587.33, Eb5=622.25, F5=698.46, G5=783.99, Ab5=830.61, Bb5=932.33;
const R = 0; // rest

// BPM: 148 — fast and tense like a wild battle
const BPM   = 148;
const BEAT  = 60 / BPM;        // seconds per beat
const S8    = BEAT / 2;        // eighth note
const S16   = BEAT / 4;        // sixteenth note
const S4    = BEAT;            // quarter note
const S2    = BEAT * 2;        // half note

// ── Battle theme (C minor feel, 2 bar loop) ───────────────────────────
// Each entry: [frequency, duration]
type Note = [number, number];

const MELODY: Note[] = [
  [C5,S16],[Eb5,S16],[G5,S8],[Eb5,S16],[C5,S16],
  [Bb4,S8],[G4,S16],[Bb4,S16],[C5,S8],[Eb5,S16],[D5,S16],
  [C5,S8],[Eb5,S16],[G5,S16],[Ab5,S8],[G5,S16],[Eb5,S16],
  [C5,S16],[D5,S16],[Eb5,S16],[D5,S16],[C5,S16],[Bb4,S16],[G4,S16],[Ab4,S16],
  [C5,S16],[Eb5,S16],[G5,S8],[Eb5,S16],[C5,S16],
  [Bb4,S8],[G4,S16],[Bb4,S16],[C5,S8],[D5,S16],[Eb5,S16],
  [G5,S8],[Ab5,S16],[G5,S16],[F5,S8],[Eb5,S16],[D5,S16],
  [C5,S4],[R,S8],[C5,S16],[Bb4,S16],
];

const BASS: Note[] = [
  [C3,S8],[C3,S8],[Eb3,S8],[G3,S8],
  [C3,S8],[C3,S8],[Bb3,S8],[G3,S8],
  [Ab3,S8],[Ab3,S8],[F3,S8],[Ab3,S8],
  [G3,S8],[G3,S8],[F3,S8],[Eb3,S8],
  [C3,S8],[C3,S8],[Eb3,S8],[G3,S8],
  [C3,S8],[C3,S8],[Bb3,S8],[G3,S8],
  [F3,S8],[Ab3,S8],[Bb3,S8],[C4,S8],
  [C3,S4],[C3,S4],
];

const ARP: Note[] = [
  [C4,S16],[Eb4,S16],[G4,S16],[Eb4,S16], [C4,S16],[Eb4,S16],[G4,S16],[Eb4,S16],
  [C4,S16],[Eb4,S16],[G4,S16],[Eb4,S16], [Bb3,S16],[D4,S16],[F4,S16],[D4,S16],
  [Ab3,S16],[C4,S16],[Eb4,S16],[C4,S16], [Ab3,S16],[C4,S16],[Eb4,S16],[C4,S16],
  [G3,S16],[Bb3,S16],[D4,S16],[Bb3,S16], [G3,S16],[Bb3,S16],[D4,S16],[Bb3,S16],
  [C4,S16],[Eb4,S16],[G4,S16],[Eb4,S16], [C4,S16],[Eb4,S16],[G4,S16],[Eb4,S16],
  [C4,S16],[Eb4,S16],[G4,S16],[Eb4,S16], [Bb3,S16],[D4,S16],[F4,S16],[D4,S16],
  [F3,S16],[Ab3,S16],[C4,S16],[Ab3,S16], [Bb3,S16],[D4,S16],[F4,S16],[D4,S16],
  [C4,S16],[Eb4,S16],[C4,S16],[R,S16],   [C4,S16],[Eb4,S16],[C4,S16],[R,S16],
];

@Injectable({ providedIn: 'root' })
export class BattleAudioService {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicLoopTimer: ReturnType<typeof setTimeout> | null = null;
  private loopStartTime = 0;

  private _muted = false;
  get muted() { return this._muted; }

  // ── Init ──────────────────────────────────────────────────────────
  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.18;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  // ── Music ─────────────────────────────────────────────────────────
  startBattleTheme(): void {
    if (this._muted) return;
    this.stopBattleTheme();
    this.scheduleLoop();
  }

  stopBattleTheme(): void {
    if (this.musicLoopTimer) clearTimeout(this.musicLoopTimer);
    this.musicLoopTimer = null;
  }

  toggleMute(): boolean {
    this._muted = !this._muted;
    if (this._muted) {
      this.stopBattleTheme();
    } else {
      this.startBattleTheme();
    }
    return this._muted;
  }

  private scheduleLoop(): void {
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    this.loopStartTime = now;

    const loopDuration = this.scheduleTracks(now);

    // Re-schedule the loop with a small overlap to keep it seamless
    this.musicLoopTimer = setTimeout(() => {
      this.scheduleLoop();
    }, (loopDuration - 0.1) * 1000);
  }

  private scheduleTracks(startTime: number): number {
    const ctx = this.getCtx();
    if (!this.masterGain) return 0;

    let melodyEnd  = this.scheduleTrack(ctx, MELODY, startTime, 'square', 0.35, 0);
    let bassEnd    = this.scheduleTrack(ctx, BASS,   startTime, 'triangle', 0.5, -200);
    let arpEnd     = this.scheduleTrack(ctx, ARP,    startTime, 'square',  0.12, 0);

    return Math.max(melodyEnd, bassEnd, arpEnd) - startTime;
  }

  private scheduleTrack(
    ctx: AudioContext,
    notes: Note[],
    startTime: number,
    type: OscillatorType,
    gain: number,
    detune: number
  ): number {
    if (!this.masterGain) return startTime;
    let t = startTime;

    for (const [freq, dur] of notes) {
      if (freq > 0) {
        const osc = ctx.createOscillator();
        const g   = ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        osc.detune.value = detune;

        // Envelope: quick attack, slight decay
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(gain, t + 0.01);
        g.gain.linearRampToValueAtTime(gain * 0.7, t + dur * 0.6);
        g.gain.linearRampToValueAtTime(0, t + dur - 0.01);

        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + dur);
      }
      t += dur;
    }
    return t;
  }

  // ── Sound Effects ─────────────────────────────────────────────────

  playHit(superEffective = false): void {
    if (this._muted) return;
    const ctx = this.getCtx();
    if (!this.masterGain) return;
    const now = ctx.currentTime;

    if (superEffective) {
      // Rising two-note chime
      this.playSfxNote(ctx, 523.25, now,        'square', 0.3, 0.08);
      this.playSfxNote(ctx, 783.99, now + 0.08, 'square', 0.35, 0.12);
      this.playSfxNote(ctx, 1046.5, now + 0.18, 'square', 0.3, 0.15);
    } else {
      // Simple thud
      this.playSfxNote(ctx, 220, now,       'sawtooth', 0.25, 0.05);
      this.playSfxNote(ctx, 196, now + 0.04,'sawtooth', 0.2,  0.07);
    }
  }

  playNotEffective(): void {
    if (this._muted) return;
    const ctx = this.getCtx();
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    this.playSfxNote(ctx, 196, now, 'triangle', 0.2, 0.1);
    this.playSfxNote(ctx, 174.61, now + 0.1, 'triangle', 0.15, 0.1);
  }

  playImmune(): void {
    if (this._muted) return;
    const ctx = this.getCtx();
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    this.playSfxNote(ctx, 130.81, now, 'square', 0.2, 0.15);
  }

  playFaint(): void {
    if (this._muted) return;
    const ctx = this.getCtx();
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    // Descending chromatic
    [523, 466, 415, 370, 330, 294, 261, 220].forEach((f, i) => {
      this.playSfxNote(ctx, f, now + i * 0.08, 'triangle', 0.25, 0.1);
    });
  }

  playVictory(): void {
    if (this._muted) return;
    const ctx = this.getCtx();
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    // Simple rising fanfare
    const fanfare: [number, number][] = [
      [523,0.1],[523,0.1],[523,0.1],[415,0.07],[523,0.15],
      [587,0.1],[659,0.1],[698,0.2],[659,0.1],[698,0.4],
    ];
    let t = now;
    fanfare.forEach(([f, d]) => {
      this.playSfxNote(ctx, f, t, 'square', 0.3, d);
      t += d;
    });
  }

  private playSfxNote(
    ctx: AudioContext,
    freq: number,
    time: number,
    type: OscillatorType,
    gain: number,
    dur: number
  ): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const g   = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain * 1.5, time);
    g.gain.linearRampToValueAtTime(0, time + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.01);
  }
}
