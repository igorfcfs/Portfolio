import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { createPortal } from 'react-dom';
import styled from 'styled-components';
import { useIntl } from 'gatsby-plugin-intl';
import { MAX_RATE, MIN_RATE, setPanelOpen, setPrefs, useA11y } from '@utils/a11y-store';
import {
  resolveVoice,
  speak,
  speechSupported,
  stopSpeaking,
  voiceGender,
  voicesFor,
} from '@utils/speech';
import { trapTab } from '@utils/focus-trap';
import { describeNow, toggleAudioDescription } from '@utils/a11y-actions';

/**
 * Accessibility panel: audio description on/off, voice speed, "describe this
 * section", and the list of keyboard shortcuts. Opened by the button in the
 * nav or by the ? key. Modal: focus is trapped inside, Esc closes and focus
 * goes back to what opened it.
 *
 * Adapted from AHI, Astronaut Health Intelligence (NASA Space Apps 2026),
 * frontend/web/src/features/a11y/A11ySettings.tsx and the shortcuts sheet in
 * app/shortcuts.tsx, https://github.com/lucaspalharesbarbosa/astronaut-health-intelligence-platform
 * (MIT License, Copyright (c) 2026 Lucas Palhares Barbosa).
 */

const StyledOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100001; /* above the nav, the chat and the image gallery */
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: var(--lightbox-bg);
`;

const StyledDialog = styled.div`
  position: relative;
  width: min(520px, 100%);
  max-height: calc(100vh - 32px);
  overflow-y: auto;
  padding: 24px;
  border: 1px solid var(--lightest-navy);
  border-radius: var(--border-radius);
  background: var(--light-navy);
  box-shadow: 0 10px 30px -15px var(--navy-shadow);
  color: var(--slate);
  font-size: var(--fz-md);

  &:focus {
    outline: none;
  }

  h2 {
    margin: 0 40px 4px 0;
    color: var(--lightest-slate);
    font-size: var(--fz-xxl);
  }

  h3 {
    margin: 22px 0 10px;
    color: var(--lightest-slate);
    font-family: var(--font-mono);
    font-size: var(--fz-sm);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  p {
    margin: 0 0 10px;
  }

  .note {
    font-size: var(--fz-sm);
  }

  .close {
    ${({ theme }) => theme.mixins.flexCenter};
    position: absolute;
    top: 16px;
    right: 16px;
    width: 40px;
    height: 40px;
    border: 1px solid var(--lightest-navy);
    border-radius: 50%;
    background: transparent;
    color: var(--lightest-slate);
    font-size: 22px;
    line-height: 1;
    cursor: pointer;

    &:hover {
      border-color: var(--accent);
    }
  }

  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 12px;
  }

  .label {
    color: var(--lightest-slate);
  }

  .hint {
    display: block;
    margin-top: 2px;
    font-size: var(--fz-sm);
  }

  /* role="switch": the track shows the state, the text says it too. */
  .switch {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    border: 1px solid var(--lightest-navy);
    border-radius: 999px;
    background: transparent;
    color: var(--lightest-slate);
    font-family: var(--font-mono);
    font-size: var(--fz-sm);
    cursor: pointer;

    .track {
      position: relative;
      width: 34px;
      height: 18px;
      border: 2px solid var(--slate);
      border-radius: 999px;
      transition: var(--transition);
    }
    .track::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--slate);
      transition: var(--transition);
    }
    &[aria-checked='true'] .track {
      border-color: var(--accent);
      background: var(--accent-tint-30);
    }
    &[aria-checked='true'] .track::after {
      left: 18px;
      background: var(--accent);
    }
    &:hover {
      border-color: var(--accent);
    }
  }

  select {
    max-width: 230px;
    padding: 6px 10px;
    border: 1px solid var(--lightest-navy);
    border-radius: 6px;
    background: var(--light-navy);
    color: var(--lightest-slate);
    font-family: var(--font-mono);
    font-size: var(--fz-sm);

    &:hover {
      border-color: var(--accent);
    }
  }

  option,
  optgroup {
    background: var(--light-navy);
    color: var(--lightest-slate);
  }

  .voice-note {
    margin: -4px 0 12px;
    font-size: var(--fz-sm);
  }

  input[type='range'] {
    width: 160px;
    accent-color: var(--accent);
    /* The global input:focus rule removes the outline: put the ring back. */
    &:focus-visible {
      outline: 2px dashed var(--accent);
      outline-offset: 4px;
    }
  }

  output {
    min-width: 3.5em;
    color: var(--lightest-slate);
    font-family: var(--font-mono);
    font-size: var(--fz-sm);
    text-align: right;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 4px 0 12px;
  }

  .action {
    ${({ theme }) => theme.mixins.smallButton};
    color: var(--lightest-slate);
  }

  ul.keys {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  ul.keys li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 8px;
    border-radius: 6px;
    font-size: var(--fz-sm);
  }

  ul.keys li:nth-child(odd) {
    background: var(--surface-tint);
  }

  .kbds {
    display: flex;
    flex-shrink: 0;
    gap: 4px;
  }

  kbd {
    min-width: 26px;
    padding: 2px 7px;
    border: 1px solid var(--lightest-navy);
    border-bottom-width: 2px;
    border-radius: 5px;
    color: var(--lightest-slate);
    font-family: var(--font-mono);
    font-size: var(--fz-xs);
    text-align: center;
  }

  @media (prefers-reduced-motion: reduce) {
    .switch .track,
    .switch .track::after {
      transition: none;
    }
  }
`;

const A11yPanel = ({ chatEnabled }) => {
  const intl = useIntl();
  const t = id => intl.formatMessage({ id });
  const open = useA11y(s => s.panelOpen);
  const speechOn = useA11y(s => s.speechOn);
  const rate = useA11y(s => s.speechRate);
  const voiceStyle = useA11y(s => s.voiceStyle);
  const ref = useRef(null);

  // The browser loads its voices asynchronously (Chrome fires voiceschanged).
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    if (!open || !speechSupported()) {
      return undefined;
    }
    const update = () => setVoices(voicesFor(intl.locale));
    update();
    const synth = window.speechSynthesis;
    // Guarded: a speechSynthesis that isn't an EventTarget must not break the panel.
    if (typeof synth.addEventListener !== 'function') {
      return undefined;
    }
    synth.addEventListener('voiceschanged', update);
    return () => synth.removeEventListener('voiceschanged', update);
  }, [open, intl.locale]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    // Focus goes back to whatever opened the panel (nav button, or the page for "?").
    const opener = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (ref.current) {
      ref.current.focus();
    }
    const onKey = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPanelOpen(false);
      } else {
        trapTab(e, ref.current);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (opener && opener !== document.body && document.contains(opener) && opener.focus) {
        opener.focus();
      }
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const supported = speechSupported();
  const named = voices.some(v => v.name === voiceStyle);
  const selectValue = named ? voiceStyle : voiceStyle === 'male' ? 'male' : 'female';
  const inUse = voices.length ? resolveVoice(intl.locale, voiceStyle) : null;
  let voiceNote = '';
  if (inUse) {
    const wanted = named ? null : selectValue;
    const missing = wanted && voiceGender(inUse) !== wanted;
    let id = 'a11y_voice_in_use';
    if (missing) {
      id = wanted === 'male' ? 'a11y_voice_no_male' : 'a11y_voice_no_female';
    }
    voiceNote = intl.formatMessage({ id }, { name: inUse.name });
  }
  const chooseVoice = style => {
    setPrefs({ voiceStyle: style });
    // A short sample, so the choice is heard right away.
    speak(t('a11y_voice_sample'), { locale: intl.locale, rate, interrupt: true });
  };
  const shortcuts = [
    { keys: ['Tab'], label: 'a11y_key_tab' },
    { keys: ['0'], label: 'a11y_key_top' },
    { keys: ['1', '…', '6'], label: 'a11y_key_sections' },
    { keys: ['J', 'K'], label: 'a11y_key_next' },
    ...(chatEnabled ? [{ keys: ['C'], label: 'a11y_key_chat' }] : []),
    { keys: ['D'], label: 'a11y_key_describe' },
    { keys: ['Shift', 'D'], label: 'a11y_key_toggle' },
    { keys: ['Esc'], label: 'a11y_key_esc' },
    { keys: ['?'], label: 'a11y_key_help' },
  ];

  return createPortal(
    <StyledOverlay onClick={e => e.target === e.currentTarget && setPanelOpen(false)}>
      <StyledDialog
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="a11y-panel-title"
      >
        <h2 id="a11y-panel-title">{t('a11y_title')}</h2>
        <button
          type="button"
          className="close"
          aria-label={t('a11y_close')}
          onClick={() => setPanelOpen(false)}
        >
          ×
        </button>

        <h3>{t('a11y_audio_heading')}</h3>
        {supported ? (
          <>
            <div className="row">
              <span>
                <span className="label" id="a11y-speech-label">
                  {t('a11y_speech_label')}
                </span>
                <span className="hint" id="a11y-speech-hint">
                  {t('a11y_speech_hint')}
                </span>
              </span>
              <button
                type="button"
                role="switch"
                className="switch"
                aria-checked={speechOn}
                aria-labelledby="a11y-speech-label"
                aria-describedby="a11y-speech-hint"
                onClick={() => toggleAudioDescription(intl)}
              >
                <span className="track" aria-hidden="true" />
                {t(speechOn ? 'a11y_on' : 'a11y_off')}
              </button>
            </div>
            <div className="row">
              <label className="label" htmlFor="a11y-voice">
                {t('a11y_voice_style')}
              </label>
              <select
                id="a11y-voice"
                value={selectValue}
                aria-describedby={voiceNote ? 'a11y-voice-note' : undefined}
                onChange={e => chooseVoice(e.target.value)}
              >
                <option value="female">{t('a11y_voice_female')}</option>
                <option value="male">{t('a11y_voice_male')}</option>
                {voices.length > 0 && (
                  <optgroup label={t('a11y_voice_browser')}>
                    {voices.map(v => (
                      <option key={v.name} value={v.name}>
                        {v.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
            {voiceNote && (
              <p className="voice-note" id="a11y-voice-note">
                {voiceNote}
              </p>
            )}
            <div className="row">
              <label className="label" htmlFor="a11y-rate">
                {t('a11y_rate')}
              </label>
              <span className="row" style={{ margin: 0 }}>
                <input
                  id="a11y-rate"
                  type="range"
                  min={MIN_RATE}
                  max={MAX_RATE}
                  step={0.1}
                  value={rate}
                  aria-valuetext={intl.formatMessage(
                    { id: 'a11y_rate_value' },
                    { rate: intl.formatNumber(rate) },
                  )}
                  onChange={e => setPrefs({ speechRate: Number(e.target.value) })}
                />
                <output htmlFor="a11y-rate">
                  {intl.formatMessage({ id: 'a11y_rate_value' }, { rate: intl.formatNumber(rate) })}
                </output>
              </span>
            </div>
            <div className="actions">
              <button
                type="button"
                className="action"
                onClick={() => {
                  // The panel covers the page: describe the section behind it.
                  setPanelOpen(false);
                  stopSpeaking();
                  describeNow(intl);
                }}
              >
                {t('a11y_describe_now')}
              </button>
              <button type="button" className="action" onClick={stopSpeaking}>
                {t('a11y_stop')}
              </button>
            </div>
            <p className="note">{t('a11y_voice_note')}</p>
          </>
        ) : (
          <p className="note">{t('a11y_no_speech')}</p>
        )}

        <h3>{t('a11y_keys_heading')}</h3>
        <ul className="keys">
          {shortcuts.map(s => (
            <li key={s.label}>
              <span>{t(s.label)}</span>
              <span className="kbds">
                {s.keys.map(k =>
                  k === '…' ? (
                    <span key={k} aria-hidden="true">
                      …
                    </span>
                  ) : (
                    <kbd key={k}>{k === 'Shift' ? t('a11y_key_shift') : k}</kbd>
                  ),
                )}
              </span>
            </li>
          ))}
        </ul>
        <p className="note" style={{ marginTop: 10 }}>
          {t('a11y_typing_note')}
        </p>
      </StyledDialog>
    </StyledOverlay>,
    document.body,
  );
};

A11yPanel.propTypes = {
  chatEnabled: PropTypes.bool,
};

export default A11yPanel;
