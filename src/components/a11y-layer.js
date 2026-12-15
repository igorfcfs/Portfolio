import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useIntl, navigate } from 'gatsby-plugin-intl';
import { usePrefersReducedMotion } from '@hooks';
import { getA11y, setPanelOpen, useA11y } from '@utils/a11y-store';
import { speechSupported, stopSpeaking, isSpeaking } from '@utils/speech';
import { SECTION_IDS, currentSection, describeSection } from '@utils/describe';
import { describeNow, openChat, say, toggleAudioDescription } from '@utils/a11y-actions';
import A11yPanel from './a11y-panel';

/**
 * Keyboard navigation and audio description for the whole site: global
 * shortcuts, a polite live region, spoken section changes while audio
 * description is on, one voice per language, and the settings panel.
 *
 * Adapted from AHI, Astronaut Health Intelligence (NASA Space Apps 2026):
 * app/shortcuts.tsx, features/a11y/A11yLayer.tsx, hooks.ts and
 * languageSpeech.ts in frontend/web/src of
 * https://github.com/lucaspalharesbarbosa/astronaut-health-intelligence-platform
 * (MIT License, Copyright (c) 2026 Lucas Palhares Barbosa). The shortcuts map
 * to the portfolio's sections and to Kat's chat instead of the crew and alerts.
 */

/** Pause before speaking after a cancel: some engines drop an utterance queued in the same tick. */
const SPEAK_DELAY_MS = 150;
/** A section must stay current this long before it is announced (skips sections passed while scrolling). */
const SETTLE_MS = 700;

const isTyping = el => {
  if (!el) {
    return false;
  }
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

/** Named blocks of <main>, in page order (sections and sub-sections like certifications). */
const namedBlocks = () =>
  Array.from(document.querySelectorAll('main > *')).filter(
    el => el.id === 'hero' || el.querySelector('h2, h3'),
  );

/** Moves keyboard focus to the section's heading (focusable just for this) and scrolls to it. */
function focusSection(el, reducedMotion) {
  const target = el.querySelector('h1, h2, h3') || el;
  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
  }
  target.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
}

/**
 * Visually hidden live region. The text is cleared first and set a moment
 * later, so a screen reader reads it even when the same sentence repeats.
 */
const LiveRegion = () => {
  const msg = useA11y(s => s.live);
  const [text, setText] = useState('');
  useEffect(() => {
    if (!msg.n) {
      return undefined;
    }
    const clear = setTimeout(() => setText(''), 0);
    const show = setTimeout(() => setText(msg.text), 80);
    return () => {
      clearTimeout(clear);
      clearTimeout(show);
    };
  }, [msg]);
  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {text}
    </div>
  );
};

function useGlobalShortcuts(intl, reducedMotion, chatEnabled) {
  useEffect(() => {
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) {
        return;
      }
      if (e.key === 'Escape') {
        if (isSpeaking()) {
          stopSpeaking();
        }
        return;
      }
      // A dialog (this panel, the gallery, the chat) and the open mobile menu
      // (it sets body.blur) own the keyboard; Esc above still stops the voice.
      if (
        e.defaultPrevented ||
        document.querySelector('[aria-modal="true"]') ||
        document.body.classList.contains('blur') ||
        (e.target && e.target.closest && e.target.closest('[role="dialog"]'))
      ) {
        return;
      }
      const key = e.key;
      if (key === '?') {
        e.preventDefault();
        setPanelOpen(true);
        return;
      }
      if (key === 'd' || key === 'D') {
        e.preventDefault();
        if (e.shiftKey) {
          toggleAudioDescription(intl);
        } else {
          describeNow(intl);
        }
        return;
      }
      if ((key === 'c' || key === 'C') && chatEnabled) {
        e.preventDefault();
        openChat();
        return;
      }
      if (/^[0-6]$/.test(key)) {
        const id = SECTION_IDS[Number(key)];
        const el = document.getElementById(id);
        e.preventDefault();
        if (el) {
          focusSection(el, reducedMotion);
        } else {
          // Archive, blog: go to the section on the home page.
          navigate(`/#${id}`);
        }
        return;
      }
      if (key === 'j' || key === 'J' || key === 'k' || key === 'K') {
        const blocks = namedBlocks();
        if (!blocks.length) {
          return;
        }
        e.preventDefault();
        const here = blocks.indexOf(currentSection());
        const step = key === 'j' || key === 'J' ? 1 : -1;
        const next = blocks[Math.min(blocks.length - 1, Math.max(0, here + step))];
        focusSection(next, reducedMotion);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [intl, reducedMotion, chatEnabled]);
}

/** While audio description is on, says the name and the images of each section the reader settles on. */
function useSectionNarration(intl, speechOn) {
  useEffect(() => {
    if (!speechOn || !speechSupported()) {
      return undefined;
    }
    let last = currentSection();
    let frame = 0;
    let timer = 0;
    const check = () => {
      frame = 0;
      const el = currentSection();
      if (!el || el === last) {
        clearTimeout(timer);
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (currentSection() !== el) {
          return;
        }
        last = el;
        say(describeSection(el, intl, { withText: false }), intl.locale);
      }, SETTLE_MS);
    };
    const onScroll = () => {
      if (!frame) {
        frame = requestAnimationFrame(check);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [intl, speechOn]);
}

/** Last locale seen by any mount of the layer (Gatsby remounts it on navigation). */
let lastLocale = null;

/**
 * One voice at a time across a language change: the old language stops at
 * once and, with audio description on, one short sentence in the new one says
 * so. (A page change stops the voice too: the layer unmounts with the page.)
 */
function useOneVoice(intl) {
  useEffect(() => {
    const changed = lastLocale !== null && lastLocale !== intl.locale;
    lastLocale = intl.locale;
    if (!changed) {
      return undefined;
    }
    stopSpeaking();
    if (!getA11y().speechOn) {
      return undefined;
    }
    const t = setTimeout(
      () => say(intl.formatMessage({ id: 'a11y_language_changed' }), intl.locale),
      SPEAK_DELAY_MS,
    );
    return () => clearTimeout(t);
  }, [intl.locale]);
}

const A11yLayer = ({ chatEnabled }) => {
  const intl = useIntl();
  const reducedMotion = usePrefersReducedMotion();
  const speechOn = useA11y(s => s.speechOn);
  useGlobalShortcuts(intl, reducedMotion, chatEnabled);
  useSectionNarration(intl, speechOn);
  useOneVoice(intl);
  // Leaving the page mid-sentence must not keep talking (Chrome keeps the queue).
  useEffect(() => () => stopSpeaking(), []);
  return (
    <>
      <LiveRegion />
      <A11yPanel chatEnabled={chatEnabled} />
    </>
  );
};

A11yLayer.propTypes = {
  chatEnabled: PropTypes.bool,
};

export default A11yLayer;
