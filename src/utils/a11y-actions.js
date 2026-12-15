import { announce, getA11y, setPrefs } from './a11y-store';
import { isSpeakingKind, speak, stopSpeaking } from './speech';
import { currentSection, describeSection } from './describe';

/**
 * The audio description actions shared by the keyboard shortcuts
 * (a11y-layer.js) and the accessibility panel (a11y-panel.js). Same behavior
 * as AHI's features/a11y/hooks.ts (see speech.js for the source and license).
 */

/** Event the chat listens to (chat-bot.js): open it, or focus its field when open. */
export const OPEN_CHAT_EVENT = 'a11y:open-chat';

export const openChat = () => window.dispatchEvent(new Event(OPEN_CHAT_EVENT));

export const say = (text, locale, kind = null) => {
  const { speechRate } = getA11y();
  speak(text, { locale, rate: speechRate, interrupt: true, kind });
};

/** Turns audio description on or off and says so in both channels (voice and screen reader). */
export function toggleAudioDescription(intl) {
  const on = !getA11y().speechOn;
  setPrefs({ speechOn: on });
  const text = intl.formatMessage({ id: on ? 'a11y_speech_on_said' : 'a11y_speech_off_said' });
  announce(text);
  if (on) {
    say(text, intl.locale);
  } else {
    stopSpeaking();
  }
}

/**
 * Describes the current section aloud. A second press while that description
 * is still playing stops it; any other speech (a section announcement, Kat's
 * answer) is replaced by the description instead.
 */
export function describeNow(intl) {
  if (isSpeakingKind('describe')) {
    stopSpeaking();
    return;
  }
  const el = currentSection();
  if (el) {
    say(describeSection(el, intl), intl.locale, 'describe');
  }
}
