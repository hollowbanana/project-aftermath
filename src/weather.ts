import * as THREE from 'three';
import { GraphicsSettings, ParticleQuality } from './types';

// Strict world-space bounds for Sector 12: Exterior Security Grounds (x: -24..24, z: 7..45)
// Inset slightly from perimeter walls/facade so ash and mist never bleed into adjacent indoor buildings.
const EXT_MIN_X = -23.2;
const EXT_MAX_X = 23.2;
const EXT_MIN_Z = 8.0;
const EXT_MAX_Z = 44.0;
const EXT_SPAN_X = EXT_MAX_X - EXT_MIN_X;
const EXT_SPAN_Z = EXT_MAX_Z - EXT_MIN_Z;

const ASH_MIN_Y = 0.08;
const ASH_MAX_Y = 12.0;

const MIST_MIN_X = EXT_MIN_X + 2.4;
const MIST_MAX_X = EXT_MAX_X - 2.4;
const MIST_MIN_Z = EXT_MIN_Z + 2.4;
const MIST_MAX_Z = EXT_MAX_Z - 2.4;
const MIST_SPAN_X = MIST_MAX_X - MIST_MIN_X;
const MIST_SPAN_Z = MIST_MAX_Z - MIST_MIN_Z;

const MAX_ASH_COUNT = 380;
const MAX_MIST_COUNT = 88;

export interface ExteriorWeatherDebugState {
  visible: boolean;
  particleQuality: ParticleQuality;
  activeAshCount: number;
  maxAshCount: number;
  activeMistCount: number;
  maxMistCount: number;
  cameraNearExterior: boolean;
}

/**
 * Pooled, zero-allocation outdoor atmospheric weather system scoped exclusively
 * to Sector 12: Exterior Security Grounds.
 * Renders two distinct outdoor layers:
 *   1. Light falling ash flakes & occasional warm drifting embers
 *   2. Low-lying drifting ground mist hugging the exterior asphalt yard
 * Respects Graphics Presets (Ultra, Medium, Low, Potato) via setDrawRange & visibility.
 */
export class ExteriorWeatherSystem {
  public readonly group: THREE.Group;

  private ashPoints: THREE.Points;
  private ashGeo: THREE.BufferGeometry;
  private ashMat: THREE.PointsMaterial;
  private ashPos: Float32Array;
  private ashBaseColors: Float32Array;
  private ashColors: Float32Array;
  private ashFallSpeed: Float32Array;
  private ashDriftPhase: Float32Array;
  private ashDriftAmp: Float32Array;
  private ashIsEmber: Uint8Array;

  private mistPoints: THREE.Points;
  private mistGeo: THREE.BufferGeometry;
  private mistMat: THREE.PointsMaterial;
  private mistPos: Float32Array;
  private mistSpeedX: Float32Array;
  private mistSpeedZ: Float32Array;
  private mistBaseY: Float32Array;
  private mistPhase: Float32Array;

  private activeAshCount = MAX_ASH_COUNT;
  private activeMistCount = MAX_MIST_COUNT;
  private particleQuality: ParticleQuality = 'medium';
  private enabled = true;
  private cameraNearExterior = false;
  private elapsed = 0;

  private tmpBaseCol = new THREE.Color();
  private tmpSpecialMistCol = new THREE.Color(0x523128);
  private tmpNormalMistCol = new THREE.Color(0x9ab2c8);

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'ExteriorWeatherSystem';

    // --------------------------------------------------------
    // 1. FALLING ASH FLAKES & EMBERS (POOLED BUFFER)
    // --------------------------------------------------------
    this.ashPos = new Float32Array(MAX_ASH_COUNT * 3);
    this.ashBaseColors = new Float32Array(MAX_ASH_COUNT * 3);
    this.ashColors = new Float32Array(MAX_ASH_COUNT * 3);
    this.ashFallSpeed = new Float32Array(MAX_ASH_COUNT);
    this.ashDriftPhase = new Float32Array(MAX_ASH_COUNT);
    this.ashDriftAmp = new Float32Array(MAX_ASH_COUNT);
    this.ashIsEmber = new Uint8Array(MAX_ASH_COUNT);

    const ashCol = new THREE.Color();
    for (let i = 0; i < MAX_ASH_COUNT; i++) {
      this.ashPos[i * 3] = EXT_MIN_X + Math.random() * EXT_SPAN_X;
      this.ashPos[i * 3 + 1] = ASH_MIN_Y + Math.random() * (ASH_MAX_Y - ASH_MIN_Y);
      this.ashPos[i * 3 + 2] = EXT_MIN_Z + Math.random() * EXT_SPAN_Z;

      const isEmber = Math.random() < 0.16 ? 1 : 0;
      this.ashIsEmber[i] = isEmber;
      if (isEmber) {
        ashCol.setHex(Math.random() < 0.5 ? 0xff7b38 : 0xe85a22);
        this.ashFallSpeed[i] = 0.42 + Math.random() * 0.48;
      } else {
        const shade = 0.68 + Math.random() * 0.24;
        ashCol.setRGB(shade * 0.92, shade * 0.96, shade);
        this.ashFallSpeed[i] = 0.52 + Math.random() * 0.68;
      }

      this.ashBaseColors[i * 3] = ashCol.r;
      this.ashBaseColors[i * 3 + 1] = ashCol.g;
      this.ashBaseColors[i * 3 + 2] = ashCol.b;
      this.ashColors[i * 3] = ashCol.r;
      this.ashColors[i * 3 + 1] = ashCol.g;
      this.ashColors[i * 3 + 2] = ashCol.b;

      this.ashDriftPhase[i] = Math.random() * Math.PI * 2;
      this.ashDriftAmp[i] = 0.22 + Math.random() * 0.48;
    }

    this.ashGeo = new THREE.BufferGeometry();
    const ashPosAttr = new THREE.BufferAttribute(this.ashPos, 3);
    ashPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.ashGeo.setAttribute('position', ashPosAttr);
    this.ashGeo.setAttribute('color', new THREE.BufferAttribute(this.ashColors, 3));
    // Pre-set bounding sphere covering Exterior Security Grounds so frustum culling is exact & fast
    this.ashGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6.0, 26.0), 34.0);

    const ashTex = this.createAshFlakeTexture();
    this.ashMat = new THREE.PointsMaterial({
      map: ashTex,
      size: 0.145,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      alphaTest: 0.02,
      fog: true,
    });

    this.ashPoints = new THREE.Points(this.ashGeo, this.ashMat);
    this.ashPoints.name = 'ExteriorFallingAsh';
    this.ashPoints.frustumCulled = true;
    this.group.add(this.ashPoints);

    // --------------------------------------------------------
    // 2. LOW-LYING DRIFTING GROUND MIST (POOLED BUFFER)
    // --------------------------------------------------------
    this.mistPos = new Float32Array(MAX_MIST_COUNT * 3);
    this.mistSpeedX = new Float32Array(MAX_MIST_COUNT);
    this.mistSpeedZ = new Float32Array(MAX_MIST_COUNT);
    this.mistBaseY = new Float32Array(MAX_MIST_COUNT);
    this.mistPhase = new Float32Array(MAX_MIST_COUNT);

    for (let i = 0; i < MAX_MIST_COUNT; i++) {
      this.mistPos[i * 3] = MIST_MIN_X + Math.random() * MIST_SPAN_X;
      const by = 0.45 + Math.random() * 1.15;
      this.mistBaseY[i] = by;
      this.mistPos[i * 3 + 1] = by;
      this.mistPos[i * 3 + 2] = MIST_MIN_Z + Math.random() * MIST_SPAN_Z;

      // Prevailing slow cool breeze drifting across the security yard
      this.mistSpeedX[i] = 0.32 + Math.random() * 0.42;
      this.mistSpeedZ[i] = 0.08 + (Math.random() - 0.5) * 0.28;
      this.mistPhase[i] = Math.random() * Math.PI * 2;
    }

    this.mistGeo = new THREE.BufferGeometry();
    const mistPosAttr = new THREE.BufferAttribute(this.mistPos, 3);
    mistPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.mistGeo.setAttribute('position', mistPosAttr);
    this.mistGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 26.0), 34.0);

    const mistTex = this.createMistPuffTexture();
    this.mistMat = new THREE.PointsMaterial({
      map: mistTex,
      color: 0x9ab2c8,
      size: 6.8,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.145,
      depthWrite: false,
      fog: true,
    });

    this.mistPoints = new THREE.Points(this.mistGeo, this.mistMat);
    this.mistPoints.name = 'ExteriorDriftingMist';
    this.mistPoints.frustumCulled = true;
    this.group.add(this.mistPoints);

    scene.add(this.group);
  }

  private createAshFlakeTexture(): THREE.CanvasTexture {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, size, size);
      const grad = ctx.createRadialGradient(size * 0.46, size * 0.44, 1, size * 0.5, size * 0.5, size * 0.45);
      grad.addColorStop(0, 'rgba(255,255,255,1.0)');
      grad.addColorStop(0.45, 'rgba(235,240,248,0.85)');
      grad.addColorStop(0.8, 'rgba(195,205,218,0.28)');
      grad.addColorStop(1, 'rgba(180,190,205,0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(size * 0.5, size * 0.5, size * 0.44, size * 0.34, 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  private createMistPuffTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, size, size);
      const lobes: Array<[number, number, number, number]> = [
        [32, 34, 28, 0.55],
        [22, 32, 20, 0.38],
        [43, 33, 21, 0.36],
        [32, 24, 18, 0.28],
      ];
      for (const [cx, cy, r, a] of lobes) {
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(0.55, `rgba(225,236,248,${a * 0.42})`);
        g.addColorStop(1, 'rgba(200,218,236,0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Scales particle pool draw range & visibility according to Graphics Presets:
   * - Ultra (high):    100% ash + 100% mist
   * - Medium (medium): 55% ash + 60% mist
   * - Low (low):       22% ash + 28% mist
   * - Potato (minimal): disabled (0 draw calls, 0 CPU updates)
   */
  public applyGraphicsSettings(g: GraphicsSettings): void {
    this.particleQuality = g.particleQuality;
    if (g.particleQuality === 'minimal' || g.preset === 'potato') {
      this.enabled = false;
      this.activeAshCount = 0;
      this.activeMistCount = 0;
      this.group.visible = false;
      this.ashGeo.setDrawRange(0, 0);
      this.mistGeo.setDrawRange(0, 0);
      return;
    }

    this.enabled = true;
    const ashFrac = g.particleQuality === 'high' ? 1.0 : g.particleQuality === 'medium' ? 0.55 : 0.22;
    const mistFrac = g.particleQuality === 'high' ? 1.0 : g.particleQuality === 'medium' ? 0.60 : 0.28;

    this.activeAshCount = Math.floor(MAX_ASH_COUNT * ashFrac);
    this.activeMistCount = Math.floor(MAX_MIST_COUNT * mistFrac);

    this.ashGeo.setDrawRange(0, this.activeAshCount);
    this.mistGeo.setDrawRange(0, this.activeMistCount);
    this.ashPoints.visible = this.activeAshCount > 0;
    this.mistPoints.visible = this.activeMistCount > 0;
    this.group.visible = true;
  }

  public update(
    dt: number,
    cameraZ: number,
    specialAtmoBlend: number,
    exteriorBlend?: number,
    powerOn = false
  ): void {
    if (!this.enabled) return;

    // Smoothly fade outdoor ash & mist near interior-to-exterior transitions (zero pop-in at z=2)
    const zProx = THREE.MathUtils.clamp((cameraZ - 1.5) / 6.5, 0, 1);
    const visFactor =
      typeof exteriorBlend === 'number' ? Math.max(exteriorBlend, zProx * 0.65) : zProx;
    const nearExterior = visFactor > 0.02;
    this.cameraNearExterior = nearExterior;
    this.group.visible = nearExterior;
    if (!nearExterior) return;

    this.elapsed += dt;
    const t = this.elapsed;
    const ab = specialAtmoBlend;

    // 1. Update active Falling Ash Flakes & Embers
    const ashWindX = 0.42 + Math.sin(t * 0.35) * 0.18 + ab * 0.35;
    const ashWindZ = 0.16 + Math.cos(t * 0.28) * 0.10;
    const ashPos = this.ashPos;
    const ashCount = this.activeAshCount;

    for (let i = 0; i < ashCount; i++) {
      const idx = i * 3;
      const phase = this.ashDriftPhase[i];
      const amp = this.ashDriftAmp[i];
      const flutterX = Math.sin(t * 1.45 + phase) * amp;
      const flutterZ = Math.cos(t * 1.15 + phase * 1.3) * amp * 0.7;

      let x = ashPos[idx] + (ashWindX + flutterX) * dt;
      let y = ashPos[idx + 1] - this.ashFallSpeed[i] * (1 + ab * 0.28) * dt;
      let z = ashPos[idx + 2] + (ashWindZ + flutterZ) * dt;

      if (y < ASH_MIN_Y) {
        y = ASH_MAX_Y - (ASH_MIN_Y - y) * 0.5;
        x = EXT_MIN_X + ((x - EXT_MIN_X + EXT_SPAN_X) % EXT_SPAN_X);
      }
      if (x > EXT_MAX_X) x -= EXT_SPAN_X;
      else if (x < EXT_MIN_X) x += EXT_SPAN_X;
      if (z > EXT_MAX_Z) z -= EXT_SPAN_Z;
      else if (z < EXT_MIN_Z) z += EXT_SPAN_Z;

      ashPos[idx] = x;
      ashPos[idx + 1] = y;
      ashPos[idx + 2] = z;
    }
    (this.ashGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    this.ashMat.opacity = THREE.MathUtils.lerp(0.76, 0.90, ab) * visFactor;
    this.ashMat.size = THREE.MathUtils.lerp(0.145, 0.175, ab);

    // 2. Update active Low-Lying Drifting Mist (responds subtly to exterior floodlight power state)
    const mistPos = this.mistPos;
    const mistCount = this.activeMistCount;
    for (let i = 0; i < mistCount; i++) {
      const idx = i * 3;
      let x = mistPos[idx] + this.mistSpeedX[i] * (1 + ab * 0.35) * dt;
      let z = mistPos[idx + 2] + this.mistSpeedZ[i] * dt;
      const y = this.mistBaseY[i] + Math.sin(t * 0.55 + this.mistPhase[i]) * 0.14;

      if (x > MIST_MAX_X) x -= MIST_SPAN_X;
      else if (x < MIST_MIN_X) x += MIST_SPAN_X;
      if (z > MIST_MAX_Z) z -= MIST_SPAN_Z;
      else if (z < MIST_MIN_Z) z += MIST_SPAN_Z;

      mistPos[idx] = x;
      mistPos[idx + 1] = y;
      mistPos[idx + 2] = z;
    }
    (this.mistGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    this.tmpBaseCol
      .setHex(powerOn ? 0xaec6de : 0x7e94ac)
      .lerp(this.tmpSpecialMistCol, ab * 0.8);
    this.mistMat.color.copy(this.tmpBaseCol);
    this.mistMat.opacity = THREE.MathUtils.lerp(powerOn ? 0.155 : 0.125, 0.185, ab) * visFactor;
  }

  public getDebugState(): ExteriorWeatherDebugState {
    return {
      visible: this.group.visible,
      particleQuality: this.particleQuality,
      activeAshCount: this.activeAshCount,
      maxAshCount: MAX_ASH_COUNT,
      activeMistCount: this.activeMistCount,
      maxMistCount: MAX_MIST_COUNT,
      cameraNearExterior: this.cameraNearExterior,
    };
  }
}
