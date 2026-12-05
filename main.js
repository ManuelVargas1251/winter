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

const moon = new THREE.Mesh(
  new THREE.SphereGeometry(6, 32, 32),
  new THREE.MeshBasicMaterial({ color: 0xe9efff, fog: false })
);
moon.position.set(0, 32, -140);
scene.add(moon);

const halo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: createGlowTexture(),
    color: 0xb9d2ff,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  })
);
halo.position.copy(moon.position);
halo.scale.setScalar(36);
scene.add(halo);

const clouds = new THREE.Group();
const cloudTexture = createCloudTexture();

for (const cloud of [
  { x: -55, y: 24, z: -105, scale: 34, speed: 0.45, opacity: 0.08 },
  { x: 34, y: 34, z: -150, scale: 42, speed: 0.3, opacity: 0.06 },
  { x: 4, y: 17, z: -82, scale: 28, speed: 0.55, opacity: 0.05 }
]) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cloudTexture,
      color: 0x8093ad,
      transparent: true,
      opacity: cloud.opacity,
      depthWrite: false
    })
  );
  sprite.position.set(cloud.x, cloud.y, cloud.z);
  sprite.scale.set(cloud.scale, cloud.scale * 0.45, 1);
  sprite.userData.speed = cloud.speed;
  clouds.add(sprite);
}
scene.add(clouds);

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  const glow = context.createRadialGradient(128, 128, 8, 128, 128, 128);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  glow.addColorStop(0.2, 'rgba(210, 225, 255, 0.35)');
  glow.addColorStop(1, 'rgba(160, 190, 235, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

function createCloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext('2d');

  for (let index = 0; index < 24; index += 1) {
    const x = 40 + Math.random() * 432;
    const y = 70 + Math.random() * 100;
    const radius = 30 + Math.random() * 70;
    const puff = context.createRadialGradient(x, y, 0, x, y, radius);
    puff.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    puff.addColorStop(1, 'rgba(255, 255, 255, 0)');
    context.fillStyle = puff;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  return new THREE.CanvasTexture(canvas);
}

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