import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { withPrefix } from 'gatsby';
import { useIntl } from 'gatsby-plugin-intl';
import styled from 'styled-components';
import {
  geoClipAntimeridian,
  geoDistance,
  geoEquirectangularRaw,
  geoGraticule,
  geoOrthographicRaw,
  geoPath,
  geoProjection,
} from 'd3-geo';
import { forceCollide, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force';
import { feature } from 'topojson-client';
import { palette, alpha } from '@styles/palette';
import { StageButton } from './stage-button';

/*
 * The real world, drawn in lines: a globe that unrolls into a flat map. It is
 * the second view of the Languages planet and only loads when it is chosen.
 */

const ACCENT = palette.dark.accent;
const HOME = [46.7, 23.5];
const PLACES = [
  { name: 'USP', coords: [-46.73, -23.56] },
  { name: 'ITA', coords: [-45.8746, -23.2126] },
  { name: 'Harvard', coords: [-71.11, 42.374] },
];
const UNROLL_MS = 1100;
const FLIGHT_MS = 1500;
const graticule = geoGraticule()();

const Map = styled.div`
  position: absolute;
  inset: 0;
  background: var(--canvas-bg);
  touch-action: pan-y;

  &:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
  }

  canvas {
    opacity: 1;
  }
`;

const Buttons = styled.div`
  position: absolute;
  bottom: 16px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 12px;
`;

const easeOut = k => 1 - Math.pow(1 - k, 3);
const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const mix = (a, b, k) => a + (b - a) * k;

const createMap = (canvas, land, { reduced }) => {
  const context = canvas.getContext('2d');
  const nodes = PLACES.map(place => ({ ...place, x: 0, y: 0, placed: false }));
  const pullX = forceX(node => node.targetX).strength(0.2);
  const pullY = forceY(node => node.targetY).strength(0.2);
  const labels = forceSimulation(nodes)
    .force('collide', forceCollide().radius(22))
    .force('charge', forceManyBody().strength(-35))
    .stop();

  let rotation = [...HOME];
  let flatness = 0; // 0 globe, 1 flat map
  let unroll = null;
  let flight = null;
  let dragging = false;
  let still = reduced;
  let visible = false;
  let frame = 0;
  let last = 0;
  let width = 1;
  let height = 1;

  const draw = () => {
    const ratio = canvas.width / width;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const raw = (lambda, phi) => {
      const round = geoOrthographicRaw(lambda, phi);
      const flat = geoEquirectangularRaw(lambda, phi);
      return [mix(round[0], flat[0], flatness), mix(round[1], flat[1], flatness)];
    };
    const globeScale = Math.min(width, height) / 2.5;
    const mapScale = Math.min(height / 4.2, width / 6.6);
    // The flat map stands upright, so the tilt goes away as it unrolls.
    const turn = [rotation[0], rotation[1] * (1 - flatness)];
    const projection = geoProjection(raw)
      .rotate(turn)
      .scale(mix(globeScale, mapScale, flatness))
      .translate([width / 2, height / 2])
      .preclip(geoClipAntimeridian)
      .precision(0.1);
    const path = geoPath(projection, context);

    context.lineWidth = 1;
    context.beginPath();
    context.strokeStyle = alpha(ACCENT, 0.08);
    path(graticule);
    context.stroke();
    context.beginPath();
    context.strokeStyle = alpha(ACCENT, mix(0.4, 1, flatness));
    path(land);
    context.stroke();

    nodes.forEach(node => {
      [node.targetX, node.targetY] = projection(node.coords);
      if (!node.placed || Math.hypot(node.x - node.targetX, node.y - node.targetY) > 100) {
        node.x = node.targetX;
        node.y = node.targetY;
        node.placed = true;
      }
    });
    labels.force('x', pullX).force('y', pullY).alpha(1).tick();

    context.font = '11px "SF Mono", "Fira Code", monospace';
    context.textAlign = 'center';
    nodes.forEach(node => {
      const facing = geoDistance(node.coords, [-turn[0], -turn[1]]) < Math.PI / 2;
      if (flatness <= 0.5 && !facing) {
        return;
      }
      context.beginPath();
      context.moveTo(node.targetX, node.targetY);
      context.lineTo(node.x, node.y);
      context.strokeStyle = alpha(ACCENT, 0.2);
      context.stroke();
      context.beginPath();
      context.arc(node.targetX, node.targetY, 2, 0, 2 * Math.PI);
      context.fillStyle = ACCENT;
      context.fill();
      const wide = context.measureText(node.name).width + 12;
      context.fillStyle = alpha(palette.dark['dark-navy'], 0.85);
      context.fillRect(node.x - wide / 2, node.y - 10, wide, 20);
      context.fillStyle = ACCENT;
      context.fillText(node.name, node.x, node.y + 4);
    });
  };

  const loop = now => {
    frame = 0;
    const elapsed = last ? Math.min(now - last, 50) : 16;
    last = now;
    if (unroll) {
      unroll.time += elapsed;
      const k = Math.min(unroll.time / UNROLL_MS, 1);
      flatness = mix(unroll.from, unroll.to, easeInOut(k));
      if (k === 1) {
        unroll = null;
      }
    }
    if (flight) {
      flight.time += elapsed;
      const k = Math.min(flight.time / FLIGHT_MS, 1);
      rotation = flight.from.map((from, i) => mix(from, flight.to[i], easeOut(k)));
      if (k === 1) {
        flight = null;
      }
    }
    const roaming = !still && !dragging && !flight && flatness < 0.1;
    if (roaming) {
      rotation[0] += elapsed * 0.0048;
    }
    draw();
    const settling = nodes.some(({ vx = 0, vy = 0 }) => Math.hypot(vx, vy) > 0.02);
    if (visible && (roaming || unroll || flight || dragging || settling)) {
      frame = requestAnimationFrame(loop);
    } else {
      last = 0;
    }
  };
  const wake = () => {
    if (visible && !frame) {
      frame = requestAnimationFrame(loop);
    }
  };

  return {
    resize(w, h) {
      width = w;
      height = h;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      draw();
      wake();
    },
    show(value) {
      visible = value;
      if (visible) {
        wake();
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
      }
    },
    flatten(value) {
      const to = value ? 1 : 0;
      if (still) {
        flatness = to;
        unroll = null;
      } else {
        unroll = { from: flatness, to, time: 0 };
      }
      wake();
    },
    flyTo([longitude, latitude]) {
      // The short way around.
      const away = ((((-longitude - rotation[0]) % 360) + 540) % 360) - 180;
      const to = [rotation[0] + away, -latitude];
      if (still) {
        rotation = to;
        flight = null;
      } else {
        flight = { from: [...rotation], to, time: 0 };
      }
      wake();
    },
    drag(value) {
      dragging = value;
      if (value) {
        flight = null;
      }
      wake();
    },
    turn(x, y) {
      flight = null;
      rotation = [
        rotation[0] + x,
        flatness < 0.5 ? Math.max(-89, Math.min(89, rotation[1] - y)) : rotation[1],
      ];
      wake();
    },
    setReducedMotion(value) {
      still = value;
      wake();
    },
    dispose() {
      visible = false;
      cancelAnimationFrame(frame);
      labels.stop();
    },
  };
};

const WorldMap = ({ coords, reduced }) => {
  const intl = useIntl();
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const mapRef = useRef(null);
  const pointer = useRef(null);
  const reducedRef = useRef(reduced);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [flat, setFlat] = useState(true);

  useEffect(() => {
    const root = rootRef.current;
    let disposed = false;
    let map = null;
    const sizes = new ResizeObserver(() =>
      map.resize(root.clientWidth || 1, root.clientHeight || 1),
    );
    let onScreen = false;
    const sync = () => map && map.show(onScreen && !document.hidden);
    const seen = new IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    });
    document.addEventListener('visibilitychange', sync);

    fetch(withPrefix('/globe/countries.json'))
      .then(response => {
        if (!response.ok) {
          throw new Error(`countries.json: ${response.status}`);
        }
        return response.json();
      })
      .then(world => {
        if (disposed) {
          return;
        }
        map = createMap(canvasRef.current, feature(world, world.objects.countries), {
          reduced: reducedRef.current,
        });
        mapRef.current = map;
        sizes.observe(root);
        seen.observe(root);
        setReady(true);
      })
      .catch(error => {
        console.warn('[map] failed to load:', error && error.message);
        if (!disposed) {
          setFailed(true);
        }
      });

    return () => {
      disposed = true;
      sizes.disconnect();
      seen.disconnect();
      document.removeEventListener('visibilitychange', sync);
      if (map) {
        map.dispose();
      }
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    reducedRef.current = reduced;
    if (mapRef.current) {
      mapRef.current.setReducedMotion(reduced);
    }
  }, [reduced]);

  // It opens as a globe and unrolls right away.
  useEffect(() => {
    if (ready) {
      mapRef.current.flatten(flat);
    }
  }, [flat, ready]);

  useEffect(() => {
    if (ready && coords) {
      mapRef.current.flyTo(coords);
    }
  }, [coords, ready]);

  const onPointerDown = event => {
    if (!mapRef.current || event.button !== 0 || event.target.closest('button')) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    mapRef.current.drag(true);
  };
  const onPointerMove = event => {
    const from = pointer.current;
    if (!from || from.id !== event.pointerId || !mapRef.current) {
      return;
    }
    // On touch screens a vertical move is a page scroll, so it must not tilt.
    const dy = event.pointerType === 'touch' ? 0 : event.clientY - from.y;
    mapRef.current.turn((event.clientX - from.x) * 0.4, dy * 0.4);
    from.x = event.clientX;
    from.y = event.clientY;
  };
  const onPointerEnd = event => {
    if (pointer.current && pointer.current.id === event.pointerId) {
      pointer.current = null;
      if (mapRef.current) {
        mapRef.current.drag(false);
      }
    }
  };
  const onKeyDown = event => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (direction && mapRef.current && event.target === event.currentTarget) {
      event.preventDefault();
      mapRef.current.turn(direction * 15, 0);
    }
  };

  return (
    <Map
      ref={rootRef}
      role="group"
      tabIndex={0}
      aria-label={intl.formatMessage({ id: 'academic_languages_map' })}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
    >
      <canvas ref={canvasRef} aria-hidden="true" />
      {failed && (
        <Buttons role="status">
          {intl.formatMessage({ id: 'academic_languages_map_error' })}
        </Buttons>
      )}
      {ready && (
        <Buttons>
          <StageButton type="button" onClick={() => setFlat(!flat)}>
            {intl.formatMessage({
              id: flat ? 'academic_languages_form' : 'academic_languages_unroll',
            })}
          </StageButton>
          <StageButton type="button" onClick={() => mapRef.current.flyTo([-HOME[0], -HOME[1]])}>
            {intl.formatMessage({ id: 'academic_languages_reset' })}
          </StageButton>
        </Buttons>
      )}
    </Map>
  );
};

WorldMap.propTypes = {
  coords: PropTypes.arrayOf(PropTypes.number),
  reduced: PropTypes.bool,
};

export default WorldMap;
