/*
 * The runner on a little planet (Languages section).
 *
 * Port of "Orbit Delivery Hero" by fadeichev2121,
 * https://21st.dev/@fadeichev2121/components/orbit-delivery-hero
 * The planet, the run cycle and the motion model (planet drag, runner chasing
 * the top of the planet, run cycle locked to his ground speed) are theirs,
 * rewritten here for plain three.js. The runner was restyled after Igor's photo.
 * The planet can also be squeezed into a black hole and back; the runner leaps
 * to the Moon meanwhile.
 */
import {
  AmbientLight,
  AnimationClip,
  AnimationMixer,
  DirectionalLight,
  Euler,
  FrontSide,
  Group,
  HemisphereLight,
  MathUtils,
  OrthographicCamera,
  Quaternion,
  QuaternionKeyframeTrack,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import createBlackHole from './black-hole';
import createMoon, { moonRadius } from './moon';

const PLANET = 2.25; // planet scale, in world units
const RUNNER = 0.8; // he is taller than in the original, so his face reads
const GAIT = 0.79; // ground covered by one run cycle
const ROAM = 0.24; // rad/s of the planet when nobody touches it
const REACH = 2.5; // from its centre to the highest thing on it
const HEAD = 3.95; // and to the top of his head
const STEP = 1 / 120;
const EARTH = 6.371e6; // mean radius of the Earth, in meters
const HORIZON = 8.87e-3; // 2GM/c² for the mass of the Earth, in meters
const SQUEEZE = 2.3; // seconds until only the hole is left
const COLLAPSE = 3.8; // and until its disk has opened
const TILT = 0.17; // how far above the disk the viewer is, in radians
const ROLL = 0.12;
const MOON = 0.62; // its radius, in world units
const LANDING = new Vector3(-1.2, 1.42, 2.6); // where it stops, in front of the planet
const UP = new Vector3(0, 1, 0);
const { clamp, damp, smoothstep } = MathUtils;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// How far he is from the planet (0) to the Moon (1).
const leapAt = collapse => smoothstep(collapse, 0.45, 1.35);

// Height of the ground (hills, clouds) in a direction, from a precomputed map.
const groundRadius = ({ width, height, radii }, { x, y, z }) => {
  const u = ((((Math.atan2(x, z) / (2 * Math.PI)) % 1) + 1) % 1) * width;
  const v = (Math.acos(clamp(y, -1, 1)) / Math.PI) * (height - 1);
  const x0 = Math.floor(u) % width;
  const x1 = (x0 + 1) % width;
  const y0 = Math.floor(v);
  const y1 = Math.min(y0 + 1, height - 1);
  const tx = u - Math.floor(u);
  const row = r => radii[r * width + x0] * (1 - tx) + radii[r * width + x1] * tx;
  return row(y0) * (1 - (v - y0)) + row(y1) * (v - y0);
};

// Standing still: the rest pose, breathing.
const makeIdle = model => {
  const tracks = [];
  const breath = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.02);
  model.traverse(node => {
    if (!node.isBone) {
      return;
    }
    const rest = node.quaternion.clone();
    const middle = rest.clone();
    if (node.name === 'Spine02' || node.name === 'neck') {
      middle.multiply(breath);
    }
    tracks.push(
      new QuaternionKeyframeTrack(
        `${node.name}.quaternion`,
        [0, 1.5, 3],
        [...rest.toArray(), ...middle.toArray(), ...rest.toArray()],
      ),
    );
  });
  return new AnimationClip('Idle', 3, tracks);
};

// Raises and waves the right arm on top of whatever the mixer is playing.
class Greeting {
  constructor(model) {
    this.model = model;
    model.updateWorldMatrix(true, true);
    const inverse = model.getWorldQuaternion(new Quaternion()).invert();
    this.joints = ['RightArm', 'RightForeArm', 'RightHand'].map(name => {
      const bone = model.getObjectByName(name);
      const rest = bone.getWorldQuaternion(new Quaternion()).premultiply(inverse);
      return {
        bone,
        rest,
        direction: UP.clone().applyQuaternion(rest).normalize(),
        animated: bone.quaternion.clone(),
      };
    });
    const [upper, fore] = this.joints;
    this.restBend = new Vector3().crossVectors(upper.direction, fore.direction).normalize();
    this.upper = new Vector3(-0.55, -0.65, 0.52).normalize();
    this.fore = new Vector3();
    this.bend = new Vector3();
    this.direction = new Vector3();
    this.palm = new Vector3();
    this.wanted = new Vector3();
    this.cross = new Vector3();
    this.aim = new Quaternion();
    this.twist = new Quaternion();
    this.target = new Quaternion();
    this.parent = new Quaternion();
    this.world = new Quaternion();
    this.weight = 0;
    this.phase = 0;
    this.applied = false;
  }

  restore() {
    if (this.applied) {
      this.joints.forEach(({ bone, animated }) => bone.quaternion.copy(animated));
      this.applied = false;
    }
  }

  step(dt, ready, reduced) {
    this.weight = damp(this.weight, ready ? 1 : 0, ready ? 5 : 9, dt);
    if (this.weight < 1e-4) {
      this.weight = 0;
      this.phase = 0;
    }
    if (ready && this.weight > 0.8 && !reduced) {
      this.phase += dt * Math.PI * 2 * 1.1;
    }
  }

  apply() {
    if (!this.weight) {
      return;
    }
    this.model.getWorldQuaternion(this.world);
    const wave = Math.sin(this.phase) * 0.2 * smoothstep(this.weight, 0.8, 0.99);
    this.fore.set(-0.08 + wave * 0.5, 0.94, 0.33).normalize();
    this.bend.crossVectors(this.upper, this.fore).normalize();
    this.joints.forEach(({ bone, rest, direction, animated }, i) => {
      animated.copy(bone.quaternion);
      if (i === 0) {
        this.direction.copy(this.upper);
      } else if (i === 1) {
        this.direction.copy(this.fore);
      } else {
        this.direction.set(-0.06 + wave, 0.97, 0.22).normalize();
      }
      this.aim.setFromUnitVectors(direction, this.direction);
      this.target.copy(this.aim).multiply(rest);
      this.palm
        .copy(this.restBend)
        .addScaledVector(direction, -this.restBend.dot(direction))
        .normalize()
        .applyQuaternion(this.aim);
      this.wanted
        .copy(this.bend)
        .addScaledVector(this.direction, -this.bend.dot(this.direction))
        .normalize();
      const angle = Math.atan2(
        this.direction.dot(this.cross.crossVectors(this.palm, this.wanted)),
        this.palm.dot(this.wanted),
      );
      this.target.premultiply(this.twist.setFromAxisAngle(this.direction, angle));
      bone.parent.getWorldQuaternion(this.parent).invert();
      this.target.premultiply(this.world).premultiply(this.parent);
      bone.quaternion.slerp(this.target, this.weight);
      bone.updateWorldMatrix(false, true);
    });
    this.applied = true;
  }
}

const disposeModel = root =>
  root.traverse(node => {
    if (!node.isMesh) {
      return;
    }
    node.geometry.dispose();
    if (node.skeleton) {
      node.skeleton.dispose();
    }
    [].concat(node.material).forEach(material => {
      Object.values(material).forEach(value => value && value.isTexture && value.dispose());
      material.dispose();
    });
  });

const createGlobeScene = async (canvas, { base, lite, reducedMotion, onRadius, onLeap }) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [world, courier, ground] = await Promise.all([
    loader.loadAsync(`${base}/world.glb`),
    loader.loadAsync(`${base}/runner.glb`),
    fetch(`${base}/surface.json`).then(response => {
      if (!response.ok) {
        throw new Error(`surface.json: ${response.status}`);
      }
      return response.json();
    }),
  ]);

  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: lite ? 'low-power' : 'high-performance',
  });
  const maxRatio = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2);
  const minRatio = Math.min(maxRatio, 1); // below that it looks blurry
  let ratio = maxRatio;
  renderer.setPixelRatio(ratio);

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  camera.position.z = 9;
  scene.add(new AmbientLight(0xffffff, 0.9), new HemisphereLight(0xf1f5ff, 0x8aabc5, 1.4));
  const sun = new DirectionalLight(0xfff8f1, 2.6);
  sun.position.set(-3, 5, 5);
  const rim = new DirectionalLight(0xc5deff, 1.8);
  rim.position.set(3, 2, -2);
  // The light of the disk on him and on the Moon. Always there, so that no
  // material has to be built again when it comes on.
  const glow = new DirectionalLight(0xff9a4d, 0);
  glow.position.set(3, -3.4, 1.5);
  scene.add(sun, rim, glow);

  const stage = new Group();
  const planet = new Group();
  const runner = new Group();
  const facing = new Group();
  const lean = new Group();
  scene.add(stage);
  stage.add(planet, runner);
  runner.add(facing);
  facing.add(lean);
  facing.rotation.y = Math.PI / 2;

  planet.scale.setScalar(PLANET);
  planet.add(world.scene);
  const surfaces = [];
  world.scene.traverse(node => {
    if (node.isMesh) {
      const { material } = node;
      material.side = FrontSide;
      surfaces.push({ material, color: material.color.clone() });
      material.metalness = 0;
      material.roughness = 0.86;
      if (material.normalScale) {
        material.normalScale.setScalar(0.65);
      }
      if (material.map) {
        material.map.anisotropy = 4;
      }
    }
  });

  const hole = createBlackHole();
  stage.add(hole.mesh);
  const moon = createMoon();
  moon.mesh.scale.setScalar(MOON);
  stage.add(moon.mesh);

  const model = courier.scene;
  lean.scale.setScalar(RUNNER);
  lean.add(model);
  model.traverse(node => {
    if (node.isSkinnedMesh) {
      node.frustumCulled = false; // its bounds do not follow the bones
    }
  });
  const mixer = new AnimationMixer(model);
  const greeting = new Greeting(model);
  const idle = mixer.clipAction(makeIdle(model)).play();
  const clip = courier.animations.find(({ duration }) => duration > 0.3);
  const run = mixer.clipAction(clip).play();
  run.setEffectiveTimeScale(0);
  run.setEffectiveWeight(0);
  idle.paused = reducedMotion;

  const orientation = new Quaternion().setFromEuler(new Euler(0.1, 0.5, 0));
  const spin = new Vector3();
  const delta = new Quaternion();
  const inverse = new Quaternion();
  const here = new Vector3(0, 1, 0); // where he stands, on the planet
  const goal = new Vector3(0, 1, 0); // the top of the planet, on the planet
  const velocity = new Vector3();
  const pull = new Vector3();
  const normal = new Vector3(0, 1, 0);
  const perch = new Vector3();
  const local = new Vector3();
  here.applyQuaternion(inverse.copy(orientation).invert());

  const drag = { active: false, x: 0, y: 0 }; // turn still to be done, in radians
  let yaw = 0;
  let pitch = 0;
  let route = 0;
  let sinceTouch = 10;
  let halted = false;
  let haltedFor = 0;
  let heading = 0;
  let turnSpeed = 0;
  let activity = 0;
  let radius = PLANET * groundRadius(ground, here);
  let frame = 0;
  let last = 0;
  let settled = 0;
  let disposed = false;
  let running = false;
  let reduced = reducedMotion;
  let paused = false;
  let collapsing = false;
  let collapse = 0; // seconds into the collapse; it runs backwards to undo it
  let zoom = 1;

  // The planet shrinks faster and faster, goes dark as light loses energy
  // climbing out, and leaves the hole behind, whose disk then opens.
  const squeeze = dt => {
    const end = collapsing ? COLLAPSE : 0;
    const before = collapse;
    if (reduced) {
      collapse = end;
    } else {
      collapse = collapsing ? Math.min(end, collapse + dt) : Math.max(end, collapse - 1.6 * dt);
    }
    if (collapse !== before) {
      const crushed = Math.min(collapse / SQUEEZE, 1) ** 3;
      planet.visible = collapse < SQUEEZE;
      planet.scale.setScalar(PLANET * (1 - 0.82 * crushed));
      const light = 1 - smoothstep(collapse, SQUEEZE - 0.45, SQUEEZE - 0.1);
      surfaces.forEach(({ material, color }) => material.color.copy(color).multiplyScalar(light));
      hole.grow(
        smoothstep(collapse, SQUEEZE - 0.4, SQUEEZE + 0.1),
        smoothstep(collapse, SQUEEZE - 0.1, COLLAPSE),
      );
      glow.intensity = 2.6 * hole.uniforms.uDisk.value;
      moon.mesh.visible = collapse > 0;
      moon.mesh.position.copy(LANDING);
      moon.mesh.position.x -= 4 * (1 - smoothstep(collapse, -0.5, 1.1));
      onLeap(leapAt(collapse));
      onRadius(EARTH * (HORIZON / EARTH) ** crushed);
    }
    if (hole.mesh.visible) {
      const { uTime, uTilt, uRoll } = hole.uniforms;
      if (!paused && !reduced) {
        uTime.value += dt;
      }
      const back = drag.active ? 0 : 0.9;
      uTilt.value = clamp(damp(uTilt.value + pitch * 0.7 * dt, TILT, back, dt), 0.04, 1.3);
      uRoll.value = clamp(damp(uRoll.value - yaw * 0.4 * dt, ROLL, back, dt), -0.8, 0.8);
    }
  };

  const step = dt => {
    sinceTouch += dt;
    const roaming = !halted && !reduced && !drag.active && sinceTouch > 1.6;
    const braking = halted && sinceTouch > 1.6; // a push still turns it while he stands
    if (drag.active) {
      yaw += (90 * drag.x - 18 * yaw) * dt;
      pitch += (70 * drag.y - 17 * pitch) * dt;
    } else {
      if (roaming) {
        route += ROAM * dt;
      }
      yaw = damp(yaw, roaming ? -ROAM * Math.cos(route) : 0, braking ? 9 : 4, dt);
      pitch = damp(pitch, roaming ? ROAM * Math.sin(route) : 0, braking ? 9 : 5, dt);
    }
    yaw = clamp(yaw, -1.6, 1.6);
    pitch = clamp(pitch, -0.8, 0.8);
    drag.x -= yaw * dt;
    drag.y -= pitch * dt;
    spin.set(pitch, yaw * 0.45, -yaw);
    const speed = spin.length();
    if (speed > 1e-6) {
      orientation
        .premultiply(delta.setFromAxisAngle(spin.multiplyScalar(1 / speed), speed * dt))
        .normalize();
      // The same speed under his feet, so the smaller Moon turns faster.
      moon.mesh.quaternion
        .premultiply(delta.setFromAxisAngle(spin, (speed * dt * PLANET) / MOON))
        .normalize();
    }

    // He runs after the top of the planet, as if on a spring.
    goal.copy(UP).applyQuaternion(inverse.copy(orientation).invert());
    const cosine = clamp(here.dot(goal), -1, 1);
    pull.copy(goal).addScaledVector(here, -cosine);
    if (pull.lengthSq() > 1e-12) {
      pull.normalize().multiplyScalar(Math.acos(cosine));
    }
    velocity.addScaledVector(pull, (reduced ? 110 : 48) * dt);
    velocity.multiplyScalar(Math.exp(-(reduced ? 21 : 11) * dt));
    velocity.addScaledVector(here, -velocity.dot(here));
    here.addScaledVector(velocity, dt).normalize();
  };

  const animate = dt => {
    const pace = velocity.length();
    activity = damp(activity, smoothstep(pace, 0.012, 0.06), 9, dt);
    planet.quaternion.copy(orientation);
    normal.copy(here).applyQuaternion(orientation);
    const crushed = Math.min(collapse / SQUEEZE, 1) ** 3;
    radius = damp(radius, groundRadius(ground, here) * PLANET + 0.008, 25, dt);
    runner.position.copy(normal).multiplyScalar(radius * (1 - 0.82 * crushed));
    // As the planet shrinks he leaps to the Moon, and back when it returns.
    const leap = leapAt(collapse);
    if (leap > 0) {
      local.copy(normal).applyQuaternion(inverse.copy(moon.mesh.quaternion).invert());
      perch.copy(normal).multiplyScalar(MOON * moonRadius(local) + 0.008);
      runner.position.lerp(perch.add(moon.mesh.position), leap);
      runner.position.y += 1.2 * leap * (1 - leap);
    }
    runner.quaternion.setFromUnitVectors(UP, normal);
    if (pace > 0.012) {
      local
        .copy(velocity)
        .applyQuaternion(orientation)
        .applyQuaternion(inverse.copy(runner.quaternion).invert());
      heading = Math.atan2(local.x, local.z);
    }

    // Halted, he turns to the visitor and waves once he faces them.
    const facingVisitor = halted && activity < 0.1;
    const turn = wrap((facingVisitor ? 0 : heading) - facing.rotation.y);
    if (facingVisitor) {
      turnSpeed += clamp(26 * turn - 9.5 * turnSpeed, -14, 14) * dt;
      turnSpeed = clamp(turnSpeed, -4, 4);
    } else {
      turnSpeed = (turn * (1 - Math.exp(-12 * dt))) / dt;
    }
    facing.rotation.y += turnSpeed * dt;
    haltedFor = halted ? haltedFor + dt : 0;
    greeting.step(dt, facingVisitor && haltedFor < 5 && Math.abs(turn) < 0.3, reduced);
    lean.rotation.x = damp(lean.rotation.x, Math.min(pace * 0.065, 0.09), 9, dt);

    const turning = facingVisitor && !reduced ? smoothstep(Math.abs(turnSpeed), 0.1, 1.4) : 0;
    const moving = Math.max(activity, turning * 0.3) * (1 - greeting.weight);
    run.setEffectiveWeight(moving);
    idle.setEffectiveWeight(1 - moving);
    const tempo = Math.max(((pace * PLANET) / GAIT) * clip.duration, turning * 0.72);
    run.setEffectiveTimeScale(damp(run.timeScale, tempo, 10, dt));
    greeting.restore();
    mixer.update(dt);
    model.updateWorldMatrix(true, true);
    greeting.apply();
  };

  const advance = elapsed => {
    const count = Math.max(1, Math.ceil(elapsed / STEP));
    for (let i = 0; i < count; i++) {
      step(elapsed / count);
    }
    squeeze(elapsed);
    animate(elapsed);
    renderer.render(scene, camera);
  };

  // Drops the resolution when the device cannot keep up.
  const sample = { skip: 40, time: 0, frames: 0 };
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
    if (sample.time / sample.frames > 1 / 48) {
      if (hole.mesh.visible && hole.uniforms.uRays.value > 1) {
        hole.lighten();
        sample.skip = 20;
      } else if (ratio > minRatio) {
        ratio = Math.max(minRatio, ratio - 0.25);
        renderer.setPixelRatio(ratio);
        hole.lighten(); // fewer pixels must not bring the extra rays back
        hole.sharpen(zoom * ratio);
        sample.skip = 20;
      }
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
    advance(clamp(elapsed, 0.001, 0.1));
    // Paused, or with reduced motion, stop drawing once it is all at rest.
    const { uTilt, uRoll } = hole.uniforms;
    const level =
      !hole.mesh.visible ||
      (Math.abs(uTilt.value - TILT) < 0.003 && Math.abs(uRoll.value - ROLL) < 0.003);
    const still =
      collapse === (collapsing ? COLLAPSE : 0) &&
      level &&
      !drag.active &&
      velocity.length() < 0.004 &&
      Math.abs(turnSpeed) < 0.01;
    const quiet = (reduced && !halted) || haltedFor > 5;
    settled = quiet && still && !greeting.weight ? settled + elapsed : 0;
    if (settled > 1.2) {
      running = false;
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  // Built ahead, without blocking, so that nothing stalls on the first press.
  const built = Promise.all(
    [hole, moon].map(({ mesh }) => renderer.compileAsync(mesh, camera, scene)),
  );

  let wanted = false;
  const start = () => {
    wanted = true;
    if (!running && !disposed) {
      running = true;
      last = 0;
      settled = 0;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(loop);
    }
  };
  const wake = () => wanted && start();

  return {
    start,
    stop() {
      wanted = false;
      running = false;
      cancelAnimationFrame(frame);
    },
    // Returns how far from the top his head is, in pixels, and how far he moves
    // to the left and down when he is on the Moon.
    resize(width, height) {
      // The whole planet and the runner on it, with room for the buttons below
      // on narrow screens.
      const below = width < 520 ? 64 : 14;
      const above = width < 520 ? 60 : 14;
      zoom = Math.min(width / (2 * REACH + 0.2), (height - above - below) / (HEAD + REACH));
      camera.right = width / zoom / 2;
      camera.left = -camera.right;
      camera.top = height / zoom / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      stage.position.y = camera.bottom + below / zoom + REACH;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      hole.sharpen(zoom * ratio);
      renderer.render(scene, camera);
      wake();
      return {
        head: height - below - (HEAD + REACH) * zoom,
        aside: -LANDING.x * zoom,
        drop: (PLANET - LANDING.y - MOON) * zoom,
        // The disc the planet fills, for the finger to grab.
        disc: { size: 2 * REACH * zoom, bottom: below },
      };
    },
    halt(value) {
      halted = value;
      if (!value) {
        sinceTouch = 10;
      }
      wake();
    },
    pause(value) {
      paused = value;
      wake();
    },
    // Squeezes the planet into a black hole, or brings it back.
    collapse(value) {
      collapsing = value;
      sample.skip = 20;
      wake();
    },
    // Waves again even if he was already standing still.
    wave() {
      haltedFor = 0;
      wake();
    },
    grab() {
      drag.active = true;
      drag.x = 0;
      drag.y = 0;
      wake();
    },
    turn(x, y) {
      drag.x = clamp(drag.x + x, -0.5, 0.5);
      drag.y = clamp(drag.y + y, -0.4, 0.4);
    },
    release() {
      drag.active = false;
      sinceTouch = 0;
    },
    nudge(direction) {
      yaw += direction * 0.65;
      sinceTouch = 0;
      wake();
    },
    setReducedMotion(value) {
      reduced = value;
      idle.paused = value;
      wake();
    },
    dispose() {
      disposed = true;
      running = false;
      cancelAnimationFrame(frame);
      mixer.stopAllAction();
      disposeModel(world.scene);
      disposeModel(model);
      // three keeps asking whether these are built, and fails if they are gone.
      built.finally(() => {
        hole.dispose();
        moon.dispose();
        renderer.dispose();
      });
    },
  };
};

export default createGlobeScene;
