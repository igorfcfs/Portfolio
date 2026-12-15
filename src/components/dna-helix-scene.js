/**
 * WebGL scene for the Academic Journey DNA (loaded on demand by dna-helix.js).
 *
 * Geometry follows B-DNA proportions: 10.5 base pairs per turn, pitch ≈ 1.7×
 * the helix diameter (3.4 nm / 2.0 nm), and paired nucleotides that are not
 * diametrically opposite, which opens the major and minor grooves.
 *
 * Coordinates: 1 world unit = 1 CSS pixel of the timeline column, with world
 * y = −(distance from the top of the timeline). The camera follows the window
 * of the column that the sticky canvas currently shows, so the helix scrolls
 * exactly like the content around it and nothing moves outside the section.
 *
 * Draw calls: one instanced mesh (backbone spheres + base-pair beads), one
 * point cloud (sparkles, halos, drifting dust) and one bokeh point cloud.
 */
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  Group,
  SphereGeometry,
  InstancedMesh,
  InstancedBufferAttribute,
  ShaderMaterial,
  BufferGeometry,
  BufferAttribute,
  Points,
  Object3D,
  Color,
  AdditiveBlending,
  LinearSRGBColorSpace,
  NormalBlending,
} from 'three';

const BP_PER_TURN = 10.5;
const PITCH_PER_DIAMETER = 1.7;
const STRAND_OFFSET = 2.55; // rad between paired nucleotides (≈146°): grooves

// Geometry depends on the layout (timeline column width)...
const SIZES = {
  wide: { radius: 28, backbone: 7.5, bead: 2.3 },
  compact: { radius: 17, backbone: 4.6, bead: 1.6 },
};

// ...and render cost on the device: phones and low-end machines get "lite".
const QUALITY = {
  full: {
    sparklesPerSphere: 16,
    dust: 900,
    bokeh: 46,
    segments: [28, 18],
    dpr: 2,
    fps: 60,
    antialias: true,
  },
  lite: {
    sparklesPerSphere: 6,
    dust: 260,
    bokeh: 16,
    segments: [16, 10],
    dpr: 1.5,
    fps: 30,
    antialias: false,
  },
};

const THEMES = {
  dark: {
    stops: ['#5cc8ff', '#3b6cf6', '#9b6bff'],
    unlit: '#56607a',
    spark: '#e8f4ff',
    unlitAlpha: 0.32,
    haloGain: 1,
    bodyAlpha: 0.12,
    blending: AdditiveBlending,
    depthWrite: false,
  },
  light: {
    stops: ['#0ea5e9', '#2563eb', '#7c3aed'],
    unlit: '#9aa4b5',
    spark: '#1e3a8a',
    unlitAlpha: 0.5,
    haloGain: 0.22,
    bodyAlpha: 0.34,
    blending: NormalBlending,
    depthWrite: true,
  },
};

const COMMON = /* glsl */ `
  uniform float uTime;
  uniform float uFill;
  uniform float uHeight;
  uniform float uRadius;
  uniform vec3 uC0;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uUnlit;
  uniform float uUnlitAlpha;

  uniform float uWhiten;

  // Violet on the left, cyan on the right, a deeper blue further down the
  // timeline, and the side facing the viewer pushed towards white.
  vec3 helixColor(float t, float x, float depth) {
    float side = clamp(x / uRadius * 0.5 + 0.5, 0.0, 1.0);
    vec3 c = mix(uC2, uC0, smoothstep(0.1, 0.9, side));
    c = mix(c, uC1, 0.35 * t);
    return mix(c, vec3(0.86, 0.94, 1.0), uWhiten * max(depth, 0.0));
  }

  // lit: 0 below the scroll front, 1 above it.  front: glow right at the front.
  void fillState(float y, out float lit, out float front) {
    lit = smoothstep(uFill - 36.0, uFill + 36.0, y);
    front = exp(-abs(y - uFill) / 46.0);
  }

  float endFade(float y) {
    return smoothstep(0.0, 90.0, -y) * smoothstep(0.0, 90.0, uHeight + y);
  }
`;

const SPHERE_VERT = /* glsl */ `
  ${COMMON}
  attribute float aT;
  attribute float aMix;
  attribute float aKind;
  attribute float aSeed;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vObjN;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vSeed;
  varying float vGlow;

  void main() {
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vec4 center = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;

    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vV = -mv.xyz;
    vObjN = normal;
    vKind = aKind;
    vSeed = aSeed;

    float lit; float front;
    fillState(center.y, lit, front);
    // Energy pulse that travels down the lit part of the helix.
    float pulse = pow(0.5 + 0.5 * sin(center.y * 0.018 + uTime * 1.6), 10.0) * lit;
    float depth = clamp(center.z / uRadius, -1.0, 1.0);

    vColor = mix(uUnlit, helixColor(aT, center.x, depth), lit);
    vGlow = front * 1.4 + pulse * 0.5;
    float beadBoost = aKind > 0.5 ? 1.5 : 1.0;
    vAlpha = endFade(center.y) * mix(uUnlitAlpha, 1.0, lit) * mix(0.42, 1.0, depth * 0.5 + 0.5) * beadBoost;
  }
`;

const SPHERE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSpark;
  uniform float uBodyAlpha;
  uniform float uLight;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vObjN;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vKind;
  varying float vSeed;
  varying float vGlow;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(vV);
    float ndv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndv, 2.2);

    // Glittering surface: sparse twinkling cells, like a sphere made of light.
    vec3 q = vObjN * (vKind > 0.5 ? 4.0 : 11.0) + vSeed * 31.0;
    vec3 cell = floor(q);
    float h = hash(cell);
    float d = length(fract(q) - 0.5);
    float spark = step(0.8, h) * smoothstep(0.3, 0.0, d) * (0.45 + 0.55 * sin(uTime * (1.2 + h * 3.5) + h * 70.0));

    vec3 L = normalize(vec3(-0.45, 0.6, 0.66));
    float spec = pow(max(dot(reflect(-L, N), V), 0.0), 28.0);

    vec3 col = vColor * (0.18 + 1.55 * fresnel + vGlow * 0.6) + uSpark * (spark * 1.1 + spec * 0.55);
    // Light theme: pastel glass with a saturated rim instead of emitted light.
    vec3 glass = mix(vec3(1.0), vColor, 0.55 + 0.45 * fresnel) + vec3(spec * 0.6) - uSpark * spark * 0.25;
    col = mix(col, glass, uLight);
    float a = (uBodyAlpha + 0.88 * fresnel + spark * 0.9 + spec * 0.4 + vGlow * 0.25) * vAlpha;
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
  }
`;

// aType: 0 sparkle, 1 halo, 2 dust, 3 bokeh
const POINTS_VERT = /* glsl */ `
  ${COMMON}
  uniform float uDpr;
  uniform float uCamDist;
  uniform float uHaloGain;
  attribute float aType;
  attribute float aSeed;
  attribute float aSize;
  attribute float aT;
  attribute float aMix;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vType;
  varying float vBlur;

  void main() {
    vec3 p = position;
    float a = 1.0;
    if (aType > 1.5 && aType < 2.5) {
      float f = fract(uTime * 0.045 * (0.5 + aSeed) + aSeed * 7.13);
      p.y += (f - 0.5) * 110.0;
      float ang = uTime * 0.35 * (aSeed - 0.5);
      p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;
      a = sin(3.14159 * f);
    } else if (aType > 2.5) {
      p.x += sin(uTime * 0.13 + aSeed * 20.0) * 7.0;
      p.y += cos(uTime * 0.11 + aSeed * 13.0) * 10.0;
    }

    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 mv = viewMatrix * world;
    gl_Position = projectionMatrix * mv;

    float depth = clamp(world.z / (uRadius * 1.5), -1.0, 1.0);
    vBlur = aType > 2.5 ? 1.0 : clamp(-depth, 0.0, 1.0);
    float size = aType > 0.5 ? aSize : aSize * (1.0 + vBlur * 1.6);
    gl_PointSize = size * uDpr * uCamDist / -mv.z;

    float lit; float front;
    fillState(world.y, lit, front);
    vec3 base = helixColor(aT, world.x, depth);
    vColor = mix(uUnlit, base, lit);
    vType = aType;

    if (aType < 0.5) {
      a *= 0.5 + 0.5 * sin(uTime * (1.5 + aSeed * 3.0) + aSeed * 40.0);
      a *= mix(0.15, 1.0, lit) + front * 1.2;
      a /= 1.0 + vBlur * 1.8;
    } else if (aType < 1.5) {
      a *= (mix(0.08, 0.5, lit) + front * 0.5) * uHaloGain;
    } else if (aType < 2.5) {
      a *= mix(0.1, 0.75, lit) + front;
    } else {
      a *= mix(0.25, 0.7, lit) * uHaloGain;
    }
    vAlpha = a * endFade(world.y);
  }
`;

const POINTS_FRAG = /* glsl */ `
  uniform vec3 uSpark;
  uniform float uSparkMix;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vType;
  varying float vBlur;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float a;
    vec3 col = vColor;
    if (vType < 0.5 || (vType > 1.5 && vType < 2.5)) {
      a = pow(1.0 - d, mix(2.6, 0.9, vBlur));
      col = mix(vColor, uSpark, uSparkMix);
    } else if (vType < 1.5) {
      a = exp(-d * d * 4.5) * 0.5;
    } else {
      // Bokeh disc: soft edge with a slightly brighter rim, like a real lens.
      a = smoothstep(1.0, 0.82, d) * (0.35 + 0.65 * smoothstep(0.45, 0.92, d)) * 0.16;
    }
    gl_FragColor = vec4(col, a * vAlpha);
  }
`;

// Deterministic PRNG so the helix looks the same on every visit.
const rng = seed => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export default function createDnaScene(
  canvas,
  { lite = false, compact = false, theme = 'dark', reducedMotion = false } = {},
) {
  const preset = {
    ...(lite ? QUALITY.lite : QUALITY.full),
    ...(compact ? SIZES.compact : SIZES.wide),
  };
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: preset.antialias,
    powerPreference: lite ? 'low-power' : 'default',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.dpr));

  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, 1, 5000);
  const helix = new Group();
  scene.add(helix);

  const uniforms = {
    uTime: { value: 0 },
    uFill: { value: 0 },
    uHeight: { value: 1 },
    uRadius: { value: preset.radius },
    uC0: { value: new Color() },
    uC1: { value: new Color() },
    uC2: { value: new Color() },
    uUnlit: { value: new Color() },
    uUnlitAlpha: { value: 0.3 },
    uSpark: { value: new Color() },
    uSparkMix: { value: 0.7 },
    uWhiten: { value: 0.35 },
    uLight: { value: 0 },
    uBodyAlpha: { value: 0.12 },
    uHaloGain: { value: 1 },
    uDpr: { value: renderer.getPixelRatio() },
    uCamDist: { value: 1000 },
  };

  const sphereMat = new ShaderMaterial({
    uniforms,
    vertexShader: SPHERE_VERT,
    fragmentShader: SPHERE_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const pointsMat = new ShaderMaterial({
    uniforms,
    vertexShader: POINTS_VERT,
    fragmentShader: POINTS_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const sphereGeo = new SphereGeometry(1, preset.segments[0], preset.segments[1]);

  let mesh = null;
  let points = null;
  let bokeh = null;
  let height = 0;
  let view = { top: 0, height: 1, width: 1 };
  let fillTarget = 0;
  let fill = 0;
  let primed = false;
  let raf = 0;
  let running = false;
  let lastFrame = 0;
  let clock = 0;
  let lastNow = 0;
  let disposed = false;
  let getState = null;

  const applyTheme = name => {
    const t = THEMES[name] || THEMES.dark;
    // The shaders write gl_FragColor straight to the sRGB canvas, so the hex
    // values are passed through as-is (no sRGB → linear conversion).
    uniforms.uC0.value.setStyle(t.stops[0], LinearSRGBColorSpace);
    uniforms.uC1.value.setStyle(t.stops[1], LinearSRGBColorSpace);
    uniforms.uC2.value.setStyle(t.stops[2], LinearSRGBColorSpace);
    uniforms.uUnlit.value.setStyle(t.unlit, LinearSRGBColorSpace);
    uniforms.uSpark.value.setStyle(t.spark, LinearSRGBColorSpace);
    uniforms.uUnlitAlpha.value = t.unlitAlpha;
    uniforms.uHaloGain.value = t.haloGain;
    uniforms.uBodyAlpha.value = t.bodyAlpha;
    uniforms.uSparkMix.value = name === 'light' ? 0.35 : 0.7;
    uniforms.uWhiten.value = name === 'light' ? 0 : 0.35;
    uniforms.uLight.value = name === 'light' ? 1 : 0;
    sphereMat.blending = t.blending;
    sphereMat.depthWrite = t.depthWrite;
    pointsMat.blending = t.blending;
    sphereMat.needsUpdate = true;
    pointsMat.needsUpdate = true;
  };

  const disposeGeometry = () => {
    [mesh, points, bokeh].forEach(obj => {
      if (!obj) {
        return;
      }
      obj.parent.remove(obj);
      obj.geometry.dispose();
    });
    if (mesh) {
      mesh.dispose();
    }
    mesh = points = bokeh = null;
  };

  const build = h => {
    disposeGeometry();
    height = h;
    uniforms.uHeight.value = h;
    const rand = rng(1953); // year of Watson & Crick's paper
    const R = preset.radius;
    const pitch = PITCH_PER_DIAMETER * 2 * R;
    const rise = pitch / BP_PER_TURN;
    const twist = (2 * Math.PI) / BP_PER_TURN;
    const nBp = Math.max(2, Math.floor(h / rise) + 1);

    const spheres = [];
    const sparkles = [];
    const pushSparkle = (x, y, z, type, size, t, m) =>
      sparkles.push([x, y, z, type, rand(), size, t, m]);

    for (let i = 0; i < nBp; i += 1) {
      const y = -i * rise;
      const t = Math.min(1, -y / h);
      const th = i * twist;
      const a = [R * Math.cos(th), y, R * Math.sin(th)];
      const b = [R * Math.cos(th + STRAND_OFFSET), y, R * Math.sin(th + STRAND_OFFSET)];

      [a, b].forEach((p, strand) => {
        spheres.push({ p, s: preset.backbone, t, m: strand, kind: 0 });
        pushSparkle(p[0], p[1], p[2], 1, preset.backbone * 4.2, t, strand);
        for (let k = 0; k < preset.sparklesPerSphere; k += 1) {
          // Random point on (or just off) the sphere surface.
          const u = rand() * 2 - 1;
          const phi = rand() * Math.PI * 2;
          const rr = preset.backbone * (0.92 + rand() * 0.22);
          const sq = Math.sqrt(1 - u * u);
          pushSparkle(
            p[0] + rr * sq * Math.cos(phi),
            p[1] + rr * u,
            p[2] + rr * sq * Math.sin(phi),
            0,
            1 + rand() * (compact ? 1.6 : 2.4),
            t,
            strand,
          );
        }
      });

      // Base pair: a row of beads between the two backbones.
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz);
      const start = preset.backbone + preset.bead * 0.9;
      const usable = len - 2 * start;
      const count = Math.max(1, Math.round(usable / (preset.bead * 2.5)) + 1);
      for (let k = 0; k < count; k += 1) {
        const f = count === 1 ? 0.5 : k / (count - 1);
        const s = (start + usable * f) / len;
        spheres.push({
          p: [a[0] + dx * s, y, a[2] + dz * s],
          s: preset.bead * (1 - 0.15 * Math.abs(f - 0.5) * 2),
          t,
          m: s,
          kind: 1,
        });
        if (rand() < 0.5) {
          pushSparkle(a[0] + dx * s, y + (rand() - 0.5) * 3, a[2] + dz * s, 0, 1.2 + rand(), t, s);
        }
      }
    }

    for (let i = 0; i < preset.dust * Math.max(1, h / 2400); i += 1) {
      const ang = rand() * Math.PI * 2;
      const rr = R * (0.6 + rand() * 1.1);
      pushSparkle(
        rr * Math.cos(ang),
        -rand() * h,
        rr * Math.sin(ang),
        2,
        1 + rand() * 2.2,
        rand(),
        rand(),
      );
    }

    // Instanced spheres.
    mesh = new InstancedMesh(sphereGeo, sphereMat, spheres.length);
    mesh.frustumCulled = false;
    const dummy = new Object3D();
    const aT = new Float32Array(spheres.length);
    const aMix = new Float32Array(spheres.length);
    const aKind = new Float32Array(spheres.length);
    const aSeed = new Float32Array(spheres.length);
    spheres.forEach((sp, i) => {
      dummy.position.set(sp.p[0], sp.p[1], sp.p[2]);
      dummy.rotation.set(rand() * 6.28, rand() * 6.28, 0);
      dummy.scale.setScalar(sp.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      aT[i] = sp.t;
      aMix[i] = sp.m;
      aKind[i] = sp.kind;
      aSeed[i] = rand();
    });
    // Instanced attributes live on a per-build clone so the base sphere is shared.
    const geo = sphereGeo.clone();
    geo.setAttribute('aT', new InstancedBufferAttribute(aT, 1));
    geo.setAttribute('aMix', new InstancedBufferAttribute(aMix, 1));
    geo.setAttribute('aKind', new InstancedBufferAttribute(aKind, 1));
    geo.setAttribute('aSeed', new InstancedBufferAttribute(aSeed, 1));
    mesh.geometry = geo;
    helix.add(mesh);

    const toPoints = list => {
      const g = new BufferGeometry();
      const n = list.length;
      const pos = new Float32Array(n * 3);
      const type = new Float32Array(n);
      const seed = new Float32Array(n);
      const size = new Float32Array(n);
      const tt = new Float32Array(n);
      const mm = new Float32Array(n);
      list.forEach((s, i) => {
        pos.set([s[0], s[1], s[2]], i * 3);
        [type[i], seed[i], size[i], tt[i], mm[i]] = [s[3], s[4], s[5], s[6], s[7]];
      });
      g.setAttribute('position', new BufferAttribute(pos, 3));
      g.setAttribute('aType', new BufferAttribute(type, 1));
      g.setAttribute('aSeed', new BufferAttribute(seed, 1));
      g.setAttribute('aSize', new BufferAttribute(size, 1));
      g.setAttribute('aT', new BufferAttribute(tt, 1));
      g.setAttribute('aMix', new BufferAttribute(mm, 1));
      const obj = new Points(g, pointsMat);
      obj.frustumCulled = false;
      return obj;
    };

    points = toPoints(sparkles);
    helix.add(points);

    // Bokeh lives outside the rotating group, behind the helix.
    const bokehList = [];
    const nBokeh = Math.round(preset.bokeh * Math.max(1, h / 2400));
    for (let i = 0; i < nBokeh; i += 1) {
      bokehList.push([
        (rand() - 0.5) * R * 3.2,
        -rand() * h,
        -R * (1.5 + rand() * 2),
        3,
        rand(),
        R * (0.7 + rand() * 1.3),
        rand(),
        rand(),
      ]);
    }
    bokeh = toPoints(bokehList);
    scene.add(bokeh);
  };

  let lastRender = -1;
  const render = (now, force = false) => {
    if (disposed) {
      return;
    }
    // Scroll and the animation loop can both ask for a frame: draw it once.
    if (!force && now - lastRender < 8) {
      return;
    }
    lastRender = now;
    if (getState) {
      const st = getState();
      view = st.view;
      fillTarget = st.fill;
      // A new scene starts at the current scroll fill instead of easing from 0.
      if (!primed) {
        fill = fillTarget;
        primed = true;
      }
    }
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0;
    lastNow = now;
    if (!reducedMotion) {
      clock += dt;
      fill += (fillTarget - fill) * Math.min(1, dt * 6);
      helix.rotation.y = clock * 0.22;
    } else {
      fill = fillTarget;
    }
    uniforms.uTime.value = clock;
    uniforms.uFill.value = -fill;

    const dist = view.height / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.position.set(0, -(view.top + view.height / 2), dist);
    // Keep the clip planes around the helix whatever the viewport height.
    camera.near = Math.max(1, dist - 1000);
    camera.far = dist + 1000;
    camera.updateProjectionMatrix();
    camera.lookAt(0, camera.position.y, 0);
    uniforms.uCamDist.value = dist;
    renderer.render(scene, camera);
  };

  const loop = now => {
    if (!running) {
      return;
    }
    raf = requestAnimationFrame(loop);
    if (now - lastFrame < 1000 / preset.fps - 2) {
      return;
    }
    lastFrame = now;
    render(now);
  };

  applyTheme(theme);

  return {
    lite,
    setStateSource(fn) {
      getState = fn;
    },
    resize(width, viewHeight, timelineHeight) {
      renderer.setSize(width, viewHeight, false);
      camera.aspect = width / viewHeight;
      camera.updateProjectionMatrix();
      if (Math.abs(timelineHeight - height) > 1) {
        build(timelineHeight);
      }
      if (!running) {
        render(performance.now(), true);
      }
    },
    setTheme(name) {
      applyTheme(name);
      if (!running) {
        render(performance.now(), true);
      }
    },
    setReducedMotion(value) {
      reducedMotion = value;
      if (value) {
        this.stop();
      }
    },
    // Called on scroll: the canvas is sticky, so its content must be redrawn
    // in the same frame or the helix would lag behind the text (30 fps preset).
    renderOnce() {
      render(performance.now());
      lastFrame = performance.now();
    },
    start() {
      if (running || reducedMotion || disposed) {
        return;
      }
      running = true;
      lastNow = 0;
      raf = requestAnimationFrame(loop);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    dispose() {
      disposed = true;
      this.stop();
      disposeGeometry();
      sphereGeo.dispose();
      sphereMat.dispose();
      pointsMat.dispose();
      renderer.dispose();
    },
  };
}
