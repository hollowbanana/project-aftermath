import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  EffectsQuality,
  FpsLimitOption,
  GraphicsPresetId,
  GraphicsSettings,
  HardwareDetectionResult,
  LightingQuality,
  ParticleQuality,
  ShadowQuality,
  ViewDistanceQuality,
} from './types';

export type CoreGraphicsPresetId = Exclude<GraphicsPresetId, 'custom'>;

export interface GraphicsPresetProfile {
  id: CoreGraphicsPresetId;
  label: string;
  shortLabel: string;
  description: string;
  settings: Omit<GraphicsSettings, 'preset' | 'showFpsCounter' | 'autoDetectDone'>;
}

export const GRAPHICS_PRESET_PROFILES: Record<CoreGraphicsPresetId, GraphicsPresetProfile> = {
  ultra: {
    id: 'ultra',
    label: 'ULTRA / HIGH',
    shortLabel: 'ULTRA',
    description: 'Native resolution, 2048px shadows, full dynamic lighting, bloom post-processing & dense particles.',
    settings: {
      renderScale: 1.0,
      shadowQuality: 'high',
      lightingQuality: 'high',
      particleQuality: 'high',
      effectsQuality: 'high',
      antiAliasing: true,
      viewDistance: 'far',
      fpsLimit: 0,
    },
  },
  medium: {
    id: 'medium',
    label: 'MEDIUM',
    shortLabel: 'MEDIUM',
    description: 'Balanced 90% render scale, 1024px shadows, distance-culled lighting & moderate particles.',
    settings: {
      renderScale: 0.9,
      shadowQuality: 'medium',
      lightingQuality: 'medium',
      particleQuality: 'medium',
      effectsQuality: 'medium',
      antiAliasing: true,
      viewDistance: 'medium',
      fpsLimit: 0,
    },
  },
  low: {
    id: 'low',
    label: 'LOW',
    shortLabel: 'LOW',
    description: '75% render scale, lightweight 512px shadows, reduced lighting & particles for older laptops.',
    settings: {
      renderScale: 0.75,
      shadowQuality: 'low',
      lightingQuality: 'low',
      particleQuality: 'low',
      effectsQuality: 'low',
      antiAliasing: false,
      viewDistance: 'near',
      fpsLimit: 0,
    },
  },
  potato: {
    id: 'potato',
    label: 'POTATO / CHROMEBOOK',
    shortLabel: 'POTATO',
    description: 'Maximum FPS mode: 60% scale, shadows & post-FX off, simplified shading while keeping silhouettes clear.',
    settings: {
      renderScale: 0.6,
      shadowQuality: 'off',
      lightingQuality: 'low',
      particleQuality: 'minimal',
      effectsQuality: 'off',
      antiAliasing: false,
      viewDistance: 'near',
      fpsLimit: 60,
    },
  },
};

export const CORE_PRESET_ORDER: CoreGraphicsPresetId[] = ['ultra', 'medium', 'low', 'potato'];

export function createPresetGraphicsSettings(
  preset: CoreGraphicsPresetId,
  showFpsCounter = false,
  autoDetectDone = false
): GraphicsSettings {
  const profile = GRAPHICS_PRESET_PROFILES[preset];
  return {
    preset,
    ...profile.settings,
    showFpsCounter,
    autoDetectDone,
  };
}

export function cloneDefaultGraphicsSettings(): GraphicsSettings {
  return createPresetGraphicsSettings('medium', false, false);
}

export function matchGraphicsPreset(g: GraphicsSettings): GraphicsPresetId {
  for (const id of CORE_PRESET_ORDER) {
    const p = GRAPHICS_PRESET_PROFILES[id].settings;
    if (
      Math.abs(g.renderScale - p.renderScale) < 0.01 &&
      g.shadowQuality === p.shadowQuality &&
      g.lightingQuality === p.lightingQuality &&
      g.particleQuality === p.particleQuality &&
      g.effectsQuality === p.effectsQuality &&
      g.antiAliasing === p.antiAliasing &&
      g.viewDistance === p.viewDistance &&
      g.fpsLimit === p.fpsLimit
    ) {
      return id;
    }
  }
  return 'custom';
}

const VALID_PRESETS = new Set<GraphicsPresetId>(['ultra', 'medium', 'low', 'potato', 'custom']);
const VALID_SHADOWS = new Set<ShadowQuality>(['off', 'low', 'medium', 'high']);
const VALID_LIGHTING = new Set<LightingQuality>(['low', 'medium', 'high']);
const VALID_PARTICLES = new Set<ParticleQuality>(['minimal', 'low', 'medium', 'high']);
const VALID_EFFECTS = new Set<EffectsQuality>(['off', 'low', 'medium', 'high']);
const VALID_VIEW_DIST = new Set<ViewDistanceQuality>(['near', 'medium', 'far']);
const VALID_FPS_LIMITS = new Set<FpsLimitOption>([0, 30, 60, 120]);

export function sanitizeGraphicsSettings(raw: Partial<GraphicsSettings> | null | undefined): GraphicsSettings {
  const base = cloneDefaultGraphicsSettings();
  if (!raw || typeof raw !== 'object') return base;

  if (typeof raw.renderScale === 'number' && Number.isFinite(raw.renderScale)) {
    base.renderScale = Math.round(Math.max(0.5, Math.min(1.0, raw.renderScale)) * 20) / 20;
  }
  if (raw.shadowQuality && VALID_SHADOWS.has(raw.shadowQuality)) {
    base.shadowQuality = raw.shadowQuality;
  }
  if (raw.lightingQuality && VALID_LIGHTING.has(raw.lightingQuality)) {
    base.lightingQuality = raw.lightingQuality;
  }
  if (raw.particleQuality && VALID_PARTICLES.has(raw.particleQuality)) {
    base.particleQuality = raw.particleQuality;
  }
  if (raw.effectsQuality && VALID_EFFECTS.has(raw.effectsQuality)) {
    base.effectsQuality = raw.effectsQuality;
  }
  if (typeof raw.antiAliasing === 'boolean') {
    base.antiAliasing = raw.antiAliasing;
  }
  if (raw.viewDistance && VALID_VIEW_DIST.has(raw.viewDistance)) {
    base.viewDistance = raw.viewDistance;
  }
  if (typeof raw.fpsLimit === 'number' && VALID_FPS_LIMITS.has(raw.fpsLimit as FpsLimitOption)) {
    base.fpsLimit = raw.fpsLimit as FpsLimitOption;
  }
  if (typeof raw.showFpsCounter === 'boolean') {
    base.showFpsCounter = raw.showFpsCounter;
  }
  if (typeof raw.autoDetectDone === 'boolean') {
    base.autoDetectDone = raw.autoDetectDone;
  }
  if (raw.preset && VALID_PRESETS.has(raw.preset)) {
    base.preset = raw.preset === 'custom' ? matchGraphicsPreset(base) : raw.preset;
  } else {
    base.preset = matchGraphicsPreset(base);
  }
  return base;
}

export function getPresetLabel(preset: GraphicsPresetId): string {
  if (preset === 'custom') return 'CUSTOM';
  return GRAPHICS_PRESET_PROFILES[preset].shortLabel;
}

/**
 * Inspects device CPU, memory, OS hints, and WebGL renderer capabilities
 * alongside optional measured frame time to recommend a suitable preset.
 * Never assumes every Chromebook has identical performance.
 */
export function detectHardwareRecommendation(
  renderer: THREE.WebGLRenderer,
  measuredFrameMs?: number
): HardwareDetectionResult {
  const cores = typeof navigator !== 'undefined' && Number.isFinite(navigator.hardwareConcurrency)
    ? navigator.hardwareConcurrency
    : 4;
  const navMem = typeof navigator !== 'undefined' ? (navigator as unknown as { deviceMemory?: number }).deviceMemory : undefined;
  const memoryGb = typeof navMem === 'number' && Number.isFinite(navMem) ? navMem : null;
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isChromebook = /\bCrOS\b/i.test(ua);

  let gpuName = 'Standard WebGL GPU';
  let maxTexSize = 4096;
  let isSoftwareRenderer = false;

  try {
    const gl = renderer.getContext();
    maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const unmasked = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
      if (typeof unmasked === 'string' && unmasked.trim().length > 0) {
        gpuName = unmasked.trim();
      }
    }
  } catch {
    // Ignore restricted WebGL debug info
  }

  const lowerGpu = gpuName.toLowerCase();
  if (
    lowerGpu.includes('swiftshader') ||
    lowerGpu.includes('llvmpipe') ||
    lowerGpu.includes('software') ||
    lowerGpu.includes('microsoft basic render') ||
    lowerGpu.includes('mesa offscreen')
  ) {
    isSoftwareRenderer = true;
  }

  // Compute heuristic hardware score (0..100)
  let score = 55;

  // CPU cores
  if (cores <= 2) score -= 28;
  else if (cores <= 4) score -= 10;
  else if (cores >= 12) score += 18;
  else if (cores >= 8) score += 12;

  // Device memory
  if (memoryGb !== null) {
    if (memoryGb <= 2) score -= 25;
    else if (memoryGb <= 4) score -= 12;
    else if (memoryGb >= 8) score += 10;
  }

  // GPU tier hints
  if (isSoftwareRenderer) {
    score -= 42;
  } else if (
    /(rtx\s*[2-5]\d{3}|radeon rx\s*[6-9]\d{3}|apple m[1-4]|gtx\s*1[06-8]\d{2}|arc a[57]\d{2})/i.test(gpuName)
  ) {
    score += 32;
  } else if (/(gtx|radeon|geforce|iris xe|apple gpu)/i.test(gpuName)) {
    score += 14;
  } else if (/(intel.*(uhd|hd graphics)|mali|adreno\s*[3-5]\d{2}|powervr|virgl|crocus)/i.test(gpuName)) {
    score -= 18;
  }

  if (maxTexSize < 4096) {
    score -= 15;
  } else if (maxTexSize >= 16384 && !isSoftwareRenderer) {
    score += 6;
  }

  // Chromebook hint is a mild bias only — high-spec Chromebooks with good frame times still score higher
  if (isChromebook) {
    score -= 12;
  }

  // Fold in measured frame time when available
  if (typeof measuredFrameMs === 'number' && Number.isFinite(measuredFrameMs) && measuredFrameMs > 0) {
    if (measuredFrameMs > 42) score -= 30; // < 24 FPS
    else if (measuredFrameMs > 28) score -= 16; // < 35 FPS
    else if (measuredFrameMs > 20) score -= 6; // < 50 FPS
    else if (measuredFrameMs <= 14) score += 10; // >= 70 FPS
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let recommendedPreset: CoreGraphicsPresetId;
  let reason: string;
  if (score <= 28) {
    recommendedPreset = 'potato';
    reason = isSoftwareRenderer
      ? 'Software WebGL renderer detected — Potato Mode recommended for smooth play.'
      : isChromebook
      ? `Low-power Chromebook hardware (${cores} cores) — Potato Mode recommended.`
      : `Limited graphics hardware (${cores} cores) — Potato Mode recommended for stable FPS.`;
  } else if (score <= 48) {
    recommendedPreset = 'low';
    reason = isChromebook
      ? `Mid-tier Chromebook detected (${cores} cores) — Low preset recommended.`
      : `Integrated / entry GPU detected (${cores} cores) — Low preset recommended.`;
  } else if (score <= 74) {
    recommendedPreset = 'medium';
    reason = `Balanced system (${cores} cores) — Medium preset recommended.`;
  } else {
    recommendedPreset = 'ultra';
    reason = `High-performance GPU detected (${cores} cores) — Ultra / High preset recommended.`;
  }

  return {
    recommendedPreset,
    gpuName: gpuName.length > 52 ? gpuName.slice(0, 49) + '...' : gpuName,
    cores,
    memoryGb,
    isChromebook,
    isSoftwareRenderer,
    score,
    reason,
    measuredMs: measuredFrameMs ? Number(measuredFrameMs.toFixed(1)) : undefined,
  };
}

/**
 * Manages the Three.js post-processing pipeline (Bloom + FXAA) and
 * static material normal/roughness map toggling for Low/Potato performance modes.
 */
export class GraphicsPipelineController {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private fxaaPass: FXAAPass | null = null;
  private useComposer = false;

  // Cached original maps on static materials so toggling Low/Potato is 100% reversible
  private materialCache = new Map<
    THREE.MeshStandardMaterial,
    {
      normalMap: THREE.Texture | null;
      roughnessMap: THREE.Texture | null;
      flatShading: boolean;
      metalness: number;
      roughness: number;
    }
  >();
  private simplifiedMaterialsActive = false;
  private flatShadingActive = false;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
  }

  public cacheSceneMaterials(): void {
    this.scene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        // Never simplify or alter optical lens / reticle materials across graphics presets
        if (!m || m.userData?.isOpticMaterial) continue;
        if (m instanceof THREE.MeshStandardMaterial && !this.materialCache.has(m)) {
          // Only cache materials that have normal/roughness maps or standard static shading
          this.materialCache.set(m, {
            normalMap: m.normalMap,
            roughnessMap: m.roughnessMap,
            flatShading: m.flatShading,
            metalness: m.metalness,
            roughness: m.roughness,
          });
        }
      }
    });
  }

  private ensureComposer(width: number, height: number, pixelRatio: number): void {
    if (!this.composer) {
      this.composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.scene, this.camera);
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.18, 0.32, 0.92);
      this.fxaaPass = new FXAAPass();
      const outputPass = new OutputPass();

      this.composer.addPass(renderPass);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(this.fxaaPass);
      this.composer.addPass(outputPass);
    }
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    if (this.fxaaPass) {
      this.fxaaPass.setSize(width * pixelRatio, height * pixelRatio);
    }
  }

  public applySettings(
    g: GraphicsSettings,
    dirLight: THREE.DirectionalLight | null,
    dustPoints: THREE.Points | null,
    width: number,
    height: number
  ): void {
    // 1. Resolution / Render Scale
    const nativeDpr = Math.min(window.devicePixelRatio || 1, g.preset === 'ultra' ? 2 : 1.5);
    const effectivePixelRatio = Math.max(0.45, Math.min(2.0, nativeDpr * g.renderScale));
    this.renderer.setPixelRatio(effectivePixelRatio);
    this.renderer.setSize(width, height, false);

    // 2. Shadow Quality (toggle dirLight.castShadow & shadowMap.autoUpdate cleanly without shader invalidation)
    const shadowsEnabled = g.shadowQuality !== 'off';
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = shadowsEnabled;
    const targetShadowType =
      g.shadowQuality === 'low' ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    if (this.renderer.shadowMap.type !== targetShadowType) {
      this.renderer.shadowMap.type = targetShadowType;
    }

    if (dirLight) {
      dirLight.castShadow = shadowsEnabled;
      if (shadowsEnabled) {
        const targetSize =
          g.shadowQuality === 'high' ? 2048 : g.shadowQuality === 'medium' ? 1024 : 512;
        if (dirLight.shadow.mapSize.x !== targetSize || dirLight.shadow.mapSize.y !== targetSize) {
          dirLight.shadow.mapSize.set(targetSize, targetSize);
          if (dirLight.shadow.map) {
            dirLight.shadow.map.dispose();
            dirLight.shadow.map = null;
          }
        }
        this.renderer.shadowMap.needsUpdate = true;
      } else if (dirLight.shadow.map) {
        dirLight.shadow.map.dispose();
        dirLight.shadow.map = null;
      }
    }

    // 3. View Distance (camera far plane — extended for open-air Exterior Security Grounds)
    const targetFar = g.viewDistance === 'far' ? 145 : g.viewDistance === 'medium' ? 105 : 78;
    if (Math.abs(this.camera.far - targetFar) > 0.5) {
      this.camera.far = targetFar;
      this.camera.updateProjectionMatrix();
    }

    // 4. Tone Mapping & Post-Processing (Bloom + live FXAA)
    // All presets use exposure-aware tone mapping (ACESFilmic on Ultra/Med, lightweight Linear on Low/Potato)
    if (g.effectsQuality === 'off' || g.effectsQuality === 'low') {
      this.renderer.toneMapping = THREE.LinearToneMapping;
    } else {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    }

    const wantBloom = g.effectsQuality === 'high';
    this.useComposer = wantBloom;
    if (this.useComposer) {
      this.ensureComposer(width, height, effectivePixelRatio);
      if (this.bloomPass) {
        this.bloomPass.enabled = wantBloom;
      }
      if (this.fxaaPass) {
        this.fxaaPass.enabled = g.antiAliasing;
      }
    } else {
      // Free Bloom + EffectComposer fullscreen render targets immediately when switching off High effects
      this.disposeComposer();
      this.renderer.setRenderTarget(null);
    }

    // 5. Material simplification (strip normal/roughness maps on Low/Potato for fragment shader savings)
    const wantSimplified = g.effectsQuality === 'low' || g.effectsQuality === 'off';
    const wantFlat = g.effectsQuality === 'off' && g.preset === 'potato';
    if (wantSimplified !== this.simplifiedMaterialsActive || wantFlat !== this.flatShadingActive) {
      this.simplifiedMaterialsActive = wantSimplified;
      this.flatShadingActive = wantFlat;
      for (const [mat, orig] of this.materialCache) {
        mat.normalMap = wantSimplified ? null : orig.normalMap;
        mat.roughnessMap = wantSimplified ? null : orig.roughnessMap;
        mat.flatShading = wantFlat ? true : orig.flatShading;
        mat.metalness = wantFlat ? Math.min(0.2, orig.metalness) : orig.metalness;
        mat.needsUpdate = true;
      }
    }

    // 6. Atmospheric dust particle budget
    if (dustPoints) {
      const geo = dustPoints.geometry;
      const totalPts = geo.attributes.position ? geo.attributes.position.count : 0;
      if (g.particleQuality === 'minimal') {
        dustPoints.visible = false;
      } else {
        dustPoints.visible = true;
        const frac =
          g.particleQuality === 'high' ? 1.0 : g.particleQuality === 'medium' ? 0.55 : 0.22;
        geo.setDrawRange(0, Math.floor(totalPts * frac));
      }
    }
  }

  public disposeComposer(): void {
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.fxaaPass) {
      this.fxaaPass.dispose?.();
      this.fxaaPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }

  public onContextRestored(
    g: GraphicsSettings,
    dirLight: THREE.DirectionalLight | null,
    dustPoints: THREE.Points | null,
    width: number,
    height: number
  ): void {
    // Discard stale FBOs & shadow maps from the lost WebGL context and rebuild cleanly
    this.disposeComposer();
    if (dirLight && dirLight.shadow.map) {
      dirLight.shadow.map.dispose();
      dirLight.shadow.map = null;
    }
    // Re-upload cached materials/textures on the restored context
    this.scene.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        m.needsUpdate = true;
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.needsUpdate = true;
        if (std.normalMap) std.normalMap.needsUpdate = true;
        if (std.roughnessMap) std.roughnessMap.needsUpdate = true;
      }
    });
    this.applySettings(g, dirLight, dustPoints, width, height);
  }

  public dispose(): void {
    this.disposeComposer();
    this.materialCache.clear();
  }

  public onResize(width: number, height: number, g: GraphicsSettings): void {
    const nativeDpr = Math.min(window.devicePixelRatio || 1, g.preset === 'ultra' ? 2 : 1.5);
    const effectivePixelRatio = Math.max(0.45, Math.min(2.0, nativeDpr * g.renderScale));
    this.renderer.setPixelRatio(effectivePixelRatio);
    this.renderer.setSize(width, height, false);
    if (this.composer) {
      this.composer.setPixelRatio(effectivePixelRatio);
      this.composer.setSize(width, height);
    }
    if (this.fxaaPass) {
      this.fxaaPass.setSize(width * effectivePixelRatio, height * effectivePixelRatio);
    }
  }

  public render(): void {
    const gl = this.renderer.getContext();
    if (!gl || gl.isContextLost()) return;
    if (this.useComposer && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /**
   * Pre-compiles active WebGL2 shader programs and primes shadow maps / EffectComposer
   * passes during the loading screen so the first frames of gameplay do not hitch.
   */
  public async warmupShaders(): Promise<void> {
    const gl = this.renderer.getContext();
    if (!gl || gl.isContextLost()) return;
    const prevTarget = this.renderer.getRenderTarget();
    const usesOffscreen = Boolean(this.useComposer && this.composer);
    try {
      if (usesOffscreen && this.composer) {
        this.renderer.setRenderTarget(this.composer.readBuffer);
      }
      if (typeof this.renderer.compileAsync === 'function') {
        await this.renderer.compileAsync(this.scene, this.camera);
      } else {
        this.renderer.compile(this.scene, this.camera);
      }
      if (usesOffscreen) {
        this.renderer.setRenderTarget(prevTarget);
      }
      this.render();
    } catch {
      if (usesOffscreen) {
        this.renderer.setRenderTarget(prevTarget);
      }
    }
  }

  public isPostProcessingActive(): boolean {
    return this.useComposer;
  }
}
