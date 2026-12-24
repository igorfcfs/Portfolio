import React, { useEffect, useRef, useState } from 'react';
import styled from 'styled-components';
import { useIntl } from 'gatsby-plugin-intl';
import { FaSpider } from 'react-icons/fa';
import { hexToRgb } from '@styles/palette';

/**
 * A small robotic spider that walks over the text of its parent element after
 * the mouse. Its feet land on words, and the keywords they touch light up.
 * Off until the visitor turns it on: spiders bother some people, and moving
 * things bother whoever is reading. Mouse only, never with reduced motion.
 * Everything is drawn on one canvas above the text, which itself never changes.
 * Idea from "Spider Crawler", https://21st.dev/@Jainil/components/spider-crawler
 * (own implementation).
 */

const PAD = 70; // px the legs may reach outside the text
const BONE = 46; // length of each of the two segments of a leg
const STRIDE = 30; // a foot this far from its place takes a step
const STRIDE_STILL = 12; // the same when standing, so that the legs open up
const FOOT_GAP = 26; // two feet never land closer than this
const MAX_REACH = 88; // a leg stretched this far steps no matter what
const STEP_S = 0.13;
const GLOW_S = 1.1; // how long a word stays lit after the foot leaves
const POP_S = 0.55; // how long the enlarged copy of a keyword shows
const POP_AGAIN_S = 4;

// Resting place of each foot: angle from the heading, and which half of the
// legs (they alternate, like a real spider's) it steps with.
const LEGS = [-1, 1].flatMap(side =>
  [0.5, 1.15, 1.95, 2.6].map((angle, i) => ({
    angle: angle * side,
    group: (i + (side > 0 ? 1 : 0)) % 2,
  })),
);

const StyledToggle = styled.button`
  display: none;
  align-items: center;
  gap: 8px;
  margin-bottom: 20px;
  padding: 7px 14px;
  border: 1px solid var(--accent);
  border-radius: 999px;
  background: transparent;
  color: var(--accent);
  font-family: var(--font-mono);
  font-size: var(--fz-xs);
  cursor: pointer;

  svg {
    width: 16px;
    height: 16px;
  }

  &:hover,
  &:focus-visible,
  &[aria-pressed='true'] {
    background: var(--accent-tint);
  }

  @media (hover: hover) and (pointer: fine) and (min-width: 769px) and (prefers-reduced-motion: no-preference) {
    display: inline-flex;
  }
`;

const StyledCanvas = styled.canvas`
  position: absolute;
  top: -${PAD}px;
  left: -${PAD}px;
  z-index: 2;
  pointer-events: none;
`;

// Words of 3 letters or more. Chinese has no spaces, so it goes in short pieces.
const WORD = /[\u4e00-\u9fff]{2,4}|[^\s.,;:()\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]{3,}/g;

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// Every word of the text and every keyword, with their boxes inside `root`.
const readWords = (root, keywords) => {
  const box = root.getBoundingClientRect();
  const words = [];
  const collect = (node, start, end, isKeyword) => {
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    const rects = Array.from(range.getClientRects());
    rects.forEach(rect =>
      words.push({
        x: rect.left - box.left + PAD,
        y: rect.top - box.top + PAD,
        w: rect.width,
        h: rect.height,
        isKeyword,
        // A keyword broken in two lines lights up, but has no enlarged copy.
        text: isKeyword && rects.length === 1 ? node.data.slice(start, end) : '',
        glow: 0,
        pop: 0,
        rest: 0,
      }),
    );
  };

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, node =>
    node.parentElement.closest('button') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.data.toLowerCase();
    const taken = [];
    keywords.forEach(keyword => {
      for (let at = text.indexOf(keyword); at >= 0; at = text.indexOf(keyword, at + 1)) {
        const end = at + keyword.length;
        const whole =
          !/[a-zà-ü0-9]/.test(text[at - 1] || '') && !/[a-zà-ü0-9]/.test(text[end] || '');
        if (whole && !taken.some(([s, e]) => at < e && end > s)) {
          taken.push([at, end]);
          collect(node, at, end, true);
        }
      }
    });
    // Keywords are blanked out, so the text around them still gives footholds.
    const rest = taken.reduce(
      (left, [s, e]) => left.slice(0, s) + ' '.repeat(e - s) + left.slice(e),
      text,
    );
    Array.from(rest.matchAll(WORD)).forEach(({ index, 0: word }) =>
      collect(node, index, index + word.length, false),
    );
  }
  return words;
};

const readColors = () => {
  const css = getComputedStyle(document.documentElement);
  const value = name => css.getPropertyValue(name).trim();
  return {
    accent: value('--accent'),
    accentRgb: hexToRgb(value('--accent')),
    pink: value('--pink'),
    ink: value('--lightest-slate'),
    paper: value('--navy'),
    leg: value('--light-slate'),
  };
};

const WordSpider = () => {
  const intl = useIntl();
  const canvasRef = useRef(null);
  const [isOn, setIsOn] = useState(false);
  const keywords = intl.formatMessage({ id: 'about_spider_keywords' });

  useEffect(() => {
    if (!isOn) {
      return undefined;
    }
    const canvas = canvasRef.current;
    const root = canvas.parentElement;
    const ctx = canvas.getContext('2d');
    // Longest first, so "engenharia de IA" wins over "IA".
    const terms = keywords
      .toLowerCase()
      .split('|')
      .sort((a, b) => b.length - a.length);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const fonts = getComputedStyle(root).fontFamily;
    const mono = getComputedStyle(document.documentElement).getPropertyValue('--font-mono');

    let colors = readColors();
    let words = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let clock = 0;
    let pops = 0;
    let visible = true;
    // It comes down from the button that called it.
    const body = { x: PAD + 60, y: PAD + 16, vx: 0, vy: 0, heading: Math.PI / 2 };
    const target = { x: PAD + 120, y: PAD + 130 };

    const restingPlace = ({ angle }) => {
      const a = body.heading + angle;
      return [
        body.x + Math.cos(a) * 58 + body.vx * 0.09,
        body.y + Math.sin(a) * 58 + body.vy * 0.09,
      ];
    };
    const feet = LEGS.map(leg => {
      const [x, y] = restingPlace(leg);
      return { ...leg, x, y, fromX: x, fromY: y, toX: x, toY: y, t: 1, word: null };
    });

    const measure = () => {
      width = root.offsetWidth + PAD * 2;
      height = root.offsetHeight + PAD * 2;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      words = readWords(root, terms);
      feet.forEach(foot => {
        foot.word = null;
      });
    };

    // The word a foot aimed at (x, y) should hold on to. Keywords pull harder,
    // but never two feet to the same spot: the legs would stick together.
    const footholdNear = (foot, x, y) => {
      let best = null;
      let bestCost = 30;
      words.forEach(word => {
        const px = clamp(x, word.x + 3, word.x + word.w - 3);
        const py = word.y + word.h * 0.6;
        const cost = Math.hypot(px - x, py - y) - (word.isKeyword ? 12 : 0);
        const isFree = feet.every(
          other => other === foot || Math.hypot(other.toX - px, other.toY - py) > FOOT_GAP,
        );
        if (cost < bestCost && isFree) {
          bestCost = cost;
          best = { word, x: px, y: py };
        }
      });
      return best || { word: null, x, y };
    };

    const land = foot => {
      const { word } = foot;
      if (!word || !word.isKeyword) {
        return;
      }
      if (word.text && clock > word.rest) {
        word.pop = POP_S;
        word.rest = clock + POP_AGAIN_S;
        word.style = pops++ % 3;
      }
    };

    const walk = dt => {
      const dx = target.x - body.x;
      const dy = target.y - body.y;
      body.vx += (dx * 38 - body.vx * 11) * dt;
      body.vy += (dy * 38 - body.vy * 11) * dt;
      const speed = Math.hypot(body.vx, body.vy);
      const limit = Math.min(1, 620 / (speed || 1));
      body.vx *= limit;
      body.vy *= limit;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      if (speed > 25) {
        const turn = Math.atan2(body.vy, body.vx) - body.heading;
        body.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
      }

      const stride = speed > 25 ? STRIDE : STRIDE_STILL;
      const stepping = [0, 1].map(group => feet.some(f => f.group === group && f.t < 1));
      feet.forEach(foot => {
        if (foot.t < 1) {
          foot.t = Math.min(1, foot.t + dt / STEP_S);
          const ease = foot.t * foot.t * (3 - 2 * foot.t);
          foot.x = foot.fromX + (foot.toX - foot.fromX) * ease;
          foot.y = foot.fromY + (foot.toY - foot.fromY) * ease;
          if (foot.t === 1) {
            land(foot);
          }
          return;
        }
        const [rx, ry] = restingPlace(foot);
        const stretched = Math.hypot(foot.x - body.x, foot.y - body.y) > MAX_REACH;
        const isAway = Math.hypot(foot.x - rx, foot.y - ry) > stride;
        if (stretched || (isAway && !stepping[1 - foot.group])) {
          const hold = footholdNear(foot, rx, ry);
          if (stretched || Math.hypot(hold.x - foot.x, hold.y - foot.y) > 6) {
            Object.assign(foot, { fromX: foot.x, fromY: foot.y, toX: hold.x, toY: hold.y, t: 0 });
            foot.word = hold.word;
            stepping[foot.group] = true;
          }
        }
      });
      return speed;
    };

    const drawWords = dt => {
      let busy = false;
      const held = new Set(feet.filter(f => f.t === 1).map(f => f.word));
      words.forEach(word => {
        word.glow = held.has(word) ? 1 : Math.max(0, word.glow - dt / GLOW_S);
        if (!word.glow) {
          return;
        }
        busy = busy || word.glow < 1;
        const { x, y, w, h, glow } = word;
        ctx.fillStyle = `rgba(${colors.accentRgb}, ${(word.isKeyword ? 0.24 : 0.07) * glow})`;
        ctx.fillRect(x - 2, y, w + 4, h);
        ctx.fillStyle = `rgba(${colors.accentRgb}, ${(word.isKeyword ? 1 : 0.45) * glow})`;
        ctx.fillRect(x - 2, y + h - 1, w + 4, word.isKeyword ? 2 : 1);
      });
      return busy;
    };

    // An enlarged copy that grows once and fades: no flicker.
    const drawPops = dt => {
      let busy = false;
      words.forEach(word => {
        if (!word.pop) {
          return;
        }
        busy = true;
        const age = 1 - word.pop / POP_S;
        const grow = 1 + 0.35 * (1 - Math.pow(1 - Math.min(1, age * 3), 3));
        const [paper, ink] = [
          [colors.accent, colors.paper],
          [colors.ink, colors.paper],
          [colors.pink, colors.paper],
        ][word.style];
        const size = word.h * 0.78 * grow;
        ctx.globalAlpha = Math.min(1, (1 - age) * 2.5);
        ctx.font = `700 ${size}px ${word.style === 1 ? mono : fonts}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const cx = word.x + word.w / 2;
        const cy = word.y + word.h / 2;
        const w = ctx.measureText(word.text).width + 14;
        ctx.fillStyle = paper;
        ctx.fillRect(cx - w / 2, cy - size * 0.72, w, size * 1.44);
        ctx.fillStyle = ink;
        ctx.fillText(word.text, cx, cy + 1);
        ctx.globalAlpha = 1;
        word.pop = Math.max(0, word.pop - dt);
      });
      return busy;
    };

    const drawSpider = () => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      feet.forEach(foot => {
        const a = body.heading + foot.angle;
        const hipX = body.x + Math.cos(a) * 9;
        const hipY = body.y + Math.sin(a) * 9;
        const dx = foot.x - hipX;
        const dy = foot.y - hipY;
        const d = Math.hypot(dx, dy) || 1;
        // Seen from above, a raised knee shows only part of its bend. All of it
        // would bring the knees of neighbouring legs together.
        const bend = Math.sqrt(Math.max(0, BONE * BONE - (d * d) / 4)) * 0.5;
        // Front knees point forward and rear knees back.
        const side = Math.sign(foot.angle) * (Math.abs(foot.angle) < Math.PI / 2 ? -1 : 1);
        const kneeX = hipX + dx / 2 - (dy / d) * bend * side;
        const kneeY = hipY + dy / 2 + (dx / d) * bend * side;
        ctx.strokeStyle = colors.leg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hipX, hipY);
        ctx.lineTo(kneeX, kneeY);
        ctx.stroke();
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(kneeX, kneeY);
        ctx.lineTo(foot.x, foot.y);
        ctx.stroke();
        ctx.fillStyle = colors.leg;
        ctx.beginPath();
        ctx.arc(kneeX, kneeY, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(foot.x, foot.y, foot.t < 1 ? 2.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = colors.pink;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      ctx.save();
      ctx.translate(body.x, body.y);
      ctx.rotate(body.heading);
      ctx.fillStyle = colors.paper;
      ctx.strokeStyle = colors.leg;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(-14, -9, 28, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = colors.accent;
      ctx.beginPath();
      ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const tick = now => {
      const dt = Math.min(0.033, (now - (last || now)) / 1000);
      last = now;
      clock = now / 1000;
      const speed = walk(dt);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const glowing = drawWords(dt);
      const popping = drawPops(dt);
      drawSpider();
      const isStill =
        speed < 2 &&
        Math.hypot(target.x - body.x, target.y - body.y) < 1 &&
        feet.every(foot => foot.t === 1);
      frame = 0;
      if (visible && (!isStill || glowing || popping)) {
        frame = requestAnimationFrame(tick);
      }
    };
    const wake = () => {
      if (!frame && visible) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    };

    let mouse = null;
    const follow = () => {
      if (!mouse || !visible) {
        return;
      }
      const box = root.getBoundingClientRect();
      // It never leaves the text, however far the mouse goes.
      target.x = clamp(mouse.x - box.left, 0, box.width) + PAD;
      target.y = clamp(mouse.y - box.top, 0, box.height) + PAD;
      wake();
    };
    const onMove = event => {
      mouse = { x: event.clientX, y: event.clientY };
      follow();
    };
    // The section is still moving into place while it is revealed.
    const onSettled = event => {
      if (event.propertyName === 'transform' && event.target.contains(root)) {
        measure();
        follow();
        wake();
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      measure();
      follow();
      wake();
    });
    resizeObserver.observe(root);
    const intersection = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      follow();
      wake();
    });
    intersection.observe(root);
    const themeObserver = new MutationObserver(() => {
      colors = readColors();
      wake();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    // A phone rotated, or motion reduced, while it is out.
    const allowed = window.matchMedia(
      '(hover: hover) and (min-width: 769px) and (prefers-reduced-motion: no-preference)',
    );
    const onAllowed = () => !allowed.matches && setIsOn(false);
    allowed.addEventListener('change', onAllowed);
    window.addEventListener('pointermove', onMove, { passive: true });
    // Scrolling changes the word under a mouse that stands still.
    window.addEventListener('scroll', follow, { passive: true });
    document.addEventListener('transitionend', onSettled);

    return () => {
      visible = false;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      themeObserver.disconnect();
      allowed.removeEventListener('change', onAllowed);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', follow);
      document.removeEventListener('transitionend', onSettled);
    };
  }, [isOn, keywords]);

  return (
    <>
      <StyledToggle type="button" aria-pressed={isOn} onClick={() => setIsOn(value => !value)}>
        <FaSpider aria-hidden="true" />
        {intl.formatMessage({ id: 'about_spider_toggle' })}
      </StyledToggle>
      {isOn && <StyledCanvas ref={canvasRef} aria-hidden="true" />}
    </>
  );
};

export default WordSpider;
