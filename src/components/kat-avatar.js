import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import styled, { css, keyframes } from 'styled-components';

import baseImg from '@images/kat/base.webp';
import blinkImg from '@images/kat/blink.webp';
import heartsImg from '@images/kat/hearts.webp';
import pawImg from '@images/kat/paw.webp';
import grinImg from '@images/kat/grin.webp';
import boredImg from '@images/kat/bored.webp';
import irisLeftImg from '@images/kat/iris-l.webp';
import irisRightImg from '@images/kat/iris-r.webp';
import maskLeftImg from '@images/kat/mask-l.webp';
import maskRightImg from '@images/kat/mask-r.webp';

// ---------------------------------------------------------------------------
// Kat: the chat assistant's kitten. A layered "2.5D" puppet: every frame is a
// full-body render of the same pose, so swapping frames changes only her
// expression, and code adds the motion on top.
//
// - neutral: her irises are a separate layer, clipped to the eye openings,
//   and follow the pointer. She blinks now and then.
// - launcher (chat closed): hovering or tapping her opens a big grin.
// - header (chat open): hovering her makes her cover her mouth with a paw,
//   with heart eyes; after `boredAfter` ms with no `activity` she rolls her
//   eyes; while `dancing` she sways her hips from side to side.
// - `loveSignal` bumps show heart eyes for a moment.
// - prefers-reduced-motion: no pointer tracking, blinking or dancing; the
//   expressions still change.
// ---------------------------------------------------------------------------

export const KAT_COLORS = {
  pink: '#ff5fa2',
  pinkSoft: '#ffb3d4',
  lilac: '#c58bff',
};

// Frame size (px) of the source art; everything else is in percentages.
const FRAME_W = 300;
const FRAME_H = 369;
// How far the irises may travel, as a fraction of the frame size.
const LOOK_X = 0.017;
const LOOK_Y = 0.008;
// Vertical position of the eyes in the frame, for aiming the gaze.
const EYES_Y = 0.39;

const FRAMES = {
  blink: blinkImg,
  hearts: heartsImg,
  paw: pawImg,
  grin: grinImg,
  bored: boredImg,
};

const sway = keyframes`
  0%, 100% { transform: rotate(0deg) translateX(0) skewX(0deg); }
  20%      { transform: rotate(-7deg) translateX(-5%) skewX(5deg) translateY(-2%); }
  40%      { transform: rotate(0deg) translateX(0) skewX(0deg) translateY(0); }
  60%      { transform: rotate(7deg) translateX(5%) skewX(-5deg) translateY(-2%); }
  80%      { transform: rotate(0deg) translateX(0) skewX(0deg) translateY(0); }
`;

const hop = keyframes`
  0%   { transform: translateY(0) scale(1); }
  35%  { transform: translateY(-7%) scale(1.04, 0.98); }
  70%  { transform: translateY(0) scale(0.98, 1.02); }
  100% { transform: translateY(0) scale(1); }
`;

const breathe = keyframes`
  0%, 100% { transform: scale(1, 1); }
  50%      { transform: scale(1.012, 0.988); }
`;

const lovePulse = keyframes`
  0%, 100% { transform: scale(1); }
  40%      { transform: scale(1.05); }
`;

const Root = styled.span`
  position: relative;
  display: block;
  aspect-ratio: ${FRAME_W} / ${FRAME_H};
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;

  img {
    pointer-events: none;
    -webkit-user-drag: none;
    /* the global style blurs images with an empty alt; these are decorative */
    filter: none;
  }
`;

const Stage = styled.span`
  position: absolute;
  inset: 0;
  transform-origin: 50% 92%;
  animation: ${breathe} 3.2s ease-in-out infinite;

  ${({ $mood }) =>
    $mood === 'dance' &&
    css`
      animation: ${sway} 0.9s ease-in-out infinite;
    `}
  ${({ $mood }) =>
    $mood === 'grin' &&
    css`
      animation: ${hop} 0.45s var(--easing, ease-out);
    `}
  ${({ $mood }) =>
    $mood === 'love' &&
    css`
      animation: ${lovePulse} 0.6s ease-in-out 2;
    `}

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Layer = styled.img`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: ${({ $on }) => ($on ? 1 : 0)};
`;

// One eye: the iris image moves inside a mask shaped like the eye opening.
const Eye = styled.span`
  position: absolute;
  inset: 0;
  opacity: ${({ $on }) => ($on ? 1 : 0)};
  -webkit-mask-image: url(${({ $mask }) => $mask});
  mask-image: url(${({ $mask }) => $mask});
  -webkit-mask-size: 100% 100%;
  mask-size: 100% 100%;

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    transform: translate(
      calc(var(--kat-look-x, 0) * ${LOOK_X * 100}%),
      calc(var(--kat-look-y, 0) * ${LOOK_Y * 100}%)
    );
    transition: transform 0.12s linear;
  }
`;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const KatAvatar = ({ context, dancing, loveSignal, activity, boredAfter, className, title }) => {
  const rootRef = useRef(null);
  const [hover, setHover] = useState(false);
  const [tap, setTap] = useState(0);
  const [blink, setBlink] = useState(false);
  const [love, setLove] = useState(false);
  const [bored, setBored] = useState(false);

  // Eyes follow the pointer: one passive listener, one write per frame.
  useEffect(() => {
    if (prefersReducedMotion()) {return undefined;}
    const el = rootRef.current;
    if (!el) {return undefined;}
    let frame = 0;
    let last = null;
    const update = () => {
      frame = 0;
      if (!last) {return;}
      const r = el.getBoundingClientRect();
      const dx = last.x - (r.left + r.width / 2);
      const dy = last.y - (r.top + r.height * EYES_Y);
      const dist = Math.hypot(dx, dy) || 1;
      // Full deflection from ~240px away; closer points move the eyes less.
      const k = Math.min(1, dist / 240);
      el.style.setProperty('--kat-look-x', ((dx / dist) * k).toFixed(3));
      el.style.setProperty('--kat-look-y', ((dy / dist) * k).toFixed(3));
    };
    const onMove = e => {
      last = { x: e.clientX, y: e.clientY };
      if (!frame) {frame = requestAnimationFrame(update);}
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) {cancelAnimationFrame(frame);}
    };
  }, []);

  // Blink every few seconds.
  useEffect(() => {
    if (prefersReducedMotion()) {return undefined;}
    let timer;
    const schedule = () => {
      timer = setTimeout(() => {
        setBlink(true);
        timer = setTimeout(() => {
          setBlink(false);
          schedule();
        }, 150);
      }, 2500 + Math.random() * 3500);
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);

  // Heart eyes for a moment whenever the parent bumps loveSignal. A bump
  // that lands while she dances waits for the dance to end, so it is seen.
  const shownLove = useRef(0);
  useEffect(() => {
    if (!loveSignal || dancing || shownLove.current === loveSignal) {
      return undefined;
    }
    shownLove.current = loveSignal;
    setLove(true);
    const t = setTimeout(() => setLove(false), 1800);
    return () => clearTimeout(t);
  }, [loveSignal, dancing]);

  // Bored after a while without activity (header only).
  useEffect(() => {
    setBored(false);
    if (context !== 'header' || !boredAfter) {return undefined;}
    const t = setTimeout(() => setBored(true), boredAfter);
    return () => clearTimeout(t);
  }, [activity, context, boredAfter, hover, dancing]);

  // A tap shows the grin briefly on touch screens, which have no hover.
  useEffect(() => {
    if (!tap) {return undefined;}
    const t = setTimeout(() => setTap(0), 700);
    return () => clearTimeout(t);
  }, [tap]);

  let face = 'neutral';
  let mood = 'idle';
  if ((hover || tap) && context === 'launcher') {
    face = 'grin';
    mood = 'grin';
  } else if (hover && context === 'header') {
    face = 'paw';
    mood = 'love';
  } else if (dancing) {
    face = 'grin';
    mood = 'dance';
  } else if (love) {
    face = 'hearts';
    mood = 'love';
  } else if (bored) {
    face = 'bored';
  } else if (blink) {
    face = 'blink';
  }
  const neutral = face === 'neutral';

  return (
    <Root
      ref={rootRef}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      onPointerEnter={e => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onPointerDown={() => setTap(n => n + 1)}
    >
      <Stage $mood={mood}>
        <Layer
          src={baseImg}
          alt=""
          width={FRAME_W}
          height={FRAME_H}
          $on={neutral}
          decoding="async"
        />
        <Eye $mask={maskLeftImg} $on={neutral}>
          <img src={irisLeftImg} alt="" />
        </Eye>
        <Eye $mask={maskRightImg} $on={neutral}>
          <img src={irisRightImg} alt="" />
        </Eye>
        {Object.entries(FRAMES).map(([name, src]) => (
          <Layer
            key={name}
            src={src}
            alt=""
            width={FRAME_W}
            height={FRAME_H}
            decoding="async"
            $on={face === name}
          />
        ))}
      </Stage>
    </Root>
  );
};

KatAvatar.propTypes = {
  context: PropTypes.oneOf(['launcher', 'header']),
  dancing: PropTypes.bool,
  loveSignal: PropTypes.number,
  activity: PropTypes.number,
  boredAfter: PropTypes.number,
  className: PropTypes.string,
  title: PropTypes.string,
};

KatAvatar.defaultProps = {
  context: 'launcher',
  dancing: false,
  loveSignal: 0,
  activity: 0,
  boredAfter: 20000,
  className: undefined,
  title: undefined,
};

export default KatAvatar;
