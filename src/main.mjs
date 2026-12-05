import { DIFFICULTIES, Game, MAPS, ORDERS, TUTORIAL_STEPS, UNIT_TYPES } from "./engine.mjs";
import { Battlefield } from "./renderer.mjs";
import { BattleAudio } from "./audio.mjs";
import { getBestTime, saveVictory } from "./records.mjs";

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
const setupDialog = byId("setup-dialog");
const unitDialog = byId("unit-dialog");
const workerButton = byId("worker-button");
const hornButton = byId("horn-button");
const positionButton = byId("position-button");
const picker = byId("position-picker");
const slider = byId("position-slider");

const ORDER_DESCRIPTIONS = {
  advance: "Push forward and contest the outposts.",
  hold: "Stand your ground and fight within range.",
  retreat: "Fall back to the home keep and regroup.",
};
let game;
let active = false;
let paused = false;
let currentMatch;
let sceneDirty = true;
let displayedLesson = -1;
let toastTimer;
let queueElements = [];
let rallyElements = [];
const battleAudio = new BattleAudio();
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

const recruitCards = new Map();
for (const type of UNIT_TYPES) {
  const card = make("button", "unit-card");
  card.type = "button";
  card.dataset.unit = type.id;
  card.setAttribute("aria-keyshortcuts", type.hotkey);
  card.title = `${type.name} · ${type.cost} supply\n${type.description}`;
  const portrait = make("img", "unit-portrait");
  portrait.src = new URL(`../assets/${type.id}.png`, import.meta.url).href;
  portrait.alt = "";
  portrait.draggable = false;
  const info = make("span", "unit-card-info");
  info.append(make("span", "unit-role", type.role), make("span", "unit-name", type.name), make("span", "unit-cost", String(type.cost)));
  const key = make("kbd", "", type.hotkey);
  key.setAttribute("aria-hidden", "true");
  card.append(portrait, info, key);
  card.addEventListener("click", () => active ? recruit(type.id) : inspectUnit(type));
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

function showMetrics(element, entries) {
  element.replaceChildren(...entries.map(([label, value]) => {
    const group = make("div");
    group.append(make("dt", "", label), make("dd", "", String(value)));
    return group;
  }));
}

function inspectUnit(type) {
  byId("detail-image").src = new URL(`../assets/${type.id}.png`, import.meta.url).href;
  write(byId("detail-name"), type.name);
  write(byId("detail-role"), type.role);
  write(byId("detail-text"), type.description);
  showMetrics(byId("detail-stats"), [["Supply", type.cost], ["Health", type.hp], ["Train time", `${type.training}s`]]);
  unitDialog.showModal();
}

function togglePicker(open) {
  picker.hidden = !open;
  field.classList.toggle("placing", open);
  positionButton.setAttribute("aria-expanded", String(open));
  if (open) {
    slider.value = game.state.holdX ?? 600;
    updateMarker();
    slider.focus({ preventScroll: true });
  }
}

function updateMarker() {
  const percent = Math.round(Number(slider.value) / 12);
  field.style.setProperty("--marker", `${percent}%`);
  slider.setAttribute("aria-valuetext", `${percent}% across battlefield`);
}

function commitPosition(x) {
  if (!canCommand() || !game.holdAt(x)) return;
  togglePicker(false);
  showToast("Hold point set.");
  syncHUD();
}

function hireWorker() {
  if (!canCommand()) return;
  battleAudio.unlock();
  const { workers, resources } = game.state;
  if (game.hireWorker()) showToast(`Worker hired. Income +${workers.bonus}/s.`);
  else if (workers.count >= workers.limit) showToast("All workers are on duty.");
  else showToast(`Need ${workers.cost - resources} more supply.`);
  syncHUD();
}

function soundHorn() {
  if (!canCommand()) return;
  battleAudio.unlock();
  if (game.soundHorn()) showToast("Battle horn! Your army moves and attacks faster.");
  else showToast(`Horn ready in ${Math.ceil(game.state.horn.cooldown)}s.`);
  syncHUD();
}

function showToast(message) {
  clearTimeout(toastTimer);
  write(toast, message);
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2500);
}

function syncMute() {
  battleAudio.setMuted(muted);
  muteButton.setAttribute("aria-pressed", String(muted));
  write(byId("audio-label"), muted ? "Sound off" : "Sound on");
}

function recruit(typeId) {
  if (!canCommand()) return;
  battleAudio.unlock();
  if (game.recruit(typeId)) {
    battleAudio.play("order");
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
  battleAudio.unlock();
  togglePicker(false);
  if (game.setOrder(orderId)) syncHUD();
}

function giveRally(index) {
  if (!canCommand()) return;
  battleAudio.unlock();
  if (game.setRally(index)) {
    battleAudio.play("order");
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
    card.disabled = active && !playable;
    card.dataset.affordable = String(state.resources >= type.cost);
    card.setAttribute("aria-label", active
      ? `Recruit ${type.name} for ${type.cost} supply. ${type.role}. ${type.description}`
      : `Inspect ${type.name}. ${type.role}. Costs ${type.cost} supply.`);
  }
  for (const order of ORDERS) {
    const button = orderButtons.get(order.id);
    button.disabled = !playable;
    button.setAttribute("aria-pressed", String(state.order === order.id));
  }
  write(orderDescription, ORDER_DESCRIPTIONS[state.order]);
  if (active) {
    const { workers, horn } = state;
    workerButton.disabled = !playable || workers.count === workers.limit;
    workerButton.dataset.affordable = String(state.resources >= workers.cost);
    write(byId("worker-status"), workers.count === workers.limit ? `${workers.count} on duty` : `◆ ${workers.cost} · +${workers.bonus}/s`);
    workerButton.title = `${workers.count}/${workers.limit} workers on duty. Each adds ${workers.bonus} supply per second.`;
    hornButton.disabled = !playable || horn.cooldown > 0;
    hornButton.dataset.active = String(horn.remaining > 0);
    const hornTime = horn.remaining > 0 ? `Active · ${Math.ceil(horn.remaining)}s` : `Ready in ${Math.ceil(horn.cooldown)}s`;
    write(byId("horn-status"), horn.cooldown > 0 ? hornTime : `Ready · ${horn.duration}s boost`);
    positionButton.disabled = !playable;
  }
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
    document.body.dataset.lesson = step.action;
  }
  if (lesson.hidden && document.body.dataset.lesson) delete document.body.dataset.lesson;
}

function previewMap() {
  const map = MAPS.find(({ id }) => id === mapSelect.value);
  write(mapDescription, map.description);
  write(byId("difficulty-description"), DIFFICULTIES.find(({ id }) => id === difficultySelect.value).description);
  byId("map-preview").dataset.theme = map.theme;
  const best = getBestTime(map.id, difficultySelect.value);
  byId("personal-best").hidden = best === null;
  if (best !== null) write(byId("personal-best"), `Personal best · ${formatTime(best)}`);
  game = new Game({ mapId: map.id, difficulty: difficultySelect.value });
  document.body.dataset.screen = "setup";
  write(byId("roster-heading"), "Meet your army");
  sceneDirty = true;
  resetControls();
  syncHUD();
}

function startMatch(options) {
  battleAudio.unlock();
  clearTimeout(toastTimer);
  toast.hidden = true;
  currentMatch = options;
  game = new Game(options);
  document.body.dataset.screen = "battle";
  write(byId("roster-heading"), "Recruit");
  togglePicker(false);
  paused = false;
  active = true;
  displayedLesson = -1;
  if (matchDialog.open) matchDialog.close();
  if (setupDialog.open) setupDialog.close();
  resetControls();
  syncHUD();
  recruitCards.get(UNIT_TYPES[0].id).focus({ preventScroll: true, focusVisible: false });
}

function openMatchDialog(ending = false) {
  const state = game.state;
  const won = state.status === "won";
  paused = !ending;
  sceneDirty = true;
  togglePicker(false);
  resumeButton.hidden = ending;
  const best = ending && won && !state.tutorial && saveVictory(state.map.id, state.difficulty, state.time);
  write(matchTitle, ending ? won ? "Ridge secured" : "The keep has fallen" : "Battle paused");
  write(matchDescription, ending
    ? `${state.map.name} · ${formatTime(state.time)} · ${best ? "New personal best" : won ? "Victory" : "Defeat"}`
    : `${state.map.name} · ${formatTime(state.time)}`);
  const { recruited, captures, defeated, supplyEarned } = state.stats;
  showMetrics(byId("match-stats"), [["Troops trained", recruited], ["Outposts taken", captures], ["Enemies defeated", defeated], ["Supply earned", Math.floor(supplyEarned)]]);
  byId("match-intel").hidden = state.tutorial;
  if (!state.tutorial) write(byId("match-intel"), `Enemy strategy · ${state.enemyPlan.name}. ${state.enemyPlan.description}`);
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

byId("configure-button").addEventListener("click", () => setupDialog.showModal());
byId("setup-close").addEventListener("click", () => setupDialog.close());
byId("unit-close").addEventListener("click", () => unitDialog.close());
mapSelect.addEventListener("change", previewMap);
difficultySelect.addEventListener("change", previewMap);
tutorialButton.addEventListener("click", () => startMatch({ mapId: MAPS[0].id, difficulty: "scout", tutorial: true }));
skirmishButton.addEventListener("click", () => startMatch({ mapId: mapSelect.value, difficulty: difficultySelect.value, seed: Date.now() }));
workerButton.addEventListener("click", hireWorker);
hornButton.addEventListener("click", soundHorn);
positionButton.addEventListener("click", () => { if (canCommand()) togglePicker(picker.hidden); });
slider.addEventListener("input", updateMarker);
byId("confirm-position").addEventListener("click", () => { commitPosition(Number(slider.value)); positionButton.focus({ preventScroll: true }); });
byId("cancel-position").addEventListener("click", () => { togglePicker(false); positionButton.focus({ preventScroll: true }); });

muteButton.addEventListener("click", () => {
  muted = !muted;
  try {
    localStorage.setItem("ridgefront-muted", String(muted));
  } catch {
    // Storage may be unavailable in a private session.
  }
  syncMute();
  if (!muted) battleAudio.unlock();
});
byId("help-button").addEventListener("click", () => {
  help.showModal();
  syncHUD();
});
byId("help-close").addEventListener("click", () => help.close());
help.addEventListener("close", syncHUD);
pauseButton.addEventListener("click", () => { if (canCommand()) openMatchDialog(); });
resumeButton.addEventListener("click", resumeMatch);
restartButton.addEventListener("click", () => {
  const playAgain = game.state.status !== "playing" && !currentMatch.tutorial;
  startMatch(playAgain ? { ...currentMatch, seed: Date.now() } : currentMatch);
});
lobbyButton.addEventListener("click", () => {
  active = false;
  paused = false;
  clearTimeout(toastTimer);
  toast.hidden = true;
  matchDialog.close();
  previewMap();
  byId("configure-button").focus({ preventScroll: true });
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
  if (!picker.hidden) {
    commitPosition(battlefield.worldX(event.clientX));
    return;
  }
  const index = battlefield.hitOutpost(event.clientX, event.clientY, game.state);
  if (index !== null) giveRally(index);
});

document.addEventListener("keydown", (event) => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || help.open) return;
  const key = event.key.toLowerCase();
  if (key === "escape" && !picker.hidden) {
    event.preventDefault();
    togglePicker(false);
    positionButton.focus();
    return;
  }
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
  const tactic = { r: hireWorker, f: soundHorn, t: () => togglePicker(picker.hidden) }[key];
  if (type || order || tactic) {
    event.preventDefault();
    if (type) recruit(type.id);
    else if (order) giveOrder(order.id);
    else tactic();
  }
});

function processEvents(now) {
  for (const event of game.drainEvents()) {
    if (event.type === "attack" && now - lastAttackSound > 385) {
      lastAttackSound = now;
      battleAudio.play("attack", event.unitType);
    }
    if (event.type === "order" && event.team !== "enemy") battleAudio.play("order");
    if (event.type === "worker" || event.type === "horn") battleAudio.play(event.type);
    if (event.type === "recruit" && event.team !== "enemy") battleAudio.play("recruit");
    if (event.type === "capture") {
      battleAudio.play(event.team === "player" ? "capture" : "enemyCapture");
      const index = game.state.outposts.findIndex(({ x }) => x === event.x);
      if (index !== -1) showToast(`Outpost ${index + 1} ${event.team === "player" ? "secured" : "taken by the enemy"}.`);
    }
  }
}

let lastFrame = performance.now();
let lastHUD = 0;
let visualTime = 0;
new ResizeObserver(() => { sceneDirty = true; }).observe(field);
function frame(now) {
  const delta = Math.min(.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!paused && !help.open) visualTime += delta;
  if (canCommand()) {
    game.tick(delta);
    processEvents(now);
    if (game.state.status !== "playing") {
      battleAudio.play(game.state.status);
      openMatchDialog(true);
    }
  }
  if (canCommand() && now - lastHUD >= 90) {
    lastHUD = now;
    syncHUD();
  }
  if (canCommand() || sceneDirty) {
    battlefield.render(game.state, visualTime);
    sceneDirty = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
