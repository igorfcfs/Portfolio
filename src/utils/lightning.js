import { palette, hexToRgb } from '@styles/palette';

/**
 * One lightning bolt falling from (x, y), drawn on a temporary full-screen
 * canvas that removes itself. A single flash that only fades (WCAG 2.3.1 allows
 * at most three per second), and nothing at all with reduced motion.
 * Idea from "Hero Odyssey", https://21st.dev/@erikvalencia1/components/hero-odyssey
 * (own implementation).
 */

const DURATION = 700;
let striking = false;

// Splits a segment in half again and again, pushing each midpoint sideways.
const jagged = (from, to, spread) => {
  let points = [from, to];
  for (let offset = spread; offset > 3; offset /= 2) {
    const next = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      next.push(
        [
          (a[0] + b[0]) / 2 + (Math.random() - 0.5) * offset,
          (a[1] + b[1]) / 2 + (Math.random() - 0.5) * offset * 0.4,
        ],
        b,
      );
    }
    points = next;
  }
  return points;
};

const strikeLightning = (x, y) => {
  if (striking || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  striking = true;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;z-index:100000;pointer-events:none';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const target = [width * (0.3 + Math.random() * 0.4), height * 0.92];
  const trunk = jagged([x, y], target, width * 0.22 + 60);
  const bolts = [{ points: trunk, size: 1 }];
  [0.3, 0.5, 0.7].forEach(at => {
    const from = trunk[Math.floor(trunk.length * at)];
    const side = Math.random() < 0.5 ? -1 : 1;
    const to = [
      from[0] + side * (60 + Math.random() * width * 0.16),
      from[1] + height * (0.12 + Math.random() * 0.14),
    ];
    bolts.push({ points: jagged(from, to, 70), size: 0.45 });
  });

  const glow = hexToRgb(palette.dark.accent);
  const core = hexToRgb(palette.dark.white);
  const stroke = (points, reveal, color, lineWidth) => {
    ctx.beginPath();
    points.slice(0, Math.max(2, Math.ceil(points.length * reveal))).forEach(([px, py], i) => {
      if (i) {
        ctx.lineTo(px, py);
      } else {
        ctx.moveTo(px, py);
      }
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  };

  const start = performance.now();
  const draw = now => {
    const t = Math.max(0, now - start) / DURATION;
    if (t >= 1) {
      canvas.remove();
      striking = false;
      return;
    }
    const reveal = Math.min(1, t / 0.14);
    const fade = t < 0.2 ? 1 : 1 - (t - 0.2) / 0.8;
    ctx.clearRect(0, 0, width, height);
    // The sky lights up softly, once.
    ctx.fillStyle = `rgba(${glow}, ${0.16 * fade * reveal})`;
    ctx.fillRect(0, 0, width, height);
    bolts.forEach(({ points, size }) => {
      stroke(points, reveal, `rgba(${glow}, ${0.12 * fade})`, 22 * size);
      stroke(points, reveal, `rgba(${glow}, ${0.35 * fade})`, 9 * size);
      stroke(points, reveal, `rgba(${core}, ${fade})`, 2.6 * size);
    });
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
};

export default strikeLightning;
