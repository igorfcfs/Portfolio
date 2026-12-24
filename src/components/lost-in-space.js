import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { usePrefersReducedMotion } from '@hooks';
import { palette } from '@styles/palette';

/*
 * "404" whose zero is a black hole. Until the scene is ready, and where WebGL
 * is missing, the zero is a plain digit.
 */

const Stage = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: min(820px, 100%);
  height: clamp(210px, min(48vw, 42vh), 400px);
  padding: 0 clamp(14px, 4vw, 44px);
  overflow: hidden;
  border-radius: 12px;
  /* The hole needs a dark sky, so this stays dark in both themes. */
  background-color: var(--canvas-bg);
  background-image: radial-gradient(1px 1px at 8% 18%, #fff, transparent),
    radial-gradient(1.5px 1.5px at 24% 82%, #cfe3ff, transparent),
    radial-gradient(1px 1px at 37% 12%, #fff, transparent),
    radial-gradient(1px 1px at 63% 90%, #fff, transparent),
    radial-gradient(1.5px 1.5px at 78% 14%, #cfe3ff, transparent),
    radial-gradient(1px 1px at 93% 72%, #fff, transparent);

  canvas {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    opacity: 0;
    transition: opacity 0.4s ease;
  }

  span {
    color: ${palette.dark.accent};
    font-family: var(--font-mono);
    font-size: clamp(84px, 24vw, 200px);
    font-weight: 600;
    line-height: 1;
    transition: opacity 0.4s ease;
  }

  &.is-ready canvas {
    opacity: 1;
  }

  &.is-ready .zero {
    opacity: 0;
  }
`;

const isLiteDevice = () =>
  window.matchMedia('(max-width: 768px)').matches ||
  (navigator.hardwareConcurrency || 8) <= 4 ||
  (navigator.deviceMemory || 8) <= 4;

const LostInSpace = () => {
  const reduced = usePrefersReducedMotion();
  const reducedRef = useRef(reduced);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const syncRef = useRef(() => {});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    let scene = null;
    let disposed = false;
    let visible = false;

    const sync = () => {
      if (!scene) {
        return;
      }
      scene.setReducedMotion(reducedRef.current);
      if (visible && !document.hidden) {
        scene.start();
      } else {
        scene.stop();
      }
    };
    syncRef.current = sync;
    const resize = () => {
      if (scene) {
        const width = stage.clientWidth || 1;
        const height = stage.clientHeight || 1;
        scene.resize(width, height, Math.min(width * 0.56, height * 1.35));
      }
    };
    const onMove = event => {
      if (scene && event.pointerType !== 'touch') {
        const box = stage.getBoundingClientRect();
        scene.lean(
          (event.clientX - box.left - box.width / 2) / (window.innerWidth / 2),
          (event.clientY - box.top - box.height / 2) / (window.innerHeight / 2),
        );
      }
    };

    const load = async () => {
      try {
        const { default: createScene } = await import('./black-hole-scene');
        const created = await createScene(canvas, {
          lite: isLiteDevice(),
          reducedMotion: reducedRef.current,
        });
        if (disposed) {
          created.dispose();
          return;
        }
        scene = created;
        resize();
        sync();
        setReady(true);
      } catch (error) {
        // No WebGL: the plain digit stays.
        console.warn('[404] scene failed to load:', error && error.message);
      }
    };
    load();

    const seen = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    seen.observe(stage);
    const sizes = new ResizeObserver(resize);
    sizes.observe(stage);
    const onLost = event => {
      event.preventDefault();
      setReady(false);
      if (scene) {
        scene.dispose();
        scene = null;
      }
    };
    canvas.addEventListener('webglcontextlost', onLost);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pointermove', onMove, { passive: true });

    return () => {
      disposed = true;
      seen.disconnect();
      sizes.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointermove', onMove);
      if (scene) {
        scene.dispose();
      }
    };
  }, []);

  useEffect(() => {
    reducedRef.current = reduced;
    syncRef.current();
  }, [reduced]);

  return (
    <Stage ref={stageRef} className={ready ? 'is-ready' : ''} aria-hidden="true">
      <span>4</span>
      <span className="zero">0</span>
      <span>4</span>
      <canvas ref={canvasRef} />
    </Stage>
  );
};

export default LostInSpace;
