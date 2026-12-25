/*
 * A photo cut into glass-like shards (Voronoi) over a second picture.
 *
 * Port of the "shatter" effect of "Unmask Portal" by clevision,
 * https://21st.dev/@clevision/components/unmask-portal
 * The cut, the shard motion and the lighting are theirs, rewritten here for
 * WebGL 2 without React. New here: the shards fly out of the photo's frame,
 * and a wave of cracks crosses it once, to show that it can be broken.
 *
 * Space: the photo goes from 0 to 1 across and from 0 to its height upwards.
 * The canvas is larger than the photo, by `pad` on every side.
 */

const FOCUS_X = 0.5;
const FOCUS_Y = 0.62; // the face
const REACH = 0.36; // radius around the pointer where shards lift
const THICKNESS = 0.014;
const GROW = 1.006; // overlap that hides the seams between flat shards
const CAMERA = 3.2;
const STRIDE = 10; // position 3, normal 3, uv 2, edge 1, side 1
const MAX_SPARKS = 500;
const WAVE = 1.9; // seconds

const clamp01 = value => Math.min(1, Math.max(0, value));

const ROUNDED = /* glsl */ `
uniform float uHeight;
uniform float uCorner;

// 1 inside the photo's rounded frame, 0 outside
float framed(vec2 uv) {
  vec2 size = vec2(0.5, 0.5 * uHeight);
  vec2 q = abs(vec2(uv.x, uv.y * uHeight) - size) - size + uCorner;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uCorner;
  return clamp(0.5 - d / max(fwidth(d), 1e-5), 0.0, 1.0);
}`;

const BACK_VERTEX = /* glsl */ `#version 300 es
in vec2 aPosition;
uniform vec2 uScale;
out vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition * uScale, 0.999, 1.0);
}`;

const BACK_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;
uniform sampler2D uUnder;
uniform vec2 uCursor;
uniform vec2 uLean;
uniform vec3 uGlow;
uniform float uHover;
uniform float uBurst;
${ROUNDED}

void main() {
  // It sits deeper than the shards, so it moves less
  vec3 c = texture(uUnder, (vUv - 0.5) * 0.985 + 0.5 + uLean * 0.007).rgb;
  float d = length(vec2(vUv.x, vUv.y * uHeight) - uCursor);
  c += uGlow * 0.1 * exp(-d * d / 0.075) * uHover;
  c += uGlow * 0.3 * uBurst;
  float a = framed(vUv);
  outColor = vec4(c * a, a);
}`;

const SHARD_VERTEX = /* glsl */ `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;
in float aEdge;
in float aSide;
uniform mat4 uProjection;
uniform mat4 uModel;
uniform vec3 uEye;
out vec2 vUv;
out vec3 vNormal;
out vec3 vWorld;
out float vEdge;
out float vSide;

void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorld = world.xyz;
  vNormal = mat3(uModel) * aNormal;
  vUv = aUv;
  vEdge = aEdge;
  vSide = aSide;
  gl_Position = uProjection * vec4(world.xyz - uEye, 1.0);
}`;

const SHARD_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
in vec3 vNormal;
in vec3 vWorld;
in float vEdge;
in float vSide;
out vec4 outColor;
uniform sampler2D uTop;
uniform vec2 uLean;
uniform vec3 uEye;
uniform vec3 uGlow;
uniform float uCrack;
uniform float uLift;
uniform float uAlpha;
uniform float uFlash;
uniform float uTone;
${ROUNDED}

void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 light = normalize(vec3(-0.45, 0.7, 0.8));
  vec3 col;

  if (vSide > 0.5) {
    // the broken edge: dark glass lit from beneath
    col = vec3(0.03, 0.045, 0.07) + uGlow * 0.9 * (uCrack * 0.55 + uLift * 0.9) + vec3(0.12) * pow(max(dot(n, light), 0.0), 6.0);
  } else {
    // zero while flat, so a shard at rest looks exactly like the photo
    float tip = 1.0 - n.z;
    float diffuse = mix(1.0, 0.55 + 0.6 * max(dot(n, light), 0.0) + 0.15 * max(dot(n, normalize(vec3(0.8, 0.2, 0.5))), 0.0), clamp(tip * 6.0, 0.0, 1.0));
    float shine = pow(max(dot(reflect(-normalize(uEye - vWorld), n), light), 0.0), 38.0) * clamp(tip * 8.0, 0.0, 1.0);
    vec3 photo = texture(uTop, vUv + uLean * 0.012).rgb;
    // the same filter that the page puts on the photo at rest
    vec3 filtered = mix(photo, vec3(dot(photo, vec3(0.2126, 0.7152, 0.0722))), 0.2);
    photo = mix(photo, (filtered - 0.5) * 1.02 + 0.5, uTone);
    col = photo * diffuse + vec3(0.86, 0.95, 1.0) * shine * 0.55;
    // the crack: a thin line of light along the edge
    col += uGlow * (1.0 - smoothstep(0.0, 0.075, vEdge)) * (uCrack * 1.15 + uFlash * 2.0 + uLift * 0.72);
  }

  float a = uAlpha * framed(vUv);
  outColor = vec4(col * a, a);
}`;

const createProgram = (gl, vertexSource, fragmentSource, attributes) => {
  const program = gl.createProgram();
  [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ].forEach(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  });
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'shader failed');
  }
  const uniforms = {};
  const total = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < total; i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
};

// Keeps the side of the bisector nearer the site.
const clipPolygon = (polygon, mx, my, nx, ny) => {
  const out = [];
  const side = p => (p[0] - mx) * nx + (p[1] - my) * ny;
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    const da = side(a);
    const db = side(b);
    if (da <= 0) {
      out.push(a);
    }
    if (da <= 0 !== db <= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
};

// A Voronoi cut of the photo, finer over the face. Always the same.
const buildShards = height => {
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const columns = 9;
  const rows = Math.round(columns * height);
  const sites = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      sites.push([
        (i + 0.15 + rand() * 0.7) / columns,
        ((j + 0.15 + rand() * 0.7) / rows) * height,
      ]);
    }
  }
  for (let k = 0; k < 46; k++) {
    const angle = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 0.28;
    sites.push([FOCUS_X + Math.cos(angle) * r * 0.9, FOCUS_Y * height + Math.sin(angle) * r]);
  }

  const vertices = [];
  const indices = [];
  const shards = [];
  sites.forEach((site, i) => {
    let polygon = [
      [0, 0],
      [1, 0],
      [1, height],
      [0, height],
    ];
    sites.forEach((other, j) => {
      if (j !== i && polygon.length) {
        const dx = other[0] - site[0];
        const dy = other[1] - site[1];
        polygon = clipPolygon(polygon, site[0] + dx / 2, site[1] + dy / 2, dx, dy);
      }
    });
    const rnd = rand();
    const twist = rand();
    if (polygon.length < 3) {
      return;
    }
    const cx = polygon.reduce((sum, p) => sum + p[0], 0) / polygon.length;
    const cy = polygon.reduce((sum, p) => sum + p[1], 0) / polygon.length;
    const start = indices.length;
    const add = (x, y, z, n, edge, side) => {
      vertices.push(x, y, z, ...n, cx + x, (cy + y) / height, edge, side);
      return vertices.length / STRIDE - 1;
    };
    const points = polygon.map(p => [(p[0] - cx) * GROW, (p[1] - cy) * GROW]);
    const centre = add(0, 0, 0, [0, 0, 1], 1, 0);
    const ring = points.map(p => add(p[0], p[1], 0, [0, 0, 1], 0, 0));
    ring.forEach((a, k) => indices.push(centre, a, ring[(k + 1) % ring.length]));
    points.forEach((p, k) => {
      const q = points[(k + 1) % points.length];
      const length = Math.hypot(q[1] - p[1], p[0] - q[0]) || 1;
      const n = [(q[1] - p[1]) / length, (p[0] - q[0]) / length, 0];
      const a = add(p[0], p[1], 0, n, 0, 1);
      const b = add(q[0], q[1], 0, n, 0, 1);
      const c = add(q[0], q[1], -THICKNESS, n, 0, 1);
      const d = add(p[0], p[1], -THICKNESS, n, 0, 1);
      indices.push(a, b, c, a, c, d);
    });
    shards.push({
      cx,
      cy,
      rnd,
      twist,
      start,
      count: indices.length - start,
      face: ring.length * 3, // the front alone comes first
      x: 0, // where it is, from its place
      y: 0,
      z: 0,
      vz: 0,
      angle: 0,
      spin: 0,
      axis: [1, 0, 0],
      crack: 0,
      lift: 0,
      flash: 0,
      alpha: 1,
      flying: null, // velocity, after a shatter
      back: null, // the way home
    });
  });
  return { shards, vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
};

const unitVector = (x, y, z) => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

const createPhotoShards = (canvas, { photo, under, glow, reducedMotion, onLive }) => {
  const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true });
  if (!gl) {
    throw new Error('WebGL 2 is missing');
  }
  const back = createProgram(gl, BACK_VERTEX, BACK_FRAGMENT, ['aPosition']);
  const glass = createProgram(gl, SHARD_VERTEX, SHARD_FRAGMENT, [
    'aPosition',
    'aNormal',
    'aUv',
    'aEdge',
    'aSide',
  ]);
  const height = photo.naturalHeight / photo.naturalWidth;
  const { shards, vertices, indices } = buildShards(height);
  const order = shards.slice();

  const backVao = gl.createVertexArray();
  gl.bindVertexArray(backVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const glassVao = gl.createVertexArray();
  gl.bindVertexArray(glassVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  [3, 3, 2, 1, 1].reduce((offset, size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, STRIDE * 4, offset * 4);
    return offset + size;
  }, 0);
  gl.bindVertexArray(null);

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const textures = [photo, under].map((_, unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  });
  // Both pictures are resampled to the photo's size on screen, one texel to a
  // pixel, so the shards are as sharp as the photo itself.
  const upload = width => {
    const copy = document.createElement('canvas');
    copy.width = width;
    copy.height = Math.round(width * height);
    const ctx = copy.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    [photo, under].forEach((image, unit) => {
      ctx.drawImage(image, 0, 0, copy.width, copy.height);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, copy);
    });
  };

  // Drawn as lines on a second, 2D canvas.
  const sparks = [];
  const projection = new Float32Array(16);
  const model = new Float32Array(16);
  const eye = [0.5, height / 2, CAMERA];
  const pointer = { x: FOCUS_X, y: FOCUS_Y * height, toX: FOCUS_X, toY: FOCUS_Y * height };
  let over = false;
  let hover = 0;
  let speed = 0;
  let leanX = 0;
  let leanY = 0;
  let burst = 0;
  let tone = 1;
  let live = false;
  let corner = 0;
  let open = false;
  let wave = -1;
  let reduced = reducedMotion;
  let visible = false;
  let frame = 0;
  let last = 0;
  let pad = [0, 0];
  let sparkContext = null;
  let pixels = 1; // screen pixels in the photo's width

  const addSparks = (x, y, amount, power) => {
    for (let i = 0; i < amount && !reduced && sparks.length < MAX_SPARKS; i++) {
      const angle = Math.random() * Math.PI * 2;
      const push = (0.12 + Math.random() * 0.75) * power;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * push,
        vy: Math.sin(angle) * push + 0.12 * power,
        life: 0,
        max: 0.35 + Math.random() * 0.7,
        size: 0.6 + Math.random() * 1.4,
      });
    }
  };

  const shatter = () => {
    burst = reduced ? 0 : 1;
    shards.forEach(s => {
      const dx = s.cx - pointer.x;
      const dy = s.cy - pointer.y;
      const d = Math.hypot(dx, dy) || 1;
      const push = 0.7 + s.rnd * 1.1 + 0.45 / (0.25 + d);
      s.back = null;
      // with reduced motion they fade where they are
      s.flying = reduced
        ? [0, 0, 0]
        : [
          (dx / d) * push * 0.34,
          (dy / d) * push * 0.34 + 0.3,
          0.35 + s.rnd * 0.8 + 0.18 / (0.2 + d),
        ];
      s.axis = unitVector(dy + s.twist - 0.5, -dx + s.rnd - 0.5, (s.twist - 0.5) * 1.4);
      s.spin = reduced ? 0 : (3 + s.rnd * 6) * (s.twist < 0.5 ? -1 : 1);
    });
    addSparks(pointer.x, pointer.y, 90, 1);
  };

  // They fly home, the face first.
  const rebuild = () => {
    shards.forEach(s => {
      const d = Math.hypot(s.cx - FOCUS_X, s.cy - FOCUS_Y * height);
      s.back = {
        t: reduced ? 0 : -(d * 0.55 + s.rnd * 0.18),
        from: [s.x, s.y, s.z, s.angle],
        alpha: s.alpha,
      };
      s.flying = null;
      s.vz = 0;
      s.spin = 0;
    });
  };

  // Steps everything. Returns whether something still moves.
  const simulate = dt => {
    let moving = false;
    if (wave >= 0) {
      // the cracks that cross the photo once
      wave += dt / WAVE;
      pointer.toX = -0.15 + 1.3 * wave;
      pointer.toY = height * (0.92 - 0.72 * wave);
      if (wave >= 1) {
        wave = -1;
        over = false;
      }
      moving = true;
    }
    const fromX = pointer.x;
    const fromY = pointer.y;
    const follow = Math.min(1, dt * 10);
    pointer.x += (pointer.toX - pointer.x) * follow;
    pointer.y += (pointer.toY - pointer.y) * follow;
    const now = Math.min(1.5, Math.hypot(pointer.x - fromX, pointer.y - fromY) / dt);
    speed += (now - speed) * Math.min(1, dt * 8);
    const hoverTo = over && !open && !reduced ? 1 : 0;
    hover += (hoverTo - hover) * Math.min(1, dt * 5);
    const leanToX = hoverTo ? pointer.x - 0.5 : 0;
    const leanToY = hoverTo ? 0.5 - pointer.y / height : 0;
    leanX += (leanToX - leanX) * Math.min(1, dt * 5);
    leanY += (leanToY - leanY) * Math.min(1, dt * 5);
    burst = burst < 0.002 ? 0 : burst * Math.exp(-dt * 1.4);
    const toneTo = open || (over && wave < 0) ? 0 : 1;
    tone += (toneTo - tone) * Math.min(1, dt * 10);
    moving =
      moving ||
      burst > 0 ||
      Math.abs(toneTo - tone) > 0.004 ||
      Math.abs(pointer.toX - pointer.x) + Math.abs(pointer.toY - pointer.y) > 0.0004 ||
      Math.abs(hoverTo - hover) > 0.001 ||
      Math.abs(leanToX - leanX) + Math.abs(leanToY - leanY) > 0.001;

    shards.forEach(s => {
      if (s.flying) {
        if (s.alpha <= 0) {
          return;
        }
        s.flying[1] -= reduced ? 0 : 1.35 * dt;
        s.flying = s.flying.map(v => v * (1 - dt * 0.55));
        s.x += s.flying[0] * dt;
        s.y += s.flying[1] * dt;
        s.z += s.flying[2] * dt;
        s.angle += s.spin * dt;
        const gone = Math.abs(s.cx + s.x - 0.5) > 0.5 + pad[0] * 0.6 || s.cy + s.y < -pad[1] * 0.6;
        const near = s.z > 1.3 || gone;
        const pace = near ? 2.6 : 0.6;
        s.alpha = Math.max(0, s.alpha - dt * (reduced ? 3 : pace));
        s.flash *= Math.exp(-dt * 6);
        s.crack = Math.max(0, s.crack - dt * 2);
        s.lift = reduced ? 0 : Math.min(1, s.lift + dt * 4);
        moving = true;
        return;
      }
      if (s.back) {
        s.back.t += dt / (reduced ? 0.35 : 0.75);
        const t = clamp01(s.back.t);
        const left = -(2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2); // overshoots a little
        s.x = s.back.from[0] * left;
        s.y = s.back.from[1] * left;
        s.z = s.back.from[2] * left;
        s.angle = s.back.from[3] * left;
        s.alpha = Math.min(1, s.back.alpha + t * 1.6);
        s.lift = reduced ? 0 : 1 - t;
        if (s.back.t >= 1) {
          s.back = null;
          s.flash = reduced ? 0 : 1;
          s.x = 0;
          s.y = 0;
          s.z = 0;
          s.angle = 0;
          s.lift = 0;
          s.alpha = 1;
          if (s.rnd < 0.35) {
            addSparks(s.cx, s.cy, 4, 0.5);
          }
        }
        moving = true;
        return;
      }

      // Near the pointer a shard cracks, lifts and tips away from it.
      const dx = s.cx - pointer.x;
      const dy = s.cy - pointer.y;
      const d = Math.hypot(dx, dy) || 1e-4;
      const force = hover * Math.max(0, 1 - d / (REACH * (0.82 + s.rnd * 0.36))) ** 0.85;
      const crack = hover * clamp01((REACH * 1.2 - d) / (REACH * 0.7));
      const toZ = force * (0.05 + s.rnd * 0.04 + speed * 0.03);
      const toAngle = force * (1.3 + s.twist * 0.4 + speed * 0.3);
      const push = force * (0.11 + s.rnd * 0.05);
      if (force > 0) {
        s.axis = unitVector(-dy, dx, 0);
      }
      s.crack += (crack - s.crack) * Math.min(1, dt * 9);
      s.vz += ((toZ - s.z) * 140 - s.vz * 15) * dt;
      s.z += s.vz * dt;
      s.spin += ((toAngle - s.angle) * 110 - s.spin * 11) * dt;
      s.angle += s.spin * dt;
      s.x += ((dx / d) * push - s.x) * follow;
      s.y += ((dy / d) * push - s.y) * follow;
      s.lift = Math.min(1, Math.abs(s.angle) / 1.1);
      s.flash *= Math.exp(-dt * 5);
      if (force > 0.4 && speed > 0.3 && Math.random() < dt * 12) {
        addSparks(s.cx, s.cy, 1, 0.35);
      }
      moving =
        moving ||
        Math.abs(s.vz) > 0.0002 ||
        Math.abs(s.spin) > 0.002 ||
        Math.abs(toAngle - s.angle) > 0.002 ||
        Math.abs(crack - s.crack) > 0.002 ||
        s.flash > 0.003;
    });
    if (!moving && !over && !open) {
      // exactly flat again
      shards.forEach(s =>
        Object.assign(s, {
          x: 0,
          y: 0,
          z: 0,
          vz: 0,
          angle: 0,
          spin: 0,
          crack: 0,
          lift: 0,
          flash: 0,
        }),
      );
    }
    return moving || sparks.length > 0;
  };

  const place = s => {
    const [ax, ay, az] = s.axis;
    const c = Math.cos(s.angle);
    const n = Math.sin(s.angle);
    const t = 1 - c;
    model.set([
      t * ax * ax + c,
      t * ax * ay + n * az,
      t * ax * az - n * ay,
      0,
      t * ax * ay - n * az,
      t * ay * ay + c,
      t * ay * az + n * ax,
      0,
      t * ax * az + n * ay,
      t * ay * az - n * ax,
      t * az * az + c,
      0,
      s.cx + s.x,
      s.cy + s.y,
      s.z,
      1,
    ]);
  };

  const drawSparks = dt => {
    const ctx = sparkContext;
    if (!ctx) {
      return;
    }
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.lineCap = 'round';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt;
      if (p.life > p.max) {
        sparks.splice(i, 1);
        continue;
      }
      p.vy -= 0.85 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const x = (p.x + pad[0]) * pixels;
      const y = (height + pad[1] - p.y) * pixels;
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.strokeStyle = '#a9e2ff';
      ctx.lineWidth = (p.size * pixels) / 300;
      ctx.beginPath();
      ctx.moveTo(x - p.vx * 0.02 * pixels, y + p.vy * 0.02 * pixels);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  };

  const draw = dt => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(back.program);
    let u = back.uniforms;
    gl.uniform1i(u.uUnder, 1);
    gl.uniform2f(u.uScale, 1 / (1 + 2 * pad[0]), height / (height + 2 * pad[1]));
    gl.uniform2f(u.uCursor, pointer.x, pointer.y);
    gl.uniform2f(u.uLean, leanX, leanY);
    gl.uniform3fv(u.uGlow, glow);
    gl.uniform1f(u.uHeight, height);
    gl.uniform1f(u.uCorner, corner);
    gl.uniform1f(u.uHover, hover);
    gl.uniform1f(u.uBurst, burst);
    gl.bindVertexArray(backVao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // the ones farther from the viewer first
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(glass.program);
    u = glass.uniforms;
    gl.uniform1i(u.uTop, 0);
    gl.uniformMatrix4fv(u.uProjection, false, projection);
    gl.uniform3fv(u.uEye, eye);
    gl.uniform3fv(u.uGlow, glow);
    gl.uniform2f(u.uLean, leanX, leanY);
    gl.uniform1f(u.uHeight, height);
    gl.uniform1f(u.uCorner, corner);
    gl.uniform1f(u.uTone, tone);
    gl.bindVertexArray(glassVao);
    order.sort((a, b) => a.z - b.z);
    order.forEach(s => {
      // They fade before the canvas ends, so none is seen cut.
      const zoom = CAMERA / (CAMERA - Math.min(s.z, CAMERA - 0.5));
      const outX = 0.5 + pad[0] - Math.abs(s.cx + s.x - 0.5) * zoom;
      const outY = height / 2 + pad[1] - Math.abs(s.cy + s.y - height / 2) * zoom;
      const alpha = s.alpha * clamp01(Math.min(outX, outY) / 0.12 - 0.5);
      if (alpha <= 0.003) {
        return;
      }
      // A flat shard has no visible side, which would draw a line at the seam.
      const flat = Math.abs(s.angle) < 0.004 && Math.abs(s.z) < 0.001;
      place(s);
      gl.uniformMatrix4fv(u.uModel, false, model);
      gl.uniform1f(u.uCrack, s.crack);
      gl.uniform1f(u.uLift, s.lift);
      gl.uniform1f(u.uAlpha, alpha);
      gl.uniform1f(u.uFlash, s.flash);
      gl.drawElements(gl.TRIANGLES, flat ? s.face : s.count, gl.UNSIGNED_SHORT, s.start * 2);
    });
    gl.bindVertexArray(null);
    drawSparks(dt);
  };

  // Runs only while something moves and the photo is on screen.
  const loop = now => {
    const dt = Math.min(1 / 30, Math.max(0.001, (now - last) / 1000));
    last = now;
    const moving = simulate(dt);
    draw(dt);
    // at rest the page shows the photo itself
    if (live !== (moving || over || open)) {
      live = !live;
      onLive(live);
    }
    frame = moving && visible ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => {
    if (!frame && visible) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  };

  return {
    // `margins`: how far the canvas goes beyond the photo, as shares of the
    // photo's width. `width`: the photo's width in screen pixels. `radius`: of
    // the photo's corners, as a share of its width.
    resize(width, margins, radius, sparkCanvas) {
      corner = radius;
      pad = margins;
      if (pixels !== width) {
        pixels = width;
        upload(width);
      }
      const w = Math.round(width * (1 + 2 * pad[0]));
      const h = Math.round(width * (height + 2 * pad[1]));
      [canvas, sparkCanvas].forEach(c => {
        c.width = w;
        c.height = h;
      });
      sparkContext = sparkCanvas.getContext('2d');
      // a camera whose plane z = 0 falls exactly on the photo
      const near = 0.05;
      const far = 20;
      projection.fill(0);
      projection[0] = CAMERA / (0.5 + pad[0]);
      projection[5] = CAMERA / (height / 2 + pad[1]);
      projection[10] = (far + near) / (near - far);
      projection[11] = -1;
      projection[14] = (2 * far * near) / (near - far);
      draw(0);
    },
    // x from 0 to 1, y from 0 (top) to 1 (bottom)
    point(x, y) {
      wave = -1;
      over = true;
      pointer.toX = x;
      pointer.toY = (1 - y) * height;
      wake();
    },
    leave() {
      if (wave < 0) {
        over = false;
        wake();
      }
    },
    // Breaks the photo at a point (the face by default) or puts it back.
    toggle(value, x = FOCUS_X, y = 1 - FOCUS_Y) {
      if (value === open) {
        return;
      }
      open = value;
      wave = -1;
      pointer.x = x;
      pointer.toX = x;
      pointer.y = (1 - y) * height;
      pointer.toY = pointer.y;
      if (open) {
        shatter();
      } else {
        rebuild();
      }
      wake();
    },
    hint() {
      if (!reduced && !open && !over) {
        wave = 0;
        over = true;
        pointer.x = -0.15;
        pointer.y = height * 0.92;
        wake();
      }
    },
    show(value) {
      visible = value;
      if (value) {
        wake();
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
    setReducedMotion(value) {
      reduced = value;
      wake();
    },
    dispose() {
      cancelAnimationFrame(frame);
      frame = 0;
      visible = false;
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) {
        lose.loseContext(); // frees everything at once
      }
    },
  };
};

export default createPhotoShards;
