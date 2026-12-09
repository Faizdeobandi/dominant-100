// DOMINANT 100 — Full Interactive UI Renderer & Event Controller
import { CATEGORIES, QUESTS, ACHIEVEMENTS } from './quests-data.js';
import {
  getSummaryStats,
  getQuestStatus,
  getQuestCompletionPct,
  getQuestRecord,
  isQuestReadyForMastery,
  addQuestProgress,
  setQuestProgressManual,
  undoLastProgress,
  masterQuest,
  resetQuest,
  getDailyMission,
  getDailyQuote,
  getNextActiveQuest,
  playTone
} from './engine.js';
import { saveState, exportStateJSON, validateImportedJSON, resetAllData } from './storage.js';

let currentTab = 'home';
let questFilterCategory = 'all';
let questFilterStatus = 'all';
let questSearch = '';
let questSort = 'default';
let openQuestId = null;

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.remove('show'), 2400);
}

export function launchOrangeCelebration() {
  const canvas = document.getElementById('celebration-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const colors = ['#FF6B00', '#FF8C1A', '#FFB03A', '#F5F3EE', '#F59E0B'];
  const particles = Array.from({ length: 75 }, () => ({
    x: canvas.width / 2,
    y: canvas.height * 0.42,
    vx: (Math.random() - 0.5) * 12,
    vy: (Math.random() - 0.8) * 14,
    size: 3 + Math.random() * 5,
    color: colors[Math.floor(Math.random() * colors.length)],
    alpha: 1
  }));
  let frame = 0;
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.alpha -= 0.015;
      if (p.alpha > 0) {
        alive = true;
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    frame++;
    if (alive && frame < 110) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(tick);
}

export function setTab(tab, state, categoryFilter = null) {
  currentTab = tab;
  if (categoryFilter) questFilterCategory = categoryFilter;
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  renderApp(state);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

export function renderApp(state) {
  const stats = getSummaryStats(state);
  const rankEl = document.getElementById('header-rank');
  if (rankEl) rankEl.textContent = `${stats.rank} · LV ${stats.level}`;

  const main = document.getElementById('app-main');
  if (!main) return;

  main.classList.remove('tab-view-enter'); void main.offsetWidth; main.classList.add('tab-view-enter');
  if (currentTab === 'home') main.innerHTML = renderHome(state, stats);
  else if (currentTab === 'quests') main.innerHTML = renderQuests(state);
  else if (currentTab === 'skills') main.innerHTML = renderSkills(stats);
  else if (currentTab === 'stats') main.innerHTML = renderStats(state, stats);
  else if (currentTab === 'profile') main.innerHTML = renderProfile(state, stats);

  bindMainEvents(state);
  if (openQuestId !== null) renderQuestModal(state, openQuestId);
}

function renderHome(state, stats) {
  const r = 52;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - stats.overallPct / 100);
  const xpPct = Math.round((stats.levelXp / stats.xpForNext) * 100);
  const nextQuest = getNextActiveQuest(state);
  const recentAchs = state.unlockedAchievements.slice(0, 2).map((u) => {
    const def = ACHIEVEMENTS.find((a) => a.id === u.id);
    return def ? `<div class="stat-chip">${def.icon} <strong>${esc(def.title)}</strong></div>` : '';
  }).join('');

  const catCards = CATEGORIES.map((c) => {
    const cs = stats.byCategory[c.id];
    const pct = Math.round((cs.completed / cs.total) * 100);
    return `
      <div class="cat-card" data-open-cat="${c.id}">
        <div class="cat-head">
          <span class="cat-name">${c.icon} ${esc(c.name.split(' ')[0])}</span>
          <span class="cat-score">${cs.completed}/${cs.total}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${pct === 100 ? 'completed' : ''}" style="width:${pct}%"></div>
        </div>
      </div>`;
  }).join('');

  return `
    <section class="card card-hero">
      <div class="hero-grid">
        <div class="ring-wrap">
          <svg class="ring-svg" viewBox="0 0 124 124" aria-label="Overall progress ${stats.overallPct}%">
            <defs>
              <linearGradient id="orangeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#FFB03A" />
                <stop offset="100%" stop-color="#FF6B00" />
              </linearGradient>
            </defs>
            <circle class="ring-bg" cx="62" cy="62" r="${r}" />
            <circle class="ring-fg" cx="62" cy="62" r="${r}" stroke-dasharray="${circ}" stroke-dashoffset="${offset}" />
          </svg>
          <div class="ring-center">
            <div class="ring-pct">${stats.overallPct}%</div>
            <div class="ring-sub">${stats.completedCount}/100</div>
          </div>
        </div>
        <div class="hero-stats">
          <h2>${esc(state.profile.nickname)}</h2>
          <div style="font-size:0.78rem;color:var(--text-secondary)">Level ${stats.level} · ${esc(stats.rank)}</div>
          <div class="hero-meta">
            <div class="stat-chip">🔥 Streak: <strong>${stats.currentStreak}d</strong></div>
            <div class="stat-chip">⭐ XP: <strong>${stats.totalXp}</strong></div>
          </div>
          <div style="font-size:0.72rem;color:var(--text-muted);margin-bottom:4px">
            Next Level: ${stats.levelXp} / ${stats.xpForNext} XP
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${xpPct}%"></div>
          </div>
        </div>
      </div>
      <div class="quote-box">"${esc(getDailyQuote())}"</div>
    </section>

    <div class="mission-box">
      <span style="font-size:1.25rem">🎯</span>
      <div>
        <div style="font-size:0.72rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--amber-glow);font-weight:700">Daily Mission</div>
        <div style="font-size:0.86rem;color:var(--text-primary);margin-top:2px">${esc(getDailyMission())}</div>
      </div>
    </div>

    <button class="btn btn-primary btn-full" data-open-quest="${nextQuest.id}" style="margin-bottom:14px">
      ▶ Resume Quest #${nextQuest.id}: ${esc(nextQuest.title)}
    </button>

    ${recentAchs ? `<div class="section-title"><span>Recent Achievements</span></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">${recentAchs}</div>` : ''}

    <div class="section-title">
      <span>Six Career Pillars</span>
      <span style="font-size:0.72rem;color:var(--amber-glow)">Tap to filter</span>
    </div>
    <div class="cat-grid">${catCards}</div>
  `;
}

function renderQuests(state) {
  const catChips = [
    `<button class="chip ${questFilterCategory === 'all' ? 'active' : ''}" data-cat="all">All (100)</button>`,
    ...CATEGORIES.map((c) =>
      `<button class="chip ${questFilterCategory === c.id ? 'active' : ''}" data-cat="${c.id}">${c.icon} ${esc(c.name.split(' ')[0])} (${c.weight})</button>`
    )
  ].join('');

  const filtered = QUESTS.filter((q) => {
    if (questFilterCategory !== 'all' && q.category !== questFilterCategory) return false;
    const st = getQuestStatus(state, q.id);
    if (questFilterStatus !== 'all' && st !== questFilterStatus) return false;
    if (questSearch.trim()) {
      const s = questSearch.toLowerCase();
      if (!q.title.toLowerCase().includes(s) && !q.description.toLowerCase().includes(s) && !String(q.id).includes(s)) {
        return false;
      }
    }
    return true;
  });

  if (questSort === 'incomplete') {
    filtered.sort((a, b) => (getQuestStatus(state, a.id) === 'completed' ? 1 : -1) - (getQuestStatus(state, b.id) === 'completed' ? 1 : -1));
  } else if (questSort === 'active') {
    filtered.sort((a, b) => (getQuestStatus(state, a.id) === 'active' ? -1 : 1) - (getQuestStatus(state, b.id) === 'active' ? -1 : 1));
  } else if (questSort === 'completed') {
    filtered.sort((a, b) => (getQuestStatus(state, a.id) === 'completed' ? -1 : 1) - (getQuestStatus(state, b.id) === 'completed' ? -1 : 1));
  }

  const listHtml = filtered.map((q) => {
    const st = getQuestStatus(state, q.id);
    const pct = getQuestCompletionPct(state, q);
    const cat = CATEGORIES.find((c) => c.id === q.category);
    const ready = isQuestReadyForMastery(state, q);
    return `
      <article class="quest-item status-${st}" data-open-quest="${q.id}">
        <div class="quest-top">
          <span class="quest-num">#${String(q.id).padStart(3, '0')} · ${cat.icon} ${esc(cat.name)}</span>
          <span class="badge badge-${st}">${st === 'completed' ? '✓ Mastered' : ready ? 'Ready!' : st}</span>
        </div>
        <div class="quest-title">${esc(q.title)}</div>
        <div class="quest-desc">${esc(q.description)}</div>
        <div style="display:flex;align-items:center;gap:10px">
          <div class="progress-track" style="flex:1">
            <div class="progress-fill ${st === 'completed' ? 'completed' : ''}" style="width:${pct}%"></div>
          </div>
          <span style="font-size:0.75rem;font-family:var(--font-display);font-weight:700;color:var(--text-secondary)">${pct}%</span>
        </div>
      </article>
    `;
  }).join('');

  return `
    <div style="margin-bottom:10px">
      <input type="search" id="quest-search" class="search-input" placeholder="Search 100 quests by name or #..." value="${esc(questSearch)}" />
    </div>
    <div class="filter-row">${catChips}</div>
    <div style="display:flex;gap:8px;margin-bottom:12px">
      <select id="quest-status-filter" class="select-input" style="flex:1">
        <option value="all" ${questFilterStatus === 'all' ? 'selected' : ''}>All Statuses</option>
        <option value="active" ${questFilterStatus === 'active' ? 'selected' : ''}>Active</option>
        <option value="completed" ${questFilterStatus === 'completed' ? 'selected' : ''}>Completed</option>
        <option value="locked" ${questFilterStatus === 'locked' ? 'selected' : ''}>Locked</option>
      </select>
      <select id="quest-sort" class="select-input" style="flex:1">
        <option value="default" ${questSort === 'default' ? 'selected' : ''}>Sort: # Order</option>
        <option value="active" ${questSort === 'active' ? 'selected' : ''}>Sort: Active First</option>
        <option value="incomplete" ${questSort === 'incomplete' ? 'selected' : ''}>Sort: Incomplete First</option>
        <option value="completed" ${questSort === 'completed' ? 'selected' : ''}>Sort: Completed First</option>
      </select>
    </div>
    <div style="font-size:0.76rem;color:var(--text-muted);margin-bottom:8px">Showing ${filtered.length} of 100 quests</div>
    ${listHtml || '<div class="card" style="text-align:center;color:var(--text-secondary)">No quests match your filter.</div>'}
  `;
}

function renderRadarSVG(stats) {
  const cx = 140, cy = 130, maxR = 88;
  const axes = CATEGORIES.map((c, i) => {
    const angle = (Math.PI * 2 * i) / CATEGORIES.length - Math.PI / 2;
    const cs = stats.byCategory[c.id];
    const ratio = cs.completed / cs.total;
    return {
      label: c.name.split(' ')[0],
      angle,
      ratio,
      x: cx + Math.cos(angle) * maxR * Math.max(0.08, ratio),
      y: cy + Math.sin(angle) * maxR * Math.max(0.08, ratio),
      lx: cx + Math.cos(angle) * (maxR + 24),
      ly: cy + Math.sin(angle) * (maxR + 18)
    };
  });

  const gridPolys = [0.25, 0.5, 0.75, 1].map((lvl) => {
    const pts = axes.map((a) => `${cx + Math.cos(a.angle) * maxR * lvl},${cy + Math.sin(a.angle) * maxR * lvl}`).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="1" />`;
  }).join('');

  const dataPts = axes.map((a) => `${a.x},${a.y}`).join(' ');
  const labels = axes.map((a) =>
    `<text x="${a.lx}" y="${a.ly}" fill="#9CA3B5" font-size="10" font-family="Space Grotesk, sans-serif" font-weight="700" text-anchor="middle" dominant-baseline="middle">${esc(a.label)}</text>`
  ).join('');

  return `
    <svg width="280" height="260" viewBox="0 0 280 260" aria-label="Skill Ratings Radar Chart">
      ${gridPolys}
      <polygon points="${dataPts}" fill="rgba(255, 107, 0, 0.28)" stroke="#FF6B00" stroke-width="2.2" />
      ${axes.map((a) => `<circle cx="${a.x}" cy="${a.y}" r="3.5" fill="#FFB03A" />`).join('')}
      ${labels}
    </svg>
  `;
}

function renderSkills(stats) {
  const bars = CATEGORIES.map((c) => {
    const cs = stats.byCategory[c.id];
    const pct = Math.round((cs.completed / cs.total) * 100);
    return `
      <div style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;margin-bottom:5px;font-size:0.86rem">
          <span style="font-weight:700;font-family:var(--font-display)">${c.icon} ${esc(c.name)}</span>
          <span style="color:var(--amber-glow);font-weight:700;font-family:var(--font-display)">${cs.completed} / ${cs.total} (${pct}%)</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${pct === 100 ? 'completed' : ''}" style="width:${pct}%"></div>
        </div>
      </div>`;
  }).join('');

  return `
    <section class="card">
      <div class="section-title" style="margin-top:0"><span>All-Rounder Radar</span><span>/100</span></div>
      <div class="radar-wrap">${renderRadarSVG(stats)}</div>
    </section>
    <section class="card">
      <div class="section-title" style="margin-top:0"><span>Skill Ratings Breakdown</span></div>
      ${bars}
    </section>
  `;
}

function renderStats(state, stats) {
  // Weekly activity (last 7 days)
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2);
    const count = state.activityLog.filter((a) => a.date === iso).length;
    days.push({ label, count });
  }
  const maxC = Math.max(1, ...days.map((d) => d.count));
  const weekHtml = days.map((d) => `
    <div class="week-col">
      <span style="font-size:0.68rem;color:var(--amber-glow)">${d.count || ''}</span>
      <div class="week-bar" style="height:${Math.max(6, Math.round((d.count / maxC) * 76))}px"></div>
      <span class="week-label">${d.label}</span>
    </div>`).join('');

  const pbs = QUESTS.filter((q) => q.benchmark).map((q) => {
    const rec = state.quests[q.id];
    const base = rec?.benchmark?.baseline || '—';
    const imp = rec?.benchmark?.improved || '—';
    return `<div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border-subtle);font-size:0.82rem">
      <span>${esc(q.title)}</span>
      <span style="color:var(--amber-glow)">${esc(base)} → <strong>${esc(imp)}</strong> ${esc(q.benchmark.unit)}</span>
    </div>`;
  }).join('');

  const historyHtml = state.activityLog.slice(0, 15).map((h) => `
    <div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border-subtle);font-size:0.82rem">
      <div>
        <div style="font-weight:600">#${h.questId} ${esc(h.questTitle)}</div>
        <div style="font-size:0.72rem;color:var(--text-muted)">${esc(h.date)}</div>
      </div>
      <span style="color:var(--amber-glow);font-weight:700;font-family:var(--font-display)">${esc(h.deltaText)}</span>
    </div>`).join('');

  return `
    <div class="cat-grid" style="margin-bottom:14px">
      <div class="card" style="margin:0"><div style="font-size:0.74rem;color:var(--text-secondary)">Completed</div><div style="font-size:1.5rem;font-weight:800;font-family:var(--font-display);color:var(--amber-glow)">${stats.completedCount}/100</div></div>
      <div class="card" style="margin:0"><div style="font-size:0.74rem;color:var(--text-secondary)">Best Streak</div><div style="font-size:1.5rem;font-weight:800;font-family:var(--font-display)">${stats.bestStreak} days</div></div>
      <div class="card" style="margin:0"><div style="font-size:0.74rem;color:var(--text-secondary)">Total XP</div><div style="font-size:1.5rem;font-weight:800;font-family:var(--font-display)">${stats.totalXp}</div></div>
      <div class="card" style="margin:0"><div style="font-size:0.74rem;color:var(--text-secondary)">Level</div><div style="font-size:1.5rem;font-weight:800;font-family:var(--font-display)">LV ${stats.level}</div></div>
    </div>

    <section class="card">
      <div class="section-title" style="margin-top:0"><span>Weekly Activity (Logs/Day)</span></div>
      <div class="week-bars">${weekHtml}</div>
    </section>

    <section class="card">
      <div class="section-title" style="margin-top:0"><span>Fitness Benchmarks (Personal Bests)</span></div>
      ${pbs}
    </section>

    <section class="card">
      <div class="section-title" style="margin-top:0"><span>Recent Training History</span></div>
      ${historyHtml || '<div style="font-size:0.84rem;color:var(--text-muted)">No training logged yet. Open any quest to begin.</div>'}
    </section>
  `;
}

function renderProfile(state, stats) {
  const unlockedSet = new Set(state.unlockedAchievements.map((a) => a.id));
  const achHtml = ACHIEVEMENTS.map((a) => {
    const isU = unlockedSet.has(a.id);
    return `
      <div class="ach-card ${isU ? 'unlocked' : ''}">
        <div style="font-size:1.3rem">${a.icon}</div>
        <div style="font-family:var(--font-display);font-weight:700;font-size:0.84rem;margin-top:4px">${esc(a.title)}</div>
        <div style="font-size:0.72rem;color:var(--text-secondary)">${esc(a.desc)}</div>
      </div>`;
  }).join('');

  return `
    <section class="card">
      <div class="section-title" style="margin-top:0"><span>Athlete Profile</span><span>${esc(stats.rank)}</span></div>
      <label style="display:block;font-size:0.76rem;color:var(--text-secondary);margin-bottom:4px">Player Nickname</label>
      <div style="display:flex;gap:8px;margin-bottom:12px">
        <input type="text" id="prof-nickname" class="text-input" value="${esc(state.profile.nickname)}" maxlength="30" />
        <button class="btn btn-primary" id="save-profile-btn">Save</button>
      </div>
      <div style="display:grid;gap:8px;font-size:0.84rem;color:var(--text-secondary)">
        <div><strong>Primary Role:</strong> ${esc(state.profile.role)}</div>
        <div><strong>Dominant Hand:</strong> ${esc(state.profile.dominantHand)}</div>
        <div><strong>Personal Target:</strong> ${esc(state.profile.target)}</div>
        <div><strong>Start Date:</strong> ${esc(state.profile.startDate)}</div>
      </div>
      <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;padding-top:12px;border-top:1px solid var(--border-subtle)">
        <span style="font-size:0.86rem">Sound Effects (Muted by default)</span>
        <button class="btn btn-secondary" id="toggle-sound-btn">${state.profile.soundEnabled ? '🔊 ON' : '🔇 OFF'}</button>
      </div>
    </section>

    <section class="card">
      <div class="section-title" style="margin-top:0"><span>Achievements (${state.unlockedAchievements.length}/${ACHIEVEMENTS.length})</span></div>
      <div class="ach-grid">${achHtml}</div>
    </section>

    <section class="card">
      <div class="section-title" style="margin-top:0"><span>Offline Backup & Privacy</span></div>
      <p style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:12px">
        100% offline. All data is stored locally on your device and never sent to any server.
        Note: 100% completion represents your personal development checklist — it does not guarantee selection.
      </p>
      <div style="display:grid;gap:10px">
        <button class="btn btn-secondary btn-full" id="export-json-btn">⬇ Export Backup (JSON)</button>
        <label class="btn btn-secondary btn-full" style="cursor:pointer">
          ⬆ Import Backup (JSON)
          <input type="file" id="import-json-input" accept="application/json" style="display:none" />
        </label>
        <button class="btn btn-danger btn-full" id="reset-all-btn">⚠ Reset All Progress</button>
      </div>
    </section>
  `;
}

export function openQuestModal(state, questId) {
  openQuestId = questId;
  const modal = document.getElementById('quest-modal');
  if (modal) modal.classList.add('open');
  renderQuestModal(state, questId);
}

export function closeQuestModal() {
  openQuestId = null;
  const modal = document.getElementById('quest-modal');
  if (modal) modal.classList.remove('open');
}

function renderQuestModal(state, questId) {
  const quest = QUESTS.find((q) => q.id === questId);
  if (!quest) return;
  const rec = getQuestRecord(state, questId);
  const st = getQuestStatus(state, questId);
  const pct = getQuestCompletionPct(state, quest);
  const ready = isQuestReadyForMastery(state, quest);
  const cat = CATEGORIES.find((c) => c.id === quest.category);
  const isCompleted = st === 'completed';

  const milestonesHtml = quest.milestones.map((m) => {
    const cur = Number(rec.progress?.[m.id] || 0);
    const mpct = Math.min(100, Math.round((cur / m.target) * 100));
    return `
      <div class="milestone-box">
        <div style="display:flex;justify-content:space-between;font-size:0.85rem;margin-bottom:6px">
          <strong>${esc(m.label)}</strong>
          <span style="color:var(--amber-glow);font-family:var(--font-display);font-weight:700">${cur.toLocaleString()} / ${m.target.toLocaleString()} ${esc(m.unit)}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${mpct === 100 ? 'completed' : ''}" style="width:${mpct}%"></div>
        </div>
        ${!isCompleted ? `
          <div class="inc-row">
            <button class="inc-btn" data-inc="${m.id}" data-delta="1">+1</button>
            <button class="inc-btn" data-inc="${m.id}" data-delta="5">+5</button>
            <button class="inc-btn" data-inc="${m.id}" data-delta="10">+10</button>
            <button class="inc-btn" data-custom="${m.id}">+Custom</button>
          </div>
          <div style="display:flex;gap:8px;margin-top:8px">
            <input type="number" min="0" max="${m.target}" class="text-input" id="manual-${m.id}" value="${cur}" style="padding:7px 10px;font-size:0.84rem" />
            <button class="btn btn-secondary" data-set-manual="${m.id}" style="min-height:36px;padding:6px 12px;font-size:0.78rem">Set</button>
          </div>
        ` : ''}
      </div>`;
  }).join('');

  const benchmarkHtml = quest.benchmark ? `
    <div class="milestone-box">
      <div style="font-size:0.82rem;font-weight:700;color:var(--amber-glow);margin-bottom:8px">
        📏 Fitness Benchmark (${esc(quest.benchmark.metric)} — ${esc(quest.benchmark.unit)})
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <div>
          <label style="font-size:0.72rem;color:var(--text-secondary)">Baseline</label>
          <input type="text" id="bench-base" class="text-input" placeholder="e.g. 2.10" value="${esc(rec.benchmark?.baseline || '')}" />
        </div>
        <div>
          <label style="font-size:0.72rem;color:var(--text-secondary)">Improved Result</label>
          <input type="text" id="bench-imp" class="text-input" placeholder="e.g. 1.98" value="${esc(rec.benchmark?.improved || '')}" />
        </div>
      </div>
    </div>` : '';

  const safetyMsg = quest.safety || (quest.category === 'fast_bowling'
    ? 'Fast Bowling Safety: Cumulative lifetime milestone — NOT a daily target. Progress workload gradually and stop if you feel back, side, or joint pain.'
    : 'Safety Reminder: Cumulative lifetime milestone — NOT a daily target. Count only technically correct repetitions.');

  const container = document.getElementById('quest-modal-content');
  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <span class="quest-num">QUEST #${String(quest.id).padStart(3, '0')} · ${cat.icon} ${esc(cat.name)}</span>
      <button class="btn btn-secondary" id="close-modal-btn" style="min-height:36px;padding:6px 12px">✕</button>
    </div>
    <h2 id="modal-title" style="font-family:var(--font-display);font-size:1.25rem;margin-bottom:4px">${esc(quest.title)}</h2>
    <p style="font-size:0.86rem;color:var(--text-secondary)">${esc(quest.description)} · <strong>Reward: +100 XP & +1%</strong></p>

    <div class="safety-banner">⚠ ${esc(safetyMsg)}</div>

    ${milestonesHtml}
    ${benchmarkHtml}

    <div class="milestone-box">
      <label style="display:block;font-size:0.78rem;color:var(--text-secondary);margin-bottom:4px">Training Notes & Evidence</label>
      <textarea id="quest-notes" class="text-input" rows="2" placeholder="Session notes, cues, or video/photo reference...">${esc(rec.notes || '')}</textarea>
      <label style="display:block;font-size:0.78rem;color:var(--text-secondary);margin:8px 0 4px">Optional Photo/Video Reference Description</label>
      <input type="text" id="quest-media-ref" class="text-input" placeholder="e.g. Gallery/Cricket/cover-drive-session-4.mp4" value="${esc(rec.mediaRef || '')}" />
    </div>

    ${isCompleted
      ? `<div class="card" style="border-color:var(--success);text-align:center;color:#4ADE80;font-weight:700">✓ MASTERED ON ${esc(rec.completedAt)} (+100 XP)</div>`
      : `
        <div style="display:flex;gap:8px;margin-bottom:10px">
          <button class="btn btn-secondary" id="undo-quest-btn" style="flex:1" ${(!rec.history || rec.history.length === 0) ? 'disabled' : ''}>↶ Undo Last</button>
          <button class="btn btn-secondary" id="save-notes-btn" style="flex:1">💾 Save Notes</button>
        </div>
        <button class="btn btn-primary btn-full" id="master-quest-btn" ${ready ? '' : 'disabled'}>
          ${ready ? '🏆 Confirm Quest Mastery (+100 XP)' : `Complete all milestones to unlock Mastery (${pct}%)`}
        </button>
      `
    }
    <button class="btn btn-danger btn-full" id="reset-quest-btn" style="margin-top:10px">Reset Quest Progress</button>
  `;

  // Bind modal events
  document.getElementById('close-modal-btn').onclick = () => closeQuestModal();

  container.querySelectorAll('[data-inc]').forEach((btn) => {
    btn.onclick = (e) => {
      const before = getSummaryStats(state);
      const mid = btn.dataset.inc;
      const delta = Number(btn.dataset.delta);
      const res = addQuestProgress(state, questId, mid, delta);
      triggerHaptic(12);
      playTone(state.profile.soundEnabled, 'tap');
      const rect = btn.getBoundingClientRect();
      const fx = e.clientX || (rect.left + rect.width / 2);
      const fy = e.clientY || rect.top;
      spawnFloatingText(`+${delta}`, fx, fy - 6, '#F5F3EE');
      if (res.xpGained > 0) {
        setTimeout(() => spawnFloatingText(`+${res.xpGained} XP`, fx + 22, fy - 24, '#FFB03A'), 80);
        showToast(`+${delta} logged · +${res.xpGained} XP`);
      }
      const after = getSummaryStats(state);
      if (after.level > before.level) {
        showLevelUpOverlay('LEVEL UP!', `LEVEL ${after.level}`, `Rank: ${after.rank} · Keep grinding.`, '⚡');
      }
      renderApp(state);
    };
  });

  container.querySelectorAll('[data-custom]').forEach((btn) => {
    btn.onclick = () => {
      const mid = btn.dataset.custom;
      const val = prompt('Enter technically correct reps/units to add:');
      const num = parseInt(val, 10);
      if (!isNaN(num) && num > 0) {
        const res = addQuestProgress(state, questId, mid, num);
        playTone(state.profile.soundEnabled, 'tap');
        if (res.xpGained > 0) showToast(`+${num} logged · +${res.xpGained} XP`);
        renderApp(state);
      }
    };
  });

  container.querySelectorAll('[data-set-manual]').forEach((btn) => {
    btn.onclick = () => {
      const mid = btn.dataset.setManual;
      const inp = document.getElementById(`manual-${mid}`);
      setQuestProgressManual(state, questId, mid, inp.value);
      showToast('Progress updated manually');
      renderApp(state);
    };
  });

  const saveNotes = () => {
    const r = getQuestRecord(state, questId);
    r.notes = document.getElementById('quest-notes')?.value || '';
    r.mediaRef = document.getElementById('quest-media-ref')?.value || '';
    if (quest.benchmark) {
      r.benchmark = {
        baseline: document.getElementById('bench-base')?.value || '',
        improved: document.getElementById('bench-imp')?.value || ''
      };
    }
    saveState(state);
    showToast('Notes & evidence saved');
  };

  const saveNotesBtn = document.getElementById('save-notes-btn');
  if (saveNotesBtn) saveNotesBtn.onclick = saveNotes;

  const undoBtn = document.getElementById('undo-quest-btn');
  if (undoBtn) {
    undoBtn.onclick = () => {
      if (undoLastProgress(state, questId)) {
        showToast('Last increment undone');
        renderApp(state);
      }
    };
  }

  const masterBtn = document.getElementById('master-quest-btn');
  if (masterBtn) {
    masterBtn.onclick = () => {
      saveNotes();
      if (!confirm(`Confirm Mastery of Quest #${quest.id}: "${quest.title}"?\n\nOnly confirm if you have honestly achieved the full milestone.`)) return;
      const before = getSummaryStats(state);
      const res = masterQuest(state, questId);
      if (res) {
        const after = getSummaryStats(state);
        triggerHaptic([30, 50, 60]);
        playTone(state.profile.soundEnabled, 'mastery');
        launchOrangeCelebration();
        showToast(`🏆 MASTERED! +100 XP (+1% Career)`);
        if (after.rank !== before.rank) {
          showLevelUpOverlay('RANK PROMOTION', after.rank.toUpperCase(), `${after.completedCount}/100 Quests Mastered!`, '👑');
        } else if (after.level > before.level) {
          showLevelUpOverlay('LEVEL UP!', `LEVEL ${after.level}`, `Quest #${quest.id} Mastered (+100 XP)`, '🔥');
        }
        renderApp(state);
      }
    };
  }

  const resetBtn = document.getElementById('reset-quest-btn');
  if (resetBtn) {
    resetBtn.onclick = () => {
      if (!confirm(`Reset all progress for Quest #${quest.id}? This cannot be undone.`)) return;
      resetQuest(state, questId);
      showToast('Quest progress reset');
      renderApp(state);
    };
  }
}

function bindMainEvents(state) {
  document.querySelectorAll('[data-open-quest]').forEach((el) => {
    el.onclick = () => openQuestModal(state, Number(el.dataset.openQuest));
  });

  document.querySelectorAll('[data-open-cat]').forEach((el) => {
    el.onclick = () => setTab('quests', state, el.dataset.openCat);
  });

  document.querySelectorAll('[data-cat]').forEach((el) => {
    el.onclick = () => {
      questFilterCategory = el.dataset.cat;
      renderApp(state);
    };
  });

  const searchInp = document.getElementById('quest-search');
  if (searchInp) {
    searchInp.oninput = (e) => {
      questSearch = e.target.value;
      renderApp(state);
      const nextInp = document.getElementById('quest-search');
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
      }
    };
  }

  const statusSel = document.getElementById('quest-status-filter');
  if (statusSel) statusSel.onchange = (e) => { questFilterStatus = e.target.value; renderApp(state); };

  const sortSel = document.getElementById('quest-sort');
  if (sortSel) sortSel.onchange = (e) => { questSort = e.target.value; renderApp(state); };

  const saveProfBtn = document.getElementById('save-profile-btn');
  if (saveProfBtn) {
    saveProfBtn.onclick = () => {
      const val = document.getElementById('prof-nickname').value.trim();
      if (val) {
        state.profile.nickname = val;
        saveState(state);
        showToast('Profile saved');
        renderApp(state);
      }
    };
  }

  const soundBtn = document.getElementById('toggle-sound-btn');
  if (soundBtn) {
    soundBtn.onclick = () => {
      state.profile.soundEnabled = !state.profile.soundEnabled;
      saveState(state);
      renderApp(state);
    };
  }

  const exportBtn = document.getElementById('export-json-btn');
  if (exportBtn) {
    exportBtn.onclick = () => {
      exportStateJSON(state);
      showToast('Backup JSON exported');
    };
  }

  const importInp = document.getElementById('import-json-input');
  if (importInp) {
    importInp.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = validateImportedJSON(reader.result);
          Object.assign(state, imported);
          saveState(state);
          showToast('Backup imported successfully!');
          renderApp(state);
        } catch (err) {
          alert(err.message);
        }
      };
      reader.readAsText(file);
    };
  }

  const resetAllBtn = document.getElementById('reset-all-btn');
  if (resetAllBtn) {
    resetAllBtn.onclick = () => {
      if (!confirm('WARNING: Erase ALL DOMINANT 100 progress, XP, streaks, and notes?')) return;
      if (!confirm('Are you 100% sure? Export a JSON backup first if you want to keep your data.')) return;
      const fresh = resetAllData();
      Object.assign(state, fresh);
      showToast('All data reset');
      renderApp(state);
    };
  }
}


export function triggerHaptic(pattern = 12) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch (_) {}
}

export function spawnFloatingText(text, x, y, color = '#FFB03A') {
  const el = document.createElement('div');
  el.className = 'floating-pop';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.color = color;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

export function showLevelUpOverlay(kicker, title, subtitle, icon = '🏆') {
  const overlay = document.getElementById('levelup-overlay');
  if (!overlay) return;
  document.getElementById('lu-kicker').textContent = kicker;
  document.getElementById('lu-title').textContent = title;
  document.getElementById('lu-sub').textContent = subtitle;
  document.getElementById('lu-icon').textContent = icon;
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  triggerHaptic([25, 40, 40]);
  launchOrangeCelebration();
  document.getElementById('lu-close-btn').onclick = () => {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
  };
}

export function runIntroSequence() {
  const intro = document.getElementById('intro-screen');
  if (!intro) return;
  setTimeout(() => {
    intro.classList.add('hidden');
  }, 1500);
}

export function initAmbientEmbers() {
  const canvas = document.getElementById('embers-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  const sparks = Array.from({ length: 24 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: 1 + Math.random() * 2,
    vy: 0.25 + Math.random() * 0.55,
    vx: (Math.random() - 0.5) * 0.3,
    alpha: 0.15 + Math.random() * 0.45
  }));

  function loop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of sparks) {
      s.y -= s.vy;
      s.x += s.vx;
      if (s.y < -10) {
        s.y = canvas.height + 10;
        s.x = Math.random() * canvas.width;
      }
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.r > 2 ? '#FFB03A' : '#FF6B00';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
