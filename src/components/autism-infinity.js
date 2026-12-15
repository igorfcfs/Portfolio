import React from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';

// Rainbow infinity symbol used by the autistic community to represent the
// autism spectrum. Drawn here as a lemniscate of Bernoulli (crossing at 45°,
// like the reference symbol) stretched vertically so the loops look rounder,
// then stroked with a left-to-right red → magenta gradient.

export const AUTISM_SPECTRUM_COLORS = [
  '#ff1f1f', // red
  '#ff8a00', // orange
  '#ffe600', // yellow
  '#16e016', // green
  '#1a3dff', // blue
  '#e600ff', // magenta
];

const A = 50;
const Y_STRETCH = 1.45;
const POINTS = 160;

const buildPath = () => {
  const parts = [];
  for (let i = 0; i <= POINTS; i++) {
    const t = (i / POINTS) * Math.PI * 2;
    const s = Math.sin(t);
    const d = 1 + s * s;
    const x = (A * Math.cos(t)) / d;
    const y = ((A * s * Math.cos(t)) / d) * Y_STRETCH;
    parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return `${parts.join(' ')}Z`;
};

const PATH = buildPath();
const GRADIENT_ID = 'autism-infinity-gradient';

const StyledInfinity = styled.svg`
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
`;

const AutismInfinity = ({ label, className }) => (
  <StyledInfinity
    className={className}
    viewBox="-58 -34 116 68"
    role={label ? 'img' : undefined}
    aria-label={label || undefined}
    aria-hidden={label ? undefined : 'true'}
    focusable="false"
  >
    {label && <title>{label}</title>}
    <defs>
      <linearGradient
        id={GRADIENT_ID}
        gradientUnits="userSpaceOnUse"
        x1="-56"
        y1="0"
        x2="56"
        y2="0"
      >
        {AUTISM_SPECTRUM_COLORS.map((color, i) => (
          <stop key={color} offset={i / (AUTISM_SPECTRUM_COLORS.length - 1)} stopColor={color} />
        ))}
      </linearGradient>
    </defs>
    <path
      d={PATH}
      fill="none"
      stroke={`url(#${GRADIENT_ID})`}
      strokeWidth="11"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  </StyledInfinity>
);

AutismInfinity.propTypes = {
  label: PropTypes.string,
  className: PropTypes.string,
};

export default AutismInfinity;
