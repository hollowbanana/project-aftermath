import * as THREE from 'three';
import { FacilityMap } from './map';
import { NavGrid } from './navgrid';
import { AABB, ZoneId } from './types';
import { PLAYER_RADIUS, ZOMBIE_RADIUS, ZombieManager } from './zombies';

export type MapIssueCategory =
  | 'collision'
  | 'floating'
  | 'intersection'
  | 'doorway'
  | 'interaction'
  | 'overlap'
  | 'spawn'
  | 'navigation'
  | 'bounds';

export interface MapValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  category: MapIssueCategory;
  objectId: string;
  zone: ZoneId;
  message: string;
  x: number;
  y: number;
  z: number;
}

export interface InteractiveAuditEntry {
  id: string;
  label: string;
  kind: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  range: number;
  accessible: boolean;
  blockedByDoorway: boolean;
  overlappingRangeWith: string[];
}

export interface ManualChecklistItem {
  id: string;
  area: string;
  label: string;
  checked: boolean;
}

export interface MapValidationReport {
  timestamp: string;
  totalIssues: number;
  errors: number;
  warnings: number;
  byCategory: Record<MapIssueCategory, number>;
  issues: MapValidationIssue[];
  interactables: InteractiveAuditEntry[];
  overlappingColliderIndices: number[];
  stats: {
    sectorsAudited: number;
    sectorsReachable: number;
    collidersTotal: number;
    interactablesTotal: number;
    interactablesAccessible: number;
    windowsValid: number;
    windowsTotal: number;
    houndSpawnsValid: number;
    houndSpawnsTotal: number;
    walkableSurfaces: number;
  };
}

export interface MapDebugVisFlags {
  colliders: boolean;
  placementIssues: boolean;
  interactions: boolean;
  doorwayZones: boolean;
  navPaths: boolean;
}

export const SECTOR_CENTERS: Record<ZoneId, { x: number; z: number; label: string }> = {
  lab: { x: 0, z: 1.5, label: 'Starting Lab' },
  barracks: { x: 0, z: -13.5, label: 'Military Barracks' },
  power: { x: -17.0, z: -22.5, label: 'Power Station' },
  research: { x: 17.5, z: -22.0, label: 'Research Wing' },
  testing: { x: 0, z: -24.5, label: 'Testing Chamber' },
  loading: { x: -14.5, z: -3.0, label: 'Loading Bay' },
  ops: { x: 12.5, z: -3.0, label: 'Military Ops' },
  archives: { x: 32.0, z: -22.0, label: 'Research Archives' },
  containment: { x: 22.0, z: -39.0, label: 'Containment Wing' },
  tunnels: { x: -18.0, z: -39.0, label: 'Maint. Tunnels' },
  reactor: { x: 0, z: -46.5, label: 'Reactor Complex' },
  exterior: { x: 0, z: 15.0, label: 'Exterior Security Grounds' },
  security_annex: { x: -32.5, z: 22.0, label: 'Security Annex' },
  warehouse: { x: 33.0, z: 12.0, label: 'Industrial Warehouse' },
  aux_research: { x: 0, z: 48.0, label: 'Auxiliary Research Bldg' },
  service_tunnel: { x: -30.5, z: -12.0, label: 'Service Tunnel' },
  sublevel_zero: { x: 22.0, z: -76.0, label: 'Sub-Level Zero' },
};

const SECTOR_BOUNDS: Record<ZoneId, { minX: number; maxX: number; minZ: number; maxZ: number }> = {
  lab: { minX: -7, maxX: 7, minZ: -7, maxZ: 7 },
  barracks: { minX: -10, maxX: 10, minZ: -21, maxZ: -7 },
  power: { minX: -24, maxX: -10, minZ: -31, maxZ: -13 },
  research: { minX: 10, maxX: 24, minZ: -31, maxZ: -13 },
  testing: { minX: -10, maxX: 10, minZ: -37, maxZ: -21 },
  loading: { minX: -24, maxX: -7, minZ: -13, maxZ: 7 },
  ops: { minX: 7, maxX: 24, minZ: -13, maxZ: 7 },
  archives: { minX: 24, maxX: 40, minZ: -31, maxZ: -13 },
  containment: { minX: 10, maxX: 34, minZ: -47, maxZ: -31 },
  tunnels: { minX: -36, maxX: -10, minZ: -47, maxZ: -31 },
  reactor: { minX: -10, maxX: 10, minZ: -53, maxZ: -37 },
  exterior: { minX: -24, maxX: 24, minZ: 7, maxZ: 45 },
  security_annex: { minX: -42, maxX: -24, minZ: 7, maxZ: 31 },
  warehouse: { minX: 24, maxX: 44, minZ: -13, maxZ: 35 },
  aux_research: { minX: -18, maxX: 18, minZ: 45, maxZ: 61 },
  service_tunnel: { minX: -36, maxX: -24, minZ: -31, maxZ: 7 },
  sublevel_zero: { minX: -6, maxX: 42, minZ: -103, maxZ: -47 },
};

export function createDefaultManualChecklist(): ManualChecklistItem[] {
  return [
    { id: 'mc_lighting', area: 'Visual Polish', label: 'Power OFF red emergency beacons -> Power ON zone lighting & exterior floodlights', checked: false },
    { id: 'mc_exterior', area: 'Exterior', label: 'Exterior Security Grounds: checkpoint deck, military trucks, fencing, comms tower & open night sky', checked: false },
    { id: 'mc_buildings', area: 'Expansion', label: 'Security Annex, Industrial Warehouse, Auxiliary Research Bldg & Underground Service Tunnel loops', checked: false },
    { id: 'mc_ramps', area: 'Verticality', label: 'All interior & exterior staircases, catwalks, overlooks, and guardrails navigate cleanly', checked: false },
    { id: 'mc_doorways', area: 'Map Flow', label: 'All 20 purchasable doorways open cleanly and connect underground & surface loops', checked: false },
    { id: 'mc_shafts', area: 'Windows', label: 'All 28 zombie windows have clear ground floor landings & solid exterior shafts', checked: false },
    { id: 'mc_quests', area: 'Quests', label: 'All 3 Easter Egg quests (Vortex / Cryo / Singularity) remain completable end-to-end', checked: false },
    { id: 'mc_hounds', area: 'Spawns', label: 'Ember Hounds spawn only via lightning strikes on clear floor (never in windows or walls)', checked: false },
    { id: 'mc_traps', area: 'Systems', label: 'All 8 traps and 4 buildable workbenches remain functional and unobstructed', checked: false },
  ];
}

function isInsidePlayableFacility(x: number, z: number, margin = 0.2): boolean {
  for (const zId of Object.keys(SECTOR_BOUNDS) as ZoneId[]) {
    const b = SECTOR_BOUNDS[zId];
    if (x >= b.minX - margin && x <= b.maxX + margin && z >= b.minZ - margin && z <= b.maxZ + margin) {
      return true;
    }
  }
  return false;
}

function aabbOverlapAmount(a: AABB, b: AABB): number {
  const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
  const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
  if (ox <= 0 || oz <= 0) return 0;
  return Math.min(ox, oz);
}

/**
 * Runs a comprehensive automated validation pass over the entire facility map:
 * - Missing collision on machines, terminals, consoles, workbenches, pedestals, shafts
 * - Floating objects (dossiers, collectibles, data cores, buildable parts)
 * - Overlapping colliders & wall embedding intersections
 * - Objects blocking doorways or window landings
 * - Interactive object accessibility & overlapping interaction ranges
 * - Window & Ember Hound spawn validity
 * - Full-facility navigation connectivity across all 11 sectors
 * - Out-of-bounds checks
 */
export function runAutomatedMapValidation(facility: FacilityMap): MapValidationReport {
  const issues: MapValidationIssue[] = [];
  const overlappingColliderSet = new Set<number>();
  let issueSeq = 1;

  const pushIssue = (
    severity: 'error' | 'warning',
    category: MapIssueCategory,
    objectId: string,
    zone: ZoneId,
    message: string,
    x: number,
    y: number,
    z: number
  ) => {
    issues.push({
      id: `iss_${issueSeq++}`,
      severity,
      category,
      objectId,
      zone,
      message,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      z: Number(z.toFixed(2)),
    });
  };

  // Build an all-doors-open NavGrid (elevation-aware) to test full-facility reachability and accessibility
  const allOpenDoors = new Set<string>(facility.doors.map((d) => d.id));
  const fullNav = new NavGrid();
  fullNav.setColliders(facility.colliders, allOpenDoors, facility.getSurfaceHeightAt);

  // 1. Check Missing Collision on important machines & structures
  const hasColliderNear = (x: number, z: number, maxDist = 0.6): boolean => {
    for (const c of facility.colliders) {
      if (c.kind === 'wall' || c.kind === 'door' || c.kind === 'window') continue;
      const cx = (c.minX + c.maxX) * 0.5;
      const cz = (c.minZ + c.maxZ) * 0.5;
      if (Math.hypot(cx - x, cz - z) <= maxDist) return true;
    }
    return false;
  };

  for (const s of facility.bioStims) {
    if (!s.collider || !facility.colliders.includes(s.collider)) {
      pushIssue('error', 'collision', s.id, s.zone, `Bio-Stim Dispenser "${s.shortName}" is missing a registered solid collider.`, s.x, 1.2, s.z);
    }
  }
  if (!facility.colliders.includes(facility.ordnanceLocker.collider)) {
    pushIssue('error', 'collision', 'ordnance_locker', facility.getZoneAt(facility.ordnanceLocker.x, facility.ordnanceLocker.z), 'Ordnance Locker is missing a registered solid collider.', facility.ordnanceLocker.x, 1.0, facility.ordnanceLocker.z);
  }
  if (!facility.colliders.includes(facility.overclockStation.collider)) {
    pushIssue('error', 'collision', 'overclock_station', 'testing', 'Overclock Station is missing a registered solid collider.', facility.overclockStation.x, 1.2, facility.overclockStation.z);
  }
  for (const p of facility.prototypePedestals) {
    if (!facility.colliders.includes(p.collider)) {
      pushIssue('error', 'collision', p.id, p.zone, `Prototype Pedestal "${p.label}" is missing a registered solid collider.`, p.x, 1.0, p.z);
    }
  }
  for (const t of facility.questTerminals) {
    if (!hasColliderNear(t.x, t.z, 0.55)) {
      pushIssue('error', 'collision', t.id, t.zone, `Quest Terminal "${t.label}" is missing solid collision.`, t.x, 1.0, t.z);
    }
  }
  for (const wb of facility.workbenches) {
    if (!facility.colliders.includes(wb.collider)) {
      pushIssue('error', 'collision', wb.id, wb.zone, `Workbench "${wb.label}" is missing a registered solid collider.`, wb.x, 0.9, wb.z);
    }
  }
  for (const tr of facility.traps) {
    if (!hasColliderNear(tr.consoleX, tr.consoleZ, 0.55)) {
      pushIssue('error', 'collision', tr.id, tr.zone, `Trap Console "${tr.name}" is missing solid collision.`, tr.consoleX, 1.0, tr.consoleZ);
    }
    if (tr.kind === 'auto_turret' && !hasColliderNear(tr.centerX, tr.centerZ, 0.6)) {
      pushIssue('error', 'collision', tr.id, tr.zone, `Auto Turret "${tr.name}" is missing solid collision.`, tr.centerX, 1.0, tr.centerZ);
    }
  }

  // 2. Check Overlapping Colliders & Wall Intersections
  for (let i = 0; i < facility.colliders.length; i++) {
    const a = facility.colliders[i];
    if (a.kind === 'wall' || a.kind === 'door' || a.kind === 'window' || a.kind === 'railing') continue;
    const ax = (a.minX + a.maxX) * 0.5;
    const az = (a.minZ + a.maxZ) * 0.5;

    for (let j = 0; j < facility.colliders.length; j++) {
      if (i === j) continue;
      const b = facility.colliders[j];
      if (b.kind === 'railing') continue;
      if (a.minY !== undefined && a.maxY !== undefined && b.minY !== undefined && b.maxY !== undefined) {
        if (a.maxY <= b.minY + 0.05 || a.minY >= b.maxY - 0.05) continue;
      }
      const ov = aabbOverlapAmount(a, b);
      if (ov <= 0.05) continue;

      if (b.kind === 'wall' || b.kind === 'window') {
        if (ov > 0.25) {
          overlappingColliderSet.add(i);
          pushIssue(
            'error',
            'intersection',
            a.tag || `col_${i}`,
            facility.getZoneAt(ax, az),
            `Collider "${a.tag || i}" deeply intersects wall/window "${b.tag || j}" by ${ov.toFixed(2)}m.`,
            ax,
            1.0,
            az
          );
        }
      } else if (b.kind === 'door') {
        overlappingColliderSet.add(i);
        pushIssue(
          'error',
          'doorway',
          a.tag || `col_${i}`,
          facility.getZoneAt(ax, az),
          `Collider "${a.tag || i}" directly intersects door "${b.tag || j}".`,
          ax,
          1.0,
          az
        );
      } else if (j > i && ov > 0.08) {
        overlappingColliderSet.add(i);
        overlappingColliderSet.add(j);
        pushIssue(
          'error',
          'intersection',
          a.tag || `col_${i}`,
          facility.getZoneAt(ax, az),
          `Solid objects "${a.tag || i}" and "${b.tag || j}" overlap by ${ov.toFixed(2)}m.`,
          ax,
          1.0,
          az
        );
      }
    }
  }

  // 3. Check Floating Objects (dossiers, data cores, collectibles, buildable parts)
  const checkGrounded = (id: string, label: string, zone: ZoneId, x: number, y: number, z: number, maxHover = 0.36) => {
    const supY = facility.getSupportHeightAt(x, z);
    const gap = y - supY;
    if (gap > maxHover) {
      pushIssue(
        'error',
        'floating',
        id,
        zone,
        `"${label}" is floating ${gap.toFixed(2)}m above nearest support surface (y=${y.toFixed(2)}, support=${supY.toFixed(2)}).`,
        x,
        y,
        z
      );
    } else if (gap < -0.15) {
      pushIssue(
        'warning',
        'intersection',
        id,
        zone,
        `"${label}" is embedded ${Math.abs(gap).toFixed(2)}m below floor/surface (y=${y.toFixed(2)}, support=${supY.toFixed(2)}).`,
        x,
        y,
        z
      );
    }
  };

  for (const d of facility.questDossiers) {
    checkGrounded(d.id, d.label, d.zone, d.x, d.y, d.z, 0.20);
  }
  for (const c of facility.dataCores) {
    checkGrounded(c.id, c.label, c.zone, c.x, c.y, c.z, 0.38);
  }
  for (const col of facility.questCollectibles) {
    checkGrounded(col.id, col.label, col.zone, col.x, col.y, col.z, 0.38);
  }
  for (const bp of facility.buildableParts) {
    checkGrounded(bp.id, bp.partName, bp.zone, bp.x, bp.y, bp.z, 0.30);
  }

  // 4. Audit EVERY Interactive Object (Doorway Blocking, Accessibility, Bounds, Range Overlaps)
  const interactables: InteractiveAuditEntry[] = [];
  const addAudit = (id: string, label: string, kind: string, zone: ZoneId, x: number, y: number, z: number, range: number) => {
    interactables.push({
      id,
      label,
      kind,
      zone,
      x,
      y,
      z,
      range,
      accessible: false,
      blockedByDoorway: false,
      overlappingRangeWith: [],
    });
  };

  addAudit('power_switch', 'Main Power Breaker', 'power', 'power', facility.powerSwitch.x, 1.45, facility.powerSwitch.z, 2.6);
  addAudit('ordnance_locker', 'Ordnance Locker', 'machine', facility.getZoneAt(facility.ordnanceLocker.x, facility.ordnanceLocker.z), facility.ordnanceLocker.x, 1.0, facility.ordnanceLocker.z, 2.6);
  addAudit('overclock_station', 'Overclock Station', 'machine', 'testing', facility.overclockStation.x, 1.2, facility.overclockStation.z, 2.8);

  for (const s of facility.bioStims) addAudit(s.id, s.shortName, 'biostim', s.zone, s.x, 1.2, s.z, 2.5);
  for (const w of facility.wallBuys) addAudit(w.id, `Wall-Buy ${w.weaponId}`, 'wallbuy', w.zone, w.x, 1.55, w.z, 2.4);
  for (const d of facility.questDossiers) addAudit(d.id, d.label, 'quest_dossier', d.zone, d.x, d.y, d.z, 2.3);
  for (const c of facility.dataCores) addAudit(c.id, c.label, 'quest_core', c.zone, c.x, c.y, c.z, 2.3);
  for (const t of facility.questTerminals) addAudit(t.id, t.label, 'quest_terminal', t.zone, t.x, 1.2, t.z, 2.5);
  for (const col of facility.questCollectibles) addAudit(col.id, col.label, 'quest_coil', col.zone, col.x, col.y, col.z, 2.4);
  for (const v of facility.questValves) addAudit(v.id, v.label, 'quest_valve', v.zone, v.x, v.y, v.z, 2.4);
  for (const sw of facility.questSwitches) addAudit(sw.id, `${sw.label} [${sw.symbol}]`, 'quest_switch', sw.zone, sw.x, sw.y, sw.z, 2.4);
  for (const p of facility.prototypePedestals) addAudit(p.id, p.label, 'quest_pedestal', p.zone, p.x, 1.2, p.z, 2.6);
  for (const tr of facility.traps) addAudit(tr.id, tr.name, 'trap', tr.zone, tr.consoleX, 1.1, tr.consoleZ, 2.5);
  for (const bp of facility.buildableParts) addAudit(bp.id, bp.partName, 'buildable_part', bp.zone, bp.x, bp.y, bp.z, 2.3);
  for (const wb of facility.workbenches) addAudit(wb.id, wb.label, 'workbench', wb.zone, wb.x, 1.0, wb.z, 2.6);
  // Phase 3: Audit PROJECT ECHO terminal & environmental clues
  const echoTerm = facility.projectEcho.terminal;
  addAudit(echoTerm.id, echoTerm.label, 'echo_terminal', echoTerm.zone, echoTerm.x, echoTerm.y, echoTerm.z, 2.6);
  for (const clue of facility.projectEcho.clues) {
    addAudit(clue.id, clue.label, 'echo_clue', clue.zone, clue.x, clue.y, clue.z, 2.4);
  }
  // Phase 6.5.2: Audit PROJECT ECHO: BLACKBOX interactables
  if (facility.blackbox) {
    for (const tape of facility.blackbox.tapes) {
      addAudit(tape.id, tape.label, 'blackbox_tape', tape.zone, tape.x, tape.y, tape.z, 2.4);
    }
    const td = facility.blackbox.tapeDeck;
    addAudit(td.id, td.label, 'blackbox_tapedeck', td.zone, td.x, td.y, td.z, 2.5);
    for (const g of facility.blackbox.gauges) {
      addAudit(g.id, g.label, 'blackbox_gauge', g.zone, g.x, g.y, g.z, 2.6);
    }
    const fc = facility.blackbox.freqConsole;
    addAudit(fc.id, fc.label, 'blackbox_console', fc.zone, fc.x, fc.y, fc.z, 2.6);
    for (const v of facility.blackbox.valves) {
      addAudit(v.id, v.label, 'blackbox_valve', v.zone, v.x, v.y, v.z, 2.3);
    }
    const up = facility.blackbox.uploadConsole;
    addAudit(up.id, up.label, 'blackbox_upload', up.zone, up.x, up.y, up.z, 2.5);
  }
  // Phase 3: Audit ALL movable Ordnance Locker spawn pads (not just initial index 0)
  for (let oi = 1; oi < facility.ordnanceLocations.length; oi++) {
    const ol = facility.ordnanceLocations[oi];
    addAudit(`ordnance_pad_${oi}`, `Ordnance Pad #${oi} (${ol.zone})`, 'ordnance_pad', ol.zone, ol.x, 1.0, ol.z, 2.6);
  }

  const isInsideDoorwayClearance = (x: number, z: number): string | null => {
    for (const d of facility.doors) {
      const halfSpan = d.width * 0.5 + 0.15;
      const depth = 1.45;
      if (d.orientation === 'EW') {
        if (Math.abs(x - d.x) <= halfSpan && Math.abs(z - d.z) <= depth) return d.id;
      } else {
        if (Math.abs(z - d.z) <= halfSpan && Math.abs(x - d.x) <= depth) return d.id;
      }
    }
    return null;
  };

  const isBlockingWindowLanding = (x: number, z: number): string | null => {
    for (const w of facility.windows) {
      const lx = w.x + w.inwardX * 0.9;
      const lz = w.z + w.inwardZ * 0.9;
      if (Math.hypot(x - lx, z - lz) < 1.15) return w.id;
    }
    return null;
  };

  // Phase 3: Check ALL solid prop/machine colliders against Doorway Clearance & Window Landing zones
  for (let i = 0; i < facility.colliders.length; i++) {
    const c = facility.colliders[i];
    if (c.kind !== 'prop' && c.kind !== 'machine') continue;
    if ((c.minY ?? 0) > 0.5) continue; // elevated platform props do not block ground-level doors/windows
    const cx = (c.minX + c.maxX) * 0.5;
    const cz = (c.minZ + c.maxZ) * 0.5;
    for (const d of facility.doors) {
      const halfSpan = d.width * 0.5 + 0.05;
      const depth = 1.35;
      const doorBox: AABB =
        d.orientation === 'EW'
          ? { minX: d.x - halfSpan, maxX: d.x + halfSpan, minZ: d.z - depth, maxZ: d.z + depth }
          : { minX: d.x - depth, maxX: d.x + depth, minZ: d.z - halfSpan, maxZ: d.z + halfSpan };
      if (aabbOverlapAmount(c, doorBox) > 0.08) {
        overlappingColliderSet.add(i);
        pushIssue(
          'error',
          'doorway',
          c.tag || `col_${i}`,
          facility.getZoneAt(cx, cz),
          `Solid object "${c.tag || i}" intrudes into doorway clearance zone of "${d.id}".`,
          cx,
          1.0,
          cz
        );
      }
    }
    for (const w of facility.windows) {
      const lx = w.x + w.inwardX * 0.95;
      const lz = w.z + w.inwardZ * 0.95;
      const winBox: AABB = { minX: lx - 0.82, maxX: lx + 0.82, minZ: lz - 0.82, maxZ: lz + 0.82 };
      if (aabbOverlapAmount(c, winBox) > 0.08) {
        overlappingColliderSet.add(i);
        pushIssue(
          'error',
          'doorway',
          c.tag || `col_${i}`,
          facility.getZoneAt(cx, cz),
          `Solid object "${c.tag || i}" intrudes into zombie window landing of "${w.id}".`,
          cx,
          1.0,
          cz
        );
      }
    }
  }

  let accessibleCount = 0;
  for (const item of interactables) {
    // Bounds check
    if (!isInsidePlayableFacility(item.x, item.z, 0.55)) {
      pushIssue('error', 'bounds', item.id, item.zone, `"${item.label}" is positioned outside playable facility bounds.`, item.x, item.y, item.z);
    }

    // Doorway blocking check
    const blockedDoor = isInsideDoorwayClearance(item.x, item.z);
    if (blockedDoor) {
      item.blockedByDoorway = true;
      pushIssue('error', 'doorway', item.id, item.zone, `"${item.label}" is obstructing doorway "${blockedDoor}".`, item.x, item.y, item.z);
    }

    // Window landing blocking check
    const blockedWin = isBlockingWindowLanding(item.x, item.z);
    if (blockedWin) {
      pushIssue('error', 'doorway', item.id, item.zone, `"${item.label}" is obstructing zombie window "${blockedWin}".`, item.x, item.y, item.z);
    }

    // Accessibility check: find at least one walkable nav point within interaction range reachable from sector center
    const center = SECTOR_CENTERS[item.zone];
    let foundApproach = false;
    const sampleRadii = [0.0, 0.75, 1.25, 1.75, Math.min(2.1, item.range - 0.25)];
    for (const r of sampleRadii) {
      if (foundApproach) break;
      const steps = r === 0 ? 1 : 12;
      for (let s = 0; s < steps; s++) {
        const ang = (s / steps) * Math.PI * 2;
        const sx = item.x + Math.cos(ang) * r;
        const sz = item.z + Math.sin(ang) * r;
        if (fullNav.isPointReachableFrom(sx, sz, center.x, center.z, 0.42)) {
          foundApproach = true;
          break;
        }
      }
    }
    item.accessible = foundApproach;
    if (foundApproach) {
      accessibleCount++;
    } else {
      pushIssue('error', 'interaction', item.id, item.zone, `"${item.label}" is inaccessible (no clear walkable approach within ${item.range}m).`, item.x, item.y, item.z);
    }
  }

  // Overlapping interactive objects check
  for (let i = 0; i < interactables.length; i++) {
    for (let j = i + 1; j < interactables.length; j++) {
      const a = interactables[i];
      const b = interactables[j];
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 1.15) {
        a.overlappingRangeWith.push(b.id);
        b.overlappingRangeWith.push(a.id);
        pushIssue(
          'error',
          'overlap',
          a.id,
          a.zone,
          `Interactive objects "${a.label}" and "${b.label}" overlap (${d.toFixed(2)}m apart).`,
          a.x,
          a.y,
          a.z
        );
      } else if (d < 1.55 && a.zone === b.zone) {
        a.overlappingRangeWith.push(b.id);
        b.overlappingRangeWith.push(a.id);
        pushIssue(
          'warning',
          'overlap',
          a.id,
          a.zone,
          `Interactive prompts "${a.label}" and "${b.label}" are very close (${d.toFixed(2)}m apart).`,
          a.x,
          a.y,
          a.z
        );
      }
    }
  }

  // 5. Validate Window Spawners (all 17 windows — ground floor clear of obstacles & elevated structures)
  let windowsValid = 0;
  for (const w of facility.windows) {
    const landX = w.x + w.inwardX * 1.15;
    const landZ = w.z + w.inwardZ * 1.15;
    const center = SECTOR_CENTERS[w.zone];
    const landH = facility.getSurfaceHeightAt(landX, landZ);
    const ok = fullNav.isPointReachableFrom(landX, landZ, center.x, center.z, 0.40) && landH <= 0.35;
    if (ok) {
      windowsValid++;
    } else {
      pushIssue(
        'error',
        'spawn',
        w.id,
        w.zone,
        landH > 0.35
          ? `Window "${w.id}" inward landing (${landX.toFixed(1)}, ${landZ.toFixed(1)}) is obstructed by elevated structure (y=${landH.toFixed(2)}m).`
          : `Window "${w.id}" inward landing (${landX.toFixed(1)}, ${landZ.toFixed(1)}) is blocked or unreachable.`,
        landX,
        1.0,
        landZ
      );
    }
  }

  // 6. Validate Ember Hound Ground Spawns (all 30 points — must be walkable, clear, never inside windows)
  let houndSpawnsValid = 0;
  for (const h of facility.houndSpawns) {
    const center = SECTOR_CENTERS[h.zone];
    const inBounds = isInsidePlayableFacility(h.x, h.z, 0);
    const walkable = fullNav.isPointReachableFrom(h.x, h.z, center.x, center.z, 0.52);
    let nearWin = false;
    for (const w of facility.windows) {
      if (Math.hypot(h.x - w.spawnX, h.z - w.spawnZ) < 1.5 || Math.hypot(h.x - w.x, h.z - w.z) < 1.2) {
        nearWin = true;
        break;
      }
    }
    if (inBounds && walkable && !nearWin) {
      houndSpawnsValid++;
    } else {
      pushIssue(
        'error',
        'spawn',
        h.id,
        h.zone,
        `Ember Hound spawn "${h.id}" is invalid (${!inBounds ? 'out-of-bounds' : nearWin ? 'too close to window' : 'blocked/unreachable'}).`,
        h.x,
        0.8,
        h.z
      );
    }
  }

  // 7. Validate Navigation Connectivity Across All 11 Sectors & Elevated Platforms
  const labCenter = SECTOR_CENTERS.lab;
  const allZones = Object.keys(SECTOR_CENTERS) as ZoneId[];
  let sectorsReachable = 0;
  for (const zId of allZones) {
    const c = SECTOR_CENTERS[zId];
    if (fullNav.isPointReachableFrom(c.x, c.z, labCenter.x, labCenter.z, 0.42)) {
      sectorsReachable++;
    } else {
      pushIssue('error', 'navigation', `sector_${zId}`, zId, `Sector "${c.label}" center is disconnected from Starting Lab in nav grid.`, c.x, 1.0, c.z);
    }
  }

  // Verify every elevated flat platform (overlook / mezzanine / gallery / maintenance deck) is reachable via stairs
  for (const surf of facility.walkableSurfaces) {
    if (surf.rampAxis || surf.y0 <= 0.25) continue;
    const cx = (surf.minX + surf.maxX) * 0.5;
    const cz = (surf.minZ + surf.maxZ) * 0.5;
    const zone = facility.getZoneAt(cx, cz);
    const secCenter = SECTOR_CENTERS[zone];
    let reachable = fullNav.isPointReachableFrom(cx, cz, secCenter.x, secCenter.z, 0.32);
    if (!reachable) {
      // Sample inner grid points in case a console sits at exact center
      for (const ox of [-1.0, 0, 1.0]) {
        for (const oz of [-1.0, 0, 1.0]) {
          const tx = Math.max(surf.minX + 0.5, Math.min(surf.maxX - 0.5, cx + ox));
          const tz = Math.max(surf.minZ + 0.5, Math.min(surf.maxZ - 0.5, cz + oz));
          if (fullNav.isPointReachableFrom(tx, tz, secCenter.x, secCenter.z, 0.32)) {
            reachable = true;
            break;
          }
        }
        if (reachable) break;
      }
    }
    if (!reachable) {
      pushIssue('error', 'navigation', surf.id, zone, `Elevated platform "${surf.id}" (y=${surf.y0.toFixed(2)}m) is unreachable via stairs in nav grid.`, cx, surf.y0, cz);
    }
  }

  const byCategory: Record<MapIssueCategory, number> = {
    collision: 0,
    floating: 0,
    intersection: 0,
    doorway: 0,
    interaction: 0,
    overlap: 0,
    spawn: 0,
    navigation: 0,
    bounds: 0,
  };
  let errors = 0;
  let warnings = 0;
  for (const iss of issues) {
    byCategory[iss.category] += 1;
    if (iss.severity === 'error') errors++;
    else warnings++;
  }

  const now = new Date();
  const timestamp = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  return {
    timestamp,
    totalIssues: issues.length,
    errors,
    warnings,
    byCategory,
    issues,
    interactables,
    overlappingColliderIndices: Array.from(overlappingColliderSet),
    stats: {
      sectorsAudited: allZones.length,
      sectorsReachable,
      collidersTotal: facility.colliders.length,
      interactablesTotal: interactables.length,
      interactablesAccessible: accessibleCount,
      windowsValid,
      windowsTotal: facility.windows.length,
      houndSpawnsValid,
      houndSpawnsTotal: facility.houndSpawns.length,
      walkableSurfaces: facility.walkableSurfaces.length,
    },
  };
}

/**
 * Manages 3D wireframe overlays for Developer Mode Map Debugging.
 * All layers are strictly OFF during normal gameplay.
 */
export class MapDebugVisualizer {
  public readonly root = new THREE.Group();
  private collidersGroup = new THREE.Group();
  private issuesGroup = new THREE.Group();
  private interactionsGroup = new THREE.Group();
  private doorwaysGroup = new THREE.Group();
  private navPathsGroup = new THREE.Group();
  private dynamicEntitiesGroup = new THREE.Group();

  public flags: MapDebugVisFlags = {
    colliders: false,
    placementIssues: false,
    interactions: false,
    doorwayZones: false,
    navPaths: false,
  };

  private lastReport: MapValidationReport | null = null;
  private pathRefreshAccum = 0;

  constructor(scene: THREE.Scene) {
    this.root.name = 'MapDebugVisualizer';
    this.root.add(
      this.collidersGroup,
      this.issuesGroup,
      this.interactionsGroup,
      this.doorwaysGroup,
      this.navPathsGroup,
      this.dynamicEntitiesGroup
    );
    this.collidersGroup.visible = false;
    this.issuesGroup.visible = false;
    this.interactionsGroup.visible = false;
    this.doorwaysGroup.visible = false;
    this.navPathsGroup.visible = false;
    this.dynamicEntitiesGroup.visible = false;
    scene.add(this.root);
  }

  public setAllOff(): void {
    this.flags = {
      colliders: false,
      placementIssues: false,
      interactions: false,
      doorwayZones: false,
      navPaths: false,
    };
    this.collidersGroup.visible = false;
    this.issuesGroup.visible = false;
    this.interactionsGroup.visible = false;
    this.doorwaysGroup.visible = false;
    this.navPathsGroup.visible = false;
    this.dynamicEntitiesGroup.visible = false;
  }

  public setFlag(
    key: keyof MapDebugVisFlags,
    value: boolean,
    facility: FacilityMap,
    openDoors: Set<string>,
    report: MapValidationReport
  ): void {
    this.flags[key] = value;
    this.lastReport = report;
    if (key === 'colliders') {
      if (value) this.rebuildColliders(facility, openDoors, report);
      this.collidersGroup.visible = value;
      this.dynamicEntitiesGroup.visible = value;
    } else if (key === 'placementIssues') {
      if (value) this.rebuildPlacementIssues(report);
      this.issuesGroup.visible = value;
    } else if (key === 'interactions') {
      if (value) this.rebuildInteractions(report);
      this.interactionsGroup.visible = value;
    } else if (key === 'doorwayZones') {
      if (value) this.rebuildDoorwayZones(facility, openDoors);
      this.doorwaysGroup.visible = value;
    } else if (key === 'navPaths') {
      this.navPathsGroup.visible = value;
      if (!value) this.navPathsGroup.clear();
    }
  }

  public rebuildAllActive(facility: FacilityMap, openDoors: Set<string>, report: MapValidationReport): void {
    this.lastReport = report;
    if (this.flags.colliders) this.rebuildColliders(facility, openDoors, report);
    if (this.flags.placementIssues) this.rebuildPlacementIssues(report);
    if (this.flags.interactions) this.rebuildInteractions(report);
    if (this.flags.doorwayZones) this.rebuildDoorwayZones(facility, openDoors);
  }

  private rebuildColliders(facility: FacilityMap, openDoors: Set<string>, report: MapValidationReport): void {
    this.collidersGroup.clear();
    const overlapSet = new Set(report.overlappingColliderIndices);
    const matWall = new THREE.MeshBasicMaterial({ color: 0x38d6f0, wireframe: true, transparent: true, opacity: 0.35 });
    const matDoor = new THREE.MeshBasicMaterial({ color: 0xe6a832, wireframe: true, transparent: true, opacity: 0.65 });
    const matMach = new THREE.MeshBasicMaterial({ color: 0x45d178, wireframe: true, transparent: true, opacity: 0.65 });
    const matRail = new THREE.MeshBasicMaterial({ color: 0xffaa22, wireframe: true, transparent: true, opacity: 0.85 });
    const matBuild = new THREE.MeshBasicMaterial({ color: 0xff66cc, wireframe: true, transparent: true, opacity: 0.85 });
    const matShaft = new THREE.MeshBasicMaterial({ color: 0xc05cff, wireframe: true, transparent: true, opacity: 0.6 });
    const matErr = new THREE.MeshBasicMaterial({ color: 0xff2a2a, wireframe: true, transparent: true, opacity: 0.9 });

    for (let i = 0; i < facility.colliders.length; i++) {
      const c = facility.colliders[i];
      if (c.doorId && openDoors.has(c.doorId)) continue;
      const w = Math.max(0.08, c.maxX - c.minX);
      const d = Math.max(0.08, c.maxZ - c.minZ);
      const yMin = c.minY ?? 0;
      const yMax =
        c.maxY ??
        (c.kind === 'wall' || c.kind === 'shaft' ? 3.2 : c.kind === 'prop' ? 1.1 : 2.1);
      const h = Math.max(0.15, yMax - yMin);
      const mat = overlapSet.has(i)
        ? matErr
        : c.kind === 'railing'
        ? matRail
        : c.kind === 'buildable'
        ? matBuild
        : c.kind === 'door'
        ? matDoor
        : c.kind === 'machine' || c.kind === 'prop'
        ? matMach
        : c.kind === 'shaft'
        ? matShaft
        : matWall;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      mesh.position.set((c.minX + c.maxX) * 0.5, yMin + h * 0.5, (c.minZ + c.maxZ) * 0.5);
      this.collidersGroup.add(mesh);
    }
  }

  private rebuildPlacementIssues(report: MapValidationReport): void {
    this.issuesGroup.clear();
    const errMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, wireframe: true });
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xffaa22, wireframe: true });
    const beaconGeo = new THREE.OctahedronGeometry(0.32, 0);
    const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, 3.4, 6);

    for (const iss of report.issues) {
      const mat = iss.severity === 'error' ? errMat : warnMat;
      const beacon = new THREE.Mesh(beaconGeo, mat);
      beacon.position.set(iss.x, Math.max(0.5, iss.y) + 0.4, iss.z);
      const pole = new THREE.Mesh(poleGeo, mat);
      pole.position.set(iss.x, 1.7, iss.z);
      this.issuesGroup.add(beacon, pole);
    }
  }

  private rebuildInteractions(report: MapValidationReport): void {
    this.interactionsGroup.clear();
    const okMat = new THREE.MeshBasicMaterial({ color: 0x45d178, side: THREE.DoubleSide, transparent: true, opacity: 0.45 });
    const warnMat = new THREE.MeshBasicMaterial({ color: 0xf4c430, side: THREE.DoubleSide, transparent: true, opacity: 0.55 });
    const errMat = new THREE.MeshBasicMaterial({ color: 0xff3333, side: THREE.DoubleSide, transparent: true, opacity: 0.7 });
    const pinGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6);

    for (const it of report.interactables) {
      const mat = !it.accessible || it.blockedByDoorway ? errMat : it.overlappingRangeWith.length > 0 ? warnMat : okMat;
      const ringY = Math.max(0.09, it.y > 1.7 ? 1.44 : 0.09);
      const ring = new THREE.Mesh(new THREE.RingGeometry(Math.max(0.15, it.range - 0.07), it.range, 24), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(it.x, ringY, it.z);
      const pin = new THREE.Mesh(pinGeo, mat);
      pin.position.set(it.x, ringY + 1.0, it.z);
      this.interactionsGroup.add(ring, pin);
    }
  }

  private rebuildDoorwayZones(facility: FacilityMap, openDoors: Set<string>): void {
    this.doorwaysGroup.clear();
    const openMat = new THREE.MeshBasicMaterial({ color: 0x45d178, wireframe: true, transparent: true, opacity: 0.55 });
    const lockedMat = new THREE.MeshBasicMaterial({ color: 0xe6a832, wireframe: true, transparent: true, opacity: 0.55 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0x38d6f0, wireframe: true, transparent: true, opacity: 0.5 });

    for (const d of facility.doors) {
      const sx = d.orientation === 'EW' ? d.width : 2.8;
      const sz = d.orientation === 'EW' ? 2.8 : d.width;
      const box = new THREE.Mesh(new THREE.BoxGeometry(sx, 2.8, sz), openDoors.has(d.id) ? openMat : lockedMat);
      box.position.set(d.x, 1.4, d.z);
      this.doorwaysGroup.add(box);
    }
    for (const w of facility.windows) {
      const lx = w.x + w.inwardX * 0.9;
      const lz = w.z + w.inwardZ * 0.9;
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), winMat);
      box.position.set(lx, 0.9, lz);
      this.doorwaysGroup.add(box);
    }
  }

  public updateDynamic(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    zombieMgr: ZombieManager,
    navGrid: NavGrid
  ): void {
    this.pathRefreshAccum += dt;
    if (this.pathRefreshAccum < 0.12) return;
    this.pathRefreshAccum = 0;

    if (this.flags.colliders) {
      this.dynamicEntitiesGroup.clear();
      const pMat = new THREE.MeshBasicMaterial({ color: 0x38f2ff, wireframe: true });
      const pCyl = new THREE.Mesh(new THREE.CylinderGeometry(PLAYER_RADIUS, PLAYER_RADIUS, 1.7, 12), pMat);
      pCyl.position.set(playerX, playerY - 1.65 + 0.85, playerZ);
      this.dynamicEntitiesGroup.add(pCyl);

      const zMat = new THREE.MeshBasicMaterial({ color: 0xff6b2b, wireframe: true });
      const zGeo = new THREE.CylinderGeometry(ZOMBIE_RADIUS, ZOMBIE_RADIUS, 1.6, 10);
      for (const z of zombieMgr.zombies) {
        if (z.aiState === 'DEAD') continue;
        const m = new THREE.Mesh(zGeo, zMat);
        m.position.set(z.root.position.x, z.root.position.y + 0.8, z.root.position.z);
        this.dynamicEntitiesGroup.add(m);
      }
    }

    if (this.flags.navPaths) {
      this.navPathsGroup.clear();
      const lineMat = new THREE.LineBasicMaterial({ color: 0x39ff7a });
      const stuckMat = new THREE.LineBasicMaterial({ color: 0xff3333 });

      for (const z of zombieMgr.zombies) {
        if (z.aiState === 'DEAD' || z.entryPhase !== 'in_map') continue;
        const pts: THREE.Vector3[] = [new THREE.Vector3(z.root.position.x, z.root.position.y + 0.35, z.root.position.z)];
        if (z.aiState === 'WANDER' && z.wanderPath.length > 0) {
          for (let k = z.wanderWaypointIdx; k < z.wanderPath.length; k++) {
            pts.push(new THREE.Vector3(z.wanderPath[k][0], 0.35, z.wanderPath[k][1]));
          }
        } else {
          const path = navGrid.findPath(z.root.position.x, z.root.position.z, playerX, playerZ);
          for (const wp of path.slice(0, 12)) {
            pts.push(new THREE.Vector3(wp[0], 0.35, wp[1]));
          }
        }
        if (pts.length >= 2) {
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          this.navPathsGroup.add(new THREE.Line(geo, z.stuckTimer > 0.5 ? stuckMat : lineMat));
        }
      }
    }
  }

  public getLastReport(): MapValidationReport | null {
    return this.lastReport;
  }
}

export interface EasterEggObjectAuditItem {
  id: string;
  quest: 'PROJECT_ECHO' | 'BLACKBOX' | 'PROTOCOL_GENESIS' | 'XR9_UPGRADE';
  label: string;
  zone: ZoneId;
  x: number;
  y: number;
  z: number;
  approachX: number;
  approachY: number;
  approachZ: number;
  insideForeignCollider: string | null;
  approachBlockedBy: string | null;
  losStandingClear: boolean;
  losCrouchingClear: boolean;
  losProneClear: boolean;
  losBlockerTag: string | null;
  issues: string[];
}

export interface EasterEggClearanceAuditReport {
  totalInspected: number;
  obstructedCount: number;
  obstructedIds: string[];
  items: EasterEggObjectAuditItem[];
}

export function auditEasterEggClearance(facility: FacilityMap): EasterEggClearanceAuditReport {
  const items: EasterEggObjectAuditItem[] = [];
  const raycaster = new THREE.Raycaster();
  const solidTargets = facility.getSolidRaycastTargets();

  const findColliderAt = (
    x: number,
    y: number,
    z: number,
    radius: number,
    ignoreTag?: string,
    allowWallMount = false
  ): string | null => {
    for (const c of facility.colliders) {
      if (ignoreTag && c.tag && (c.tag === ignoreTag || c.tag.includes(ignoreTag))) continue;
      if (c.kind === 'door') continue;
      if (allowWallMount && c.kind === 'wall') continue;
      const minY = c.minY ?? -12;
      const maxY = c.maxY ?? 6;
      if (y < minY - 0.05 || y > maxY + 0.05) continue;
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        return c.tag || `${c.kind}@(${c.minX.toFixed(1)},${c.minZ.toFixed(1)})`;
      }
    }
    return null;
  };

  const checkLos = (
    ox: number,
    oy: number,
    oz: number,
    tx: number,
    ty: number,
    tz: number,
    ignoreOwnObject?: THREE.Object3D | null
  ): { clear: boolean; blocker: string | null } => {
    const origin = new THREE.Vector3(ox, oy, oz);
    const target = new THREE.Vector3(tx, ty, tz);
    const dir = target.clone().sub(origin);
    const dist = dir.length();
    if (dist < 0.08) return { clear: true, blocker: null };
    dir.normalize();
    raycaster.set(origin, dir);
    raycaster.near = 0.05;
    raycaster.far = Math.max(0.06, dist - 0.48);

    const hits = raycaster.intersectObjects(solidTargets, true);
    for (const h of hits) {
      let cur: THREE.Object3D | null = h.object;
      let isOwn = false;
      while (cur) {
        if (ignoreOwnObject && cur === ignoreOwnObject) {
          isOwn = true;
          break;
        }
        cur = cur.parent;
      }
      if (isOwn) continue;
      return { clear: false, blocker: h.object.name || h.object.parent?.name || 'solid_mesh' };
    }
    return { clear: true, blocker: null };
  };

  const inspectObj = (cfg: {
    id: string;
    quest: EasterEggObjectAuditItem['quest'];
    label: string;
    zone: ZoneId;
    x: number;
    y: number;
    z: number;
    approachX: number;
    approachZ: number;
    baseFloorY?: number;
    ignoreTag?: string;
    ownObject?: THREE.Object3D | null;
    wallMounted?: boolean;
  }) => {
    const floorY = cfg.baseFloorY ?? facility.getSurfaceHeightAt(cfg.approachX, cfg.approachZ);
    const insideForeignCollider = findColliderAt(cfg.x, cfg.y, cfg.z, 0.12, cfg.ignoreTag, Boolean(cfg.wallMounted));
    const approachBlockedBy = findColliderAt(cfg.approachX, floorY + 0.9, cfg.approachZ, 0.32, cfg.ignoreTag, false);
    const losStand = checkLos(cfg.approachX, floorY + 1.65, cfg.approachZ, cfg.x, cfg.y, cfg.z, cfg.ownObject);
    const losCrouch = checkLos(cfg.approachX, floorY + 1.10, cfg.approachZ, cfg.x, cfg.y, cfg.z, cfg.ownObject);
    const losProne = checkLos(cfg.approachX, floorY + 0.55, cfg.approachZ, cfg.x, cfg.y, cfg.z, cfg.ownObject);

    const issues: string[] = [];
    if (insideForeignCollider) issues.push(`inside_collider:${insideForeignCollider}`);
    if (approachBlockedBy) issues.push(`approach_blocked:${approachBlockedBy}`);
    if (!losStand.clear) issues.push(`los_standing_blocked:${losStand.blocker}`);
    if (!losCrouch.clear) issues.push(`los_crouching_blocked:${losCrouch.blocker}`);

    items.push({
      id: cfg.id,
      quest: cfg.quest,
      label: cfg.label,
      zone: cfg.zone,
      x: Number(cfg.x.toFixed(2)),
      y: Number(cfg.y.toFixed(2)),
      z: Number(cfg.z.toFixed(2)),
      approachX: Number(cfg.approachX.toFixed(2)),
      approachY: Number(floorY.toFixed(2)),
      approachZ: Number(cfg.approachZ.toFixed(2)),
      insideForeignCollider,
      approachBlockedBy,
      losStandingClear: losStand.clear,
      losCrouchingClear: losCrouch.clear,
      losProneClear: losProne.clear,
      losBlockerTag: losStand.blocker || losCrouch.blocker || losProne.blocker,
      issues,
    });
  };

  // 1. PROJECT ECHO (Easy) — Terminal + 3 Clues
  const et = facility.projectEcho.terminal;
  inspectObj({
    id: et.id,
    quest: 'PROJECT_ECHO',
    label: et.label,
    zone: et.zone,
    x: et.x,
    y: et.y,
    z: et.z + 0.35,
    approachX: et.x,
    approachZ: et.z + 1.5,
    ignoreTag: 'echo_research_terminal',
    ownObject: null,
  });
  for (const c of facility.projectEcho.clues) {
    const deskTag =
      c.id === 'echo_clue_research'
        ? 'research_lab_desk_sw'
        : c.id === 'echo_clue_barracks'
          ? 'barracks_mess_se'
          : `crate_${c.id}`;
    inspectObj({
      id: c.id,
      quest: 'PROJECT_ECHO',
      label: c.label,
      zone: c.zone,
      x: c.x,
      y: c.y + 0.08,
      z: c.z,
      approachX: c.teleportPos.x,
      approachZ: c.teleportPos.z,
      ignoreTag: deskTag,
      ownObject: c.mesh,
    });
  }

  // 2. PROJECT ECHO: BLACKBOX (Medium) — Tapes, Tape Deck, Gauges, Freq Console, Valves, Upload Console
  if (facility.blackbox) {
    for (const t of facility.blackbox.tapes) {
      inspectObj({
        id: t.id,
        quest: 'BLACKBOX',
        label: t.label,
        zone: t.zone,
        x: t.x,
        y: t.y + 0.08,
        z: t.z,
        approachX: t.teleportPos.x,
        approachZ: t.teleportPos.z,
        ignoreTag: `crate_${t.id}`,
        ownObject: t.root,
      });
    }
    const td = facility.blackbox.tapeDeck;
    inspectObj({
      id: td.id,
      quest: 'BLACKBOX',
      label: td.label,
      zone: td.zone,
      x: td.x,
      y: td.y,
      z: td.z,
      approachX: td.teleportPos.x,
      approachZ: td.teleportPos.z,
      ignoreTag: 'bb_tape_deck',
      ownObject: td.root,
    });
    for (const g of facility.blackbox.gauges) {
      inspectObj({
        id: g.id,
        quest: 'BLACKBOX',
        label: g.label,
        zone: g.zone,
        x: g.x,
        y: g.y,
        z: g.z,
        approachX: g.teleportPos.x,
        approachZ: g.teleportPos.z,
        ownObject: g.root,
        wallMounted: true,
      });
    }
    const fc = facility.blackbox.freqConsole;
    inspectObj({
      id: fc.id,
      quest: 'BLACKBOX',
      label: fc.label,
      zone: fc.zone,
      x: fc.x,
      y: fc.y,
      z: fc.z,
      approachX: fc.teleportPos.x,
      approachZ: fc.teleportPos.z,
      ignoreTag: 'bb_freq_console',
      ownObject: fc.root,
    });
    for (const v of facility.blackbox.valves) {
      inspectObj({
        id: v.id,
        quest: 'BLACKBOX',
        label: v.label,
        zone: v.zone,
        x: v.x,
        y: v.y,
        z: v.z,
        approachX: v.teleportPos.x,
        approachZ: v.teleportPos.z,
        ownObject: v.root,
        wallMounted: true,
      });
    }
    const up = facility.blackbox.uploadConsole;
    inspectObj({
      id: up.id,
      quest: 'BLACKBOX',
      label: up.label,
      zone: up.zone,
      x: up.x,
      y: up.y,
      z: up.z,
      approachX: up.teleportPos.x,
      approachZ: up.teleportPos.z,
      ignoreTag: 'bb_upload_console',
      ownObject: up.root,
    });
  }

  // 3. PROTOCOL: GENESIS (Main Easter Egg) — Harvesters, Sub-Level Zero terminals/intercoms/relays/workbench
  for (const h of Object.values(facility.harvesters)) {
    inspectObj({
      id: h.spec.id,
      quest: 'PROTOCOL_GENESIS',
      label: `${h.spec.code} (${h.spec.zone})`,
      zone: h.spec.zone,
      x: h.spec.x,
      y: h.spec.y + 1.2,
      z: h.spec.z,
      approachX: h.spec.teleportPos.x,
      approachZ: h.spec.teleportPos.z,
      ignoreTag: h.spec.id,
      ownObject: h.root,
    });
  }
  const slzWb = facility.workbenches.find((w) => w.zone === 'sublevel_zero');
  if (slzWb) {
    inspectObj({
      id: slzWb.id,
      quest: 'PROTOCOL_GENESIS',
      label: slzWb.label,
      zone: 'sublevel_zero',
      x: slzWb.x,
      y: -7.0,
      z: slzWb.z,
      approachX: slzWb.x + Math.sin(slzWb.facing) * 1.4,
      approachZ: slzWb.z + Math.cos(slzWb.facing) * 1.4,
      baseFloorY: -8.0,
      ignoreTag: slzWb.id,
    });
  }
  inspectObj({
    id: 'genesis_slz_terminal',
    quest: 'PROTOCOL_GENESIS',
    label: 'Sub-Level Zero Main Terminal',
    zone: 'sublevel_zero',
    x: 32.1,
    y: -6.8,
    z: -85.8,
    approachX: 30.5,
    approachZ: -85.8,
    baseFloorY: -8.0,
    ignoreTag: 'slz_ops_mainframe',
  });
  inspectObj({
    id: 'genesis_cell_a_intercom',
    quest: 'PROTOCOL_GENESIS',
    label: 'Cell A Intercom (Vance)',
    zone: 'sublevel_zero',
    x: 29.1,
    y: -6.8,
    z: -72.75,
    approachX: 29.1,
    approachZ: -74.2,
    baseFloorY: -8.0,
    wallMounted: true,
  });
  inspectObj({
    id: 'genesis_cell_b_intercom',
    quest: 'PROTOCOL_GENESIS',
    label: 'Cell B Intercom (Julian)',
    zone: 'sublevel_zero',
    x: 13.5,
    y: -6.8,
    z: -72.75,
    approachX: 13.5,
    approachZ: -74.2,
    baseFloorY: -8.0,
    wallMounted: true,
  });
  inspectObj({
    id: 'genesis_testing_console',
    quest: 'PROTOCOL_GENESIS',
    label: 'Testing Chamber Staging Console',
    zone: 'sublevel_zero',
    x: -4.5,
    y: -5.0,
    z: -91.0,
    approachX: -3.2,
    approachZ: -91.0,
    baseFloorY: -6.0,
    ignoreTag: 'slz_testing_obs_console',
  });
  inspectObj({
    id: 'ascendant_console',
    quest: 'PROTOCOL_GENESIS',
    label: 'Observation Sanctum Console / Disruptor',
    zone: 'sublevel_zero',
    x: 27.35,
    y: -6.8,
    z: -98.0,
    approachX: 28.8,
    approachZ: -98.0,
    baseFloorY: -8.0,
    ignoreTag: 'slz_sanctum',
  });
  inspectObj({
    id: 'ascendant_relay_nw',
    quest: 'PROTOCOL_GENESIS',
    label: 'Emergency Purge Relay NW',
    zone: 'sublevel_zero',
    x: 25.4,
    y: -6.8,
    z: -102.2,
    approachX: 26.5,
    approachZ: -101.0,
    baseFloorY: -8.0,
    ignoreTag: 'relay',
    wallMounted: true,
  });
  inspectObj({
    id: 'ascendant_relay_se',
    quest: 'PROTOCOL_GENESIS',
    label: 'Emergency Purge Relay SE',
    zone: 'sublevel_zero',
    x: 36.0,
    y: -6.8,
    z: -93.8,
    approachX: 34.8,
    approachZ: -95.0,
    baseFloorY: -8.0,
    ignoreTag: 'relay',
    wallMounted: true,
  });

  // 4. XR-9 UPGRADE QUEST INFRASTRUCTURE (part of PROTOCOL: GENESIS)
  for (const node of facility.xr9UpgradeNodes) {
    const floorY = facility.getSurfaceHeightAt(node.x, node.z);
    // Compute a natural 1.3m inward approach point inside the SAME zone with clear standing LOS
    let ax = node.x;
    let az = node.z;
    const dirs: Array<[number, number]> = [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]];
    for (const [dx, dz] of dirs) {
      const tx = node.x + dx;
      const tz = node.z + dz;
      if (facility.getZoneAt(tx, tz) !== node.zone) continue;
      if (findColliderAt(tx, floorY + 0.9, tz, 0.35, node.id)) continue;
      if (checkLos(tx, floorY + 1.65, tz, node.x, Math.max(floorY + 0.75, node.y), node.z, node.root).clear) {
        ax = tx;
        az = tz;
        break;
      }
    }
    inspectObj({
      id: node.id,
      quest: 'XR9_UPGRADE',
      label: node.label,
      zone: node.zone,
      x: node.x,
      y: Math.max(floorY + 0.75, node.y),
      z: node.z,
      approachX: ax,
      approachZ: az,
      baseFloorY: floorY,
      ignoreTag: node.id,
      ownObject: node.root,
      wallMounted: true,
    });
  }

  const obstructed = items.filter((it) => it.issues.length > 0);
  return {
    totalInspected: items.length,
    obstructedCount: obstructed.length,
    obstructedIds: obstructed.map((it) => it.id),
    items,
  };
}

