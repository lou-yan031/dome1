(function () {
  const MUTE_KEY = "burger_sim_muted_v1";

  class KitchenAudio {
    constructor() {
      this.ctx = null;
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
      if (!this.muted) this.bell();
      return this.muted;
    }

    tone(freq, dur, type = "sine", delay = 0, vol = 0.07, slide = null) {
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    noiseBurst(dur = 0.25, highpassHz = 1800, vol = 0.05) {
      const ctx = this.ensure();
      if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = highpassHz;
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t);
    }

    sizzle() {
      this.noiseBurst(0.32, 2400, 0.06);
    }

    flip() {
      this.tone(240, 0.07, "triangle", 0, 0.06, 420);
      this.noiseBurst(0.22, 2800, 0.05);
    }

    fryDrop() {
      this.noiseBurst(0.35, 1600, 0.06);
    }

    fizz() {
      this.noiseBurst(0.18, 3600, 0.04);
    }

    stack() {
      this.tone(210, 0.07, "triangle", 0, 0.08, 120);
    }

    bell() {
      // Classic diner counter bell "DING!"
      this.tone(1318.5, 0.35, "sine", 0, 0.1);
      this.tone(2637, 0.25, "sine", 0.01, 0.04);
    }

    burnAlert() {
      this.tone(220, 0.14, "sawtooth", 0, 0.06, 150);
      this.tone(180, 0.18, "sawtooth", 0.14, 0.06, 120);
    }

    upgrade() {
      [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.11, "triangle", i * 0.06, 0.07));
    }
  }

  window.BurgerSim = window.BurgerSim || {};
  window.BurgerSim.audio = new KitchenAudio();
})();
