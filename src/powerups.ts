import * as THREE from 'three';
import { ActivePowerUpTimers, PowerUpType } from './types';

export interface PowerUpMeta {
  type: PowerUpType;
  label: string;
  subtitle: string;
  colorHex: number;
  cssColor: string;
  duration: number; // 0 = instant
  svgIcon: string;
}

export const POWERUP_META: Record<PowerUpType, PowerUpMeta> = {
  max_ammo: {
    type: 'max_ammo',
    label: 'MAX AMMO',
    subtitle: 'ALL CARRIED WEAPONS & GRENADES REPLENISHED',
    colorHex: 0x45d178,
    cssColor: '#45d178',
    duration: 0,
    svgIcon:
      '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M3 7h14v9H3V7zm2-3h10l1 2H4l1-2zm3 5v5h2V9H8zm3 0v5h2V9h-2z"/></svg>',
  },
  insta_kill: {
    type: 'insta_kill',
    label: 'INSTA-KILL',
    subtitle: '1-HIT LETHAL DAMAGE ACTIVE',
    colorHex: 0xff3b2f,
    cssColor: '#ff4b3e',
    duration: 30,
    svgIcon:
      '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M10 2C6.1 2 3 4.9 3 8.5c0 2.1 1.1 4 2.8 5.1V17h2.4v-1.8h1.1V17h1.4v-1.8h1.1V17h2.4v-3.4c1.7-1.1 2.8-3 2.8-5.1C17 4.9 13.9 2 10 2zm-2.5 8.2a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/></svg>',
  },
  double_points: {
    type: 'double_points',
    label: 'DOUBLE POINTS',
    subtitle: '2X POINTS EARNED FROM COMBAT & REPAIRS',
    colorHex: 0xffc83d,
    cssColor: '#ffc83d',
    duration: 30,
    svgIcon:
      '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M2.5 6.8C2.5 4.8 4 3.5 6.2 3.5c2 0 3.4 1.2 3.4 3 0 1.4-.7 2.4-2.2 3.6l-2 1.6h4.4v2.1H2.3v-1.9l3.3-2.7c1-.8 1.5-1.5 1.5-2.3 0-.8-.5-1.3-1.2-1.3-.8 0-1.3.5-1.4 1.4H2.5zm8.7-1.5h2.4l1.5 2.6 1.5-2.6h2.4l-2.6 4.4 2.8 4.6h-2.5l-1.6-2.8-1.6 2.8H11l2.8-4.6-2.6-4.4z"/></svg>',
  },
  nuke: {
    type: 'nuke',
    label: 'NUKE',
    subtitle: 'ALL ACTIVE HOSTILES ELIMINATED • +400 PTS',
    colorHex: 0xff8828,
    cssColor: '#ff8828',
    duration: 0,
    svgIcon:
      '<svg viewBox="0 0 20 20" fill="currentColor"><circle cx="10" cy="10" r="2.2"/><path d="M10 2a8 8 0 0 0-6.9 4l3.5 2A4 4 0 0 1 10 6V2zm6.9 4A8 8 0 0 0 10 2v4a4 4 0 0 1 3.4 2l3.5-2zM6.6 12l-3.5 2A8 8 0 0 0 10 18v-4a4 4 0 0 1-3.4-2zm6.8 0A4 4 0 0 1 10 14v4a8 8 0 0 0 6.9-4l-3.5-2z"/></svg>',
  },
  carpenter: {
    type: 'carpenter',
    label: 'CARPENTER',
    subtitle: 'ALL FACILITY BARRICADES RESTORED • +200 PTS',
    colorHex: 0x38d6f0,
    cssColor: '#38d6f0',
    duration: 0,
    svgIcon:
      '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M12.6 2.6l4.8 4.8-2.2 2.2-1.4-1.4-7.6 7.6-2.4-2.4 7.6-7.6-1.4-1.4 2.6-1.8zM3 16h14v2H3v-2z"/></svg>',
  },
  fire_sale: {
    type: 'fire_sale',
    label: 'FIRE SALE',
    subtitle: 'ORDNANCE LOCKER REDUCED TO 10 PTS',
    colorHex: 0xc06bff,
    cssColor: '#c06bff',
    duration: 30,
    svgIcon:
      '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M10.8 2.5H4.2A1.7 1.7 0 0 0 2.5 4.2v6.6c0 .5.2.9.5 1.2l5.8 5.8c.7.7 1.7.7 2.4 0l6.6-6.6c.7-.7.7-1.7 0-2.4L12 3c-.3-.3-.7-.5-1.2-.5zM6.5 7.8a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6z"/></svg>',
  },
};

export const ALL_POWERUP_TYPES: PowerUpType[] = [
  'max_ammo',
  'insta_kill',
  'double_points',
  'nuke',
  'carpenter',
  'fire_sale',
];

export interface DroppedPowerUp {
  id: number;
  type: PowerUpType;
  x: number;
  z: number;
  life: number;
  maxLife: number;
  age: number;
  collected: boolean;
  root: THREE.Group;
  modelGroup: THREE.Group;
  ringMesh: THREE.Mesh;
  light: THREE.PointLight;
}

/**
 * Builds a recognizable, glowing 3D floating pickup model for each of the 6 classic power-ups.
 */
function buildPowerUpModel(type: PowerUpType): THREE.Group {
  const g = new THREE.Group();
  const meta = POWERUP_META[type];
  const mainColor = meta.colorHex;

  const glowMat = new THREE.MeshStandardMaterial({
    color: mainColor,
    emissive: mainColor,
    emissiveIntensity: 1.65,
    roughness: 0.25,
    metalness: 0.55,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xffdf78,
    emissive: 0xd99b1e,
    emissiveIntensity: 0.85,
    roughness: 0.28,
    metalness: 0.78,
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1f24,
    roughness: 0.6,
    metalness: 0.4,
  });

  if (type === 'max_ammo') {
    // Classic glowing military ammo crate with clasps & bullet band
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.34), glowMat);
    g.add(box);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.08, 0.38), goldTrimMat);
    lid.position.y = 0.20;
    g.add(lid);
    const claspL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.40), darkMat);
    claspL.position.set(-0.18, 0.14, 0);
    g.add(claspL);
    const claspR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.40), darkMat);
    claspR.position.set(0.18, 0.14, 0);
    g.add(claspR);
    // 3 stylized brass cartridges on front/back
    for (let i = -1; i <= 1; i++) {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.18, 8), goldTrimMat);
      shell.position.set(i * 0.085, -0.02, 0.185);
      g.add(shell);
    }
  } else if (type === 'insta_kill') {
    // Stylized glowing skull (cranium + cheekbones + jaw + hollow eye sockets)
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), glowMat);
    cranium.position.y = 0.10;
    cranium.scale.set(1.0, 1.08, 1.05);
    g.add(cranium);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.22), glowMat);
    jaw.position.set(0, -0.14, 0.04);
    g.add(jaw);
    // Eye sockets (front & back so it's readable from any angle while rotating)
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.058, 8, 8), darkMat);
      eye.position.set(side * 0.085, 0.08, 0.20);
      g.add(eye);
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.075, 4), darkMat);
    nose.position.set(0, -0.01, 0.22);
    g.add(nose);
    // Glowing crimson halo horn/crown accent
    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.022, 8, 20), goldTrimMat);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.y = 0.26;
    g.add(crownRing);
  } else if (type === 'double_points') {
    // Bold golden "2X" emblem inside a glowing hexagonal coin frame
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.036, 8, 6), glowMat);
    g.add(frame);
    // Stylized "X" on the right half
    const xBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.30, 0.07), goldTrimMat);
    xBar1.position.set(0.11, 0, 0);
    xBar1.rotation.z = Math.PI / 4;
    g.add(xBar1);
    const xBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.30, 0.07), goldTrimMat);
    xBar2.position.set(0.11, 0, 0);
    xBar2.rotation.z = -Math.PI / 4;
    g.add(xBar2);
    // Stylized "2" on the left half
    const twoTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.07), goldTrimMat);
    twoTop.position.set(-0.11, 0.11, 0);
    g.add(twoTop);
    const twoMid = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.07), goldTrimMat);
    twoMid.position.set(-0.11, 0.0, 0);
    g.add(twoMid);
    const twoBot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.07), goldTrimMat);
    twoBot.position.set(-0.11, -0.11, 0);
    g.add(twoBot);
    const twoR = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.07), goldTrimMat);
    twoR.position.set(-0.055, 0.055, 0);
    g.add(twoR);
    const twoL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.07), goldTrimMat);
    twoL.position.set(-0.165, -0.055, 0);
    g.add(twoL);
  } else if (type === 'nuke') {
    // Classic tilted tactical warhead bomb with nose cone & 4 tail fins
    const bombGroup = new THREE.Group();
    bombGroup.rotation.z = -0.45;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.42, 12), glowMat);
    bombGroup.add(body);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), goldTrimMat);
    nose.position.y = 0.21;
    bombGroup.add(nose);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.156, 0.07, 12), darkMat);
    band.position.y = 0.05;
    bombGroup.add(band);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.16, 10), darkMat);
    tail.position.y = -0.26;
    bombGroup.add(tail);
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.025), goldTrimMat);
      fin.position.y = -0.28;
      fin.rotation.y = (i * Math.PI) / 2;
      bombGroup.add(fin);
    }
    g.add(bombGroup);
  } else if (type === 'carpenter') {
    // Tilted glowing heavy carpenter hammer
    const hammerGroup = new THREE.Group();
    hammerGroup.rotation.z = -0.55;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.58, 10), goldTrimMat);
    handle.position.y = -0.06;
    hammerGroup.add(handle);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.13), glowMat);
    head.position.y = 0.22;
    hammerGroup.add(head);
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.11), glowMat);
    claw.position.set(-0.20, 0.20, 0);
    claw.rotation.z = 0.45;
    hammerGroup.add(claw);
    g.add(hammerGroup);
  } else {
    // Fire Sale: glowing price-tag shield with top eyelet & sale bar
    const tagGroup = new THREE.Group();
    tagGroup.rotation.z = 0.22;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.08), glowMat);
    tagGroup.add(plate);
    const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 14), goldTrimMat);
    eyelet.position.y = 0.20;
    tagGroup.add(eyelet);
    const slash = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.10), goldTrimMat);
    slash.position.set(0, -0.03, 0);
    slash.rotation.z = -0.55;
    tagGroup.add(slash);
    const dotTop = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldTrimMat);
    dotTop.position.set(-0.08, 0.05, 0.045);
    tagGroup.add(dotTop);
    const dotBot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldTrimMat);
    dotBot.position.set(0.08, -0.11, 0.045);
    tagGroup.add(dotBot);
    g.add(tagGroup);
  }

  return g;
}

export interface PowerUpDropContext {
  damagedWindowsCount?: number;
  missingPlanksTotal?: number;
  ordnanceRelocated?: boolean;
}

export class PowerUpManager {
  private scene: THREE.Scene;
  public drops: DroppedPowerUp[] = [];
  private nextId = 1;

  // Timed active effects (remaining seconds)
  private activeTimers: ActivePowerUpTimers = {
    insta_kill: 0,
    double_points: 0,
    fire_sale: 0,
  };

  // Classic round drop pacing controls
  private dropsThisRound = 0;
  private readonly maxDropsPerRound = 4;
  private killsSinceLastDrop = 0;
  private dropCooldown = 0;
  private bag: PowerUpType[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.refillBag();
  }

  public resetAll(): void {
    for (const d of this.drops) {
      this.scene.remove(d.root);
    }
    this.drops = [];
    this.activeTimers.insta_kill = 0;
    this.activeTimers.double_points = 0;
    this.activeTimers.fire_sale = 0;
    this.dropsThisRound = 0;
    this.killsSinceLastDrop = 0;
    this.dropCooldown = 0;
    this.refillBag();
  }

  public onNewRound(): void {
    this.dropsThisRound = 0;
  }

  public getDropStats(): {
    dropsThisRound: number;
    maxDropsPerRound: number;
    killsSinceLastDrop: number;
    dropCooldown: number;
    activeFloorDrops: number;
  } {
    return {
      dropsThisRound: this.dropsThisRound,
      maxDropsPerRound: this.maxDropsPerRound,
      killsSinceLastDrop: this.killsSinceLastDrop,
      dropCooldown: Number(this.dropCooldown.toFixed(2)),
      activeFloorDrops: this.drops.filter((d) => !d.collected).length,
    };
  }

  /**
   * Context-sensitive eligibility check for classic survival power-ups:
   * - Carpenter only drops when facility barricades actually need repair (>= 2 damaged windows or >= 4 missing planks).
   * - Fire Sale only drops once the Ordnance Locker has relocated at least once and is not already active.
   */
  public isEligible(type: PowerUpType, ctx?: PowerUpDropContext): boolean {
    if (!ctx) return true;
    if (type === 'carpenter') {
      const damaged = ctx.damagedWindowsCount ?? 0;
      const missing = ctx.missingPlanksTotal ?? 0;
      return damaged >= 2 || missing >= 4;
    }
    if (type === 'fire_sale') {
      return Boolean(ctx.ordnanceRelocated) && !this.isActive('fire_sale');
    }
    return true;
  }

  private refillBag(): void {
    this.bag = [...ALL_POWERUP_TYPES];
    for (let i = this.bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = this.bag[i];
      this.bag[i] = this.bag[j];
      this.bag[j] = tmp;
    }
  }

  private drawNextType(ctx?: PowerUpDropContext): PowerUpType {
    const pickFromBag = (avoidFloorDuplicates: boolean): PowerUpType | null => {
      for (let i = this.bag.length - 1; i >= 0; i--) {
        const candidate = this.bag[i];
        if (!this.isEligible(candidate, ctx)) continue;
        if (avoidFloorDuplicates && this.drops.some((d) => !d.collected && d.type === candidate)) {
          continue;
        }
        this.bag.splice(i, 1);
        return candidate;
      }
      return null;
    };

    if (this.bag.length === 0) {
      this.refillBag();
    }
    let picked = pickFromBag(true);
    if (!picked) {
      // Refill bag if remaining entries were all ineligible/duplicated on floor
      this.refillBag();
      picked = pickFromBag(true) ?? pickFromBag(false);
    }
    return picked ?? 'max_ammo';
  }

  public isActive(type: keyof ActivePowerUpTimers): boolean {
    return this.activeTimers[type] > 0;
  }

  public getRemaining(type: keyof ActivePowerUpTimers): number {
    return Math.max(0, this.activeTimers[type]);
  }

  public getActiveTimers(): ActivePowerUpTimers {
    return {
      insta_kill: Number(Math.max(0, this.activeTimers.insta_kill).toFixed(2)),
      double_points: Number(Math.max(0, this.activeTimers.double_points).toFixed(2)),
      fire_sale: Number(Math.max(0, this.activeTimers.fire_sale).toFixed(2)),
    };
  }

  public activateTimedEffect(type: keyof ActivePowerUpTimers, durationSeconds?: number): void {
    const dur = durationSeconds ?? POWERUP_META[type].duration;
    this.activeTimers[type] = Math.max(this.activeTimers[type], dur);
  }

  /**
   * Called when a standard zombie is eliminated inside the playable map (not by a Nuke).
   * Uses a randomized probability with a per-round cap, cooldown, and map-state eligibility
   * so drops feel exciting and contextually useful without being excessive.
   */
  public tryRollDropAt(x: number, z: number, ctx?: PowerUpDropContext): DroppedPowerUp | null {
    this.killsSinceLastDrop += 1;

    if (this.dropsThisRound >= this.maxDropsPerRound) return null;
    if (this.dropCooldown > 0) return null;
    if (this.killsSinceLastDrop < 3) return null;
    if (this.drops.length >= 3) return null;

    // Base 7% chance per eligible kill, gently increasing up to 22% after long dry streaks
    const chance = Math.min(0.22, 0.07 + Math.max(0, this.killsSinceLastDrop - 5) * 0.015);
    if (Math.random() >= chance) return null;

    this.dropsThisRound += 1;
    this.killsSinceLastDrop = 0;
    this.dropCooldown = 7.5;

    const type = this.drawNextType(ctx);
    return this.spawnDrop(type, x, z);
  }

  public spawnDrop(type: PowerUpType, x: number, z: number, lifetime = 30.0): DroppedPowerUp {
    const meta = POWERUP_META[type];
    const root = new THREE.Group();
    root.position.set(x, 0, z);

    const modelGroup = buildPowerUpModel(type);
    modelGroup.position.y = 1.05;
    root.add(modelGroup);

    // Glowing ground halo ring for crisp visibility across dark corridors
    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.52, 24),
      new THREE.MeshBasicMaterial({
        color: meta.colorHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.04;
    root.add(ringMesh);

    const light = new THREE.PointLight(meta.colorHex, 6.5, 8.5, 1.6);
    light.position.set(0, 1.15, 0);
    root.add(light);

    this.scene.add(root);

    const drop: DroppedPowerUp = {
      id: this.nextId++,
      type,
      x,
      z,
      life: lifetime,
      maxLife: lifetime,
      age: 0,
      collected: false,
      root,
      modelGroup,
      ringMesh,
      light,
    };
    this.drops.push(drop);
    return drop;
  }

  /**
   * Advances active power-up timers, animates floating pickup models, despawns expired drops,
   * and checks physical player collision to collect drops (strictly preventing double-collection).
   */
  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerCanCollect: boolean,
    onCollect: (drop: DroppedPowerUp) => void,
    onExpire?: (type: keyof ActivePowerUpTimers) => void
  ): void {
    if (this.dropCooldown > 0) {
      this.dropCooldown = Math.max(0, this.dropCooldown - dt);
    }

    // Tick active timed power-ups
    const timedKeys: Array<keyof ActivePowerUpTimers> = ['insta_kill', 'double_points', 'fire_sale'];
    for (const key of timedKeys) {
      if (this.activeTimers[key] > 0) {
        this.activeTimers[key] = Math.max(0, this.activeTimers[key] - dt);
        if (this.activeTimers[key] === 0 && onExpire) {
          onExpire(key);
        }
      }
    }

    const pickupRadius = 1.45;
    const pickupRadiusSq = pickupRadius * pickupRadius;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.collected) {
        this.scene.remove(d.root);
        this.drops.splice(i, 1);
        continue;
      }

      d.age += dt;
      d.life -= dt;

      if (d.life <= 0) {
        this.scene.remove(d.root);
        this.drops.splice(i, 1);
        continue;
      }

      // Floating bob + rotation + pulsing halo
      d.modelGroup.rotation.y += dt * 2.1;
      d.modelGroup.position.y = 1.05 + Math.sin(d.age * 3.2) * 0.13;
      const pulse = 1.0 + Math.sin(d.age * 4.5) * 0.12;
      d.ringMesh.scale.setScalar(pulse);

      // Classic blinking warning in final 10 seconds before despawn
      let visible = true;
      if (d.life <= 4.0) {
        visible = Math.floor(d.life * 10) % 2 === 0;
      } else if (d.life <= 10.0) {
        visible = Math.floor(d.life * 4) % 2 === 0;
      }
      d.modelGroup.visible = visible;
      d.ringMesh.visible = visible;
      d.light.intensity = visible ? 6.2 + Math.sin(d.age * 5.0) * 1.4 : 0;

      // Physical walk-into pickup check
      if (playerCanCollect) {
        const dx = playerX - d.x;
        const dz = playerZ - d.z;
        if (dx * dx + dz * dz <= pickupRadiusSq) {
          // Immediately mark collected and remove from scene/array BEFORE invoking callback
          d.collected = true;
          this.scene.remove(d.root);
          this.drops.splice(i, 1);
          onCollect(d);
        }
      }
    }
  }
}
