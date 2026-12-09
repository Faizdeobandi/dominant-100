// DOMINANT 100 — Application Entry Point & PWA Registration
import { loadState } from './storage.js';
import { renderApp, setTab, closeQuestModal } from './ui.js';

const state = loadState();

document.addEventListener('DOMContentLoaded', () => {
  // Bottom Navigation
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab, state));
  });

  // Close modal when clicking backdrop
  const modal = document.getElementById('quest-modal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeQuestModal();
    });
  }

  renderApp(state);

  // Register Service Worker for 100% offline PWA capability
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch((err) => {
        console.warn('Service worker registration failed:', err);
      });
    });
  }
});
