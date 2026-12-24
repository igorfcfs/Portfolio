/*
 * Shaders of the glass cube (Contact section), from "Glass Cube" by vilqor,
 * https://21st.dev/@vilqor/components/glass-cube
 * Changed here: the room is only seen through the glass. Around the cube and
 * the pedestal the picture is transparent, so they stand on the page itself.
 */

// shared by the picture and the light on the pedestal: the eight small cubes, a turning half, the light inside
const CUBE = /* glsl */ `
uniform vec3 uCube;
uniform mat3 uOrient;
uniform mat3 uTurn; // from the cube's frame to the turning half's own (the same frame at rest)
uniform vec3 uAxis; // the axis it turns around, zero at rest
uniform float uSide; // which half turns: -1 or 1, zero at rest
uniform vec3 uGlass;
uniform vec3 uLight;
uniform vec3 uGlowColors[8];
uniform float uGlowSize;

const float PITCH = 0.96;
const float HALF = 0.45;
const float ROUND = 0.04;
const float REACH = 1.59;
const float IOR = 1.5;

vec3 toCube(vec3 p) { return transpose(uOrient) * (p - uCube); }
vec3 toCubeDir(vec3 d) { return transpose(uOrient) * d; }
vec3 fromCube(vec3 p) { return uOrient * p + uCube; }
vec3 fromCubeDir(vec3 d) { return uOrient * d; }

float roundedBox(vec3 p) {
  vec3 q = abs(p) - vec3(HALF - ROUND);
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - ROUND;
}

vec3 boxNormal(vec3 p) {
  vec3 q = abs(p) - vec3(HALF - ROUND);
  vec3 m = max(q, 0.0);
  if (dot(m, m) > 1e-12) return normalize(m) * sign(p);
  if (q.x > q.y && q.x > q.z) return vec3(sign(p.x), 0.0, 0.0);
  return q.y > q.z ? vec3(0.0, sign(p.y), 0.0) : vec3(0.0, 0.0, sign(p.z));
}

vec3 halfCell(vec3 q) {
  return vec3(q.x < 0.0 ? -0.5 : 0.5, q.y < 0.0 ? -0.5 : 0.5, q.z < 0.0 ? -0.5 : 0.5);
}

// the nearest small cube's own frame at q, and whether it belongs to the turning half
vec3 ownFrame(vec3 q, out bool turned) {
  vec3 local = q - mix(halfCell(q), vec3(-0.5 * uSide), uAxis) * PITCH;
  vec3 r = uTurn * q;
  vec3 other = r - mix(halfCell(r), vec3(0.5 * uSide), uAxis) * PITCH;
  turned = uSide != 0.0 && roundedBox(other) < roundedBox(local);
  return turned ? other : local;
}

vec3 cubeToOwn(vec3 v, bool turned) { return turned ? uTurn * v : v; }
vec3 ownToCube(vec3 v, bool turned) { return turned ? v * uTurn : v; }

// from inside a small cube (own frame) along d to its surface, as a plain box
float boxExit(vec3 l, vec3 d) {
  vec3 side = vec3(d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0);
  vec3 t = (HALF - l * side) / max(abs(d), vec3(1e-6));
  return max(min(t.x, min(t.y, t.z)), 0.0);
}

// where a ray from outside enters one small cube (own frame): the box exactly, the rounded edges by a few steps
float enterCube(vec3 o, vec3 d) {
  vec3 side = vec3(d.x < 0.0 ? -1.0 : 1.0, d.y < 0.0 ? -1.0 : 1.0, d.z < 0.0 ? -1.0 : 1.0);
  vec3 slow = max(abs(d), vec3(1e-6));
  vec3 near = (-HALF - o * side) / slow;
  vec3 far = (HALF - o * side) / slow;
  float enter = max(near.x, max(near.y, near.z));
  float leave = min(far.x, min(far.y, far.z));
  if (enter > leave || enter <= 0.0) return -1.0;
  vec3 p = abs(o + d * enter) - (HALF - ROUND);
  if ((p.x > 0.0 ? 1 : 0) + (p.y > 0.0 ? 1 : 0) + (p.z > 0.0 ? 1 : 0) < 2) return enter;
  float t = enter;
  for (int i = 0; i < 8; i++) {
    float s = roundedBox(o + d * t);
    if (s < 0.0002) return t;
    t += s;
    if (t > leave) return -1.0;
  }
  return t;
}

vec3 cellAt(int i) {
  return vec3(float(i >> 2), float((i >> 1) & 1), float(i & 1)) - 0.5;
}

// the distance to the first small cube along a ray (cube frame), or -1
float hitCube(vec3 o, vec3 d) {
  float b = dot(o, d);
  if (b * b - dot(o, o) + REACH * REACH < 0.0) return -1.0;
  vec3 turnedO = uTurn * o;
  vec3 turnedD = uTurn * d;
  float best = 1e9;
  for (int i = 0; i < 8; i++) {
    vec3 cell = cellAt(i);
    bool turning = dot(cell, uAxis) * uSide > 0.0;
    float t = enterCube((turning ? turnedO : o) - cell * PITCH, turning ? turnedD : d);
    if (t > 0.0 && t < best) best = t;
  }
  return best < 1e8 ? best : -1.0;
}

vec3 glowPlace(int i) {
  return cellAt(i) * PITCH;
}

// the light inside: a soft glow in each of the eight places, which stay put while a half turns through them
vec3 innerLight(vec3 s) {
  vec3 e = vec3(0.0);
  float k = 0.5 / (uGlowSize * uGlowSize);
  for (int i = 0; i < 8; i++) {
    vec3 d = s - glowPlace(i);
    e += uGlowColors[i] * exp(-dot(d, d) * k);
  }
  return e;
}
`;

// the round pedestal, drawn analytically
const STAGE = /* glsl */ `
const float STAGE_TOP = -1.06;
const float STAGE_SHOULDER = STAGE_TOP - 0.05;
const float STAGE_HEEL = STAGE_TOP - 0.55;
const float STAGE_BOTTOM = STAGE_TOP - 0.575;
const float STAGE_RADIUS = 2.42;
const float STAGE_TOP_RADIUS = 2.354;
const float STAGE_BOTTOM_RADIUS = 2.384;
const float STAGE_FLOOR = STAGE_BOTTOM - 0.004;

uniform vec3 uStageLow;
uniform vec3 uStageHigh;
uniform vec3 uStageLine;
uniform vec3 uStageShade;

vec3 stageTopLight(vec3 p, vec3 color);

struct StageHit {
  float depth;
  vec3 normal;
  bool isTop;
};

void stageDisk(vec3 origin, vec3 direction, float height, float radius, bool top, inout StageHit hit) {
  if (abs(direction.y) < 0.00001) return;
  float t = (height - origin.y) / direction.y;
  if (t <= 0.0 || t >= hit.depth) return;
  vec2 point = origin.xz + t * direction.xz;
  if (dot(point, point) > radius * radius) return;
  hit = StageHit(t, vec3(0.0, top ? 1.0 : -1.0, 0.0), top);
}

void stageSideHit(vec3 origin, vec3 direction, float t, vec2 heights, float slope, inout StageHit hit) {
  if (t <= 0.0 || t >= hit.depth) return;
  vec3 p = origin + t * direction;
  if (p.y < heights.x || p.y > heights.y) return;
  vec2 outward = normalize(p.xz);
  hit = StageHit(t, normalize(vec3(outward.x, -slope, outward.y)), false);
}

void stageSide(vec3 origin, vec3 direction, vec2 heights, vec2 radii, inout StageHit hit) {
  float slope = (radii.y - radii.x) / (heights.y - heights.x);
  float base = radii.x + slope * (origin.y - heights.x);
  float change = slope * direction.y;
  float a = dot(direction.xz, direction.xz) - change * change;
  float b = dot(origin.xz, direction.xz) - base * change;
  float c = dot(origin.xz, origin.xz) - base * base;
  if (abs(a) < 0.00001) {
    if (abs(b) > 0.00001) stageSideHit(origin, direction, -0.5 * c / b, heights, slope, hit);
    return;
  }
  float discriminant = b * b - a * c;
  if (discriminant < 0.0) return;
  float radical = sqrt(discriminant);
  float root = 1.0 / a;
  stageSideHit(origin, direction, (-b - radical) * root, heights, slope, hit);
  stageSideHit(origin, direction, (-b + radical) * root, heights, slope, hit);
}

float stageBand(float distance, float halfWidth) {
  return 1.0 - smoothstep(0.28 * halfWidth, halfWidth, abs(distance));
}

vec3 stageFinish(vec3 p, vec3 normal, bool top) {
  const vec3 light = vec3(-0.48, 0.77, 0.42);
  float key = max(dot(normal, light), 0.0);
  float sky = max(normal.y, 0.0);
  float fill = clamp(0.80 - 0.12 * p.x + 0.03 * p.z, 0.34, 1.0);
  float lit = clamp(0.52 * key + 0.36 * sky + 0.22 * fill, 0.0, 1.0);
  vec3 color = mix(uStageLow, uStageHigh, lit);
  float foot = 1.0 - smoothstep(STAGE_BOTTOM, STAGE_HEEL + 0.034, p.y);
  color = mix(color, color * uStageShade, foot * 0.34);
  if (top) {
    float radius = length(p.xz);
    float groove = stageBand(radius - 2.249, 0.021);
    float outerLip = stageBand(radius - 2.270, 0.014);
    float axial = min(abs(p.x), abs(p.z));
    float ticks = stageBand(axial, 0.036) * smoothstep(2.065, 2.095, radius) * (1.0 - smoothstep(2.214, 2.245, radius));
    float indexSpan = step(0.0, p.z) * smoothstep(0.32, 0.37, p.x) * (1.0 - smoothstep(0.82, 0.87, p.x));
    float indexMark = stageBand(radius - 2.113, 0.056) * indexSpan;
    float indexLip = stageBand(radius - 2.155, 0.026) * indexSpan;
    color = mix(color, mix(uStageHigh, vec3(1.0), 0.45), 0.55 * outerLip + 0.28 * indexLip);
    color = mix(color, uStageLine, 0.20 * groove + 0.42 * ticks + 0.58 * indexMark);
    color = stageTopLight(p, color);
  }
  return color;
}

vec4 stageFloorShadow(vec3 origin, vec3 direction, out float depth) {
  depth = 100.0;
  if (direction.y >= -0.00001) return vec4(0.0);
  float t = (STAGE_FLOOR - origin.y) / direction.y;
  if (t <= 0.0) return vec4(0.0);
  vec2 p = origin.xz + t * direction.xz;
  float radius = length(p - vec2(0.18, -0.15));
  float skirt = 1.0 - smoothstep(2.24, 3.14, radius);
  float contact = 1.0 - smoothstep(2.40, 2.63, length(p));
  float alpha = 0.25 * skirt + 0.18 * contact;
  if (alpha <= 0.0) return vec4(0.0);
  depth = t;
  return vec4(uStageLine * 0.62 * alpha, alpha);
}

vec4 renderStage(vec3 origin, vec3 direction, out float depth) {
  StageHit hit = StageHit(100.0, vec3(0.0), false);
  stageDisk(origin, direction, STAGE_TOP, STAGE_TOP_RADIUS, true, hit);
  stageDisk(origin, direction, STAGE_BOTTOM, STAGE_BOTTOM_RADIUS, false, hit);
  stageSide(origin, direction, vec2(STAGE_SHOULDER, STAGE_TOP), vec2(STAGE_RADIUS, STAGE_TOP_RADIUS), hit);
  stageSide(origin, direction, vec2(STAGE_HEEL, STAGE_SHOULDER), vec2(STAGE_RADIUS), hit);
  stageSide(origin, direction, vec2(STAGE_BOTTOM, STAGE_HEEL), vec2(STAGE_BOTTOM_RADIUS, STAGE_RADIUS), hit);
  depth = hit.depth;
  if (depth < 100.0) return vec4(stageFinish(origin + direction * depth, hit.normal, hit.isTop), 1.0);
  return stageFloorShadow(origin, direction, depth);
}
`;

// the picture: room, pedestal, floor and the glass; two passes (the second smooths the edges)
export const VIEW = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

in vec2 vUv;
out vec4 fragColor;

uniform float uAspect;
uniform float uViewHeight;
uniform float uCameraDistance;
uniform float uYaw;
uniform float uPitch;
uniform vec3 uLookAt;
uniform sampler2D uFloorLight;
uniform float uLightExtent;
uniform float uLightScale;
uniform int uPass;
uniform int uRays;
uniform sampler2D uDrawn;
uniform float uDark;
uniform vec3 uBackLow;
uniform vec3 uBackHigh;
uniform vec3 uStudioLow;
uniform vec3 uStudioHigh;
uniform vec3 uBand;
uniform vec3 uFloorColor;
uniform float uSpill;
uniform vec3 uHalo;
uniform float uShadow;
uniform float uMilk;

${CUBE}

${STAGE}

vec3 orbit(vec3 p, vec2 yaw, vec2 pitch) {
  vec3 q = vec3(p.x, pitch.x * p.y - pitch.y * p.z, pitch.y * p.y + pitch.x * p.z);
  return vec3(yaw.x * q.x + yaw.y * q.z, q.y, yaw.x * q.z - yaw.y * q.x);
}

vec3 background(vec3 d) {
  return mix(uBackLow, uBackHigh, smoothstep(-0.35, 0.55, d.y));
}

// the studio as the glass sees it (blur softens it)
vec3 studio(vec3 r, float blur) {
  vec3 c = mix(uStudioLow, uStudioHigh, smoothstep(-0.3 - 0.3 * blur, 0.55 + 0.3 * blur, r.y));
  float band = (0.45 - 0.22 * blur) * (1.0 - smoothstep(0.0, 0.16 + 0.4 * blur, abs(r.y + 0.04)));
  c = mix(c, uBand, band * (1.0 - uDark));
  float soft = 0.2 * blur;
  float glow = smoothstep(0.93 - soft, 0.97, dot(r, normalize(vec3(-0.6, 0.6, 0.5))));
  c += mix(1.3, 0.5, uDark) * (1.0 - 0.5 * blur) * glow;
  return c;
}

float softbox(vec3 r, vec3 c, vec3 up, vec2 size, float softness) {
  float facing = dot(r, c);
  if (facing <= 0.0) return 0.0;
  vec3 side = normalize(cross(up, c));
  vec3 top = cross(c, side);
  vec2 q = abs(vec2(dot(r, side), dot(r, top)) / facing);
  vec2 inside = 1.0 - smoothstep(size - softness, size, q);
  return inside.x * inside.y;
}

// the lamps the glass mirrors: warm and cool boxes behind, a white one above, a strip in front, the sun's sparkle
vec3 lamps(vec3 r) {
  vec3 l = vec3(1.0, 0.8, 0.9) * 2.8 * softbox(r, normalize(vec3(-0.78, 0.4, -0.48)), vec3(0.0, 1.0, 0.0), vec2(0.45, 0.3), 0.1);
  l += vec3(0.74, 0.84, 1.0) * 2.4 * softbox(r, normalize(vec3(0.78, 0.4, -0.48)), vec3(0.0, 1.0, 0.0), vec2(0.45, 0.3), 0.1);
  l += vec3(1.0) * 1.8 * softbox(r, normalize(vec3(-0.2, 0.9, 0.38)), vec3(0.0, 0.0, -1.0), vec2(0.5, 0.36), 0.16);
  l += vec3(1.0, 0.92, 0.95) * 1.6 * softbox(r, normalize(vec3(0.1, 0.25, 0.97)), vec3(0.0, 1.0, 0.0), vec2(0.6, 0.1), 0.05);
  l += vec3(24.0 * pow(max(dot(r, uLight), 0.0), 1500.0));
  return l * (1.0 + 0.6 * uDark);
}

// the cube's own light on the pedestal and the floor
vec3 glowOn(vec3 p) {
  vec3 e = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec3 v = fromCube(glowPlace(i)) - p;
    float d2 = dot(v, v);
    e += uGlowColors[i] * max(v.y, 0.0) * inversesqrt(d2) / (d2 + 1.2);
  }
  return e;
}

vec3 stageTopLight(vec3 p, vec3 color) {
  vec2 uv = p.xz / (2.0 * uLightExtent) + 0.5;
  vec2 texel = 1.0 / vec2(textureSize(uFloorLight, 0));
  vec3 light = textureLod(uFloorLight, uv, 0.0).rgb * 0.4;
  light += textureLod(uFloorLight, uv + vec2(texel.x, texel.y), 0.0).rgb * 0.15;
  light += textureLod(uFloorLight, uv + vec2(-texel.x, texel.y), 0.0).rgb * 0.15;
  light += textureLod(uFloorLight, uv + vec2(texel.x, -texel.y), 0.0).rgb * 0.15;
  light += textureLod(uFloorLight, uv + vec2(-texel.x, -texel.y), 0.0).rgb * 0.15;
  float direct = mix(0.45, 0.3, uDark) * uShadow;
  return color * (1.0 - direct + direct * light * uLightScale) + glowOn(p) * uSpill;
}

// what a ray meets beside the glass: through it the whole room, straight from the camera only the pedestal, its shadow
// and the light the cube spills (premultiplied, over the page)
vec4 world(vec3 o, vec3 d, bool room, float fade) {
  float depth;
  vec4 stage = renderStage(o, d, depth);
  if (stage.a > 0.999) return stage;
  float toCubeCentre = 1.0 - dot(d, normalize(uCube - o));
  float t = d.y < -0.0001 ? (STAGE_FLOOR - o.y) / d.y : -1.0;
  vec3 p = o + d * t;
  vec3 spill = t > 0.0 ? glowOn(p) * uSpill : vec3(0.0);
  float r2 = dot(p.xz, p.xz);
  if (!room) {
    vec3 light = uHalo * exp(-180.0 * toCubeCentre) + spill * (1.0 - smoothstep(2.3, 3.1, sqrt(r2)));
    return vec4(stage.rgb + light, stage.a) * fade;
  }
  vec3 back = background(d) + uHalo * exp(-22.0 * toCubeCentre);
  vec3 ground = uFloorColor * mix(0.8, 1.0, exp(-r2 / 30.0)) + spill;
  if (t > 0.0) back = mix(ground, back, smoothstep(24.0, 90.0, t));
  return vec4(stage.rgb + (1.0 - stage.a) * back, 1.0);
}

vec3 roomInside(vec3 s, vec3 sun) {
  float depth = max(HALF - max(abs(s.x), max(abs(s.y), abs(s.z))), 0.0);
  float toSun = boxExit(s, sun);
  vec3 fill = 0.5 * pow(uGlass, vec3(depth * 1.5)) * exp(-1.1 * depth);
  vec3 lit = 0.9 * pow(uGlass, vec3(toSun * 1.5)) * exp(-1.1 * toSun);
  return (fill + lit) * mix(0.48, 0.3, uDark);
}

// the light inside one small cube at a point of its own frame: a rounded cube of light that turns with its small cube,
// in the colour of the light where that cube is
vec3 cubeGlow(vec3 l, vec3 color) {
  vec3 a = abs(l);
  a *= a;
  float r2 = pow(a.x * a.x * a.x + a.y * a.y * a.y + a.z * a.z * a.z, 1.0 / 3.0);
  return color * exp(-r2 * 0.5 / (uGlowSize * uGlowSize));
}

float edgeness(vec3 own) {
  return 1.0 - max(abs(own.x), max(abs(own.y), abs(own.z)));
}

// one ray: the glass it meets first (light inside it, what is behind bent through it, its far edges, and the lamps' gloss)
// and then what lies beyond. Both cases share one call of world(), which halves the work of building the shader.
vec4 shade(vec3 origin, vec3 direction, float fade) {
  vec3 o = toCube(origin);
  vec3 d = toCubeDir(direction);
  float t = hitCube(o, d);
  bool glass = t > 0.0;
  bool beyond = true;
  vec3 from = origin;
  vec3 along = direction;
  vec3 seen = vec3(0.0);
  vec3 through = vec3(1.0);
  vec3 r = vec3(0.0, 1.0, 0.0);
  float f = 0.0;
  if (glass) {
    vec3 p = o + d * t;
    bool turned;
    vec3 own = ownFrame(p, turned);
    vec3 ownNormal = boxNormal(own);
    vec3 n = ownToCube(ownNormal, turned);
    vec3 inside = refract(d, n, 1.0 / IOR);
    vec3 ownInside = cubeToOwn(inside, turned);
    vec3 ownSun = cubeToOwn(toCubeDir(uLight), turned);
    vec3 ownQ = own - ownNormal * 0.003;
    float chord = boxExit(ownQ, ownInside);
    vec3 glowColor = innerLight(p - ownToCube(own, turned));
    float stride = chord / 4.0;
    float scattered = 1.0 - exp(-uMilk * stride);
    vec3 pass = pow(uGlass, vec3(stride * 1.5)) * exp(-uMilk * stride);
    for (int i = 0; i < 4; i++) {
      vec3 s = ownQ + ownInside * (stride * (float(i) + 0.5));
      seen += through * (scattered * roomInside(s, ownSun) * uGlass + cubeGlow(s, glowColor) * stride);
      through *= pass;
    }
    vec3 ownFar = boxNormal(ownQ + ownInside * chord);
    vec3 nFar = ownToCube(ownFar, turned);
    vec3 leaving = refract(inside, -nFar, IOR);
    beyond = dot(leaving, leaving) > 1e-6;
    seen += through * smoothstep(0.006, 0.03, edgeness(ownFar)) * mix(uGlass, vec3(1.0), 0.5) * 0.45;
    seen += smoothstep(0.0005, 0.004, edgeness(ownNormal)) * cubeGlow(own - ownNormal * 0.12, glowColor) * 0.35;
    through *= uGlass;
    if (beyond) {
      from = fromCube(p - n * 0.003 + inside * chord + nFar * 0.004);
      along = fromCubeDir(leaving);
    } else seen += through * studio(fromCubeDir(reflect(inside, nFar)), 0.7);
    r = fromCubeDir(reflect(d, n));
    f = 0.04 + 0.96 * pow(1.0 - clamp(dot(-d, n), 0.0, 1.0), 5.0);
  }
  vec4 rest = beyond ? world(from, along, glass, fade) : vec4(0.0);
  if (!glass) return rest;
  return vec4(mix(seen + through * rest.rgb, studio(r, 0.0), f) + f * lamps(r), 1.0);
}

vec4 render(vec2 uv) {
  vec2 screen = (uv - 0.5) * vec2(uAspect, 1.0) * uViewHeight;
  screen.y += 0.0236 * uCameraDistance; // the cube and the pedestal sit in the middle, whatever the shape of the picture
  vec2 yaw = vec2(cos(uYaw), sin(uYaw));
  vec2 pitch = vec2(cos(uPitch), sin(uPitch));
  vec3 origin = orbit(vec3(0.0, 0.0, uCameraDistance), yaw, pitch) + uLookAt;
  vec3 direction = normalize(orbit(vec3(screen, 0.0), yaw, pitch) + uLookAt - origin);
  vec2 rim = smoothstep(vec2(0.0), vec2(0.12), 0.5 - abs(uv - 0.5));
  vec4 seen = shade(origin, direction, rim.x * rim.y);
  vec3 color = seen.rgb;
  color = color / (1.0 + 0.14 * max(color - 1.0, 0.0));
  color = min(color, vec3(1.0));
  // the page blends premultiplied colors: light may not be brighter than its alpha
  return vec4(color, max(seen.a, max(color.r, max(color.g, color.b))));
}

float luma(vec4 c) {
  return dot(c.rgb, vec3(0.299, 0.587, 0.114)) + 0.5 * c.a;
}

void main() {
  vec4 sum = vec4(0.0);
  vec2 texel = vec2(0.0);
  int rays = 1;
  if (uPass == 1) {
    ivec2 size = textureSize(uDrawn, 0);
    ivec2 p = ivec2(gl_FragCoord.xy);
    sum = texelFetch(uDrawn, p, 0);
    float l0 = luma(sum);
    float l1 = luma(texelFetch(uDrawn, clamp(p + ivec2(1, 0), ivec2(0), size - 1), 0));
    float l2 = luma(texelFetch(uDrawn, clamp(p - ivec2(1, 0), ivec2(0), size - 1), 0));
    float l3 = luma(texelFetch(uDrawn, clamp(p + ivec2(0, 1), ivec2(0), size - 1), 0));
    float l4 = luma(texelFetch(uDrawn, clamp(p - ivec2(0, 1), ivec2(0), size - 1), 0));
    float lo = min(l0, min(min(l1, l2), min(l3, l4)));
    float hi = max(l0, max(max(l1, l2), max(l3, l4)));
    if (hi - lo < 0.03) {
      fragColor = sum;
      return;
    }
    texel = 1.0 / vec2(size);
    rays = uRays;
  }
  // render() is written once, in a loop: each written call is a full copy for
  // the compiler, and with five of them Windows took 17 seconds to build this
  vec2 at = vec2(-0.125, -0.375);
  for (int i = 0; i < rays; i++) {
    sum += render(vUv + at * texel);
    at = vec2(-at.y, at.x);
  }
  fragColor = sum / float(uPass == 1 ? rays + 1 : 1);
}
`;

// the sun's light on the pedestal's top through the glass, a texel per spot, soft-edged
export const FLOOR = /* glsl */ `#version 300 es
precision highp float;
precision highp int;

in vec2 vUv;
out vec4 outColor;

uniform float uExtent;
uniform float uStageTop;
uniform float uScale;
uniform float uShadowTint;

${CUBE}

const int SAMPLES = 12;
const float SUN_SIZE = 0.045;
const float COLOUR = 1.7;

vec3 throughGlass(vec3 o, vec3 d) {
  vec3 tint = vec3(1.0);
  float crossed = 0.0;
  float bright = 1.0;
  for (int e = 0; e < 3; e++) {
    float t = hitCube(o, d);
    if (t < 0.0) break;
    vec3 q = o + d * t;
    bool turned;
    vec3 own = ownFrame(q, turned);
    vec3 ownD = cubeToOwn(d, turned);
    float chord = boxExit(own, ownD);
    vec3 glow = innerLight(q + d * (0.5 * chord));
    vec3 hue = glow / max(max(glow.r, glow.g), max(glow.b, 0.001));
    tint *= mix(pow(uGlass, vec3(COLOUR)), mix(vec3(1.0), hue, 0.7), uShadowTint);
    crossed += 1.0;
    bright *= mix(0.78, 0.98, smoothstep(0.2, 0.9, chord / (2.0 * HALF)));
    o = q + d * (chord + 0.006);
  }
  if (crossed < 0.5) return vec3(1.0);
  return pow(tint, vec3(1.0 / crossed)) * bright;
}

void main() {
  vec2 xz = (vUv * 2.0 - 1.0) * uExtent;
  vec3 o = toCube(vec3(xz.x, uStageTop, xz.y));
  vec3 L = uLight;
  vec3 u = normalize(cross(L, vec3(0.0, 1.0, 0.0)));
  vec3 v = cross(L, u);
  float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sum = vec3(0.0);
  for (int k = 0; k < SAMPLES; k++) {
    float r = sqrt((float(k) + 0.5) / float(SAMPLES)) * SUN_SIZE;
    float a = float(k) * 2.39996 + turn;
    sum += throughGlass(o, toCubeDir(normalize(L + (u * cos(a) + v * sin(a)) * r)));
  }
  outColor = vec4(sum / float(SAMPLES) / uScale, 1.0);
}
`;
export const VERTEX = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = corner;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}
`;
