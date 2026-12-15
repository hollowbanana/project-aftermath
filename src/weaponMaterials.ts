import * as THREE from 'three';

/**
 * Shared Cold-War Weapon Material & Procedural Micro-Texture Library (Phase 5.2).
 *
 * Uses tiny cached procedural CanvasTextures (128x128) and shared MeshStandardMaterials
 * so all 14+ weapons, Overclock variants, dual-wield pistols, and world previews maintain
 * consistent 1980s-1990s military/research aesthetics with minimal GPU memory & shader cost
 * across Ultra, Medium, Low, and Potato/Chromebook presets.
 */

interface ProceduralTextures {
  parkerizedBump: THREE.CanvasTexture;
  brushedBump: THREE.CanvasTexture;
  polymerBump: THREE.CanvasTexture;
  rubberCheckeredBump: THREE.CanvasTexture;
  overclockEtchBump: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
}

let cachedTextures: ProceduralTextures | null = null;

function makeCanvasTex(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

// Deterministic PRNG so procedural textures are 100% reproducible
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getTextures(): ProceduralTextures {
  if (cachedTextures) return cachedTextures;

  // 1. Parkerized / phosphate steel micro-grain + subtle handling scratches
  const parkerizedBump = makeCanvasTex(128, (ctx, s) => {
    const rng = mulberry32(198601);
    const img = ctx.createImageData(s, s);
    for (let i = 0; i < s * s; i++) {
      const v = Math.floor(116 + (rng() - 0.5) * 42);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // Subtle directional handling wear scratches
    ctx.strokeStyle = 'rgba(185, 190, 195, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const len = 8 + rng() * 24;
      const ang = (rng() - 0.5) * 0.45;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
  }, 2, 2);

  // 2. Brushed / machined steel grain
  const brushedBump = makeCanvasTex(128, (ctx, s) => {
    const rng = mulberry32(198602);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y++) {
      const shade = Math.floor(105 + rng() * 52);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, s, 1);
    }
    ctx.fillStyle = 'rgba(220,220,220,0.12)';
    for (let i = 0; i < 40; i++) {
      ctx.fillRect(rng() * s, rng() * s, 14 + rng() * 34, 1);
    }
  }, 2, 2);

  // 3. Matte tactical polymer stippling
  const polymerBump = makeCanvasTex(128, (ctx, s) => {
    const rng = mulberry32(198603);
    const img = ctx.createImageData(s, s);
    for (let i = 0; i < s * s; i++) {
      const v = Math.floor(124 + (rng() - 0.5) * 56);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, 3, 3);

  // 4. Diamond-checkered rubber grip texture
  const rubberCheckeredBump = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#484848';
    ctx.fillRect(0, 0, s, s);
    const step = 8;
    ctx.strokeStyle = '#d4d4d4';
    ctx.lineWidth = 2.0;
    for (let i = -s; i < s * 2; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + s, s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, s);
      ctx.lineTo(i + s, 0);
      ctx.stroke();
    }
  }, 2, 2);

  // 5. Overclocked anodized micro-machined circuit/flute etch
  const overclockEtchBump = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#787878';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#b8b8b8';
    ctx.lineWidth = 1.5;
    for (let y = 8; y < s; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s * 0.35, y);
      ctx.lineTo(s * 0.45, y + 6);
      ctx.lineTo(s * 0.78, y + 6);
      ctx.lineTo(s * 0.88, y);
      ctx.lineTo(s, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#9a9a9a';
    for (let x = 16; x < s; x += 32) {
      for (let y = 16; y < s; y += 32) {
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
    }
  }, 2, 2);

  // 6. Tactical glove / field jacket weave
  const fabricBump = makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = '#686868';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 4) {
        const odd = ((x + y) / 4) % 2 === 0;
        ctx.fillStyle = odd ? '#969696' : '#525252';
        ctx.fillRect(x, y, 3, 3);
      }
    }
  }, 3, 3);

  cachedTextures = {
    parkerizedBump,
    brushedBump,
    polymerBump,
    rubberCheckeredBump,
    overclockEtchBump,
    fabricBump,
  };
  return cachedTextures;
}

export interface WeaponMaterialPalette {
  parkerized: THREE.MeshStandardMaterial;
  blued: THREE.MeshStandardMaterial;
  wornSteel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  rubberGrip: THREE.MeshStandardMaterial;
  militaryOd: THREE.MeshStandardMaterial;
  researchSlate: THREE.MeshStandardMaterial;
  bakelite: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  shellRed: THREE.MeshStandardMaterial;
  overclockMetal: THREE.MeshStandardMaterial;
  overclockTrim: THREE.MeshStandardMaterial;
  glove: THREE.MeshStandardMaterial;
  glovePad: THREE.MeshStandardMaterial;
  sleeve: THREE.MeshStandardMaterial;
}

let sharedBaseMats: Omit<WeaponMaterialPalette, 'overclockMetal' | 'overclockTrim'> | null = null;
const overclockTrimCache = new Map<string, THREE.MeshStandardMaterial>();
const overclockMetalCache = new Map<string, THREE.MeshStandardMaterial>();
const energyMatCache = new Map<string, THREE.MeshStandardMaterial>();
const sightGlowCache = new Map<number, THREE.MeshStandardMaterial>();

function getSharedBaseMaterials(): Omit<WeaponMaterialPalette, 'overclockMetal' | 'overclockTrim'> {
  if (sharedBaseMats) return sharedBaseMats;
  const tex = getTextures();

  sharedBaseMats = {
    parkerized: new THREE.MeshStandardMaterial({
      color: 0x434a54,
      roughness: 0.42,
      metalness: 0.74,
      bumpMap: tex.parkerizedBump,
      bumpScale: 0.0022,
    }),
    blued: new THREE.MeshStandardMaterial({
      color: 0x2b313a,
      roughness: 0.30,
      metalness: 0.84,
      bumpMap: tex.brushedBump,
      bumpScale: 0.0016,
    }),
    wornSteel: new THREE.MeshStandardMaterial({
      color: 0x7e8792,
      roughness: 0.28,
      metalness: 0.88,
      bumpMap: tex.brushedBump,
      bumpScale: 0.0020,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xa4b0bc,
      roughness: 0.20,
      metalness: 0.92,
      bumpMap: tex.brushedBump,
      bumpScale: 0.0012,
    }),
    polymer: new THREE.MeshStandardMaterial({
      color: 0x22262d,
      roughness: 0.68,
      metalness: 0.14,
      bumpMap: tex.polymerBump,
      bumpScale: 0.0024,
    }),
    rubberGrip: new THREE.MeshStandardMaterial({
      color: 0x1a1e23,
      roughness: 0.86,
      metalness: 0.06,
      bumpMap: tex.rubberCheckeredBump,
      bumpScale: 0.0042,
    }),
    militaryOd: new THREE.MeshStandardMaterial({
      color: 0x424d3b,
      roughness: 0.56,
      metalness: 0.20,
      bumpMap: tex.parkerizedBump,
      bumpScale: 0.0022,
    }),
    researchSlate: new THREE.MeshStandardMaterial({
      color: 0x455260,
      roughness: 0.44,
      metalness: 0.46,
      bumpMap: tex.brushedBump,
      bumpScale: 0.0018,
    }),
    bakelite: new THREE.MeshStandardMaterial({
      color: 0x563526,
      roughness: 0.54,
      metalness: 0.08,
      bumpMap: tex.brushedBump,
      bumpScale: 0.0018,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xc29e52,
      roughness: 0.30,
      metalness: 0.86,
      bumpMap: tex.brushedBump,
      bumpScale: 0.0014,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xb86d44,
      roughness: 0.32,
      metalness: 0.86,
      bumpMap: tex.brushedBump,
      bumpScale: 0.0015,
    }),
    shellRed: new THREE.MeshStandardMaterial({
      color: 0x942626,
      roughness: 0.52,
      metalness: 0.08,
    }),
    glove: new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      roughness: 0.84,
      metalness: 0.08,
      bumpMap: tex.fabricBump,
      bumpScale: 0.0032,
    }),
    glovePad: new THREE.MeshStandardMaterial({
      color: 0x2c3138,
      roughness: 0.68,
      metalness: 0.14,
      bumpMap: tex.polymerBump,
      bumpScale: 0.0022,
    }),
    sleeve: new THREE.MeshStandardMaterial({
      color: 0x303832,
      roughness: 0.90,
      metalness: 0.04,
      bumpMap: tex.fabricBump,
      bumpScale: 0.0036,
    }),
  };
  return sharedBaseMats;
}

export function getWeaponMaterialPalette(
  overclocked: boolean,
  accentHex: number,
  anodizedTintHex = 0x334860
): WeaponMaterialPalette {
  const base = getSharedBaseMaterials();
  const tex = getTextures();

  const metalKey = `${overclocked ? 'oc' : 'std'}_${anodizedTintHex.toString(16)}`;
  let overclockMetal = overclockMetalCache.get(metalKey);
  if (!overclockMetal) {
    overclockMetal = new THREE.MeshStandardMaterial({
      color: overclocked ? anodizedTintHex : 0x434a54,
      roughness: overclocked ? 0.25 : 0.42,
      metalness: overclocked ? 0.88 : 0.74,
      bumpMap: overclocked ? tex.overclockEtchBump : tex.parkerizedBump,
      bumpScale: overclocked ? 0.0032 : 0.0022,
    });
    overclockMetalCache.set(metalKey, overclockMetal);
  }

  const trimKey = `${overclocked ? 'oc' : 'std'}_${accentHex.toString(16)}`;
  let overclockTrim = overclockTrimCache.get(trimKey);
  if (!overclockTrim) {
    overclockTrim = new THREE.MeshStandardMaterial({
      color: overclocked ? accentHex : 0x6f7a86,
      roughness: overclocked ? 0.24 : 0.34,
      metalness: overclocked ? 0.72 : 0.78,
      emissive: overclocked ? accentHex : 0x000000,
      emissiveIntensity: overclocked ? 0.85 : 0,
    });
    overclockTrimCache.set(trimKey, overclockTrim);
  }

  return {
    ...base,
    overclockMetal,
    overclockTrim,
  };
}

/**
 * Shared, restrained energy illumination material for experimental/research weapons.
 */
export function getEnergyMaterial(
  colorHex: number,
  emissiveHex: number,
  emissiveIntensity: number,
  opacity = 1.0
): THREE.MeshStandardMaterial {
  const key = `${colorHex.toString(16)}_${emissiveHex.toString(16)}_${emissiveIntensity.toFixed(2)}_${opacity.toFixed(2)}`;
  const cached = energyMatCache.get(key);
  if (cached) return cached;

  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity,
    roughness: 0.18,
    metalness: 0.45,
    transparent: opacity < 1.0,
    opacity,
  });
  energyMatCache.set(key, mat);
  return mat;
}

/**
 * Shared tritium / illuminated iron sight dot material.
 */
export function getTritiumSightMaterial(colorHex: number): THREE.MeshStandardMaterial {
  const cached = sightGlowCache.get(colorHex);
  if (cached) return cached;
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.45,
    roughness: 0.2,
    metalness: 0.1,
  });
  mat.userData.isOpticMaterial = true;
  sightGlowCache.set(colorHex, mat);
  return mat;
}
