import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import styled, { keyframes } from 'styled-components';

// ---------------------------------------------------------------------------
// Kat: the chat assistant's mascot. A kitten with a pink bow on her right ear,
// drawn as inline SVG (no image assets, crisp at any size).
//
// - Her eyes (and, more softly, the whole face) follow the pointer.
// - She "melts with love" (heart eyes that pulse, stronger blush, a soft
//   squish and little floating hearts) while hovered, when clicked, and
//   whenever the parent bumps `loveSignal` (e.g. a chat message is sent).
// - variant="wave" adds a paw: she waves, then rests the paw on her cheek
//   with heart eyes, on a slow loop. Used in the chat header.
// - prefers-reduced-motion: no pointer tracking, no loops; the love state
//   still swaps in heart eyes, just without motion.
// ---------------------------------------------------------------------------

export const KAT_COLORS = {
  pink: '#ff5fa2',
  pinkSoft: '#ffb3d4',
  lilac: '#c58bff',
  fur: '#fff6ef',
  ink: '#46304f',
  heart: '#ff3d7f',
};

const VIEW = 120;
const EYES = [
  { x: 44, y: 70 },
  { x: 76, y: 70 },
];
const MAX_LOOK = 3.2; // viewBox units the eyes can travel
const FACE_SHIFT = 0.45; // the face moves this fraction of the eyes' offset

const blink = keyframes`
  0%, 92%, 100% { transform: scaleY(1); }
  95%           { transform: scaleY(0.1); }
`;

const heartPulse = keyframes`
  0%, 100% { transform: scale(1); }
  50%      { transform: scale(1.16); }
`;

const melt = keyframes`
  0%, 100% { transform: translateY(0) scale(1, 1); }
  50%      { transform: translateY(2px) scale(1.04, 0.95); }
`;

const floatHeart = keyframes`
  0%   { transform: translateY(0) scale(0.6); opacity: 0; }
  20%  { opacity: 1; }
  100% { transform: translateY(-34px) scale(1); opacity: 0; }
`;

const wave = keyframes`
  0%, 100% { transform: rotate(-4deg); }
  25%      { transform: rotate(-22deg); }
  75%      { transform: rotate(12deg); }
`;

const bob = keyframes`
  0%, 100% { transform: translateY(0); }
  50%      { transform: translateY(-1.5px); }
`;

const Svg = styled.svg`
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;

  * {
    transform-box: fill-box;
  }

  .kat-body {
    transform-origin: 50% 100%;
    transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .kat-eye {
    transform-origin: center;
    transition: opacity 0.2s ease;
  }

  .kat-heart-eye {
    opacity: 0;
    transform-origin: center;
    transition: opacity 0.2s ease;
  }

  .kat-blush {
    opacity: 0.5;
    transition: opacity 0.3s ease;
  }

  .kat-float {
    opacity: 0;
  }

  .kat-paw {
    transform-origin: 50% 100%;
    transform: translate(0, 0) rotate(0deg);
    transition: transform 0.55s cubic-bezier(0.34, 1.4, 0.64, 1);
  }

  &.is-love .kat-eye,
  &.is-cheek .kat-eye {
    opacity: 0;
  }
  &.is-love .kat-heart-eye,
  &.is-cheek .kat-heart-eye {
    opacity: 1;
  }
  &.is-love .kat-blush,
  &.is-cheek .kat-blush {
    opacity: 0.95;
  }

  /* Paw resting on the right cheek. */
  &.is-cheek .kat-paw {
    transform: translate(-9px, -9px) rotate(-24deg);
  }

  @media (prefers-reduced-motion: no-preference) {
    .kat-eye {
      animation: ${blink} 5.5s ease-in-out infinite;
    }
    .kat-eye-r {
      animation-delay: 0.04s;
    }
    .kat-head {
      animation: ${bob} 3.2s ease-in-out infinite;
    }
    &.is-love .kat-heart-eye,
    &.is-cheek .kat-heart-eye {
      animation: ${heartPulse} 1.1s ease-in-out infinite;
    }
    &.is-love .kat-body,
    &.is-cheek .kat-body {
      animation: ${melt} 1.6s ease-in-out infinite;
    }
    &.is-love .kat-float,
    &.is-cheek .kat-float {
      animation: ${floatHeart} 1.8s ease-out infinite;
    }
    &.is-love .kat-float-2,
    &.is-cheek .kat-float-2 {
      animation-delay: 0.6s;
    }
    &.is-love .kat-float-3,
    &.is-cheek .kat-float-3 {
      animation-delay: 1.2s;
    }
    &.is-wave .kat-paw-inner {
      transform-origin: 50% 100%;
      animation: ${wave} 0.7s ease-in-out infinite;
    }
  }
`;

const HEART = 'M0 6 C-8 0 -9.5 -6 -4.8 -7.8 C-2.2 -8.7 0 -6.8 0 -4.6 C0 -6.8 2.2 -8.7 4.8 -7.8 C9.5 -6 8 0 0 6 Z';

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {return undefined;}
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    if (mq.addEventListener) {mq.addEventListener('change', update);} else {mq.addListener(update);}
    return () => {
      if (mq.removeEventListener) {mq.removeEventListener('change', update);} else {mq.removeListener(update);}
    };
  }, []);
  return reduced;
};

const KatMascot = ({ variant, loveSignal, interactive, title, className }) => {
  const svgRef = useRef(null);
  const lookRefs = [useRef(null), useRef(null)];
  const faceRef = useRef(null);
  const reduced = usePrefersReducedMotion();

  const [hovered, setHovered] = useState(false);
  const [loving, setLoving] = useState(false);
  const [phase, setPhase] = useState('idle'); // idle | wave | cheek
  const loveTimer = useRef(null);

  const loveFor = ms => {
    setLoving(true);
    clearTimeout(loveTimer.current);
    loveTimer.current = setTimeout(() => setLoving(false), ms);
  };

  // The parent bumps loveSignal on each interaction with the chat.
  useEffect(() => {
    if (loveSignal > 0) {loveFor(2400);}
  }, [loveSignal]);

  useEffect(() => () => clearTimeout(loveTimer.current), []);

  // Header loop: wave, then paw on the cheek with heart eyes, then rest.
  useEffect(() => {
    if (variant !== 'wave') {return undefined;}
    if (reduced) {
      setPhase('idle');
      return undefined;
    }
    const timers = [];
    const run = () => {
      setPhase('wave');
      timers.push(setTimeout(() => setPhase('cheek'), 2100));
      timers.push(setTimeout(() => setPhase('idle'), 4800));
    };
    run();
    const loop = setInterval(run, 11000);
    return () => {
      clearInterval(loop);
      timers.forEach(clearTimeout);
    };
  }, [variant, reduced]);

  // Eyes follow the pointer. One passive listener, coalesced to one write per
  // animation frame, writing SVG transforms directly (no React re-render).
  useEffect(() => {
    if (reduced || typeof window === 'undefined') {return undefined;}
    let frame = 0;
    let px = null;
    let py = null;

    const update = () => {
      frame = 0;
      const svg = svgRef.current;
      if (!svg || px === null) {return;}
      const rect = svg.getBoundingClientRect();
      if (!rect.width) {return;}
      const unit = rect.width / VIEW;
      let fx = 0;
      let fy = 0;
      EYES.forEach((eye, i) => {
        const cx = rect.left + eye.x * unit;
        const cy = rect.top + eye.y * unit;
        const dx = px - cx;
        const dy = py - cy;
        const dist = Math.hypot(dx, dy) || 1;
        // Ease in: a pointer right on top of her barely moves the eyes.
        const reach = Math.min(MAX_LOOK, (dist / unit) * 0.08);
        const ox = (dx / dist) * reach;
        const oy = (dy / dist) * reach;
        fx += ox / 2;
        fy += oy / 2;
        const g = lookRefs[i].current;
        if (g) {g.setAttribute('transform', `translate(${ox.toFixed(2)} ${oy.toFixed(2)})`);}
      });
      if (faceRef.current) {
        faceRef.current.setAttribute(
          'transform',
          `translate(${(fx * FACE_SHIFT).toFixed(2)} ${(fy * FACE_SHIFT).toFixed(2)})`,
        );
      }
    };

    const onMove = e => {
      px = e.clientX;
      py = e.clientY;
      if (!frame) {frame = window.requestAnimationFrame(update);}
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) {window.cancelAnimationFrame(frame);}
    };
  }, [reduced]);

  const classes = [];
  if (phase === 'wave') {classes.push('is-wave');}
  if (phase === 'cheek') {classes.push('is-cheek');}
  if (loving || hovered) {classes.push('is-love');}

  const handlers = interactive
    ? {
      onPointerEnter: () => setHovered(true),
      onPointerLeave: () => {
        setHovered(false);
        loveFor(900);
      },
      onClick: () => loveFor(2400),
    }
    : {};

  const c = KAT_COLORS;
  const stroke = { stroke: c.ink, strokeWidth: 2.6, strokeLinejoin: 'round', strokeLinecap: 'round' };

  return (
    <Svg
      ref={svgRef}
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      className={[className, ...classes].filter(Boolean).join(' ')}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...handlers}>
      <g className="kat-body">
        <g className="kat-head">
          {/* Ears */}
          <path d="M28 60 C22 40 23 24 30 13 C41 19 50 28 54 39 Z" fill={c.fur} {...stroke} />
          <path d="M92 60 C98 40 97 24 90 13 C79 19 70 28 66 39 Z" fill={c.fur} {...stroke} />
          <path d="M33 46 C31 35 32 27 35 22 C41 26 45 31 47 37 Z" fill={c.pinkSoft} />
          <path d="M87 46 C89 35 88 27 85 22 C79 26 75 31 73 37 Z" fill={c.pinkSoft} />

          {/* Head */}
          <ellipse cx="60" cy="70" rx="41" ry="34" fill={c.fur} {...stroke} />

          {/* Bow on the right ear */}
          <g transform="rotate(-18 88 25)">
            <path d="M88 25 C80 14 71 18 73 27 C75 35 83 32 88 25 Z" fill={c.pink} {...stroke} strokeWidth="2.2" />
            <path d="M88 25 C96 14 105 18 103 27 C101 35 93 32 88 25 Z" fill={c.pink} {...stroke} strokeWidth="2.2" />
            <path d="M77 24 C78 21 80 20 82 21" fill="none" stroke="#ffd1e6" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M94 21 C96 20 98 21 99 23" fill="none" stroke="#ffd1e6" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="88" cy="25.5" r="4" fill="#ff7fb5" {...stroke} strokeWidth="2.2" />
          </g>

          {/* Face: shifts softly toward the pointer */}
          <g ref={faceRef}>
            <ellipse className="kat-blush" cx="33" cy="83" rx="6.5" ry="3.6" fill="#ff8fb8" />
            <ellipse className="kat-blush" cx="87" cy="83" rx="6.5" ry="3.6" fill="#ff8fb8" />

            {EYES.map((eye, i) => (
              <g key={i} transform={`translate(${eye.x} ${eye.y})`}>
                <g className={`kat-eye kat-eye-${i ? 'r' : 'l'}`}>
                  <g ref={lookRefs[i]}>
                    <ellipse cx="0" cy="0" rx="7" ry="8.2" fill="#2d1f3d" />
                    <circle cx="2.4" cy="-3.1" r="2.7" fill="#fff" />
                    <circle cx="-2.6" cy="2.9" r="1.2" fill="#fff" />
                  </g>
                </g>
                <g className="kat-heart-eye">
                  <path d={HEART} transform="scale(1.15)" fill={c.heart} stroke={c.ink} strokeWidth="1.6" strokeLinejoin="round" />
                  <ellipse cx="-3" cy="-4.4" rx="1.8" ry="1.2" fill="#fff" opacity="0.85" />
                </g>
              </g>
            ))}

            {/* Nose, mouth, whiskers */}
            <path d="M56.5 78 L63.5 78 L60 81.8 Z" fill={c.pink} stroke={c.pink} strokeWidth="2" strokeLinejoin="round" />
            <path d="M53.5 84 Q56.8 88 60 84 Q63.2 88 66.5 84" fill="none" {...stroke} strokeWidth="2.2" />
            <g stroke={c.ink} strokeWidth="1.8" strokeLinecap="round" opacity="0.55">
              <path d="M14 76 L27 78" />
              <path d="M15 85 L27 83.5" />
              <path d="M106 76 L93 78" />
              <path d="M105 85 L93 83.5" />
            </g>
          </g>
        </g>

        {/* Little hearts that float up while she is in love */}
        <g fill={c.heart}>
          <g transform="translate(20 40) scale(0.5)">
            <path className="kat-float kat-float-1" d={HEART} />
          </g>
          <g transform="translate(102 46) scale(0.42)">
            <path className="kat-float kat-float-2" d={HEART} />
          </g>
          <g transform="translate(60 26) scale(0.38)">
            <path className="kat-float kat-float-3" d={HEART} />
          </g>
        </g>
      </g>

      {variant === 'wave' && (
        <g className="kat-paw">
          <g className="kat-paw-inner">
            <rect x="86" y="96" width="17" height="34" rx="8.5" fill={c.fur} {...stroke} />
            <ellipse cx="94.5" cy="96" rx="11" ry="10" fill={c.fur} {...stroke} />
            <ellipse cx="94.5" cy="99" rx="4.2" ry="3.4" fill={c.pinkSoft} />
            <circle cx="88.8" cy="92.2" r="1.9" fill={c.pinkSoft} />
            <circle cx="94.5" cy="90" r="1.9" fill={c.pinkSoft} />
            <circle cx="100.2" cy="92.2" r="1.9" fill={c.pinkSoft} />
          </g>
        </g>
      )}
    </Svg>
  );
};

KatMascot.propTypes = {
  variant: PropTypes.oneOf(['face', 'wave']),
  loveSignal: PropTypes.number,
  interactive: PropTypes.bool,
  title: PropTypes.string,
  className: PropTypes.string,
};

KatMascot.defaultProps = {
  variant: 'face',
  loveSignal: 0,
  interactive: true,
  title: '',
  className: '',
};

export default KatMascot;
