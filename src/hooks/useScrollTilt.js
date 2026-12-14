import { useEffect } from 'react';

/**
 * Scroll-driven 3D rotation. While the element crosses the viewport, writes
 * its position as `--scroll-progress` (-1 when it enters at the bottom, 0 at
 * the centre of the screen, 1 when it leaves at the top) on the element, so
 * the CSS can turn that into motion; with data-slides="n" it also writes
 * `--slide` (0..n-1) for image strips. Only elements on screen are
 * updated, once per animation frame.
 */
const useScrollTilt = (refs, enabled = true) => {
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return undefined;
    }
    const elements = (Array.isArray(refs.current) ? refs.current : [refs.current]).filter(Boolean);
    if (!elements.length) {
      return undefined;
    }

    const visible = new Set();
    let frame = null;

    const update = () => {
      frame = null;
      const vh = window.innerHeight;
      visible.forEach(el => {
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height / 2;
        const progress = Math.max(-1, Math.min(1, (vh / 2 - center) / (vh / 2 + rect.height / 2)));
        el.style.setProperty('--scroll-progress', progress.toFixed(3));
        // Elements with data-slides also get the image to show, one at a
        // time, as the element crosses the middle of the screen.
        const slides = Number(el.dataset.slides || 0);
        if (slides > 1) {
          const t = Math.max(0, Math.min(1, (progress + 0.6) / 1.2));
          el.style.setProperty('--slide', String(Math.min(slides - 1, Math.floor(t * slides))));
        }
      });
    };
    const schedule = () => {
      if (frame === null) {
        frame = requestAnimationFrame(update);
      }
    };

    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          visible.add(entry.target);
        } else {
          visible.delete(entry.target);
        }
      });
      schedule();
    });
    elements.forEach(el => observer.observe(el));

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [enabled]);
};

export default useScrollTilt;
