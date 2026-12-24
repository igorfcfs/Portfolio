/*
 * The black hole the planet turns into (Languages section), also on the 404 page.
 *
 * Every pixel follows its ray of light back through the curved space around a
 * black hole that does not spin (Schwarzschild), so the dark disk, the thin ring
 * of light and the far side of the disk seen above and below come out of the
 * math instead of being drawn. Lengths are in horizon radii: the glowing disk
 * starts at 3, the last stable orbit. Its side that turns towards the viewer is
 * brighter (Doppler effect).
 *
 * The heavy part is written once, inside loops: the Windows compiler copies
 * every call, and copies made the glass cube take 17 seconds to build.
 */
import {
  AddEquation,
  CustomBlending,
  GLSL3,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  RawShaderMaterial,
} from 'three';

const HORIZON = 0.23; // in world units
const SPAN = 10.5; // half the picture, in horizon radii

const vertexShader = /* glsl */ `
in vec3 position;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
out vec2 vPlace;

void main() {
  vPlace = position.xy * ${SPAN.toFixed(1)};
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = /* glsl */ `
precision highp float;
precision highp int;

in vec2 vPlace;
out vec4 fragColor;

uniform float uTime;
uniform float uTilt;
uniform float uRoll;
uniform float uDisk;
uniform float uPixel;
uniform int uRays;

const float INNER = 3.0;
const float OUTER = 8.6;
const float TURN = 6.2831853;
const float CYCLE = 14.0;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// smooth noise that repeats every "around" steps of the second coordinate
float noise(vec2 p, float around) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  f = f * f * (3.0 - 2.0 * f);
  float y0 = mod(cell.y, around);
  float y1 = mod(cell.y + 1.0, around);
  return mix(
    mix(hash(vec2(cell.x, y0)), hash(vec2(cell.x + 1.0, y0)), f.x),
    mix(hash(vec2(cell.x, y1)), hash(vec2(cell.x + 1.0, y1)), f.x),
    f.y
  );
}

// the gas where a ray crosses the disk (premultiplied)
vec4 gas(vec3 p, vec3 ray) {
  float r = length(p.xz);
  float shape = smoothstep(INNER, INNER + 0.5, r) * (1.0 - smoothstep(mix(INNER, OUTER - 3.6, uDisk), mix(INNER + 0.1, OUTER, uDisk), r));
  if (shape <= 0.0) return vec4(0.0);
  float angle = atan(p.z, p.x) / TURN;
  float speed = 0.9 * pow(INNER / r, 1.5);
  // inner gas laps the outer gas, which would wind the pattern up for ever: two
  // copies start over in turns, each while the other one shows
  float streaks = 0.0;
  for (int i = 0; i < 2; i++) {
    float phase = fract(uTime / CYCLE + 0.5 * float(i));
    float place = angle - speed * (phase - 0.5) * CYCLE / TURN;
    float seed = 31.0 * float(i);
    float n = 0.6 * noise(vec2(r * 5.0 + seed, place * 10.0), 10.0) + 0.4 * noise(vec2(r * 13.0 + seed, place * 22.0), 22.0);
    streaks += n * (1.0 - abs(2.0 * phase - 1.0));
  }
  // light from gas that comes closer is brighter and bluer
  float beta = sqrt(0.5 / (r - 1.0));
  vec3 flow = vec3(-p.z, 0.0, p.x) / r;
  float shift = sqrt(1.0 - 1.5 / r) / (1.0 + beta * dot(flow, ray));
  float heat = pow(INNER / r, 0.75) * shift;
  vec3 color = mix(vec3(1.0, 0.24, 0.05), vec3(1.0, 0.62, 0.24), smoothstep(0.25, 0.6, heat));
  color = mix(color, vec3(1.0, 0.95, 0.88), smoothstep(0.55, 1.05, heat));
  float light = 2.6 * pow(heat, 2.2) * (0.35 + 1.1 * streaks);
  float cover = shape * clamp(0.35 + 0.9 * streaks, 0.0, 0.94);
  return vec4(color * light * cover, cover);
}

void main() {
  vec2 roll = vec2(cos(uRoll), sin(uRoll));
  vec2 tilt = vec2(cos(uTilt), sin(uTilt));
  vec4 sum = vec4(0.0);
  vec2 offset = uRays > 1 ? vec2(-0.125, -0.375) : vec2(0.0);
  for (int k = 0; k < uRays; k++) {
    vec2 at = vPlace + offset * uPixel;
    offset = vec2(-offset.y, offset.x);
    at = vec2(roll.x * at.x + roll.y * at.y, roll.x * at.y - roll.y * at.x);
    // parallel rays, seen from slightly above the disk
    vec3 p = vec3(at.x, tilt.x * at.y + tilt.y * 14.0, tilt.x * 14.0 - tilt.y * at.y);
    vec3 v = vec3(0.0, -tilt.y, -tilt.x);
    vec3 around = cross(p, v);
    float pull = -1.5 * dot(around, around);
    vec4 seen = vec4(0.0);
    float r = length(p);
    for (int i = 0; i < 90; i++) {
      float h = clamp(0.14 * (r - 0.6), 0.03, 1.1);
      float r2 = r * r;
      vec3 middle = v + p * (pull / (r2 * r2 * r)) * (0.5 * h);
      vec3 next = p + middle * h;
      float rn = length(next);
      r2 = rn * rn;
      v = middle + next * (pull / (r2 * r2 * rn)) * (0.5 * h);
      if (p.y * next.y < 0.0) {
        vec4 hit = gas(mix(p, next, p.y / (p.y - next.y)), normalize(middle));
        seen += (1.0 - seen.a) * hit;
      }
      bool leaving = rn > r;
      p = next;
      r = rn;
      if (r < 1.0) {
        seen.a = 1.0;
        break;
      }
      if (seen.a > 0.99 || (leaving && r > 9.5)) break;
    }
    sum += seen;
  }
  sum /= float(uRays);
  // a soft glow around it, gone before the edge of the picture
  float far = length(vPlace);
  float fade = 1.0 - smoothstep(5.0, ${SPAN.toFixed(1)}, far);
  sum.rgb += (1.0 - sum.a) * uDisk * vec3(1.0, 0.45, 0.16) * 0.64 * exp(-0.42 * far) * fade;
  vec3 color = pow(1.0 - exp(-1.25 * sum.rgb), vec3(0.8));
  fragColor = vec4(color, max(sum.a, max(color.r, max(color.g, color.b))));
}
`;

const createBlackHole = () => {
  const uniforms = {
    uTime: { value: 0 },
    uTilt: { value: 0.17 },
    uRoll: { value: 0.12 },
    uDisk: { value: 0 },
    uPixel: { value: 0.05 },
    uRays: { value: 1 },
  };
  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.visible = false;
  let light = false;

  return {
    mesh,
    uniforms,
    // Size from 0 to 1. The dark disk comes first and the gas opens after it.
    grow(size, disk) {
      mesh.visible = size > 0.001;
      mesh.scale.setScalar(Math.max(size, 0.001) * SPAN * HORIZON);
      uniforms.uDisk.value = disk;
    },
    // Screen pixels per world unit. Coarse screens get four rays per pixel.
    sharpen(pixels) {
      uniforms.uPixel.value = 1 / (pixels * HORIZON);
      uniforms.uRays.value = pixels < 130 && !light ? 4 : 1;
    },
    // One ray per pixel, for devices that cannot keep up.
    lighten() {
      light = true;
      uniforms.uRays.value = 1;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
};

export default createBlackHole;
