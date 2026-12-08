import * as THREE from 'three';
import { createStarfield } from './scene/starfield.js';
import { createClouds, updateClouds } from './scene/clouds.js';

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

const dailyRandom = createDailyRandom();
const starRandom = createSeededRandom(dailyRandom() * 4294967296);
const cloudRandom = createSeededRandom(dailyRandom() * 4294967296);
const starfield = createStarfield({
  count: 1800,
  innerRadius: 450,
  outerRadius: 950,
  random: starRandom
});
scene.add(starfield);

const moon = new THREE.Mesh(
  new THREE.SphereGeometry(6, 32, 32),
  new THREE.MeshBasicMaterial({
    color: 0xcbd5e6,
    transparent: false,
    opacity: 1,
    fog: false
  })
);
moon.position.set(-24, 74, -140);
scene.add(moon);

const halo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: createGlowTexture(),
    color: 0xb9d2ff,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false
  })
);
halo.position.copy(moon.position);
halo.scale.setScalar(36);
scene.add(halo);

const clouds = createClouds(cloudRandom);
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

function createDailyRandom() {
  const today = new Date();
  const dateSeed = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-');

  let seed = 2166136261;
  for (const character of dateSeed) {
    seed ^= character.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }

  return createSeededRandom(seed);
}

function createSeededRandom(seed) {
  seed = seed >>> 0;

  return function random() {
    seed += 0x6d2b79f5;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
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
let timeScale = 1;

window.addEventListener('keydown', ({ key }) => {
  if (key === '=') timeScale = Math.min(timeScale * 2, 128);
  if (key === '-') timeScale = 1;
});

function animate(currentTime) {
  const delta = Math.min((currentTime - previousTime) / 1000, 0.1) * timeScale;
  previousTime = currentTime;

  starfield.position.copy(camera.position);
  if (!reduceMotion.matches) {
    starfield.rotation.y += 0.006 * delta;
    updateClouds(clouds, delta);
  }

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);