/**
 * Audio description voice: a thin wrapper over the browser speech synthesis
 * (Web Speech API). No network, no audio files, nothing leaves the browser.
 *
 * Adapted from the accessibility layer of AHI, Astronaut Health Intelligence
 * (NASA Space Apps 2026), frontend/web/src/features/a11y/speech.ts,
 * https://github.com/lucaspalharesbarbosa/astronaut-health-intelligence-platform
 * (MIT License, Copyright (c) 2026 Lucas Palhares Barbosa). Changes: plain JS,
 * the voice follows the site locale (en, pt, es, zh) instead of the app's i18n,
 * and Chinese sentence ends split long text too.
 */

/** Site locale -> BCP 47 tag of the preferred voice. */
export const SPEECH_LANG = { en: 'en-US', pt: 'pt-BR', es: 'es-ES', zh: 'zh-CN' };

export const speechTag = locale => SPEECH_LANG[locale] || SPEECH_LANG.en;

export function speechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

/**
 * Splits text at sentence ends into chunks of at most `max` characters (a
 * longer sentence stays whole): some browsers stop a long utterance midway.
 */
export function chunkForSpeech(text, max = 220) {
  // A capturing split instead of a lookbehind (older Safari can't parse
  // lookbehind): odd items are the sentence ends, glued back to their text.
  // "Node.js" or "3.5" stay whole, since a Latin sentence end needs a space.
  const parts = String(text)
    .replace(/\s+/g, ' ')
    .trim()
    .split(/([.!?]+\s|[。！？]+)/);
  const sentences = [];
  for (let i = 0; i < parts.length; i += 2) {
    const s = (parts[i] + (parts[i + 1] || '')).trim();
    if (s) {
      sentences.push(s);
    }
  }
  const out = [];
  let cur = '';
  sentences.forEach(s => {
    if (cur && cur.length + 1 + s.length > max) {
      out.push(cur);
      cur = s;
    } else {
      cur = cur ? `${cur} ${s}` : s;
    }
  });
  if (cur) {
    out.push(cur);
  }
  return out;
}

/*
 * Voice style. The Web Speech API says nothing about a voice's gender, so it
 * is read from the voice's name: an explicit word ("Female", "男") first, then
 * the names the main systems give their voices (Windows, macOS/iOS, Android
 * and Chrome's Google voices) for en, pt, es and zh. A voice that matches
 * neither list is "unknown" and is only used when nothing else fits.
 */
const FEMALE_WORD = /\bfemale\b|feminin|femenin|女/i;
const MALE_WORD = /\bmale\b|masculin|男/i;
const FEMALE_NAMES = new RegExp(
  `\\b(${[
    'Samantha',
    'Victoria',
    'Karen',
    'Moira',
    'Tessa',
    'Fiona',
    'Veena',
    'Allison',
    'Ava',
    'Susan',
    'Serena',
    'Kate',
    'Zira',
    'Hazel',
    'Heera',
    'Aria',
    'Jenny',
    'Michelle',
    'Emma',
    'Libby',
    'Sonia',
    'Natasha',
    'Clara',
    'Ana',
    'Luciana',
    'Francisca',
    'Maria',
    'Helena',
    'Thalita',
    'Leila',
    'Fernanda',
    'Joana',
    'Catarina',
    'Raquel',
    'Monica',
    'Mónica',
    'Paulina',
    'Marisol',
    'Elvira',
    'Laura',
    'Lucia',
    'Lucía',
    'Sabina',
    'Dalia',
    'Paloma',
    'Esperanza',
    'Elena',
    'Huihui',
    'Yaoyao',
    'Xiaoxiao',
    'Xiaoyi',
    'Xiaohan',
    'Xiaomo',
    'Xiaorui',
    'Xiaoxuan',
    'Xiaoyan',
    'Tingting',
    'Ting-Ting',
    'Lili',
    'Meijia',
    'Mei-Jia',
    'Linlin',
    'Sinji',
    'Flo',
    'Sandy',
    'Shelley',
    'Grandma',
  ].join('|')})\\b`,
  'i',
);
const MALE_NAMES = new RegExp(
  `\\b(${[
    'David',
    'Mark',
    'Guy',
    'George',
    'Ryan',
    'Christopher',
    'Eric',
    'Roger',
    'Steffan',
    'Daniel',
    'Alex',
    'Fred',
    'Aaron',
    'Arthur',
    'Gordon',
    'Oliver',
    'Rishi',
    'Thomas',
    'Felipe',
    'Antonio',
    'Duarte',
    'Fabio',
    'Julio',
    'Humberto',
    'Valerio',
    'Jorge',
    'Juan',
    'Diego',
    'Pablo',
    'Alvaro',
    'Álvaro',
    'Raul',
    'Raúl',
    'Gonzalo',
    'Carlos',
    'Kangkang',
    'Yunxi',
    'Yunjian',
    'Yunyang',
    'Yunfeng',
    'Yunhao',
    'Yunye',
    'Yunze',
    'Zhiwei',
    'Li-mu',
    'Reed',
    'Rocko',
    'Eddy',
    'Grandpa',
  ].join('|')})\\b`,
  'i',
);
// Chrome's own online voices carry no person's name; these are female.
const GOOGLE_FEMALE = /^Google (US English|português do Brasil|español|普通话|國語|粤語)/i;

/** 'female', 'male' or 'unknown', guessed from the voice's name. */
export function voiceGender(voice) {
  const name = (voice && voice.name) || '';
  if (FEMALE_WORD.test(name)) {
    return 'female';
  }
  if (MALE_WORD.test(name)) {
    return 'male';
  }
  if (FEMALE_NAMES.test(name) || GOOGLE_FEMALE.test(name)) {
    return 'female';
  }
  if (MALE_NAMES.test(name)) {
    return 'male';
  }
  return 'unknown';
}

const norm = l => (l || '').replace('_', '-').toLowerCase();

/** Voices of the locale's language: the exact tag (pt-BR) first, then the same language (pt-PT). */
export function voicesFor(locale) {
  if (!speechSupported()) {
    return [];
  }
  const tag = speechTag(locale).toLowerCase();
  const prefix = tag.split('-')[0];
  const voices = window.speechSynthesis.getVoices();
  const exact = voices.filter(v => norm(v.lang) === tag);
  const same = voices.filter(v => norm(v.lang) !== tag && norm(v.lang).startsWith(prefix));
  return [...exact, ...same];
}

/** Default style: a female voice (Igor's choice), switchable in the accessibility panel. */
export const DEFAULT_VOICE_STYLE = 'female';
let voiceStyle = DEFAULT_VOICE_STYLE;

/** 'female', 'male', or the name of one voice picked in the panel. */
export const setVoiceStyle = style => {
  voiceStyle = style || DEFAULT_VOICE_STYLE;
};

/**
 * The voice that will speak in this locale: the voice picked by name, else
 * the first voice of the wanted gender (local voices first, they start
 * faster), else the language's first voice. null = the browser's default.
 */
export function resolveVoice(locale, style = voiceStyle) {
  const list = voicesFor(locale);
  if (!list.length) {
    return null;
  }
  const named = list.find(v => v.name === style);
  if (named) {
    return named;
  }
  const gender = style === 'male' ? 'male' : 'female';
  const ofGender = list.filter(v => voiceGender(v) === gender);
  return ofGender.find(v => v.localService) || ofGender[0] || list[0];
}

/** What is being said now ('describe', 'narration', ...), or null. */
let currentKind = null;

/** True while speech of that kind (from speak's `kind`) is still playing. */
export const isSpeakingKind = kind => currentKind === kind && isSpeaking();

/**
 * Speaks `text` in the locale's language. `interrupt` cancels whatever is
 * being said first; otherwise the text is queued after the current speech.
 * `kind` labels it, so a second press of a key can stop its own speech only.
 */
export function speak(text, { locale = 'en', rate = 1, interrupt = false, kind = null } = {}) {
  if (!speechSupported() || !text || !String(text).trim()) {
    return;
  }
  const synth = window.speechSynthesis;
  if (interrupt) {
    synth.cancel();
  }
  currentKind = kind;
  const tag = speechTag(locale);
  const voice = resolveVoice(locale);
  const chunks = chunkForSpeech(text);
  chunks.forEach((chunk, i) => {
    const u = new window.SpeechSynthesisUtterance(chunk);
    if (i === chunks.length - 1) {
      u.onend = () => {
        if (currentKind === kind) {
          currentKind = null;
        }
      };
    }
    u.lang = voice ? voice.lang : tag;
    if (voice) {
      u.voice = voice;
    }
    u.rate = rate;
    synth.speak(u);
  });
}

export function stopSpeaking() {
  currentKind = null;
  if (speechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function isSpeaking() {
  return speechSupported() && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
}
