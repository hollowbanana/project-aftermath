import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  AABB,
  BioStimDef,
  BuildableId,
  BuildablePartDef,
  BuildableWorkbenchDef,
  DataCoreDef,
  DoorDef,
  HoundSpawnPoint,
  OrdnanceLockerState,
  OverclockStationState,
  PowerSwitchState,
  ProjectEchoClueDef,
  ProjectEchoClueId,
  ProjectEchoMapObjects,
  ProjectEchoTerminalDef,
  PrototypePedestalState,
  QuestCollectibleDef,
  QuestDossierDef,
  QuestSwitchDef,
  QuestTerminalDef,
  QuestValveDef,
  TrapDef,
  TrapKind,
  WalkableSurface,
  WallBuyDef,
  WindowBarricade,
  ZoneId,
} from './types';
import { WEAPON_DEFS } from './weapons';
import { buildSurfaceExpansion } from './mapExpansion';
import { BlackboxMapObjects, buildBlackboxProps } from './blackboxQuest';
import { buildXr9UpgradeInfrastructure, Xr9UpgradeInfraNode } from './xr9UpgradeInfrastructure';
import {
  buildDepartmentArchitecture,
  createDepartmentMaterials,
  DepartmentId,
  getDepartmentForZone,
} from './departmentArchitecture';
import { buildPhase3Interiors } from './interiorDesign';
import { VanceCharacterController } from './vanceCharacter';
import { JulianCharacterController } from './julianCharacter';
import { buildSubLevelZero, SubLevelZeroRuntimeHandles } from './subLevelZero';
import {
  buildBioKineticHarvesters,
  HarvesterId,
  HarvesterPropObject,
} from './bioKineticHarvester';

export interface FacilityLight {
  light: THREE.PointLight;
  fixtureMat: THREE.MeshStandardMaterial;
  baseIntensity: number;
  prePowerIntensity: number;
  prePowerColor: number;
  postPowerColor: number;
  flickerPhase: number;
  flickerStrength: number;
}

export interface SupportSurface {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

export interface FacilityMap {
  colliders: AABB[];
  supportSurfaces: SupportSurface[];
  doors: DoorDef[];
  windows: WindowBarricade[];
  houndSpawns: HoundSpawnPoint[];
  wallBuys: WallBuyDef[];
  bioStims: BioStimDef[];
  dataCores: DataCoreDef[];
  questTerminals: QuestTerminalDef[];
  questCollectibles: QuestCollectibleDef[];
  questValves: QuestValveDef[];
  questDossiers: QuestDossierDef[];
  questSwitches: QuestSwitchDef[];
  prototypePedestals: PrototypePedestalState[];
  projectEcho: ProjectEchoMapObjects;
  blackbox: BlackboxMapObjects;
  walkableSurfaces: WalkableSurface[];
  traps: TrapDef[];
  buildableParts: BuildablePartDef[];
  workbenches: BuildableWorkbenchDef[];
  ordnanceLocker: OrdnanceLockerState;
  overclockStation: OverclockStationState;
  powerSwitch: PowerSwitchState;
  lights: FacilityLight[];
  propLights: THREE.PointLight[];
  hemiLight: THREE.HemisphereLight;
  dirLight: THREE.DirectionalLight;
  dustPoints: THREE.Points;
  reactorRing: THREE.Mesh;
  zombieTemplate: THREE.Group | null;
  houndTemplate: THREE.Group | null;
  agileTemplate: THREE.Group | null;
  armoredTemplate: THREE.Group | null;
  vance: VanceCharacterController | null;
  julian: JulianCharacterController | null;
  subLevelZero: SubLevelZeroRuntimeHandles;
  xr9UpgradeNodes: Xr9UpgradeInfraNode[];
  harvesters: Record<HarvesterId, HarvesterPropObject>;
  ordnanceLocations: Array<{ x: number; z: number; facing: number; zone: ZoneId }>;
  setPowerState(on: boolean): void;
  getZoneAt(x: number, z: number): ZoneId;
  getZoneDisplayName(zone: ZoneId): string;
  getSurfaceHeightAt(x: number, z: number): number;
  getSupportHeightAt(x: number, z: number): number;
  getSolidRaycastTargets(): THREE.Object3D[];
}

const ZONE_NAMES: Record<ZoneId, string> = {
  lab: 'SECTOR 01 — STARTING LAB',
  barracks: 'SECTOR 02 — MILITARY BARRACKS',
  power: 'SECTOR 03 — POWER STATION',
  research: 'SECTOR 04 — RESEARCH WING',
  testing: 'SECTOR 05 — TESTING CHAMBER',
  loading: 'SECTOR 06 — UNDERGROUND LOADING BAY',
  ops: 'SECTOR 07 — MILITARY OPERATIONS CENTER',
  archives: 'SECTOR 08 — RESEARCH ARCHIVES',
  containment: 'SECTOR 09 — CONTAINMENT WING',
  tunnels: 'SECTOR 10 — MAINTENANCE TUNNELS',
  reactor: 'SECTOR 11 — REACTOR COMPLEX',
  exterior: 'SECTOR 12 — EXTERIOR SECURITY GROUNDS',
  security_annex: 'SECTOR 13 — SECURITY ANNEX',
  warehouse: 'SECTOR 14 — INDUSTRIAL WAREHOUSE',
  aux_research: 'SECTOR 15 — AUXILIARY RESEARCH BUILDING',
  service_tunnel: 'SECTOR 16 — UNDERGROUND SERVICE TUNNEL',
  sublevel_zero: 'SUB-LEVEL ZERO — PROTOCOL GENESIS',
};

function makeSignTexture(title: string, subtitle: string, accentHex = '#c89b3c'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Deterministic subtle weathering seed from title
  let seed = 419;
  for (let i = 0; i < title.length; i++) seed = (seed * 31 + title.charCodeAt(i)) % 9973;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Mute overly bright neon accents into grounded Cold-War institutional enamel tones
  const mutedAccent = (() => {
    const hex = accentHex.toLowerCase();
    if (hex === '#a8ecff' || hex === '#8be8ff' || hex === '#b0f0ff') return '#5c9eb2';
    if (hex === '#38d6f0' || hex === '#6cb8ff' || hex === '#58b8ff') return '#4b86a8';
    if (hex === '#ffaa38' || hex === '#ff9e38' || hex === '#e6a832') return '#b8822e';
    if (hex === '#ff5244' || hex === '#ff4433') return '#a8342a';
    return accentHex;
  })();

  // Weathered Cold-War painted dark steel/slate enamel backing
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 160);
  bgGrad.addColorStop(0, '#22282d');
  bgGrad.addColorStop(0.5, '#1b2025');
  bgGrad.addColorStop(1, '#15191d');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 160);

  // Subtle brushed metal horizontal grain & aged patina
  for (let y = 0; y < 160; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 48; i++) {
    const sx = rand() * 512;
    const sy = rand() * 160;
    const sw = 10 + rand() * 34;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(180,174,160,0.045)' : 'rgba(12,10,8,0.09)';
    ctx.fillRect(sx, sy, sw, 1.5);
  }

  // Outer recessed steel bevel frame
  ctx.strokeStyle = '#3b434b';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 150);
  ctx.strokeStyle = '#0e1114';
  ctx.lineWidth = 2;
  ctx.strokeRect(9, 9, 494, 142);

  // Left institutional department color-code stripe & classification tag
  ctx.fillStyle = mutedAccent;
  ctx.fillRect(14, 14, 14, 132);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(28, 14, 3, 132);

  // Top institutional facility header bar (FACILITY 09 // CHIMERA-0)
  ctx.fillStyle = '#12161a';
  ctx.fillRect(34, 14, 464, 24);
  ctx.fillStyle = '#8b97a0';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SITE-09 // COLD-WAR FACILITY OPS', 44, 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = mutedAccent;
  ctx.fillText('CLASS-B', 488, 26);

  // Thin industrial divider rule
  ctx.fillStyle = 'rgba(180, 192, 200, 0.22)';
  ctx.fillRect(34, 39, 464, 1.5);

  // Main stenciled off-white/cream Cold-War industrial typography
  ctx.fillStyle = '#e2dfd5';
  ctx.font = 'bold 34px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 266, 78, 434);

  // Lower recessed subtitle band
  ctx.fillStyle = 'rgba(10, 13, 16, 0.55)';
  ctx.fillRect(34, 108, 464, 34);
  ctx.fillStyle = '#adb8bf';
  ctx.font = 'bold 19px monospace';
  ctx.fillText(subtitle, 266, 125, 434);

  // 4 Physical corner mounting rivets
  const rivets: Array<[number, number]> = [[20, 20], [492, 20], [20, 140], [492, 140]];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = '#0c0f12';
    ctx.beginPath();
    ctx.arc(rx + 1, ry + 1, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c6670';
    ctx.beginPath();
    ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a959e';
    ctx.beginPath();
    ctx.arc(rx - 1.2, ry - 1.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeWaveformCrtTexture(
  colorHex: string,
  bgHex: string,
  headerText: string,
  variant: 'sine' | 'pulse' | 'bars' | 'static'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 160);

  // Subtle phosphor oscilloscope grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let gx = 16; gx < 256; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, 22);
    ctx.lineTo(gx, 146);
    ctx.stroke();
  }
  for (let gy = 34; gy < 150; gy += 28) {
    ctx.beginPath();
    ctx.moveTo(10, gy);
    ctx.lineTo(246, gy);
    ctx.stroke();
  }

  // Header strip
  ctx.fillStyle = colorHex;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(headerText, 12, 8);
  ctx.textAlign = 'right';
  ctx.fillText('CH-01', 244, 8);

  // Waveform / readout
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 2.4;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 6;
  if (variant === 'sine') {
    ctx.beginPath();
    for (let x = 12; x <= 244; x += 3) {
      const t = (x - 12) / 232;
      const y = 88 + Math.sin(t * Math.PI * 10) * 28 * (0.45 + 0.55 * Math.sin(t * Math.PI * 3));
      if (x === 12) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (variant === 'pulse') {
    ctx.beginPath();
    for (let x = 12; x <= 244; x += 4) {
      const t = (x - 12) / 232;
      const spike = Math.abs(Math.sin(t * Math.PI * 7)) > 0.82 ? (Math.sin(t * 73) > 0 ? -36 : 34) : Math.sin(t * 40) * 8;
      const y = 88 + spike;
      if (x === 12) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  } else if (variant === 'bars') {
    ctx.shadowBlur = 4;
    ctx.fillStyle = colorHex;
    for (let i = 0; i < 14; i++) {
      const h = 18 + Math.round(((Math.sin(i * 1.7 + 0.5) + 1) * 0.5) * 68);
      ctx.fillRect(16 + i * 16, 134 - h, 10, h);
    }
  } else {
    ctx.shadowBlur = 0;
    for (let y = 26; y < 144; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? colorHex : 'rgba(255,255,255,0.16)';
      ctx.globalAlpha = 0.25 + ((y * 37) % 10) * 0.04;
      ctx.fillRect(12, y, 232, 2);
    }
    ctx.globalAlpha = 1;
  }

  // CRT scanline overlay
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let sy = 0; sy < 160; sy += 3) {
    ctx.fillRect(0, sy, 256, 1);
  }
  // Bezel vignette border
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 154);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAnalogGaugePanelTexture(accentHex: string, panelTint = '#282d33'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = panelTint;
  ctx.fillRect(0, 0, 256, 512);

  // Riveted industrial frame & horizontal module seams
  ctx.strokeStyle = '#14181d';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 504);
  for (const sy of [130, 260, 390]) {
    ctx.fillStyle = '#15191e';
    ctx.fillRect(8, sy, 240, 4);
  }

  // Top two illuminated VU / pressure dials
  for (let i = 0; i < 2; i++) {
    const cx = i === 0 ? 74 : 182;
    const cy = 68;
    ctx.fillStyle = '#111418';
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accentHex;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Dial needle
    ctx.strokeStyle = '#181410';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 8);
    ctx.lineTo(cx + (i === 0 ? 18 : -14), cy - 22);
    ctx.stroke();
    ctx.strokeStyle = '#4c5560';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Middle indicator lamp matrix (amber/green retro mainframe glow)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const lx = 34 + col * 37;
      const ly = 156 + row * 24;
      const lit = (row * 5 + col * 3) % 4 !== 0;
      ctx.fillStyle = lit ? accentHex : '#2a221c';
      ctx.beginPath();
      ctx.arc(lx, ly, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Lower industrial breaker / toggle switch rows
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const bx = 28 + col * 52;
      const by = 282 + row * 34;
      ctx.fillStyle = '#161a1f';
      ctx.fillRect(bx, by, 38, 22);
      ctx.fillStyle = (row + col) % 2 === 0 ? '#7a3328' : '#4a5460';
      ctx.fillRect(bx + 6, by + 4, 14, 14);
    }
  }

  // Bottom ventilation louver slats
  ctx.fillStyle = '#121519';
  for (let vy = 410; vy < 490; vy += 12) {
    ctx.fillRect(24, vy, 208, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawEchoTerminalScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: 'corrupted' | 'active' | 'complete',
  cluesFound: number
): void {
  ctx.fillStyle = mode === 'complete' ? '#071b18' : '#081710';
  ctx.fillRect(0, 0, w, h);

  const accent = mode === 'complete' ? '#4ef2c8' : '#42e880';
  const dimAccent = mode === 'complete' ? 'rgba(78,242,200,0.22)' : 'rgba(66,232,128,0.20)';

  // Static interference lines when corrupted or incomplete
  if (mode !== 'complete') {
    for (let y = 12; y < h - 12; y += 5) {
      ctx.fillStyle = dimAccent;
      const barW = ((y * 41) % 140) + 60;
      const barX = (y * 23) % (w - barW);
      ctx.fillRect(barX, y, barW, 2);
    }
  }

  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = accent;
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  if (mode === 'corrupted') {
    ctx.fillText('SIGNAL // ECHO-09', 18, 18);
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#9cf5bc';
    ctx.fillText('STATUS: CORRUPTED LOG', 18, 46);
    ctx.fillText('CARRIER: ACTIVE (WEAK)', 18, 68);
    ctx.fillText('DATA BLOCKS: [ERR] [ERR]', 18, 90);
    ctx.fillStyle = '#f2c14e';
    ctx.fillText('> PRESS USE TO INSPECT', 18, 122);
  } else if (mode === 'active') {
    ctx.fillText('PROJECT ECHO // RECOVERY', 18, 18);
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#9cf5bc';
    ctx.fillText(`CLUES VERIFIED: ${cluesFound} / 3`, 18, 48);
    ctx.fillStyle = cluesFound >= 3 ? '#4ef2c8' : '#f2c14e';
    ctx.fillText(
      cluesFound >= 3 ? '> READY TO RESTORE ARCHIVE' : '> LOCATE MISSING RECORDS',
      18,
      78
    );
    ctx.fillStyle = '#7cdba0';
    ctx.font = '12px monospace';
    ctx.fillText('SECTORS: RESEARCH / BARRACKS / POWER', 18, 114);
  } else {
    ctx.fillText('PROJECT ECHO // RESTORED', 18, 18);
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#b4fff0';
    ctx.fillText('ARCHIVE INTEGRITY: 100%', 18, 48);
    ctx.fillText('03:17 GRID SHUTDOWN LOGGED', 18, 72);
    ctx.fillText('ANOMALY SEALED — SIGNAL CLOSED', 18, 96);
    ctx.fillStyle = '#4ef2c8';
    ctx.fillText('STATUS: COMPLETE', 18, 124);
  }

  // CRT scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  for (let sy = 0; sy < h; sy += 3) {
    ctx.fillRect(0, sy, w, 1);
  }
}

function loadTileTexture(
  loader: THREE.TextureLoader,
  url: string,
  repX: number,
  repY: number,
  isColor: boolean
): THREE.Texture {
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

export async function buildFacilityMap(scene: THREE.Scene): Promise<FacilityMap> {
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();

  const loadGlb = async (url: string): Promise<THREE.Group | null> => {
    try {
      const gltf = await gltfLoader.loadAsync(url);
      gltf.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      return gltf.scene;
    } catch {
      return null;
    }
  };

  // Load all GLB hero models in parallel (including Vance Subject 04 & Julian Subject 07 LODs at subterranean Y = -8.0m)
  const vanceController = new VanceCharacterController(new THREE.Vector3(29.1, -8.0, -70.6), Math.PI);
  const julianController = new JulianCharacterController(new THREE.Vector3(13.5, -8.0, -70.6), Math.PI);
  const [
    zombieGlb,
    houndGlb,
    agileGlb,
    armoredGlb,
    lockerGlb,
    overclockGlb,
    stimGlb,
    genGlb,
    stimVitalityGlb,
    stimReloadGlb,
    stimRapidFireGlb,
    stimDefibGlb,
    stimAdrenalineGlb,
    stimHolsterGlb,
    stimOpticsGlb,
    stimBlastGlb,
  ] = await Promise.all([
    loadGlb('assets/models/zombie.glb'),
    loadGlb('assets/models/ember_hound.glb'),
    loadGlb('assets/models/agile_subject.glb'),
    loadGlb('assets/models/armored_unit.glb'),
    loadGlb('assets/models/ordnance_locker.glb'),
    loadGlb('assets/models/overclock_station.glb'),
    loadGlb('assets/models/biostim_machine.glb'),
    loadGlb('assets/models/generator.glb'),
    loadGlb('assets/models/biostim_vitality.glb'),
    loadGlb('assets/models/biostim_reload_stim.glb'),
    loadGlb('assets/models/biostim_rapid_fire.glb'),
    loadGlb('assets/models/biostim_emergency_defib.glb'),
    loadGlb('assets/models/biostim_adrenaline_surge.glb'),
    loadGlb('assets/models/biostim_tactical_holster.glb'),
    loadGlb('assets/models/biostim_precision_optics.glb'),
    loadGlb('assets/models/biostim_blast_shield.glb'),
    vanceController.loadModels(gltfLoader),
    julianController.loadModels(gltfLoader),
  ]);
  const bioStimGlbById: Record<string, THREE.Object3D | null> = {
    vitality: stimVitalityGlb,
    reload_stim: stimReloadGlb,
    rapid_fire: stimRapidFireGlb,
    emergency_defib: stimDefibGlb,
    adrenaline_surge: stimAdrenalineGlb,
    tactical_holster: stimHolsterGlb,
    precision_optics: stimOpticsGlb,
    blast_shield: stimBlastGlb,
  };

  // Shared PBR Materials
  const wallColor = loadTileTexture(texLoader, 'assets/textures/concrete_wall.png', 1, 1, true);
  const wallNormal = loadTileTexture(texLoader, 'assets/textures/concrete_wall_normal.png', 1, 1, false);
  const wallRough = loadTileTexture(texLoader, 'assets/textures/concrete_wall_roughness.png', 1, 1, false);

  const floorColor = loadTileTexture(texLoader, 'assets/textures/metal_floor.png', 22, 18, true);
  const floorNormal = loadTileTexture(texLoader, 'assets/textures/metal_floor_normal.png', 22, 18, false);
  const floorRough = loadTileTexture(texLoader, 'assets/textures/metal_floor_roughness.png', 22, 18, false);

  const ceilColor = loadTileTexture(texLoader, 'assets/textures/ceiling_panels.png', 20, 16, true);
  const doorColor = loadTileTexture(texLoader, 'assets/textures/hazard_metal.png', 1, 1, true);

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorColor,
    normalMap: floorNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: floorRough,
    roughness: 0.85,
    metalness: 0.25,
  });

  const ceilMat = new THREE.MeshStandardMaterial({
    map: ceilColor,
    roughness: 0.85,
    metalness: 0.35,
  });

  const doorMat = new THREE.MeshStandardMaterial({
    map: doorColor,
    roughness: 0.55,
    metalness: 0.65,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x262b30,
    roughness: 0.6,
    metalness: 0.7,
  });

  const propSteelMat = new THREE.MeshStandardMaterial({
    color: 0x353b42,
    roughness: 0.55,
    metalness: 0.65,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x6b4b2f,
    roughness: 0.9,
    metalness: 0.05,
  });

  const shaftOuterMat = new THREE.MeshStandardMaterial({
    map: wallColor.clone(),
    normalMap: wallNormal.clone(),
    roughnessMap: wallRough.clone(),
    color: 0x6e7680,
    roughness: 0.82,
    metalness: 0.22,
  });
  if (shaftOuterMat.map) { shaftOuterMat.map.needsUpdate = true; shaftOuterMat.map.repeat.set(1, 1); }
  if (shaftOuterMat.normalMap) { shaftOuterMat.normalMap.needsUpdate = true; shaftOuterMat.normalMap.repeat.set(1, 1); }
  if (shaftOuterMat.roughnessMap) { shaftOuterMat.roughnessMap.needsUpdate = true; shaftOuterMat.roughnessMap.repeat.set(1, 1); }

  const redAccentMat = new THREE.MeshStandardMaterial({
    color: 0x8c241b,
    emissive: 0x3a0c08,
    emissiveIntensity: 0.6,
    roughness: 0.5,
    metalness: 0.4,
  });

  const WALL_H = 4.2;
  const WALL_T = 0.5;

  const colliders: AABB[] = [];
  const supportSurfaces: SupportSurface[] = [];
  const staticSolidMeshes: THREE.Object3D[] = [];
  const doors: DoorDef[] = [];
  const windows: WindowBarricade[] = [];
  const wallBuys: WallBuyDef[] = [];
  const bioStims: BioStimDef[] = [];
  const dataCores: DataCoreDef[] = [];
  const questTerminals: QuestTerminalDef[] = [];
  const questCollectibles: QuestCollectibleDef[] = [];
  const questValves: QuestValveDef[] = [];
  const questDossiers: QuestDossierDef[] = [];
  const questSwitches: QuestSwitchDef[] = [];
  const prototypePedestals: PrototypePedestalState[] = [];
  const walkableSurfaces: WalkableSurface[] = [];
  const traps: TrapDef[] = [];
  const buildableParts: BuildablePartDef[] = [];
  const workbenches: BuildableWorkbenchDef[] = [];
  const lights: FacilityLight[] = [];

  // Interior windows whose rear spawn shafts sit inside an adjacent expansion room or exterior yard
  const INTERIOR_WINDOW_IDS = new Set<string>([
    'win_lab_west',
    'win_lab_east',
    'win_lab_south',
    'win_barracks_west',
    'win_barracks_east',
    'win_power_north',
    'win_power_west',
    'win_research_east',
    'win_research_north',
    'win_testing_north',
    'win_loading_south',
    'win_loading_west',
    'win_ops_south',
    'win_ops_east',
  ]);

  // Department-specific PBR material library (Military, Research, Industrial)
  const deptMats = createDepartmentMaterials(texLoader, loadTileTexture);

  const getZoneAtCoord = (x: number, z: number): ZoneId => {
    if (z < -53.2 || (z < -47.0 && x >= 15.6 && x <= 20.6)) {
      return 'sublevel_zero';
    }
    if (z >= 45) return 'aux_research';
    if (z >= 7) {
      if (x < -24) return 'security_annex';
      if (x > 24) return 'warehouse';
      return 'exterior';
    }
    if (z < -37) {
      if (x < -10) return 'tunnels';
      if (x > 10) return 'containment';
      return 'reactor';
    }
    if (z < -31) {
      if (x < -10) return 'tunnels';
      if (x > 10) return 'containment';
      return 'testing';
    }
    if (x < -24) return 'service_tunnel';
    if (x > 24 && z > -13) return 'warehouse';
    if (z > -7) {
      if (x < -7) return 'loading';
      if (x > 7) return 'ops';
      return 'lab';
    }
    if (z > -13) {
      if (x < -10) return 'loading';
      if (x > 10) return 'ops';
      return 'barracks';
    }
    if (x < -10) return 'power';
    if (x > 24) return 'archives';
    if (x > 10) return 'research';
    if (z < -21) return 'testing';
    return 'barracks';
  };

  const isInsideExteriorYard = (x: number, z: number): boolean =>
    z > 7.2 && z < 44.8 && x > -23.8 && x < 23.8;

  const isInsideAnyInteriorRoom = (x: number, z: number): boolean => {
    if (isInsideExteriorYard(x, z)) return false;
    if (z >= 45 && z <= 61 && x >= -18 && x <= 18) return true; // aux_research
    if (z >= 7 && z <= 31 && x >= -42 && x <= -24) return true; // security_annex
    if (z >= -13 && z <= 35 && x >= 24 && x <= 44) return true; // warehouse
    if (z >= -31 && z <= 7 && x >= -36 && x <= -24) return true; // service_tunnel
    if (z >= -7 && z <= 7 && x >= -24 && x <= 24) return true; // loading, lab, ops
    if (z >= -13 && z <= -7 && x >= -24 && x <= 24) return true; // loading, barracks, ops
    if (z >= -21 && z <= -13 && x >= -24 && x <= 40) return true; // power, barracks, research, archives
    if (z >= -31 && z <= -21 && x >= -24 && x <= 40) return true; // power, testing, research, archives
    if (z >= -37 && z <= -31 && x >= -36 && x <= 34) return true; // tunnels, testing, containment
    if (z >= -47 && z <= -37 && x >= -36 && x <= 34) return true; // tunnels, reactor, containment
    if (z >= -53 && z <= -47 && x >= -10 && x <= 10) return true; // reactor north bay
    if (z >= -68.0 && z <= -47.0 && x >= 15.8 && x <= 20.4) return true; // Sub-Level Zero Descent Shaft
    if (z >= -72.4 && z <= -68.0 && x >= 11.2 && x <= 20.4) return true; // Subterranean Cell B & Entrance Vestibule
    if (z >= -72.4 && z <= -68.0 && x >= 26.8 && x <= 31.4) return true; // Subterranean Cell A
    if (z >= -79.0 && z <= -72.4 && x >= 10.6 && x <= 33.4) return true; // Sub-Level Zero Observation Corridor
    if (z >= -93.0 && z <= -79.0 && x >= 24.0 && x <= 42.0) return true; // Sub-Level Zero Research Operations Room
    if (z >= -103.0 && z <= -79.0 && x >= -6.0 && x <= 24.0) return true; // Sub-Level Zero Central Testing Chamber
    if (z >= -103.0 && z <= -93.0 && x >= 24.0 && x <= 38.0) return true; // Sub-Level Zero Observation Sanctum
    return false;
  };

  const makeFallbackConcreteMat = (len: number, h: number): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({
      map: wallColor.clone(),
      normalMap: wallNormal.clone(),
      roughnessMap: wallRough.clone(),
      roughness: 0.88,
      metalness: 0.12,
    });
    const repU = Math.max(1, Math.round(len / 3.5));
    const repV = Math.max(1, Math.round(h / 3.5));
    if (mat.map) { mat.map.needsUpdate = true; mat.map.repeat.set(repU, repV); }
    if (mat.normalMap) { mat.normalMap.needsUpdate = true; mat.normalMap.repeat.set(repU, repV); }
    if (mat.roughnessMap) { mat.roughnessMap.needsUpdate = true; mat.roughnessMap.repeat.set(repU, repV); }
    return mat;
  };

  // Helper to create a department-differentiated wall with per-side PBR material & AABB collider
  const addWall = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    yMin = 0,
    yMax = WALL_H,
    addCollider = true,
    floorBaseY = 0
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const h = yMax - yMin;
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const isHorizontal = Math.abs(dx) >= Math.abs(dz);
    const sx = isHorizontal ? len : WALL_T;
    const sz = isHorizontal ? WALL_T : len;

    // Sample both sides of the wall to assign each face its room's department material
    const probe = 1.05;
    const posX = isHorizontal ? cx : cx + probe;
    const posZ = isHorizontal ? cz + probe : cz;
    const negX = isHorizontal ? cx : cx - probe;
    const negZ = isHorizontal ? cz - probe : cz;

    const posInRoom = isInsideAnyInteriorRoom(posX, posZ);
    const negInRoom = isInsideAnyInteriorRoom(negX, negZ);
    const posDept: DepartmentId | null = posInRoom ? getDepartmentForZone(getZoneAtCoord(posX, posZ)) : null;
    const negDept: DepartmentId | null = negInRoom ? getDepartmentForZone(getZoneAtCoord(negX, negZ)) : null;

    let wallMaterial: THREE.Material | THREE.Material[];
    if (posDept && negDept && posDept === negDept) {
      wallMaterial = deptMats.getWallMaterial(posDept, len, yMin, yMax, WALL_H, floorBaseY);
    } else if (posDept || negDept) {
      // Shared wall between two different departments, or interior/exterior perimeter wall
      const posMat = posDept
        ? deptMats.getWallMaterial(posDept, len, yMin, yMax, WALL_H, floorBaseY)
        : makeFallbackConcreteMat(len, h);
      const negMat = negDept
        ? deptMats.getWallMaterial(negDept, len, yMin, yMax, WALL_H, floorBaseY)
        : makeFallbackConcreteMat(len, h);
      const edgeMat = posDept
        ? deptMats.getWallMaterial(posDept, len, yMin, yMax, WALL_H, floorBaseY)
        : negMat;
      if (isHorizontal) {
        // BoxGeometry face order: [+X, -X, +Y, -Y, +Z, -Z]
        wallMaterial = [edgeMat, edgeMat, edgeMat, edgeMat, posMat, negMat];
      } else {
        wallMaterial = [posMat, negMat, edgeMat, edgeMat, edgeMat, edgeMat];
      }
    } else {
      // Exterior perimeter fence wall (preserves Phase 1 concrete barrier look)
      wallMaterial = makeFallbackConcreteMat(len, h);
    }

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), wallMaterial);
    mesh.position.set(cx, yMin + h * 0.5, cz);
    mesh.userData.clearanceRole = 'structural_wall';
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
    staticSolidMeshes.push(mesh);

    if (addCollider) {
      colliders.push({
        minX: cx - sx * 0.5,
        maxX: cx + sx * 0.5,
        minZ: cz - sz * 0.5,
        maxZ: cz + sz * 0.5,
        kind: 'wall',
        tag: `wall_${cx.toFixed(1)}_${cz.toFixed(1)}`,
      });
    }
  };

  // Floor & Ceiling across main above-ground facility (stops cleanly at z = -47, plus Reactor North Bay z = -53..-47)
  // Keeping z < -47 open for x > 10 ensures zero floor-lid clipping or ceiling z-fighting with Sub-Level Zero's descent shaft!
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(86, 54), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(2, 0, -20.0); // x: -41..45, z: -47..7
  floorMesh.userData.clearanceRole = 'structural_floor';
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);
  staticSolidMeshes.push(floorMesh);

  const floorMeshReactorNorth = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), floorMat);
  floorMeshReactorNorth.rotation.x = -Math.PI / 2;
  floorMeshReactorNorth.position.set(0, 0, -50.0); // x: -10..10, z: -53..-47
  floorMeshReactorNorth.userData.clearanceRole = 'structural_floor';
  floorMeshReactorNorth.receiveShadow = true;
  scene.add(floorMeshReactorNorth);
  staticSolidMeshes.push(floorMeshReactorNorth);

  const ceilMeshNorth = new THREE.Mesh(new THREE.PlaneGeometry(80, 34), ceilMat);
  ceilMeshNorth.rotation.x = Math.PI / 2;
  ceilMeshNorth.position.set(2, WALL_H, -30.0); // x: -38..42, z: -47..-13
  ceilMeshNorth.userData.clearanceRole = 'structural_ceiling';
  scene.add(ceilMeshNorth);
  staticSolidMeshes.push(ceilMeshNorth);

  const ceilMeshReactorNorth = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), ceilMat);
  ceilMeshReactorNorth.rotation.x = Math.PI / 2;
  ceilMeshReactorNorth.position.set(0, WALL_H, -50.0); // x: -10..10, z: -53..-47
  ceilMeshReactorNorth.userData.clearanceRole = 'structural_ceiling';
  scene.add(ceilMeshReactorNorth);
  staticSolidMeshes.push(ceilMeshReactorNorth);

  const ceilMeshSouth = new THREE.Mesh(new THREE.PlaneGeometry(62, 20), ceilMat);
  ceilMeshSouth.rotation.x = Math.PI / 2;
  ceilMeshSouth.position.set(-7, WALL_H, -3.0); // x: -38..24, z: -13..7
  ceilMeshSouth.userData.clearanceRole = 'structural_ceiling';
  scene.add(ceilMeshSouth);
  staticSolidMeshes.push(ceilMeshSouth);

  // Helper to add a wall with a 3.2m doorway gap and animated blast door
  const addDoorWall = (
    id: string,
    label: string,
    cost: number,
    requiresPower: boolean,
    connects: [ZoneId, ZoneId],
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    doorPos: number, // coordinate along the wall axis
    exteriorLabel?: string
  ) => {
    const isEW = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
    const doorW = 3.2;
    const doorH = 3.15;

    if (isEW) {
      const z = z1;
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      addWall(minX, z, doorPos - doorW * 0.5, z);
      addWall(doorPos + doorW * 0.5, z, maxX, z);
      addWall(doorPos - doorW * 0.5, z, doorPos + doorW * 0.5, z, doorH, WALL_H, false);

      // Door frame + sliding slab
      const doorGroup = new THREE.Group();
      doorGroup.position.set(doorPos, 0, z);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.32), doorMat);
      slab.position.y = doorH * 0.5;
      slab.castShadow = true;
      slab.receiveShadow = true;
      doorGroup.add(slab);

      const statusMat = new THREE.MeshStandardMaterial({
        color: requiresPower ? 0xff3322 : 0xe6a832,
        emissive: requiresPower ? 0xff2211 : 0xe6a832,
        emissiveIntensity: 1.8,
      });
      const strip1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.36), statusMat);
      strip1.position.set(0, 2.25, 0);
      doorGroup.add(strip1);
      scene.add(doorGroup);

      // Frame posts
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.24, doorH, 0.62), trimMat);
      postL.position.set(doorPos - doorW * 0.5, doorH * 0.5, z);
      scene.add(postL);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.24, doorH, 0.62), trimMat);
      postR.position.set(doorPos + doorW * 0.5, doorH * 0.5, z);
      scene.add(postR);

      // Overhead sign on both sides (supports distinct exterior-facing label when provided)
      const subText = requiresPower ? `${cost} PTS • POWER REQ` : `${cost} PTS`;
      const accentColor = requiresPower ? '#ff5244' : '#e6a832';
      const signTex = makeSignTexture(label, subText, accentColor);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });
      const frontMat = exteriorLabel
        ? new THREE.MeshBasicMaterial({ map: makeSignTexture(exteriorLabel, subText, '#6cb8ff') })
        : signMat;
      const signF = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.85), frontMat);
      signF.position.set(doorPos, doorH + 0.5, z + 0.28);
      scene.add(signF);
      const signB = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.85), signMat);
      signB.position.set(doorPos, doorH + 0.5, z - 0.28);
      signB.rotation.y = Math.PI;
      scene.add(signB);

      const collider: AABB = {
        minX: doorPos - doorW * 0.5,
        maxX: doorPos + doorW * 0.5,
        minZ: z - 0.3,
        maxZ: z + 0.3,
        doorId: id,
        kind: 'door',
        tag: id,
      };
      colliders.push(collider);
      doors.push({
        id, label, cost, requiresPower, connects,
        x: doorPos, z, width: doorW, orientation: 'EW',
        open: false, openProgress: 0, mesh: doorGroup, collider, statusLight: statusMat,
      });
    } else {
      const x = x1;
      const minZ = Math.min(z1, z2);
      const maxZ = Math.max(z1, z2);
      addWall(x, minZ, x, doorPos - doorW * 0.5);
      addWall(x, doorPos + doorW * 0.5, x, maxZ);
      addWall(x, doorPos - doorW * 0.5, x, doorPos + doorW * 0.5, doorH, WALL_H, false);

      const doorGroup = new THREE.Group();
      doorGroup.position.set(x, 0, doorPos);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.32, doorH, doorW), doorMat);
      slab.position.y = doorH * 0.5;
      slab.castShadow = true;
      slab.receiveShadow = true;
      doorGroup.add(slab);

      const statusMat = new THREE.MeshStandardMaterial({
        color: requiresPower ? 0xff3322 : 0xe6a832,
        emissive: requiresPower ? 0xff2211 : 0xe6a832,
        emissiveIntensity: 1.8,
      });
      const strip1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 1.4), statusMat);
      strip1.position.set(0, 2.25, 0);
      doorGroup.add(strip1);
      scene.add(doorGroup);

      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.62, doorH, 0.24), trimMat);
      postL.position.set(x, doorH * 0.5, doorPos - doorW * 0.5);
      scene.add(postL);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.62, doorH, 0.24), trimMat);
      postR.position.set(x, doorH * 0.5, doorPos + doorW * 0.5);
      scene.add(postR);

      const signTex = makeSignTexture(label, requiresPower ? `${cost} PTS • POWER REQ` : `${cost} PTS`, requiresPower ? '#ff5244' : '#e6a832');
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });
      const signE = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.85), signMat);
      signE.position.set(x + 0.28, doorH + 0.5, doorPos);
      signE.rotation.y = Math.PI / 2;
      scene.add(signE);
      const signW = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.85), signMat);
      signW.position.set(x - 0.28, doorH + 0.5, doorPos);
      signW.rotation.y = -Math.PI / 2;
      scene.add(signW);

      const collider: AABB = {
        minX: x - 0.3,
        maxX: x + 0.3,
        minZ: doorPos - doorW * 0.5,
        maxZ: doorPos + doorW * 0.5,
        doorId: id,
        kind: 'door',
        tag: id,
      };
      colliders.push(collider);
      doors.push({
        id, label, cost, requiresPower, connects,
        x, z: doorPos, width: doorW, orientation: 'NS',
        open: false, openProgress: 0, mesh: doorGroup, collider, statusLight: statusMat,
      });
    }
  };

  // Shared materials for Phase 6.2 believable recessed window environments (zero dynamic PointLight cost;
  // subtle emissive bounce simulates practical room illumination inside the adjacent space)
  const winAlcoveFloorResearch = new THREE.MeshStandardMaterial({ color: 0x4b585e, emissive: 0x101d22, emissiveIntensity: 0.45, roughness: 0.78, metalness: 0.08 });
  const winAlcoveFloorMilitary = new THREE.MeshStandardMaterial({ color: 0x3b423c, emissive: 0x16140e, emissiveIntensity: 0.42, roughness: 0.88, metalness: 0.06 });
  const winAlcoveFloorIndustrial = new THREE.MeshStandardMaterial({ color: 0x363a3e, emissive: 0x18130e, emissiveIntensity: 0.42, roughness: 0.90, metalness: 0.14 });
  const winAlcoveFloorExterior = new THREE.MeshStandardMaterial({ color: 0x2f343a, emissive: 0x0e141c, emissiveIntensity: 0.40, roughness: 0.94, metalness: 0.04 });
  const winAlcoveCeilingMat = new THREE.MeshStandardMaterial({ color: 0x252a30, emissive: 0x0c1014, emissiveIntensity: 0.35, roughness: 0.92, metalness: 0.08 });
  const winAlcoveWallResearch = new THREE.MeshStandardMaterial({ color: 0x6c7c84, emissive: 0x1a2e36, emissiveIntensity: 0.55, roughness: 0.78, metalness: 0.08 });
  const winAlcoveWallMilitary = new THREE.MeshStandardMaterial({ color: 0x525c4d, emissive: 0x221e14, emissiveIntensity: 0.50, roughness: 0.88, metalness: 0.08 });
  const winAlcoveWallIndustrial = new THREE.MeshStandardMaterial({ color: 0x4d5258, emissive: 0x241a12, emissiveIntensity: 0.50, roughness: 0.88, metalness: 0.18 });
  const winAlcoveWallExterior = new THREE.MeshStandardMaterial({ color: 0x3c424a, emissive: 0x141d28, emissiveIntensity: 0.48, roughness: 0.92, metalness: 0.08 });
  const winDoorPanelMat = new THREE.MeshStandardMaterial({ color: 0x2c333b, emissive: 0x0e141a, emissiveIntensity: 0.40, roughness: 0.72, metalness: 0.35 });
  const winGlassDarkMat = new THREE.MeshStandardMaterial({ color: 0x24424e, roughness: 0.25, metalness: 0.45, emissive: 0x1a3e4c, emissiveIntensity: 0.85 });
  const winLampResearchMat = new THREE.MeshStandardMaterial({ color: 0xc2f0fa, emissive: 0x7cd6e8, emissiveIntensity: 1.15, roughness: 0.3 });
  const winLampMilitaryMat = new THREE.MeshStandardMaterial({ color: 0xf5d498, emissive: 0xe0a244, emissiveIntensity: 1.05, roughness: 0.35 });
  const winLampIndustrialMat = new THREE.MeshStandardMaterial({ color: 0xf5b274, emissive: 0xe08232, emissiveIntensity: 1.05, roughness: 0.35 });
  const winLampExteriorMat = new THREE.MeshStandardMaterial({ color: 0xc4daf0, emissive: 0x7ca2c8, emissiveIntensity: 0.95, roughness: 0.4 });
  const winPitCoamingMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, emissive: 0x3a2406, emissiveIntensity: 0.35, roughness: 0.58, metalness: 0.32 });

  // Phase 6.2 Addendum (Part 12): Layout-appropriate zombie window entrance configurations.
  // Selected per window based on surrounding architecture & perimeter clearance (never random).
  const WINDOW_ENTRANCE_CONFIG: Record<string, { type: 'around_corner' | 'ground_emerge'; turnSign?: 1 | -1 }> = {
    // Around-the-corner L-shaped side corridor approaches (11 perimeter windows with open exterior space)
    win_archives_east: { type: 'around_corner', turnSign: 1 },
    win_containment_east: { type: 'around_corner', turnSign: -1 },
    win_containment_north: { type: 'around_corner', turnSign: 1 },
    win_tunnels_north: { type: 'around_corner', turnSign: -1 },
    win_annex_west: { type: 'around_corner', turnSign: 1 },
    win_annex_south: { type: 'around_corner', turnSign: -1 },
    win_warehouse_east_n: { type: 'around_corner', turnSign: 1 },
    win_warehouse_south: { type: 'around_corner', turnSign: -1 },
    win_aux_west: { type: 'around_corner', turnSign: 1 },
    win_aux_east: { type: 'around_corner', turnSign: -1 },
    win_aux_south: { type: 'around_corner', turnSign: 1 },
    // Ground-level emergence from sunken drainage trenches & sub-floor maintenance riser pits (9 windows)
    win_ext_west: { type: 'ground_emerge' },
    win_ext_east: { type: 'ground_emerge' },
    win_tunnels_west: { type: 'ground_emerge' },
    win_service_west: { type: 'ground_emerge' },
    win_reactor_north: { type: 'ground_emerge' },
    win_warehouse_east_s: { type: 'ground_emerge' },
    win_power_west: { type: 'ground_emerge' },
    win_loading_west: { type: 'ground_emerge' },
    win_testing_north: { type: 'ground_emerge' },
  };

  // Helper to add a barricaded zombie spawn window along a perimeter or bulkhead wall
  const addWindowBarricade = (
    id: string,
    zone: ZoneId,
    x: number,
    z: number,
    inwardX: number,
    inwardZ: number
  ) => {
    const isEW = Math.abs(inwardZ) > 0.5;
    const winW = 2.0;
    const winH = 2.15;
    const isInteriorShaft = INTERIOR_WINDOW_IDS.has(id);
    const isExteriorWin = zone === 'exterior';
    const winDept: DepartmentId = getDepartmentForZone(zone);
    const entCfg = WINDOW_ENTRANCE_CONFIG[id];
    const entranceType: 'direct' | 'around_corner' | 'ground_emerge' =
      entCfg && !(entCfg.type === 'around_corner' && isInteriorShaft) ? entCfg.type : 'direct';
    const turnSign: 1 | -1 = entCfg?.turnSign ?? 1;

    // Outward vector pointing from the window into the space beyond, plus tangent vector along the wall
    const outX = -inwardX;
    const outZ = -inwardZ;
    const sideX = isEW ? 1 : 0;
    const sideZ = isEW ? 0 : 1;

    const wallThick = 0.16;
    const alcoveStart = 0.25;
    const alcoveDepth = isInteriorShaft ? 2.2 : 3.2;
    const alcoveWidth = isInteriorShaft ? winW + 0.5 : winW + 0.8;
    const alcoveH = isInteriorShaft ? WALL_H : 3.05;
    const halfW = alcoveWidth * 0.5;
    const midDepth = alcoveStart + alcoveDepth * 0.5;

    const alcoveFloorMat = isExteriorWin
      ? winAlcoveFloorExterior
      : winDept === 'research'
        ? winAlcoveFloorResearch
        : winDept === 'military'
          ? winAlcoveFloorMilitary
          : winAlcoveFloorIndustrial;
    const alcoveWallMat = isExteriorWin
      ? winAlcoveWallExterior
      : winDept === 'research'
        ? winAlcoveWallResearch
        : winDept === 'military'
          ? winAlcoveWallMilitary
          : winAlcoveWallIndustrial;
    const alcoveLampMat = isExteriorWin
      ? winLampExteriorMat
      : winDept === 'research'
        ? winLampResearchMat
        : winDept === 'military'
          ? winLampMilitaryMat
          : winLampIndustrialMat;

    // Helper to convert alcove-local (along, lat) to world (wx, wz)
    const alcoveWorld = (along: number, lat: number): { x: number; z: number } => ({
      x: x + outX * along + sideX * lat,
      z: z + outZ * along + sideZ * lat,
    });

    // Helper to place a box in alcove-local coordinates (along = distance outward from window, lat = sideways along wall)
    const addAlcovePart = (
      along: number,
      yCenter: number,
      lat: number,
      sizeAlong: number,
      sizeY: number,
      sizeLat: number,
      mat: THREE.Material,
      pushSolid = false
    ) => {
      const sx = isEW ? sizeLat : sizeAlong;
      const sz = isEW ? sizeAlong : sizeLat;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sizeY, sz), mat);
      mesh.position.set(x + outX * along + sideX * lat, yCenter, z + outZ * along + sideZ * lat);
      mesh.receiveShadow = true;
      if (pushSolid) {
        mesh.castShadow = true;
        staticSolidMeshes.push(mesh);
      }
      scene.add(mesh);
      return mesh;
    };

    // 1. Hollow architectural recess (open on the window-facing side so players see real depth!)
    const outerSideMat = isInteriorShaft
      ? (() => {
          const cx = x + outX * midDepth;
          const cz = z + outZ * midDepth;
          const shaftDept: DepartmentId = isInsideAnyInteriorRoom(cx, cz)
            ? getDepartmentForZone(getZoneAtCoord(cx, cz))
            : 'industrial';
          return isInsideAnyInteriorRoom(cx, cz) ? deptMats.getShaftMaterial(shaftDept) : shaftOuterMat;
        })()
      : alcoveWallMat;

    // Back wall of alcove (solid from adjacent room if interior shaft)
    addAlcovePart(alcoveStart + alcoveDepth - wallThick * 0.5, alcoveH * 0.5, 0, wallThick, alcoveH, alcoveWidth, isInteriorShaft ? outerSideMat : alcoveWallMat, isInteriorShaft);
    if (isInteriorShaft) {
      addAlcovePart(alcoveStart + alcoveDepth - wallThick - 0.03, 1.48, 0, 0.05, 2.92, alcoveWidth - wallThick * 2 - 0.04, alcoveWallMat, false);
    }

    // Left & Right enclosing walls (for around_corner, open the rear portion of the turning side wall into an L-corridor)
    if (entranceType === 'around_corner') {
      const corridorStart = 1.65;
      const frontPierLen = corridorStart - alcoveStart;
      const frontPierMid = alcoveStart + frontPierLen * 0.5;
      // Solid non-turning side wall
      addAlcovePart(midDepth, alcoveH * 0.5, -turnSign * (halfW - wallThick * 0.5), alcoveDepth, alcoveH, wallThick, alcoveWallMat, false);
      // Front corner pier on the turning side (hides the L-corridor spawn point from direct player sightline)
      addAlcovePart(frontPierMid, alcoveH * 0.5, turnSign * (halfW - wallThick * 0.5), frontPierLen, alcoveH, wallThick, alcoveWallMat, false);
      // Corner pilaster trim framing the turn
      addAlcovePart(corridorStart - 0.06, alcoveH * 0.5, turnSign * (halfW - 0.08), 0.14, alcoveH, 0.14, trimMat, false);

      // Enclosed L-shaped side wing extending sideways beyond the corner
      const wingLen = 2.55;
      const wingDepth = alcoveStart + alcoveDepth - corridorStart;
      const wingMidAlong = corridorStart + wingDepth * 0.5;
      const wingMidLat = turnSign * (halfW + wingLen * 0.5);
      // Wing back wall
      addAlcovePart(alcoveStart + alcoveDepth - wallThick * 0.5, alcoveH * 0.5, wingMidLat, wallThick, alcoveH, wingLen, alcoveWallMat, false);
      // Wing front wall (blocks sightline from window into hidden spawn wing)
      addAlcovePart(corridorStart + wallThick * 0.5, alcoveH * 0.5, wingMidLat, wallThick, alcoveH, wingLen, alcoveWallMat, false);
      // Wing far end wall
      addAlcovePart(wingMidAlong, alcoveH * 0.5, turnSign * (halfW + wingLen - wallThick * 0.5), wingDepth, alcoveH, wallThick, alcoveWallMat, false);
      // Wing floor & ceiling slabs
      addAlcovePart(wingMidAlong, 0.015, wingMidLat, wingDepth - wallThick, 0.03, wingLen, alcoveFloorMat, false);
      if (!isExteriorWin) {
        addAlcovePart(wingMidAlong, alcoveH - 0.08, wingMidLat, wingDepth, 0.16, wingLen, winAlcoveCeilingMat, false);
      }
      // Subtle distant corridor lamp strip inside the hidden wing so light spills naturally around the corner
      addAlcovePart(wingMidAlong, 2.68, turnSign * (halfW + 0.85), 0.24, 0.05, 0.95, alcoveLampMat, false);
    } else {
      addAlcovePart(midDepth, alcoveH * 0.5, -(halfW - wallThick * 0.5), alcoveDepth, alcoveH, wallThick, isInteriorShaft ? outerSideMat : alcoveWallMat, isInteriorShaft);
      addAlcovePart(midDepth, alcoveH * 0.5, +(halfW - wallThick * 0.5), alcoveDepth, alcoveH, wallThick, isInteriorShaft ? outerSideMat : alcoveWallMat, isInteriorShaft);
      if (isInteriorShaft) {
        addAlcovePart(midDepth, 1.48, -(halfW - wallThick - 0.025), alcoveDepth - wallThick - 0.06, 2.92, 0.04, alcoveWallMat, false);
        addAlcovePart(midDepth, 1.48, +(halfW - wallThick - 0.025), alcoveDepth - wallThick - 0.06, 2.92, 0.04, alcoveWallMat, false);
      }
    }

    // Floor slab inside alcove (for ground_emerge, split floor to form a recessed maintenance pit / drainage trench!)
    const pitStart = isInteriorShaft ? 1.12 : 1.38;
    const pitEnd = alcoveStart + alcoveDepth - wallThick;
    const pitDepth = Math.max(0.75, pitEnd - pitStart);
    const pitMid = pitStart + pitDepth * 0.5;
    const pitDrop = 1.32;
    if (entranceType === 'ground_emerge') {
      const frontFloorLen = pitStart - alcoveStart;
      const frontFloorMid = alcoveStart + frontFloorLen * 0.5;
      const innerSpan = alcoveWidth - wallThick * 1.6;
      // Front ledge slab up to the pit edge
      addAlcovePart(frontFloorMid, 0.015, 0, frontFloorLen, 0.03, innerSpan, alcoveFloorMat, false);
      // Hazard-striped steel coaming lip along pit ledge
      addAlcovePart(pitStart - 0.05, 0.035, 0, 0.10, 0.05, innerSpan, winPitCoamingMat, false);
      // Recessed pit bottom & vertical shaft walls below floor level
      addAlcovePart(pitMid, -pitDrop, 0, pitDepth + 0.16, 0.08, innerSpan + 0.16, alcoveFloorMat, false);
      addAlcovePart(pitStart - 0.06, -pitDrop * 0.5, 0, 0.12, pitDrop, innerSpan, alcoveWallMat, false);
      addAlcovePart(pitEnd + 0.04, -pitDrop * 0.5, 0, 0.12, pitDrop, innerSpan, alcoveWallMat, false);
      addAlcovePart(pitMid, -pitDrop * 0.5, -(innerSpan * 0.5 + 0.04), pitDepth, pitDrop, 0.10, alcoveWallMat, false);
      addAlcovePart(pitMid, -pitDrop * 0.5, +(innerSpan * 0.5 + 0.04), pitDepth, pitDrop, 0.10, alcoveWallMat, false);
      // Industrial steel access ladder on the front pit wall (physically grounds ground-level emergence)
      for (const railLat of [-0.26, 0.26]) {
        addAlcovePart(pitStart + 0.05, -pitDrop * 0.5, railLat, 0.04, pitDrop - 0.06, 0.04, trimMat, false);
      }
      for (let r = 0; r < 5; r++) {
        const ry = -pitDrop + 0.20 + r * 0.24;
        addAlcovePart(pitStart + 0.06, ry, 0, 0.03, 0.03, 0.52, propSteelMat, false);
      }
    } else {
      addAlcovePart(midDepth, 0.015, 0, alcoveDepth, 0.03, alcoveWidth - wallThick * 1.6, alcoveFloorMat, false);
    }

    // Ceiling slab (skip solid cap on open-air exterior courtyard breach windows so night sky reads naturally)
    if (!isExteriorWin) {
      const ceilThick = isInteriorShaft ? Math.max(0.22, WALL_H - 2.88) : 0.16;
      addAlcovePart(midDepth, alcoveH - ceilThick * 0.5, 0, alcoveDepth, ceilThick, alcoveWidth, winAlcoveCeilingMat, isInteriorShaft);
    }

    // 2. Interior-shaft exterior trim & exact collision AABB (preserves adjacent-room clearance 100%)
    if (isInteriorShaft) {
      const cx = x + outX * midDepth;
      const cz = z + outZ * midDepth;
      const sx = isEW ? alcoveWidth : alcoveDepth;
      const sz = isEW ? alcoveDepth : alcoveWidth;
      const shaftDept: DepartmentId = isInsideAnyInteriorRoom(cx, cz)
        ? getDepartmentForZone(getZoneAtCoord(cx, cz))
        : 'industrial';
      const collarMat =
        shaftDept === 'research'
          ? deptMats.researchStainlessMat
          : shaftDept === 'military'
            ? deptMats.militarySteelMat
            : redAccentMat;
      const trimBand = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.06, 0.14, sz + 0.06), collarMat);
      trimBand.position.set(cx, 2.35, cz);
      scene.add(trimBand);
      const baseSkirt = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.08, 0.24, sz + 0.08), trimMat);
      baseSkirt.position.set(cx, 0.12, cz);
      scene.add(baseSkirt);

      // Solid collider blocking players & in_map zombies in the adjacent room from clipping through the shaft
      colliders.push({
        minX: cx - sx * 0.5,
        maxX: cx + sx * 0.5,
        minZ: cz - sz * 0.5,
        maxZ: cz + sz * 0.5,
        kind: 'shaft',
        tag: `shaft_${id}`,
      });
    }

    // 3. Department-specific interior depth architecture & restrained practical lighting inside the alcove
    const backWallInner = alcoveStart + alcoveDepth - wallThick - 0.06;
    const innerHalfW = halfW - wallThick - 0.08;
    const trimAccent =
      winDept === 'research'
        ? deptMats.researchStainlessMat
        : winDept === 'military'
          ? deptMats.militarySteelMat
          : deptMats.industrialBeamMat;
    // Keep side props off the open corner doorway when entranceType === 'around_corner'
    const safePropSide = entranceType === 'around_corner' ? -turnSign : 1;

    if (isExteriorWin) {
      // Exterior security breach: perimeter fence rail, concrete barrier & dim bollard light
      addAlcovePart(backWallInner - 0.10, 0.55, 0, 0.22, 1.10, innerHalfW * 1.9, trimMat, false);
      addAlcovePart(backWallInner - 0.10, 1.75, 0, 0.06, 0.08, innerHalfW * 1.9, deptMats.militarySteelMat, false);
      addAlcovePart(backWallInner - 0.10, 2.25, 0, 0.06, 0.08, innerHalfW * 1.9, deptMats.militarySteelMat, false);
      addAlcovePart(alcoveStart + 1.05, 0.95, -innerHalfW + 0.12, 0.16, 1.15, 0.16, trimMat, false);
      addAlcovePart(alcoveStart + 1.05, 1.56, -innerHalfW + 0.12, 0.12, 0.10, 0.12, alcoveLampMat, false);
    } else if (winDept === 'research') {
      // Research lab alcove: back bulkhead lab door + observation glass + side equipment bench + sterile overhead strip
      addAlcovePart(backWallInner - 0.04, 1.08, 0, 0.08, 2.12, 1.16, winDoorPanelMat, false);
      addAlcovePart(backWallInner - 0.06, 1.52, 0, 0.05, 0.52, 0.72, winGlassDarkMat, false);
      addAlcovePart(backWallInner - 0.04, 2.18, 0, 0.10, 0.10, 1.28, trimAccent, false);
      addAlcovePart(alcoveStart + alcoveDepth * 0.56, 0.44, safePropSide * (innerHalfW - 0.18), 1.15, 0.88, 0.30, trimAccent, false);
      addAlcovePart(alcoveStart + alcoveDepth * 0.50, 2.74, 0, 0.34, 0.06, 1.24, trimAccent, false);
      addAlcovePart(alcoveStart + alcoveDepth * 0.50, 2.70, 0, 0.22, 0.04, 1.12, alcoveLampMat, false);
    } else if (winDept === 'military') {
      // Military/security corridor alcove: reinforced steel door + side locker/crate + warm bulkhead sconce
      addAlcovePart(backWallInner - 0.04, 1.08, 0, 0.09, 2.12, 1.18, winDoorPanelMat, false);
      addAlcovePart(backWallInner - 0.05, 1.12, 0, 0.06, 0.14, 1.16, deptMats.militaryOliveMat, false);
      addAlcovePart(backWallInner - 0.04, 2.18, 0, 0.12, 0.12, 1.30, trimAccent, false);
      addAlcovePart(alcoveStart + alcoveDepth * 0.58, 0.96, -safePropSide * (innerHalfW - 0.18), 0.85, 1.92, 0.30, deptMats.militaryOliveMat, false);
      addAlcovePart(alcoveStart + alcoveDepth * 0.48, 2.72, 0, 0.30, 0.08, 0.95, trimAccent, false);
      addAlcovePart(alcoveStart + alcoveDepth * 0.48, 2.67, 0, 0.18, 0.05, 0.82, alcoveLampMat, false);
    } else {
      // Industrial / Containment / Reactor / Warehouse alcove: steel rib arch, side conduit pipes, back maintenance hatch
      addAlcovePart(backWallInner - 0.04, 1.05, 0, 0.10, 2.06, 1.20, winDoorPanelMat, false);
      addAlcovePart(backWallInner - 0.06, 1.05, 0, 0.06, 0.12, 1.14, redAccentMat, false);
      addAlcovePart(alcoveStart + alcoveDepth * 0.44, 1.38, -safePropSide * (innerHalfW - 0.10), 0.12, 2.70, 0.12, trimAccent, false);
      addAlcovePart(alcoveStart + alcoveDepth * 0.64, 1.38, -safePropSide * (innerHalfW - 0.10), 0.10, 2.70, 0.10, trimMat, false);
      if (entranceType !== 'around_corner') {
        addAlcovePart(alcoveStart + alcoveDepth * 0.54, 1.38, innerHalfW - 0.10, 0.12, 2.70, 0.12, trimAccent, false);
      }
      addAlcovePart(alcoveStart + alcoveDepth * 0.48, 2.72, 0, 0.32, 0.08, 1.05, trimAccent, false);
      addAlcovePart(alcoveStart + alcoveDepth * 0.48, 2.67, 0, 0.20, 0.05, 0.92, alcoveLampMat, false);
    }

    // Steel window frame
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(isEW ? winW + 0.2 : 0.65, 0.18, isEW ? 0.65 : winW + 0.2), trimMat);
    frameTop.position.set(x, winH, z);
    scene.add(frameTop);

    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(isEW ? winW + 0.2 : 0.65, 0.75, isEW ? 0.65 : winW + 0.2), trimMat);
    frameBot.position.set(x, 0.375, z);
    scene.add(frameBot);

    // 4 breakable/repairable wooden planks
    const plankMeshes: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const py = 0.92 + i * 0.30;
      const tilt = (i % 2 === 0 ? 1 : -1) * 0.04;
      const plank = new THREE.Mesh(
        new THREE.BoxGeometry(isEW ? winW + 0.1 : 0.12, 0.18, isEW ? 0.12 : winW + 0.1),
        woodMat
      );
      plank.position.set(x + inwardX * 0.12, py, z + inwardZ * 0.12);
      if (isEW) plank.rotation.z = tilt;
      else plank.rotation.x = tilt;
      plank.castShadow = true;
      scene.add(plank);
      plankMeshes.push(plank);
    }

    // Compute layout-matched spawn point & approach waypoints
    const sillPt = alcoveWorld(0.78, 0);
    let spawnPt = alcoveWorld(isInteriorShaft ? 1.72 : 2.55, 0);
    let spawnY = 0;
    const approachWaypoints: Array<{ x: number; y: number; z: number }> = [];

    if (entranceType === 'around_corner') {
      // Spawn completely out of sight inside the side corridor wing, then round the corner to the window
      spawnPt = alcoveWorld(2.55, turnSign * (halfW + 1.45));
      const cornerPivot = alcoveWorld(2.40, turnSign * 0.28);
      approachWaypoints.push(
        { x: cornerPivot.x, y: 0, z: cornerPivot.z },
        { x: sillPt.x, y: 0, z: sillPt.z }
      );
    } else if (entranceType === 'ground_emerge') {
      // Spawn down inside the recessed utility pit / drainage trench, climb up onto the ledge, then step to window
      spawnPt = alcoveWorld(isInteriorShaft ? 1.56 : 2.08, 0);
      spawnY = -1.22;
      const ledgePt = alcoveWorld(isInteriorShaft ? 1.02 : 1.24, 0);
      approachWaypoints.push(
        { x: ledgePt.x, y: 0, z: ledgePt.z },
        { x: sillPt.x, y: 0, z: sillPt.z }
      );
    } else {
      approachWaypoints.push({ x: sillPt.x, y: 0, z: sillPt.z });
    }

    windows.push({
      id,
      zone,
      x,
      z,
      inwardX,
      inwardZ,
      spawnX: spawnPt.x,
      spawnY,
      spawnZ: spawnPt.z,
      entranceType,
      approachWaypoints,
      planks: 4,
      maxPlanks: 4,
      plankMeshes,
      repairCooldown: 0,
    });
  };

  // Helper to add a wall with a window opening (player collider remains solid so player can't walk out of window)
  const addWindowWall = (
    winId: string,
    zone: ZoneId,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    winPos: number,
    inwardX: number,
    inwardZ: number
  ) => {
    const isEW = Math.abs(x2 - x1) >= Math.abs(z2 - z1);
    const winW = 2.0;
    if (isEW) {
      const z = z1;
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      addWall(minX, z, winPos - winW * 0.5, z);
      addWall(winPos + winW * 0.5, z, maxX, z);
      addWall(winPos - winW * 0.5, z, winPos + winW * 0.5, z, 2.15, WALL_H, false);
      // Player-blocking sill collider across the window
      colliders.push({
        minX: winPos - winW * 0.5,
        maxX: winPos + winW * 0.5,
        minZ: z - 0.3,
        maxZ: z + 0.3,
        kind: 'window',
        tag: winId,
      });
      addWindowBarricade(winId, zone, winPos, z, inwardX, inwardZ);
    } else {
      const x = x1;
      const minZ = Math.min(z1, z2);
      const maxZ = Math.max(z1, z2);
      addWall(x, minZ, x, winPos - winW * 0.5);
      addWall(x, winPos + winW * 0.5, x, maxZ);
      addWall(x, winPos - winW * 0.5, x, winPos + winW * 0.5, 2.15, WALL_H, false);
      colliders.push({
        minX: x - 0.3,
        maxX: x + 0.3,
        minZ: winPos - winW * 0.5,
        maxZ: winPos + winW * 0.5,
        kind: 'window',
        tag: winId,
      });
      addWindowBarricade(winId, zone, x, winPos, inwardX, inwardZ);
    }
  };

  // ============================================================
  // FACILITY ARCHITECTURE (5 ORIGINAL + 6 NEW INTERCONNECTED ZONES)
  // ============================================================

  // --- ZONE 1: STARTING LABORATORY (x: -7..7, z: -7..7) ---
  addWindowWall('win_lab_south', 'lab', -7, 7, 7, 7, 0, 0, -1);
  // Lab West Wall: window at z=-0.5 + Door to Underground Loading Bay at z=4.5 (750 pts)
  addWindowWall('win_lab_west', 'lab', -7, -7, -7, 2.0, -0.5, 1, 0);
  addDoorWall('door_loading_lab', 'LOADING BAY', 750, false, ['lab', 'loading'], -7, 2.0, -7, 7, 4.5);
  // Lab East Wall: Door to Military Operations Center at z=0.0 (1000 pts) + window at z=4.8
  addDoorWall('door_ops_lab', 'MILITARY OPS', 1000, false, ['lab', 'ops'], 7, -7, 7, 2.6, 0.0);
  addWindowWall('win_lab_east', 'lab', 7, 2.6, 7, 7, 4.8, -1, 0);
  // Door 1: Starting Lab -> Military Barracks (750 pts)
  addDoorWall('door_barracks', 'MILITARY BARRACKS', 750, false, ['lab', 'barracks'], -7, -7, 7, -7, 0);

  // --- ZONE 2: MILITARY BARRACKS (x: -10..10, z: -21..-7) ---
  addWall(-10, -7, -7, -7);
  addWall(7, -7, 10, -7);
  addWindowWall('win_barracks_west', 'barracks', -10, -14, -10, -7, -10.5, 1, 0);
  addDoorWall('door_power', 'POWER STATION', 1000, false, ['barracks', 'power'], -10, -21, -10, -14, -17.5);
  addWindowWall('win_barracks_east', 'barracks', 10, -14, 10, -7, -10.5, -1, 0);
  addDoorWall('door_research', 'RESEARCH WING', 1250, false, ['barracks', 'research'], 10, -21, 10, -14, -17.5);
  addWall(-10, -21, 10, -21);

  // --- ZONE 3: UNDERGROUND POWER STATION (x: -24..-10, z: -31..-13) ---
  // South wall connects to Underground Loading Bay (1250 pts)
  addDoorWall('door_loading_power', 'POWER STATION', 1250, false, ['loading', 'power'], -24, -13, -10, -13, -17);
  addWindowWall('win_power_west', 'power', -24, -31, -24, -13, -18, 1, 0);
  // North wall connects to Maintenance Tunnels (1500 pts) + window (positioned at x=-11.7 so its interior shaft clears Stage 3 Gauge 3 at x=-14.2)
  addDoorWall('door_tunnels_power', 'MAINT. TUNNELS', 1500, false, ['power', 'tunnels'], -24, -31, -16.5, -31, -20.2);
  addWindowWall('win_power_north', 'power', -16.5, -31, -10, -31, -11.7, 0, 1);
  addDoorWall('door_testing_west', 'TESTING CHAMBER', 1500, true, ['power', 'testing'], -10, -31, -10, -21, -26);

  // --- ZONE 4: RESEARCH WING (x: 10..24, z: -31..-13) ---
  // South wall connects to Military Operations Center (1250 pts, clear of wb_phantom at x=17)
  addDoorWall('door_ops_research', 'RESEARCH WING', 1250, false, ['ops', 'research'], 10, -13, 24, -13, 21.0);
  // East wall connects to Research Archives (1500 pts) + window
  addWindowWall('win_research_east', 'research', 24, -19, 24, -13, -16.0, -1, 0);
  addDoorWall('door_archives_research', 'RESEARCH ARCHIVES', 1500, false, ['research', 'archives'], 24, -31, 24, -19, -22.2);
  // North wall connects to Containment Wing (1750 pts, power req) + window
  addDoorWall('door_containment_research', 'CONTAINMENT WING', 1750, true, ['research', 'containment'], 10, -31, 16.6, -31, 13.8);
  addWindowWall('win_research_north', 'research', 16.6, -31, 24, -31, 18.2, 0, 1);
  addDoorWall('door_testing_east', 'TESTING CHAMBER', 2000, true, ['research', 'testing'], 10, -31, 10, -21, -26);

  // --- ZONE 5: CENTRAL TESTING CHAMBER (x: -10..10, z: -37..-21) ---
  addWall(-10, -37, -10, -31);
  // East wall shared with Containment Wing Upper Observation Gallery: lower bulkhead + reinforced observation glass + lintel
  addWall(10, -37, 10, -31, 0, 2.05, true);
  addWall(10, -37, 10, -31, 3.45, WALL_H, false);
  const obsFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.4, 0.25), trimMat);
  obsFrameL.position.set(10, 2.75, -36.85);
  const obsFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.4, 0.25), trimMat);
  obsFrameR.position.set(10, 2.75, -31.15);
  const obsGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 1.38, 5.45),
    new THREE.MeshStandardMaterial({
      color: 0x8be8ff,
      emissive: 0x164858,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.32,
    })
  );
  obsGlass.position.set(10, 2.75, -34.0);
  scene.add(obsFrameL, obsFrameR, obsGlass);
  // North wall connects to Reactor Complex at x=-5.6 (clear of Overclock Station at x=0 and window at x=6.2)
  addDoorWall('door_reactor_testing', 'REACTOR COMPLEX', 2500, true, ['testing', 'reactor'], -10, -37, -2.2, -37, -5.6);
  addWindowWall('win_testing_north', 'testing', -2.2, -37, 10, -37, 6.2, 0, 1);

  // ============================================================
  // 6 NEW EXPANSION AREAS (INTERCONNECTED LOOPS + VERTICALITY)
  // ============================================================

  // --- ZONE 6: UNDERGROUND LOADING BAY (x: -24..-7, z: -13..7) ---
  // South wall: existing window at x=-15.5 + Exterior Airlock Door at x=-10.2 (1250 pts)
  addWindowWall('win_loading_south', 'loading', -24, 7, -13.0, 7, -15.5, 0, -1);
  addDoorWall('door_loading_exterior', 'EXTERIOR GROUNDS', 1250, false, ['loading', 'exterior'], -13.0, 7, -7, 7, -10.2, 'LOADING BAY AIRLOCK');
  // West wall: existing window at z=-3.0 + Service Tunnel Door at z=2.2 (1000 pts)
  addWindowWall('win_loading_west', 'loading', -24, -13, -24, -0.5, -3.0, 1, 0);
  addDoorWall('door_loading_service', 'SERVICE TUNNEL', 1000, false, ['loading', 'service_tunnel'], -24, -0.5, -24, 7, 2.2);
  // Elevated steel gantry helper with grounded support columns & optional industrial safety railings
  const addWalkablePlatform = (
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    y: number,
    railEdges: Array<'N' | 'S' | 'E' | 'W'> = [],
    baseFloorY = 0
  ) => {
    const sx = maxX - minX;
    const sz = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.22, sz), propSteelMat);
    deck.position.set(cx, y - 0.11, cz);
    deck.receiveShadow = true;
    deck.castShadow = true;
    scene.add(deck);
    staticSolidMeshes.push(deck);

    // Solid steel support columns grounding the platform cleanly to baseFloorY
    const legH = Math.max(0.2, y - baseFloorY - 0.22);
    const legGeo = new THREE.BoxGeometry(0.22, legH, 0.22);
    const xs = sx > 8 ? [minX + 0.25, cx, maxX - 0.25] : [minX + 0.25, maxX - 0.25];
    const zs = sz > 8 ? [minZ + 0.25, cz, maxZ - 0.25] : [minZ + 0.25, maxZ - 0.25];
    for (const lx of xs) {
      for (const lz of zs) {
        const leg = new THREE.Mesh(legGeo, trimMat);
        leg.position.set(lx, baseFloorY + legH * 0.5, lz);
        leg.castShadow = true;
        leg.receiveShadow = true;
        scene.add(leg);
      }
    }

    // Industrial safety railings along non-ramp drop-off edges (with tight height-aware solid colliders)
    const railH = 0.92;
    const railHalfThick = 0.08;
    for (const edge of railEdges) {
      const isNS = edge === 'N' || edge === 'S';
      const len = isNS ? sx : sz;
      const rx = edge === 'W' ? minX + 0.08 : edge === 'E' ? maxX - 0.08 : cx;
      const rz = edge === 'N' ? minZ + 0.08 : edge === 'S' ? maxZ - 0.08 : cz;
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? len : 0.07, 0.07, isNS ? 0.07 : len),
        trimMat
      );
      topBar.position.set(rx, y + railH, rz);
      scene.add(topBar);
      const midBar = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? len : 0.05, 0.05, isNS ? 0.05 : len),
        trimMat
      );
      midBar.position.set(rx, y + railH * 0.52, rz);
      scene.add(midBar);
      const postCount = Math.max(2, Math.round(len / 2.2) + 1);
      for (let p = 0; p < postCount; p++) {
        const t = postCount === 1 ? 0.5 : p / (postCount - 1);
        const px = isNS ? minX + 0.1 + (len - 0.2) * t : rx;
        const pz = isNS ? rz : minZ + 0.1 + (len - 0.2) * t;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, railH, 0.07), trimMat);
        post.position.set(px, y + railH * 0.5, pz);
        scene.add(post);
      }
      colliders.push({
        minX: isNS ? minX : rx - railHalfThick,
        maxX: isNS ? maxX : rx + railHalfThick,
        minZ: isNS ? rz - railHalfThick : minZ,
        maxZ: isNS ? rz + railHalfThick : maxZ,
        minY: y,
        maxY: y + railH + 0.25,
        kind: 'railing',
        tag: `rail_${id}_${edge}`,
      });
    }

    walkableSurfaces.push({ id, minX, maxX, minZ, maxZ, y0: y, y1: y });
  };

  // Partial guardrail segment for open catwalk drop-off edges adjacent to stairs
  const addCatwalkGuardrail = (
    id: string,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    y: number
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.3) return;
    const isNS = Math.abs(dx) >= Math.abs(dz);
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const railH = 0.92;
    const railHalfThick = 0.08;

    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? len : 0.07, 0.07, isNS ? 0.07 : len),
      trimMat
    );
    topBar.position.set(cx, y + railH, cz);
    scene.add(topBar);
    const midBar = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? len : 0.05, 0.05, isNS ? 0.05 : len),
      trimMat
    );
    midBar.position.set(cx, y + railH * 0.52, cz);
    scene.add(midBar);

    const postCount = Math.max(2, Math.round(len / 2.0) + 1);
    for (let p = 0; p < postCount; p++) {
      const t = postCount === 1 ? 0.5 : p / (postCount - 1);
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, railH, 0.07), trimMat);
      post.position.set(px, y + railH * 0.5, pz);
      scene.add(post);
    }

    colliders.push({
      minX: isNS ? Math.min(x1, x2) : cx - railHalfThick,
      maxX: isNS ? Math.max(x1, x2) : cx + railHalfThick,
      minZ: isNS ? cz - railHalfThick : Math.min(z1, z2),
      maxZ: isNS ? cz + railHalfThick : Math.max(z1, z2),
      minY: y,
      maxY: y + railH + 0.25,
      kind: 'railing',
      tag: id,
    });
  };

  const hazardNosingMat = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    roughness: 0.45,
    metalness: 0.35,
  });

  // Industrial multi-tread staircase with smooth interpolated walkable surface collision for players & zombies
  const addWalkableStairs = (
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    y0: number,
    y1: number,
    rampAxis: 'x' | 'z',
    steps = 7
  ) => {
    const sx = maxX - minX;
    const sz = maxZ - minZ;
    const len = rampAxis === 'x' ? sx : sz;
    const dy = y1 - y0;
    const hyp = Math.hypot(len, dy);
    const angle = Math.atan2(dy, len);

    // Side structural stringer beams
    const stringerGeo = new THREE.BoxGeometry(rampAxis === 'x' ? hyp : 0.14, 0.22, rampAxis === 'z' ? hyp : 0.14);
    const midY = (y0 + y1) * 0.5 - 0.10;
    if (rampAxis === 'x') {
      for (const lz of [minZ + 0.08, maxZ - 0.08]) {
        const str = new THREE.Mesh(stringerGeo, trimMat);
        str.position.set((minX + maxX) * 0.5, midY, lz);
        str.rotation.z = angle;
        str.castShadow = true;
        str.receiveShadow = true;
        scene.add(str);
      }
    } else {
      for (const lx of [minX + 0.08, maxX - 0.08]) {
        const str = new THREE.Mesh(stringerGeo, trimMat);
        str.position.set(lx, midY, (minZ + maxZ) * 0.5);
        str.rotation.x = -angle;
        str.castShadow = true;
        str.receiveShadow = true;
        scene.add(str);
      }
    }

    // Individual steel treads with safety hazard nosing strips (supports negative subterranean elevations)
    const stepLen = len / steps;
    const baseMinY = Math.min(y0, y1);
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const stepY = y0 + dy * t;
      const riserH = Math.max(0.14, Math.abs(dy) / steps + 0.04);
      const treadX = rampAxis === 'x' ? minX + (i + 0.5) * stepLen : (minX + maxX) * 0.5;
      const treadZ = rampAxis === 'z' ? minZ + (i + 0.5) * stepLen : (minZ + maxZ) * 0.5;
      const treadW = rampAxis === 'x' ? stepLen + 0.04 : sx - 0.14;
      const treadD = rampAxis === 'z' ? stepLen + 0.04 : sz - 0.14;

      const tread = new THREE.Mesh(new THREE.BoxGeometry(treadW, riserH, treadD), propSteelMat);
      tread.position.set(treadX, Math.max(baseMinY + riserH * 0.5, stepY - riserH * 0.5), treadZ);
      tread.castShadow = true;
      tread.receiveShadow = true;
      scene.add(tread);
      staticSolidMeshes.push(tread);

      // High-visibility safety nosing on each step
      const nosing = new THREE.Mesh(
        new THREE.BoxGeometry(rampAxis === 'x' ? 0.07 : treadW, 0.025, rampAxis === 'z' ? 0.07 : treadD),
        hazardNosingMat
      );
      const nosingSign = dy >= 0 ? -1 : 1;
      nosing.position.set(
        rampAxis === 'x' ? treadX + nosingSign * (stepLen * 0.44) : treadX,
        stepY + 0.005,
        rampAxis === 'z' ? treadZ + nosingSign * (stepLen * 0.44) : treadZ
      );
      scene.add(nosing);
    }

    // Grounded mid-span vertical support struts
    if (midY > 0.25) {
      const strutGeo = new THREE.BoxGeometry(0.16, midY, 0.16);
      if (rampAxis === 'x') {
        const cx = (minX + maxX) * 0.5;
        for (const lz of [minZ + 0.14, maxZ - 0.14]) {
          const s = new THREE.Mesh(strutGeo, trimMat);
          s.position.set(cx, midY * 0.5, lz);
          scene.add(s);
        }
      } else {
        const cz = (minZ + maxZ) * 0.5;
        for (const lx of [minX + 0.14, maxX - 0.14]) {
          const s = new THREE.Mesh(strutGeo, trimMat);
          s.position.set(lx, midY * 0.5, cz);
          scene.add(s);
        }
      }
    }

    // Smooth interpolated collision surface for jitter-free player & zombie traversal
    walkableSurfaces.push({ id, minX, maxX, minZ, maxZ, y0, y1, rampAxis });
  };

  // --- ZONE 6: UNDERGROUND LOADING BAY (x: -24..-7, z: -13..7) ---
  // North-West Upper Overlook (clear of win_loading_west at z=-3.0!) with dual industrial stairs
  addWalkablePlatform('plat_loading_overlook', -23.4, -19.6, -12.4, -7.0, 1.40, ['N', 'W']);
  addWalkableStairs('stairs_loading_south', -22.6, -19.6, -7.0, -4.4, 1.40, 0.0, 'z', 7);
  addWalkableStairs('stairs_loading_east', -19.6, -16.6, -11.4, -8.6, 1.40, 0.0, 'x', 7);
  addCatwalkGuardrail('rail_loading_e_n', -19.68, -12.4, -19.68, -11.45, 1.40);
  addCatwalkGuardrail('rail_loading_e_s', -19.68, -8.55, -19.68, -7.0, 1.40);
  addCatwalkGuardrail('rail_loading_s_w', -23.4, -7.08, -22.65, -7.08, 1.40);

  // --- ZONE 7: MILITARY OPERATIONS CENTER (x: 7..24, z: -13..7) ---
  addWindowWall('win_ops_south', 'ops', 7, 7, 24, 7, 15.5, 0, -1);
  addDoorWall('door_ops_warehouse', 'INDUSTRIAL WAREHOUSE', 1500, false, ['ops', 'warehouse'], 24, -13, 24, -5.0, -8.5);
  addWindowWall('win_ops_east', 'ops', 24, -5.0, 24, 7, -1.5, -1, 0);
  // Upper Tactical Overlook in South-East Ops (y=1.35m, clear of win_ops_east at z=-1.5 & win_ops_south at x=15.5) with dual flanking stairs
  addWalkablePlatform('plat_ops_overlook', 18.2, 23.4, 0.4, 6.4, 1.35, ['S', 'E']);
  addWalkableStairs('stairs_ops_west', 15.0, 18.2, 1.0, 3.6, 0.0, 1.35, 'x', 7);
  addWalkableStairs('stairs_ops_north', 18.8, 21.6, -2.6, 0.4, 0.0, 1.35, 'z', 7);
  addCatwalkGuardrail('rail_ops_w_s', 18.28, 3.65, 18.28, 6.4, 1.35);
  addCatwalkGuardrail('rail_ops_n_e', 21.65, 0.48, 23.4, 0.48, 1.35);

  // --- ZONE 8: RESEARCH ARCHIVES (x: 24..40, z: -31..-13) ---
  addWall(24, -13, 40, -13);
  addWindowWall('win_archives_east', 'archives', 40, -31, 40, -13, -22.0, -1, 0);
  // North wall connects to Containment Wing (1750 pts)
  addDoorWall('door_archives_containment', 'CONTAINMENT WING', 1750, false, ['archives', 'containment'], 24, -31, 34, -31, 29.0);
  addWall(34, -31, 40, -31);
  // Research Archives Upper Mezzanine / Office Overlook (y=1.50m) with dual stairs (West & North)
  addWalkablePlatform('plat_archives_mezzanine', 32.0, 39.4, -18.2, -13.6, 1.50, ['S', 'E']);
  addWalkableStairs('stairs_archives_west', 28.8, 32.0, -18.0, -15.4, 0.0, 1.50, 'x', 7);
  addWalkableStairs('stairs_archives_north', 35.6, 38.4, -20.8, -18.2, 0.0, 1.50, 'z', 7);
  addCatwalkGuardrail('rail_archives_n_w', 32.0, -18.12, 35.55, -18.12, 1.50);
  addCatwalkGuardrail('rail_archives_w_s', 32.08, -15.35, 32.08, -13.6, 1.50);

  // --- ZONE 9: CONTAINMENT WING (x: 10..34, z: -47..-31, Y = 0.0m) ---
  // Restored clean north wall: solid perimeter flanking the Sub-Level Zero descent bulkhead (x: 15.8..20.4)
  // and win_containment_north (x: 20.4..26.8). Containment Cells A & B are now genuinely subterranean at Y = -8.0m!
  addWindowWall('win_containment_east', 'containment', 34, -47, 34, -31, -39.0, -1, 0);
  addWall(10, -47, 15.8, -47);
  addDoorWall('door_sublevel_entrance', 'SUB-LEVEL ZERO', 2000, true, ['containment', 'sublevel_zero'], 15.8, -47, 20.4, -47, 18.2);
  addWindowWall('win_containment_north', 'containment', 20.4, -47, 26.8, -47, 22.0, 0, 1);
  addWall(26.8, -47, 34, -47);

  // Shared clear low-glare observation glass material for Sub-Level Zero cells & viewports
  const cellAGlassMat = new THREE.MeshStandardMaterial({
    color: 0xa8e4f4,
    emissive: 0x0a222c,
    emissiveIntensity: 0.12,
    roughness: 0.28,
    metalness: 0.06,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  });
  cellAGlassMat.userData.isOpticMaterial = true;

  // Attach Vance (Subject 04, subterranean Cell A at Y = -8.0m) & Julian (Subject 07, subterranean Cell B at Y = -8.0m)
  scene.add(vanceController.group);
  scene.add(julianController.group);

  // West wall connects to Reactor Complex (2000 pts, power req)
  addDoorWall('door_containment_reactor', 'REACTOR COMPLEX', 2000, true, ['containment', 'reactor'], 10, -47, 10, -37, -42.0);
  // Upper Observation Gallery overlooking Containment Wing & Central Testing Chamber viewport (y=1.60m) with wide dual stairwells
  addWalkablePlatform('plat_containment_gallery', 10.6, 16.0, -39.0, -34.6, 1.60, ['S', 'W']);
  addWalkableStairs('stairs_containment_east', 16.0, 19.4, -38.6, -35.6, 1.60, 0.0, 'x', 8);
  addWalkableStairs('stairs_containment_north', 12.6, 15.8, -42.4, -39.0, 0.0, 1.60, 'z', 8);
  addCatwalkGuardrail('rail_containment_n_w', 10.6, -38.92, 12.55, -38.92, 1.60);
  addCatwalkGuardrail('rail_containment_e_s', 15.92, -35.55, 15.92, -34.6, 1.60);

  // --- ZONE 10: MAINTENANCE TUNNELS (x: -36..-10, z: -47..-31) ---
  addDoorWall('door_tunnels_service', 'SERVICE TUNNEL', 1500, false, ['tunnels', 'service_tunnel'], -36, -31, -24, -31, -30.5);
  addWindowWall('win_tunnels_west', 'tunnels', -36, -47, -36, -31, -39.0, 1, 0);
  addWindowWall('win_tunnels_north', 'tunnels', -36, -47, -10, -47, -23.0, 0, 1);
  // East wall connects to Reactor Complex (2000 pts, power req)
  addDoorWall('door_tunnels_reactor', 'REACTOR COMPLEX', 2000, true, ['tunnels', 'reactor'], -10, -47, -10, -37, -42.0);

  // --- ZONE 11: REACTOR COMPLEX (x: -10..10, z: -53..-37) ---
  addWall(-10, -53, -10, -47);
  addWall(10, -53, 10, -47);
  addWindowWall('win_reactor_north', 'reactor', -10, -53, 10, -53, 0, 0, 1);
  // STAGE 3 REACTOR COMPLEX FIX:
  // Split two-tier Perimeter Maintenance Platforms with dual-sided stairs and 6m wide unobstructed ground floor in front of win_reactor_north!
  addWalkablePlatform('plat_reactor_west', -9.5, -5.8, -52.4, -46.8, 1.50, ['N', 'W']);
  addWalkableStairs('stairs_reactor_west_in', -5.8, -3.0, -51.8, -49.0, 1.50, 0.0, 'x', 7);
  addWalkableStairs('stairs_reactor_west_south', -9.4, -6.6, -46.8, -44.2, 1.50, 0.0, 'z', 7);
  addCatwalkGuardrail('rail_reactor_w_e_s', -5.88, -48.95, -5.88, -46.8, 1.50);

  addWalkablePlatform('plat_reactor_east', 5.8, 9.5, -52.4, -47.4, 1.50, ['N', 'E']);
  addWalkableStairs('stairs_reactor_east_in', 3.0, 5.8, -51.8, -49.0, 0.0, 1.50, 'x', 7);
  addWalkableStairs('stairs_reactor_east_south', 5.8, 7.6, -47.4, -44.4, 1.50, 0.0, 'z', 7);
  addCatwalkGuardrail('rail_reactor_e_w_s', 5.88, -48.95, 5.88, -47.4, 1.50);
  addCatwalkGuardrail('rail_reactor_e_s_e', 7.65, -47.48, 9.5, -47.48, 1.50);
  // Central Reactor Core pillar (solid collider + glowing energy rings)
  const reactorPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 1.65, WALL_H, 16),
    new THREE.MeshStandardMaterial({ color: 0x262e38, roughness: 0.35, metalness: 0.78 })
  );
  reactorPillar.position.set(0, WALL_H * 0.5, -43.5);
  scene.add(reactorPillar);
  staticSolidMeshes.push(reactorPillar);
  colliders.push({ minX: -1.65, maxX: 1.65, minZ: -45.15, maxZ: -41.85, kind: 'machine', tag: 'reactor_pillar' });
  const reactorCoreGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 1.2, 16),
    new THREE.MeshStandardMaterial({
      color: 0xff8822,
      emissive: 0xff5500,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    })
  );
  reactorCoreGlow.position.set(0, 1.9, -43.5);
  scene.add(reactorCoreGlow);

  // ============================================================
  // WALL-BUY WEAPONS (7 locations across the facility)
  // ============================================================
  const addWallBuy = (id: string, weaponId: WallBuyDef['weaponId'], cost: number, x: number, z: number, facing: number, zone: ZoneId) => {
    const def = WEAPON_DEFS[weaponId];
    const ammoCost = Math.round(cost * 0.5);
    const tex = makeSignTexture(def.name.toUpperCase(), `BUY: ${cost} PTS • AMMO: ${ammoCost}`, '#38d6f0');
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.62, 0.08),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.3 })
    );
    plate.position.set(x, 1.55, z);
    plate.rotation.y = facing;
    scene.add(plate);

    wallBuys.push({ id, weaponId, cost, ammoCost, x, z, facing, zone });
  };

  addWallBuy('wb_shotgun', 'breacher_shotgun', 500, 6.68, -3.5, -Math.PI / 2, 'lab');
  addWallBuy('wb_burst_pistol', 'burst_pistol', 750, -6.68, -4.0, Math.PI / 2, 'lab');
  addWallBuy('wb_smg', 'tactical_smg', 1000, -5.5, -20.68, 0, 'barracks');
  addWallBuy('wb_ar15', 'vanguard_ar15', 1250, 5.5, -20.68, 0, 'barracks');
  addWallBuy('wb_sweeper', 'sweeper_shotgun', 1500, -21.0, -13.32, Math.PI, 'power');
  addWallBuy('wb_phantom', 'phantom_carbine', 1500, 17.0, -13.32, Math.PI, 'research');
  addWallBuy('wb_marksman', 'sentinel_marksman', 1750, 23.68, -25.5, -Math.PI / 2, 'research');

  // ============================================================
  // FUNCTIONAL POWER SWITCH (Underground Power Station)
  // ============================================================
  const psX = -23.58;
  const psZ = -24.5;
  const psBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.95, 0.65), trimMat);
  psBox.position.set(psX, 1.45, psZ);
  scene.add(psBox);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(psX + 0.18, 1.45, psZ);
  const leverArm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.08), new THREE.MeshStandardMaterial({ color: 0xcc3322, roughness: 0.4, metalness: 0.6 }));
  leverArm.position.set(0.18, 0.18, 0);
  leverArm.rotation.z = 0.7;
  leverPivot.add(leverArm);
  scene.add(leverPivot);

  const indicatorMat = new THREE.MeshStandardMaterial({
    color: 0xff2211,
    emissive: 0xff2211,
    emissiveIntensity: 3.0,
  });
  const indicatorBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), indicatorMat);
  indicatorBulb.position.set(psX + 0.18, 2.02, psZ);
  scene.add(indicatorBulb);

  const psLight = new THREE.PointLight(0xff2a1a, 5.0, 9.0, 1.6);
  psLight.position.set(psX + 0.8, 2.0, psZ);
  scene.add(psLight);

  const psSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.55),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('MAIN POWER', 'FLIP BREAKER', '#ff4433') })
  );
  psSign.position.set(psX + 0.18, 2.48, psZ);
  psSign.rotation.y = Math.PI / 2;
  scene.add(psSign);

  const powerSwitch: PowerSwitchState = {
    x: psX,
    z: psZ,
    activated: false,
    lever: leverPivot,
    light: psLight,
    indicatorMat,
  };

  // ============================================================
  // BIO-STIM DISPENSERS (8 Physically Modeled Cold-War Dispensers)
  // ============================================================
  const addBioStim = (def: BioStimDef) => {
    const root = new THREE.Group();
    root.position.set(def.x, 0, def.z);
    root.rotation.y = def.facing;

    const machineGlb = bioStimGlbById[def.id] ?? stimGlb;
    if (machineGlb) {
      const clone = machineGlb.clone(true);
      clone.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.castShadow = true;
          m.receiveShadow = true;
          const patchMat = (mm: THREE.Material): THREE.Material => {
            const c = mm.clone() as THREE.MeshStandardMaterial;
            if (c.name === 'StimGlow') {
              c.color.setHex(def.color);
              c.emissive.setHex(def.color);
              c.emissiveIntensity = def.requiresPower ? 0.18 : 2.1;
              def.glowMat = c;
            } else if (c.name === 'StimGlass') {
              c.transparent = true;
              c.opacity = 0.42;
              c.roughness = 0.14;
              c.metalness = 0.12;
            }
            return c;
          };
          if (Array.isArray(m.material)) {
            m.material = m.material.map(patchMat);
          } else if (m.material) {
            m.material = patchMat(m.material);
          }
        }
      });
      root.add(clone);
    }

    // Physical riveted steel identification plate mounted cleanly on upper cabinet header
    const plateBack = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.045), trimMat);
    plateBack.position.set(0, 2.02, 0.36);
    root.add(plateBack);

    const signTex = makeSignTexture(def.shortName, `${def.cost} PTS`, `#${def.color.toString(16).padStart(6, '0')}`);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.00, 0.29),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: def.requiresPower ? 0.16 : 0.42,
        roughness: 0.48,
        metalness: 0.22,
      })
    );
    sign.position.set(0, 2.02, 0.386);
    root.add(sign);

    const pt = new THREE.PointLight(def.color, def.requiresPower ? 0.2 : 3.2, 6.2, 1.8);
    pt.position.set(0, 1.55, 0.92);
    root.add(pt);
    def.root = root;
    def.disabled = false;
    def.pointLight = pt;
    def.powerPulse = 0;

    scene.add(root);
    staticSolidMeshes.push(root);

    // Orientation-aware solid AABB matching distinct Cold-War Bio-Stim dispensers
    const isSideFacing = Math.abs(Math.sin(def.facing)) > 0.5;
    const hx = isSideFacing ? 0.50 : 0.68;
    const hz = isSideFacing ? 0.68 : 0.50;
    const col: AABB = {
      minX: def.x - hx,
      maxX: def.x + hx,
      minZ: def.z - hz,
      maxZ: def.z + hz,
      doorId: `stim_${def.id}`,
      kind: 'machine',
      tag: `stim_${def.id}`,
    };
    def.collider = col;
    colliders.push(col);
    bioStims.push(def);
  };

  // 1. Emergency Defib (Starting Lab — south wall west of south window, clear of Loading Bay doorway)
  addBioStim({
    id: 'emergency_defib',
    name: 'Emergency Defib',
    shortName: 'EMERGENCY DEFIB',
    description: 'Solo auto self-revive & faster recovery',
    cost: 500,
    requiresPower: false,
    color: 0x38d6f0,
    x: -4.0,
    z: 6.1,
    facing: Math.PI,
    zone: 'lab',
  });

  // 2. Vitality Serum (Military Barracks — iconic central north wall)
  addBioStim({
    id: 'vitality',
    name: 'Vitality Serum',
    shortName: 'VITALITY SERUM',
    description: 'Boosts Max Health from 100 to 250',
    cost: 2500,
    requiresPower: true,
    color: 0xe63946,
    x: 0.0,
    z: -20.1,
    facing: 0,
    zone: 'barracks',
  });

  // 3. Adrenaline Surge (Military Barracks — south-west wall, >3.8m clear of win_barracks_west)
  addBioStim({
    id: 'adrenaline_surge',
    name: 'Adrenaline Surge',
    shortName: 'ADRENALINE SURGE',
    description: '+22% movement & sprint speed',
    cost: 2000,
    requiresPower: true,
    color: 0xf2e249,
    x: -7.2,
    z: -7.9,
    facing: Math.PI,
    zone: 'barracks',
  });

  // 4. Blast Shield (Power Station — south wall, clear of sweeper wall-buy & door)
  addBioStim({
    id: 'blast_shield',
    name: 'Blast Shield',
    shortName: 'BLAST SHIELD',
    description: 'Self-explosive immunity & dive shockwave',
    cost: 2000,
    requiresPower: true,
    color: 0xff6b2b,
    x: -14.0,
    z: -13.9,
    facing: Math.PI,
    zone: 'power',
  });

  // 5. Tactical Holster (Power Station — north wall cleanly between Maint. Tunnels door & north window)
  addBioStim({
    id: 'tactical_holster',
    name: 'Tactical Holster',
    shortName: 'TACTICAL HOLSTER',
    description: 'Carry a 3rd weapon slot (1/2/3)',
    cost: 4000,
    requiresPower: true,
    color: 0x2dd4bf,
    x: -16.4,
    z: -30.1,
    facing: 0,
    zone: 'power',
  });

  // 6. Kinetic Loader (Research Wing — west wall cleanly between Barracks door & Testing Chamber door)
  addBioStim({
    id: 'reload_stim',
    name: 'Kinetic Loader',
    shortName: 'KINETIC LOADER',
    description: 'Cuts reload duration in half (2x speed)',
    cost: 3000,
    requiresPower: true,
    color: 0x45d178,
    x: 10.9,
    z: -21.8,
    facing: Math.PI / 2,
    zone: 'research',
  });

  // 7. Precision Optics (Research Wing — north-east wall bay, 3.6m clear of win_research_north at x=18.2)
  addBioStim({
    id: 'precision_optics',
    name: 'Precision Optics',
    shortName: 'PRECISION OPTICS',
    description: 'Tighter spread & +35% headshot damage',
    cost: 1500,
    requiresPower: true,
    color: 0xb85cff,
    x: 21.8,
    z: -30.1,
    facing: 0,
    zone: 'research',
  });

  // 8. Rapid-Fire (Central Testing Chamber — south-east wall, clear of Reactor doorway & Overclock Station)
  addBioStim({
    id: 'rapid_fire',
    name: 'Rapid-Fire',
    shortName: 'RAPID-FIRE',
    description: '+33% fire rate & +25% bullet damage',
    cost: 2000,
    requiresPower: true,
    color: 0xf4a236,
    x: 5.5,
    z: -21.9,
    facing: Math.PI,
    zone: 'testing',
  });

  // ============================================================
  // ORDNANCE LOCKER (Movable Randomized Weapon Crate with Solid Collider)
  // ============================================================
  const ordnanceLocations: Array<{ x: number; z: number; facing: number; zone: ZoneId }> = [
    { x: 19.2, z: -19.2, facing: -Math.PI / 2, zone: 'research' },
    { x: -22.6, z: -28.4, facing: Math.PI / 2, zone: 'power' },
    { x: -5.5, z: -22.2, facing: Math.PI, zone: 'testing' },
  ];
  const loc0 = ordnanceLocations[0];
  const lockerRoot = new THREE.Group();
  lockerRoot.position.set(loc0.x, 0, loc0.z);
  lockerRoot.rotation.y = loc0.facing;

  let lidNode: THREE.Object3D | null = null;
  if (lockerGlb) {
    const clone = lockerGlb.clone(true);
    lidNode = clone.getObjectByName('CrateLid') || null;
    lockerRoot.add(clone);
  }
  const previewGroup = new THREE.Group();
  previewGroup.position.set(0, 0.95, 0);
  lockerRoot.add(previewGroup);

  // Golden-cyan vertical holographic energy beam shown when an Experimental Prototype is rolled
  const prototypeBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.52, 3.2, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffd84d,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  prototypeBeam.position.set(0, 2.1, 0);
  prototypeBeam.visible = false;
  lockerRoot.add(prototypeBeam);

  // Subtle holographic tier ring at the locker bay opening (reused, zero runtime allocations)
  const rarityRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.018, 8, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffaa33,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  rarityRing.rotation.x = Math.PI / 2;
  rarityRing.position.set(0, 0.92, 0);
  rarityRing.visible = false;
  lockerRoot.add(rarityRing);

  const lockerLight = new THREE.PointLight(0x28d6ff, 4.5, 8.5, 1.6);
  lockerLight.position.set(0, 1.4, 0.4);
  lockerRoot.add(lockerLight);
  scene.add(lockerRoot);
  staticSolidMeshes.push(lockerRoot);

  // Orientation-aware solid collider matching ordnance_locker.glb (2.1m wide x 0.92m deep)
  const lockerSide = Math.abs(Math.sin(loc0.facing)) > 0.5;
  const lockerHx = lockerSide ? 0.50 : 1.08;
  const lockerHz = lockerSide ? 1.08 : 0.50;
  const lockerCollider: AABB = {
    minX: loc0.x - lockerHx,
    maxX: loc0.x + lockerHx,
    minZ: loc0.z - lockerHz,
    maxZ: loc0.z + lockerHz,
    kind: 'machine',
    tag: 'ordnance_locker',
  };
  colliders.push(lockerCollider);

  const ordnanceLocker: OrdnanceLockerState = {
    x: loc0.x,
    z: loc0.z,
    facing: loc0.facing,
    cost: 950,
    state: 'idle',
    timer: 0,
    rolledWeaponId: null,
    rolledIsPrototype: false,
    activeUserId: null,
    usesAtLocation: 0,
    totalRelocations: 0,
    locationIndex: 0,
    root: lockerRoot,
    lid: lidNode,
    previewGroup,
    prototypeBeam,
    rarityRing,
    light: lockerLight,
    collider: lockerCollider,
  };

  // ============================================================
  // OVERCLOCK STATION (Timed Weapon Upgrade Forge in Testing Chamber)
  // ============================================================
  const ocX = 0;
  const ocZ = -35.8;
  const ocRoot = new THREE.Group();
  ocRoot.position.set(ocX, 0, ocZ);
  if (overclockGlb) {
    ocRoot.add(overclockGlb.clone(true));
  }
  const ocSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.65),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('OVERCLOCK STATION', 'UPGRADE WEAPON • 5000 PTS', '#38d6f0') })
  );
  ocSign.position.set(0, 2.75, 0.45);
  ocRoot.add(ocSign);

  const ocPreviewGroup = new THREE.Group();
  ocPreviewGroup.position.set(0, 1.28, 0.16);
  ocRoot.add(ocPreviewGroup);

  // Rotating electromagnetic containment ring inside Overclock Station forge bay
  const ocForgeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.020, 8, 28),
    new THREE.MeshBasicMaterial({
      color: 0x38e8ff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  ocForgeRing.position.set(0, 1.32, 0.18);
  ocForgeRing.visible = false;
  ocRoot.add(ocForgeRing);

  const ocLight = new THREE.PointLight(0x22d6ff, 0.4, 11.0, 1.6);
  ocLight.position.set(0, 1.8, 1.1);
  ocRoot.add(ocLight);
  scene.add(ocRoot);
  staticSolidMeshes.push(ocRoot);

  const ocCollider: AABB = {
    minX: ocX - 1.0,
    maxX: ocX + 1.0,
    minZ: ocZ - 0.62,
    maxZ: ocZ + 0.62,
    kind: 'machine',
    tag: 'overclock_station',
  };
  colliders.push(ocCollider);
  const overclockStation: OverclockStationState = {
    x: ocX,
    z: ocZ,
    facing: 0,
    cost: 5000,
    state: 'idle',
    timer: 0,
    storedWeapon: null,
    transformedMeshShown: false,
    root: ocRoot,
    previewGroup: ocPreviewGroup,
    forgeRing: ocForgeRing,
    light: ocLight,
    collider: ocCollider,
  };

  // ============================================================
  // ENVIRONMENTAL STORYTELLING PROPS & GENERATORS
  // ============================================================
  const addPropBox = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    solid = true,
    tag?: string
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    supportSurfaces.push({
      id: tag || `prop_${x.toFixed(1)}_${z.toFixed(1)}`,
      minX: x - sx * 0.5,
      maxX: x + sx * 0.5,
      minZ: z - sz * 0.5,
      maxZ: z + sz * 0.5,
      topY: y + sy * 0.5,
    });
    if (solid) {
      staticSolidMeshes.push(m);
      colliders.push({
        minX: x - sx * 0.5,
        maxX: x + sx * 0.5,
        minZ: z - sz * 0.5,
        maxZ: z + sz * 0.5,
        kind: 'prop',
        tag: tag || `prop_${x.toFixed(1)}_${z.toFixed(1)}`,
      });
    }
  };

  // Grounded industrial equipment crate / pedestal stand for resting dossiers, coils, and buildable parts
  const addSupportCrate = (id: string, x: number, z: number, baseY: number, height = 0.78, sx = 0.76, sz = 0.64, solid = true) => {
    const cg = new THREE.Group();
    cg.position.set(x, baseY, z);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(sx - 0.04, height - 0.06, sz - 0.04), propSteelMat);
    crate.position.y = height * 0.5;
    crate.castShadow = true;
    crate.receiveShadow = true;
    cg.add(crate);
    // Reinforced corner bumper posts & top/bottom rim framing
    for (const cx of [-(sx * 0.5 - 0.03), sx * 0.5 - 0.03]) {
      for (const cz of [-(sz * 0.5 - 0.03), sz * 0.5 - 0.03]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, height, 0.06), trimMat);
        post.position.set(cx, height * 0.5, cz);
        cg.add(post);
      }
    }
    const topLid = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.02, 0.055, sz + 0.02), trimMat);
    topLid.position.y = height - 0.0275;
    topLid.receiveShadow = true;
    const baseRim = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.02, 0.05, sz + 0.02), trimMat);
    baseRim.position.y = 0.025;
    // Front/back latch clasps
    for (const lz of [-sz * 0.5, sz * 0.5]) {
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.03), hazardNosingMat);
      latch.position.set(0, height - 0.11, lz);
      cg.add(latch);
    }
    cg.add(topLid, baseRim);
    scene.add(cg);
    supportSurfaces.push({
      id,
      minX: x - sx * 0.5,
      maxX: x + sx * 0.5,
      minZ: z - sz * 0.5,
      maxZ: z + sz * 0.5,
      topY: baseY + height,
    });
    if (solid) {
      staticSolidMeshes.push(crate);
      colliders.push({
        minX: x - sx * 0.5,
        maxX: x + sx * 0.5,
        minZ: z - sz * 0.5,
        maxZ: z + sz * 0.5,
        minY: baseY,
        maxY: baseY + height,
        kind: 'prop',
        tag: id,
      });
    }
  };

  // Starting Lab: side lab benches (kept clear of center spawn sightline & Military Ops doorway)
  addPropBox(-4.6, 0.48, -3.8, 2.2, 0.96, 1.0, propSteelMat, true, 'lab_bench_west');
  addPropBox(3.8, 0.48, 6.15, 2.2, 0.96, 0.95, propSteelMat, true, 'lab_bench_east');

  // Military Barracks: 4 bunk beds arranged cleanly on left & right wings with huge center corridor
  const addBunk = (x: number, z: number, id: string) => {
    addPropBox(x, 0.45, z, 2.2, 0.14, 1.05, propSteelMat, true, id);
    addPropBox(x, 1.45, z, 2.2, 0.14, 1.05, propSteelMat, false, `${id}_top`);
    const postGeo = new THREE.BoxGeometry(0.08, 1.9, 0.08);
    for (const dx of [-1.05, 1.05]) {
      for (const dz of [-0.48, 0.48]) {
        const p = new THREE.Mesh(postGeo, trimMat);
        p.position.set(x + dx, 0.95, z + dz);
        scene.add(p);
      }
    }
  };
  addBunk(-5.8, -10.5, 'bunk_sw');
  addBunk(-5.8, -14.2, 'bunk_nw');
  addBunk(5.8, -10.5, 'bunk_se');
  addBunk(5.8, -14.2, 'bunk_ne');

  // Power Station: 2 large turbine generators (generator.glb)
  const addGenerator = (x: number, z: number, rotY: number, id: string) => {
    if (genGlb) {
      const g = genGlb.clone(true);
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      scene.add(g);
      staticSolidMeshes.push(g);
    }
    colliders.push({ minX: x - 1.35, maxX: x + 1.35, minZ: z - 0.8, maxZ: z + 0.8, kind: 'machine', tag: id });
    supportSurfaces.push({ id, minX: x - 1.35, maxX: x + 1.35, minZ: z - 0.8, maxZ: z + 0.8, topY: 2.2 });
  };
  addGenerator(-17.0, -20.5, 0, 'generator_1');
  addGenerator(-17.0, -25.0, Math.PI, 'generator_2');

  // Research Wing: containment tubes & lab console
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38d6f0,
    emissive: 0x105566,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.55,
  });
  const addContainmentTube = (x: number, z: number, id: string) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.35, 14), trimMat);
    base.position.set(x, 0.175, z);
    scene.add(base);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.4, 14), glassMat);
    tube.position.set(x, 1.55, z);
    scene.add(tube);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.3, 14), trimMat);
    cap.position.set(x, 2.9, z);
    scene.add(cap);
    staticSolidMeshes.push(base, tube, cap);
    colliders.push({ minX: x - 0.72, maxX: x + 0.72, minZ: z - 0.72, maxZ: z + 0.72, kind: 'machine', tag: id });
  };
  // Repositioned flush along east Research Wing perimeter so central combat lane & sightlines stay unobstructed
  addContainmentTube(22.4, -19.6, 'containment_tube_1');
  addContainmentTube(22.4, -24.8, 'containment_tube_2');

  // Central Testing Chamber: glowing experimental reactor centerpiece (elevated ring + pedestal)
  const reactorPedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.65, 0.9, 16), trimMat);
  reactorPedestal.position.set(0, 0.45, -28.0);
  scene.add(reactorPedestal);
  staticSolidMeshes.push(reactorPedestal);
  colliders.push({ minX: -1.55, maxX: 1.55, minZ: -29.55, maxZ: -26.45, kind: 'machine', tag: 'testing_reactor_pedestal' });
  supportSurfaces.push({ id: 'testing_reactor_pedestal', minX: -1.55, maxX: 1.55, minZ: -29.55, maxZ: -26.45, topY: 0.9 });

  const reactorRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.25, 0.14, 12, 24),
    new THREE.MeshStandardMaterial({
      color: 0x38e2ff,
      emissive: 0x18b4e6,
      emissiveIntensity: 1.15,
      roughness: 0.2,
      metalness: 0.6,
    })
  );
  reactorRing.position.set(0, 2.2, -28.0);
  scene.add(reactorRing);

  // ============================================================
  // EASY EASTER EGG: PROJECT ECHO
  // Abandoned Research Terminal (Research Wing) + 3 Environmental Clues
  // (Research Wing Document, Military Barracks Personnel Record, Power Station Technical Record)
  // NOTE: Medium and Main Easter Eggs are intentionally not implemented in this version.
  // ============================================================
  const buildProjectEcho = (): ProjectEchoMapObjects => {
    // 1. Abandoned Research Terminal (Research Wing — clear bay south of Precision Optics, facing +Z)
    const tx = 19.6;
    const tz = -26.4;
    const tFacing = 0;

    const termRoot = new THREE.Group();
    termRoot.position.set(tx, 0, tz);
    termRoot.rotation.y = tFacing;

    // Industrial steel desk
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.78), propSteelMat);
    deskTop.position.set(0, 0.82, 0);
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    termRoot.add(deskTop);

    for (const lx of [-0.68, 0.68]) {
      for (const lz of [-0.32, 0.32]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.80, 0.07), trimMat);
        leg.position.set(lx, 0.40, lz);
        termRoot.add(leg);
      }
    }

    // Retro CRT monitor casing + angled screen
    const crtChassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.50, 0.44),
      new THREE.MeshStandardMaterial({ color: 0x3b403c, roughness: 0.72, metalness: 0.25 })
    );
    crtChassis.position.set(0.0, 1.13, -0.08);
    crtChassis.castShadow = true;
    termRoot.add(crtChassis);

    const crtBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.20), trimMat);
    crtBack.position.set(0.0, 1.13, -0.34);
    termRoot.add(crtBack);

    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 320;
    screenCanvas.height = 192;
    const sCtx = screenCanvas.getContext('2d')!;
    drawEchoTerminalScreen(sCtx, 320, 192, 'corrupted', 0);
    const screenTexture = new THREE.CanvasTexture(screenCanvas);
    screenTexture.colorSpace = THREE.SRGBColorSpace;

    const screenMat = new THREE.MeshStandardMaterial({
      map: screenTexture,
      emissive: 0x35d975,
      emissiveMap: screenTexture,
      emissiveIntensity: 1.05,
      roughness: 0.25,
      metalness: 0.1,
    });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36), screenMat);
    screenMesh.position.set(0.0, 1.14, 0.145);
    termRoot.add(screenMesh);

    // Vintage mechanical keyboard + radio receiver unit beside CRT
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.045, 0.18), trimMat);
    kb.position.set(0.0, 0.885, 0.22);
    kb.rotation.x = 0.12;
    termRoot.add(kb);

    const radioBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.16, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x3a3228, roughness: 0.75, metalness: 0.45 })
    );
    radioBox.position.set(0.52, 0.94, 0.02);
    termRoot.add(radioBox);

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x42e880,
      emissive: 0x35d975,
      emissiveIntensity: 2.0,
    });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), ledMat);
    led.position.set(0.44, 0.97, 0.145);
    termRoot.add(led);

    // Scattered research papers on desk & floor
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xc8c0a8, roughness: 0.9, metalness: 0.0 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.30), paperMat);
    p1.position.set(-0.48, 0.866, 0.10);
    p1.rotation.y = 0.22;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.01, 0.28), paperMat);
    p2.position.set(-0.52, 0.876, 0.04);
    p2.rotation.y = -0.18;
    const pFloor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.008, 0.32), paperMat);
    pFloor.position.set(-0.62, 0.006, 0.52);
    pFloor.rotation.y = 0.48;
    termRoot.add(p1, p2, pFloor);

    // Subtle green-tinted overhead industrial lamp shade (inspired by abandoned lab terminal)
    const lampCord = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.35, 6), trimMat);
    lampCord.position.set(0.18, 3.25, 0.12);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 12, 1, true), trimMat);
    lampShade.position.set(0.18, 2.55, 0.12);
    const lampCone = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 2.2, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x38e878,
        transparent: true,
        opacity: 0.032,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    lampCone.position.set(0.18, 1.45, 0.12);
    termRoot.add(lampCord, lampShade, lampCone);

    const termLight = new THREE.PointLight(0x3ce882, 2.2, 5.2, 1.8);
    termLight.position.set(0.08, 1.65, 0.42);
    termRoot.add(termLight);

    scene.add(termRoot);
    staticSolidMeshes.push(termRoot);
    colliders.push({
      minX: tx - 0.82,
      maxX: tx + 0.82,
      minZ: tz - 0.44,
      maxZ: tz + 0.44,
      minY: 0,
      maxY: 1.45,
      kind: 'machine',
      tag: 'echo_research_terminal',
    });

    const updateScreen = (mode: 'corrupted' | 'active' | 'complete', cluesFound: number) => {
      drawEchoTerminalScreen(sCtx, 320, 192, mode, cluesFound);
      screenTexture.needsUpdate = true;
      const col = mode === 'complete' ? 0x4ef2c8 : 0x3ce882;
      screenMat.emissive.setHex(col);
      ledMat.color.setHex(col);
      ledMat.emissive.setHex(col);
      termLight.color.setHex(col);
      termLight.intensity = mode === 'complete' ? 2.8 : 2.2;
    };

    const setBlackboxScreen = (header: string, statusLine: string, accentHex: number) => {
      const hexStr = `#${accentHex.toString(16).padStart(6, '0')}`;
      sCtx.fillStyle = '#071314';
      sCtx.fillRect(0, 0, 320, 192);
      sCtx.strokeStyle = hexStr;
      sCtx.lineWidth = 3;
      sCtx.strokeRect(6, 6, 308, 180);
      sCtx.fillStyle = hexStr;
      sCtx.font = 'bold 16px monospace';
      sCtx.fillText(header, 16, 42, 288);
      sCtx.fillStyle = '#d4eee8';
      sCtx.font = 'bold 13px monospace';
      sCtx.fillText(statusLine, 16, 86, 288);
      sCtx.fillStyle = '#7ba89e';
      sCtx.font = '12px monospace';
      sCtx.fillText('SECONDARY CARRIER // BAND 09', 16, 132, 288);
      sCtx.fillText('FACILITY 09 BLACKBOX RELAY', 16, 158, 288);
      screenTexture.needsUpdate = true;
      screenMat.emissive.setHex(accentHex);
      ledMat.color.setHex(accentHex);
      ledMat.emissive.setHex(accentHex);
      termLight.color.setHex(accentHex);
      termLight.intensity = 2.6;
    };

    const terminal: ProjectEchoTerminalDef = {
      id: 'echo_research_terminal',
      label: 'RESEARCH TERMINAL',
      zone: 'research',
      x: tx,
      y: 1.14,
      z: tz,
      facing: tFacing,
      screenMat,
      screenCanvas,
      screenTexture,
      ledMat,
      light: termLight,
      updateScreen,
      setBlackboxScreen,
    };

    // 2. Three Environmental Investigation Clues (Research Wing, Military Barracks, Power Station)
    const clues: ProjectEchoClueDef[] = [];
    const buildClueProp = (cfg: {
      id: ProjectEchoClueId;
      label: string;
      category: string;
      header: string;
      message: string;
      zone: ZoneId;
      x: number;
      y: number;
      z: number;
      rotY: number;
      folderColor: number;
      accentColor: number;
      teleportPos: { x: number; z: number; yaw: number };
      needsSupportCrate?: boolean;
    }) => {
      if (cfg.needsSupportCrate) {
        addSupportCrate(`crate_${cfg.id}`, cfg.x, cfg.z, 0, cfg.y - 0.02, 0.78, 0.58, true);
      }
      const g = new THREE.Group();
      g.position.set(cfg.x, cfg.y, cfg.z);
      g.rotation.y = cfg.rotY;

      // High-res printed dossier sheet texture tailored to this clue's header & category
      const docCanvas = document.createElement('canvas');
      docCanvas.width = 384;
      docCanvas.height = 480;
      const dCtx = docCanvas.getContext('2d')!;
      dCtx.fillStyle = '#e2dac2';
      dCtx.fillRect(0, 0, 384, 480);
      dCtx.strokeStyle = 'rgba(65,52,38,0.28)';
      dCtx.lineWidth = 8;
      dCtx.strokeRect(4, 4, 376, 472);
      dCtx.fillStyle = '#181e24';
      dCtx.fillRect(20, 20, 344, 44);
      dCtx.fillStyle = `#${cfg.accentColor.toString(16).padStart(6, '0')}`;
      dCtx.fillRect(20, 60, 344, 6);
      dCtx.fillStyle = '#eef4f8';
      dCtx.font = 'bold 17px monospace';
      dCtx.fillText(cfg.category, 30, 48, 324);
      dCtx.fillStyle = '#242a30';
      dCtx.font = 'bold 13px monospace';
      dCtx.fillText(cfg.label, 24, 92, 336);
      dCtx.font = '12px monospace';
      for (let li = 0; li < 9; li++) {
        const ly = 122 + li * 24;
        if (li === 3 || li === 7) {
          dCtx.fillStyle = '#161a1e';
          dCtx.fillRect(24, ly - 10, 210 + (li % 2) * 55, 12);
          dCtx.fillStyle = '#242a30';
        } else {
          dCtx.fillRect(24, ly - 6, 260 + ((li * 37) % 68), 3);
        }
      }
      dCtx.strokeStyle = '#a42620';
      dCtx.lineWidth = 2.5;
      dCtx.strokeRect(210, 392, 146, 36);
      dCtx.fillStyle = '#a42620';
      dCtx.font = 'bold 16px monospace';
      dCtx.fillText('CLASSIFIED', 228, 416);
      const docTex = new THREE.CanvasTexture(docCanvas);
      docTex.colorSpace = THREE.SRGBColorSpace;

      const jacketMat = new THREE.MeshStandardMaterial({ color: cfg.folderColor, roughness: 0.78, metalness: 0.12 });
      // Heavy folder jacket base + raised index tab on upper-left edge
      const binder = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.30), jacketMat);
      binder.position.y = 0.009;
      binder.castShadow = true;
      binder.receiveShadow = true;
      g.add(binder);

      const folderTab = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.045), jacketMat);
      folderTab.position.set(-0.11, 0.010, -0.165);
      g.add(folderTab);

      // Lower offset sheet + top printed report sheet with real thickness
      const underSheet = new THREE.Mesh(
        new THREE.BoxGeometry(0.29, 0.008, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xd2cab2, roughness: 0.88, metalness: 0.0 })
      );
      underSheet.position.set(-0.015, 0.022, 0.006);
      underSheet.rotation.y = -0.06;
      g.add(underSheet);

      const topSheetMat = new THREE.MeshStandardMaterial({
        map: docTex,
        emissive: 0x262218,
        emissiveIntensity: 0.28,
        roughness: 0.84,
        metalness: 0.0,
      });
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.008, 0.23), topSheetMat);
      sheet.position.set(0.012, 0.030, -0.004);
      sheet.rotation.y = 0.07;
      g.add(sheet);

      // Brushed metal clipboard clasp + compact status beacon LED pin
      const steelClasp = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.014, 0.038),
        new THREE.MeshStandardMaterial({ color: 0x7b8590, roughness: 0.34, metalness: 0.82 })
      );
      steelClasp.position.set(0.0, 0.040, -0.105);
      g.add(steelClasp);

      const indicatorMat = new THREE.MeshStandardMaterial({
        color: cfg.accentColor,
        emissive: cfg.accentColor,
        emissiveIntensity: 1.6,
        roughness: 0.3,
      });
      const clip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.016, 10), indicatorMat);
      clip.position.set(0.045, 0.048, -0.105);
      g.add(clip);

      scene.add(g);
      clues.push({
        id: cfg.id,
        label: cfg.label,
        category: cfg.category,
        header: cfg.header,
        message: cfg.message,
        zone: cfg.zone,
        x: cfg.x,
        y: cfg.y + 0.04,
        z: cfg.z,
        teleportPos: cfg.teleportPos,
        indicatorMat,
        mesh: g,
      });
    };

    // Clue 1: Research Wing — Research Document (on the SW lab equipment desk, ~7.2m from terminal)
    buildClueProp({
      id: 'echo_clue_research',
      label: 'RESEARCH DOCUMENT',
      category: 'EXPERIMENT LOG #14-B',
      header: 'RESEARCH DOCUMENT // LOG #14-B',
      message: 'Resonance chamber destabilized at 03:14. Containment telemetry spiked off-scale before the feed cut.',
      zone: 'research',
      x: 12.2,
      y: 0.90,
      z: -14.8,
      rotY: 0.25,
      folderColor: 0x2f434a,
      accentColor: 0x45d8ff,
      teleportPos: { x: 12.2, z: -16.1, yaw: Math.PI },
    });

    // Clue 2: Military Barracks — Personnel Record (on the SE mess table)
    buildClueProp({
      id: 'echo_clue_barracks',
      label: 'PERSONNEL RECORD',
      category: 'MANIFEST // BLACKOUT',
      header: 'PERSONNEL RECORD // CLEARANCE LEVEL 4',
      message: 'Lead Researcher Dr. E. Vance and Security Chief Col. Harrow authorized Project Echo under sealed blackout orders.',
      zone: 'barracks',
      x: 7.8,
      y: 0.82,
      z: -8.35,
      rotY: -0.35,
      folderColor: 0x3b3e30,
      accentColor: 0xf4b242,
      teleportPos: { x: 7.8, z: -9.8, yaw: Math.PI },
    });

    // Clue 3: Underground Power Station — Technical Record (grounded field crate near switchgear)
    buildClueProp({
      id: 'echo_clue_power',
      label: 'TECHNICAL RECORD',
      category: 'GRID SHUTDOWN LOG',
      header: 'TECHNICAL RECORD // BREAKER 03:17',
      message: 'Main grid breaker was tripped manually at 03:17 to sever power to the Echo array and stop a facility-wide cascade.',
      zone: 'power',
      x: -12.6,
      y: 0.86,
      z: -23.0,
      rotY: 0.18,
      folderColor: 0x4a3126,
      accentColor: 0xff8f38,
      teleportPos: { x: -13.9, z: -23.0, yaw: -Math.PI * 0.5 },
      needsSupportCrate: true,
    });

    return { terminal, clues };
  };

  const projectEcho = buildProjectEcho();

  // ============================================================
  // FACILITY TRAPS (ELECTRIC DEFENSE, AUTO TURRETS, ENVIRONMENTAL)
  // ============================================================
  const addTrap = (cfg: {
    id: string;
    kind: TrapKind;
    name: string;
    zone: ZoneId;
    cost: number;
    requiresPower: boolean;
    duration: number;
    cooldown: number;
    consoleX: number;
    consoleZ: number;
    consoleFacing: number;
    hazardMinX: number;
    hazardMaxX: number;
    hazardMinZ: number;
    hazardMaxZ: number;
    centerX: number;
    centerZ: number;
    radius: number;
    damagePerSec: number;
    turretAmmoMax?: number;
  }) => {
    // Trap Activation Console
    const cRoot = new THREE.Group();
    cRoot.position.set(cfg.consoleX, 0, cfg.consoleZ);
    cRoot.rotation.y = cfg.consoleFacing;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.25, 0.42), trimMat);
    ped.position.y = 0.625;
    ped.castShadow = true;
    ped.receiveShadow = true;
    cRoot.add(ped);
    const indMat = new THREE.MeshStandardMaterial({
      color: 0xe6a832,
      emissive: 0xe6a832,
      emissiveIntensity: 2.0,
    });
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.10), indMat);
    ind.position.set(0, 1.15, 0.22);
    cRoot.add(ind);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.4),
      new THREE.MeshBasicMaterial({ map: makeSignTexture(cfg.name, `${cfg.cost} PTS • TRAP`, '#ffaa22') })
    );
    sign.position.set(0, 1.65, 0.12);
    cRoot.add(sign);
    scene.add(cRoot);
    staticSolidMeshes.push(cRoot);
    const cSide = Math.abs(Math.sin(cfg.consoleFacing)) > 0.5;
    const cHx = cSide ? 0.26 : 0.32;
    const cHz = cSide ? 0.32 : 0.26;
    colliders.push({
      minX: cfg.consoleX - cHx,
      maxX: cfg.consoleX + cHx,
      minZ: cfg.consoleZ - cHz,
      maxZ: cfg.consoleZ + cHz,
      kind: 'machine',
      tag: `console_${cfg.id}`,
    });

    const hazardGroup = new THREE.Group();
    let turretHead: THREE.Object3D | undefined;
    const hazardColor =
      cfg.kind === 'reactor_purge' ? 0xff6a1a : cfg.kind === 'auto_turret' ? 0x38f2ff : 0x55e8ff;

    if (cfg.kind === 'auto_turret') {
      hazardGroup.position.set(cfg.centerX, 0, cfg.centerZ);
      const tripod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 1.15, 10), propSteelMat);
      tripod.position.y = 0.575;
      hazardGroup.add(tripod);
      const head = new THREE.Group();
      head.position.set(0, 1.35, 0);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.62), trimMat);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.68, 8), propSteelMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0, 0.52);
      const lens = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x38f2ff })
      );
      lens.position.set(0, 0.14, 0.28);
      head.add(housing, barrel, lens);
      hazardGroup.add(head);
      turretHead = head;
      hazardGroup.visible = true;
      colliders.push({
        minX: cfg.centerX - 0.52,
        maxX: cfg.centerX + 0.52,
        minZ: cfg.centerZ - 0.52,
        maxZ: cfg.centerZ + 0.52,
        kind: 'machine',
        tag: `turret_${cfg.id}`,
      });
    } else if (cfg.kind === 'reactor_purge') {
      hazardGroup.position.set(cfg.centerX, 0.25, cfg.centerZ);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.radius * 0.72, 0.16, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.75 })
      );
      ring.rotation.x = Math.PI / 2;
      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(cfg.radius * 0.45, 0.12, 8, 22),
        new THREE.MeshBasicMaterial({ color: 0xffcc44, transparent: true, opacity: 0.85 })
      );
      ring2.rotation.x = Math.PI / 2;
      ring2.position.y = 0.8;
      hazardGroup.add(ring, ring2);
      hazardGroup.visible = false;
    } else {
      // Electric Corridor / Electric Floor beams
      const sx = Math.max(0.6, cfg.hazardMaxX - cfg.hazardMinX);
      const sz = Math.max(0.6, cfg.hazardMaxZ - cfg.hazardMinZ);
      hazardGroup.position.set(cfg.centerX, 0, cfg.centerZ);
      const beamMat = new THREE.MeshBasicMaterial({ color: 0x55e8ff, transparent: true, opacity: 0.72 });
      const count = cfg.kind === 'electric_floor' ? 1 : 4;
      for (let b = 0; b < count; b++) {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(sx, cfg.kind === 'electric_floor' ? 0.12 : 0.10, sz),
          beamMat
        );
        mesh.position.y = cfg.kind === 'electric_floor' ? 0.08 : 0.55 + b * 0.62;
        hazardGroup.add(mesh);
      }
      hazardGroup.visible = false;
    }
    scene.add(hazardGroup);

    const hazardLight = new THREE.PointLight(hazardColor, 0, 11, 1.6);
    hazardLight.position.set(cfg.centerX, 1.8, cfg.centerZ);
    scene.add(hazardLight);

    traps.push({
      id: cfg.id,
      kind: cfg.kind,
      name: cfg.name,
      zone: cfg.zone,
      cost: cfg.cost,
      requiresPower: cfg.requiresPower,
      duration: cfg.duration,
      cooldown: cfg.cooldown,
      consoleX: cfg.consoleX,
      consoleZ: cfg.consoleZ,
      hazardMinX: cfg.hazardMinX,
      hazardMaxX: cfg.hazardMaxX,
      hazardMinZ: cfg.hazardMinZ,
      hazardMaxZ: cfg.hazardMaxZ,
      centerX: cfg.centerX,
      centerZ: cfg.centerZ,
      radius: cfg.radius,
      damagePerSec: cfg.damagePerSec,
      turretAmmoMax: cfg.turretAmmoMax,
      active: false,
      activeTimer: 0,
      cooldownTimer: 0,
      turretAmmo: cfg.turretAmmoMax,
      turretFireCooldown: 0,
      consoleIndicatorMat: indMat,
      hazardGroup,
      hazardLight,
      turretHead,
    });
  };

  // 1. Electric Defense Trap — Loading Bay / Power Corridor
  addTrap({
    id: 'trap_elec_loading',
    kind: 'electric_corridor',
    name: 'ELECTRIC DEFENSE GRID',
    zone: 'loading',
    cost: 1000,
    requiresPower: true,
    duration: 18,
    cooldown: 22,
    consoleX: -14.2,
    consoleZ: -10.8,
    consoleFacing: 0,
    hazardMinX: -19.0,
    hazardMaxX: -15.0,
    hazardMinZ: -13.6,
    hazardMaxZ: -11.4,
    centerX: -17.0,
    centerZ: -12.5,
    radius: 2.5,
    damagePerSec: 850,
  });
  // 2. Electric Defense Trap — Containment Wing Corridor
  addTrap({
    id: 'trap_elec_containment',
    kind: 'electric_corridor',
    name: 'CONTAINMENT ARC BARRIER',
    zone: 'containment',
    cost: 1000,
    requiresPower: true,
    duration: 18,
    cooldown: 22,
    consoleX: 16.5,
    consoleZ: -33.0,
    consoleFacing: 0,
    hazardMinX: 12.0,
    hazardMaxX: 15.6,
    hazardMinZ: -32.4,
    hazardMaxZ: -29.8,
    centerX: 13.8,
    centerZ: -31.1,
    radius: 2.5,
    damagePerSec: 900,
  });
  // 3. Automated Defense Turret — Military Operations Center
  addTrap({
    id: 'trap_turret_ops',
    kind: 'auto_turret',
    name: 'AUTO DEFENSE TURRET',
    zone: 'ops',
    cost: 1500,
    requiresPower: true,
    duration: 30,
    cooldown: 25,
    consoleX: 12.2,
    consoleZ: 1.8,
    consoleFacing: 0,
    hazardMinX: 12.0,
    hazardMaxX: 15.0,
    hazardMinZ: -2.0,
    hazardMaxZ: 1.0,
    centerX: 13.5,
    centerZ: -0.5,
    radius: 13.5,
    damagePerSec: 210,
    turretAmmoMax: 75,
  });
  // 4. Automated Defense Turret — Maintenance Tunnels
  addTrap({
    id: 'trap_turret_tunnels',
    kind: 'auto_turret',
    name: 'TUNNEL SENTRY TURRET',
    zone: 'tunnels',
    cost: 1500,
    requiresPower: true,
    duration: 30,
    cooldown: 25,
    consoleX: -24.0,
    consoleZ: -37.2,
    consoleFacing: 0,
    hazardMinX: -24.0,
    hazardMaxX: -20.0,
    hazardMinZ: -41.0,
    hazardMaxZ: -37.0,
    centerX: -22.0,
    centerZ: -39.0,
    radius: 14.0,
    damagePerSec: 230,
    turretAmmoMax: 80,
  });
  // 5. Environmental Trap — Research Archives Electrified Flooring (console clear of win_research_east shaft & mezzanine stairs)
  addTrap({
    id: 'trap_floor_archives',
    kind: 'electric_floor',
    name: 'ELECTRIFIED FLOOR GRID',
    zone: 'archives',
    cost: 1250,
    requiresPower: true,
    duration: 20,
    cooldown: 25,
    consoleX: 27.4,
    consoleZ: -14.2,
    consoleFacing: Math.PI,
    hazardMinX: 29.5,
    hazardMaxX: 35.5,
    hazardMinZ: -25.5,
    hazardMaxZ: -19.5,
    centerX: 32.5,
    centerZ: -22.5,
    radius: 4.0,
    damagePerSec: 780,
  });
  // 6. Environmental Trap — Reactor Complex Plasma Purge Hazard (clear of West Maintenance Platform & stairs)
  addTrap({
    id: 'trap_reactor_purge',
    kind: 'reactor_purge',
    name: 'REACTOR PLASMA PURGE',
    zone: 'reactor',
    cost: 1750,
    requiresPower: true,
    duration: 16,
    cooldown: 28,
    consoleX: -4.4,
    consoleZ: -46.6,
    consoleFacing: 0,
    hazardMinX: -5.5,
    hazardMaxX: 5.5,
    hazardMinZ: -48.5,
    hazardMaxZ: -38.5,
    centerX: 0.0,
    centerZ: -43.5,
    radius: 5.4,
    damagePerSec: 1100,
  });

  // ============================================================
  // BUILDABLE PARTS (9 BESPOKE MANUFACTURED COMPONENTS) & 3 WORKBENCHES
  // ============================================================
  const partSteelMat = new THREE.MeshStandardMaterial({ color: 0x454f5a, roughness: 0.34, metalness: 0.78 });
  const partDarkSteelMat = new THREE.MeshStandardMaterial({ color: 0x262c33, roughness: 0.48, metalness: 0.72 });
  const partOliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4a3c, roughness: 0.64, metalness: 0.38 });
  const partCopperMat = new THREE.MeshStandardMaterial({ color: 0xb86d3b, roughness: 0.32, metalness: 0.86 });
  const partBrassMat = new THREE.MeshStandardMaterial({ color: 0xb89a50, roughness: 0.34, metalness: 0.82 });
  const partRubberMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.88, metalness: 0.08 });
  const partCeramicMat = new THREE.MeshStandardMaterial({ color: 0xc8c4b8, roughness: 0.42, metalness: 0.08 });
  const partPcbMat = new THREE.MeshStandardMaterial({ color: 0x1c5238, roughness: 0.46, metalness: 0.25 });
  const partGlassCyanMat = new THREE.MeshStandardMaterial({
    color: 0x62e2ff,
    emissive: 0x145268,
    emissiveIntensity: 0.65,
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.68,
  });
  const partGlassQuartzMat = new THREE.MeshStandardMaterial({
    color: 0xd0a8ff,
    emissive: 0x3b1866,
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.58,
  });

  const addBuildablePart = (
    id: string,
    buildableId: BuildableId,
    partName: string,
    zone: ZoneId,
    x: number,
    y: number,
    z: number,
    colorHex: number,
    baseFloorY = 0,
    addCrateUnder = true
  ) => {
    let finalY = y;
    if (addCrateUnder) {
      const crateH = Math.max(0.50, y - baseFloorY - 0.16);
      addSupportCrate(`crate_${id}`, x, z, baseFloorY, crateH, 0.72, 0.62, true);
      finalY = baseFloorY + crateH + 0.16;
    }
    const g = new THREE.Group();
    g.position.set(x, finalY, z);

    const accentLedMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.85,
      roughness: 0.25,
      metalness: 0.2,
    });

    if (id === 'part_shield_1') {
      // Reinforced Armor Plate: angled steel ballistic plate + bolted ribs + viewport cutout frame
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.06), partSteelMat);
      plate.rotation.x = -0.32;
      plate.position.y = 0.05;
      const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.085), partDarkSteelMat);
      ribL.position.set(-0.15, 0.05, 0.01);
      ribL.rotation.x = -0.32;
      const ribR = ribL.clone();
      ribR.position.x = 0.15;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.07), hazardNosingMat);
      stripe.position.set(0, -0.05, 0.03);
      stripe.rotation.x = -0.32;
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.025, 0.03), accentLedMat);
      led.position.set(0, 0.15, 0.02);
      g.add(plate, ribL, ribR, stripe, led);
    } else if (id === 'part_shield_2') {
      // Viewport Glass Core: titanium bezel housing laminated cyan ballistic glass + corner bolts
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.24, 0.10), partDarkSteelMat);
      frame.position.y = 0.04;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.115), partGlassCyanMat);
      glass.position.y = 0.04;
      const rimGlow = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.12), accentLedMat);
      rimGlow.position.set(0, 0.125, 0);
      g.add(frame, glass, rimGlow);
      for (const bx of [-0.17, 0.17]) {
        for (const by of [-0.05, 0.13]) {
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.125, 6), partBrassMat);
          bolt.rotation.x = Math.PI / 2;
          bolt.position.set(bx, by, 0);
          g.add(bolt);
        }
      }
    } else if (id === 'part_shield_3') {
      // Hydraulic Grip Frame: twin brushed-steel hydraulic pistons + rubberized dual-handle grip
      const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.18), partDarkSteelMat);
      manifold.position.y = -0.02;
      for (const px of [-0.11, 0.11]) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), partSteelMat);
        cyl.position.set(px, 0.10, 0);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 8), partBrassMat);
        rod.position.set(px, 0.22, 0);
        g.add(cyl, rod);
      }
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.28, 10), partRubberMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(0, 0.24, 0);
      const statusBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.024, 0.04), accentLedMat);
      statusBar.position.set(0, 0.01, 0.095);
      g.add(manifold, grip, statusBar);
    } else if (id === 'part_defense_1') {
      // Arc Capacitor Coil: copper-wound induction cylinder + ceramic insulator rings + brass terminals
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.07, 12), partDarkSteelMat);
      base.position.y = -0.05;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.26, 12), partCopperMat);
      core.position.y = 0.09;
      for (const ry of [0.02, 0.10, 0.18]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 8, 14), partCeramicMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = ry;
        g.add(ring);
      }
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.04, 12), partSteelMat);
      cap.position.y = 0.24;
      for (const tx of [-0.06, 0.06]) {
        const term = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.08, 8), partBrassMat);
        term.position.set(tx, 0.28, 0);
        g.add(term);
      }
      const arcCore = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 10), accentLedMat);
      arcCore.position.y = 0.275;
      g.add(base, core, cap, arcCore);
    } else if (id === 'part_defense_2') {
      // Targeting Sensor Array: olive tactical optics housing + twin recessed lenses + laser hood
      const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 0.08, 10), partDarkSteelMat);
      mount.position.y = -0.04;
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.24), partOliveMat);
      housing.position.y = 0.08;
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.28), partDarkSteelMat);
      hood.position.set(0, 0.18, 0.02);
      const lensMain = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12), partGlassCyanMat);
      lensMain.rotation.x = Math.PI / 2;
      lensMain.position.set(-0.06, 0.08, 0.12);
      const lensLaser = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.05, 10), accentLedMat);
      lensLaser.rotation.x = Math.PI / 2;
      lensLaser.position.set(0.08, 0.08, 0.12);
      g.add(mount, housing, hood, lensMain, lensLaser);
    } else if (id === 'part_defense_3') {
      // Stabilizer Tripod Base: central machined hub + 3 angled steel tripod legs + rubber feet
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12), partSteelMat);
      hub.position.y = 0.10;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10), accentLedMat);
      collar.position.y = 0.19;
      g.add(hub, collar);
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3;
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.26, 0.045), partDarkSteelMat);
        leg.position.set(Math.cos(ang) * 0.14, 0.02, Math.sin(ang) * 0.14);
        leg.rotation.z = -Math.cos(ang) * 0.52;
        leg.rotation.x = Math.sin(ang) * 0.52;
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.03, 8), partRubberMat);
        foot.position.set(Math.cos(ang) * 0.21, -0.07, Math.sin(ang) * 0.21);
        g.add(leg, foot);
      }
    } else if (id === 'part_exp_1') {
      // Resonance Emitter Core: ribbed containment cylinder + quartz chamber + plasma filament + brass caps
      const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.07, 12), partBrassMat);
      botCap.position.y = -0.04;
      const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 12), partBrassMat);
      topCap.position.y = 0.25;
      const quartz = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.24, 14), partGlassQuartzMat);
      quartz.position.y = 0.105;
      const filament = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.20, 10), accentLedMat);
      filament.position.y = 0.105;
      g.add(botCap, topCap, quartz, filament);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), partDarkSteelMat);
        strut.position.set(Math.cos(ang) * 0.12, 0.105, Math.sin(ang) * 0.12);
        g.add(strut);
      }
    } else if (id === 'part_exp_2') {
      // Archive Frequency Matrix: slotted aluminum rack module + green PCB daughter cards + diagnostic LED bar
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.26), partSteelMat);
      chassis.position.y = 0.06;
      const face = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.02), partDarkSteelMat);
      face.position.set(0, 0.06, 0.13);
      for (let c = 0; c < 3; c++) {
        const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.22), partPcbMat);
        pcb.position.set(-0.09 + c * 0.09, 0.18, 0);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.025, 0.22), partBrassMat);
        edge.position.set(-0.09 + c * 0.09, 0.255, 0);
        g.add(pcb, edge);
      }
      const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.026, 0.026), accentLedMat);
      ledBar.position.set(0, 0.09, 0.142);
      g.add(chassis, face, ledBar);
    } else {
      // Containment Field Cell (part_exp_3 & fallback): pressurized energy canister + roll-cage + pressure gauge
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.30, 14), partDarkSteelMat);
      tank.position.y = 0.09;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.126, 0.10, 14), accentLedMat);
      band.position.y = 0.09;
      const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.016, 6, 14), partSteelMat);
      topRim.rotation.x = Math.PI / 2;
      topRim.position.y = 0.24;
      const botRim = topRim.clone();
      botRim.position.y = -0.05;
      const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10), partCeramicMat);
      gauge.rotation.x = Math.PI / 2;
      gauge.position.set(0, 0.19, 0.125);
      g.add(tank, band, topRim, botRim, gauge);
    }

    g.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    scene.add(g);
    const light = new THREE.PointLight(colorHex, 2.2, 4.8, 1.8);
    light.position.set(x, finalY + 0.3, z);
    scene.add(light);
    buildableParts.push({ id, buildableId, partName, zone, x, y: finalY, z, collected: false, mesh: g, light });
  };

  // Buildable 1: Ballistic Bio-Shield (3 parts: Lab bench, Loading Bay overlook crate, Barracks crate)
  addBuildablePart('part_shield_1', 'defensive_shield', 'Reinforced Armor Plate', 'lab', 4.35, 1.12, 6.15, 0x38d6f0, 0, false);
  addBuildablePart('part_shield_2', 'defensive_shield', 'Viewport Glass Core', 'loading', -21.5, 2.06, -9.6, 0x38d6f0, 1.40, true);
  addBuildablePart('part_shield_3', 'defensive_shield', 'Hydraulic Grip Frame', 'barracks', 3.4, 0.94, -19.6, 0x38d6f0, 0, true);

  // Buildable 2: Portable Arc-Defense Device (3 parts: Ops overlook crate, Power crate, Tunnels crate)
  addBuildablePart('part_defense_1', 'portable_defense', 'Arc Capacitor Coil', 'ops', 20.6, 2.02, 3.6, 0xffaa2b, 1.35, true);
  addBuildablePart('part_defense_2', 'portable_defense', 'Targeting Sensor Array', 'power', -14.8, 0.94, -26.8, 0xffaa2b, 0, true);
  addBuildablePart('part_defense_3', 'portable_defense', 'Stabilizer Tripod Base', 'tunnels', -31.0, 0.94, -39.0, 0xffaa2b, 0, true);

  // Buildable 3: Experimental Equipment (3 parts: Research crate, Archives crate, Containment crate)
  addBuildablePart('part_exp_1', 'experimental_equipment', 'Resonance Emitter Core', 'research', 15.2, 0.94, -27.8, 0xc05cff, 0, true);
  addBuildablePart('part_exp_2', 'experimental_equipment', 'Archive Frequency Matrix', 'archives', 36.5, 0.94, -26.5, 0xc05cff, 0, true);
  addBuildablePart('part_exp_3', 'experimental_equipment', 'Containment Field Cell', 'containment', 28.5, 0.94, -42.0, 0xc05cff, 0, true);

  // Technical blueprint mat canvas texture shared across all 3 fabrication workbenches
  const makeBlueprintMatTexture = (label: string): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const bx = c.getContext('2d')!;
    bx.fillStyle = '#0e2842';
    bx.fillRect(0, 0, 512, 256);
    bx.strokeStyle = 'rgba(110, 210, 255, 0.22)';
    bx.lineWidth = 1;
    for (let gx = 16; gx < 512; gx += 24) {
      bx.beginPath();
      bx.moveTo(gx, 10);
      bx.lineTo(gx, 246);
      bx.stroke();
    }
    for (let gy = 16; gy < 256; gy += 24) {
      bx.beginPath();
      bx.moveTo(10, gy);
      bx.lineTo(502, gy);
      bx.stroke();
    }
    bx.strokeStyle = '#7ce2ff';
    bx.lineWidth = 2.5;
    bx.strokeRect(12, 12, 488, 232);
    // Schematic assembly diagrams (shield + arc coil + emitter)
    bx.strokeRect(34, 46, 118, 150);
    bx.strokeRect(52, 72, 82, 44);
    bx.beginPath();
    bx.arc(256, 124, 54, 0, Math.PI * 2);
    bx.stroke();
    bx.beginPath();
    bx.arc(256, 124, 24, 0, Math.PI * 2);
    bx.stroke();
    bx.strokeRect(356, 56, 116, 134);
    bx.beginPath();
    bx.moveTo(356, 124);
    bx.lineTo(472, 124);
    bx.stroke();
    bx.fillStyle = '#c8f2ff';
    bx.font = 'bold 16px monospace';
    bx.fillText(`${label} // FABRICATION SCHEMATIC`, 24, 34);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // Buildable Workbenches (3 surface workbenches + 1 Sub-Level Zero XR-9 Prototype Workbench)
  const addWorkbench = (
    id: string,
    label: string,
    zone: ZoneId,
    x: number,
    z: number,
    facing: number,
    baseY = 0,
    isXr9Workbench = false
  ) => {
    const root = new THREE.Group();
    root.position.set(x, baseY, z);
    root.rotation.y = facing;

    // Industrial steel frame: 4 sturdy corner legs + lower tool shelf + heavy wood/steel worktop
    for (const lx of [-0.88, 0.88]) {
      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.90, 0.08), trimMat);
        leg.position.set(lx, 0.45, lz);
        leg.castShadow = true;
        root.add(leg);
      }
    }
    const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.05, 0.74), propSteelMat);
    lowerShelf.position.y = 0.24;
    lowerShelf.receiveShadow = true;
    const worktop = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.88), propSteelMat);
    worktop.position.y = 0.92;
    worktop.castShadow = true;
    worktop.receiveShadow = true;
    const backLip = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 0.05), trimMat);
    backLip.position.set(0, 1.02, -0.42);
    // Tabletop bench vise clamp & spare toolbox on lower shelf
    const viseBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.20), partDarkSteelMat);
    viseBase.position.set(-0.78, 1.01, 0.26);
    const viseJaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.05), redAccentMat);
    viseJaw.position.set(-0.78, 1.06, 0.34);
    const shelfBox = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.24, 0.32), redAccentMat);
    shelfBox.position.set(0.42, 0.39, 0.0);
    root.add(lowerShelf, worktop, backLip, viseBase, viseJaw, shelfBox);

    if (isXr9Workbench) {
      // Sub-Level Zero Chimera-0 diagnostic coil cradle & copper resonance cell charger props
      const cradleBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.24), partDarkSteelMat);
      cradleBase.position.set(0.62, 1.02, -0.18);
      const copperCoilProp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.18, 10),
        new THREE.MeshStandardMaterial({ color: 0xb86d44, roughness: 0.34, metalness: 0.84 })
      );
      copperCoilProp.rotation.z = Math.PI / 2;
      copperCoilProp.position.set(0.62, 1.13, -0.18);
      root.add(cradleBase, copperCoilProp);
    }

    const blueprint = new THREE.Mesh(
      new THREE.PlaneGeometry(1.38, 0.66),
      new THREE.MeshStandardMaterial({
        map: makeBlueprintMatTexture(isXr9Workbench ? 'XR-9 // CHIMERA-0' : label),
        roughness: 0.76,
        metalness: 0.05,
        emissive: 0x0b2236,
        emissiveIntensity: 0.45,
      })
    );
    blueprint.rotation.x = -Math.PI / 2;
    blueprint.position.set(0.08, 0.964, 0.0);
    root.add(blueprint);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 0.48),
      new THREE.MeshBasicMaterial({
        map: makeSignTexture(
          label,
          isXr9Workbench ? 'XR-9 PROTOTYPE ASSEMBLY' : 'WORKBENCH',
          isXr9Workbench ? '#62e2f2' : '#38d6f0'
        ),
      })
    );
    sign.position.set(0, 1.85, 0);
    root.add(sign);
    const light = new THREE.PointLight(isXr9Workbench ? 0x62e2f2 : 0x38d6f0, 3.0, 6.5, 1.7);
    light.position.set(0, 1.7, 0.35);
    root.add(light);
    scene.add(root);
    staticSolidMeshes.push(root);
    const isSide = Math.abs(Math.sin(facing)) > 0.5;
    const hx = isSide ? 0.52 : 1.0;
    const hz = isSide ? 1.0 : 0.52;
    const col: AABB = {
      minX: x - hx,
      maxX: x + hx,
      minZ: z - hz,
      maxZ: z + hz,
      minY: baseY,
      maxY: baseY + 1.2,
      kind: 'machine',
      tag: id,
    };
    colliders.push(col);
    workbenches.push({ id, label, zone, x, y: baseY, z, facing, isXr9Workbench, root, light, collider: col });
  };

  addWorkbench('wb_ops', 'OPS WORKBENCH', 'ops', 13.2, 5.8, Math.PI);
  addWorkbench('wb_containment', 'CONTAINMENT WORKBENCH', 'containment', 25.5, -32.0, 0);
  addWorkbench('wb_reactor', 'REACTOR WORKBENCH', 'reactor', 8.6, -45.5, -Math.PI / 2);
  // Sub-Level Zero Prototype Workbench (Research Operations south wall at Y = -8.0m, clear of archway & desk)
  addWorkbench('wb_sublevel_zero', 'SUB-LEVEL WORKBENCH', 'sublevel_zero', 33.6, -79.85, Math.PI, -8.0, true);

  // ============================================================
  // STAGE 3: ROOM-BY-ROOM ENVIRONMENTAL STORYTELLING PROPS
  // Grounded, zero-overlap architectural props tailored per sector
  // ============================================================
  const screenBlueMat = new THREE.MeshStandardMaterial({
    color: 0x38c8ff,
    emissive: 0x1888cc,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const screenAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffaa33,
    emissive: 0xd96814,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const screenGreenMat = new THREE.MeshStandardMaterial({
    color: 0x38e888,
    emissive: 0x169952,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const conduitMat = new THREE.MeshStandardMaterial({
    color: 0x454e59,
    roughness: 0.45,
    metalness: 0.78,
  });

  // Compact workstation / control console (can rest on ground or elevated platforms)
  const addWorkstation = (
    id: string,
    x: number,
    baseY: number,
    z: number,
    facing: number,
    screenMat: THREE.MeshStandardMaterial,
    solid = true
  ) => {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = facing;

    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.88, 0.62), propSteelMat);
    desk.position.y = 0.44;
    desk.castShadow = true;
    desk.receiveShadow = true;
    g.add(desk);

    const monitorL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.06), trimMat);
    monitorL.position.set(-0.28, 1.09, -0.14);
    monitorL.rotation.y = 0.12;
    const scrL = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.25), screenMat);
    scrL.position.set(0, 0, 0.035);
    monitorL.add(scrL);

    const monitorR = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.06), trimMat);
    monitorR.position.set(0.28, 1.09, -0.14);
    monitorR.rotation.y = -0.12;
    const scrR = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.25), screenMat);
    scrR.position.set(0, 0, 0.035);
    monitorR.add(scrR);

    // Grounded monitor stands & pedestals resting flush on desk surface (y = 0.88)
    for (const sx of [-0.28, 0.28]) {
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.05), trimMat);
      neck.position.set(sx, 0.93, -0.14);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.14), trimMat);
      base.position.set(sx, 0.892, -0.13);
      g.add(neck, base);
    }

    // Centered mechanical keyboard resting naturally in front of monitors
    const kb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.14), trimMat);
    kb.position.set(0, 0.895, 0.14);
    kb.rotation.x = 0.08;

    g.add(monitorL, monitorR, kb);
    scene.add(g);
    const isSide = Math.abs(Math.sin(facing)) > 0.5;
    const hx = isSide ? 0.34 : 0.70;
    const hz = isSide ? 0.70 : 0.34;
    supportSurfaces.push({
      id,
      minX: x - hx,
      maxX: x + hx,
      minZ: z - hz,
      maxZ: z + hz,
      topY: baseY + 0.88,
    });
    if (solid) {
      staticSolidMeshes.push(g);
      colliders.push({
        minX: x - hx,
        maxX: x + hx,
        minZ: z - hz,
        maxZ: z + hz,
        minY: baseY,
        maxY: baseY + 1.28,
        kind: 'prop',
        tag: id,
      });
    }
  };

  // Industrial steel locker bank / archive cabinet
  const addLockerBank = (id: string, x: number, baseY: number, z: number, facing: number, width = 1.6, height = 2.05, solid = true) => {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = facing;

    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.54), propSteelMat);
    body.position.y = height * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const bays = Math.max(2, Math.round(width / 0.52));
    for (let i = 0; i < bays; i++) {
      const bx = -width * 0.5 + (i + 0.5) * (width / bays);
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.04), trimMat);
      vent.position.set(bx, height - 0.28, 0.27);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.05), hazardNosingMat);
      handle.position.set(bx + 0.12, height * 0.52, 0.28);
      g.add(vent, handle);
    }
    scene.add(g);
    if (solid) {
      staticSolidMeshes.push(g);
      const isSide = Math.abs(Math.sin(facing)) > 0.5;
      const hx = isSide ? 0.30 : width * 0.52;
      const hz = isSide ? width * 0.52 : 0.30;
      colliders.push({
        minX: x - hx,
        maxX: x + hx,
        minZ: z - hz,
        maxZ: z + hz,
        minY: baseY,
        maxY: baseY + height,
        kind: 'prop',
        tag: id,
      });
    }
  };

  // Overhead / wall-mounted industrial conduit pipe (visual only, non-blocking)
  const addConduitPipe = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, radius = 0.09) => {
    const p1 = new THREE.Vector3(x1, y1, z1);
    const p2 = new THREE.Vector3(x2, y2, z2);
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.1) return;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), conduitMat);
    pipe.position.copy(p1).add(p2).multiplyScalar(0.5);
    pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    scene.add(pipe);
  };

  // Wall-mounted Cold-War industrial enamel identification plate with physical steel backing frame
  const addWallSign = (x: number, y: number, z: number, facing: number, title: string, sub: string, accentHex: string) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = facing;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.64, 0.036), trimMat);
    frame.position.set(0, 0, -0.018);
    group.add(frame);

    const tex = makeSignTexture(title, sub, accentHex);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 0.58),
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.28,
        roughness: 0.52,
        metalness: 0.24,
      })
    );
    sign.position.set(0, 0, 0.004);
    group.add(sign);
    scene.add(group);
  };

  // ============================================================
  // ENVIRONMENTAL STORYTELLING PROP BUILDERS (ZERO POINT LIGHTS)
  // Decorative props never show interact prompts and stay grounded.
  // ============================================================
  const addFloorMarking = (x: number, z: number, sx: number, sz: number, colorHex: number, opacity = 0.42, baseY = 0) => {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const border = 0.14;
    const makeBar = (bx: number, bz: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(bx, baseY + 0.018, bz);
      scene.add(m);
    };
    makeBar(x, z - sz * 0.5, sx, border);
    makeBar(x, z + sz * 0.5, sx, border);
    makeBar(x - sx * 0.5, z, border, sz);
    makeBar(x + sx * 0.5, z, border, sz);
  };

  const addLabEquipmentDesk = (id: string, x: number, z: number, facing: number, solid = true) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const top = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.08, 0.78), propSteelMat);
    top.position.y = 0.86;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    for (const lx of [-0.78, 0.78]) {
      for (const lz of [-0.32, 0.32]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.84, 0.07), trimMat);
        leg.position.set(lx, 0.42, lz);
        g.add(leg);
      }
    }

    // Scientific specimen jars & centrifuge/microscope silhouette
    const jarMat = new THREE.MeshStandardMaterial({
      color: 0x58d8f0,
      emissive: 0x104455,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      transparent: true,
      opacity: 0.72,
    });
    for (const jx of [-0.55, -0.35, -0.18]) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 8), jarMat);
      jar.position.set(jx, 1.01, -0.12);
      g.add(jar);
    }
    const scopeBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.22), trimMat);
    scopeBase.position.set(0.56, 0.94, -0.10);
    const scopeArm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.32, 8), propSteelMat);
    scopeArm.position.set(0.56, 1.12, -0.14);
    scopeArm.rotation.x = 0.22;
    g.add(scopeBase, scopeArm);

    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.30, 0.06), trimMat);
    monitor.position.set(0.02, 1.10, -0.22);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.23), screenBlueMat);
    scr.position.z = 0.034;
    monitor.add(scr);
    const monNeck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.05), trimMat);
    monNeck.position.set(0.02, 0.945, -0.22);
    const monBase = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.024, 0.14), trimMat);
    monBase.position.set(0.02, 0.912, -0.21);
    const labKb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.028, 0.14), trimMat);
    labKb.position.set(0.02, 0.914, 0.08);
    labKb.rotation.x = 0.08;
    g.add(monitor, monNeck, monBase, labKb);

    scene.add(g);
    const isSide = Math.abs(Math.sin(facing)) > 0.5;
    const hx = isSide ? 0.44 : 0.92;
    const hz = isSide ? 0.92 : 0.44;
    supportSurfaces.push({ id, minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, topY: 0.9 });
    if (solid) {
      staticSolidMeshes.push(g);
      colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: 0, maxY: 1.25, kind: 'prop', tag: id });
    }
  };

  const addMessTable = (id: string, x: number, z: number, facing: number, solid = true) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.85), woodMat);
    top.position.y = 0.78;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    for (const lx of [-0.78, 0.78]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.72), trimMat);
      leg.position.set(lx, 0.38, 0);
      // Grounded horizontal bench support crossbars connecting legs to attached benches
      const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 1.48), trimMat);
      crossBar.position.set(lx, 0.39, 0);
      g.add(leg, crossBar);
    }
    // Attached mess benches
    for (const bz of [-0.62, 0.62]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 0.26), propSteelMat);
      bench.position.set(0, 0.44, bz);
      g.add(bench);
    }
    // Abandoned metal ration trays
    for (const tx of [-0.45, 0.35]) {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.025, 0.24), propSteelMat);
      tray.position.set(tx, 0.835, tx > 0 ? 0.14 : -0.12);
      g.add(tray);
    }
    scene.add(g);
    if (solid) {
      staticSolidMeshes.push(g);
      const isSide = Math.abs(Math.sin(facing)) > 0.5;
      const hx = isSide ? 0.78 : 0.98;
      const hz = isSide ? 0.98 : 0.78;
      colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: 0, maxY: 0.9, kind: 'prop', tag: id });
    }
  };

  const addShelvingRack = (
    id: string,
    x: number,
    z: number,
    facing: number,
    width = 2.4,
    height = 2.25,
    solid = true,
    baseY = 0
  ) => {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = facing;

    for (const px of [-width * 0.48, width * 0.48]) {
      for (const pz of [-0.30, 0.30]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, height, 0.07), trimMat);
        post.position.set(px, height * 0.5, pz);
        g.add(post);
      }
    }
    const levels = [0.42, 1.08, 1.72, height - 0.06];
    for (let li = 0; li < levels.length; li++) {
      const sy = levels[li];
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(width, 0.06, 0.66), propSteelMat);
      shelf.position.y = sy;
      shelf.receiveShadow = true;
      g.add(shelf);
      if (li < levels.length - 1) {
        const boxCount = Math.max(2, Math.floor(width / 0.75));
        for (let bi = 0; bi < boxCount; bi++) {
          const bx = -width * 0.36 + (bi / Math.max(1, boxCount - 1)) * (width * 0.72);
          const bh = 0.32 + ((li + bi) % 2) * 0.12;
          const crate = new THREE.Mesh(
            new THREE.BoxGeometry(0.46, bh, 0.44),
            (li + bi) % 2 === 0 ? woodMat : propSteelMat
          );
          crate.position.set(bx, sy + 0.03 + bh * 0.5, 0);
          g.add(crate);
        }
      }
    }
    scene.add(g);
    if (solid) {
      staticSolidMeshes.push(g);
      const isSide = Math.abs(Math.sin(facing)) > 0.5;
      const hx = isSide ? 0.38 : width * 0.52;
      const hz = isSide ? width * 0.52 : 0.38;
      colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: baseY, maxY: baseY + height, kind: 'prop', tag: id });
    }
  };

  const addBarrelCluster = (id: string, x: number, z: number, colorHex = 0x9b3b24, solid = true) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const drumMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62, metalness: 0.45 });
    const offsets: Array<[number, number]> = [
      [-0.32, -0.22],
      [0.34, -0.18],
      [0.02, 0.34],
    ];
    for (const [ox, oz] of offsets) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.92, 10), drumMat);
      drum.position.set(ox, 0.46, oz);
      drum.castShadow = true;
      drum.receiveShadow = true;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.10, 10), hazardNosingMat);
      band.position.set(ox, 0.62, oz);
      g.add(drum, band);
    }
    scene.add(g);
    if (solid) {
      staticSolidMeshes.push(g);
      colliders.push({ minX: x - 0.68, maxX: x + 0.68, minZ: z - 0.66, maxZ: z + 0.66, minY: 0, maxY: 0.96, kind: 'prop', tag: id });
    }
  };

  const addElectricalCabinet = (id: string, x: number, z: number, facing: number, solid = true, baseY = 0) => {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = facing;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.56), trimMat);
    cab.position.y = 1.025;
    cab.castShadow = true;
    cab.receiveShadow = true;
    g.add(cab);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.05), propSteelMat);
    panel.position.set(0, 1.38, 0.28);
    g.add(panel);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.10, 0.04), hazardNosingMat);
    stripe.position.set(0, 0.82, 0.285);
    g.add(stripe);

    const ledG = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.04), screenGreenMat);
    ledG.position.set(-0.24, 1.60, 0.31);
    const ledA = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.04), screenAmberMat);
    ledA.position.set(-0.08, 1.60, 0.31);
    g.add(ledG, ledA);

    scene.add(g);
    if (solid) {
      staticSolidMeshes.push(g);
      const isSide = Math.abs(Math.sin(facing)) > 0.5;
      const hx = isSide ? 0.34 : 0.62;
      const hz = isSide ? 0.62 : 0.34;
      colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: baseY, maxY: baseY + 2.05, kind: 'prop', tag: id });
    }
  };

  const addMedicalGurney = (id: string, x: number, z: number, facing: number, solid = true) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.08, 0.78), propSteelMat);
    frame.position.y = 0.78;
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(1.86, 0.11, 0.70),
      new THREE.MeshStandardMaterial({ color: 0x3a4854, roughness: 0.78, metalness: 0.1 })
    );
    pad.position.y = 0.875;
    g.add(frame, pad);
    for (const lx of [-0.82, 0.82]) {
      for (const lz of [-0.30, 0.30]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.76, 0.06), trimMat);
        leg.position.set(lx, 0.38, lz);
        g.add(leg);
      }
    }
    scene.add(g);
    if (solid) {
      staticSolidMeshes.push(g);
      const isSide = Math.abs(Math.sin(facing)) > 0.5;
      const hx = isSide ? 0.44 : 1.02;
      const hz = isSide ? 1.02 : 0.44;
      colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: 0, maxY: 0.96, kind: 'prop', tag: id });
    }
  };

  const addCargoPalletStack = (id: string, x: number, z: number, facing = 0, solid = true) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 1.25), woodMat);
    pallet.position.y = 0.07;
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.68), propSteelMat);
    c1.position.set(-0.34, 0.50, -0.18);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.66), woodMat);
    c2.position.set(0.36, 0.46, 0.14);
    const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.52, 0.58), propSteelMat);
    c3.position.set(-0.18, 1.12, -0.08);
    g.add(pallet, c1, c2, c3);
    scene.add(g);
    if (solid) {
      staticSolidMeshes.push(g);
      const isSide = Math.abs(Math.sin(facing)) > 0.5;
      const hx = isSide ? 0.68 : 0.82;
      const hz = isSide ? 0.82 : 0.68;
      colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: 0, maxY: 1.4, kind: 'prop', tag: id });
    }
  };

  const addSandbagWall = (id: string, x: number, z: number, facing: number, length = 3.2) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x6f6753, roughness: 0.94, metalness: 0.04 });
    const cols = Math.max(3, Math.round(length / 0.65));
    for (let row = 0; row < 3; row++) {
      for (let c = 0; c < cols; c++) {
        const bx = -length * 0.5 + (c + 0.5) * (length / cols) + (row % 2 === 1 ? 0.10 : 0);
        const bag = new THREE.Mesh(new THREE.BoxGeometry(length / cols - 0.04, 0.24, 0.48), bagMat);
        bag.position.set(bx, 0.12 + row * 0.23, 0);
        bag.castShadow = true;
        bag.receiveShadow = true;
        g.add(bag);
      }
    }
    scene.add(g);
    staticSolidMeshes.push(g);
    const isSide = Math.abs(Math.sin(facing)) > 0.5;
    const hx = isSide ? 0.30 : length * 0.52;
    const hz = isSide ? length * 0.52 : 0.30;
    colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: 0, maxY: 0.85, kind: 'prop', tag: id });
  };

  // 1. Starting Lab: monitor rigs, keyboards & specimen equipment aligned along long working edges of lab benches
  // West bench (-4.6, -3.8, 2.2 x 0.96 x 1.0): keyboard in front of the aligned CRT oscilloscope bank
  const labKbWest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.15), trimMat);
  labKbWest.position.set(-4.6, 0.975, -3.52);
  labKbWest.rotation.x = 0.08;
  scene.add(labKbWest);
  // East bench (3.8, 6.15, 2.2 x 0.96 x 0.95): grounded monitor with stand + keyboard facing -Z into room
  const labMon2 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.36, 0.08), trimMat);
  labMon2.position.set(3.15, 1.21, 6.38);
  const labScr2 = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.26), screenGreenMat);
  labScr2.rotation.y = Math.PI;
  labScr2.position.z = -0.045;
  labMon2.add(labScr2);
  const labMon2Neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.05), trimMat);
  labMon2Neck.position.set(3.15, 1.01, 6.38);
  const labMon2Base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.15), trimMat);
  labMon2Base.position.set(3.15, 0.972, 6.36);
  const labKbEast = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.028, 0.14), trimMat);
  labKbEast.position.set(3.15, 0.974, 6.04);
  labKbEast.rotation.x = -0.08;
  scene.add(labMon2, labMon2Neck, labMon2Base, labKbEast);
  addElectricalCabinet('lab_biomonitor_ne', 5.85, -6.35, 0, true);
  addFloorMarking(0, -1.2, 4.4, 3.2, 0x38c8ff, 0.32);
  addConduitPipe(-6.6, 3.85, -6.5, 6.6, 3.85, -6.5, 0.08);
  addWallSign(-3.6, 2.7, -6.72, 0, 'SECTOR 01 — LAB', 'BIO-CONTAINMENT ENTRY', '#58b8ff');

  // 2. Military Barracks: tactical lockers, mess table & gear rack (keeping doorways & window aisles clear)
  addLockerBank('locker_barracks_nw', -8.2, 0, -20.35, 0, 1.4, 2.05, true);
  addLockerBank('locker_barracks_ne', 8.2, 0, -20.35, 0, 1.4, 2.05, true);
  addMessTable('barracks_mess_se', 7.8, -8.35, Math.PI, true);
  addLockerBank('locker_barracks_sw', -3.6, 0, -7.55, Math.PI, 1.4, 2.05, true);
  addFloorMarking(0, -13.5, 5.2, 9.5, 0x6cb8ff, 0.26);
  addWallSign(3.2, 2.65, -7.28, Math.PI, 'MILITARY BARRACKS', 'QUARTERS & MESS HALL', '#6cb8ff');

  // 3. Underground Loading Bay: freight shelving, banded cargo containers, pallet stacks, drum cluster & floor bay markings
  const addLoadingContainer = (x: number, z: number, w: number, h: number, d: number, mat: THREE.Material, id: string) => {
    addPropBox(x, h * 0.5 + 0.08, z, w, h, d, mat, true, id);
    const skid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06), trimMat);
    skid.position.set(x, 0.04, z);
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.08, h + 0.04, d + 0.04), trimMat);
    strapL.position.set(x - w * 0.34, h * 0.5 + 0.08, z);
    const strapR = strapL.clone();
    strapR.position.x = x + w * 0.34;
    scene.add(skid, strapL, strapR);
  };
  addLoadingContainer(-22.2, 5.2, 1.9, 1.22, 1.4, propSteelMat, 'loading_cargo_sw');
  addLoadingContainer(-20.0, 5.4, 1.3, 0.84, 1.2, woodMat, 'loading_crate_sw2');
  addShelvingRack('loading_rack_e', -7.7, -4.2, -Math.PI / 2, 2.8, 2.25, true);
  addCargoPalletStack('loading_pallet_ne', -10.9, -7.4, Math.PI / 2, true);
  addBarrelCluster('loading_drums_s', -18.0, 5.4, 0x8f3e24, true);
  addFloorMarking(-14.5, -2.5, 6.2, 7.8, 0xe6a832, 0.34);
  addConduitPipe(-23.2, 3.75, -12.0, -23.2, 3.75, 6.0, 0.12);
  addConduitPipe(-10.5, 3.75, -12.0, -10.5, 3.75, 6.0, 0.12);
  // Phase 6.7.18 Addendum: Relocated off door_loading_service (-24, 2.2) onto solid Loading Bay west wall at z=5.4
  addWallSign(-23.72, 2.75, 5.4, Math.PI / 2, 'LOADING BAY', 'FREIGHT & LOGISTICS', '#6cb8ff');

  // 4. Military Operations Center: command consoles, central tactical briefing table (in interiorDesign.ts) & comms rack
  addWorkstation('ops_cmd_console_n', 22.2, 1.35, 1.8, -Math.PI / 2, screenBlueMat, true);
  addWorkstation('ops_cmd_console_s', 22.2, 1.35, 5.2, -Math.PI / 2, screenGreenMat, true);
  addLockerBank('locker_ops_sw', 12.6, 0, -12.35, 0, 1.6, 2.05, true);
  addElectricalCabinet('ops_comms_sw', 10.2, 6.2, Math.PI, true);
  addFloorMarking(16.5, -7.2, 4.2, 3.0, 0x6cb8ff, 0.32);
  addWallSign(23.72, 3.52, 3.4, -Math.PI / 2, 'MILITARY OPS', 'TACTICAL COMMAND DECK', '#6cb8ff');

  // 5. Underground Power Station: high-voltage conduits, transformer, switchgear & coolant drums
  addConduitPipe(-17.0, 2.2, -20.5, -17.0, 4.1, -20.5, 0.14);
  addConduitPipe(-17.0, 2.2, -25.0, -17.0, 4.1, -25.0, 0.14);
  addConduitPipe(-23.4, 3.75, -24.5, -17.0, 3.75, -24.5, 0.10);
  addLockerBank('power_transformer_sw', -23.35, 0, -20.5, Math.PI / 2, 1.3, 2.1, true);
  addElectricalCabinet('power_switchgear_e', -10.65, -22.2, -Math.PI / 2, true);
  addBarrelCluster('power_coolant_ne', -14.6, -30.25, 0xc27b1a, true);
  addFloorMarking(-17.0, -22.75, 4.2, 7.6, 0xffaa2b, 0.38);
  addWallSign(-10.28, 2.75, -22.5, -Math.PI / 2, 'POWER STATION', 'HIGH VOLTAGE TURBINES', '#ffaa38');

  // 6. Research Wing: laboratory equipment desk, medical examination gurney & clean-room markings
  addWorkstation('research_console_e', 23.2, 0, -19.0, -Math.PI / 2, screenBlueMat, true);
  addLabEquipmentDesk('research_lab_desk_sw', 12.2, -14.8, Math.PI, true);
  addMedicalGurney('research_gurney_ne', 22.6, -26.4, Math.PI / 2, true);
  addFloorMarking(15.2, -22.25, 3.0, 7.4, 0x6beeff, 0.32);
  addConduitPipe(15.2, 3.05, -20.0, 15.2, 4.15, -20.0, 0.11);
  addConduitPipe(15.2, 3.05, -24.5, 15.2, 4.15, -24.5, 0.11);
  addWallSign(17.0, 2.85, -13.28, Math.PI, 'RESEARCH WING', 'BIO-LAB DIVISION', '#a8ecff');

  // 7. Research Archives: archive cabinets, shelving rows, catalog desk & illuminated mezzanine terminals
  addLockerBank('archive_rack_nw', 25.4, 0, -30.35, 0, 1.8, 2.35, true);
  addLockerBank('archive_rack_ne', 37.8, 0, -30.35, 0, 1.8, 2.35, true);
  addShelvingRack('archive_shelf_w', 25.6, -26.5, Math.PI / 2, 2.6, 2.3, true);
  addShelvingRack('archive_shelf_e', 38.8, -26.5, -Math.PI / 2, 2.6, 2.3, true);
  addLabEquipmentDesk('archive_catalog_sw', 30.0, -13.9, Math.PI, true);
  addWorkstation('archive_mezz_desk_1', 38.4, 1.50, -14.8, -Math.PI / 2, screenBlueMat, true);
  addWorkstation('archive_mezz_desk_2', 34.4, 1.50, -14.4, Math.PI, screenGreenMat, true);
  addWallSign(39.72, 2.85, -16.0, -Math.PI / 2, 'RESEARCH ARCHIVES', 'CLASSIFIED MEZZANINE', '#b0f0ff');

  // 8. Containment Wing: specimen pods, quarantine gurney, bio-analysis desk & biohazard drums
  addContainmentTube(31.8, -44.8, 'containment_pod_ne1');
  addContainmentTube(31.8, -33.6, 'containment_pod_se1');
  addMedicalGurney('containment_gurney_n', 23.5, -43.5, 0, true);
  addLabEquipmentDesk('containment_desk_se', 25.0, -46.15, 0, true);
  // Phase 6.7.18 Addendum: Relocated clear of win_containment_east (34, -39.0) inward landing
  addBarrelCluster('containment_drums_e', 32.8, -36.2, 0x3b8c6e, true);
  addFloorMarking(23.5, -40.0, 7.0, 5.2, 0x6beeff, 0.30);
  addWorkstation('containment_obs_console_1', 11.4, 1.60, -36.8, Math.PI / 2, screenBlueMat, true);
  addWorkstation('containment_obs_console_2', 13.8, 1.60, -35.2, Math.PI, screenAmberMat, true);
  addWallSign(22.0, 2.85, -46.72, 0, 'CONTAINMENT WING', 'LEVEL 4 QUARANTINE', '#a8ecff');
  addWallSign(29.1, 3.45, -46.72, 0, 'SUB-LEVEL ZERO', 'CONTAINMENT CELL A — SUBJECT 04', '#8be8ff');
  addWallSign(13.5, 3.45, -46.72, 0, 'SUB-LEVEL ZERO', 'CONTAINMENT CELL B — SUBJECT 07', '#8be8ff');

  // 9. Maintenance Tunnels: coolant pipelines, utility shelving, junction cabinet & drum cluster
  addConduitPipe(-35.4, 3.65, -31.6, -10.6, 3.65, -31.6, 0.13);
  addConduitPipe(-35.4, 3.30, -31.6, -10.6, 3.30, -31.6, 0.10);
  addConduitPipe(-35.4, 3.65, -46.4, -10.6, 3.65, -46.4, 0.13);
  addLockerBank('tunnel_junction_nw', -35.35, 0, -33.2, Math.PI / 2, 1.4, 2.0, true);
  addShelvingRack('tunnel_shelf_se', -14.0, -46.2, 0, 2.4, 2.15, true);
  addElectricalCabinet('tunnel_breaker_n', -28.5, -46.2, 0, true);
  addBarrelCluster('tunnel_drums_sw', -34.4, -44.8, 0xb86820, true);
  addWallSign(-23.0, 2.75, -31.28, Math.PI, 'MAINT. TUNNELS', 'COOLANT CONDUIT ACCESS', '#ffaa38');

  // 10. Central Testing Chamber: telemetry consoles, reactor exclusion markings & overhead conduits
  addWorkstation('testing_telemetry_nw', -8.4, 0, -34.2, Math.PI / 2, screenBlueMat, true);
  addWorkstation('testing_telemetry_se', 8.4, 0, -30.5, -Math.PI / 2, screenGreenMat, true);
  addFloorMarking(0, -28.0, 5.2, 5.2, 0x38e2ff, 0.42);
  addConduitPipe(-9.5, 3.85, -28.0, 9.5, 3.85, -28.0, 0.10);
  addWallSign(0, 3.15, -21.28, Math.PI, 'TESTING CHAMBER', 'OVERCLOCK PROTOTYPE BAY', '#8be8ff');

  // 11. Reactor Complex: control consoles, coolant switchgear cabinets & radiation exclusion floor ring
  addWorkstation('reactor_ctrl_west', -8.3, 1.50, -51.4, 0, screenAmberMat, true);
  addWorkstation('reactor_ctrl_east', 8.3, 1.50, -51.4, 0, screenAmberMat, true);
  // Phase 6.7.18 Addendum: Relocated off stairs_reactor_west_south (-9.4..-6.6, -46.8..-44.2) onto solid south wall symmetrical with reactor_cab_se
  addElectricalCabinet('reactor_cab_sw', -8.8, -37.8, Math.PI, true);
  addElectricalCabinet('reactor_cab_se', 8.4, -37.8, Math.PI, true);
  addFloorMarking(0, -43.5, 5.4, 5.4, 0xff8822, 0.45);
  addConduitPipe(-1.2, 3.6, -43.5, -9.6, 3.6, -43.5, 0.14);
  addConduitPipe(1.2, 3.6, -43.5, 9.6, 3.6, -43.5, 0.14);
  addWallSign(-7.6, 2.95, -52.72, 0, 'REACTOR CONTROL W', 'CORE PRESSURE MONITOR', '#ff9e38');
  addWallSign(7.6, 2.95, -52.72, 0, 'REACTOR CONTROL E', 'THERMAL OUTPUT MONITOR', '#ff9e38');

  // ============================================================
  // ATMOSPHERIC FACILITY VISUAL POLISH
  // Retro-industrial CRT/waveform monitor banks, analog dial/gauge panels,
  // bundled overhead/floor cables, industrial switchboards, and moody light pools.
  // All props sit flush against walls, on existing benches, or overhead/floor
  // so existing layouts, doorways, colliders, and zombie navgrid stay intact.
  // ============================================================
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.85, metalness: 0.15 });
  const rustPanelMat = new THREE.MeshStandardMaterial({ color: 0x4b352a, roughness: 0.88, metalness: 0.35 });
  const crtTexGreen = makeWaveformCrtTexture('#3ef07e', '#071910', 'OSCILLOSCOPE // 01', 'sine');
  const crtTexAmber = makeWaveformCrtTexture('#ffad3b', '#1a1106', 'TELEMETRY // GRID', 'pulse');
  const crtTexCyan = makeWaveformCrtTexture('#48e6ff', '#07161e', 'SPECTRAL // CORE', 'bars');
  const crtTexStatic = makeWaveformCrtTexture('#88f5b0', '#091812', 'CARRIER // LOST', 'static');
  const gaugeTexAmber = makeAnalogGaugePanelTexture('#ff9e32', '#262422');
  const gaugeTexGreen = makeAnalogGaugePanelTexture('#42e880', '#232a27');
  const gaugeTexCyan = makeAnalogGaugePanelTexture('#4ce0ff', '#212930');

  const makeCrtScreenMat = (tex: THREE.CanvasTexture, emHex: number) =>
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: emHex,
      emissiveMap: tex,
      emissiveIntensity: 0.95,
      roughness: 0.25,
      metalness: 0.1,
    });

  const crtMatGreen = makeCrtScreenMat(crtTexGreen, 0x3ef07e);
  const crtMatAmber = makeCrtScreenMat(crtTexAmber, 0xffad3b);
  const crtMatCyan = makeCrtScreenMat(crtTexCyan, 0x48e6ff);
  const crtMatStatic = makeCrtScreenMat(crtTexStatic, 0x58d888);

  const addCrtMonitorBank = (
    x: number,
    y: number,
    z: number,
    facing: number,
    mats: THREE.MeshStandardMaterial[],
    lightColor: number | null = null
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = facing;
    const count = mats.length;
    const spacing = 0.62;
    const rackW = count * spacing + 0.16;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.08, 0.44), trimMat);
    g.add(shelf);

    for (let i = 0; i < count; i++) {
      const mx = (i - (count - 1) * 0.5) * spacing;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.40, 0.36), propSteelMat);
      body.position.set(mx, 0.24, -0.02);
      g.add(body);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.30), mats[i]);
      scr.position.set(mx, 0.25, 0.165);
      g.add(scr);
    }

    if (lightColor !== null) {
      const pt = new THREE.PointLight(lightColor, 1.5, 4.6, 1.8);
      pt.position.set(0, 0.3, 0.45);
      g.add(pt);
    }
    scene.add(g);
  };

  const addAnalogRackPanel = (
    x: number,
    z: number,
    facing: number,
    tex: THREE.CanvasTexture,
    emHex: number,
    height = 2.05
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.02, height, 0.34), rustPanelMat);
    cab.position.y = height * 0.5;
    cab.castShadow = true;
    cab.receiveShadow = true;
    g.add(cab);

    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: emHex,
      emissiveMap: tex,
      emissiveIntensity: 0.42,
      roughness: 0.45,
      metalness: 0.35,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.92, height - 0.14), faceMat);
    face.position.set(0, height * 0.5, 0.175);
    g.add(face);
    scene.add(g);
  };

  const addCableBundle = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    sag = 0.42,
    strands = 3,
    radius = 0.026
  ) => {
    for (let s = 0; s < strands; s++) {
      const spread = (s - (strands - 1) * 0.5) * 0.07;
      const p0 = new THREE.Vector3(x1 + spread, y1, z1 + spread * 0.5);
      const p2 = new THREE.Vector3(x2 + spread, y2, z2 + spread * 0.5);
      const mid = p0.clone().add(p2).multiplyScalar(0.5);
      mid.y -= sag + s * 0.05;
      const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 6, false), cableMat);
      scene.add(tube);
    }
  };

  const addFloorCableRun = (pts: Array<[number, number]>, radius = 0.022) => {
    if (pts.length < 2) return;
    const vecs = pts.map(([x, z]) => new THREE.Vector3(x, 0.025, z));
    const curve = new THREE.CatmullRomCurve3(vecs);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 5, false), cableMat);
    scene.add(tube);
  };

  const addMoodPoolCone = (x: number, z: number, colorHex: number, opacity = 0.032) => {
    // Physically mounted ceiling canopy + suspension conduit stem down to pendant shade
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 10), trimMat);
    canopy.position.set(x, WALL_H - 0.03, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), trimMat);
    stem.position.set(x, WALL_H - 0.24, z);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 10, 1, true), trimMat);
    shade.position.set(x, WALL_H - 0.52, z);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.35, 3.1, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    cone.position.set(x, WALL_H - 2.15, z);
    scene.add(canopy, stem, shade, cone);
  };

  // Starting Laboratory: CRT oscilloscope unit aligned along long working edge of lab_bench_west (facing +Z, flush at y=0.96)
  addCrtMonitorBank(-4.6, 1.00, -4.02, 0, [crtMatGreen, crtMatStatic], 0x38e878);
  addAnalogRackPanel(4.2, -6.72, 0, gaugeTexGreen, 0x38d878, 1.95);
  addCableBundle(-6.5, 3.8, -3.8, 5.8, 3.8, -6.3, 0.45, 3);
  addFloorCableRun([[-4.6, -3.3], [-5.4, -2.5], [-6.6, -2.1]]);
  addMoodPoolCone(-4.6, -3.8, 0x3ce882, 0.030);

  // Military Barracks: central north switchboard rack, CRT bank resting flush on 2.05m rack, draped ceiling cables
  addAnalogRackPanel(0.0, -20.68, 0, gaugeTexAmber, 0xff9e32, 2.05);
  addCrtMonitorBank(0.0, 2.09, -20.64, 0, [crtMatAmber, crtMatGreen]);
  addCableBundle(-9.2, 3.85, -14.0, 9.2, 3.85, -14.0, 0.48, 3);
  addCableBundle(-9.2, 3.85, -19.0, 0.0, 3.85, -20.5, 0.36, 2);
  addMoodPoolCone(0.0, -13.5, 0xffca78, 0.026);

  // Underground Power Station: amber analog dial racks, CRT bank resting flush on 2.05m switchgear cabinet, generator cables
  addAnalogRackPanel(-10.35, -14.8, -Math.PI / 2, gaugeTexAmber, 0xff9e32, 2.15);
  addAnalogRackPanel(-13.2, -13.35, Math.PI, gaugeTexAmber, 0xff9e32, 2.05);
  addCrtMonitorBank(-10.62, 2.09, -22.2, -Math.PI / 2, [crtMatAmber, crtMatAmber], 0xff9e32);
  addCableBundle(-23.2, 3.75, -20.5, -17.0, 3.75, -20.5, 0.52, 4, 0.032);
  addCableBundle(-17.0, 3.75, -25.0, -10.8, 3.75, -22.2, 0.55, 3, 0.030);
  addFloorCableRun([[-17.0, -20.5], [-15.2, -21.8], [-12.6, -23.0]]);
  addMoodPoolCone(-17.0, -20.5, 0xffa638, 0.034);
  addMoodPoolCone(-17.0, -25.0, 0xff9628, 0.030);

  // Research Wing: glowing waveform CRT monitor bank resting flush on 1.30m analog gauge panel, cables to terminal
  addCrtMonitorBank(10.38, 1.34, -29.4, Math.PI / 2, [crtMatGreen, crtMatCyan, crtMatAmber], 0x48e6ff);
  addAnalogRackPanel(10.35, -29.4, Math.PI / 2, gaugeTexCyan, 0x48e6ff, 1.30);
  addCableBundle(19.6, 3.8, -26.4, 15.2, 3.75, -24.5, 0.42, 3);
  addCableBundle(15.2, 3.75, -20.0, 10.6, 3.8, -29.2, 0.45, 3);
  addFloorCableRun([[19.6, -26.0], [17.4, -25.2], [15.4, -24.5]]);
  addMoodPoolCone(15.2, -22.2, 0x48e6ff, 0.030);

  // Central Testing Chamber: wall-mounted waveform arrays behind telemetry consoles & radial cables to reactor
  addCrtMonitorBank(-9.52, 1.85, -34.2, Math.PI / 2, [crtMatCyan, crtMatGreen, crtMatAmber]);
  addCrtMonitorBank(9.52, 1.85, -30.5, -Math.PI / 2, [crtMatGreen, crtMatCyan, crtMatStatic]);
  addAnalogRackPanel(-9.68, -24.0, Math.PI / 2, gaugeTexCyan, 0x48e6ff, 2.05);
  addAnalogRackPanel(9.68, -24.0, -Math.PI / 2, gaugeTexAmber, 0xffad3b, 2.05);
  addCableBundle(-9.2, 3.8, -34.0, 0.0, 3.8, -28.0, 0.55, 3);
  addCableBundle(9.2, 3.8, -30.5, 0.0, 3.8, -28.0, 0.55, 3);
  addMoodPoolCone(0.0, -28.0, 0x42d8ff, 0.034);

  // ============================================================
  // PHASE 2: DEPARTMENT LIGHTING & PHYSICALLY MOUNTED FIXTURES
  // Power OFF: Restrained red emergency illumination (navigable)
  // Power ON:
  //   - Research & Containment: Cool-white laboratory illumination + cyan equipment accents
  //   - Military & Security: Cool industrial overhead + warm amber/tungsten task lighting
  //   - Industrial & Core: Warm industrial sodium lighting + practical maintenance lights
  // ============================================================
  const hemi = new THREE.HemisphereLight(0x526478, 0x1a1e24, 0.88);
  scene.add(hemi);

  const dirLight = new THREE.DirectionalLight(0xbcd4ec, 0.78);
  dirLight.position.set(8, 22, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 65;
  dirLight.shadow.camera.left = -28;
  dirLight.shadow.camera.right = 28;
  dirLight.shadow.camera.top = 28;
  dirLight.shadow.camera.bottom = -28;
  scene.add(dirLight);

  const addCeilingLight = (
    x: number,
    z: number,
    prePowerIntensity: number,
    postPowerIntensity: number,
    prePowerColor: number,
    postPowerColor: number,
    flickerStrength: number,
    distance = 17.5,
    yPos = WALL_H - 0.08,
    customCeilY?: number
  ) => {
    const zone = getZoneAtCoord(x, z);
    const dept = getDepartmentForZone(zone);
    const ceilY =
      customCeilY !== undefined
        ? customCeilY
        : zone === 'warehouse'
          ? 6.2
          : zone === 'security_annex' || zone === 'aux_research'
            ? 5.2
            : WALL_H;

    const fixtureMat = new THREE.MeshStandardMaterial({
      color: prePowerColor,
      emissive: prePowerColor,
      emissiveIntensity: prePowerIntensity > 3 ? 2.0 : 0.9,
    });

    const g = new THREE.Group();
    g.position.set(x, yPos, z);

    // Physically mount luminaire housing to the ceiling slab via brackets or suspension rods
    const dropGap = Math.max(0, ceilY - 0.015 - (yPos + 0.06));
    const mountMat =
      dept === 'research'
        ? deptMats.researchStainlessMat
        : dept === 'military'
          ? deptMats.militarySteelMat
          : deptMats.industrialBeamMat;

    if (dept === 'research') {
      // Institutional 1980s laboratory fluorescent troffer with brushed stainless frame
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.44), deptMats.researchClinicalTrimMat);
      frame.position.y = 0.03;
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.03, 0.48), deptMats.researchStainlessMat);
      bezel.position.y = -0.01;
      const lens = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.04, 0.30), fixtureMat);
      lens.position.y = -0.03;
      g.add(frame, bezel, lens);
    } else if (dept === 'military') {
      // Armored military charcoal-steel bulkhead luminaire with protective cage ribs
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.11, 0.42), deptMats.militarySteelMat);
      hood.position.y = 0.04;
      const lens = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.06, 0.30), fixtureMat);
      lens.position.y = -0.025;
      g.add(hood, lens);
      for (const rx of [-0.60, 0.0, 0.60]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.36), deptMats.militaryOliveMat);
        rib.position.set(rx, -0.025, 0);
        g.add(rib);
      }
    } else {
      // Heavy industrial vapor-tight reflector hood with steel end-caps & cage bars
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.13, 0.48), deptMats.industrialBeamMat);
      hood.position.y = 0.05;
      const lens = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.32), fixtureMat);
      lens.position.y = -0.03;
      g.add(hood, lens);
      for (const rx of [-0.65, -0.22, 0.22, 0.65]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.085, 0.38), trimMat);
        rib.position.set(rx, -0.03, 0);
        g.add(rib);
      }
    }

    // Twin suspension conduit stems + ceiling mounting flanges whenever suspended below ceiling
    if (dropGap > 0.02) {
      for (const sx of [-0.68, 0.68]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, dropGap + 0.04, 6), mountMat);
        rod.position.set(sx, 0.06 + dropGap * 0.5, 0);
        const flange = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.14), mountMat);
        flange.position.set(sx, 0.06 + dropGap, 0);
        g.add(rod, flange);
      }
    } else {
      // Flush ceiling mounting brackets
      for (const sx of [-0.72, 0.72]) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.48), mountMat);
        bracket.position.set(sx, 0.065, 0);
        g.add(bracket);
      }
    }

    scene.add(g);

    const pt = new THREE.PointLight(prePowerColor, prePowerIntensity, distance, 1.45);
    pt.position.set(x, yPos - 0.29, z);
    scene.add(pt);

    lights.push({
      light: pt,
      fixtureMat,
      baseIntensity: postPowerIntensity,
      prePowerIntensity,
      prePowerColor,
      postPowerColor,
      flickerPhase: Math.random() * 100,
      flickerStrength,
    });
  };

  // Physically ceiling-mounted red emergency beacon (dim crimson while power OFF -> restrained zone accent when power ON)
  const addEmergencyBeacon = (x: number, z: number, postColor: number, ceilY = WALL_H) => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff2a1a,
      emissive: 0xff2211,
      emissiveIntensity: 2.2,
    });
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 8), trimMat);
    flange.position.set(x, ceilY - 0.035, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 6), trimMat);
    stem.position.set(x, ceilY - 0.21, z);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 8), trimMat);
    collar.position.set(x, ceilY - 0.35, z);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 8), mat);
    housing.position.set(x, ceilY - 0.45, z);
    scene.add(flange, stem, collar, housing);
    const pt = new THREE.PointLight(0xd92818, 5.5, 11.0, 1.6);
    pt.position.set(x, ceilY - 0.62, z);
    scene.add(pt);
    lights.push({
      light: pt,
      fixtureMat: mat,
      baseIntensity: 3.5,
      prePowerIntensity: 5.5,
      prePowerColor: 0xd92818,
      postPowerColor: postColor,
      flickerPhase: Math.random() * 100,
      flickerStrength: 0.42,
    });
  };

  // --- RESEARCH & CONTAINMENT ZONES (Power OFF: restrained emergency red -> Power ON: cool-white laboratory illumination) ---
  // Starting Laboratory (navigable emergency backup at spawn -> crisp cool-white lab lighting)
  addCeilingLight(0, 1.5, 12, 23, 0xd86858, 0xeaf6ff, 0.20);
  addCeilingLight(0, -4.2, 10, 22, 0xd04838, 0xe2f3ff, 0.24);

  // --- MILITARY & SECURITY ZONES (Power OFF: emergency red -> Power ON: cool industrial overhead + warm tungsten task lighting) ---
  // Military Barracks
  addCeilingLight(-4.5, -13.5, 8.5, 21, 0xd63c28, 0xc8d8e6, 0.32);
  addCeilingLight(4.5, -13.5, 8.5, 21, 0xd63c28, 0xc8d8e6, 0.28);
  addCeilingLight(0, -18.5, 7.5, 20, 0xcc3826, 0xffce86, 0.24);

  // Military Operations Center (cool industrial floor + warm tungsten command overlook)
  addCeilingLight(13.5, -1.5, 8.0, 21, 0xd63c28, 0xc4d6e6, 0.28, 18.5);
  addCeilingLight(20.5, -2.5, 7.5, 20, 0xcc3422, 0xffca7a, 0.24, 17.0);

  // --- INDUSTRIAL & CORE: Underground Loading Bay (warm industrial sodium lighting) ---
  addCeilingLight(-14.5, 0.5, 8.0, 22, 0xd63c28, 0xffba60, 0.32, 19.0);
  addCeilingLight(-19.5, -8.5, 7.5, 19, 0xcc3422, 0xf6aa48, 0.26, 17.5);
  addEmergencyBeacon(-15.5, -12.4, 0xffb858);

  // --- RESEARCH & CONTAINMENT ZONES (continued) ---
  // Research Wing
  addCeilingLight(17.0, -17.5, 8.5, 24, 0xc8382c, 0xecf8ff, 0.26);
  addCeilingLight(17.0, -26.5, 8.5, 24, 0xc8382c, 0xe4f6ff, 0.24);

  // Research Archives (floor + upper mezzanine overlook)
  addCeilingLight(31.0, -24.0, 8.0, 22, 0xc43628, 0xe8f7ff, 0.28, 19.0);
  addCeilingLight(35.8, -16.0, 7.5, 20, 0xc8382c, 0xf0faff, 0.22, 17.0);

  // Containment Wing (floor + upper observation gallery)
  addCeilingLight(24.0, -39.0, 8.5, 24, 0xd62e20, 0xe6f6ff, 0.30, 20.0);
  addCeilingLight(13.5, -36.8, 7.5, 21, 0xcc3022, 0xf0faff, 0.24, 17.5);
  addEmergencyBeacon(22.0, -46.2, 0xdff6ff);

  // Central Testing Chamber
  addCeilingLight(0, -28.0, 10.0, 28, 0xb83834, 0xe2f6ff, 0.20);
  addCeilingLight(0, -34.2, 8.5, 23, 0xc43428, 0xecfaff, 0.22);

  // --- INDUSTRIAL & CORE ZONES (Power OFF: emergency crimson -> Power ON: warm industrial sodium) ---
  // Underground Power Station
  addCeilingLight(-17.0, -17.5, 8.5, 24, 0xd92e20, 0xffbe62, 0.40);
  addCeilingLight(-17.0, -26.5, 8.5, 24, 0xd92e20, 0xffb24c, 0.36);

  // Maintenance Tunnels
  addCeilingLight(-18.0, -39.0, 7.5, 21, 0xd42e20, 0xffb654, 0.36, 18.5);
  addCeilingLight(-30.0, -39.0, 7.5, 21, 0xd42e20, 0xffaa44, 0.36, 18.5);
  addEmergencyBeacon(-23.0, -46.2, 0xffb858);

  // Reactor Complex (central core + West & East perimeter maintenance platforms)
  addCeilingLight(0.0, -43.5, 9.5, 26, 0xe0341e, 0xffa638, 0.28, 19.5);
  addCeilingLight(-7.5, -49.5, 7.5, 20, 0xd42e1c, 0xffbc5c, 0.30, 16.5);
  addCeilingLight(7.5, -49.5, 7.5, 20, 0xd42e1c, 0xffbc5c, 0.30, 16.5);

  // ============================================================
  // ATMOSPHERIC DUST PARTICLES (COVERS ALL 16 SECTORS)
  // ============================================================
  const dustCount = 720;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = -42 + Math.random() * 86;
    dustPos[i * 3 + 1] = 0.3 + Math.random() * 5.2;
    dustPos[i * 3 + 2] = -81 + Math.random() * 142;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xaabcc8,
    size: 0.055,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  const setPowerState = (on: boolean) => {
    powerSwitch.activated = on;
    powerSwitch.lever.rotation.z = on ? -1.1 : 0;
    powerSwitch.indicatorMat.color.setHex(on ? 0x33ee77 : 0xff2211);
    powerSwitch.indicatorMat.emissive.setHex(on ? 0x22dd66 : 0xff2211);
    powerSwitch.light.color.setHex(on ? 0x33ee77 : 0xff2a1a);

    ocLight.intensity = on ? 6.5 : 0.4;

    for (const fl of lights) {
      const col = on ? fl.postPowerColor : fl.prePowerColor;
      fl.light.color.setHex(col);
      fl.fixtureMat.color.setHex(col);
      fl.fixtureMat.emissive.setHex(col);
      fl.fixtureMat.emissiveIntensity = on ? 2.4 : 1.1;
    }

    for (const stim of bioStims) {
      const active = !stim.requiresPower || on;
      if (stim.glowMat) stim.glowMat.emissiveIntensity = active ? 2.4 : 0.15;
      if (stim.pointLight) stim.pointLight.intensity = active ? 4.2 : 0.2;
      if (on && stim.requiresPower) {
        stim.powerPulse = 1.0;
      } else if (!on && stim.requiresPower) {
        stim.powerPulse = 0;
      }
    }

    for (const d of doors) {
      if (d.statusLight && d.requiresPower && !d.open) {
        d.statusLight.color.setHex(on ? 0x45d178 : 0xff3322);
        d.statusLight.emissive.setHex(on ? 0x45d178 : 0xff2211);
      }
    }
  };

  const getZoneAt = (x: number, z: number): ZoneId => {
    if (z < -53.2 || (z < -47.0 && x >= 15.6 && x <= 20.6)) {
      return 'sublevel_zero';
    }
    if (z >= 45) return 'aux_research';
    if (z >= 7) {
      if (x < -24) return 'security_annex';
      if (x > 24) return 'warehouse';
      return 'exterior';
    }
    if (z < -37) {
      if (x < -10) return 'tunnels';
      if (x > 10) return 'containment';
      return 'reactor';
    }
    if (z < -31) {
      if (x < -10) return 'tunnels';
      if (x > 10) return 'containment';
      return 'testing';
    }
    if (x < -24) return 'service_tunnel';
    if (x > 24 && z > -13) return 'warehouse';
    if (z > -7) {
      if (x < -7) return 'loading';
      if (x > 7) return 'ops';
      return 'lab';
    }
    if (z > -13) {
      if (x < -10) return 'loading';
      if (x > 10) return 'ops';
      return 'barracks';
    }
    if (x < -10) return 'power';
    if (x > 24) return 'archives';
    if (x > 10) return 'research';
    if (z < -21) return 'testing';
    return 'barracks';
  };

  const getSurfaceHeightAt = (x: number, z: number): number => {
    let bestY = -Infinity;
    for (let i = 0; i < walkableSurfaces.length; i++) {
      const s = walkableSurfaces[i];
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        let y = s.y0;
        if (s.rampAxis === 'x' && s.maxX > s.minX) {
          const t = Math.max(0, Math.min(1, (x - s.minX) / (s.maxX - s.minX)));
          y = s.y0 + (s.y1 - s.y0) * t;
        } else if (s.rampAxis === 'z' && s.maxZ > s.minZ) {
          const t = Math.max(0, Math.min(1, (z - s.minZ) / (s.maxZ - s.minZ)));
          y = s.y0 + (s.y1 - s.y0) * t;
        }
        if (y > bestY) bestY = y;
      }
    }
    return bestY === -Infinity ? 0 : bestY;
  };

  const getSupportHeightAt = (x: number, z: number): number => {
    let bestY = getSurfaceHeightAt(x, z);
    for (let i = 0; i < supportSurfaces.length; i++) {
      const s = supportSurfaces[i];
      if (x >= s.minX - 0.15 && x <= s.maxX + 0.15 && z >= s.minZ - 0.15 && z <= s.maxZ + 0.15) {
        if (s.topY > bestY) bestY = s.topY;
      }
    }
    return bestY;
  };

  const getSolidRaycastTargets = (): THREE.Object3D[] => {
    const targets: THREE.Object3D[] = staticSolidMeshes.filter((m) => m.visible);
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (!d.open || d.openProgress < 0.75) {
        targets.push(d.mesh);
      }
    }
    return targets;
  };

  // ============================================================
  // DEDICATED EMBER HOUND GROUND SPAWN POINTS (ALL 16 SECTORS)
  // ============================================================
  const houndSpawns: HoundSpawnPoint[] = [
    // Sector 01 — Starting Lab
    { id: 'hs_lab_nw', zone: 'lab', x: -2.4, z: -5.0 },
    { id: 'hs_lab_ne', zone: 'lab', x: 3.2, z: -4.8 },
    { id: 'hs_lab_sw', zone: 'lab', x: -3.6, z: 2.0 },
    { id: 'hs_lab_se', zone: 'lab', x: 3.6, z: 4.0 },

    // Sector 02 — Military Barracks
    { id: 'hs_bar_c1', zone: 'barracks', x: 0.0, z: -10.5 },
    { id: 'hs_bar_c2', zone: 'barracks', x: 0.0, z: -16.5 },
    { id: 'hs_bar_nw', zone: 'barracks', x: -6.5, z: -18.0 },
    { id: 'hs_bar_ne', zone: 'barracks', x: 6.5, z: -18.0 },

    // Sector 03 — Underground Power Station
    { id: 'hs_pow_se', zone: 'power', x: -12.5, z: -17.5 },
    { id: 'hs_pow_sw', zone: 'power', x: -21.0, z: -16.5 },
    { id: 'hs_pow_nw', zone: 'power', x: -19.5, z: -28.2 },
    { id: 'hs_pow_ne', zone: 'power', x: -12.5, z: -27.5 },

    // Sector 04 — Research Wing
    { id: 'hs_res_sw', zone: 'research', x: 12.5, z: -16.5 },
    { id: 'hs_res_se', zone: 'research', x: 20.0, z: -16.5 },
    { id: 'hs_res_ne', zone: 'research', x: 21.0, z: -27.5 },

    // Sector 05 — Central Testing Chamber
    { id: 'hs_test_sw', zone: 'testing', x: -5.5, z: -26.5 },
    { id: 'hs_test_se', zone: 'testing', x: 5.5, z: -26.5 },
    { id: 'hs_test_ne', zone: 'testing', x: 5.5, z: -33.0 },

    // Sector 06 — Underground Loading Bay
    { id: 'hs_load_c1', zone: 'loading', x: -14.5, z: 0.0 },
    { id: 'hs_load_c2', zone: 'loading', x: -15.0, z: -6.5 },

    // Sector 07 — Military Operations Center
    { id: 'hs_ops_c1', zone: 'ops', x: 12.5, z: -6.5 },
    { id: 'hs_ops_c2', zone: 'ops', x: 11.8, z: 3.6 },

    // Sector 08 — Research Archives
    { id: 'hs_arch_c1', zone: 'archives', x: 30.0, z: -18.0 },
    { id: 'hs_arch_c2', zone: 'archives', x: 34.0, z: -26.0 },

    // Sector 09 — Containment Wing
    { id: 'hs_cont_c1', zone: 'containment', x: 18.0, z: -40.0 },
    { id: 'hs_cont_c2', zone: 'containment', x: 28.0, z: -38.0 },

    // Sector 10 — Maintenance Tunnels
    { id: 'hs_tun_c1', zone: 'tunnels', x: -18.0, z: -39.0 },
    { id: 'hs_tun_c2', zone: 'tunnels', x: -30.0, z: -41.0 },

    // Sector 11 — Reactor Complex
    { id: 'hs_reac_w', zone: 'reactor', x: -5.5, z: -43.5 },
    { id: 'hs_reac_e', zone: 'reactor', x: 5.5, z: -43.5 },
  ];

  // ============================================================
  // BUILD SURFACE EXPANSION (EXTERIOR GROUNDS + 3 BUILDINGS + SERVICE TUNNEL)
  // ============================================================
  buildSurfaceExpansion({
    scene,
    texLoader,
    colliders,
    supportSurfaces,
    staticSolidMeshes,
    lights,
    houndSpawns,
    ordnanceLocations,
    trimMat,
    propSteelMat,
    woodMat,
    redAccentMat,
    hazardNosingMat,
    screenBlueMat,
    screenAmberMat,
    screenGreenMat,
    conduitMat,
    ceilMat,
    makeSignTexture,
    loadTileTexture,
    addWall,
    addDoorWall,
    addWindowWall,
    addWalkablePlatform,
    addWalkableStairs,
    addCatwalkGuardrail,
    addPropBox,
    addWallBuy,
    addTrap,
    addWorkbench,
    addWorkstation,
    addLockerBank,
    addConduitPipe,
    addWallSign,
    addContainmentTube,
    addCeilingLight,
    addEmergencyBeacon,
    addFloorMarking,
    addLabEquipmentDesk,
    addMessTable,
    addShelvingRack,
    addBarrelCluster,
    addElectricalCabinet,
    addMedicalGurney,
    addCargoPalletStack,
    addSandbagWall,
  });

  // ============================================================
  // PHASE 6.7.1: SUB-LEVEL ZERO ENVIRONMENT CONSTRUCTION
  // Entrance, Containment Wing north windows, Observation Corridor,
  // Research Operations Room, Sub-Level Central Testing Chamber & Sealed Sanctum
  // ============================================================
  const subLevelZeroHandles = buildSubLevelZero({
    scene,
    colliders,
    supportSurfaces,
    walkableSurfaces,
    staticSolidMeshes,
    lights,
    houndSpawns,
    deptMats,
    trimMat,
    propSteelMat,
    woodMat,
    redAccentMat,
    hazardNosingMat,
    screenBlueMat,
    screenAmberMat,
    screenGreenMat,
    conduitMat,
    cellGlassMat: cellAGlassMat,
    makeSignTexture,
    addWall,
    addWalkablePlatform,
    addWalkableStairs,
    addPropBox,
    addWorkstation,
    addLockerBank,
    addConduitPipe,
    addWallSign,
    addCeilingLight,
    addEmergencyBeacon,
    addFloorMarking,
    addShelvingRack,
    addElectricalCabinet,
  });

  // ============================================================
  // PHASE 2: DEPARTMENT MATERIAL & ARCHITECTURAL DIFFERENTIATION
  // Room-specific floors, ceilings, I-beams, ducts, cable trays & wall trim
  // ============================================================
  buildDepartmentArchitecture({
    scene,
    staticSolidMeshes,
    mats: deptMats,
    trimMat,
  });

  // ============================================================
  // PHASE 3: INTERIOR DESIGN, ENVIRONMENTAL STORYTELLING & CLEARANCE
  // Purpose-built 1980s-1990s Cold War furniture & grounded props per sector
  // ============================================================
  buildPhase3Interiors({
    scene,
    colliders,
    supportSurfaces,
    staticSolidMeshes,
    trimMat,
    propSteelMat,
    woodMat,
    redAccentMat,
    hazardNosingMat,
    screenBlueMat,
    screenAmberMat,
    screenGreenMat,
    conduitMat,
  });

  // Collect all secondary prop/interactable PointLights so main.ts can enforce a strict
  // nearest-N active PointLight budget (prevents WebGL2 shader uniform overflow & boosts FPS!)
  const managedCeilingLights = new Set<THREE.PointLight>(lights.map((fl) => fl.light));
  const propLights: THREE.PointLight[] = [];
  scene.traverse((obj) => {
    if (obj instanceof THREE.PointLight && !managedCeilingLights.has(obj)) {
      // Skip camera-attached lights (viewmodel / muzzle)
      let p: THREE.Object3D | null = obj.parent;
      let isCameraChild = false;
      while (p) {
        if (p instanceof THREE.Camera) {
          isCameraChild = true;
          break;
        }
        p = p.parent;
      }
      if (!isCameraChild) {
        propLights.push(obj);
      }
    }
  });

  // Initialize distant lights to visible = false before first render so WebGL2 compiles a lean shader
  for (let i = 0; i < lights.length; i++) {
    const pos = lights[i].light.position;
    lights[i].light.visible = pos.x * pos.x + pos.z * pos.z < 20 * 20;
  }
  const tmpWorld = new THREE.Vector3();
  for (let i = 0; i < propLights.length; i++) {
    propLights[i].getWorldPosition(tmpWorld);
    if (tmpWorld.x * tmpWorld.x + tmpWorld.z * tmpWorld.z > 16 * 16) {
      propLights[i].visible = false;
    }
  }

  // Phase 6.5.2: PROJECT ECHO: BLACKBOX (Medium Easter Egg) 3D props
  const blackbox = buildBlackboxProps({
    scene,
    colliders,
    staticSolidMeshes,
    propSteelMat,
    trimMat,
    addSupportCrate,
  });

  // Phase 6.7.4: Bio-Kinetic Harvester System (Research Wing, Reactor Complex, Central Testing Chamber)
  const harvesters = buildBioKineticHarvesters(scene, colliders, staticSolidMeshes);

  return {
    colliders,
    supportSurfaces,
    doors,
    windows,
    houndSpawns,
    wallBuys,
    bioStims,
    dataCores,
    questTerminals,
    questCollectibles,
    questValves,
    questDossiers,
    questSwitches,
    prototypePedestals,
    projectEcho,
    blackbox,
    walkableSurfaces,
    traps,
    buildableParts,
    workbenches,
    ordnanceLocker,
    overclockStation,
    powerSwitch,
    lights,
    propLights,
    hemiLight: hemi,
    dirLight,
    dustPoints,
    reactorRing,
    zombieTemplate: zombieGlb,
    houndTemplate: houndGlb,
    agileTemplate: agileGlb,
    armoredTemplate: armoredGlb,
    vance: vanceController,
    julian: julianController,
    subLevelZero: subLevelZeroHandles,
    xr9UpgradeNodes: buildXr9UpgradeInfrastructure(scene, { x: ocX, z: ocZ }),
    harvesters,
    ordnanceLocations,
    setPowerState,
    getZoneAt,
    getZoneDisplayName: (zone: ZoneId) => ZONE_NAMES[zone],
    getSurfaceHeightAt,
    getSupportHeightAt,
    getSolidRaycastTargets,
  };
}
