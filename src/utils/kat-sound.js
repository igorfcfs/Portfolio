import { useEffect, useState } from 'react';

// Whether Kat's clips may make sound. On by default; the visitor can mute
// her, and the choice is remembered.
const KEY = 'kat-sound';
const listeners = new Set();
let on = true;

if (typeof window !== 'undefined') {
  try {
    on = window.localStorage.getItem(KEY) !== 'off';
  } catch (e) {
    // storage blocked: keep the default for this visit
  }
}

export const isKatSoundOn = () => on;

export const setKatSound = value => {
  on = value;
  try {
    window.localStorage.setItem(KEY, value ? 'on' : 'off');
  } catch (e) {
    // storage blocked: the choice lasts for this visit only
  }
  listeners.forEach(fn => fn(value));
};

export const subscribeKatSound = fn => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

// Browsers only allow sound after the visitor has interacted with the page.
// Where they cannot say (older Safari), try and let play() refuse.
export const canKatSpeak = () =>
  on &&
  (typeof navigator === 'undefined' ||
    !navigator.userActivation ||
    navigator.userActivation.hasBeenActive);

export const useKatSound = () => {
  // Server and first client render agree on "on"; the real value follows.
  const [value, setValue] = useState(true);
  useEffect(() => {
    setValue(on);
    return subscribeKatSound(setValue);
  }, []);
  return [value, setKatSound];
};
