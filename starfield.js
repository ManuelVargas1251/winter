import * as THREE from 'three';

export function createStarfield({
  count = 1800,
  innerRadius = 450,
  outerRadius = 950
} = {}) {

  const group = new THREE.Group();
  group.name = 'starfield';
  return group;
}
