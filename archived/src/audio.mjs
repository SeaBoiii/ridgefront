// Small, synthesized field instruments keep sound available on the first play.
const SIGNALS = {
  capture: [[294, 0, .17], [440, .13, .24], [587, .29, .43]],
  enemyCapture: [[349, 0, .23], [262, .19, .37]],
  won: [[294, 0, .22], [370, .17, .23], [440, .34, .26], [587, .58, .67]],
  lost: [[311, 0, .28], [262, .24, .31], [196, .49, .66]],
};

export class BattleAudio {
  constructor() {
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!this.context) {
        this.context = new Audio();
        this.volume = this.context.createGain();
        this.volume.gain.value = .55;
        this.volume.connect(this.context.destination);
        const rate = this.context.sampleRate;
        this.noise = this.context.createBuffer(1, Math.ceil(rate * .55), rate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
    } catch {
      // Some browsers disable audio output. All cues also have a visual counterpart.
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.volume) this.volume.gain.setTargetAtTime(this.muted ? 0 : .55, this.context.currentTime, .012);
  }

  tone(start, frequency, end, length, level, wave = 'sine', attack = .008) {
    const ctx = this.context;
    const source = ctx.createOscillator();
    const envelope = ctx.createGain();
    source.type = wave;
    source.frequency.setValueAtTime(frequency, start);
    source.frequency.exponentialRampToValueAtTime(end, start + length);
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(level, start + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + length);
    source.connect(envelope).connect(this.volume);
    source.onended = () => { source.disconnect(); envelope.disconnect(); };
    source.start(start);
    source.stop(start + length);
  }

  strike(start, frequency, length, level, q = 1) {
    const ctx = this.context;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const envelope = ctx.createGain();
    source.buffer = this.noise;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.linearRampToValueAtTime(level, start + .005);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + length);
    source.connect(filter).connect(envelope).connect(this.volume);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
    source.start(start);
    source.stop(start + length);
  }

  play(cue, detail) {
    if (this.muted || this.context?.state !== 'running' || !this.noise) return;
    const now = this.context.currentTime;
    const signal = SIGNALS[cue];
    if (Array.isArray(signal)) {
      for (const [pitch, delay, length] of signal) {
        this.tone(now + delay, pitch, pitch * .998, length, .16, 'triangle', .022);
        this.tone(now + delay, pitch * 2, pitch * 2.001, length * .8, .045);
      }
      return;
    }
    switch (cue) {
      case 'horn':
        for (const [pitch, delay, length] of [[147, 0, .34], [220, .24, .78]]) {
          for (const [partial, level] of [[1, .23], [2, .13], [3, .09], [5, .025]]) {
            this.tone(now + delay, pitch * partial * .95, pitch * partial, length, level, 'sine', .065);
          }
        }
        break;
      case 'attack': {
        const unit = typeof detail === 'string' ? detail : detail?.unitType;
        if (unit === 'breaker') {
          this.tone(now, 119, 49, .21, .22);
          this.strike(now, 490, .17, .38);
        } else if (unit === 'slinger') {
          this.strike(now, 2350, .13, .21, 1.5);
          this.tone(now + .04, 470, 261, .08, .04);
        } else {
          this.strike(now, unit === 'guard' ? 720 : 1630, .09, .24);
          this.tone(now, unit === 'guard' ? 210 : 341, 128, .075, .095, 'triangle');
        }
        break;
      }
      case 'worker':
        this.tone(now, 870, 705, .10, .10, 'triangle');
        this.tone(now + .085, 1170, 1060, .19, .09);
        break;
      case 'recruit':
        this.strike(now, 500, .085, .22);
        this.tone(now + .07, 330, 360, .17, .12, 'triangle');
        break;
      case 'order':
        this.tone(now, 260, 170, .1, .14, 'triangle');
        this.strike(now, 1000, .06, .13);
        break;
    }
  }
}
