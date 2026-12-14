import React, { useEffect, useRef } from 'react';
import styled from 'styled-components';

const StyledBar = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  z-index: 100;
  width: 100%;
  height: 3px;
  transform: scaleX(0);
  transform-origin: 0 50%;
  background: linear-gradient(90deg, var(--accent), var(--pink), var(--blue));
  box-shadow: 0 0 12px var(--accent-tint-50);
  pointer-events: none;
  will-change: transform;
`;

/** Thin gradient bar at the top of the page that fills as you scroll. */
const ScrollProgress = () => {
  const barRef = useRef(null);

  useEffect(() => {
    let frame = null;
    const update = () => {
      frame = null;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress})`;
      }
    };
    const schedule = () => {
      if (frame === null) {
        frame = requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    };
  }, []);

  return <StyledBar ref={barRef} aria-hidden="true" />;
};

export default ScrollProgress;
