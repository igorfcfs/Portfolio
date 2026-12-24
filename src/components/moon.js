/*
 * A small cartoon Moon, built in code: craters, rims and darker plains.
 * It is where the runner lands when his planet is squeezed into a black hole,
 * since the Moon would keep its orbit around the same mass.
 */
import {
  BufferAttribute,
  Color,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from 'three';

const { lerp, smoothstep } = MathUtils;

// Always the same Moon.
const random = MathUtils.seededRandom;
random(7);
const spot = (min, max) => {
  const z = 2 * random() - 1;
  const angle = 2 * Math.PI * random();
  const flat = Math.sqrt(1 - z * z);
  return {
    x: flat * Math.cos(angle),
    y: flat * Math.sin(angle),
    z,
    size: min + (max - min) * random() ** 2,
  };
};
const craters = Array.from({ length: 46 }, () => spot(0.1, 0.36));
const plains = Array.from({ length: 7 }, () => spot(0.35, 0.8));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// How far the ground is from the centre in a direction, for a Moon of radius 1.
export const moonRadius = direction => {
  let height = 1;
  craters.forEach(crater => {
    const d = distance(direction, crater) / crater.size;
    if (d < 1.5) {
      const bowl = -0.2 * (1 - smoothstep(d, 0.35, 0.95));
      const edge = 0.08 * smoothstep(d, 0.6, 1) * (1 - smoothstep(d, 1, 1.5));
      height += (bowl + edge) * crater.size;
    }
  });
  return height;
};

const createMoon = () => {
  const geometry = new SphereGeometry(1, 112, 80);
  const { position, normal } = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const direction = new Vector3();
  const side = new Vector3();
  const across = new Vector3();
  const point = new Vector3();
  const a = new Vector3();
  const b = new Vector3();
  const color = new Color();
  const light = new Color(0xb9bfcc);
  const dark = new Color(0x737c92);
  const ground = (target, from, offset) => {
    target.copy(from).addScaledVector(offset, 0.012).normalize();
    return target.multiplyScalar(moonRadius(target));
  };
  for (let i = 0; i < position.count; i++) {
    direction.fromBufferAttribute(position, i).normalize();
    side.set(0, 1, 0);
    if (Math.abs(direction.y) > 0.9) {
      side.set(1, 0, 0);
    }
    side.cross(direction).normalize();
    across.crossVectors(direction, side);
    const radius = moonRadius(direction);
    point.copy(direction).multiplyScalar(radius);
    ground(a, direction, side).sub(point);
    ground(b, direction, across).sub(point);
    a.cross(b).normalize();
    position.setXYZ(i, point.x, point.y, point.z);
    normal.setXYZ(i, a.x, a.y, a.z);
    const plain = plains.reduce(
      (most, p) => Math.max(most, 1 - smoothstep(distance(direction, p) / p.size, 0.6, 1)),
      0,
    );
    const depth = smoothstep(1 - radius, 0, 0.05);
    color.copy(light).lerp(dark, lerp(plain * 0.6, 1, depth * 0.6));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const mesh = new Mesh(geometry, material);
  mesh.visible = false;
  return {
    mesh,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
};

export default createMoon;
