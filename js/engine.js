// DOMINANT 100 — Core RPG Progression & Validation Engine
import { CATEGORIES, QUESTS, RANKS, ACHIEVEMENTS, DAILY_MISSIONS, MOTIVATIONAL_QUOTES } from './quests-data.js';
import { getTodayISO, saveState } from './storage.js';

const MAX_PROGRESS_XP_PER_QUEST_PER_DAY = 20;
const MAX_PROGRESS_XP_TOTAL_PER_DAY = 50;
const PROGRESS_XP_STEP = 2;
const MASTERY_XP_REWARD = 100;

export function getQuestRecord(state, questId) {
  if (!state.quests[questId]) {
    state.quests[questId] = {
      status: getDefaultQuestStatus(state, questId),
      progress: {},
      history: [],
      completedAt: null,
      notes: '',
      mediaRef: '',
      benchmark: { baseline: '', improved: '' }
    };
  }
  return state.quests[questId];
}

export function getDefaultQuestStatus(state, questId) {
  const q = QUESTS.find((x) => x.id === questId);
  if (!q) return 'locked';
  const catQuests = QUESTS.filter((x) => x.category === q.category);
  const idx = catQuests.findIndex((x) => x.id === questId);
  // First 2 quests in each category are active by default; others unlock sequentially or when started
  if (idx <= 1) return 'active';
  const prevId = catQuests[idx - 1].id;
  const prevRec = state.quests[prevId];
  if (prevRec && prevRec.status === 'completed') return 'active';
  return 'locked';
}

export function getQuestStatus(state, questId) {
  const rec = state.quests[questId];
  if (rec && rec.status === 'completed') return 'completed';
  if (rec && rec.status === 'active') return 'active';
  // Check if any progress was logged
  if (rec && rec.progress && Object.values(rec.progress).some((v) => v > 0)) return 'active';
  return getDefaultQuestStatus(state, questId);
}

export function getQuestCompletionPct(state, quest) {
  const rec = state.quests[quest.id];
  if (!rec) return 0;
  if (rec.status === 'completed') return 100;
  let sumRatio = 0;
  for (const m of quest.milestones) {
    const val = Math.min(m.target, Math.max(0, Number(rec.progress?.[m.id] || 0)));
    sumRatio += val / m.target;
  }
  return Math.round((sumRatio / quest.milestones.length) * 100);
}

export function isQuestReadyForMastery(state, quest) {
  const rec = state.quests[quest.id];
  if (!rec || rec.status === 'completed') return false;
  return quest.milestones.every((m) => Number(rec.progress?.[m.id] || 0) >= m.target);
}

export function updateStreak(state) {
  const today = getTodayISO();
  if (state.streak.lastActiveDate === today) return;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  if (state.streak.lastActiveDate === yStr) {
    state.streak.current += 1;
  } else {
    state.streak.current = 1;
  }
  if (state.streak.current > state.streak.best) {
    state.streak.best = state.streak.current;
  }
  state.streak.lastActiveDate = today;
}

function awardProgressXP(state, questId) {
  const today = getTodayISO();
  if (!state.dailyXpLog[today]) {
    state.dailyXpLog[today] = { total: 0, byQuest: {} };
  }
  const dayLog = state.dailyXpLog[today];
  const qEarned = dayLog.byQuest[questId] || 0;
  if (dayLog.total >= MAX_PROGRESS_XP_TOTAL_PER_DAY || qEarned >= MAX_PROGRESS_XP_PER_QUEST_PER_DAY) {
    return 0;
  }
  const grant = Math.min(
    PROGRESS_XP_STEP,
    MAX_PROGRESS_XP_TOTAL_PER_DAY - dayLog.total,
    MAX_PROGRESS_XP_PER_QUEST_PER_DAY - qEarned
  );
  state.xp += grant;
  dayLog.total += grant;
  dayLog.byQuest[questId] = qEarned + grant;
  return grant;
}

export function addQuestProgress(state, questId, milestoneId, delta) {
  const quest = QUESTS.find((q) => q.id === questId);
  if (!quest) return { xpGained: 0 };
  const rec = getQuestRecord(state, questId);
  if (rec.status === 'completed') return { xpGained: 0 };
  rec.status = 'active';
  const m = quest.milestones.find((x) => x.id === milestoneId);
  if (!m) return { xpGained: 0 };

  const prev = Number(rec.progress[milestoneId] || 0);
  const next = Math.max(0, Math.min(m.target, prev + Number(delta)));
  if (next === prev) return { xpGained: 0 };

  rec.history = rec.history || [];
  rec.history.push({ mid: milestoneId, prev });
  if (rec.history.length > 25) rec.history.shift();
  rec.progress[milestoneId] = next;

  let xpGained = 0;
  if (next > prev) {
    xpGained = awardProgressXP(state, questId);
    updateStreak(state);
    state.activityLog.unshift({
      date: getTodayISO(),
      questId,
      questTitle: quest.title,
      deltaText: `+${next - prev} ${m.unit}`,
      timestamp: Date.now()
    });
    if (state.activityLog.length > 150) state.activityLog.pop();
  }
  checkAchievements(state);
  saveState(state);
  return { xpGained, next };
}

export function setQuestProgressManual(state, questId, milestoneId, value) {
  const quest = QUESTS.find((q) => q.id === questId);
  if (!quest) return;
  const rec = getQuestRecord(state, questId);
  if (rec.status === 'completed') return;
  const m = quest.milestones.find((x) => x.id === milestoneId);
  if (!m) return;
  const prev = Number(rec.progress[milestoneId] || 0);
  const next = Math.max(0, Math.min(m.target, Math.floor(Number(value) || 0)));
  rec.status = 'active';
  rec.history = rec.history || [];
  rec.history.push({ mid: milestoneId, prev });
  if (rec.history.length > 25) rec.history.shift();
  rec.progress[milestoneId] = next;
  if (next > prev) {
    updateStreak(state);
  }
  saveState(state);
}

export function undoLastProgress(state, questId) {
  const rec = state.quests[questId];
  if (!rec || !rec.history || rec.history.length === 0 || rec.status === 'completed') return false;
  const last = rec.history.pop();
  rec.progress[last.mid] = last.prev;
  saveState(state);
  return true;
}

export function masterQuest(state, questId) {
  const quest = QUESTS.find((q) => q.id === questId);
  if (!quest || !isQuestReadyForMastery(state, quest)) return null;
  const rec = getQuestRecord(state, questId);
  rec.status = 'completed';
  rec.completedAt = getTodayISO();
  state.xp += MASTERY_XP_REWARD;
  updateStreak(state);

  state.activityLog.unshift({
    date: getTodayISO(),
    questId,
    questTitle: quest.title,
    deltaText: `MASTERED (+${MASTERY_XP_REWARD} XP)`,
    timestamp: Date.now()
  });
  if (state.activityLog.length > 150) state.activityLog.pop();

  // Auto-activate next quest in same category if locked
  const catQuests = QUESTS.filter((x) => x.category === quest.category);
  const idx = catQuests.findIndex((x) => x.id === questId);
  if (idx >= 0 && idx + 1 < catQuests.length) {
    const nextQ = catQuests[idx + 1];
    const nextRec = getQuestRecord(state, nextQ.id);
    if (nextRec.status === 'locked') nextRec.status = 'active';
  }

  const newlyUnlocked = checkAchievements(state);
  saveState(state);
  return { xpAwarded: MASTERY_XP_REWARD, newlyUnlocked };
}

export function resetQuest(state, questId) {
  const rec = state.quests[questId];
  if (!rec) return;
  if (rec.status === 'completed') {
    state.xp = Math.max(0, state.xp - MASTERY_XP_REWARD);
  }
  rec.status = 'active';
  rec.progress = {};
  rec.history = [];
  rec.completedAt = null;
  saveState(state);
}

export function getSummaryStats(state) {
  let completedCount = 0;
  const byCategory = {};
  for (const cat of CATEGORIES) {
    byCategory[cat.id] = { completed: 0, total: cat.weight, name: cat.name, icon: cat.icon, color: cat.color };
  }
  for (const q of QUESTS) {
    if (getQuestStatus(state, q.id) === 'completed') {
      completedCount += 1;
      byCategory[q.category].completed += 1;
    }
  }
  // Level curve: Level N requires 100 + (N-1)*50 XP
  let level = 1;
  let remainingXp = state.xp;
  let xpForNext = 100;
  while (remainingXp >= xpForNext) {
    remainingXp -= xpForNext;
    level += 1;
    xpForNext = 100 + (level - 1) * 50;
  }

  let rank = RANKS[0].name;
  for (const r of RANKS) {
    if (completedCount >= r.minCompleted) rank = r.name;
  }

  return {
    completedCount,
    overallPct: completedCount, // Exact 1% per mastered major quest (0..100)
    level,
    rank,
    totalXp: state.xp,
    levelXp: remainingXp,
    xpForNext,
    byCategory,
    currentStreak: state.streak.current,
    bestStreak: state.streak.best
  };
}

export function checkAchievements(state) {
  const stats = getSummaryStats(state);
  const existingIds = new Set(state.unlockedAchievements.map((a) => a.id));
  const newlyUnlocked = [];
  for (const ach of ACHIEVEMENTS) {
    if (!existingIds.has(ach.id) && ach.check(stats)) {
      const entry = { id: ach.id, unlockedAt: getTodayISO() };
      state.unlockedAchievements.unshift(entry);
      newlyUnlocked.push(ach);
    }
  }
  return newlyUnlocked;
}

export function getDailyMission() {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  return DAILY_MISSIONS[dayOfYear % DAILY_MISSIONS.length];
}

export function getDailyQuote() {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  return MOTIVATIONAL_QUOTES[dayOfYear % MOTIVATIONAL_QUOTES.length];
}

export function getNextActiveQuest(state) {
  // Prefer an active quest with partial progress
  const activeWithProgress = QUESTS.find((q) => {
    const st = getQuestStatus(state, q.id);
    const pct = getQuestCompletionPct(state, q);
    return st === 'active' && pct > 0 && pct < 100;
  });
  if (activeWithProgress) return activeWithProgress;
  // Otherwise first active quest
  const firstActive = QUESTS.find((q) => getQuestStatus(state, q.id) === 'active');
  if (firstActive) return firstActive;
  // Otherwise first incomplete quest
  return QUESTS.find((q) => getQuestStatus(state, q.id) !== 'completed') || QUESTS[0];
}

export function playTone(enabled, type = 'tap') {
  if (!enabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (type === 'mastery') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.12);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.24);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
      osc.start();
      osc.stop(ctx.currentTime + 0.55);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    }
  } catch (_) {}
}
