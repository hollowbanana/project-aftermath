import * as THREE from 'three';
import { AABB, HoundSpawnPoint, WalkableSurface } from './types';
import type { FacilityLight, SupportSurface } from './map';
import type { DepartmentMaterials } from './departmentArchitecture';
import { EnvironmentalReactionSystem } from './environmentalReactions';

export const SUBLEVEL_ZERO_FLOOR_Y = -8.0;
export const SUBLEVEL_ZERO_Z_SHIFT = -21.0;

export interface SubLevelZeroBuildContext {
  scene: THREE.Scene;
  colliders: AABB[];
  supportSurfaces: SupportSurface[];
  walkableSurfaces: WalkableSurface[];
  staticSolidMeshes: THREE.Object3D[];
  lights: FacilityLight[];
  houndSpawns: HoundSpawnPoint[];
  deptMats: DepartmentMaterials;
  trimMat: THREE.MeshStandardMaterial;
  propSteelMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  redAccentMat: THREE.MeshStandardMaterial;
  hazardNosingMat: THREE.MeshStandardMaterial;
  screenBlueMat: THREE.MeshStandardMaterial;
  screenAmberMat: THREE.MeshStandardMaterial;
  screenGreenMat: THREE.MeshStandardMaterial;
  conduitMat: THREE.MeshStandardMaterial;
  cellGlassMat: THREE.MeshStandardMaterial;
  makeSignTexture: (title: string, subtitle: string, accentHex?: string) => THREE.CanvasTexture;
  addWall: (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    yMin?: number,
    yMax?: number,
    addCollider?: boolean,
    floorBaseY?: number
  ) => void;
  addWalkablePlatform: (
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    y: number,
    railEdges?: Array<'N' | 'S' | 'E' | 'W'>,
    baseFloorY?: number
  ) => void;
  addWalkableStairs: (
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    y0: number,
    y1: number,
    rampAxis: 'x' | 'z',
    steps?: number
  ) => void;
  addPropBox: (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    solid?: boolean,
    tag?: string
  ) => void;
  addWorkstation: (
    id: string,
    x: number,
    baseY: number,
    z: number,
    facing: number,
    screenMat: THREE.MeshStandardMaterial,
    solid?: boolean
  ) => void;
  addLockerBank: (
    id: string,
    x: number,
    baseY: number,
    z: number,
    facing: number,
    width?: number,
    height?: number,
    solid?: boolean
  ) => void;
  addConduitPipe: (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, radius?: number) => void;
  addWallSign: (
    x: number,
    y: number,
    z: number,
    facing: number,
    title: string,
    sub: string,
    accentHex: string
  ) => void;
  addCeilingLight: (
    x: number,
    z: number,
    prePowerIntensity: number,
    postPowerIntensity: number,
    prePowerColor: number,
    postPowerColor: number,
    flickerStrength: number,
    distance?: number,
    yPos?: number,
    customCeilY?: number
  ) => void;
  addEmergencyBeacon: (x: number, z: number, postColor: number, ceilY?: number) => void;
  addFloorMarking: (x: number, z: number, sx: number, sz: number, colorHex: number, opacity?: number, baseY?: number) => void;
  addShelvingRack: (
    id: string,
    x: number,
    z: number,
    facing: number,
    width?: number,
    height?: number,
    solid?: boolean,
    baseY?: number
  ) => void;
  addElectricalCabinet: (id: string, x: number, z: number, facing: number, solid?: boolean, baseY?: number) => void;
}

function makeDocumentBoardTexture(
  header: string,
  subHeader: string,
  lines: string[],
  stampText?: string,
  accentHex = '#d99a36'
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1b2128';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#48525e';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 248);

    ctx.fillStyle = '#11161c';
    ctx.fillRect(10, 10, 492, 46);
    ctx.fillStyle = accentHex;
    ctx.fillRect(10, 52, 492, 4);

    ctx.fillStyle = '#eef3f6';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(header, 20, 16);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(subHeader, 20, 36);

    const sheetXs = [18, 180, 342];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? '#dbd5c4' : '#d2ccb8';
      ctx.fillRect(sheetXs[i], 68, 152, 166);
      ctx.strokeStyle = '#7a7568';
      ctx.lineWidth = 2;
      ctx.strokeRect(sheetXs[i], 68, 152, 166);
      ctx.fillStyle = '#b63b28';
      ctx.beginPath();
      ctx.arc(sheetXs[i] + 76, 76, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#1d2228';
    ctx.font = 'bold 11px monospace';
    lines.forEach((line, idx) => {
      const col = Math.floor(idx / 6);
      const row = idx % 6;
      if (col < 3) {
        ctx.fillText(line, sheetXs[col] + 8, 92 + row * 22, 136);
      }
    });

    if (stampText) {
      ctx.save();
      ctx.translate(256, 158);
      ctx.rotate(-0.18);
      ctx.strokeStyle = 'rgba(196, 42, 32, 0.88)';
      ctx.lineWidth = 4;
      ctx.strokeRect(-142, -22, 284, 44);
      ctx.fillStyle = 'rgba(196, 42, 32, 0.92)';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stampText, 0, 0);
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSubLevelMonitorTexture(title: string, status: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#091216';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, 244, 148);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, 16, 16);

    ctx.fillStyle = '#d4e6ec';
    ctx.font = '12px monospace';
    ctx.fillText(status, 16, 42);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 16; x <= 240; x += 6) {
      const t = (x - 16) / 224;
      const spike = Math.abs(t - 0.35) < 0.04 || Math.abs(t - 0.72) < 0.04 ? -28 : Math.sin(t * 28) * 6;
      const y = 104 + spike;
      if (x === 16) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    for (let y = 0; y < 160; y += 3) {
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Phase 6.7.1 Final Addendum — SUB-LEVEL ZERO TRUE SUBTERRANEAN CONSTRUCTION
 *
 * Elevation Relationship:
 *  - Research Wing / Containment Wing Ground Floor: Y =  0.00m (ceiling Y =  4.20m)
 *  - Secure Industrial Descent Stairwell:           Y =  0.00m -> -4.00m (Mid-Landing) -> -8.00m (21m horizontal run, 0.50m/m slope)
 *  - Sub-Level Zero Main Subterranean Floor:        Y = -8.00m (ceiling Y = -3.80m; Testing Chamber ceiling Y = -1.80m)
 *  - Central Testing Chamber West Obs Platform:     Y = -6.00m (+2.00m above Sub-Level Zero floor)
 *  - Sealed Observation Sanctum (Dr. Thorne):       Y = -8.00m (same level as Research Ops & Testing Chamber, ceiling Y = -3.80m, SEALED)
 *
 * Connected Subterranean Areas (all at Y = -8.0m):
 *  - Secure Industrial Stairwell     (x: 15.8..20.4, z: -68.0..-47.0, Y: 0.0m -> -8.0m)
 *  A. Sub-Level Entrance Vestibule   (x: 15.8..20.4, z: -72.4..-68.0, Y = -8.0m)
 *  B. Containment Wing (Sub-Level)   (Cell B Julian: x: 11.2..15.8 & Cell A Vance: x: 26.8..31.4, z: -72.4..-68.0, Y = -8.0m)
 *  C. Observation Corridor           (x: 10.6..33.4, z: -79.0..-72.4, Y = -8.0m)
 *  D. Research Operations Room       (x: 24.0..42.0, z: -93.0..-79.0, Y = -8.0m)
 *  E. Central Testing Chamber        (x: -6.0..24.0, z: -103.0..-79.0, Y = -8.0m, 6.2m vaulted ceiling)
 *  F. Observation Sanctum            (x: 24.0..38.0, z: -103.0..-93.0, Y = -8.0m grounded, SEALED)
 */
export interface SubLevelZeroRuntimeHandles {
  sanctumDoorId: string;
  sanctumDoorLeaf: THREE.Mesh;
  sanctumLockLedMat: THREE.MeshStandardMaterial;
  pylonCoreMat: THREE.MeshStandardMaterial;
  upperGlowRing: THREE.Mesh;
  setSanctumUnlocked: (unlocked: boolean) => void;
  setSanctumDoorProgress: (progress: number) => void;
  setContainmentEnergyVisual: (
    mode: 'nominal' | 'overload' | 'instability' | 'restored',
    intensity: number,
    elapsed: number
  ) => void;
  setSanctumPylonVisual: (
    mode: 'nominal' | 'ascendant_charge' | 'tethered' | 'stabilized',
    intensity: number,
    elapsed: number
  ) => void;
  setPurgeRelayVisual: (
    relayId: 'nw' | 'se',
    state: 'standby' | 'armed' | 'activated'
  ) => void;
  environmentalReactions: EnvironmentalReactionSystem;
}

export function buildSubLevelZero(ctx: SubLevelZeroBuildContext): SubLevelZeroRuntimeHandles {
  const {
    scene,
    colliders,
    supportSurfaces,
    walkableSurfaces,
    staticSolidMeshes,
    houndSpawns,
    deptMats,
    trimMat,
    propSteelMat,
    woodMat,
    hazardNosingMat,
    screenBlueMat,
    screenAmberMat,
    screenGreenMat,
    conduitMat,
    cellGlassMat,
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
  } = ctx;

  const SLZ_Y = SUBLEVEL_ZERO_FLOOR_Y; // -8.0m
  const WALL_H = 4.2;
  const SLZ_CEIL_Y = SLZ_Y + WALL_H; // -3.8m
  const TESTING_H = 6.2;
  const TESTING_CEIL_Y = SLZ_Y + TESTING_H; // -1.8m
  const SANCTUM_FLOOR_Y = SLZ_Y; // -8.0m (grounded with Research Ops & Testing Chamber)
  const SANCTUM_CEIL_Y = SLZ_CEIL_Y; // -3.8m (continuous with Research Ops ceiling)

  // Shared Sub-Level Zero Cold-War subterranean materials
  const agedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b434b,
    roughness: 0.62,
    metalness: 0.68,
  });
  const bunkerConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x4c5259,
    roughness: 0.90,
    metalness: 0.08,
  });
  const shaftConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x3d434a,
    roughness: 0.92,
    metalness: 0.06,
  });
  const amberLampMat = new THREE.MeshStandardMaterial({
    color: 0xffaa30,
    emissive: 0xe68414,
    emissiveIntensity: 1.65,
    roughness: 0.3,
  });
  const lockdownRedMat = new THREE.MeshStandardMaterial({
    color: 0xd93224,
    emissive: 0xc82214,
    emissiveIntensity: 1.85,
    roughness: 0.3,
  });
  const medicalWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd0,
    roughness: 0.55,
    metalness: 0.22,
  });
  const darkPanelMat = new THREE.MeshStandardMaterial({
    color: 0x1b2026,
    roughness: 0.58,
    metalness: 0.45,
  });
  const dossierPaperMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfb8,
    roughness: 0.92,
    metalness: 0.02,
  });
  const cyanCoreMat = new THREE.MeshStandardMaterial({
    color: 0x6ce4f4,
    emissive: 0x2498b4,
    emissiveIntensity: 1.45,
    roughness: 0.22,
    metalness: 0.15,
  });
  const cellBenchPadMat = new THREE.MeshStandardMaterial({
    color: 0x30363d,
    roughness: 0.88,
    metalness: 0.06,
  });
  const cellWallMonitorMat = new THREE.MeshStandardMaterial({
    color: 0x16424e,
    emissive: 0x2688a8,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  // Helper: subterranean wall wrapper passing floorBaseY = SLZ_Y so wall UVs map cleanly 0..1 with zero stretching
  const addSlzWall = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    localYMin = 0,
    localYMax = WALL_H,
    addCollider = true
  ) => {
    addWall(x1, z1, x2, z2, SLZ_Y + localYMin, SLZ_Y + localYMax, addCollider, SLZ_Y);
  };

  // Helper: add a subterranean floor + ceiling slab and register walkable floor surface
  const addRoomFloorCeil = (
    id: string,
    dept: 'research' | 'industrial' | 'military',
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    floorY = SLZ_Y,
    ceilY = SLZ_CEIL_Y,
    registerWalkable = true
  ) => {
    const sx = maxX - minX;
    const sz = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), deptMats.getFloorMaterial(dept, sx, sz));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, floorY, cz);
    floor.receiveShadow = true;
    scene.add(floor);
    staticSolidMeshes.push(floor);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), deptMats.getCeilingMaterial(dept, sx, sz));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, ceilY, cz);
    scene.add(ceil);
    staticSolidMeshes.push(ceil);

    if (registerWalkable) {
      walkableSurfaces.push({ id, minX, maxX, minZ, maxZ, y0: floorY, y1: floorY });
    }
  };

  // Helper: reinforce an open military archway with heavy steel jambs & header beam at baseY
  const addArchwayFrame = (
    x: number,
    z: number,
    width: number,
    height: number,
    orientation: 'EW' | 'NS',
    baseY = SLZ_Y
  ) => {
    const postThick = 0.28;
    const depth = 0.66;
    if (orientation === 'EW') {
      const postL = new THREE.Mesh(new THREE.BoxGeometry(postThick, height, depth), trimMat);
      postL.position.set(x - width * 0.5, baseY + height * 0.5, z);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(postThick, height, depth), trimMat);
      postR.position.set(x + width * 0.5, baseY + height * 0.5, z);
      const header = new THREE.Mesh(new THREE.BoxGeometry(width + postThick, 0.26, depth + 0.08), agedSteelMat);
      header.position.set(x, baseY + height + 0.10, z);
      const hazardStrip = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.09, depth + 0.10), hazardNosingMat);
      hazardStrip.position.set(x, baseY + height - 0.04, z);
      scene.add(postL, postR, header, hazardStrip);
    } else {
      const postL = new THREE.Mesh(new THREE.BoxGeometry(depth, height, postThick), trimMat);
      postL.position.set(x, baseY + height * 0.5, z - width * 0.5);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(depth, height, postThick), trimMat);
      postR.position.set(x, baseY + height * 0.5, z + width * 0.5);
      const header = new THREE.Mesh(new THREE.BoxGeometry(depth + 0.08, 0.26, width + postThick), agedSteelMat);
      header.position.set(x, baseY + height + 0.10, z);
      const hazardStrip = new THREE.Mesh(new THREE.BoxGeometry(depth + 0.10, 0.09, width - 0.1), hazardNosingMat);
      hazardStrip.position.set(x, baseY + height - 0.04, z);
      scene.add(postL, postR, header, hazardStrip);
    }
  };

  // Helper: realistic sealed steel containment cell door at baseY
  const addSealedContainmentDoor = (
    x: number,
    z: number,
    facing: number,
    label: string,
    accentHex: string,
    baseY = SLZ_Y
  ) => {
    const g = new THREE.Group();
    g.position.set(x, baseY, z);
    g.rotation.y = facing;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.42, 0.22), trimMat);
    frame.position.set(0, 1.21, 0);
    g.add(frame);

    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.26, 0.12), agedSteelMat);
    doorLeaf.position.set(0, 1.16, 0.06);
    g.add(doorLeaf);

    const slitFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.06), trimMat);
    slitFrame.position.set(0, 1.66, 0.12);
    g.add(slitFrame);
    const slitGlass = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.04), cellGlassMat);
    slitGlass.position.set(0, 1.66, 0.14);
    g.add(slitGlass);

    const lockBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.10, 0.08), darkPanelMat);
    lockBar.position.set(0, 1.08, 0.14);
    g.add(lockBar);

    const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.07), darkPanelMat);
    keypad.position.set(0.56, 1.24, 0.13);
    g.add(keypad);

    const lockLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.04), lockdownRedMat);
    lockLed.position.set(0.56, 1.34, 0.16);
    g.add(lockLed);

    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.12, 0.32),
      new THREE.MeshBasicMaterial({ map: makeSignTexture(label, 'MAG-LOCK ENGAGED', accentHex) })
    );
    plaque.position.set(0, 2.60, 0.12);
    g.add(plaque);

    scene.add(g);
  };

  // Helper: slim wall-mounted document/incident board
  const addDocumentBoard = (
    x: number,
    y: number,
    z: number,
    facing: number,
    w: number,
    h: number,
    header: string,
    subHeader: string,
    lines: string[],
    stampText?: string,
    accentHex = '#d99a36'
  ) => {
    const tex = makeDocumentBoardTexture(header, subHeader, lines, stampText, accentHex);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 0.06),
      [
        trimMat,
        trimMat,
        trimMat,
        trimMat,
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.06 }),
        trimMat,
      ]
    );
    board.position.set(x, y, z);
    board.rotation.y = facing;
    scene.add(board);
  };

  // ============================================================
  // RESEARCH WING DIRECTIONAL SIGNAGE (clean, non-overlapping)
  // ============================================================
  addWallSign(18.2, 2.65, -30.71, 0, 'SUB-LEVEL ZERO', 'DESCEND VIA CONTAINMENT NORTH', '#e6a832');
  addFloorMarking(18.2, -46.1, 3.2, 0.65, 0xe6a832, 0.52, 0.0);

  // ============================================================
  // VERTICAL CONNECTION: SECURE INDUSTRIAL DESCENT STAIRWELL
  // Connects Containment Wing (Y = 0.0m, z = -47.0) -> Sub-Level Zero (Y = -8.0m, z = -68.0)
  // Two 8.0m stair flights (0.50m/m slope, 26.6 deg) + 3.0m Mid-Shaft Security Landing at Y = -4.0m
  // ============================================================
  const SHAFT_MIN_X = 15.8;
  const SHAFT_MAX_X = 20.4;
  const SHAFT_CX = 18.1;

  // 1) Upper Shaft Landing (z: -49.0..-47.0, Y = 0.0m, ceiling Y = 4.2m)
  addRoomFloorCeil('slz_shaft_top_landing', 'industrial', SHAFT_MIN_X, SHAFT_MAX_X, -49.0, -47.0, 0.0, WALL_H, true);
  addFloorMarking(SHAFT_CX, -48.0, 2.8, 1.2, 0xe6a832, 0.35, 0.0);

  // Full-height reinforced concrete retaining walls enclosing the entire 21m descent shaft (Y: -8.2m .. +4.2m)
  // West wall (x = 15.8) and East wall (x = 20.4) prevent any light leaks, gaps, or sky visibility!
  const shaftWallGeo = new THREE.BoxGeometry(0.50, 12.6, 21.0);
  const shaftWallW = new THREE.Mesh(shaftWallGeo, shaftConcreteMat);
  shaftWallW.position.set(SHAFT_MIN_X, -2.0, -57.5);
  shaftWallW.receiveShadow = true;
  const shaftWallE = new THREE.Mesh(shaftWallGeo, shaftConcreteMat);
  shaftWallE.position.set(SHAFT_MAX_X, -2.0, -57.5);
  shaftWallE.receiveShadow = true;
  scene.add(shaftWallW, shaftWallE);
  staticSolidMeshes.push(shaftWallW, shaftWallE);

  // Shaft perimeter colliders (full height so players and zombies stay strictly inside the stairwell)
  colliders.push(
    {
      minX: SHAFT_MIN_X - 0.25,
      maxX: SHAFT_MIN_X + 0.25,
      minZ: -68.0,
      maxZ: -47.0,
      kind: 'wall',
      tag: 'slz_shaft_wall_w',
    },
    {
      minX: SHAFT_MAX_X - 0.25,
      maxX: SHAFT_MAX_X + 0.25,
      minZ: -68.0,
      maxZ: -47.0,
      kind: 'wall',
      tag: 'slz_shaft_wall_e',
    }
  );

  // Sloped concrete ceiling slabs & structural retaining soffits over the stair flights (zero sky leaks!)
  const addSlopedShaftCeiling = (zNorth: number, zSouth: number, yNorth: number, ySouth: number) => {
    const run = zSouth - zNorth;
    const dy = ySouth - yNorth;
    const hyp = Math.hypot(run, dy);
    const angle = Math.atan2(dy, run);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.36, hyp + 0.4), shaftConcreteMat);
    slab.position.set(SHAFT_CX, (yNorth + ySouth) * 0.5 + 0.18, (zNorth + zSouth) * 0.5);
    slab.rotation.x = -angle;
    slab.userData.clearanceRole = 'structural_ceiling';
    scene.add(slab);
    staticSolidMeshes.push(slab);
  };
  // Upper flight ceiling: z = -57..-49, y = 0.2..4.2 (maintains 4.2m headroom everywhere!)
  addSlopedShaftCeiling(-57.0, -49.0, 0.2, 4.2);
  // Mid-shaft flat ceiling: z = -60..-57, y = 0.2 (4.2m headroom above Y = -4.0m landing)
  const midCeil = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.36, 3.4), shaftConcreteMat);
  midCeil.position.set(SHAFT_CX, 0.38, -58.5);
  midCeil.userData.clearanceRole = 'structural_ceiling';
  scene.add(midCeil);
  staticSolidMeshes.push(midCeil);
  // Lower flight ceiling: z = -68..-60, y = -3.8..0.2 (4.2m headroom above Y = -8.0m..-4.0m)
  addSlopedShaftCeiling(-68.0, -60.0, -3.8, 0.2);

  // Solid concrete foundation slabs underneath the stair flights & mid-landing so there is zero void below
  const addSlopedShaftUnderSlab = (zNorth: number, zSouth: number, yNorth: number, ySouth: number) => {
    const run = zSouth - zNorth;
    const dy = ySouth - yNorth;
    const hyp = Math.hypot(run, dy);
    const angle = Math.atan2(dy, run);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.45, hyp + 0.3), bunkerConcreteMat);
    slab.position.set(SHAFT_CX, (yNorth + ySouth) * 0.5 - 0.36, (zNorth + zSouth) * 0.5);
    slab.rotation.x = -angle;
    slab.userData.clearanceRole = 'structural_floor';
    scene.add(slab);
  };
  addSlopedShaftUnderSlab(-57.0, -49.0, -4.0, 0.0);
  addSlopedShaftUnderSlab(-68.0, -60.0, -8.0, -4.0);

  // 2) Upper Industrial Stair Flight (z: -57.0..-49.0, Y: -4.0m at north -> 0.0m at south, 16 steps)
  addWalkableStairs('stairs_slz_descent_upper', 16.1, 20.1, -57.0, -49.0, -4.0, 0.0, 'z', 16);

  // 3) Mid-Shaft Security Landing (z: -60.0..-57.0, flat at Y = -4.0m)
  addRoomFloorCeil('slz_shaft_mid_landing', 'industrial', SHAFT_MIN_X, SHAFT_MAX_X, -60.0, -57.0, -4.0, 0.2, true);
  addFloorMarking(SHAFT_CX, -58.5, 3.0, 2.0, 0xe6a832, 0.30, -4.0);

  // 4) Lower Industrial Stair Flight (z: -68.0..-60.0, Y: -8.0m at north -> -4.0m at south, 16 steps)
  addWalkableStairs('stairs_slz_descent_lower', 16.1, 20.1, -68.0, -60.0, -8.0, -4.0, 'z', 16);

  // Structural concrete ribs, steel I-beam cross-bracing & handrails along the entire 21m descent
  const shaftRibSpecs: Array<{ z: number; floorY: number }> = [
    { z: -49.0, floorY: 0.0 },
    { z: -53.0, floorY: -2.0 },
    { z: -57.0, floorY: -4.0 },
    { z: -60.0, floorY: -4.0 },
    { z: -64.0, floorY: -6.0 },
    { z: -68.0, floorY: -8.0 },
  ];
  for (const rib of shaftRibSpecs) {
    for (const rx of [SHAFT_MIN_X + 0.30, SHAFT_MAX_X - 0.30]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.15, 0.26), agedSteelMat);
      col.position.set(rx, rib.floorY + 2.08, rib.z);
      scene.add(col);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 0.26), agedSteelMat);
    crossBeam.position.set(SHAFT_CX, rib.floorY + 4.04, rib.z);
    scene.add(crossBeam);
  }

  // Descending industrial handrails mounted cleanly along both walls
  const addSlopedHandrail = (x: number, zNorth: number, zSouth: number, yNorth: number, ySouth: number) => {
    const run = zSouth - zNorth;
    const dy = ySouth - yNorth;
    const hyp = Math.hypot(run, dy);
    const angle = Math.atan2(dy, run);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, hyp), hazardNosingMat);
    rail.position.set(x, (yNorth + ySouth) * 0.5 + 0.96, (zNorth + zSouth) * 0.5);
    rail.rotation.x = -angle;
    scene.add(rail);
  };
  for (const hx of [SHAFT_MIN_X + 0.36, SHAFT_MAX_X - 0.36]) {
    addSlopedHandrail(hx, -57.0, -49.0, -4.0, 0.0);
    addSlopedHandrail(hx, -68.0, -60.0, -8.0, -4.0);
  }

  // Heavy subterranean utility infrastructure (descending coolant & high-voltage conduit pipes along both stairwell walls)
  for (const px of [16.18, 20.02]) {
    addConduitPipe(px, 3.45, -49.0, px, -0.55, -57.0, 0.10);
    addConduitPipe(px, 3.12, -49.0, px, -0.88, -57.0, 0.07);
    addConduitPipe(px, -0.55, -57.0, px, -0.55, -60.0, 0.10);
    addConduitPipe(px, -0.55, -60.0, px, -4.55, -68.0, 0.10);
    addConduitPipe(px, -0.88, -60.0, px, -4.88, -68.0, 0.07);
  }

  // Depth elevation markers along the descent stairwell (mounted cleanly between structural steel ribs)
  addWallSign(16.12, 2.35, -48.0, Math.PI / 2, 'ACCESS STAIRWELL 00', 'DESCEND TO SUB-LEVEL ZERO (-8.0M)', '#e6a832');
  addWallSign(16.12, 1.05, -51.2, Math.PI / 2, 'DEPTH: -2.0M', 'CONCRETE RETAINING SHAFT', '#d99a36');
  addWallSign(16.12, -1.65, -58.5, Math.PI / 2, 'DEPTH: -4.0M', 'MID-SHAFT LANDING // KEEP DESCENDING', '#e6a832');
  addWallSign(20.08, -1.65, -58.5, -Math.PI / 2, 'STAIRWELL 00', 'REINFORCED DESCENT // DEPTH -4.0M', '#e6a832');
  addWallSign(16.12, -2.95, -62.2, Math.PI / 2, 'DEPTH: -6.0M', 'APPROACHING SUB-LEVEL ZERO BULKHEAD', '#7ad8ec');

  // Graduated lighting transitions along the 8m descent (warm surface amber -> dim shaft amber -> cool subterranean blue-white)
  addCeilingLight(SHAFT_CX, -48.0, 9.0, 18.0, 0xe0842c, 0xffe4b8, 0.10, 14.0, 3.88, 4.2);
  addCeilingLight(SHAFT_CX, -53.5, 8.0, 16.0, 0xd87624, 0xffd292, 0.16, 14.0, 1.55, 2.0);
  addCeilingLight(SHAFT_CX, -58.5, 9.0, 18.0, 0xd87624, 0xffe0a8, 0.14, 15.0, -0.08, 0.2);
  addCeilingLight(SHAFT_CX, -64.5, 9.0, 19.0, 0xc87428, 0xd6eef8, 0.12, 15.0, -2.35, -2.0);
  addEmergencyBeacon(SHAFT_CX, -58.5, 0xffaa38, 0.2);

  // ============================================================
  // AREA A: SUB-LEVEL ENTRANCE VESTIBULE (x: 15.8..20.4, z: -72.4..-68.0, Y = -8.0m)
  // Heavy Military Bulkhead at bottom of stairwell descent
  // ============================================================
  addRoomFloorCeil('slz_entrance_vestibule', 'industrial', 15.8, 20.4, -72.4, -68.0, SLZ_Y, SLZ_CEIL_Y, true);

  // Heavy Military Bulkhead Archway at bottom of descent (z = -68.0, Y = -8.0m)
  addArchwayFrame(SHAFT_CX, -68.0, 4.1, 3.30, 'EW', SLZ_Y);
  addSlzWall(15.8, -68.0, 20.4, -68.0, 3.30, WALL_H, false);
  // Recessed open armored blast leaves flanking the bulkhead threshold
  for (const bx of [16.22, 19.98]) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.10, 0.56), agedSteelMat);
    leaf.position.set(bx, SLZ_Y + 1.55, -68.0);
    scene.add(leaf);
  }
  addWallSign(SHAFT_CX, SLZ_Y + 3.74, -67.64, 0, 'SUB-LEVEL ZERO', 'ELEVATION -8.0M // CLEARANCE LVL 5', '#7ad8ec');

  // East vestibule wall separating Entrance from subterranean south-center bedrock (x: 20.4..26.8)
  addSlzWall(20.4, -72.4, 20.4, -68.0, 0, WALL_H, true);

  // North bulkhead archway framing transition into Area C (Observation Corridor)
  addArchwayFrame(SHAFT_CX, -72.4, 4.1, 3.25, 'EW', SLZ_Y);
  addSlzWall(15.8, -72.4, 20.4, -72.4, 3.25, WALL_H, false);

  addFloorMarking(SHAFT_CX, -70.2, 2.4, 3.6, 0xe6a832, 0.24, SLZ_Y);

  // Biometric security scanner post tucked flush on west jamb at Y = -8.0m
  const scannerPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.32, 0.24), agedSteelMat);
  scannerPost.position.set(16.22, SLZ_Y + 0.66, -68.65);
  const scannerFace = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.06), screenAmberMat);
  scannerFace.position.set(16.22, SLZ_Y + 1.12, -68.52);
  scene.add(scannerPost, scannerFace);

  // Flush industrial bulkhead status panel & pressure conduit on east vestibule wall (replaces removed lift doors)
  const vestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 1.10), darkPanelMat);
  vestPanel.position.set(20.06, SLZ_Y + 1.55, -70.2);
  const vestScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.54),
    new THREE.MeshStandardMaterial({
      map: makeSubLevelMonitorTexture('BULKHEAD 00 // -8.0M', 'AIRLOCK SEAL: NOMINAL', '#7ad8ec'),
      emissive: 0x227894,
      emissiveIntensity: 0.35,
      roughness: 0.28,
    })
  );
  vestScreen.rotation.y = -Math.PI / 2;
  vestScreen.position.set(19.97, SLZ_Y + 1.72, -70.2);
  scene.add(vestPanel, vestScreen);
  addWallSign(20.08, SLZ_Y + 2.65, -70.2, -Math.PI / 2, 'SECTOR 00 ENTRY', 'BIO-CONTAINMENT // LEVEL -01', '#7ad8ec');

  // Vestibule overhead conduits & lighting
  addConduitPipe(16.1, SLZ_Y + 3.72, -72.2, 16.1, SLZ_Y + 3.72, -68.2, 0.09);
  addConduitPipe(20.0, SLZ_Y + 3.72, -72.2, 20.0, SLZ_Y + 3.72, -68.2, 0.09);
  addCeilingLight(SHAFT_CX, -70.2, 9.5, 19.5, 0xe0842c, 0xdcecf5, 0.14, 15.0, SLZ_CEIL_Y - 0.08, SLZ_CEIL_Y);
  addEmergencyBeacon(SHAFT_CX, -68.6, 0xffaa38, SLZ_CEIL_Y);

  // ============================================================
  // AREA B: SUB-LEVEL CONTAINMENT WING (CELLS A & B AT Y = -8.0m)
  // Preserves Vance at (29.1, -8.0, -70.6) & Julian at (13.5, -8.0, -70.6) 100%!
  // Both cells are fully subterranean with solid south concrete walls & north observation windows!
  // ============================================================
  const buildSubterraneanCell = (
    id: string,
    minX: number,
    maxX: number,
    centerX: number,
    subjectTitle: string,
    subjectSub: string,
    accentHex: string,
    benchX: number,
    monitorX: number,
    monitorFacing: number,
    stanchionX: number
  ) => {
    // Clinical cell floor & ceiling at Y = -8.0m .. -3.8m (not walkable by player/zombies since sealed)
    addRoomFloorCeil(id, 'research', minX, maxX, -72.4, -68.0, SLZ_Y, SLZ_CEIL_Y, false);

    // Solid subterranean back (south) and side walls (west, east)
    addSlzWall(minX, -68.0, maxX, -68.0, 0, WALL_H, true);
    addSlzWall(minX, -72.4, minX, -68.0, 0, WALL_H, true);
    addSlzWall(maxX, -72.4, maxX, -68.0, 0, WALL_H, true);

    // North observation wall facing Observation Corridor (z = -72.4)
    addSlzWall(minX, -72.4, maxX, -72.4, 0, 0.72, true);
    addSlzWall(minX, -72.4, maxX, -72.4, 2.90, WALL_H, false);

    // Reinforced steel observation window frame + clear low-glare glass
    const fL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.22, 0.42), trimMat);
    fL.position.set(minX + 0.11, SLZ_Y + 1.81, -72.4);
    const fR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.22, 0.42), trimMat);
    fR.position.set(maxX - 0.11, SLZ_Y + 1.81, -72.4);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, 0.09, 0.46), trimMat);
    sill.position.set(centerX, SLZ_Y + 0.72, -72.4);
    const head = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX, 0.09, 0.46), trimMat);
    head.position.set(centerX, SLZ_Y + 2.88, -72.4);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(maxX - minX - 0.42, 2.12, 0.05), cellGlassMat);
    glass.position.set(centerX, SLZ_Y + 1.81, -72.4);
    scene.add(fL, fR, sill, head, glass);

    // Subject identification header facing north into Observation Corridor (cleanly offset from wall)
    addWallSign(centerX, SLZ_Y + 3.48, -72.69, Math.PI, subjectTitle, subjectSub, accentHex);

    // Corridor-side vital-signs intercom panel mounted flush below the window sill
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.12), darkPanelMat);
    panel.position.set(centerX, SLZ_Y + 0.48, -72.71);
    const intercomScreenMat = new THREE.MeshStandardMaterial({
      map: makeSubLevelMonitorTexture(subjectTitle, 'VITALS: STABLE // SEALED', accentHex),
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.32,
      roughness: 0.25,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.22), intercomScreenMat);
    screen.position.set(centerX, SLZ_Y + 0.48, -72.78);
    screen.rotation.y = Math.PI;
    scene.add(panel, screen);

    // Grounded cell furnishings well clear (>1.5m) of character at (centerX, -8.0, -70.6)
    const benchBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.42, 1.75), trimMat);
    benchBase.position.set(benchX, SLZ_Y + 0.21, -69.5);
    benchBase.castShadow = true;
    benchBase.receiveShadow = true;
    const benchPad = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 1.70), cellBenchPadMat);
    benchPad.position.set(benchX, SLZ_Y + 0.46, -69.5);
    const monBody = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.62, 0.88), trimMat);
    monBody.position.set(monitorX, SLZ_Y + 1.68, -69.8);
    const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.48), cellWallMonitorMat);
    monScreen.rotation.y = monitorFacing;
    monScreen.position.set(monitorX + (monitorFacing > 0 ? 0.06 : -0.06), SLZ_Y + 1.68, -69.8);
    scene.add(benchBase, benchPad, monBody, monScreen);

    // Slim medical & bio-monitoring stanchion tucked into far south corner (>1.8m clear of character)
    const stGroup = new THREE.Group();
    stGroup.position.set(stanchionX, SLZ_Y, -68.65);
    const stBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 10), trimMat);
    stBase.position.y = 0.04;
    const stPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.85, 8), medicalWhiteMat);
    stPole.position.y = 0.96;
    const stBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.18), medicalWhiteMat);
    stBox.position.set(0, 1.38, 0);
    const stScr = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.14), screenGreenMat);
    stScr.position.set(0, 1.38, -0.095);
    stScr.rotation.y = Math.PI;
    const stDome = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.10, 10), trimMat);
    stDome.position.set(0, WALL_H - 0.06, 0);
    stGroup.add(stBase, stPole, stBox, stScr, stDome);
    scene.add(stGroup);

    // Dedicated clinical interior ceiling light inside cell so Vance & Julian are always crisply lit
    addCeilingLight(centerX, -70.4, 13.5, 17.5, 0xb8dcf0, 0xf2faff, 0.04, 14.0, SLZ_CEIL_Y - 0.08, SLZ_CEIL_Y);

    return { glass, intercomScreenMat };
  };

  // Cell B (Julian, Subject 07): x: 11.2..15.8, z: -72.4..-68.0, Y = -8.0m
  buildSubterraneanCell(
    'slz_cell_b',
    11.2,
    15.8,
    13.5,
    'CELL B — SUBJECT 07',
    'JULIAN // RES. ASST.',
    '#7ad8ec',
    15.22,
    11.48,
    Math.PI / 2,
    15.22
  );

  // Cell A (Vance, Subject 04): x: 26.8..31.4, z: -72.4..-68.0, Y = -8.0m
  const cellARefs = buildSubterraneanCell(
    'slz_cell_a',
    26.8,
    31.4,
    29.1,
    'CELL A — SUBJECT 04',
    'VANCE // TECH / SEC',
    '#e6a832',
    27.38,
    31.12,
    -Math.PI / 2,
    27.38
  );

  // Realistic sealed armored containment cell access doors mounted flush on west/east corridor piers
  addSealedContainmentDoor(10.88, -74.3, Math.PI / 2, 'CELL B ACCESS — SUBJ 07', '#7ad8ec', SLZ_Y);
  addSealedContainmentDoor(33.12, -74.3, -Math.PI / 2, 'CELL A ACCESS — SUBJ 04', '#e6a832', SLZ_Y);

  // ============================================================
  // AREA C: OBSERVATION CORRIDOR (x: 10.6..33.4, z: -79.0..-72.4, Y = -8.0m)
  // Connects Entrance Vestibule, Cell B (Julian), Cell A (Vance), Ops & Testing Chamber
  // ============================================================
  addRoomFloorCeil('slz_obs_corridor', 'research', 10.6, 33.4, -79.0, -72.4, SLZ_Y, SLZ_CEIL_Y, true);

  // Corridor perimeter walls
  addSlzWall(10.6, -79.0, 10.6, -72.4, 0, WALL_H, true); // West end wall
  addSlzWall(33.4, -79.0, 33.4, -72.4, 0, WALL_H, true); // East end wall
  addSlzWall(10.6, -72.4, 11.2, -72.4, 0, WALL_H, true); // South-west corner filler
  addSlzWall(20.4, -72.4, 26.8, -72.4, 0, WALL_H, true); // South-center bulkhead
  addSlzWall(31.4, -72.4, 33.4, -72.4, 0, WALL_H, true); // South-east corner filler

  // Corridor north wall at z = -79.0 (SINGLE non-duplicated partition wall! Upper 4.2..6.2m added cleanly in Area E)
  addSlzWall(10.6, -79.0, 14.5, -79.0, 0, WALL_H, true);
  addSlzWall(14.5, -79.0, 18.5, -79.0, 3.25, WALL_H, false);
  addArchwayFrame(16.5, -79.0, 4.0, 3.25, 'EW', SLZ_Y);
  addWallSign(16.5, SLZ_Y + 3.68, -78.67, 0, 'CENTRAL TESTING CHAMBER', 'CHIMERA-0 CONTAINMENT BAY', '#7ad8ec');

  addSlzWall(18.5, -79.0, 27.2, -79.0, 0, WALL_H, true);
  addSlzWall(27.2, -79.0, 30.8, -79.0, 3.25, WALL_H, false);
  addArchwayFrame(29.0, -79.0, 3.6, 3.25, 'EW', SLZ_Y);
  addWallSign(29.0, SLZ_Y + 3.68, -78.67, 0, 'RESEARCH OPERATIONS', 'TELEMETRY & ARCHIVES', '#e6a832');
  addSlzWall(30.8, -79.0, 33.4, -79.0, 0, WALL_H, true);

  // Observation Stations cleanly spaced against south-center bulkhead (x: 20.4..26.8 -> 21.6, 23.6, 25.6 -> zero overlap!)
  addWorkstation('slz_obs_station_b', 21.6, SLZ_Y, -73.25, Math.PI, screenBlueMat, true);
  addWorkstation('slz_obs_station_a', 25.6, SLZ_Y, -73.25, Math.PI, screenAmberMat, true);
  addWallSign(23.6, SLZ_Y + 2.95, -72.69, Math.PI, 'OBSERVATION CORRIDOR', 'PROTOCOL: GENESIS — CONTAINMENT MONITORING', '#8be8ff');

  // Damaged / tilted CRT monitor (screen parented directly to CRT chassis so zero diagonal clipping!)
  const obsTable = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.78, 0.62), agedSteelMat);
  obsTable.position.set(23.6, SLZ_Y + 0.39, -73.12);
  obsTable.castShadow = true;
  obsTable.receiveShadow = true;

  const dmgCrt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.36), darkPanelMat);
  dmgCrt.position.set(23.42, SLZ_Y + 0.96, -73.10);
  dmgCrt.rotation.set(0.06, 0.28, -0.10);
  const dmgScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.26),
    new THREE.MeshStandardMaterial({
      map: makeSubLevelMonitorTexture('LOCKDOWN // 03:17', 'ERR: CHIMERA-0 BREACH', '#ff8c24'),
      emissive: 0xc86410,
      emissiveIntensity: 0.45,
    })
  );
  dmgScreen.position.set(0, 0, -0.184);
  dmgScreen.rotation.y = Math.PI;
  dmgCrt.add(dmgScreen);

  const folderStack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.24), dossierPaperMat);
  folderStack.position.set(23.90, SLZ_Y + 0.82, -73.10);
  folderStack.rotation.y = 0.22;
  scene.add(obsTable, dmgCrt, folderStack);

  // Emergency lockdown notice board on north wall between the two archways
  addDocumentBoard(
    22.8,
    SLZ_Y + 2.05,
    -78.68,
    0,
    2.6,
    1.3,
    'EMERGENCY LOCKDOWN NOTICE // 03:17',
    'SUB-LEVEL ZERO — CONTAINMENT PROTOCOL',
    [
      'LOCKDOWN: ACTIVE',
      'CELL A: SUBJ-04',
      'CELL B: SUBJ-07',
      'BIO-SEAL: ENGAGED',
      'EVACUATION: DENIED',
      'AUTH: DR. THORNE',
      'INCIDENT LOG 89-B',
      'RESONANCE SPIKE',
      'CHAMBER 00 SEALED',
      'DO NOT OVERRIDE',
      'OBSERVATION ONLY',
      'REPORT TO OPS',
      'CHIMERA-0 STATUS:',
      'CONTAINMENT HOLD',
      'POWER REROUTED',
      'SANCTUM LOCKED',
      'CLEARANCE LVL 5',
      'END TRANSMISSION',
    ],
    'LOCKDOWN 03:17',
    '#e6942a'
  );

  // Abandoned rolling stainless medical cart tucked cleanly at west corridor corner
  const medCartGroup = new THREE.Group();
  medCartGroup.position.set(11.35, SLZ_Y, -77.6);
  for (const cx of [-0.40, 0.40]) {
    for (const cz of [-0.24, 0.24]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.84, 8), trimMat);
      leg.position.set(cx, 0.44, cz);
      const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 8), darkPanelMat);
      caster.rotation.z = Math.PI / 2;
      caster.position.set(cx, 0.032, cz);
      medCartGroup.add(leg, caster);
    }
  }
  const cartLowShelf = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.04, 0.52), medicalWhiteMat);
  cartLowShelf.position.set(0, 0.24, 0);
  const cartTopShelf = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.05, 0.56), medicalWhiteMat);
  cartTopShelf.position.set(0, 0.86, 0);
  const cartDrawer = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.48), trimMat);
  cartDrawer.position.set(0, 0.74, 0);
  const cartHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.52), agedSteelMat);
  cartHandle.position.set(0.47, 0.96, 0);
  const cartTray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.30), dossierPaperMat);
  cartTray.position.set(-0.08, 0.905, 0);
  medCartGroup.add(cartLowShelf, cartTopShelf, cartDrawer, cartHandle, cartTray);
  scene.add(medCartGroup);
  colliders.push({
    minX: 11.35 - 0.48,
    maxX: 11.35 + 0.48,
    minZ: -77.6 - 0.30,
    maxZ: -77.6 + 0.30,
    minY: SLZ_Y,
    maxY: SLZ_Y + 0.98,
    kind: 'prop',
    tag: 'slz_obs_medcart',
  });

  // Corridor ceiling structural ribs, overhead conduits & balanced lighting
  for (let rx = 12.8; rx <= 31.2; rx += 4.6) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 6.4), trimMat);
    rib.position.set(rx, SLZ_CEIL_Y - 0.11, -75.7);
    scene.add(rib);
  }
  addConduitPipe(11.0, SLZ_Y + 3.78, -75.7, 33.0, SLZ_Y + 3.78, -75.7, 0.11);
  addFloorMarking(22.0, -75.7, 18.0, 0.18, 0x6beeff, 0.28, SLZ_Y);

  addCeilingLight(14.0, -75.7, 9.5, 20.5, 0xd87a30, 0xe4f5ff, 0.12, 17.5, SLZ_CEIL_Y - 0.08, SLZ_CEIL_Y);
  addCeilingLight(22.0, -75.7, 9.5, 20.5, 0xd87a30, 0xe4f5ff, 0.14, 17.5, SLZ_CEIL_Y - 0.08, SLZ_CEIL_Y);
  addCeilingLight(30.0, -75.7, 9.5, 20.5, 0xd87a30, 0xe4f5ff, 0.12, 17.5, SLZ_CEIL_Y - 0.08, SLZ_CEIL_Y);
  addEmergencyBeacon(22.0, -78.3, 0xffaa38, SLZ_CEIL_Y);

  // ============================================================
  // AREA D: RESEARCH OPERATIONS ROOM (x: 24.0..42.0, z: -93.0..-79.0, Y = -8.0m)
  // Monitoring terminals, Chimera-0 docs, falsified safety records
  // ============================================================
  addRoomFloorCeil('slz_research_ops', 'research', 24.0, 42.0, -93.0, -79.0, SLZ_Y, SLZ_CEIL_Y, true);

  // Perimeter walls
  addSlzWall(33.4, -79.0, 42.0, -79.0, 0, WALL_H, true); // South-east extension
  addSlzWall(42.0, -93.0, 42.0, -79.0, 0, WALL_H, true); // East perimeter wall

  // West partition wall shared with Area E (Central Testing Chamber) at x = 24.0
  addSlzWall(24.0, -83.2, 24.0, -79.0, 0, WALL_H, true);
  addSlzWall(24.0, -87.0, 24.0, -83.2, 3.25, WALL_H, false);
  addArchwayFrame(24.0, -85.1, 3.8, 3.25, 'NS', SLZ_Y);
  addSlzWall(24.0, -88.0, 24.0, -87.0, 0, WALL_H, true);

  // Reinforced observation window into Central Testing Chamber (z: -92.0..-88.0)
  addSlzWall(24.0, -92.0, 24.0, -88.0, 0, 0.95, true);
  addSlzWall(24.0, -92.0, 24.0, -88.0, 2.88, WALL_H, false);
  const opsWinGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.90, 3.76), cellGlassMat);
  opsWinGlass.position.set(24.0, SLZ_Y + 1.91, -90.0);
  const opsWinSill = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 4.0), trimMat);
  opsWinSill.position.set(24.0, SLZ_Y + 0.95, -90.0);
  const opsWinHead = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 4.0), trimMat);
  opsWinHead.position.set(24.0, SLZ_Y + 2.88, -90.0);
  const opsWinJambN = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.96, 0.20), trimMat);
  opsWinJambN.position.set(24.0, SLZ_Y + 1.91, -91.90);
  const opsWinJambS = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.96, 0.20), trimMat);
  opsWinJambS.position.set(24.0, SLZ_Y + 1.91, -88.10);
  scene.add(opsWinGlass, opsWinSill, opsWinHead, opsWinJambN, opsWinJambS);
  addSlzWall(24.0, -93.0, 24.0, -92.0, 0, WALL_H, true);

  // North wall at z = -93.0 bordering Area F (Dr. Thorne's Sealed Observation Sanctum, grounded at Y = -8.0m)
  addSlzWall(24.0, -93.0, 26.0, -93.0, 0, WALL_H, true);
  addSlzWall(26.0, -93.0, 29.2, -93.0, 0, 0.95, true);
  addSlzWall(26.0, -93.0, 29.2, -93.0, 2.88, WALL_H, false);
  const sanctumSouthGlass = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.90, 0.06), cellGlassMat);
  sanctumSouthGlass.position.set(27.6, SLZ_Y + 1.91, -93.0);
  const sanctumSouthSill = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.09, 0.46), trimMat);
  sanctumSouthSill.position.set(27.6, SLZ_Y + 0.95, -93.0);
  const sanctumSouthHead = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.09, 0.46), trimMat);
  sanctumSouthHead.position.set(27.6, SLZ_Y + 2.88, -93.0);
  const sanctumSouthJambW = new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.96, 0.46), trimMat);
  sanctumSouthJambW.position.set(26.10, SLZ_Y + 1.91, -93.0);
  const sanctumSouthJambE = new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.96, 0.46), trimMat);
  sanctumSouthJambE.position.set(29.10, SLZ_Y + 1.91, -93.0);
  scene.add(sanctumSouthGlass, sanctumSouthSill, sanctumSouthHead, sanctumSouthJambW, sanctumSouthJambE);

  // Sealed biometric bulkhead wall & dynamically unlockable door to Dr. Thorne's Observation Sanctum
  // Sealed by default (doorId: 'slz_sanctum_door'); unlocks upon defeating Vance: The Overloaded (Phase 6.7.7)
  addSlzWall(29.2, -93.0, 30.2, -93.0, 0, WALL_H, true);
  addSlzWall(30.2, -93.0, 32.2, -93.0, 2.75, WALL_H, false);
  addSlzWall(32.2, -93.0, 42.0, -93.0, 0, WALL_H, true);

  const sanctumLockLedMat = new THREE.MeshStandardMaterial({
    color: 0xd93224,
    emissive: 0xc82214,
    emissiveIntensity: 1.85,
    roughness: 0.3,
  });
  const sanctumFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 2.75, 0.56), trimMat);
  sanctumFrameL.position.set(30.2, SLZ_Y + 1.375, -93.0);
  const sanctumFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 2.75, 0.56), trimMat);
  sanctumFrameR.position.set(32.2, SLZ_Y + 1.375, -93.0);
  const sanctumHeader = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.22, 0.60), agedSteelMat);
  sanctumHeader.position.set(31.2, SLZ_Y + 2.75, -93.0);
  const sanctumDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.94, 2.66, 0.22), agedSteelMat);
  sanctumDoorLeaf.position.set(31.2, SLZ_Y + 1.33, -93.0);
  const sanctumLockBar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 0.28), darkPanelMat);
  sanctumLockBar.position.set(0, -0.08, 0);
  sanctumDoorLeaf.add(sanctumLockBar);
  const sanctumLockLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.32), sanctumLockLedMat);
  sanctumLockLed.position.set(0.68, 0.28, 0);
  sanctumDoorLeaf.add(sanctumLockLed);
  scene.add(sanctumFrameL, sanctumFrameR, sanctumHeader, sanctumDoorLeaf);

  const SANCTUM_DOOR_ID = 'slz_sanctum_door';
  colliders.push({
    minX: 30.15,
    maxX: 32.25,
    minZ: -93.30,
    maxZ: -92.70,
    minY: SLZ_Y,
    maxY: SLZ_Y + 3.0,
    kind: 'door',
    doorId: SANCTUM_DOOR_ID,
    tag: 'slz_sanctum_door_seal',
  });
  addWallSign(31.2, SLZ_Y + 3.48, -92.67, 0, 'DR. THORNE — SANCTUM', 'RESTRICTED // PROTOCOL LOCKOUT', '#d94832');

  // Central Monitoring Terminal Island (x = 33.2, z = -85.8 — >4.5m navigable loop all around!)
  addWorkstation('slz_ops_mainframe_w', 32.1, SLZ_Y, -85.8, -Math.PI / 2, screenGreenMat, true);
  addWorkstation('slz_ops_mainframe_e', 34.3, SLZ_Y, -85.8, Math.PI / 2, screenAmberMat, true);
  addPropBox(33.2, SLZ_Y + 0.56, -85.8, 0.9, 1.12, 1.5, darkPanelMat, true, 'slz_ops_tape_core');
  const tapeReel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12), agedSteelMat);
  tapeReel1.rotation.x = Math.PI / 2;
  tapeReel1.position.set(33.0, SLZ_Y + 0.88, -85.02);
  const tapeReel2 = tapeReel1.clone();
  tapeReel2.position.set(33.4, SLZ_Y + 0.88, -85.02);
  scene.add(tapeReel1, tapeReel2);

  // Dr. Thorne's Chimera-0 Documentation & Falsified Safety Records Wall (East Wall)
  addDocumentBoard(
    41.68,
    SLZ_Y + 2.10,
    -85.8,
    -Math.PI / 2,
    3.4,
    1.55,
    'PROJECT CHIMERA-0 // ARCHIVED RESEARCH',
    'DIRECTOR: DR. A. THORNE — SUB-LEVEL ZERO',
    [
      'CHIMERA-0 TRIALS:',
      'BIO-RESONANCE +410%',
      'CELLULAR DECAY: HI',
      'SUBJ-04: RESISTANT',
      'SUBJ-07: ANALYTICAL',
      'KEEP BOTH CONFINED',
      'SAFETY AUDIT 1989:',
      'SHIELDING: FAILED',
      'CONTAINMENT: CRIT.',
      'THORNE OVERRIDE:',
      'MARKED "NOMINAL"',
      'RECORDS ALTERED',
      'PROTOCOL: GENESIS',
      'STAGE 1: ISOLATE',
      'STAGE 2: AMPLIFY',
      'CHAMBER 00 READY',
      'DO NOT NOTIFY',
      'COMMAND STAFF',
    ],
    'SAFETY AUDIT FALSIFIED',
    '#d94432'
  );

  // Archived research shelving, filing lockers & abandoned workstation along room perimeter
  addShelvingRack('slz_ops_archive_ne', 41.0, -90.5, -Math.PI / 2, 2.4, 2.25, true, SLZ_Y);
  addShelvingRack('slz_ops_archive_se', 41.0, -81.2, -Math.PI / 2, 2.4, 2.25, true, SLZ_Y);
  addLockerBank('slz_ops_files_n', 36.8, SLZ_Y, -92.3, 0, 2.2, 2.15, true);
  addWorkstation('slz_ops_desk_s', 37.2, SLZ_Y, -79.9, Math.PI, screenBlueMat, true);
  addElectricalCabinet('slz_ops_breaker_sw', 24.8, -80.2, Math.PI / 2, true, SLZ_Y);

  // Operations conduits & lighting
  addConduitPipe(24.6, SLZ_Y + 3.80, -85.8, 41.4, SLZ_Y + 3.80, -85.8, 0.10);
  addCeilingLight(29.5, -83.5, 9.5, 21.0, 0xd87c30, 0xe8f6ff, 0.14, 18.0, SLZ_CEIL_Y - 0.08, SLZ_CEIL_Y);
  addCeilingLight(37.5, -83.5, 9.0, 20.0, 0xd87c30, 0xe8f6ff, 0.16, 18.0, SLZ_CEIL_Y - 0.08, SLZ_CEIL_Y);
  addCeilingLight(33.5, -90.2, 9.0, 20.0, 0xd87c30, 0xe8f6ff, 0.14, 17.5, SLZ_CEIL_Y - 0.08, SLZ_CEIL_Y);
  addEmergencyBeacon(31.2, -92.0, 0xff5238, SLZ_CEIL_Y);

  // ============================================================
  // AREA E: SUB-LEVEL CENTRAL TESTING CHAMBER (x: -6.0..24.0, z: -103.0..-79.0, Y = -8.0m)
  // Large 30m x 24m boss-ready underground arena (6.2m vaulted ceiling -> Y = -1.8m)
  // ============================================================
  addRoomFloorCeil('slz_testing_chamber', 'industrial', -6.0, 24.0, -103.0, -79.0, SLZ_Y, TESTING_CEIL_Y, true);

  // South wall at z = -79.0 (NON-OVERLAPPING! x: -6.0..10.6 full 6.2m; x: 10.6..24.0 upper extension ONLY from 4.2m..6.2m)
  addSlzWall(-6.0, -79.0, 10.6, -79.0, 0, TESTING_H, true);
  addSlzWall(10.6, -79.0, 24.0, -79.0, WALL_H, TESTING_H, false); // Seals cleanly above Area C's 4.2m ceiling (zero duplication!)
  addSlzWall(-6.0, -103.0, -6.0, -79.0, 0, TESTING_H, true); // West wall
  addSlzWall(-6.0, -103.0, 24.0, -103.0, 0, TESTING_H, true); // North wall

  // Upper east wall sealing above Area D (4.2m -> 6.2m) so zero light leaks
  addSlzWall(24.0, -93.0, 24.0, -79.0, WALL_H, TESTING_H, false);

  // East wall shared with Area F (Dr. Thorne's Observation Sanctum, z: -103.0..-93.0, grounded at Y = -8.0m):
  addSlzWall(24.0, -103.0, 24.0, -93.0, 0, 0.95, true);
  addSlzWall(24.0, -103.0, 24.0, -101.4, 0.95, 3.05, false);
  addSlzWall(24.0, -94.6, 24.0, -93.0, 0.95, 3.05, false);
  addSlzWall(24.0, -103.0, 24.0, -93.0, 3.05, TESTING_H, false);

  // Panoramic Sanctum Observation Window framing & mullions (grounded eye-level view into Testing Chamber)
  const panSill = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 7.0), trimMat);
  panSill.position.set(24.0, SLZ_Y + 0.95, -98.0);
  const panHead = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 7.0), trimMat);
  panHead.position.set(24.0, SLZ_Y + 3.05, -98.0);
  const panGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.04, 6.72), cellGlassMat);
  panGlass.position.set(24.0, SLZ_Y + 2.00, -98.0);
  const panJambN = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.12, 0.22), trimMat);
  panJambN.position.set(24.0, SLZ_Y + 2.00, -101.30);
  const panJambS = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.12, 0.22), trimMat);
  panJambS.position.set(24.0, SLZ_Y + 2.00, -94.70);
  scene.add(panSill, panHead, panGlass, panJambN, panJambS);
  for (const mz of [-100.2, -98.0, -95.8]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.20, 2.08, 0.12), trimMat);
    mullion.position.set(24.0, SLZ_Y + 2.00, mz);
    scene.add(mullion);
  }
  addWallSign(23.67, SLZ_Y + 3.68, -98.0, -Math.PI / 2, 'OBSERVATION SANCTUM', 'DR. THORNE — RESTRICTED OVERLOOK', '#e6a832');

  // Heavy structural concrete buttress columns & overhead gantry trusses along the 30m x 24m chamber
  // West wall (solid concrete): full-height buttresses aligned with overhead gantry trusses
  for (const bz of [-99.0, -91.0, -83.0]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, TESTING_H, 0.55), bunkerConcreteMat);
    col.position.set(-5.65, SLZ_Y + TESTING_H * 0.5, bz);
    col.castShadow = true;
    col.receiveShadow = true;
    scene.add(col);
  }
  // East wall (windowed): buttresses positioned strictly on solid structural piers so ALL observation windows remain 100% unobstructed
  // (-82.4 south of Ops archway, -87.5 pier between Ops archway & Ops window, -93.2 bulkhead pier between Ops window & Sanctum panoramic window)
  for (const bz of [-82.4, -87.5, -93.2]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, TESTING_H, 0.55), bunkerConcreteMat);
    col.position.set(23.65, SLZ_Y + TESTING_H * 0.5, bz);
    col.castShadow = true;
    col.receiveShadow = true;
    scene.add(col);
  }
  // Longitudinal steel transfer girder along east upper wall carrying overhead gantry trusses across the window spans
  const eastTransferGirder = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 23.2), agedSteelMat);
  eastTransferGirder.position.set(23.65, TESTING_CEIL_Y - 0.24, -91.0);
  scene.add(eastTransferGirder);

  for (const bz of [-99.0, -91.0, -83.0]) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(29.6, 0.36, 0.38), agedSteelMat);
    truss.position.set(9.0, TESTING_CEIL_Y - 0.24, bz);
    scene.add(truss);
  }

  // North wall giant identification signage
  addWallSign(9.0, SLZ_Y + 4.55, -102.67, 0, 'CENTRAL TESTING CHAMBER 00', 'PROJECT CHIMERA-0 // BIO-CONTAINMENT ARENA', '#7ad8ec');

  // Central Containment Pylon at (9.0, -8.0, -91.0) — compact core with 10m+ open 360° arena clearance!
  const ringBase = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.8, 0.05, 8), agedSteelMat);
  ringBase.position.set(9.0, SLZ_Y + 0.025, -91.0);
  ringBase.receiveShadow = true;
  scene.add(ringBase);
  addFloorMarking(9.0, -91.0, 9.8, 9.8, 0xe6a832, 0.26, SLZ_Y);

  const corePlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.48, 0.96, 12), trimMat);
  corePlinth.position.set(9.0, SLZ_Y + 0.48, -91.0);
  corePlinth.castShadow = true;
  corePlinth.receiveShadow = true;
  const coreCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.24, 0.16, 12), hazardNosingMat);
  coreCollar.position.set(9.0, SLZ_Y + 1.02, -91.0);
  const coreChamber = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.65, 12), cellGlassMat);
  coreChamber.position.set(9.0, SLZ_Y + 1.92, -91.0);
  const coreSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.55, 10), cyanCoreMat);
  coreSpire.position.set(9.0, SLZ_Y + 1.92, -91.0);
  scene.add(corePlinth, coreCollar, coreChamber, coreSpire);
  staticSolidMeshes.push(corePlinth);
  colliders.push({
    minX: 9.0 - 1.38,
    maxX: 9.0 + 1.38,
    minZ: -91.0 - 1.38,
    maxZ: -91.0 + 1.38,
    minY: SLZ_Y,
    maxY: SLZ_Y + 3.0,
    kind: 'machine',
    tag: 'slz_chimera_core',
  });
  supportSurfaces.push({
    id: 'slz_chimera_core',
    minX: 9.0 - 1.38,
    maxX: 9.0 + 1.38,
    minZ: -91.0 - 1.38,
    maxZ: -91.0 + 1.38,
    topY: SLZ_Y + 1.1,
  });

  // Overhead Suspended Containment Emitter Ring (4.2..6.2m above SLZ floor, zero floor obstruction)
  const upperRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.22, 10, 24), agedSteelMat);
  upperRing.rotation.x = Math.PI / 2;
  upperRing.position.set(9.0, SLZ_Y + 4.35, -91.0);
  const upperGlowRing = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.08, 8, 24), cyanCoreMat);
  upperGlowRing.rotation.x = Math.PI / 2;
  upperGlowRing.position.set(9.0, SLZ_Y + 4.18, -91.0);
  scene.add(upperRing, upperGlowRing);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.9, 8), trimMat);
    strut.position.set(9.0 + Math.cos(ang) * 3.1, SLZ_Y + 5.30, -91.0 + Math.sin(ang) * 3.1);
    scene.add(strut);
  }

  // Elevated West Observation Platform (Y = -6.0m = SLZ_Y + 2.0m) with wide dual staircases (full player & zombie nav support!)
  addWalkablePlatform('plat_slz_testing_obs', -5.4, -1.8, -95.6, -86.4, SLZ_Y + 2.0, ['E'], SLZ_Y);
  addWalkableStairs('stairs_slz_testing_s', -5.2, -2.0, -86.4, -82.4, SLZ_Y + 2.0, SLZ_Y, 'z', 9);
  addWalkableStairs('stairs_slz_testing_n', -5.2, -2.0, -99.6, -95.6, SLZ_Y, SLZ_Y + 2.0, 'z', 9);
  addWorkstation('slz_testing_obs_console', -4.5, SLZ_Y + 2.0, -91.0, Math.PI / 2, screenBlueMat, true);

  // Corner Industrial Cooling Machinery (tucked strictly in far corners, preserving full open arena!)
  const addCornerMachinery = (id: string, x: number, z: number) => {
    addPropBox(x, SLZ_Y + 1.35, z, 2.2, 2.7, 2.2, agedSteelMat, true, id);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 3.4, 10), conduitMat);
    pipe.position.set(x, SLZ_Y + 4.4, z);
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.28), amberLampMat);
    beacon.position.set(x, SLZ_Y + 2.78, z);
    scene.add(pipe, beacon);
  };
  addCornerMachinery('slz_machinery_nw', -4.4, -101.4);
  addCornerMachinery('slz_machinery_ne', 20.6, -101.5);
  addCornerMachinery('slz_machinery_sw', -4.4, -80.6);
  addCornerMachinery('slz_machinery_se', 22.3, -80.6);

  // Overhead high-bay industrial lighting (flush mounted to TESTING_CEIL_Y = -1.8m)
  addCeilingLight(2.0, -85.0, 10.5, 24.0, 0xd87a30, 0xe4f5ff, 0.14, 22.0, TESTING_CEIL_Y - 0.08, TESTING_CEIL_Y);
  addCeilingLight(16.0, -85.0, 10.5, 24.0, 0xd87a30, 0xe4f5ff, 0.14, 22.0, TESTING_CEIL_Y - 0.08, TESTING_CEIL_Y);
  addCeilingLight(9.0, -91.0, 12.0, 28.0, 0x58a8c4, 0xdcf6ff, 0.08, 24.0, TESTING_CEIL_Y - 0.08, TESTING_CEIL_Y);
  addCeilingLight(2.0, -97.0, 10.5, 24.0, 0xd87a30, 0xe4f5ff, 0.14, 22.0, TESTING_CEIL_Y - 0.08, TESTING_CEIL_Y);
  addCeilingLight(16.0, -97.0, 10.5, 24.0, 0xd87a30, 0xe4f5ff, 0.14, 22.0, TESTING_CEIL_Y - 0.08, TESTING_CEIL_Y);
  addEmergencyBeacon(9.0, -80.2, 0xffaa38, TESTING_CEIL_Y);

  // ============================================================
  // AREA F: OBSERVATION SANCTUM — DR. THORNE'S RESTRICTED RESEARCH AREA
  // (x: 24.0..38.0, z: -103.0..-93.0, grounded floor Y = -8.0m, ceiling Y = -3.8m, SEALED until Vance defeated)
  // ============================================================
  addRoomFloorCeil('slz_obs_sanctum', 'research', 24.0, 38.0, -103.0, -93.0, SANCTUM_FLOOR_Y, SANCTUM_CEIL_Y, true);

  // Solid perimeter walls enclosing the sealed Sanctum (continuous with Research Ops 4.2m ceiling)
  addSlzWall(38.0, -103.0, 38.0, -93.0, 0, WALL_H, true); // East wall
  addSlzWall(24.0, -103.0, 38.0, -103.0, 0, WALL_H, true); // North wall

  // Interior storytelling visible through panoramic Testing Chamber window & Research Operations viewport
  const thorneDesk = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.88, 3.6), agedSteelMat);
  thorneDesk.position.set(26.6, SANCTUM_FLOOR_Y + 0.44, -98.0);
  thorneDesk.castShadow = true;
  thorneDesk.receiveShadow = true;
  scene.add(thorneDesk);
  colliders.push({
    minX: 26.6 - 0.60,
    maxX: 26.6 + 0.60,
    minZ: -98.0 - 1.82,
    maxZ: -98.0 + 1.82,
    minY: SANCTUM_FLOOR_Y,
    maxY: SANCTUM_FLOOR_Y + 1.4,
    kind: 'prop',
    tag: 'slz_sanctum_desk',
  });

  // Detailed Cold-War CRT monitor bank on Thorne's desk (louvered rear housings + swivel stands + status LEDs so authentic from BOTH sides!)
  for (const dz of [-99.1, -98.0, -96.9]) {
    const monGroup = new THREE.Group();
    monGroup.position.set(26.52, SANCTUM_FLOOR_Y + 0.88, dz);
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.34), trimMat);
    pedestal.position.set(0.02, 0.03, 0);
    const frontHousing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.40, 0.58), agedSteelMat);
    frontHousing.position.set(0.08, 0.26, 0);
    const rearCrt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, 0.44), darkPanelMat);
    rearCrt.position.set(-0.10, 0.25, 0);
    // Rear cooling louver strips + amber telemetry status LED visible from panoramic window
    for (const ly of [0.18, 0.25, 0.32]) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.32), trimMat);
      louver.position.set(-0.215, ly, 0);
      monGroup.add(louver);
    }
    const powerLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.03, 0.03),
      dz === -98.0 ? screenBlueMat : screenAmberMat
    );
    powerLed.position.set(-0.215, 0.14, 0.16);
    const monScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.50, 0.31),
      new THREE.MeshStandardMaterial({
        map: makeSubLevelMonitorTexture(
          dz < -98.5 ? 'THORNE // GENESIS' : dz > -97.5 ? 'SUBJ 04 / 07 LOG' : 'CHIMERA-0 CORE',
          'CLEARANCE: DIRECTOR ONLY',
          dz === -98.0 ? '#6beeff' : '#ffaa38'
        ),
        emissive: dz === -98.0 ? 0x2a9cb8 : 0xc87414,
        emissiveIntensity: 0.55,
      })
    );
    monScreen.rotation.y = Math.PI / 2;
    monScreen.position.set(0.175, 0.26, 0);
    monGroup.add(pedestal, frontHousing, rearCrt, powerLed, monScreen);
    scene.add(monGroup);
  }

  // Illuminated Bio-Specimen Analyzer / Sanctum Containment Pylon in center of Sanctum (31.8, -8.0, -98.0)
  const sanctumPylonMat = new THREE.MeshStandardMaterial({
    color: 0xffaa30,
    emissive: 0xe68414,
    emissiveIntensity: 1.55,
    roughness: 0.28,
    metalness: 0.14,
  });
  const analyzerBase = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.88, 0.85, 12), trimMat);
  analyzerBase.position.set(31.8, SANCTUM_FLOOR_Y + 0.425, -98.0);
  const analyzerTube = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 1.95, 12), cellGlassMat);
  analyzerTube.position.set(31.8, SANCTUM_FLOOR_Y + 1.82, -98.0);
  const analyzerCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.75, 10), sanctumPylonMat);
  analyzerCore.position.set(31.8, SANCTUM_FLOOR_Y + 1.82, -98.0);
  const analyzerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.72, 0.32, 12), trimMat);
  analyzerCap.position.set(31.8, SANCTUM_FLOOR_Y + 2.95, -98.0);
  scene.add(analyzerBase, analyzerTube, analyzerCore, analyzerCap);
  colliders.push({
    minX: 31.8 - 0.86,
    maxX: 31.8 + 0.86,
    minZ: -98.0 - 0.86,
    maxZ: -98.0 + 0.86,
    minY: SANCTUM_FLOOR_Y,
    maxY: SANCTUM_FLOOR_Y + 3.2,
    kind: 'prop',
    tag: 'slz_sanctum_analyzer',
  });

  // Two compact wall-flush Emergency Purge Relays inside the Observation Sanctum (zero floor obstruction)
  const makePurgeRelayUnit = (x: number, z: number, facing: number, label: string) => {
    const g = new THREE.Group();
    g.position.set(x, SANCTUM_FLOOR_Y + 1.38, z);
    g.rotation.y = facing;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.14), darkPanelMat);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.04), agedSteelMat);
    bezel.position.set(0, 0, 0.07);
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xe6a832,
      emissive: 0xc87a14,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.10, 0.05), ledMat);
    ledBar.position.set(0, 0.14, 0.09);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.09), hazardNosingMat);
    lever.position.set(0, -0.06, 0.11);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.14),
      new THREE.MeshBasicMaterial({ map: makeSignTexture(label, 'EMERGENCY PURGE', '#6beeff') })
    );
    plaque.position.set(0, 0.40, 0.08);
    g.add(housing, bezel, ledBar, lever, plaque);
    scene.add(g);
    return { ledMat, lever };
  };
  const purgeRelayNW = makePurgeRelayUnit(25.4, -102.68, 0, 'PURGE RELAY A');
  const purgeRelaySE = makePurgeRelayUnit(36.0, -93.32, Math.PI, 'PURGE RELAY B');

  // Dr. Thorne's North Wall Research Directive Board
  addDocumentBoard(
    31.0,
    SANCTUM_FLOOR_Y + 2.05,
    -102.67,
    0,
    3.6,
    1.55,
    'OBSERVATION SANCTUM // DR. A. THORNE',
    'PROTOCOL: GENESIS — CLASSIFIED EYES ONLY',
    [
      'GENESIS DIRECTIVE:',
      'FINAL PHASE LOCKED',
      'HARVESTER SPECS:',
      '[REDACTED — LVL 5]',
      'XR-9 BLUEPRINT:',
      'VAULTED IN SANCTUM',
      'SUBJECT 04 VANCE:',
      'HIGH INSTABILITY',
      'NEURAL DRIFT +72%',
      'SUBJECT 07 JULIAN:',
      'HIGH COGNITION',
      'SECURITY RISK',
      'CHAMBER 00 OVERLOOK',
      'ALL EXITS SEALED',
      'EMERGENCY LOCKOUT',
      '03:17 TIMESTAMP',
      'DO NOT PERMIT',
      'EXTERNAL ACCESS',
    ],
    'RESTRICTED — THORNE',
    '#e6a832'
  );

  // Phase 6.7.16: Purpose-built Observation Sanctum experimental apparatus (replaces flat brown/black filler boxes!)
  // 1) East-South: X-12 Cryo-Reagent Vault Cabinet (x=37.2, z=-95.5)
  const cryoVault = new THREE.Group();
  cryoVault.position.set(37.2, SANCTUM_FLOOR_Y, -95.5);
  const cryoBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.25, 2.0), agedSteelMat);
  cryoBody.position.set(0.04, 1.125, 0);
  cryoBody.castShadow = true;
  cryoBody.receiveShadow = true;
  const cryoRecess = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.65, 1.68), darkPanelMat);
  cryoRecess.position.set(-0.31, 1.24, 0);
  const cryoGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.58, 1.60), cellGlassMat);
  cryoGlass.position.set(-0.34, 1.24, 0);
  cryoVault.add(cryoBody, cryoRecess, cryoGlass);
  // 2 interior shelves with glowing Compound X-12 reagent cylinders
  for (const sy of [0.85, 1.48]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 1.56), trimMat);
    shelf.position.set(-0.20, sy, 0);
    cryoVault.add(shelf);
    for (const vz of [-0.52, -0.18, 0.18, 0.52]) {
      const vial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8),
        sy > 1.2 ? cyanCoreMat : screenAmberMat
      );
      vial.position.set(-0.18, sy + 0.19, vz);
      cryoVault.add(vial);
    }
  }
  const cryoPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.22),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('COMPOUND X-12 VAULT', 'CRYO-STABILIZED REAGENTS', '#6beeff') })
  );
  cryoPlaque.rotation.y = -Math.PI / 2;
  cryoPlaque.position.set(-0.34, 2.12, 0);
  cryoVault.add(cryoPlaque);
  scene.add(cryoVault);
  colliders.push({
    minX: 37.2 - 0.42,
    maxX: 37.2 + 0.42,
    minZ: -95.5 - 1.02,
    maxZ: -95.5 + 1.02,
    minY: SANCTUM_FLOOR_Y,
    maxY: SANCTUM_FLOOR_Y + 2.3,
    kind: 'prop',
    tag: 'slz_sanctum_cab_s',
  });

  // 2) East-North: Chimera-0 Telemetry Mainframe Rack with magnetic tape reels & conduit link (x=37.2, z=-100.5)
  const mainframeRack = new THREE.Group();
  mainframeRack.position.set(37.2, SANCTUM_FLOOR_Y, -100.5);
  const mfChassis = new THREE.Mesh(new THREE.BoxGeometry(0.74, 2.30, 2.0), darkPanelMat);
  mfChassis.position.set(0.04, 1.15, 0);
  mfChassis.castShadow = true;
  mfChassis.receiveShadow = true;
  const mfFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.24, 1.92), agedSteelMat);
  mfFrame.position.set(-0.32, 1.15, 0);
  mainframeRack.add(mfChassis, mfFrame);
  // Dual magnetic tape reels + oscilloscope telemetry display + LED banks
  for (const rz of [-0.42, 0.42]) {
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.05, 14), agedSteelMat);
    reel.rotation.z = Math.PI / 2;
    reel.position.set(-0.36, 1.66, rz);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.07, 10), hazardNosingMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(-0.36, 1.66, rz);
    mainframeRack.add(reel, hub);
  }
  const mfScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.44),
    new THREE.MeshStandardMaterial({
      map: makeSubLevelMonitorTexture('CHIMERA-0 // X-12 BUS', 'RESONANCE LOCK: STANDBY', '#6beeff'),
      emissive: 0x2288a8,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    })
  );
  mfScreen.rotation.y = -Math.PI / 2;
  mfScreen.position.set(-0.36, 1.05, 0);
  mainframeRack.add(mfScreen);
  for (let i = 0; i < 6; i++) {
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.04, 0.08),
      i % 2 === 0 ? screenGreenMat : screenAmberMat
    );
    led.position.set(-0.36, 0.62, -0.60 + i * 0.24);
    mainframeRack.add(led);
  }
  scene.add(mainframeRack);
  colliders.push({
    minX: 37.2 - 0.42,
    maxX: 37.2 + 0.42,
    minZ: -100.5 - 1.02,
    maxZ: -100.5 + 1.02,
    minY: SANCTUM_FLOOR_Y,
    maxY: SANCTUM_FLOOR_Y + 2.35,
    kind: 'prop',
    tag: 'slz_sanctum_cab_n',
  });

  // 3) Dr. Thorne's X-12 Control Harness Pedestal beside his Sanctum staging spot (x=35.4, z=-98.0, flush east of Thorne)
  const x12Pedestal = new THREE.Group();
  x12Pedestal.position.set(35.85, SANCTUM_FLOOR_Y, -98.0);
  const pedBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.02, 0.92), agedSteelMat);
  pedBase.position.set(0, 0.51, 0);
  const pedDeck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.98), darkPanelMat);
  pedDeck.position.set(-0.04, 1.04, 0);
  pedDeck.rotation.z = 0.24;
  const pedScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.30),
    new THREE.MeshStandardMaterial({
      map: makeSubLevelMonitorTexture('X-12 HARNESS CTRL', 'DIRECT NEURAL COUPLING', '#6beeff'),
      emissive: 0x269ec0,
      emissiveIntensity: 0.52,
      roughness: 0.25,
    })
  );
  pedScreen.rotation.order = 'YXZ';
  pedScreen.rotation.y = -Math.PI / 2;
  pedScreen.rotation.x = -Math.PI / 2 + 0.24;
  pedScreen.position.set(-0.08, 1.12, 0);
  x12Pedestal.add(pedBase, pedDeck, pedScreen);
  scene.add(x12Pedestal);
  colliders.push({
    minX: 35.85 - 0.34,
    maxX: 35.85 + 0.34,
    minZ: -98.0 - 0.50,
    maxZ: -98.0 + 0.50,
    minY: SANCTUM_FLOOR_Y,
    maxY: SANCTUM_FLOOR_Y + 1.25,
    kind: 'prop',
    tag: 'slz_sanctum_x12_pedestal',
  });

  // Overhead X-12 power conduits linking the Sanctum Pylon to East Mainframe, Cryo Vault & Thorne's Desk
  addConduitPipe(31.8, SANCTUM_FLOOR_Y + 3.10, -98.0, 31.8, SANCTUM_FLOOR_Y + 3.65, -98.0, 0.10);
  addConduitPipe(26.6, SANCTUM_FLOOR_Y + 3.65, -98.0, 37.2, SANCTUM_FLOOR_Y + 3.65, -98.0, 0.08);
  addConduitPipe(37.2, SANCTUM_FLOOR_Y + 3.65, -100.5, 37.2, SANCTUM_FLOOR_Y + 3.65, -95.5, 0.07);
  addConduitPipe(37.2, SANCTUM_FLOOR_Y + 2.30, -100.5, 37.2, SANCTUM_FLOOR_Y + 3.65, -100.5, 0.07);
  addConduitPipe(37.2, SANCTUM_FLOOR_Y + 2.25, -95.5, 37.2, SANCTUM_FLOOR_Y + 3.65, -95.5, 0.07);

  // Dedicated cinematic Sanctum lighting (flush mounted to SANCTUM_CEIL_Y = -2.6m)
  addCeilingLight(28.5, -98.0, 11.5, 20.0, 0xe89838, 0xdff4ff, 0.06, 16.5, SANCTUM_CEIL_Y - 0.08, SANCTUM_CEIL_Y);
  addCeilingLight(34.5, -98.0, 10.0, 18.0, 0xd87a2c, 0xffe4b8, 0.06, 15.5, SANCTUM_CEIL_Y - 0.08, SANCTUM_CEIL_Y);

  // Phase 6.7.16: Reusable Environmental Reaction System (Cell A glass breach, X-09 conduits, Thorne X-12 apparatus)
  const environmentalReactions = new EnvironmentalReactionSystem({
    scene,
    slzFloorY: SLZ_Y,
    cellACenterX: 29.1,
    cellAGlassZ: -72.4,
    cellAGlassMesh: cellARefs.glass,
    cellAIntercomMat: cellARefs.intercomScreenMat,
    sanctumPylonPos: new THREE.Vector3(31.8, SANCTUM_FLOOR_Y, -98.0),
    thorneStagePos: new THREE.Vector3(34.4, SANCTUM_FLOOR_Y, -98.0),
    testingCorePos: new THREE.Vector3(9.0, SLZ_Y, -91.0),
    trimMat,
    agedSteelMat,
    hazardNosingMat,
  });

  // ============================================================
  // DEDICATED EMBER HOUND SPAWN POINTS FOR SUB-LEVEL ZERO
  // ============================================================
  houndSpawns.push(
    { id: 'hs_slz_obs', zone: 'sublevel_zero', x: 22.0, z: -76.0 },
    { id: 'hs_slz_ops', zone: 'sublevel_zero', x: 35.5, z: -82.5 },
    { id: 'hs_slz_test_w', zone: 'sublevel_zero', x: 2.0, z: -91.0 },
    { id: 'hs_slz_test_e', zone: 'sublevel_zero', x: 17.0, z: -91.0 }
  );

  const setSanctumDoorProgress = (progress: number): void => {
    const p = Math.max(0, Math.min(1, progress));
    sanctumDoorLeaf.position.x = 31.2 + p * 1.95;
    sanctumDoorLeaf.visible = p < 0.99;
    if (p > 0.08) {
      sanctumLockLedMat.color.setHex(p >= 0.85 ? 0x4ef2c8 : 0xffaa38);
      sanctumLockLedMat.emissive.setHex(p >= 0.85 ? 0x28c89c : 0xe68414);
      sanctumLockLedMat.emissiveIntensity = 1.65;
    } else {
      sanctumLockLedMat.color.setHex(0xd93224);
      sanctumLockLedMat.emissive.setHex(0xc82214);
      sanctumLockLedMat.emissiveIntensity = 1.85;
    }
  };

  const setSanctumUnlocked = (unlocked: boolean): void => {
    setSanctumDoorProgress(unlocked ? 1 : 0);
  };

  const setContainmentEnergyVisual = (
    mode: 'nominal' | 'overload' | 'instability' | 'restored',
    intensity: number,
    elapsed: number
  ): void => {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * (mode === 'instability' ? 10.5 : 5.5));
    if (mode === 'overload') {
      cyanCoreMat.color.setHex(0xff8c24);
      cyanCoreMat.emissive.setHex(0xe85814);
      cyanCoreMat.emissiveIntensity = 1.65 + pulse * 0.95 * Math.max(0.25, intensity);
      upperGlowRing.rotation.z = elapsed * 0.45;
    } else if (mode === 'instability') {
      cyanCoreMat.color.setHex(0x7cf4ff);
      cyanCoreMat.emissive.setHex(0x38d8ff);
      cyanCoreMat.emissiveIntensity = 2.1 + pulse * 1.15;
      upperGlowRing.rotation.z = elapsed * 1.1;
    } else if (mode === 'restored') {
      cyanCoreMat.color.setHex(0x6ce4f4);
      cyanCoreMat.emissive.setHex(0x2498b4);
      cyanCoreMat.emissiveIntensity = 1.35;
      upperGlowRing.rotation.z = 0;
    } else {
      cyanCoreMat.color.setHex(0x6ce4f4);
      cyanCoreMat.emissive.setHex(0x2498b4);
      cyanCoreMat.emissiveIntensity = 1.45;
      upperGlowRing.rotation.z = 0;
    }
  };

  const setSanctumPylonVisual = (
    mode: 'nominal' | 'ascendant_charge' | 'tethered' | 'stabilized',
    intensity: number,
    elapsed: number
  ): void => {
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * (mode === 'tethered' ? 9.0 : 4.5));
    if (mode === 'ascendant_charge') {
      sanctumPylonMat.color.setHex(0x66e8ff);
      sanctumPylonMat.emissive.setHex(0x2aa8e8);
      sanctumPylonMat.emissiveIntensity = 1.55 + pulse * 0.85 * Math.max(0.25, intensity);
    } else if (mode === 'tethered') {
      sanctumPylonMat.color.setHex(0xa8f8ff);
      sanctumPylonMat.emissive.setHex(0x42e0ff);
      sanctumPylonMat.emissiveIntensity = 2.25 + pulse * 1.25;
    } else if (mode === 'stabilized') {
      sanctumPylonMat.color.setHex(0x52eab8);
      sanctumPylonMat.emissive.setHex(0x1f9c76);
      sanctumPylonMat.emissiveIntensity = 1.25;
    } else {
      sanctumPylonMat.color.setHex(0xffaa30);
      sanctumPylonMat.emissive.setHex(0xe68414);
      sanctumPylonMat.emissiveIntensity = 1.55;
    }
  };

  const setPurgeRelayVisual = (
    relayId: 'nw' | 'se',
    state: 'standby' | 'armed' | 'activated'
  ): void => {
    const unit = relayId === 'nw' ? purgeRelayNW : purgeRelaySE;
    if (state === 'armed') {
      unit.ledMat.color.setHex(0xff5a3c);
      unit.ledMat.emissive.setHex(0xe03218);
      unit.ledMat.emissiveIntensity = 2.1;
      unit.lever.position.y = -0.02;
    } else if (state === 'activated') {
      unit.ledMat.color.setHex(0x4ef2c8);
      unit.ledMat.emissive.setHex(0x22c898);
      unit.ledMat.emissiveIntensity = 1.85;
      unit.lever.position.y = -0.14;
    } else {
      unit.ledMat.color.setHex(0xe6a832);
      unit.ledMat.emissive.setHex(0xc87a14);
      unit.ledMat.emissiveIntensity = 0.85;
      unit.lever.position.y = -0.06;
    }
  };

  return {
    sanctumDoorId: SANCTUM_DOOR_ID,
    sanctumDoorLeaf,
    sanctumLockLedMat,
    pylonCoreMat: cyanCoreMat,
    upperGlowRing,
    setSanctumUnlocked,
    setSanctumDoorProgress,
    setContainmentEnergyVisual,
    setSanctumPylonVisual,
    setPurgeRelayVisual,
    environmentalReactions,
  };
}
