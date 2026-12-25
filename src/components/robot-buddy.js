import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { usePrefersReducedMotion } from '@hooks';

/*
 * The little white robot under the list of companies. It follows the mouse,
 * looks at the panel when another company is chosen, and falls in love when
 * clicked. Decoration, for screens where the list has empty room below it.
 */

const MIN_WIDTH = 900;

const MAX_RETRIES = 2; // after the browser takes the WebGL context away

const Stage = styled.div`
  position: relative;
  display: none;
  height: 250px;
  margin-top: 24px;
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.5s ease;

  @media (min-width: ${MIN_WIDTH}px) {
    display: block;
  }

  &.is-ready {
    opacity: 1;
    pointer-events: auto;
  }

  /* out of the flow, so its own size never widens the column */
  canvas {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
  }
`;

const RobotBuddy = ({ topic }) => {
  const stageRef = useRef(null);
  const sceneRef = useRef(null);
  const topicRef = useRef(topic);
  const reduced = usePrefersReducedMotion();
  const reducedRef = useRef(reduced);
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = stage.querySelector('canvas');
    let started = false;
    let disposed = false;
    let onScreen = false;

    const sync = () => {
      if (sceneRef.current) {
        sceneRef.current.show(onScreen && !document.hidden);
      }
    };
    const resize = () => {
      if (sceneRef.current && stage.clientWidth) {
        sceneRef.current.resize(stage.clientWidth, stage.clientHeight);
      }
    };
    const drop = () => {
      if (sceneRef.current) {
        sceneRef.current.dispose();
        sceneRef.current = null;
      }
    };
    const load = async () => {
      try {
        const { default: createRobotBuddy } = await import('./robot-buddy-scene');
        if (disposed) {
          return;
        }
        sceneRef.current = createRobotBuddy(canvas, { reducedMotion: reducedRef.current });
        resize();
        sync();
        setReady(true);
      } catch (error) {
        console.warn('[robot-buddy] scene failed to load:', error && error.message);
      }
    };

    // A hidden stage (narrow screen) never intersects, so nothing is loaded.
    const near = new IntersectionObserver(
      entries => {
        if (!started && entries[entries.length - 1].isIntersecting) {
          started = true;
          near.disconnect();
          load();
        }
      },
      { rootMargin: '500px 0px' },
    );
    near.observe(stage);
    const seen = new IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    });
    seen.observe(stage);
    const sizes = new ResizeObserver(resize);
    sizes.observe(stage);

    const onMove = event => {
      if (sceneRef.current && onScreen && event.pointerType !== 'touch') {
        const box = stage.getBoundingClientRect();
        sceneRef.current.look(
          (event.clientX - box.left - box.width / 2) / (window.innerWidth / 2),
          (box.top + box.height * 0.35 - event.clientY) / (window.innerHeight / 2),
        );
      }
    };
    const onClick = () => {
      if (sceneRef.current) {
        sceneRef.current.love();
      }
    };
    const onLost = event => {
      event.preventDefault();
      setReady(false);
      drop();
      // a lost canvas cannot be used again: start over on a new one
      setAttempt(count => Math.min(count + 1, MAX_RETRIES));
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('visibilitychange', sync);
    stage.addEventListener('click', onClick);
    canvas.addEventListener('webglcontextlost', onLost);

    return () => {
      disposed = true;
      near.disconnect();
      seen.disconnect();
      sizes.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', sync);
      stage.removeEventListener('click', onClick);
      canvas.removeEventListener('webglcontextlost', onLost);
      drop();
    };
  }, [attempt]);

  useEffect(() => {
    reducedRef.current = reduced;
    if (sceneRef.current) {
      sceneRef.current.setReducedMotion(reduced);
    }
  }, [reduced]);

  useEffect(() => {
    if (topicRef.current !== topic) {
      topicRef.current = topic;
      if (sceneRef.current) {
        sceneRef.current.glance(0.8, 0.25);
      }
    }
  }, [topic]);

  return (
    <Stage ref={stageRef} className={ready ? 'is-ready' : ''} aria-hidden="true">
      <canvas key={attempt} />
    </Stage>
  );
};

RobotBuddy.propTypes = {
  // changes when the panel beside the robot changes
  topic: PropTypes.number.isRequired,
};

export default RobotBuddy;
