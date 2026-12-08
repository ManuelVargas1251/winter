import * as THREE from 'three';
import { wrapCloudPosition } from '../cloud-wrap.mjs';

const cloudBands = [
  [76, 96],
  [58, 76],
  [38, 56],
  [18, 36],
  [0, 16]
];

export function createClouds(random) {
  const clouds = new THREE.Group();
  const cloudTextures = Array.from({ length: 8 }, () => createCloudTexture(random));

  addCoverageClouds(clouds, cloudTextures);
  addVariedClouds(clouds, cloudTextures, random);
  return clouds;
}

export function updateClouds(clouds, delta) {
  clouds.children.forEach((cloud) => {
    if (cloud.userData.coverage) {
      cloud.position.x += 0.22 * delta;
      if (cloud.position.x > 360) cloud.position.x -= 720;
      return;
    }

    cloud.position.x += cloud.userData.speed * delta;
    cloud.position.x = wrapCloudPosition(cloud.position.x, {
      depth: cloud.position.z,
      width: cloud.userData.width
    });
  });
}

export function disposeClouds(clouds) {
  const textures = new Set();

  clouds.traverse((cloud) => {
    cloud.material?.map && textures.add(cloud.material.map);
    cloud.material?.dispose();
  });
  textures.forEach((texture) => texture.dispose());
}

function addCoverageClouds(clouds, textures) {
  for (let index = 0; index < 7; index += 1) {
    const cloud = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures[index % textures.length],
        color: 0x9eacc2,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        depthTest: false,
        fog: false
      })
    );
    cloud.position.set(-360 + index * 120, 44 + (index % 2) * 22, -180);
    cloud.scale.set(220, 82, 1);
    cloud.renderOrder = 1;
    cloud.userData.coverage = true;
    clouds.add(cloud);
  }
}

function addVariedClouds(clouds, textures, random) {
  for (const [index, [minY, maxY]] of Array.from(
    { length: 30 },
    (_, cloudIndex) => [cloudIndex, cloudBands[cloudIndex % cloudBands.length]]
  )) {
    const cloud = {
      x: -180 + ((index + random() * 0.9) / 30) * 360,
      y: minY + random() * (maxY - minY),
      z: -165 + random() * 90,
      scale: 75 + random() * 45,
      speed: 0.28 + random() * 0.3,
      opacity: 0.16 + random() * 0.1
    };

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures[index % textures.length],
        color: 0xb5c5dc,
        transparent: true,
        opacity: cloud.opacity,
        depthWrite: false,
        depthTest: false,
        fog: false
      })
    );
    sprite.position.set(cloud.x, cloud.y, cloud.z);
    sprite.scale.set(cloud.scale, cloud.scale * (0.32 + random() * 0.22), 1);
    sprite.material.rotation = -0.08 + random() * 0.16;
    sprite.renderOrder = 2;
    sprite.name = `daily-cloud-${index + 1}`;
    sprite.userData.speed = cloud.speed;
    sprite.userData.width = cloud.scale;
    clouds.add(sprite);
  }
}

function createCloudTexture(random) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 192;
  const context = canvas.getContext('2d');
  const seed = Math.floor(random() * 4294967296);
  const offsetX = random() * 1000;
  const offsetY = random() * 1000;
  const image = context.createImageData(canvas.width, canvas.height);

  for (let pixelY = 0; pixelY < canvas.height; pixelY += 1) {
    for (let pixelX = 0; pixelX < canvas.width; pixelX += 1) {
      const index = pixelY * canvas.width + pixelX;
      const offset = index * 4;
      const normalizedX = (pixelX / (canvas.width - 1) - 0.5) * 2;
      const normalizedY = (pixelY / (canvas.height - 1) - 0.5) * 2;
      const edgeDistance = 1 - Math.hypot(normalizedX, normalizedY);
      const edgeFade = smoothstep(0, 0.42, edgeDistance);
      const density = fractalNoise(
        offsetX + pixelX / 74,
        offsetY + pixelY / 62,
        seed
      );
      const cloudDensity = smoothstep(0.34, 0.72, density) * edgeFade;
      const dither = cloudDensity > 0 ? Math.round((random() - 0.5) * 4) : 0;
      const alpha = Math.max(
        0,
        Math.min(255, Math.round(cloudDensity * 100) + dither)
      );

      image.data[offset] = 255;
      image.data[offset + 1] = 255;
      image.data[offset + 2] = 255;
      image.data[offset + 3] = alpha;
    }
  }

  context.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

function fractalNoise(x, y, seed) {
  let value = 0;
  let amplitude = 0.58;
  let frequency = 1;
  let amplitudeSum = 0;

  for (let octave = 0; octave < 5; octave += 1) {
    value += valueNoise(x * frequency, y * frequency, seed + octave) * amplitude;
    amplitudeSum += amplitude;
    frequency *= 2;
    amplitude *= 0.5;
  }

  return value / amplitudeSum;
}

function valueNoise(x, y, seed) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const xWeight = smoothstep(0, 1, x - x0);
  const yWeight = smoothstep(0, 1, y - y0);
  const top = mix(hashNoise(x0, y0, seed), hashNoise(x0 + 1, y0, seed), xWeight);
  const bottom = mix(hashNoise(x0, y0 + 1, seed), hashNoise(x0 + 1, y0 + 1, seed), xWeight);
  return mix(top, bottom, yWeight);
}

function hashNoise(x, y, seed) {
  let hash = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(edge0, edge1, value) {
  const progress = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return progress * progress * (3 - 2 * progress);
}

function mix(start, end, weight) {
  return start + (end - start) * weight;
}
