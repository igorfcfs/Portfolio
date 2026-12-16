import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';

import { useKatSound } from '@utils/kat-sound';

const Btn = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--slate);
  cursor: pointer;
  transition: color 0.2s;

  &:hover {
    color: var(--lightest-slate);
  }

  &:focus-visible {
    outline: 2px solid var(--kat-pink);
    outline-offset: 2px;
  }

  svg {
    width: 18px;
    height: 18px;
  }

  /* the small badge beside Kat when the chat is closed */
  &.badge {
    position: absolute;
    bottom: 2px;
    right: 100px;
    width: 28px;
    height: 28px;
    padding: 0;
    background: var(--light-navy);
    border: 1px solid var(--kat-pink);
    color: var(--kat-ink);
    box-shadow: 0 4px 12px var(--navy-shadow);

    svg {
      width: 15px;
      height: 15px;
    }
  }
`;

const SpeakerIcon = ({ muted }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
    {muted ? (
      <>
        <line x1="23" y1="9" x2="17" y2="15" />
        <line x1="17" y1="9" x2="23" y2="15" />
      </>
    ) : (
      <>
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
      </>
    )}
  </svg>
);

SpeakerIcon.propTypes = { muted: PropTypes.bool.isRequired };

// Mute / unmute Kat's sounds. Hidden when her clips do not play at all.
const KatSoundToggle = ({ className, labelOn, labelOff }) => {
  const [on, setOn] = useKatSound();
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    setAnimated(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }, []);

  if (!animated) {
    return null;
  }
  return (
    <Btn type="button" className={className} onClick={() => setOn(!on)} aria-label={on ? labelOff : labelOn}>
      <SpeakerIcon muted={!on} />
    </Btn>
  );
};

KatSoundToggle.propTypes = {
  className: PropTypes.string,
  // labelOn: the label while she is muted (turns sound on); labelOff: while she makes sound.
  labelOn: PropTypes.string.isRequired,
  labelOff: PropTypes.string.isRequired,
};

KatSoundToggle.defaultProps = { className: undefined };

export default KatSoundToggle;
