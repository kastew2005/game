/* ============================================================
   ЗВУК. Полностью процедурный Web Audio — ни одного файла,
   поэтому работает офлайн и весит 0 байт.
   ============================================================ */

export type SfxName =
  | 'tick'
  | 'tap'
  | 'pick'
  | 'coin'
  | 'chime'
  | 'unlock'
  | 'success'
  | 'error'
  | 'zap'
  | 'wipe'
  | 'fill'
  | 'steam'
  | 'crush'
  | 'build'
  | 'back'
  | 'post'
  | 'whoosh'
  | 'multimeter'
  | 'swipe'
  | 'deal'
  | 'menu'
  | 'close'
  | 'repair'
  | 'snap'
  | 'purchase'
  | 'confirm'
  | 'cancel'
  | 'notification'
  | 'cash';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  enabled = true;

  /** вызывается по первому жесту пользователя (политика autoplay) */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
      // короткий буфер белого шума для «пар/пайка/дождь»
      const len = Math.floor(this.ctx.sampleRate * 0.7);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      this.noise = buf;
    } catch {
      this.ctx = null;
    }
  }

  setEnabled(v: boolean) {
    this.enabled = v;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(v ? 0.22 : 0, this.ctx.currentTime, 0.05);
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.5, slideTo?: number, delay = 0) {
    if (!this.ctx || !this.master || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private hiss(dur: number, freq: number, q: number, gain = 0.35, delay = 0) {
    if (!this.ctx || !this.master || !this.noise || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, t0);
    bp.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  play(name: SfxName) {
    this.unlock();
    switch (name) {
      case 'tick':
        this.tone(880, 0.05, 'square', 0.12);
        break;
      case 'tap':
        this.tone(520, 0.06, 'triangle', 0.2);
        break;
      case 'swipe':
        this.hiss(0.12, 2200, 1.2, 0.16);
        break;
      case 'pick':
        this.tone(660, 0.09, 'triangle', 0.3);
        this.tone(990, 0.08, 'sine', 0.2, undefined, 0.06);
        break;
      case 'coin':
        this.tone(1046, 0.1, 'sine', 0.4);
        this.tone(1568, 0.16, 'sine', 0.32, undefined, 0.07);
        this.tone(2093, 0.2, 'triangle', 0.18, undefined, 0.14);
        break;
      case 'chime':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.22, undefined, i * 0.09));
        break;
      case 'deal':
        this.tone(392, 0.12, 'square', 0.2);
        this.tone(587, 0.2, 'triangle', 0.26, undefined, 0.1);
        break;
      case 'success':
        this.tone(784, 0.12, 'triangle', 0.3);
        this.tone(1175, 0.2, 'triangle', 0.26, undefined, 0.1);
        break;
      case 'unlock':
        [659, 880, 1319].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.26, undefined, i * 0.08));
        break;
      case 'error':
        this.tone(220, 0.16, 'square', 0.24, 150);
        this.tone(165, 0.22, 'sawtooth', 0.16, 110, 0.08);
        break;
      case 'zap':
        this.hiss(0.22, 1400, 0.8, 0.5);
        this.tone(90, 0.2, 'sawtooth', 0.35, 40);
        break;
      case 'wipe':
        this.hiss(0.3, 3200, 0.7, 0.22);
        break;
      case 'fill':
        this.tone(300, 0.4, 'sine', 0.16, 620);
        this.hiss(0.35, 900, 1.4, 0.12);
        break;
      case 'steam':
        this.hiss(0.55, 2600, 0.5, 0.28);
        break;
      case 'crush':
        this.hiss(0.28, 700, 0.9, 0.4);
        this.tone(120, 0.18, 'square', 0.2, 70);
        break;
      case 'build':
        this.tone(330, 0.1, 'square', 0.2);
        this.tone(440, 0.1, 'square', 0.2, undefined, 0.1);
        this.tone(660, 0.24, 'triangle', 0.3, undefined, 0.2);
        break;
      case 'back':
        this.tone(420, 0.1, 'sine', 0.2, 300);
        break;
      case 'post':
        this.tone(740, 0.08, 'triangle', 0.24);
        this.hiss(0.16, 1800, 1.1, 0.16, 0.05);
        break;
      case 'whoosh':
        this.hiss(0.3, 1200, 0.6, 0.2);
        this.tone(180, 0.28, 'sine', 0.12, 420);
        break;
      case 'multimeter':
        this.tone(1500, 0.09, 'square', 0.16);
        this.tone(1500, 0.09, 'square', 0.16, undefined, 0.16);
        break;
      case 'menu':
        this.tone(520, 0.075, 'triangle', 0.16);
        this.tone(780, 0.11, 'sine', 0.13, undefined, 0.045);
        break;
      case 'close':
        this.tone(620, 0.08, 'sine', 0.13, 360);
        break;
      case 'repair':
        this.tone(180, 0.12, 'triangle', 0.2, 260);
        this.tone(520, 0.1, 'square', 0.12, undefined, 0.1);
        this.hiss(0.16, 1800, 1.1, 0.08, 0.08);
        break;
      case 'snap':
        this.tone(1250, 0.045, 'square', 0.13, 760);
        this.tone(210, 0.09, 'triangle', 0.18, 120, 0.025);
        break;
      case 'purchase':
        this.tone(660, 0.09, 'triangle', 0.2);
        this.tone(880, 0.11, 'triangle', 0.18, undefined, 0.07);
        this.tone(1320, 0.16, 'sine', 0.16, undefined, 0.14);
        break;
      case 'confirm':
        this.tone(440, 0.07, 'triangle', 0.16);
        this.tone(660, 0.12, 'triangle', 0.19, undefined, 0.055);
        break;
      case 'cancel':
        this.tone(390, 0.09, 'sine', 0.13, 250);
        break;
      case 'notification':
        this.tone(880, 0.12, 'sine', 0.17);
        this.tone(1175, 0.16, 'sine', 0.14, undefined, 0.1);
        break;
      case 'cash':
        this.hiss(0.08, 3600, 1.8, 0.12);
        this.tone(1046, 0.1, 'triangle', 0.22, undefined, 0.035);
        this.tone(1568, 0.15, 'sine', 0.18, undefined, 0.1);
        break;
    }
  }
}

export const sfx = new AudioEngine();
