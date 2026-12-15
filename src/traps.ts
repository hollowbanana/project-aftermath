import * as THREE from 'three';
import { TrapDef } from './types';
import { ZombieManager, ZombieType } from './zombies';
import { SoundEngine } from './audio';

export interface TrapKillEvent {
  pos: THREE.Vector3;
  canDrop: boolean;
  dropPos: THREE.Vector3;
  enemyType: ZombieType;
}

export class TrapManager {
  public traps: TrapDef[];
  private sound: SoundEngine;
  private damageAccum = new Map<string, number>();

  constructor(traps: TrapDef[], sound: SoundEngine) {
    this.traps = traps;
    this.sound = sound;
  }

  public activateTrap(trap: TrapDef): boolean {
    if (trap.active || trap.cooldownTimer > 0) return false;
    trap.active = true;
    trap.activeTimer = trap.duration;
    if (trap.kind === 'auto_turret') {
      trap.turretAmmo = trap.turretAmmoMax ?? 60;
      trap.turretFireCooldown = 0.1;
    }
    trap.hazardGroup.visible = true;
    trap.hazardLight.intensity = trap.kind === 'reactor_purge' ? 12 : 8;
    trap.consoleIndicatorMat.color.setHex(0x38ff88);
    trap.consoleIndicatorMat.emissive.setHex(0x22ee66);
    this.sound.playTrapActivate(trap.kind);
    return true;
  }

  public deactivateTrap(trap: TrapDef, applyCooldown = true): void {
    trap.active = false;
    trap.activeTimer = 0;
    trap.cooldownTimer = applyCooldown ? trap.cooldown : 0;
    trap.hazardGroup.visible = trap.kind === 'auto_turret';
    trap.hazardLight.intensity = 0;
    trap.consoleIndicatorMat.color.setHex(applyCooldown ? 0xff4433 : 0xe6a832);
    trap.consoleIndicatorMat.emissive.setHex(applyCooldown ? 0xcc2211 : 0xe6a832);
  }

  public resetAll(): void {
    for (const t of this.traps) {
      this.deactivateTrap(t, false);
    }
    this.damageAccum.clear();
  }

  public toggleTrapDev(trapId: string): boolean {
    const trap = this.traps.find((t) => t.id === trapId);
    if (!trap) return false;
    if (trap.active) {
      this.deactivateTrap(trap, false);
    } else {
      trap.cooldownTimer = 0;
      this.activateTrap(trap);
    }
    return trap.active;
  }

  public update(
    dt: number,
    timeSec: number,
    zombieMgr: ZombieManager,
    playerX: number,
    playerZ: number,
    onPlayerTrapDamage: (dmg: number) => void,
    onTrapKill: (ev: TrapKillEvent) => void,
    onSpawnTracer: (from: THREE.Vector3, to: THREE.Vector3, color: number) => void,
    onSpawnSparks: (pos: THREE.Vector3, color: number, count: number) => void,
    hasWallLineOfSight?: (x1: number, z1: number, x2: number, z2: number) => boolean
  ): void {
    for (let i = 0; i < this.traps.length; i++) {
      const t = this.traps[i];

      if (!t.active) {
        if (t.cooldownTimer > 0) {
          t.cooldownTimer = Math.max(0, t.cooldownTimer - dt);
          if (t.cooldownTimer <= 0) {
            t.consoleIndicatorMat.color.setHex(0xe6a832);
            t.consoleIndicatorMat.emissive.setHex(0xe6a832);
          }
        }
        continue;
      }

      t.activeTimer -= dt;
      if (t.activeTimer <= 0 || (t.kind === 'auto_turret' && (t.turretAmmo ?? 0) <= 0)) {
        this.deactivateTrap(t, true);
        continue;
      }

      // Animate visual effects
      if (t.kind === 'electric_corridor' || t.kind === 'electric_floor') {
        t.hazardLight.intensity = 6.5 + Math.sin(timeSec * 36 + i) * 3.0;
        t.hazardGroup.visible = true;
        if (Math.random() < dt * 7) {
          const sx = t.hazardMinX + Math.random() * Math.max(0.2, t.hazardMaxX - t.hazardMinX);
          const sz = t.hazardMinZ + Math.random() * Math.max(0.2, t.hazardMaxZ - t.hazardMinZ);
          const sy = t.kind === 'electric_floor' ? 0.16 : 0.6 + Math.random() * 1.6;
          onSpawnSparks(new THREE.Vector3(sx, sy, sz), 0x55e8ff, 2);
        }
      } else if (t.kind === 'reactor_purge') {
        t.hazardLight.intensity = 10.0 + Math.sin(timeSec * 22 + i) * 4.0;
        t.hazardGroup.rotation.y += dt * 3.5;
        if (Math.random() < dt * 9) {
          const ang = Math.random() * Math.PI * 2;
          const rr = 1.8 + Math.random() * Math.max(0.5, t.radius - 1.8);
          onSpawnSparks(new THREE.Vector3(t.centerX + Math.cos(ang) * rr, 0.5 + Math.random() * 1.3, t.centerZ + Math.sin(ang) * rr), 0xff7722, 2);
        }
      }

      // Automated Turret: targets nearest living visible zombie in radius, NEVER targets player
      if (t.kind === 'auto_turret') {
        t.hazardLight.intensity = 6.5 + Math.sin(timeSec * 14 + i) * 1.8;
        t.turretFireCooldown = Math.max(0, (t.turretFireCooldown ?? 0) - dt);
        let nearestId: number | null = null;
        let nearestDistSq = t.radius * t.radius;
        let nearestPos: THREE.Vector3 | null = null;
        for (const z of zombieMgr.zombies) {
          if (z.aiState === 'DEAD' || z.entryPhase !== 'in_map') continue;
          const dx = z.root.position.x - t.centerX;
          const dz = z.root.position.z - t.centerZ;
          const dSq = dx * dx + dz * dz;
          if (dSq < nearestDistSq) {
            if (hasWallLineOfSight && !hasWallLineOfSight(t.centerX, t.centerZ, z.root.position.x, z.root.position.z)) {
              continue;
            }
            nearestDistSq = dSq;
            nearestId = z.id;
            nearestPos = new THREE.Vector3(
              z.root.position.x,
              z.root.position.y + (z.isCrawler ? 0.35 : z.type === 'armored_unit' ? 1.55 : 1.15),
              z.root.position.z
            );
          }
        }

        if (nearestId !== null && nearestPos) {
          if (t.turretHead) {
            const targetYaw = Math.atan2(nearestPos.x - t.centerX, nearestPos.z - t.centerZ);
            let diff = targetYaw - t.turretHead.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            t.turretHead.rotation.y += diff * Math.min(1, dt * 16);
          }
          if ((t.turretFireCooldown ?? 0) <= 0 && (t.turretAmmo ?? 0) > 0) {
            t.turretFireCooldown = 0.18;
            t.turretAmmo = (t.turretAmmo ?? 1) - 1;
            const muzzle = new THREE.Vector3(t.centerX, 1.38, t.centerZ);
            onSpawnTracer(muzzle, nearestPos, 0x38f2ff);
            onSpawnSparks(nearestPos, 0x38f2ff, 4);
            this.sound.playTurretShot();
            const res = zombieMgr.applyDamage(nearestId, t.damagePerSec, false, 0.14, false);
            if (res.killed) {
              onTrapKill({
                pos: res.pos,
                canDrop: res.canDrop,
                dropPos: res.dropPos,
                enemyType: res.enemyType,
              });
            }
          }
        } else if (t.turretHead) {
          // Active scanning sweep while searching for hostiles
          t.turretHead.rotation.y += dt * 1.1;
        }
        continue;
      }

      // Area Hazard Traps (Electric Corridor, Electric Floor, Reactor Purge)
      const accKey = t.id;
      const prevAcc = (this.damageAccum.get(accKey) ?? 0) + dt;
      if (prevAcc >= 0.25) {
        this.damageAccum.set(accKey, 0);
        const tickDmg = Math.round(t.damagePerSec * 0.25);

        for (const z of zombieMgr.zombies) {
          if (z.aiState === 'DEAD' || z.entryPhase !== 'in_map') continue;
          const zx = z.root.position.x;
          const zz = z.root.position.z;
          const inside =
            t.kind === 'reactor_purge'
              ? Math.hypot(zx - t.centerX, zz - t.centerZ) <= t.radius
              : zx >= t.hazardMinX && zx <= t.hazardMaxX && zz >= t.hazardMinZ && zz <= t.hazardMaxZ;
          if (!inside) continue;

          // Armored Containment Units take strong sustained damage; standard zombies get fried rapidly
          const applied = z.type === 'armored_unit' ? Math.round(tickDmg * 0.65) : tickDmg;
          const res = zombieMgr.applyDamage(z.id, applied, false, 0.28, false);
          if (res.hit) {
            const sparkColor = t.kind === 'reactor_purge' ? 0xff7722 : 0x55e8ff;
            onSpawnSparks(new THREE.Vector3(zx, z.root.position.y + 1.1, zz), sparkColor, 4);
            if (res.killed) {
              onTrapKill({
                pos: res.pos,
                canDrop: res.canDrop,
                dropPos: res.dropPos,
                enemyType: res.enemyType,
              });
            }
          }
        }

        // Environmental / Electric corridor hazards also warn/damage player slightly if they walk straight through
        const playerInside =
          t.kind === 'reactor_purge'
            ? Math.hypot(playerX - t.centerX, playerZ - t.centerZ) <= t.radius
            : playerX >= t.hazardMinX && playerX <= t.hazardMaxX && playerZ >= t.hazardMinZ && playerZ <= t.hazardMaxZ;
        if (playerInside) {
          onPlayerTrapDamage(t.kind === 'reactor_purge' ? 18 : 14);
        }
      } else {
        this.damageAccum.set(accKey, prevAcc);
      }
    }
  }
}
