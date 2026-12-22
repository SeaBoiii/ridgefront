// Keeps the game smooth on whatever it runs on. Quality comes in steps, from everything at full
// sharpness down to plain 2D at one pixel per pixel. When frames stay slow the picture goes down a
// step (two, if they are very slow); when they have been quick for a good while it tries the step
// above again, and if that proves too much it waits twice as long before the next try. So a slow
// phone settles on what it can do instead of swinging between sharp and smooth.
export const STEPS = [
  { name: 'full', painted: true, dpr: 2 },
  { name: 'fine', painted: true, dpr: 1.5 },
  { name: 'fair', painted: true, dpr: 1.15 },
  { name: 'plain', painted: false, dpr: 1.25 },
  { name: 'light', painted: false, dpr: 1 },
];

const SLOW_AFTER = 2.2;  // seconds of slow frames before stepping down
const FAST_AFTER = 18;   // seconds of quick ones before trying the step above
const REGRET = 10;       // a step up that turns slow within this many seconds was a mistake
const LONGEST = 300;

export class Governor {
  // dpr: the screen's own pixel ratio. A screen of one pixel per pixel gains nothing from the
  // steps that only lower it, so those are left out.
  constructor({ step = 0, dpr = 2 } = {}) {
    this.dpr = dpr;
    this.ema = 16.7;
    this.base = 16.7;
    this.slow = 0;
    this.fast = 0;
    this.wait = FAST_AFTER;
    this.sinceUp = Infinity;
    this.step = this.nearest(Math.max(0, Math.min(STEPS.length - 1, step | 0)), 1);
  }

  // Is this step any different from the one above it on this screen?
  counts(i) {
    if (i <= 0) return true;
    const a = STEPS[i];
    const b = STEPS[i - 1];
    return a.painted !== b.painted || Math.min(a.dpr, this.dpr) < Math.min(b.dpr, this.dpr) - 0.05;
  }

  nearest(i, dir) {
    while (i > 0 && i < STEPS.length - 1 && !this.counts(i)) i += dir;
    return i;
  }

  // Tell it how long the last frame took. True when the step has changed.
  frame(ms) {
    if (!(ms > 0) || ms > 250) return false; // the tab was away, or the first frame
    const s = ms / 1000;
    this.sinceUp += s;
    this.ema += (ms - this.ema) * 0.06;
    // The screen's own rhythm: 16.7 ms on most, 8.3 on a 120 Hz one.
    if (ms > 3 && ms < this.base) this.base += (ms - this.base) * 0.04;
    const slowAt = Math.max(22, this.base * 1.45);
    if (this.ema > slowAt) {
      this.slow += s;
      this.fast = 0;
    } else {
      this.slow = Math.max(0, this.slow - s * 0.5);
      if (this.ema < Math.max(18, this.base * 1.15)) this.fast += s;
      else this.fast = 0;
    }
    if (this.slow > SLOW_AFTER && this.step < STEPS.length - 1) {
      if (this.sinceUp < REGRET) this.wait = Math.min(LONGEST, this.wait * 2);
      const far = this.ema > slowAt * 2.2 ? 2 : 1;
      return this.go(this.nearest(Math.min(STEPS.length - 1, this.step + far), 1));
    }
    if (this.fast > this.wait && this.step > 0) {
      this.sinceUp = 0;
      return this.go(this.nearest(this.step - 1, -1));
    }
    return false;
  }

  go(step) {
    const changed = step !== this.step;
    this.step = step;
    this.slow = 0;
    this.fast = 0;
    this.ema = Math.min(this.ema, this.base * 1.2); // judge the new step on its own frames
    return changed;
  }
}
