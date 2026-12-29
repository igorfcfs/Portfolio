import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { withPrefix } from 'gatsby';
import { useIntl } from 'gatsby-plugin-intl';
import styled, { keyframes } from 'styled-components';
import { usePrefersReducedMotion } from '@hooks';
import { palette } from '@styles/palette';
import { StageButton } from './stage-button';

const WorldMap = lazy(() => import('./world-map'));

/*
 * Igor running around a little planet. The scene (three.js and the models) is
 * only downloaded close to the section and only draws while it is on screen.
 * Until then, and where WebGL is missing, a still picture stands in.
 * A button squeezes the planet into a black hole.
 * A second view, loaded on demand, shows the real world as a map.
 * Port of https://21st.dev/@fadeichev2121/components/orbit-delivery-hero
 */

const GREETING_MS = 4200;

const Stage = styled.div`
  position: relative;
  width: 100%;
  height: 600px;
  /* The planet floats in space, so this stays dark in both themes. */
  background-color: var(--canvas-bg);
  background-image: radial-gradient(1px 1px at 12% 18%, #fff, transparent),
    radial-gradient(1.5px 1.5px at 27% 7%, #cfe3ff, transparent),
    radial-gradient(1px 1px at 38% 24%, #fff, transparent),
    radial-gradient(1px 1px at 61% 5%, #fff, transparent),
    radial-gradient(1.5px 1.5px at 74% 27%, #fff, transparent),
    radial-gradient(1px 1px at 88% 12%, #cfe3ff, transparent),
    radial-gradient(1.5px 1.5px at 94% 33%, #fff, transparent),
    radial-gradient(1px 1px at 5% 36%, #fff, transparent);
  border-radius: 12px;
  overflow: hidden;
  cursor: grab;
  /* Around the planet, vertical swipes scroll the page (see Grip). */
  touch-action: pan-y;
  user-select: none;

  &:active {
    cursor: grabbing;
  }

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  @media (max-width: 768px) {
    height: 480px;
  }

  canvas,
  img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    transition: opacity 0.6s ease;
  }

  canvas {
    opacity: 0;
  }

  img {
    object-fit: contain;
    pointer-events: none;
  }

  /* Global styles blur images without alt text. */
  && img {
    filter: none;
  }

  &.is-ready canvas {
    opacity: 1;
  }

  &.is-ready img {
    opacity: 0;
  }
`;

const Bubble = styled.p`
  position: absolute;
  /* --leap goes from 0 to 1 as he leaps to the Moon. */
  top: calc(var(--head, 14px) + 6px + var(--leap, 0) * var(--drop, 0px));
  left: calc(50% + 48px - var(--leap, 0) * var(--aside, 0px));
  margin: 0;
  padding: 10px 16px;
  border-radius: 16px 16px 16px 4px;
  background: ${palette.dark.white};
  color: ${palette.dark.navy};
  font-size: var(--fz-lg);
  font-weight: 600;
  line-height: 1.2;
  pointer-events: none;
  opacity: ${({ $shown }) => ($shown ? 1 : 0)};
  transform: ${({ $shown }) => ($shown ? 'none' : 'translateY(6px) scale(0.94)')};
  transform-origin: bottom left;
  transition: opacity 0.2s ease, transform 0.2s ease;
`;

const PauseButton = styled(StageButton)`
  position: absolute;
  right: 16px;
  bottom: 16px;
`;

const CollapseButton = styled(StageButton)`
  position: absolute;
  left: 16px;
  bottom: 16px;
`;

const appear = keyframes`
  from {
    opacity: 0;
  }
`;

const Reading = styled.div`
  position: absolute;
  right: 16px;
  bottom: 76px;
  left: 16px;
  color: ${palette.dark.white};
  font-size: var(--fz-sm);
  line-height: 1.4;
  text-align: center;
  text-wrap: balance;
  pointer-events: none;

  p {
    max-width: 420px;
    margin: 0 auto;
    /* The radius counts down first. */
    animation: ${appear} 0.5s ease 2.2s backwards;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }

  strong {
    display: block;
    margin-bottom: 4px;
    font-family: var(--font-mono);
    font-size: var(--fz-lg);
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }
`;

// The planet's disc: a finger on it turns the planet in every direction, while
// the rest of the stage still scrolls the page. The round corners count for
// touches too. Sized by the scene.
const Grip = styled.div`
  position: absolute;
  left: 50%;
  border-radius: 50%;
  transform: translateX(-50%);
  touch-action: none;
`;

const Views = styled.div`
  position: absolute;
  top: 16px;
  left: 16px;
  display: flex;

  button:first-child {
    border-radius: var(--border-radius) 0 0 var(--border-radius);
  }

  button:last-child {
    border-left: 0;
    border-radius: 0 var(--border-radius) var(--border-radius) 0;
  }
`;

// 6,371 km down to 8.9 mm, always in a unit that reads well.
const formatRadius = (meters, locale) => {
  const [unit, size, digits] = [
    ['kilometer', 1e3, 0],
    ['meter', 1, 0],
    ['centimeter', 1e-2, 0],
  ].find(([, least]) => meters >= least) || ['millimeter', 1e-3, 1];
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    maximumFractionDigits: digits,
  }).format(meters / size);
};

const isLiteDevice = () =>
  window.matchMedia('(max-width: 768px)').matches ||
  (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4;

const Globe = ({ language }) => {
  const intl = useIntl();
  const reduced = usePrefersReducedMotion();
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const gripRef = useRef(null);
  const pointer = useRef(null);
  const reducedRef = useRef(reduced);
  const syncRef = useRef(null);
  const viewRef = useRef('planet');
  const radius = useRef('');
  const radiusRef = useRef(null);
  const [view, setView] = useState('planet');
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [greeting, setGreeting] = useState(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    let scene = null;
    let requested = false;
    let disposed = false;
    let visible = false;

    const sync = () => {
      if (!scene) {
        return;
      }
      if (visible && !document.hidden && viewRef.current === 'planet') {
        scene.start();
      } else {
        scene.stop();
      }
    };
    syncRef.current = sync;
    const resize = () => {
      if (scene) {
        const { head, aside, drop, disc } = scene.resize(stage.clientWidth || 1, stage.clientHeight || 1);
        const grip = gripRef.current;
        if (grip) {
          grip.style.width = `${disc.size}px`;
          grip.style.height = `${disc.size}px`;
          grip.style.bottom = `${disc.bottom}px`;
        }
        stage.style.setProperty('--head', `${Math.round(head)}px`);
        stage.style.setProperty('--aside', `${Math.round(aside)}px`);
        stage.style.setProperty('--drop', `${Math.round(drop)}px`);
      }
    };

    const load = async () => {
      requested = true;
      try {
        const { default: createGlobeScene } = await import('./globe-scene');
        const created = await createGlobeScene(canvas, {
          base: withPrefix('/globe'),
          lite: isLiteDevice(),
          reducedMotion: reducedRef.current,
          onLeap: leap => stage.style.setProperty('--leap', leap.toFixed(3)),
          onRadius: meters => {
            radius.current = formatRadius(meters, intl.locale);
            if (radiusRef.current) {
              radiusRef.current.textContent = radius.current;
            }
          },
        });
        if (disposed) {
          created.dispose();
          return;
        }
        scene = created;
        scene.setReducedMotion(reducedRef.current);
        sceneRef.current = scene;
        resize();
        sync();
        setReady(true);
      } catch (error) {
        // No WebGL, or a file failed: the still picture stays.
        console.warn('[globe] scene failed to load:', error && error.message);
      }
    };

    const near = new IntersectionObserver(
      entries => {
        if (entries[entries.length - 1].isIntersecting && !requested) {
          load();
          near.disconnect();
        }
      },
      { rootMargin: '500px 0px' },
    );
    near.observe(stage);
    const seen = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    seen.observe(stage);
    const sizes = new ResizeObserver(resize);
    sizes.observe(stage);
    document.addEventListener('visibilitychange', sync);
    const onLost = event => {
      event.preventDefault();
      setReady(false);
      setCollapsed(false);
      stage.style.removeProperty('--leap');
      if (scene) {
        scene.dispose();
        scene = null;
        sceneRef.current = null;
      }
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      disposed = true;
      near.disconnect();
      seen.disconnect();
      sizes.disconnect();
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('webglcontextlost', onLost);
      if (scene) {
        scene.dispose();
      }
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    reducedRef.current = reduced;
    if (sceneRef.current) {
      sceneRef.current.setReducedMotion(reduced);
    }
  }, [reduced]);

  // Only one of the two views draws at a time.
  useEffect(() => {
    viewRef.current = view;
    syncRef.current();
  }, [view]);

  // Picking a language makes him stop and say hello in it.
  useEffect(() => {
    if (!ready || !language) {
      return undefined;
    }
    setGreeting(language);
    setShown(true);
    if (sceneRef.current) {
      sceneRef.current.halt(true);
      sceneRef.current.wave();
    }
    const timer = setTimeout(() => setShown(false), GREETING_MS);
    return () => clearTimeout(timer);
  }, [language, ready]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.halt(paused || shown);
    }
  }, [paused, shown]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.pause(paused);
    }
  }, [paused]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.collapse(collapsed);
    }
  }, [collapsed]);

  const onPointerDown = event => {
    if (
      view !== 'planet' ||
      !sceneRef.current ||
      event.button !== 0 ||
      event.target.closest('button')
    ) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    sceneRef.current.grab();
  };
  const onPointerMove = event => {
    const from = pointer.current;
    if (!from || from.id !== event.pointerId || !sceneRef.current) {
      return;
    }
    const k = 2.6 / event.currentTarget.clientWidth;
    sceneRef.current.turn((event.clientX - from.x) * k, (event.clientY - from.y) * k * 0.7);
    from.x = event.clientX;
    from.y = event.clientY;
  };
  const onPointerEnd = event => {
    if (pointer.current && pointer.current.id === event.pointerId) {
      pointer.current = null;
      if (sceneRef.current) {
        sceneRef.current.release();
      }
    }
  };
  const onKeyDown = event => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (direction && sceneRef.current && event.target === event.currentTarget) {
      event.preventDefault();
      sceneRef.current.nudge(direction);
    }
  };

  return (
    <Stage
      ref={stageRef}
      className={ready ? 'is-ready' : ''}
      role="group"
      tabIndex={view === 'planet' ? 0 : undefined}
      aria-label={intl.formatMessage({ id: 'academic_languages_globe' })}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
    >
      <img src={withPrefix('/globe/poster.webp')} alt="" loading="lazy" draggable="false" />
      <canvas ref={canvasRef} aria-hidden="true" />
      <Grip ref={gripRef} aria-hidden="true" />
      <Bubble $shown={ready && shown} aria-hidden="true" lang={greeting ? greeting.id : undefined}>
        {greeting && greeting.hello}
      </Bubble>
      {view === 'planet' && ready && (
        <CollapseButton type="button" onClick={() => setCollapsed(!collapsed)}>
          {intl.formatMessage({
            id: collapsed ? 'academic_languages_restore' : 'academic_languages_collapse',
          })}
        </CollapseButton>
      )}
      <Reading aria-live="polite">
        {view === 'planet' && collapsed && (
          <>
            <strong ref={radiusRef} aria-hidden="true">
              {radius.current}
            </strong>
            <p>{intl.formatMessage({ id: 'academic_languages_hole' })}</p>
          </>
        )}
      </Reading>
      {view === 'planet' && ready && !reduced && (
        <PauseButton type="button" onClick={() => setPaused(!paused)}>
          {intl.formatMessage({
            id: paused ? 'academic_languages_resume' : 'academic_languages_pause',
          })}
        </PauseButton>
      )}
      {view === 'map' && (
        <Suspense fallback={null}>
          <WorldMap coords={language ? language.coords : undefined} reduced={reduced} />
        </Suspense>
      )}
      <Views>
        {['planet', 'map'].map(id => (
          <StageButton
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
          >
            {intl.formatMessage({ id: `academic_languages_view_${id}` })}
          </StageButton>
        ))}
      </Views>
    </Stage>
  );
};

Globe.propTypes = {
  language: PropTypes.shape({
    id: PropTypes.string,
    hello: PropTypes.string,
    coords: PropTypes.arrayOf(PropTypes.number),
  }),
};

export default Globe;
