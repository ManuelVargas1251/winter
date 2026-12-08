import * as THREE from 'three';

export function createStarfield({
  count = 1800,
  innerRadius = 450,
  outerRadius = 950,
  random = Math.random
} = {}) {
  const positions = new Float32Array(count * 3);

  for (let index = 0; index < count; index += 1) {
    const offset = index * 3;
    const y = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const horizontalRadius = Math.sqrt(1 - y * y);
    const radius = innerRadius + random() * (outerRadius - innerRadius);

    positions[offset] = Math.cos(angle) * horizontalRadius * radius;
    positions[offset + 1] = y * radius;
    positions[offset + 2] = Math.sin(angle) * horizontalRadius * radius;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: 0xc5d9f2,
    size: 1.35,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.42,
    fog: false,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -2;

  const group = new THREE.Group();
  group.name = 'starfield';
  group.add(stars);
  return group;
}
