import { AABB } from './types';

/**
 * 2D Grid + BFS Flow Field for guaranteed zombie navigation around walls,
 * locked doors, and facility furniture.
 */
export class NavGrid {
  public readonly minX = -46;
  public readonly maxX = 48;
  public readonly minZ = -106;
  public readonly maxZ = 64;
  public readonly cellSize = 1.0;
  public readonly cols: number;
  public readonly rows: number;

  private blocked: Uint8Array;
  private edgeBlocked: Uint8Array; // 4-bit mask per cell: 1=E(+c), 2=W(-c), 4=S(+r), 8=N(-r)
  private cellHeight: Float32Array;
  private dist: Int16Array;
  private componentId: Int16Array;
  private astarGScore: Float32Array;
  private astarParent: Int32Array;
  private astarClosed: Uint8Array;
  private componentCells: Map<number, number[]> = new Map();
  private lastGoalIdx = -1;
  private colliders: AABB[] = [];
  private openDoors = new Set<string>();
  private surfaceHeightFn: ((x: number, z: number) => number) | null = null;
  private readonly maxStepHeight = 0.78;
  private railingEdgesBlockedCount = 0;

  constructor() {
    this.cols = Math.ceil((this.maxX - this.minX) / this.cellSize);
    this.rows = Math.ceil((this.maxZ - this.minZ) / this.cellSize);
    const total = this.cols * this.rows;
    this.blocked = new Uint8Array(total);
    this.edgeBlocked = new Uint8Array(total);
    this.cellHeight = new Float32Array(total);
    this.dist = new Int16Array(total);
    this.componentId = new Int16Array(total);
    this.astarGScore = new Float32Array(total);
    this.astarParent = new Int32Array(total);
    this.astarClosed = new Uint8Array(total);
  }

  public getBlockedGrid(): { cols: number; rows: number; minX: number; minZ: number; cellSize: number; blocked: Uint8Array } {
    return {
      cols: this.cols,
      rows: this.rows,
      minX: this.minX,
      minZ: this.minZ,
      cellSize: this.cellSize,
      blocked: this.blocked,
    };
  }

  public getNavigationDiagnostics(): {
    cols: number;
    rows: number;
    blockedCells: number;
    railingEdgesBlocked: number;
    connectedComponents: number;
    largestComponentCells: number;
  } {
    let blockedCells = 0;
    for (let i = 0; i < this.blocked.length; i++) {
      if (this.blocked[i]) blockedCells++;
    }
    let largest = 0;
    for (const cells of this.componentCells.values()) {
      if (cells.length > largest) largest = cells.length;
    }
    return {
      cols: this.cols,
      rows: this.rows,
      blockedCells,
      railingEdgesBlocked: this.railingEdgesBlockedCount,
      connectedComponents: this.componentCells.size,
      largestComponentCells: largest,
    };
  }

  public setSurfaceHeightFn(fn: ((x: number, z: number) => number) | null): void {
    this.surfaceHeightFn = fn;
    this.rebuildBlocked();
    this.lastGoalIdx = -1;
  }

  public setColliders(
    colliders: AABB[],
    openDoors: Set<string>,
    surfaceHeightFn?: (x: number, z: number) => number
  ): void {
    this.colliders = colliders;
    this.openDoors = openDoors;
    if (surfaceHeightFn !== undefined) {
      this.surfaceHeightFn = surfaceHeightFn;
    }
    this.rebuildBlocked();
    this.lastGoalIdx = -1;
  }

  public invalidateFlowField(): void {
    this.lastGoalIdx = -1;
  }

  private segmentIntersectsBox2D(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number
  ): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    let tMin = 0;
    let tMax = 1;
    if (Math.abs(dx) < 1e-8) {
      if (x1 < minX || x1 > maxX) return false;
    } else {
      const inv = 1 / dx;
      let t1 = (minX - x1) * inv;
      let t2 = (maxX - x1) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
    if (Math.abs(dz) < 1e-8) {
      if (z1 < minZ || z1 > maxZ) return false;
    } else {
      const inv = 1 / dz;
      let t1 = (minZ - z1) * inv;
      let t2 = (maxZ - z1) * inv;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
    return tMax >= 0 && tMin <= 1;
  }

  private canTraverseCardinal(idxA: number, idxB: number, dirBit: number): boolean {
    if (this.blocked[idxB]) return false;
    if ((this.edgeBlocked[idxA] & dirBit) !== 0) return false;
    if (Math.abs(this.cellHeight[idxB] - this.cellHeight[idxA]) > this.maxStepHeight) return false;
    return true;
  }

  public rebuildBlocked(): void {
    this.blocked.fill(0);
    this.edgeBlocked.fill(0);
    this.cellHeight.fill(0);
    this.railingEdgesBlockedCount = 0;
    const pad = 0.28;
    for (let r = 0; r < this.rows; r++) {
      const cz = this.minZ + (r + 0.5) * this.cellSize;
      for (let c = 0; c < this.cols; c++) {
        const cx = this.minX + (c + 0.5) * this.cellSize;
        const idx = r * this.cols + c;
        const cellH = this.surfaceHeightFn ? this.surfaceHeightFn(cx, cz) : 0;
        this.cellHeight[idx] = cellH;
        for (let i = 0; i < this.colliders.length; i++) {
          const b = this.colliders[i];
          if (b.doorId && this.openDoors.has(b.doorId)) continue;
          // Thin safety railings are handled via directional edge blocking below so narrow
          // catwalks remain walkable along their length while crossing a railing is forbidden.
          if (b.kind === 'railing') continue;
          if (b.minY !== undefined && b.maxY !== undefined) {
            if (cellH + 1.65 <= b.minY + 0.05 || cellH >= b.maxY - 0.05) continue;
          }
          if (cx >= b.minX - pad && cx <= b.maxX + pad && cz >= b.minZ - pad && cz <= b.maxZ + pad) {
            this.blocked[idx] = 1;
            break;
          }
        }
      }
    }

    // Build directional railing edge-blocking bitmask across adjacent cell boundaries
    const railPad = 0.14;
    for (let i = 0; i < this.colliders.length; i++) {
      const b = this.colliders[i];
      if (b.kind !== 'railing') continue;
      if (b.doorId && this.openDoors.has(b.doorId)) continue;
      const cMin = Math.max(0, Math.floor((b.minX - 1.2 - this.minX) / this.cellSize));
      const cMax = Math.min(this.cols - 1, Math.ceil((b.maxX + 1.2 - this.minX) / this.cellSize));
      const rMin = Math.max(0, Math.floor((b.minZ - 1.2 - this.minZ) / this.cellSize));
      const rMax = Math.min(this.rows - 1, Math.ceil((b.maxZ + 1.2 - this.minZ) / this.cellSize));
      const bMinX = b.minX - railPad;
      const bMaxX = b.maxX + railPad;
      const bMinZ = b.minZ - railPad;
      const bMaxZ = b.maxZ + railPad;

      for (let r = rMin; r <= rMax; r++) {
        const cz = this.minZ + (r + 0.5) * this.cellSize;
        for (let c = cMin; c <= cMax; c++) {
          const cx = this.minX + (c + 0.5) * this.cellSize;
          const idx = r * this.cols + c;
          const hA = this.cellHeight[idx];

          // East edge (c -> c+1)
          if (c + 1 < this.cols) {
            const eIdx = idx + 1;
            const hB = this.cellHeight[eIdx];
            const minH = Math.min(hA, hB);
            const maxH = Math.max(hA, hB);
            const vertOverlap = b.minY === undefined || b.maxY === undefined
              || (maxH + 1.65 > b.minY + 0.05 && minH < b.maxY - 0.05);
            if (vertOverlap && this.segmentIntersectsBox2D(cx, cz, cx + this.cellSize, cz, bMinX, bMaxX, bMinZ, bMaxZ)) {
              if ((this.edgeBlocked[idx] & 1) === 0) this.railingEdgesBlockedCount++;
              this.edgeBlocked[idx] |= 1; // E
              this.edgeBlocked[eIdx] |= 2; // W
            }
          }

          // South edge (r -> r+1)
          if (r + 1 < this.rows) {
            const sIdx = idx + this.cols;
            const hB = this.cellHeight[sIdx];
            const minH = Math.min(hA, hB);
            const maxH = Math.max(hA, hB);
            const vertOverlap = b.minY === undefined || b.maxY === undefined
              || (maxH + 1.65 > b.minY + 0.05 && minH < b.maxY - 0.05);
            if (vertOverlap && this.segmentIntersectsBox2D(cx, cz, cx, cz + this.cellSize, bMinX, bMaxX, bMinZ, bMaxZ)) {
              if ((this.edgeBlocked[idx] & 4) === 0) this.railingEdgesBlockedCount++;
              this.edgeBlocked[idx] |= 4; // S
              this.edgeBlocked[sIdx] |= 8; // N
            }
          }
        }
      }
    }

    this.rebuildComponents();
  }

  private rebuildComponents(): void {
    this.componentId.fill(-1);
    this.componentCells.clear();
    const total = this.cols * this.rows;
    const queue = new Int32Array(total);
    const dirs: Array<[number, number, number]> = [
      [1, 0, 1], [-1, 0, 2], [0, 1, 4], [0, -1, 8],
    ];
    let nextComp = 0;

    for (let start = 0; start < total; start++) {
      if (this.blocked[start] || this.componentId[start] !== -1) continue;
      const comp = nextComp++;
      const cells: number[] = [];
      let head = 0;
      let tail = 0;
      this.componentId[start] = comp;
      queue[tail++] = start;

      while (head < tail) {
        const idx = queue[head++];
        cells.push(idx);
        const c = idx % this.cols;
        const r = (idx - c) / this.cols;
        for (let i = 0; i < 4; i++) {
          const nc = c + dirs[i][0];
          const nr = r + dirs[i][1];
          if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
          const nIdx = nr * this.cols + nc;
          if (this.componentId[nIdx] !== -1) continue;
          if (!this.canTraverseCardinal(idx, nIdx, dirs[i][2])) continue;
          this.componentId[nIdx] = comp;
          queue[tail++] = nIdx;
        }
      }
      this.componentCells.set(comp, cells);
    }
  }

  private worldToCell(x: number, z: number): [number, number] {
    const c = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.minX) / this.cellSize)));
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.minZ) / this.cellSize)));
    return [c, r];
  }

  private cellToWorld(c: number, r: number): [number, number] {
    return [
      this.minX + (c + 0.5) * this.cellSize,
      this.minZ + (r + 0.5) * this.cellSize,
    ];
  }

  private findNearestOpenCell(x: number, z: number): number {
    const [gc, gr] = this.worldToCell(x, z);
    const idx = gr * this.cols + gc;
    if (!this.blocked[idx]) return idx;

    for (let radius = 1; radius <= 4; radius++) {
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          if (Math.abs(dc) !== radius && Math.abs(dr) !== radius) continue;
          const nc = gc + dc;
          const nr = gr + dr;
          if (nc >= 0 && nc < this.cols && nr >= 0 && nr < this.rows) {
            const nIdx = nr * this.cols + nc;
            if (!this.blocked[nIdx]) return nIdx;
          }
        }
      }
    }
    return idx;
  }

  /**
   * Returns true if (x, z) is on a walkable nav cell and clear of all active colliders by `clearance`.
   */
  public isPointWalkable(x: number, z: number, clearance = 0.62): boolean {
    if (x < this.minX + 0.5 || x > this.maxX - 0.5 || z < this.minZ + 0.5 || z > this.maxZ - 0.5) {
      return false;
    }
    const [c, r] = this.worldToCell(x, z);
    if (this.blocked[r * this.cols + c]) return false;

    const ptH = this.surfaceHeightFn ? this.surfaceHeightFn(x, z) : 0;
    for (let i = 0; i < this.colliders.length; i++) {
      const b = this.colliders[i];
      if (b.doorId && this.openDoors.has(b.doorId)) continue;
      if (b.kind === 'railing') continue;
      if (b.minY !== undefined && b.maxY !== undefined) {
        if (ptH + 1.65 <= b.minY + 0.05 || ptH >= b.maxY - 0.05) continue;
      }
      if (
        x >= b.minX - clearance &&
        x <= b.maxX + clearance &&
        z >= b.minZ - clearance &&
        z <= b.maxZ + clearance
      ) {
        return false;
      }
    }
    return true;
  }

  /**
   * Returns true if (x, z) is walkable AND belongs to the same connected component as (fromX, fromZ).
   */
  public isPointReachableFrom(x: number, z: number, fromX: number, fromZ: number, clearance = 0.62): boolean {
    if (!this.isPointWalkable(x, z, clearance)) return false;
    const [c, r] = this.worldToCell(x, z);
    const targetComp = this.componentId[r * this.cols + c];
    if (targetComp < 0) return false;
    const fromIdx = this.findNearestOpenCell(fromX, fromZ);
    return this.componentId[fromIdx] === targetComp;
  }

  /**
   * Picks a random reachable world point in the same connected walkable area as (fromX, fromZ),
   * avoiding points within `minAvoidDist` of (avoidX, avoidZ) and preferring points away from
   * the zombie's current spot so wandering produces natural traversal around the facility.
   */
  public getRandomReachablePoint(
    fromX: number,
    fromZ: number,
    avoidX: number,
    avoidZ: number,
    minAvoidDist = 4.8
  ): [number, number] | null {
    const startIdx = this.findNearestOpenCell(fromX, fromZ);
    const comp = this.componentId[startIdx];
    if (comp < 0) return null;

    const cells = this.componentCells.get(comp);
    if (!cells || cells.length === 0) return null;

    const minAvoidSq = minAvoidDist * minAvoidDist;
    let bestFallback: [number, number] | null = null;
    let bestFallbackAvoidSq = -1;

    // Try up to 36 random samples for fast O(1) diverse destination selection
    for (let attempt = 0; attempt < 36; attempt++) {
      const idx = cells[Math.floor(Math.random() * cells.length)];
      const c = idx % this.cols;
      const r = (idx - c) / this.cols;
      const [wx, wz] = this.cellToWorld(c, r);

      const dAvoidSq = (wx - avoidX) * (wx - avoidX) + (wz - avoidZ) * (wz - avoidZ);
      const dSelfSq = (wx - fromX) * (wx - fromX) + (wz - fromZ) * (wz - fromZ);

      if (dAvoidSq > bestFallbackAvoidSq) {
        bestFallbackAvoidSq = dAvoidSq;
        bestFallback = [wx, wz];
      }

      if (dAvoidSq >= minAvoidSq && dSelfSq >= 6.25) {
        return [wx, wz];
      }
    }

    return bestFallback;
  }

  /**
   * A* pathfinding on the 2D nav grid for independent per-zombie wander routes
   * around walls, furniture, and locked doors.
   */
  public findPath(startX: number, startZ: number, goalX: number, goalZ: number): Array<[number, number]> {
    if (this.hasLineOfSight(startX, startZ, goalX, goalZ, 0.34)) {
      return [[goalX, goalZ]];
    }

    const startIdx = this.findNearestOpenCell(startX, startZ);
    const goalIdx = this.findNearestOpenCell(goalX, goalZ);
    if (startIdx === goalIdx) return [[goalX, goalZ]];
    if (this.componentId[startIdx] !== this.componentId[goalIdx]) {
      return [];
    }

    const goalC = goalIdx % this.cols;
    const goalR = (goalIdx - goalC) / this.cols;

    const gScore = this.astarGScore;
    gScore.fill(1e9);
    const parent = this.astarParent;
    parent.fill(-1);
    const closed = this.astarClosed;
    closed.fill(0);

    gScore[startIdx] = 0;
    // Simple binary min-heap arrays for fast A*
    const heapIdx: number[] = [startIdx];
    const heapF: number[] = [Math.hypot(goalC - (startIdx % this.cols), goalR - Math.floor(startIdx / this.cols))];

    const pushHeap = (idx: number, f: number) => {
      let i = heapIdx.length;
      heapIdx.push(idx);
      heapF.push(f);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= heapF[i]) break;
        const ti = heapIdx[p]; heapIdx[p] = heapIdx[i]; heapIdx[i] = ti;
        const tf = heapF[p]; heapF[p] = heapF[i]; heapF[i] = tf;
        i = p;
      }
    };

    const popHeap = (): number => {
      const top = heapIdx[0];
      const lastI = heapIdx.pop()!;
      const lastF = heapF.pop()!;
      if (heapIdx.length > 0) {
        heapIdx[0] = lastI;
        heapF[0] = lastF;
        let i = 0;
        const n = heapIdx.length;
        while (true) {
          let smallest = i;
          const l = (i << 1) + 1;
          const r = l + 1;
          if (l < n && heapF[l] < heapF[smallest]) smallest = l;
          if (r < n && heapF[r] < heapF[smallest]) smallest = r;
          if (smallest === i) break;
          const ti = heapIdx[i]; heapIdx[i] = heapIdx[smallest]; heapIdx[smallest] = ti;
          const tf = heapF[i]; heapF[i] = heapF[smallest]; heapF[smallest] = tf;
          i = smallest;
        }
      }
      return top;
    };

    const neighbors: Array<[number, number, number, number]> = [
      [1, 0, 1, 1], [-1, 0, 1, 2], [0, 1, 1, 4], [0, -1, 1, 8],
      [1, 1, 1.414, 0], [-1, 1, 1.414, 0], [1, -1, 1.414, 0], [-1, -1, 1.414, 0],
    ];

    let found = false;
    let expanded = 0;
    while (heapIdx.length > 0 && expanded < 4800) {
      const cur = popHeap();
      if (closed[cur]) continue;
      closed[cur] = 1;
      expanded++;

      if (cur === goalIdx) {
        found = true;
        break;
      }

      const c = cur % this.cols;
      const r = (cur - c) / this.cols;
      const curG = gScore[cur];

      for (let i = 0; i < neighbors.length; i++) {
        const dc = neighbors[i][0];
        const dr = neighbors[i][1];
        const cost = neighbors[i][2];
        const dirBit = neighbors[i][3];
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
        const nIdx = nr * this.cols + nc;
        if (this.blocked[nIdx] || closed[nIdx]) continue;
        if (dc === 0 || dr === 0) {
          if (!this.canTraverseCardinal(cur, nIdx, dirBit)) continue;
        } else {
          const idx1 = r * this.cols + nc;
          const idx2 = nr * this.cols + c;
          const hBit = dc > 0 ? 1 : 2;
          const vBit = dr > 0 ? 4 : 8;
          if (
            !this.canTraverseCardinal(cur, idx1, hBit) ||
            !this.canTraverseCardinal(cur, idx2, vBit) ||
            !this.canTraverseCardinal(idx1, nIdx, vBit) ||
            !this.canTraverseCardinal(idx2, nIdx, hBit)
          ) continue;
        }
        const ng = curG + cost;
        if (ng < gScore[nIdx]) {
          gScore[nIdx] = ng;
          parent[nIdx] = cur;
          const h = Math.hypot(goalC - nc, goalR - nr);
          pushHeap(nIdx, ng + h);
        }
      }
    }

    if (!found) return [];

    // Reconstruct raw waypoint list
    const raw: Array<[number, number]> = [];
    let curr = goalIdx;
    while (curr !== -1 && curr !== startIdx) {
      const c = curr % this.cols;
      const r = (curr - c) / this.cols;
      raw.push(this.cellToWorld(c, r));
      curr = parent[curr];
    }
    raw.reverse();
    if (raw.length > 0) {
      raw[raw.length - 1] = [goalX, goalZ];
    }

    // String-pull smoothing via line-of-sight so zombies walk smoothly around corners
    if (raw.length <= 2) return raw;
    const smoothed: Array<[number, number]> = [];
    let anchorX = startX;
    let anchorZ = startZ;
    let i = 0;
    while (i < raw.length) {
      let furthest = i;
      for (let j = raw.length - 1; j > i; j--) {
        if (this.hasLineOfSight(anchorX, anchorZ, raw[j][0], raw[j][1], 0.34)) {
          furthest = j;
          break;
        }
      }
      smoothed.push(raw[furthest]);
      anchorX = raw[furthest][0];
      anchorZ = raw[furthest][1];
      i = furthest + 1;
    }

    return smoothed;
  }

  public updateFlowField(targetX: number, targetZ: number): void {
    let [gc, gr] = this.worldToCell(targetX, targetZ);
    let goalIdx = gr * this.cols + gc;

    // If player stands slightly overlapping a padded cell, pick nearest open neighbor on same elevation
    if (this.blocked[goalIdx]) {
      const targetH = this.surfaceHeightFn ? this.surfaceHeightFn(targetX, targetZ) : this.cellHeight[goalIdx];
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
      let bestIdx = goalIdx;
      let bestDelta = Infinity;
      for (const [dc, dr] of dirs) {
        const nc = gc + dc;
        const nr = gr + dr;
        if (nc >= 0 && nc < this.cols && nr >= 0 && nr < this.rows) {
          const candIdx = nr * this.cols + nc;
          if (!this.blocked[candIdx]) {
            const dh = Math.abs(this.cellHeight[candIdx] - targetH);
            if (dh < bestDelta) {
              bestDelta = dh;
              bestIdx = candIdx;
            }
          }
        }
      }
      goalIdx = bestIdx;
    }

    if (goalIdx === this.lastGoalIdx) return;
    this.lastGoalIdx = goalIdx;
    this.dist.fill(-1);

    const queue = new Int32Array(this.cols * this.rows);
    let head = 0;
    let tail = 0;
    this.dist[goalIdx] = 0;
    queue[tail++] = goalIdx;

    // Reverse traversal from goal outward: nIdx -> idx requires idx -> nIdx reciprocal edge to be open
    const dirs: Array<[number, number, number]> = [
      [1, 0, 1], [-1, 0, 2], [0, 1, 4], [0, -1, 8],
    ];

    while (head < tail) {
      const idx = queue[head++];
      const d = this.dist[idx];
      const c = idx % this.cols;
      const r = (idx - c) / this.cols;

      for (let i = 0; i < 4; i++) {
        const nc = c + dirs[i][0];
        const nr = r + dirs[i][1];
        if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
        const nIdx = nr * this.cols + nc;
        if (this.dist[nIdx] !== -1) continue;
        // Bidirectional step-height AND railing edge check: prevents walking off catwalk ledges OR climbing sheer drops
        if (!this.canTraverseCardinal(idx, nIdx, dirs[i][2])) continue;
        this.dist[nIdx] = d + 1;
        queue[tail++] = nIdx;
      }
    }
  }

  /**
   * Finds the nearest valid walkable world point (x, z) clear of solid colliders.
   * Used when safely exiting Noclip mode inside walls or out-of-bounds areas.
   */
  public findNearestWalkablePoint(x: number, z: number, clearance = 0.45): [number, number] {
    if (this.isPointWalkable(x, z, clearance)) {
      return [x, z];
    }
    const [gc, gr] = this.worldToCell(x, z);
    for (let radius = 1; radius <= 24; radius++) {
      let bestDistSq = Infinity;
      let bestPt: [number, number] | null = null;
      for (let dr = -radius; dr <= radius; dr++) {
        for (let dc = -radius; dc <= radius; dc++) {
          if (Math.abs(dc) !== radius && Math.abs(dr) !== radius) continue;
          const nc = gc + dc;
          const nr = gr + dr;
          if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
          const nIdx = nr * this.cols + nc;
          if (this.blocked[nIdx]) continue;
          const [wx, wz] = this.cellToWorld(nc, nr);
          if (!this.isPointWalkable(wx, wz, clearance)) continue;
          const dSq = (wx - x) * (wx - x) + (wz - z) * (wz - z);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestPt = [wx, wz];
          }
        }
      }
      if (bestPt) return bestPt;
    }
    return [0, 3.6]; // Fallback to Starting Lab spawn
  }

  /**
   * Checks whether the 2D line segment from (x1, z1) to (x2, z2) is unobstructed
   * by any active solid AABB collider (inflated by `margin` for entity clearance)
   * and does not cross a sheer platform elevation jump or catwalk safety railing.
   * When `wallsOnly` is true, only walls, closed doors, windows, and shafts block LOS
   * (used for turret/buildable targeting and player interaction LOS).
   */
  public hasLineOfSight(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    margin = 0.28,
    wallsOnly = false,
    ignoreDoorId?: string,
    ignoreColliderTag?: string
  ): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const distSq = dx * dx + dz * dz;
    if (distSq < 1e-6) return true;

    let segMinY = 0;
    let segMaxY = 0;
    if (!wallsOnly && this.surfaceHeightFn) {
      const h1 = this.surfaceHeightFn(x1, z1);
      const h2 = this.surfaceHeightFn(x2, z2);
      if (Math.abs(h2 - h1) > 0.65) return false;
      segMinY = Math.min(h1, h2);
      segMaxY = Math.max(h1, h2);
      // Sample intermediate floor heights along the segment to catch catwalk drops & floor gaps
      const dist = Math.sqrt(distSq);
      const steps = Math.min(24, Math.max(2, Math.ceil(dist / 0.65)));
      let prevH = h1;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const sh = this.surfaceHeightFn(x1 + dx * t, z1 + dz * t);
        if (Math.abs(sh - prevH) > 0.65) return false;
        if (sh < segMinY) segMinY = sh;
        if (sh > segMaxY) segMaxY = sh;
        prevH = sh;
      }
    }

    for (let i = 0; i < this.colliders.length; i++) {
      const b = this.colliders[i];
      if (b.doorId && (this.openDoors.has(b.doorId) || b.doorId === ignoreDoorId)) continue;
      if (ignoreColliderTag && b.tag === ignoreColliderTag) continue;
      if (wallsOnly) {
        if (b.kind !== 'wall' && b.kind !== 'door' && b.kind !== 'window' && b.kind !== 'shaft') {
          continue;
        }
      } else if (b.minY !== undefined && b.maxY !== undefined) {
        // Respect vertical elevation separation for catwalks, railings, and elevated props
        if (segMaxY + 1.65 <= b.minY + 0.05 || segMinY >= b.maxY - 0.05) {
          continue;
        }
      }

      const effMargin = b.kind === 'railing' ? Math.min(margin, 0.22) : margin;
      const minX = b.minX - effMargin;
      const maxX = b.maxX + effMargin;
      const minZ = b.minZ - effMargin;
      const maxZ = b.maxZ + effMargin;

      if (this.segmentIntersectsBox2D(x1, z1, x2, z2, minX, maxX, minZ, maxZ)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Returns a normalized 2D movement direction (dx, dz) along the shortest path to the player.
   * Uses smooth direct steering when line-of-sight is clear on the same floor elevation and
   * unobstructed by railings, falling back to the elevation-aware BFS flow field around walls,
   * catwalk railings, stairs, and doorways.
   */
  public getDirection(x: number, z: number, targetX: number, targetZ: number): [number, number] {
    const directDx = targetX - x;
    const directDz = targetZ - z;
    const directDistSq = directDx * directDx + directDz * directDz;

    // If unobstructed same-elevation line of sight within 18m (no railings or drops), steer directly
    if (directDistSq < 324 && this.hasLineOfSight(x, z, targetX, targetZ, 0.34)) {
      const len = Math.sqrt(directDistSq) || 1;
      return [directDx / len, directDz / len];
    }

    const [c, r] = this.worldToCell(x, z);
    const idx = r * this.cols + c;
    const curD = this.dist[idx];

    // Very close to goal on same elevation with clear LOS -> steer directly
    if (curD <= 1 && curD >= 0 && this.hasLineOfSight(x, z, targetX, targetZ, 0.22)) {
      const len = Math.sqrt(directDistSq) || 1;
      return [directDx / len, directDz / len];
    }

    let bestD = curD >= 0 ? curD : 9999;
    let bestC = c;
    let bestR = r;

    const neighbors: Array<[number, number, number]> = [
      [1, 0, 1], [-1, 0, 2], [0, 1, 4], [0, -1, 8],
      [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
    ];

    for (let i = 0; i < neighbors.length; i++) {
      const dc = neighbors[i][0];
      const dr = neighbors[i][1];
      const dirBit = neighbors[i][2];
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
      const nIdx = nr * this.cols + nc;
      if (dc === 0 || dr === 0) {
        if (!this.canTraverseCardinal(idx, nIdx, dirBit)) continue;
      } else {
        const idx1 = r * this.cols + nc;
        const idx2 = nr * this.cols + c;
        const hBit = dc > 0 ? 1 : 2;
        const vBit = dr > 0 ? 4 : 8;
        if (
          !this.canTraverseCardinal(idx, idx1, hBit) ||
          !this.canTraverseCardinal(idx, idx2, vBit) ||
          !this.canTraverseCardinal(idx1, nIdx, vBit) ||
          !this.canTraverseCardinal(idx2, nIdx, hBit)
        ) continue;
      }
      const nd = this.dist[nIdx];
      if (nd >= 0 && nd < bestD) {
        bestD = nd;
        bestC = nc;
        bestR = nr;
      }
    }

    if (bestC === c && bestR === r) {
      // If current cell is unreachable in the flow field, try A* fallback before direct steering
      const len = Math.sqrt(directDistSq) || 1;
      return [directDx / len, directDz / len];
    }

    const wx = this.minX + (bestC + 0.5) * this.cellSize;
    const wz = this.minZ + (bestR + 0.5) * this.cellSize;
    const dx = wx - x;
    const dz = wz - z;
    const len = Math.hypot(dx, dz) || 1;
    return [dx / len, dz / len];
  }
}

/**
 * Resolves 2D circle vs AABB sliding collision so entities glide cleanly along walls,
 * with optional vertical [entityMinY, entityMaxY] filtering for elevated catwalk railings & props.
 */
export function resolveCircleColliders(
  x: number,
  z: number,
  radius: number,
  colliders: AABB[],
  openDoors: Set<string>,
  entityMinY?: number,
  entityMaxY?: number
): [number, number] {
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.doorId && openDoors.has(b.doorId)) continue;
      if (b.minY !== undefined && b.maxY !== undefined) {
        if (entityMinY !== undefined && entityMaxY !== undefined) {
          if (entityMaxY <= b.minY + 0.05 || entityMinY >= b.maxY - 0.05) continue;
        } else if (b.minY > 0.95) {
          // Legacy 2D ground-level calls ignore elevated catwalk railings/props
          continue;
        }
      }
      const closestX = Math.max(b.minX, Math.min(px, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pz, b.maxZ));
      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          px += (dx / dist) * overlap;
          pz += (dz / dist) * overlap;
        } else {
          // Inside AABB: push out along shallowest axis
          const dLeft = Math.abs(px - b.minX);
          const dRight = Math.abs(b.maxX - px);
          const dTop = Math.abs(pz - b.minZ);
          const dBottom = Math.abs(b.maxZ - pz);
          const m = Math.min(dLeft, dRight, dTop, dBottom);
          if (m === dLeft) px = b.minX - radius;
          else if (m === dRight) px = b.maxX + radius;
          else if (m === dTop) pz = b.minZ - radius;
          else pz = b.maxZ + radius;
        }
      }
    }
  }
  return [px, pz];
}
