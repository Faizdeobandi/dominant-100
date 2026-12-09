// DOMINANT 100 — Offline LocalStorage Persistence & Backup Manager
const STORAGE_KEY = 'dominant100_state_v1';

export function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultState() {
  const today = getTodayISO();
  return {
    schemaVersion: 1,
    profile: {
      nickname: 'Player One',
      role: 'Fast-bowling all-rounder',
      dominantHand: 'Right-handed',
      target: 'Domestic cricket dominance',
      startDate: today,
      soundEnabled: false
    },
    xp: 0,
    dailyXpLog: {}, // { 'YYYY-MM-DD': { total: number, byQuest: { [id]: number } } }
    streak: {
      current: 0,
      best: 0,
      lastActiveDate: null
    },
    activityLog: [], // [{ date, questId, questTitle, deltaText, timestamp }]
    unlockedAchievements: [], // [{ id, unlockedAt }]
    quests: {} // { [questId]: { status, progress: { [mid]: number }, history: [{mid, prev}], completedAt, notes, mediaRef, benchmark: { baseline, improved } } }
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    return {
      ...def,
      ...parsed,
      profile: { ...def.profile, ...(parsed.profile || {}) },
      streak: { ...def.streak, ...(parsed.streak || {}) },
      dailyXpLog: parsed.dailyXpLog || {},
      activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
      quests: parsed.quests || {}
    };
  } catch (err) {
    console.error('Failed to load state, resetting to default:', err);
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.error('Failed to save state:', err);
    return false;
  }
}

export function exportStateJSON(state) {
  const payload = {
    app: 'DOMINANT 100',
    exportedAt: new Date().toISOString(),
    data: state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dominant-100-backup-${getTodayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateImportedJSON(text) {
  const parsed = JSON.parse(text);
  const data = parsed && parsed.data ? parsed.data : parsed;
  if (!data || typeof data !== 'object' || !data.profile || typeof data.quests !== 'object') {
    throw new Error('Invalid DOMINANT 100 backup file format.');
  }
  const def = createDefaultState();
  return {
    ...def,
    ...data,
    profile: { ...def.profile, ...data.profile },
    streak: { ...def.streak, ...(data.streak || {}) },
    dailyXpLog: data.dailyXpLog || {},
    activityLog: Array.isArray(data.activityLog) ? data.activityLog : [],
    unlockedAchievements: Array.isArray(data.unlockedAchievements) ? data.unlockedAchievements : [],
    quests: data.quests || {}
  };
}

export function resetAllData() {
  localStorage.removeItem(STORAGE_KEY);
  const fresh = createDefaultState();
  saveState(fresh);
  return fresh;
}
