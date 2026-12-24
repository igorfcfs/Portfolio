import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CurvePath,
  CylinderGeometry,
  Group,
  LatheGeometry,
  LineCurve3,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  QuadraticBezierCurve3,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';

/*
 * The little white robot, in plain three.js: a speckled round body, a black
 * glass head with two light eyes, and ears with antennas. It draws only while
 * it moves or blinks.
 */

const BLINK_EVERY = 3000;
const BLINK = 0.45; // seconds
const LOVE_MS = 2000;
const GLANCE_MS = 1400;

const speckledTexture = () => {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 10000; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, 0.5 + Math.random() * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = Math.random() > 0.15 ? '#222222' : '#dddddd';
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(6, 3);
  return texture;
};

const shadowTexture = () => {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
  fade.addColorStop(0.45, 'rgba(0, 0, 0, 0.25)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
};

const buildEar = side => {
  const paint = (color, roughness, metalness = 0) =>
    new MeshStandardMaterial({ color, roughness, metalness });
  const ear = new Group();
  const add = (parent, geometry, material, position, rotation) => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.set(...(rotation || [0, 0, 0]));
    parent.add(mesh);
  };
  const flat = [0, 0, Math.PI / 2];
  add(ear, new CylinderGeometry(0.04, 0.04, 0.025, 32), paint('#f0f0f0', 0.5), [0, 0, 0], flat);
  add(
    ear,
    new TorusGeometry(0.032, 0.008, 16, 32),
    paint('#ffffff', 0.3),
    [side * 0.012, 0, 0],
    flat,
  );
  add(
    ear,
    new CylinderGeometry(0.03, 0.03, 0.005, 32),
    paint('#cccccc', 0.8),
    [side * 0.012, 0, 0],
    flat,
  );
  const antenna = new Group();
  antenna.position.set(side * 0.015, 0.035, 0);
  antenna.rotation.x = -0.4;
  add(
    antenna,
    new CylinderGeometry(0.006, 0.008, 0.02, 16),
    paint('#999999', 0.4, 0.5),
    [0, 0.01, 0],
  );
  add(
    antenna,
    new CylinderGeometry(0.003, 0.003, 0.1, 8),
    paint('#d0d0d0', 0.4, 0.2),
    [0, 0.06, 0],
  );
  add(antenna, new SphereGeometry(0.006, 16, 16), paint('#ff3366', 0.2), [0, 0.11, 0]);
  ear.add(antenna);
  ear.position.x = side * 0.29;
  ear.scale.setScalar(1.3);
  return ear;
};

// An eye is two brackets of light, or a heart.
const buildEye = side => {
  const w = 0.025;
  const h = 0.035;
  const r = 0.02;
  const g = 0.005;
  const light = new MeshBasicMaterial({ color: new Color(2, 2, 2), toneMapped: false });
  const lids = new Group();
  [1, -1].forEach(up => {
    const at = (x, y) => new Vector3(x, y * up, 0);
    const path = new CurvePath();
    path.add(new LineCurve3(at(-w, g), at(-w, h - r)));
    path.add(new QuadraticBezierCurve3(at(-w, h - r), at(-w, h), at(-w + r, h)));
    path.add(new LineCurve3(at(-w + r, h), at(w - r, h)));
    path.add(new QuadraticBezierCurve3(at(w - r, h), at(w, h), at(w, h - r)));
    path.add(new LineCurve3(at(w, h - r), at(w, g)));
    lids.add(new Mesh(new TubeGeometry(path, 20, 0.0035, 8, false), light));
  });

  const outline = Array.from({ length: 48 }, (_, i) => {
    const t = (i / 48) * Math.PI * 2;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return new Vector3(16 * Math.sin(t) ** 3 * 0.002, (y + 6) * 0.002, 0);
  });
  const heart = new Mesh(
    new TubeGeometry(new CatmullRomCurve3(outline, true), 64, 0.0035, 8, true),
    new MeshBasicMaterial({ color: '#ff3366', toneMapped: false }),
  );
  heart.visible = false;

  const eye = new Group();
  eye.add(lids, heart);
  eye.position.x = side * 0.07;
  eye.rotation.y = side * 0.2;
  eye.scale.setScalar(1.1);
  return { eye, lids, heart };
};

const buildRobot = () => {
  const chassis = new MeshStandardMaterial({
    color: '#ffffff',
    map: speckledTexture(),
    roughness: 1,
  });
  const body = new Group();
  body.position.y = -0.3;
  body.add(
    new Mesh(
      new SphereGeometry(0.43, 64, 64, 0, Math.PI * 2, Math.PI * 0.15, Math.PI * 0.85),
      chassis,
    ),
  );
  const rim = new Mesh(new TorusGeometry(0.235, 0.025, 32, 64), chassis);
  rim.position.y = 0.34;
  rim.rotation.x = Math.PI / 2;
  const neck = new Mesh(
    new LatheGeometry(
      [
        [0.1, -0.05],
        [0.215, -0.05],
        [0.28, 0.02],
        [0.295, 0.045],
        [0.27, 0.055],
        [0.1, 0.055],
      ].map(point => new Vector2(...point)),
      64,
    ),
    chassis,
  );
  neck.position.y = 0.38;
  body.add(rim, neck);

  const head = new Group();
  head.position.y = 0.6;
  head.add(
    new Mesh(new SphereGeometry(0.28, 64, 64), new MeshBasicMaterial({ color: '#000000' })),
    // the green light at the edge of the glass
    new Mesh(
      new SphereGeometry(0.3, 64, 64),
      new ShaderMaterial({
        uniforms: { color: { value: new Color('#00ffc6') } },
        vertexShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vToEye;
          void main() {
            vec4 place = modelViewMatrix * vec4(position, 1.0);
            vToEye = -place.xyz;
            vNormal = normalMatrix * normal;
            gl_Position = projectionMatrix * place;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 color;
          varying vec3 vNormal;
          varying vec3 vToEye;
          void main() {
            float edge = 1.0 - max(dot(normalize(vToEye), normalize(vNormal)), 0.0);
            gl_FragColor = vec4(color, pow(edge, 3.8) * 1.2);
          }
        `,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    ),
    buildEar(-1),
    buildEar(1),
  );
  const face = new Group();
  face.position.set(0, -0.02, 0.29);
  const eyes = [buildEye(-1), buildEye(1)];
  eyes.forEach(({ eye }) => face.add(eye));
  head.add(face);
  body.add(head);
  return { body, head, eyes };
};

const createRobotBuddy = (canvas, { reducedMotion }) => {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  scene.add(new AmbientLight('#ffffff', 0.75));
  const camera = new PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0.2, 3.5);
  camera.lookAt(0, -0.03, 0);
  const { body, head, eyes } = buildRobot();
  const shadow = new Mesh(
    new PlaneGeometry(1.1, 0.8),
    new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.78;
  scene.add(shadow, body);

  const mouse = { x: 0, y: 0 };
  let glance = null;
  let reduced = reducedMotion;
  let visible = false;
  let frame = 0;
  let last = 0;
  let blink = -1; // seconds since it began
  const timers = {};

  const follow = dt => {
    const { x, y } = reduced ? { x: 0, y: 0 } : glance || mouse;
    let rest = true;
    const ease = (object, key, target, speed) => {
      object[key] = MathUtils.lerp(object[key], target, Math.min(1, speed * dt));
      if (Math.abs(target - object[key]) > 0.001) {
        rest = false;
      }
    };
    ease(body.position, 'x', x * 0.12, 2);
    const relative = x - body.position.x / 2.5;
    ease(body.rotation, 'y', -relative * 0.95, 6);
    ease(body.rotation, 'x', -y * 0.25, 6);
    ease(body.rotation, 'z', -relative * 0.15, 6);
    ease(head.rotation, 'y', relative * 1.8, 9);
    ease(head.rotation, 'x', -y * 0.3, 9);
    shadow.position.x = body.position.x;
    return rest;
  };

  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const rest = follow(dt);
    let open = 1;
    if (blink >= 0) {
      blink += dt;
      if (blink >= BLINK) {
        blink = -1;
      } else {
        open = Math.max(0.05, 1 - Math.sin((blink / BLINK) * Math.PI));
      }
    }
    eyes.forEach(({ lids }) => {
      lids.scale.y = open;
    });
    renderer.render(scene, camera);
    frame = visible && (!rest || blink >= 0) ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => {
    if (visible && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  };
  const scheduleBlink = () => {
    clearInterval(timers.blink);
    if (visible && !reduced) {
      timers.blink = setInterval(() => {
        blink = 0;
        wake();
      }, BLINK_EVERY);
    }
  };

  return {
    resize(width, height) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    },
    // from -1 to 1, right and up
    look(x, y) {
      mouse.x = MathUtils.clamp(x, -1, 1);
      mouse.y = MathUtils.clamp(y, -1, 1);
      if (!reduced) {
        wake();
      }
    },
    // Looks at a place for a moment, then back at the mouse.
    glance(x, y) {
      if (reduced) {
        return;
      }
      glance = { x, y };
      clearTimeout(timers.glance);
      timers.glance = setTimeout(() => {
        glance = null;
        wake();
      }, GLANCE_MS);
      wake();
    },
    love() {
      const set = loved =>
        eyes.forEach(({ lids, heart }) => {
          lids.visible = !loved;
          heart.visible = loved;
        });
      set(true);
      clearTimeout(timers.love);
      timers.love = setTimeout(() => {
        set(false);
        wake();
      }, LOVE_MS);
      wake();
    },
    show(value) {
      if (visible === value) {
        return;
      }
      visible = value;
      if (visible) {
        wake();
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      scheduleBlink();
    },
    setReducedMotion(value) {
      reduced = value;
      scheduleBlink();
      wake();
    },
    dispose() {
      visible = false;
      cancelAnimationFrame(frame);
      clearInterval(timers.blink);
      clearTimeout(timers.glance);
      clearTimeout(timers.love);
      scene.traverse(object => {
        if (object.isMesh) {
          object.geometry.dispose();
          if (object.material.map) {
            object.material.map.dispose();
          }
          object.material.dispose();
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
};

export default createRobotBuddy;
