import { useSyncExternalStore } from 'react';
import { DEFAULT_VOICE_STYLE, setVoiceStyle } from './speech';

/**
 * Accessibility preferences (audio description on/off, voice speed) and the
 * text of the site-wide live region. A tiny external store read with React's
 * useSyncExternalStore, so the chat, the lightbox and the settings dialog share
 * it without a provider. Preferences persist in localStorage; every access is
 * wrapped in try/catch (private windows and blocked storage must not break the
 * site).
 *
 * Adapted from AHI, Astronaut Health Intelligence (NASA Space Apps 2026),
 * frontend/web/src/features/a11y/settings.ts,
 * https://github.com/lucaspalharesbarbosa/astronaut-health-intelligence-platform
 * (MIT License, Copyright (c) 2026 Lucas Palhares Barbosa). Changes: plain JS
 * store instead of zustand, no alarm sounds (the portfolio has no alerts).
 */

const KEY = 'igor.a11y.v1';

export const MIN_RATE = 0.6;
export const MAX_RATE = 1.6;

export const DEFAULT_PREFS = { speechOn: false, speechRate: 1, voiceStyle: DEFAULT_VOICE_STYLE };

export function parsePrefs(raw) {
  if (!raw) {
    return DEFAULT_PREFS;
  }
  try {
    const p = JSON.parse(raw) || {};
    const rate =
      typeof p.speechRate === 'number' && Number.isFinite(p.speechRate)
        ? Math.min(MAX_RATE, Math.max(MIN_RATE, p.speechRate))
        : DEFAULT_PREFS.speechRate;
    // 'female' (default), 'male', or the name of one voice chosen in the panel.
    const style =
      typeof p.voiceStyle === 'string' && p.voiceStyle && p.voiceStyle.length <= 120
        ? p.voiceStyle
        : DEFAULT_PREFS.voiceStyle;
    return { speechOn: p.speechOn === true, speechRate: rate, voiceStyle: style };
  } catch {
    return DEFAULT_PREFS;
  }
}

function load() {
  try {
    return parsePrefs(window.localStorage.getItem(KEY));
  } catch {
    return DEFAULT_PREFS;
  }
}

function save({ speechOn, speechRate, voiceStyle }) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ speechOn, speechRate, voiceStyle }));
  } catch {
    // storage unavailable: preferences simply do not persist
  }
}

const SERVER_STATE = { ...DEFAULT_PREFS, panelOpen: false, live: { text: '', n: 0 } };

let state = SERVER_STATE;
let loaded = false;
const listeners = new Set();

const ensureLoaded = () => {
  if (!loaded && typeof window !== 'undefined') {
    loaded = true;
    state = { ...state, ...load() };
    setVoiceStyle(state.voiceStyle);
  }
};

export function getA11y() {
  ensureLoaded();
  return state;
}

function set(patch) {
  ensureLoaded();
  state = { ...state, ...patch };
  listeners.forEach(fn => fn());
}

export function setPrefs(patch) {
  set(patch);
  setVoiceStyle(state.voiceStyle);
  save(state);
}

export const setPanelOpen = panelOpen => set({ panelOpen });

/** Sends `text` to the polite live region; the counter re-announces the same text. */
export const announce = text => set({ live: { text, n: state.live.n + 1 } });

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Reads one slice of the store, e.g. useA11y(s => s.speechOn). */
export function useA11y(selector) {
  return useSyncExternalStore(
    subscribe,
    () => selector(getA11y()),
    () => selector(SERVER_STATE),
  );
}
