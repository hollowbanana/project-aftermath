import * as THREE from 'three';
import { ParticleQuality, WeaponCategory } from './types';

export type ImpactSurfaceType = 'metal' | 'concrete' | 'wood' | 'flesh' | 'armor' | 'weakpoint' | 'ember' | 'energy';

interface SmokePuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  rotSpeed: number;
}

interface ShellCasing {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  bounces: number;
  floorY: number;
}

interface DebrisChunk {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  floorY: number;
}

interface PooledBlastLight {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  peakIntensity: number;
}

interface PooledShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  startScale: number;
  maxScale: number;
  baseOpacity: number;
}

interface EnvSparkEmitter {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  timer: number;
  minInterval: number;
  maxInterval: number;
  zone: string;
}

interface EnvSteamEmitter {
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  timer: number;
  interval: number;
  zone: string;
}

interface EnvVentEmitter {
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  timer: number;
  interval: number;
}

export interface VfxPerformanceCounters {
  activeSmoke: number;
  activeShells: number;
  activeDebris: number;
  activeRings: number;
  activeLights: number;
}

function createSoftSmokeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 2, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.38, 'rgba(232, 236, 240, 0.58)');
  grad.addColorStop(0.72, 'rgba(180, 188, 196, 0.18)');
  grad.addColorStop(1.0, 'rgba(150, 158, 166, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMuzzleStarTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Radial hot core
  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, size * 0.44);
  core.addColorStop(0.0, 'rgba(255, 255, 248, 1.0)');
  core.addColorStop(0.24, 'rgba(255, 232, 165, 0.92)');
  core.addColorStop(0.55, 'rgba(255, 160, 58, 0.42)');
  core.addColorStop(1.0, 'rgba(255, 90, 18, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Crisp directional star spikes (6 spikes, slightly asymmetric for realism)
  ctx.save();
  ctx.translate(cx, cy);
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3, Math.PI, (4 * Math.PI) / 3, (5 * Math.PI) / 3];
  for (let i = 0; i < angles.length; i++) {
    ctx.save();
    ctx.rotate(angles[i]);
    const len = i % 2 === 0 ? size * 0.48 : size * 0.36;
    const width = i % 2 === 0 ? 9 : 6;
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0.0, 'rgba(255, 252, 235, 0.96)');
    g.addColorStop(0.45, 'rgba(255, 198, 92, 0.65)');
    g.addColorStop(1.0, 'rgba(255, 120, 32, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -width * 0.5);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, width * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a directional multi-plane muzzle flash group (front star + forward flame plume +
 * side compensator vents) that scales cleanly per weapon category without obscuring ADS sights.
 */
export function createDirectionalMuzzleFlash(): {
  group: THREE.Group;
  starMat: THREE.MeshBasicMaterial;
  plumeMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const starTex = createMuzzleStarTexture();

  const starMat = new THREE.MeshBasicMaterial({
    map: starTex,
    color: 0xffd27a,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const plumeMat = new THREE.MeshBasicMaterial({
    map: starTex,
    color: 0xffb347,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff8e6,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Front-facing star cross-plane
  const starPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), starMat);
  starPlane.position.set(0, 0, -0.02);
  group.add(starPlane);

  // Two crossed forward flame plumes along -Z
  const plumeH = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.34), plumeMat);
  plumeH.rotation.x = Math.PI / 2;
  plumeH.position.set(0, 0, -0.15);
  group.add(plumeH);

  const plumeV = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.34), plumeMat);
  plumeV.rotation.x = Math.PI / 2;
  plumeV.rotation.y = Math.PI / 2;
  plumeV.position.set(0, 0, -0.15);
  group.add(plumeV);

  // Small hot center core
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), coreMat);
  core.position.set(0, 0, -0.03);
  group.add(core);

  group.visible = false;
  return { group, starMat, plumeMat, coreMat };
}

/**
 * Pooled cinematic VFX manager for weapon effects, layered explosions,
 * surface-specific bullet impacts, shell casings, and facility environmental effects.
 * Keeps all PointLights permanently attached (toggled via intensity = 0) so
 * WebGL2 never triggers mid-combat shader recompiles.
 */
export class CinematicVfxManager {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private particleQuality: ParticleQuality = 'medium';

  private smokeTex: THREE.CanvasTexture;
  private smokeGeo = new THREE.PlaneGeometry(0.45, 0.45);
  private shellBrassGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.024, 6);
  private shellHullGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.034, 6);
  private debrisGeo = new THREE.DodecahedronGeometry(0.038, 0);
  private ringGeo = new THREE.RingGeometry(0.76, 1.0, 32);

  private shellBrassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b14a,
    metalness: 0.85,
    roughness: 0.28,
  });
  private shellHullMat = new THREE.MeshStandardMaterial({
    color: 0xb82921,
    metalness: 0.2,
    roughness: 0.52,
  });
  private debrisDarkMat = new THREE.MeshStandardMaterial({
    color: 0x35393e,
    roughness: 0.88,
    metalness: 0.12,
  });
  private debrisHotMat = new THREE.MeshBasicMaterial({
    color: 0xff8c38,
  });

  private smokePool: THREE.Mesh[] = [];
  private activeSmoke: SmokePuff[] = [];

  private shellPool: THREE.Mesh[] = [];
  private activeShells: ShellCasing[] = [];

  private debrisPool: THREE.Mesh[] = [];
  private activeDebris: DebrisChunk[] = [];

  private ringPool: THREE.Mesh[] = [];
  private activeRings: PooledShockRing[] = [];

  // Always-attached pooled transient lights (never added/removed during gameplay!)
  private blastLights: PooledBlastLight[] = [];

  // Curated facility environmental VFX emitters
  private envSparkEmitters: EnvSparkEmitter[] = [];
  private envSteamEmitters: EnvSteamEmitter[] = [];
  private envVentEmitters: EnvVentEmitter[] = [];

  private sparkCallback: (pos: THREE.Vector3, colorHex: number, count: number) => void;
  private getFloorHeightAt: (x: number, z: number) => number;
  private tmpVec = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    sparkCallback: (pos: THREE.Vector3, colorHex: number, count: number) => void,
    getFloorHeightAt: (x: number, z: number) => number
  ) {
    this.scene = scene;
    this.camera = camera;
    this.sparkCallback = sparkCallback;
    this.getFloorHeightAt = getFloorHeightAt;
    this.smokeTex = createSoftSmokeTexture();

    // Pre-allocate 2 transient blast/lightning lights kept permanently in scene at intensity 0
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xff9a3c, 0, 18, 1.5);
      light.position.set(0, -40, 0);
      this.scene.add(light);
      this.blastLights.push({ light, life: 0, maxLife: 0.35, peakIntensity: 0 });
    }

    this.initFacilityEnvironmentalEmitters();
  }

  public setParticleQuality(q: ParticleQuality): void {
    this.particleQuality = q;
  }

  public getCounters(): VfxPerformanceCounters {
    let activeLights = 0;
    for (let i = 0; i < this.blastLights.length; i++) {
      if (this.blastLights[i].life > 0) activeLights++;
    }
    return {
      activeSmoke: this.activeSmoke.length,
      activeShells: this.activeShells.length,
      activeDebris: this.activeDebris.length,
      activeRings: this.activeRings.length,
      activeLights,
    };
  }

  private getMaxSmoke(): number {
    switch (this.particleQuality) {
      case 'high':
        return 72;
      case 'medium':
        return 46;
      case 'low':
        return 22;
      case 'minimal':
        return 10;
    }
  }

  private getMaxShells(): number {
    switch (this.particleQuality) {
      case 'high':
        return 28;
      case 'medium':
        return 16;
      case 'low':
        return 8;
      case 'minimal':
        return 0;
    }
  }

  private getMaxDebris(): number {
    switch (this.particleQuality) {
      case 'high':
        return 36;
      case 'medium':
        return 22;
      case 'low':
        return 10;
      case 'minimal':
        return 4;
    }
  }

  /**
   * Configures muzzle flash scale & color based on weapon class and overclock state.
   */
  public configureMuzzleFlash(
    flash: {
      group: THREE.Group;
      starMat: THREE.MeshBasicMaterial;
      plumeMat: THREE.MeshBasicMaterial;
      coreMat: THREE.MeshBasicMaterial;
    },
    category: WeaponCategory,
    colorHex: number,
    overclocked: boolean,
    isAds: boolean
  ): { lightIntensity: number; duration: number } {
    const adsScale = isAds ? 0.62 : 1.0;
    let sx = 1.0;
    let sy = 1.0;
    let sz = 1.0;
    let lightIntensity = 6.5;
    let duration = 0.048;

    switch (category) {
      case 'pistol':
        sx = 0.72;
        sy = 0.72;
        sz = 0.78;
        lightIntensity = 5.4;
        duration = 0.042;
        break;
      case 'smg':
        sx = 0.78;
        sy = 0.78;
        sz = 0.85;
        lightIntensity = 5.8;
        duration = 0.04;
        break;
      case 'ar':
        sx = 0.98;
        sy = 0.92;
        sz = 1.12;
        lightIntensity = 7.4;
        duration = 0.048;
        break;
      case 'lmg':
        sx = 1.12;
        sy = 1.04;
        sz = 1.24;
        lightIntensity = 8.4;
        duration = 0.054;
        break;
      case 'shotgun':
        sx = 1.42;
        sy = 1.32;
        sz = 1.35;
        lightIntensity = 10.2;
        duration = 0.068;
        break;
      case 'sniper':
        sx = 1.25;
        sy = 0.95;
        sz = 1.55;
        lightIntensity = 10.5;
        duration = 0.065;
        break;
      case 'plasma':
      case 'cryo':
      case 'singularity':
      case 'vortex_pulse':
        sx = 1.18;
        sy = 1.18;
        sz = 1.35;
        lightIntensity = 10.0;
        duration = 0.065;
        break;
      case 'resonance':
        // Restrained industrial electromagnetic discharge flash (no excessive neon flare)
        sx = 0.92;
        sy = 0.92;
        sz = 1.08;
        lightIntensity = 6.8;
        duration = 0.052;
        break;
    }

    const jitter = 0.88 + Math.random() * 0.24;
    flash.group.scale.set(sx * adsScale * jitter, sy * adsScale * jitter, sz * adsScale * jitter);
    flash.group.rotation.z = Math.random() * Math.PI * 2;
    flash.starMat.color.setHex(colorHex);
    flash.plumeMat.color.setHex(overclocked ? 0xd980ff : colorHex);
    flash.coreMat.color.setHex(overclocked ? 0xf5e0ff : 0xfff8e6);
    flash.group.visible = true;

    if (this.particleQuality === 'minimal') {
      lightIntensity *= 0.45;
    } else if (this.particleQuality === 'low') {
      lightIntensity *= 0.7;
    }
    return { lightIntensity, duration };
  }

  /**
   * Spawns a brief wisp of muzzle smoke at the barrel tip in world space.
   */
  public spawnMuzzleSmoke(worldPos: THREE.Vector3, forwardDir: THREE.Vector3, category: WeaponCategory): void {
    if (this.particleQuality === 'minimal') return;
    const count = category === 'shotgun' || category === 'sniper' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      this.spawnSmokePuff(
        worldPos.x + (Math.random() - 0.5) * 0.04,
        worldPos.y + (Math.random() - 0.5) * 0.03,
        worldPos.z + (Math.random() - 0.5) * 0.04,
        forwardDir.x * (0.45 + Math.random() * 0.35) + (Math.random() - 0.5) * 0.18,
        0.24 + Math.random() * 0.22,
        forwardDir.z * (0.45 + Math.random() * 0.35) + (Math.random() - 0.5) * 0.18,
        0xc4cbd2,
        0.22,
        0.16,
        0.48,
        0.28 + Math.random() * 0.14
      );
    }
  }

  /**
   * Ejects a pooled brass shell casing (or red shotgun hull) from the receiver right side.
   */
  public ejectShellCasing(
    originWorld: THREE.Vector3,
    rightDir: THREE.Vector3,
    upDir: THREE.Vector3,
    forwardDir: THREE.Vector3,
    category: WeaponCategory
  ): void {
    if (
      category === 'plasma' ||
      category === 'cryo' ||
      category === 'singularity' ||
      category === 'vortex_pulse' ||
      category === 'resonance'
    ) {
      return;
    }
    const maxShells = this.getMaxShells();
    if (maxShells <= 0 || this.activeShells.length >= maxShells) return;

    const isShotgun = category === 'shotgun';
    let mesh = this.shellPool.pop();
    if (!mesh) {
      mesh = new THREE.Mesh(isShotgun ? this.shellHullGeo : this.shellBrassGeo, isShotgun ? this.shellHullMat : this.shellBrassMat);
      this.scene.add(mesh);
    } else {
      mesh.geometry = isShotgun ? this.shellHullGeo : this.shellBrassGeo;
      mesh.material = isShotgun ? this.shellHullMat : this.shellBrassMat;
      mesh.visible = true;
    }

    mesh.position.copy(originWorld);
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);

    const ejectSpeed = (isShotgun ? 1.55 : 1.95) + Math.random() * 0.65;
    const upBoost = 0.95 + Math.random() * 0.45;
    const backDrift = -0.35 + (Math.random() - 0.5) * 0.28;

    const vel = new THREE.Vector3()
      .addScaledVector(rightDir, ejectSpeed)
      .addScaledVector(upDir, upBoost)
      .addScaledVector(forwardDir, backDrift);

    this.activeShells.push({
      mesh,
      vel,
      rotVel: new THREE.Vector3(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18
      ),
      life: 1.05 + Math.random() * 0.35,
      maxLife: 1.4,
      bounces: 0,
      floorY: this.getFloorHeightAt(originWorld.x, originWorld.z) + 0.015,
    });
  }

  /**
   * Emits surface-appropriate bullet impact particles (sparks, dust, chips, or enemy hit mist).
   */
  public spawnSurfaceImpact(
    pos: THREE.Vector3,
    normal: THREE.Vector3 | null,
    surface: ImpactSurfaceType,
    accentHex = 0xffd27a
  ): void {
    const nx = normal ? normal.x : 0;
    const ny = normal ? normal.y : 1;
    const nz = normal ? normal.z : 0;

    if (surface === 'metal' || surface === 'armor') {
      // Crisp bright metallic ricochet sparks
      this.sparkCallback(pos, 0xffe49c, 6);
      if (this.particleQuality !== 'minimal') {
        this.spawnSmokePuff(
          pos.x + nx * 0.05,
          pos.y + ny * 0.05,
          pos.z + nz * 0.05,
          nx * 0.35,
          ny * 0.35 + 0.12,
          nz * 0.35,
          0xd2d8de,
          0.22,
          0.14,
          0.42,
          0.22
        );
      }
      return;
    }

    if (surface === 'concrete' || surface === 'wood') {
      const dustCol = surface === 'wood' ? 0x8f7758 : 0x9fa5aa;
      const chipCol = surface === 'wood' ? 0x7a6244 : 0xbec4c8;
      this.sparkCallback(pos, chipCol, 3);
      if (this.particleQuality !== 'minimal') {
        this.spawnSmokePuff(
          pos.x + nx * 0.06,
          pos.y + ny * 0.06,
          pos.z + nz * 0.06,
          nx * 0.55 + (Math.random() - 0.5) * 0.25,
          ny * 0.55 + 0.22,
          nz * 0.55 + (Math.random() - 0.5) * 0.25,
          dustCol,
          0.34,
          0.18,
          0.62,
          0.36
        );
      }
      return;
    }

    if (surface === 'flesh') {
      // Restrained dark crimson hit feedback
      this.sparkCallback(pos, 0xb8241c, 5);
      if (this.particleQuality !== 'minimal') {
        this.spawnSmokePuff(
          pos.x,
          pos.y,
          pos.z,
          (Math.random() - 0.5) * 0.4,
          0.25,
          (Math.random() - 0.5) * 0.4,
          0x6e1410,
          0.32,
          0.18,
          0.54,
          0.28
        );
      }
      return;
    }

    if (surface === 'weakpoint') {
      this.sparkCallback(pos, 0x44f4ff, 9);
      this.spawnShockwaveRing(pos.x, pos.y, pos.z, 0.55, 0x44f4ff, 0.18, false);
      return;
    }

    if (surface === 'ember') {
      this.sparkCallback(pos, 0xff7824, 7);
      if (this.particleQuality !== 'minimal') {
        this.spawnSmokePuff(pos.x, pos.y, pos.z, 0, 0.5, 0, 0xff8b38, 0.28, 0.18, 0.5, 0.28);
      }
      return;
    }

    // Energy / prototype
    this.sparkCallback(pos, accentHex, 6);
    if (this.particleQuality !== 'minimal') {
      this.spawnSmokePuff(pos.x, pos.y, pos.z, nx * 0.3, ny * 0.3 + 0.2, nz * 0.3, accentHex, 0.28, 0.18, 0.52, 0.26);
    }
  }

  /**
   * Triggers a pooled, multi-layered explosion (shockwave ring, brief illumination,
   * rising charcoal smoke plume, flying debris chunks, and ember sparks) without
   * creating/removing scene PointLights or blinding the player.
   */
  public spawnLayeredExplosion(
    x: number,
    y: number,
    z: number,
    radius: number,
    coreColorHex: number,
    ringColorHex = 0xffb24c,
    smokeTintHex = 0x2b2e33
  ): void {
    const pos = new THREE.Vector3(x, Math.max(0.18, y), z);
    const pq = this.particleQuality;
    const scale = pq === 'high' ? 1.0 : pq === 'medium' ? 0.75 : pq === 'low' ? 0.48 : 0.28;

    // 1. Pooled environmental illumination flash (never allocates/removes PointLight)
    const lightIntensity = pq === 'minimal' ? 14 : pq === 'low' ? 20 : 28;
    this.triggerBlastLight(x, Math.max(0.85, y + 0.7), z, coreColorHex, lightIntensity, 0.36);

    // 2. Crisp ground shockwave ring
    const floorY = this.getFloorHeightAt(x, z) + 0.08;
    this.spawnShockwaveRing(x, floorY, z, Math.max(1.8, radius * 0.92), ringColorHex, 0.36, true);

    // 3. Layered rising smoke & hot core plume (restrained opacity so center stays readable)
    const smokeCount = Math.max(2, Math.round(6 * scale));
    for (let i = 0; i < smokeCount; i++) {
      const ang = (i / smokeCount) * Math.PI * 2 + Math.random() * 0.6;
      const dist = Math.random() * 0.55;
      const isHotCore = i < 2;
      this.spawnSmokePuff(
        x + Math.cos(ang) * dist,
        Math.max(floorY + 0.2, y + Math.random() * 0.35),
        z + Math.sin(ang) * dist,
        Math.cos(ang) * (0.7 + Math.random() * 0.8),
        isHotCore ? 0.95 + Math.random() * 0.65 : 1.15 + Math.random() * 0.85,
        Math.sin(ang) * (0.7 + Math.random() * 0.8),
        isHotCore ? coreColorHex : smokeTintHex,
        isHotCore ? 0.48 : 0.42,
        isHotCore ? 0.65 : 0.85,
        isHotCore ? 1.85 : 2.65,
        isHotCore ? 0.34 : 0.78 + Math.random() * 0.32
      );
    }

    // 4. Pooled bouncing debris & hot shrapnel chunks
    const debrisCount = Math.min(this.getMaxDebris() - this.activeDebris.length, Math.max(0, Math.round(10 * scale)));
    for (let i = 0; i < debrisCount; i++) {
      const isHot = i % 3 === 0;
      let mesh = this.debrisPool.pop();
      if (!mesh) {
        mesh = new THREE.Mesh(this.debrisGeo, isHot ? this.debrisHotMat : this.debrisDarkMat);
        this.scene.add(mesh);
      } else {
        mesh.material = isHot ? this.debrisHotMat : this.debrisDarkMat;
        mesh.visible = true;
      }
      const s = 0.65 + Math.random() * 1.1;
      mesh.scale.set(s, s * 0.7, s);
      mesh.position.set(x, Math.max(floorY + 0.2, y), z);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 4.4;
      this.activeDebris.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(ang) * spd, 2.2 + Math.random() * 3.8, Math.sin(ang) * spd),
        rotVel: new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14),
        life: 0.65 + Math.random() * 0.45,
        maxLife: 1.1,
        floorY: floorY + 0.02,
      });
    }

    // 5. High-velocity spark burst via shared spark pool
    this.sparkCallback(pos, coreColorHex, Math.round(14 * scale));
    this.sparkCallback(pos, ringColorHex, Math.round(8 * scale));
  }

  /**
   * Triggers a pooled flash light (used for explosions, lightning strikes, and energy detonations).
   */
  public triggerBlastLight(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    peakIntensity: number,
    duration = 0.36
  ): void {
    // Pick an idle slot or the oldest running slot
    let target = this.blastLights[0];
    for (let i = 0; i < this.blastLights.length; i++) {
      if (this.blastLights[i].life <= 0) {
        target = this.blastLights[i];
        break;
      }
      if (this.blastLights[i].life < target.life) {
        target = this.blastLights[i];
      }
    }
    target.light.position.set(x, y, z);
    target.light.color.setHex(colorHex);
    target.light.intensity = peakIntensity;
    target.peakIntensity = peakIntensity;
    target.life = duration;
    target.maxLife = duration;
  }

  public spawnShockwaveRing(
    x: number,
    y: number,
    z: number,
    maxScale: number,
    colorHex: number,
    duration = 0.36,
    horizontal = true
  ): void {
    let mesh = this.ringPool.pop();
    if (!mesh) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      mesh = new THREE.Mesh(this.ringGeo, mat);
      this.scene.add(mesh);
    } else {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 0.8;
      mesh.visible = true;
    }

    mesh.position.set(x, y, z);
    if (horizontal) {
      mesh.rotation.set(-Math.PI / 2, 0, 0);
    } else {
      mesh.quaternion.copy(this.camera.quaternion);
    }
    mesh.scale.setScalar(0.28);

    this.activeRings.push({
      mesh,
      life: duration,
      maxLife: duration,
      startScale: 0.28,
      maxScale,
      baseOpacity: 0.78,
    });
  }

  public spawnSmokePuff(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    opacity: number,
    startScale: number,
    endScale: number,
    duration: number
  ): void {
    const maxSmoke = this.getMaxSmoke();
    if (this.activeSmoke.length >= maxSmoke) return;

    let mesh = this.smokePool.pop();
    if (!mesh) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.smokeTex,
        color: colorHex,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      mesh = new THREE.Mesh(this.smokeGeo, mat);
      this.scene.add(mesh);
    } else {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = opacity;
      mesh.visible = true;
    }

    mesh.position.set(x, y, z);
    mesh.scale.setScalar(startScale);
    mesh.quaternion.copy(this.camera.quaternion);

    this.activeSmoke.push({
      mesh,
      vel: new THREE.Vector3(vx, vy, vz),
      life: duration,
      maxLife: duration,
      startScale,
      endScale,
      baseOpacity: opacity,
      rotSpeed: (Math.random() - 0.5) * 1.4,
    });
  }

  /**
   * Helper to infer bullet impact surface type from a Three.js mesh/material.
   */
  public classifyWorldSurface(obj: THREE.Object3D | null): ImpactSurfaceType {
    if (!obj) return 'concrete';
    const mesh = obj as THREE.Mesh;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (mat && mat instanceof THREE.MeshStandardMaterial) {
      if (mat.metalness >= 0.45) return 'metal';
      if (mat.roughness <= 0.45 && mat.metalness >= 0.25) return 'metal';
    }
    const name = (obj.name || '').toLowerCase();
    if (name.includes('crate') || name.includes('wood') || name.includes('plank') || name.includes('desk')) {
      return 'wood';
    }
    if (name.includes('pipe') || name.includes('door') || name.includes('steel') || name.includes('panel') || name.includes('locker')) {
      return 'metal';
    }
    return 'concrete';
  }

  private initFacilityEnvironmentalEmitters(): void {
    // Damaged wiring / electrical conduit junction spark emitters in key industrial/combat rooms
    this.envSparkEmitters = [
      // Starting Lab damaged overhead junction
      { x: -5.6, y: 3.3, z: -1.8, nx: 0.7, ny: -0.7, nz: 0.1, timer: 1.8, minInterval: 3.2, maxInterval: 7.4, zone: 'lab' },
      // Barracks breached cable conduit
      { x: 5.8, y: 3.2, z: -14.2, nx: -0.7, ny: -0.6, nz: 0.2, timer: 2.5, minInterval: 3.0, maxInterval: 6.5, zone: 'barracks' },
      // Power Station damaged breaker cabinet
      { x: -16.2, y: 2.4, z: -15.5, nx: 0.8, ny: -0.4, nz: 0.3, timer: 1.1, minInterval: 2.2, maxInterval: 5.2, zone: 'power' },
      { x: -18.5, y: 3.1, z: -20.2, nx: 0.4, ny: -0.8, nz: 0.2, timer: 2.8, minInterval: 2.6, maxInterval: 5.8, zone: 'power' },
      // Research Wing ceiling conduit
      { x: 14.4, y: 3.3, z: -16.8, nx: -0.6, ny: -0.7, nz: 0.2, timer: 3.4, minInterval: 4.0, maxInterval: 8.5, zone: 'research' },
      // Loading Bay / Service Tunnel electrical box
      { x: -12.8, y: 2.7, z: 1.8, nx: 0.7, ny: -0.6, nz: 0.1, timer: 2.2, minInterval: 3.5, maxInterval: 7.0, zone: 'loading' },
    ];

    // Pressurized pipe steam leaks (Power Station, Reactor Corridor, Loading Bay, Warehouse)
    this.envSteamEmitters = [
      { x: -15.2, y: 2.55, z: -18.8, dirX: 0.55, dirY: 0.45, dirZ: 0.15, timer: 0.3, interval: 0.42, zone: 'power' },
      { x: -19.0, y: 1.65, z: -14.4, dirX: 0.65, dirY: 0.38, dirZ: 0.2, timer: 0.6, interval: 0.48, zone: 'power' },
      { x: -2.6, y: 2.8, z: -31.5, dirX: 0.35, dirY: 0.35, dirZ: 0.55, timer: 0.4, interval: 0.52, zone: 'testing' },
      { x: -10.4, y: 2.9, z: -1.4, dirX: 0.45, dirY: 0.25, dirZ: 0.4, timer: 0.5, interval: 0.56, zone: 'loading' },
    ];

    // Subtle ventilation air-draft dust/haze vents (Starting Lab, Barracks, Research)
    this.envVentEmitters = [
      { x: 3.6, y: 3.6, z: -3.2, dirX: -0.18, dirY: -0.32, dirZ: 0.12, timer: 0.8, interval: 1.15 },
      { x: -3.4, y: 3.6, z: -15.5, dirX: 0.15, dirY: -0.28, dirZ: 0.14, timer: 1.1, interval: 1.25 },
      { x: 11.8, y: 3.6, z: -19.2, dirX: -0.14, dirY: -0.3, dirZ: 0.1, timer: 0.9, interval: 1.3 },
    ];
  }

  public update(dt: number, playerX: number, playerZ: number, powerOn: boolean): void {
    // 1. Update pooled blast/lightning lights
    for (let i = 0; i < this.blastLights.length; i++) {
      const bl = this.blastLights[i];
      if (bl.life > 0) {
        bl.life -= dt;
        const p = Math.max(0, bl.life / bl.maxLife);
        bl.light.intensity = bl.peakIntensity * p * p;
        if (bl.life <= 0) {
          bl.light.intensity = 0;
        }
      }
    }

    // 2. Update pooled shockwave rings
    for (let i = this.activeRings.length - 1; i >= 0; i--) {
      const r = this.activeRings[i];
      r.life -= dt;
      const p = 1 - Math.max(0, r.life / r.maxLife);
      const ease = 1 - Math.pow(1 - p, 2.2);
      const sc = r.startScale + ease * (r.maxScale - r.startScale);
      r.mesh.scale.setScalar(sc);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p) * r.baseOpacity);
      if (r.life <= 0) {
        r.mesh.visible = false;
        this.ringPool.push(r.mesh);
        this.activeRings.splice(i, 1);
      }
    }

    // 3. Update pooled billboard smoke / steam / dust puffs
    const camQuat = this.camera.quaternion;
    for (let i = this.activeSmoke.length - 1; i >= 0; i--) {
      const sm = this.activeSmoke[i];
      sm.life -= dt;
      const p = 1 - Math.max(0, sm.life / sm.maxLife);
      sm.vel.multiplyScalar(Math.max(0, 1 - dt * 1.45));
      sm.mesh.position.addScaledVector(sm.vel, dt);
      const sc = sm.startScale + (sm.endScale - sm.startScale) * p;
      sm.mesh.scale.setScalar(sc);
      sm.mesh.quaternion.copy(camQuat);
      // Smooth fade-in then fade-out
      const fadeIn = Math.min(1, p * 5.0);
      const fadeOut = Math.max(0, 1 - p);
      (sm.mesh.material as THREE.MeshBasicMaterial).opacity = sm.baseOpacity * fadeIn * fadeOut;
      if (sm.life <= 0) {
        sm.mesh.visible = false;
        this.smokePool.push(sm.mesh);
        this.activeSmoke.splice(i, 1);
      }
    }

    // 4. Update pooled shell casings with floor bounce
    for (let i = this.activeShells.length - 1; i >= 0; i--) {
      const sh = this.activeShells[i];
      sh.life -= dt;
      sh.vel.y -= 9.8 * dt;
      sh.mesh.position.addScaledVector(sh.vel, dt);
      sh.mesh.rotation.x += sh.rotVel.x * dt;
      sh.mesh.rotation.y += sh.rotVel.y * dt;
      sh.mesh.rotation.z += sh.rotVel.z * dt;
      if (sh.mesh.position.y < sh.floorY) {
        sh.mesh.position.y = sh.floorY;
        if (sh.bounces < 2 && Math.abs(sh.vel.y) > 0.35) {
          sh.vel.y = -sh.vel.y * 0.42;
          sh.vel.x *= 0.65;
          sh.vel.z *= 0.65;
          sh.rotVel.multiplyScalar(0.55);
          sh.bounces++;
        } else {
          sh.vel.set(0, 0, 0);
          sh.rotVel.set(0, 0, 0);
        }
      }
      if (sh.life <= 0) {
        sh.mesh.visible = false;
        this.shellPool.push(sh.mesh);
        this.activeShells.splice(i, 1);
      }
    }

    // 5. Update pooled explosion debris chunks
    for (let i = this.activeDebris.length - 1; i >= 0; i--) {
      const db = this.activeDebris[i];
      db.life -= dt;
      db.vel.y -= 11.2 * dt;
      db.mesh.position.addScaledVector(db.vel, dt);
      db.mesh.rotation.x += db.rotVel.x * dt;
      db.mesh.rotation.y += db.rotVel.y * dt;
      db.mesh.rotation.z += db.rotVel.z * dt;
      if (db.mesh.position.y < db.floorY) {
        db.mesh.position.y = db.floorY;
        db.vel.y = -db.vel.y * 0.32;
        db.vel.x *= 0.58;
        db.vel.z *= 0.58;
        db.rotVel.multiplyScalar(0.5);
      }
      if (db.life <= 0) {
        db.mesh.visible = false;
        this.debrisPool.push(db.mesh);
        this.activeDebris.splice(i, 1);
      }
    }

    // 6. Environmental effects (distance-culled, skipped on Potato/Minimal to protect FPS)
    if (this.particleQuality === 'minimal') return;
    const maxEnvDistSq = this.particleQuality === 'high' ? 24 * 24 : this.particleQuality === 'medium' ? 18 * 18 : 13 * 13;

    // Damaged wiring electrical sparks
    for (let i = 0; i < this.envSparkEmitters.length; i++) {
      const em = this.envSparkEmitters[i];
      const dx = em.x - playerX;
      const dz = em.z - playerZ;
      if (dx * dx + dz * dz > maxEnvDistSq) continue;
      em.timer -= dt * (powerOn ? 0.72 : 1.15);
      if (em.timer <= 0) {
        em.timer = em.minInterval + Math.random() * (em.maxInterval - em.minInterval);
        this.tmpVec.set(em.x, em.y, em.z);
        this.sparkCallback(this.tmpVec, powerOn ? 0x8eeeff : 0xffbe55, this.particleQuality === 'low' ? 3 : 5);
        if (this.particleQuality !== 'low') {
          this.spawnSmokePuff(em.x, em.y, em.z, em.nx * 0.25, 0.22, em.nz * 0.25, 0x8ea2b0, 0.16, 0.18, 0.55, 0.45);
        }
      }
    }

    // Steam leaks (respond naturally to room lighting: warm-tinted when power off, cool-grey when power on)
    const steamColor = powerOn ? 0xb4c2cc : 0x8a7268;
    const steamStepScale = this.particleQuality === 'low' ? 1.85 : this.particleQuality === 'medium' ? 1.25 : 1.0;
    for (let i = 0; i < this.envSteamEmitters.length; i++) {
      const em = this.envSteamEmitters[i];
      const dx = em.x - playerX;
      const dz = em.z - playerZ;
      if (dx * dx + dz * dz > maxEnvDistSq) continue;
      em.timer -= dt;
      if (em.timer <= 0) {
        em.timer = em.interval * steamStepScale * (0.85 + Math.random() * 0.3);
        this.spawnSmokePuff(
          em.x,
          em.y,
          em.z,
          em.dirX * (0.65 + Math.random() * 0.25),
          em.dirY * (0.65 + Math.random() * 0.25),
          em.dirZ * (0.65 + Math.random() * 0.25),
          steamColor,
          0.14,
          0.2,
          0.95,
          0.95 + Math.random() * 0.35
        );
      }
    }

    // Ventilation dust shafts (High & Medium only)
    if (this.particleQuality === 'high' || this.particleQuality === 'medium') {
      const ventColor = powerOn ? 0xaab8c2 : 0x7c6e68;
      for (let i = 0; i < this.envVentEmitters.length; i++) {
        const em = this.envVentEmitters[i];
        const dx = em.x - playerX;
        const dz = em.z - playerZ;
        if (dx * dx + dz * dz > maxEnvDistSq) continue;
        em.timer -= dt;
        if (em.timer <= 0) {
          em.timer = em.interval * (this.particleQuality === 'medium' ? 1.4 : 1.0);
          this.spawnSmokePuff(
            em.x + (Math.random() - 0.5) * 0.45,
            em.y,
            em.z + (Math.random() - 0.5) * 0.45,
            em.dirX,
            em.dirY,
            em.dirZ,
            ventColor,
            0.09,
            0.45,
            1.25,
            1.8
          );
        }
      }
    }
  }

  public clearTransient(): void {
    for (const sm of this.activeSmoke) {
      sm.mesh.visible = false;
      this.smokePool.push(sm.mesh);
    }
    this.activeSmoke.length = 0;

    for (const sh of this.activeShells) {
      sh.mesh.visible = false;
      this.shellPool.push(sh.mesh);
    }
    this.activeShells.length = 0;

    for (const db of this.activeDebris) {
      db.mesh.visible = false;
      this.debrisPool.push(db.mesh);
    }
    this.activeDebris.length = 0;

    for (const r of this.activeRings) {
      r.mesh.visible = false;
      this.ringPool.push(r.mesh);
    }
    this.activeRings.length = 0;

    for (const bl of this.blastLights) {
      bl.life = 0;
      bl.light.intensity = 0;
    }
  }
}
