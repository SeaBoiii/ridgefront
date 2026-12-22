// Every soldier is painted into a place of his own on a shared sheet and stamped from there onto the
// field, and once more as his shadow. A battle needs a handful of sheets instead of a canvas for every
// man, and the graphics card draws a whole rank from one picture without stopping to change over.
//
// Places are never handed back: one that has not been used for a few frames is free for the next man
// of the same size.
const GRAIN = 32;     // places are cut in steps of this many pixels, so men of like size can swap them
const IDLE = 3;       // frames
const MOST_PAGES = 14;

export class Sheets {
  constructor(make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h })) {
    this.make = make;
    this.pages = [];
    this.frame = 0;
  }

  next() {
    this.frame++;
  }

  // A place at least w by h pixels for this owner. It is his until someone else is given it.
  place(owner, w, h) {
    const cw = Math.ceil(w / GRAIN) * GRAIN;
    const ch = Math.ceil(h / GRAIN) * GRAIN;
    const mine = (slot) => {
      slot.owner = owner;
      slot.used = this.frame;
      return slot;
    };
    for (const p of this.pages) {
      for (const s of p.slots) if (s.w === cw && s.h === ch && s.used < this.frame - IDLE) return mine(s);
    }
    for (const p of this.pages) {
      const s = this.cut(p, cw, ch);
      if (s) return mine(s);
    }
    // No room. A sheet nobody has used lately (the men were a different size before a zoom) starts afresh.
    let page = this.pages.find((p) => p.slots.every((s) => s.used < this.frame - IDLE) && p.w >= cw && p.h >= ch);
    if (page) this.wipe(page);
    else {
      if (this.pages.length >= MOST_PAGES) this.pages.length = 0; // far more than any battle needs: begin again
      const pw = Math.max(1024, cw * 4 > 2048 ? 2048 : 1024, cw);
      const ph = Math.max(1024, ch);
      const canvas = this.make(pw, ph);
      page = { canvas, g: canvas.getContext('2d'), w: pw, h: ph, slots: [], x: 0, y: 0, row: 0, index: this.pages.length };
      this.pages.push(page);
    }
    return mine(this.cut(page, cw, ch));
  }

  // Cut the next place from a sheet, row by row.
  cut(p, w, h) {
    if (p.x + w > p.w) {
      p.x = 0;
      p.y += p.row;
      p.row = 0;
    }
    if (p.x + w > p.w || p.y + h > p.h) return null;
    const s = { page: p, x: p.x, y: p.y, w, h, owner: null, used: 0 };
    p.x += w;
    p.row = Math.max(p.row, h);
    p.slots.push(s);
    return s;
  }

  wipe(p) {
    for (const s of p.slots) s.owner = null;
    p.slots.length = 0;
    p.x = p.y = p.row = 0;
    p.g.setTransform(1, 0, 0, 1, 0, 0);
    p.g.clearRect(0, 0, p.w, p.h);
  }

  // Ready a place for painting: wiped, with its corner at (0, 0) and nothing able to spill over its edge.
  // Call done() after.
  open(slot) {
    const { g } = slot.page;
    g.setTransform(1, 0, 0, 1, slot.x, slot.y);
    g.save();
    g.beginPath();
    g.rect(0, 0, slot.w, slot.h);
    g.clip();
    g.clearRect(0, 0, slot.w, slot.h);
    return g;
  }

  done(slot) {
    slot.page.g.restore();
  }

  // Which frames a man is repainted on goes by his sheet, so that in a crowd only some of the sheets
  // change from one frame to the next.
  due(slot, every) {
    return every <= 1 || (this.frame + slot.page.index) % every === 0;
  }
}
