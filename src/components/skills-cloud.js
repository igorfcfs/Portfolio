import React, { useLayoutEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { usePrefersReducedMotion } from '@hooks';

/**
 * The technologies as a sphere of icons that turns slowly and can be dragged.
 * Everything is drawn on one 2D canvas, from icons turned into bitmaps once:
 * moving 34 DOM elements made the browser recalculate the page's styles on
 * every frame. It draws only while it is on screen.
 * Idea from "Interactive Icon Cloud",
 * https://21st.dev/@dillionverma/components/interactive-icon-cloud (own implementation).
 */

const ICON = 30; // px, at scale 1
const MAX_SCALE = 1.2;
const IDLE_SPEED = 0.004;

const StyledCloud = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;

  canvas {
    display: block;
    width: min(340px, 86vw);
    height: min(340px, 86vw);
    cursor: grab;
    /* Vertical swipes scroll the page; horizontal ones turn the sphere. */
    touch-action: pan-y;
    user-select: none;

    &:active {
      cursor: grabbing;
    }
  }

  .cloud-name {
    min-height: 1.6em;
    margin: 6px 0 0;
    color: var(--accent);
    font-family: var(--font-mono);
    font-size: var(--fz-md);
  }

  /* The real list: read by screen readers, and the source of the bitmaps. */
  ul {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    list-style: none;
    white-space: nowrap;
  }
`;

// Evenly spread points on a unit sphere (Fibonacci lattice).
const spherePoints = count =>
  Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });

const loadIcon = (svg, size) => {
  const copy = svg.cloneNode(true);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', size);
  copy.setAttribute('height', size);
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`;
  return image.decode().then(() => image);
};

const tint = (image, size, color) => {
  const bitmap = document.createElement('canvas');
  bitmap.width = size;
  bitmap.height = size;
  const ctx = bitmap.getContext('2d');
  ctx.drawImage(image, 0, 0, size, size);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, size, size);
  return bitmap;
};

const SkillsCloud = ({ skills }) => {
  const canvasRef = useRef(null);
  const listRef = useRef(null);
  const nameRef = useRef(null);
  const prefersReducedMotion = usePrefersReducedMotion();

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bitmapSize = Math.ceil(ICON * MAX_SCALE * dpr);
    const points = spherePoints(skills.length);
    const order = points.map((_, i) => i);
    const placed = points.map(() => ({ x: 0, y: 0, depth: 0, scale: 1 }));
    const idle = prefersReducedMotion ? 0 : IDLE_SPEED;
    let images = [];
    let bitmaps = [];
    let size = 0;
    let yaw = 0.4;
    let pitch = -0.25;
    let speed = idle;
    let drag = null;
    let pointer = null; // over the canvas, in its own coordinates
    let active = -1;
    let frame = 0;
    let visible = false;
    let disposed = false;

    const place = () => {
      const radius = size / 2 - 24;
      const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
      points.forEach(([px, py, pz], i) => {
        const z1 = pz * cy - px * sy;
        const item = placed[i];
        item.x = size / 2 + (px * cy + pz * sy) * radius;
        item.y = size / 2 + (py * cp - z1 * sp) * radius;
        item.depth = (z1 * cp + py * sp + 1) / 2; // 0 back, 1 front
        item.scale = 0.55 + item.depth * (MAX_SCALE - 0.55);
      });
      order.sort((a, b) => placed[a].depth - placed[b].depth);
    };

    // The frontmost icon under the pointer. The last one stays named.
    const pick = () => {
      if (!pointer || drag) {
        return;
      }
      for (let k = order.length - 1; k >= 0; k--) {
        const item = placed[order[k]];
        const reach = (ICON / 2 + 6) * item.scale;
        if (Math.abs(pointer.x - item.x) < reach && Math.abs(pointer.y - item.y) < reach) {
          if (active !== order[k]) {
            active = order[k];
            nameRef.current.textContent = skills[active].name;
          }
          return;
        }
      }
    };

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      order.forEach(i => {
        const bitmap = bitmaps[i];
        if (!bitmap) {
          return;
        }
        const { x, y, depth, scale } = placed[i];
        const side = ICON * scale;
        ctx.globalAlpha = 0.25 + depth * 0.75;
        ctx.drawImage(
          i === active ? bitmap.active : bitmap.normal,
          x - side / 2,
          y - side / 2,
          side,
          side,
        );
      });
    };

    const tick = () => {
      frame = 0;
      if (!drag) {
        // Slower under the pointer, so an icon can be aimed at.
        const target = idle * (pointer ? 0.35 : 1) * Math.sign(speed || 1);
        speed += (target - speed) * 0.04;
        yaw += speed;
      }
      place();
      pick();
      draw();
      if (visible && !disposed && (idle || drag || Math.abs(speed) > 0.0002)) {
        frame = requestAnimationFrame(tick);
      }
    };
    const wake = () => {
      if (!frame && visible && !disposed) {
        frame = requestAnimationFrame(tick);
      }
    };

    const paintBitmaps = () => {
      const css = getComputedStyle(document.documentElement);
      const normal = css.getPropertyValue('--light-slate').trim();
      const accent = css.getPropertyValue('--accent').trim();
      bitmaps = images.map(
        image =>
          image && {
            normal: tint(image, bitmapSize, normal),
            active: tint(image, bitmapSize, accent),
          },
      );
      wake();
    };

    const resize = () => {
      size = canvas.clientWidth;
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      place();
      draw();
    };

    const locate = event => {
      const rect = canvas.getBoundingClientRect();
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const onHover = event => {
      locate(event);
      wake();
    };
    const onLeave = () => {
      pointer = null;
    };
    const onDown = event => {
      locate(event);
      pick();
      drag = { x: event.clientX, y: event.clientY };
      wake();
    };
    const onDrag = event => {
      if (!drag) {
        return;
      }
      const dx = event.clientX - drag.x;
      // On touch screens a vertical move is a page scroll.
      const dy = event.pointerType === 'touch' ? 0 : event.clientY - drag.y;
      drag = { x: event.clientX, y: event.clientY };
      speed = dx * 0.008;
      yaw += speed;
      pitch = Math.max(-1.2, Math.min(1.2, pitch - dy * 0.008));
    };
    const onUp = event => {
      if (drag) {
        drag = null;
        // No spin left over from a page scroll, nor with reduced motion.
        if (event.type === 'pointercancel' || !idle) {
          speed = 0;
        }
        wake();
      }
    };

    resize();
    const loadIcons = () =>
      Promise.all(
        Array.from(listRef.current.querySelectorAll('svg')).map(svg =>
          loadIcon(svg, bitmapSize).catch(() => null),
        ),
      ).then(loaded => {
        if (!disposed) {
          images = loaded;
          paintBitmaps();
        }
      });
    // Not while the page opens: just before the sphere comes into view.
    const nearby = new IntersectionObserver(
      entries => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) {
          nearby.disconnect();
          loadIcons();
        }
      },
      { rootMargin: '600px' },
    );
    nearby.observe(canvas);

    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      wake();
    });
    observer.observe(canvas);
    const themeObserver = new MutationObserver(paintBitmaps);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    canvas.addEventListener('pointermove', onHover, { passive: true });
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onDrag, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('resize', resize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      nearby.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener('pointermove', onHover);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onDrag);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', resize);
    };
  }, [prefersReducedMotion, skills]);

  return (
    <StyledCloud>
      <canvas ref={canvasRef} aria-hidden="true" />
      <p ref={nameRef} className="cloud-name" aria-hidden="true" />
      <ul ref={listRef}>
        {skills.map(({ name, icon }) => (
          <li key={name}>
            {icon}
            {name}
          </li>
        ))}
      </ul>
    </StyledCloud>
  );
};

SkillsCloud.propTypes = {
  skills: PropTypes.arrayOf(
    PropTypes.shape({ name: PropTypes.string.isRequired, icon: PropTypes.node.isRequired }),
  ).isRequired,
};

export default SkillsCloud;
