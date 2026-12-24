import React, { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { hexToRgb } from '@styles/palette';
import { usePrefersReducedMotion } from '@hooks';

/**
 * A heading whose letters gather from drifting particles, once, and then hand
 * over to the real text. Clicking it scatters and gathers the letters again.
 * The text is always in the DOM: the canvas is decoration on top of it, exists
 * only while the animation runs, and is skipped with reduced motion.
 * Idea from "Particle Title", https://21st.dev/@yingwuyi6l6/components/particle-title
 * (own implementation).
 */

const PAD = 70; // room around the text for particles in flight
const MAX_PARTICLES = 2600;
const GATHER_MS = 1500;
const SCATTER_MS = 500;
const HANDOVER_MS = 250;

const StyledName = styled.h2`
  position: relative;

  /* The heading paints its letters with a clipped background: without it they
     are transparent, and only the particles show. */
  &.is-forming {
    background: none !important;
  }

  canvas {
    position: absolute;
    top: -${PAD}px;
    left: -${PAD}px;
    pointer-events: none;
  }
`;

const easeOut = t => 1 - Math.pow(1 - t, 3);
const clamp01 = v => Math.max(0, Math.min(1, v));

// Where each word really sits (the heading wraps on phones), relative to `el`.
const readWords = (el, ctx) => {
  const box = el.getBoundingClientRect();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const words = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const pattern = /\S+/g;
    let match;
    while ((match = pattern.exec(node.data))) {
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const rect = range.getBoundingClientRect();
      const metrics = ctx.measureText(match[0]);
      const ascent = metrics.fontBoundingBoxAscent;
      const spare = rect.height - ascent - metrics.fontBoundingBoxDescent;
      words.push({
        text: match[0],
        x: rect.left - box.left + PAD,
        y: rect.top - box.top + PAD + spare / 2 + ascent,
      });
    }
  }
  return words;
};

const buildParticles = (el, width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const style = getComputedStyle(el);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  readWords(el, ctx).forEach(word => ctx.fillText(word.text, word.x, word.y));

  const { data } = ctx.getImageData(0, 0, width, height);
  const points = [];
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4 + 3] > 120) {
        points.push([x, y]);
      }
    }
  }
  const step = Math.max(1, points.length / MAX_PARTICLES);
  const particles = [];
  for (let i = 0; i < points.length; i += step) {
    const [x, y] = points[Math.floor(i)];
    const angle = Math.random() * Math.PI * 2;
    const distance = 30 + Math.random() * 110;
    particles.push({
      x,
      y,
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance * 0.6 - 20,
      // Letters settle from left to right.
      delay: (x / width) * 0.35 + Math.random() * 0.15,
      size: step > 1.5 ? 2.4 : 2,
    });
  }
  return particles;
};

const ParticleName = ({ className, children }) => {
  const headingRef = useRef(null);
  const canvasRef = useRef(null);
  const stopRef = useRef(null);
  const readyRef = useRef(false); // the first play has started
  const [forming, setForming] = useState(false);
  const prefersReducedMotion = usePrefersReducedMotion();

  const play = useCallback(scatterFirst => {
    const el = headingRef.current;
    const canvas = canvasRef.current;
    if (!el || !canvas || stopRef.current) {
      return;
    }
    const width = Math.ceil(el.offsetWidth + PAD * 2);
    const height = Math.ceil(el.offsetHeight + PAD * 2);
    const particles = buildParticles(el, width, height);
    if (!particles.length) {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.style.opacity = 1;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const css = getComputedStyle(document.documentElement);
    const mix = ['--accent', '--pink'].map(name =>
      hexToRgb(css.getPropertyValue(name).trim()).split(',').map(Number),
    );
    particles.forEach(p => {
      const t = Math.sin((p.x / width) * Math.PI);
      p.color = `rgb(${mix[0].map((c, i) => Math.round(c + (mix[1][i] - c) * t)).join(',')})`;
    });

    let frame = 0;
    const start = performance.now() + (scatterFirst ? SCATTER_MS : 0);
    const stop = () => {
      cancelAnimationFrame(frame);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      stopRef.current = null;
    };
    stopRef.current = stop;
    setForming(true);

    const draw = now => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);
      particles.forEach(p => {
        // 0 = scattered, 1 = in its letter.
        const t =
          elapsed < 0
            ? 1 - easeOut(clamp01(1 + elapsed / SCATTER_MS))
            : easeOut(clamp01((elapsed / GATHER_MS - p.delay) / (1 - 0.5)));
        ctx.globalAlpha = 0.15 + 0.85 * t;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x + p.dx * (1 - t), p.y + p.dy * (1 - t), p.size, p.size);
      });

      if (elapsed >= GATHER_MS) {
        setForming(false);
        canvas.style.opacity = 1 - clamp01((elapsed - GATHER_MS) / HANDOVER_MS);
      }
      if (elapsed >= GATHER_MS + HANDOVER_MS) {
        stop();
        return;
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      return undefined;
    }
    let cancelled = false;
    // Hide the letters now, so they don't flash before the particles arrive.
    setForming(true);
    const begin = () => {
      if (!cancelled) {
        readyRef.current = true;
        setForming(false);
        play(false);
      }
    };
    // The particles are sampled from the text, so its font has to be loaded.
    // A slow font must not keep the name hidden.
    const timeout = new Promise(resolve => setTimeout(resolve, 1200));
    Promise.race([document.fonts ? document.fonts.ready : timeout, timeout]).then(begin, begin);

    return () => {
      cancelled = true;
      if (stopRef.current) {
        stopRef.current();
      }
      setForming(false);
    };
  }, [prefersReducedMotion, play]);

  return (
    // The click only replays a decoration, so it has no keyboard equivalent.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <StyledName
      ref={headingRef}
      className={`${className || ''}${forming ? ' is-forming' : ''}`}
      onClick={prefersReducedMotion ? undefined : () => readyRef.current && play(true)}
    >
      {children}
      <canvas ref={canvasRef} width="0" height="0" aria-hidden="true" />
    </StyledName>
  );
};

ParticleName.propTypes = {
  className: PropTypes.string,
  children: PropTypes.node.isRequired,
};

export default ParticleName;
