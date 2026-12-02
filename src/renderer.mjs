const WORLD_WIDTH = 1200;
const ART = {
  ridge: new URL('../assets/iron-pass.jpg', import.meta.url),
  fen: new URL('../assets/fog-fen.jpg', import.meta.url),
  ash: new URL('../assets/cinder-pass.jpg', import.meta.url),
};
const TEAM = {
  player: { light: '#a6f2dc', mid: '#64c9b8', dark: '#1b564f' },
  enemy: { light: '#f6b092', mid: '#e87c65', dark: '#713934' },
  neutral: { light: '#e1d2aa', mid: '#b4a581', dark: '#554e42' },
};

const THEMES = {
  ridge: {
    sky: ['#172b35', '#4d6b6d', '#b9a587'],
    ridges: ['#81948b', '#53757a', '#395b60', '#294347'],
    ground: ['#324747', '#1b2929', '#11191b'],
    fleck: '#87a7a0',
    sun: '#eac18a',
    peak: 0.21,
  },
  fen: {
    sky: ['#152c34', '#476b63', '#a5ac82'],
    ridges: ['#809c81', '#5c806d', '#3f6657', '#264f48'],
    ground: ['#385d50', '#193c35', '#102a28'],
    fleck: '#98b38d',
    sun: '#dcda9c',
    peak: 0.09,
  },
  ash: {
    sky: ['#352837', '#875255', '#db9e79'],
    ridges: ['#a9766c', '#805761', '#564955', '#413941'],
    ground: ['#554748', '#322a30', '#231e27'],
    fleck: '#d39e83',
    sun: '#ffd39c',
    peak: 0.20,
  },
};

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function hash(index) {
  const value = Math.sin(index * 127.1 + 19.7) * 43758.5453123;
  return value - Math.floor(value);
}

function fillPath(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function line(ctx, points, color, width) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    ctx.lineTo(points[index][0], points[index][1]);
  }
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function ellipse(ctx, x, y, width, height, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function gradient(ctx, top, bottom, colors) {
  const result = ctx.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, index) => result.addColorStop(index / (colors.length - 1), color));
  return result;
}

function mountainLayer(ctx, width, height, baseline, amplitude, color, seed, theme) {
  const count = theme === 'fen' ? 17 : 28;
  const points = [[-2, height]];
  const ridge = [];
  for (let index = 0; index <= count; index += 1) {
    const x = index * (width + 4) / count - 2;
    const flank = Math.abs(index / count - 0.52) * 1.75;
    const centerGap = clamp(Math.abs(index / count - 0.56) * 3.8, 0.14, 1);
    const noise = hash(index + seed);
    const y = baseline - amplitude * centerGap * (flank * 0.24 + noise * 0.82);
    ridge.push([x, y]);
  }
  fillPath(ctx, [...points, ...ridge, [width + 2, height]], color);
  ctx.save();
  ctx.globalAlpha = 0.13;
  for (let index = 1; index < ridge.length - 1; index += 1) {
    const [x, y] = ridge[index];
    if (y > ridge[index - 1][1] || y > ridge[index + 1][1]) continue;
    fillPath(ctx, [[x, y], [x + width / count, ridge[index + 1][1]], [x + width / count * 2.8, baseline + 29]], '#15282d');
  }
  ctx.restore();
}

function paintSky(ctx, width, height, ground, theme, illustration) {
  if (illustration?.complete && illustration.naturalWidth) {
    const horizon = 0.75;
    const fit = Math.max(width / illustration.naturalWidth, ground / (illustration.naturalHeight * horizon));
    const drawWidth = illustration.naturalWidth * fit;
    const drawHeight = illustration.naturalHeight * fit;
    const offsetY = ground - drawHeight * horizon;
    ctx.drawImage(illustration, (width - drawWidth) / 2, offsetY, drawWidth, drawHeight);
    ctx.fillStyle = gradient(ctx, 0, ground, ['#07141c1f', '#0c212908', '#10252a30']);
    ctx.fillRect(0, 0, width, height);
    return true;
  }

  const palette = THEMES[theme];
  ctx.fillStyle = gradient(ctx, 0, ground, palette.sky);
  ctx.fillRect(0, 0, width, height);
  const sunX = width * (theme === 'ash' ? 0.69 : 0.60);
  const sunY = height * 0.31;
  const sunSize = Math.min(height * 0.13, width * 0.13);
  const glow = ctx.createRadialGradient(sunX, sunY, sunSize * 0.5, sunX, sunY, sunSize * 2.7);
  glow.addColorStop(0, palette.sun + '74');
  glow.addColorStop(1, palette.sun + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunSize * 3, sunY - sunSize * 3, sunSize * 6, sunSize * 6);
  ellipse(ctx, sunX, sunY, sunSize, sunSize, palette.sun + 'd0');
  for (let index = 0; index < 14; index += 1) {
    const x = hash(index + 92) * width;
    const y = (0.13 + hash(index + 81) * 0.4) * height;
    ellipse(ctx, x, y, width * (0.05 + hash(index + 511) / 8), 1 + hash(index + 47) * height / 86, '#fce4c91b');
  }

  for (let layer = 0; layer < 4; layer += 1) {
    const baseline = height * (0.57 + layer * 0.071);
    mountainLayer(ctx, width, height, baseline, height * (palette.peak + 0.035 * layer), palette.ridges[layer], 48 * layer + 4, theme);
    if (layer < 2) {
      const mist = ctx.createLinearGradient(0, baseline - height * 0.12, 0, baseline + 8);
      mist.addColorStop(0, '#e5dbbc00');
      mist.addColorStop(0.76, theme === 'ash' ? '#f4ab7a25' : '#c6d8bd37');
      mist.addColorStop(1, '#d6dbb800');
      ctx.fillStyle = mist;
      ctx.fillRect(0, baseline - height * 0.12, width, height * 0.12 + 8);
    }
  }

  if (theme === 'fen') {
    for (let index = 0; index < 48; index += 1) {
      const x = width * hash(index + 163);
      const y = ground * (0.87 + hash(index + 77) * 0.10);
      const tall = 9 + hash(index + 9) * height * 0.11;
      fillPath(ctx, [[x - 2, y], [x + 1, y - tall], [x + 3, y]], '#243e37');
      line(ctx, [[x, y - tall * 0.6], [x - tall * 0.20, y - tall * 0.68]], '#243e37', 1);
    }
  }
  return false;
}

function paintGround(ctx, width, height, ground, theme, hasIllustration) {
  const palette = THEMES[theme];
  ctx.fillStyle = gradient(ctx, ground - 4, height, hasIllustration
    ? [palette.ground[0] + 'cd', palette.ground[1] + 'da', palette.ground[2] + 'f3']
    : palette.ground);
  ctx.fillRect(0, ground, width, height - ground);
  for (let index = 0; index < 5; index += 1) {
    const y = ground + (height - ground) * (0.23 + index * 0.17);
    const edge = [[0, height]];
    for (let column = 0; column <= 32; column += 1) {
      edge.push([column * width / 32, y + (hash(column + index * 64) - 0.5) * height * 0.022]);
    }
    fillPath(ctx, [...edge, [width, height]], index % 2 === 0 ? '#09151a23' : '#d9e4c10b');
  }

  const boundary = [];
  for (let index = 0; index <= 120; index += 1) {
    const x = index * width / 120;
    boundary.push([x, ground + (hash(index + 84) - 0.5) * 3.2]);
  }
  line(ctx, boundary, palette.fleck + '7a', 1);
  for (let index = 0; index < 200; index += 1) {
    const x = hash(index + 11) * width;
    const relative = hash(index + 213);
    const y = ground + relative * (height - ground);
    const size = (1 + hash(index + 421) * 5) * (0.5 + relative);
    ctx.fillStyle = index % 2 ? '#0a111733' : palette.fleck + '2d';
    ctx.fillRect(x, y, size, 1 + relative);
    if (index % 7 === 0) {
      const grass = 2 + hash(index + 76) * (theme === 'fen' ? 9 : 5);
      line(ctx, [[x, ground], [x - 1, ground - grass], [x + 2, ground - 1]], palette.fleck + '56', 0.66);
    }
  }
}

function health(ctx, x, y, width, ratio, color) {
  ctx.fillStyle = '#0b1419d9';
  ctx.fillRect(x - 1, y - 1, width + 2, 5);
  ctx.fillStyle = '#4c5553';
  ctx.fillRect(x, y, width, 3);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width * clamp(ratio, 0, 1), 3);
}

function drawBase(ctx, x, ground, building, side, size, seconds) {
  const team = TEAM[side];
  const mirrored = side === 'enemy' ? -1 : 1;
  const life = building.hp / building.maxHp;
  ctx.save();
  ctx.translate(x, ground + 1);
  ctx.scale(size * mirrored, size);
  ellipse(ctx, 0, -1, 35, 6, '#101a1dc8');
  const stone = life > 0 ? '#29363b' : '#322f30';
  const lightStone = life > 0 ? '#465656' : '#4a3a38';

  fillPath(ctx, [[-32, 0], [-27, -14], [-23, -14], [-23, -39], [-16, -45], [-16, -65], [-8, -65], [-8, -58], [8, -58], [8, -65], [15, -65], [15, -43], [24, -38], [24, -13], [30, -13], [34, 0]], '#152025');
  fillPath(ctx, [[-27, -3], [-23, -12], [-19, -12], [-19, -37], [-13, -42], [-13, -62], [-9, -62], [-9, -55], [10, -55], [10, -62], [12, -62], [12, -41], [20, -36], [20, -11], [27, -3]], stone);
  fillPath(ctx, [[-20, -11], [-16, -36], [-12, -40], [-12, -58], [-9, -55], [-6, -55], [-6, -18], [-10, -11]], lightStone);
  fillPath(ctx, [[4, -55], [12, -55], [12, -40], [20, -36], [20, -11], [15, -7], [13, -33], [3, -40]], '#1f2c32');
  line(ctx, [[-19, -33], [19, -33]], '#71827965', 1);
  line(ctx, [[-18, -26], [-10, -26], [-10, -32]], '#7985804d', 1);
  line(ctx, [[9, -18], [18, -18], [18, -26]], '#7985804d', 1);
  line(ctx, [[-25, -9], [24, -9]], '#88969161', 1.3);
  fillPath(ctx, [[-8, -3], [-8, -20], [0, -27], [8, -20], [8, -3]], '#101c22');
  fillPath(ctx, [[-4, -3], [-4, -18], [0, -22], [4, -18], [4, -3]], team.dark);
  fillPath(ctx, [[0, -51], [7, -43], [0, -34], [-7, -43]], '#142229');
  fillPath(ctx, [[0, -48], [4, -43], [0, -37], [-4, -43]], life > 0 ? team.mid : team.dark);
  line(ctx, [[-8, -59], [-8, -90]], '#a0a8a1', 1.5);
  if (life > 0) {
    const wave = Math.sin(seconds * 3.2 + (side === 'enemy' ? 1.1 : 0)) * 2;
    fillPath(ctx, [[-7, -89], [17, -88 + wave], [13, -82 + wave], [18, -76 + wave], [-7, -78]], team.mid);
    line(ctx, [[-5, -86], [6, -85], [9, -82], [4, -81]], '#172b30', 1.2);
  }
  ctx.restore();
  health(ctx, x - 23 * size, ground - 101 * size, 46 * size, life, team.light);
}

function drawOutpost(ctx, x, ground, post, index, rally, size, seconds) {
  const team = TEAM[post.team ?? 'neutral'];
  const active = Math.abs(post.progress);
  const progressTeam = post.progress >= 0 ? TEAM.player : TEAM.enemy;
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(size, size);
  ellipse(ctx, 0, 0, 18, 4, '#111e21ad');
  if (rally) {
    ctx.beginPath();
    ctx.ellipse(0, -1, 21 + 1.2 * Math.sin(seconds * 4), 6, 0, 0, Math.PI * 2);
    ctx.strokeStyle = TEAM.player.light;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  fillPath(ctx, [[-12, -1], [-10, -7], [-6, -8], [-5, -13], [5, -13], [6, -8], [10, -7], [12, -1]], '#142024');
  fillPath(ctx, [[-9, -3], [-7, -7], [-5, -8], [5, -8], [8, -4], [8, -3]], '#67746e');
  line(ctx, [[0, -10], [0, -51]], '#d8d0b4', 2);
  ellipse(ctx, 0, -52, 2.3, 2.3, team.light);
  const wave = Math.sin(seconds * 3.7 + x / 14) * 2;
  fillPath(ctx, [[1, -50], [16, -48 + wave], [14, -42 + wave], [16, -36 + wave], [1, -38]], team.mid);
  line(ctx, [[4, -47], [9, -45], [5, -42]], team.dark, 1.3);
  if (active > 0.005 && active < 0.995) {
    health(ctx, -12, -60, 24, active, progressTeam.light);
  }
  if (rally) {
    fillPath(ctx, [[-5, -69], [5, -69], [0, -63]], TEAM.player.light);
  }
  const labelY = 8.5 / size + 5;
  ellipse(ctx, 0, labelY, 5.5 / size, 5.5 / size, '#101b20d9');
  ctx.fillStyle = team.light;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${8.4 / size}px system-ui, sans-serif`;
  ctx.fillText(String(index + 1), 0, labelY);
  ctx.restore();
}

function drawEquipment(ctx, unit, team, hands, strike, lifted) {
  const [x, y] = hands;
  if (unit.type === 'guard') {
    fillPath(ctx, [[x - 6, y - 8], [x + 6, y - 8], [x + 5, y + 1], [x, y + 5], [x - 5, y + 2]], '#15282d');
    fillPath(ctx, [[x - 4, y - 6], [x + 4, y - 6], [x + 3.5, y + 1], [x, y + 3], [x - 3, y + 1]], team.mid);
    line(ctx, [[x, y - 5], [x, y + 1]], team.dark, 1.4);
    return;
  }

  if (unit.type === 'slinger') {
    const wrap = 0.6 + lifted * 3.7 + strike * 1.6;
    const stoneX = x + 9 * Math.cos(wrap);
    const stoneY = y + 9 * Math.sin(wrap);
    line(ctx, [[x, y], [stoneX - 1, stoneY], [stoneX, stoneY + 1], [x - 1, y]], '#ead3a5', 0.85);
    ellipse(ctx, stoneX, stoneY, 1.6, 1.4, team.light);
    return;
  }

  if (unit.type === 'breaker') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.63 - lifted * 1.12 + strike * 1.62);
    line(ctx, [[-3, 5], [6, -10]], '#e0bb91', 2.4);
    fillPath(ctx, [[0, -12], [8, -13], [12, -9], [9, -5], [2, -6]], '#1b282c');
    fillPath(ctx, [[1, -11], [8, -12], [11, -9], [9, -7], [3, -8]], team.mid);
    ctx.restore();
    return;
  }

  line(ctx, [[x - 2, y + 2], [x + 3 + strike * 4, y - 5 + strike * 6]], '#1b282c', 3);
  line(ctx, [[x + 1, y], [x + 3 + strike * 4, y - 5 + strike * 6]], '#f0d4a5', 1.4);
}

function drawUnit(ctx, x, ground, unit, size, seconds, reduce) {
  const team = TEAM[unit.team];
  const seed = Number(unit.id) || x;
  const phase = seconds * (unit.type === 'runner' ? 13 : 10) + seed * 1.4;
  const walk = unit.moving && !reduce ? Math.sin(phase) : 0;
  const attack = clamp(unit.attack / 0.25, 0, 1);
  const strike = reduce ? attack * 0.38 : Math.sin(attack * Math.PI) * 0.9;
  const lift = attack > 0 ? Math.pow(attack, 2.2) : 0;
  const bob = unit.moving ? -Math.abs(walk) * 1.3 : Math.sin(seconds * 4 + seed) * 0.45;
  const stagger = (unit.lane ?? 1) * 2.8 + hash(seed) * 1.6;
  const heavy = unit.type === 'breaker';
  const bodyScale = heavy ? 1.16 : unit.type === 'runner' ? 0.96 : 1;
  const rank = size * bodyScale;
  const y = ground + stagger;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rank * unit.facing, rank);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ellipse(ctx, 0, -0.25, heavy ? 10 : 7, 2.6, '#111a1dc7');

  const hip = [strike * 2, -13 + bob];
  const shoulder = [(unit.moving ? 1.8 : 0.4) + strike * 3, -26 + bob];
  const backLeg = [hip, [-4 - walk * 3.2, -6], [-5 - walk * 5.6, -1 - Math.max(0, -walk) * 3]];
  const frontLeg = [hip, [4 + walk * 3.3, -6], [5 + walk * 5.7, -1 - Math.max(0, walk) * 3]];
  const backArm = [shoulder, [-4 - walk * 2, -19 + bob], [-3 - walk * 4, -15 + bob]];
  line(ctx, backLeg, '#142528', 3.9);
  line(ctx, backLeg, team.dark, 2.1);
  line(ctx, backArm, '#142528', 3.5);
  line(ctx, backArm, team.dark, 1.8);

  if (unit.type === 'runner') {
    fillPath(ctx, [[0, -25 + bob], [-10 - walk * 2, -24 + bob], [-8, -20 + bob], [1, -23 + bob]], team.mid);
  }
  line(ctx, frontLeg, '#142528', 3.9);
  line(ctx, frontLeg, team.light, 1.9);
  line(ctx, [hip, shoulder], '#142528', heavy ? 6 : 4.6);
  line(ctx, [hip, shoulder], unit.hit > 0 ? '#f8e6c6' : team.mid, heavy ? 3.5 : 2.5);
  line(ctx, [[hip[0] - 2.6, hip[1] - 0.9], [hip[0] + 2.8, hip[1] - 0.5]], '#d9bc88', 1);
  const hands = [5 + walk * 1.8 + strike * 9, -17 + bob - lift * 8];
  const frontArm = [shoulder, [4 + strike * 4, -20 + bob], hands];
  line(ctx, frontArm, '#142528', 3.6);
  line(ctx, frontArm, team.light, 1.9);
  const headX = shoulder[0] + 1.0;
  const headY = -31 + bob;
  ellipse(ctx, headX, headY, heavy ? 4.6 : 4.3, 4.7, '#142528');
  ellipse(ctx, headX, headY, heavy ? 3.3 : 3.1, 3.4, team.light);
  if (unit.type === 'guard' || heavy) {
    fillPath(ctx, [[headX - 4, headY + 0.2], [headX - 4, headY - 3], [headX, headY - 5], [headX + 4, headY - 2.4], [headX + 3, headY]], team.mid);
    if (heavy) line(ctx, [[headX - 3, headY - 2], [headX - 5, headY - 6]], team.light, 1.3);
  }
  if (unit.type === 'slinger') line(ctx, [[headX - 3, headY], [headX - 1, headY - 4.7], [headX + 3, headY - 2]], team.dark, 1.4);
  drawEquipment(ctx, unit, team, hands, strike, lift);
  ctx.restore();

  if (unit.hp < unit.maxHp) health(ctx, x - 7 * rank, y - 43 * rank, 14 * rank, unit.hp / unit.maxHp, team.light);
}

function drawProjectiles(ctx, layout, projectiles) {
  for (const projectile of projectiles) {
    const progress = clamp(projectile.progress, 0, 1);
    const x = projectile.x * layout.xScale;
    const y = layout.ground - (25 + Math.sin(progress * Math.PI) * 32) * layout.size;
    const direction = projectile.team === 'player' ? 1 : -1;
    line(ctx, [[x - direction * layout.size * 7, y + 1], [x, y]], TEAM[projectile.team].light + 'a0', layout.size);
    ellipse(ctx, x, y, 1.4 * layout.size, 1.4 * layout.size, '#fff0c9');
  }
}

export class Battlefield {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.landscape = document.createElement('canvas');
    this.landscapeCtx = this.landscape.getContext('2d', { alpha: false });
    this.layout = null;
    this.cacheKey = '';
    this.reducedMotion = false;
    this.illustrations = Object.fromEntries(Object.entries(ART).map(([theme, url]) => {
      const illustration = new Image();
      illustration.onload = () => { this.cacheKey = ''; };
      illustration.src = url.href;
      return [theme, illustration];
    }));
  }

  setReducedMotion(reduced) {
    this.reducedMotion = reduced;
  }

  hitOutpost(clientX, clientY, state) {
    if (!this.layout || !state) return null;
    const { xScale, ground, size } = this.layout;
    const bounds = this.canvas.getBoundingClientRect();
    const x = clientX - bounds.left;
    const y = clientY - bounds.top;
    if (y < ground - 62 * size - 8 || y > ground + 14) return null;
    const index = state.outposts.findIndex((post) => Math.abs(post.x * xScale - x) <= Math.max(17, 21 * size));
    return index < 0 ? null : index;
  }

  render(state, seconds = state?.time ?? 0) {
    if (!state || !this.ctx || !this.landscapeCtx) return;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width < 1 || height < 1) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    const ground = Math.round(height * 0.81);
    const size = clamp(Math.min(width / 785, height / 405), 0.57, 1.36);
    const xScale = width / WORLD_WIDTH;
    const theme = THEMES[state.map.theme] ? state.map.theme : 'ridge';
    this.layout = { ground, size, xScale };

    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    const key = `${pixelWidth}x${pixelHeight}:${theme}`;
    if (this.cacheKey !== key) {
      this.landscape.width = pixelWidth;
      this.landscape.height = pixelHeight;
      this.landscapeCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const hasIllustration = paintSky(this.landscapeCtx, width, height, ground, theme, this.illustrations[theme]);
      paintGround(this.landscapeCtx, width, height, ground, theme, hasIllustration);
      this.cacheKey = key;
    }

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.landscape, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const motionTime = this.reducedMotion ? 0 : seconds;
    for (const side of ['player', 'enemy']) {
      const base = state.bases[side];
      drawBase(ctx, base.x * xScale, ground, base, side, size * 1.05, motionTime);
    }
    state.outposts.forEach((post, index) => {
      drawOutpost(ctx, post.x * xScale, ground, post, index, state.rally === index, size, motionTime);
    });
    for (const unit of state.units) {
      drawUnit(ctx, unit.x * xScale, ground, unit, size, motionTime, this.reducedMotion);
    }
    drawProjectiles(ctx, this.layout, state.projectiles);
  }
}
