import * as THREE from 'three';
import { createStarfield } from './starfield.js';

const container = document.querySelector('#scene');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030914);
scene.fog = new THREE.FogExp2(0x07101f, 0.0035);

const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 1200);
camera.position.set(0, 1.7, 7);
camera.lookAt(0, 24, -100);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const starfield = createStarfield({ count: 1800, innerRadius: 450, outerRadius: 950 });
scene.add(starfield);

function resize() {
  const { width, height } = container.getBoundingClientRect();
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize, { passive: true });
resize();

let previousTime = 0;

function animate(currentTime) {
  const delta = Math.min((currentTime - previousTime) / 1000, 0.1);
  previousTime = currentTime;

  starfield.position.copy(camera.position);
  if (!reduceMotion.matches) {
    starfield.rotation.y += 0.006 * delta;
    clouds.children.forEach((cloud) => {
      cloud.position.x += cloud.userData.speed * delta;
      if (cloud.position.x > 70) cloud.position.x = -70;
    });
  }

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);