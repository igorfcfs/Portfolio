import React, { useEffect, useRef, useState, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useStaticQuery, graphql } from 'gatsby';
import styled, { css, keyframes } from 'styled-components';
import { FormattedMessage, useIntl } from 'gatsby-plugin-intl';
import { srConfig } from '@config';
import sr from '@utils/sr';
import { usePrefersReducedMotion } from '@hooks';
import Avatar from '../journey/avatar';
import Scene from '../journey/scenes';

/*
 * "Journey": Igor's avatar walks through one scene per stop of his path.
 * Scrolling the page moves the scenes sideways inside a framed stage; the
 * page background itself never moves. Stops come from content/journey.
 * Reduced motion gets a plain vertical list with the same scenes.
 */

const PX_PER_STOP_VH = 60;

const launch = keyframes`
  0%, 20% { transform: translateY(0); }
  24%, 28%, 32% { transform: translateY(-2px) translateX(1px); }
  26%, 30% { transform: translateY(1px) translateX(-1px); }
  70% { transform: translateY(-150px); opacity: 1; }
  71% { opacity: 0; }
  85% { transform: translateY(0); opacity: 0; }
  100% { transform: translateY(0); opacity: 1; }
`;

const flame = keyframes`
  0%, 100% { transform: scaleY(1); }
  50% { transform: scaleY(1.35); }
`;

const hop = keyframes`
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-18px); }
`;

const pulse = keyframes`
  0%, 100% { opacity: 0.35; }
  50% { opacity: 1; }
`;

const flag = keyframes`
  0%, 100% { transform: skewY(0deg); }
  50% { transform: skewY(-8deg); }
`;

const type = keyframes`
  0% { transform: scaleX(0); }
  40%, 100% { transform: scaleX(1); }
`;

const float = keyframes`
  0%, 100% { transform: translateY(0) rotate(-6deg); }
  50% { transform: translateY(-10px) rotate(4deg); }
`;

/* In step with the avatar's 1.4s kick: the foot lands at about 35%. */
const hit = keyframes`
  0%, 32% { transform: rotate(0deg); }
  40% { transform: rotate(9deg); }
  60%, 100% { transform: rotate(0deg); }
`;

const impact = keyframes`
  0%, 32% { opacity: 0; transform: scale(0.6); }
  38% { opacity: 1; transform: scale(1); }
  55%, 100% { opacity: 0; transform: scale(1.25); }
`;

const sceneStyles = css`
  svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  svg * {
    transform-box: fill-box;
  }
  .scene-hop {
    animation: ${hop} 1.2s ease-in-out infinite;
  }
  .scene-pulse {
    animation: ${pulse} 2s ease-in-out infinite;
  }
  .scene-flag {
    transform-origin: left center;
    animation: ${flag} 1.6s ease-in-out infinite;
  }
  .scene-type {
    transform-origin: left center;
    animation: ${type} 2.4s ease-out infinite;
  }
  .scene-float {
    transform-origin: center;
    animation: ${float} 3s ease-in-out infinite;
  }
  .scene-flame {
    transform-origin: center top;
    animation: ${flame} 0.25s ease-in-out infinite;
  }
  .scene-rocket.is-launching {
    animation: ${launch} 3.2s ease-in infinite;
  }
  .scene-dummy {
    transform-origin: center bottom;
  }
  .scene-dummy.is-hit {
    animation: ${hit} 1.4s ease-in-out infinite;
  }
  .scene-impact {
    transform-origin: center;
    animation: ${impact} 1.4s ease-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    svg * {
      animation: none !important;
    }
  }
`;

const StyledJourney = styled.section`
  max-width: 1000px;

  .journey-intro {
    max-width: 600px;
    margin-bottom: 30px;
    color: var(--slate);
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .scroller {
    position: relative;
  }

  .stage {
    position: sticky;
    top: 0;
    height: 100vh;
    height: 100svh;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 16px;
    padding: calc(var(--nav-scroll-height) + 10px) 0 20px;
  }

  .frame {
    position: relative;
    flex: 0 1 auto;
    height: min(52vh, 440px);
    min-height: 240px;
    border-radius: 16px;
    border: 1px solid var(--lightest-navy);
    background: linear-gradient(180deg, var(--navy) 0%, var(--light-navy) 100%);
    overflow: hidden;
    box-shadow: 0 20px 40px -20px var(--navy-shadow);
  }

  .ground {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 10%;
    background: var(--lightest-navy);
    opacity: 0.55;
  }

  .track {
    position: absolute;
    inset: 0 0 10% 0;
    display: flex;
    will-change: transform;
  }

  .panel {
    flex: 0 0 100%;
    height: 100%;
    padding: 6% 4% 0 22%;
    ${sceneStyles}
  }

  .avatar {
    position: absolute;
    left: 4%;
    bottom: 4%;
    height: 66%;
    aspect-ratio: 200 / 362;
    z-index: 2;
    transition: left 0.6s ease-in-out;
    filter: drop-shadow(0 8px 10px var(--navy-shadow));
  }

  .card {
    min-height: 150px;
    padding: 18px 22px;
    border-radius: var(--border-radius);
    background: var(--light-navy);
    box-shadow: 0 10px 30px -15px var(--navy-shadow);

    .year {
      font-family: var(--font-mono);
      font-size: var(--fz-sm);
      color: var(--accent);
    }
    h3 {
      margin: 4px 0 2px;
      color: var(--lightest-slate);
      font-size: clamp(18px, 3vw, 24px);
    }
    .place {
      margin: 0 0 8px;
      font-family: var(--font-mono);
      font-size: var(--fz-xs);
      color: var(--light-slate);
    }
    p {
      margin: 0;
      color: var(--slate);
      font-size: var(--fz-md);
    }
    a {
      ${({ theme }) => theme.mixins.inlineLink};
    }
  }

  .card-body {
    animation: cardIn 0.35s ease-out;
  }

  @keyframes cardIn {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  .dots {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;

    button {
      width: 10px;
      height: 10px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--lightest-navy);
      cursor: pointer;
      transition: transform 0.2s ease, background 0.2s ease;
    }
    button.is-active {
      background: var(--accent);
      transform: scale(1.4);
    }
  }

  @media (max-width: 768px) {
    .frame {
      height: min(46vh, 360px);
    }
    .panel {
      padding: 10% 2% 0 30%;
    }
    .avatar {
      left: 2%;
      height: 62%;
    }
    .card {
      min-height: 170px;
      padding: 14px 16px;
    }
  }

  /* Short screens (landscape phones): everything must fit the sticky
     stage, so the frame shrinks and the card text is clamped. */
  @media (max-height: 600px) {
    .stage {
      gap: 6px;
      padding: calc(var(--nav-scroll-height) + 4px) 0 6px;
    }
    .frame {
      height: 36vh;
      min-height: 0;
    }
    .stage .card {
      min-height: 0;
      padding: 10px 14px;

      p:not(.place) {
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
    }
  }

  /* Reduced motion: a plain list, same content. */
  .static-list {
    display: grid;
    gap: 24px;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: grid;
      grid-template-columns: minmax(120px, 220px) 1fr;
      gap: 20px;
      align-items: center;
    }
    .static-scene {
      height: 130px;
      border-radius: 12px;
      background: var(--light-navy);
      overflow: hidden;
      ${sceneStyles}
    }

    @media (max-width: 480px) {
      li {
        grid-template-columns: 1fr;
        gap: 8px;
      }
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .card-body {
      animation: none;
    }
  }
`;

// `linkable` is false where the text is not shown on screen (the sr-only
// list); `focusable` is false inside the aria-hidden stage.
const StopText = ({ stop, linkLabel, linkable = true, focusable = true }) => (
  <>
    {stop.year && <span className="year">{stop.year}</span>}
    <h3>{stop.title}</h3>
    <p className="place">{stop.place}</p>
    <p>
      {stop.text}
      {stop.link && linkable && (
        <>
          {' '}
          <a
            href={stop.link}
            aria-label={linkLabel}
            title={linkLabel}
            tabIndex={focusable ? undefined : -1}
          >
            →
          </a>
        </>
      )}
    </p>
  </>
);

StopText.propTypes = {
  stop: PropTypes.object.isRequired,
  linkLabel: PropTypes.string,
  linkable: PropTypes.bool,
  focusable: PropTypes.bool,
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const Journey = () => {
  const data = useStaticQuery(graphql`
    query {
      journey: allMarkdownRemark(filter: { fileAbsolutePath: { regex: "/content/journey/" } }) {
        nodes {
          frontmatter {
            lang
            stops {
              year
              title
              place
              text
              scene
              link
            }
          }
        }
      }
    }
  `);

  const intl = useIntl();
  const { locale } = intl;
  const linkLabel = intl.formatMessage({ id: 'journey_link', defaultMessage: 'See project' });
  const node =
    data.journey.nodes.find(n => (n.frontmatter.lang || 'en') === locale) ||
    data.journey.nodes.find(n => !n.frontmatter.lang);
  const stops = (node && node.frontmatter.stops) || [];
  const count = stops.length;

  const prefersReducedMotion = usePrefersReducedMotion();
  const revealContainer = useRef(null);
  const scrollerRef = useRef(null);
  const trackRef = useRef(null);
  const frameRef = useRef(null);
  const avatarRef = useRef(null);
  const [active, setActive] = useState(0);
  const [pose, setPose] = useState('wave');
  const [atDummy, setAtDummy] = useState(false);

  useEffect(() => {
    if (prefersReducedMotion || !revealContainer.current) {
      return;
    }
    sr.reveal(revealContainer.current, srConfig());
  }, [prefersReducedMotion]);

  // Scroll position -> target stop (float). A rAF loop eases the track
  // towards it, so a fast flick never jumps, and the easing speed sets the
  // avatar's gait.
  useEffect(() => {
    if (prefersReducedMotion || !scrollerRef.current || count < 2) {
      return undefined;
    }
    const scroller = scrollerRef.current;
    let target = 0;
    let pos = 0;
    let frame = null;
    let still = 0;
    let lastIndex = -1;
    let lastPose = '';

    const readTarget = () => {
      const rect = scroller.getBoundingClientRect();
      const total = scroller.offsetHeight - window.innerHeight;
      const p = total > 0 ? clamp(-rect.top / total, 0, 1) : 0;
      target = p * (count - 1);
    };

    const setPoseOnce = next => {
      if (next !== lastPose) {
        lastPose = next;
        setPose(next);
      }
    };

    const tick = () => {
      const delta = target - pos;
      pos += delta * 0.12;
      if (Math.abs(delta) < 0.0005) {
        pos = target;
      }
      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${-pos * 100}%, 0, 0)`;
      }
      const index = Math.round(pos);
      if (index !== lastIndex) {
        lastIndex = index;
        setActive(index);
      }
      const speed = Math.abs(delta * 0.12);
      if (speed > 0.03) {
        setPoseOnce('run');
        still = 0;
      } else if (speed > 0.002) {
        setPoseOnce('walk');
        still = 0;
      } else {
        still += 1;
        if (still > 6) {
          const scene = stops[index] && stops[index].scene;
          if (scene === 'dojo') {
            setPoseOnce('kick');
          } else if (index === 0) {
            setPoseOnce('wave');
          } else {
            setPoseOnce('idle');
          }
        }
      }
      frame = pos === target && still > 6 ? null : requestAnimationFrame(tick);
    };

    const onScroll = () => {
      readTarget();
      if (!frame) {
        frame = requestAnimationFrame(tick);
      }
    };

    readTarget();
    pos = target;
    frame = requestAnimationFrame(tick);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) {
        cancelAnimationFrame(frame);
      }
    };
  }, [prefersReducedMotion, count, stops]);

  // At the dojo the avatar walks up to the training dummy before kicking.
  useEffect(() => {
    const avatar = avatarRef.current;
    if (!avatar) {
      return undefined;
    }
    if (pose !== 'kick') {
      avatar.style.left = '';
      setAtDummy(false);
      return undefined;
    }
    const dummy =
      trackRef.current && trackRef.current.children[active].querySelector('.scene-dummy');
    if (!dummy || !frameRef.current) {
      return undefined;
    }
    const frameBox = frameRef.current.getBoundingClientRect();
    const dummyBox = dummy.getBoundingClientRect();
    const avatarBox = avatar.getBoundingClientRect();
    // The kicking foot reaches about one avatar width from its left edge.
    avatar.style.left = `${Math.max(0, dummyBox.left - frameBox.left - avatarBox.width * 1.12)}px`;
    const timer = setTimeout(() => setAtDummy(true), 650);
    return () => clearTimeout(timer);
  }, [pose, active]);

  const goTo = useCallback(
    index => {
      const scroller = scrollerRef.current;
      if (!scroller || count < 2) {
        return;
      }
      const top = scroller.getBoundingClientRect().top + window.scrollY;
      const total = scroller.offsetHeight - window.innerHeight;
      window.scrollTo({ top: top + (index / (count - 1)) * total, behavior: 'smooth' });
    },
    [count],
  );

  if (!count) {
    return null;
  }

  const heading = (
    <h2 className="numbered-heading">
      <FormattedMessage id="journey_heading" defaultMessage="My Journey" />
    </h2>
  );

  if (prefersReducedMotion) {
    return (
      <StyledJourney id="journey">
        {heading}
        <ol className="static-list">
          {stops.map((stop, i) => (
            <li key={i}>
              <div className="static-scene">
                <Scene type={stop.scene} />
              </div>
              <div className="card">
                <StopText stop={stop} linkLabel={linkLabel} />
              </div>
            </li>
          ))}
        </ol>
      </StyledJourney>
    );
  }

  const current = stops[clamp(active, 0, count - 1)];

  return (
    <StyledJourney id="journey">
      <div ref={revealContainer}>
        {heading}
        <p className="journey-intro">
          <FormattedMessage
            id="journey_intro"
            defaultMessage="Scroll to walk through it with me."
          />
        </p>
      </div>

      {/* Screen readers and search engines get every stop at once. */}
      <ol className="sr-only">
        {stops.map((stop, i) => (
          <li key={i}>
            <StopText stop={stop} linkable={false} />
          </li>
        ))}
      </ol>

      <div
        className="scroller"
        ref={scrollerRef}
        style={{ height: `${count * PX_PER_STOP_VH + 100}vh` }}
      >
        <div className="stage" aria-hidden="true">
          <div className="frame" ref={frameRef}>
            <div className="ground" />
            <div className="track" ref={trackRef}>
              {stops.map((stop, i) => (
                <div className="panel" key={i}>
                  <Scene
                    type={stop.scene}
                    active={i === active && (stop.scene !== 'dojo' || atDummy)}
                  />
                </div>
              ))}
            </div>
            <div className="avatar" ref={avatarRef}>
              <Avatar pose={pose === 'kick' && !atDummy ? 'walk' : pose} />
            </div>
          </div>

          <div className="card">
            <div className="card-body" key={active}>
              <StopText stop={current} linkLabel={linkLabel} focusable={false} />
            </div>
          </div>

          <ol className="dots">
            {stops.map((stop, i) => (
              <li key={i}>
                <button
                  type="button"
                  tabIndex={-1}
                  className={i === active ? 'is-active' : ''}
                  onClick={() => goTo(i)}
                  title={stop.title}
                />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </StyledJourney>
  );
};

export default Journey;
