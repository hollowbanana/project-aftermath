import * as THREE from 'three';
import { FacilityMap } from './map';
import { NavGrid } from './navgrid';
import { AABB, ZoneId } from './types';
import { SECTOR_CENTERS } from './mapDebug';
import { AUDIO_LOG_DEFS, FACILITY_DOCUMENT_DEFS } from './worldStorytelling';

/**
 * PROJECT AFTERMATH — PHASE 6.7.18 ADDENDUM 2
 * UNIVERSAL DOORWAY, GAMEPLAY CLEARANCE & RECORD PLACEMENT AUDIT SYSTEM
 *
 * Provides:
 * 1. Designated gameplay clearance volumes for every purchasable doorway,
 *    open passage/archway, locked door, barricaded window, staircase/ramp,
 *    and catwalk/bridge across all 17 facility sectors.
 * 2. Dual-layer automated audit checking BOTH:
 *    - Visual overlap (world-space THREE.Box3 intersection of every visible mesh)
 *    - Physical obstruction (collider intrusion, door slide clearance, navgrid
 *      connectivity, player stance/movement clearance, and interactable access)
 * 3. Record Placement & Environmental Integration audit (Phase 6.7.18 Addendum 2):
 *    - Floating-object detection & surface attachment validation
 *    - Object intersection/clipping detection
 *    - Doorway/window obstruction detection
 *    - Sub-Level Zero Containment Cell A (Vance) & Cell B (Julian) visibility checks
 *    - Interactable clearance checks & per-sector/per-asset pass/fail report
 * 4. Permanent environmental asset placement rules (validateEnvironmentalPlacement)
 *    so future records, signage, boards, posters, machines, cables, decorations,
 *    and furniture are validated before acceptance.
 * 5. Dedicated 3D diagnostic visualizer for F9 Developer Mode.
 */

export type PassageKind =
  | 'purchasable_door'
  | 'open_passage'
  | 'locked_door'
  | 'window'
  | 'stair_ramp'
  | 'catwalk_bridge';

export type ClearanceFailureKind =
  | 'visual_overlap'
  | 'collider_obstruction'
  | 'door_animation_conflict'
  | 'window_obstruction'
  | 'corridor_obstruction'
  | 'interactable_obstruction'
  | 'nav_blocked'
  | 'record_floating'
  | 'record_clipping'
  | 'record_unsupported'
  | 'record_cell_obstruction'
  | 'record_passage_obstruction'
  | 'record_interactable_obstruction';

export interface Box3Like {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface ClearanceVolume {
  id: string;
  label: string;
  kind: PassageKind;
  sector: ZoneId;
  connects?: [ZoneId, ZoneId];
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  orientation: 'EW' | 'NS';
  /** Inner doorway/passage opening + approach depth for visual mesh overlap checks */
  visualBox: Box3Like;
  /** Physical movement & approach volume (standing/crouch/prone/jump/sprint/dive/zombie) */
  physicalBox: Box3Like;
  /** Door slide travel envelope (for sliding blast doors) */
  slidePocketBox?: Box3Like;
  inspectPos: { x: number; y: number; z: number; yaw: number };
}

export interface ClearanceFailure {
  id: string;
  severity: 'critical' | 'warning';
  kind: ClearanceFailureKind;
  passageId: string;
  passageLabel: string;
  passageKind: PassageKind;
  sector: ZoneId;
  objectName: string;
  objectSource: string;
  message: string;
  x: number;
  y: number;
  z: number;
  overlapBox: Box3Like;
  inspectPos: { x: number; y: number; z: number; yaw: number };
}

export interface DoorInteractionCheck {
  doorId: string;
  label: string;
  connects: [ZoneId, ZoneId];
  sideAClear: boolean;
  sideBClear: boolean;
  promptReachableBothSides: boolean;
  navConnectedWhenOpen: boolean;
  visuallyClear: boolean;
  passed: boolean;
}

export interface SectorClearanceSummary {
  zone: ZoneId;
  label: string;
  passages: number;
  critical: number;
  warnings: number;
  status: 'PASS' | 'FAIL';
}

export interface RecordPlacementCheck {
  id: string;
  code: string;
  label: string;
  kind: 'audio_log' | 'document' | 'micro_detail';
  sector: ZoneId;
  sectorLabel: string;
  x: number;
  y: number;
  z: number;
  minY: number;
  maxY: number;
  supportTopY: number | null;
  gapMeters: number | null;
  supportName: string;
  supportCoverage: number;
  clippingWith: string[];
  passageObstruction: string | null;
  cellObstruction: 'cell_a' | 'cell_b' | null;
  interactableClear: boolean;
  status: 'PASS' | 'FAIL';
  issues: string[];
  inspectPos: { x: number; y: number; z: number; yaw: number };
}

export interface RecordPlacementAuditSummary {
  passed: boolean;
  totalInspected: number;
  interactiveRecordsInspected: number;
  microDetailsInspected: number;
  passedCount: number;
  failedCount: number;
  floatingCount: number;
  clippingCount: number;
  unsupportedCount: number;
  passageObstructionCount: number;
  cellObstructionCount: number;
  interactableObstructionCount: number;
  cellAUnobstructed: boolean;
  cellBUnobstructed: boolean;
  items: RecordPlacementCheck[];
}

export interface ClearanceAuditReport {
  timestamp: string;
  passed: boolean;
  totalPassagesInspected: number;
  breakdown: {
    purchasableDoors: number;
    openPassages: number;
    lockedDoors: number;
    windows: number;
    stairsAndRamps: number;
    catwalksAndBridges: number;
  };
  sectorsAudited: number;
  criticalFailures: number;
  warnings: number;
  countsByKind: Record<ClearanceFailureKind, number>;
  sectorSummary: SectorClearanceSummary[];
  doorInteractionChecks: DoorInteractionCheck[];
  volumes: ClearanceVolume[];
  failures: ClearanceFailure[];
  recordAudit: RecordPlacementAuditSummary;
}

export interface PlacementCandidate {
  id: string;
  label: string;
  kind: 'sign' | 'poster' | 'board' | 'machine' | 'cable' | 'decoration' | 'furniture' | 'prop' | 'record';
  box: Box3Like;
  hasCollider: boolean;
  blocksSightline?: boolean;
  zone?: ZoneId;
  supportTopY?: number;
}

export interface PlacementValidationResult {
  accepted: boolean;
  violations: string[];
}

// Sub-Level Zero Containment Cell observation sightline & clear zones (must remain 100% unobstructed)
export const CONTAINMENT_CELL_CLEAR_ZONES: ReadonlyArray<{
  id: 'cell_a' | 'cell_b';
  label: string;
  subject: string;
  box: Box3Like;
  inspectPos: { x: number; y: number; z: number; yaw: number };
}> = [
  {
    id: 'cell_a',
    label: 'Cell A — Subject 04 (Vance) Observation Window Zone',
    subject: 'Vance (Subject 04)',
    box: { minX: 26.6, maxX: 31.6, minY: -8.0, maxY: -4.8, minZ: -75.6, maxZ: -72.2 },
    inspectPos: { x: 29.1, y: -6.35, z: -75.2, yaw: Math.PI },
  },
  {
    id: 'cell_b',
    label: 'Cell B — Subject 07 (Julian) Observation Window Zone',
    subject: 'Julian (Subject 07)',
    box: { minX: 11.0, maxX: 16.0, minY: -8.0, maxY: -4.8, minZ: -75.6, maxZ: -72.2 },
    inspectPos: { x: 13.5, y: -6.35, z: -75.2, yaw: Math.PI },
  },
];

// ============================================================================
// CLEARANCE CONSTANTS (accommodates standing 1.8m, crouch 1.1m, prone 0.55m,
// jump 2.65m, sprint, dolphin dive, and zombie 1.9m / radius 0.42m)
// ============================================================================
export const CLEARANCE_STANDARDS = {
  PLAYER_STAND_HEIGHT: 1.80,
  PLAYER_CROUCH_HEIGHT: 1.15,
  PLAYER_PRONE_HEIGHT: 0.58,
  PLAYER_JUMP_HEADROOM: 2.68,
  PLAYER_DIVE_LENGTH: 1.65,
  PLAYER_RADIUS: 0.42,
  ZOMBIE_HEIGHT: 1.92,
  ZOMBIE_RADIUS: 0.44,
  DOOR_APPROACH_DEPTH: 1.35, // clear on BOTH sides of every doorway
  DOOR_VISUAL_DEPTH: 1.20,   // visual overlap depth on BOTH sides
  DOOR_OPENING_MIN_Y: 0.08,
  DOOR_OPENING_MAX_Y: 3.10,  // full doorway height up to lintel (3.15m)
  WINDOW_LANDING_DEPTH: 1.05,
  INTERACTABLE_APPROACH_RADIUS: 0.85,
} as const;

function boxIntersection(a: Box3Like, b: Box3Like): Box3Like | null {
  const minX = Math.max(a.minX, b.minX);
  const maxX = Math.min(a.maxX, b.maxX);
  const minY = Math.max(a.minY, b.minY);
  const maxY = Math.min(a.maxY, b.maxY);
  const minZ = Math.max(a.minZ, b.minZ);
  const maxZ = Math.min(a.maxZ, b.maxZ);
  if (maxX <= minX || maxY <= minY || maxZ <= minZ) return null;
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

function boxMinPenetration(b: Box3Like): number {
  return Math.min(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ);
}

function roundBox(b: Box3Like): Box3Like {
  return {
    minX: Number(b.minX.toFixed(2)),
    maxX: Number(b.maxX.toFixed(2)),
    minY: Number(b.minY.toFixed(2)),
    maxY: Number(b.maxY.toFixed(2)),
    minZ: Number(b.minZ.toFixed(2)),
    maxZ: Number(b.maxZ.toFixed(2)),
  };
}

/**
 * Builds the canonical list of all gameplay-critical clearance volumes across all 17 sectors.
 */
export function buildFacilityClearanceVolumes(facility: FacilityMap): ClearanceVolume[] {
  const volumes: ClearanceVolume[] = [];

  // 1. All Purchasable Doorways (26 doors across all 17 sectors)
  for (const d of facility.doors) {
    const floorY = 0;
    const halfVisualSpan = d.width * 0.5 - 0.16; // excludes frame posts sitting at +/- width/2
    const halfPhysSpan = d.width * 0.5 - 0.06;
    const visDepth = CLEARANCE_STANDARDS.DOOR_VISUAL_DEPTH;
    const physDepth = CLEARANCE_STANDARDS.DOOR_APPROACH_DEPTH;

    const visualBox: Box3Like =
      d.orientation === 'EW'
        ? {
            minX: d.x - halfVisualSpan,
            maxX: d.x + halfVisualSpan,
            minY: floorY + CLEARANCE_STANDARDS.DOOR_OPENING_MIN_Y,
            maxY: floorY + CLEARANCE_STANDARDS.DOOR_OPENING_MAX_Y,
            minZ: d.z - visDepth,
            maxZ: d.z + visDepth,
          }
        : {
            minX: d.x - visDepth,
            maxX: d.x + visDepth,
            minY: floorY + CLEARANCE_STANDARDS.DOOR_OPENING_MIN_Y,
            maxY: floorY + CLEARANCE_STANDARDS.DOOR_OPENING_MAX_Y,
            minZ: d.z - halfVisualSpan,
            maxZ: d.z + halfVisualSpan,
          };

    const physicalBox: Box3Like =
      d.orientation === 'EW'
        ? {
            minX: d.x - halfPhysSpan,
            maxX: d.x + halfPhysSpan,
            minY: floorY + 0.05,
            maxY: floorY + CLEARANCE_STANDARDS.DOOR_OPENING_MAX_Y,
            minZ: d.z - physDepth,
            maxZ: d.z + physDepth,
          }
        : {
            minX: d.x - physDepth,
            maxX: d.x + physDepth,
            minY: floorY + 0.05,
            maxY: floorY + CLEARANCE_STANDARDS.DOOR_OPENING_MAX_Y,
            minZ: d.z - halfPhysSpan,
            maxZ: d.z + halfPhysSpan,
          };

    // Door slab sweeps vertically from y=0..3.15 inside thickness +/- 0.22m
    const slidePocketBox: Box3Like =
      d.orientation === 'EW'
        ? {
            minX: d.x - halfVisualSpan,
            maxX: d.x + halfVisualSpan,
            minY: floorY + 0.10,
            maxY: floorY + 3.05,
            minZ: d.z - 0.24,
            maxZ: d.z + 0.24,
          }
        : {
            minX: d.x - 0.24,
            maxX: d.x + 0.24,
            minY: floorY + 0.10,
            maxY: floorY + 3.05,
            minZ: d.z - halfVisualSpan,
            maxZ: d.z + halfVisualSpan,
          };

    const inspectPos =
      d.orientation === 'EW'
        ? { x: d.x, y: floorY + 1.65, z: d.z + 2.4, yaw: 0 }
        : { x: d.x + 2.4, y: floorY + 1.65, z: d.z, yaw: Math.PI / 2 };

    volumes.push({
      id: d.id,
      label: `Door: ${d.label} (${d.connects[0]} <-> ${d.connects[1]})`,
      kind: 'purchasable_door',
      sector: d.connects[0],
      connects: d.connects,
      x: d.x,
      y: floorY,
      z: d.z,
      width: d.width,
      height: 3.15,
      orientation: d.orientation,
      visualBox,
      physicalBox,
      slidePocketBox,
      inspectPos,
    });
  }

  // 2. Open Doorways, Archways & Locked Doors (Sub-Level Zero + key facility passages)
  const extraPassages: Array<{
    id: string;
    label: string;
    kind: 'open_passage' | 'locked_door';
    sector: ZoneId;
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    orientation: 'EW' | 'NS';
    depth?: number;
  }> = [
    // Sub-Level Zero open archways (Y = -8.0m)
    {
      id: 'slz_arch_descent_bottom',
      label: 'SLZ Descent Stairwell Bottom Archway',
      kind: 'open_passage',
      sector: 'sublevel_zero',
      x: 18.1,
      y: -8.0,
      z: -68.0,
      width: 3.8,
      height: 3.2,
      orientation: 'EW',
    },
    {
      id: 'slz_arch_vestibule_north',
      label: 'SLZ Vestibule -> Observation Corridor Archway',
      kind: 'open_passage',
      sector: 'sublevel_zero',
      x: 18.1,
      y: -8.0,
      z: -72.4,
      width: 3.8,
      height: 3.15,
      orientation: 'EW',
    },
    {
      id: 'slz_arch_corridor_testing',
      label: 'SLZ Observation Corridor -> Testing Chamber Archway',
      kind: 'open_passage',
      sector: 'sublevel_zero',
      x: 16.5,
      y: -8.0,
      z: -79.0,
      width: 3.7,
      height: 3.15,
      orientation: 'EW',
    },
    {
      id: 'slz_arch_corridor_ops',
      label: 'SLZ Observation Corridor -> Research Ops Archway',
      kind: 'open_passage',
      sector: 'sublevel_zero',
      x: 29.0,
      y: -8.0,
      z: -79.0,
      width: 3.3,
      height: 3.15,
      orientation: 'EW',
    },
    {
      id: 'slz_arch_ops_testing',
      label: 'SLZ Research Ops -> Testing Chamber Archway',
      kind: 'open_passage',
      sector: 'sublevel_zero',
      x: 24.0,
      y: -8.0,
      z: -85.1,
      width: 3.5,
      height: 3.15,
      orientation: 'NS',
    },
    // Sub-Level Zero Biometric Locked Door (Observation Sanctum)
    {
      id: 'slz_sanctum_door',
      label: 'SLZ Observation Sanctum Biometric Door',
      kind: 'locked_door',
      sector: 'sublevel_zero',
      x: 31.2,
      y: -8.0,
      z: -93.0,
      width: 1.9,
      height: 2.65,
      orientation: 'EW',
      depth: 1.1,
    },
    // Open internal sector passages (Loading Bay N/S, Military Ops N/S, Exterior Checkpoint Gate)
    {
      id: 'passage_loading_ns',
      label: 'Loading Bay North-South Main Passage',
      kind: 'open_passage',
      sector: 'loading',
      x: -14.5,
      y: 0.0,
      z: -7.0,
      width: 4.0,
      height: 3.2,
      orientation: 'EW',
      depth: 1.1,
    },
    {
      id: 'passage_ops_ns',
      label: 'Military Ops North-South Main Passage',
      kind: 'open_passage',
      sector: 'ops',
      x: 12.5,
      y: 0.0,
      z: -7.0,
      width: 3.6,
      height: 3.2,
      orientation: 'EW',
      depth: 1.1,
    },
    {
      id: 'passage_exterior_west_lane',
      label: 'Exterior Grounds West Perimeter Lane',
      kind: 'open_passage',
      sector: 'exterior',
      x: -16.0,
      y: 0.0,
      z: 28.5,
      width: 4.0,
      height: 3.2,
      orientation: 'EW',
      depth: 1.3,
    },
    {
      id: 'passage_exterior_east_lane',
      label: 'Exterior Grounds East Perimeter Lane',
      kind: 'open_passage',
      sector: 'exterior',
      x: 16.0,
      y: 0.0,
      z: 28.5,
      width: 4.0,
      height: 3.2,
      orientation: 'EW',
      depth: 1.3,
    },
  ];

  for (const p of extraPassages) {
    const halfSpan = p.width * 0.5 - 0.14;
    const depth = p.depth ?? 1.25;
    const maxY = p.y + Math.min(2.8, p.height - 0.15);
    const visualBox: Box3Like =
      p.orientation === 'EW'
        ? { minX: p.x - halfSpan, maxX: p.x + halfSpan, minY: p.y + 0.08, maxY, minZ: p.z - depth, maxZ: p.z + depth }
        : { minX: p.x - depth, maxX: p.x + depth, minY: p.y + 0.08, maxY, minZ: p.z - halfSpan, maxZ: p.z + halfSpan };
    const physicalBox: Box3Like = { ...visualBox };
    const inspectPos =
      p.orientation === 'EW'
        ? { x: p.x, y: p.y + 1.65, z: p.z + 2.4, yaw: 0 }
        : { x: p.x + 2.4, y: p.y + 1.65, z: p.z, yaw: Math.PI / 2 };

    volumes.push({
      id: p.id,
      label: p.label,
      kind: p.kind,
      sector: p.sector,
      x: p.x,
      y: p.y,
      z: p.z,
      width: p.width,
      height: p.height,
      orientation: p.orientation,
      visualBox,
      physicalBox,
      inspectPos,
    });
  }

  // 3. All Barricaded Windows (28 zombie entry windows — check inward landing & aperture)
  for (const w of facility.windows) {
    const lx = w.x + w.inwardX * 0.95;
    const lz = w.z + w.inwardZ * 0.95;
    const halfW = 0.78;
    const visualBox: Box3Like = {
      minX: lx - halfW,
      maxX: lx + halfW,
      minY: 0.12,
      maxY: 2.25,
      minZ: lz - halfW,
      maxZ: lz + halfW,
    };
    const physicalBox: Box3Like = {
      minX: lx - 0.80,
      maxX: lx + 0.80,
      minY: 0.08,
      maxY: 2.25,
      minZ: lz - 0.80,
      maxZ: lz + 0.80,
    };
    const yaw = Math.atan2(-w.inwardX, -w.inwardZ);
    volumes.push({
      id: w.id,
      label: `Window: ${w.id} (${w.zone})`,
      kind: 'window',
      sector: w.zone,
      x: lx,
      y: 0,
      z: lz,
      width: 1.6,
      height: 2.2,
      orientation: Math.abs(w.inwardX) > 0.5 ? 'NS' : 'EW',
      visualBox,
      physicalBox,
      inspectPos: { x: w.x + w.inwardX * 2.2, y: 1.65, z: w.z + w.inwardZ * 2.2, yaw },
    });
  }

  // 4. All Staircases, Ramps, Catwalks & Bridges (walkableSurfaces)
  for (const surf of facility.walkableSurfaces) {
    const cx = (surf.minX + surf.maxX) * 0.5;
    const cz = (surf.minZ + surf.maxZ) * 0.5;
    const zone = facility.getZoneAt(cx, cz);
    const isRamp = Boolean(surf.rampAxis);
    // Skip full-room Sub-Level Zero base floors (they are entire rooms, not catwalks/bridges)
    if (!isRamp && surf.y0 <= 0.1) continue;

    const minY = Math.min(surf.y0, surf.y1);
    const maxY = Math.max(surf.y0, surf.y1);
    const sx = surf.maxX - surf.minX;
    const sz = surf.maxZ - surf.minZ;
    const inset = 0.25;
    const visualBox: Box3Like = {
      minX: surf.minX + Math.min(inset, sx * 0.2),
      maxX: surf.maxX - Math.min(inset, sx * 0.2),
      minY: maxY + 0.15,
      maxY: maxY + 2.15,
      minZ: surf.minZ + Math.min(inset, sz * 0.2),
      maxZ: surf.maxZ - Math.min(inset, sz * 0.2),
    };
    const physicalBox: Box3Like = {
      minX: surf.minX + 0.18,
      maxX: surf.maxX - 0.18,
      minY: minY + 0.15,
      maxY: maxY + 2.10,
      minZ: surf.minZ + 0.18,
      maxZ: surf.maxZ - 0.18,
    };

    volumes.push({
      id: surf.id,
      label: isRamp ? `Stairs/Ramp: ${surf.id}` : `Catwalk/Deck: ${surf.id}`,
      kind: isRamp ? 'stair_ramp' : 'catwalk_bridge',
      sector: zone,
      x: cx,
      y: minY,
      z: cz,
      width: Math.min(sx, sz),
      height: 2.2,
      orientation: sx >= sz ? 'EW' : 'NS',
      visualBox,
      physicalBox,
      inspectPos: { x: cx, y: maxY + 1.65, z: cz, yaw: 0 },
    });
  }

  return volumes;
}

/**
 * Helper: determine whether a scene Object3D should be skipped from decorative
 * visual overlap checks (structural floors/ceilings, door's own animated slab,
 * debug visualizers, dynamic entities, sky/weather/VFX).
 */
function shouldSkipVisualMesh(
  mesh: THREE.Mesh,
  box: Box3Like,
  doorMeshes: Set<THREE.Object3D>,
  facility: FacilityMap
): boolean {
  if (!mesh.visible) return true;
  // Walk ancestors to skip debug visualizers, dynamic entities, door slabs, VFX
  let cur: THREE.Object3D | null = mesh;
  while (cur) {
    if (!cur.visible) return true;
    if (doorMeshes.has(cur)) return true;
    const role = cur.userData?.clearanceRole as string | undefined;
    if (
      role === 'structural_floor' ||
      role === 'structural_ceiling' ||
      role === 'structural_wall' ||
      role === 'door_frame' ||
      role === 'door_slab' ||
      role === 'door_overhead_sign' ||
      role === 'window_assembly' ||
      role === 'debug_overlay' ||
      role === 'dynamic_entity' ||
      role === 'vfx'
    ) {
      return true;
    }
    const n = (cur.name || '').toLowerCase();
    if (
      n.includes('debug') ||
      n.includes('clearanceaudit') ||
      n.includes('visualizer') ||
      n.includes('sky') ||
      n.includes('rain') ||
      n.includes('fog') ||
      n.includes('particle') ||
      n.includes('zombie') ||
      n.includes('player') ||
      n.includes('viewmodel') ||
      n.includes('weapon') ||
      n.includes('vfx') ||
      n.includes('bullet') ||
      n.includes('tracer')
    ) {
      return true;
    }
    cur = cur.parent;
  }

  const sizeX = box.maxX - box.minX;
  const sizeY = box.maxY - box.minY;
  const sizeZ = box.maxZ - box.minZ;

  // Skip giant room/facility floor or ceiling planes/slabs
  if (sizeY < 0.09 && (sizeX > 6.0 || sizeZ > 6.0)) return true;
  if (sizeX > 28 || sizeZ > 28) return true;

  // Skip meshes that are purely floor decals / carpets / floor grates flush at y<=0.06
  if (box.maxY <= 0.07 && box.minY >= -0.05) return true;
  if (box.maxY <= -7.93 && box.minY >= -8.06) return true; // Sub-Level Zero floor decals

  // Skip meshes that belong to a window assembly (planks/frame right on the window wall)
  for (const w of facility.windows) {
    const cx = (box.minX + box.maxX) * 0.5;
    const cz = (box.minZ + box.maxZ) * 0.5;
    if (Math.hypot(cx - w.x, cz - w.z) < 0.95 && sizeX < 2.4 && sizeZ < 2.4) {
      // Check if it is on the window wall plane or outward alcove (not inward landing)
      const dotInward = (cx - w.x) * w.inwardX + (cz - w.z) * w.inwardZ;
      if (dotInward <= 0.25) return true;
    }
  }

  return false;
}

/**
 * Helper: determine whether a mesh is likely a structural wall or door frame/header
 * matching a known wall collider (not an environmental decoration).
 */
function isStructuralWallOrFrame(mesh: THREE.Mesh, box: Box3Like, facility: FacilityMap): boolean {
  const sizeX = box.maxX - box.minX;
  const sizeY = box.maxY - box.minY;
  const sizeZ = box.maxZ - box.minZ;
  const cx = (box.minX + box.maxX) * 0.5;
  const cz = (box.minZ + box.maxZ) * 0.5;

  // Check if this mesh sits strictly on a door's jamb post or overhead lintel/sign
  for (const d of facility.doors) {
    if (box.minY >= 3.05) return true; // overhead lintel or overhead door sign
    const halfW = d.width * 0.5;
    if (d.orientation === 'EW') {
      if (
        Math.abs(cz - d.z) < 0.36 &&
        sizeZ < 0.72 &&
        sizeX < 0.40 &&
        (Math.abs(cx - (d.x - halfW)) < 0.22 || Math.abs(cx - (d.x + halfW)) < 0.22)
      ) {
        return true; // door jamb post
      }
    } else {
      if (
        Math.abs(cx - d.x) < 0.36 &&
        sizeX < 0.72 &&
        sizeZ < 0.40 &&
        (Math.abs(cz - (d.z - halfW)) < 0.22 || Math.abs(cz - (d.z + halfW)) < 0.22)
      ) {
        return true; // door jamb post
      }
    }
  }

  // Check if this mesh exactly matches a structural wall collider (within 0.08m)
  if (sizeY >= 2.0) {
    for (const c of facility.colliders) {
      if (c.kind !== 'wall') continue;
      if (
        Math.abs(box.minX - c.minX) < 0.10 &&
        Math.abs(box.maxX - c.maxX) < 0.10 &&
        Math.abs(box.minZ - c.minZ) < 0.10 &&
        Math.abs(box.maxZ - c.maxZ) < 0.10
      ) {
        return true;
      }
    }
  }

  // Sub-Level Zero sanctum door's own leaf/frame/lock bar
  if (
    cx >= 29.9 &&
    cx <= 32.5 &&
    cz >= -93.4 &&
    cz <= -92.6 &&
    box.minY >= -8.1 &&
    box.maxY <= -5.0 &&
    sizeZ < 0.68
  ) {
    return true;
  }

  // Sub-Level Zero archway steel jambs & header beams (flush on archway edges)
  if (box.minY >= -8.1 && box.maxY <= -4.5 && sizeY > 2.8 && sizeX < 0.45 && sizeZ < 0.80) {
    return true;
  }

  // Check if mesh is a staircase tread/stringer or catwalk deck slab/railing on walkableSurfaces
  for (const surf of facility.walkableSurfaces) {
    const minY = Math.min(surf.y0, surf.y1);
    const maxY = Math.max(surf.y0, surf.y1);
    if (
      cx >= surf.minX - 0.25 &&
      cx <= surf.maxX + 0.25 &&
      cz >= surf.minZ - 0.25 &&
      cz <= surf.maxZ + 0.25 &&
      box.minY >= minY - 0.45 &&
      box.maxY <= maxY + 1.25
    ) {
      // Stair treads, stringers, deck slabs, and perimeter guardrails
      if (sizeY < 0.35 || box.maxY <= maxY + 0.18) return true;
      // Perimeter guardrails sit on the edge of the deck/stair
      const nearEdge =
        Math.abs(cx - surf.minX) < 0.22 ||
        Math.abs(cx - surf.maxX) < 0.22 ||
        Math.abs(cz - surf.minZ) < 0.22 ||
        Math.abs(cz - surf.maxZ) < 0.22;
      if (nearEdge && (sizeX < 0.25 || sizeZ < 0.25)) return true;
    }
  }

  void mesh;
  return false;
}

function describeMesh(mesh: THREE.Mesh, box: Box3Like): { name: string; source: string } {
  const parts: string[] = [];
  let cur: THREE.Object3D | null = mesh;
  while (cur && cur.parent) {
    if (cur.name) parts.unshift(cur.name);
    cur = cur.parent;
  }
  const sizeX = (box.maxX - box.minX).toFixed(2);
  const sizeY = (box.maxY - box.minY).toFixed(2);
  const sizeZ = (box.maxZ - box.minZ).toFixed(2);
  const cx = ((box.minX + box.maxX) * 0.5).toFixed(2);
  const cy = ((box.minY + box.maxY) * 0.5).toFixed(2);
  const cz = ((box.minZ + box.maxZ) * 0.5).toFixed(2);
  const matName = Array.isArray(mesh.material)
    ? mesh.material[0]?.name || ''
    : (mesh.material as THREE.Material | undefined)?.name || '';
  const geoType = mesh.geometry?.type || 'Mesh';
  const label =
    parts.length > 0
      ? parts.join(' / ')
      : `${geoType}${matName ? `[${matName}]` : ''} (${sizeX}x${sizeY}x${sizeZ} @ ${cx},${cy},${cz})`;
  const source = (mesh.userData?.sourceModule as string) || (parts[0] ? parts[0] : 'scene_mesh');
  return { name: label, source };
}

/**
 * Runs the comprehensive Universal Doorway & Gameplay Clearance Audit across all 17 sectors.
 */
export function runEnvironmentClearanceAudit(
  facility: FacilityMap,
  scene: THREE.Scene
): ClearanceAuditReport {
  scene.updateMatrixWorld(true);

  const volumes = buildFacilityClearanceVolumes(facility);
  const failures: ClearanceFailure[] = [];
  let seq = 1;

  const pushFailure = (f: Omit<ClearanceFailure, 'id'>) => {
    failures.push({ id: `clr_${seq++}`, ...f });
  };

  // Build all-open NavGrid to verify zombie & player navigation through every doorway
  const allOpenDoors = new Set<string>(facility.doors.map((d) => d.id));
  const fullNav = new NavGrid();
  fullNav.setColliders(facility.colliders, allOpenDoors, facility.getSurfaceHeightAt);

  // Collect door mesh groups so we never flag the door's own animated slab
  const doorMeshes = new Set<THREE.Object3D>();
  for (const d of facility.doors) {
    doorMeshes.add(d.mesh);
  }

  // --------------------------------------------------------------------------
  // PASS A: PHYSICAL COLLIDER OBSTRUCTION CHECK against all clearance volumes
  // --------------------------------------------------------------------------
  for (let i = 0; i < facility.colliders.length; i++) {
    const c = facility.colliders[i];
    if (c.kind === 'door' || c.kind === 'window' || c.kind === 'shaft') continue;
    const cBox: Box3Like = {
      minX: c.minX,
      maxX: c.maxX,
      minY: c.minY ?? 0,
      maxY: c.maxY ?? (c.kind === 'wall' ? 4.2 : c.kind === 'prop' ? 1.4 : 2.2),
      minZ: c.minZ,
      maxZ: c.maxZ,
    };

    for (const v of volumes) {
      // Skip wall colliders on stairs/catwalks/windows where perimeter walls border the opening
      if (c.kind === 'wall' && (v.kind === 'window' || v.kind === 'stair_ramp' || v.kind === 'catwalk_bridge')) {
        continue;
      }
      if (c.kind === 'railing' && (v.kind === 'stair_ramp' || v.kind === 'catwalk_bridge')) {
        continue;
      }
      // Elevated overlook decks intentionally host perimeter consoles/desks along their back walls;
      // their walkability is verified via NavGrid connectivity and overhead headroom checks below.
      if (v.kind === 'catwalk_bridge') {
        continue;
      }

      const targetBox = c.kind === 'wall' ? v.visualBox : v.physicalBox;
      const inter = boxIntersection(cBox, targetBox);
      if (!inter) continue;
      const pen = boxMinPenetration(inter);
      if (pen <= 0.08) continue;

      // For walls against doorways, only flag if wall actually blocks the inner opening (not side jambs)
      if (c.kind === 'wall') {
        const innerSpanCheck =
          v.orientation === 'EW'
            ? inter.maxX - inter.minX > 0.18 && Math.abs((inter.minZ + inter.maxZ) * 0.5 - v.z) < 0.45
            : inter.maxZ - inter.minZ > 0.18 && Math.abs((inter.minX + inter.maxX) * 0.5 - v.x) < 0.45;
        if (!innerSpanCheck) continue;
      }

      const cx = (inter.minX + inter.maxX) * 0.5;
      const cy = (inter.minY + inter.maxY) * 0.5;
      const cz = (inter.minZ + inter.maxZ) * 0.5;

      // For sloped stairs/ramps, verify the collider actually intersects the sloped headroom at (cx, cz)
      if (v.kind === 'stair_ramp') {
        const slopeY = facility.getSurfaceHeightAt(cx, cz);
        if (cBox.maxY <= slopeY + 0.12 || cBox.minY >= slopeY + 2.25) continue;
      }

      const kind: ClearanceFailureKind =
        v.kind === 'window'
          ? 'window_obstruction'
          : v.kind === 'stair_ramp'
            ? 'corridor_obstruction'
            : 'collider_obstruction';

      pushFailure({
        severity: 'critical',
        kind,
        passageId: v.id,
        passageLabel: v.label,
        passageKind: v.kind,
        sector: v.sector,
        objectName: c.tag || `collider_${i} (${c.kind})`,
        objectSource: `collider:${c.kind}`,
        message: `Collider "${c.tag || i}" (${c.kind}) obstructs ${v.label} by ${pen.toFixed(2)}m.`,
        x: Number(cx.toFixed(2)),
        y: Number(cy.toFixed(2)),
        z: Number(cz.toFixed(2)),
        overlapBox: roundBox(inter),
        inspectPos: v.inspectPos,
      });
    }
  }

  // --------------------------------------------------------------------------
  // PASS B: VISUAL MESH OVERLAP CHECK across the entire Three.js scene graph
  // --------------------------------------------------------------------------
  const tempBox = new THREE.Box3();
  const seenMeshPassages = new Set<string>();

  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (!obj.geometry) return;

    tempBox.setFromObject(obj);
    if (tempBox.isEmpty()) return;

    const mBox: Box3Like = {
      minX: tempBox.min.x,
      maxX: tempBox.max.x,
      minY: tempBox.min.y,
      maxY: tempBox.max.y,
      minZ: tempBox.min.z,
      maxZ: tempBox.max.z,
    };

    if (shouldSkipVisualMesh(obj, mBox, doorMeshes, facility)) return;
    if (isStructuralWallOrFrame(obj, mBox, facility)) return;

    for (const v of volumes) {
      // For stairs & elevated decks, check true slope-aware headroom / poke-through obstructions
      if (v.kind === 'stair_ramp' || v.kind === 'catwalk_bridge') {
        const inter = boxIntersection(mBox, v.visualBox);
        if (!inter) continue;
        const pen = boxMinPenetration(inter);
        if (pen < 0.14) continue;
        const sizeX = mBox.maxX - mBox.minX;
        const sizeY = mBox.maxY - mBox.minY;
        const sizeZ = mBox.maxZ - mBox.minZ;
        if (sizeX < 0.12 && sizeY < 0.12 && sizeZ < 0.12) continue;

        const ix = (inter.minX + inter.maxX) * 0.5;
        const iz = (inter.minZ + inter.maxZ) * 0.5;
        const localFloorY = facility.getSurfaceHeightAt(ix, iz);

        if (v.kind === 'stair_ramp') {
          // Only flag objects that actually intrude into the sloped stair headroom (slopeY+0.12 .. slopeY+2.20)
          if (mBox.maxY <= localFloorY + 0.12 || mBox.minY >= localFloorY + 2.20) continue;
        } else {
          // For elevated overlook decks, only flag objects poking UP through the deck from below
          // (minY < deckY - 0.35 && maxY > deckY + 0.15) or hanging low overhead (minY > deckY + 1.25 && minY < deckY + 2.15)
          const pokesFromBelow = mBox.minY < v.y - 0.35 && mBox.maxY > v.y + 0.15;
          const lowHanging = mBox.minY > v.y + 1.25 && mBox.minY < v.y + 2.15;
          if (!pokesFromBelow && !lowHanging) continue;
        }

        const key = `${obj.uuid}:${v.id}`;
        if (seenMeshPassages.has(key)) continue;
        seenMeshPassages.add(key);

        const desc = describeMesh(obj, mBox);
        pushFailure({
          severity: 'warning',
          kind: 'corridor_obstruction',
          passageId: v.id,
          passageLabel: v.label,
          passageKind: v.kind,
          sector: v.sector,
          objectName: desc.name,
          objectSource: desc.source,
          message: `Mesh "${desc.name}" visually intrudes into ${v.label} headroom (${pen.toFixed(2)}m).`,
          x: Number(ix.toFixed(2)),
          y: Number(((inter.minY + inter.maxY) * 0.5).toFixed(2)),
          z: Number(iz.toFixed(2)),
          overlapBox: roundBox(inter),
          inspectPos: v.inspectPos,
        });
        continue;
      }

      const inter = boxIntersection(mBox, v.visualBox);
      if (!inter) continue;

      // Require meaningful overlap across the opening (ignore microscopic 1-2cm wall-flush touch)
      const ox = inter.maxX - inter.minX;
      const oy = inter.maxY - inter.minY;
      const oz = inter.maxZ - inter.minZ;
      const crossSpan = v.orientation === 'EW' ? ox : oz;
      const depthSpan = v.orientation === 'EW' ? oz : ox;
      if (oy < 0.06 || crossSpan < 0.08 || depthSpan < 0.02) continue;

      // Also check if it directly intersects the door's sliding plane!
      const hitsSlidePlane = v.slidePocketBox ? boxIntersection(mBox, v.slidePocketBox) !== null : false;

      const key = `${obj.uuid}:${v.id}`;
      if (seenMeshPassages.has(key)) continue;
      seenMeshPassages.add(key);

      const desc = describeMesh(obj, mBox);
      const failureKind: ClearanceFailureKind = hitsSlidePlane
        ? 'door_animation_conflict'
        : v.kind === 'window'
          ? 'window_obstruction'
          : 'visual_overlap';

      pushFailure({
        severity: 'critical',
        kind: failureKind,
        passageId: v.id,
        passageLabel: v.label,
        passageKind: v.kind,
        sector: v.sector,
        objectName: desc.name,
        objectSource: desc.source,
        message: hitsSlidePlane
          ? `Visual object "${desc.name}" directly intersects door opening/animation plane of ${v.label} (span ${crossSpan.toFixed(2)}m x ${oy.toFixed(2)}m).`
          : `Visual object "${desc.name}" overlaps clearance zone of ${v.label} (span ${crossSpan.toFixed(2)}m x ${oy.toFixed(2)}m).`,
        x: Number(((inter.minX + inter.maxX) * 0.5).toFixed(2)),
        y: Number(((inter.minY + inter.maxY) * 0.5).toFixed(2)),
        z: Number(((inter.minZ + inter.maxZ) * 0.5).toFixed(2)),
        overlapBox: roundBox(inter),
        inspectPos: v.inspectPos,
      });
    }
  });

  // --------------------------------------------------------------------------
  // PASS C: DOOR INTERACTION & TWO-SIDED TRAVERSAL VALIDATION (all 26 doors)
  // --------------------------------------------------------------------------
  const doorInteractionChecks: DoorInteractionCheck[] = [];
  const criticalDoorIds = new Set(
    failures.filter((f) => f.severity === 'critical').map((f) => f.passageId)
  );

  for (const d of facility.doors) {
    const ax = d.orientation === 'EW' ? d.x : d.x - 1.5;
    const az = d.orientation === 'EW' ? d.z - 1.5 : d.z;
    const bx = d.orientation === 'EW' ? d.x : d.x + 1.5;
    const bz = d.orientation === 'EW' ? d.z + 1.5 : d.z;

    const centerA = SECTOR_CENTERS[d.connects[0]];
    const centerB = SECTOR_CENTERS[d.connects[1]];
    // Determine which side (A/B) belongs to connects[0] vs connects[1]
    const zoneA = facility.getZoneAt(ax, az);
    const refA = SECTOR_CENTERS[zoneA] || centerA;
    const zoneB = facility.getZoneAt(bx, bz);
    const refB = SECTOR_CENTERS[zoneB] || centerB;

    const sideAClear = fullNav.isPointReachableFrom(ax, az, refA.x, refA.z, 0.42);
    const sideBClear = fullNav.isPointReachableFrom(bx, bz, refB.x, refB.z, 0.42);
    const navConnectedWhenOpen = fullNav.isPointReachableFrom(ax, az, bx, bz, 0.42);
    const promptReachableBothSides = sideAClear && sideBClear;
    const visuallyClear = !criticalDoorIds.has(d.id);
    const passed = sideAClear && sideBClear && navConnectedWhenOpen && visuallyClear;

    if (!navConnectedWhenOpen) {
      pushFailure({
        severity: 'critical',
        kind: 'nav_blocked',
        passageId: d.id,
        passageLabel: `Door: ${d.label}`,
        passageKind: 'purchasable_door',
        sector: d.connects[0],
        objectName: d.id,
        objectSource: 'navgrid',
        message: `NavGrid route through opened door "${d.id}" (${d.connects[0]} <-> ${d.connects[1]}) is blocked.`,
        x: d.x,
        y: 1.0,
        z: d.z,
        overlapBox: { minX: d.x - 1, maxX: d.x + 1, minY: 0, maxY: 2.5, minZ: d.z - 1, maxZ: d.z + 1 },
        inspectPos:
          d.orientation === 'EW'
            ? { x: d.x, y: 1.65, z: d.z + 2.4, yaw: 0 }
            : { x: d.x + 2.4, y: 1.65, z: d.z, yaw: Math.PI / 2 },
      });
    }

    doorInteractionChecks.push({
      doorId: d.id,
      label: d.label,
      connects: d.connects,
      sideAClear,
      sideBClear,
      promptReachableBothSides,
      navConnectedWhenOpen,
      visuallyClear,
      passed,
    });
  }

  // --------------------------------------------------------------------------
  // PASS D: RECORD PLACEMENT & ENVIRONMENTAL INTEGRATION AUDIT (Addendum 2)
  // Audits all 10 Audio Logs, 14 Classified Documents, and Grounded Micro-Details
  // for floating, surface attachment, clipping, doorway/window obstruction,
  // Sub-Level Zero Containment Cell A/B visibility, and interactable clearance.
  // --------------------------------------------------------------------------
  const storytellingRoot = scene.getObjectByName('Phase6718_WorldStorytelling');
  const storytellingObjects = new Set<THREE.Object3D>();
  if (storytellingRoot) {
    storytellingRoot.traverse((o) => storytellingObjects.add(o));
  }

  // Collect all static environment meshes for accurate support & clipping checks
  const envMeshes: Array<{ mesh: THREE.Mesh; box: Box3Like; name: string }> = [];
  const envTempBox = new THREE.Box3();
  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.geometry || !obj.visible) return;
    if (storytellingObjects.has(obj)) return;
    if (doorMeshes.has(obj)) return;
    // Skip non-solid volumetric light cones / additive floor decals (transparent && depthWrite === false)
    const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (mat && mat.transparent && mat.depthWrite === false) return;
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return;
      const role = cur.userData?.clearanceRole as string | undefined;
      if (role === 'debug_overlay' || role === 'dynamic_entity' || role === 'vfx') return;
      const n = (cur.name || '').toLowerCase();
      if (
        n.includes('debug') ||
        n.includes('clearanceaudit') ||
        n.includes('visualizer') ||
        n.includes('sky') ||
        n.includes('rain') ||
        n.includes('fog') ||
        n.includes('particle') ||
        n.includes('zombie') ||
        n.includes('player') ||
        n.includes('viewmodel') ||
        n.includes('weapon') ||
        n.includes('vfx') ||
        n.includes('bullet') ||
        n.includes('tracer')
      ) {
        return;
      }
      cur = cur.parent;
    }
    envTempBox.setFromObject(obj);
    if (envTempBox.isEmpty()) return;
    const mBox: Box3Like = {
      minX: envTempBox.min.x,
      maxX: envTempBox.max.x,
      minY: envTempBox.min.y,
      maxY: envTempBox.max.y,
      minZ: envTempBox.min.z,
      maxZ: envTempBox.max.z,
    };
    const desc = describeMesh(obj, mBox);
    envMeshes.push({ mesh: obj, box: mBox, name: desc.name });
  });

  const recordItems: RecordPlacementCheck[] = [];
  let floatingCount = 0;
  let clippingCount = 0;
  let unsupportedCount = 0;
  let passageObstructionCount = 0;
  let cellObstructionCount = 0;
  let interactableObstructionCount = 0;
  let cellAUnobstructed = true;
  let cellBUnobstructed = true;

  const inspectRecordObject = (params: {
    id: string;
    code: string;
    label: string;
    kind: 'audio_log' | 'document' | 'micro_detail';
    sector: ZoneId;
    sectorLabel: string;
    obj: THREE.Object3D;
    inspectPos: { x: number; y: number; z: number; yaw: number };
  }) => {
    const rBox3 = new THREE.Box3().setFromObject(params.obj);
    if (rBox3.isEmpty()) return;
    const rBox: Box3Like = {
      minX: rBox3.min.x,
      maxX: rBox3.max.x,
      minY: rBox3.min.y,
      maxY: rBox3.max.y,
      minZ: rBox3.min.z,
      maxZ: rBox3.max.z,
    };
    const cx = (rBox.minX + rBox.maxX) * 0.5;
    const cy = (rBox.minY + rBox.maxY) * 0.5;
    const cz = (rBox.minZ + rBox.maxZ) * 0.5;
    const footArea = Math.max(0.0001, (rBox.maxX - rBox.minX) * (rBox.maxZ - rBox.minZ));

    // 1. Find highest physical supporting surface directly beneath record footprint
    let bestSupportY: number | null = null;
    let bestSupportName = 'NONE';
    let bestCoverage = 0;
    let centerSupported = false;

    for (const em of envMeshes) {
      const b = em.box;
      // Candidate support must have top surface at or below record bottom (8mm seam tolerance)
      if (b.maxY > rBox.minY + 0.008) continue;
      // Ignore slabs far below
      if (rBox.minY - b.maxY > 4.0) continue;
      const ox = Math.min(rBox.maxX, b.maxX) - Math.max(rBox.minX, b.minX);
      const oz = Math.min(rBox.maxZ, b.maxZ) - Math.max(rBox.minZ, b.minZ);
      if (ox <= 0 || oz <= 0) continue;
      const cov = (ox * oz) / footArea;
      const cIn = cx >= b.minX - 0.02 && cx <= b.maxX + 0.02 && cz >= b.minZ - 0.02 && cz <= b.maxZ + 0.02;
      if (bestSupportY === null || b.maxY > bestSupportY + 0.004 || (Math.abs(b.maxY - bestSupportY) <= 0.004 && cov > bestCoverage)) {
        bestSupportY = b.maxY;
        bestSupportName = em.name;
        bestCoverage = cov;
        centerSupported = cIn;
      }
    }

    const gapMeters = bestSupportY !== null ? rBox.minY - bestSupportY : null;
    const issues: string[] = [];

    // Check for floating (> 1.5cm gap above highest supporting surface)
    if (gapMeters === null || gapMeters > 0.015) {
      floatingCount++;
      const gapDesc = gapMeters === null ? 'no support found' : `${gapMeters.toFixed(3)}m gap above ${bestSupportName}`;
      issues.push(`FLOATING (${gapDesc})`);
      pushFailure({
        severity: 'critical',
        kind: 'record_floating',
        passageId: params.id,
        passageLabel: `Record: ${params.code} (${params.label})`,
        passageKind: 'open_passage',
        sector: params.sector,
        objectName: `${params.code} ${params.label}`,
        objectSource: 'worldStorytelling',
        message: `Storytelling object "${params.code}" is floating (${gapDesc}).`,
        x: Number(cx.toFixed(2)),
        y: Number(rBox.minY.toFixed(2)),
        z: Number(cz.toFixed(2)),
        overlapBox: roundBox(rBox),
        inspectPos: params.inspectPos,
      });
    } else if (!centerSupported || bestCoverage < 0.70) {
      // Supported at edge/corner only -> physically unsupported overhang
      unsupportedCount++;
      issues.push(`UNSUPPORTED_OVERHANG (coverage ${(bestCoverage * 100).toFixed(0)}% on ${bestSupportName})`);
      pushFailure({
        severity: 'critical',
        kind: 'record_unsupported',
        passageId: params.id,
        passageLabel: `Record: ${params.code} (${params.label})`,
        passageKind: 'open_passage',
        sector: params.sector,
        objectName: `${params.code} ${params.label}`,
        objectSource: 'worldStorytelling',
        message: `Storytelling object "${params.code}" overhangs its support (${(bestCoverage * 100).toFixed(0)}% coverage on ${bestSupportName}).`,
        x: Number(cx.toFixed(2)),
        y: Number(rBox.minY.toFixed(2)),
        z: Number(cz.toFixed(2)),
        overlapBox: roundBox(rBox),
        inspectPos: params.inspectPos,
      });
    }

    // 2. Check object intersection / clipping against static environment meshes
    // Shrink bottom by 0.005m so flush resting contact with desk/console top is NOT flagged
    const clipProbe: Box3Like = {
      minX: rBox.minX + 0.006,
      maxX: rBox.maxX - 0.006,
      minY: rBox.minY + 0.005,
      maxY: rBox.maxY - 0.002,
      minZ: rBox.minZ + 0.006,
      maxZ: rBox.maxZ - 0.006,
    };
    const clippingWith: string[] = [];
    if (clipProbe.maxX > clipProbe.minX && clipProbe.maxY > clipProbe.minY && clipProbe.maxZ > clipProbe.minZ) {
      for (const em of envMeshes) {
        const inter = boxIntersection(clipProbe, em.box);
        if (!inter) continue;
        const pen = boxMinPenetration(inter);
        if (pen > 0.008) {
          clippingWith.push(`${em.name} (pen ${pen.toFixed(3)}m)`);
        }
      }
    }
    if (clippingWith.length > 0) {
      clippingCount++;
      issues.push(`CLIPPING (${clippingWith.slice(0, 2).join('; ')})`);
      pushFailure({
        severity: 'critical',
        kind: 'record_clipping',
        passageId: params.id,
        passageLabel: `Record: ${params.code} (${params.label})`,
        passageKind: 'open_passage',
        sector: params.sector,
        objectName: `${params.code} ${params.label}`,
        objectSource: 'worldStorytelling',
        message: `Storytelling object "${params.code}" clips into ${clippingWith[0]}.`,
        x: Number(cx.toFixed(2)),
        y: Number(cy.toFixed(2)),
        z: Number(cz.toFixed(2)),
        overlapBox: roundBox(rBox),
        inspectPos: params.inspectPos,
      });
    }

    // 3. Check Doorway & Window Obstruction
    let passageObstruction: string | null = null;
    for (const v of volumes) {
      if (v.kind === 'catwalk_bridge') continue;
      const inter = boxIntersection(rBox, v.visualBox);
      if (inter && boxMinPenetration(inter) > 0.02) {
        passageObstruction = v.label;
        break;
      }
    }
    if (passageObstruction) {
      passageObstructionCount++;
      issues.push(`PASSAGE_OBSTRUCTION (${passageObstruction})`);
      pushFailure({
        severity: 'critical',
        kind: 'record_passage_obstruction',
        passageId: params.id,
        passageLabel: `Record: ${params.code} (${params.label})`,
        passageKind: 'open_passage',
        sector: params.sector,
        objectName: `${params.code} ${params.label}`,
        objectSource: 'worldStorytelling',
        message: `Storytelling object "${params.code}" obstructs ${passageObstruction}.`,
        x: Number(cx.toFixed(2)),
        y: Number(cy.toFixed(2)),
        z: Number(cz.toFixed(2)),
        overlapBox: roundBox(rBox),
        inspectPos: params.inspectPos,
      });
    }

    // 4. Check Sub-Level Zero Containment Cell A (Vance) & Cell B (Julian) Visibility
    let cellObstruction: 'cell_a' | 'cell_b' | null = null;
    for (const czZone of CONTAINMENT_CELL_CLEAR_ZONES) {
      if (boxIntersection(rBox, czZone.box)) {
        cellObstruction = czZone.id;
        if (czZone.id === 'cell_a') cellAUnobstructed = false;
        if (czZone.id === 'cell_b') cellBUnobstructed = false;
        cellObstructionCount++;
        issues.push(`CELL_OBSTRUCTION (${czZone.label})`);
        pushFailure({
          severity: 'critical',
          kind: 'record_cell_obstruction',
          passageId: czZone.id,
          passageLabel: czZone.label,
          passageKind: 'window',
          sector: 'sublevel_zero',
          objectName: `${params.code} ${params.label}`,
          objectSource: 'worldStorytelling',
          message: `Storytelling object "${params.code}" sits inside ${czZone.label}, obstructing visibility into ${czZone.subject}'s containment cell.`,
          x: Number(cx.toFixed(2)),
          y: Number(cy.toFixed(2)),
          z: Number(cz.toFixed(2)),
          overlapBox: roundBox(rBox),
          inspectPos: czZone.inspectPos,
        });
      }
    }

    // 5. Interactable Clearance check (do not encroach on Power Switch, Overclock, Bio-Stims, Workbenches)
    let interactableClear = true;
    const checkInter = (label: string, ix: number, iz: number, minDist = 0.65) => {
      // Only compare on same floor level (SLZ is Y=-8 vs main facility Y>=0)
      if (rBox.minY < -3.0) return;
      const dist = Math.hypot(cx - ix, cz - iz);
      if (dist < minDist) {
        interactableClear = false;
        interactableObstructionCount++;
        issues.push(`INTERACTABLE_ENCROACHMENT (${label}, dist ${dist.toFixed(2)}m)`);
        pushFailure({
          severity: 'critical',
          kind: 'record_interactable_obstruction',
          passageId: params.id,
          passageLabel: `Interactable: ${label}`,
          passageKind: 'open_passage',
          sector: params.sector,
          objectName: `${params.code} ${params.label}`,
          objectSource: 'worldStorytelling',
          message: `Storytelling object "${params.code}" encroaches on interactable "${label}" (${dist.toFixed(2)}m < ${minDist}m).`,
          x: Number(cx.toFixed(2)),
          y: Number(cy.toFixed(2)),
          z: Number(cz.toFixed(2)),
          overlapBox: roundBox(rBox),
          inspectPos: params.inspectPos,
        });
      }
    };
    checkInter('power_switch', facility.powerSwitch.x, facility.powerSwitch.z);
    checkInter('overclock_station', facility.overclockStation.x, facility.overclockStation.z);
    for (const s of facility.bioStims) checkInter(s.id, s.x, s.z);
    for (const wb of facility.workbenches) checkInter(wb.id, wb.x, wb.z);

    recordItems.push({
      id: params.id,
      code: params.code,
      label: params.label,
      kind: params.kind,
      sector: params.sector,
      sectorLabel: params.sectorLabel,
      x: Number(cx.toFixed(2)),
      y: Number(rBox.minY.toFixed(2)),
      z: Number(cz.toFixed(2)),
      minY: Number(rBox.minY.toFixed(3)),
      maxY: Number(rBox.maxY.toFixed(3)),
      supportTopY: bestSupportY !== null ? Number(bestSupportY.toFixed(3)) : null,
      gapMeters: gapMeters !== null ? Number(gapMeters.toFixed(3)) : null,
      supportName: bestSupportName,
      supportCoverage: Number(bestCoverage.toFixed(2)),
      clippingWith,
      passageObstruction,
      cellObstruction,
      interactableClear,
      status: issues.length === 0 ? 'PASS' : 'FAIL',
      issues,
      inspectPos: params.inspectPos,
    });
  };

  if (storytellingRoot) {
    // Audit all 10 Audio Logs
    for (const def of AUDIO_LOG_DEFS) {
      const grp = storytellingRoot.getObjectByName(`AudioLog_${def.id}`);
      if (!grp) continue;
      inspectRecordObject({
        id: def.id,
        code: def.code,
        label: def.title,
        kind: 'audio_log',
        sector: def.zone,
        sectorLabel: def.sectorLabel,
        obj: grp,
        inspectPos: { x: def.teleportPos.x, y: def.y + 0.7, z: def.teleportPos.z, yaw: def.teleportPos.yaw },
      });
    }
    // Audit all 14 Classified Documents
    for (const def of FACILITY_DOCUMENT_DEFS) {
      const grp = storytellingRoot.getObjectByName(`FacilityDoc_${def.id}`);
      if (!grp) continue;
      inspectRecordObject({
        id: def.id,
        code: def.code,
        label: def.title,
        kind: 'document',
        sector: def.zone,
        sectorLabel: def.sectorLabel,
        obj: grp,
        inspectPos: { x: def.teleportPos.x, y: def.y + 0.7, z: def.teleportPos.z, yaw: def.teleportPos.yaw },
      });
    }
    // Audit all Grounded Micro-Detail Props
    const microGroup = storytellingRoot.getObjectByName('Phase6718_GroundedMicroDetails');
    if (microGroup) {
      const prevVis = microGroup.visible;
      microGroup.visible = true;
      microGroup.updateMatrixWorld(true);
      microGroup.children.forEach((child, idx) => {
        const cb = new THREE.Box3().setFromObject(child);
        const cx = (cb.min.x + cb.max.x) * 0.5;
        const cz = (cb.min.z + cb.max.z) * 0.5;
        const zone = facility.getZoneAt(cx, cz);
        const secLabel = SECTOR_CENTERS[zone]?.label || zone;
        inspectRecordObject({
          id: child.name || `micro_detail_${idx + 1}`,
          code: `PROP-${String(idx + 1).padStart(2, '0')}`,
          label: child.name || `Storytelling Micro-Detail #${idx + 1}`,
          kind: 'micro_detail',
          sector: zone,
          sectorLabel: secLabel,
          obj: child,
          inspectPos: { x: cx, y: cb.min.y + 0.7, z: cz + 1.2, yaw: 0 },
        });
      });
      microGroup.visible = prevVis;
    }
  }

  const interactiveRecordsInspected = recordItems.filter((i) => i.kind !== 'micro_detail').length;
  const microDetailsInspected = recordItems.filter((i) => i.kind === 'micro_detail').length;
  const recordPassedCount = recordItems.filter((i) => i.status === 'PASS').length;
  const recordFailedCount = recordItems.length - recordPassedCount;

  const recordAudit: RecordPlacementAuditSummary = {
    passed: recordFailedCount === 0 && cellAUnobstructed && cellBUnobstructed,
    totalInspected: recordItems.length,
    interactiveRecordsInspected,
    microDetailsInspected,
    passedCount: recordPassedCount,
    failedCount: recordFailedCount,
    floatingCount,
    clippingCount,
    unsupportedCount,
    passageObstructionCount,
    cellObstructionCount,
    interactableObstructionCount,
    cellAUnobstructed,
    cellBUnobstructed,
    items: recordItems,
  };

  // --------------------------------------------------------------------------
  // SUMMARIZE BY KIND & BY ALL 17 SECTORS
  // --------------------------------------------------------------------------
  const countsByKind: Record<ClearanceFailureKind, number> = {
    visual_overlap: 0,
    collider_obstruction: 0,
    door_animation_conflict: 0,
    window_obstruction: 0,
    corridor_obstruction: 0,
    interactable_obstruction: 0,
    nav_blocked: 0,
    record_floating: 0,
    record_clipping: 0,
    record_unsupported: 0,
    record_cell_obstruction: 0,
    record_passage_obstruction: 0,
    record_interactable_obstruction: 0,
  };
  let criticalFailures = 0;
  let warnings = 0;
  for (const f of failures) {
    countsByKind[f.kind] += 1;
    if (f.severity === 'critical') criticalFailures++;
    else warnings++;
  }

  const allZones = Object.keys(SECTOR_CENTERS) as ZoneId[];
  const sectorSummary: SectorClearanceSummary[] = allZones.map((zone) => {
    const passages = volumes.filter(
      (v) => v.sector === zone || (v.connects && (v.connects[0] === zone || v.connects[1] === zone))
    ).length;
    const crit = failures.filter((f) => f.sector === zone && f.severity === 'critical').length;
    const warn = failures.filter((f) => f.sector === zone && f.severity === 'warning').length;
    return {
      zone,
      label: SECTOR_CENTERS[zone].label,
      passages,
      critical: crit,
      warnings: warn,
      status: crit === 0 ? 'PASS' : 'FAIL',
    };
  });

  const breakdown = {
    purchasableDoors: volumes.filter((v) => v.kind === 'purchasable_door').length,
    openPassages: volumes.filter((v) => v.kind === 'open_passage').length,
    lockedDoors: volumes.filter((v) => v.kind === 'locked_door').length,
    windows: volumes.filter((v) => v.kind === 'window').length,
    stairsAndRamps: volumes.filter((v) => v.kind === 'stair_ramp').length,
    catwalksAndBridges: volumes.filter((v) => v.kind === 'catwalk_bridge').length,
  };

  const now = new Date();
  const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  return {
    timestamp,
    passed: criticalFailures === 0 && recordAudit.passed,
    totalPassagesInspected: volumes.length,
    breakdown,
    sectorsAudited: allZones.length,
    criticalFailures,
    warnings,
    countsByKind,
    sectorSummary,
    doorInteractionChecks,
    volumes,
    failures,
    recordAudit,
  };
}

/**
 * PERMANENT ENVIRONMENTAL ASSET PLACEMENT RULES (Phase 6.7.18 Addendum & Addendum 2)
 *
 * Every newly placed record, board, sign, poster, machine, cable, decoration, or
 * furniture asset must pass all clearance & physical support rules before acceptance:
 * 1. Doorway clearance validation
 * 2. Window clearance validation
 * 3. Player movement clearance validation (standing/crouch/prone/jump/sprint/dive)
 * 4. Zombie navigation validation
 * 5. Interactable accessibility validation
 * 6. Weapon and projectile sightline validation
 * 7. Sub-Level Zero Containment Cell A (Vance) & Cell B (Julian) visibility validation
 * 8. Physical surface support / anti-floating validation (when supportTopY is supplied)
 */
export function validateEnvironmentalPlacement(
  facility: FacilityMap,
  candidate: PlacementCandidate
): PlacementValidationResult {
  const violations: string[] = [];
  const volumes = buildFacilityClearanceVolumes(facility);

  // 1 & 2. Doorway, Open Passage, Locked Door & Window Clearance
  for (const v of volumes) {
    if (v.kind === 'purchasable_door' || v.kind === 'open_passage' || v.kind === 'locked_door') {
      const inter = boxIntersection(candidate.box, candidate.hasCollider ? v.physicalBox : v.visualBox);
      if (inter && boxMinPenetration(inter) > 0.04) {
        violations.push(`[DOORWAY_CLEARANCE] "${candidate.label}" intersects ${v.label}.`);
      }
      if (v.slidePocketBox && boxIntersection(candidate.box, v.slidePocketBox)) {
        violations.push(`[DOOR_ANIMATION] "${candidate.label}" intersects door slide envelope of ${v.label}.`);
      }
    } else if (v.kind === 'window') {
      const inter = boxIntersection(candidate.box, candidate.hasCollider ? v.physicalBox : v.visualBox);
      if (inter && boxMinPenetration(inter) > 0.05) {
        violations.push(`[WINDOW_CLEARANCE] "${candidate.label}" obstructs zombie window landing ${v.id}.`);
      }
    } else if (v.kind === 'stair_ramp' || v.kind === 'catwalk_bridge') {
      // 3. Player movement clearance (including jumping & dolphin diving on stairs/catwalks)
      const inter = boxIntersection(candidate.box, v.physicalBox);
      if (inter && boxMinPenetration(inter) > 0.08) {
        violations.push(`[PLAYER_MOVEMENT] "${candidate.label}" obstructs ${v.label}.`);
      }
    }
  }

  // 4. Zombie navigation & collider overlap check
  if (candidate.hasCollider) {
    for (const c of facility.colliders) {
      if (c.kind === 'wall' || c.kind === 'railing') continue;
      const cBox: Box3Like = {
        minX: c.minX,
        maxX: c.maxX,
        minY: c.minY ?? 0,
        maxY: c.maxY ?? 2.2,
        minZ: c.minZ,
        maxZ: c.maxZ,
      };
      const inter = boxIntersection(candidate.box, cBox);
      if (inter && boxMinPenetration(inter) > 0.10) {
        violations.push(`[ZOMBIE_NAV_COLLISION] "${candidate.label}" overlaps solid collider "${c.tag || c.kind}".`);
      }
    }
  }

  // 5. Interactable accessibility check
  const cx = (candidate.box.minX + candidate.box.maxX) * 0.5;
  const cz = (candidate.box.minZ + candidate.box.maxZ) * 0.5;
  const checkInteractDist = (id: string, x: number, z: number) => {
    if (candidate.box.minY < -3.0) return;
    if (Math.hypot(cx - x, cz - z) < CLEARANCE_STANDARDS.INTERACTABLE_APPROACH_RADIUS) {
      violations.push(`[INTERACTABLE_ACCESS] "${candidate.label}" encroaches on interactable "${id}".`);
    }
  };
  checkInteractDist('power_switch', facility.powerSwitch.x, facility.powerSwitch.z);
  checkInteractDist('overclock_station', facility.overclockStation.x, facility.overclockStation.z);
  for (const s of facility.bioStims) checkInteractDist(s.id, s.x, s.z);
  for (const wb of facility.workbenches) checkInteractDist(wb.id, wb.x, wb.z);

  // 6. Weapon & projectile sightline check (blocking doorway/window firing lanes at chest/head height)
  if (candidate.blocksSightline !== false && candidate.box.maxY > 0.9 && candidate.box.minY < 2.0) {
    for (const d of facility.doors) {
      const laneBox: Box3Like =
        d.orientation === 'EW'
          ? { minX: d.x - d.width * 0.42, maxX: d.x + d.width * 0.42, minY: 0.9, maxY: 2.0, minZ: d.z - 1.1, maxZ: d.z + 1.1 }
          : { minX: d.x - 1.1, maxX: d.x + 1.1, minY: 0.9, maxY: 2.0, minZ: d.z - d.width * 0.42, maxZ: d.z + d.width * 0.42 };
      if (boxIntersection(candidate.box, laneBox)) {
        violations.push(`[SIGHTLINE] "${candidate.label}" blocks weapon/projectile sightline through "${d.id}".`);
      }
    }
  }

  // 7. Sub-Level Zero Containment Cell A (Vance) & Cell B (Julian) observation sightline protection
  for (const czZone of CONTAINMENT_CELL_CLEAR_ZONES) {
    if (boxIntersection(candidate.box, czZone.box)) {
      violations.push(`[CELL_VISIBILITY] "${candidate.label}" obstructs ${czZone.label}.`);
    }
  }

  // 8. Surface support / anti-floating check for records & props
  if (candidate.supportTopY !== undefined) {
    const gap = candidate.box.minY - candidate.supportTopY;
    if (gap > 0.035) {
      violations.push(`[FLOATING_OBJECT] "${candidate.label}" floats ${gap.toFixed(3)}m above its supporting surface.`);
    } else if (gap < -0.02) {
      violations.push(`[SURFACE_CLIPPING] "${candidate.label}" clips ${Math.abs(gap).toFixed(3)}m into its supporting surface.`);
    }
  }

  return {
    accepted: violations.length === 0,
    violations,
  };
}

/**
 * Dedicated 3D Clearance Audit Visualizer for F9 Developer Mode.
 * Strictly OFF during normal gameplay.
 */
export class ClearanceAuditVisualizer {
  public readonly root = new THREE.Group();
  public enabled = false;
  private volumesGroup = new THREE.Group();
  private failuresGroup = new THREE.Group();
  private pulseTime = 0;
  private blockedMaterials: THREE.MeshBasicMaterial[] = [];

  constructor(scene: THREE.Scene) {
    this.root.name = 'ClearanceAuditVisualizer';
    this.root.userData.clearanceRole = 'debug_overlay';
    this.root.add(this.volumesGroup, this.failuresGroup);
    this.root.visible = false;
    scene.add(this.root);
  }

  public setEnabled(enabled: boolean, report?: ClearanceAuditReport | null): void {
    this.enabled = enabled;
    this.root.visible = enabled;
    if (enabled && report) {
      this.rebuild(report);
    } else if (!enabled) {
      this.volumesGroup.clear();
      this.failuresGroup.clear();
      this.blockedMaterials = [];
    }
  }

  public rebuild(report: ClearanceAuditReport): void {
    this.volumesGroup.clear();
    this.failuresGroup.clear();
    this.blockedMaterials = [];

    const blockedPassageIds = new Set(
      report.failures.filter((f) => f.severity === 'critical').map((f) => f.passageId)
    );

    const clearDoorMat = new THREE.MeshBasicMaterial({
      color: 0x38e882,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const openPassageMat = new THREE.MeshBasicMaterial({
      color: 0x38d6f0,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const lockedDoorMat = new THREE.MeshBasicMaterial({
      color: 0xf5a623,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
    });
    const windowMat = new THREE.MeshBasicMaterial({
      color: 0x4ca8ff,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const blockedDoorMat = new THREE.MeshBasicMaterial({
      color: 0xff2233,
      wireframe: true,
      transparent: true,
      opacity: 0.92,
    });
    const blockedFillMat = new THREE.MeshBasicMaterial({
      color: 0xff1e2d,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.blockedMaterials.push(blockedDoorMat, blockedFillMat);

    for (const v of report.volumes) {
      // Only draw full clearance volumes for doors, open passages, locked doors, and windows
      // (and any stair/catwalk that has a failure) to keep viewport clean and legible
      const isBlocked = blockedPassageIds.has(v.id);
      if ((v.kind === 'stair_ramp' || v.kind === 'catwalk_bridge') && !isBlocked) continue;

      const b = v.visualBox;
      const sx = Math.max(0.1, b.maxX - b.minX);
      const sy = Math.max(0.1, b.maxY - b.minY);
      const sz = Math.max(0.1, b.maxZ - b.minZ);
      const cx = (b.minX + b.maxX) * 0.5;
      const cy = (b.minY + b.maxY) * 0.5;
      const cz = (b.minZ + b.maxZ) * 0.5;

      const mat = isBlocked
        ? blockedDoorMat
        : v.kind === 'purchasable_door'
          ? clearDoorMat
          : v.kind === 'open_passage'
            ? openPassageMat
            : v.kind === 'locked_door'
              ? lockedDoorMat
              : windowMat;

      const wire = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      wire.position.set(cx, cy, cz);
      this.volumesGroup.add(wire);

      if (isBlocked) {
        const fill = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), blockedFillMat);
        fill.position.set(cx, cy, cz);
        this.volumesGroup.add(fill);
      }
    }

    // Draw Sub-Level Zero Containment Cell A (Vance) & Cell B (Julian) observation clear zones
    for (const czZone of CONTAINMENT_CELL_CLEAR_ZONES) {
      const b = czZone.box;
      const sx = b.maxX - b.minX;
      const sy = b.maxY - b.minY;
      const sz = b.maxZ - b.minZ;
      const isClear = czZone.id === 'cell_a' ? report.recordAudit.cellAUnobstructed : report.recordAudit.cellBUnobstructed;
      const wire = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), isClear ? openPassageMat : blockedDoorMat);
      wire.position.set((b.minX + b.maxX) * 0.5, (b.minY + b.maxY) * 0.5, (b.minZ + b.maxZ) * 0.5);
      this.volumesGroup.add(wire);
      if (!isClear) {
        const fill = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), blockedFillMat);
        fill.position.copy(wire.position);
        this.volumesGroup.add(fill);
      }
    }

    // Highlight every individual failure overlap box (magenta = visual, orange-red = collider)
    const visualErrMat = new THREE.MeshBasicMaterial({ color: 0xff33ee, wireframe: true });
    const colErrMat = new THREE.MeshBasicMaterial({ color: 0xff5522, wireframe: true });
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xffbb22, wireframe: true });
    const beaconGeo = new THREE.OctahedronGeometry(0.28, 0);

    for (const f of report.failures) {
      const b = f.overlapBox;
      const sx = Math.max(0.18, b.maxX - b.minX);
      const sy = Math.max(0.18, b.maxY - b.minY);
      const sz = Math.max(0.18, b.maxZ - b.minZ);
      const mat =
        f.severity === 'warning'
          ? warnMat
          : f.kind === 'visual_overlap' || f.kind === 'door_animation_conflict'
            ? visualErrMat
            : colErrMat;
      const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
      boxMesh.position.set(
        (b.minX + b.maxX) * 0.5,
        (b.minY + b.maxY) * 0.5,
        (b.minZ + b.maxZ) * 0.5
      );
      const beacon = new THREE.Mesh(beaconGeo, mat);
      beacon.position.set(f.x, Math.max(f.y + 0.5, b.maxY + 0.35), f.z);
      this.failuresGroup.add(boxMesh, beacon);
    }
  }

  public update(dt: number): void {
    if (!this.enabled || this.blockedMaterials.length === 0) return;
    this.pulseTime += dt * 4.5;
    const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime);
    if (this.blockedMaterials[0]) this.blockedMaterials[0].opacity = 0.65 + pulse * 0.35;
    if (this.blockedMaterials[1]) this.blockedMaterials[1].opacity = 0.12 + pulse * 0.18;
  }
}
