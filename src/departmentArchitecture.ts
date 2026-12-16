import * as THREE from 'three';
import { ZoneId } from './types';

export type DepartmentId = 'military' | 'research' | 'industrial';

export function getDepartmentForZone(zone: ZoneId): DepartmentId {
  switch (zone) {
    case 'barracks':
    case 'ops':
    case 'security_annex':
    case 'exterior':
      return 'military';
    case 'lab':
    case 'research':
    case 'testing':
    case 'archives':
    case 'containment':
    case 'aux_research':
    case 'sublevel_zero':
      return 'research';
    case 'power':
    case 'loading':
    case 'tunnels':
    case 'reactor':
    case 'warehouse':
    case 'service_tunnel':
      return 'industrial';
  }
}

export interface DepartmentMaterials {
  getWallMaterial: (
    dept: DepartmentId,
    len: number,
    yMin: number,
    yMax: number,
    baseWallH?: number,
    floorBaseY?: number
  ) => THREE.MeshStandardMaterial;
  getShaftMaterial: (dept: DepartmentId) => THREE.MeshStandardMaterial;
  getFloorMaterial: (dept: DepartmentId, sx: number, sz: number) => THREE.MeshStandardMaterial;
  getCeilingMaterial: (dept: DepartmentId, sx: number, sz: number) => THREE.MeshStandardMaterial;
  militarySteelMat: THREE.MeshStandardMaterial;
  militaryOliveMat: THREE.MeshStandardMaterial;
  researchStainlessMat: THREE.MeshStandardMaterial;
  researchClinicalTrimMat: THREE.MeshStandardMaterial;
  researchStripeMat: THREE.MeshStandardMaterial;
  containmentStripeMat: THREE.MeshStandardMaterial;
  industrialBeamMat: THREE.MeshStandardMaterial;
  industrialDuctMat: THREE.MeshStandardMaterial;
  industrialCableTrayMat: THREE.MeshStandardMaterial;
  industrialHazardMat: THREE.MeshStandardMaterial;
  darkVentMat: THREE.MeshStandardMaterial;
}

export function createDepartmentMaterials(
  texLoader: THREE.TextureLoader,
  loadTileTexture: (
    loader: THREE.TextureLoader,
    url: string,
    repX: number,
    repY: number,
    isColor: boolean
  ) => THREE.Texture
): DepartmentMaterials {
  // Base department textures (cloned per UV repeat/offset)
  const milWallColor = loadTileTexture(texLoader, 'assets/textures/dept_military_wall.png', 1, 1, true);
  const milWallNorm = loadTileTexture(texLoader, 'assets/textures/dept_military_wall_normal.png', 1, 1, false);
  const milWallRough = loadTileTexture(texLoader, 'assets/textures/dept_military_wall_roughness.png', 1, 1, false);

  const resWallColor = loadTileTexture(texLoader, 'assets/textures/dept_research_wall.png', 1, 1, true);
  const resWallNorm = loadTileTexture(texLoader, 'assets/textures/dept_research_wall_normal.png', 1, 1, false);
  const resWallRough = loadTileTexture(texLoader, 'assets/textures/dept_research_wall_roughness.png', 1, 1, false);

  const indWallColor = loadTileTexture(texLoader, 'assets/textures/dept_industrial_wall.png', 1, 1, true);
  const indWallNorm = loadTileTexture(texLoader, 'assets/textures/dept_industrial_wall_normal.png', 1, 1, false);
  const indWallRough = loadTileTexture(texLoader, 'assets/textures/dept_industrial_wall_roughness.png', 1, 1, false);

  const milFloorColor = loadTileTexture(texLoader, 'assets/textures/dept_military_floor.png', 1, 1, true);
  const milFloorNorm = loadTileTexture(texLoader, 'assets/textures/dept_military_floor_normal.png', 1, 1, false);
  const milFloorRough = loadTileTexture(texLoader, 'assets/textures/dept_military_floor_roughness.png', 1, 1, false);

  const resFloorColor = loadTileTexture(texLoader, 'assets/textures/dept_research_floor.png', 1, 1, true);
  const resFloorNorm = loadTileTexture(texLoader, 'assets/textures/dept_research_floor_normal.png', 1, 1, false);
  const resFloorRough = loadTileTexture(texLoader, 'assets/textures/dept_research_floor_roughness.png', 1, 1, false);

  const indFloorColor = loadTileTexture(texLoader, 'assets/textures/dept_industrial_floor.png', 1, 1, true);
  const indFloorNorm = loadTileTexture(texLoader, 'assets/textures/dept_industrial_floor_normal.png', 1, 1, false);
  const indFloorRough = loadTileTexture(texLoader, 'assets/textures/dept_industrial_floor_roughness.png', 1, 1, false);

  const milCeilColor = loadTileTexture(texLoader, 'assets/textures/dept_military_ceil.png', 1, 1, true);
  const resCeilColor = loadTileTexture(texLoader, 'assets/textures/dept_research_ceil.png', 1, 1, true);
  const indCeilColor = loadTileTexture(texLoader, 'assets/textures/ceiling_panels.png', 1, 1, true);

  const cloneWithUv = (
    src: THREE.Texture,
    repU: number,
    repV: number,
    offU = 0,
    offV = 0
  ): THREE.Texture => {
    const t = src.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repU, repV);
    t.offset.set(offU, offV);
    t.needsUpdate = true;
    return t;
  };

  // Cache identical wall material variants to minimize WebGL program/texture clones
  const wallCache = new Map<string, THREE.MeshStandardMaterial>();

  const getWallMaterial = (
    dept: DepartmentId,
    len: number,
    yMin: number,
    yMax: number,
    baseWallH = 4.2,
    floorBaseY = 0
  ): THREE.MeshStandardMaterial => {
    const tileW = dept === 'research' ? 3.8 : dept === 'military' ? 3.6 : 3.4;
    const repU = Math.max(1, Math.round(len / tileW));

    // Align vertical UV slice to wall elevation relative to floorBaseY so lintels, upper extensions,
    // and subterranean walls seamlessly map without repeating wainscot or squashing UVs.
    const localYMin = yMin - floorBaseY;
    const localYMax = yMax - floorBaseY;
    let vStart = 0;
    let vEnd = 1;
    if (localYMin >= baseWallH - 0.05) {
      // Upper extension above 4.2m (Security Annex, Aux Research, Warehouse, Testing Chamber)
      vStart = 0.62;
      vEnd = 0.96;
    } else if (localYMin > 0.05 || localYMax < baseWallH - 0.05) {
      vStart = Math.max(0, Math.min(0.92, localYMin / baseWallH));
      vEnd = Math.max(vStart + 0.06, Math.min(1.0, localYMax / baseWallH));
    }
    const repV = Number((vEnd - vStart).toFixed(2));
    const offV = Number(vStart.toFixed(2));

    const key = `${dept}_${repU}_${repV}_${offV}`;
    const cached = wallCache.get(key);
    if (cached) return cached;

    let mat: THREE.MeshStandardMaterial;
    if (dept === 'military') {
      mat = new THREE.MeshStandardMaterial({
        map: cloneWithUv(milWallColor, repU, repV, 0, offV),
        normalMap: cloneWithUv(milWallNorm, repU, repV, 0, offV),
        normalScale: new THREE.Vector2(0.72, 0.72),
        roughnessMap: cloneWithUv(milWallRough, repU, repV, 0, offV),
        color: 0xd0d4ce,
        roughness: 0.88,
        metalness: 0.16,
      });
    } else if (dept === 'research') {
      mat = new THREE.MeshStandardMaterial({
        map: cloneWithUv(resWallColor, repU, repV, 0, offV),
        normalMap: cloneWithUv(resWallNorm, repU, repV, 0, offV),
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughnessMap: cloneWithUv(resWallRough, repU, repV, 0, offV),
        color: 0xcfd7dd,
        roughness: 0.80,
        metalness: 0.08,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({
        map: cloneWithUv(indWallColor, repU, repV, 0, offV),
        normalMap: cloneWithUv(indWallNorm, repU, repV, 0, offV),
        normalScale: new THREE.Vector2(0.88, 0.88),
        roughnessMap: cloneWithUv(indWallRough, repU, repV, 0, offV),
        color: 0xc2c8ce,
        roughness: 0.84,
        metalness: 0.34,
      });
    }

    wallCache.set(key, mat);
    return mat;
  };

  const shaftCache = new Map<DepartmentId, THREE.MeshStandardMaterial>();
  const getShaftMaterial = (dept: DepartmentId): THREE.MeshStandardMaterial => {
    const cached = shaftCache.get(dept);
    if (cached) return cached;
    const mat = getWallMaterial(dept, 2.8, 0, 4.2, 4.2);
    shaftCache.set(dept, mat);
    return mat;
  };

  const getFloorMaterial = (dept: DepartmentId, sx: number, sz: number): THREE.MeshStandardMaterial => {
    const scale = dept === 'research' ? 2.8 : dept === 'military' ? 3.4 : 2.6;
    const repX = Math.max(1, Math.round(sx / scale));
    const repY = Math.max(1, Math.round(sz / scale));
    if (dept === 'military') {
      return new THREE.MeshStandardMaterial({
        map: cloneWithUv(milFloorColor, repX, repY),
        normalMap: cloneWithUv(milFloorNorm, repX, repY),
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughnessMap: cloneWithUv(milFloorRough, repX, repY),
        color: 0xc8cdc6,
        roughness: 0.90,
        metalness: 0.12,
      });
    }
    if (dept === 'research') {
      return new THREE.MeshStandardMaterial({
        map: cloneWithUv(resFloorColor, repX, repY),
        normalMap: cloneWithUv(resFloorNorm, repX, repY),
        normalScale: new THREE.Vector2(0.38, 0.38),
        roughnessMap: cloneWithUv(resFloorRough, repX, repY),
        color: 0xc6cfd6,
        roughness: 0.72,
        metalness: 0.10,
      });
    }
    return new THREE.MeshStandardMaterial({
      map: cloneWithUv(indFloorColor, repX, repY),
      normalMap: cloneWithUv(indFloorNorm, repX, repY),
      normalScale: new THREE.Vector2(0.88, 0.88),
      roughnessMap: cloneWithUv(indFloorRough, repX, repY),
      color: 0xc4c9ce,
      roughness: 0.76,
      metalness: 0.42,
    });
  };

  const getCeilingMaterial = (dept: DepartmentId, sx: number, sz: number): THREE.MeshStandardMaterial => {
    const scale = dept === 'research' ? 3.2 : dept === 'military' ? 3.6 : 4.0;
    const repX = Math.max(1, Math.round(sx / scale));
    const repY = Math.max(1, Math.round(sz / scale));
    if (dept === 'military') {
      return new THREE.MeshStandardMaterial({
        map: cloneWithUv(milCeilColor, repX, repY),
        color: 0xb0b5ae,
        roughness: 0.90,
        metalness: 0.14,
      });
    }
    if (dept === 'research') {
      return new THREE.MeshStandardMaterial({
        map: cloneWithUv(resCeilColor, repX, repY),
        color: 0xc4cdd4,
        roughness: 0.84,
        metalness: 0.12,
      });
    }
    return new THREE.MeshStandardMaterial({
      map: cloneWithUv(indCeilColor, repX, repY),
      color: 0x767f88,
      roughness: 0.88,
      metalness: 0.32,
    });
  };

  // Department-specific architectural trim materials
  const militarySteelMat = new THREE.MeshStandardMaterial({
    color: 0x2e3438,
    roughness: 0.62,
    metalness: 0.64,
  });
  const militaryOliveMat = new THREE.MeshStandardMaterial({
    color: 0x454d3e,
    roughness: 0.72,
    metalness: 0.36,
  });

  const researchStainlessMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ac,
    roughness: 0.38,
    metalness: 0.72,
  });
  const researchClinicalTrimMat = new THREE.MeshStandardMaterial({
    color: 0x626e78,
    roughness: 0.68,
    metalness: 0.24,
  });
  const researchStripeMat = new THREE.MeshStandardMaterial({
    color: 0x3b7c92,
    roughness: 0.62,
    metalness: 0.15,
  });
  const containmentStripeMat = new THREE.MeshStandardMaterial({
    color: 0x2f8a88,
    roughness: 0.58,
    metalness: 0.18,
  });

  const industrialBeamMat = new THREE.MeshStandardMaterial({
    color: 0x2a3036,
    roughness: 0.68,
    metalness: 0.68,
  });
  const industrialDuctMat = new THREE.MeshStandardMaterial({
    color: 0x6b747d,
    roughness: 0.52,
    metalness: 0.66,
  });
  const industrialCableTrayMat = new THREE.MeshStandardMaterial({
    color: 0x383f46,
    roughness: 0.74,
    metalness: 0.58,
  });
  const industrialHazardMat = new THREE.MeshStandardMaterial({
    color: 0xb37c24,
    roughness: 0.64,
    metalness: 0.25,
  });
  const darkVentMat = new THREE.MeshStandardMaterial({
    color: 0x191d22,
    roughness: 0.82,
    metalness: 0.45,
  });

  return {
    getWallMaterial,
    getShaftMaterial,
    getFloorMaterial,
    getCeilingMaterial,
    militarySteelMat,
    militaryOliveMat,
    researchStainlessMat,
    researchClinicalTrimMat,
    researchStripeMat,
    containmentStripeMat,
    industrialBeamMat,
    industrialDuctMat,
    industrialCableTrayMat,
    industrialHazardMat,
    darkVentMat,
  };
}

export interface DepartmentArchBuildContext {
  scene: THREE.Scene;
  staticSolidMeshes: THREE.Object3D[];
  mats: DepartmentMaterials;
  trimMat: THREE.MeshStandardMaterial;
}

interface RoomRect {
  id: string;
  dept: DepartmentId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ceilY: number;
  floorY: number;
  beamAxis: 'x' | 'z';
  beamSpacing?: number;
  isContainment?: boolean;
  skipFloor?: boolean;
}

/**
 * Builds department-differentiated interior floors, ceilings, structural ceiling
 * infrastructure (I-beams, HVAC ducts, cable trays, cleanroom air diffusers),
 * and restrained wall architectural trim (dado rails, pilasters, baseboards,
 * access panels) across all 15 interior sectors.
 *
 * Zero collision boxes added; zero gameplay routes, doors, windows, or props obstructed.
 */
export function buildDepartmentArchitecture(ctx: DepartmentArchBuildContext): void {
  const { scene, staticSolidMeshes, mats, trimMat } = ctx;

  const addMesh = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = false,
    receiveShadow = true,
    solidRaycast = false
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    scene.add(m);
    if (solidRaycast) staticSolidMeshes.push(m);
    return m;
  };

  // ============================================================
  // 1. ROOM-BY-ROOM DEPARTMENT FLOORS & CEILINGS
  // ============================================================
  const rooms: RoomRect[] = [
    // --- RESEARCH & CONTAINMENT ZONES ---
    { id: 'lab', dept: 'research', minX: -7, maxX: 7, minZ: -7, maxZ: 7, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 4.5 },
    { id: 'research', dept: 'research', minX: 10, maxX: 24, minZ: -31, maxZ: -13, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 4.5 },
    { id: 'testing', dept: 'research', minX: -10, maxX: 10, minZ: -37, maxZ: -21, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 5.0, isContainment: true },
    { id: 'archives', dept: 'research', minX: 24, maxX: 40, minZ: -31, maxZ: -13, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 5.0 },
    { id: 'containment', dept: 'research', minX: 10, maxX: 34, minZ: -47, maxZ: -31, ceilY: 4.2, floorY: 0.008, beamAxis: 'z', beamSpacing: 5.5, isContainment: true },
    { id: 'aux_research', dept: 'research', minX: -18, maxX: 18, minZ: 45, maxZ: 61, ceilY: 5.2, floorY: 0.010, beamAxis: 'z', beamSpacing: 6.0, isContainment: true },

    // --- MILITARY & SECURITY ZONES ---
    { id: 'barracks', dept: 'military', minX: -10, maxX: 10, minZ: -21, maxZ: -7, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 4.6 },
    { id: 'ops_south', dept: 'military', minX: 7, maxX: 24, minZ: -7, maxZ: 7, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 4.6 },
    { id: 'ops_north', dept: 'military', minX: 10, maxX: 24, minZ: -13, maxZ: -7, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 6.0 },
    { id: 'security_annex', dept: 'military', minX: -42, maxX: -24, minZ: 7, maxZ: 31, ceilY: 5.2, floorY: 0.010, beamAxis: 'x', beamSpacing: 5.8 },

    // --- INDUSTRIAL & CORE ZONES ---
    { id: 'power', dept: 'industrial', minX: -24, maxX: -10, minZ: -31, maxZ: -13, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 4.5 },
    { id: 'loading_south', dept: 'industrial', minX: -24, maxX: -7, minZ: -7, maxZ: 7, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 4.6 },
    { id: 'loading_north', dept: 'industrial', minX: -24, maxX: -10, minZ: -13, maxZ: -7, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 6.0 },
    { id: 'tunnels', dept: 'industrial', minX: -36, maxX: -10, minZ: -47, maxZ: -31, ceilY: 4.2, floorY: 0.008, beamAxis: 'z', beamSpacing: 5.2 },
    { id: 'reactor', dept: 'industrial', minX: -10, maxX: 10, minZ: -53, maxZ: -37, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 5.0 },
    { id: 'warehouse', dept: 'industrial', minX: 24, maxX: 44, minZ: -13, maxZ: 35, ceilY: 6.2, floorY: 0.010, beamAxis: 'x', beamSpacing: 7.5 },
    { id: 'service_tunnel', dept: 'industrial', minX: -36, maxX: -24, minZ: -31, maxZ: 7, ceilY: 4.2, floorY: 0.008, beamAxis: 'x', beamSpacing: 5.4 },
  ];

  // Helper: Industrial I-beam spanning X or Z at ceiling
  const addIBeam = (
    x: number,
    z: number,
    span: number,
    axis: 'x' | 'z',
    ceilY: number,
    depth = 0.28,
    flangeW = 0.24
  ) => {
    const webT = 0.08;
    const flgT = 0.05;
    const lenX = axis === 'x' ? span : flangeW;
    const lenZ = axis === 'z' ? span : flangeW;
    const webX = axis === 'x' ? span : webT;
    const webZ = axis === 'z' ? span : webT;

    // Top flange (flush to ceiling)
    addMesh(
      new THREE.BoxGeometry(lenX, flgT, lenZ),
      mats.industrialBeamMat,
      x,
      ceilY - flgT * 0.5,
      z
    );
    // Vertical web
    addMesh(
      new THREE.BoxGeometry(webX, depth - flgT * 2, webZ),
      mats.industrialBeamMat,
      x,
      ceilY - depth * 0.5,
      z
    );
    // Bottom flange
    addMesh(
      new THREE.BoxGeometry(lenX, flgT, lenZ),
      mats.industrialBeamMat,
      x,
      ceilY - depth + flgT * 0.5,
      z
    );
  };

  // Helper: Overhead galvanized rectangular HVAC duct with collar joints & ceiling hanger straps
  const addOverheadDuct = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    ceilY: number,
    w = 0.54,
    h = 0.30
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 1.0) return;
    const isX = Math.abs(dx) >= Math.abs(dz);
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const ductY = ceilY - h * 0.5 - 0.14;

    addMesh(
      new THREE.BoxGeometry(isX ? len : w, h, isX ? w : len),
      mats.industrialDuctMat,
      cx,
      ductY,
      cz
    );

    // Collar seams & ceiling hanger straps every ~3.5m
    const joints = Math.max(2, Math.floor(len / 3.8));
    for (let i = 0; i <= joints; i++) {
      const t = i / joints;
      const jx = x1 + dx * t;
      const jz = z1 + dz * t;
      // Flanged collar
      addMesh(
        new THREE.BoxGeometry(isX ? 0.08 : w + 0.08, h + 0.06, isX ? w + 0.08 : 0.08),
        trimMat,
        jx,
        ductY,
        jz
      );
      // Ceiling hanger strap connecting duct to roof slab
      addMesh(
        new THREE.BoxGeometry(isX ? 0.05 : w + 0.10, 0.16, isX ? w + 0.10 : 0.05),
        mats.industrialBeamMat,
        jx,
        ceilY - 0.08,
        jz
      );
    }
  };

  // Helper: Overhead steel cable tray with side rails & ceiling rods
  const addCableTray = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    ceilY: number,
    drop = 0.24
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 1.2) return;
    const isX = Math.abs(dx) >= Math.abs(dz);
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const trayY = ceilY - drop;
    const trayW = 0.40;

    // Tray floor deck
    addMesh(
      new THREE.BoxGeometry(isX ? len : trayW, 0.04, isX ? trayW : len),
      mats.industrialCableTrayMat,
      cx,
      trayY,
      cz
    );
    // Twin side lips
    for (const side of [-trayW * 0.5, trayW * 0.5]) {
      addMesh(
        new THREE.BoxGeometry(isX ? len : 0.04, 0.09, isX ? 0.04 : len),
        trimMat,
        cx + (isX ? 0 : side),
        trayY + 0.04,
        cz + (isX ? side : 0)
      );
    }
    // Ceiling hanger rods
    const hangers = Math.max(2, Math.floor(len / 4.2));
    for (let i = 0; i <= hangers; i++) {
      const t = i / hangers;
      const hx = x1 + dx * t;
      const hz = z1 + dz * t;
      addMesh(
        new THREE.BoxGeometry(0.04, drop, 0.04),
        mats.industrialBeamMat,
        hx,
        ceilY - drop * 0.5,
        hz
      );
    }
  };

  // Helper: Research cleanroom ceiling HEPA diffuser grille
  const addCleanroomDiffuser = (x: number, z: number, ceilY: number) => {
    addMesh(
      new THREE.BoxGeometry(0.92, 0.06, 0.92),
      mats.researchStainlessMat,
      x,
      ceilY - 0.035,
      z
    );
    addMesh(
      new THREE.BoxGeometry(0.76, 0.04, 0.76),
      mats.darkVentMat,
      x,
      ceilY - 0.055,
      z
    );
  };

  for (const r of rooms) {
    const sx = r.maxX - r.minX;
    const sz = r.maxZ - r.minZ;
    const cx = (r.minX + r.maxX) * 0.5;
    const cz = (r.minZ + r.maxZ) * 0.5;

    // 1A. Department Floor Plane (sits cleanly at y = 0.008..0.010 above base slab / asphalt)
    if (!r.skipFloor) {
      const floorPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(sx - 0.04, sz - 0.04),
        mats.getFloorMaterial(r.dept, sx, sz)
      );
      floorPlane.rotation.x = -Math.PI / 2;
      floorPlane.position.set(cx, r.floorY, cz);
      floorPlane.receiveShadow = true;
      scene.add(floorPlane);
      staticSolidMeshes.push(floorPlane);
    }

    // 1B. Department Ceiling Plane (sits cleanly just below base ceiling slab)
    const ceilPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(sx - 0.04, sz - 0.04),
      mats.getCeilingMaterial(r.dept, sx, sz)
    );
    ceilPlane.rotation.x = Math.PI / 2;
    ceilPlane.position.set(cx, r.ceilY - 0.014, cz);
    ceilPlane.receiveShadow = true;
    scene.add(ceilPlane);
    staticSolidMeshes.push(ceilPlane);

    // 1C. Department-Specific Ceiling Structural Infrastructure
    const spacing = r.beamSpacing ?? 5.0;
    const span = r.beamAxis === 'x' ? sx - 0.52 : sz - 0.52;
    const runLen = r.beamAxis === 'x' ? sz : sx;
    const runMin = r.beamAxis === 'x' ? r.minZ : r.minX;
    const runMax = r.beamAxis === 'x' ? r.maxZ : r.maxX;
    const count = Math.max(1, Math.floor(runLen / spacing));

    if (r.dept === 'industrial') {
      // Heavy steel I-beams across ceiling
      for (let i = 1; i <= count; i++) {
        const pos = runMin + (runLen * i) / (count + 1);
        const bx = r.beamAxis === 'x' ? cx : pos;
        const bz = r.beamAxis === 'x' ? pos : cz;
        const depth = r.ceilY > 5.0 ? 0.36 : 0.26;
        addIBeam(bx, bz, span, r.beamAxis, r.ceilY - 0.014, depth, 0.24);
      }
      // Overhead galvanized ventilation duct along one side of the room
      if (r.id === 'power' || r.id === 'loading_south' || r.id === 'service_tunnel' || r.id === 'warehouse') {
        const ductX = r.id === 'warehouse' ? r.minX + 3.2 : r.minX + 2.0;
        addOverheadDuct(ductX, r.minZ + 1.2, ductX, r.maxZ - 1.2, r.ceilY - 0.014, 0.56, 0.30);
        const trayX = r.maxX - 2.0;
        addCableTray(trayX, r.minZ + 1.2, trayX, r.maxZ - 1.2, r.ceilY - 0.014, 0.22);
      } else if (r.id === 'tunnels') {
        addOverheadDuct(r.minX + 1.4, r.minZ + 2.2, r.maxX - 1.4, r.minZ + 2.2, r.ceilY - 0.014, 0.58, 0.32);
        addCableTray(r.minX + 1.4, r.maxZ - 2.2, r.maxX - 1.4, r.maxZ - 2.2, r.ceilY - 0.014, 0.22);
      } else if (r.id === 'reactor') {
        addOverheadDuct(r.minX + 1.2, r.minZ + 2.6, r.maxX - 1.2, r.minZ + 2.6, r.ceilY - 0.014, 0.54, 0.30);
        addCableTray(r.minX + 1.2, r.maxZ - 2.4, r.maxX - 1.2, r.maxZ - 2.4, r.ceilY - 0.014, 0.24);
      }
    } else if (r.dept === 'military') {
      // Reinforced charcoal-steel ceiling ribs + olive-painted longitudinal header runners
      for (let i = 1; i <= count; i++) {
        const pos = runMin + (runLen * i) / (count + 1);
        const bx = r.beamAxis === 'x' ? cx : pos;
        const bz = r.beamAxis === 'x' ? pos : cz;
        addMesh(
          new THREE.BoxGeometry(r.beamAxis === 'x' ? span : 0.24, 0.18, r.beamAxis === 'x' ? 0.24 : span),
          mats.militarySteelMat,
          bx,
          r.ceilY - 0.105,
          bz
        );
        // Subtle olive structural flange on underside
        addMesh(
          new THREE.BoxGeometry(r.beamAxis === 'x' ? span : 0.28, 0.04, r.beamAxis === 'x' ? 0.28 : span),
          mats.militaryOliveMat,
          bx,
          r.ceilY - 0.20,
          bz
        );
      }
      // Single clean military utility cable tray along perimeter ceiling
      if (r.id === 'barracks') {
        addCableTray(r.minX + 1.6, r.minZ + 1.2, r.minX + 1.6, r.maxZ - 1.2, r.ceilY - 0.014, 0.18);
        addCableTray(r.maxX - 1.6, r.minZ + 1.2, r.maxX - 1.6, r.maxZ - 1.2, r.ceilY - 0.014, 0.18);
      } else if (r.id === 'ops_south') {
        addCableTray(r.minX + 1.8, r.minZ + 1.2, r.minX + 1.8, r.maxZ - 1.2, r.ceilY - 0.014, 0.18);
      } else if (r.id === 'security_annex') {
        addOverheadDuct(r.maxX - 2.4, r.minZ + 1.5, r.maxX - 2.4, r.maxZ - 1.5, r.ceilY - 0.014, 0.48, 0.26);
      }
    } else {
      // Research & Containment: sleek brushed stainless cleanroom ceiling ribs + HEPA air diffusers
      for (let i = 1; i <= count; i++) {
        const pos = runMin + (runLen * i) / (count + 1);
        const bx = r.beamAxis === 'x' ? cx : pos;
        const bz = r.beamAxis === 'x' ? pos : cz;
        addMesh(
          new THREE.BoxGeometry(r.beamAxis === 'x' ? span : 0.14, 0.09, r.beamAxis === 'x' ? 0.14 : span),
          mats.researchClinicalTrimMat,
          bx,
          r.ceilY - 0.06,
          bz
        );
        addMesh(
          new THREE.BoxGeometry(r.beamAxis === 'x' ? span : 0.16, 0.025, r.beamAxis === 'x' ? 0.16 : span),
          mats.researchStainlessMat,
          bx,
          r.ceilY - 0.11,
          bz
        );
      }
      // Cleanroom HEPA ceiling diffusers symmetrically placed off-center from light fixtures
      if (sx >= 10 && sz >= 10) {
        const ox = Math.min(3.4, sx * 0.26);
        const oz = Math.min(3.4, sz * 0.26);
        addCleanroomDiffuser(cx - ox, cz - oz, r.ceilY - 0.014);
        addCleanroomDiffuser(cx + ox, cz + oz, r.ceilY - 0.014);
      }
    }
  }

  // ============================================================
  // 2. RESTRAINED DEPARTMENT WALL ARCHITECTURAL DETAILS
  //    Flush pilasters, baseboards, stainless dado strips & maintenance hatches.
  //    Every placement is strictly clear of all doors, windows, wall-buys & props.
  // ============================================================

  // Helper: Flush vertical structural pilaster anchored cleanly floor-to-ceiling
  const addPilaster = (
    x: number,
    z: number,
    ceilY: number,
    mat: THREE.Material,
    w = 0.24,
    d = 0.24
  ) => {
    addMesh(new THREE.BoxGeometry(w, ceilY, d), mat, x, ceilY * 0.5, z);
  };

  // Helper: Flush horizontal wall trim strip (e.g., research stainless dado rail or ID stripe)
  const addWallStrip = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    y: number,
    height: number,
    normalX: number,
    normalZ: number,
    mat: THREE.Material
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.4) return;
    const isEW = Math.abs(dx) >= Math.abs(dz);
    const cx = (x1 + x2) * 0.5 + normalX * 0.265;
    const cz = (z1 + z2) * 0.5 + normalZ * 0.265;
    addMesh(
      new THREE.BoxGeometry(isEW ? len : 0.035, height, isEW ? 0.035 : len),
      mat,
      cx,
      y,
      cz
    );
  };

  // Helper: Industrial flush wall maintenance access panel (non-blocking, 0.06m deep)
  const addMaintenanceHatch = (
    x: number,
    z: number,
    facing: number
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 1.35, z);
    g.rotation.y = facing;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.06), mats.industrialBeamMat);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.12, 0.075), mats.industrialDuctMat);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.10), mats.industrialHazardMat);
    latch.position.set(0.30, 0, 0.02);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.07, 0.082), mats.industrialHazardMat);
    stripe.position.set(0, -0.44, 0.01);
    g.add(frame, door, latch, stripe);
    scene.add(g);
  };

  // --- RESEARCH & CONTAINMENT WALL ACCENTS ---
  // Starting Lab: brushed stainless corner pilasters & muted clinical teal ID band on clear wall sections
  for (const [px, pz] of [[-6.65, -6.65], [6.65, -6.65], [-6.65, 6.65], [6.65, 6.65]]) {
    addPilaster(px, pz, 4.2, mats.researchClinicalTrimMat, 0.22, 0.22);
  }
  // Lab north wall flanking Barracks door (x = -7..-1.8 and 1.8..7)
  addWallStrip(-6.5, -7, -2.0, -7, 1.44, 0.07, 0, 1, mats.researchStainlessMat);
  addWallStrip(2.0, -7, 6.5, -7, 1.44, 0.07, 0, 1, mats.researchStainlessMat);
  addWallStrip(-6.5, -7, -2.0, -7, 2.45, 0.09, 0, 1, mats.researchStripeMat);
  addWallStrip(2.0, -7, 6.5, -7, 2.45, 0.09, 0, 1, mats.researchStripeMat);

  // Research Wing: stainless corner columns + teal lab ID stripe along south & west wall segments
  for (const [px, pz] of [[10.35, -30.65], [23.65, -30.65], [10.35, -13.35], [23.65, -13.35]]) {
    addPilaster(px, pz, 4.2, mats.researchClinicalTrimMat, 0.22, 0.22);
  }
  addWallStrip(10.6, -13, 19.0, -13, 1.44, 0.07, 0, -1, mats.researchStainlessMat);
  addWallStrip(10.6, -13, 19.0, -13, 2.45, 0.09, 0, -1, mats.researchStripeMat);

  // Central Testing Chamber: stainless columns + containment stripe on south wall
  for (const [px, pz] of [[-9.65, -36.65], [9.65, -36.65], [-9.65, -21.35], [9.65, -21.35]]) {
    addPilaster(px, pz, 4.2, mats.researchStainlessMat, 0.24, 0.24);
  }
  addWallStrip(-9.4, -21, 9.4, -21, 1.44, 0.07, 0, -1, mats.researchStainlessMat);
  addWallStrip(-9.4, -21, 9.4, -21, 2.45, 0.09, 0, -1, mats.containmentStripeMat);

  // Research Archives & Containment Wing: stainless corner pilasters + cleanroom stripe
  for (const [px, pz] of [[24.35, -30.65], [39.65, -30.65], [24.35, -13.35], [39.65, -13.35]]) {
    addPilaster(px, pz, 4.2, mats.researchClinicalTrimMat, 0.22, 0.22);
  }
  addWallStrip(24.6, -13, 39.4, -13, 1.44, 0.07, 0, -1, mats.researchStainlessMat);
  for (const [px, pz] of [[10.35, -46.65], [33.65, -46.65], [33.65, -31.35]]) {
    addPilaster(px, pz, 4.2, mats.researchStainlessMat, 0.24, 0.24);
  }
  // Auxiliary Research Building: tall 5.2m cleanroom columns + containment stripe along interior north & south walls
  for (const [px, pz] of [[-17.65, 45.35], [17.65, 45.35], [-17.65, 60.65], [17.65, 60.65], [-4.8, 45.35], [4.8, 45.35]]) {
    addPilaster(px, pz, 5.2, mats.researchStainlessMat, 0.24, 0.24);
  }
  addWallStrip(-6.8, 45, 6.8, 45, 2.55, 0.10, 0, 1, mats.containmentStripeMat);
  addWallStrip(-17.4, 61, -2.0, 61, 2.55, 0.10, 0, -1, mats.containmentStripeMat);
  addWallStrip(2.0, 61, 17.4, 61, 2.55, 0.10, 0, -1, mats.containmentStripeMat);

  // --- MILITARY & SECURITY WALL ACCENTS ---
  // Military Barracks: reinforced charcoal corner pilasters + olive structural wainscot rail on north wall
  for (const [px, pz] of [[-9.65, -20.65], [9.65, -20.65], [-9.65, -7.35], [9.65, -7.35]]) {
    addPilaster(px, pz, 4.2, mats.militarySteelMat, 0.26, 0.26);
  }
  addWallStrip(-9.4, -21, -1.6, -21, 1.72, 0.09, 0, 1, mats.militarySteelMat);
  addWallStrip(1.6, -21, 9.4, -21, 1.72, 0.09, 0, 1, mats.militarySteelMat);

  // Military Operations Center: corner pilasters + tactical charcoal trim
  for (const [px, pz] of [[23.65, -12.65], [23.65, 6.65], [7.35, 6.65]]) {
    addPilaster(px, pz, 4.2, mats.militarySteelMat, 0.26, 0.26);
  }
  addWallStrip(10.6, -13, 18.8, -13, 1.72, 0.09, 0, 1, mats.militarySteelMat);

  // Security Annex: tall 5.2m bunker pilasters + olive wainscot header rail
  for (const [px, pz] of [[-41.65, 7.35], [-24.35, 7.35], [-41.65, 30.65], [-24.35, 30.65]]) {
    addPilaster(px, pz, 5.2, mats.militarySteelMat, 0.28, 0.28);
  }
  addWallStrip(-24, 8.0, -24, 15.8, 1.72, 0.10, -1, 0, mats.militarySteelMat);
  addWallStrip(-24, 20.2, -24, 30.2, 1.72, 0.10, -1, 0, mats.militarySteelMat);

  // --- INDUSTRIAL & CORE WALL ACCENTS ---
  // Power Station, Loading Bay, Tunnels, Reactor, Service Tunnel, Warehouse:
  // Heavy exposed steel corner stanchions & flush maintenance access hatches
  const indStanchions: Array<[number, number, number]> = [
    [-23.65, -30.65, 4.2], [-10.35, -30.65, 4.2], [-23.65, -13.35, 4.2], [-10.35, -13.35, 4.2], // Power
    [-23.65, 6.65, 4.2], [-7.35, 6.65, 4.2], // Loading Bay
    [-35.65, -46.65, 4.2], [-10.35, -46.65, 4.2], [-35.65, -31.35, 4.2], // Tunnels
    [-9.65, -52.65, 4.2], [9.65, -52.65, 4.2], [-9.65, -37.35, 4.2], [9.65, -37.35, 4.2], // Reactor
    [-35.65, 6.65, 4.2], [-24.35, 6.65, 4.2], // Service Tunnel
    [24.35, -12.65, 6.2], [43.65, -12.65, 6.2], [24.35, 34.65, 6.2], [43.65, 34.65, 6.2], // Warehouse
    [24.35, 11.0, 6.2], [43.65, 11.0, 6.2], // Warehouse mid-bay columns
  ];
  for (const [px, pz, h] of indStanchions) {
    addPilaster(px, pz, h, mats.industrialBeamMat, 0.30, 0.30);
  }

  // Maintenance access hatches mounted flush to clear industrial walls
  addMaintenanceHatch(-23.70, -28.0, Math.PI / 2);      // Power Station west wall
  addMaintenanceHatch(-10.30, -15.5, -Math.PI / 2);     // Power Station east wall
  addMaintenanceHatch(-35.70, -42.5, Math.PI / 2);      // Maintenance Tunnels west wall
  addMaintenanceHatch(-35.70, -20.5, Math.PI / 2);      // Service Tunnel west wall
  addMaintenanceHatch(-9.70, -49.0, Math.PI / 2);       // Reactor Complex west wall
  addMaintenanceHatch(24.30, 26.5, Math.PI / 2);        // Industrial Warehouse west wall
}
