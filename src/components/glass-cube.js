import React, { useEffect, useRef, useState } from 'react';
import { withPrefix } from 'gatsby';
import { useIntl } from 'gatsby-plugin-intl';
import styled from 'styled-components';
import { usePrefersReducedMotion } from '@hooks';
import palettes from './glass-cube-palettes';

/*
 * A glass cube lit from inside. The scene is built some screens before the
 * section and only draws while it is on screen. Until then, and where WebGL 2
 * is missing, a sharp picture of its first frame stands in.
 * Port of https://21st.dev/@vilqor/components/glass-cube
 */

const DEFAULT_PALETTE = 'ocean';

const Wrapper = styled.div`
  width: 100%;
`;

const Stage = styled.div`
  position: relative;
  width: 100%;
  height: 540px;
  /* Vertical swipes scroll the page; horizontal ones turn the cube. */
  touch-action: pan-y;
  user-select: none;

  &.is-ready {
    cursor: grab;
  }

  &.is-ready:active {
    cursor: grabbing;
  }

  @media (max-width: 768px) {
    height: 360px;
  }

  canvas,
  img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    /* The picture is the scene's first frame, so they swap at once: during a
       fade the moving cube would show double. */
    transition: none;
  }

  canvas {
    opacity: 0;
  }

  /* Global styles blur images without alt text. */
  && img {
    object-fit: contain;
    filter: none;
    pointer-events: none;
  }

  html[data-theme='light'] & .night,
  html:not([data-theme='light']) & .day {
    display: none;
  }

  &.is-ready canvas {
    opacity: 1;
  }

  &.is-ready img {
    opacity: 0;
  }
`;

const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 40px;
`;

// White in both themes, so the light colors stand out the same way.
const Palette = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 16px 7px 8px;
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 6px 20px rgba(10, 25, 47, 0.18);

  @media (max-width: 480px) {
    gap: 6px;
    padding-right: 12px;
  }

  @media (max-width: 370px) {
    flex-wrap: wrap;
    justify-content: center;
    max-width: 250px;
    padding: 10px;
    border-radius: 22px;
  }
`;

const PaletteName = styled.span`
  position: relative;
  top: 1px;
  min-width: 72px;
  padding-left: 4px;
  color: #23262f;
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;

  @media (max-width: 370px) {
    width: 100%;
    padding: 4px 0 0;
    text-align: center;
  }
`;

const Dot = styled.button`
  flex: none;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: ${({ $colors }) => `linear-gradient(0deg, ${$colors.join(', ')})`};
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.1);
  cursor: pointer;

  &[aria-pressed='true'] {
    box-shadow: 0 0 0 2px #fff, 0 0 0 4px #23262f;
  }

  &:focus-visible {
    outline: 2px solid #23262f;
    outline-offset: 5px;
  }

  @media (max-width: 480px) {
    width: 22px;
    height: 22px;
  }
`;

const PauseButton = styled.button`
  padding: 7px 12px;
  border: 1px solid var(--accent);
  border-radius: var(--border-radius);
  background: transparent;
  color: var(--accent);
  font-family: var(--font-mono);
  font-size: var(--fz-xxs);
  line-height: 1;
  cursor: pointer;
`;

const Focusable = styled.div`
  border-radius: 12px;

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
`;

const pageTheme = () =>
  document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

const GlassCube = () => {
  const intl = useIntl();
  const reduced = usePrefersReducedMotion();
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const cubeRef = useRef(null);
  const pointer = useRef(null);
  const reducedRef = useRef(reduced);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [palette, setPalette] = useState(DEFAULT_PALETTE);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    let cube = null;
    let requested = false;
    let disposed = false;
    let visible = false;

    const sync = () => {
      if (!cube) {
        return;
      }
      if (visible && !document.hidden) {
        cube.start();
      } else {
        cube.stop();
      }
    };

    const load = async () => {
      requested = true;
      try {
        const { default: createGlassCube } = await import('./glass-cube-scene');
        const created = await createGlassCube(canvas, {
          reducedMotion: reducedRef.current,
          palette: DEFAULT_PALETTE,
          theme: pageTheme(),
        });
        if (disposed) {
          created.dispose();
          return;
        }
        cube = created;
        cube.setReducedMotion(reducedRef.current);
        cube.setTheme(pageTheme());
        cubeRef.current = cube;
        cube.resize();
        sync();
        setReady(true);
      } catch (error) {
        // No WebGL 2, or the shaders failed: the still picture stays.
        console.warn('[cube] scene failed to load:', error && error.message);
      }
    };

    const near = new IntersectionObserver(
      entries => {
        if (entries[entries.length - 1].isIntersecting && !requested) {
          load();
          near.disconnect();
        }
      },
      { rootMargin: '2500px 0px' },
    );
    near.observe(stage);
    const seen = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    seen.observe(stage);
    const resize = () => cube && cube.resize();
    const sizes = new ResizeObserver(resize);
    try {
      // In device pixels, so page zoom and a move to another screen count too.
      sizes.observe(stage, { box: 'device-pixel-content-box' });
    } catch (error) {
      sizes.observe(stage); // Safari
    }
    window.addEventListener('resize', resize);
    const themes = new MutationObserver(() => cube && cube.setTheme(pageTheme()));
    themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('visibilitychange', sync);
    const onLost = event => {
      event.preventDefault();
      setReady(false);
      if (cube) {
        cube.stop();
        cube = null;
        cubeRef.current = null;
      }
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      disposed = true;
      near.disconnect();
      seen.disconnect();
      sizes.disconnect();
      window.removeEventListener('resize', resize);
      themes.disconnect();
      document.removeEventListener('visibilitychange', sync);
      canvas.removeEventListener('webglcontextlost', onLost);
      if (cube) {
        cube.dispose();
      }
      cubeRef.current = null;
    };
  }, []);

  useEffect(() => {
    reducedRef.current = reduced;
    if (cubeRef.current) {
      cubeRef.current.setReducedMotion(reduced);
    }
  }, [reduced]);

  const pickPalette = id => {
    setPalette(id);
    cubeRef.current.setPalette(id);
  };
  const togglePause = () => {
    setPaused(!paused);
    cubeRef.current.pause(!paused);
  };

  const onPointerDown = event => {
    if (!cubeRef.current || event.button !== 0 || pointer.current) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    cubeRef.current.drag(true);
  };
  const onPointerMove = event => {
    const from = pointer.current;
    if (!from || from.id !== event.pointerId || !cubeRef.current) {
      return;
    }
    // On touch screens a vertical move is a page scroll, so it must not tilt.
    const dy = event.pointerType === 'touch' ? 0 : event.clientY - from.y;
    const width = Math.max(320, event.currentTarget.clientWidth * 0.76);
    cubeRef.current.turn(((event.clientX - from.x) * 2 * Math.PI) / width, dy * 0.008);
    from.x = event.clientX;
    from.y = event.clientY;
  };
  const onPointerEnd = event => {
    if (pointer.current && pointer.current.id === event.pointerId) {
      pointer.current = null;
      if (cubeRef.current) {
        cubeRef.current.drag(false);
      }
    }
  };
  const onKeyDown = event => {
    const cube = cubeRef.current;
    if (!cube || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const action = {
      ArrowLeft: () => cube.turn(-0.3, 0),
      ArrowRight: () => cube.turn(0.3, 0),
      ArrowUp: () => cube.turn(0, -0.17),
      ArrowDown: () => cube.turn(0, 0.17),
      '+': () => cube.zoom(1 / 1.15),
      '=': () => cube.zoom(1 / 1.15),
      '-': () => cube.zoom(1.15),
      Home: () => cube.home(),
    }[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  };

  return (
    <Wrapper>
      <Focusable
        {...(ready && {
          role: 'group',
          tabIndex: 0,
          'aria-label': intl.formatMessage({ id: 'contact_cube' }),
          onKeyDown,
        })}
      >
        <Stage
          ref={stageRef}
          className={ready ? 'is-ready' : ''}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          {['night', 'day'].map(name => (
            <img
              key={name}
              className={name}
              src={withPrefix(`/cube/${name}.webp`)}
              alt=""
              loading="lazy"
              draggable="false"
            />
          ))}
          <canvas ref={canvasRef} aria-hidden="true" />
        </Stage>
      </Focusable>
      <Controls>
        {ready && (
          <>
            <Palette role="group" aria-label={intl.formatMessage({ id: 'contact_cube_colors' })}>
              {Object.entries(palettes).map(([id, { light }]) => {
                const name = intl.formatMessage({ id: `contact_cube_${id}` });
                return (
                  <Dot
                    key={id}
                    type="button"
                    title={name}
                    aria-label={name}
                    aria-pressed={palette === id}
                    $colors={light}
                    onClick={() => pickPalette(id)}
                  />
                );
              })}
              <PaletteName aria-live="polite">
                {intl.formatMessage({ id: `contact_cube_${palette}` })}
              </PaletteName>
            </Palette>
            {!reduced && (
              <PauseButton type="button" onClick={togglePause}>
                {intl.formatMessage({ id: paused ? 'contact_cube_resume' : 'contact_cube_pause' })}
              </PauseButton>
            )}
          </>
        )}
      </Controls>
    </Wrapper>
  );
};

export default GlassCube;
