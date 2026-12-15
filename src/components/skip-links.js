import React from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'gatsby-plugin-intl';
import { openChat } from '@utils/a11y-actions';

/**
 * Skip links, the first stops of the Tab order: straight to the main content,
 * to the projects (home only) and to the chat with Kat (where it exists).
 *
 * Adapted from AHI, Astronaut Health Intelligence (NASA Space Apps 2026),
 * frontend/web/src/features/a11y/SkipLinks.tsx,
 * https://github.com/lucaspalharesbarbosa/astronaut-health-intelligence-platform
 * (MIT License, Copyright (c) 2026 Lucas Palhares Barbosa).
 */

/** Moves keyboard focus to the target (made focusable just for this) instead of only scrolling to it. */
function jump(e, selector) {
  const el = document.querySelector(selector);
  if (!el) {
    return;
  }
  e.preventDefault();
  if (!el.hasAttribute('tabindex')) {
    el.setAttribute('tabindex', '-1');
  }
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'start' });
}

const SkipLinks = ({ isHome, chatEnabled }) => {
  const intl = useIntl();
  const t = id => intl.formatMessage({ id });
  return (
    <nav aria-label={t('a11y_skip_label')}>
      <a className="skip-to-content" href="#content" onClick={e => jump(e, 'main')}>
        {t('a11y_skip_main')}
      </a>
      {isHome && (
        <a className="skip-to-content" href="#projects" onClick={e => jump(e, '#projects h2')}>
          {t('a11y_skip_projects')}
        </a>
      )}
      {chatEnabled && (
        <button type="button" className="skip-to-content" onClick={openChat}>
          {t('a11y_skip_chat')}
        </button>
      )}
    </nav>
  );
};

SkipLinks.propTypes = {
  isHome: PropTypes.bool,
  chatEnabled: PropTypes.bool,
};

export default SkipLinks;
