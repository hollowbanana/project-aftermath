import * as THREE from 'three';
import { FacilityLight, FacilityMap } from './map';
import { DepartmentId, getDepartmentForZone } from './departmentArchitecture';
import { GraphicsSettings, ZoneId } from './types';

export interface ExposureConfig {
  enabled: boolean;
  adaptationSpeed: number; // 0.2 .. 4.0 (default 1.35)
  minExposure: number; // 0.70 .. 1.20 (default 0.92)
  maxExposure: number; // 1.20 .. 1.80 (default 1.48)
  manualExposure: number; // used when enabled === false
}

export interface LightingDebugVisFlags {
  activeLights: boolean;
  lightingBoundaries: boolean;
}

export interface LightingTelemetry {
  currentExposure: number;
  targetExposure: number;
  envLuminance: number;
  zone: ZoneId;
  department: DepartmentId;
  exteriorBlend: number;
  fogDensity: number;
  fogColorHex: string;
  hemiIntensity: number;
  dirIntensity: number;
  activeCeilingLights: number;
  spillingLights: number;
  totalCeilingLights: number;
  activePropLights: number;
  powerOn: boolean;
  envMapIntensity: number;
}

export interface LightingTransitionTestPoint {
  id: string;
  label: string;
  category: 'interior_exterior' | 'room_to_room';
  x: number;
  z: number;
  yaw: number;
  doorId?: string;
}

export const LIGHTING_TRANSITION_TEST_POINTS: LightingTransitionTestPoint[] = [
  // Interior <-> Exterior portals
  {
    id: 'trans_loading_ext',
    label: 'Loading Bay ↔ Exterior Airlock',
    category: 'interior_exterior',
    x: -10.2,
    z: 3.6,
    yaw: Math.PI, // facing +Z out toward Exterior Security Grounds
    doorId: 'door_loading_exterior',
  },
  {
    id: 'trans_ext_annex',
    label: 'Exterior ↔ Security Annex',
    category: 'interior_exterior',
    x: -20.2,
    z: 18.0,
    yaw: Math.PI / 2, // facing -X into Security Annex
    doorId: 'door_exterior_annex',
  },
  {
    id: 'trans_ext_warehouse',
    label: 'Exterior ↔ Industrial Warehouse',
    category: 'interior_exterior',
    x: 20.2,
    z: 19.5,
    yaw: -Math.PI / 2, // facing +X into Industrial Warehouse
    doorId: 'door_exterior_warehouse',
  },
  {
    id: 'trans_ext_aux',
    label: 'Exterior ↔ Aux Research Bldg',
    category: 'interior_exterior',
    x: -9.0,
    z: 41.2,
    yaw: Math.PI, // facing +Z into Aux Research
    doorId: 'door_exterior_aux_w',
  },
  // Room-to-Room department transitions
  {
    id: 'trans_lab_barracks',
    label: 'Lab (Research) ↔ Barracks (Military)',
    category: 'room_to_room',
    x: 0.0,
    z: -4.2,
    yaw: 0, // facing -Z into Barracks
    doorId: 'door_barracks',
  },
  {
    id: 'trans_barracks_power',
    label: 'Barracks (Military) ↔ Power (Industrial)',
    category: 'room_to_room',
    x: -6.8,
    z: -17.5,
    yaw: Math.PI / 2, // facing -X into Power Station
    doorId: 'door_power',
  },
  {
    id: 'trans_barracks_research',
    label: 'Barracks (Military) ↔ Research Wing',
    category: 'room_to_room',
    x: 6.8,
    z: -17.5,
    yaw: -Math.PI / 2, // facing +X into Research Wing
    doorId: 'door_research',
  },
  {
    id: 'trans_service_annex',
    label: 'Service Tunnel (Ind) ↔ Security Annex (Mil)',
    category: 'room_to_room',
    x: -30.5,
    z: 3.4,
    yaw: Math.PI, // facing +Z into Security Annex
    doorId: 'door_service_annex',
  },
];

interface ZoneLightingProfile {
  department: DepartmentId;
  isExterior: boolean;
  fogColor: THREE.Color;
  bgColor: THREE.Color;
  fogDensityFar: number;
  fogDensityMed: number;
  fogDensityNear: number;
  hemiSkyOn: THREE.Color;
  hemiSkyOff: THREE.Color;
  hemiGroundOn: THREE.Color;
  hemiGroundOff: THREE.Color;
  hemiIntensityOn: number;
  hemiIntensityOff: number;
  dirColor: THREE.Color;
  dirIntensityOn: number;
  dirIntensityOff: number;
  // Relative environmental luminance (0.15 = dim unpowered corridor, 0.90 = bright powered chamber / exterior)
  luminanceOn: number;
  luminanceOff: number;
}

function makeProfile(cfg: {
  dept: DepartmentId;
  isExterior?: boolean;
  fogHex: number;
  bgHex?: number;
  fogFar: number;
  fogMed: number;
  fogNear: number;
  hemiSkyOn: number;
  hemiSkyOff: number;
  hemiGroundOn: number;
  hemiGroundOff: number;
  hemiOn: number;
  hemiOff: number;
  dirColor: number;
  dirOn: number;
  dirOff: number;
  lumOn: number;
  lumOff: number;
}): ZoneLightingProfile {
  return {
    department: cfg.dept,
    isExterior: Boolean(cfg.isExterior),
    fogColor: new THREE.Color(cfg.fogHex),
    bgColor: new THREE.Color(cfg.bgHex ?? cfg.fogHex),
    fogDensityFar: cfg.fogFar,
    fogDensityMed: cfg.fogMed,
    fogDensityNear: cfg.fogNear,
    hemiSkyOn: new THREE.Color(cfg.hemiSkyOn),
    hemiSkyOff: new THREE.Color(cfg.hemiSkyOff),
    hemiGroundOn: new THREE.Color(cfg.hemiGroundOn),
    hemiGroundOff: new THREE.Color(cfg.hemiGroundOff),
    hemiIntensityOn: cfg.hemiOn,
    hemiIntensityOff: cfg.hemiOff,
    dirColor: new THREE.Color(cfg.dirColor),
    dirIntensityOn: cfg.dirOn,
    dirIntensityOff: cfg.dirOff,
    luminanceOn: cfg.lumOn,
    luminanceOff: cfg.lumOff,
  };
}

// Cohesive 1980s-1990s Cold War underground facility + moonlit exterior lighting profiles.
// Notice: Power ON/OFF keeps hemisphere/ambient bounce shifts restrained so actual light
// fixtures carry the contrast while eye exposure adapts smoothly.
const ZONE_PROFILES: Record<ZoneId, ZoneLightingProfile> = {
  // --- RESEARCH & CONTAINMENT (cool-white clinical overhead + subtle cyan floor bounce) ---
  lab: makeProfile({
    dept: 'research',
    fogHex: 0x0a1015,
    fogFar: 0.031,
    fogMed: 0.037,
    fogNear: 0.044,
    hemiSkyOn: 0x6a8698,
    hemiSkyOff: 0x564648,
    hemiGroundOn: 0x1d2830,
    hemiGroundOff: 0x1b1719,
    hemiOn: 1.06,
    hemiOff: 0.88,
    dirColor: 0xc8e0f0,
    dirOn: 0.36,
    dirOff: 0.28,
    lumOn: 0.64,
    lumOff: 0.36,
  }),
  research: makeProfile({
    dept: 'research',
    fogHex: 0x091016,
    fogFar: 0.030,
    fogMed: 0.036,
    fogNear: 0.043,
    hemiSkyOn: 0x6c8c9e,
    hemiSkyOff: 0x544448,
    hemiGroundOn: 0x1b2b34,
    hemiGroundOff: 0x1a171b,
    hemiOn: 1.08,
    hemiOff: 0.86,
    dirColor: 0xcce8f8,
    dirOn: 0.38,
    dirOff: 0.28,
    lumOn: 0.68,
    lumOff: 0.34,
  }),
  testing: makeProfile({
    dept: 'research',
    fogHex: 0x091118,
    fogFar: 0.028,
    fogMed: 0.034,
    fogNear: 0.041,
    hemiSkyOn: 0x7296aa,
    hemiSkyOff: 0x58464c,
    hemiGroundOn: 0x1d303c,
    hemiGroundOff: 0x1b181d,
    hemiOn: 1.14,
    hemiOff: 0.88,
    dirColor: 0xd0ecff,
    dirOn: 0.42,
    dirOff: 0.30,
    lumOn: 0.78,
    lumOff: 0.38,
  }),
  archives: makeProfile({
    dept: 'research',
    fogHex: 0x0a1015,
    fogFar: 0.033,
    fogMed: 0.039,
    fogNear: 0.046,
    hemiSkyOn: 0x648092,
    hemiSkyOff: 0x504246,
    hemiGroundOn: 0x1a262e,
    hemiGroundOff: 0x181518,
    hemiOn: 1.02,
    hemiOff: 0.84,
    dirColor: 0xc2dce8,
    dirOn: 0.34,
    dirOff: 0.26,
    lumOn: 0.60,
    lumOff: 0.32,
  }),
  containment: makeProfile({
    dept: 'research',
    fogHex: 0x081016,
    fogFar: 0.032,
    fogMed: 0.038,
    fogNear: 0.045,
    hemiSkyOn: 0x668a9c,
    hemiSkyOff: 0x564244,
    hemiGroundOn: 0x1a2c34,
    hemiGroundOff: 0x1c1516,
    hemiOn: 1.06,
    hemiOff: 0.85,
    dirColor: 0xc4e6f2,
    dirOn: 0.36,
    dirOff: 0.27,
    lumOn: 0.66,
    lumOff: 0.33,
  }),
  aux_research: makeProfile({
    dept: 'research',
    fogHex: 0x0a1118,
    fogFar: 0.028,
    fogMed: 0.034,
    fogNear: 0.041,
    hemiSkyOn: 0x6e8ea0,
    hemiSkyOff: 0x54464c,
    hemiGroundOn: 0x1c2c34,
    hemiGroundOff: 0x19181d,
    hemiOn: 1.10,
    hemiOff: 0.88,
    dirColor: 0xcce6f4,
    dirOn: 0.40,
    dirOff: 0.30,
    lumOn: 0.70,
    lumOff: 0.36,
  }),
  sublevel_zero: makeProfile({
    dept: 'research',
    fogHex: 0x091015,
    fogFar: 0.026,
    fogMed: 0.032,
    fogNear: 0.039,
    hemiSkyOn: 0x68889a,
    hemiSkyOff: 0x5c4a3e,
    hemiGroundOn: 0x1d2a32,
    hemiGroundOff: 0x1d1714,
    hemiOn: 1.08,
    hemiOff: 0.90,
    dirColor: 0xc8e4f0,
    dirOn: 0.38,
    dirOff: 0.30,
    lumOn: 0.66,
    lumOff: 0.38,
  }),

  // --- MILITARY & SECURITY (cool industrial overhead + muted amber/tungsten concrete bounce) ---
  barracks: makeProfile({
    dept: 'military',
    fogHex: 0x0b0e12,
    fogFar: 0.032,
    fogMed: 0.038,
    fogNear: 0.045,
    hemiSkyOn: 0x687480,
    hemiSkyOff: 0x584440,
    hemiGroundOn: 0x2a231c,
    hemiGroundOff: 0x1e1615,
    hemiOn: 1.04,
    hemiOff: 0.86,
    dirColor: 0xd4d0c6,
    dirOn: 0.36,
    dirOff: 0.28,
    lumOn: 0.58,
    lumOff: 0.32,
  }),
  ops: makeProfile({
    dept: 'military',
    fogHex: 0x0b0e13,
    fogFar: 0.031,
    fogMed: 0.037,
    fogNear: 0.044,
    hemiSkyOn: 0x6a7682,
    hemiSkyOff: 0x584540,
    hemiGroundOn: 0x2b241d,
    hemiGroundOff: 0x1e1615,
    hemiOn: 1.06,
    hemiOff: 0.86,
    dirColor: 0xd6d2c8,
    dirOn: 0.36,
    dirOff: 0.28,
    lumOn: 0.60,
    lumOff: 0.33,
  }),
  security_annex: makeProfile({
    dept: 'military',
    fogHex: 0x0c1016,
    fogFar: 0.029,
    fogMed: 0.035,
    fogNear: 0.042,
    hemiSkyOn: 0x6c7a88,
    hemiSkyOff: 0x564644,
    hemiGroundOn: 0x28231d,
    hemiGroundOff: 0x1c1718,
    hemiOn: 1.08,
    hemiOff: 0.88,
    dirColor: 0xd4d4cc,
    dirOn: 0.40,
    dirOff: 0.30,
    lumOn: 0.62,
    lumOff: 0.36,
  }),

  // --- INDUSTRIAL & CORE (warm sodium illumination + deep readable amber-rust shadows) ---
  power: makeProfile({
    dept: 'industrial',
    fogHex: 0x100d0a,
    fogFar: 0.033,
    fogMed: 0.039,
    fogNear: 0.046,
    hemiSkyOn: 0x7c6852,
    hemiSkyOff: 0x5c423a,
    hemiGroundOn: 0x302216,
    hemiGroundOff: 0x201512,
    hemiOn: 1.06,
    hemiOff: 0.86,
    dirColor: 0xe8c89e,
    dirOn: 0.35,
    dirOff: 0.27,
    lumOn: 0.62,
    lumOff: 0.32,
  }),
  loading: makeProfile({
    dept: 'industrial',
    fogHex: 0x0f0e0d,
    fogFar: 0.031,
    fogMed: 0.037,
    fogNear: 0.044,
    hemiSkyOn: 0x786858,
    hemiSkyOff: 0x58443e,
    hemiGroundOn: 0x2c2218,
    hemiGroundOff: 0x1e1614,
    hemiOn: 1.05,
    hemiOff: 0.86,
    dirColor: 0xe2c8a8,
    dirOn: 0.36,
    dirOff: 0.28,
    lumOn: 0.58,
    lumOff: 0.32,
  }),
  tunnels: makeProfile({
    dept: 'industrial',
    fogHex: 0x110d0a,
    fogFar: 0.036,
    fogMed: 0.042,
    fogNear: 0.049,
    hemiSkyOn: 0x74604c,
    hemiSkyOff: 0x563e38,
    hemiGroundOn: 0x2c1f14,
    hemiGroundOff: 0x1e1310,
    hemiOn: 0.98,
    hemiOff: 0.82,
    dirColor: 0xe0be94,
    dirOn: 0.30,
    dirOff: 0.24,
    lumOn: 0.50,
    lumOff: 0.26,
  }),
  service_tunnel: makeProfile({
    dept: 'industrial',
    fogHex: 0x110d0a,
    fogFar: 0.036,
    fogMed: 0.042,
    fogNear: 0.049,
    hemiSkyOn: 0x725e4b,
    hemiSkyOff: 0x563e38,
    hemiGroundOn: 0x2a1e14,
    hemiGroundOff: 0x1d1310,
    hemiOn: 0.98,
    hemiOff: 0.82,
    dirColor: 0xdeb990,
    dirOn: 0.30,
    dirOff: 0.24,
    lumOn: 0.48,
    lumOff: 0.25,
  }),
  reactor: makeProfile({
    dept: 'industrial',
    fogHex: 0x120d09,
    fogFar: 0.032,
    fogMed: 0.038,
    fogNear: 0.045,
    hemiSkyOn: 0x987d62,
    hemiSkyOff: 0x66463c,
    hemiGroundOn: 0x3d2b1c,
    hemiGroundOff: 0x261713,
    hemiOn: 1.22,
    hemiOff: 0.92,
    dirColor: 0xebc694,
    dirOn: 0.42,
    dirOff: 0.30,
    lumOn: 0.66,
    lumOff: 0.34,
  }),
  warehouse: makeProfile({
    dept: 'industrial',
    fogHex: 0x0f0d0b,
    fogFar: 0.028,
    fogMed: 0.034,
    fogNear: 0.041,
    hemiSkyOn: 0x9a8874,
    hemiSkyOff: 0x624e46,
    hemiGroundOn: 0x3e3226,
    hemiGroundOff: 0x241b18,
    hemiOn: 1.32,
    hemiOff: 0.96,
    dirColor: 0xe4caa6,
    dirOn: 0.48,
    dirOff: 0.32,
    lumOn: 0.66,
    lumOff: 0.35,
  }),

  // --- EXTERIOR SECURITY GROUNDS (open-air moonlit night sky + security floodlights) ---
  exterior: makeProfile({
    dept: 'military',
    isExterior: true,
    fogHex: 0x0d1522,
    bgHex: 0x0d1626,
    fogFar: 0.016,
    fogMed: 0.021,
    fogNear: 0.027,
    hemiSkyOn: 0x7696bc,
    hemiSkyOff: 0x627fa2,
    hemiGroundOn: 0x242c38,
    hemiGroundOff: 0x1d232c,
    hemiOn: 1.32,
    hemiOff: 1.18,
    dirColor: 0xd0e4ff,
    dirOn: 1.38,
    dirOff: 1.12,
    lumOn: 0.86,
    lumOff: 0.66,
  }),
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates a lightweight procedural dark-industrial PMREM environment texture
 * once at startup (zero external files, zero network calls) so metallic steel,
 * weapon viewmodels, glass, and doors pick up subtle indirect reflections.
 */
function createFacilityEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture | null {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x10151c);

    // Overhead cool-neutral skylight strip
    const topStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({ color: 0x5c7288, side: THREE.DoubleSide })
    );
    topStrip.position.set(0, 6, 0);
    topStrip.rotation.x = Math.PI / 2;
    envScene.add(topStrip);

    // Subtle warm tungsten side bounce panel (West / Industrial cue)
    const warmPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 5),
      new THREE.MeshBasicMaterial({ color: 0x6e4e34, side: THREE.DoubleSide })
    );
    warmPanel.position.set(-7, 1.5, 0);
    warmPanel.rotation.y = Math.PI / 2;
    envScene.add(warmPanel);

    // Subtle cool cyan side bounce panel (East / Research cue)
    const coolPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 5),
      new THREE.MeshBasicMaterial({ color: 0x385a6e, side: THREE.DoubleSide })
    );
    coolPanel.position.set(7, 1.5, 0);
    coolPanel.rotation.y = -Math.PI / 2;
    envScene.add(coolPanel);

    // Ground concrete bounce
    const floorPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshBasicMaterial({ color: 0x1a1e24, side: THREE.DoubleSide })
    );
    floorPanel.position.set(0, -5, 0);
    floorPanel.rotation.x = -Math.PI / 2;
    envScene.add(floorPanel);

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt.texture;
  } catch {
    return null;
  }
}

interface LightMeta {
  zone: ZoneId;
  isExterior: boolean;
  currentFade: number;
  lastState: 'active' | 'spill' | 'occluded';
}

export class LightingController {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private facility: FacilityMap;
  private envMap: THREE.Texture | null = null;

  private lightMeta: LightMeta[] = [];

  // Smoothly interpolated global atmosphere state
  private curFogColor = new THREE.Color(0x0a1015);
  private curBgColor = new THREE.Color(0x0a1015);
  private curFogDensity = 0.036;
  private curHemiSky = new THREE.Color(0x564648);
  private curHemiGround = new THREE.Color(0x1b1719);
  private curHemiIntensity = 0.88;
  private curDirColor = new THREE.Color(0xc8e0f0);
  private curDirIntensity = 0.30;
  private curExteriorBlend = 0;
  private initialized = false;

  // Exposure adaptation state
  private exposureConfig: ExposureConfig = {
    enabled: true,
    adaptationSpeed: 1.35,
    minExposure: 0.92,
    maxExposure: 1.48,
    manualExposure: 1.18,
  };
  private currentExposure = 1.18;
  private targetExposure = 1.18;
  private envLuminance = 0.42;

  // Reusable scratch objects (zero per-frame GC allocations)
  private tmpFogColor = new THREE.Color();
  private tmpBgColor = new THREE.Color();
  private tmpHemiSky = new THREE.Color();
  private tmpHemiGround = new THREE.Color();
  private tmpDirColor = new THREE.Color();
  private tmpLightCol = new THREE.Color();
  private tmpWorldPos = new THREE.Vector3();

  private readonly specialFogCol = new THREE.Color(0x220c08);
  private readonly specialBgCol = new THREE.Color(0x1e0906);
  private readonly specialHemiSky = new THREE.Color(0x9a4826);
  private readonly specialHemiGnd = new THREE.Color(0x2e120a);
  private readonly specialDirCol = new THREE.Color(0xff9b54);
  private readonly emberTint = new THREE.Color(0xff6b2b);

  // Developer-only 3D visualizers
  private visFlags: LightingDebugVisFlags = {
    activeLights: false,
    lightingBoundaries: false,
  };
  private activeLightsVisGroup = new THREE.Group();
  private lightMarkers: Array<{
    sphere: THREE.Mesh;
    ring: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    ringMat: THREE.MeshBasicMaterial;
  }> = [];
  private boundariesVisGroup = new THREE.Group();
  private boundariesBuilt = false;

  private lastTelemetry: LightingTelemetry = {
    currentExposure: 1.18,
    targetExposure: 1.18,
    envLuminance: 0.42,
    zone: 'lab',
    department: 'research',
    exteriorBlend: 0,
    fogDensity: 0.036,
    fogColorHex: '#0a1015',
    hemiIntensity: 0.88,
    dirIntensity: 0.30,
    activeCeilingLights: 0,
    spillingLights: 0,
    totalCeilingLights: 0,
    activePropLights: 0,
    powerOn: false,
    envMapIntensity: 0.18,
  };

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, facility: FacilityMap) {
    this.renderer = renderer;
    this.scene = scene;
    this.facility = facility;

    // Configure clean, leak-free directional shadows
    const dl = this.facility.dirLight;
    dl.shadow.bias = -0.0005;
    dl.shadow.normalBias = 0.045;
    dl.shadow.camera.near = 2;
    dl.shadow.camera.far = 72;
    dl.shadow.camera.left = -24;
    dl.shadow.camera.right = 24;
    dl.shadow.camera.top = 24;
    dl.shadow.camera.bottom = -24;
    dl.shadow.camera.updateProjectionMatrix();
    this.scene.add(dl.target);

    // Subtle procedural facility reflections (PMREM)
    this.envMap = createFacilityEnvMap(renderer);
    if (this.envMap) {
      this.scene.environment = this.envMap;
      this.scene.environmentIntensity = 0.18;
    }

    // Tag each managed FacilityLight with its physical zone
    for (let i = 0; i < this.facility.lights.length; i++) {
      const fl = this.facility.lights[i];
      const z = this.facility.getZoneAt(fl.light.position.x, fl.light.position.z);
      this.lightMeta.push({
        zone: z,
        isExterior: z === 'exterior',
        currentFade: 0,
        lastState: 'occluded',
      });
    }

    this.activeLightsVisGroup.name = 'DevActiveLightsVis';
    this.activeLightsVisGroup.visible = false;
    this.scene.add(this.activeLightsVisGroup);

    this.boundariesVisGroup.name = 'DevLightingBoundariesVis';
    this.boundariesVisGroup.visible = false;
    this.scene.add(this.boundariesVisGroup);
  }

  public getExposureConfig(): ExposureConfig {
    return { ...this.exposureConfig };
  }

  public setExposureConfig(partial: Partial<ExposureConfig>): ExposureConfig {
    if (typeof partial.enabled === 'boolean') this.exposureConfig.enabled = partial.enabled;
    if (typeof partial.adaptationSpeed === 'number' && Number.isFinite(partial.adaptationSpeed)) {
      this.exposureConfig.adaptationSpeed = Math.max(0.2, Math.min(4.0, partial.adaptationSpeed));
    }
    if (typeof partial.minExposure === 'number' && Number.isFinite(partial.minExposure)) {
      this.exposureConfig.minExposure = Math.max(0.65, Math.min(1.25, partial.minExposure));
    }
    if (typeof partial.maxExposure === 'number' && Number.isFinite(partial.maxExposure)) {
      this.exposureConfig.maxExposure = Math.max(this.exposureConfig.minExposure + 0.1, Math.min(1.9, partial.maxExposure));
    }
    if (typeof partial.manualExposure === 'number' && Number.isFinite(partial.manualExposure)) {
      this.exposureConfig.manualExposure = Math.max(0.65, Math.min(1.9, partial.manualExposure));
    }
    return { ...this.exposureConfig };
  }

  public resetExposureDefaults(): ExposureConfig {
    this.exposureConfig = {
      enabled: true,
      adaptationSpeed: 1.35,
      minExposure: 0.92,
      maxExposure: 1.48,
      manualExposure: 1.18,
    };
    return { ...this.exposureConfig };
  }

  public getDebugVisFlags(): LightingDebugVisFlags {
    return { ...this.visFlags };
  }

  public setDebugVisFlag(key: keyof LightingDebugVisFlags, enabled: boolean): void {
    this.visFlags[key] = enabled;
    if (key === 'activeLights') {
      if (enabled && this.lightMarkers.length === 0) {
        this.buildActiveLightsVis();
      }
      this.activeLightsVisGroup.visible = enabled;
    } else if (key === 'lightingBoundaries') {
      if (enabled && !this.boundariesBuilt) {
        this.buildBoundariesVis();
      }
      this.boundariesVisGroup.visible = enabled;
    }
  }

  public hideAllDebugVis(): void {
    this.visFlags.activeLights = false;
    this.visFlags.lightingBoundaries = false;
    this.activeLightsVisGroup.visible = false;
    this.boundariesVisGroup.visible = false;
  }

  public getTelemetry(): LightingTelemetry {
    return { ...this.lastTelemetry };
  }

  public getExteriorBlend(): number {
    return this.curExteriorBlend;
  }

  public applyGraphicsSettings(gfx: GraphicsSettings): void {
    if (!this.envMap) return;
    const isPotato = gfx.preset === 'potato' || (gfx.lightingQuality === 'low' && gfx.effectsQuality === 'off');
    if (isPotato) {
      this.scene.environment = null;
      this.scene.environmentIntensity = 0;
    } else {
      this.scene.environment = this.envMap;
      this.scene.environmentIntensity =
        gfx.lightingQuality === 'high' ? 0.24 : gfx.lightingQuality === 'medium' ? 0.18 : 0.10;
    }
  }

  /**
   * Computes spatially-blended environment lighting across open doorways so
   * interior-to-exterior and room-to-room transitions are continuous with zero snaps.
   */
  public update(
    dt: number,
    camX: number,
    camZ: number,
    powerOn: boolean,
    specialAtmoBlend: number,
    gfx: GraphicsSettings,
    timeSec: number
  ): void {
    const curZone = this.facility.getZoneAt(camX, camZ);
    const baseProf = ZONE_PROFILES[curZone];
    const isPotato = gfx.preset === 'potato' || (gfx.lightingQuality === 'low' && gfx.effectsQuality === 'off');
    const ab = specialAtmoBlend;

    // ------------------------------------------------------------------
    // 1. SPATIAL DOORWAY TRANSITION BLENDING
    // ------------------------------------------------------------------
    const fogForProfile = (p: ZoneLightingProfile): number =>
      gfx.viewDistance === 'far'
        ? p.fogDensityFar
        : gfx.viewDistance === 'medium'
        ? p.fogDensityMed
        : p.fogDensityNear;

    // Start from the player's current zone profile
    this.tmpFogColor.copy(baseProf.fogColor);
    this.tmpBgColor.copy(baseProf.bgColor);
    this.tmpHemiSky.copy(powerOn ? baseProf.hemiSkyOn : baseProf.hemiSkyOff);
    this.tmpHemiGround.copy(powerOn ? baseProf.hemiGroundOn : baseProf.hemiGroundOff);
    this.tmpDirColor.copy(baseProf.dirColor);

    let targetFogDensity = fogForProfile(baseProf);
    let targetHemiIntensity = powerOn ? baseProf.hemiIntensityOn : baseProf.hemiIntensityOff;
    let targetDirIntensity = powerOn ? baseProf.dirIntensityOn : baseProf.dirIntensityOff;
    let targetExteriorBlend = baseProf.isExterior ? 1.0 : 0.0;
    let targetBaseLuminance = powerOn ? baseProf.luminanceOn : baseProf.luminanceOff;

    // Track open-door adjacency weights for doorway light spilling
    const adjacentOpenZoneWeight = new Map<ZoneId, number>();

    const doors = this.facility.doors;
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (!d.open && d.openProgress <= 0.02) continue;
      const openFactor = d.open ? Math.max(0.15, d.openProgress) : d.openProgress;
      const connectsCur = d.connects[0] === curZone || d.connects[1] === curZone;
      if (!connectsCur) continue;

      const otherZone = d.connects[0] === curZone ? d.connects[1] : d.connects[0];
      const otherProf = ZONE_PROFILES[otherZone];
      const isExtPortal = baseProf.isExterior || otherProf.isExterior;
      const blendRadius = isExtPortal ? 6.2 : 4.2;

      const dx = camX - d.x;
      const dz = camZ - d.z;
      const dist = Math.hypot(dx, dz);

      // Register neighbor zone for doorway light spill (up to 16m away if door is open)
      if (dist < 18.0) {
        const spillProx = 1.0 - smoothstep(2.0, 18.0, dist);
        const spillW = openFactor * (0.32 + 0.68 * spillProx);
        const prev = adjacentOpenZoneWeight.get(otherZone) ?? 0;
        if (spillW > prev) adjacentOpenZoneWeight.set(otherZone, spillW);
      }

      if (dist >= blendRadius) continue;

      // Signed distance along doorway normal so at the exact doorway center (dist = 0),
      // weight = 0.5 (exact 50/50 physical blend of both rooms!).
      const perpDist = d.orientation === 'EW' ? Math.abs(dz) : Math.abs(dx);
      const lateralDist = d.orientation === 'EW' ? Math.abs(dx) : Math.abs(dz);
      const lateralFalloff = 1.0 - smoothstep(d.width * 0.5, d.width * 0.5 + 2.8, lateralDist);
      const normalFalloff = 1.0 - smoothstep(0.0, blendRadius, perpDist);
      const w = 0.5 * normalFalloff * lateralFalloff * openFactor;
      if (w <= 0.005) continue;

      this.tmpFogColor.lerp(otherProf.fogColor, w);
      this.tmpBgColor.lerp(otherProf.bgColor, w);
      this.tmpHemiSky.lerp(powerOn ? otherProf.hemiSkyOn : otherProf.hemiSkyOff, w);
      this.tmpHemiGround.lerp(powerOn ? otherProf.hemiGroundOn : otherProf.hemiGroundOff, w);
      this.tmpDirColor.lerp(otherProf.dirColor, w);

      targetFogDensity = THREE.MathUtils.lerp(targetFogDensity, fogForProfile(otherProf), w);
      targetHemiIntensity = THREE.MathUtils.lerp(
        targetHemiIntensity,
        powerOn ? otherProf.hemiIntensityOn : otherProf.hemiIntensityOff,
        w
      );
      targetDirIntensity = THREE.MathUtils.lerp(
        targetDirIntensity,
        powerOn ? otherProf.dirIntensityOn : otherProf.dirIntensityOff,
        w
      );
      targetExteriorBlend = THREE.MathUtils.lerp(targetExteriorBlend, otherProf.isExterior ? 1.0 : 0.0, w);
      targetBaseLuminance = THREE.MathUtils.lerp(
        targetBaseLuminance,
        powerOn ? otherProf.luminanceOn : otherProf.luminanceOff,
        w
      );
    }

    // Gentle preset fill boost on Low / Potato so silhouettes & department colors remain crisp
    const presetFillBoost = isPotato ? 0.36 : gfx.lightingQuality === 'low' ? 0.16 : 0;
    targetHemiIntensity += presetFillBoost;
    targetDirIntensity += presetFillBoost * 0.45;

    // ------------------------------------------------------------------
    // 2. SMOOTH TEMPORAL FILTERING (ELIMINATES ANY 1-FRAME SNAPS)
    // ------------------------------------------------------------------
    const atmoAlpha = this.initialized ? 1.0 - Math.exp(-dt * 4.5) : 1.0;
    this.initialized = true;

    this.curFogColor.lerp(this.tmpFogColor, atmoAlpha);
    this.curBgColor.lerp(this.tmpBgColor, atmoAlpha);
    this.curFogDensity = THREE.MathUtils.lerp(this.curFogDensity, targetFogDensity, atmoAlpha);
    this.curHemiSky.lerp(this.tmpHemiSky, atmoAlpha);
    this.curHemiGround.lerp(this.tmpHemiGround, atmoAlpha);
    this.curHemiIntensity = THREE.MathUtils.lerp(this.curHemiIntensity, targetHemiIntensity, atmoAlpha);
    this.curDirColor.lerp(this.tmpDirColor, atmoAlpha);
    this.curDirIntensity = THREE.MathUtils.lerp(this.curDirIntensity, targetDirIntensity, atmoAlpha);
    this.curExteriorBlend = THREE.MathUtils.lerp(this.curExteriorBlend, targetExteriorBlend, atmoAlpha);

    // Apply special Ember Hound round atmospheric blend on top smoothly
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.curFogColor).lerp(this.specialFogCol, ab);
      const specialFogDens = THREE.MathUtils.lerp(
        gfx.viewDistance === 'near' ? 0.060 : 0.064,
        0.034,
        this.curExteriorBlend
      );
      this.scene.fog.density = THREE.MathUtils.lerp(this.curFogDensity, specialFogDens, ab);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.curBgColor).lerp(this.specialBgCol, ab);
    }

    this.facility.hemiLight.color.copy(this.curHemiSky).lerp(this.specialHemiSky, ab);
    this.facility.hemiLight.groundColor.copy(this.curHemiGround).lerp(this.specialHemiGnd, ab);
    this.facility.hemiLight.intensity = THREE.MathUtils.lerp(
      this.curHemiIntensity,
      0.92 + presetFillBoost * 0.65,
      ab
    );

    const dl = this.facility.dirLight;
    dl.color.copy(this.curDirColor).lerp(this.specialDirCol, ab);
    dl.intensity = THREE.MathUtils.lerp(this.curDirIntensity, 0.72 + presetFillBoost * 0.4, ab);

    // Texel-snapped player-following shadow frustum (crisp shadows everywhere in 16 sectors, zero swimming)
    const snapStep = 1.0;
    const targetX = Math.round(camX / snapStep) * snapStep;
    const targetZ = Math.round(camZ / snapStep) * snapStep;
    dl.target.position.set(targetX, 0, targetZ);
    dl.target.updateMatrixWorld();
    // Angled toward the moon in the south-east sky (+X, +Y, +Z) for grounded outdoor shadow direction
    dl.position.set(targetX + 12, 26, targetZ + 18);

    // ------------------------------------------------------------------
    // 3. ROOM-CONNECTIVITY-AWARE POINT LIGHTS + SMOOTH FADE-IN/OUT
    //    (Eliminates light leaking through solid walls & culling pop-in)
    // ------------------------------------------------------------------
    const maxLightDistSq = isPotato
      ? 18 * 18
      : gfx.lightingQuality === 'high'
      ? 44 * 44
      : gfx.lightingQuality === 'medium'
      ? 30 * 30
      : 22 * 22;
    const maxActiveCeiling = isPotato
      ? 3
      : gfx.lightingQuality === 'high'
      ? 14
      : gfx.lightingQuality === 'medium'
      ? 10
      : 6;
    const maxActiveProp = isPotato
      ? 0
      : gfx.lightingQuality === 'high'
      ? 6
      : gfx.lightingQuality === 'medium'
      ? 4
      : 2;
    const doFlicker = !isPotato && gfx.lightingQuality !== 'low';

    const candidates: Array<{ idx: number; score: number; targetWeight: number; state: 'active' | 'spill' }> = [];
    const targetWeights = new Float32Array(this.facility.lights.length);

    for (let i = 0; i < this.facility.lights.length; i++) {
      const fl = this.facility.lights[i];
      const meta = this.lightMeta[i];
      const baseHex = powerOn ? fl.postPowerColor : fl.prePowerColor;
      this.tmpLightCol.setHex(baseHex).lerp(this.emberTint, ab * 0.76);
      fl.fixtureMat.color.copy(this.tmpLightCol);
      fl.fixtureMat.emissive.copy(this.tmpLightCol);
      fl.fixtureMat.emissiveIntensity = powerOn ? 2.35 : 1.15;

      meta.lastState = 'occluded';

      const dx = fl.light.position.x - camX;
      const dz = fl.light.position.z - camZ;
      const dSq = dx * dx + dz * dz;
      if (dSq > maxLightDistSq) continue;

      // Connectivity weight: same zone = 1.0; open-door neighbor = spill weight; behind solid wall = 0.0!
      let connWeight = 0;
      let state: 'active' | 'spill' = 'active';
      if (meta.zone === curZone) {
        connWeight = 1.0;
        state = 'active';
      } else {
        const adjW = adjacentOpenZoneWeight.get(meta.zone) ?? 0;
        if (adjW > 0.02) {
          connWeight = adjW;
          state = 'spill';
        }
      }

      if (connWeight <= 0.02) continue;

      // Prioritize in-room lights over spilling neighbor lights, then by distance
      const distPenalty = state === 'active' ? dSq : dSq + 64;
      candidates.push({ idx: i, score: distPenalty, targetWeight: connWeight, state });
    }

    if (candidates.length > maxActiveCeiling) {
      candidates.sort((a, b) => a.score - b.score);
    }

    const lim = Math.min(maxActiveCeiling, candidates.length);
    for (let k = 0; k < lim; k++) {
      const c = candidates[k];
      targetWeights[c.idx] = c.targetWeight;
      this.lightMeta[c.idx].lastState = c.state;
    }

    // Smoothly fade every light toward its target weight & accumulate unflickered luminance
    const fadeAlpha = 1.0 - Math.exp(-dt * 5.5);
    let activeCeilingCount = 0;
    let spillingCount = 0;
    let localLightContribution = 0;

    for (let i = 0; i < this.facility.lights.length; i++) {
      const fl = this.facility.lights[i];
      const meta = this.lightMeta[i];
      const tw = targetWeights[i];
      meta.currentFade = THREE.MathUtils.lerp(meta.currentFade, tw, fadeAlpha);

      if (meta.currentFade < 0.008) {
        meta.currentFade = 0;
        fl.light.visible = false;
        fl.light.intensity = 0;
        continue;
      }

      fl.light.visible = true;
      activeCeilingCount++;
      if (meta.lastState === 'spill') spillingCount++;

      const baseHex = powerOn ? fl.postPowerColor : fl.prePowerColor;
      this.tmpLightCol.setHex(baseHex).lerp(this.emberTint, ab * 0.76);
      const targetBase = powerOn ? fl.baseIntensity : fl.prePowerIntensity;

      let dip = 1.0;
      if (doFlicker) {
        const waveA = Math.sin(timeSec * 14.5 + fl.flickerPhase);
        const waveB = Math.sin(timeSec * 47.0 + fl.flickerPhase * 1.73);
        const burstGate = Math.sin(timeSec * 1.85 + fl.flickerPhase * 0.41);
        const stutter = waveA * waveB;
        const flickerBoost = fl.flickerStrength + ab * 0.25;
        if (burstGate > 0.45 && stutter > 0.72 - ab * 0.16) {
          dip = 1 - Math.min(0.84, flickerBoost);
        } else if (stutter > 0.91 - ab * 0.12) {
          dip = 1 - Math.min(0.55, flickerBoost * 0.65);
        }
      }

      fl.light.intensity = targetBase * meta.currentFade * THREE.MathUtils.lerp(1.0, 0.68, ab) * dip;
      fl.light.color.copy(this.tmpLightCol);

      // Contribute unflickered light intensity weighted by distance for stable exposure adaptation
      const dx = fl.light.position.x - camX;
      const dz = fl.light.position.z - camZ;
      const dist = Math.hypot(dx, dz);
      const range = Math.max(8, fl.light.distance);
      if (dist < range) {
        const atten = 1.0 - dist / range;
        localLightContribution += (targetBase / 28.0) * atten * atten * meta.currentFade;
      }
    }

    // Secondary prop/interactable PointLights (Bio-Stims, Overclock, Terminals, Traps)
    let activePropCount = 0;
    const propLights = this.facility.propLights;
    if (propLights && propLights.length > 0) {
      const propDistSq = isPotato ? 0 : gfx.lightingQuality === 'high' ? 20 * 20 : 15 * 15;
      const propCandidates: Array<{ light: THREE.PointLight; distSq: number }> = [];
      for (let i = 0; i < propLights.length; i++) {
        const pl = propLights[i];
        pl.visible = false;
        if (isPotato || pl.intensity <= 0.05) continue;
        pl.getWorldPosition(this.tmpWorldPos);
        const dx = this.tmpWorldPos.x - camX;
        const dz = this.tmpWorldPos.z - camZ;
        const dSq = dx * dx + dz * dz;
        if (dSq > propDistSq) continue;
        // Also respect room connectivity for prop lights so glowing machines don't bleed through solid walls
        const pZone = this.facility.getZoneAt(this.tmpWorldPos.x, this.tmpWorldPos.z);
        if (pZone !== curZone && (adjacentOpenZoneWeight.get(pZone) ?? 0) <= 0.05) continue;
        propCandidates.push({ light: pl, distSq: dSq });
      }
      if (propCandidates.length > maxActiveProp) {
        propCandidates.sort((a, b) => a.distSq - b.distSq);
      }
      const propLim = Math.min(maxActiveProp, propCandidates.length);
      for (let k = 0; k < propLim; k++) {
        propCandidates[k].light.visible = true;
        activePropCount++;
      }
    }

    // ------------------------------------------------------------------
    // 4. SMOOTH PLAYER EXPOSURE ADAPTATION (STABLE, ZERO COMBAT PUMPING)
    // ------------------------------------------------------------------
    // Combine spatially blended zone luminance with smooth nearby unflickered light pool contribution
    const lightPoolLum = Math.min(0.28, localLightContribution * 0.14);
    const rawLuminance = Math.max(0.18, Math.min(1.0, targetBaseLuminance * 0.82 + lightPoolLum));
    this.envLuminance = THREE.MathUtils.lerp(this.envLuminance, rawLuminance, 1.0 - Math.exp(-dt * 3.0));

    // Inverse mapping: darker environment -> higher exposure (up to maxExposure),
    // brighter environment -> lower exposure (down to minExposure)
    const norm = Math.max(0, Math.min(1, (this.envLuminance - 0.22) / 0.68));
    this.targetExposure = this.exposureConfig.enabled
      ? THREE.MathUtils.lerp(this.exposureConfig.maxExposure, this.exposureConfig.minExposure, norm)
      : this.exposureConfig.manualExposure;

    // Asymmetric human-eye adaptation: adapting to bright light is slightly faster than adapting to dark
    const speed = this.exposureConfig.adaptationSpeed;
    const rate = this.targetExposure < this.currentExposure ? speed * 1.15 : speed * 0.85;
    const expAlpha = 1.0 - Math.exp(-dt * rate);
    this.currentExposure = THREE.MathUtils.lerp(this.currentExposure, this.targetExposure, expAlpha);

    // Apply live exposure to renderer (all 4 presets use ACESFilmic or Linear tone mapping)
    this.renderer.toneMappingExposure = this.currentExposure;

    // ------------------------------------------------------------------
    // 5. UPDATE DEVELOPER-ONLY VISUALIZERS & TELEMETRY
    // ------------------------------------------------------------------
    if (this.visFlags.activeLights && this.lightMarkers.length > 0) {
      this.updateActiveLightsVis();
    }

    this.lastTelemetry = {
      currentExposure: Number(this.currentExposure.toFixed(3)),
      targetExposure: Number(this.targetExposure.toFixed(3)),
      envLuminance: Number(this.envLuminance.toFixed(3)),
      zone: curZone,
      department: getDepartmentForZone(curZone),
      exteriorBlend: Number(this.curExteriorBlend.toFixed(3)),
      fogDensity: Number((this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog.density : this.curFogDensity).toFixed(4)),
      fogColorHex: '#' + (this.scene.fog instanceof THREE.FogExp2 ? this.scene.fog.color : this.curFogColor).getHexString(),
      hemiIntensity: Number(this.facility.hemiLight.intensity.toFixed(2)),
      dirIntensity: Number(this.facility.dirLight.intensity.toFixed(2)),
      activeCeilingLights: activeCeilingCount,
      spillingLights: spillingCount,
      totalCeilingLights: this.facility.lights.length,
      activePropLights: activePropCount,
      powerOn,
      envMapIntensity: Number((this.scene.environmentIntensity ?? 0).toFixed(2)),
    };
  }

  private buildActiveLightsVis(): void {
    const sphereGeo = new THREE.SphereGeometry(0.24, 8, 6);
    const ringGeo = new THREE.RingGeometry(0.85, 0.96, 20);
    ringGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < this.facility.lights.length; i++) {
      const fl = this.facility.lights[i];
      const mat = new THREE.MeshBasicMaterial({ color: 0x33ff88, wireframe: true, depthTest: false });
      const sphere = new THREE.Mesh(sphereGeo, mat);
      sphere.position.copy(fl.light.position);
      this.activeLightsVisGroup.add(sphere);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x33ff88,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(fl.light.position.x, 0.08, fl.light.position.z);
      const r = Math.min(8, fl.light.distance * 0.35);
      ring.scale.set(r, 1, r);
      this.activeLightsVisGroup.add(ring);

      this.lightMarkers.push({ sphere, ring, mat, ringMat });
    }
  }

  private updateActiveLightsVis(): void {
    for (let i = 0; i < this.lightMarkers.length; i++) {
      const m = this.lightMarkers[i];
      const meta = this.lightMeta[i];
      if (meta.lastState === 'active') {
        m.mat.color.setHex(0x45f088);
        m.ringMat.color.setHex(0x45f088);
        m.ring.visible = true;
      } else if (meta.lastState === 'spill') {
        m.mat.color.setHex(0x38d6ff);
        m.ringMat.color.setHex(0x38d6ff);
        m.ring.visible = true;
      } else {
        m.mat.color.setHex(0x883333);
        m.ring.visible = false;
      }
    }
  }

  private buildBoundariesVis(): void {
    this.boundariesBuilt = true;
    const doors = this.facility.doors;
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      const isExt = d.connects[0] === 'exterior' || d.connects[1] === 'exterior';
      const deptA = getDepartmentForZone(d.connects[0]);
      const deptB = getDepartmentForZone(d.connects[1]);
      const isCrossDept = deptA !== deptB;

      const colorHex = isExt ? 0x38d6ff : isCrossDept ? 0xffb844 : 0x66cc88;
      const blendRadius = isExt ? 6.2 : 4.2;

      // Vertical doorway portal plane
      const portalW = d.orientation === 'EW' ? d.width : 0.08;
      const portalD = d.orientation === 'EW' ? 0.08 : d.width;
      const portalMesh = new THREE.Mesh(
        new THREE.BoxGeometry(portalW, 3.2, portalD),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.22,
          wireframe: true,
        })
      );
      portalMesh.position.set(d.x, 1.6, d.z);
      this.boundariesVisGroup.add(portalMesh);

      // Ground blend-zone footprint rectangle
      const footW = d.orientation === 'EW' ? d.width + 2.4 : blendRadius * 2;
      const footD = d.orientation === 'EW' ? blendRadius * 2 : d.width + 2.4;
      const footMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(footW, footD),
        new THREE.MeshBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      footMesh.rotation.x = -Math.PI / 2;
      footMesh.position.set(d.x, 0.06, d.z);
      this.boundariesVisGroup.add(footMesh);
    }
  }

  public dispose(): void {
    if (this.envMap) {
      this.envMap.dispose();
      this.envMap = null;
    }
    this.scene.environment = null;
  }
}
