import { DEFAULT_SETTINGS } from './defaults.js';

const SETTINGS_KEY = 'reelclipper.settings.v1';
const PROJECT_KEY = 'reelclipper.project.v1';

export function loadSettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      const s = { ...DEFAULT_SETTINGS, ...raw };
      if (!Array.isArray(s.rankColors) || s.rankColors.length < 12) s.rankColors = DEFAULT_SETTINGS.rankColors;
      return s;
    }
  } catch { /* ignore */ }
  return DEFAULT_SETTINGS;
}

export function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export function loadProject() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROJECT_KEY) || 'null');
    if (raw && Array.isArray(raw.clips) && Array.isArray(raw.files)) return raw;
  } catch { /* ignore */ }
  return { clips: [], files: [] };
}

export function saveProject(p) {
  try { localStorage.setItem(PROJECT_KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

export function clearProject() {
  try { localStorage.removeItem(PROJECT_KEY); } catch { /* ignore */ }
}
