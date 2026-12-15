import React from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';

// Head-and-brain symbol often used in Brazil for high abilities/giftedness
// (altas habilidades/superdotação): a head in profile whose brain is split
// into eight coloured sectors, one per intelligence in Gardner's theory of
// multiple intelligences, each with its own icon. Drawn from scratch.

const W = '#ffffff';
const line = {
  fill: 'none',
  stroke: W,
  strokeWidth: 1.3,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

// Icons are drawn in a 12×12 box centred on 0,0; `c` is the sector colour,
// used for details cut out of a white shape.
const ICONS = {
  eye: c => (
    <>
      <path d="M-6 0 Q0 -6 6 0 Q0 6 -6 0Z" {...line} />
      <circle r="2.3" fill={W} />
      <circle r="0.9" fill={c} />
    </>
  ),
  runner: () => (
    <>
      <circle cx="2.6" cy="-4.8" r="1.5" fill={W} />
      <path
        d="M1.6 -2.6 L-0.6 1.6 M-3.6 -1.6 L0.9 -2.4 L3.6 -0.2 M-0.6 1.6 L2.4 3.2 L2 6 M-0.6 1.6 L-2.6 4.2 L-5.6 4"
        {...line}
      />
    </>
  ),
  math: () => (
    <path
      d="M-4.3 -2.8 H-1.3 M-2.8 -4.3 V-1.3 M1.3 -2.8 H4.3 M-4 1.7 L-1.6 4.1 M-1.6 1.7 L-4 4.1 M1.3 2.9 H4.3 M2.8 1.4 V1.5 M2.8 4.3 V4.4"
      {...line}
    />
  ),
  people: () => (
    <>
      <circle cx="0" cy="-2.4" r="1.9" fill={W} />
      <path d="M-3.2 4.6 Q0 -0.6 3.2 4.6Z" fill={W} />
      <circle cx="-4" cy="-1.2" r="1.4" fill={W} />
      <circle cx="4" cy="-1.2" r="1.4" fill={W} />
      <path d="M-6.4 3.6 Q-4 0.6 -2 2.4 M6.4 3.6 Q4 0.6 2 2.4" {...line} />
    </>
  ),
  music: () => (
    <>
      <ellipse cx="-1.6" cy="3.6" rx="2.2" ry="1.6" transform="rotate(-20 -1.6 3.6)" fill={W} />
      <path d="M0.5 3.2 V-5 Q4 -3.6 3.4 -0.4" {...line} />
    </>
  ),
  leaf: () => (
    <>
      <path d="M-5 5 C-5 -2 -0.5 -5 5 -5 C5 1 1 5 -5 5Z" {...line} />
      <path d="M-5 5 L2.6 -2.6" {...line} />
    </>
  ),
  mind: c => (
    <>
      <path
        d="M-1 5.6 V3.4 C-3 3.4 -4.2 2.4 -4.2 1.2 L-5.4 0.2 L-4.2 -1 C-4.2 -4 -2 -5.6 0.6 -5.6 C3.6 -5.6 5.4 -3.6 5.4 -1 C5.4 1 4.4 2.2 3.2 2.8 V5.6Z"
        fill={W}
      />
      <path d="M-0.6 -2.8 L2.6 -1.4 L0.6 1 Z" fill="none" stroke={c} strokeWidth="0.8" />
      <circle cx="-0.6" cy="-2.8" r="0.9" fill={c} />
      <circle cx="2.6" cy="-1.4" r="0.9" fill={c} />
      <circle cx="0.6" cy="1" r="0.9" fill={c} />
    </>
  ),
  speech: c => (
    <>
      <path d="M-5.6 -4.6 H5.6 V2.6 H-0.8 L-4 5.6 V2.6 H-5.6Z" fill={W} />
      <path
        d="M-2 1.3 L0 -3.3 L2 1.3 M-1.2 -0.4 H1.2"
        fill="none"
        stroke={c}
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
};

// Clockwise from the top, matching the reference image.
const SECTOR_DATA = [
  { color: '#7b1fa2', icon: 'eye' }, // visual-spatial
  { color: '#6d3a32', icon: 'runner' }, // bodily-kinesthetic
  { color: '#d50000', icon: 'math' }, // logical-mathematical
  { color: '#ff5722', icon: 'people' }, // interpersonal
  { color: '#ffb300', icon: 'music' }, // musical
  { color: '#2e7d32', icon: 'leaf' }, // naturalist
  { color: '#1565c0', icon: 'mind' }, // intrapersonal
  { color: '#1a237e', icon: 'speech' }, // linguistic
];

const CX = 57;
const CY = 41.5;
const R = 34;
const ICON_RADIUS = R * 0.6;
const ICON_SCALE = 0.95;

const polar = (angle, radius) => {
  const rad = ((angle - 90) * Math.PI) / 180;
  return [CX + radius * Math.cos(rad), CY + radius * Math.sin(rad)];
};

const point = angle =>
  polar(angle, R)
    .map(v => v.toFixed(2))
    .join(' ');

const STEP = 360 / SECTOR_DATA.length;

const SECTORS = SECTOR_DATA.map(({ color, icon }, i) => {
  const [ix, iy] = polar((i + 0.5) * STEP, ICON_RADIUS);
  return {
    color,
    icon,
    d: `M${CX} ${CY} L${point(i * STEP)} A${R} ${R} 0 0 1 ${point((i + 1) * STEP)} Z`,
    iconTransform: `translate(${ix.toFixed(2)} ${iy.toFixed(2)}) scale(${ICON_SCALE})`,
  };
});

// Head in profile facing left: crown, forehead, nose, chin, neck.
const HEAD =
  'M33 96 L33 81 C25 80 20 76 20 70 L20 63 L14 61 C11.5 60 11 58 12.5 56 L19 46 ' +
  'C18 22 35 6 57 6 C80 6 95 22 95 43 C95 59 88 70 78 77 L78 96 Z';

const StyledSymbol = styled.svg`
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;

  /* Fixed light head and white dividers in both themes, like the
     reference, so the dark navy sector never sits on a dark head. The
     outline keeps the head visible on the light theme's background. */
  .head {
    fill: #eef1f7;
    stroke: var(--slate);
    stroke-width: 1.2;
  }

  .sector {
    stroke: #ffffff;
    stroke-width: 1.4;
    stroke-linejoin: round;
  }
`;

const GiftednessSymbol = ({ label, className }) => (
  <StyledSymbol
    className={className}
    viewBox="8 4 90 94"
    role={label ? 'img' : undefined}
    aria-label={label || undefined}
    aria-hidden={label ? undefined : 'true'}
    focusable="false"
  >
    {label && <title>{label}</title>}
    <path className="head" d={HEAD} />
    {SECTORS.map(({ color, d }) => (
      <path key={color} className="sector" d={d} fill={color} />
    ))}
    {SECTORS.map(({ color, icon, iconTransform }) => (
      <g key={icon} transform={iconTransform} aria-hidden="true">
        {ICONS[icon](color)}
      </g>
    ))}
  </StyledSymbol>
);

GiftednessSymbol.propTypes = {
  label: PropTypes.string,
  className: PropTypes.string,
};

export default GiftednessSymbol;
