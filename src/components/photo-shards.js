import React, { useEffect, useRef, useState } from 'react';
import { withPrefix } from 'gatsby';
import styled from 'styled-components';
import { useIntl } from 'gatsby-plugin-intl';
import { usePrefersReducedMotion } from '@hooks';

/*
 * Makes the About photo breakable: shards lift under the mouse, a click breaks
 * it all and shows the same portrait written in DNA letters and bits, another
 * click puts it back. Goes inside the photo's frame, after the photo. Without
 * WebGL 2 nothing is shown and the photo is just a photo.
 */

// How far the shards may fly out of the photo, as shares of its width.
const MARGINS = [0.34, 0.3];
const GLOW = [0.22, 0.74, 0.97]; // the site's blue
const HINT_MS = 5000;
const RADIUS = 12; // the photo's corners, in CSS pixels

const Layer = styled.div`
  position: absolute;
  inset: 0;
  z-index: 2;

  canvas {
    position: absolute;
    top: -${MARGINS[1] * 75}%; /* the photo is 3:4 */
    left: -${MARGINS[0] * 100}%;
    display: block;
    width: ${100 + MARGINS[0] * 200}%;
    height: ${100 + MARGINS[1] * 150}%;
    max-width: none;
    visibility: hidden;
    pointer-events: none;
  }

  &.is-live canvas {
    visibility: visible;
  }

  button {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    width: 100%;
    padding: 0 0 14px;
    border: 0;
    border-radius: 12px;
    background: transparent;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

  .hint {
    padding: 6px 12px;
    border-radius: 999px;
    background-color: rgba(5, 13, 30, 0.82);
    color: #e6f6ff;
    font-family: var(--font-mono);
    font-size: var(--fz-xxs);
    line-height: 1.4;
    opacity: 0;
    transition: opacity 0.3s ease;
    pointer-events: none;

    &.is-shown {
      opacity: 1;
    }
  }

  .touch {
    display: none;
  }

  @media (hover: none) {
    .mouse {
      display: none;
    }

    .touch {
      display: inline;
    }
  }
`;

const loadImage = async src => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

// The file that the browser chose for the photo. The photo loads late, and
// the page may still be adding it.
const photoFile = root =>
  new Promise(resolve => {
    const frame = root.querySelector('.wrapper');
    const check = () => {
      const image = frame.querySelector('img[data-main-image]');
      if (image && image.complete && image.naturalWidth && image.currentSrc) {
        frame.removeEventListener('load', check, true);
        resolve(image.currentSrc);
      }
    };
    frame.addEventListener('load', check, true);
    check();
  });

const PhotoShards = () => {
  const intl = useIntl();
  const reduced = usePrefersReducedMotion();
  const reducedRef = useRef(reduced);
  const layerRef = useRef(null);
  const sceneRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const [broken, setBroken] = useState(false);
  const [hint, setHint] = useState(false);
  const [used, setUsed] = useState(false);
  const label = intl.formatMessage({ id: broken ? 'about_photo_mend' : 'about_photo_break' });

  useEffect(() => {
    const layer = layerRef.current;
    const [canvas, sparks] = layer.querySelectorAll('canvas');
    let disposed = false;
    let started = false;
    let onScreen = false;
    let mostly = false;
    let hinted = false;
    let timer = 0;

    const sync = () => {
      if (!sceneRef.current) {
        return;
      }
      sceneRef.current.show(onScreen && !document.hidden);
      if (mostly && !hinted) {
        hinted = true;
        setHint(true);
        timer = setTimeout(() => setHint(false), HINT_MS);
        sceneRef.current.hint();
      }
    };
    const resize = () => {
      if (sceneRef.current && layer.clientWidth) {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        sceneRef.current.resize(
          Math.round(layer.clientWidth * ratio),
          MARGINS,
          RADIUS / layer.clientWidth,
          sparks,
        );
      }
    };
    const drop = () => {
      if (sceneRef.current) {
        sceneRef.current.dispose();
        sceneRef.current = null;
      }
    };

    const load = async () => {
      started = true;
      try {
        const [{ default: createPhotoShards }, photo, under] = await Promise.all([
          import('./photo-shards-scene'),
          photoFile(layer.parentNode).then(loadImage),
          loadImage(withPrefix('/photo/code.webp')),
        ]);
        if (disposed) {
          return;
        }
        sceneRef.current = createPhotoShards(canvas, {
          photo,
          under,
          glow: GLOW,
          reducedMotion: reducedRef.current,
          onLive: setLive,
        });
        resize();
        setReady(true);
        sync();
      } catch (error) {
        // The photo stays as it is.
        console.warn('[photo] shards failed to load:', error && error.message);
      }
    };

    const near = new IntersectionObserver(
      entries => {
        if (!started && entries[entries.length - 1].isIntersecting) {
          near.disconnect();
          load();
        }
      },
      { rootMargin: '600px 0px' },
    );
    near.observe(layer);
    const seen = new IntersectionObserver(
      entries => {
        const entry = entries[entries.length - 1];
        onScreen = entry.isIntersecting;
        mostly = entry.intersectionRatio >= 0.7;
        sync();
      },
      { threshold: [0, 0.7] },
    );
    seen.observe(layer);
    const sizes = new ResizeObserver(resize);
    sizes.observe(layer);
    const onLost = event => {
      event.preventDefault();
      drop();
      setReady(false);
      setLive(false);
      setBroken(false);
    };
    canvas.addEventListener('webglcontextlost', onLost);
    document.addEventListener('visibilitychange', sync);

    return () => {
      disposed = true;
      clearTimeout(timer);
      near.disconnect();
      seen.disconnect();
      sizes.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      document.removeEventListener('visibilitychange', sync);
      drop();
    };
  }, []);

  useEffect(() => {
    reducedRef.current = reduced;
    if (sceneRef.current) {
      sceneRef.current.setReducedMotion(reduced);
    }
  }, [reduced]);

  const place = event => {
    const box = layerRef.current.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
  };
  const onPointerMove = event => {
    if (sceneRef.current && event.pointerType !== 'touch') {
      sceneRef.current.point(...place(event));
    }
  };
  const onPointerLeave = () => {
    if (sceneRef.current) {
      sceneRef.current.leave();
    }
  };
  const onClick = event => {
    if (sceneRef.current) {
      // a key press has no place: the face breaks first
      sceneRef.current.toggle(!broken, ...(event.detail ? place(event) : []));
      setBroken(!broken);
      setUsed(true);
    }
  };

  return (
    <Layer ref={layerRef} className={live ? 'is-live' : ''}>
      <canvas aria-hidden="true" />
      <canvas aria-hidden="true" />
      {ready && (
        <button
          type="button"
          aria-label={label}
          onClick={onClick}
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
        >
          <span className={`hint ${hint && !used ? 'is-shown' : ''}`} aria-hidden="true">
            <span className="mouse">{intl.formatMessage({ id: 'about_photo_hint_mouse' })}</span>
            <span className="touch">{intl.formatMessage({ id: 'about_photo_hint_touch' })}</span>
          </span>
        </button>
      )}
    </Layer>
  );
};

export default PhotoShards;
