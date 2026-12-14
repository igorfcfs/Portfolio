import React from 'react';
import PropTypes from 'prop-types';

/*
 * One flat illustration per stop of the journey. Every colour is a CSS
 * variable from palette.js, so the scenes follow the light/dark theme.
 * `active` is true while the avatar stands at this stop; scenes use it to
 * play their own moment (the rocket lifts off, the dummy takes the kick).
 * Ground line is the bottom edge (y = 260).
 */

const Game = () => (
  <g>
    {/* Retro monitor with a platformer level */}
    <rect x="150" y="70" width="200" height="150" rx="14" fill="var(--lightest-navy)" />
    <rect x="164" y="84" width="172" height="112" rx="6" fill="var(--dark-navy)" />
    <rect x="176" y="168" width="148" height="10" fill="var(--accent)" />
    <rect x="220" y="140" width="40" height="8" fill="var(--accent)" />
    <rect x="280" y="118" width="32" height="8" fill="var(--accent)" />
    <rect x="190" y="152" width="12" height="16" fill="var(--pink)" className="scene-hop" />
    <circle cx="240" cy="128" r="5" fill="var(--blue)" className="scene-pulse" />
    <circle cx="296" cy="106" r="5" fill="var(--blue)" className="scene-pulse" />
    <rect x="230" y="220" width="40" height="26" fill="var(--lightest-navy)" />
    <rect x="200" y="246" width="100" height="14" rx="4" fill="var(--lightest-navy)" />
    {/* Controller */}
    <rect
      x="60"
      y="226"
      width="70"
      height="30"
      rx="14"
      fill="var(--light-navy)"
      stroke="var(--lightest-navy)"
      strokeWidth="3"
    />
    <circle cx="80" cy="241" r="5" fill="var(--accent)" />
    <circle cx="112" cy="241" r="5" fill="var(--pink)" />
  </g>
);

const School = () => (
  <g>
    <rect
      x="120"
      y="110"
      width="250"
      height="150"
      fill="var(--light-navy)"
      stroke="var(--lightest-navy)"
      strokeWidth="3"
    />
    <path d="M110 112 L245 50 L380 112 Z" fill="var(--lightest-navy)" />
    <circle cx="245" cy="88" r="16" fill="var(--navy)" stroke="var(--accent)" strokeWidth="3" />
    <path
      d="M245 78 L245 88 L253 92"
      stroke="var(--accent)"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
    {[140, 190, 280, 330].map(x => (
      <rect key={x} x={x} y="130" width="30" height="34" rx="3" fill="var(--accent-tint-30)" />
    ))}
    {[140, 330].map(x => (
      <rect key={x} x={x} y="184" width="30" height="34" rx="3" fill="var(--accent-tint-30)" />
    ))}
    <rect x="222" y="190" width="46" height="70" rx="4" fill="var(--lightest-navy)" />
    <line x1="400" y1="260" x2="400" y2="120" stroke="var(--slate)" strokeWidth="3" />
    <path d="M400 122 L440 132 L400 142 Z" fill="var(--pink)" className="scene-flag" />
  </g>
);

const Code = () => (
  <g>
    <rect x="120" y="196" width="260" height="12" rx="4" fill="var(--lightest-navy)" />
    <rect x="140" y="208" width="10" height="52" fill="var(--lightest-navy)" />
    <rect x="350" y="208" width="10" height="52" fill="var(--lightest-navy)" />
    <rect
      x="180"
      y="96"
      width="160"
      height="100"
      rx="8"
      fill="var(--light-navy)"
      stroke="var(--lightest-navy)"
      strokeWidth="4"
    />
    {[
      [196, 116, 60, 'var(--pink)'],
      [212, 132, 90, 'var(--accent)'],
      [212, 148, 70, 'var(--blue)'],
      [228, 164, 80, 'var(--accent)'],
      [196, 180, 40, 'var(--pink)'],
    ].map(([x, y, w, c], i) => (
      <rect
        key={i}
        x={x}
        y={y}
        width={w}
        height="6"
        rx="3"
        fill={c}
        className="scene-type"
        style={{ animationDelay: `${i * 0.25}s` }}
      />
    ))}
    <text
      x="260"
      y="80"
      textAnchor="middle"
      fontFamily="var(--font-mono)"
      fontSize="16"
      fill="var(--slate)"
    >
      React · Node · MySQL
    </text>
  </g>
);

const University = () => (
  <g>
    <rect x="110" y="236" width="280" height="24" fill="var(--lightest-navy)" />
    <rect x="124" y="224" width="252" height="14" fill="var(--lightest-navy)" />
    {[140, 190, 240, 290, 340].map(x => (
      <rect
        key={x}
        x={x}
        y="120"
        width="20"
        height="104"
        fill="var(--light-navy)"
        stroke="var(--lightest-navy)"
        strokeWidth="3"
      />
    ))}
    <rect x="118" y="104" width="264" height="16" fill="var(--lightest-navy)" />
    <path
      d="M110 106 L250 46 L390 106 Z"
      fill="var(--light-navy)"
      stroke="var(--lightest-navy)"
      strokeWidth="3"
    />
    <text
      x="250"
      y="94"
      textAnchor="middle"
      fontFamily="var(--font-sans)"
      fontWeight="700"
      fontSize="22"
      fill="var(--accent)"
    >
      USP
    </text>
    {/* Graduation cap */}
    <g className="scene-float">
      <path d="M40 60 L80 44 L120 60 L80 76 Z" fill="var(--pink)" />
      <path d="M58 68 L58 84 Q80 94 102 84 L102 68" fill="var(--pink)" />
      <line x1="116" y1="62" x2="116" y2="84" stroke="var(--accent)" strokeWidth="3" />
    </g>
  </g>
);

const Teacher = () => (
  <g>
    <rect
      x="130"
      y="70"
      width="240"
      height="140"
      rx="6"
      fill="var(--light-navy)"
      stroke="var(--lightest-navy)"
      strokeWidth="8"
    />
    {/* DNA helix drawn on the board */}
    {Array.from({ length: 9 }, (_, i) => {
      const x = 170 + i * 20;
      const dy = Math.sin(i * 0.8) * 26;
      return (
        <g key={i}>
          <line x1={x} y1={140 - dy} x2={x} y2={140 + dy} stroke="var(--slate)" strokeWidth="2" />
          <circle cx={x} cy={140 - dy} r="5" fill="var(--accent)" />
          <circle cx={x} cy={140 + dy} r="5" fill="var(--pink)" />
        </g>
      );
    })}
    <rect x="240" y="210" width="20" height="50" fill="var(--lightest-navy)" />
    <rect x="200" y="252" width="100" height="8" rx="3" fill="var(--lightest-navy)" />
    <text
      x="250"
      y="56"
      textAnchor="middle"
      fontFamily="var(--font-mono)"
      fontSize="15"
      fill="var(--slate)"
    >
      ENEM · Fuvest
    </text>
  </g>
);

const Office = () => (
  <g>
    {[
      [100, 120, 50],
      [160, 60, 70],
      [240, 100, 56],
      [306, 40, 64],
      [380, 130, 44],
    ].map(([x, y, w]) => (
      <g key={x}>
        <rect
          x={x}
          y={y}
          width={w}
          height={260 - y}
          fill="var(--light-navy)"
          stroke="var(--lightest-navy)"
          strokeWidth="3"
        />
        {Array.from({ length: Math.floor((240 - y) / 22) }, (_, r) =>
          [0, 1].map(c => (
            <rect
              key={`${r}-${c}`}
              x={x + 10 + c * (w / 2 - 4)}
              y={y + 12 + r * 22}
              width={w / 2 - 16}
              height="10"
              fill={(r + c + x) % 3 === 0 ? 'var(--accent-tint-50)' : 'var(--accent-tint-20)'}
            />
          )),
        )}
      </g>
    ))}
    <text
      x="338"
      y="32"
      textAnchor="middle"
      fontFamily="var(--font-mono)"
      fontSize="14"
      fill="var(--accent)"
    >
      ENGDB
    </text>
  </g>
);

const Rocket = ({ active }) => (
  <g>
    {/* Launch tower */}
    <rect x="300" y="60" width="14" height="200" fill="var(--lightest-navy)" />
    {[90, 130, 170, 210].map(y => (
      <line
        key={y}
        x1="300"
        y1={y}
        x2="260"
        y2={y + 10}
        stroke="var(--lightest-navy)"
        strokeWidth="4"
      />
    ))}
    <rect x="200" y="246" width="120" height="14" fill="var(--lightest-navy)" />
    <g className={`scene-rocket${active ? ' is-launching' : ''}`}>
      <path
        d="M240 80 Q256 92 256 140 L256 220 L224 220 L224 140 Q224 92 240 80 Z"
        fill="var(--white)"
        stroke="var(--lightest-navy)"
        strokeWidth="3"
      />
      <circle
        cx="240"
        cy="140"
        r="10"
        fill="var(--blue)"
        stroke="var(--lightest-navy)"
        strokeWidth="3"
      />
      <path d="M224 190 L206 230 L224 222 Z" fill="var(--pink)" />
      <path d="M256 190 L274 230 L256 222 Z" fill="var(--pink)" />
      <path d="M228 220 Q240 270 252 220 Z" fill="var(--accent)" className="scene-flame" />
      <text
        x="240"
        y="176"
        textAnchor="middle"
        fontFamily="var(--font-mono)"
        fontSize="11"
        fontWeight="700"
        fill="var(--navy)"
      >
        NASA
      </text>
    </g>
    {[60, 110, 380, 420].map((x, i) => (
      <circle key={x} cx={x} cy={40 + i * 18} r="2.5" fill="var(--slate)" className="scene-pulse" />
    ))}
  </g>
);

Rocket.propTypes = { active: PropTypes.bool };

const Dojo = ({ active }) => (
  <g>
    {/* Torii-style gate */}
    <rect x="96" y="40" width="300" height="16" rx="4" fill="var(--pink)" />
    <rect x="110" y="70" width="270" height="10" fill="var(--pink)" />
    <rect x="130" y="56" width="16" height="204" fill="var(--pink)" />
    <rect x="344" y="56" width="16" height="204" fill="var(--pink)" />
    {/* Training dummy (makiwara) */}
    <g className={`scene-dummy${active ? ' is-hit' : ''}`}>
      <rect x="236" y="120" width="26" height="140" rx="6" fill="var(--lightest-navy)" />
      <rect
        x="230"
        y="140"
        width="38"
        height="50"
        rx="8"
        fill="var(--light-navy)"
        stroke="var(--slate)"
        strokeWidth="3"
      />
    </g>
    {active && (
      <g className="scene-impact">
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={226 + Math.cos(a) * 12}
              y1={165 + Math.sin(a) * 12}
              x2={226 + Math.cos(a) * 26}
              y2={165 + Math.sin(a) * 26}
              stroke="var(--accent)"
              strokeWidth="4"
              strokeLinecap="round"
            />
          );
        })}
      </g>
    )}
    <text
      x="246"
      y="108"
      textAnchor="middle"
      fontFamily="var(--font-sans)"
      fontSize="18"
      fill="var(--slate)"
    >
      武神館
    </text>
  </g>
);

Dojo.propTypes = { active: PropTypes.bool };

const SCENES = {
  game: Game,
  school: School,
  code: Code,
  university: University,
  teacher: Teacher,
  office: Office,
  rocket: Rocket,
  dojo: Dojo,
};

const Scene = ({ type, active }) => {
  const Component = SCENES[type] || Code;
  return (
    <svg
      viewBox="0 0 460 262"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      <Component active={active} />
    </svg>
  );
};

Scene.propTypes = {
  type: PropTypes.string.isRequired,
  active: PropTypes.bool,
};

export default Scene;
