import * as THREE from 'three';

/**
 * Shared Cold-War Enemy Material & Procedural PBR Micro-Texture Library (Phase 5.3).
 *
 * Uses deterministic cached 128x128 CanvasTextures and pooled MeshStandardMaterials
 * so all Standard Zombies (Research / Military / Maintenance), Agile Test Subjects,
 * Armored Containment Units, and Ember Hounds share GPU textures and shaders across
 * Ultra, Medium, Low, and Potato/Chromebook presets with minimal draw/memory overhead.
 */

export type StandardZombieDepartment = 'research' | 'military' | 'maintenance';

interface EnemyTextureSet {
  skinDiffuse: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  fabricDiffuse: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  grimeDiffuse: THREE.CanvasTexture;
  armorDiffuse: THREE.CanvasTexture;
  armorBump: THREE.CanvasTexture;
  charredDiffuse: THREE.CanvasTexture;
  charredBump: THREE.CanvasTexture;
}

let cachedTex: EnemyTextureSet | null = null;
const pooledBumpedMats: Array<{ mat: THREE.MeshStandardMaterial; bumpMap: THREE.Texture; bumpScale: number }> = [];
let simplifiedActive = false;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  isColor: boolean,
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
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function getEnemyTextures(): EnemyTextureSet {
  if (cachedTex) return cachedTex;

  // 1. Weathered organic skin diffuse (neutral grey-white mottle multiplied by material color)
  const skinDiffuse = makeCanvasTexture(128, (ctx, s) => {
    const rng = mulberry32(530101);
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, s, s);
    // Subtle mottled bruising & grime patches
    for (let i = 0; i < 65; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const r = 6 + rng() * 18;
      const v = Math.floor(165 + rng() * 68);
      ctx.fillStyle = `rgba(${v}, ${Math.max(140, v - 8)}, ${Math.max(135, v - 12)}, 0.22)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fine subcutaneous veins / creases
    ctx.strokeStyle = 'rgba(110, 108, 120, 0.20)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 20; i++) {
      ctx.beginPath();
      let x = rng() * s;
      let y = rng() * s;
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (rng() - 0.5) * 18;
        y += (rng() - 0.5) * 18;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }, true, 1, 1);

  const skinBump = makeCanvasTexture(128, (ctx, s) => {
    const rng = mulberry32(530102);
    const img = ctx.createImageData(s, s);
    for (let i = 0; i < s * s; i++) {
      const v = Math.floor(120 + (rng() - 0.5) * 44);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, false, 2, 2);

  // 2. Woven Cold-War cotton / twill fabric diffuse with subtle dust & natural vertical fold shading
  const fabricDiffuse = makeCanvasTexture(128, (ctx, s) => {
    const rng = mulberry32(530201);
    ctx.fillStyle = '#e2e2e2';
    ctx.fillRect(0, 0, s, s);
    // Fine twill weave lines
    for (let y = 0; y < s; y += 2) {
      const shade = 212 + Math.floor(rng() * 18);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, s, 1);
    }
    for (let x = 0; x < s; x += 4) {
      ctx.fillStyle = 'rgba(180,180,180,0.16)';
      ctx.fillRect(x, 0, 1, s);
    }
    // Natural soft vertical cloth drape/wrinkle folds
    for (let i = 0; i < 9; i++) {
      const fx = (i + 0.5) * (s / 9) + (rng() - 0.5) * 6;
      const grad = ctx.createLinearGradient(fx - 7, 0, fx + 7, 0);
      grad.addColorStop(0, 'rgba(130,130,130,0)');
      grad.addColorStop(0.45, 'rgba(128,126,122,0.18)');
      grad.addColorStop(0.65, 'rgba(245,245,242,0.12)');
      grad.addColorStop(1, 'rgba(130,130,130,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(fx - 7, 0, 14, s);
    }
    // Subtle dust & wear smudges
    for (let i = 0; i < 34; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const r = 8 + rng() * 20;
      const v = Math.floor(155 + rng() * 50);
      ctx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 8}, 0.16)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }, true, 1, 1);

  const fabricBump = makeCanvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#767676';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 3) {
      for (let x = 0; x < s; x += 3) {
        const odd = ((x + y) / 3) % 2 === 0;
        ctx.fillStyle = odd ? '#9c9c9c' : '#5a5a5a';
        ctx.fillRect(x, y, 2, 2);
      }
    }
    // Subtle raised cloth crease ridges
    for (let i = 0; i < 7; i++) {
      const fx = i * (s / 7) + 6;
      const g = ctx.createLinearGradient(fx - 5, 0, fx + 5, 0);
      g.addColorStop(0, 'rgba(120,120,120,0)');
      g.addColorStop(0.5, 'rgba(190,190,190,0.22)');
      g.addColorStop(1, 'rgba(120,120,120,0)');
      ctx.fillStyle = g;
      ctx.fillRect(fx - 5, 0, 10, s);
    }
  }, false, 3, 3);

  // 3. Heavy industrial grime / grease / worn coverall diffuse
  const grimeDiffuse = makeCanvasTexture(128, (ctx, s) => {
    const rng = mulberry32(530301);
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 55; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const r = 6 + rng() * 22;
      const v = Math.floor(110 + rng() * 70);
      ctx.fillStyle = `rgba(${v}, ${v - 5}, ${v - 10}, 0.24)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle vertical grease streaks
    ctx.strokeStyle = 'rgba(95, 90, 82, 0.20)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const x = rng() * s;
      const y = rng() * s * 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 6, y + 18 + rng() * 34);
      ctx.stroke();
    }
  }, true, 1, 1);

  // 4. Scuffed Cold-War containment steel/polymer armor diffuse & bump
  const armorDiffuse = makeCanvasTexture(128, (ctx, s) => {
    const rng = mulberry32(530401);
    ctx.fillStyle = '#d8d8d8';
    ctx.fillRect(0, 0, s, s);
    // Subtle hammered/rolled plate mottling
    for (let i = 0; i < 40; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const r = 6 + rng() * 18;
      const v = Math.floor(170 + rng() * 55);
      ctx.fillStyle = `rgba(${v},${v},${v},0.18)`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Edge wear & combat scratches
    ctx.strokeStyle = 'rgba(235, 238, 240, 0.34)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 24; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const len = 8 + rng() * 28;
      const ang = (rng() - 0.5) * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
  }, true, 1, 1);

  const armorBump = makeCanvasTexture(128, (ctx, s) => {
    const rng = mulberry32(530402);
    const img = ctx.createImageData(s, s);
    for (let i = 0; i < s * s; i++) {
      const v = Math.floor(124 + (rng() - 0.5) * 38);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = 'rgba(210, 210, 210, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
      const x = rng() * s;
      const y = rng() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 26, y + (rng() - 0.5) * 26);
      ctx.stroke();
    }
  }, false, 2, 2);

  // 5. Charred matted fur & ash hide for Ember Hounds
  const charredDiffuse = makeCanvasTexture(128, (ctx, s) => {
    const rng = mulberry32(530501);
    ctx.fillStyle = '#c8c4c2';
    ctx.fillRect(0, 0, s, s);
    // Coarse directional fur / ash streaks
    for (let i = 0; i < 160; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const v = Math.floor(90 + rng() * 110);
      ctx.strokeStyle = `rgba(${v}, ${Math.max(70, v - 10)}, ${Math.max(65, v - 14)}, 0.35)`;
      ctx.lineWidth = 1 + rng() * 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 5, y + 8 + rng() * 14);
      ctx.stroke();
    }
  }, true, 1, 1);

  const charredBump = makeCanvasTexture(128, (ctx, s) => {
    const rng = mulberry32(530502);
    ctx.fillStyle = '#707070';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 200; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const v = Math.floor(70 + rng() * 145);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 4, y + 6 + rng() * 12);
      ctx.stroke();
    }
  }, false, 2, 2);

  cachedTex = {
    skinDiffuse,
    skinBump,
    fabricDiffuse,
    fabricBump,
    grimeDiffuse,
    armorDiffuse,
    armorBump,
    charredDiffuse,
    charredBump,
  };
  return cachedTex;
}

function createPooledMat(
  params: THREE.MeshStandardMaterialParameters,
  bumpMap?: THREE.Texture,
  bumpScale = 0.015
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    ...params,
    bumpMap: simplifiedActive ? null : bumpMap ?? null,
    bumpScale: bumpMap ? bumpScale : 0,
  });
  if (bumpMap) {
    pooledBumpedMats.push({ mat, bumpMap, bumpScale });
  }
  return mat;
}

export interface StandardDepartmentPalette {
  department: StandardZombieDepartment;
  upper: THREE.MeshStandardMaterial;
  shirt: THREE.MeshStandardMaterial;
  lower: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  stain: THREE.MeshStandardMaterial;
  accentGear: THREE.MeshStandardMaterial;
}

export interface EnemyMaterialLibrary {
  skins: THREE.MeshStandardMaterial[];
  hairMats: THREE.MeshStandardMaterial[];
  eyeStandard: THREE.MeshStandardMaterial;
  eyeSprinter: THREE.MeshStandardMaterial;
  idBadgeCard: THREE.MeshStandardMaterial;
  idBadgeStripe: THREE.MeshStandardMaterial;
  safetyGlass: THREE.MeshStandardMaterial;
  hardHatYellow: THREE.MeshStandardMaterial;
  hardHatWhite: THREE.MeshStandardMaterial;
  securityHelmet: THREE.MeshStandardMaterial;
  securityCap: THREE.MeshStandardMaterial;
  watchCap: THREE.MeshStandardMaterial;
  workGlove: THREE.MeshStandardMaterial;
  departments: Record<StandardZombieDepartment, StandardDepartmentPalette[]>;
  // Agile Test Subject shared materials
  agileSkin: THREE.MeshStandardMaterial;
  agileScrubVariants: THREE.MeshStandardMaterial[];
  agileHarness: THREE.MeshStandardMaterial;
  agileStain: THREE.MeshStandardMaterial;
  agileTelemetry: THREE.MeshStandardMaterial;
  agileEye: THREE.MeshStandardMaterial;
  // Armored Containment Unit shared base materials (plates & core cloned per unit for hit flash/break)
  armoredUnderSuit: THREE.MeshStandardMaterial;
  armoredPolymerGear: THREE.MeshStandardMaterial;
  armoredVisor: THREE.MeshStandardMaterial;
  // Ember Hound shared materials
  houndHide: THREE.MeshStandardMaterial;
  houndMuscle: THREE.MeshStandardMaterial;
  houndEmber: THREE.MeshStandardMaterial;
  houndEye: THREE.MeshStandardMaterial;
  houndFangs: THREE.MeshStandardMaterial;
}

let cachedLib: EnemyMaterialLibrary | null = null;

export function getEnemyMaterialLibrary(): EnemyMaterialLibrary {
  if (cachedLib) return cachedLib;
  const t = getEnemyTextures();

  // 3 grounded, non-plastic weathered skin tones
  const skins = [
    createPooledMat({ color: 0x8b9484, map: t.skinDiffuse, vertexColors: true, roughness: 0.84, metalness: 0.02 }, t.skinBump, 0.012),
    createPooledMat({ color: 0x9b9286, map: t.skinDiffuse, vertexColors: true, roughness: 0.82, metalness: 0.02 }, t.skinBump, 0.012),
    createPooledMat({ color: 0x7e8882, map: t.skinDiffuse, vertexColors: true, roughness: 0.86, metalness: 0.02 }, t.skinBump, 0.012),
  ];

  const hairMats = [
    createPooledMat({ color: 0x26221e, roughness: 0.92, metalness: 0.02 }),
    createPooledMat({ color: 0x4d4a44, roughness: 0.90, metalness: 0.02 }),
    createPooledMat({ color: 0x3b2f26, roughness: 0.91, metalness: 0.02 }),
  ];

  const eyeStandard = new THREE.MeshStandardMaterial({
    color: 0xff6224,
    emissive: 0xd9380c,
    emissiveIntensity: 2.8,
    roughness: 0.25,
    metalness: 0.0,
  });
  eyeStandard.name = 'EyeGlow';

  const eyeSprinter = new THREE.MeshStandardMaterial({
    color: 0xffbe3a,
    emissive: 0xff8c12,
    emissiveIntensity: 4.8,
    roughness: 0.20,
    metalness: 0.0,
  });
  eyeSprinter.name = 'EyeGlowSprinter';

  const leatherDark = createPooledMat(
    { color: 0x26211e, map: t.grimeDiffuse, vertexColors: true, roughness: 0.68, metalness: 0.06 },
    t.skinBump,
    0.008
  );
  const leatherOlive = createPooledMat(
    { color: 0x2f2d25, map: t.grimeDiffuse, vertexColors: true, roughness: 0.72, metalness: 0.06 },
    t.skinBump,
    0.008
  );
  const stainDried = createPooledMat(
    { color: 0x4d201c, map: t.grimeDiffuse, vertexColors: true, roughness: 0.76, metalness: 0.02 }
  );
  const stainGrease = createPooledMat(
    { color: 0x2a2722, map: t.grimeDiffuse, vertexColors: true, roughness: 0.66, metalness: 0.04 }
  );

  // --- RESEARCH PERSONNEL (3 controlled lab coat variations) ---
  const researchPalettes: StandardDepartmentPalette[] = [
    {
      department: 'research',
      upper: createPooledMat({ color: 0xb7b9b0, map: t.fabricDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.01 }, t.fabricBump, 0.014),
      shirt: createPooledMat({ color: 0x5c6d7a, map: t.fabricDiffuse, vertexColors: true, roughness: 0.88, metalness: 0.01 }, t.fabricBump, 0.010),
      lower: createPooledMat({ color: 0x2e333a, map: t.fabricDiffuse, vertexColors: true, roughness: 0.92, metalness: 0.01 }, t.fabricBump, 0.012),
      leather: leatherDark,
      stain: stainDried,
      accentGear: createPooledMat({ color: 0xa6a89e, map: t.fabricDiffuse, roughness: 0.90, metalness: 0.01 }, t.fabricBump, 0.012),
    },
    {
      department: 'research',
      upper: createPooledMat({ color: 0x9aa99d, map: t.fabricDiffuse, vertexColors: true, roughness: 0.91, metalness: 0.01 }, t.fabricBump, 0.014),
      shirt: createPooledMat({ color: 0xc2c0b4, map: t.fabricDiffuse, vertexColors: true, roughness: 0.88, metalness: 0.01 }, t.fabricBump, 0.010),
      lower: createPooledMat({ color: 0x353b38, map: t.fabricDiffuse, vertexColors: true, roughness: 0.92, metalness: 0.01 }, t.fabricBump, 0.012),
      leather: leatherDark,
      stain: stainDried,
      accentGear: createPooledMat({ color: 0x8b9b8e, map: t.fabricDiffuse, roughness: 0.91, metalness: 0.01 }, t.fabricBump, 0.012),
    },
    {
      department: 'research',
      upper: createPooledMat({ color: 0xbdb59f, map: t.grimeDiffuse, vertexColors: true, roughness: 0.92, metalness: 0.01 }, t.fabricBump, 0.014),
      shirt: createPooledMat({ color: 0x454f52, map: t.fabricDiffuse, vertexColors: true, roughness: 0.88, metalness: 0.01 }, t.fabricBump, 0.010),
      lower: createPooledMat({ color: 0x2b2d30, map: t.fabricDiffuse, vertexColors: true, roughness: 0.93, metalness: 0.01 }, t.fabricBump, 0.012),
      leather: leatherDark,
      stain: stainDried,
      accentGear: createPooledMat({ color: 0xaba28d, map: t.grimeDiffuse, roughness: 0.92, metalness: 0.01 }, t.fabricBump, 0.012),
    },
  ];

  // --- MILITARY & SECURITY PERSONNEL (3 olive/charcoal tactical fatigue variations) ---
  const militaryPalettes: StandardDepartmentPalette[] = [
    {
      department: 'military',
      upper: createPooledMat({ color: 0x4f5a44, map: t.fabricDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.02 }, t.fabricBump, 0.016),
      shirt: createPooledMat({ color: 0x343831, map: t.fabricDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.01 }),
      lower: createPooledMat({ color: 0x3e4637, map: t.fabricDiffuse, vertexColors: true, roughness: 0.92, metalness: 0.02 }, t.fabricBump, 0.014),
      leather: leatherOlive,
      stain: stainDried,
      accentGear: createPooledMat({ color: 0x2d322c, map: t.armorDiffuse, roughness: 0.68, metalness: 0.14 }, t.armorBump, 0.012),
    },
    {
      department: 'military',
      upper: createPooledMat({ color: 0x3b424c, map: t.fabricDiffuse, vertexColors: true, roughness: 0.88, metalness: 0.02 }, t.fabricBump, 0.016),
      shirt: createPooledMat({ color: 0x262b30, map: t.fabricDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.01 }),
      lower: createPooledMat({ color: 0x2b3038, map: t.fabricDiffuse, vertexColors: true, roughness: 0.91, metalness: 0.02 }, t.fabricBump, 0.014),
      leather: leatherDark,
      stain: stainDried,
      accentGear: createPooledMat({ color: 0x23282e, map: t.armorDiffuse, roughness: 0.64, metalness: 0.16 }, t.armorBump, 0.012),
    },
    {
      department: 'military',
      upper: createPooledMat({ color: 0x5d5848, map: t.grimeDiffuse, vertexColors: true, roughness: 0.91, metalness: 0.02 }, t.fabricBump, 0.016),
      shirt: createPooledMat({ color: 0x3c3a32, map: t.fabricDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.01 }),
      lower: createPooledMat({ color: 0x413f36, map: t.fabricDiffuse, vertexColors: true, roughness: 0.92, metalness: 0.02 }, t.fabricBump, 0.014),
      leather: leatherOlive,
      stain: stainDried,
      accentGear: createPooledMat({ color: 0x36342b, map: t.armorDiffuse, roughness: 0.68, metalness: 0.14 }, t.armorBump, 0.012),
    },
  ];

  // --- MAINTENANCE PERSONNEL (3 worn industrial coverall variations) ---
  const maintenancePalettes: StandardDepartmentPalette[] = [
    {
      department: 'maintenance',
      upper: createPooledMat({ color: 0x455a6e, map: t.grimeDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.02 }, t.fabricBump, 0.016),
      shirt: createPooledMat({ color: 0x7a766d, map: t.fabricDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.01 }),
      lower: createPooledMat({ color: 0x3c4e60, map: t.grimeDiffuse, vertexColors: true, roughness: 0.92, metalness: 0.02 }, t.fabricBump, 0.016),
      leather: leatherDark,
      stain: stainGrease,
      accentGear: createPooledMat({ color: 0x383430, map: t.grimeDiffuse, roughness: 0.72, metalness: 0.12 }),
    },
    {
      department: 'maintenance',
      upper: createPooledMat({ color: 0x6c513e, map: t.grimeDiffuse, vertexColors: true, roughness: 0.92, metalness: 0.02 }, t.fabricBump, 0.016),
      shirt: createPooledMat({ color: 0x5c5850, map: t.fabricDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.01 }),
      lower: createPooledMat({ color: 0x584234, map: t.grimeDiffuse, vertexColors: true, roughness: 0.93, metalness: 0.02 }, t.fabricBump, 0.016),
      leather: leatherDark,
      stain: stainGrease,
      accentGear: createPooledMat({ color: 0x342f2a, map: t.grimeDiffuse, roughness: 0.74, metalness: 0.12 }),
    },
    {
      department: 'maintenance',
      upper: createPooledMat({ color: 0x5a6058, map: t.grimeDiffuse, vertexColors: true, roughness: 0.91, metalness: 0.02 }, t.fabricBump, 0.016),
      shirt: createPooledMat({ color: 0x464843, map: t.fabricDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.01 }),
      lower: createPooledMat({ color: 0x4c524a, map: t.grimeDiffuse, vertexColors: true, roughness: 0.92, metalness: 0.02 }, t.fabricBump, 0.016),
      leather: leatherOlive,
      stain: stainGrease,
      accentGear: createPooledMat({ color: 0x383834, map: t.grimeDiffuse, roughness: 0.72, metalness: 0.12 }),
    },
  ];

  // Shared accessory materials
  const idBadgeCard = createPooledMat({ color: 0xd9d7cc, roughness: 0.55, metalness: 0.05 });
  const idBadgeStripe = createPooledMat({ color: 0x265c96, roughness: 0.50, metalness: 0.05 });
  const safetyGlass = createPooledMat({ color: 0x8ea4a8, roughness: 0.22, metalness: 0.35 });
  const hardHatYellow = createPooledMat({ color: 0xb88f28, map: t.armorDiffuse, roughness: 0.52, metalness: 0.08 }, t.armorBump, 0.008);
  const hardHatWhite = createPooledMat({ color: 0xbcbab0, map: t.armorDiffuse, roughness: 0.54, metalness: 0.08 }, t.armorBump, 0.008);
  const securityHelmet = createPooledMat({ color: 0x373f36, map: t.armorDiffuse, roughness: 0.54, metalness: 0.36 }, t.armorBump, 0.012);
  const securityCap = createPooledMat({ color: 0x2b313a, map: t.fabricDiffuse, roughness: 0.88, metalness: 0.02 });
  const watchCap = createPooledMat({ color: 0x393c42, map: t.fabricDiffuse, roughness: 0.94, metalness: 0.01 });
  const workGlove = createPooledMat({ color: 0x6b5638, map: t.grimeDiffuse, roughness: 0.80, metalness: 0.03 });

  // --- AGILE TEST SUBJECT (3 restrained clinical specimen variations) ---
  const agileSkin = createPooledMat(
    { color: 0x7b8685, map: t.skinDiffuse, vertexColors: true, roughness: 0.78, metalness: 0.03 },
    t.skinBump,
    0.014
  );
  const agileScrubVariants = [
    createPooledMat({ color: 0x637a76, map: t.fabricDiffuse, vertexColors: true, roughness: 0.90, metalness: 0.01 }, t.fabricBump, 0.014),
    createPooledMat({ color: 0x9b998e, map: t.grimeDiffuse, vertexColors: true, roughness: 0.91, metalness: 0.01 }, t.fabricBump, 0.014),
    createPooledMat({ color: 0x3b4248, map: t.grimeDiffuse, vertexColors: true, roughness: 0.89, metalness: 0.02 }, t.fabricBump, 0.014),
  ];
  const agileHarness = createPooledMat(
    { color: 0x262b30, map: t.armorDiffuse, vertexColors: true, roughness: 0.62, metalness: 0.24 },
    t.armorBump,
    0.010
  );
  const agileStain = createPooledMat({ color: 0x3c2020, map: t.grimeDiffuse, vertexColors: true, roughness: 0.78, metalness: 0.02 });
  const agileTelemetry = new THREE.MeshStandardMaterial({
    color: 0x32d8c8,
    emissive: 0x16a89a,
    emissiveIntensity: 2.1,
    roughness: 0.22,
    metalness: 0.15,
  });
  const agileEye = new THREE.MeshStandardMaterial({
    color: 0xb0f048,
    emissive: 0x78c81c,
    emissiveIntensity: 3.4,
    roughness: 0.18,
    metalness: 0.0,
  });

  // --- ARMORED CONTAINMENT UNIT shared base materials ---
  const armoredUnderSuit = createPooledMat(
    { color: 0x3e443e, map: t.fabricDiffuse, vertexColors: true, roughness: 0.84, metalness: 0.12 },
    t.fabricBump,
    0.016
  );
  const armoredPolymerGear = createPooledMat(
    { color: 0x282d33, map: t.armorDiffuse, vertexColors: true, roughness: 0.58, metalness: 0.26 },
    t.armorBump,
    0.014
  );
  const armoredVisor = new THREE.MeshStandardMaterial({
    color: 0xff6e20,
    emissive: 0xe8420c,
    emissiveIntensity: 3.4,
    roughness: 0.18,
    metalness: 0.15,
  });

  // --- EMBER HOUND shared materials ---
  const houndHide = createPooledMat(
    { color: 0x221c1a, map: t.charredDiffuse, vertexColors: true, roughness: 0.91, metalness: 0.03 },
    t.charredBump,
    0.022
  );
  const houndMuscle = createPooledMat(
    { color: 0x452018, map: t.charredDiffuse, vertexColors: true, roughness: 0.78, metalness: 0.04 },
    t.skinBump,
    0.016
  );
  const houndEmber = new THREE.MeshStandardMaterial({
    color: 0xff7020,
    emissive: 0xf03c06,
    emissiveIntensity: 2.8,
    roughness: 0.30,
    metalness: 0.04,
  });
  const houndEye = new THREE.MeshStandardMaterial({
    color: 0xffb838,
    emissive: 0xff6208,
    emissiveIntensity: 4.5,
    roughness: 0.18,
    metalness: 0.0,
  });
  const houndFangs = createPooledMat({ color: 0xc8beaa, vertexColors: true, roughness: 0.44, metalness: 0.02 });

  cachedLib = {
    skins,
    hairMats,
    eyeStandard,
    eyeSprinter,
    idBadgeCard,
    idBadgeStripe,
    safetyGlass,
    hardHatYellow,
    hardHatWhite,
    securityHelmet,
    securityCap,
    watchCap,
    workGlove,
    departments: {
      research: researchPalettes,
      military: militaryPalettes,
      maintenance: maintenancePalettes,
    },
    agileSkin,
    agileScrubVariants,
    agileHarness,
    agileStain,
    agileTelemetry,
    agileEye,
    armoredUnderSuit,
    armoredPolymerGear,
    armoredVisor,
    houndHide,
    houndMuscle,
    houndEmber,
    houndEye,
    houndFangs,
  };
  return cachedLib;
}

/**
 * Creates the per-instance hit-flashable armor plate & weak-point materials for an
 * Armored Containment Unit while reusing the cached procedural steel/polymer textures.
 */
export function createArmoredUnitInstanceMats(variantIndex: number): {
  plateSteel: THREE.MeshStandardMaterial;
  plateHazard: THREE.MeshStandardMaterial;
  weakPointCore: THREE.MeshStandardMaterial;
} {
  const t = getEnemyTextures();
  const isOlive = variantIndex % 2 === 1;
  const plateSteel = new THREE.MeshStandardMaterial({
    color: isOlive ? 0x3b4438 : 0x343c46,
    map: t.armorDiffuse,
    bumpMap: simplifiedActive ? null : t.armorBump,
    bumpScale: simplifiedActive ? 0 : 0.016,
    vertexColors: true,
    roughness: 0.46,
    metalness: 0.68,
  });
  const plateHazard = new THREE.MeshStandardMaterial({
    color: isOlive ? 0x7c4e28 : 0x8e6624,
    map: t.armorDiffuse,
    bumpMap: simplifiedActive ? null : t.armorBump,
    bumpScale: simplifiedActive ? 0 : 0.016,
    vertexColors: true,
    roughness: 0.54,
    metalness: 0.34,
  });
  const weakPointCore = new THREE.MeshStandardMaterial({
    color: 0x54f2ff,
    emissive: 0x18d4ff,
    emissiveIntensity: 3.2,
    roughness: 0.16,
    metalness: 0.2,
  });
  return { plateSteel, plateHazard, weakPointCore };
}

/**
 * Scales enemy material complexity cleanly for Low / Potato presets (100% reversible).
 */
export function setEnemyMaterialQuality(simplified: boolean): void {
  if (simplifiedActive === simplified) return;
  simplifiedActive = simplified;
  for (let i = 0; i < pooledBumpedMats.length; i++) {
    const entry = pooledBumpedMats[i];
    entry.mat.bumpMap = simplified ? null : entry.bumpMap;
    entry.mat.bumpScale = simplified ? 0 : entry.bumpScale;
    entry.mat.needsUpdate = true;
  }
}
