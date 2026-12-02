import { DIFFICULTIES, Game, MAPS, ORDERS, TUTORIAL_STEPS, UNIT_TYPES } from "./engine.mjs";
import { Battlefield } from "./renderer.mjs";

const byId = (id) => document.getElementById(id);
const field = byId("field");
const canvas = byId("battlefield");
const battlefield = new Battlefield(canvas);
const cover = byId("cover");
const mapSelect = byId("map-select");
const difficultySelect = byId("difficulty-select");
const mapDescription = byId("map-description");
const tutorialButton = byId("tutorial-button");
const skirmishButton = byId("skirmish-button");
const pauseButton = byId("pause-button");
const muteButton = byId("mute-button");
const help = byId("help-dialog");
const matchDialog = byId("match-dialog");
const matchTitle = byId("match-title");
const matchDescription = byId("match-description");
const resumeButton = byId("resume-button");
const restartButton = byId("restart-button");
const lobbyButton = byId("lobby-button");
const lesson = byId("tutorial-tip");
const lessonStep = byId("lesson-step");
const lessonTitle = byId("lesson-title");
const lessonDescription = byId("lesson-description");
const lessonSkip = byId("lesson-skip");
const clock = byId("battle-time");
const supply = byId("supply-value");
const income = byId("supply-income");
const army = byId("army-count");
const mapName = byId("battle-map");
const toast = byId("toast");

const ORDER_DESCRIPTIONS = {
  advance: "Push forward and contest the outposts.",
  hold: "Stand your ground and fight within range.",
  retreat: "Fall back to the home keep and regroup.",
};
const PORTRAIT_COLORS = {
  runner: "#96e0d2",
  guard: "#acd1cd",
  slinger: "#dec393",
  breaker: "#e5b08d",
};
const SFX = {
  order: [[220, .09, "triangle"]],
  recruit: [[392, .11, "sine"], [523, .13, "triangle", .045]],
  capture: [[330, .14, "triangle"], [440, .14, "triangle", .08], [660, .23, "sine", .16]],
  enemyCapture: [[280, .16, "triangle"], [208, .18, "triangle", .10]],
  won: [[330, .18, "triangle"], [440, .18, "triangle", .12], [550, .35, "triangle", .24]],
  lost: [[330, .16, "triangle"], [247, .22, "triangle", .12], [165, .32, "sine", .26]],
  attack: [[95, .06, "triangle"]],
};

let game;
let active = false;
let paused = false;
let currentMatch;
let displayedLesson = -1;
let toastTimer;
let queueElements = [];
let rallyElements = [];
let audioContext;
let lastAttackSound = 0;
let muted = false;

try {
  muted = localStorage.getItem("ridgefront-muted") === "true";
} catch {
  // The audio preference can still be changed for this session.
}

const health = {
  player: { bar: byId("player-health"), label: byId("player-health-label") },
  enemy: { bar: byId("enemy-health"), label: byId("enemy-health-label") },
};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const syncMotion = () => battlefield.setReducedMotion?.(reducedMotion.matches);
syncMotion();
reducedMotion.addEventListener("change", syncMotion);

function addOptions(select, options) {
  for (const item of options) {
    const option = new Option(item.name, item.id);
    option.title = item.description;
    select.add(option);
  }
}

function make(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

function write(element, value) {
  const text = String(value);
  if (element.textContent !== text) element.textContent = text;
}

function drawPortrait(canvas, type) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(2, 2);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const color = PORTRAIT_COLORS[type];
  const heavy = type === "breaker";
  const line = (points, width = 2.4, stroke = color) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  line([[15, 40], [18, 29], [22, 24], [22, 15]], heavy ? 4 : 2.7);
  line([[22, 25], [27, 32], [26, 40]], heavy ? 3.2 : 2.4);
  line([[22, 18], [26, 23], [32, 22]]);
  line([[22, 18], [18, 22], [13, 21]], 2.3);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(22, 10, heavy ? 5 : 4.25, 0, Math.PI * 2);
  ctx.fill();
  switch (type) {
    case "runner":
      line([[28, 25], [35, 13]], 2, "#f6d49d");
      line([[31, 20], [34, 22]], 1.2, color);
      line([[18, 12], [12, 13], [9, 18]], 1.5, "#65a79a");
      break;
    case "guard":
      line([[17, 7], [21, 4], [27, 6]], 1.7);
      ctx.strokeStyle = "#bad8ca";
      ctx.fillStyle = "#345956";
      ctx.beginPath();
      ctx.moveTo(26, 16);
      ctx.lineTo(35, 16);
      ctx.lineTo(34, 26);
      ctx.lineTo(30.5, 31);
      ctx.lineTo(27, 26);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.stroke();
      line([[30.5, 19], [30.5, 25]], 1.25);
      break;
    case "slinger":
      line([[29, 22], [35, 17], [35, 11]], 1.25, "#e3c383");
      line([[17, 8], [23, 4], [28, 8]], 1.7);
      ctx.beginPath();
      ctx.arc(35.5, 10, 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "breaker":
      line([[27, 28], [34, 12]], 2.3, "#c2855d");
      line([[30, 11], [36, 14]], 4.4, "#ecd1aa");
      line([[18, 14], [27, 14]], 1.8, "#ecd1aa");
      break;
  }
}

const recruitCards = new Map();
for (const type of UNIT_TYPES) {
  const card = make("button", "unit-card");
  card.type = "button";
  card.dataset.unit = type.id;
  card.setAttribute("aria-keyshortcuts", type.hotkey);
  card.title = `${type.name} · ${type.cost} supply\n${type.description}`;
  card.setAttribute("aria-label", `Recruit ${type.name} for ${type.cost} supply. ${type.description}`);
  const portrait = make("canvas");
  portrait.width = 80;
  portrait.height = 88;
  portrait.setAttribute("aria-hidden", "true");
  drawPortrait(portrait, type.id);
  const info = make("span", "unit-card-info");
  info.append(make("span", "unit-name", type.name), make("span", "unit-cost", String(type.cost)));
  const key = make("kbd", "", type.hotkey);
  key.setAttribute("aria-hidden", "true");
  card.append(portrait, info, key);
  card.addEventListener("click", () => recruit(type.id));
  byId("recruit-cards").append(card);
  recruitCards.set(type.id, card);
}

const orderDescription = byId("order-description");
const orderButtons = new Map();
for (const order of ORDERS) {
  const button = make("button", "order-button");
  button.type = "button";
  button.title = ORDER_DESCRIPTIONS[order.id];
  button.setAttribute("aria-keyshortcuts", order.hotkey);
  const key = make("kbd", "", order.hotkey);
  key.setAttribute("aria-hidden", "true");
  button.append(key, make("span", "", order.name));
  button.addEventListener("click", () => giveOrder(order.id));
  byId("orders").append(button);
  orderButtons.set(order.id, button);
}

function canCommand() {
  return active && !paused && !help.open && game.state.status === "playing";
}

function showToast(message) {
  clearTimeout(toastTimer);
  write(toast, message);
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2500);
}

function unlockAudio() {
  if (muted) return;
  const AudioApi = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioApi) return;
  try {
    audioContext ??= new AudioApi();
    if (audioContext.state === "suspended") audioContext.resume().catch(() => {});
  } catch {
    // Battles remain playable without audio support.
  }
}

function sound(cue) {
  if (muted || audioContext?.state !== "running") return;
  for (const [frequency, length, waveform, delay = 0] of SFX[cue]) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const start = audioContext.currentTime + delay;
    const volume = cue === "attack" ? .02 : .075;
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * .95, start + length);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .009);
    gain.gain.exponentialRampToValueAtTime(.0001, start + length);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
}

function syncMute() {
  muteButton.setAttribute("aria-pressed", String(muted));
  write(byId("audio-label"), muted ? "Sound off" : "Sound on");
}

function recruit(typeId) {
  if (!canCommand()) return;
  unlockAudio();
  if (game.recruit(typeId)) {
    sound("order");
    syncHUD();
    return;
  }
  const state = game.state;
  const type = UNIT_TYPES.find(({ id }) => id === typeId);
  if (state.resources < type.cost) showToast(`Need ${type.cost - state.resources} more supply.`);
  else if (state.queue.length >= state.queueLimit) showToast("The recruitment queue is full.");
  else showToast("The army is at capacity.");
}

function giveOrder(orderId) {
  if (!canCommand()) return;
  unlockAudio();
  if (game.setOrder(orderId)) syncHUD();
}

function giveRally(index) {
  if (!canCommand()) return;
  unlockAudio();
  if (game.setRally(index)) {
    sound("order");
    syncHUD();
  } else if (index !== null && game.state.outposts[index]?.team !== "player") {
    showToast(`Capture outpost ${index + 1} to rally recruits there.`);
  }
}

function formatTime(time) {
  const seconds = Math.floor(time);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function resetControls() {
  const slots = byId("queue-slots");
  queueElements = Array.from({ length: game.state.queueLimit ?? 4 }, () => {
    const slot = make("span", "queue-slot");
    slot.setAttribute("aria-hidden", "true");
    return slot;
  });
  slots.replaceChildren(...queueElements);
  const rallyButtons = byId("rally-buttons");
  rallyElements = [null, ...game.state.outposts.keys()].map((index) => {
    const button = make("button", "rally-button", index === null ? "Keep" : String(index + 1));
    button.type = "button";
    button.addEventListener("click", () => giveRally(index));
    return button;
  });
  rallyButtons.replaceChildren(...rallyElements);
}

function syncHUD() {
  const state = game.state;
  const playable = canCommand();
  write(mapName, state.map.name);
  write(clock, formatTime(state.time));
  clock.dateTime = `PT${Math.floor(state.time)}S`;
  write(supply, state.resources);
  write(income, `+${Number(state.income.toFixed(1))}/s`);
  const playerCount = state.units.filter(({ team }) => team === "player").length;
  write(army, state.armyLimit ? `${playerCount}/${state.armyLimit}` : playerCount);
  for (const team of ["player", "enemy"]) {
    const base = state.bases[team];
    const percent = Math.max(0, Math.ceil(100 * base.hp / base.maxHp));
    const changed = health[team].label.textContent !== `${percent}%`;
    if (changed) {
      health[team].bar.style.width = `${percent}%`;
      health[team].bar.parentElement.setAttribute("aria-valuenow", String(percent));
      write(health[team].label, `${percent}%`);
    }
  }
  pauseButton.disabled = !playable;
  field.dataset.live = String(active);
  cover.hidden = active;
  for (const type of UNIT_TYPES) {
    const card = recruitCards.get(type.id);
    card.disabled = !playable;
    card.dataset.affordable = String(state.resources >= type.cost);
  }
  for (const order of ORDERS) {
    const button = orderButtons.get(order.id);
    button.disabled = !playable;
    button.setAttribute("aria-pressed", String(state.order === order.id));
  }
  write(orderDescription, ORDER_DESCRIPTIONS[state.order]);
  const queueLabel = `Recruitment queue, ${state.queue.length} of ${queueElements.length} slots filled`;
  byId("queue-slots").setAttribute("aria-label", queueLabel);
  for (const [index, element] of queueElements.entries()) {
    const item = state.queue[index];
    element.dataset.active = String(Boolean(item));
    element.style.setProperty("--done", `${item ? Math.max(9, Math.min(100, item.elapsed / item.duration * 100)) : 0}%`);
    element.title = item ? UNIT_TYPES.find(({ id }) => id === item.type)?.name ?? item.type : "";
  }
  for (const [index, button] of rallyElements.entries()) {
    const outpost = state.outposts[index - 1];
    const team = outpost ? outpost.team ?? "neutral" : "player";
    const label = outpost ? `Outpost ${index}, ${team === "player" ? "secured" : team}` : "Home keep";
    button.dataset.team = team;
    button.title = label;
    button.setAttribute("aria-label", `Rally at ${label}`);
    button.setAttribute("aria-pressed", String(state.rally === (outpost ? index - 1 : null)));
    button.disabled = !playable || team !== "player";
  }
  const step = TUTORIAL_STEPS[state.tutorialStep];
  lesson.hidden = !active || !state.tutorial || !step || state.status !== "playing";
  if (!lesson.hidden && displayedLesson !== state.tutorialStep) {
    displayedLesson = state.tutorialStep;
    write(lessonStep, `Field training ${displayedLesson + 1}/${TUTORIAL_STEPS.length}`);
    write(lessonTitle, step.title);
    write(lessonDescription, step.description);
    lessonSkip.hidden = displayedLesson === TUTORIAL_STEPS.length - 1;
  }
}

function previewMap() {
  const map = MAPS.find(({ id }) => id === mapSelect.value);
  write(mapDescription, map.description);
  game = new Game({ mapId: map.id, difficulty: difficultySelect.value });
  resetControls();
  syncHUD();
}

function startMatch(options) {
  unlockAudio();
  clearTimeout(toastTimer);
  toast.hidden = true;
  currentMatch = options;
  game = new Game(options);
  paused = false;
  active = true;
  displayedLesson = -1;
  if (matchDialog.open) matchDialog.close();
  resetControls();
  syncHUD();
  recruitCards.get(UNIT_TYPES[0].id).focus({ preventScroll: true, focusVisible: false });
}

function openMatchDialog(ending = false) {
  const state = game.state;
  const won = state.status === "won";
  paused = !ending;
  resumeButton.hidden = ending;
  write(matchTitle, ending ? won ? "Ridge secured" : "The keep has fallen" : "Battle paused");
  write(matchDescription, ending
    ? `${state.map.name} · ${formatTime(state.time)} · ${won ? "Victory" : "Defeat"}`
    : `${state.map.name} · ${formatTime(state.time)}`);
  write(restartButton, ending ? "Play again" : "Restart battle");
  restartButton.classList.toggle("action-primary", ending);
  restartButton.classList.toggle("action-secondary", !ending);
  if (!matchDialog.open) matchDialog.showModal();
  if (ending) restartButton.focus();
  else resumeButton.focus();
  syncHUD();
}

function resumeMatch() {
  if (!paused) return;
  paused = false;
  matchDialog.close();
  syncHUD();
  pauseButton.focus({ preventScroll: true });
}

addOptions(mapSelect, MAPS);
addOptions(difficultySelect, DIFFICULTIES);
difficultySelect.value = "veteran";
syncMute();
previewMap();

mapSelect.addEventListener("change", previewMap);
difficultySelect.addEventListener("change", previewMap);
tutorialButton.addEventListener("click", () => startMatch({ mapId: MAPS[0].id, difficulty: "scout", tutorial: true }));
skirmishButton.addEventListener("click", () => startMatch({ mapId: mapSelect.value, difficulty: difficultySelect.value }));

muteButton.addEventListener("click", () => {
  muted = !muted;
  try {
    localStorage.setItem("ridgefront-muted", String(muted));
  } catch {
    // Storage may be unavailable in a private session.
  }
  syncMute();
  if (!muted) unlockAudio();
});
byId("help-button").addEventListener("click", () => {
  help.showModal();
  syncHUD();
});
byId("help-close").addEventListener("click", () => help.close());
help.addEventListener("close", syncHUD);
pauseButton.addEventListener("click", () => { if (canCommand()) openMatchDialog(); });
resumeButton.addEventListener("click", resumeMatch);
restartButton.addEventListener("click", () => startMatch(currentMatch));
lobbyButton.addEventListener("click", () => {
  active = false;
  paused = false;
  matchDialog.close();
  previewMap();
  skirmishButton.focus({ preventScroll: true });
});
matchDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  if (paused) resumeMatch();
});
lessonSkip.addEventListener("click", () => {
  if (canCommand()) {
    game.nextTutorialStep();
    syncHUD();
  }
});

canvas.addEventListener("click", (event) => {
  if (!canCommand()) return;
  const index = battlefield.hitOutpost(event.clientX, event.clientY, game.state);
  if (index !== null) giveRally(index);
});

document.addEventListener("keydown", (event) => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || help.open) return;
  const key = event.key.toLowerCase();
  if (key === "p" || key === "escape") {
    if (!paused && !canCommand()) return;
    event.preventDefault();
    if (paused) resumeMatch();
    else openMatchDialog();
    return;
  }
  if (!canCommand() || event.target.matches?.("select, input, textarea, [contenteditable]")) return;
  const type = UNIT_TYPES.find(({ hotkey }) => String(hotkey).toLowerCase() === key);
  const order = ORDERS.find(({ hotkey }) => String(hotkey).toLowerCase() === key);
  if (type || order) {
    event.preventDefault();
    if (type) recruit(type.id);
    else giveOrder(order.id);
  }
});

function processEvents(now) {
  for (const event of game.drainEvents()) {
    if (event.type === "attack" && now - lastAttackSound > 385) {
      lastAttackSound = now;
      sound("attack");
    }
    if (event.type === "order" && event.team !== "enemy") sound("order");
    if (event.type === "recruit" && event.team !== "enemy") sound("recruit");
    if (event.type === "capture") {
      sound(event.team === "player" ? "capture" : "enemyCapture");
      const index = game.state.outposts.findIndex(({ x }) => x === event.x);
      if (index !== -1) showToast(`Outpost ${index + 1} ${event.team === "player" ? "secured" : "taken by the enemy"}.`);
    }
  }
}

let lastFrame = performance.now();
let lastHUD = 0;
let visualTime = 0;
function frame(now) {
  const delta = Math.min(.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!paused && !help.open) visualTime += delta;
  if (canCommand()) {
    game.tick(delta);
    processEvents(now);
    if (game.state.status !== "playing") {
      sound(game.state.status);
      openMatchDialog(true);
    }
  }
  if (now - lastHUD >= 90) {
    lastHUD = now;
    syncHUD();
  }
  battlefield.render(game.state, visualTime);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
