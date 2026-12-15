import * as THREE from 'three';
import type { FacilityLight } from './map';

export interface ExteriorArchContext {
  scene: THREE.Scene;
  texLoader: THREE.TextureLoader;
  staticSolidMeshes: THREE.Object3D[];
  lights: FacilityLight[];
  trimMat: THREE.MeshStandardMaterial;
  propSteelMat: THREE.MeshStandardMaterial;
  redAccentMat: THREE.MeshStandardMaterial;
  hazardNosingMat: THREE.MeshStandardMaterial;
  conduitMat: THREE.MeshStandardMaterial;
  extCladdingMat: THREE.MeshStandardMaterial;
  concreteBarrierMat: THREE.MeshStandardMaterial;
  makeSignTexture: (title: string, subtitle: string, accentHex?: string) => THREE.CanvasTexture;
  loadTileTexture: (
    loader: THREE.TextureLoader,
    url: string,
    repX: number,
    repY: number,
    isColor: boolean
  ) => THREE.Texture;
}

/**
 * Phase 1 World-Building Overhaul: Exterior Architecture & Building Facades.
 *
 * Transforms the Exterior Security Grounds and exterior facades of:
 * - North Bunker Headwall & Loading Bay Airlock (z = 7)
 * - Security Annex (x = -24, z = 7..31)
 * - Industrial Warehouse (x = 24, z = 7..35)
 * - Auxiliary Research Building (z = 45, x = -18..18)
 * - Military Checkpoint 04 Canopy, Boom Gates, Floodlight Towers & Perimeter Wall
 *
 * Preserves 100% of existing building footprints, doorways, zombie windows,
 * colliders, navigation routes, Ember Hound spawns, and interactables.
 */
export function buildExteriorArchitecture(ctx: ExteriorArchContext): void {
  const {
    scene,
    texLoader,
    staticSolidMeshes,
    lights,
    trimMat,
    propSteelMat,
    redAccentMat,
    hazardNosingMat,
    conduitMat,
    makeSignTexture,
    loadTileTexture,
  } = ctx;

  // ============================================================
  // 1. BUILDING-SPECIFIC EXTERIOR PBR MATERIALS
  // ============================================================
  const makeTiledMat = (
    baseUrl: string,
    normalUrl: string | null,
    roughUrl: string | null,
    repX: number,
    repY: number,
    opts: { color?: number; roughness: number; metalness: number; normalScale?: number }
  ): THREE.MeshStandardMaterial => {
    const map = loadTileTexture(texLoader, baseUrl, repX, repY, true);
    const matOpts: THREE.MeshStandardMaterialParameters = {
      map,
      color: opts.color ?? 0xffffff,
      roughness: opts.roughness,
      metalness: opts.metalness,
    };
    if (normalUrl) {
      matOpts.normalMap = loadTileTexture(texLoader, normalUrl, repX, repY, false);
      const ns = opts.normalScale ?? 0.75;
      matOpts.normalScale = new THREE.Vector2(ns, ns);
    }
    if (roughUrl) {
      matOpts.roughnessMap = loadTileTexture(texLoader, roughUrl, repX, repY, false);
    }
    return new THREE.MeshStandardMaterial(matOpts);
  };

  // Security Annex: heavy cast-in-place weathered Cold War bunker concrete
  const annexConcreteBase = (repX: number, repY: number) =>
    makeTiledMat(
      'assets/textures/ext_annex_concrete.png',
      'assets/textures/ext_annex_concrete_normal.png',
      'assets/textures/ext_annex_concrete_roughness.png',
      repX,
      repY,
      { color: 0xd0d6dc, roughness: 0.88, metalness: 0.08, normalScale: 0.85 }
    );

  // Auxiliary Research Building: flat weathered Cold War institutional precast concrete panels
  const researchPanelsBase = (repX: number, repY: number) =>
    makeTiledMat(
      'assets/textures/ext_research_panels.png',
      'assets/textures/ext_research_panels_normal.png',
      'assets/textures/ext_research_panels_roughness.png',
      repX,
      repY,
      { color: 0xc6cfd6, roughness: 0.90, metalness: 0.04, normalScale: 0.42 }
    );

  // Industrial Warehouse: weathered corrugated slate-blue/grey steel siding
  const warehouseSidingBase = (repX: number, repY: number) =>
    makeTiledMat(
      'assets/textures/ext_warehouse_siding.png',
      'assets/textures/ext_warehouse_siding_normal.png',
      'assets/textures/ext_warehouse_siding_roughness.png',
      repX,
      repY,
      { color: 0xcfd7df, roughness: 0.68, metalness: 0.44, normalScale: 0.9 }
    );

  // Shared architectural accent materials
  const foundationConcreteMat = makeTiledMat(
    'assets/textures/concrete_wall.png',
    'assets/textures/concrete_wall_normal.png',
    'assets/textures/concrete_wall_roughness.png',
    4,
    1,
    { color: 0x767d85, roughness: 0.94, metalness: 0.05, normalScale: 0.65 }
  );

  const rawConcretePilasterMat = makeTiledMat(
    'assets/textures/ext_annex_concrete.png',
    'assets/textures/ext_annex_concrete_normal.png',
    null,
    1,
    2,
    { color: 0xa2aab2, roughness: 0.9, metalness: 0.06, normalScale: 0.7 }
  );

  const researchPilasterMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ac,
    roughness: 0.88,
    metalness: 0.06,
  });

  // Painted structural steel (slate-charcoal industrial steel rather than harsh pure black)
  const steelBeamMat = new THREE.MeshStandardMaterial({
    color: 0x3b444d,
    roughness: 0.60,
    metalness: 0.64,
  });

  // Weathered painted architectural canopy metal (lighter slate-grey industrial steel)
  const canopyDeckMat = new THREE.MeshStandardMaterial({
    color: 0x55606a,
    roughness: 0.68,
    metalness: 0.42,
  });

  const militaryMetalMat = new THREE.MeshStandardMaterial({
    color: 0x434d49,
    roughness: 0.66,
    metalness: 0.48,
  });

  const galvSteelMat = new THREE.MeshStandardMaterial({
    color: 0x6a747d,
    roughness: 0.48,
    metalness: 0.74,
  });

  const louverMat = new THREE.MeshStandardMaterial({
    color: 0x1d2227,
    roughness: 0.72,
    metalness: 0.55,
  });

  const rubberBumperMat = new THREE.MeshStandardMaterial({
    color: 0x17191c,
    roughness: 0.92,
    metalness: 0.08,
  });

  const securityGlassMat = new THREE.MeshStandardMaterial({
    color: 0x45667c,
    emissive: 0x122638,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.38,
  });

  // Reinforced laboratory observation glass: realistic muted cool slate-teal with subtle interior glow
  const labWindowGlassMat = new THREE.MeshStandardMaterial({
    color: 0x3b5864,
    emissive: 0x10242e,
    emissiveIntensity: 0.24,
    roughness: 0.18,
    metalness: 0.44,
  });

  const warehouseGlassMat = new THREE.MeshStandardMaterial({
    color: 0x9e8050,
    emissive: 0x4f3616,
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.28,
  });

  const rollupDoorMat = makeTiledMat(
    'assets/textures/exterior_wall.png',
    null,
    null,
    2,
    3,
    { color: 0x626b75, roughness: 0.62, metalness: 0.56 }
  );

  const concreteApronMat = new THREE.MeshStandardMaterial({
    color: 0x525860,
    roughness: 0.94,
    metalness: 0.05,
  });

  const signWasherLensMat = new THREE.MeshStandardMaterial({
    color: 0xf4e4c1,
    emissive: 0xdca854,
    emissiveIntensity: 1.25,
    roughness: 0.3,
  });

  // ============================================================
  // 2. REUSABLE ARCHITECTURAL COMPONENT HELPERS
  // ============================================================
  const addBox = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    mat: THREE.Material,
    cast = true,
    solidRaycast = false
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    scene.add(m);
    if (solidRaycast) staticSolidMeshes.push(m);
    return m;
  };

  /**
   * Physically mounted exterior sign with steel backing plate, flanged frame,
   * structural wall standoffs/brackets, and optional hooded overhead sign-washer lamp.
   */
  const addMountedSign = (
    x: number,
    y: number,
    z: number,
    facing: number,
    title: string,
    sub: string,
    accentHex: string,
    width = 2.4,
    height = 0.72,
    withWasherLight = true
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = facing;

    // Heavy steel backing cabinet
    const back = new THREE.Mesh(new THREE.BoxGeometry(width + 0.16, height + 0.14, 0.12), steelBeamMat);
    back.position.set(0, 0, -0.06);
    back.castShadow = true;
    g.add(back);

    // Sign face
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: makeSignTexture(title, sub, accentHex) })
    );
    face.position.set(0, 0, 0.01);
    g.add(face);

    // 2 steel mounting standoffs bolting back into wall/structure
    for (const bx of [-width * 0.34, width * 0.34]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, height * 0.65, 0.24), steelBeamMat);
      bracket.position.set(bx, 0, -0.18);
      g.add(bracket);
    }

    // Hooded overhead architectural sign-washer lamp
    if (withWasherLight) {
      const lampCount = width > 2.8 ? 2 : 1;
      for (let i = 0; i < lampCount; i++) {
        const lx = lampCount === 1 ? 0 : (i === 0 ? -width * 0.26 : width * 0.26);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.42), steelBeamMat);
        arm.position.set(lx, height * 0.5 + 0.16, 0.14);
        g.add(arm);
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.22), steelBeamMat);
        hood.position.set(lx, height * 0.5 + 0.14, 0.34);
        hood.rotation.x = 0.22;
        g.add(hood);
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.14), signWasherLensMat);
        lens.position.set(lx, height * 0.5 + 0.09, 0.34);
        g.add(lens);
      }
    }

    scene.add(g);
  };

  /**
   * Architectural wall-mounted bulkhead light fixture (hooded metal cage + lens).
   * Optionally registers a managed PointLight in `lights` (power-responsive).
   */
  const addWallBulkheadLight = (
    x: number,
    y: number,
    z: number,
    facing: number,
    opts: {
      addPointLight?: boolean;
      preColor?: number;
      postColor?: number;
      preIntensity?: number;
      postIntensity?: number;
      distance?: number;
    } = {}
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = facing;

    // Backplate & protective hood
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.12), steelBeamMat);
    base.position.set(0, 0, 0.06);
    g.add(base);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.30), steelBeamMat);
    hood.position.set(0, 0.20, 0.16);
    hood.rotation.x = 0.25;
    g.add(hood);

    const preColor = opts.preColor ?? (opts.addPointLight ? 0xd64828 : 0xd89e48);
    const postColor = opts.postColor ?? 0xd8ecff;
    const lensMat = new THREE.MeshStandardMaterial({
      color: preColor,
      emissive: preColor,
      emissiveIntensity: opts.addPointLight ? 1.5 : 1.15,
      roughness: 0.25,
    });
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.10), lensMat);
    lens.position.set(0, -0.02, 0.14);
    g.add(lens);

    scene.add(g);

    if (opts.addPointLight) {
      const fwdX = Math.sin(facing);
      const fwdZ = Math.cos(facing);
      const pt = new THREE.PointLight(preColor, opts.preIntensity ?? 6.5, opts.distance ?? 15, 1.5);
      pt.position.set(x + fwdX * 0.75, y - 0.18, z + fwdZ * 0.75);
      scene.add(pt);
      lights.push({
        light: pt,
        fixtureMat: lensMat,
        baseIntensity: opts.postIntensity ?? 18,
        prePowerIntensity: opts.preIntensity ?? 6.5,
        prePowerColor: preColor,
        postPowerColor: postColor,
        flickerPhase: Math.random() * 100,
        flickerStrength: 0.14,
      });
    }
  };

  /**
   * Recessed architectural exterior window assembly with concrete sill, header lintel,
   * steel frame, vertical mullions, and tinted glass.
   */
  const addExteriorWindowBand = (
    x: number,
    y: number,
    z: number,
    facing: number,
    width: number,
    height: number,
    bays: number,
    glassMat: THREE.Material,
    sillMat: THREE.Material,
    withSecurityBars = false
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = facing;

    // Outer recessed steel frame
    const frameDepth = 0.26;
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.16, frameDepth), steelBeamMat);
    topBar.position.set(0, height * 0.5 + 0.06, 0.08);
    g.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.12, frameDepth), steelBeamMat);
    botBar.position.set(0, -height * 0.5 - 0.04, 0.08);
    g.add(botBar);
    for (const sx of [-width * 0.5 - 0.06, width * 0.5 + 0.06]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, height + 0.2, frameDepth), steelBeamMat);
      jamb.position.set(sx, 0, 0.08);
      g.add(jamb);
    }

    // Projecting concrete sill & lintel hood
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.44, 0.16, 0.42), sillMat);
    sill.position.set(0, -height * 0.5 - 0.15, 0.16);
    sill.castShadow = true;
    g.add(sill);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(width + 0.44, 0.22, 0.36), sillMat);
    lintel.position.set(0, height * 0.5 + 0.20, 0.13);
    lintel.castShadow = true;
    g.add(lintel);

    // Tinted / frosted reinforced glass pane
    const glass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, height - 0.04, 0.06), glassMat);
    glass.position.set(0, 0, 0.04);
    g.add(glass);

    // Structural mullions dividing window into bays
    for (let i = 1; i < bays; i++) {
      const mx = -width * 0.5 + (width * i) / bays;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, height, 0.22), steelBeamMat);
      mullion.position.set(mx, 0, 0.10);
      g.add(mullion);
    }

    // Horizontal institutional transom mullion on taller viewing windows
    if (height > 1.2 && !withSecurityBars) {
      const transom = new THREE.Mesh(new THREE.BoxGeometry(width, 0.09, 0.18), steelBeamMat);
      transom.position.set(0, height * 0.22, 0.10);
      g.add(transom);
    }

    // Optional horizontal security bars (for Security Annex armored windows)
    if (withSecurityBars) {
      for (const by of [-height * 0.22, height * 0.22]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.045, 0.045), steelBeamMat);
        bar.position.set(0, by, 0.16);
        g.add(bar);
      }
    }

    scene.add(g);
  };

  /**
   * Wall-mounted louvered ventilation grille + ductwork elbow (visual mechanical infrastructure).
   */
  const addWallVentLouver = (
    x: number,
    y: number,
    z: number,
    facing: number,
    width: number,
    height: number,
    depth = 0.28
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = facing;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, height + 0.14, depth), militaryMetalMat);
    frame.position.set(0, 0, depth * 0.5);
    frame.castShadow = true;
    g.add(frame);

    const backing = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, height - 0.04, 0.06), louverMat);
    backing.position.set(0, 0, depth - 0.04);
    g.add(backing);

    const slatCount = Math.max(3, Math.floor(height / 0.16));
    for (let i = 0; i < slatCount; i++) {
      const sy = -height * 0.42 + (height * 0.84 * i) / (slatCount - 1);
      const slat = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, 0.05, 0.10), galvSteelMat);
      slat.position.set(0, sy, depth + 0.02);
      slat.rotation.x = 0.45;
      g.add(slat);
    }

    scene.add(g);
  };

  /**
   * Wall-mounted industrial electrical service box with conduit pipe rising up the facade.
   */
  const addExteriorServiceBox = (
    x: number,
    y: number,
    z: number,
    facing: number,
    pipeTopY: number
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = facing;

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.30), militaryMetalMat);
    box.position.set(0, 0, 0.15);
    box.castShadow = true;
    g.add(box);

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.04), propSteelMat);
    doorPanel.position.set(0, 0, 0.31);
    g.add(doorPanel);

    const hazardStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.03), hazardNosingMat);
    hazardStripe.position.set(0, 0.24, 0.33);
    g.add(hazardStripe);

    // Dual galvanized conduit pipes offset cleanly clear of wall trim bands, rising to roof/parapet
    const pipeLen = Math.max(0.5, pipeTopY - (y + 0.46));
    const pipeGeo = new THREE.CylinderGeometry(0.045, 0.045, pipeLen, 8);
    for (const px of [-0.16, 0.16]) {
      const pipe = new THREE.Mesh(pipeGeo, galvSteelMat);
      pipe.position.set(px, 0.46 + pipeLen * 0.5, 0.19);
      g.add(pipe);
    }

    scene.add(g);
  };

  /**
   * Ground-level storm drain grate flush with the asphalt/apron.
   */
  const addDrainGrate = (x: number, z: number, sx = 1.1, sz = 0.55) => {
    addBox(x, 0.014, z, sx, 0.02, sz, steelBeamMat, false, false);
    addBox(x, 0.019, z, sx - 0.14, 0.015, sz - 0.14, louverMat, false, false);
  };

  /**
   * Reinforced entrance surround + proportional overhead cantilevered canopy
   * (sits at y = 4.16..4.22m so existing door purchase signs at y = 3.225..4.075m remain 100% visible and framed).
   */
  const addEntranceCanopyAndFrame = (
    x: number,
    z: number,
    facing: number,
    opts: {
      doorWidth?: number;
      canopyWidth?: number;
      canopyDepth?: number;
      canopyY?: number;
      pillarMat: THREE.Material;
      canopyMat: THREE.Material;
      addLight?: boolean;
      postLightColor?: number;
      withHoistBeam?: boolean;
    }
  ) => {
    const doorW = opts.doorWidth ?? 3.2;
    const canW = opts.canopyWidth ?? 4.6;
    const canD = opts.canopyDepth ?? 1.75;
    const canY = opts.canopyY ?? 4.18;

    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    // Reinforced flanking portal jamb piers (strictly outside ±doorW*0.5 = ±1.6m)
    const jambX = doorW * 0.5 + 0.28;
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.46, canY + 0.08, 0.58), opts.pillarMat);
      pier.position.set(side * jambX, (canY + 0.08) * 0.5, 0.29);
      pier.castShadow = true;
      pier.receiveShadow = true;
      g.add(pier);

      // Base steel kick-plate / bumper collar grounded to threshold
      const kick = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.64), steelBeamMat);
      kick.position.set(side * jambX, 0.24, 0.29);
      g.add(kick);

      // Underside cantilevered structural support beam tying pier cleanly into canopy slab
      const supportBeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, canD * 0.88), steelBeamMat);
      supportBeam.position.set(side * jambX, canY - 0.04, canD * 0.44);
      g.add(supportBeam);

      // Above-canopy diagonal steel tension tie-rod mathematically anchored from wall plate to roof clevis
      const rodX = side * jambX;
      const yWall = canY + 0.70;
      const zWall = 0.04;
      const yRoof = canY + 0.18;
      const zRoof = canD * 0.78;
      const dy = yWall - yRoof;
      const dz = zRoof - zWall;
      const rodLen = Math.hypot(dy, dz);

      const tieRod = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, rodLen), steelBeamMat);
      tieRod.position.set(rodX, (yWall + yRoof) * 0.5, (zWall + zRoof) * 0.5);
      tieRod.rotation.x = Math.atan2(dy, dz);
      g.add(tieRod);

      const wallAnchor = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.20, 0.08), steelBeamMat);
      wallAnchor.position.set(rodX, yWall, zWall);
      g.add(wallAnchor);

      const roofClevis = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.10, 0.16), steelBeamMat);
      roofClevis.position.set(rodX, yRoof, zRoof);
      g.add(roofClevis);
    }

    // Steel lintel beam cleanly capping the 3.15m doorway (just below doorway sign bottom at y = 3.225m)
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.84, 0.14, 0.56), steelBeamMat);
    lintel.position.set(0, 3.14, 0.24);
    g.add(lintel);

    // Proportional overhead cantilevered canopy roof slab + slim perimeter fascia trim
    const roof = new THREE.Mesh(new THREE.BoxGeometry(canW, 0.16, canD), opts.canopyMat);
    roof.position.set(0, canY + 0.08, canD * 0.5);
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(canW + 0.10, 0.20, 0.10), steelBeamMat);
    fascia.position.set(0, canY + 0.08, canD + 0.03);
    g.add(fascia);
    for (const side of [-1, 1]) {
      const sideFascia = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.20, canD + 0.06), steelBeamMat);
      sideFascia.position.set(side * (canW * 0.5 + 0.02), canY + 0.08, canD * 0.5 + 0.02);
      g.add(sideFascia);
    }

    // Flush concrete entrance threshold apron (walkable visual pad, y = 0.02)
    const apron = new THREE.Mesh(new THREE.BoxGeometry(canW + 0.36, 0.04, canD + 0.55), concreteApronMat);
    apron.position.set(0, 0.02, (canD + 0.55) * 0.5);
    apron.receiveShadow = true;
    g.add(apron);

    // Optional industrial overhead I-beam hoist rail (Warehouse loading dock)
    if (opts.withHoistBeam) {
      const hoistBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, canD + 0.75), hazardNosingMat);
      hoistBeam.position.set(0, canY - 0.11, (canD + 0.75) * 0.5);
      g.add(hoistBeam);
      const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.42), steelBeamMat);
      trolley.position.set(0, canY - 0.25, canD * 0.84);
      g.add(trolley);
    }

    // Under-canopy recessed industrial light fixture (flanks hoist beam when present so zero clipping)
    const preLampColor = 0xc85a32;
    const lampMat = new THREE.MeshStandardMaterial({
      color: preLampColor,
      emissive: preLampColor,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    });
    const lampXs = opts.withHoistBeam ? [-1.35, 1.35] : [0];
    const lampW = opts.withHoistBeam ? 0.72 : 1.05;
    for (const lx of lampXs) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(lampW, 0.08, 0.30), steelBeamMat);
      housing.position.set(lx, canY - 0.03, canD * 0.55);
      g.add(housing);
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(lampW - 0.14, 0.04, 0.18), lampMat);
      diffuser.position.set(lx, canY - 0.07, canD * 0.55);
      g.add(diffuser);
    }

    scene.add(g);

    if (opts.addLight) {
      const fwdX = Math.sin(facing);
      const fwdZ = Math.cos(facing);
      const pt = new THREE.PointLight(preLampColor, 6.8, 16, 1.45);
      pt.position.set(x + fwdX * (canD * 0.62), canY - 0.35, z + fwdZ * (canD * 0.62));
      scene.add(pt);
      lights.push({
        light: pt,
        fixtureMat: lampMat,
        baseIntensity: 20,
        prePowerIntensity: 6.8,
        prePowerColor: preLampColor,
        postPowerColor: opts.postLightColor ?? 0xdceeff,
        flickerPhase: Math.random() * 100,
        flickerStrength: 0.10,
      });
    }
  };

  // ============================================================
  // 3. NORTH BUNKER HEADWALL & LOADING BAY AIRLOCK (z = 7, x: -24..24)
  // ============================================================
  // Upper concrete bunker parapet with stepped cornice & steel coping
  addBox(0, 4.92, 7.02, 48.6, 1.44, 0.72, annexConcreteBase(12, 1), true, true);
  addBox(0, 5.72, 7.08, 48.9, 0.24, 0.96, rawConcretePilasterMat, true, false);
  addBox(0, 5.88, 7.08, 49.0, 0.10, 1.02, steelBeamMat, false, false);

  // Concrete structural buttress piers along the north bunker wall (clear of shafts & doors)
  for (const bx of [-22.4, -18.5, -13.1, -7.2, -3.5, 3.5, 7.2, 11.8, 19.2, 22.4]) {
    addBox(bx, 2.85, 7.36, 0.62, 5.7, 0.36, rawConcretePilasterMat, true, false);
    addBox(bx, 0.36, 7.42, 0.74, 0.72, 0.48, foundationConcreteMat, true, false);
  }
  // Continuous foundation plinth along non-door bunker wall segments
  addBox(-19.5, 0.30, 7.34, 6.2, 0.60, 0.28, foundationConcreteMat, false, false);
  addBox(-4.2, 0.30, 7.34, 5.4, 0.60, 0.28, foundationConcreteMat, false, false);
  addBox(8.2, 0.30, 7.34, 11.6, 0.60, 0.28, foundationConcreteMat, false, false);
  addBox(20.4, 0.30, 7.34, 6.4, 0.60, 0.28, foundationConcreteMat, false, false);

  // Loading Bay Airlock Entrance Transition (x = -10.2, z = 7.25)
  // Single clear exterior doorway sign ('LOADING BAY AIRLOCK / 1250 PTS') sits cleanly under the canopy
  addEntranceCanopyAndFrame(-10.2, 7.25, 0, {
    doorWidth: 3.2,
    canopyWidth: 4.8,
    canopyDepth: 1.80,
    canopyY: 4.18,
    pillarMat: rawConcretePilasterMat,
    canopyMat: canopyDeckMat,
    addLight: true,
    postLightColor: 0xbadcff,
  });

  // Main Bunker Monument Sign on welded steel parapet frame (x = 0, y = 5.46 — cleanly clears central shaft cap at y = 5.06)
  addMountedSign(0, 5.46, 7.52, 0, 'PROJECT AFTERMATH — BUNKER ENTRY', 'RESTRICTED RESEARCH COMPLEX', '#e6a832', 4.0, 0.78, true);

  // Architecturally integrate the 3 protruding bulkhead shafts (x = -15.5, 0.0, 15.5; z = 7.25..9.45)
  // as Cold War underground ventilation / blast-exhaust towers!
  for (const sx of [-15.5, 0.0, 15.5]) {
    // Concrete foundation collar around shaft base
    addBox(sx, 0.28, 8.35, 2.74, 0.56, 2.44, foundationConcreteMat, true, false);
    // Armored upper exhaust penthouse hood (y = 4.2..4.95)
    addBox(sx, 4.55, 8.35, 2.66, 0.72, 2.38, rawConcretePilasterMat, true, false);
    addBox(sx, 4.98, 8.35, 2.82, 0.16, 2.52, steelBeamMat, true, false);
    // Front louvered intake/exhaust grille
    addWallVentLouver(sx, 3.15, 9.46, 0, 1.85, 1.15, 0.22);
    // Heavy steel exhaust duct elbow tying shaft back into bunker parapet
    addBox(sx - 0.65, 4.65, 7.55, 0.42, 0.42, 0.95, galvSteelMat, false, false);
    addBox(sx + 0.65, 4.65, 7.55, 0.42, 0.42, 0.95, galvSteelMat, false, false);
  }
  // Electrical service box & exterior bulkhead lights (positioned cleanly in open bays / on buttress front faces)
  addExteriorServiceBox(9.4, 1.55, 7.28, 0, 5.5);
  addWallBulkheadLight(-5.4, 3.1, 7.28, 0, { addPointLight: false });
  addWallBulkheadLight(5.4, 3.1, 7.28, 0, { addPointLight: false });
  addWallBulkheadLight(11.8, 3.1, 7.54, 0, { addPointLight: false });
  addDrainGrate(-10.2, 9.6, 1.8, 0.45);

  // ============================================================
  // 4. SECURITY ANNEX EXTERIOR (x = -24, z = 7..31, roof y = 5.2)
  // ============================================================
  // Distinct cast-in-place weathered concrete facade cladding (facing +X at x = -23.72)
  // Segments leave a clean opening around door_exterior_annex (z = 16.35..19.65, y = 0..4.12)
  addBox(-23.72, 2.60, 11.68, 0.08, 5.20, 9.35, annexConcreteBase(3, 2), false, false);
  addBox(-23.72, 2.60, 25.32, 0.08, 5.20, 11.35, annexConcreteBase(4, 2), false, false);
  addBox(-23.72, 4.66, 18.00, 0.08, 1.08, 3.30, annexConcreteBase(1, 1), false, false);
  // Visible south-east corner return (z = 31.28)
  addBox(-26.8, 2.60, 31.28, 5.6, 5.20, 0.08, annexConcreteBase(2, 2), false, false);

  // Heavy concrete foundation plinth & sidewalk apron
  addBox(-23.58, 0.32, 11.65, 0.30, 0.64, 9.1, foundationConcreteMat, true, false);
  addBox(-23.58, 0.32, 25.35, 0.30, 0.64, 11.1, foundationConcreteMat, true, false);
  addBox(-22.95, 0.025, 19.0, 1.3, 0.05, 23.6, concreteApronMat, false, false);
  addDrainGrate(-22.55, 22.8, 0.50, 1.15);

  // 5 Structural concrete buttresses dividing the 24m facade into security bays
  for (const pz of [8.0, 14.8, 21.2, 26.2, 30.6]) {
    addBox(-23.48, 2.75, pz, 0.50, 5.50, 0.64, rawConcretePilasterMat, true, false);
    addBox(-23.42, 0.35, pz, 0.62, 0.70, 0.76, foundationConcreteMat, true, false);
  }

  // Stepped bunker parapet & roof overhang (y = 5.2..5.72)
  addBox(-23.55, 5.42, 19.0, 0.62, 0.44, 24.4, rawConcretePilasterMat, true, false);
  addBox(-23.52, 5.68, 19.0, 0.70, 0.12, 24.5, steelBeamMat, false, false);
  // Rooftop armored ventilation housing & security comms mast (silhouette detail)
  addBox(-27.2, 5.85, 13.5, 3.2, 1.15, 4.2, militaryMetalMat, true, false);
  addWallVentLouver(-25.58, 5.85, 13.5, Math.PI / 2, 2.8, 0.75, 0.16);
  const annexMast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.10, 3.4, 8), galvSteelMat);
  annexMast.position.set(-25.4, 7.1, 24.5);
  scene.add(annexMast);

  // Controlled Security Entrance Vestibule (z = 18.0)
  // Single clear doorway sign ('SECURITY ANNEX / 1250 PTS') sits cleanly under the canopy
  addEntranceCanopyAndFrame(-23.72, 18.0, Math.PI / 2, {
    doorWidth: 3.2,
    canopyWidth: 4.5,
    canopyDepth: 1.75,
    canopyY: 4.18,
    pillarMat: rawConcretePilasterMat,
    canopyMat: canopyDeckMat,
    addLight: true,
    postLightColor: 0xaad4ff,
  });
  // Security card-reader / intercom box mounted flush on front face of north entrance pier
  addBox(-23.06, 1.38, 16.12, 0.16, 0.34, 0.18, militaryMetalMat, false, false);
  addBox(-22.97, 1.44, 16.12, 0.03, 0.08, 0.08, hazardNosingMat, false, false);

  // Armored slit security windows (North & South bays)
  addExteriorWindowBand(-23.70, 2.55, 11.4, Math.PI / 2, 3.4, 1.05, 3, securityGlassMat, rawConcretePilasterMat, true);
  addExteriorWindowBand(-23.70, 2.55, 23.7, Math.PI / 2, 3.0, 1.05, 2, securityGlassMat, rawConcretePilasterMat, true);

  // Security Annex Mechanical Infrastructure & Bulkhead Sconces (separated in bay & mounted on buttress front faces)
  addExteriorServiceBox(-23.68, 1.55, 29.2, Math.PI / 2, 5.2);
  addWallVentLouver(-23.68, 3.75, 27.6, Math.PI / 2, 1.25, 0.75, 0.24);
  addWallBulkheadLight(-23.23, 3.45, 14.8, Math.PI / 2, { addPointLight: false });
  addWallBulkheadLight(-23.23, 3.45, 21.2, Math.PI / 2, { addPointLight: false });
  addWallBulkheadLight(-23.23, 3.45, 30.6, Math.PI / 2, { addPointLight: false });
  // Vertical drainage downspout at south corner tied cleanly to parapet underside
  const annexDownspout = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 5.2, 8), galvSteelMat);
  annexDownspout.position.set(-23.58, 2.6, 30.1);
  scene.add(annexDownspout);

  // ============================================================
  // 5. INDUSTRIAL WAREHOUSE EXTERIOR (x = 24, z = 7..35, roof y = 6.2)
  // ============================================================
  // Two-tone industrial facade: poured concrete lower dado (y = 0..2.15) + corrugated steel upper siding (y = 2.15..6.2)
  // Segments leave a clean opening around door_exterior_warehouse (z = 17.85..21.15, y = 0..4.12)
  addBox(23.72, 1.08, 12.42, 0.08, 2.15, 10.85, foundationConcreteMat, false, false);
  addBox(23.72, 1.08, 28.08, 0.08, 2.15, 13.85, foundationConcreteMat, false, false);
  addBox(23.72, 4.18, 12.42, 0.08, 4.05, 10.85, warehouseSidingBase(4, 2), false, false);
  addBox(23.72, 4.18, 28.08, 0.08, 4.05, 13.85, warehouseSidingBase(5, 2), false, false);
  addBox(23.72, 5.16, 19.50, 0.08, 2.08, 3.30, warehouseSidingBase(2, 1), false, false);

  // Horizontal structural steel girt bands across facade (split around Bay 01 canopy to avoid Z-fighting)
  addBox(23.60, 2.16, 12.42, 0.22, 0.16, 10.85, steelBeamMat, false, false);
  addBox(23.60, 2.16, 28.08, 0.22, 0.16, 13.85, steelBeamMat, false, false);
  addBox(23.60, 4.35, 11.95, 0.20, 0.14, 9.9, steelBeamMat, false, false);
  addBox(23.60, 4.35, 28.55, 0.20, 0.14, 12.9, steelBeamMat, false, false);

  // Concrete foundation curb & loading dock apron slab
  addBox(23.56, 0.28, 12.42, 0.30, 0.56, 10.6, foundationConcreteMat, true, false);
  addBox(23.56, 0.28, 28.08, 0.30, 0.56, 13.6, foundationConcreteMat, true, false);
  addBox(22.55, 0.025, 22.0, 2.3, 0.05, 16.5, concreteApronMat, false, false);
  addDrainGrate(21.75, 22.2, 0.50, 1.4);

  // 6 Massive exposed structural steel H-columns on concrete pier footings (cleanly flanking Bay 01 canopy)
  for (const cz of [7.6, 12.8, 16.4, 22.6, 28.2, 34.4]) {
    addBox(23.48, 3.22, cz, 0.44, 6.44, 0.44, steelBeamMat, true, false);
    addBox(23.44, 0.42, cz, 0.58, 0.84, 0.58, foundationConcreteMat, true, false);
  }

  // Deep overhanging industrial roof eaves + rainwater gutter + 3 galvanized downspouts (clear of Bay 01 canopy)
  addBox(23.38, 6.26, 21.0, 0.88, 0.36, 28.6, steelBeamMat, true, false);
  addBox(22.92, 6.18, 21.0, 0.14, 0.18, 28.6, galvSteelMat, false, false);
  for (const dz of [8.2, 23.0, 33.8]) {
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 6.1, 8), galvSteelMat);
    spout.position.set(23.35, 3.05, dz);
    scene.add(spout);
  }

  // Clerestory industrial roof monitor & rooftop exhaust vents (distinct factory silhouette y = 6.2..7.55)
  addBox(30.5, 6.82, 21.0, 9.6, 1.18, 22.0, warehouseSidingBase(6, 1), true, false);
  addBox(30.5, 7.46, 21.0, 10.2, 0.18, 22.6, steelBeamMat, true, false);
  addBox(25.66, 6.82, 21.0, 0.08, 0.62, 20.5, louverMat, false, false);
  for (const vz of [13.0, 21.0, 29.0]) {
    addBox(27.2, 7.82, vz, 1.1, 0.62, 1.1, galvSteelMat, true, false);
    addBox(27.2, 8.18, vz, 1.35, 0.12, 1.35, steelBeamMat, false, false);
  }

  // Loading Dock Bay 01 — Active Freight Entrance (z = 19.5) with deep canopy & overhead hoist I-beam
  // Single clear doorway sign ('INDUSTRIAL WAREHOUSE / 1500 PTS') sits cleanly under the canopy
  addEntranceCanopyAndFrame(23.72, 19.5, -Math.PI / 2, {
    doorWidth: 3.2,
    canopyWidth: 5.2,
    canopyDepth: 2.25,
    canopyY: 4.22,
    pillarMat: steelBeamMat,
    canopyMat: militaryMetalMat,
    addLight: true,
    postLightColor: 0xffd28a,
    withHoistBeam: true,
  });
  // Yellow/black hazard bumper guards mounted flush on front of Bay 01 jamb piers + rubber dock bumpers outside piers
  for (const side of [-1, 1]) {
    addBox(23.04, 1.05, 19.5 + side * 1.88, 0.16, 1.45, 0.24, hazardNosingMat, false, false);
    addBox(23.56, 0.95, 19.5 + side * 2.24, 0.24, 0.65, 0.28, rubberBumperMat, false, false);
  }

  // Loading Dock Bay 02 — Secondary Sealed Roll-Up Freight Door (z = 24.8, visual architectural relief)
  addBox(23.56, 1.85, 24.8, 0.16, 3.50, 3.40, rollupDoorMat, true, false);
  addBox(23.46, 3.68, 24.8, 0.38, 0.22, 3.85, steelBeamMat, true, false);
  for (const side of [-1, 1]) {
    addBox(23.46, 1.85, 24.8 + side * 1.80, 0.34, 3.65, 0.24, steelBeamMat, true, false);
    addBox(23.34, 0.92, 24.8 + side * 2.04, 0.24, 0.68, 0.28, rubberBumperMat, false, false);
  }
  // Horizontal slat ribs on Bay 02 roll-up door + mounted bay number plaque
  for (let ry = 0.55; ry <= 3.35; ry += 0.45) {
    addBox(23.47, ry, 24.8, 0.04, 0.05, 3.32, steelBeamMat, false, false);
  }
  addMountedSign(23.56, 4.02, 24.8, -Math.PI / 2, 'LOADING BAY 02', 'SHUTTERED — NO ACCESS', '#c85a3a', 1.85, 0.48, false);

  // High industrial clerestory ribbon windows (North & South warehouse bays)
  addExteriorWindowBand(23.68, 5.05, 10.2, -Math.PI / 2, 3.8, 0.88, 4, warehouseGlassMat, steelBeamMat, false);
  addExteriorWindowBand(23.68, 5.05, 31.3, -Math.PI / 2, 4.4, 0.88, 4, warehouseGlassMat, steelBeamMat, false);

  // Warehouse Mechanical Infrastructure & Bulkhead Sconces (mounted cleanly on H-column front faces)
  addExteriorServiceBox(23.68, 1.50, 15.1, -Math.PI / 2, 6.0);
  addWallVentLouver(23.68, 3.15, 10.2, -Math.PI / 2, 1.45, 1.05, 0.26);
  addWallBulkheadLight(23.26, 3.75, 12.8, -Math.PI / 2, { addPointLight: false });
  addWallBulkheadLight(23.26, 3.75, 28.2, -Math.PI / 2, { addPointLight: false });

  // ============================================================
  // 6. AUXILIARY RESEARCH BUILDING EXTERIOR (z = 45, x = -18..18, roof y = 5.2)
  // ============================================================
  // Flat, matte Cold War institutional precast concrete wall sections (facing -Z at z = 44.72)
  // Proportional world-space UV repeats (~1 tile per 6.5m x 5.2m) keep panel joints uniform across every bay
  addBox(-14.32, 2.60, 44.72, 7.35, 5.20, 0.08, researchPanelsBase(1.13, 1.0), false, false);
  addBox(0.00, 2.60, 44.72, 14.70, 5.20, 0.08, researchPanelsBase(2.26, 1.0), false, false);
  addBox(14.32, 2.60, 44.72, 7.35, 5.20, 0.08, researchPanelsBase(1.13, 1.0), false, false);
  addBox(-9.00, 4.66, 44.72, 3.30, 1.08, 0.08, researchPanelsBase(0.51, 0.21), false, false);
  addBox(9.00, 4.66, 44.72, 3.30, 1.08, 0.08, researchPanelsBase(0.51, 0.21), false, false);

  // Projecting Central Laboratory Wing / Containment Observation Bay (x: -5.2..5.2, projects 0.58m forward, parapet y = 5.95)
  addBox(0, 2.98, 44.44, 10.4, 5.96, 0.58, researchPanelsBase(1.60, 1.15), true, true);
  addBox(0, 6.02, 44.38, 10.85, 0.22, 0.80, researchPilasterMat, true, false);
  addBox(0, 6.18, 44.38, 10.95, 0.08, 0.86, steelBeamMat, false, false);
  addBox(0, 0.34, 44.36, 10.7, 0.68, 0.74, foundationConcreteMat, true, false);
  // Subtle recessed dark interior shadow box behind observation glass for realistic depth
  addBox(0, 2.62, 44.16, 8.2, 1.48, 0.08, louverMat, false, false);

  // Recessed 4-Bay Reinforced Containment Observation Window Band on central projecting wing
  addExteriorWindowBand(0, 2.62, 44.14, Math.PI, 8.2, 1.48, 4, labWindowGlassMat, researchPilasterMat, false);

  // Continuous grounded foundation plinths & sidewalk apron tying base cleanly to pavement
  addBox(-14.35, 0.32, 44.56, 7.3, 0.64, 0.32, foundationConcreteMat, true, false);
  addBox(14.35, 0.32, 44.56, 7.3, 0.64, 0.32, foundationConcreteMat, true, false);
  addBox(-5.95, 0.32, 44.56, 1.5, 0.64, 0.32, foundationConcreteMat, true, false);
  addBox(5.95, 0.32, 44.56, 1.5, 0.64, 0.32, foundationConcreteMat, true, false);
  // Subtle precast architectural reveal band above wing louvers (cleanly clears vents & pipes)
  addBox(-15.1, 3.82, 44.64, 4.9, 0.14, 0.14, researchPilasterMat, false, false);
  addBox(15.1, 3.82, 44.64, 4.9, 0.14, 0.14, researchPilasterMat, false, false);

  // Integrated Wing Parapet Cornice & Metal Flashing Coping (y = 5.2..5.60)
  addBox(-11.6, 5.36, 44.58, 12.8, 0.32, 0.56, researchPilasterMat, true, false);
  addBox(11.6, 5.36, 44.58, 12.8, 0.32, 0.56, researchPilasterMat, true, false);
  addBox(-11.6, 5.56, 44.58, 12.9, 0.08, 0.62, steelBeamMat, false, false);
  addBox(11.6, 5.56, 44.58, 12.9, 0.08, 0.62, steelBeamMat, false, false);

  // Vertical precast architectural concrete structural pilasters (center pair aligned cleanly to projecting bay corners)
  for (const fx of [-17.6, -12.6, -5.2, 5.2, 12.6, 17.6]) {
    const isCenterBay = Math.abs(fx) < 6;
    const h = isCenterBay ? 6.02 : 5.52;
    const pz = isCenterBay ? 44.36 : 44.50;
    const pd = isCenterBay ? 0.56 : 0.44;
    addBox(fx, h * 0.5, pz, 0.52, h, pd, researchPilasterMat, true, false);
    addBox(fx, 0.36, pz - 0.04, 0.64, 0.72, pd + 0.12, foundationConcreteMat, true, false);
  }

  // Twin Controlled Laboratory Entrance Vestibules (West x = -9.0 & East x = +9.0)
  // Proportional architectural concrete/slate-steel canopies integrated cleanly with roofline & piers
  for (const ex of [-9.0, 9.0]) {
    addEntranceCanopyAndFrame(ex, 44.72, Math.PI, {
      doorWidth: 3.2,
      canopyWidth: 4.4,
      canopyDepth: 1.65,
      canopyY: 4.18,
      pillarMat: researchPilasterMat,
      canopyMat: canopyDeckMat,
      addLight: true,
      postLightColor: 0xc2e6f5,
    });
    // Lab clearance keycard reader panel mounted flush on front face of inner entrance pier
    const readerX = ex + (ex < 0 ? 1.88 : -1.88);
    addBox(readerX, 1.38, 44.06, 0.18, 0.34, 0.16, militaryMetalMat, false, false);
    addBox(readerX, 1.44, 43.97, 0.08, 0.08, 0.03, labWindowGlassMat, false, false);
    addDrainGrate(ex, 42.25, 1.6, 0.45);
  }

  // Physically mounted main facility plaque on central projecting parapet (standardized Cold War styling)
  addMountedSign(0, 4.96, 44.02, Math.PI, 'AUXILIARY RESEARCH BUILDING', 'BIO-CONTAINMENT ANNEX', '#88c8d8', 3.6, 0.80, true);

  // Rooftop Bio-Containment HEPA Air-Handling Penthouse & Exhaust Stacks (prominent silhouette y = 5.2..7.8)
  addBox(0, 6.05, 48.2, 10.6, 1.65, 4.2, militaryMetalMat, true, false);
  addBox(0, 6.92, 48.2, 10.9, 0.14, 4.5, steelBeamMat, true, false);
  addWallVentLouver(-2.6, 6.05, 46.08, Math.PI, 3.6, 1.05, 0.18);
  addWallVentLouver(2.6, 6.05, 46.08, Math.PI, 3.6, 1.05, 0.18);
  for (const stX of [-3.8, 0, 3.8]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.85, 10), galvSteelMat);
    stack.position.set(stX, 7.65, 48.2);
    stack.castShadow = true;
    scene.add(stack);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 10), steelBeamMat);
    cap.position.set(stX, 8.65, 48.2);
    scene.add(cap);
  }

  // Wing-mounted HVAC louvers & electrical service boxes (cleanly separated below reveal band, zero floating ducts)
  for (const side of [-1, 1]) {
    addWallVentLouver(side * 15.65, 2.55, 44.68, Math.PI, 1.75, 1.05, 0.24);
    addExteriorServiceBox(side * 13.75, 1.45, 44.68, Math.PI, 5.2);
    addWallBulkheadLight(side * 5.2, 3.65, 44.08, Math.PI, { addPointLight: false });
  }

  // ============================================================
  // 7. MILITARY CHECKPOINT 04 CANOPY, SIGN GANTRIES & BOOM GATES
  // (x: -6.5..6.5, z: 27.0..30.5, deck y = 1.75m)
  // ============================================================
  // Heavy steel roof girders & ribbed overhanging canopy deck (y = 4.65..4.98)
  addBox(0, 4.78, 28.75, 14.8, 0.24, 4.65, militaryMetalMat, true, false);
  // Perimeter structural fascia rim
  addBox(0, 4.82, 26.42, 15.0, 0.34, 0.14, steelBeamMat, true, false);
  addBox(0, 4.82, 31.08, 15.0, 0.34, 0.14, steelBeamMat, true, false);
  addBox(-7.44, 4.82, 28.75, 0.14, 0.34, 4.80, steelBeamMat, true, false);
  addBox(7.44, 4.82, 28.75, 0.14, 0.34, 4.80, steelBeamMat, true, false);
  // Roof ribs on top of canopy
  for (let rx = -6.4; rx <= 6.4; rx += 1.6) {
    addBox(rx, 4.94, 28.75, 0.12, 0.08, 4.5, steelBeamMat, false, false);
  }

  // 4 Heavy H-beam canopy columns on bolted baseplates + angled knee braces
  for (const px of [-6.2, 6.2]) {
    for (const pz of [27.2, 30.3]) {
      addBox(px, 3.22, pz, 0.28, 2.95, 0.28, steelBeamMat, true, false);
      addBox(px, 1.82, pz, 0.42, 0.14, 0.42, propSteelMat, false, false);
      // Angled knee-brace toward center
      const dirX = px < 0 ? 1 : -1;
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.12), steelBeamMat);
      brace.position.set(px + dirX * 0.42, 4.35, pz);
      brace.rotation.z = dirX * 0.65;
      scene.add(brace);
    }
  }

  // Under-canopy recessed industrial light fixture (power-responsive)
  const cpLampMat = new THREE.MeshStandardMaterial({
    color: 0xd94828,
    emissive: 0xd94828,
    emissiveIntensity: 1.5,
  });
  addBox(0, 4.62, 28.75, 2.2, 0.10, 0.44, steelBeamMat, false, false);
  addBox(0, 4.56, 28.75, 1.9, 0.04, 0.28, cpLampMat, false, false);
  const cpLight = new THREE.PointLight(0xd94828, 8.0, 18, 1.4);
  cpLight.position.set(0, 4.35, 28.75);
  scene.add(cpLight);
  lights.push({
    light: cpLight,
    fixtureMat: cpLampMat,
    baseIntensity: 24,
    prePowerIntensity: 8.0,
    prePowerColor: 0xd94828,
    postPowerColor: 0xd8ecff,
    flickerPhase: Math.random() * 100,
    flickerStrength: 0.15,
  });

  // Physically mounted Checkpoint 04 signs bolted to the North & South canopy fascia
  addMountedSign(0, 4.86, 26.28, Math.PI, 'MILITARY CHECKPOINT 04', 'CLEARANCE REQUIRED', '#e6a832', 2.8, 0.72, true);
  addMountedSign(0, 4.86, 31.22, 0, 'MILITARY CHECKPOINT 04', 'EVACUATION ZONE', '#ff5244', 2.8, 0.72, true);

  // Upgraded Overhead Security Boom Arms (y = 2.75m -> unobstructed vehicle/player/zombie passage)
  for (const side of [-1, 1]) {
    // Motor gearbox & counterweight housing mounted to checkpoint frame
    addBox(side * 6.48, 2.75, 28.75, 0.54, 0.62, 0.54, hazardNosingMat, true, false);
    addBox(side * 6.48, 3.12, 28.75, 0.22, 0.16, 0.22, redAccentMat, false, false);
    // Alternating red/yellow striped boom arm
    const segCount = 6;
    const totalLen = 7.2;
    const segLen = totalLen / segCount;
    for (let i = 0; i < segCount; i++) {
      const bx = side * (6.75 + (i + 0.5) * segLen);
      addBox(bx, 2.75, 28.75, segLen - 0.02, 0.14, 0.14, i % 2 === 0 ? redAccentMat : hazardNosingMat, true, false);
    }
    // Overhead steel stop-arm support bracket extending from canopy
    addBox(side * 6.48, 3.85, 28.75, 0.16, 1.65, 0.16, steelBeamMat, false, false);
  }
}
