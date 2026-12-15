import { SaveSystem } from './SaveSystem.js';

class AudioManagerClass {
  constructor() {
    this.ctx = null;
    this.settings = SaveSystem.loadSettings();
    this.musicTimer = null;
    this.noteIdx = 0;
  }

  ensureContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  reloadSettings() {
    this.settings = SaveSystem.loadSettings();
    if (!this.settings.musicEnabled) {
      this.stopMusic();
    }
  }

  playTone(freq, duration = 0.12, type = 'triangle', gainVal = 0.16, slideTo = null) {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    const vol = gainVal * (this.settings.volume ?? 0.65);
    gain.gain.setValueAtTime(Math.max(0.001, vol), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(540, 0.06, 'triangle', 0.1, 680);
  }

  playAttack() {
    this.playTone(320, 0.11, 'sawtooth', 0.14, 110);
  }

  playSkill(element = 'fire') {
    if (element === 'fire') {
      this.playTone(440, 0.22, 'sawtooth', 0.16, 180);
      setTimeout(() => this.playTone(660, 0.18, 'triangle', 0.14, 260), 60);
    } else if (element === 'pierce') {
      this.playTone(760, 0.12, 'triangle', 0.16, 380);
    } else {
      this.playTone(220, 0.2, 'square', 0.16, 95);
    }
  }

  playCrit() {
    this.playTone(520, 0.09, 'square', 0.15, 880);
    setTimeout(() => this.playTone(880, 0.16, 'triangle', 0.16, 1120), 70);
  }

  playHit() {
    this.playTone(150, 0.15, 'sawtooth', 0.18, 65);
  }

  playHeal() {
    this.playTone(440, 0.12, 'sine', 0.14, 587);
    setTimeout(() => this.playTone(587, 0.16, 'sine', 0.14, 784), 90);
  }

  playPickup() {
    this.playTone(587, 0.09, 'triangle', 0.13);
    setTimeout(() => this.playTone(880, 0.14, 'triangle', 0.13), 75);
  }

  playPuzzleSolved() {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.18, 'triangle', 0.14), i * 95);
    });
  }

  playLevelUp() {
    const notes = [392, 494, 587, 784];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.16), i * 110);
    });
  }

  playVictory() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.24, 'triangle', 0.16), i * 130);
    });
  }

  playDefeat() {
    const notes = [330, 294, 247, 196];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 0.25, 'sawtooth', 0.11), i * 160);
    });
  }

  startMusic() {
    if (!this.settings.musicEnabled || this.musicTimer) return;
    // Soft medieval Dorian lute arpeggio
    const melody = [293.66, 349.23, 440.0, 523.25, 440.0, 392.0, 349.23, 329.63];
    this.musicTimer = setInterval(() => {
      if (!this.settings.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;
      const freq = melody[this.noteIdx % melody.length];
      this.noteIdx++;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const vol = 0.035 * (this.settings.volume ?? 0.65);
      gain.gain.setValueAtTime(Math.max(0.0005, vol), now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
    }, 520);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const AudioManager = new AudioManagerClass();
