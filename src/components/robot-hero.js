import React, { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@hooks';

// Decorative and desktop-only: nothing is rendered on the server, on narrow
// viewports or with reduced motion. The 3D scene (three.js and friends) is a
// separate chunk that is only downloaded when it is really going to be shown.
const RobotHero = () => {
  const holderRef = useRef(null);
  const [isWide, setIsWide] = useState(false);
  const [Scene, setScene] = useState(null);
  const [active, setActive] = useState(true);
  const prefersReducedMotion = usePrefersReducedMotion();
  const shouldRender = isWide && !prefersReducedMotion;

  useEffect(() => {
    const checkSize = () => setIsWide(window.innerWidth > 1080);
    checkSize();
    window.addEventListener('resize', checkSize);
    return () => window.removeEventListener('resize', checkSize);
  }, []);

  useEffect(() => {
    if (!shouldRender || Scene) {
      return undefined;
    }
    let cancelled = false;
    import('./robot-hero-scene')
      .then(module => {
        if (!cancelled) {
          setScene(() => module.default);
        }
      })
      .catch(error => console.warn('[robot-hero] scene failed to load:', error && error.message));
    return () => {
      cancelled = true;
    };
  }, [shouldRender, Scene]);

  // Stop drawing while the hero is off screen.
  useEffect(() => {
    if (!shouldRender || !holderRef.current) {
      return undefined;
    }
    const observer = new IntersectionObserver(entries =>
      setActive(entries[entries.length - 1].isIntersecting)
    );
    observer.observe(holderRef.current);
    return () => observer.disconnect();
  }, [shouldRender]);

  if (!shouldRender) {
    return null;
  }

  return (
    <div ref={holderRef} style={{ width: '100%', height: '100%' }}>
      {Scene && <Scene active={active} />}
    </div>
  );
};

export default RobotHero;
