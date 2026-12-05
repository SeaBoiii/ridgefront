function recordKey(mapId, difficulty) {
  return `ridgefront.best.v1.${mapId}.${difficulty}`;
}

export function getBestTime(mapId, difficulty) {
  try {
    const time = Number(globalThis.localStorage.getItem(recordKey(mapId, difficulty)));
    return Number.isFinite(time) && time > 0 ? time : null;
  } catch {
    return null;
  }
}

export function saveVictory(mapId, difficulty, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return false;
  const best = getBestTime(mapId, difficulty);
  if (best !== null && best <= seconds) return false;
  try {
    globalThis.localStorage.setItem(recordKey(mapId, difficulty), String(seconds));
    return true;
  } catch {
    return false;
  }
}
