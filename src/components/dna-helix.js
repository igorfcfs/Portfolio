import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';

/*
 * Scroll-linked DNA double helix for the Academic Journey timeline.
 *
 * - The WebGL scene (three.js) is only downloaded when the timeline gets
 *   close to the viewport, and it only renders while it is on screen.
 * - The canvas is sticky inside the timeline column: one viewport-sized
 *   canvas, whatever the timeline's height. Nothing outside the section moves.
 * - Phones and low-end devices get a lighter preset (fewer particles, lower
 *   pixel ratio, 30 fps). prefers-reduced-motion stops rotation, twinkle and
 *   easing: the helix is drawn only when the page scrolls.
 * - Until WebGL is ready (or if it is unavailable) a thin CSS line with the
 *   same scroll fill stands in.
 */

const FILL_ANCHOR = 0.6; // the fill front sits at 60% of the viewport height

const Column = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 150px;
  transform: translateX(-50%);
  z-index: 0;
  pointer-events: none;

  @media (max-width: 768px) {
    left: -2px;
    width: 64px;
    transform: none;
  }

  canvas {
    position: sticky;
    top: 0;
    will-change: transform;
    display: block;
    width: 100%;
    height: 100vh;
    max-height: 100%;
    opacity: 0;
    transition: opacity 0.8s ease;
    /* Soft horizontal edges so the glow never ends in a hard line. */
    -webkit-mask-image: linear-gradient(
      to right,
      transparent 0,
      #000 22%,
      #000 78%,
      transparent 100%
    );
    mask-image: linear-gradient(to right, transparent 0, #000 22%, #000 78%, transparent 100%);

    @media (max-width: 768px) {
      -webkit-mask-image: none;
      mask-image: none;
    }
  }

  &.is-ready canvas {
    opacity: 1;
  }

  .dna-fallback {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 50%;
    width: 2px;
    margin-left: -1px;
    border-radius: 2px;
    background: var(--lightest-navy);
    overflow: hidden;
    transition: opacity 0.6s ease;

    span {
      display: block;
      height: 100%;
      background: linear-gradient(to bottom, var(--accent), var(--pink));
      transform-origin: top;
      transform: scaleY(0);
    }
  }

  &.is-ready .dna-fallback {
    opacity: 0;
  }
`;

const isLiteDevice = () => {
  if (typeof window === 'undefined') {
    return true;
  }
  const small = window.matchMedia('(max-width: 768px)').matches;
  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  const saveData = navigator.connection && navigator.connection.saveData;
  return small || cores <= 4 || memory <= 4 || Boolean(saveData);
};

const currentTheme = () =>
  document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

const DnaHelix = () => {
  const columnRef = useRef(null);
  const canvasRef = useRef(null);
  const fillRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const column = columnRef.current;
    const canvas = canvasRef.current;
    if (!column || !canvas) {
      return undefined;
    }

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let scene = null;
    let loading = false;
    let visible = false;
    let disposed = false;
    let scrollRaf = 0;
    let resizeTimer = 0;

    let createDnaScene = null;
    let compact = window.matchMedia('(max-width: 768px)').matches;
    let lost = false;
    // Offset added with a transform whenever position: sticky is not in effect
    // (browsers without overflow-x: clip, or body set to overflow: hidden while
    // the mobile menu is open). When sticky works it stays 0.
    let shift = 0;

    const readState = () => {
      const col = column.getBoundingClientRect();
      const vh = window.innerHeight;
      const fill = Math.min(col.height, Math.max(0, vh * FILL_ANCHOR - col.top));
      const canvasHeight = canvas.clientHeight || vh;
      const expected = Math.min(Math.max(0, col.height - canvasHeight), Math.max(0, -col.top));
      const natural = canvas.getBoundingClientRect().top - col.top - shift;
      const nextShift = Math.abs(expected - natural) < 0.5 ? 0 : expected - natural;
      if (Math.abs(nextShift - shift) >= 0.5) {
        shift = nextShift;
        canvas.style.transform = shift ? `translate3d(0, ${shift}px, 0)` : '';
      }
      return { fill, height: col.height, view: { top: expected, height: canvasHeight } };
    };

    const updateFallback = () => {
      const { fill, height } = readState();
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleY(${height ? fill / height : 0})`;
      }
    };

    const onScroll = () => {
      if (scrollRaf) {
        return;
      }
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        if (scene) {
          scene.renderOnce();
        } else {
          updateFallback();
        }
      });
    };

    const createScene = () => {
      scene = createDnaScene(canvas, {
        lite: isLiteDevice(),
        compact,
        theme: currentTheme(),
        reducedMotion: motionQuery.matches,
      });
      scene.setStateSource(readState);
    };

    const resize = () => {
      if (!scene) {
        updateFallback();
        return;
      }
      // Crossing the mobile breakpoint changes the column width: rebuild the
      // scene with the matching helix size.
      const nextCompact = window.matchMedia('(max-width: 768px)').matches;
      if (nextCompact !== compact) {
        compact = nextCompact;
        scene.dispose();
        createScene();
        if (visible && !document.hidden) {
          scene.start();
        }
      }
      const { height } = readState();
      scene.resize(canvas.clientWidth || 1, canvas.clientHeight || 1, height);
    };

    const load = async () => {
      loading = true;
      try {
        ({ default: createDnaScene } = await import('./dna-helix-scene'));
        if (disposed || lost) {
          return;
        }
        createScene();
        resize();
        if (visible) {
          scene.start();
        }
        setReady(true);
      } catch (err) {
        // No WebGL (or the chunk failed): the CSS line stays.
        scene = null;
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !scene && !loading) {
          load();
        }
        if (!scene) {
          return;
        }
        if (visible) {
          scene.start();
        } else {
          scene.stop();
        }
      },
      { rootMargin: '300px 0px' },
    );
    io.observe(column);

    // The column and the viewport can change size independently (the canvas is
    // 100vh tall), so both trigger a resize.
    const scheduleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 120);
    };
    const ro = new ResizeObserver(scheduleResize);
    ro.observe(column);
    window.addEventListener('resize', scheduleResize);

    // Opening/closing the mobile menu toggles body classes that change
    // overflow, and with it whether sticky is in effect: re-sync the canvas.
    const bodyObserver = new MutationObserver(onScroll);
    bodyObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    const themeObserver = new MutationObserver(() => scene && scene.setTheme(currentTheme()));
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const onMotionChange = () => {
      if (!scene) {
        return;
      }
      scene.setReducedMotion(motionQuery.matches);
      if (!motionQuery.matches && visible) {
        scene.start();
      }
      scene.renderOnce();
    };
    motionQuery.addEventListener('change', onMotionChange);

    const onVisibility = () => {
      if (!scene) {
        return;
      }
      if (document.hidden) {
        scene.stop();
      } else if (visible) {
        scene.start();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    // If the GPU drops the context, fall back to the CSS line for good.
    const onContextLost = () => {
      lost = true;
      if (scene) {
        scene.dispose();
        scene = null;
      }
      setReady(false);
      updateFallback();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    window.addEventListener('scroll', onScroll, { passive: true });
    updateFallback();

    return () => {
      disposed = true;
      io.disconnect();
      ro.disconnect();
      themeObserver.disconnect();
      bodyObserver.disconnect();
      motionQuery.removeEventListener('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', scheduleResize);
      cancelAnimationFrame(scrollRaf);
      clearTimeout(resizeTimer);
      if (scene) {
        scene.dispose();
      }
    };
  }, []);

  return (
    <Column ref={columnRef} className={ready ? 'is-ready' : ''} aria-hidden="true">
      <div className="dna-fallback">
        <span ref={fillRef} />
      </div>
      <canvas ref={canvasRef} />
    </Column>
  );
};

export default DnaHelix;
