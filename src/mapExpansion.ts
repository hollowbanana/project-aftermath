import * as THREE from 'three';
import { AABB, HoundSpawnPoint, TrapKind, WallBuyDef, ZoneId } from './types';
import type { FacilityLight, SupportSurface } from './map';
import { buildExteriorArchitecture } from './exteriorArchitecture';

export interface ExpansionBuildContext {
  scene: THREE.Scene;
  texLoader: THREE.TextureLoader;
  colliders: AABB[];
  supportSurfaces: SupportSurface[];
  staticSolidMeshes: THREE.Object3D[];
  lights: FacilityLight[];
  houndSpawns: HoundSpawnPoint[];
  ordnanceLocations: Array<{ x: number; z: number; facing: number; zone: ZoneId }>;
  trimMat: THREE.MeshStandardMaterial;
  propSteelMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  redAccentMat: THREE.MeshStandardMaterial;
  hazardNosingMat: THREE.MeshStandardMaterial;
  screenBlueMat: THREE.MeshStandardMaterial;
  screenAmberMat: THREE.MeshStandardMaterial;
  screenGreenMat: THREE.MeshStandardMaterial;
  conduitMat: THREE.MeshStandardMaterial;
  ceilMat: THREE.MeshStandardMaterial;
  makeSignTexture: (title: string, subtitle: string, accentHex?: string) => THREE.CanvasTexture;
  loadTileTexture: (
    loader: THREE.TextureLoader,
    url: string,
    repX: number,
    repY: number,
    isColor: boolean
  ) => THREE.Texture;
  addWall: (x1: number, z1: number, x2: number, z2: number, yMin?: number, yMax?: number, addCollider?: boolean) => void;
  addDoorWall: (
    id: string,
    label: string,
    cost: number,
    requiresPower: boolean,
    connects: [ZoneId, ZoneId],
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    doorPos: number
  ) => void;
  addWindowWall: (
    winId: string,
    zone: ZoneId,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    winPos: number,
    inwardX: number,
    inwardZ: number
  ) => void;
  addWalkablePlatform: (
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    y: number,
    railEdges?: Array<'N' | 'S' | 'E' | 'W'>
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
  addCatwalkGuardrail: (id: string, x1: number, z1: number, x2: number, z2: number, y: number) => void;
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
  addWallBuy: (
    id: string,
    weaponId: WallBuyDef['weaponId'],
    cost: number,
    x: number,
    z: number,
    facing: number,
    zone: ZoneId
  ) => void;
  addTrap: (cfg: {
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
  }) => void;
  addWorkbench: (id: string, label: string, zone: ZoneId, x: number, z: number, facing: number) => void;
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
  addContainmentTube: (x: number, z: number, id: string) => void;
  addCeilingLight: (
    x: number,
    z: number,
    prePowerIntensity: number,
    postPowerIntensity: number,
    prePowerColor: number,
    postPowerColor: number,
    flickerStrength: number,
    distance?: number,
    yPos?: number
  ) => void;
  addEmergencyBeacon: (x: number, z: number, postColor: number) => void;
  addFloorMarking: (x: number, z: number, sx: number, sz: number, colorHex: number, opacity?: number) => void;
  addLabEquipmentDesk: (id: string, x: number, z: number, facing: number, solid?: boolean) => void;
  addMessTable: (id: string, x: number, z: number, facing: number, solid?: boolean) => void;
  addShelvingRack: (id: string, x: number, z: number, facing: number, width?: number, height?: number, solid?: boolean) => void;
  addBarrelCluster: (id: string, x: number, z: number, colorHex?: number, solid?: boolean) => void;
  addElectricalCabinet: (id: string, x: number, z: number, facing: number, solid?: boolean) => void;
  addMedicalGurney: (id: string, x: number, z: number, facing: number, solid?: boolean) => void;
  addCargoPalletStack: (id: string, x: number, z: number, facing?: number, solid?: boolean) => void;
  addSandbagWall: (id: string, x: number, z: number, facing: number, length?: number) => void;
}

/**
 * Builds the 5 interconnected surface & outer-ring expansion zones:
 * - Sector 12: Exterior Security Grounds (playable open-air compound)
 * - Sector 13: Security Annex (office, surveillance, armory, elevated overlook)
 * - Sector 14: Industrial Warehouse (cargo containers, shelving, multi-level catwalk)
 * - Sector 15: Auxiliary Research Building (labs, containment, observation glass, balcony)
 * - Sector 16: Underground Service Tunnel (links Maintenance Tunnels, Loading Bay & Security Annex)
 */
export function buildSurfaceExpansion(ctx: ExpansionBuildContext): void {
  const {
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
  } = ctx;

  // ============================================================
  // SHARED EXTERIOR & INDUSTRIAL MATERIALS
  // ============================================================
  const asphaltTex = loadTileTexture(texLoader, 'assets/textures/asphalt_ground.png', 16, 12, true);
  const extWallTex = loadTileTexture(texLoader, 'assets/textures/exterior_wall.png', 3, 1, true);

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.92,
    metalness: 0.08,
  });

  const extCladdingMat = new THREE.MeshStandardMaterial({
    map: extWallTex,
    roughness: 0.84,
    metalness: 0.28,
  });

  const concreteBarrierMat = new THREE.MeshStandardMaterial({
    color: 0x62686f,
    roughness: 0.92,
    metalness: 0.08,
  });

  const fenceMeshMat = new THREE.MeshStandardMaterial({
    color: 0x3b444c,
    roughness: 0.65,
    metalness: 0.72,
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
  });

  const oliveTruckMat = new THREE.MeshStandardMaterial({
    color: 0x3d4839,
    roughness: 0.72,
    metalness: 0.34,
  });

  const rustContainerMat = new THREE.MeshStandardMaterial({
    color: 0x6e3528,
    roughness: 0.78,
    metalness: 0.38,
  });

  const navyContainerMat = new THREE.MeshStandardMaterial({
    color: 0x2c3c4c,
    roughness: 0.75,
    metalness: 0.42,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181c,
    roughness: 0.95,
    metalness: 0.05,
  });

  const roadStripeMat = new THREE.MeshBasicMaterial({
    color: 0xc99a2e,
    transparent: true,
    opacity: 0.68,
  });

  const obsGlassMat = new THREE.MeshStandardMaterial({
    color: 0x8be8ff,
    emissive: 0x164858,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.2,
    transparent: true,
    opacity: 0.32,
  });

  // ============================================================
  // EXTERIOR GROUND PLANE & NIGHT SKY BACKDROP
  // ============================================================
  const exteriorGround = new THREE.Mesh(new THREE.PlaneGeometry(96, 62), asphaltMat);
  exteriorGround.rotation.x = -Math.PI / 2;
  exteriorGround.position.set(1, 0.004, 38); // covers x: -47..49, z: 7..69
  exteriorGround.receiveShadow = true;
  scene.add(exteriorGround);
  staticSolidMeshes.push(exteriorGround);

  // Subtle moonlight disk + distant night horizon ring visible from Exterior Security Grounds
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 14, 12),
    new THREE.MeshBasicMaterial({ color: 0xcce2ff, fog: false })
  );
  moonMesh.position.set(22, 42, 86);
  scene.add(moonMesh);

  // Road lane dashes through the Exterior Security Checkpoint (West & East vehicle lanes)
  for (const laneX of [-16.5, 16.5]) {
    for (let z = 11; z <= 42; z += 4.5) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 2.2), roadStripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(laneX, 0.015, z);
      scene.add(dash);
    }
  }
  // Checkpoint stop lines
  for (const stopZ of [25.5, 32.0]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(44, 0.32), roadStripeMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.016, stopZ);
    scene.add(line);
  }

  // Helper: Concrete perimeter wall + chain-link security fence with coping, pilasters & angled barbed-wire outriggers
  const addPerimeterFenceWall = (x1: number, z1: number, x2: number, z2: number) => {
    addWall(x1, z1, x2, z2, 0, 2.6, true);
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const isEW = Math.abs(dx) >= Math.abs(dz);
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;

    // Concrete wall top coping cap & grounded base curb
    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(isEW ? len + 0.1 : 0.68, 0.16, isEW ? 0.68 : len + 0.1),
      concreteBarrierMat
    );
    coping.position.set(cx, 2.64, cz);
    coping.castShadow = true;
    coping.receiveShadow = true;
    scene.add(coping);

    const baseCurb = new THREE.Mesh(
      new THREE.BoxGeometry(isEW ? len : 0.72, 0.34, isEW ? 0.72 : len),
      concreteBarrierMat
    );
    baseCurb.position.set(cx, 0.17, cz);
    baseCurb.receiveShadow = true;
    scene.add(baseCurb);

    // Chain-link mesh panel (y = 2.6..4.8)
    const meshPanel = new THREE.Mesh(
      new THREE.BoxGeometry(isEW ? len : 0.06, 2.2, isEW ? 0.06 : len),
      fenceMeshMat
    );
    meshPanel.position.set(cx, 3.7, cz);
    scene.add(meshPanel);

    // Top structural rail + angled barbed-wire outrigger rails
    const topRail = new THREE.Mesh(
      new THREE.BoxGeometry(isEW ? len : 0.14, 0.12, isEW ? 0.14 : len),
      trimMat
    );
    topRail.position.set(cx, 4.82, cz);
    scene.add(topRail);

    // Steel fence posts + concrete wall buttress pilasters every ~3.5m + 45° security outriggers
    const posts = Math.max(2, Math.round(len / 3.5) + 1);
    const inwardSign = isEW ? (cz > 25 ? -1 : 1) : (cx > 0 ? -1 : 1);
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const px = x1 + dx * t;
      const pz = z1 + dz * t;
      // Concrete buttress pilaster reinforcing the lower wall
      const pilaster = new THREE.Mesh(
        new THREE.BoxGeometry(isEW ? 0.38 : 0.76, 2.70, isEW ? 0.76 : 0.38),
        concreteBarrierMat
      );
      pilaster.position.set(px, 1.35, pz);
      pilaster.castShadow = true;
      pilaster.receiveShadow = true;
      scene.add(pilaster);

      // Vertical fence post
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.14), trimMat);
      post.position.set(px, 3.7, pz);
      scene.add(post);

      // Angled 45° Cold War barbed-wire outrigger arm leaning inward
      const outrigger = new THREE.Mesh(
        new THREE.BoxGeometry(isEW ? 0.08 : 0.65, 0.08, isEW ? 0.65 : 0.08),
        trimMat
      );
      outrigger.position.set(
        px + (isEW ? 0 : inwardSign * 0.24),
        5.05,
        pz + (isEW ? inwardSign * 0.24 : 0)
      );
      if (isEW) outrigger.rotation.x = -inwardSign * 0.68;
      else outrigger.rotation.z = inwardSign * 0.68;
      scene.add(outrigger);
    }

    // Horizontal barbed-wire strands strung along the outriggers
    for (const s of [0.22, 0.42]) {
      const wire = new THREE.Mesh(
        new THREE.BoxGeometry(isEW ? len : 0.035, 0.035, isEW ? 0.035 : len),
        propSteelMat
      );
      wire.position.set(
        cx + (isEW ? 0 : inwardSign * s),
        4.94 + s * 0.68,
        cz + (isEW ? inwardSign * s : 0)
      );
      scene.add(wire);
    }
  };

  // Helper: Building flat industrial roof (covers interior buildings while leaving Exterior open to sky)
  const addBuildingRoof = (minX: number, maxX: number, minZ: number, maxZ: number, roofY: number) => {
    const sx = maxX - minX;
    const sz = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, roofY, cz);
    scene.add(ceil);
    staticSolidMeshes.push(ceil);

    // Exterior roof parapet cap (casts crisp moonlight shadow onto Exterior Security Grounds)
    const cap = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.5, 0.35, sz + 0.5), extCladdingMat);
    cap.position.set(cx, roofY + 0.18, cz);
    cap.castShadow = true;
    cap.receiveShadow = true;
    scene.add(cap);
  };

  // Helper: Abandoned Military Transport Truck with accurate solid AABB collider
  const addMilitaryTruck = (id: string, x: number, z: number, orient: 'NS' | 'EW', damaged = false) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    if (orient === 'EW') g.rotation.y = Math.PI / 2;

    // Chassis frame
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.45, 6.2), trimMat);
    chassis.position.set(0, 0.72, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    g.add(chassis);

    // Armored Cab (front = -Z in local space)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.55, 1.85), oliveTruckMat);
    cab.position.set(0, 1.72, -1.95);
    cab.castShadow = true;
    cab.receiveShadow = true;
    g.add(cab);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 1.1), oliveTruckMat);
    hood.position.set(0, 1.38, -2.95);
    g.add(hood);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.56, 0.08), obsGlassMat);
    windshield.position.set(0, 2.02, -2.88);
    g.add(windshield);

    // Rear Cargo Bed + Hooped Canvas Canopy
    const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.35, 3.85), propSteelMat);
    bedFloor.position.set(0, 1.12, 1.15);
    g.add(bedFloor);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(2.36, 1.48, 3.72),
      damaged ? rustContainerMat : oliveTruckMat
    );
    canopy.position.set(0, 2.02, 1.15);
    if (damaged) canopy.rotation.z = 0.06;
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    g.add(canopy);

    // 6 Rugged Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const wx of [-1.15, 1.15]) {
      for (const wz of [-2.25, 0.85, 2.25]) {
        const wheel = new THREE.Mesh(wheelGeo, tireMat);
        wheel.position.set(wx, 0.48, wz);
        g.add(wheel);
      }
    }

    // Dim amber hazard headlights
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xffb844,
      emissive: 0xff8811,
      emissiveIntensity: damaged ? 0.6 : 1.8,
    });
    for (const hx of [-0.78, 0.78]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), headMat);
      lamp.position.set(hx, 1.25, -3.52);
      g.add(lamp);
    }

    scene.add(g);
    staticSolidMeshes.push(g);

    const hx = orient === 'NS' ? 1.38 : 3.35;
    const hz = orient === 'NS' ? 3.35 : 1.38;
    colliders.push({
      minX: x - hx,
      maxX: x + hx,
      minZ: z - hz,
      maxZ: z + hz,
      kind: 'prop',
      tag: id,
    });
    supportSurfaces.push({
      id,
      minX: x - hx,
      maxX: x + hx,
      minZ: z - hz,
      maxZ: z + hz,
      topY: 2.75,
    });
  };

  // Helper: Corrugated Industrial Shipping Container
  const addShippingContainer = (
    id: string,
    x: number,
    z: number,
    sx: number,
    sz: number,
    mat: THREE.MeshStandardMaterial
  ) => {
    const h = 2.65;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), mat);
    mesh.position.set(x, h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    staticSolidMeshes.push(mesh);

    // Steel corner structural rails
    const topRim = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.08, 0.12, sz + 0.08), trimMat);
    topRim.position.set(x, h - 0.04, z);
    scene.add(topRim);

    colliders.push({
      minX: x - sx * 0.5,
      maxX: x + sx * 0.5,
      minZ: z - sz * 0.5,
      maxZ: z + sz * 0.5,
      kind: 'prop',
      tag: id,
    });
    supportSurfaces.push({
      id,
      minX: x - sx * 0.5,
      maxX: x + sx * 0.5,
      minZ: z - sz * 0.5,
      maxZ: z + sz * 0.5,
      topY: h,
    });
  };

  // Helper: Tall Exterior Floodlight Tower (concrete pedestal, disconnect box & twin angled hooded stadium lamps)
  const addFloodlightTower = (x: number, z: number, aimX: number, aimZ: number) => {
    const poleH = 7.4;
    const aimYaw = Math.atan2(aimX - x, aimZ - z);

    // Concrete foundation pedestal & bolted steel flange
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.62), concreteBarrierMat);
    plinth.position.set(x, 0.28, z);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    scene.add(plinth);
    const flange = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), trimMat);
    flange.position.set(x, 0.60, z);
    scene.add(flange);

    // Tapered steel mast
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.19, poleH - 0.56, 8), trimMat);
    pole.position.set(x, 0.56 + (poleH - 0.56) * 0.5, z);
    pole.castShadow = true;
    scene.add(pole);
    staticSolidMeshes.push(pole);

    // Pole-mounted weatherproof electrical disconnect box
    const jbox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.22), propSteelMat);
    jbox.position.set(x + Math.sin(aimYaw) * 0.20, 1.55, z + Math.cos(aimYaw) * 0.20);
    jbox.rotation.y = aimYaw;
    scene.add(jbox);

    // Top structural cross-arm + twin angled hooded reflector housings
    const headGroup = new THREE.Group();
    headGroup.position.set(x, poleH, z);
    headGroup.rotation.y = aimYaw;

    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 0.20), trimMat);
    headGroup.add(crossBar);

    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xd94828,
      emissive: 0xd94828,
      emissiveIntensity: 1.5,
    });
    for (const lx of [-0.52, 0.52]) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.30, 0.34), trimMat);
      housing.position.set(lx, -0.06, 0.14);
      housing.rotation.x = 0.28;
      headGroup.add(housing);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 0.22), propSteelMat);
      visor.position.set(lx, 0.09, 0.28);
      visor.rotation.x = 0.28;
      headGroup.add(visor);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.20, 0.06), lampMat);
      lens.position.set(lx, -0.08, 0.31);
      lens.rotation.x = 0.28;
      headGroup.add(lens);
    }
    scene.add(headGroup);

    const pt = new THREE.PointLight(0xd94828, 12, 24, 1.4);
    pt.position.set(x + (aimX - x) * 0.14, poleH - 0.55, z + (aimZ - z) * 0.14);
    scene.add(pt);

    lights.push({
      light: pt,
      fixtureMat: lampMat,
      baseIntensity: 34,
      prePowerIntensity: 11,
      prePowerColor: 0xd94828,
      postPowerColor: 0xd8ecff,
      flickerPhase: Math.random() * 100,
      flickerStrength: 0.18,
    });

    colliders.push({
      minX: x - 0.28,
      maxX: x + 0.28,
      minZ: z - 0.28,
      maxZ: z + 0.28,
      kind: 'prop',
      tag: `floodlight_${x.toFixed(0)}_${z.toFixed(0)}`,
    });
  };

  // ============================================================
  // SECTOR 16: UNDERGROUND SERVICE TUNNEL (x: -36..-24, z: -31..7)
  // Connects Maintenance Tunnels <-> Loading Bay <-> Security Annex
  // ============================================================
  addWindowWall('win_service_west', 'service_tunnel', -36, -31, -36, 7, -12.0, 1, 0);
  addDoorWall('door_service_annex', 'SECURITY ANNEX', 1250, false, ['service_tunnel', 'security_annex'], -36, 7, -24, 7, -30.5);

  // Industrial utility pipes, junction lockers, electrical cabinet & coolant drums along west tunnel wall
  addConduitPipe(-35.4, 3.65, -30.5, -35.4, 3.65, 6.5, 0.14);
  addConduitPipe(-35.4, 3.25, -30.5, -35.4, 3.25, 6.5, 0.11);
  addLockerBank('service_locker_n', -35.3, 0, -24.0, Math.PI / 2, 1.6, 2.05, true);
  addLockerBank('service_locker_s', -35.3, 0, 0.5, Math.PI / 2, 1.6, 2.05, true);
  addElectricalCabinet('service_breaker_mid', -35.2, -16.5, Math.PI / 2, true);
  addBarrelCluster('service_drums_mid', -35.05, -5.8, 0xb86820, true);
  addWallSign(-35.72, 2.75, -18.0, Math.PI / 2, 'SERVICE TUNNEL', 'SUB-LEVEL UTILITY ACCESS', '#ffaa38');

  addCeilingLight(-30.5, -22.0, 7.5, 20, 0xd42e20, 0xffb654, 0.34, 18.0);
  addCeilingLight(-30.5, -4.0, 7.5, 20, 0xd42e20, 0xffb654, 0.32, 18.0);
  addEmergencyBeacon(-30.5, -12.0, 0xffb858);

  // ============================================================
  // SECTOR 12: EXTERIOR SECURITY GROUNDS (x: -24..24, z: 7..45)
  // Playable open-air military security yard & checkpoint
  // ============================================================
  // West Perimeter: shared with Security Annex (z: 7..31) + fenced perimeter (z: 31..45)
  addDoorWall('door_exterior_annex', 'SECURITY ANNEX', 1250, false, ['exterior', 'security_annex'], -24, 7, -24, 31, 18.0);
  addWall(-24, 7, -24, 31, 4.2, 5.2, false);
  addPerimeterFenceWall(-24, 31, -24, 37.0);
  addWindowWall('win_ext_west', 'exterior', -24, 37.0, -24, 39.0, 38.0, 1, 0);
  addPerimeterFenceWall(-24, 39.0, -24, 45);

  // East Perimeter: shared with Industrial Warehouse (z: 7..35) + fenced perimeter (z: 35..45)
  addDoorWall('door_exterior_warehouse', 'INDUSTRIAL WAREHOUSE', 1500, false, ['exterior', 'warehouse'], 24, 7, 24, 35, 19.5);
  addWall(24, 7, 24, 35, 4.2, 6.2, false);
  addPerimeterFenceWall(24, 35, 24, 39.0);
  addWindowWall('win_ext_east', 'exterior', 24, 39.0, 24, 41.0, 40.0, -1, 0);
  addPerimeterFenceWall(24, 41.0, 24, 45);

  // South Perimeter: Fenced flanks + Auxiliary Research Building dual doors
  addPerimeterFenceWall(-24, 45, -18, 45);
  addDoorWall('door_exterior_aux_w', 'AUXILIARY RESEARCH W', 1750, false, ['exterior', 'aux_research'], -18, 45, 0, 45, -9.0);
  addDoorWall('door_exterior_aux_e', 'AUXILIARY RESEARCH E', 1750, true, ['exterior', 'aux_research'], 0, 45, 18, 45, 9.0);
  addWall(-18, 45, 18, 45, 4.2, 5.2, false);
  addPerimeterFenceWall(18, 45, 24, 45);

  // Central Elevated Security Checkpoint Command Deck (y = 1.75m) with dual flanking stairs
  addWalkablePlatform('plat_checkpoint_deck', -6.5, 6.5, 27.0, 30.5, 1.75, ['N', 'S']);
  addWalkableStairs('stairs_checkpoint_w', -10.0, -6.5, 27.4, 30.1, 0.0, 1.75, 'x', 8);
  addWalkableStairs('stairs_checkpoint_e', 6.5, 10.0, 27.4, 30.1, 1.75, 0.0, 'x', 8);
  addWorkstation('checkpoint_console_c', 0.0, 1.75, 28.75, Math.PI, screenAmberMat, true);

  // Phase 1 Exterior Architecture & Building Facades (North Bunker, Security Annex, Warehouse, Aux Research & Checkpoint 04)
  buildExteriorArchitecture({
    scene,
    texLoader,
    staticSolidMeshes,
    lights,
    trimMat,
    propSteelMat,
    redAccentMat,
    hazardNosingMat,
    conduitMat: ctx.conduitMat,
    extCladdingMat,
    concreteBarrierMat,
    makeSignTexture,
    loadTileTexture,
  });

  // Abandoned Military Transport Trucks
  addMilitaryTruck('truck_west', -16.5, 22.0, 'NS', false);
  addMilitaryTruck('truck_east', 15.5, 34.5, 'EW', true);

  // Concrete Jersey Barriers (with beveled top & hazard stripes), Sandbag Defenses & Evacuation Supply Staging
  const addDetailedBarrier = (x: number, z: number, id: string) => {
    addPropBox(x, 0.48, z, 3.2, 0.96, 0.85, concreteBarrierMat, true, id);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.16, 0.44), hazardNosingMat);
    cap.position.set(x, 1.02, z);
    cap.castShadow = true;
    scene.add(cap);
  };
  const addBandedMilitaryCrate = (x: number, z: number, w: number, h: number, d: number, mat: THREE.Material, id: string) => {
    addPropBox(x, h * 0.5 + 0.08, z, w, h, d, mat, true, id);
    const skid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.08, d + 0.06), trimMat);
    skid.position.set(x, 0.04, z);
    const bandA = new THREE.Mesh(new THREE.BoxGeometry(0.08, h + 0.04, d + 0.04), trimMat);
    bandA.position.set(x - w * 0.34, h * 0.5 + 0.08, z);
    const bandB = bandA.clone();
    bandB.position.x = x + w * 0.34;
    scene.add(skid, bandA, bandB);
  };
  addDetailedBarrier(-15.5, 33.0, 'barrier_ext_sw');
  addDetailedBarrier(8.5, 16.5, 'barrier_ext_ne');
  addBandedMilitaryCrate(-19.5, 12.2, 1.8, 1.22, 1.4, propSteelMat, 'ext_crate_nw1');
  addBandedMilitaryCrate(19.0, 12.2, 1.6, 1.02, 1.3, woodMat, 'ext_crate_ne1');
  addSandbagWall('ext_sandbag_nw', -9.2, 19.2, 0, 3.0);
  addSandbagWall('ext_sandbag_se', 10.2, 37.2, 0, 3.0);
  addCargoPalletStack('ext_evac_pallet_e', 20.6, 26.8, Math.PI / 2, true);
  addCargoPalletStack('ext_evac_pallet_w', -19.8, 35.0, 0, true);
  addBarrelCluster('ext_fuel_drums_se', 19.8, 41.8, 0x8f3e24, true);

  // Damaged Communications Array / Radar Dish (South-West Exterior)
  const commsBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 2.2), concreteBarrierMat);
  commsBase.position.set(-20.2, 0.65, 41.8);
  scene.add(commsBase);
  staticSolidMeshes.push(commsBase);
  colliders.push({ minX: -21.3, maxX: -19.1, minZ: 40.7, maxZ: 42.9, kind: 'prop', tag: 'ext_comms_array' });
  const commsMast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 7.2, 8), trimMat);
  commsMast.position.set(-20.2, 4.9, 41.8);
  commsMast.rotation.z = 0.08; // slightly damaged tilt
  scene.add(commsMast);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 0.35, 0.55, 14), propSteelMat);
  dish.position.set(-19.8, 6.8, 41.8);
  dish.rotation.set(0.65, 0, -0.5);
  scene.add(dish);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2211 });
  const avBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), beaconMat);
  avBeacon.position.set(-19.9, 8.5, 41.8);
  scene.add(avBeacon);

  // 4 Exterior Floodlight Towers
  addFloodlightTower(-21.8, 10.2, 0, 22);
  addFloodlightTower(21.8, 10.2, 0, 22);
  addFloodlightTower(-21.8, 43.2, 0, 32);
  addFloodlightTower(21.8, 43.2, 0, 32);

  // Exterior Trap: Checkpoint Auto-Turret
  addTrap({
    id: 'trap_turret_checkpoint',
    kind: 'auto_turret',
    name: 'CHECKPOINT SENTRY TURRET',
    zone: 'exterior',
    cost: 1500,
    requiresPower: true,
    duration: 32,
    cooldown: 25,
    consoleX: -3.8,
    consoleZ: 20.5,
    consoleFacing: 0,
    hazardMinX: -2.0,
    hazardMaxX: 2.0,
    hazardMinZ: 20.5,
    hazardMaxZ: 24.5,
    centerX: 0.0,
    centerZ: 22.5,
    radius: 16.0,
    damagePerSec: 230,
    turretAmmoMax: 85,
  });

  // ============================================================
  // SECTOR 13: SECURITY ANNEX (x: -42..-24, z: 7..31)
  // ============================================================
  addWall(-42, 7, -36, 7, 0, 5.2, true);
  addWall(-36, 7, -24, 7, 4.2, 5.2, false);
  addWindowWall('win_annex_west', 'security_annex', -42, 7, -42, 31, 19.0, 1, 0);
  addWall(-42, 7, -42, 31, 4.2, 5.2, false);
  addWindowWall('win_annex_south', 'security_annex', -42, 31, -24, 31, -33.0, 0, -1);
  addWall(-42, 31, -24, 31, 4.2, 5.2, false);
  addBuildingRoof(-42, -24, 7, 31, 5.2);

  // Upper Security Surveillance Overlook (y = 1.65m) with dual stairs
  addWalkablePlatform('plat_annex_overlook', -41.4, -35.6, 7.6, 14.5, 1.65, ['N', 'W']);
  addWalkableStairs('stairs_annex_east', -35.6, -32.4, 9.0, 12.0, 1.65, 0.0, 'x', 8);
  addWalkableStairs('stairs_annex_south', -40.4, -37.4, 14.5, 17.5, 1.65, 0.0, 'z', 8);
  addCatwalkGuardrail('rail_annex_e_n', -35.68, 7.6, -35.68, 8.95, 1.65);
  addCatwalkGuardrail('rail_annex_e_s', -35.68, 12.05, -35.68, 14.5, 1.65);
  addCatwalkGuardrail('rail_annex_s_e', -37.35, 14.42, -35.6, 14.42, 1.65);

  // Surveillance, Armory & Guard Room Props (Phase 3: central floor kept open; reception counter & racks in interiorDesign.ts)
  addWorkstation('annex_cctv_console', -40.2, 1.65, 10.2, Math.PI / 2, screenBlueMat, true);
  addLockerBank('annex_armory_se1', -25.1, 0, 26.2, -Math.PI / 2, 2.2, 2.15, true);
  addLockerBank('annex_armory_sw1', -41.1, 0, 26.2, Math.PI / 2, 2.0, 2.15, true);
  addShelvingRack('annex_armory_rack_se', -25.1, 22.4, -Math.PI / 2, 2.4, 2.2, true);
  addMessTable('annex_guard_table', -38.8, 22.8, Math.PI / 2, true);
  addElectricalCabinet('annex_sec_cab_n', -25.0, 7.9, 0, true);
  addFloorMarking(-33.0, 19.0, 5.2, 4.4, 0x6cb8ff, 0.24);
  addWallSign(-24.3, 3.0, 12.0, -Math.PI / 2, 'SECURITY ANNEX', 'SURVEILLANCE & ARMORY', '#6cb8ff');

  addWallBuy('wb_valkyrie', 'valkyrie_sniper', 2000, -28.0, 30.65, Math.PI, 'security_annex');
  ordnanceLocations.push({ x: -39.5, z: 27.5, facing: Math.PI / 2, zone: 'security_annex' });

  addCeilingLight(-33.0, 14.0, 8.0, 22, 0xd63c28, 0xc8d8e6, 0.28, 19.0, 5.0);
  addCeilingLight(-33.0, 24.5, 8.0, 22, 0xd63c28, 0xffcb7e, 0.26, 19.0, 5.0);

  // ============================================================
  // SECTOR 14: INDUSTRIAL WAREHOUSE (x: 24..44, z: -13..35)
  // ============================================================
  addWall(40, -13, 44, -13, 0, 6.2, true);
  addWall(24, -13, 40, -13, 4.2, 6.2, false);
  addWall(24, -13, 24, 7, 4.2, 6.2, false);
  addWindowWall('win_warehouse_east_n', 'warehouse', 44, -13, 44, 12, 0.0, -1, 0);
  addWindowWall('win_warehouse_east_s', 'warehouse', 44, 12, 44, 35, 23.0, -1, 0);
  addWall(44, -13, 44, 35, 4.2, 6.2, false);
  addWindowWall('win_warehouse_south', 'warehouse', 24, 35, 44, 35, 34.0, 0, -1);
  addWall(24, 35, 44, 35, 4.2, 6.2, false);
  addBuildingRoof(24, 44, -13, 35, 6.2);

  // Overhead steel crane beams across warehouse roof
  for (const bz of [-6, 6, 18, 28]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.36, 0.28), trimMat);
    beam.position.set(34, 5.85, bz);
    scene.add(beam);
  }

  // 2 Corrugated Cargo Containers, Organized Shelving Rows, Cargo Pallets & Drum Cluster
  addShippingContainer('wh_container_n', 33.5, -4.5, 3.0, 6.4, navyContainerMat);
  addShippingContainer('wh_container_s', 30.0, 24.5, 3.0, 6.4, rustContainerMat);
  addLockerBank('wh_shelving_n', 34.0, 0, -12.1, 0, 4.2, 2.4, true);
  addShelvingRack('wh_rack_w1', 25.0, 4.5, Math.PI / 2, 3.2, 2.45, true);
  addShelvingRack('wh_rack_w2', 25.0, 28.5, Math.PI / 2, 3.2, 2.45, true);
  addCargoPalletStack('wh_pallet_se', 40.6, 29.8, Math.PI / 2, true);
  addBarrelCluster('wh_drums_nw', 26.2, -11.4, 0x9b3b24, true);
  addFloorMarking(32.0, 12.0, 6.8, 6.8, 0xffaa2b, 0.36);

  // Multi-Level Warehouse Catwalk (y = 2.0m) with dual 9-step industrial stairs
  addWalkablePlatform('plat_warehouse_catwalk', 37.5, 43.4, 6.0, 18.5, 2.0, ['E']);
  addWalkableStairs('stairs_warehouse_north', 38.2, 41.2, 2.0, 6.0, 0.0, 2.0, 'z', 9);
  addWalkableStairs('stairs_warehouse_south', 38.2, 41.2, 18.5, 22.5, 2.0, 0.0, 'z', 9);
  addCatwalkGuardrail('rail_wh_west', 37.58, 6.0, 37.58, 18.5, 2.0);
  addCatwalkGuardrail('rail_wh_n_e', 41.25, 6.08, 43.4, 6.08, 2.0);
  addCatwalkGuardrail('rail_wh_s_e', 41.25, 18.42, 43.4, 18.42, 2.0);
  addWorkstation('wh_catwalk_console', 42.2, 2.0, 12.2, -Math.PI / 2, screenAmberMat, true);
  addWallSign(24.3, 3.1, 2.0, Math.PI / 2, 'INDUSTRIAL WAREHOUSE', 'CARGO & LOGISTICS BAY', '#ffaa38');

  // Warehouse Trap: Electrified Floor Grid
  addTrap({
    id: 'trap_elec_warehouse',
    kind: 'electric_floor',
    name: 'WAREHOUSE ARC FLOOR',
    zone: 'warehouse',
    cost: 1250,
    requiresPower: true,
    duration: 20,
    cooldown: 24,
    consoleX: 26.2,
    consoleZ: 12.0,
    consoleFacing: Math.PI / 2,
    hazardMinX: 29.0,
    hazardMaxX: 35.0,
    hazardMinZ: 9.0,
    hazardMaxZ: 15.0,
    centerX: 32.0,
    centerZ: 12.0,
    radius: 4.0,
    damagePerSec: 820,
  });

  addWallBuy('wb_vulcan', 'vulcan_lmg', 2500, 24.35, 13.5, Math.PI / 2, 'warehouse');
  ordnanceLocations.push({ x: 41.2, z: -9.5, facing: -Math.PI / 2, zone: 'warehouse' });

  addCeilingLight(34.0, -4.0, 8.0, 24, 0xd42e20, 0xffbe62, 0.32, 22.0, 5.9);
  addCeilingLight(34.0, 12.0, 8.5, 25, 0xd42e20, 0xffbe62, 0.30, 22.0, 5.9);
  addCeilingLight(34.0, 27.5, 8.0, 24, 0xd42e20, 0xffb24c, 0.30, 22.0, 5.9);

  // ============================================================
  // SECTOR 15: AUXILIARY RESEARCH BUILDING (x: -18..18, z: 45..61)
  // ============================================================
  addWindowWall('win_aux_west', 'aux_research', -18, 45, -18, 61, 53.0, 1, 0);
  addWall(-18, 45, -18, 61, 4.2, 5.2, false);
  addWindowWall('win_aux_east', 'aux_research', 18, 45, 18, 61, 53.0, -1, 0);
  addWall(18, 45, 18, 61, 4.2, 5.2, false);
  addWindowWall('win_aux_south', 'aux_research', -18, 61, 18, 61, 0.0, 0, -1);
  addWall(-18, 61, 18, 61, 4.2, 5.2, false);
  addBuildingRoof(-18, 18, 45, 61, 5.2);

  // Reinforced Glass Observation Partitions flanking the Central Containment Hall (wide 5m walkways N & S)
  for (const ox of [-4.8, 4.8]) {
    addWall(ox, 50.0, ox, 55.0, 0, 1.15, true);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.2, 4.8), obsGlassMat);
    glass.position.set(ox, 2.25, 52.5);
    scene.add(glass);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 5.0), trimMat);
    topBar.position.set(ox, 3.42, 52.5);
    scene.add(topBar);
  }

  // Central Containment Pods, Lab Equipment Desk, Medical Gurney & Bio-Containment Floor Markings (Phase 3 perimeter organization)
  addContainmentTube(-1.8, 52.5, 'aux_containment_pod_w');
  addContainmentTube(1.8, 52.5, 'aux_containment_pod_e');
  addWorkstation('aux_lab_console_w', -17.1, 0, 48.2, Math.PI / 2, screenBlueMat, true);
  addLabEquipmentDesk('aux_lab_desk_sw', -14.8, 45.8, 0, true);
  addMedicalGurney('aux_gurney_ne', 14.5, 48.2, 0, true);
  addFloorMarking(0, 52.5, 8.6, 5.2, 0x6beeff, 0.34);
  addLockerBank('aux_records_sw', -6.8, 0, 60.2, Math.PI, 2.2, 2.1, true);
  addWallSign(0, 3.2, 45.32, 0, 'AUXILIARY RESEARCH', 'CONTAINMENT & SPECIMEN LABS', '#a8ecff');

  // Upper Auxiliary Observation Balcony (y = 1.65m) with dual stairs
  addWalkablePlatform('plat_aux_balcony', 11.0, 17.4, 55.2, 60.4, 1.65, ['S', 'E']);
  addWalkableStairs('stairs_aux_west', 7.8, 11.0, 56.2, 59.0, 0.0, 1.65, 'x', 8);
  addWalkableStairs('stairs_aux_north', 12.2, 15.0, 52.2, 55.2, 0.0, 1.65, 'z', 8);
  addCatwalkGuardrail('rail_aux_w_n', 11.08, 55.2, 11.08, 56.15, 1.65);
  addCatwalkGuardrail('rail_aux_w_s', 11.08, 59.05, 11.08, 60.4, 1.65);
  addCatwalkGuardrail('rail_aux_n_e', 15.05, 55.28, 17.4, 55.28, 1.65);
  addWorkstation('aux_balcony_console', 16.0, 1.65, 57.5, -Math.PI / 2, screenGreenMat, true);

  // Workbench, Wall-Buy & Ordnance Locker Location
  addWorkbench('wb_aux_research', 'AUX RESEARCH WORKBENCH', 'aux_research', -12.5, 59.8, Math.PI);
  addWallBuy('wb_plasma', 'plasma_carbine', 2250, 0.0, 45.35, 0, 'aux_research');
  ordnanceLocations.push({ x: -15.5, z: 58.2, facing: Math.PI / 2, zone: 'aux_research' });

  addCeilingLight(-11.0, 53.0, 8.0, 23, 0xc8382c, 0xecf8ff, 0.26, 20.0, 5.0);
  addCeilingLight(0.0, 53.0, 8.5, 25, 0xc8382c, 0xe4f6ff, 0.24, 20.0, 5.0);
  addCeilingLight(11.5, 53.0, 8.0, 23, 0xc8382c, 0xecf8ff, 0.26, 20.0, 5.0);

  // ============================================================
  // DEDICATED EMBER HOUND LIGHTNING-TELEPORT SPAWNS (NEVER IN WINDOWS!)
  // ============================================================
  houndSpawns.push(
    // Sector 12 — Exterior Security Grounds
    { id: 'hs_ext_nw', zone: 'exterior', x: -10.0, z: 14.0 },
    { id: 'hs_ext_ne', zone: 'exterior', x: 10.0, z: 12.5 },
    { id: 'hs_ext_sw', zone: 'exterior', x: -14.0, z: 38.0 },
    { id: 'hs_ext_se', zone: 'exterior', x: 10.0, z: 40.0 },

    // Sector 13 — Security Annex
    { id: 'hs_annex_n', zone: 'security_annex', x: -28.5, z: 13.5 },
    { id: 'hs_annex_s', zone: 'security_annex', x: -34.0, z: 25.0 },

    // Sector 14 — Industrial Warehouse
    { id: 'hs_wh_n', zone: 'warehouse', x: 29.0, z: -5.0 },
    { id: 'hs_wh_mid', zone: 'warehouse', x: 32.0, z: 11.5 },
    { id: 'hs_wh_s', zone: 'warehouse', x: 36.5, z: 29.0 },

    // Sector 15 — Auxiliary Research Building
    { id: 'hs_aux_w', zone: 'aux_research', x: -11.5, z: 51.0 },
    { id: 'hs_aux_e', zone: 'aux_research', x: 10.0, z: 49.5 },

    // Sector 16 — Underground Service Tunnel
    { id: 'hs_srv_n', zone: 'service_tunnel', x: -30.5, z: -24.0 },
    { id: 'hs_srv_s', zone: 'service_tunnel', x: -30.5, z: -2.0 }
  );
}
