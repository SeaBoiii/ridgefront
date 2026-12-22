// Cast shadows. The sun in each painting stands behind the field, so everything on it throws its
// shadow towards us and away from the sun's side: every man, tree and wall is stamped once more,
// flattened and leaning, onto a small canvas the size of the ground. That canvas is filled with one
// colour and laid over the field in one go, so where shadows cross they do not grow darker.
import { VIEW_H } from '../data.mjs';
import { GROUND_TOP } from './field.mjs';

const HALF = 0.5; // shadows are soft: half the screen's sharpness is enough, at a quarter of the cost

export class Shadows {
  constructor() {
    this.canvas = null;
    this.any = false;
  }

  // k: device pixels in one field unit.
  begin(k, camX, vw, scenery) {
    const w = Math.max(1, Math.ceil(vw * k * HALF));
    const h = Math.max(1, Math.ceil((VIEW_H - GROUND_TOP) * k * HALF));
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.g = this.canvas.getContext('2d');
    }
    const { canvas: c, g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    } else if (this.any) g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
    this.any = false;
    this.k = k * HALF;
    this.x = camX;
    this.vw = vw;
    this.lean = scenery.shade.lean * scenery.dir;
    this.reach = scenery.shade.reach;
  }

  // Lay the ground flat under (x, y): from here on, what is drawn upright falls as a shadow.
  // Units of the drawing: field units, with (0, 0) at the feet.
  lay(x, y, flip = 1) {
    const { g, k } = this;
    this.any = true;
    g.setTransform(k * flip, 0, this.lean * k, -this.reach * k, (x - this.x) * k, (y - GROUND_TOP) * k);
    return g;
  }

  // Would a shadow this tall, thrown from x, show on screen at all?
  sees(x, half, tall) {
    const tip = x - this.lean * tall;
    return Math.max(x, tip) + half > this.x && Math.min(x, tip) - half < this.x + this.vw;
  }

  picture(img, x, y, w, h, flip = 1, sink = 0) {
    if (this.sees(x, w / 2, h)) this.lay(x, y, flip).drawImage(img, -w / 2, -h + sink, w, h);
  }

  finish(ctx, tint, alpha) {
    if (!this.any || alpha <= 0.01) return;
    const { canvas: c, g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = `rgb(${tint.join(',')})`;
    g.fillRect(0, 0, c.width, c.height);
    ctx.globalAlpha = alpha;
    ctx.drawImage(c, this.x, GROUND_TOP, c.width / this.k, c.height / this.k);
    ctx.globalAlpha = 1;
  }
}
