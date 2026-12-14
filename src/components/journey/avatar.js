import React from 'react';
import PropTypes from 'prop-types';
import styled, { css, keyframes } from 'styled-components';
import head from '@images/avatar-head.png';

/*
 * Igor's avatar: the face cut out of src/images/me.png on top of a drawn
 * body in the same dark suit, white shirt and tie as the photo. Each limb is
 * its own <g>, rotated around its joint by CSS, so poses are pure CSS
 * (walk, run, kick, wave, idle) and the parent just switches `pose`.
 * To swap in professional art later, replace avatar-head.png and/or the
 * shapes below; the poses only depend on the group class names.
 */

const swing = deg => keyframes`
  0%, 100% { transform: rotate(${deg}deg); }
  50% { transform: rotate(${-deg}deg); }
`;

const bob = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-5px); }
`;

const breathe = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-2px); }
`;

const kickLeg = keyframes`
  0%, 15% { transform: rotate(0deg); }
  35%, 60% { transform: rotate(-95deg); }
  80%, 100% { transform: rotate(0deg); }
`;

const kickLean = keyframes`
  0%, 15% { transform: rotate(0deg); }
  35%, 60% { transform: rotate(10deg) translateX(-6px); }
  80%, 100% { transform: rotate(0deg); }
`;

const wave = keyframes`
  0%, 100% { transform: rotate(-150deg); }
  50% { transform: rotate(-120deg); }
`;

const walkCycle = (speed, legDeg, armDeg) => css`
  .body {
    animation: ${bob} ${speed / 2}s ease-in-out infinite;
  }
  .leg-left {
    animation: ${swing(legDeg)} ${speed}s ease-in-out infinite;
  }
  .leg-right {
    animation: ${swing(-legDeg)} ${speed}s ease-in-out infinite;
  }
  .arm-left {
    animation: ${swing(-armDeg)} ${speed}s ease-in-out infinite;
  }
  .arm-right {
    animation: ${swing(armDeg)} ${speed}s ease-in-out infinite;
  }
`;

const poses = {
  idle: css`
    .body {
      animation: ${breathe} 3s ease-in-out infinite;
    }
  `,
  walk: walkCycle(0.7, 18, 16),
  run: walkCycle(0.38, 32, 38),
  kick: css`
    .body {
      transform-origin: 100px 270px;
      animation: ${kickLean} 1.4s ease-in-out infinite;
    }
    .leg-right {
      animation: ${kickLeg} 1.4s ease-in-out infinite;
    }
    .arm-left {
      transform: rotate(60deg);
    }
    .arm-right {
      transform: rotate(-70deg);
    }
  `,
  wave: css`
    .body {
      animation: ${breathe} 3s ease-in-out infinite;
    }
    .arm-right {
      animation: ${wave} 0.9s ease-in-out infinite;
    }
  `,
};

const StyledAvatar = styled.svg`
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;

  g {
    transition: transform 0.3s ease;
  }

  .leg-left {
    transform-origin: 80px 268px;
  }
  .leg-right {
    transform-origin: 120px 268px;
  }
  .arm-left {
    transform-origin: 58px 186px;
  }
  .arm-right {
    transform-origin: 142px 186px;
  }

  ${({ $pose }) => poses[$pose] || poses.idle};

  @media (prefers-reduced-motion: reduce) {
    *,
    g {
      animation: none !important;
    }
  }
`;

const Leg = ({ className, x }) => (
  <g className={className}>
    <rect x={x - 13} y={262} width={26} height={86} rx={11} fill="var(--avatar-suit-dark)" />
    <ellipse cx={x + (x < 100 ? -4 : 4)} cy={350} rx={19} ry={9} fill="var(--avatar-shoe)" />
  </g>
);

Leg.propTypes = { className: PropTypes.string, x: PropTypes.number };

const Arm = ({ className, x }) => (
  <g className={className}>
    <rect x={x - 11} y={180} width={22} height={78} rx={11} fill="var(--avatar-suit)" />
    <rect x={x - 10} y={246} width={20} height={8} rx={3} fill="var(--avatar-shirt)" />
    <circle cx={x} cy={262} r={10} fill="var(--avatar-skin)" />
  </g>
);

Arm.propTypes = { className: PropTypes.string, x: PropTypes.number };

const Avatar = ({ pose = 'idle' }) => (
  <StyledAvatar viewBox="0 0 200 362" $pose={pose} aria-hidden="true" focusable="false">
    <g className="body">
      <Leg className="leg-left" x={80} />
      <Leg className="leg-right" x={120} />

      <Arm className="arm-left" x={58} />

      {/* Jacket */}
      <path
        d="M50 186 Q52 170 74 166 L126 166 Q148 170 150 186 L148 274 L52 274 Z"
        fill="var(--avatar-suit)"
      />
      {/* Shirt V and tie */}
      <path d="M82 166 L100 214 L118 166 Z" fill="var(--avatar-shirt)" />
      <path d="M95 172 L105 172 L103 182 L97 182 Z" fill="var(--avatar-tie)" />
      <path d="M97 182 L103 182 L106 230 L100 238 L94 230 Z" fill="var(--avatar-tie)" />
      {/* Lapels */}
      <path d="M82 166 L100 214 L90 186 L76 170 Z" fill="var(--avatar-suit-dark)" />
      <path d="M118 166 L100 214 L110 186 L124 170 Z" fill="var(--avatar-suit-dark)" />
      {/* Pocket square and button */}
      <path d="M118 202 L132 202 L130 208 L120 208 Z" fill="var(--avatar-shirt)" />
      <circle cx={100} cy={248} r={2.5} fill="var(--avatar-suit-dark)" />

      <Arm className="arm-right" x={142} />

      {/* Face from the photo; the collar above hides the cut at the neck. */}
      <image href={head} x={38} y={-14} width={124} height={192} />
      <path d="M80 164 L100 176 L120 164 L118 172 L100 184 L82 172 Z" fill="var(--avatar-shirt)" />
    </g>
  </StyledAvatar>
);

Avatar.propTypes = {
  pose: PropTypes.oneOf(['idle', 'walk', 'run', 'kick', 'wave']),
};

export default Avatar;
