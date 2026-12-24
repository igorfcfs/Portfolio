/*
 * A cube of frosted glass lit from inside, over a round pedestal (Contact
 * section).
 *
 * Port of "Glass Cube" by vilqor,
 * https://21st.dev/@vilqor/components/glass-cube
 * The shaders, the renderer and the cube's turns are theirs. Changed here: it
 * stands on the page instead of in a room, the camera always keeps the whole pedestal in
 * the picture, touch scrolls the page, and the shaders build without blocking
 * and about twenty times faster on Windows.
 */
import { VIEW, FLOOR, VERTEX } from './glass-cube-shaders';
import palettes from './glass-cube-palettes';

const LOOK = { glow: 1.9, clarity: 0.52, shadow: 1, shadowTint: 0.8 };

// What the glass sees and mirrors, close to the page's colors in each theme.
const ROOMS = {
  light: {
    dark: 0,
    back: [
      [0.9, 0.925, 0.955],
      [0.965, 0.976, 0.99],
    ],
    floor: [0.93, 0.945, 0.97],
    studio: [
      [0.72, 0.735, 0.76],
      [0.96, 0.965, 0.975],
    ],
    band: [0.5, 0.52, 0.58],
    stage: [
      [0.68, 0.7, 0.735],
      [0.88, 0.895, 0.92],
      [0.55, 0.57, 0.61],
      [0.74, 0.75, 0.78],
    ],
    spill: 0.3,
    halo: [0, 0, 0],
  },
  dark: {
    dark: 0.5,
    back: [
      [0.04, 0.098, 0.184],
      [0.06, 0.13, 0.235],
    ],
    floor: [0.045, 0.105, 0.195],
    studio: [
      [0.07, 0.1, 0.15],
      [0.4, 0.46, 0.56],
    ],
    band: [0.05, 0.08, 0.13],
    stage: [
      [0.1, 0.16, 0.26],
      [0.25, 0.34, 0.47],
      [0.06, 0.11, 0.19],
      [0.62, 0.7, 0.8],
    ],
    spill: 0.26,
    halo: [0.03, 0.08, 0.15],
  },
};

const SUN = (() => {
  const raw = [-0.22, 1, -0.2];
  const length = Math.hypot(...raw);
  return raw.map(v => v / length);
})();
const LIGHT_SIZE = 192; // the light is soft: more texels only cost time
const LIGHT_EXTENT = 2.6;
const STAGE_TOP = -1.06;
function hexToRgb(value) {
  const hex = value.replace('#', '');
  const full = hex.length === 3 ? hex.replace(/./g, c => c + c) : hex;
  const n = Number.parseInt(full.slice(0, 6), 16);
  if (!Number.isFinite(n)) {
    return [1, 1, 1];
  }
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
async function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl) {
    throw new Error('no WebGL 2');
  }
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }
  function program(fragment) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(p);
    const cache = new Map();
    const at = name => {
      if (!cache.has(name)) {
        cache.set(name, gl.getUniformLocation(p, name));
      }
      return cache.get(name);
    };
    return {
      p,
      at,
    };
  }
  function texture(filter) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  // The shaders are long and some drivers take seconds to build them, so they
  // build in parallel and are only asked for once ready: the page never waits.
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const view = program(VIEW);
  const floor = program(FLOOR);
  for (const { p } of [view, floor]) {
    while (
      parallel &&
      !gl.isContextLost() &&
      !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)
    ) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const reason = gl.getProgramInfoLog(p) || 'the shaders did not build';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      throw new Error(reason);
    }
  }

  // the sun's light on the pedestal: half floats where the GPU can draw into them, otherwise bytes holding half of it
  gl.activeTexture(gl.TEXTURE0);
  const light = texture(gl.LINEAR);
  let lightScale = 1;
  if (gl.getExtension('EXT_color_buffer_float')) {
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA16F,
      LIGHT_SIZE,
      LIGHT_SIZE,
      0,
      gl.RGBA,
      gl.HALF_FLOAT,
      null,
    );
  } else {
    lightScale = 2;
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      LIGHT_SIZE,
      LIGHT_SIZE,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
  }
  const lightTarget = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, lightTarget);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, light, 0);

  // the first pass's picture, which the second pass reads to smooth the edges
  gl.activeTexture(gl.TEXTURE1);
  const drawn = texture(gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const drawnTarget = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, drawnTarget);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, drawn, 0);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(view.p);
  gl.uniform1i(view.at('uFloorLight'), 0);
  gl.uniform1i(view.at('uDrawn'), 1);
  gl.uniform1i(view.at('uRays'), 4);
  gl.uniform1f(view.at('uLightExtent'), LIGHT_EXTENT);
  gl.uniform1f(view.at('uLightScale'), lightScale);
  gl.uniform3fv(view.at('uLight'), SUN);
  gl.useProgram(floor.p);
  gl.uniform1f(floor.at('uExtent'), LIGHT_EXTENT);
  gl.uniform1f(floor.at('uStageTop'), STAGE_TOP);
  gl.uniform1f(floor.at('uScale'), lightScale);
  gl.uniform3fv(floor.at('uLight'), SUN);
  gl.bindVertexArray(gl.createVertexArray());
  let sharpness = 1;
  let viewHeight = 8.1;
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    // The glass is full of thin bright edges, which crawl when it turns, so it
    // is drawn larger than shown wherever the GPU can. At its lowest there is
    // still one pixel per screen pixel, or two on the densest phones.
    const dense = window.devicePixelRatio || 1;
    const least = Math.min(dense, 2);
    const most = Math.max(dense, Math.min(dense * 2, 3));
    const scale = least + (most - least) * sharpness;
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, drawn);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0);
    }
    const aspect = width / height;
    viewHeight = Math.max(8.1, 8.4 / aspect);
    gl.useProgram(view.p);
    gl.uniform1f(view.at('uAspect'), aspect);
  }
  function setSharpness(value) {
    sharpness = value;
    resize();
  }
  // Milliseconds the GPU needs for one frame: reading a pixel waits for it.
  function time(frame) {
    const pixel = new Uint8Array(4);
    const begin = performance.now();
    draw(frame);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return performance.now() - begin;
  }
  function setRoom(room) {
    gl.useProgram(view.p);
    gl.uniform1f(view.at('uDark'), room.dark);
    gl.uniform3fv(view.at('uBackLow'), room.back[0]);
    gl.uniform3fv(view.at('uBackHigh'), room.back[1]);
    gl.uniform3fv(view.at('uStudioLow'), room.studio[0]);
    gl.uniform3fv(view.at('uStudioHigh'), room.studio[1]);
    gl.uniform3fv(view.at('uBand'), room.band);
    gl.uniform3fv(view.at('uFloorColor'), room.floor);
    gl.uniform1f(view.at('uSpill'), room.spill);
    gl.uniform3fv(view.at('uHalo'), room.halo);
    gl.uniform3fv(view.at('uStageLow'), room.stage[0]);
    gl.uniform3fv(view.at('uStageHigh'), room.stage[1]);
    gl.uniform3fv(view.at('uStageLine'), room.stage[2]);
    gl.uniform3fv(view.at('uStageShade'), room.stage[3]);
  }
  const glowData = new Float32Array(24);
  function setLook(look) {
    const ramp = look.light.map(hexToRgb);
    const glass = hexToRgb(look.glass);
    for (let i = 0; i < 8; i++) {
      const level = (i >> 2) + ((i >> 1) & 1) + (i & 1);
      glowData.set(
        ramp[level].map(c => c * look.glow),
        3 * i,
      );
    }
    for (const target of [view, floor]) {
      gl.useProgram(target.p);
      gl.uniform3fv(target.at('uGlowColors'), glowData);
      gl.uniform1f(target.at('uGlowSize'), 0.25);
      gl.uniform3fv(target.at('uGlass'), glass);
    }
    gl.useProgram(view.p);
    gl.uniform1f(view.at('uShadow'), look.shadow);
    gl.uniform1f(view.at('uMilk'), 0.5 * 10 ** (1 - Math.min(1, Math.max(0, look.clarity))));
    gl.useProgram(floor.p);
    gl.uniform1f(floor.at('uShadowTint'), look.shadowTint);
  }
  const turn = new Float32Array(9);
  function setCube(target, frame) {
    gl.uniform3fv(target.at('uCube'), frame.centre);
    gl.uniformMatrix3fv(target.at('uOrient'), false, frame.orient);
    const [axis, side, angle] = frame.move;
    gl.uniform3f(target.at('uAxis'), +(axis === 0), +(axis === 1), +(axis === 2));
    gl.uniform1f(target.at('uSide'), axis < 0 ? 0 : side);
    gl.uniformMatrix3fv(target.at('uTurn'), false, turnBack(axis, angle, turn));
  }
  function draw(frame) {
    if (gl.isContextLost()) {
      return;
    }
    // the sun's light on the pedestal
    gl.bindFramebuffer(gl.FRAMEBUFFER, lightTarget);
    gl.viewport(0, 0, LIGHT_SIZE, LIGHT_SIZE);
    gl.useProgram(floor.p);
    setCube(floor, frame);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the picture, into a texture (not bound for reading while drawn into), then onto the screen with smooth edges
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(view.p);
    setCube(view, frame);
    gl.uniform1f(view.at('uYaw'), frame.yaw);
    gl.uniform1f(view.at('uPitch'), frame.pitch);
    gl.uniform1f(view.at('uCameraDistance'), frame.distance);
    gl.uniform1f(view.at('uViewHeight'), (viewHeight * frame.distance) / 17.15);
    gl.uniform3f(view.at('uLookAt'), 0, frame.look, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, light);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, drawnTarget);
    gl.uniform1i(view.at('uPass'), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, drawn);
    gl.uniform1i(view.at('uPass'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }
  function dispose() {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return {
    draw,
    resize,
    setSharpness,
    time,
    setRoom,
    setLook,
    dispose,
  };
}

// standing on a corner: the cube's diagonal (1, 1, 1) turned to the vertical, then a slow turn around it
const ALIGN = (() => {
  const k = [-Math.SQRT1_2, 0, Math.SQRT1_2];
  const cos = 1 / Math.sqrt(3);
  const sin = Math.sqrt(2 / 3);
  const cross = [
    [0, -k[2], k[1]],
    [k[2], 0, -k[0]],
    [-k[1], k[0], 0],
  ];
  const m = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      m.push((r === c ? cos : 0) + sin * cross[r][c] + (1 - cos) * k[r] * k[c]);
    }
  }
  return m;
})();
function orientation(spin, out) {
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  const turn = [c, 0, s, 0, 1, 0, -s, 0, c];
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 3; col++) {
      let v = 0;
      for (let k = 0; k < 3; k++) {
        v += turn[r * 3 + k] * ALIGN[k * 3 + col];
      }
      out[col * 3 + r] = v;
    }
  }
  return out;
}
// The turn of a half undone, as a matrix by columns: from the cube to the half.
function turnBack(axis, angle, out) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  out.set([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  if (axis >= 0) {
    const a = (axis + 1) % 3;
    const b = (axis + 2) % 3;
    out[a * 3 + a] = c;
    out[b * 3 + b] = c;
    out[a * 3 + b] = -s;
    out[b * 3 + a] = s;
  }
  return out;
}
function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// two to four quarter turns in a row, a short breath; never the same half twice in a row
function turns() {
  const rand = seeded(11);
  const TURN = 0.55;
  const GAP = 0.14;
  const plan = [];
  let last = null;
  let current = {
    pause: 2.4,
  };
  let clock = 0;
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  return delta => {
    clock += delta;
    if (!current) {
      if (!plan.length) {
        const count = 2 + Math.floor(rand() * 3);
        for (let i = 0; i < count; i++) {
          let move;
          do {
            move = {
              axis: Math.floor(rand() * 3),
              side: rand() < 0.5 ? -1 : 1,
              dir: rand() < 0.5 ? -1 : 1,
            };
          } while (last && last.axis === move.axis && last.side === move.side);
          plan.push(move);
          last = move;
        }
        plan.push({
          pause: 0.8 + rand() * 0.7,
        });
      }
      current = plan.shift();
      clock = 0;
    }
    if ('pause' in current) {
      if (clock >= current.pause) {
        current = null;
      }
      return [-1, 0, 0];
    }
    if (clock < TURN) {
      return [current.axis, current.side, current.dir * (Math.PI / 2) * ease(clock / TURN)];
    }
    if (clock >= TURN + GAP) {
      current = null;
    }
    return [-1, 0, 0];
  };
}

// The camera flies between these two, and by hand goes a little further.
const NEAR = 12;
const FAR = 14.5;
// static/cube holds this first frame as pictures: draw them again if it changes.
const FRONT = { yaw: 0, pitch: -0.3, distance: 12.8 };
const FRAME_BUDGET = 9; // milliseconds of GPU time that keep 60 frames a second
const AUTO_AFTER = 3; // seconds without a touch before it flies again
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const clampPitch = value => clamp(value, -0.6, 0.025);
const clampDistance = value => clamp(value, 11.5, 20);

const createGlassCube = async (canvas, { reducedMotion, palette, theme }) => {
  const renderer = await createRenderer(canvas);
  const pose = { ...FRONT };
  const target = { ...FRONT };
  const orient = new Float32Array(9);
  const nextTurn = turns();
  let move = [-1, 0, 0];
  let elapsed = 0;
  let idle = AUTO_AFTER - 1;
  let flight = 0;
  let flightClock = 0;
  let dragging = false;
  let paused = false;
  let reduced = reducedMotion;
  let wanted = false;
  let frame = 0;
  let previous = null;

  const pictured = () => ({
    yaw: pose.yaw,
    pitch: pose.pitch,
    distance: pose.distance,
    look: 0,
    centre: [0, 1.39 + 0.05 * Math.sin(elapsed * 0.6), 0],
    orient: orientation(-0.72 + 0.09 * elapsed, orient),
    move,
  });
  const render = () => renderer.draw(pictured());

  // The resolution is chosen before the cube is shown, by timing it.
  let sharpness = 1;
  let measured = false;
  const measure = () => {
    measured = true;
    renderer.time(pictured()); // the first one also builds the pipeline
    for (const level of [1, 0.5, 0]) {
      sharpness = level;
      renderer.setSharpness(level);
      if (level === 0) {
        break;
      }
      const spent = Math.min(renderer.time(pictured()), renderer.time(pictured()));
      if (spent <= FRAME_BUDGET) {
        break;
      }
    }
  };

  // If it still comes slow (a device that heats up), the resolution drops once.
  // When that does not help, something else is slow: it goes back up for good.
  // It never goes up and down, which would show as flicker.
  let trial = null;
  let slowFor = 0;
  let decided = false;
  const recent = [];
  const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const keepPace = seconds => {
    if (!sharpness || decided || seconds > 1) {
      return;
    }
    if (trial) {
      trial.after.push(seconds);
      if (trial.after.length >= 40) {
        decided = true;
        if (median(trial.after) > trial.before * 0.85) {
          renderer.setSharpness(sharpness);
        }
        trial = null;
      }
      return;
    }
    recent.push(seconds);
    if (recent.length > 30) {
      recent.shift();
    }
    slowFor = seconds > 1 / 45 ? slowFor + seconds : Math.max(0, slowFor - seconds);
    if (slowFor > 2 && recent.length >= 15) {
      trial = { before: median(recent), after: [] };
      renderer.setSharpness(0);
    }
  };

  const loop = now => {
    frame = 0;
    const raw = previous === null ? null : (now - previous) / 1000;
    const delta = raw === null ? 1 / 60 : Math.min(0.1, raw);
    previous = now;
    if (raw !== null) {
      keepPace(raw);
    }
    const quiet = paused || reduced;
    if (!dragging) {
      idle += delta;
    }
    flight = !quiet && idle >= AUTO_AFTER ? Math.min(1, flight + delta / 1.5) : 0;
    if (flight > 0) {
      flightClock += delta;
      const w = flight * flight * (3 - 2 * flight);
      const k = 1 - Math.exp(-delta * 1.8 * w);
      const middle = (NEAR + FAR) / 2;
      const swing = ((FAR - NEAR) / 2) * Math.sin(flightClock * 0.48 - Math.PI / 2);
      target.yaw += 0.35 * w * delta;
      target.pitch += (-0.27 + 0.14 * Math.sin(flightClock * 0.62 - 0.216) - target.pitch) * k;
      target.distance += (middle + swing - target.distance) * k;
    }
    const ease = reduced || dragging ? 1 : 1 - Math.exp(-delta * 22);
    pose.yaw += (target.yaw - pose.yaw) * ease;
    pose.pitch += (target.pitch - pose.pitch) * ease;
    pose.distance += (target.distance - pose.distance) * (reduced ? 1 : 1 - Math.exp(-delta * 14));
    if (!quiet) {
      elapsed += delta;
      move = nextTurn(delta);
    }
    render();
    const settling =
      Math.abs(target.yaw - pose.yaw) + Math.abs(target.pitch - pose.pitch) > 0.0005 ||
      Math.abs(target.distance - pose.distance) > 0.002;
    if (wanted && (!quiet || settling)) {
      frame = requestAnimationFrame(loop);
    } else {
      previous = null;
    }
  };
  const wake = () => {
    if (wanted && !frame) {
      frame = requestAnimationFrame(loop);
    }
  };
  const touched = () => {
    idle = 0;
    flight = 0;
    wake();
  };

  const setPalette = id => {
    renderer.setLook({ ...LOOK, ...palettes[id] });
    wake();
  };
  const setTheme = name => {
    renderer.setRoom(ROOMS[name]);
    wake();
  };
  setPalette(palette);
  setTheme(theme);

  return {
    setPalette,
    setTheme,
    start() {
      wanted = true;
      previous = null;
      wake();
    },
    stop() {
      wanted = false;
      cancelAnimationFrame(frame);
      frame = 0;
      previous = null;
    },
    resize() {
      renderer.resize();
      if (!measured) {
        measure();
      }
      render();
    },
    pause(value) {
      paused = value;
      wake();
    },
    setReducedMotion(value) {
      reduced = value;
      wake();
    },
    drag(value) {
      dragging = value;
      touched();
    },
    turn(yaw, pitch) {
      target.yaw += yaw;
      target.pitch = clampPitch(target.pitch + pitch);
      touched();
    },
    zoom(factor) {
      target.distance = clampDistance(target.distance * factor);
      touched();
    },
    home() {
      pose.yaw = Math.atan2(Math.sin(pose.yaw), Math.cos(pose.yaw));
      Object.assign(target, FRONT);
      touched();
    },
    dispose() {
      wanted = false;
      cancelAnimationFrame(frame);
      renderer.dispose();
    },
  };
};

export default createGlassCube;
