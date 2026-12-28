import * as THREE from 'three';
import { getCloudWrapBounds, wrapCloudPosition } from '../cloud-wrap.mjs';

const cloudBands = [
  [76, 96],
  [58, 76],
  [38, 56],
  [18, 36],
  [0, 16]
];

export const cloudVariations = {
  thin: {
    coverage: { count: 7, heights: [44, 66], opacity: 0.08, color: 0x9eacc2 },
    clouds: { count: 22, opacity: [0.12, 0.08], scale: [70, 40], color: 0xb5c5dc },
    moonVeil: { count: 0, opacity: [0, 0], scale: [0, 0], color: 0x7d8aa0, thickness: 220 }
  },
  broken: {
    coverage: { count: 7, heights: [44, 66], opacity: 0.12, color: 0x9eacc2 },
    clouds: { count: 30, opacity: [0.16, 0.1], scale: [75, 45], color: 0xb5c5dc },
    moonVeil: { count: 0, opacity: [0, 0], scale: [0, 0], color: 0x7d8aa0, thickness: 220 }
  },
  heavy: {
    coverage: { count: 12, heights: [-4, 44, 66], opacity: 0.2, color: 0x8f9db3 },
    clouds: {
      count: 56,
      bands: [...cloudBands, [-28, -4], [-44, -22]],
      opacity: [0.22, 0.12],
      scale: [85, 55],
      color: 0xaebdd2
    },
    moonVeil: { count: 6, opacity: [0.7, 0.25], scale: [70, 40], color: 0x7d8aa0, thickness: 220 }
  }
};

export function createClouds(random, variation = cloudVariations.heavy) {
  const clouds = new THREE.Group();
  const cloudTextures = Array.from({ length: 8 }, () => createCloudTexture(random));
  const veilTextures = Array.from(
    { length: Math.min(variation.moonVeil.count, 3) },
    () => createCloudTexture(random, variation.moonVeil.thickness)
  );

  addCoverageClouds(clouds, cloudTextures, variation.coverage);
  addVariedClouds(clouds, cloudTextures, random, variation.clouds);
  addMoonVeilClouds(clouds, veilTextures, random, variation.moonVeil);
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
    cloud.position.x = wrapCloudPosition(cloud.position.x, cloud.userData.wrap);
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

function addCoverageClouds(clouds, textures, settings) {
  const spacing = 720 / settings.count;

  for (let index = 0; index < settings.count; index += 1) {
    const cloud = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures[index % textures.length],
        color: settings.color,
        transparent: true,
        opacity: settings.opacity,
        depthWrite: false,
        depthTest: false,
        fog: false
      })
    );
    cloud.position.set(
      -360 + index * spacing,
      settings.heights[index % settings.heights.length],
      -180
    );
    cloud.scale.set(220, 82, 1);
    cloud.renderOrder = 1;
    cloud.userData.coverage = true;
    clouds.add(cloud);
  }
}

function addVariedClouds(clouds, textures, random, settings) {
  for (let index = 0; index < settings.count; index += 1) {
    const bands = settings.bands ?? cloudBands;
    const bandIndex = index % bands.length;
    const [minY, maxY] = bands[bandIndex];
    addDriftingCloud(clouds, textures, random, settings, {
      index,
      name: `daily-cloud-${index + 1}`,
      slot: (index + random() * 0.9) / settings.count,
      y: minY + random() * (maxY - minY),
      speed: 0.58 - (bandIndex / Math.max(1, bands.length - 1)) * 0.3,
      renderOrder: 2
    });
  }
}

// Extra clouds at the moon's viewing angle so it is sometimes veiled as they drift past.
function addMoonVeilClouds(clouds, textures, random, settings) {
  for (let index = 0; index < settings.count; index += 1) {
    const z = -165 + random() * 90;
    addDriftingCloud(clouds, textures, random, settings, {
      index,
      name: `moon-veil-cloud-${index + 1}`,
      slot: (index + random() * 0.9) / settings.count,
      y: 1.7 + (7 - z) * (0.42 + random() * 0.14),
      z,
      speed: 0.45,
      renderOrder: 3
    });
  }
}

function addDriftingCloud(clouds, textures, random, settings, placement) {
  const [baseOpacity, opacityRange] = settings.opacity;
  const [baseScale, scaleRange] = settings.scale;
  const scale = baseScale + random() * scaleRange;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures[placement.index % textures.length],
      color: settings.color,
      transparent: true,
      opacity: baseOpacity + random() * opacityRange,
      depthWrite: false,
      depthTest: false,
      fog: false
    })
  );

  const z = placement.z ?? -165 + random() * 90;
  // A shared wrap loop and per-band speed keep clouds evenly spaced while drifting, so no gaps open up.
  const wrap = { depth: -165, width: baseScale + scaleRange };
  const { left, right } = getCloudWrapBounds(wrap);

  sprite.position.set(left + placement.slot * (right - left), placement.y, z);
  sprite.scale.set(scale, scale * (0.32 + random() * 0.22), 1);
  sprite.material.rotation = -0.08 + random() * 0.16;
  sprite.renderOrder = placement.renderOrder;
  sprite.name = placement.name;
  sprite.userData.speed = placement.speed;
  sprite.userData.wrap = wrap;
  clouds.add(sprite);
}

function createCloudTexture(random, thickness = 100) {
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
        Math.min(255, Math.round(cloudDensity * thickness) + dither)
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
