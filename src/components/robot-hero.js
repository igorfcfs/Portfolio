import React, { useEffect, useRef, useState } from 'react';
import { withPrefix } from 'gatsby';
import styled from 'styled-components';
import { usePrefersReducedMotion } from '@hooks';

/*
 * The robot of the hero section: it comes close, steps back and then follows
 * the mouse with its head and body. Wide screens only.
 *
 * Scene from "Spline Scene" by serafimcloud,
 * https://21st.dev/@serafimcloud/components/splite
 * The scene and the player's two WebAssembly files are served by the site
 * itself (static/robot). The .wasm files come from the build folder of
 * @splinetool/runtime: copy them again when that package changes version.
 */

const Stage = styled.div`
  position: relative;
  width: 100%;
  height: 100%;

  /* a light behind it, or its black body would sink into the dark theme */
  &:before {
    content: '';
    position: absolute;
    inset: -4% 4% 6%;
    background: radial-gradient(
      closest-side,
      var(--robot-light),
      var(--robot-light-far) 55%,
      transparent
    );
  }

  .view {
    position: absolute;
    inset: 0;
    /* its legs end at the scene's lower edge: fade them out */
    mask-image: linear-gradient(#000 78%, transparent 98%);
    opacity: 0;
    transition: opacity 0.6s ease;
  }

  &.is-ready .view {
    opacity: 1;
  }

  canvas,
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: none; /* images without alt text are blurred site-wide */
  }
`;

const MAX_RETRIES = 2; // after the browser takes the WebGL context away
// Left alone, the scene looks up at a mouse that is right on its face, because
// it was made for another framing. These heights, as shares of the canvas, move
// the mouse that it sees: on the face it looks straight ahead, and below the
// face it lowers its head more.
const FACE = 0.23; // where the face is
const AHEAD = 0.45; // the height that makes it look straight ahead
const LOWER = 1.6;
const LOWEST = 1.6; // any lower and its chin goes into its chest
const WIDE = '(min-width: 1081px)';

// Waits until the page has loaded and has nothing urgent to do, so the robot
// never delays the text.
const whenIdle = callback => {
  let idle = 0;
  const wait = () => {
    idle = window.requestIdleCallback
      ? window.requestIdleCallback(callback, { timeout: 3000 })
      : window.setTimeout(callback, 800);
  };
  if (document.readyState === 'complete') {
    wait();
  } else {
    window.addEventListener('load', wait, { once: true });
  }
  return () => {
    window.removeEventListener('load', wait);
    if (window.cancelIdleCallback) {
      window.cancelIdleCallback(idle);
    } else {
      window.clearTimeout(idle);
    }
  };
};

const RobotHero = () => {
  const stageRef = useRef(null);
  const [isWide, setIsWide] = useState(false);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const reduced = usePrefersReducedMotion();
  const moves = isWide && !reduced;

  useEffect(() => {
    const query = window.matchMedia(WIDE);
    const check = () => setIsWide(query.matches);
    check();
    query.addEventListener('change', check);
    return () => query.removeEventListener('change', check);
  }, []);

  useEffect(() => {
    if (!moves) {
      return undefined;
    }
    const stage = stageRef.current;
    const canvas = stage.querySelector('canvas');
    let app = null;
    let loaded = false;
    let disposed = false;
    let visible = true;
    let running = true;

    // Draws only while the hero is on screen.
    const sync = () => {
      const run = visible && !document.hidden;
      if (loaded && !disposed && run !== running) {
        running = run;
        if (run) {
          app.play();
        } else {
          app.stop();
        }
      }
    };

    const drop = () => {
      loaded = false;
      if (app) {
        app.dispose();
        app = null;
      }
    };

    const load = async () => {
      try {
        const [{ Application }, scene] = await Promise.all([
          import('@splinetool/runtime'),
          fetch(withPrefix('/robot/scene.splinecode')).then(response => {
            if (!response.ok) {
              throw new Error(`scene: ${response.status}`);
            }
            return response.arrayBuffer();
          }),
        ]);
        if (disposed) {
          return;
        }
        app = new Application(canvas, { renderer: 'webgl', wasmPath: withPrefix('/robot/') });
        await app.start(scene);
        if (disposed) {
          drop();
          return;
        }
        loaded = true;
        setReady(true);
        sync();
      } catch (error) {
        // Decoration only: without it the hero is just its text.
        drop();
        console.warn('[robot-hero] scene failed to load:', error && error.message);
      }
    };
    const cancel = whenIdle(load);

    const seen = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    seen.observe(stage);
    document.addEventListener('visibilitychange', sync);
    // The player only hears a mouse that is over its canvas, and this canvas
    // lets the mouse through to the page. So it gets a copy of each move.
    const onMove = event => {
      if (loaded && running && event.pointerType !== 'touch') {
        const { clientX, pointerId, pointerType } = event;
        const { top, height } = canvas.getBoundingClientRect();
        const fromFace = (event.clientY - top) / height - FACE;
        const aim = AHEAD + fromFace * (fromFace > 0 ? LOWER : 1);
        const clientY = top + height * Math.min(aim, LOWEST);
        canvas.dispatchEvent(
          new PointerEvent('pointermove', { clientX, clientY, pointerId, pointerType }),
        );
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    const onLost = () => {
      setReady(false);
      if (loaded) {
        drop();
      }
      // a lost canvas cannot be used again: start over on a new one
      setAttempt(count => Math.min(count + 1, MAX_RETRIES));
    };
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      disposed = true;
      cancel();
      seen.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('webglcontextlost', onLost);
      setReady(false);
      if (loaded) {
        drop();
      }
    };
  }, [moves, attempt]);

  if (!isWide) {
    return null;
  }

  return (
    <Stage ref={stageRef} className={ready || reduced ? 'is-ready' : ''} aria-hidden="true">
      <div className="view">
        {reduced ? <img src={withPrefix('/robot/still.webp')} alt="" /> : <canvas key={attempt} />}
      </div>
    </Stage>
  );
};

export default RobotHero;
