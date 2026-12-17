import * as THREE from 'three';
import { ZoneId } from './types';
import { Xr9UpgradeInfraSummary, Xr9UpgradeVariant } from './xr9Resonance';
import { SUBLEVEL_ZERO_FLOOR_Y } from './subLevelZero';

/**
 * PROJECT AFTERMATH — PHASE 6.7.3
 * XR-9 FOUR-PATH UPGRADE QUEST INFRASTRUCTURE (DORMANT / NON-ACTIVE ONLY)
 *
 * Places the approved environmental infrastructure props for all four future XR-9 upgrade quests
 * across the facility without activating quest progression or Julian's dialogue:
 * - Borealis: Maintenance Tunnels coolant-pipe objectives, Auxiliary Research Cryo Core, Containment Wing charging location
 * - Voltaic: Power Station junction boxes, Reactor Complex lightning rods, Industrial Warehouse Arc Coil
 * - Helios: Loading Bay / Exterior Grounds canister objectives, Military Ops surge infrastructure, Reactor Complex Thermal Matrix
 * - Singularity: Research Archives gravity sensors, Central Testing Chamber Armored enemy objective infrastructure, Overclock Station Shear Core
 *
 * Performance: Zero extra dynamic PointLights, shared materials/geometries, non-blocking placement.
 */

export interface Xr9UpgradeInfraNode {
  id: string;
  variant: Xr9UpgradeVariant;
  role: string;
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  active: boolean; // Strictly false in Phase 6.7.3 (infrastructure only)
  root: THREE.Group;
  indicatorMat: THREE.MeshStandardMaterial;
}

export function buildXr9UpgradeInfrastructure(
  scene: THREE.Scene,
  overclockPos: { x: number; z: number }
): Xr9UpgradeInfraNode[] {
  const nodes: Xr9UpgradeInfraNode[] = [];

  // Shared industrial Cold-War materials (zero dynamic lights, low draw overhead)
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x2c333b,
    roughness: 0.58,
    metalness: 0.72,
  });
  const wornSteelMat = new THREE.MeshStandardMaterial({
    color: 0x4b5560,
    roughness: 0.52,
    metalness: 0.68,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xa6633c,
    roughness: 0.42,
    metalness: 0.80,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xc2b9a5,
    roughness: 0.38,
    metalness: 0.12,
  });

  // Dormant variant indicator materials (low emissive standby glow; ready for Phase 6.7.4 activation)
  const makeStandbyIndicator = (colorHex: number): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.2,
    });

  const registerNode = (
    id: string,
    variant: Xr9UpgradeVariant,
    role: string,
    label: string,
    zone: ZoneId,
    x: number,
    y: number,
    z: number,
    root: THREE.Group,
    indicatorMat: THREE.MeshStandardMaterial
  ): void => {
    root.name = `Xr9Infra_${id}`;
    root.position.set(x, y, z);
    scene.add(root);
    nodes.push({ id, variant, role, label, zone, x, y, z, active: false, root, indicatorMat });
  };

  // =========================================================================
  // 1. BOREALIS (Cryo-Static) INFRASTRUCTURE
  //    - Maintenance Tunnels coolant-pipe objectives (x3)
  //    - Auxiliary Research Cryo Core (x1)
  //    - Containment Wing charging location (x1)
  // =========================================================================
  const cryoValveSpecs: Array<{ id: string; x: number; z: number; rotY: number }> = [
    { id: 'borealis_pipe_1', x: -28.5, z: -31.45, rotY: 0 },
    // Phase 6.7.18 Addendum: Relocated off win_tunnels_west (-36, -39.0) landing to solid west wall at z=-36.0
    { id: 'borealis_pipe_2', x: -35.45, z: -36.0, rotY: Math.PI / 2 },
    { id: 'borealis_pipe_3', x: -21.0, z: -46.45, rotY: Math.PI },
  ];
  for (let i = 0; i < cryoValveSpecs.length; i++) {
    const spec = cryoValveSpecs[i];
    const g = new THREE.Group();
    g.rotation.y = spec.rotY;
    const indMat = makeStandbyIndicator(0x52c4e0);
    // Vertical frost-insulated coolant pipe + pressure valve manifold
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.4, 8), wornSteelMat);
    pipe.position.set(0, 1.2, 0);
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 8), darkSteelMat);
    flange.position.set(0, 1.35, 0);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 12), indMat);
    wheel.position.set(0, 1.35, 0.19);
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8), indMat);
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(0.16, 1.56, 0.08);
    g.add(pipe, flange, wheel, gauge);
    registerNode(
      spec.id,
      'borealis',
      'coolant_pipe',
      `Maintenance Tunnels Coolant Pipe #${i + 1}`,
      'tunnels',
      spec.x,
      0,
      spec.z,
      g,
      indMat
    );
  }

  // Auxiliary Research Cryo Core
  {
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(0x6ce8ff);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.24, 10), darkSteelMat);
    base.position.y = 0.12;
    const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.25, 10), wornSteelMat);
    jacket.position.y = 0.86;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.88, 10), indMat);
    core.position.y = 0.90;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.18, 10), darkSteelMat);
    cap.position.y = 1.56;
    g.add(base, jacket, core, cap);
    registerNode(
      'borealis_cryo_core',
      'borealis',
      'cryo_core',
      'Auxiliary Research Cryo Core',
      'aux_research',
      13.2,
      0,
      58.8,
      g,
      indMat
    );
  }

  // Containment Wing charging location
  {
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(0x6ce8ff);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.62), darkSteelMat);
    plinth.position.y = 0.46;
    const cradleL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, 0.44), wornSteelMat);
    cradleL.position.set(-0.34, 1.05, 0);
    const cradleR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, 0.44), wornSteelMat);
    cradleR.position.set(0.34, 1.05, 0);
    const emitterBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.16), indMat);
    emitterBar.position.set(0, 0.98, 0);
    g.add(plinth, cradleL, cradleR, emitterBar);
    registerNode(
      'borealis_charging_cradle',
      'borealis',
      'charging_location',
      'Containment Wing Cryo Charging Cradle',
      'containment',
      31.5,
      0,
      -42.0,
      g,
      indMat
    );
  }

  // =========================================================================
  // 2. VOLTAIC (Arc-Tesla) INFRASTRUCTURE
  //    - Power Station junction boxes (x3)
  //    - Reactor Complex lightning rods (x2)
  //    - Industrial Warehouse Arc Coil (x1)
  // =========================================================================
  const junctionSpecs: Array<{ id: string; x: number; z: number; rotY: number }> = [
    { id: 'voltaic_junction_1', x: -23.45, z: -15.8, rotY: Math.PI / 2 },
    { id: 'voltaic_junction_2', x: -23.45, z: -26.8, rotY: Math.PI / 2 },
    { id: 'voltaic_junction_3', x: -10.55, z: -29.6, rotY: -Math.PI / 2 },
  ];
  for (let i = 0; i < junctionSpecs.length; i++) {
    const spec = junctionSpecs[i];
    const g = new THREE.Group();
    g.rotation.y = spec.rotY;
    const indMat = makeStandbyIndicator(0x4ca8ff);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.20), darkSteelMat);
    box.position.y = 1.48;
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 8), copperMat);
    coil.position.set(0, 1.92, 0.02);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.04), indMat);
    led.position.set(0, 1.66, 0.11);
    g.add(box, coil, led);
    registerNode(
      spec.id,
      'voltaic',
      'junction_box',
      `Power Station Arc Junction Box #${i + 1}`,
      'power',
      spec.x,
      0,
      spec.z,
      g,
      indMat
    );
  }

  // Reactor Complex lightning rods (x2) — Phase 6.7.18 Addendum: clear open floor north of Reactor Core, away from elevated decks & stairs
  const rodSpecs: Array<{ id: string; x: number; z: number }> = [
    { id: 'voltaic_lightning_rod_1', x: -3.8, z: -47.2 },
    { id: 'voltaic_lightning_rod_2', x: 3.8, z: -47.2 },
  ];
  for (let i = 0; i < rodSpecs.length; i++) {
    const spec = rodSpecs[i];
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(0x4ca8ff);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.26, 8), darkSteelMat);
    base.position.y = 0.13;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 2.35, 8), copperMat);
    mast.position.y = 1.42;
    const ins1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.10, 8), ceramicMat);
    ins1.position.y = 1.65;
    const ins2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.10, 8), ceramicMat);
    ins2.position.y = 2.05;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), indMat);
    finial.position.y = 2.62;
    g.add(base, mast, ins1, ins2, finial);
    registerNode(
      spec.id,
      'voltaic',
      'lightning_rod',
      `Reactor Complex Lightning Rod #${i + 1}`,
      'reactor',
      spec.x,
      0,
      spec.z,
      g,
      indMat
    );
  }

  // Industrial Warehouse Arc Coil
  {
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(0x4ca8ff);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.92), darkSteelMat);
    plinth.position.y = 0.21;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 1.35, 10), copperMat);
    core.position.y = 1.08;
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 14), wornSteelMat);
    ring1.rotation.x = Math.PI / 2;
    ring1.position.y = 1.45;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 6, 14), indMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 1.82;
    g.add(plinth, core, ring1, crown);
    registerNode(
      'voltaic_arc_coil',
      'voltaic',
      'arc_coil',
      'Industrial Warehouse Arc Coil',
      'warehouse',
      41.2,
      0,
      14.0,
      g,
      indMat
    );
  }

  // =========================================================================
  // 3. HELIOS (Thermal-Plasma) INFRASTRUCTURE
  //    - Loading Bay / Exterior Grounds canister objectives (x3)
  //    - Military Ops surge objective infrastructure (x1)
  //    - Reactor Complex Thermal Matrix (x1)
  // =========================================================================
  const canisterSpecs: Array<{ id: string; zone: ZoneId; x: number; z: number; label: string }> = [
    { id: 'helios_canister_1', zone: 'loading', x: -21.8, z: -4.8, label: 'Loading Bay Thermal Canister' },
    { id: 'helios_canister_2', zone: 'exterior', x: -12.2, z: 22.0, label: 'Exterior Grounds West Thermal Canister' },
    // Phase 6.7.18 Addendum: Relocated clear of Exterior Grounds East Perimeter Lane (x=16, z=28.5)
    { id: 'helios_canister_3', zone: 'exterior', x: 21.2, z: 28.0, label: 'Exterior Grounds East Thermal Canister' },
  ];
  for (const spec of canisterSpecs) {
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(0xff7b29);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), darkSteelMat);
    frame.position.y = 0.08;
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 10), wornSteelMat);
    tank.position.y = 0.52;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.16, 10), indMat);
    band.position.y = 0.60;
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.14, 8), copperMat);
    valve.position.y = 0.94;
    g.add(frame, tank, band, valve);
    registerNode(spec.id, 'helios', 'thermal_canister', spec.label, spec.zone, spec.x, 0, spec.z, g, indMat);
  }

  // Military Ops surge objective infrastructure — Phase 6.7.18 Addendum: relocated clear of win_ops_east (24, -1.5)
  {
    const g = new THREE.Group();
    g.rotation.y = -Math.PI / 2;
    const indMat = makeStandbyIndicator(0xff7b29);
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.52, 0.36), darkSteelMat);
    cabinet.position.y = 0.76;
    const fin1 = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.10, 0.08), copperMat);
    fin1.position.set(0, 1.18, 0.20);
    const fin2 = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.10, 0.08), copperMat);
    fin2.position.set(0, 0.96, 0.20);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.05), indMat);
    bar.position.set(0, 1.38, 0.19);
    g.add(cabinet, fin1, fin2, bar);
    registerNode(
      'helios_ops_surge',
      'helios',
      'surge_relay',
      'Military Ops Thermal Surge Relay',
      'ops',
      23.4,
      0,
      -4.2,
      g,
      indMat
    );
  }

  // Reactor Complex Thermal Matrix — Phase 6.7.18 Addendum: relocated clear of win_reactor_north (0, -53)
  {
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(0xff7b29);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.96, 0.56), darkSteelMat);
    base.position.y = 0.48;
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 0.36), indMat);
    core.position.y = 1.18;
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.48), copperMat);
    shroud.position.y = 1.46;
    g.add(base, core, shroud);
    registerNode(
      'helios_thermal_matrix',
      'helios',
      'thermal_matrix',
      'Reactor Complex Thermal Matrix',
      'reactor',
      2.35,
      0,
      -52.35,
      g,
      indMat
    );
  }

  // =========================================================================
  // 4. SINGULARITY (Gravity-Shear) INFRASTRUCTURE
  //    - Research Archives gravity sensors (x3)
  //    - Central Testing Chamber Armored enemy objective infrastructure (x2)
  //    - Overclock Station Shear Core (x1)
  // =========================================================================
  const sensorSpecs: Array<{ id: string; x: number; z: number }> = [
    { id: 'singularity_sensor_1', x: 38.6, z: -17.4 },
    { id: 'singularity_sensor_2', x: 38.6, z: -28.4 },
    { id: 'singularity_sensor_3', x: 26.2, z: -29.8 },
  ];
  for (let i = 0; i < sensorSpecs.length; i++) {
    const spec = sensorSpecs[i];
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(0xa462ff);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.05, 8), darkSteelMat);
    pedestal.position.y = 0.525;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 6, 12), wornSteelMat);
    ring.position.y = 1.24;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), indMat);
    orb.position.y = 1.24;
    g.add(pedestal, ring, orb);
    registerNode(
      spec.id,
      'singularity',
      'gravity_sensor',
      `Research Archives Gravity Sensor #${i + 1}`,
      'archives',
      spec.x,
      0,
      spec.z,
      g,
      indMat
    );
  }

  // Central Testing Chamber Armored enemy objective infrastructure (above-ground Testing Chamber + Sub-Level Zero Testing Chamber)
  const buildArmoredReceptor = (id: string, label: string, zone: ZoneId, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(0xa462ff);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.26, 8), darkSteelMat);
    base.position.y = 0.13;
    const column = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.25, 0.32), wornSteelMat);
    column.position.y = 0.88;
    const emitterRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 14), indMat);
    emitterRing.rotation.x = Math.PI / 2;
    emitterRing.position.y = 1.56;
    g.add(base, column, emitterRing);
    registerNode(id, 'singularity', 'armored_objective_receptor', label, zone, x, y, z, g, indMat);
  };
  buildArmoredReceptor(
    'singularity_testing_receptor',
    'Central Testing Chamber Gravity-Shear Receptor',
    'testing',
    8.4,
    0,
    -35.2
  );
  buildArmoredReceptor(
    'singularity_sublevel_receptor',
    'Sub-Level Zero Testing Chamber Armored Receptor',
    'sublevel_zero',
    8.0,
    SUBLEVEL_ZERO_FLOOR_Y,
    -99.8
  );

  // Overclock Station Shear Core (mounted cleanly beside the Overclock Station without blocking approach)
  {
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(0xa462ff);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.36, 1.02, 10), darkSteelMat);
    housing.position.y = 0.51;
    const gyroOuter = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 14), wornSteelMat);
    gyroOuter.position.y = 1.28;
    const gyroInner = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 12), indMat);
    gyroInner.rotation.y = Math.PI / 2;
    gyroInner.position.y = 1.28;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), indMat);
    core.position.y = 1.28;
    g.add(housing, gyroOuter, gyroInner, core);
    registerNode(
      'singularity_shear_core',
      'singularity',
      'shear_core',
      'Overclock Station Shear Core',
      'testing',
      overclockPos.x + 1.65,
      0,
      overclockPos.z,
      g,
      indMat
    );
  }

  // =========================================================================
  // 5. FOUR-PATH RESEARCH CLUE TERMINALS (STEP 1 DISCOVERY — PHASE 6.7.5)
  //    Compact Cold-War diagnostic dossier lecterns (zero extra PointLights)
  // =========================================================================
  const clueSpecs: Array<{
    id: string;
    variant: Xr9UpgradeVariant;
    label: string;
    zone: ZoneId;
    x: number;
    z: number;
    accentHex: number;
  }> = [
    {
      id: 'xr9_clue_borealis',
      variant: 'borealis',
      label: 'Borealis Cryo-Static Research Dossier',
      zone: 'research',
      x: 15.2,
      z: -21.0,
      accentHex: 0x6ce8ff,
    },
    {
      id: 'xr9_clue_voltaic',
      variant: 'voltaic',
      label: 'Voltaic Arc-Tesla Schematic Terminal',
      zone: 'power',
      x: -14.8,
      z: -22.5,
      accentHex: 0x4ca8ff,
    },
    {
      id: 'xr9_clue_helios',
      variant: 'helios',
      label: 'Helios Thermal-Plasma Field Log',
      zone: 'ops',
      x: 14.5,
      z: -3.0,
      accentHex: 0xff7b29,
    },
    {
      id: 'xr9_clue_singularity',
      variant: 'singularity',
      label: 'Singularity Gravity-Shear Archive Slate',
      zone: 'archives',
      x: 30.0,
      z: -22.0,
      accentHex: 0xa462ff,
    },
  ];

  const dossierMat = new THREE.MeshStandardMaterial({
    color: 0xd4cbb6,
    roughness: 0.85,
    metalness: 0.04,
  });

  for (const spec of clueSpecs) {
    const g = new THREE.Group();
    const indMat = makeStandbyIndicator(spec.accentHex);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.42), darkSteelMat);
    base.position.y = 0.04;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.92, 8), wornSteelMat);
    stem.position.y = 0.50;
    const lectern = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.34), darkSteelMat);
    lectern.position.set(0, 0.98, 0);
    lectern.rotation.x = 0.28;
    const dossier = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 0.22), dossierMat);
    dossier.position.set(0, 1.02, 0.01);
    dossier.rotation.x = 0.28;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.04), indMat);
    strip.position.set(0, 1.06, -0.14);
    g.add(base, stem, lectern, dossier, strip);
    registerNode(
      spec.id,
      spec.variant,
      'research_clue',
      spec.label,
      spec.zone,
      spec.x,
      0,
      spec.z,
      g,
      indMat
    );
  }

  return nodes;
}

export function summarizeXr9UpgradeInfrastructure(nodes: Xr9UpgradeInfraNode[]): Xr9UpgradeInfraSummary[] {
  return nodes.map((n) => ({
    id: n.id,
    variant: n.variant,
    role: n.role,
    label: n.label,
    zone: n.zone,
    x: Number(n.x.toFixed(2)),
    y: Number(n.y.toFixed(2)),
    z: Number(n.z.toFixed(2)),
    active: n.active,
  }));
}
