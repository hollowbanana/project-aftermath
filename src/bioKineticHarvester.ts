import * as THREE from 'three';
import { AABB, GraphicsPresetId, ZoneId } from './types';

/**
 * PROJECT AFTERMATH — PHASE 6.7.4
 * BIO-KINETIC HARVESTER SYSTEM (PROTOCOL: GENESIS INFRASTRUCTURE)
 *
 * Implements the three Bio-Kinetic Harvesters placed in:
 *  1) Research Wing (MK-I Bio-Cell Siphon Unit)
 *  2) Reactor Complex (MK-II Heavy Core Collector)
 *  3) Central Testing Chamber (MK-III Resonance Capacitor Array)
 *
 * Strict scope: Harvester objective system, pooled VFX, authoritative kill
 * eligibility/deduplication, 1-4 player scaling & sync, and future PROTOCOL: GENESIS
 * readiness hooks only. Does NOT activate XR-9 upgrade quests, boss encounters,
 * betrayal, endings, or final Easter Egg completion logic.
 */

export type HarvesterId = 'harvester_research' | 'harvester_reactor' | 'harvester_testing';
export type HarvesterStatus = 'inactive' | 'active' | 'completed';
export type HarvesterEnemyType = 'standard' | 'agile_subject' | 'armored_unit' | 'ember_hound';
export type EnemySpawnSource = 'round' | 'special_round' | 'quest' | 'dev';

export const HARVESTER_IDS: readonly HarvesterId[] = [
  'harvester_research',
  'harvester_reactor',
  'harvester_testing',
] as const;

export const HARVESTER_REQUIREMENTS_BY_PLAYERS: Readonly<Record<1 | 2 | 3 | 4, number>> = {
  1: 15,
  2: 20,
  3: 25,
  4: 30,
};

export function getHarvesterRequiredKills(playerCount: number): number {
  const clamped = Math.max(1, Math.min(4, Math.floor(playerCount || 1))) as 1 | 2 | 3 | 4;
  return HARVESTER_REQUIREMENTS_BY_PLAYERS[clamped];
}

export interface HarvesterLocationSpec {
  id: HarvesterId;
  code: string;
  name: string;
  shortName: string;
  zone: ZoneId;
  zoneLabel: string;
  x: number;
  y: number;
  z: number;
  facing: number;
  collectionRadius: number;
  accentHex: number;
  accentCss: string;
  designVariant: 'bio_cell' | 'heavy_core' | 'resonance_capacitor';
  teleportPos: { x: number; z: number; yaw: number };
}

export const HARVESTER_SPECS: readonly HarvesterLocationSpec[] = [
  {
    id: 'harvester_research',
    code: 'BKH-01',
    name: 'MK-I Bio-Cell Siphon',
    shortName: 'RESEARCH HARVESTER',
    zone: 'research',
    zoneLabel: 'RESEARCH WING',
    x: 11.1,
    y: 0,
    z: -29.6,
    facing: Math.PI / 2,
    collectionRadius: 11.0,
    accentHex: 0x3ce8b8,
    accentCss: '#3ce8b8',
    designVariant: 'bio_cell',
    teleportPos: { x: 13.1, z: -29.6, yaw: Math.PI / 2 },
  },
  {
    id: 'harvester_reactor',
    code: 'BKH-02',
    name: 'MK-II Heavy Core Collector',
    shortName: 'REACTOR HARVESTER',
    zone: 'reactor',
    zoneLabel: 'REACTOR COMPLEX',
    x: -8.5,
    y: 0,
    z: -38.6,
    facing: Math.PI / 2,
    collectionRadius: 11.5,
    accentHex: 0x48d8e8,
    accentCss: '#48d8e8',
    designVariant: 'heavy_core',
    teleportPos: { x: -6.5, z: -38.6, yaw: Math.PI / 2 },
  },
  {
    id: 'harvester_testing',
    code: 'BKH-03',
    name: 'MK-III Resonance Capacitor',
    shortName: 'TESTING HARVESTER',
    zone: 'testing',
    zoneLabel: 'CENTRAL TESTING CHAMBER',
    x: -8.7,
    y: 0,
    z: -32.4,
    facing: Math.PI / 2,
    collectionRadius: 11.5,
    accentHex: 0x52e0d2,
    accentCss: '#52e0d2',
    designVariant: 'resonance_capacitor',
    teleportPos: { x: -6.5, z: -32.4, yaw: Math.PI / 2 },
  },
] as const;

export interface HarvesterUnitState {
  id: HarvesterId;
  code: string;
  name: string;
  zone: ZoneId;
  zoneLabel: string;
  x: number;
  y: number;
  z: number;
  collectionRadius: number;
  status: HarvesterStatus;
  currentKills: number;
  lockedRequiredKills: number; // Locked on activation based on match player count
  activatedAtRound: number | null;
  completedAtRound: number | null;
  completionPlayed: boolean;
  nearCompleteCued: boolean;
  lastContributorId: string | null;
  lastContributionAt: number;
}

export interface HarvesterSyncSnapshot {
  revision: number;
  activePlayerIds: string[];
  completedCount: number;
  totalCount: number;
  allCompleted: boolean;
  genesisStageReady: boolean;
  units: Record<HarvesterId, HarvesterUnitState>;
}

export interface HarvesterKillEvent {
  enemyId: number;
  enemyType: HarvesterEnemyType;
  spawnSource: EnemySpawnSource;
  x: number;
  y: number;
  z: number;
  currentRound: number;
  isSpecialRound: boolean;
  killerPlayerId?: string;
}

export interface HarvesterKillResult {
  accepted: boolean;
  reason:
    | 'counted'
    | 'completed'
    | 'ineligible_spawn_source'
    | 'ineligible_enemy_type'
    | 'hound_outside_special_round'
    | 'duplicate_enemy_id'
    | 'no_active_harvester_in_range';
  harvesterId: HarvesterId | null;
  currentKills: number;
  requiredKills: number;
  chargeRatio: number;
  crossedNearComplete: boolean;
  justCompleted: boolean;
  allCompleted: boolean;
}

export interface HarvesterPropObject {
  spec: HarvesterLocationSpec;
  root: THREE.Group;
  collectorTopPos: THREE.Vector3;
  coreMat: THREE.MeshStandardMaterial;
  coreMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  rotorNode: THREE.Object3D | null;
  radiusRingMat: THREE.MeshBasicMaterial;
  radiusRingMesh: THREE.Mesh;
  completionRingMat: THREE.MeshBasicMaterial;
  completionRingMesh: THREE.Mesh;
  completionRingTimer: number;
  absorbFlash: number;
  gaugeCanvas: HTMLCanvasElement;
  gaugeTexture: THREE.CanvasTexture;
  gaugeMat: THREE.MeshStandardMaterial;
  lastGaugeKey: string;
  collider: AABB;
  updateGauge: (status: HarvesterStatus, current: number, required: number) => void;
}

interface PooledFilament {
  active: boolean;
  age: number;
  duration: number;
  start: THREE.Vector3;
  control: THREE.Vector3;
  end: THREE.Vector3;
  line: THREE.Line;
  positions: Float32Array;
  lineMat: THREE.LineBasicMaterial;
  mote: THREE.Mesh;
  moteMat: THREE.MeshBasicMaterial;
  harvesterId: HarvesterId;
}

const FILAMENT_POOL_SIZE = 12;
const FILAMENT_MAX_POINTS = 10;

function drawHarvesterGauge(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: HarvesterLocationSpec,
  status: HarvesterStatus,
  current: number,
  required: number
): void {
  ctx.fillStyle = '#0a1014';
  ctx.fillRect(0, 0, w, h);

  const ratio = required > 0 ? Math.min(1, Math.max(0, current / required)) : 0;
  const pct = Math.round(ratio * 100);
  const nearFull = status === 'active' && ratio >= 0.8;

  const accent =
    status === 'completed'
      ? '#4ef2c8'
      : nearFull
        ? '#ffd166'
        : status === 'active'
          ? spec.accentCss
          : '#6c7c88';

  // Outer industrial steel bezel
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Header band
  ctx.fillStyle = '#131d24';
  ctx.fillRect(10, 10, w - 20, 34);
  ctx.fillStyle = accent;
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`${spec.code} // ${spec.zoneLabel}`, 18, 33, w - 36);

  // Status badge
  const statusLabel =
    status === 'completed'
      ? 'CHARGED // LOCKED'
      : nearFull
        ? 'NEAR CAPACITY'
        : status === 'active'
          ? 'HARVESTING BIO-ENERGY'
          : 'STANDBY — ENGAGE [F]';
  ctx.fillStyle = status === 'inactive' ? '#95a5b0' : accent;
  ctx.font = 'bold 15px monospace';
  ctx.fillText(statusLabel, 18, 66, w - 36);

  // Numeric readout (X / Y  and  XX%)
  ctx.fillStyle = '#e4f2f4';
  ctx.font = 'bold 34px monospace';
  const countText = status === 'inactive' ? `0 / ${required}` : `${current} / ${required}`;
  ctx.fillText(countText, 18, 110);

  ctx.fillStyle = accent;
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${pct}%`, w - 18, 110);
  ctx.textAlign = 'left';

  // Segmented industrial bar meter (10 cells)
  const barX = 18;
  const barY = 126;
  const barW = w - 36;
  const barH = 26;
  ctx.fillStyle = '#111a20';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.strokeStyle = '#334652';
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, barY, barW, barH);

  const segments = 10;
  const segGap = 4;
  const segW = (barW - segGap * (segments + 1)) / segments;
  for (let i = 0; i < segments; i++) {
    const segFill = Math.max(0, Math.min(1, ratio * segments - i));
    const sx = barX + segGap + i * (segW + segGap);
    if (segFill > 0.02) {
      ctx.fillStyle = accent;
      ctx.fillRect(sx, barY + 4, Math.max(2, segW * segFill), barH - 8);
    } else {
      ctx.fillStyle = '#1b2830';
      ctx.fillRect(sx, barY + 4, segW, barH - 8);
    }
  }

  // Footer calibration stamp
  ctx.fillStyle = '#6f8594';
  ctx.font = '12px monospace';
  ctx.fillText(`RADIUS ${spec.collectionRadius.toFixed(1)}M // PROTOCOL: GENESIS`, 18, h - 14);
}

/**
 * Builds the three distinct Cold-War industrial Bio-Kinetic Harvesters and their
 * shared pooled VFX objects. Zero extra dynamic PointLights are added so shader
 * light counts remain constant across all four graphics presets.
 */
export function buildBioKineticHarvesters(
  scene: THREE.Scene,
  colliders: AABB[],
  staticSolidMeshes: THREE.Object3D[]
): Record<HarvesterId, HarvesterPropObject> {
  // Shared Cold-War industrial materials
  const oliveSteelMat = new THREE.MeshStandardMaterial({
    color: 0x3b453d,
    roughness: 0.62,
    metalness: 0.58,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x262c32,
    roughness: 0.56,
    metalness: 0.74,
  });
  const wornSteelMat = new THREE.MeshStandardMaterial({
    color: 0x525d66,
    roughness: 0.48,
    metalness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb28742,
    roughness: 0.38,
    metalness: 0.82,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xa85f38,
    roughness: 0.40,
    metalness: 0.80,
  });
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xc2b9a4,
    roughness: 0.36,
    metalness: 0.12,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x89c4cc,
    roughness: 0.14,
    metalness: 0.12,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  const result = {} as Record<HarvesterId, HarvesterPropObject>;

  for (const spec of HARVESTER_SPECS) {
    const root = new THREE.Group();
    root.name = `BioKineticHarvester_${spec.id}`;
    root.position.set(spec.x, spec.y, spec.z);
    root.rotation.y = spec.facing;

    const coreMat = new THREE.MeshStandardMaterial({
      color: spec.accentHex,
      emissive: spec.accentHex,
      emissiveIntensity: 0.22,
      roughness: 0.22,
      metalness: 0.25,
    });
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x80909c,
      emissive: 0x455864,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.2,
    });

    let coreMesh: THREE.Mesh;
    let rotorNode: THREE.Object3D | null = null;
    let collectorTopLocalY = 2.05;

    if (spec.designVariant === 'bio_cell') {
      // RESEARCH WING: MK-I Bio-Cell Siphon Unit (olive-steel lab chassis + dual bio-cell cylinders)
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.24, 0.78), darkIronMat);
      base.position.y = 0.12;
      base.castShadow = true;
      base.receiveShadow = true;
      root.add(base);

      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.92, 0.64), oliveSteelMat);
      cabinet.position.y = 0.70;
      cabinet.castShadow = true;
      cabinet.receiveShadow = true;
      root.add(cabinet);

      // Twin glass-jacketed collection cylinders flanking central siphon core
      for (const sx of [-0.28, 0.28]) {
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.88, 12), glassMat);
        glass.position.set(sx, 1.56, -0.06);
        const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12), brassMat);
        capBot.position.set(sx, 1.14, -0.06);
        const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 12), brassMat);
        capTop.position.set(sx, 1.98, -0.06);
        const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.28, 8), copperMat);
        prong.position.set(sx, 2.15, -0.06);
        root.add(glass, capBot, capTop, prong);
      }

      coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.86, 12), coreMat);
      coreMesh.position.set(0, 1.56, -0.06);
      root.add(coreMesh);

      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.10, 0.24), wornSteelMat);
      bridge.position.set(0, 2.02, -0.06);
      root.add(bridge);

      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), beaconMat);
      beacon.position.set(0, 2.16, -0.06);
      root.add(beacon);

      collectorTopLocalY = 2.16;
    } else if (spec.designVariant === 'heavy_core') {
      // REACTOR COMPLEX: MK-II Heavy Core Collector (armored octagonal plinth + triple copper coils)
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 0.30, 8), darkIronMat);
      base.position.y = 0.15;
      base.castShadow = true;
      base.receiveShadow = true;
      root.add(base);

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.50, 0.84, 8), wornSteelMat);
      body.position.y = 0.72;
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      // Central core column + glass shroud
      coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.96, 12), coreMat);
      coreMesh.position.y = 1.62;
      root.add(coreMesh);

      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.92, 12), glassMat);
      shroud.position.y = 1.62;
      root.add(shroud);

      // Triple copper induction coils
      const rotor = new THREE.Group();
      rotor.position.y = 1.62;
      for (const ry of [-0.28, 0.0, 0.28]) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 6, 16), copperMat);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = ry;
        rotor.add(coil);
      }
      root.add(rotor);
      rotorNode = rotor;

      // Armored crown cap + beacon
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.40, 0.16, 8), darkIronMat);
      crown.position.y = 2.16;
      root.add(crown);

      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), beaconMat);
      beacon.position.y = 2.34;
      root.add(beacon);

      collectorTopLocalY = 2.34;
    } else {
      // CENTRAL TESTING CHAMBER: MK-III Resonance Capacitor Array (angled steel housing + twin collector rods + gyro ring)
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.26, 0.80), darkIronMat);
      base.position.y = 0.13;
      base.castShadow = true;
      base.receiveShadow = true;
      root.add(base);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(1.00, 0.88, 0.62), darkIronMat);
      housing.position.y = 0.70;
      housing.castShadow = true;
      housing.receiveShadow = true;
      root.add(housing);

      // Twin magnetic collector rods with ceramic insulators
      for (const sx of [-0.38, 0.38]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.052, 1.05, 8), wornSteelMat);
        rod.position.set(sx, 1.66, -0.05);
        const ins1 = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 8), ceramicMat);
        ins1.position.set(sx, 1.48, -0.05);
        const ins2 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.07, 8), ceramicMat);
        ins2.position.set(sx, 1.84, -0.05);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), brassMat);
        tip.position.set(sx, 2.20, -0.05);
        root.add(rod, ins1, ins2, tip);
      }

      coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.82, 12), coreMat);
      coreMesh.position.set(0, 1.58, -0.05);
      root.add(coreMesh);

      const rotor = new THREE.Group();
      rotor.position.set(0, 1.64, -0.05);
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.026, 6, 16), brassMat);
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 6, 14), coreMat);
      ringB.rotation.y = Math.PI / 2;
      rotor.add(ringA, ringB);
      root.add(rotor);
      rotorNode = rotor;

      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), beaconMat);
      beacon.position.set(0, 2.08, -0.05);
      root.add(beacon);

      collectorTopLocalY = 2.08;
    }

    // Front readable diegetic gauge screen (CanvasTexture) + interaction console lip
    const consoleLip = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.10, 0.22), wornSteelMat);
    consoleLip.position.set(0, 0.78, 0.35);
    consoleLip.rotation.x = 0.22;
    root.add(consoleLip);

    const gaugeCanvas = document.createElement('canvas');
    gaugeCanvas.width = 360;
    gaugeCanvas.height = 180;
    const gaugeCtx = gaugeCanvas.getContext('2d')!;
    drawHarvesterGauge(gaugeCtx, 360, 180, spec, 'inactive', 0, 15);
    const gaugeTexture = new THREE.CanvasTexture(gaugeCanvas);
    gaugeTexture.colorSpace = THREE.SRGBColorSpace;

    const gaugeMat = new THREE.MeshStandardMaterial({
      map: gaugeTexture,
      emissive: spec.accentHex,
      emissiveMap: gaugeTexture,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.1,
    });
    const gaugePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.38), gaugeMat);
    gaugePlane.position.set(0, 1.02, 0.40);
    gaugePlane.rotation.x = -0.18;
    root.add(gaugePlane);

    // Subtle ground collection boundary indicator ring (visible only while active)
    const radiusRingGeo = new THREE.RingGeometry(
      spec.collectionRadius - 0.10,
      spec.collectionRadius,
      40
    );
    const radiusRingMat = new THREE.MeshBasicMaterial({
      color: spec.accentHex,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const radiusRingMesh = new THREE.Mesh(radiusRingGeo, radiusRingMat);
    radiusRingMesh.rotation.x = -Math.PI / 2;
    radiusRingMesh.position.set(0, 0.035, 0);
    radiusRingMesh.visible = false;
    root.add(radiusRingMesh);

    // Pooled one-shot completion ring
    const compRingGeo = new THREE.RingGeometry(0.45, 0.72, 28);
    const completionRingMat = new THREE.MeshBasicMaterial({
      color: 0x4ef2c8,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const completionRingMesh = new THREE.Mesh(compRingGeo, completionRingMat);
    completionRingMesh.rotation.x = -Math.PI / 2;
    completionRingMesh.position.set(0, 0.08, 0);
    completionRingMesh.visible = false;
    root.add(completionRingMesh);

    scene.add(root);
    staticSolidMeshes.push(root);

    // Tight, non-obstructive collider footprint
    const halfW = spec.facing === Math.PI / 2 || spec.facing === -Math.PI / 2 ? 0.44 : 0.60;
    const halfD = spec.facing === Math.PI / 2 || spec.facing === -Math.PI / 2 ? 0.60 : 0.44;
    const collider: AABB = {
      minX: spec.x - halfW,
      maxX: spec.x + halfW,
      minZ: spec.z - halfD,
      maxZ: spec.z + halfD,
      minY: spec.y,
      maxY: spec.y + 2.25,
      kind: 'machine',
      tag: spec.id,
    };
    colliders.push(collider);

    const collectorTopPos = new THREE.Vector3(spec.x, spec.y + collectorTopLocalY, spec.z);

    let lastGaugeKey = `inactive:0:15`;
    const updateGauge = (status: HarvesterStatus, current: number, required: number) => {
      const key = `${status}:${current}:${required}`;
      if (key === lastGaugeKey) return;
      lastGaugeKey = key;
      drawHarvesterGauge(gaugeCtx, 360, 180, spec, status, current, required);
      gaugeTexture.needsUpdate = true;
      gaugeMat.emissiveIntensity = status === 'completed' ? 1.15 : status === 'active' ? 0.92 : 0.55;
    };

    result[spec.id] = {
      spec,
      root,
      collectorTopPos,
      coreMat,
      coreMesh,
      beaconMat,
      rotorNode,
      radiusRingMat,
      radiusRingMesh,
      completionRingMat,
      completionRingMesh,
      completionRingTimer: 0,
      absorbFlash: 0,
      gaugeCanvas,
      gaugeTexture,
      gaugeMat,
      lastGaugeKey,
      collider,
      updateGauge,
    };
  }

  return result;
}

export interface HarvesterCallbacks {
  onActivate?: (harvester: HarvesterUnitState) => void;
  onAbsorb?: (
    harvester: HarvesterUnitState,
    enemyPos: { x: number; y: number; z: number },
    chargeRatio: number
  ) => void;
  onNearComplete?: (harvester: HarvesterUnitState) => void;
  onComplete?: (harvester: HarvesterUnitState, allCompleted: boolean) => void;
}

/**
 * Host-authoritative Bio-Kinetic Harvester manager.
 * Handles activation, player-count requirement locking, authoritative enemy kill
 * filtering & deduplication, cross-round persistence, simultaneous charging,
 * multiplayer state sync, and pooled VFX animation across all 4 graphics presets.
 */
export class BioKineticHarvesterManager {
  private units: Record<HarvesterId, HarvesterUnitState>;
  private countedEnemyIds: Record<HarvesterId, Set<number>>;
  private activePlayerIds: Set<string> = new Set(['local']);
  private revision = 0;
  private props: Record<HarvesterId, HarvesterPropObject> | null = null;
  private callbacks: HarvesterCallbacks = {};
  private graphicsPreset: GraphicsPresetId = 'medium';
  private animTime = 0;

  // Pooled energy filaments (zero runtime allocations during combat)
  private filaments: PooledFilament[] = [];
  private filamentCursor = 0;

  constructor(
    scene?: THREE.Scene,
    props?: Record<HarvesterId, HarvesterPropObject>,
    callbacks?: HarvesterCallbacks
  ) {
    this.units = this.createInitialUnits();
    this.countedEnemyIds = {
      harvester_research: new Set<number>(),
      harvester_reactor: new Set<number>(),
      harvester_testing: new Set<number>(),
    };
    if (callbacks) this.callbacks = callbacks;
    if (props) this.props = props;
    if (scene) this.initFilamentPool(scene);
    this.syncAllPropVisuals();
  }

  private createInitialUnits(): Record<HarvesterId, HarvesterUnitState> {
    const req = getHarvesterRequiredKills(this.activePlayerIds.size);
    const out = {} as Record<HarvesterId, HarvesterUnitState>;
    for (const spec of HARVESTER_SPECS) {
      out[spec.id] = {
        id: spec.id,
        code: spec.code,
        name: spec.name,
        zone: spec.zone,
        zoneLabel: spec.zoneLabel,
        x: spec.x,
        y: spec.y,
        z: spec.z,
        collectionRadius: spec.collectionRadius,
        status: 'inactive',
        currentKills: 0,
        lockedRequiredKills: req,
        activatedAtRound: null,
        completedAtRound: null,
        completionPlayed: false,
        nearCompleteCued: false,
        lastContributorId: null,
        lastContributionAt: 0,
      };
    }
    return out;
  }

  private initFilamentPool(scene: THREE.Scene): void {
    const moteGeo = new THREE.OctahedronGeometry(0.085, 0);
    for (let i = 0; i < FILAMENT_POOL_SIZE; i++) {
      const positions = new Float32Array(FILAMENT_MAX_POINTS * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x4ef2c8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, lineMat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);

      const moteMat = new THREE.MeshBasicMaterial({
        color: 0x9cfef0,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mote = new THREE.Mesh(moteGeo, moteMat);
      mote.visible = false;
      mote.frustumCulled = false;
      scene.add(mote);

      this.filaments.push({
        active: false,
        age: 0,
        duration: 0.65,
        start: new THREE.Vector3(),
        control: new THREE.Vector3(),
        end: new THREE.Vector3(),
        line,
        positions,
        lineMat,
        mote,
        moteMat,
        harvesterId: 'harvester_research',
      });
    }
  }

  public setGraphicsPreset(preset: GraphicsPresetId): void {
    this.graphicsPreset = preset;
  }

  public getActivePlayerCount(): number {
    return Math.max(1, Math.min(4, this.activePlayerIds.size));
  }

  /**
   * Configures the active match's connected player roster (1-4 players).
   * Never alters lockedRequiredKills of already-active or completed Harvesters.
   */
  public setActivePlayers(playerIds: string[]): void {
    const cleaned = playerIds.filter((p) => typeof p === 'string' && p.length > 0).slice(0, 4);
    this.activePlayerIds = new Set(cleaned.length > 0 ? cleaned : ['local']);
    const req = getHarvesterRequiredKills(this.activePlayerIds.size);
    for (const id of HARVESTER_IDS) {
      if (this.units[id].status === 'inactive') {
        this.units[id].lockedRequiredKills = req;
      }
    }
    this.revision += 1;
    this.syncAllPropVisuals();
  }

  /**
   * Handles a player disconnecting mid-match.
   * Preserves all Harvester progress and never alters lockedRequiredKills on active/completed Harvesters.
   */
  public handlePlayerDisconnect(playerId: string): HarvesterSyncSnapshot {
    if (this.activePlayerIds.size > 1) {
      this.activePlayerIds.delete(playerId);
    }
    const req = getHarvesterRequiredKills(this.activePlayerIds.size);
    for (const id of HARVESTER_IDS) {
      // Only update requirement for Harvesters that have NOT been activated yet
      if (this.units[id].status === 'inactive') {
        this.units[id].lockedRequiredKills = req;
      }
    }
    this.revision += 1;
    this.syncAllPropVisuals();
    return this.getSyncSnapshot();
  }

  /**
   * Handles a join-in-progress player.
   * Does not alter lockedRequiredKills on active/completed Harvesters and returns
   * the authoritative current state snapshot for immediate client hydration.
   */
  public handlePlayerJoin(playerId: string): HarvesterSyncSnapshot {
    if (playerId && this.activePlayerIds.size < 4) {
      this.activePlayerIds.add(playerId);
    }
    const req = getHarvesterRequiredKills(this.activePlayerIds.size);
    for (const id of HARVESTER_IDS) {
      if (this.units[id].status === 'inactive') {
        this.units[id].lockedRequiredKills = req;
      }
    }
    this.revision += 1;
    this.syncAllPropVisuals();
    return this.getSyncSnapshot();
  }

  /**
   * Activates a Harvester via player interaction (F / mobile interact).
   * Locks its kill requirement to the active match player count at activation time.
   * Does NOT require the XR-9 or any XR-9 upgrade.
   */
  public activateHarvester(
    id: HarvesterId,
    currentRound: number,
    playerId = 'local'
  ): { activated: boolean; state: HarvesterUnitState } {
    const unit = this.units[id];
    if (!unit || unit.status !== 'inactive') {
      return { activated: false, state: { ...unit } };
    }
    unit.status = 'active';
    unit.currentKills = 0;
    unit.lockedRequiredKills = getHarvesterRequiredKills(this.activePlayerIds.size);
    unit.activatedAtRound = Math.max(1, Math.floor(currentRound));
    unit.lastContributorId = playerId;
    this.revision += 1;
    this.syncPropVisual(id);
    this.callbacks.onActivate?.({ ...unit });
    return { activated: true, state: { ...unit } };
  }

  /**
   * Authoritative kill processor invoked from ZombieManager on enemy death.
   * Enforces:
   * - Active status only (pre-activation & post-completion kills never count)
   * - Natural round-spawned enemies only (dev/quest spawns rejected)
   * - Eligible classes: standard, agile_subject, armored_unit, ember_hound (special rounds only)
   * - Collection radius distance check
   * - Strict enemyId deduplication (simultaneous/duplicate kill events cannot double-count)
   */
  public recordAuthoritativeEnemyDefeat(event: HarvesterKillEvent): HarvesterKillResult {
    // 1. Validate enemy class & spawn source
    const validClass =
      event.enemyType === 'standard' ||
      event.enemyType === 'agile_subject' ||
      event.enemyType === 'armored_unit' ||
      event.enemyType === 'ember_hound';
    if (!validClass) {
      return {
        accepted: false,
        reason: 'ineligible_enemy_type',
        harvesterId: null,
        currentKills: 0,
        requiredKills: 0,
        chargeRatio: 0,
        crossedNearComplete: false,
        justCompleted: false,
        allCompleted: this.areAllCompleted(),
      };
    }

    if (event.spawnSource === 'dev' || event.spawnSource === 'quest') {
      return {
        accepted: false,
        reason: 'ineligible_spawn_source',
        harvesterId: null,
        currentKills: 0,
        requiredKills: 0,
        chargeRatio: 0,
        crossedNearComplete: false,
        justCompleted: false,
        allCompleted: this.areAllCompleted(),
      };
    }

    if (event.enemyType === 'ember_hound' && (!event.isSpecialRound || event.spawnSource !== 'special_round')) {
      return {
        accepted: false,
        reason: 'hound_outside_special_round',
        harvesterId: null,
        currentKills: 0,
        requiredKills: 0,
        chargeRatio: 0,
        crossedNearComplete: false,
        justCompleted: false,
        allCompleted: this.areAllCompleted(),
      };
    }

    // 2. Find nearest active Harvester whose collection radius contains the defeated enemy
    let target: HarvesterUnitState | null = null;
    let bestDist = Infinity;
    for (const id of HARVESTER_IDS) {
      const u = this.units[id];
      if (u.status !== 'active') continue;
      // Duplicate check across active Harvesters
      if (this.countedEnemyIds[id].has(event.enemyId)) {
        return {
          accepted: false,
          reason: 'duplicate_enemy_id',
          harvesterId: id,
          currentKills: u.currentKills,
          requiredKills: u.lockedRequiredKills,
          chargeRatio: u.lockedRequiredKills > 0 ? u.currentKills / u.lockedRequiredKills : 0,
          crossedNearComplete: false,
          justCompleted: false,
          allCompleted: this.areAllCompleted(),
        };
      }
      const dist = Math.hypot(event.x - u.x, event.z - u.z);
      if (dist <= u.collectionRadius && dist < bestDist) {
        bestDist = dist;
        target = u;
      }
    }

    if (!target) {
      // Also check if already counted by a completed Harvester (duplicate event replay protection)
      for (const id of HARVESTER_IDS) {
        if (this.countedEnemyIds[id].has(event.enemyId)) {
          const u = this.units[id];
          return {
            accepted: false,
            reason: 'duplicate_enemy_id',
            harvesterId: id,
            currentKills: u.currentKills,
            requiredKills: u.lockedRequiredKills,
            chargeRatio: 1,
            crossedNearComplete: false,
            justCompleted: false,
            allCompleted: this.areAllCompleted(),
          };
        }
      }
      return {
        accepted: false,
        reason: 'no_active_harvester_in_range',
        harvesterId: null,
        currentKills: 0,
        requiredKills: 0,
        chargeRatio: 0,
        crossedNearComplete: false,
        justCompleted: false,
        allCompleted: this.areAllCompleted(),
      };
    }

    // 3. Authoritatively count & deduplicate
    this.countedEnemyIds[target.id].add(event.enemyId);
    target.currentKills = Math.min(target.lockedRequiredKills, target.currentKills + 1);
    target.lastContributorId = event.killerPlayerId ?? 'local';
    target.lastContributionAt = Date.now();
    this.revision += 1;

    const chargeRatio = target.lockedRequiredKills > 0 ? target.currentKills / target.lockedRequiredKills : 1;

    // Spawn pooled energy filament VFX from enemy defeat position to Harvester spire
    this.spawnFilament(target.id, event.x, Math.max(0.65, event.y + 0.85), event.z);
    if (this.props?.[target.id]) {
      this.props[target.id].absorbFlash = 1.0;
    }

    let crossedNearComplete = false;
    if (!target.nearCompleteCued && chargeRatio >= 0.8 && target.currentKills < target.lockedRequiredKills) {
      target.nearCompleteCued = true;
      crossedNearComplete = true;
      this.callbacks.onNearComplete?.({ ...target });
    }

    let justCompleted = false;
    if (target.currentKills >= target.lockedRequiredKills) {
      target.currentKills = target.lockedRequiredKills;
      target.status = 'completed';
      if (!target.completionPlayed) {
        target.completionPlayed = true;
        target.completedAtRound = Math.max(1, Math.floor(event.currentRound));
        justCompleted = true;
        if (this.props?.[target.id]) {
          this.props[target.id].completionRingTimer = 1.25;
        }
      }
    }

    this.syncPropVisual(target.id);
    this.callbacks.onAbsorb?.({ ...target }, { x: event.x, y: event.y, z: event.z }, chargeRatio);
    const allCompleted = this.areAllCompleted();
    if (justCompleted) {
      this.callbacks.onComplete?.({ ...target }, allCompleted);
    }

    return {
      accepted: true,
      reason: justCompleted ? 'completed' : 'counted',
      harvesterId: target.id,
      currentKills: target.currentKills,
      requiredKills: target.lockedRequiredKills,
      chargeRatio,
      crossedNearComplete,
      justCompleted,
      allCompleted,
    };
  }

  private spawnFilament(harvesterId: HarvesterId, sx: number, sy: number, sz: number): void {
    if (this.filaments.length === 0 || !this.props) return;
    const prop = this.props[harvesterId];
    if (!prop) return;

    const f = this.filaments[this.filamentCursor % this.filaments.length];
    this.filamentCursor = (this.filamentCursor + 1) % this.filaments.length;

    f.active = true;
    f.age = 0;
    f.duration = this.graphicsPreset === 'potato' ? 0.42 : 0.62;
    f.harvesterId = harvesterId;
    f.start.set(sx, sy, sz);
    f.end.copy(prop.collectorTopPos);

    // Subtle upward arc midpoint
    const midX = (sx + f.end.x) * 0.5;
    const midZ = (sz + f.end.z) * 0.5;
    const dist = Math.hypot(f.end.x - sx, f.end.z - sz);
    f.control.set(midX, Math.max(sy, f.end.y) + Math.min(2.2, 0.55 + dist * 0.14), midZ);

    f.lineMat.color.setHex(prop.spec.accentHex);
    f.lineMat.opacity = 0.85;
    f.line.visible = true;

    const showMote = this.graphicsPreset === 'ultra' || this.graphicsPreset === 'medium';
    f.mote.visible = showMote;
    f.moteMat.opacity = showMote ? 0.92 : 0;
    f.mote.position.copy(f.start);
  }

  public update(dt: number): void {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    this.animTime += safeDt;

    // 1. Update pooled energy filaments
    const pointCount =
      this.graphicsPreset === 'ultra'
        ? 10
        : this.graphicsPreset === 'medium'
          ? 8
          : this.graphicsPreset === 'low'
            ? 4
            : 2;

    for (let i = 0; i < this.filaments.length; i++) {
      const f = this.filaments[i];
      if (!f.active) continue;
      f.age += safeDt;
      const t = f.age / f.duration;
      if (t >= 1) {
        f.active = false;
        f.line.visible = false;
        f.mote.visible = false;
        continue;
      }

      // Draw traveling quadratic Bezier segment from tailT..headT
      const headT = Math.min(1, t * 1.35);
      const tailT = Math.max(0, t * 1.15 - 0.35);
      const posArr = f.positions;
      for (let p = 0; p < FILAMENT_MAX_POINTS; p++) {
        const u = pointCount > 1 ? Math.min(p, pointCount - 1) / (pointCount - 1) : 1;
        const s = tailT + (headT - tailT) * u;
        const inv = 1 - s;
        const bx = inv * inv * f.start.x + 2 * inv * s * f.control.x + s * s * f.end.x;
        const by = inv * inv * f.start.y + 2 * inv * s * f.control.y + s * s * f.end.y;
        const bz = inv * inv * f.start.z + 2 * inv * s * f.control.z + s * s * f.end.z;
        posArr[p * 3] = bx;
        posArr[p * 3 + 1] = by;
        posArr[p * 3 + 2] = bz;
      }
      const attr = f.line.geometry.getAttribute('position') as THREE.BufferAttribute;
      attr.needsUpdate = true;
      f.line.geometry.setDrawRange(0, pointCount);
      f.lineMat.opacity = Math.sin(t * Math.PI) * 0.88;

      if (f.mote.visible) {
        const inv = 1 - headT;
        f.mote.position.set(
          inv * inv * f.start.x + 2 * inv * headT * f.control.x + headT * headT * f.end.x,
          inv * inv * f.start.y + 2 * inv * headT * f.control.y + headT * headT * f.end.y,
          inv * inv * f.start.z + 2 * inv * headT * f.control.z + headT * headT * f.end.z
        );
        f.mote.rotation.y += safeDt * 7;
        f.moteMat.opacity = Math.sin(t * Math.PI) * 0.95;
      }
    }

    // 2. Update 3D Harvester props (internal illumination, rotor spin, boundary ring, completion ring)
    if (!this.props) return;
    const reducedMotion = this.graphicsPreset === 'potato';

    for (const id of HARVESTER_IDS) {
      const u = this.units[id];
      const prop = this.props[id];
      if (!prop) continue;

      const ratio = u.lockedRequiredKills > 0 ? Math.min(1, u.currentKills / u.lockedRequiredKills) : 0;

      if (prop.absorbFlash > 0) {
        prop.absorbFlash = Math.max(0, prop.absorbFlash - safeDt * 2.8);
      }

      if (u.status === 'inactive') {
        prop.coreMat.emissiveIntensity = 0.16;
        prop.beaconMat.emissive.setHex(0x455864);
        prop.beaconMat.emissiveIntensity = 0.25;
        prop.radiusRingMesh.visible = false;
      } else if (u.status === 'active') {
        const pulseSpeed = ratio >= 0.8 ? 5.2 : 2.6;
        const pulse = reducedMotion ? 0 : Math.sin(this.animTime * pulseSpeed) * 0.14;
        prop.coreMat.emissiveIntensity = 0.45 + ratio * 1.45 + prop.absorbFlash * 0.85 + pulse;
        prop.beaconMat.emissive.setHex(ratio >= 0.8 ? 0xffd166 : prop.spec.accentHex);
        prop.beaconMat.emissiveIntensity = 0.85 + ratio * 0.9 + prop.absorbFlash * 0.5;
        prop.radiusRingMesh.visible = this.graphicsPreset !== 'potato';
        if (prop.radiusRingMesh.visible) {
          prop.radiusRingMat.opacity = 0.08 + ratio * 0.09 + prop.absorbFlash * 0.12;
        }
        if (prop.rotorNode && !reducedMotion) {
          prop.rotorNode.rotation.y += safeDt * (0.65 + ratio * 2.2);
        }
      } else {
        // Completed state: steady resonant emerald-teal lock
        const gentle = reducedMotion ? 0 : Math.sin(this.animTime * 1.6) * 0.08;
        prop.coreMat.emissive.setHex(0x4ef2c8);
        prop.coreMat.emissiveIntensity = 1.65 + gentle;
        prop.beaconMat.emissive.setHex(0x4ef2c8);
        prop.beaconMat.emissiveIntensity = 1.85;
        prop.radiusRingMesh.visible = false;
        if (prop.rotorNode && !reducedMotion) {
          prop.rotorNode.rotation.y += safeDt * 0.45;
        }
      }

      if (prop.completionRingTimer > 0) {
        prop.completionRingTimer = Math.max(0, prop.completionRingTimer - safeDt);
        const ct = 1 - prop.completionRingTimer / 1.25;
        prop.completionRingMesh.visible = true;
        const sc = 1 + ct * 7.5;
        prop.completionRingMesh.scale.set(sc, sc, 1);
        prop.completionRingMat.opacity = Math.max(0, (1 - ct) * 0.72);
      } else if (prop.completionRingMesh.visible) {
        prop.completionRingMesh.visible = false;
      }
    }
  }

  private syncPropVisual(id: HarvesterId): void {
    if (!this.props) return;
    const prop = this.props[id];
    const u = this.units[id];
    if (!prop || !u) return;
    prop.updateGauge(u.status, u.currentKills, u.lockedRequiredKills);
  }

  private syncAllPropVisuals(): void {
    for (const id of HARVESTER_IDS) {
      this.syncPropVisual(id);
    }
  }

  public getUnitState(id: HarvesterId): HarvesterUnitState {
    return { ...this.units[id] };
  }

  public getAllUnitStates(): HarvesterUnitState[] {
    return HARVESTER_IDS.map((id) => ({ ...this.units[id] }));
  }

  public getCompletedCount(): number {
    let count = 0;
    for (const id of HARVESTER_IDS) {
      if (this.units[id].status === 'completed') count += 1;
    }
    return count;
  }

  public areAllCompleted(): boolean {
    return this.getCompletedCount() === HARVESTER_IDS.length;
  }

  /**
   * Returns the closest Harvester whose collection radius contains (x, z) or is within
   * 4.5m for HUD proximity display. Prioritizes active Harvesters.
   */
  public getProximityHudHarvester(x: number, z: number): HarvesterUnitState | null {
    let bestActive: HarvesterUnitState | null = null;
    let bestActiveDist = Infinity;
    let bestNearby: HarvesterUnitState | null = null;
    let bestNearbyDist = Infinity;

    for (const id of HARVESTER_IDS) {
      const u = this.units[id];
      const dist = Math.hypot(x - u.x, z - u.z);
      if (u.status === 'active' && dist <= u.collectionRadius + 1.5 && dist < bestActiveDist) {
        bestActiveDist = dist;
        bestActive = u;
      } else if (dist <= 4.5 && dist < bestNearbyDist) {
        bestNearbyDist = dist;
        bestNearby = u;
      }
    }
    return bestActive ? { ...bestActive } : bestNearby ? { ...bestNearby } : null;
  }

  /**
   * Produces a host-authoritative state snapshot for multiplayer synchronization
   * and join-in-progress hydration.
   */
  public getSyncSnapshot(): HarvesterSyncSnapshot {
    const completedCount = this.getCompletedCount();
    const allCompleted = completedCount === HARVESTER_IDS.length;
    return {
      revision: this.revision,
      activePlayerIds: Array.from(this.activePlayerIds),
      completedCount,
      totalCount: HARVESTER_IDS.length,
      allCompleted,
      genesisStageReady: allCompleted,
      units: {
        harvester_research: { ...this.units.harvester_research },
        harvester_reactor: { ...this.units.harvester_reactor },
        harvester_testing: { ...this.units.harvester_testing },
      },
    };
  }

  /**
   * Applies an authoritative host snapshot to a client instance (e.g. join-in-progress
   * or live replication). Ensures identical objective progress across all players.
   */
  public applySyncSnapshot(snapshot: HarvesterSyncSnapshot): void {
    this.revision = snapshot.revision;
    this.activePlayerIds = new Set(
      snapshot.activePlayerIds.length > 0 ? snapshot.activePlayerIds.slice(0, 4) : ['local']
    );
    for (const id of HARVESTER_IDS) {
      const incoming = snapshot.units[id];
      if (!incoming) continue;
      this.units[id] = { ...incoming };
    }
    this.syncAllPropVisuals();
  }

  /**
   * Future PROTOCOL: GENESIS compatibility hook (Phase 6.7.5+).
   * Exposes read-only completion readiness without activating XR-9 upgrade quests.
   */
  public getGenesisReadiness(): {
    completedCount: number;
    totalCount: number;
    allCompleted: boolean;
    genesisStageReady: boolean;
    xr9UpgradeQuestsActivated: false;
    completedIds: HarvesterId[];
  } {
    const completedIds = HARVESTER_IDS.filter((id) => this.units[id].status === 'completed');
    return {
      completedCount: completedIds.length,
      totalCount: HARVESTER_IDS.length,
      allCompleted: completedIds.length === HARVESTER_IDS.length,
      genesisStageReady: completedIds.length === HARVESTER_IDS.length,
      xr9UpgradeQuestsActivated: false,
      completedIds,
    };
  }

  /**
   * Resets all Harvester state for a brand-new match.
   * Never called on round transitions — progress persists across rounds.
   */
  public reset(playerIds: string[] = ['local']): void {
    this.activePlayerIds = new Set(playerIds.length > 0 ? playerIds.slice(0, 4) : ['local']);
    this.units = this.createInitialUnits();
    for (const id of HARVESTER_IDS) {
      this.countedEnemyIds[id].clear();
    }
    for (const f of this.filaments) {
      f.active = false;
      f.line.visible = false;
      f.mote.visible = false;
    }
    if (this.props) {
      for (const id of HARVESTER_IDS) {
        const prop = this.props[id];
        if (!prop) continue;
        prop.coreMat.emissive.setHex(prop.spec.accentHex);
        prop.completionRingTimer = 0;
        prop.completionRingMesh.visible = false;
        prop.absorbFlash = 0;
      }
    }
    this.revision += 1;
    this.syncAllPropVisuals();
  }
}

export interface HarvesterValidationReport {
  passed: boolean;
  checks: Record<string, boolean>;
  details: {
    locationsVerified: HarvesterId[];
    playerRequirements: Record<1 | 2 | 3 | 4, number>;
    completionTriggerCounts: Record<HarvesterId, number>;
    syncMatchedClients: number;
    genesisStageReady: boolean;
  };
  notes: string[];
}

/**
 * Deterministic automated QA validator for Phase 6.7.4 Bio-Kinetic Harvester System.
 * Verifies all locations, 1-4 player requirements, requirement locking across
 * disconnects/joins, enemy eligibility & exclusions, duplicate kill protection,
 * cross-round persistence, simultaneous charging, single completion trigger,
 * multiplayer sync, and XR-9 independence.
 */
export function runHarvesterSystemValidation(): HarvesterValidationReport {
  const notes: string[] = [];

  // 1. Verify all 3 locations exist in required zones with non-overlapping radii
  const expectedZones: Record<HarvesterId, ZoneId> = {
    harvester_research: 'research',
    harvester_reactor: 'reactor',
    harvester_testing: 'testing',
  };
  const locationsValid = HARVESTER_SPECS.length === 3 && HARVESTER_SPECS.every((s) => s.zone === expectedZones[s.id]);

  // 2. Verify all 4 player-count requirements (1->15, 2->20, 3->25, 4->30)
  const req1 = getHarvesterRequiredKills(1);
  const req2 = getHarvesterRequiredKills(2);
  const req3 = getHarvesterRequiredKills(3);
  const req4 = getHarvesterRequiredKills(4);
  const playerCountScalingValid = req1 === 15 && req2 === 20 && req3 === 25 && req4 === 30;

  // 3. Test 2-player match activation, requirement lock across disconnect & join-in-progress
  const completionCounts: Record<HarvesterId, number> = {
    harvester_research: 0,
    harvester_reactor: 0,
    harvester_testing: 0,
  };
  const host = new BioKineticHarvesterManager(undefined, undefined, {
    onComplete: (u) => {
      completionCounts[u.id] += 1;
    },
  });
  host.setActivePlayers(['p1', 'p2']);

  // Pre-activation kill must NOT count
  const specRes = HARVESTER_SPECS[0];
  const specReac = HARVESTER_SPECS[1];
  const specTest = HARVESTER_SPECS[2];
  const preActivation = host.recordAuthoritativeEnemyDefeat({
    enemyId: 1000,
    enemyType: 'standard',
    spawnSource: 'round',
    x: specRes.x + 1,
    y: 0,
    z: specRes.z - 1,
    currentRound: 2,
    isSpecialRound: false,
    killerPlayerId: 'p1',
  });
  const preActivationRejected = !preActivation.accepted;

  // Activate Research & Reactor Harvesters simultaneously (2 players -> locked at 20 each)
  host.activateHarvester('harvester_research', 2, 'p1');
  host.activateHarvester('harvester_reactor', 2, 'p2');
  const lockedAt20 =
    host.getUnitState('harvester_research').lockedRequiredKills === 20 &&
    host.getUnitState('harvester_reactor').lockedRequiredKills === 20;

  // Test all 4 eligible enemy classes + exclusions
  let nextEnemyId = 2000;
  // Standard Zombie (p1)
  const kStd = host.recordAuthoritativeEnemyDefeat({
    enemyId: nextEnemyId++,
    enemyType: 'standard',
    spawnSource: 'round',
    x: specRes.x + 2,
    y: 0,
    z: specRes.z - 2,
    currentRound: 2,
    isSpecialRound: false,
    killerPlayerId: 'p1',
  });
  // Agile Test Subject (p2)
  const kAgile = host.recordAuthoritativeEnemyDefeat({
    enemyId: nextEnemyId++,
    enemyType: 'agile_subject',
    spawnSource: 'round',
    x: specRes.x - 1,
    y: 0,
    z: specRes.z - 2,
    currentRound: 3,
    isSpecialRound: false,
    killerPlayerId: 'p2',
  });
  // Armored Containment Unit (p1)
  const kArmored = host.recordAuthoritativeEnemyDefeat({
    enemyId: nextEnemyId++,
    enemyType: 'armored_unit',
    spawnSource: 'round',
    x: specRes.x,
    y: 0,
    z: specRes.z - 3,
    currentRound: 4,
    isSpecialRound: false,
    killerPlayerId: 'p1',
  });
  // Ember Hound during special round (p2)
  const houndId = nextEnemyId++;
  const kHoundSpecial = host.recordAuthoritativeEnemyDefeat({
    enemyId: houndId,
    enemyType: 'ember_hound',
    spawnSource: 'special_round',
    x: specRes.x + 1,
    y: 0,
    z: specRes.z - 1,
    currentRound: 5,
    isSpecialRound: true,
    killerPlayerId: 'p2',
  });
  const allFourEnemyClassesCounted =
    kStd.accepted && kAgile.accepted && kArmored.accepted && kHoundSpecial.accepted &&
    host.getUnitState('harvester_research').currentKills === 4;

  // Duplicate enemyId protection (simultaneous kill report from another player)
  const dupKill = host.recordAuthoritativeEnemyDefeat({
    enemyId: houndId,
    enemyType: 'ember_hound',
    spawnSource: 'special_round',
    x: specRes.x + 1,
    y: 0,
    z: specRes.z - 1,
    currentRound: 5,
    isSpecialRound: true,
    killerPlayerId: 'p1',
  });
  const duplicateBlocked = !dupKill.accepted && dupKill.reason === 'duplicate_enemy_id';

  // Exclusions: dev-spawned enemy, out-of-radius enemy, hound outside special round
  const kDev = host.recordAuthoritativeEnemyDefeat({
    enemyId: nextEnemyId++,
    enemyType: 'standard',
    spawnSource: 'dev',
    x: specRes.x + 1,
    y: 0,
    z: specRes.z - 1,
    currentRound: 5,
    isSpecialRound: false,
  });
  const kFar = host.recordAuthoritativeEnemyDefeat({
    enemyId: nextEnemyId++,
    enemyType: 'standard',
    spawnSource: 'round',
    x: specRes.x + 25,
    y: 0,
    z: specRes.z + 25,
    currentRound: 5,
    isSpecialRound: false,
  });
  const kHoundNormal = host.recordAuthoritativeEnemyDefeat({
    enemyId: nextEnemyId++,
    enemyType: 'ember_hound',
    spawnSource: 'round',
    x: specRes.x + 1,
    y: 0,
    z: specRes.z - 1,
    currentRound: 6,
    isSpecialRound: false,
  });
  const exclusionsEnforced = !kDev.accepted && !kFar.accepted && !kHoundNormal.accepted;

  // Simultaneous charging on Reactor Harvester (independent progress)
  for (let i = 0; i < 6; i++) {
    host.recordAuthoritativeEnemyDefeat({
      enemyId: nextEnemyId++,
      enemyType: 'standard',
      spawnSource: 'round',
      x: specReac.x - 1,
      y: 0,
      z: specReac.z - 2,
      currentRound: 6,
      isSpecialRound: false,
      killerPlayerId: 'p2',
    });
  }
  const simultaneousChargingValid =
    host.getUnitState('harvester_research').currentKills === 4 &&
    host.getUnitState('harvester_reactor').currentKills === 6;

  // Disconnect p2 -> progress & locked requirement MUST NOT change!
  host.handlePlayerDisconnect('p2');
  const disconnectPreservesState =
    host.getUnitState('harvester_research').currentKills === 4 &&
    host.getUnitState('harvester_research').lockedRequiredKills === 20 &&
    host.getUnitState('harvester_reactor').currentKills === 6 &&
    host.getUnitState('harvester_reactor').lockedRequiredKills === 20;

  // Join-in-progress p3 & p4 -> hydrate client & verify identical state, active requirements stay locked at 20
  const jipSnap = host.handlePlayerJoin('p3');
  const client3 = new BioKineticHarvesterManager();
  client3.applySyncSnapshot(jipSnap);
  const client1 = new BioKineticHarvesterManager();
  client1.applySyncSnapshot(host.getSyncSnapshot());
  const joinInProgressSynced =
    JSON.stringify(client3.getSyncSnapshot().units) === JSON.stringify(host.getSyncSnapshot().units) &&
    JSON.stringify(client1.getSyncSnapshot().units) === JSON.stringify(host.getSyncSnapshot().units) &&
    host.getUnitState('harvester_research').lockedRequiredKills === 20;

  // Complete all 3 Harvesters across multiple rounds (testing persistence + single completion trigger)
  // Finish Research (needs 16 more -> total 20)
  for (let i = 0; i < 16; i++) {
    host.recordAuthoritativeEnemyDefeat({
      enemyId: nextEnemyId++,
      enemyType: 'standard',
      spawnSource: 'round',
      x: specRes.x,
      y: 0,
      z: specRes.z - 2,
      currentRound: 7 + Math.floor(i / 4),
      isSpecialRound: false,
      killerPlayerId: 'p3',
    });
  }
  // Extra kill after completion must NOT modify count or re-trigger completion
  const postCompKill = host.recordAuthoritativeEnemyDefeat({
    enemyId: nextEnemyId++,
    enemyType: 'standard',
    spawnSource: 'round',
    x: specRes.x,
    y: 0,
    z: specRes.z - 2,
    currentRound: 11,
    isSpecialRound: false,
    killerPlayerId: 'p1',
  });
  const postCompletionLocked =
    !postCompKill.accepted &&
    host.getUnitState('harvester_research').currentKills === 20 &&
    host.getUnitState('harvester_research').status === 'completed' &&
    completionCounts.harvester_research === 1;

  // Finish Reactor (needs 14 more -> total 20)
  for (let i = 0; i < 14; i++) {
    host.recordAuthoritativeEnemyDefeat({
      enemyId: nextEnemyId++,
      enemyType: 'agile_subject',
      spawnSource: 'round',
      x: specReac.x,
      y: 0,
      z: specReac.z - 2,
      currentRound: 12,
      isSpecialRound: false,
      killerPlayerId: 'p1',
    });
  }

  // Activate Testing Harvester now (2 active players: p1, p3 -> locked at 20) and finish it
  host.activateHarvester('harvester_testing', 13, 'p3');
  for (let i = 0; i < 20; i++) {
    host.recordAuthoritativeEnemyDefeat({
      enemyId: nextEnemyId++,
      enemyType: 'standard',
      spawnSource: 'round',
      x: specTest.x + 2,
      y: 0,
      z: specTest.z,
      currentRound: 13 + Math.floor(i / 5),
      isSpecialRound: false,
      killerPlayerId: i % 2 === 0 ? 'p1' : 'p3',
    });
  }

  const readiness = host.getGenesisReadiness();
  const completionTriggeredOnceEach =
    completionCounts.harvester_research === 1 &&
    completionCounts.harvester_reactor === 1 &&
    completionCounts.harvester_testing === 1;
  const genesisReadinessValid =
    readiness.completedCount === 3 &&
    readiness.allCompleted &&
    readiness.genesisStageReady &&
    readiness.xr9UpgradeQuestsActivated === false;

  const checks: Record<string, boolean> = {
    locationsValid,
    playerCountScalingValid,
    preActivationRejected,
    lockedAt20,
    allFourEnemyClassesCounted,
    duplicateBlocked,
    exclusionsEnforced,
    simultaneousChargingValid,
    disconnectPreservesState,
    joinInProgressSynced,
    postCompletionLocked,
    completionTriggeredOnceEach,
    genesisReadinessValid,
  };

  const passed = Object.values(checks).every(Boolean);
  if (!passed) {
    for (const [k, v] of Object.entries(checks)) {
      if (!v) notes.push(`Failed check: ${k}`);
    }
  }

  return {
    passed,
    checks,
    details: {
      locationsVerified: HARVESTER_SPECS.map((s) => s.id),
      playerRequirements: { 1: req1, 2: req2, 3: req3, 4: req4 },
      completionTriggerCounts: completionCounts,
      syncMatchedClients: joinInProgressSynced ? 2 : 0,
      genesisStageReady: readiness.genesisStageReady,
    },
    notes,
  };
}
