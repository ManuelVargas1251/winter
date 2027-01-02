import * as THREE from 'three';

const cloudBands = [
  [76, 96],
  [58, 76],
  [38, 56],
  [18, 36],
  [0, 16]
];

// Display-space corona stops: [degrees from the moon, colour, weight].
const coronaStops = [
  [4, 0xd6e9f4, 1],
  [7, 0xeee1b9, 0.62],
  [10, 0xdba06f, 0.34],
  [13, 0xb9788a, 0.14],
  [19, 0x000000, 0]
];
const coronaGain = 0.95;
const coronaMoonDisc = { radius: 2.03, clear: 2.1, light: 0.25 };

export const cloudVariations = {
  thin: {
    corona: 0.55,
    haze: 0.05,
    coverage: { count: 7, heights: [44, 66], opacity: 0.08, color: 0x9eacc2 },
    clouds: { count: 22, opacity: [0.12, 0.08], scale: [70, 40], color: 0xb5c5dc },
    moonVeil: { count: 0, opacity: [0, 0], scale: [0, 0], color: 0x7d8aa0, thickness: 220 }
  },
  broken: {
    corona: 0.75,
    haze: 0.08,
    coverage: { count: 7, heights: [44, 66], opacity: 0.12, color: 0x9eacc2 },
    clouds: { count: 30, opacity: [0.16, 0.1], scale: [75, 45], color: 0xb5c5dc },
    moonVeil: { count: 0, opacity: [0, 0], scale: [0, 0], color: 0x7d8aa0, thickness: 220 }
  },
  heavy: {
    corona: 1,
    haze: 0.12,
    coverage: { count: 12, heights: [-4, 44, 66], opacity: 0.2, color: 0x8f9db3 },
    clouds: {
      count: 56,
      bands: [...cloudBands, [-28, -4], [-44, -22]],
      opacity: [0.22, 0.12],
      scale: [85, 55],
      color: 0xaebdd2
    },
    moonVeil: { count: 6, opacity: [0.24, 0.1], scale: [70, 40], color: 0xaebdd2, thickness: 140 }
  }
};

export function createClouds(random, variation = cloudVariations.heavy, moon) {
  const clouds = new THREE.Group();
  const corona = createCorona(moon, variation.corona);
  const cloudTextures = Array.from({ length: 8 }, () => createCloudTexture(random));
  const veilTextures = Array.from(
    { length: variation.moonVeil.count },
    () => createCloudTexture(random, variation.moonVeil.thickness)
  );

  if (moon) addMoonHaze(clouds, moon, variation.haze, corona);
  addCoverageClouds(clouds, cloudTextures, variation.coverage, corona);
  addVariedClouds(clouds, cloudTextures, random, variation.clouds, corona);
  addMoonVeilClouds(clouds, veilTextures, random, variation.moonVeil, corona);
  // Shared uniform: set .value to change the moonlight strength at runtime.
  clouds.userData.coronaStrength = corona.uniforms.uCoronaStrength;
  return clouds;
}

export function updateClouds(clouds, delta) {
  clouds.children.forEach((cloud) => {
    if (cloud.userData.stationary) return;

    if (cloud.userData.coverage) {
      cloud.position.x += 0.22 * delta;
      if (cloud.position.x > 360) cloud.position.x -= 720;
      return;
    }

    cloud.position.x += cloud.userData.speed * delta;
    cloud.position.x = wrapCloudPosition(cloud.position.x, cloud.userData.wrap);
  });
}

function getCloudWrapBounds({
  depth,
  width,
  safetyMargin = 120,
  depthFactor = 0.12
}) {
  const right = safetyMargin + Math.abs(depth) * depthFactor + width;
  return { left: -right, right };
}

function wrapCloudPosition(position, cloud) {
  const { left, right } = getCloudWrapBounds(cloud);
  return position > right ? position - (right - left) : position;
}

export function disposeClouds(clouds) {
  const textures = new Set();

  clouds.traverse((cloud) => {
    cloud.material?.map && textures.add(cloud.material.map);
    cloud.material?.dispose();
  });
  textures.forEach((texture) => texture.dispose());
}

function addMoonHaze(clouds, moon, opacity, corona) {
  const haze = new THREE.Sprite(
    createCloudMaterial(corona, { map: createHazeTexture(), color: 0x8f9db3, opacity })
  );
  haze.position.copy(moon.position);
  haze.scale.set(112, 112, 1);
  haze.renderOrder = 0.5;
  haze.name = 'moon-haze';
  haze.userData.stationary = true;
  clouds.add(haze);
}

function addCoverageClouds(clouds, textures, settings, corona) {
  const spacing = 720 / settings.count;

  for (let index = 0; index < settings.count; index += 1) {
    const cloud = new THREE.Sprite(
      createCloudMaterial(corona, {
        map: textures[index % textures.length],
        color: settings.color,
        opacity: settings.opacity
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

function addVariedClouds(clouds, textures, random, settings, corona) {
  for (let index = 0; index < settings.count; index += 1) {
    const bands = settings.bands ?? cloudBands;
    const bandIndex = index % bands.length;
    const [minY, maxY] = bands[bandIndex];
    addDriftingCloud(clouds, textures, random, settings, corona, {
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
function addMoonVeilClouds(clouds, textures, random, settings, corona) {
  for (let index = 0; index < settings.count; index += 1) {
    const z = -165 + random() * 90;
    addDriftingCloud(clouds, textures, random, settings, corona, {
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

function addDriftingCloud(clouds, textures, random, settings, corona, placement) {
  const [baseOpacity, opacityRange] = settings.opacity;
  const [baseScale, scaleRange] = settings.scale;
  const scale = baseScale + random() * scaleRange;
  const sprite = new THREE.Sprite(
    createCloudMaterial(corona, {
      map: textures[placement.index % textures.length],
      color: settings.color,
      opacity: baseOpacity + random() * opacityRange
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

function createCloudMaterial(corona, options) {
  const material = new THREE.SpriteMaterial({
    ...options,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
    depthTest: false,
    fog: false
  });
  material.onBeforeCompile = corona.onBeforeCompile;
  material.onBeforeRender = corona.onBeforeRender;
  material.customProgramCacheKey = () => 'moonlit-cloud';
  return material;
}

function createCorona(moon, strength) {
  const uniforms = {
    uMoonDirection: { value: new THREE.Vector3(0, 0, -1) },
    uCoronaStrength: { value: moon ? strength * coronaGain : 0 }
  };

  return {
    uniforms,
    // Runs on every render, so reduced motion and a moving camera or moon are covered too.
    onBeforeRender(renderer, scene, camera) {
      if (!moon) return;
      uniforms.uMoonDirection.value
        .setFromMatrixPosition(moon.matrixWorld)
        .applyMatrix4(camera.matrixWorldInverse)
        .normalize();
    },
    onBeforeCompile(shader) {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'varying vec3 vCloudViewPosition;\nvoid main() {')
        .replace(
          'gl_Position = projectionMatrix * mvPosition;',
          'gl_Position = projectionMatrix * mvPosition;\nvCloudViewPosition = mvPosition.xyz;'
        );
      // Premultiplied output lets the light exceed what a thin cloud's own alpha would allow.
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${createCoronaShader()}\nvoid main() {`)
        .replace('#include <fog_fragment>', `#include <fog_fragment>
          float moonChord = length(normalize(vCloudViewPosition) - uMoonDirection);
          gl_FragColor.rgb *= gl_FragColor.a;
          gl_FragColor.rgb += coronaColor(moonChord) * uCoronaStrength * gl_FragColor.a;
          // The per-cloud depth offset keeps the dither of stacked clouds from adding up.
          gl_FragColor.rgb += (rand(gl_FragCoord.xy + vCloudViewPosition.z) - 0.5) / 255.0
            * min(1.0, gl_FragColor.a * 64.0);`);
    }
  };
}

// A cubic curve through the stops avoids the rings that piecewise blends show at each stop.
function createCoronaShader() {
  const chords = coronaStops.map(([degrees]) => toChord(degrees));
  const colors = coronaStops.map(([, hex, weight]) =>
    new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace).multiplyScalar(weight).toArray()
  );
  const slopes = colors.map((color, index) => color.map((_, channel) => {
    if (index === 0 || index === colors.length - 1) return 0;
    return (colors[index + 1][channel] - colors[index - 1][channel]) / (chords[index + 1] - chords[index - 1]);
  }));
  const count = coronaStops.length;
  const float = (value) => value.toFixed(6);
  const vec3List = (values) => values.map((value) => `vec3(${value.map(float).join(', ')})`).join(', ');

  return `
    uniform vec3 uMoonDirection;
    uniform float uCoronaStrength;
    varying vec3 vCloudViewPosition;
    const float coronaChords[${count}] = float[${count}](${chords.map(float).join(', ')});
    const vec3 coronaColors[${count}] = vec3[${count}](${vec3List(colors)});
    const vec3 coronaSlopes[${count}] = vec3[${count}](${vec3List(slopes)});

    vec3 coronaColor(float chord) {
      float discLight = mix(${float(coronaMoonDisc.light)}, 1.0, smoothstep(
        ${float(toChord(coronaMoonDisc.radius))}, ${float(toChord(coronaMoonDisc.clear))}, chord));

      for (int i = 0; i < ${count - 1}; i++) {
        if (chord < coronaChords[i + 1]) {
          float span = coronaChords[i + 1] - coronaChords[i];
          float t = clamp((chord - coronaChords[i]) / span, 0.0, 1.0);
          float u = 1.0 - t;
          return discLight * (
            u * u * ((1.0 + 2.0 * t) * coronaColors[i] + t * span * coronaSlopes[i]) +
            t * t * ((3.0 - 2.0 * t) * coronaColors[i + 1] - u * span * coronaSlopes[i + 1]));
        }
      }
      return vec3(0.0);
    }
  `;
}

// Distance between two unit vectors separated by the given angle.
function toChord(degrees) {
  return 2 * Math.sin(THREE.MathUtils.degToRad(degrees) / 2);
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
      // The envelope erodes only the outline; the interior floor stops dark centres reading as eyes.
      const shape = fractalNoise(offsetX + pixelX / 58, offsetY + pixelY / 48, seed);
      const envelope = 1 - Math.abs(normalizedX / 0.92) ** 4 - (normalizedY / 0.8) ** 2;
      const border =
        smoothstep(0, 0.12, 1 - Math.abs(normalizedX)) *
        smoothstep(0, 0.16, 1 - Math.abs(normalizedY));
      const body = smoothstep(0, 0.75, envelope + 1.5 * (shape - 0.5)) * border;
      const detail = fractalNoise(
        offsetX + 500 + pixelX / 40,
        offsetY + 500 + pixelY / 26,
        seed + 71
      );
      const cloudDensity = body * (0.65 + 0.35 * smoothstep(0.3, 0.7, detail));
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

function createHazeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext('2d');
  const image = context.createImageData(canvas.width, canvas.height);

  for (let pixelY = 0; pixelY < canvas.height; pixelY += 1) {
    for (let pixelX = 0; pixelX < canvas.width; pixelX += 1) {
      const offset = (pixelY * canvas.width + pixelX) * 4;
      const normalizedX = (pixelX / (canvas.width - 1) - 0.5) * 2;
      const normalizedY = (pixelY / (canvas.height - 1) - 0.5) * 2;
      const radius = Math.hypot(normalizedX, normalizedY);

      image.data[offset] = 255;
      image.data[offset + 1] = 255;
      image.data[offset + 2] = 255;
      image.data[offset + 3] = Math.round(255 * (1 - smoothstep(0.35, 1, radius)));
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