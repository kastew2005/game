/* ============================================================
   ЧАСТИЦЫ. Один canvas поверх всего, rAF, пул объектов.
   Только transform/alpha, DPR ограничен, авто-пауза во вкладке,
   полное уважение к prefers-reduced-motion (quality = 0).
   ============================================================ */

export type BurstKind = 'spark' | 'steam' | 'drops' | 'dust' | 'coin' | 'confetti' | 'smoke';

interface P {
  alive: boolean;
  kind: BurstKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  rot: number;
  vr: number;
  hue: string;
}

const COLORS: Record<BurstKind, string[]> = {
  spark: ['#ffd166', '#ff8a3d', '#fff6d8', '#4cc2ff'],
  steam: ['#cfe8ff', '#9fc9e8', '#e8f6ff'],
  drops: ['#b8f2ff', '#7fdcff', '#e6ffff'],
  dust: ['#b9c4d6', '#8b94a8', '#dfe6f1'],
  coin: ['#ffd166', '#ffb347', '#fff2b0'],
  confetti: ['#ff6b8a', '#7ef0b0', '#4cc2ff', '#c4a1ff', '#ffcf6e'],
  smoke: ['#6b7686', '#8b94a8', '#48526a'],
};

class ParticleField {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private pool: P[] = [];
  private raf = 0;
  private last = 0;
  private dpr = 1;
  private w = 0;
  private h = 0;
  private rain = 0;
  private rainDrops: { x: number; y: number; l: number; v: number; a: number }[] = [];
  quality = 1; // 0 = выключено (reduced-motion), 0.55 = «слабые эффекты»
  private running = false;
  private scratch = 0;
  private frameInterval = 1000 / 30;

  init(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.resize();
    this.running = true;
    this.frameInterval = window.innerWidth <= 768 || (navigator.hardwareConcurrency || 8) <= 4 ? 1000 / 30 : 1000 / 45;
    this.last = performance.now();
    this.ensureLoop();
    document.addEventListener('visibilitychange', this.onVisibility);
    window.addEventListener('resize', this.resize);
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('resize', this.resize);
  }

  private onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    } else if (this.running && !this.raf) {
      this.last = performance.now();
      this.ensureLoop();
    }
  };

  resize = () => {
    if (!this.canvas) return;
    const lowPower = window.innerWidth <= 768 || (navigator.hardwareConcurrency || 8) <= 4;
    this.dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 1.75);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * this.dpr);
    this.canvas.height = Math.floor(this.h * this.dpr);
    this.canvas.style.width = this.w + 'px';
    this.canvas.style.height = this.h + 'px';
    this.ctx?.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  setQuality(q: number) {
    this.quality = Math.max(0, Math.min(1, q));
    if (this.quality === 0) {
      this.pool.forEach((p) => (p.alive = false));
      this.rainDrops.length = 0;
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.ctx?.clearRect(0, 0, this.w, this.h);
      return;
    }
    this.ensureLoop();
  }

  setRain(amount: number) {
    this.rain = this.quality > 0 ? amount : 0;
    if (this.rain > 0) this.ensureLoop();
  }

  private ensureLoop() {
    if (this.running && !document.hidden && this.quality > 0 && !this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  private obtain(): P {
    for (const p of this.pool) if (!p.alive) return p;
    const fresh: P = { alive: false, kind: 'spark', x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, rot: 0, vr: 0, hue: '#fff' };
    this.pool.push(fresh);
    return fresh;
  }

  spawn(kind: BurstKind, x: number, y: number, count = 14) {
    if (this.quality <= 0) return;
    const n = Math.round(count * this.quality);
    const palette = COLORS[kind];
    for (let i = 0; i < n; i++) {
      const p = this.obtain();
      p.alive = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.life = 0;
      p.rot = Math.random() * Math.PI * 2;
      p.hue = palette[(Math.random() * palette.length) | 0];
      switch (kind) {
        case 'spark': {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
          const sp = 90 + Math.random() * 260;
          p.vx = Math.cos(a) * sp;
          p.vy = Math.sin(a) * sp;
          p.max = 0.35 + Math.random() * 0.45;
          p.size = 1.2 + Math.random() * 2.2;
          p.vr = (Math.random() - 0.5) * 8;
          break;
        }
        case 'steam':
        case 'smoke':
          p.vx = (Math.random() - 0.5) * 26;
          p.vy = -30 - Math.random() * 60;
          p.max = 0.9 + Math.random() * 0.9;
          p.size = 8 + Math.random() * 22;
          p.vr = 0;
          break;
        case 'drops':
          p.vx = (Math.random() - 0.5) * 120;
          p.vy = -40 - Math.random() * 90;
          p.max = 0.4 + Math.random() * 0.4;
          p.size = 1.6 + Math.random() * 2.8;
          p.vr = 0;
          break;
        case 'dust':
          p.vx = (Math.random() - 0.5) * 90;
          p.vy = -20 - Math.random() * 50;
          p.max = 0.5 + Math.random() * 0.6;
          p.size = 6 + Math.random() * 14;
          break;
        case 'coin':
          p.vx = (Math.random() - 0.5) * 220;
          p.vy = -180 - Math.random() * 160;
          p.max = 0.7 + Math.random() * 0.5;
          p.size = 3 + Math.random() * 4;
          p.vr = (Math.random() - 0.5) * 12;
          break;
        case 'confetti':
          p.vx = (Math.random() - 0.5) * 320;
          p.vy = -220 - Math.random() * 200;
          p.max = 1.1 + Math.random() * 0.8;
          p.size = 3 + Math.random() * 5;
          p.vr = (Math.random() - 0.5) * 14;
          break;
      }
    }
    this.ensureLoop();
  }

  /** вспышка из центра элемента (координаты берём из getBoundingClientRect) */
  burstAt(kind: BurstKind, el: Element | null, count = 14) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    this.spawn(kind, r.left + r.width / 2, r.top + r.height / 2, count);
  }

  private drawRain(dt: number) {
    if (!this.ctx) return;
    const want = Math.round(this.rain * 90 * this.quality);
    while (this.rainDrops.length < want)
      this.rainDrops.push({ x: Math.random() * this.w, y: Math.random() * -this.h, l: 8 + Math.random() * 16, v: 700 + Math.random() * 700, a: 0.12 + Math.random() * 0.25 });
    if (this.rainDrops.length > want) this.rainDrops.length = want;
    this.ctx.lineWidth = 1.1;
    for (const d of this.rainDrops) {
      d.y += d.v * dt;
      d.x -= d.v * dt * 0.12;
      if (d.y > this.h) {
        d.y = -20;
        d.x = Math.random() * (this.w + 120);
      }
      this.ctx.strokeStyle = `rgba(180,215,255,${d.a})`;
      this.ctx.beginPath();
      this.ctx.moveTo(d.x, d.y);
      this.ctx.lineTo(d.x + d.l * 0.14, d.y + d.l);
      this.ctx.stroke();
    }
  }

  private loop = () => {
    if (!this.running || !this.ctx || !this.canvas) return;
    this.raf = 0;
    const now = performance.now();
    if (now - this.last < this.frameInterval - 1) {
      this.raf = requestAnimationFrame(this.loop);
      return;
    }
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    if (this.quality <= 0) return;
    if (this.rain > 0) this.drawRain(dt);

    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.pool) {
      if (!p.alive) continue;
      p.life += dt;
      if (p.life >= p.max) {
        p.alive = false;
        continue;
      }
      const t = p.life / p.max;
      const fade = 1 - t;
      switch (p.kind) {
        case 'spark':
          p.vy += 520 * dt;
          p.vx *= 0.985;
          ctx.strokeStyle = p.hue;
          ctx.globalAlpha = fade;
          ctx.lineWidth = p.size * 0.9;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.012, p.y - p.vy * 0.012);
          ctx.stroke();
          break;
        case 'coin':
          p.vy += 640 * dt;
          ctx.globalAlpha = fade;
          ctx.fillStyle = p.hue;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot + p.life * 6);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * Math.abs(Math.cos(p.rot + p.life * 7)) + 1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        case 'confetti':
          p.vy += 420 * dt;
          ctx.globalAlpha = fade;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot + p.life * p.vr);
          ctx.fillStyle = p.hue;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
          ctx.restore();
          break;
        case 'drops':
          p.vy += 700 * dt;
          ctx.globalAlpha = fade * 0.9;
          ctx.fillStyle = p.hue;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.size * 0.7, p.size * 1.3, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'steam':
        case 'smoke':
        case 'dust': {
          p.vy -= 12 * dt;
          p.vx += Math.sin((p.life + this.scratch) * 3) * 10 * dt;
          const r = p.size * (1 + t * 1.9);
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          g.addColorStop(0, p.hue);
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = fade * (p.kind === 'dust' ? 0.5 : 0.35);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    this.scratch += dt;
    const hasParticles = this.pool.some((p) => p.alive);
    if (this.running && this.quality > 0 && (this.rain > 0 || hasParticles) && !document.hidden) {
      this.raf = requestAnimationFrame(this.loop);
    } else {
      ctx.clearRect(0, 0, this.w, this.h);
    }
  };
}

export const field = new ParticleField();
