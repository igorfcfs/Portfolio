import React, { useRef, useEffect } from 'react';
import styled from 'styled-components';
import { palette, hexToRgb } from '@styles/palette';

const CanvasWrapper = styled.canvas`
  display: block;
  position: fixed; /* Fica fixo no fundo enquanto vc rola a página */
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: -1; /* Garante que fique ATRÁS de tudo */
  pointer-events: none; /* Deixa o clique passar para os botões abaixo */
  background: var(--navy); /* Cor de fundo base */
`;

// Reads the current theme so the effects stay vivid on the dark background
// but don't turn into a busy, low-contrast mess on the light one. Every rgb
// triplet comes from palette.js, so changing a color there updates the canvas.
const getThemeColors = () => {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const theme = isLight ? palette.light : palette.dark;
  return {
    rgb: hexToRgb(theme.accent),
    sparks: [hexToRgb(theme.accent), hexToRgb(theme.pink), hexToRgb(theme.blue)],
    dotAlpha: isLight ? 0.45 : 1,
    lineAlpha: isLight ? 0.35 : 1,
    auroraAlpha: isLight ? 0.08 : 0.16,
    sparkAlpha: isLight ? 0.75 : 1,
  };
};

const SPARKS_PER_BURST = 42;
const MAX_SPARKS = 400;

const InteractiveBackground = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    let colors = getThemeColors();
    const observer = new MutationObserver(() => {
      colors = getThemeColors();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const isSmall = () => width < 768;
    // Fewer particles on phones: the O(n²) line pass is the most expensive part.
    const particleCount = () => (isSmall() ? 45 : 85);
    const connectionDistance = 120; // cursor ↔ particle lines
    const mouseRadius = 150;

    // Visitors who prefer less motion keep the static network, without drift,
    // twinkle, explosions or scroll warp.
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();

    const mouse = { x: null, y: null };
    let time = 0;
    const ripples = [];
    const sparks = [];
    let particles = [];
    let lastScrollY = window.scrollY;

    class Particle {
      constructor() {
        this.size = Math.random() * 2 + 1;
        this.x = Math.random() * width;
        this.y = Math.random() * height;
        this.dx = Math.random() - 0.5;
        this.dy = Math.random() - 0.5;
        // Extra velocity from explosions and scrolling; decays every frame.
        this.vx = 0;
        this.vy = 0;
        this.twinklePhase = Math.random() * Math.PI * 2;
        this.twinkleSpeed = 0.6 + Math.random() * 1.4;
      }

      update() {
        if (prefersReducedMotion) {
          return;
        }
        if (mouse.x !== null) {
          const mx = this.x - mouse.x;
          const my = this.y - mouse.y;
          const distance = Math.sqrt(mx * mx + my * my);
          if (distance < mouseRadius && distance > 0) {
            const force = (mouseRadius - distance) / mouseRadius;
            this.x += (mx / distance) * force * 3;
            this.y += (my / distance) * force * 3;
          }
        }

        this.x += this.dx + this.vx;
        this.y += this.dy + this.vy;
        this.vx *= 0.94;
        this.vy *= 0.94;

        // Wrap around vertically (scroll warp pushes particles off-screen),
        // bounce horizontally.
        if (this.x > width || this.x < 0) {
          this.dx = -this.dx;
          this.vx = -this.vx;
          this.x = Math.max(0, Math.min(width, this.x));
        }
        if (this.y > height + 20) {
          this.y = -10;
        } else if (this.y < -20) {
          this.y = height + 10;
        }
      }

      draw() {
        const twinkle = prefersReducedMotion
          ? 1
          : 0.6 + 0.4 * Math.sin(time * this.twinkleSpeed + this.twinklePhase);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${colors.rgb}, ${colors.dotAlpha * twinkle})`;
        ctx.fill();
      }
    }

    const init = () => {
      particles = Array.from({ length: particleCount() }, () => new Particle());
    };

    // A click or tap blows up into a burst of colored sparks, sends a
    // shockwave ring out, and kicks nearby network particles away.
    const explode = (x, y) => {
      ripples.push({ x, y, radius: 0, alpha: 0.6 });
      if (prefersReducedMotion) {
        return;
      }
      for (let i = 0; i < SPARKS_PER_BURST; i++) {
        const angle = (Math.PI * 2 * i) / SPARKS_PER_BURST + Math.random() * 0.3;
        const speed = 2 + Math.random() * 6;
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.012 + Math.random() * 0.018,
          size: 1 + Math.random() * 2.5,
          rgb: colors.sparks[i % colors.sparks.length],
        });
      }
      if (sparks.length > MAX_SPARKS) {
        sparks.splice(0, sparks.length - MAX_SPARKS);
      }
      particles.forEach(p => {
        const px = p.x - x;
        const py = p.y - y;
        const distance = Math.sqrt(px * px + py * py) || 1;
        if (distance < 260) {
          const force = ((260 - distance) / 260) * 9;
          p.vx += (px / distance) * force;
          p.vy += (py / distance) * force;
        }
      });
    };

    const handlePointerMove = event => {
      mouse.x = event.clientX;
      mouse.y = event.clientY;
    };
    const handlePointerLeave = () => {
      mouse.x = null;
      mouse.y = null;
    };
    const handlePointerDown = event => {
      explode(event.clientX, event.clientY);
      if (event.pointerType !== 'mouse') {
        // On touch screens the "cursor" only exists while the finger is down.
        setTimeout(handlePointerLeave, 600);
      }
    };
    // Scrolling drags the whole network with it, like a warp — the faster
    // the scroll, the stronger the pull.
    const handleScroll = () => {
      const delta = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      if (prefersReducedMotion) {
        return;
      }
      const push = Math.max(-25, Math.min(25, delta)) * -0.08;
      particles.forEach(p => {
        p.vy += push * (p.size / 2);
      });
    };
    const handleResize = () => {
      const previousWidth = width;
      resizeCanvas();
      // Mobile browsers fire resize when the address bar hides on scroll;
      // only rebuild the network when the width really changed.
      if (width !== previousWidth) {
        init();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize);

    // Three soft colour blobs drifting slowly behind everything.
    const drawAurora = () => {
      const blobs = [
        {
          rgb: colors.sparks[0],
          x: 0.2 + 0.1 * Math.sin(time * 0.15),
          y: 0.25 + 0.08 * Math.cos(time * 0.2),
          r: 0.55,
        },
        {
          rgb: colors.sparks[1],
          x: 0.85 + 0.08 * Math.cos(time * 0.12),
          y: 0.6 + 0.1 * Math.sin(time * 0.17),
          r: 0.5,
        },
        {
          rgb: colors.sparks[2],
          x: 0.5 + 0.15 * Math.sin(time * 0.09),
          y: 1 + 0.05 * Math.cos(time * 0.1),
          r: 0.6,
        },
      ];
      const base = Math.max(width, height);
      blobs.forEach(b => {
        const cx = b.x * width;
        const cy = b.y * height;
        const radius = b.r * base;
        const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        gradient.addColorStop(0, `rgba(${b.rgb}, ${colors.auroraAlpha})`);
        gradient.addColorStop(1, `rgba(${b.rgb}, 0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
      });
    };

    const drawCursorGlow = () => {
      if (mouse.x === null) {
        return;
      }
      const gradient = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, mouseRadius);
      gradient.addColorStop(0, `rgba(${colors.rgb}, 0.12)`);
      gradient.addColorStop(1, `rgba(${colors.rgb}, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, mouseRadius, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawRipples = () => {
      for (let i = ripples.length - 1; i >= 0; i--) {
        const ripple = ripples[i];
        ripple.radius += 5;
        ripple.alpha -= 0.015;
        if (ripple.alpha <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${colors.rgb}, ${ripple.alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    };

    const drawSparks = () => {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.96;
        s.vy = s.vy * 0.96 + 0.05; // a little gravity
        s.life -= s.decay;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        const alpha = s.life * colors.sparkAlpha;
        // Short streak in the direction of travel reads as "explosion".
        ctx.strokeStyle = `rgba(${s.rgb}, ${alpha})`;
        ctx.lineWidth = s.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 3, s.y - s.vy * 3);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    };

    const connect = () => {
      const maxDistance = (width / 7) * (height / 7);
      for (let a = 0; a < particles.length; a++) {
        const pa = particles[a];
        for (let b = a + 1; b < particles.length; b++) {
          const pb = particles[b];
          const distance = (pa.x - pb.x) * (pa.x - pb.x) + (pa.y - pb.y) * (pa.y - pb.y);
          if (distance < maxDistance) {
            const opacity = (1 - distance / 15000) * colors.lineAlpha;
            if (opacity <= 0) {
              continue;
            }
            ctx.strokeStyle = `rgba(${colors.rgb}, ${opacity})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(pb.x, pb.y);
            ctx.stroke();
          }
        }

        if (mouse.x !== null) {
          const mx = pa.x - mouse.x;
          const my = pa.y - mouse.y;
          const mouseDistance = Math.sqrt(mx * mx + my * my);
          if (mouseDistance < connectionDistance) {
            ctx.strokeStyle = `rgba(${colors.rgb}, ${
              (1 - mouseDistance / connectionDistance) * colors.lineAlpha
            })`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(pa.x, pa.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
      }
    };

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      // Don't burn battery drawing a hidden tab.
      if (document.hidden) {
        return;
      }
      if (!prefersReducedMotion) {
        time += 0.016;
      }
      ctx.clearRect(0, 0, width, height);
      drawAurora();
      drawCursorGlow();
      particles.forEach(p => {
        p.update();
        p.draw();
      });
      connect();
      drawRipples();
      drawSparks();
    };

    init();
    animate();

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      observer.disconnect();
    };
  }, []);

  return <CanvasWrapper ref={canvasRef} aria-hidden="true" />;
};

export default InteractiveBackground;
