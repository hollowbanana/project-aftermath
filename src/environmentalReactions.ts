import * as THREE from 'three';
import { GraphicsPresetId } from './types';

/**
 * PROJECT AFTERMATH — PHASE 6.7.16
 * REUSABLE ENVIRONMENTAL REACTION SYSTEM
 *
 * Provides quality-scaled, pre-allocated, zero-shader-recompile physical environmental
 * reactions tied directly to story and cinematic events:
 *  1. Containment Cell A Breach (4 retracting mechanical interlocks, procedural stress-fracture
 *     glass overlay, ballistic falling glass shard pool, X-09 extraction conduits & distortion vortex)
 *  2. Dr. Aris Thorne X-12 Apparatus (3 articulated Sanctum Pylon rings, overhead energy transfer
 *     beam, spatial-distortion refraction shell & harmonic lattice)
 *  3. Harvester Escalation (Sub-Level Zero conduit surge & monitor warning state progression)
 *
 * Performance guarantee:
 *  - Zero runtime PointLight allocations or light.visible toggles (avoids WebGL2 shader recompiles)
 *  - All shard meshes and distortion shells are pre-allocated at build time
 *  - Effect density scales cleanly across Ultra, Medium, Low, and Potato / Chromebook presets
 *  - Zero gameplay collision interference (all shards and VFX are strictly non-colliding)
 */

export type CellABreachPhase = 'intact' | 'confined' | 'failing' | 'extracting' | 'emerging' | 'breached';

export interface EnvironmentalReactionContext {
  scene: THREE.Scene;
  slzFloorY: number;
  cellACenterX: number;
  cellAGlassZ: number;
  cellAGlassMesh: THREE.Mesh;
  cellAIntercomMat: THREE.MeshStandardMaterial;
  sanctumPylonPos: THREE.Vector3;
  thorneStagePos: THREE.Vector3;
  testingCorePos: THREE.Vector3;
  trimMat: THREE.MeshStandardMaterial;
  agedSteelMat: THREE.MeshStandardMaterial;
  hazardNosingMat: THREE.MeshStandardMaterial;
}

interface GlassShardItem {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
}

function makeGlassFractureTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);
    // Impact stress origin slightly off-center
    const cx = 256;
    const cy = 128;

    // Subtle frosty stress haze around fracture epicenter
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 170);
    grad.addColorStop(0, 'rgba(255, 224, 170, 0.48)');
    grad.addColorStop(0.35, 'rgba(140, 232, 255, 0.24)');
    grad.addColorStop(1, 'rgba(140, 232, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Deterministic radial spiderweb cracks
    const rays = 16;
    for (let i = 0; i < rays; i++) {
      const baseAngle = (i / rays) * Math.PI * 2 + (i % 2 === 0 ? 0.08 : -0.06);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      let px = cx;
      let py = cy;
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const dist = s * 38;
        const jitter = Math.sin(i * 4.3 + s * 2.7) * 0.16;
        const nx = cx + Math.cos(baseAngle + jitter) * dist;
        const ny = cy + Math.sin(baseAngle + jitter) * dist * 0.65;
        ctx.lineTo(nx, ny);

        // Secondary branching cracks
        if (s === 2 || s === 4) {
          ctx.moveTo(nx, ny);
          const bAng = baseAngle + (s % 2 === 0 ? 0.55 : -0.52);
          ctx.lineTo(nx + Math.cos(bAng) * 34, ny + Math.sin(bAng) * 24);
          ctx.moveTo(nx, ny);
        }
        px = nx;
        py = ny;
      }
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 196, 120, 0.92)' : 'rgba(210, 246, 255, 0.90)';
      ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.5;
      ctx.stroke();
      void px;
      void py;
    }

    // Concentric shock rings
    for (const r of [34, 72, 118, 165]) {
      ctx.beginPath();
      for (let a = 0; a <= 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        const wobble = 1 + Math.sin(a * 3.1 + r) * 0.08;
        const rx = cx + Math.cos(ang) * r * wobble;
        const ry = cy + Math.sin(ang) * r * 0.62 * wobble;
        if (a === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.strokeStyle = 'rgba(220, 248, 255, 0.68)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRefractionRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const cx = 128;
    const cy = 128;
    const grad = ctx.createRadialGradient(cx, cy, 48, cx, cy, 124);
    grad.addColorStop(0.0, 'rgba(90, 235, 255, 0.0)');
    grad.addColorStop(0.45, 'rgba(90, 235, 255, 0.14)');
    grad.addColorStop(0.72, 'rgba(180, 250, 255, 0.62)');
    grad.addColorStop(0.86, 'rgba(255, 192, 92, 0.42)');
    grad.addColorStop(1.0, 'rgba(90, 235, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Fine harmonic tick segments
    ctx.strokeStyle = 'rgba(215, 252, 255, 0.72)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86);
      ctx.lineTo(cx + Math.cos(a) * 108, cy + Math.sin(a) * 108);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class EnvironmentalReactionSystem {
  private readonly scene: THREE.Scene;
  private readonly slzFloorY: number;
  private readonly cellAGlassMesh: THREE.Mesh;
  private readonly cellAIntercomMat: THREE.MeshStandardMaterial;

  // Cell A physical breach rig
  private readonly cellABreachGroup: THREE.Group;
  private readonly lockBolts: Array<{
    mesh: THREE.Mesh;
    closedPos: THREE.Vector3;
    openPos: THREE.Vector3;
  }> = [];
  private readonly lockLedMat: THREE.MeshStandardMaterial;
  private readonly fractureOverlayMat: THREE.MeshBasicMaterial;
  private readonly fractureOverlayMesh: THREE.Mesh;
  private readonly shards: GlassShardItem[] = [];
  private readonly shardMat: THREE.MeshStandardMaterial;

  // X-09 extraction conduit & distortion rig (Cell A -> Testing Chamber)
  private readonly x09ExtractionGroup: THREE.Group;
  private readonly x09BeamMat: THREE.MeshBasicMaterial;
  private readonly x09VortexRings: THREE.Mesh[] = [];
  private readonly x09VortexMat: THREE.MeshBasicMaterial;
  private readonly x09ConduitBeams: THREE.Mesh[] = [];

  // Sanctum X-12 apparatus & spatial refraction rig
  private readonly x12ApparatusGroup: THREE.Group;
  private readonly x12PylonRings: THREE.Mesh[] = [];
  private readonly x12BeamMesh: THREE.Mesh;
  private readonly x12BeamMat: THREE.MeshBasicMaterial;
  private readonly x12DistortionShells: THREE.Mesh[] = [];
  private readonly x12DistortionMat: THREE.MeshBasicMaterial;
  private readonly x12LatticeNodes: THREE.Mesh[] = [];
  private readonly x12LatticeMat: THREE.MeshBasicMaterial;

  // State tracking
  private cellABreached = false;
  private cellAShatterTime = 0;
  private harvesterEscalationLevel = 0; // 0..3

  constructor(ctx: EnvironmentalReactionContext) {
    this.scene = ctx.scene;
    this.slzFloorY = ctx.slzFloorY;
    this.cellAGlassMesh = ctx.cellAGlassMesh;
    this.cellAIntercomMat = ctx.cellAIntercomMat;

    const glassY = ctx.slzFloorY + 1.81;
    const glassZ = ctx.cellAGlassZ;
    const glassX = ctx.cellACenterX;

    // =========================================================================
    // 1. CONTAINMENT CELL A BREACH RIG (Locks + Fracture Web + Shard Pool)
    // =========================================================================
    this.cellABreachGroup = new THREE.Group();
    this.cellABreachGroup.name = 'EnvReact_CellABreach';
    this.scene.add(this.cellABreachGroup);

    this.lockLedMat = new THREE.MeshStandardMaterial({
      color: 0x4ef2c8,
      emissive: 0x22b890,
      emissiveIntensity: 1.2,
      roughness: 0.25,
    });

    // 4 heavy mechanical interlock clamps mounted around Cell A's glass perimeter
    const lockSpecs: Array<{ pos: [number, number, number]; openOffset: [number, number, number]; size: [number, number, number] }> = [
      { pos: [glassX - 1.75, glassY + 0.96, glassZ - 0.14], openOffset: [-0.28, 0.16, -0.06], size: [0.34, 0.14, 0.16] },
      { pos: [glassX + 1.75, glassY + 0.96, glassZ - 0.14], openOffset: [0.28, 0.16, -0.06], size: [0.34, 0.14, 0.16] },
      { pos: [glassX - 1.75, glassY - 0.96, glassZ - 0.14], openOffset: [-0.28, -0.14, -0.06], size: [0.34, 0.14, 0.16] },
      { pos: [glassX + 1.75, glassY - 0.96, glassZ - 0.14], openOffset: [0.28, -0.14, -0.06], size: [0.34, 0.14, 0.16] },
    ];
    for (const spec of lockSpecs) {
      const boltGroup = new THREE.Mesh(
        new THREE.BoxGeometry(spec.size[0], spec.size[1], spec.size[2]),
        ctx.agedSteelMat
      );
      boltGroup.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.06), this.lockLedMat);
      led.position.set(0, 0, -0.08);
      boltGroup.add(led);
      this.cellABreachGroup.add(boltGroup);
      this.lockBolts.push({
        mesh: boltGroup,
        closedPos: new THREE.Vector3(...spec.pos),
        openPos: new THREE.Vector3(
          spec.pos[0] + spec.openOffset[0],
          spec.pos[1] + spec.openOffset[1],
          spec.pos[2] + spec.openOffset[2]
        ),
      });
    }

    // Animated spiderweb fracture overlay mounted flush on corridor side of Cell A glass
    const fractureTex = makeGlassFractureTexture();
    this.fractureOverlayMat = new THREE.MeshBasicMaterial({
      map: fractureTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.fractureOverlayMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.12, 2.08), this.fractureOverlayMat);
    this.fractureOverlayMesh.position.set(glassX, glassY, glassZ - 0.04);
    this.fractureOverlayMesh.visible = false;
    this.cellABreachGroup.add(this.fractureOverlayMesh);

    // Pre-allocated pool of 18 triangular/polygonal glass shards (zero runtime allocations!)
    this.shardMat = new THREE.MeshStandardMaterial({
      color: 0xb8f0ff,
      emissive: 0x26748c,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });

    const shardGeos = [
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.18, -0.14, 0),
        new THREE.Vector3(0.22, -0.06, 0),
        new THREE.Vector3(0.02, 0.20, 0),
      ]),
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.24, -0.10, 0),
        new THREE.Vector3(0.16, -0.16, 0),
        new THREE.Vector3(0.10, 0.24, 0),
      ]),
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.14, -0.18, 0),
        new THREE.Vector3(0.18, 0.02, 0),
        new THREE.Vector3(-0.08, 0.16, 0),
      ]),
    ];
    for (const g of shardGeos) g.computeVertexNormals();

    for (let i = 0; i < 18; i++) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const sx = glassX - 1.65 + col * 0.66 + ((i % 2) * 0.12 - 0.06);
      const sy = glassY - 0.72 + row * 0.72 + ((i % 3) * 0.08 - 0.08);
      const sz = glassZ - 0.05;
      const mesh = new THREE.Mesh(shardGeos[i % shardGeos.length], this.shardMat);
      mesh.position.set(sx, sy, sz);
      mesh.visible = false;
      this.cellABreachGroup.add(mesh);

      // Outward burst velocity into Observation Corridor (-Z) with lateral spread
      const spreadX = (col - 2.5) * 0.85 + Math.sin(i * 2.1) * 0.45;
      const burstZ = -(2.4 + (i % 4) * 0.75);
      const liftY = 0.8 + (row * 0.55) + (i % 3) * 0.35;
      this.shards.push({
        mesh,
        origin: new THREE.Vector3(sx, sy, sz),
        vel: new THREE.Vector3(spreadX, liftY, burstZ),
        rotVel: new THREE.Vector3(
          3.2 + (i % 5) * 1.1,
          -4.0 + (i % 4) * 1.9,
          2.6 + (i % 3) * 1.4
        ),
      });
    }

    // =========================================================================
    // 2. X-09 EXTRACTION CONDUIT & SPATIAL DISTORTION RIG (Beat C)
    // =========================================================================
    this.x09ExtractionGroup = new THREE.Group();
    this.x09ExtractionGroup.name = 'EnvReact_X09Extraction';
    this.x09ExtractionGroup.visible = false;
    this.scene.add(this.x09ExtractionGroup);

    this.x09BeamMat = new THREE.MeshBasicMaterial({
      color: 0x58e8ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const refractionTex = makeRefractionRingTexture();
    this.x09VortexMat = new THREE.MeshBasicMaterial({
      map: refractionTex,
      color: 0x7cf4ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    // Two overhead extraction energy conduits routing from Cell A -> Testing Chamber Core
    const makeBeamBetween = (a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) => {
      const dist = a.distanceTo(b);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dist, 8, 1, true), mat);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      return mesh;
    };
    const cellAOverhead = new THREE.Vector3(glassX, ctx.slzFloorY + 3.45, glassZ - 1.2);
    const archwayPoint = new THREE.Vector3(16.5, ctx.slzFloorY + 3.35, -79.0);
    const coreRingPoint = new THREE.Vector3(ctx.testingCorePos.x, ctx.slzFloorY + 4.18, ctx.testingCorePos.z);

    const beam1 = makeBeamBetween(cellAOverhead, archwayPoint, 0.10, this.x09BeamMat);
    const beam2 = makeBeamBetween(archwayPoint, coreRingPoint, 0.13, this.x09BeamMat);
    const beam3 = makeBeamBetween(
      coreRingPoint,
      new THREE.Vector3(ctx.testingCorePos.x, ctx.slzFloorY + 1.4, -84.6),
      0.18,
      this.x09BeamMat
    );
    this.x09ConduitBeams.push(beam1, beam2, beam3);
    this.x09ExtractionGroup.add(beam1, beam2, beam3);

    // 3 concentric spatial distortion rings that travel along Vance during extraction
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.6 + i * 0.7, 2.6 + i * 0.7), this.x09VortexMat);
      ring.position.set(16.5, ctx.slzFloorY + 1.4, -79.0);
      this.x09VortexRings.push(ring);
      this.x09ExtractionGroup.add(ring);
    }

    // =========================================================================
    // 3. SANCTUM X-12 EXPERIMENTAL APPARATUS & REFRACTION RIG (Thorne)
    // =========================================================================
    this.x12ApparatusGroup = new THREE.Group();
    this.x12ApparatusGroup.name = 'EnvReact_X12Apparatus';
    this.scene.add(this.x12ApparatusGroup);

    // 3 articulated machined rings orbiting the Sanctum Containment Pylon (always physically present!)
    const ringRadii = [0.76, 0.90, 1.04];
    for (let i = 0; i < ringRadii.length; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(ringRadii[i], 0.032, 8, 28),
        i === 1 ? ctx.hazardNosingMat : ctx.agedSteelMat
      );
      ring.position.set(ctx.sanctumPylonPos.x, ctx.slzFloorY + 1.82, ctx.sanctumPylonPos.z);
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.22;
      this.x12PylonRings.push(ring);
      this.x12ApparatusGroup.add(ring);
    }

    // Overhead energy transfer beam from Sanctum Pylon -> Thorne's X-12 staging position
    this.x12BeamMat = new THREE.MeshBasicMaterial({
      color: 0x62f2ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const pylonTop = new THREE.Vector3(ctx.sanctumPylonPos.x, ctx.slzFloorY + 2.55, ctx.sanctumPylonPos.z);
    const thorneChest = new THREE.Vector3(ctx.thorneStagePos.x, ctx.slzFloorY + 1.35, ctx.thorneStagePos.z);
    this.x12BeamMesh = makeBeamBetween(pylonTop, thorneChest, 0.09, this.x12BeamMat);
    this.x12BeamMesh.visible = false;
    this.x12ApparatusGroup.add(this.x12BeamMesh);

    // Spatial distortion & refraction lens shells surrounding Thorne during continuous ascension
    this.x12DistortionMat = new THREE.MeshBasicMaterial({
      map: refractionTex,
      color: 0x7cf8ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 3; i++) {
      const shell = new THREE.Mesh(new THREE.PlaneGeometry(2.3 + i * 0.55, 2.3 + i * 0.55), this.x12DistortionMat);
      shell.position.set(ctx.thorneStagePos.x, ctx.slzFloorY + 1.25 + i * 0.12, ctx.thorneStagePos.z);
      shell.visible = false;
      this.x12DistortionShells.push(shell);
      this.x12ApparatusGroup.add(shell);
    }

    // Harmonic lattice wireframe rings orbiting Thorne during transformation
    this.x12LatticeMat = new THREE.MeshBasicMaterial({
      color: 0x9af6ff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 2; i++) {
      const tor = new THREE.Mesh(new THREE.TorusGeometry(0.82 + i * 0.28, 0.022, 6, 24), this.x12LatticeMat);
      tor.position.set(ctx.thorneStagePos.x, ctx.slzFloorY + 1.25, ctx.thorneStagePos.z);
      tor.visible = false;
      this.x12LatticeNodes.push(tor);
      this.x12ApparatusGroup.add(tor);
    }
  }

  private getMaxShardsForPreset(preset: GraphicsPresetId): number {
    switch (preset) {
      case 'ultra':
        return 18;
      case 'medium':
        return 12;
      case 'low':
        return 8;
      case 'potato':
        return 4;
      default:
        return 8;
    }
  }

  public setHarvesterEscalation(completedCount: number): void {
    this.harvesterEscalationLevel = Math.max(0, Math.min(3, Math.floor(completedCount)));
  }

  public getCellABreached(): boolean {
    return this.cellABreached;
  }

  /**
   * Drives Containment Cell A locks, glass stress fractures, falling glass shards,
   * and X-09 extraction conduits during the Vance breach sequence & aftermath.
   */
  public updateCellABreach(
    phase: CellABreachPhase,
    shotProgress: number,
    elapsedSec: number,
    preset: GraphicsPresetId,
    vancePos?: { x: number; y: number; z: number }
  ): void {
    const p = Math.max(0, Math.min(1, shotProgress));
    const maxShards = this.getMaxShardsForPreset(preset);

    if (phase === 'intact') {
      this.cellAGlassMesh.visible = !this.cellABreached;
      this.fractureOverlayMesh.visible = false;
      this.x09ExtractionGroup.visible = false;
      if (!this.cellABreached) {
        for (const bolt of this.lockBolts) bolt.mesh.position.copy(bolt.closedPos);
        this.lockLedMat.color.setHex(0x4ef2c8);
        this.lockLedMat.emissive.setHex(0x22b890);
        this.lockLedMat.emissiveIntensity = 1.1;
      }
      return;
    }

    if (phase === 'confined') {
      // Beat A: Warning systems active, locks begin vibrating/flashing amber-red, hairline fracture appears
      this.cellAGlassMesh.visible = true;
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 12.0);
      this.lockLedMat.color.setHex(0xff9c2a);
      this.lockLedMat.emissive.setHex(0xe85a14);
      this.lockLedMat.emissiveIntensity = 1.4 + pulse * 1.1;
      for (const bolt of this.lockBolts) {
        bolt.mesh.position.lerpVectors(bolt.closedPos, bolt.openPos, p * 0.18);
      }
      this.fractureOverlayMesh.visible = p > 0.35;
      this.fractureOverlayMat.opacity = Math.max(0, (p - 0.35) * 0.42);
      this.cellAIntercomMat.emissive.setHex(0xff8c24);
      this.cellAIntercomMat.emissiveIntensity = 0.55 + pulse * 0.45;
      this.x09ExtractionGroup.visible = false;
      for (const s of this.shards) s.mesh.visible = false;
      return;
    }

    if (phase === 'failing') {
      // Beat B: Locks disengage (0..0.48), stress web intensifies, then glass shatters outward at p >= 0.50!
      const lockT = Math.min(1, p / 0.48);
      for (const bolt of this.lockBolts) {
        bolt.mesh.position.lerpVectors(bolt.closedPos, bolt.openPos, 0.18 + lockT * 0.82);
      }
      const strobe = 0.5 + 0.5 * Math.sin(elapsedSec * 22.0);
      this.lockLedMat.color.setHex(0xff3824);
      this.lockLedMat.emissive.setHex(0xd91c14);
      this.lockLedMat.emissiveIntensity = 1.8 + strobe * 1.2;
      this.cellAIntercomMat.emissive.setHex(0xff3824);
      this.cellAIntercomMat.emissiveIntensity = 0.85 + strobe * 0.65;

      const shatterThreshold = 0.50;
      if (p < shatterThreshold) {
        this.cellAGlassMesh.visible = true;
        this.fractureOverlayMesh.visible = true;
        const crackIntensity = 0.28 + (p / shatterThreshold) * 0.72;
        this.fractureOverlayMat.opacity = crackIntensity;
        for (const s of this.shards) s.mesh.visible = false;
      } else {
        // SHATTER! Hide intact glass & fracture overlay, burst pooled shards outward with gravity
        this.cellABreached = true;
        this.cellAGlassMesh.visible = false;
        this.fractureOverlayMesh.visible = false;
        const sinceShatter = ((p - shatterThreshold) / (1 - shatterThreshold)) * 1.85;
        this.cellAShatterTime = sinceShatter;
        this.animateShards(sinceShatter, maxShards);
      }
      this.x09ExtractionGroup.visible = p >= shatterThreshold;
      if (this.x09ExtractionGroup.visible) {
        const ramp = (p - shatterThreshold) / (1 - shatterThreshold);
        this.x09BeamMat.opacity = ramp * 0.32;
        this.x09VortexMat.opacity = ramp * 0.28;
      }
      return;
    }

    if (phase === 'extracting' || phase === 'emerging') {
      // Beat C & D: Cell A stays visibly breached; X-09 extraction conduits & distortion rings pulse
      this.cellABreached = true;
      this.cellAGlassMesh.visible = false;
      this.fractureOverlayMesh.visible = false;
      for (const bolt of this.lockBolts) bolt.mesh.position.copy(bolt.openPos);

      // Keep settled glass shards resting/fading cleanly on corridor floor
      this.animateShards(1.85 + p * 1.2, maxShards);

      this.x09ExtractionGroup.visible = true;
      const intensity = phase === 'extracting' ? 0.55 + Math.sin(elapsedSec * 14.0) * 0.22 : Math.max(0.08, (1 - p) * 0.5);
      this.x09BeamMat.opacity = intensity * 0.52;
      this.x09VortexMat.opacity = intensity * 0.62;

      const vx = vancePos ? vancePos.x : 12.0;
      const vy = (vancePos ? vancePos.y : this.slzFloorY) + 1.25;
      const vz = vancePos ? vancePos.z : -82.0;

      for (let i = 0; i < this.x09VortexRings.length; i++) {
        const ring = this.x09VortexRings[i];
        ring.visible = preset !== 'potato' || i === 0;
        const offset = (i - 1) * 0.65;
        ring.position.set(vx, vy + offset * 0.35, vz);
        ring.rotation.set(
          elapsedSec * (1.2 + i * 0.5),
          elapsedSec * (1.8 - i * 0.4),
          elapsedSec * (2.2 + i * 0.6)
        );
        const s = 0.72 + Math.sin(elapsedSec * 7.5 + i * 1.4) * 0.18;
        ring.scale.set(s, s, s);
      }
      return;
    }

    // Post-breach persistent world state: Cell A glass remains broken, locks retracted, extraction VFX off
    this.cellABreached = true;
    this.cellAGlassMesh.visible = false;
    this.fractureOverlayMesh.visible = false;
    this.x09ExtractionGroup.visible = false;
    for (const bolt of this.lockBolts) bolt.mesh.position.copy(bolt.openPos);
    for (const s of this.shards) s.mesh.visible = false;
  }

  private animateShards(t: number, maxShards: number): void {
    const gravity = -9.8;
    const floorY = this.slzFloorY + 0.04;
    const fade = t > 2.2 ? Math.max(0, 1 - (t - 2.2) / 0.85) : 1.0;
    this.shardMat.opacity = 0.78 * fade;

    for (let i = 0; i < this.shards.length; i++) {
      const s = this.shards[i];
      if (i >= maxShards || fade <= 0.01) {
        s.mesh.visible = false;
        continue;
      }
      s.mesh.visible = true;
      const nx = s.origin.x + s.vel.x * t;
      const nz = s.origin.z + s.vel.z * t;
      const rawY = s.origin.y + s.vel.y * t + 0.5 * gravity * t * t;
      if (rawY <= floorY) {
        // Rest flat on the Observation Corridor floor
        s.mesh.position.set(nx, floorY, nz);
        s.mesh.rotation.set(Math.PI / 2, s.rotVel.y * 0.4, s.rotVel.z * 0.25);
      } else {
        s.mesh.position.set(nx, rawY, nz);
        s.mesh.rotation.set(s.rotVel.x * t, s.rotVel.y * t, s.rotVel.z * t);
      }
    }
  }

  /**
   * Drives the Sanctum Pylon's 3 articulated containment rings, overhead energy transfer beam,
   * and spatial-distortion refraction shells during Dr. Aris Thorne's X-12 transformation
   * and active Sanctum states.
   */
  public updateThorneX12Apparatus(
    mode: 'idle' | 'prepare' | 'transforming' | 'active_combat' | 'stabilized',
    progress: number,
    elapsedSec: number,
    preset: GraphicsPresetId
  ): void {
    const p = Math.max(0, Math.min(1, progress));
    const escalationBoost = 1 + this.harvesterEscalationLevel * 0.45;

    // 1. Articulated Sanctum Pylon Rings (always gently rotating; accelerate sharply during X-12 activation)
    const speedMult =
      mode === 'transforming'
        ? 3.8 + p * 3.2
        : mode === 'prepare'
          ? 1.8 + p * 2.0
          : mode === 'active_combat'
            ? 2.6
            : mode === 'stabilized'
              ? 0.35
              : 0.55 * escalationBoost;

    for (let i = 0; i < this.x12PylonRings.length; i++) {
      const ring = this.x12PylonRings[i];
      const dir = i % 2 === 0 ? 1 : -1;
      ring.rotation.z = elapsedSec * speedMult * dir * (0.7 + i * 0.25);
      ring.rotation.x = Math.PI / 2 + Math.sin(elapsedSec * (0.9 + i * 0.35) + i) * (mode === 'transforming' ? 0.55 : 0.20);
      ring.rotation.y = Math.cos(elapsedSec * (0.65 + i * 0.25)) * (mode === 'transforming' ? 0.42 : 0.14);
    }

    // 2. Energy transfer beam & spatial-distortion refraction shells
    const showTransfer = mode === 'prepare' || mode === 'transforming';
    this.x12BeamMesh.visible = showTransfer;
    if (showTransfer) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 16.0);
      this.x12BeamMat.opacity = mode === 'prepare' ? 0.18 + p * 0.36 : 0.52 + pulse * 0.34;
      const beamScale = mode === 'prepare' ? 0.65 + p * 0.55 : 1.1 + pulse * 0.35;
      this.x12BeamMesh.scale.set(beamScale, 1, beamScale);
    }

    const showDistortion = mode === 'transforming' || (mode === 'prepare' && p > 0.55);
    const maxShells = preset === 'potato' ? 1 : preset === 'low' ? 2 : 3;
    for (let i = 0; i < this.x12DistortionShells.length; i++) {
      const shell = this.x12DistortionShells[i];
      shell.visible = showDistortion && i < maxShells;
      if (shell.visible) {
        const wave = mode === 'prepare' ? (p - 0.55) / 0.45 : Math.sin(p * Math.PI);
        const s = 0.55 + wave * (0.95 + i * 0.22);
        shell.scale.set(s, s, s);
        shell.rotation.set(
          elapsedSec * (1.1 + i * 0.45),
          elapsedSec * (1.4 - i * 0.35),
          elapsedSec * (2.0 + i * 0.5)
        );
      }
    }
    this.x12DistortionMat.opacity =
      mode === 'transforming'
        ? Math.min(0.82, 0.28 + Math.sin(p * Math.PI) * 0.62)
        : mode === 'prepare'
          ? Math.max(0, (p - 0.55) * 0.45)
          : 0;

    // 3. Harmonic lattice rings around Thorne
    for (let i = 0; i < this.x12LatticeNodes.length; i++) {
      const tor = this.x12LatticeNodes[i];
      tor.visible = showDistortion && (preset !== 'potato' || i === 0);
      if (tor.visible) {
        tor.rotation.set(
          elapsedSec * (2.4 + i * 1.1),
          elapsedSec * (1.8 - i * 0.9),
          elapsedSec * 1.2
        );
        const sc = mode === 'transforming' ? 0.85 + Math.sin(p * Math.PI) * 0.45 : 0.72;
        tor.scale.set(sc, sc, sc);
      }
    }
    this.x12LatticeMat.opacity = mode === 'transforming' ? 0.55 + Math.sin(elapsedSec * 14.0) * 0.2 : 0.22;
  }

  /**
   * Restores all environmental reactions cleanly on match restart.
   */
  public resetAll(): void {
    this.cellABreached = false;
    this.cellAShatterTime = 0;
    this.harvesterEscalationLevel = 0;
    this.cellAGlassMesh.visible = true;
    this.fractureOverlayMesh.visible = false;
    this.fractureOverlayMat.opacity = 0;
    this.x09ExtractionGroup.visible = false;
    for (const bolt of this.lockBolts) bolt.mesh.position.copy(bolt.closedPos);
    for (const s of this.shards) s.mesh.visible = false;
    this.lockLedMat.color.setHex(0x4ef2c8);
    this.lockLedMat.emissive.setHex(0x22b890);
    this.lockLedMat.emissiveIntensity = 1.1;
    this.cellAIntercomMat.emissive.setHex(0xe6a832);
    this.cellAIntercomMat.emissiveIntensity = 0.32;
    this.x12BeamMesh.visible = false;
    for (const sh of this.x12DistortionShells) sh.visible = false;
    for (const tor of this.x12LatticeNodes) tor.visible = false;
  }
}
