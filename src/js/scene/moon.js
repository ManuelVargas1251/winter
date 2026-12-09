import * as THREE from 'three';

// Approximate near-side maria as [x, y, radius] on the visible face.
const maria = [
  [-0.45, 0.05, 0.38],
  [-0.25, 0.45, 0.26],
  [0.18, 0.42, 0.18],
  [0.34, 0.12, 0.22],
  [0.62, 0.3, 0.1],
  [-0.15, -0.3, 0.18],
  [0.5, -0.12, 0.14]
];

export function createMoon(camera) {
  const moon = new THREE.Group();
  moon.name = 'moon';

  const surface = new THREE.Mesh(
    new THREE.SphereGeometry(6, 32, 32),
    new THREE.MeshBasicMaterial({
      color: 0xded7c4,
      map: createMoonTexture(),
      transparent: false,
      opacity: 1,
      fog: false
    })
  );
  moon.add(surface);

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
  halo.scale.setScalar(36);
  moon.add(halo);

  const outerHalo = halo.clone();
  outerHalo.material = halo.material.clone();
  outerHalo.material.opacity = 0.06;
  outerHalo.scale.setScalar(52);
  moon.add(outerHalo);

  moon.position.set(-24, 74, -140);
  // Face the textured near side toward the viewer, like the real Moon.
  surface.lookAt(camera.position);
  return moon;
}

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

function createMoonTexture() {
  const width = 256;
  const height = 128;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);

  for (let y = 0; y < height; y += 1) {
    const theta = ((y + 0.5) / height) * Math.PI;
    for (let x = 0; x < width; x += 1) {
      const phi = ((x + 0.5) / width) * Math.PI * 2;
      const dx = -Math.cos(phi) * Math.sin(theta);
      const dy = Math.cos(theta);
      const dz = Math.sin(phi) * Math.sin(theta);
      let shade = 0.95;

      if (dz > 0) {
        for (const [mareX, mareY, radius] of maria) {
          const wobble = 1 + 0.16 * Math.sin(dx * 19 + mareX * 7) * Math.cos(dy * 23 + mareY * 5);
          const distance = Math.hypot(dx - mareX, dy - mareY) / (radius * wobble);
          const fade = Math.min(1, Math.max(0, (1 - distance) / 0.8));
          shade -= 0.07 * fade * fade * (3 - 2 * fade);
        }

        const crater = Math.hypot(dx + 0.12, dy + 0.62) / 0.045;
        if (crater < 1) shade += 0.05 * (1 - crater);
        shade *= 0.92 + 0.08 * Math.sqrt(dz);
      }

      const value = Math.round(Math.min(1, Math.max(0, shade)) * 255);
      const offset = (y * width + x) * 4;
      image.data[offset] = value;
      image.data[offset + 1] = value;
      image.data[offset + 2] = value;
      image.data[offset + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
