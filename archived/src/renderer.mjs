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
  const depth = height - ground;
  // Preserve the painted rock and grasses beneath the actors. The lighter strip is the road.
  ctx.fillStyle = gradient(ctx, ground - 5, height, hasIllustration
    ? ['#16262000', '#2e332033', '#112024aa'] : palette.ground);
  ctx.fillRect(0, ground - 5, width, depth + 5);
  const road = [];
  for (let i = 0; i <= 50; i++) {
    road.push([width * i / 50, ground - 3 + 2 * Math.sin(i * .55) + hash(193 + i) * 3]);
  }
  for (let i = 50; i >= 0; i--) {
    road.push([width * i / 50, ground + depth * .32 + Math.sin(i * .4) * 3 + hash(i + 21) * 4]);
  }
  fillPath(ctx, road, theme === 'ash' ? '#8462568a' : '#79745c82');
  for (let i = 0; i < 250; i++) {
    const x = hash(i + 120) * width;
    const distance = hash(i + 319);
    const y = ground + distance * depth;
    const scale = (.6 + distance * 1.8) * clamp(width / 1000, .58, 1.3);
    const length = (2 + 5 * hash(i + 19)) * scale;
    line(ctx, [[x, y], [x + length, y - scale * .2]], i % 3 ? '#18251f40' : '#dec5a747', scale * .85);
    if (distance < .39 || i % 5) continue;
    if (theme !== 'ash' && i % 3) {
      const blades = theme === 'fen' ? 8 : 4;
      for (let j = 0; j < blades; j++) {
        const grass = (3 + 5 * hash(i + j)) * scale;
        const lean = (j - blades / 2) * scale;
        fillPath(ctx, [[x, y], [x + lean * 1.4, y - grass], [x + lean * .5 + scale * .6, y]], i % 2 ? '#38463c' : '#283a35');
      }
    } else {
      fillPath(ctx, [[x-length*.6,y],[x-length*.3,y-1.1*scale],[x+length*.2,y-1.8*scale],[x+length*.65,y]], '#b2a28581');
      line(ctx, [[x-length*.55,y],[x+length*.85,y+.3*scale]], '#262a2b88', scale);
    }
  }
}

function drawAir(ctx, layout, seconds, theme) {
  const {width, height, ground, size} = layout;
  const specks = theme === 'ash' ? 16 : 8;
  for (let i = 0; i < specks; i++) {
    const travel = seconds * (.019 + hash(i + 56) * .016) + hash(i + 73);
    const phase = travel % 1;
    const x = (width + 24) * phase - 12;
    const y = ground - height * (.04 + hash(i + 431) * .23) + Math.sin(travel * 13 + i) * 7;
    ctx.globalAlpha = Math.min(1, phase * 10, (1-phase)*10) * (.25 + hash(i + 34)*.25);
    ellipse(ctx, x, y, .9 * size, .6 * size, theme === 'ash' ? '#ffc78a' : '#ede4b3');
  }
  ctx.globalAlpha = 1;
}

function health(ctx, x, y, width, ratio, color) {
  ctx.fillStyle = '#0b1419d9';
  ctx.fillRect(x - 1, y - 1, width + 2, 5);
  ctx.fillStyle = '#4c5553';
  ctx.fillRect(x, y, width, 3);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width * clamp(ratio, 0, 1), 3);
}

function drawBaseFallback(ctx, x, ground, building, side, size, seconds) {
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

function pennant(ctx, x, y, length, team, time) {
  const ripple = Math.sin(time * 3.3 + x * .1) * length * .05;
  const fly = x + length;
  const depth = Math.abs(length) * .48;
  fillPath(ctx, [[x,y],[x+length*.39,y-depth*.13],[fly,y+ripple],[fly-length*.22,y+depth*.46+ripple],[fly,y+depth+ripple],[x+length*.4,y+depth*.85],[x,y+depth]], team.mid);
  line(ctx, [[x,y+.4],[x+length*.39,y-depth*.13+.4],[fly,y+ripple+.4]], team.light, 1);
  fillPath(ctx, [[x+length*.15,y+depth*.25],[x+length*.34,y+depth*.45],[x+length*.15,y+depth*.68]], team.dark);
}

function drawBase(ctx, x, ground, building, side, size, seconds, image, maxWidth) {
  if (!image?.naturalWidth) {
    drawBaseFallback(ctx, x, ground, building, side, size, seconds);
    return;
  }
  const team = TEAM[side];
  const dir = side === 'player' ? 1 : -1;
  const scale = Math.min(size * 120 / image.naturalHeight, maxWidth / image.naturalWidth);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  const life = clamp(building.hp / building.maxHp, 0, 1);
  ctx.save();
  ctx.translate(x, ground + 1);
  ellipse(ctx, 0, 0, w*.51, 5*size, '#11201d99');
  const pole = dir * w * .06;
  const top = -h - 12 * size;
  line(ctx, [[pole, -h*.35],[pole, top]], '#3b3930', 2.6*size);
  line(ctx, [[pole-.45*size,-h*.7],[pole-.45*size,top]], '#e2cfa2', size);
  pennant(ctx, pole, top, dir * 24 * size, team, seconds);
  ctx.drawImage(image, -w / 2, -h, w, h);
  if (life < .55) {
    for (let i = 0; i < 5; i++) {
      const phase = (seconds * .42 + i / 5) % 1;
      const sx = w * .12 + Math.sin(i + phase * 3) * size * 3 + phase * size * 11;
      const sy = -h * .59 - phase * size * 20;
      ctx.globalAlpha = .44 * (1-phase);
      ellipse(ctx,sx,sy,(2 + phase*5)*size,(2+phase*4)*size,'#362f32');
    }
    ctx.globalAlpha = 1;
  }
  health(ctx, -Math.min(22*size,w*.32), top - 7*size, Math.min(44*size,w*.64), life, team.light);
  ctx.restore();
}

function drawWorkers(ctx, baseX, ground, size, count, seconds) {
  // Workers carry ore in the rear of the home keep, away from the combat line.
  const seam = Math.max(7*size, baseX - 53*size);
  const entrance = baseX - 11*size;
  if (!count) return;
  ctx.save();
  ctx.translate(seam, ground + size);
  ctx.scale(size, size);
  fillPath(ctx,[[-6,0],[-5,-4],[-2,-6],[0,-5],[4,-8],[8,-4],[10,0]],'#373d38');
  fillPath(ctx,[[0,-3],[4,-7],[7,-4],[4,-2]],'#d7aa5f');
  fillPath(ctx,[[-5,-1],[-3,-4],[-1,-4],[0,-2]],'#ead191');
  ctx.restore();
  for (let i = 0; i < count; i++) {
    const cycle = (seconds / 8.5 + i / Math.max(2,count)) % 1;
    const carrying = cycle >= .34 && cycle < .69;
    const progress = carrying ? (cycle-.34)/.35 : cycle>=.69 ? (1-cycle)/.31 : 0;
    const walking = cycle >= .34;
    const stride = walking ? Math.sin(seconds*8+i) : 0;
    const x = seam + 3*size + (entrance-seam)*progress;
    ctx.save();
    ctx.translate(x,ground + (8 + 2*i) * size);
    ctx.scale((carrying ? 1 : -1)*size*.62,size*.62);
    ellipse(ctx,0,0,7,1.7,'#19241c99');
    line(ctx,[[0,-10],[-2-stride*2,-5],[-3-stride*3,0]],'#302b27',2.6);
    line(ctx,[[0,-10],[2+stride*2,-5],[3+stride*3,0]],'#665c46',2.6);
    line(ctx,[[0,-10],[2,-18]],'#393e36',5);
    ellipse(ctx,2,-21,3.6,4,'#243239');
    fillPath(ctx,[[-2,-20],[-2,-23],[2,-25],[6,-23],[7,-21]],'#d4b785');
    line(ctx,[[1,-17],[5,-13],[8,-15]],'#af9475',2);
    if (carrying) {
      fillPath(ctx,[[4,-15],[5,-20],[10,-21],[12,-17],[11,-13]],'#cfa76a');
    } else if (!walking) {
      const lift = (1 + Math.sin(seconds*5+i))/2;
      line(ctx,[[6,-13],[9+2*lift,-10-13*lift]],'#ac9063',1.65);
      line(ctx,[[7,-11-13*lift],[11,-12-11*lift],[13,-10-11*lift]],'#a9b7ab',1.75);
    }
    ctx.restore();
  }
}

function drawOutpost(ctx, x, ground, post, index, rally, size, seconds, image) {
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
  line(ctx, [[-2,-4],[-2,-65]], '#312c24', 2.7);
  line(ctx, [[-2.4,-12],[-2.4,-65]], '#d6c29e', 1);
  pennant(ctx,-2,-64,22,team,seconds);
  if (image?.naturalWidth) {
    const w = 43 * image.naturalWidth / image.naturalHeight;
    ctx.drawImage(image, -w/2, -43, w, 43);
  } else {
    fillPath(ctx,[[-13,0],[-11,-30],[-15,-31],[0,-42],[16,-31],[12,-30],[14,0]],'#52463b');
    line(ctx,[[-10,-3],[9,-23],[-10,-23],[10,-4]],'#beaa83',2);
    line(ctx,[[-13,-30],[14,-30]],'#c6a26e',2.6);
  }
  fillPath(ctx,[[-6,-28],[0,-28],[0,-18],[-3,-15],[-6,-18]],team.mid);
  if (active > 0.005 && active < 0.995) {
    health(ctx, -13, -73, 26, active, progressTeam.light);
  }
  if (rally) {
    fillPath(ctx, [[-5, -82], [5, -82], [0, -76]], TEAM.player.light);
  }
  const labelY = 8.5 / size + 5;
  ellipse(ctx, 0, labelY, 7.5 / size, 7.5 / size, '#101b20ed');
  ctx.fillStyle = team.light;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${10 / size}px system-ui, sans-serif`;
  ctx.fillText(String(index + 1), 0, labelY);
  ctx.restore();
}

function drawEquipment(ctx, unit, team, hands, strike, lifted) {
  const [x, y] = hands;
  if (unit.type === 'guard') {
    fillPath(ctx, [[x-6,y-9],[x,y-11],[x+6,y-8],[x+5,y+2],[x,y+8],[x-5,y+3]], '#273231');
    fillPath(ctx, [[x-5,y-8],[x,y-9],[x+5,y-7],[x+4,y+2],[x,y+6],[x-4,y+2]], '#c9a575');
    fillPath(ctx, [[x-4,y-7],[x,y-8],[x+4,y-6],[x+3,y+1],[x,y+4],[x-3,y+1]], team.dark);
    fillPath(ctx, [[x-2,y-3],[x,y-6],[x+2,y-3],[x,y+1]], team.light);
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

  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(strike*.85-lifted*.35);
  fillPath(ctx, [[0,0],[1,-4],[6,-12],[5,-4],[2,0]], '#d1d9c7');
  line(ctx, [[-2,-2],[3.5,0]], '#c9a877',1.45);
  ctx.restore();
}

function drawUnit(ctx, x, ground, unit, size, seconds, reduce, horn) {
  const team = TEAM[unit.team];
  const seed = Number(unit.id) || x;
  const phase = seconds * (unit.type === 'runner' ? 13 : 10) + seed * 1.4;
  const walk = unit.moving && !reduce ? Math.sin(phase) : 0;
  const heavy = unit.type === 'breaker';
  const attack = clamp(unit.attack / (heavy ? .52 : .39), 0, 1);
  const strike = reduce ? attack * .36 : Math.sin(attack * Math.PI) ** 1.4;
  const lift = attack * attack;
  const bob = unit.moving ? -Math.abs(walk) * 1.3 : Math.sin(seconds * 4 + seed) * 0.45;
  const stagger = ((unit.lane ?? 1) * 5 + hash(seed) * 2) * size;
  const bodyScale = heavy ? 1.16 : unit.type === 'runner' ? 0.96 : 1;
  const rank = size * bodyScale;
  const y = ground + stagger;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rank * unit.facing, rank);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ellipse(ctx, 0, -0.25, heavy ? 10 : 7, 2.6, '#111a1dc7');
  if (horn) {
    ctx.beginPath();
    ctx.ellipse(0,0,heavy ? 11 : 8.5,2.3,0,0,Math.PI*2);
    ctx.strokeStyle='#efc476b5';
    ctx.lineWidth=.95;
    ctx.stroke();
  }
  if (unit.moving && !reduce) {
    const step = (phase % Math.PI) / Math.PI;
    ellipse(ctx,-6-step*5,-1-step*1.8,1.1+step*1.8,.7+step*.7,'#d4ba8d4d');
  }

  const recoil = reduce ? 0 : clamp((unit.hit ?? 0) / .18,0,1)*2.6;
  const hip = [strike * 2, -13 + bob];
  const shoulder = [(unit.moving ? 1.8 : .4) + strike * 4 - recoil, -26 + bob];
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
  line(ctx, frontLeg, '#a89376', 1.8);
  const [toeX,toeY] = frontLeg[2];
  line(ctx, [[toeX-.2,toeY-.5],[toeX+2.3,toeY]], '#272824',2.4);
  line(ctx, [hip, shoulder], '#142528', heavy ? 6 : 4.6);
  line(ctx, [hip, shoulder], unit.hit > 0 ? '#f8e6c6' : team.mid, heavy ? 3.5 : 2.5);
  const [sx,sy] = shoulder;
  const [hx,hy] = hip;
  fillPath(ctx,[[sx-2.5,sy-1],[sx+2.5,sy],[hx+2,hy+1],[hx+4,hy+4],[hx-3.5,hy+3],[hx-2,hy-1]],team.dark);
  fillPath(ctx,[[sx-2.6,sy-1],[sx+3,sy],[hx+2,hy-2],[hx-2,hy-2]],unit.hit>0?'#e8d4b3':team.mid);
  line(ctx,[[sx+2.5,sy+1],[hx-2,hy-3]],'#78634c',1.3);
  if (heavy) {
    fillPath(ctx, [[sx-6,sy+1],[sx-5,sy-3],[sx-1,sy-4],[sx+1,sy-1],[sx-1,sy+3]],'#bca282');
    line(ctx,[[sx-5,sy-2],[sx-2,sy-3]],'#f0d4a6',1.1);
  }
  if (unit.type==='guard') {
    line(ctx,[[-4,-15+bob],[-2,-31+bob],[2,-37+bob]],'#c5b699',1.5);
  }
  line(ctx, [[hip[0] - 2.6, hip[1] - 0.9], [hip[0] + 2.8, hip[1] - 0.5]], '#d9bc88', 1);
  const hands = [5 + walk * 1.8 + strike * 9, -17 + bob - lift * 8];
  const frontArm = [shoulder, [4 + strike * 4, -20 + bob], hands];
  line(ctx, frontArm, '#142528', 3.6);
  line(ctx, frontArm, team.light, 1.9);
  const headX = shoulder[0] + 1.0;
  const headY = -31 + bob;
  ellipse(ctx, headX, headY, heavy ? 5.2 : 4.7, 5.0, '#20292a');
  line(ctx, [[headX+1,headY+.3],[headX+3.5,headY-.15]], '#ead9ad',1.15);
  if (unit.type === 'guard' || heavy) {
    fillPath(ctx, [[headX - 4, headY + 0.2], [headX - 4, headY - 3], [headX, headY - 5], [headX + 4, headY - 2.4], [headX + 3, headY]], team.mid);
    if (heavy) line(ctx, [[headX - 3, headY - 2], [headX - 5, headY - 6]], team.light, 1.3);
  }
  if (unit.type === 'slinger') line(ctx, [[headX - 3, headY], [headX - 1, headY - 4.7], [headX + 3, headY - 2]], team.dark, 1.4);
  if (unit.type === 'runner') {
    line(ctx, [[headX-4,headY-1],[headX+3.5,headY-2]],team.mid,1.9);
  }
  if (unit.type === 'slinger') {
    fillPath(ctx,[[headX-5,headY+2],[headX-5,headY-2],[headX-1,headY-6],[headX+5,headY-2],[headX-1,headY-2],[headX-2,headY+4]],team.mid);
  }
  drawEquipment(ctx, unit, team, hands, strike, lift);
  if (unit.hit>0 && !reduce) {
    const age = 1 - clamp(unit.hit/.18,0,1);
    ctx.globalAlpha = 1-age;
    for (let i=0;i<3;i++) {
      const angle = -.27 - i*.85;
      const reach = 4 + age*7;
      line(ctx,[[5+Math.cos(angle)*reach,-24+Math.sin(angle)*reach],[5+Math.cos(angle)*(reach+3),-24+Math.sin(angle)*(reach+3)]],'#ffe1a1',1.05);
    }
  }
  ctx.restore();

  if (unit.hp < unit.maxHp) health(ctx, x - 7 * rank, y - 43 * rank, 14 * rank, unit.hp / unit.maxHp, team.light);
}

function drawProjectiles(ctx, layout, projectiles) {
  for (const projectile of projectiles) {
    const progress = clamp(projectile.progress, 0, 1);
    const x = projectile.x * layout.xScale;
    const y = layout.ground - (24 + Math.sin(progress * Math.PI) * 32) * layout.size;
    const distance = (projectile.targetX ?? x) - (projectile.startX ?? x);
    const prior = Math.max(0,progress-.07);
    const tailX = x - distance * layout.xScale * (progress-prior);
    const tailY = layout.ground - (24 + Math.sin(prior * Math.PI) * 32) * layout.size;
    line(ctx, [[tailX, tailY], [x, y]], TEAM[projectile.team].light + 'aa', 1.3*layout.size);
    ellipse(ctx, x, y, 2.2 * layout.size, 1.85 * layout.size, '#453b33');
    ellipse(ctx, x-.4*layout.size, y-.5*layout.size, 1.1*layout.size, .8*layout.size, '#f4d99a');
  }
}

function drawHoldMarker(ctx,x,y,size) {
  ctx.save();
  ctx.translate(x,y+size*10);
  ctx.scale(size,size);
  ctx.beginPath();
  ctx.ellipse(0,0,15,4,0,0,Math.PI*2);
  ctx.strokeStyle='#b9f1dccc';
  ctx.lineWidth=1.3;
  ctx.stroke();
  line(ctx,[[0,.3],[0,-19]],'#173a34',2.8);
  line(ctx,[[0,0],[0,-18]],'#a7e0c5',1.2);
  fillPath(ctx,[[0,-22],[3.7,-18],[0,-14],[-3.7,-18]],'#b9e8d1');
  ctx.restore();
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
    this.structures = {};
    for (const [key,file] of Object.entries({player:'jade',enemy:'ember',outpost:'outpost'})) {
      const image = new Image();
      image.src = new URL(`../assets/structures-${file}.webp`,import.meta.url).href;
      this.structures[key] = image;
    }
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

  worldX(clientX) {
    const bounds = this.canvas.getBoundingClientRect();
    if (bounds.width <= 0) return 0;
    return clamp((clientX - bounds.left) * WORLD_WIDTH / bounds.width, 0, WORLD_WIDTH);
  }

  hitOutpost(clientX, clientY, state) {
    if (!this.layout || !state) return null;
    const { xScale, ground, size } = this.layout;
    const bounds = this.canvas.getBoundingClientRect();
    const x = this.worldX(clientX) * xScale;
    const y = (clientY - bounds.top) * this.layout.height / bounds.height;
    if (clientX < bounds.left || clientX > bounds.right || y < ground - 77 * size - 8 || y > ground + 20) return null;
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
    const size = clamp(Math.min(width / 715, height / 326), 0.70, 1.52);
    const xScale = width / WORLD_WIDTH;
    const theme = THEMES[state.map.theme] ? state.map.theme : 'ridge';
    this.layout = { width, height, ground, size, xScale };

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
    if (!this.reducedMotion) drawAir(ctx, this.layout, motionTime, theme);
    for (const side of ['player', 'enemy']) {
      const base = state.bases[side];
      const x = base.x * xScale;
      const maxWidth = Math.min(x,width-x)*1.9;
      drawBase(ctx, x, ground, base, side, size, motionTime, this.structures[side], maxWidth);
    }
    state.outposts.forEach((post, index) => {
      drawOutpost(ctx, post.x * xScale, ground, post, index, state.rally === index, size, motionTime, this.structures.outpost);
    });
    if (Number.isFinite(state.holdX) && state.order === 'hold') {
      drawHoldMarker(ctx,state.holdX*xScale,ground,size);
    }
    drawWorkers(ctx,state.bases.player.x*xScale,ground,size,state.workers?.count ?? 0,motionTime);
    for (let lane=0;lane<3;lane++) {
      for (const unit of state.units) {
        if ((unit.lane ?? 1) !== lane) continue;
        const inspired = unit.team === 'player' && state.horn?.remaining > 0;
        drawUnit(ctx, unit.x * xScale, ground, unit, size, motionTime, this.reducedMotion, inspired);
      }
    }
    drawProjectiles(ctx, this.layout, state.projectiles);
  }
}
