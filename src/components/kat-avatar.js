import React, { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import styled, { keyframes } from 'styled-components';

import { canKatSpeak, subscribeKatSound } from '@utils/kat-sound';
import stillImg from '@images/kat/kat-still.webp';
import irisImg from '@images/kat/kat-iris.webp';
import eyeMaskImg from '@images/kat/kat-eye-mask.webp';
import idleClip from '@images/kat/kat-idle.mp4';
import danceClip from '@images/kat/kat-dance.mp4';
import shyClip from '@images/kat/kat-shy.mp4';
import boredClip from '@images/kat/kat-bored.mp4';
import grinClip from '@images/kat/kat-grin.mp4';

// ---------------------------------------------------------------------------
// Kat: the chat assistant's kitten, animated from short video clips.
//
// Every clip starts and ends on the same neutral pose as the still image, so
// Kat rests on the still (where her irises follow the pointer) and plays a
// clip on top of it, crossfading in and out.
//
// The clips have a transparent background. Browsers have no transparent
// H.264, so each MP4 stacks the colour (premultiplied by alpha) on top and
// the alpha matte below, and a tiny WebGL shader puts them back together.
// That plays everywhere, iOS Safari included.
//
// - launcher (chat closed): hovering or tapping her makes her grin and hop.
// - touch screens: a tap stands in for hover; she grins the first time the
//   chat opens, and a tap on her in the chat shows the paw and heart eyes.
// - header (chat open): hovering her makes her cover her mouth with a paw,
//   with heart eyes, held while the pointer stays; each `danceSignal` bump
//   makes her dance once (one dance per question, not a loop); each `loveSignal` bump shows the heart eyes once.
// - both: after `boredAfter` ms with no `activity` (or hover) she rolls
//   her eyes.
// - now and then, when nothing else is going on, she plays an idle clip.
// - sound: the clips carry Kat's sounds. They play once the visitor has
//   interacted with the page (a browser rule) and can be muted with
//   KatSoundToggle; the choice is remembered (see utils/kat-sound.js).
// - prefers-reduced-motion, no WebGL, or a browser that refuses to play
//   (e.g. iOS Low Power Mode): she stays on the still image.
// ---------------------------------------------------------------------------

export const KAT_COLORS = {
  pink: '#ff5fa2',
  pinkSoft: '#ffb3d4',
  lilac: '#c58bff',
};

// Size (px) of the still and of each clip frame; the CSS scales it.
const FRAME_W = 384;
const FRAME_H = 322;
// How far the irises may travel, as a fraction of the frame size.
const LOOK_X = 0.008;
const LOOK_Y = 0.005;
// Where her eyes are in the frame, for aiming the gaze.
const EYES_X = 0.5;
const EYES_Y = 0.44;
// Crossfade between the still and a clip.
const FADE_MS = 220;

const CLIPS = {
  idle: { src: idleClip },
  dance: { src: danceClip },
  // Paw over the mouth with heart eyes: held between these times (s).
  shy: { src: shyClip, holdAt: 1.8 },
  bored: { src: boredClip },
  // Big open grin with a happy hop: launcher hover or tap.
  grin: { src: grinClip },
};

const VERTEX = `
attribute vec2 p;
varying vec2 uv;
void main() {
  uv = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// Top half: colour premultiplied by alpha. Bottom half: the alpha matte.
const FRAGMENT = `
precision mediump float;
varying vec2 uv;
uniform sampler2D tex;
void main() {
  vec3 rgb = texture2D(tex, vec2(uv.x, uv.y * 0.5)).rgb;
  float a = texture2D(tex, vec2(uv.x, 0.5 + uv.y * 0.5)).g;
  a = clamp((a - 0.02) / 0.96, 0.0, 1.0);
  gl_FragColor = vec4(min(rgb, vec3(a)), a);
}`;

// The clip elements are shared by every KatAvatar, so a clip unlocked for
// sound once stays unlocked (see unlockVideos).
const POOL = {};

const getVideo = name => {
  if (!POOL[name]) {
    const v = document.createElement('video');
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
    v.preload = 'auto';
    v.src = CLIPS[name].src;
    POOL[name] = v;
  }
  return POOL[name];
};

// Safari and iOS allow a video to play with sound only if play() was first
// called from inside a tap or key press, per element, and refuse it later
// from a timer or effect even after the visitor has interacted. So on the
// first interaction every clip is started and stopped again, silently, which
// unlocks it for the sound that comes later.
let unlockBound = false;
let unlocked = false;
// Clips being unlocked right now; a player that starts one takes it over.
const unlocking = new Set();

const unlockVideos = () => {
  if (unlocked || !canKatSpeak()) {
    return;
  }
  unlocked = true;
  Object.keys(CLIPS).forEach(name => {
    const v = getVideo(name);
    if (!v.paused) {
      return;
    }
    v.muted = false;
    v.volume = 0;
    unlocking.add(v);
    const p = v.play();
    const done = () => {
      if (!unlocking.delete(v)) {
        return;
      }
      v.pause();
      try {
        v.currentTime = 0;
      } catch (e) {
        // not seekable yet
      }
      v.volume = 1;
      v.muted = !canKatSpeak();
    };
    if (p && p.then) {
      p.then(done, () => {
        if (unlocking.delete(v)) {
          v.volume = 1;
          v.muted = true;
        }
      });
    } else {
      done();
    }
  });
};

const bindUnlock = () => {
  if (unlockBound || typeof window === 'undefined') {
    return;
  }
  unlockBound = true;
  const events = ['pointerdown', 'pointerup', 'keydown'];
  const handler = () => {
    unlockVideos();
    if (unlocked) {
      events.forEach(e => window.removeEventListener(e, handler, true));
    }
  };
  events.forEach(e => window.addEventListener(e, handler, { capture: true, passive: true }));
};

// Draws one stacked-alpha clip at a time into a WebGL canvas.
class ClipPlayer {
  constructor(canvas, root) {
    this.root = root;
    this.videos = {};
    this.current = null;
    this.hold = false;
    this.raf = 0;
    this.lastTime = -1;
    this.timers = new Set();
    this.onEnd = null;

    const gl = canvas.getContext('webgl', {
      premultipliedAlpha: true,
      alpha: true,
      antialias: false,
    });
    if (!gl) {
      this.ok = false;
      return;
    }
    const shader = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      this.ok = false;
      return;
    }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.clearColor(0, 0, 0, 0);
    this.gl = gl;
    this.ok = true;
    this.lost = () => {
      this.ok = false;
      this.show(false);
    };
    canvas.addEventListener('webglcontextlost', this.lost);
    this.canvas = canvas;
    // Muting takes effect at once; unmuting waits for the next clip.
    this.unsubscribeSound = subscribeKatSound(() => {
      Object.values(this.videos).forEach(v => {
        v.muted = !canKatSpeak();
      });
      // Turning sound on is itself a tap: unlock the clips now.
      unlockVideos();
    });
    bindUnlock();
  }

  video(name) {
    if (!this.videos[name]) {
      this.videos[name] = getVideo(name);
    }
    return this.videos[name];
  }

  preload(names) {
    names.forEach(n => this.video(n));
  }

  later(fn, ms) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }

  show(on) {
    this.root.style.setProperty('--kat-clip', on ? '1' : '0');
    if (on) {
      this.root.dataset.katClip = this.current || '';
    } else {
      delete this.root.dataset.katClip;
    }
  }

  // Plays a clip from its start. `loop` repeats it until stop(); `hold`
  // freezes a held clip (CLIPS[name].holdAt) until release().
  play(name, { loop = false, hold = false, onEnd } = {}) {
    if (!this.ok) {
      return false;
    }
    this.halt();
    const v = this.video(name);
    v.loop = loop;
    this.current = name;
    this.hold = hold;
    this.onEnd = onEnd || null;
    this.shown = false;
    this.lastTime = -1;
    try {
      v.currentTime = 0;
    } catch (e) {
      // not seekable yet; it starts at 0 anyway
    }
    // The clips carry Kat's sounds. Browsers allow sound only after the
    // visitor has interacted with the page, so try with sound and fall back
    // to silent playback when refused.
    unlocking.delete(v);
    v.volume = 1;
    v.muted = !canKatSpeak();
    const p = v.play();
    if (p && p.catch) {
      p.catch(() => {
        if (this.current !== name) {
          return;
        }
        if (v.muted) {
          // autoplay refused altogether (e.g. iOS Low Power Mode): stay on the still
          this.finish();
          return;
        }
        v.muted = true;
        const again = v.play();
        if (again && again.catch) {
          again.catch(() => {
            if (this.current === name) {
              this.finish();
            }
          });
        }
      });
    }
    this.tick();
    return true;
  }

  release() {
    this.hold = false;
    const v = this.current && this.videos[this.current];
    if (v && v.paused && !v.ended) {
      v.play().catch(e => {
        // AbortError: paused again by a quick re-hover, which is fine
        if (e && e.name !== 'AbortError') {
          this.finish();
        }
      });
    }
  }

  // Holds the clip again if it has not passed its hold point yet. Past it,
  // she is already on her way back: let the clip end, then start over.
  rehold() {
    const v = this.current && this.videos[this.current];
    const clip = this.current && CLIPS[this.current];
    if (v && clip && clip.holdAt && v.currentTime <= clip.holdAt) {
      this.hold = true;
      return true;
    }
    return false;
  }

  // Ends a looping clip: let it finish if that is close, else fade out.
  stop() {
    const v = this.current && this.videos[this.current];
    if (!v) {
      return;
    }
    v.loop = false;
    if (v.duration - v.currentTime > 1.2) {
      this.finish();
    }
  }

  tick() {
    cancelAnimationFrame(this.raf);
    const step = () => {
      const name = this.current;
      const v = name && this.videos[name];
      if (!v) {
        return;
      }
      const clip = CLIPS[name];
      if (this.hold && clip.holdAt && v.currentTime >= clip.holdAt) {
        v.pause();
      }
      if (v.readyState >= 2 && v.currentTime !== this.lastTime) {
        this.lastTime = v.currentTime;
        const { gl } = this;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (!this.shown) {
          this.shown = true;
          this.show(true);
          this.root.dataset.katAudio = v.muted ? 'muted' : 'sound';
        }
      }
      // Fade back to the still just before the end, so the crossfade
      // finishes on the neutral pose.
      if (!v.loop && v.duration && v.currentTime >= v.duration - FADE_MS / 1000) {
        this.finish();
        return;
      }
      if (v.ended) {
        this.finish();
        return;
      }
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  // Crossfades back to the still, then stops the clip and reports the end,
  // so the next clip never starts while this one is still on screen.
  finish() {
    const name = this.current;
    if (!name) {
      return;
    }
    const onEnd = this.onEnd;
    this.current = null;
    this.onEnd = null;
    this.show(false);
    this.fadeOut(this.videos[name]);
    this.later(() => {
      if (!this.current) {
        cancelAnimationFrame(this.raf);
        const v = this.videos[name];
        if (v) {
          v.pause();
        }
      }
      if (onEnd) {
        onEnd(name);
      }
    }, FADE_MS + 40);
  }

  // Lowers the clip's sound over the crossfade, so it never cuts off.
  fadeOut(v) {
    if (!v || v.muted) {
      return;
    }
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MS);
      v.volume = 1 - k;
      if (k < 1 && !v.paused && this.current === null) {
        requestAnimationFrame(step);
      }
    };
    step();
  }

  halt() {
    cancelAnimationFrame(this.raf);
    Object.values(this.videos).forEach(v => v.pause());
    this.current = null;
    this.onEnd = null;
  }

  destroy() {
    if (this.unsubscribeSound) {
      this.unsubscribeSound();
    }
    this.halt();
    this.timers.forEach(clearTimeout);
    if (this.canvas) {
      this.canvas.removeEventListener('webglcontextlost', this.lost);
    }
  }
}

const lovePulse = keyframes`
  0%, 100% { transform: scale(1); }
  50%      { transform: scale(1.03); }
`;

const Root = styled.span`
  --kat-clip: 0;
  position: relative;
  display: block;
  aspect-ratio: ${FRAME_W} / ${FRAME_H};
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;

  img,
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    -webkit-user-drag: none;
    /* the global style blurs images with an empty alt; these are decorative */
    filter: none;
  }
`;

const Stage = styled.span`
  position: absolute;
  inset: 0;
  transform-origin: 50% 90%;

  &.held {
    animation: ${lovePulse} 1.4s ease-in-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none !important;
  }
`;

const Still = styled.span`
  position: absolute;
  inset: 0;
  opacity: calc(1 - var(--kat-clip));
  transition: opacity ${FADE_MS}ms linear;
`;

// The irises move inside a mask shaped like the eye openings.
const Eyes = styled.span`
  position: absolute;
  inset: 0;
  -webkit-mask-image: url(${eyeMaskImg});
  mask-image: url(${eyeMaskImg});
  -webkit-mask-size: 100% 100%;
  mask-size: 100% 100%;

  img {
    transform: translate(
      calc(var(--kat-look-x, 0) * ${LOOK_X * 100}%),
      calc(var(--kat-look-y, 0) * ${LOOK_Y * 100}%)
    );
    transition: transform 0.12s linear;
  }
`;

const Clip = styled.canvas`
  opacity: var(--kat-clip);
  transition: opacity ${FADE_MS}ms linear;
`;

// Touch screens have no hover: there a tap stands in for it.
const noHover = () =>
  typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(hover: none)').matches;

// On touch screens Kat grins once, the first time the chat opens.
let greetedOnTouch = false;

// One-shot reactions and the clip each one plays.
const ONE_SHOT = { love: 'shy', bored: 'bored', greet: 'grin' };

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const KatAvatar = ({
  context,
  dancing,
  danceSignal,
  loveSignal,
  activity,
  boredAfter,
  className,
  title,
}) => {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const playerRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState(false);
  const [tap, setTap] = useState(0);
  // One-shot clips waiting their turn: 'love' and 'bored'.
  const [pending, setPending] = useState(null);
  const [held, setHeld] = useState(false);
  // Bumped whenever a clip ends, to re-run the scheduler.
  const [ended, setEnded] = useState(0);

  // Start the player (not with reduced motion).
  useEffect(() => {
    if (prefersReducedMotion() || !canvasRef.current || !rootRef.current) {
      return undefined;
    }
    const player = new ClipPlayer(canvasRef.current, rootRef.current);
    if (!player.ok) {
      return undefined;
    }
    playerRef.current = player;
    player.preload(
      context === 'header' ? ['idle', 'dance', 'shy', 'bored', 'grin'] : ['idle', 'bored', 'grin'],
    );
    setReady(true);
    return () => {
      player.destroy();
      playerRef.current = null;
    };
  }, [context]);

  // Eyes follow the pointer: one passive listener, one write per frame.
  useEffect(() => {
    if (prefersReducedMotion()) {
      return undefined;
    }
    const el = rootRef.current;
    if (!el) {
      return undefined;
    }
    let frame = 0;
    let last = null;
    const update = () => {
      frame = 0;
      if (!last) {
        return;
      }
      const r = el.getBoundingClientRect();
      const dx = last.x - (r.left + r.width * EYES_X);
      const dy = last.y - (r.top + r.height * EYES_Y);
      const dist = Math.hypot(dx, dy) || 1;
      // Full deflection from ~240px away; closer points move the eyes less.
      const k = Math.min(1, dist / 240);
      el.style.setProperty('--kat-look-x', ((dx / dist) * k).toFixed(3));
      el.style.setProperty('--kat-look-y', ((dy / dist) * k).toFixed(3));
    };
    const onMove = e => {
      last = { x: e.clientX, y: e.clientY };
      if (!frame) {
        frame = requestAnimationFrame(update);
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) {
        cancelAnimationFrame(frame);
      }
    };
  }, []);

  // Touch screens: the first time the chat opens, she greets with the grin.
  useEffect(() => {
    if (context === 'header' && !greetedOnTouch && noHover()) {
      greetedOnTouch = true;
      setPending('greet');
    }
  }, [context]);

  // One dance per question: each danceSignal bump queues it (even while the
  // previous answer is still streaming, or its dance is still playing). A
  // queued dance that never got its turn, e.g. because the pointer held her
  // pose, is dropped after a while. A freshly mounted avatar (the chat was
  // reopened mid-answer) ignores the signals that already happened.
  const [danceQ, setDanceQ] = useState(false);
  const shownDance = useRef(danceSignal);
  useEffect(() => {
    if (danceSignal && shownDance.current !== danceSignal) {
      shownDance.current = danceSignal;
      setDanceQ(true);
    }
  }, [danceSignal]);
  useEffect(() => {
    if (!danceQ) {
      return undefined;
    }
    const t = setTimeout(() => setDanceQ(false), 15000);
    return () => clearTimeout(t);
  }, [danceQ]);

  // Heart eyes once per loveSignal bump; the scheduler plays it when the
  // dance is over, so it is seen.
  const shownLove = useRef(0);
  useEffect(() => {
    if (loveSignal && shownLove.current !== loveSignal) {
      shownLove.current = loveSignal;
      setPending('love');
    }
  }, [loveSignal]);

  // Interaction cancels an eye-roll that is still waiting its turn.
  useEffect(() => {
    if (hover || tap || activity) {
      setPending(p => (p === 'bored' ? null : p));
    }
  }, [hover, tap, activity]);

  // Bored after a while without activity, again and again. On the launcher
  // that means a while without anyone hovering her.
  useEffect(() => {
    if (!boredAfter || dancing || hover) {
      return undefined;
    }
    const t = setTimeout(() => setPending(p => p || 'bored'), boredAfter);
    return () => clearTimeout(t);
  }, [activity, boredAfter, hover, tap, dancing, pending]);

  // A tap celebrates briefly on touch screens, which have no hover.
  useEffect(() => {
    if (!tap) {
      return undefined;
    }
    const t = setTimeout(() => setTap(0), 1600);
    return () => clearTimeout(t);
  }, [tap]);

  // What she should be doing now, most important first.
  let want = null;
  if (context === 'launcher' && (hover || tap)) {
    want = 'grin';
  } else if (context === 'header' && hover) {
    want = 'hold';
  } else if (danceQ) {
    want = 'dance';
  } else if (pending) {
    want = pending;
  }

  // The scheduler: turns `want` into clips.
  const playing = useRef(null);
  const grinShown = useRef(false);
  if (want !== 'grin') {
    grinShown.current = false;
  }
  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) {
      return undefined;
    }
    const done = name => {
      if (playing.current === name) {
        playing.current = null;
      }
      if (name === 'grin') {
        grinShown.current = true;
      }
      setHeld(false);
      setEnded(n => n + 1);
    };
    const start = (key, name, opts = {}) => {
      playing.current = key;
      if (key === 'dance') {
        setDanceQ(false);
      }
      if (!player.play(name, { ...opts, onEnd: () => done(key) })) {
        playing.current = null;
      }
    };

    const busy = playing.current;
    const LOOPS = {
      grin: ['grin', {}],
      dance: ['dance', {}],
      hold: ['shy', { hold: true }],
    };

    if (want === 'grin' && grinShown.current && busy !== 'grin') {
      // Once per hover: after the grin she rests until the pointer leaves.
    } else if (LOOPS[want]) {
      if (busy === want) {
        if (want === 'hold') {
          setHeld(player.rehold());
        }
      } else if (busy) {
        // Something else is on: fade it out first; its end re-runs this.
        player.finish();
      } else {
        start(want, ...LOOPS[want]);
        setHeld(want === 'hold');
      }
    } else if (busy === 'grin' || busy === 'dance') {
      // one-shots: let her finish
    } else if (busy === 'hold') {
      setHeld(false);
      player.release();
    } else if (!busy && ONE_SHOT[want]) {
      setPending(null);
      start(want, ONE_SHOT[want]);
    } else if (!busy) {
      // Nothing going on: an idle clip every now and then.
      const t = setTimeout(() => {
        if (!document.hidden && !playing.current) {
          start('idle', 'idle');
        }
      }, 6000 + Math.random() * 6000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [want, ready, ended]);

  return (
    <Root
      ref={rootRef}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      onPointerEnter={e => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onPointerUp={e => {
        // A tap counts as the visitor's interaction (and lets sound play)
        // only once the finger lifts, so react then.
        if (e.pointerType === 'mouse') {
          return;
        }
        setTap(n => n + 1);
        // In the chat, a tap shows the paw and heart eyes (hover on desktop).
        if (context === 'header') {
          setPending('love');
        }
      }}
    >
      <Stage className={held ? 'held' : undefined}>
        <Still>
          <img src={stillImg} alt="" width={FRAME_W} height={FRAME_H} decoding="async" />
          <Eyes>
            <img src={irisImg} alt="" width={FRAME_W} height={FRAME_H} decoding="async" />
          </Eyes>
        </Still>
        <Clip ref={canvasRef} width={FRAME_W} height={FRAME_H} />
      </Stage>
    </Root>
  );
};

KatAvatar.propTypes = {
  context: PropTypes.oneOf(['launcher', 'header']),
  dancing: PropTypes.bool,
  danceSignal: PropTypes.number,
  loveSignal: PropTypes.number,
  activity: PropTypes.number,
  boredAfter: PropTypes.number,
  className: PropTypes.string,
  title: PropTypes.string,
};

KatAvatar.defaultProps = {
  context: 'launcher',
  dancing: false,
  danceSignal: 0,
  loveSignal: 0,
  activity: 0,
  boredAfter: 20000,
  className: undefined,
  title: undefined,
};

export default KatAvatar;
