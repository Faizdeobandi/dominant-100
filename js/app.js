// DOMINANT 100 v2 — Application Entry Point & PWA Registration
import { loadState } from './storage.js';
import { renderApp, setTab, closeQuestModal, runIntroSequence, initAmbientEmbers, triggerHaptic } from './ui.js';

const state = loadState();

document.addEventListener('DOMContentLoaded', () => {
  runIntroSequence();
  initAmbientEmbers();

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      triggerHaptic(8);
      setTab(btn.dataset.tab, state);
    });
  });

  const modal = document.getElementById('quest-modal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeQuestModal();
    });
  }

  renderApp(state);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
    });
  }
});
