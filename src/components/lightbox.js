import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import PropTypes from 'prop-types';
import styled, { keyframes } from 'styled-components';
import { GatsbyImage } from 'gatsby-plugin-image';
import { useIntl } from 'gatsby-plugin-intl';
import { getA11y } from '@utils/a11y-store';
import { speak, stopSpeaking } from '@utils/speech';

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

const zoomIn = keyframes`
  from { opacity: 0; transform: scale(0.92) rotateX(8deg); }
  to { opacity: 1; transform: scale(1) rotateX(0); }
`;

const StyledOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100000; /* above the nav and the floating chat button */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 16px 24px;
  background: var(--lightbox-bg);
  backdrop-filter: blur(10px);
  animation: ${fadeIn} 200ms ease-out;
  perspective: 1200px;
  touch-action: pan-y;

  .lightbox-figure {
    position: relative;
    width: min(1200px, 100%);
    max-height: calc(100vh - 140px);
    max-height: calc(100svh - 140px);
    margin: 0;
    animation: ${zoomIn} 280ms var(--easing);

    .gatsby-image-wrapper {
      max-height: calc(100vh - 140px);
      max-height: calc(100svh - 140px);
      border-radius: var(--border-radius);
    }

    img {
      object-fit: contain !important;
    }
  }

  .lightbox-caption {
    margin-top: 14px;
    color: var(--lightest-slate);
    font-family: var(--font-mono);
    font-size: var(--fz-xs);
    text-align: center;
  }

  button {
    ${({ theme }) => theme.mixins.flexCenter};
    position: absolute;
    width: 44px;
    height: 44px;
    border: 1px solid var(--glass-border);
    border-radius: 50%;
    background: var(--glass-bg);
    color: var(--white);
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
    transition: var(--transition);

    &:hover,
    &:focus-visible {
      border-color: var(--accent);
      color: var(--accent);
    }
  }

  .lightbox-close {
    top: 12px;
    right: 12px;
  }

  .lightbox-prev,
  .lightbox-next {
    top: 50%;
    transform: translateY(-50%);
  }

  .lightbox-prev {
    left: 12px;
  }

  .lightbox-next {
    right: 12px;
  }

  @media (max-width: 768px) {
    .lightbox-prev,
    .lightbox-next {
      top: auto;
      bottom: 16px;
      transform: none;
    }
    .lightbox-prev {
      left: calc(50% - 60px);
    }
    .lightbox-next {
      right: calc(50% - 60px);
    }
    .lightbox-caption {
      margin-bottom: 56px;
    }
  }
`;

/**
 * Full-screen image viewer: Esc closes, arrow keys and swipe change image.
 * Rendered in a portal on <body> so a transformed ancestor (scroll reveal,
 * 3D tilt) can't trap the `position: fixed` overlay inside a card.
 */
const Lightbox = ({ images, startIndex = 0, title = '', onClose }) => {
  const intl = useIntl();
  const [index, setIndex] = useState(startIndex);
  const closeRef = useRef(null);
  const overlayRef = useRef(null);
  const touchStartX = useRef(null);
  const count = images.length;

  const go = useCallback(step => setIndex(i => (i + step + count) % count), [count]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    if (closeRef.current) {
      closeRef.current.focus();
    }

    const onKey = e => {
      if (e.key === 'Tab' && overlayRef.current) {
        // Keep keyboard focus inside the dialog.
        const focusable = overlayRef.current.querySelectorAll('button');
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        } else if (!overlayRef.current.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      } else if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        go(1);
      } else if (e.key === 'ArrowLeft') {
        go(-1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus && previousFocus.focus) {
        previousFocus.focus();
      }
    };
  }, [go, onClose]);

  // Audio description on: say which image is showing as the visitor flips
  // through (the caption shows "title · 2 / 5", the voice says the same).
  useEffect(() => {
    const { speechOn, speechRate } = getA11y();
    if (speechOn) {
      speak(intl.formatMessage({ id: 'a11y_image_of' }, { title, n: index + 1, count }), {
        locale: intl.locale,
        rate: speechRate,
        interrupt: true,
      });
    }
  }, [index]);
  // Closing the gallery ends its announcement too.
  useEffect(() => () => getA11y().speechOn && stopSpeaking(), []);

  const current = images[index];

  return createPortal(
    <StyledOverlay
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={e => e.target === e.currentTarget && onClose()}
      onTouchStart={e => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={e => {
        if (touchStartX.current === null || count < 2) {
          return;
        }
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(delta) > 50) {
          go(delta < 0 ? 1 : -1);
        }
      }}
    >
      <button ref={closeRef} className="lightbox-close" onClick={onClose} aria-label={intl.formatMessage({ id: 'a11y_lightbox_close' })}>
        ×
      </button>

      <figure className="lightbox-figure" key={index}>
        <GatsbyImage image={current.image} alt={current.alt} loading="eager" />
      </figure>
      <p className="lightbox-caption">
        {title}
        {count > 1 && ` · ${index + 1} / ${count}`}
      </p>

      {count > 1 && (
        <>
          <button className="lightbox-prev" onClick={() => go(-1)} aria-label={intl.formatMessage({ id: 'a11y_lightbox_prev' })}>
            ‹
          </button>
          <button className="lightbox-next" onClick={() => go(1)} aria-label={intl.formatMessage({ id: 'a11y_lightbox_next' })}>
            ›
          </button>
        </>
      )}
    </StyledOverlay>,
    document.body,
  );
};

Lightbox.propTypes = {
  images: PropTypes.arrayOf(PropTypes.shape({ image: PropTypes.object, alt: PropTypes.string }))
    .isRequired,
  startIndex: PropTypes.number,
  title: PropTypes.string,
  onClose: PropTypes.func.isRequired,
};

export default Lightbox;
