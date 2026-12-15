import React from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { useIntl } from 'gatsby-plugin-intl';
import { setPanelOpen, useA11y } from '@utils/a11y-store';

// Same shape as the theme toggle next to it.
const StyledButton = styled.button`
  ${({ theme }) => theme.mixins.flexCenter};
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: transparent;
  color: var(--accent);
  border: 1px solid var(--lightest-navy);
  transition: var(--transition);
  cursor: pointer;

  svg {
    width: 22px;
    height: 22px;
  }

  &.is-on {
    border-color: var(--accent);
    background: var(--accent-tint);
  }

  &:hover,
  &:focus-visible {
    outline: 0;
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-tint);
  }
`;

/** Opens the accessibility panel (audio description and keyboard shortcuts). Highlighted while audio description is on. */
const A11yButton = ({ className, style }) => {
  const intl = useIntl();
  const speechOn = useA11y(s => s.speechOn);
  const label = intl.formatMessage({ id: speechOn ? 'a11y_open_speech_on' : 'a11y_open' });
  return (
    <StyledButton
      type="button"
      className={[className, speechOn ? 'is-on' : ''].filter(Boolean).join(' ')}
      style={style}
      aria-haspopup="dialog"
      aria-label={label}
      title={`${label} (?)`}
      onClick={() => setPanelOpen(true)}
    >
      {/* Universal access figure; the label carries the meaning. */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="12" cy="12" r="10" fill="none" />
        <circle cx="12" cy="7" r="1.4" fill="currentColor" />
        <path fill="none" d="M7 9.5l5 1 5-1M12 10.5v3.5M12 14l-2.5 4.5M12 14l2.5 4.5" />
      </svg>
    </StyledButton>
  );
};

A11yButton.propTypes = {
  className: PropTypes.string,
  style: PropTypes.object,
};

export default A11yButton;
