import * as THREE from 'three';

export function createRoadTexture(
  roadHex: string,
  isProCircuit: boolean,
  isSnow: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = roadHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle asphalt grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const v = 25 + ((i * 19) % 35);
    ctx.fillStyle = `rgba(${v},${v},${v + 5},0.16)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Tire wear tracks
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(105, 0, 44, 512);
  ctx.fillRect(185, 0, 44, 512);
  ctx.fillRect(285, 0, 44, 512);
  ctx.fillRect(365, 0, 44, 512);

  if (isSnow) {
    ctx.fillStyle = 'rgba(240,248,255,0.22)';
    ctx.fillRect(0, 0, 34, 512);
    ctx.fillRect(478, 0, 34, 512);
  }

  // Outer edge lines
  ctx.fillStyle = isProCircuit ? '#ffffff' : '#e2e8f0';
  ctx.fillRect(18, 0, 8, 512);
  ctx.fillRect(486, 0, 8, 512);

  // Center lane dashes
  ctx.fillStyle = isProCircuit ? 'rgba(255,255,255,0.55)' : '#f59e0b';
  for (let y = 16; y < 512; y += 96) {
    ctx.fillRect(252, y, 8, 48);
  }

  // Side lane dashes
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  for (let y = 0; y < 512; y += 96) {
    ctx.fillRect(132, y, 5, 42);
    ctx.fillRect(375, y, 5, 42);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCheckeredTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const size = 16;
  for (let y = 0; y < 64; y += size) {
    for (let x = 0; x < 256; x += size) {
      const white = ((x / size) + (y / size)) % 2 === 0;
      ctx.fillStyle = white ? '#f8fafc' : '#090d16';
      ctx.fillRect(x, y, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createKerbTexture(colorA: string, colorB: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, y, 64, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuildingFacadeTexture(isNight: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isNight ? '#0a0f1d' : '#1e293b';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 16; y < 496; y += 22) {
    for (let x = 14; x < 242; x += 26) {
      const lit = ((x * 13 + y * 7) % 11) > (isNight ? 3 : 5);
      if (isNight) {
        ctx.fillStyle = lit
          ? (x + y) % 5 === 0
            ? '#38bdf8'
            : '#fef08a'
          : '#111827';
      } else {
        ctx.fillStyle = lit ? '#93c5fd' : '#334155';
      }
      ctx.fillRect(x, y, 16, 12);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
