import * as THREE from 'three';
import { AABB, BuildableId, BuildablePartDef } from './types';
import { ZombieManager, ZombieType } from './zombies';
import { SoundEngine } from './audio';

export interface BuildableRecipe {
  id: BuildableId;
  name: string;
  shortName: string;
  description: string;
  accentColor: number;
  requiredParts: number;
}

export const BUILDABLE_RECIPES: Record<BuildableId, BuildableRecipe> = {
  defensive_shield: {
    id: 'defensive_shield',
    name: 'Ballistic Bio-Shield',
    shortName: 'SHIELD',
    description: 'Absorbs incoming zombie strikes (250 durability) before shattering; rebuildable at workbenches.',
    accentColor: 0x38d6f0,
    requiredParts: 3,
  },
  portable_defense: {
    id: 'portable_defense',
    name: 'Portable Arc-Defense Turret',
    shortName: 'ARC-DEVICE',
    description: 'Deployable pulse turret (press B) that automatically zaps nearby zombies for 25s.',
    accentColor: 0xffaa2b,
    requiredParts: 3,
  },
  experimental_equipment: {
    id: 'experimental_equipment',
    name: 'Experimental Resonance Suppressor',
    shortName: 'EXP-SUPPRESSOR',
    description: 'Deployable Containment emitter (press B) that slows & shocks hostiles in a 6.5m field.',
    accentColor: 0xc05cff,
    requiredParts: 3,
  },
};

export const ALL_BUILDABLE_IDS: BuildableId[] = [
  'defensive_shield',
  'portable_defense',
  'experimental_equipment',
];

export interface DeployedBuildable {
  uid: number;
  id: BuildableId;
  mesh: THREE.Group;
  light: THREE.PointLight;
  collider: AABB;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  fireCooldown: number;
}

export class BuildableManager {
  public parts: BuildablePartDef[];
  public crafted = new Set<BuildableId>();
  public shieldHp = 0;
  public shieldMaxHp = 250;
  public activeDeployable: BuildableId | null = null;
  public deployableCharges = 0;
  public deployedDevices: DeployedBuildable[] = [];

  private scene: THREE.Scene;
  private sound: SoundEngine;
  private colliders: AABB[];
  private onCollidersChanged?: () => void;
  private nextUid = 1;

  constructor(
    scene: THREE.Scene,
    parts: BuildablePartDef[],
    sound: SoundEngine,
    colliders: AABB[] = [],
    onCollidersChanged?: () => void
  ) {
    this.scene = scene;
    this.parts = parts;
    this.sound = sound;
    this.colliders = colliders;
    this.onCollidersChanged = onCollidersChanged;
  }

  private removeDeployedCollider(col: AABB): void {
    const idx = this.colliders.indexOf(col);
    if (idx >= 0) {
      this.colliders.splice(idx, 1);
      this.onCollidersChanged?.();
    }
  }

  public getCollectedCount(id: BuildableId): number {
    let c = 0;
    for (const p of this.parts) {
      if (p.buildableId === id && p.collected) c++;
    }
    return c;
  }

  public getRequiredCount(id: BuildableId): number {
    return this.parts.filter((p) => p.buildableId === id).length || BUILDABLE_RECIPES[id].requiredParts;
  }

  public canCraft(id: BuildableId): boolean {
    return this.getCollectedCount(id) >= this.getRequiredCount(id);
  }

  public collectPart(part: BuildablePartDef): boolean {
    if (part.collected) return false; // Duplicate-part prevention
    part.collected = true;
    part.mesh.visible = false;
    part.light.visible = false;
    this.sound.playBuildablePartPickup();
    return true;
  }

  public craftBuildable(id: BuildableId): boolean {
    if (!this.canCraft(id)) return false;
    this.crafted.add(id);
    if (id === 'defensive_shield') {
      this.shieldHp = this.shieldMaxHp;
    } else {
      this.activeDeployable = id;
      this.deployableCharges = Math.min(2, this.deployableCharges + 1);
    }
    this.sound.playBuildableCraft();
    return true;
  }

  public absorbShieldDamage(incomingDamage: number): number {
    if (this.shieldHp <= 0 || incomingDamage <= 0) return incomingDamage;
    const absorbed = Math.min(this.shieldHp, Math.round(incomingDamage * 0.80));
    this.shieldHp = Math.max(0, this.shieldHp - absorbed);
    const remainder = Math.max(0, incomingDamage - absorbed);
    if (this.shieldHp <= 0) {
      this.sound.playError();
    }
    return remainder;
  }

  public deployEquipment(x: number, y: number, z: number): boolean {
    if (!this.activeDeployable || this.deployableCharges <= 0) return false;
    // Prevent duplicate stacking directly on top of an existing deployed buildable
    for (const existing of this.deployedDevices) {
      if (Math.hypot(existing.x - x, existing.z - z) < 1.05 && Math.abs(existing.y - y) < 1.2) {
        this.sound.playError();
        return false;
      }
    }
    const kind = this.activeDeployable;
    this.deployableCharges -= 1;

    const g = new THREE.Group();
    g.position.set(x, y, z);
    const color = BUILDABLE_RECIPES[kind].accentColor;

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 0.36, 10),
      new THREE.MeshStandardMaterial({ color: 0x2c333c, roughness: 0.45, metalness: 0.72 })
    );
    base.position.y = 0.18;
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 2.2,
        roughness: 0.2,
      })
    );
    core.position.y = 0.68;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.03, 8, 16),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.8 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.68;
    g.add(base, core, ring);
    this.scene.add(g);

    const light = new THREE.PointLight(color, 6.5, 9.0, 1.6);
    light.position.set(x, y + 0.9, z);
    this.scene.add(light);

    const uid = this.nextUid++;
    const collider: AABB = {
      minX: x - 0.38,
      maxX: x + 0.38,
      minZ: z - 0.38,
      maxZ: z + 0.38,
      minY: y,
      maxY: y + 0.95,
      kind: 'buildable',
      tag: `deployed_${kind}_${uid}`,
    };
    this.colliders.push(collider);
    this.onCollidersChanged?.();

    this.deployedDevices.push({
      uid,
      id: kind,
      mesh: g,
      light,
      collider,
      x,
      y,
      z,
      life: 25.0,
      maxLife: 25.0,
      fireCooldown: 0.2,
    });
    this.sound.playBuildableDeploy();
    return true;
  }

  public pickupDeployed(uid: number): boolean {
    const idx = this.deployedDevices.findIndex((d) => d.uid === uid);
    if (idx < 0) return false;
    const d = this.deployedDevices[idx];
    this.scene.remove(d.mesh);
    this.scene.remove(d.light);
    this.removeDeployedCollider(d.collider);
    this.deployedDevices.splice(idx, 1);
    this.activeDeployable = d.id;
    this.deployableCharges = Math.min(2, this.deployableCharges + 1);
    this.sound.playBuildablePartPickup();
    return true;
  }

  public getSummary(): Array<{ id: BuildableId; name: string; collected: number; required: number; crafted: boolean }> {
    return (Object.keys(BUILDABLE_RECIPES) as BuildableId[]).map((id) => ({
      id,
      name: BUILDABLE_RECIPES[id].name,
      collected: this.getCollectedCount(id),
      required: this.getRequiredCount(id),
      crafted: this.crafted.has(id),
    }));
  }

  public collectAllPartsDev(id: BuildableId): void {
    for (const p of this.parts) {
      if (p.buildableId === id && !p.collected) {
        p.collected = true;
        p.mesh.visible = false;
        p.light.visible = false;
      }
    }
    this.sound.playBuildablePartPickup();
  }

  public completeBuildableDev(id: BuildableId): void {
    this.collectAllPartsDev(id);
    this.craftBuildable(id);
  }

  public resetAll(): void {
    for (const p of this.parts) {
      p.collected = false;
      p.mesh.visible = true;
      p.light.visible = true;
    }
    this.crafted.clear();
    this.shieldHp = 0;
    this.activeDeployable = null;
    this.deployableCharges = 0;
    for (const d of this.deployedDevices) {
      this.scene.remove(d.mesh);
      this.scene.remove(d.light);
      this.removeDeployedCollider(d.collider);
    }
    this.deployedDevices = [];
  }

  public update(
    dt: number,
    timeSec: number,
    zombieMgr: ZombieManager,
    onKill: (ev: { pos: THREE.Vector3; canDrop: boolean; dropPos: THREE.Vector3; enemyType: ZombieType }) => void,
    onSpawnTracer: (from: THREE.Vector3, to: THREE.Vector3, color: number) => void,
    onSpawnSparks: (pos: THREE.Vector3, color: number, count: number) => void,
    hasWallLineOfSight?: (x1: number, z1: number, x2: number, z2: number) => boolean
  ): void {
    // Gently bob uncollected parts
    for (const p of this.parts) {
      if (!p.collected) {
        p.mesh.rotation.y += dt * 1.5;
        p.mesh.position.y = p.y + Math.sin(timeSec * 2.5 + p.x) * 0.06;
      }
    }

    for (let i = this.deployedDevices.length - 1; i >= 0; i--) {
      const d = this.deployedDevices[i];
      d.life -= dt;
      d.mesh.rotation.y += dt * 2.8;
      d.fireCooldown -= dt;

      if (d.life <= 0) {
        this.scene.remove(d.mesh);
        this.scene.remove(d.light);
        this.removeDeployedCollider(d.collider);
        this.deployedDevices.splice(i, 1);
        continue;
      }

      if (d.fireCooldown <= 0) {
        if (d.id === 'portable_defense') {
          d.fireCooldown = 0.35;
          const radius = 9.0;
          let nearestId: number | null = null;
          let bestDist = radius * radius;
          let targetPt: THREE.Vector3 | null = null;
          for (const z of zombieMgr.zombies) {
            if (z.aiState === 'DEAD' || z.entryPhase !== 'in_map') continue;
            const dSq = (z.root.position.x - d.x) ** 2 + (z.root.position.z - d.z) ** 2;
            if (dSq < bestDist) {
              if (hasWallLineOfSight && !hasWallLineOfSight(d.x, d.z, z.root.position.x, z.root.position.z)) {
                continue;
              }
              bestDist = dSq;
              nearestId = z.id;
              targetPt = new THREE.Vector3(z.root.position.x, z.root.position.y + 1.0, z.root.position.z);
            }
          }
          if (nearestId !== null && targetPt) {
            onSpawnTracer(new THREE.Vector3(d.x, d.y + 0.72, d.z), targetPt, 0xffaa2b);
            onSpawnSparks(targetPt, 0xffaa2b, 4);
            this.sound.playTurretShot();
            const res = zombieMgr.applyDamage(nearestId, 165, false, 0.16, false);
            if (res.killed) {
              onKill({ pos: res.pos, canDrop: res.canDrop, dropPos: res.dropPos, enemyType: res.enemyType });
            }
          }
        } else if (d.id === 'experimental_equipment') {
          d.fireCooldown = 0.65;
          const radius = 6.5;
          for (const z of zombieMgr.zombies) {
            if (z.aiState === 'DEAD' || z.entryPhase !== 'in_map') continue;
            const dist = Math.hypot(z.root.position.x - d.x, z.root.position.z - d.z);
            if (dist <= radius) {
              if (hasWallLineOfSight && !hasWallLineOfSight(d.x, d.z, z.root.position.x, z.root.position.z)) {
                continue;
              }
              zombieMgr.applyChill(z.id, 2.2, 0.52, false);
              const pt = new THREE.Vector3(z.root.position.x, z.root.position.y + 1.0, z.root.position.z);
              onSpawnTracer(new THREE.Vector3(d.x, d.y + 0.72, d.z), pt, 0xc05cff);
              onSpawnSparks(pt, 0xc05cff, 3);
              const res = zombieMgr.applyDamage(z.id, 95, false, 0.20, false);
              if (res.killed) {
                onKill({ pos: res.pos, canDrop: res.canDrop, dropPos: res.dropPos, enemyType: res.enemyType });
              }
            }
          }
        }
      }
    }
  }
}
