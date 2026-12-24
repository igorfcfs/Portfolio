/*
 * The black hole on its own, as the zero of the 404 page. It opens when the
 * scene starts, and the view leans a little after the pointer.
 */
import { MathUtils, OrthographicCamera, Scene, WebGLRenderer } from 'three';
import createBlackHole from './black-hole';

const OPENING = 1.8; // seconds
const DISK = 4; // width of the disk, in world units
const TILT = 0.17;
const ROLL = 0.12;
const { clamp, damp, smoothstep } = MathUtils;

const createBlackHoleScene = async (canvas, { lite, reducedMotion }) => {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    powerPreference: lite ? 'low-power' : 'high-performance',
  });
  let ratio = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2);
  const minRatio = Math.min(ratio, 1); // below that it looks blurry
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 5;
  const hole = createBlackHole();
  const { uTime, uTilt, uRoll, uRays } = hole.uniforms;
  uTilt.value = TILT;
  uRoll.value = ROLL;
  scene.add(hole.mesh);

  let reduced = reducedMotion;
  let opened = 0;
  let running = false;
  let frame = 0;
  let last = 0;
  let zoom = 1;
  const aim = { x: 0, y: 0 }; // the pointer, from -1 to 1

  const draw = dt => {
    opened = reduced ? 1 : Math.min(1, opened + dt / OPENING);
    hole.grow(smoothstep(opened, 0, 0.45), smoothstep(opened, 0.3, 1));
    if (!reduced) {
      uTime.value += dt;
    }
    if (reduced) {
      uTilt.value = TILT;
      uRoll.value = ROLL;
    } else {
      uTilt.value = damp(uTilt.value, clamp(TILT + 0.3 * aim.y, 0.04, 0.6), 2.5, dt);
      uRoll.value = damp(uRoll.value, ROLL - 0.25 * aim.x, 2.5, dt);
    }
    renderer.render(scene, camera);
  };

  // Fewer rays first, then fewer pixels, when the device cannot keep up.
  const sample = { skip: 20, time: 0, frames: 0 };
  const watchPace = elapsed => {
    if (sample.skip > 0) {
      sample.skip -= 1;
      return;
    }
    sample.time += elapsed;
    sample.frames += 1;
    if (sample.time < 1) {
      return;
    }
    if (sample.time / sample.frames > 1 / 48 && (uRays.value > 1 || ratio > minRatio)) {
      if (uRays.value === 1) {
        ratio = Math.max(minRatio, ratio - 0.25);
        renderer.setPixelRatio(ratio);
      }
      hole.lighten();
      hole.sharpen(zoom * ratio);
      sample.skip = 20;
    }
    sample.time = 0;
    sample.frames = 0;
  };

  const loop = now => {
    if (!running) {
      return;
    }
    const elapsed = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    if (elapsed < 0.2) {
      watchPace(elapsed);
    }
    draw(clamp(elapsed, 0.001, 0.1));
    if (reduced) {
      running = false; // a still picture
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  // three only finds out that a shader failed when it draws with it.
  let failed = false;
  renderer.debug.onShaderError = () => {
    failed = true;
  };
  hole.grow(1, 0);
  await renderer.compileAsync(scene, camera);
  renderer.render(scene, camera);
  if (failed || renderer.getContext().isContextLost()) {
    hole.dispose();
    renderer.dispose();
    throw new Error('the black hole cannot be drawn on this device');
  }

  return {
    start() {
      if (!running) {
        running = true;
        last = 0;
        frame = requestAnimationFrame(loop);
      }
    },
    stop() {
      running = false;
      cancelAnimationFrame(frame);
    },
    // `disk` is how wide the disk should be, in pixels.
    resize(width, height, disk) {
      zoom = disk / DISK;
      camera.right = width / zoom / 2;
      camera.left = -camera.right;
      camera.top = height / zoom / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      hole.sharpen(zoom * ratio);
      draw(0);
    },
    lean(x, y) {
      aim.x = clamp(x, -1, 1);
      aim.y = clamp(y, -1, 1);
    },
    setReducedMotion(value) {
      reduced = value;
    },
    dispose() {
      running = false;
      cancelAnimationFrame(frame);
      hole.dispose();
      renderer.dispose();
    },
  };
};

export default createBlackHoleScene;
