import * as THREE from 'three';
import { AABB } from './types';
import type { SupportSurface } from './map';

export interface InteriorDesignContext {
  scene: THREE.Scene;
  colliders: AABB[];
  supportSurfaces: SupportSurface[];
  staticSolidMeshes: THREE.Object3D[];
  trimMat: THREE.MeshStandardMaterial;
  propSteelMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  redAccentMat: THREE.MeshStandardMaterial;
  hazardNosingMat: THREE.MeshStandardMaterial;
  screenBlueMat: THREE.MeshStandardMaterial;
  screenAmberMat: THREE.MeshStandardMaterial;
  screenGreenMat: THREE.MeshStandardMaterial;
  conduitMat: THREE.MeshStandardMaterial;
}

function makeTacticalMapTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e1d1c';
  ctx.fillRect(0, 0, 512, 320);

  // Grid lines
  ctx.strokeStyle = 'rgba(72, 210, 170, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 24; x < 512; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, 304);
    ctx.stroke();
  }
  for (let y = 24; y < 320; y += 32) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(496, y);
    ctx.stroke();
  }

  // Border & Cold War header
  ctx.strokeStyle = '#4ad6a8';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 492, 300);
  ctx.fillStyle = '#4ad6a8';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('SECTOR GRID // FACILITY 09 — CONTAINMENT STATUS', 22, 30);

  // Simplified architectural sector blocks
  const blocks: Array<[number, number, number, number, string, string]> = [
    [206, 200, 100, 72, 'LAB 01', '#48d6ff'],
    [186, 126, 140, 68, 'BARRACKS', '#70c8ff'],
    [72, 92, 108, 92, 'POWER', '#ffaa38'],
    [332, 92, 108, 92, 'RESEARCH', '#52e8ff'],
    [196, 48, 120, 72, 'TESTING', '#3ce8ff'],
    [72, 192, 122, 80, 'LOADING', '#e6a832'],
    [318, 192, 122, 80, 'MIL OPS', '#68e89a'],
  ];

  for (const [bx, by, bw, bh, lbl, col] of blocks) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(40, 120, 110, 0.18)';
    ctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
    ctx.fillStyle = col;
    ctx.font = 'bold 11px monospace';
    ctx.fillText(lbl, bx + 8, by + 18);
  }

  // Alert markers
  ctx.fillStyle = '#ff4433';
  for (const [ax, ay] of [[256, 84], [126, 138], [386, 138]]) {
    ctx.beginPath();
    ctx.arc(ax, ay, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBulletinBoardTexture(title: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4a3a28';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#24292e';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 242);

  // Header strip
  ctx.fillStyle = '#181c20';
  ctx.fillRect(22, 20, 468, 30);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 16px monospace';
  ctx.fillText(title, 34, 41);

  // Pinned notices & schematic sheets
  const sheets: Array<[number, number, number, number, string]> = [
    [30, 64, 110, 146, '#d6ceb8'],
    [154, 68, 126, 92, '#c8d6d0'],
    [160, 170, 116, 60, '#e2d8b4'],
    [296, 62, 184, 108, '#cfd8de'],
    [302, 180, 170, 52, '#d8c8a8'],
  ];
  for (const [sx, sy, sw, sh, col] of sheets) {
    ctx.fillStyle = col;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.fillStyle = '#2d3338';
    for (let ly = sy + 14; ly < sy + sh - 10; ly += 11) {
      ctx.fillRect(sx + 10, ly, sw - 24 - ((ly * 7) % 28), 3);
    }
    // Red/amber pushpin
    ctx.fillStyle = '#cc3322';
    ctx.beginPath();
    ctx.arc(sx + sw * 0.5, sy + 6, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Phase 3: Grounded 1980s-1990s Cold War Interior Design & Environmental Storytelling.
 * Every solid piece of furniture uses accurate, non-oversized collision bounds.
 * Small tabletop details, wall cabinets, and overhead conduits have zero blocking collision.
 */
export function buildPhase3Interiors(ctx: InteriorDesignContext): void {
  const {
    scene,
    colliders,
    supportSurfaces,
    staticSolidMeshes,
    trimMat,
    propSteelMat,
    woodMat,
    redAccentMat,
    hazardNosingMat,
    screenBlueMat,
    screenAmberMat,
    screenGreenMat,
    conduitMat,
  } = ctx;

  // Shared grounded Cold War interior materials
  const oliveCabMat = new THREE.MeshStandardMaterial({
    color: 0x3b4439,
    roughness: 0.72,
    metalness: 0.35,
  });
  const charcoalSteelMat = new THREE.MeshStandardMaterial({
    color: 0x2a3038,
    roughness: 0.62,
    metalness: 0.55,
  });
  const laminateTopMat = new THREE.MeshStandardMaterial({
    color: 0x5c574d,
    roughness: 0.68,
    metalness: 0.12,
  });
  const labCreamMat = new THREE.MeshStandardMaterial({
    color: 0x8d969c,
    roughness: 0.55,
    metalness: 0.28,
  });
  const blanketMat = new THREE.MeshStandardMaterial({
    color: 0x454e3c,
    roughness: 0.94,
    metalness: 0.02,
  });
  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0x9e9b8e,
    roughness: 0.92,
    metalness: 0.02,
  });
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xd4ccb6,
    roughness: 0.9,
    metalness: 0.0,
  });
  const folderMat = new THREE.MeshStandardMaterial({
    color: 0xa68952,
    roughness: 0.85,
    metalness: 0.04,
  });
  const rackOrangeMat = new THREE.MeshStandardMaterial({
    color: 0x9c4d20,
    roughness: 0.68,
    metalness: 0.45,
  });
  const glassFrontMat = new THREE.MeshStandardMaterial({
    color: 0x9be2f2,
    roughness: 0.16,
    metalness: 0.15,
    transparent: true,
    opacity: 0.38,
  });
  const vialCyanMat = new THREE.MeshStandardMaterial({
    color: 0x4ee2ff,
    emissive: 0x165e72,
    emissiveIntensity: 0.65,
    roughness: 0.18,
    transparent: true,
    opacity: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0x9e8446,
    roughness: 0.42,
    metalness: 0.72,
  });

  const tacticalMapTex = makeTacticalMapTexture();
  const tacticalMapMat = new THREE.MeshStandardMaterial({
    map: tacticalMapTex,
    emissive: 0x268a72,
    emissiveMap: tacticalMapTex,
    emissiveIntensity: 0.65,
    roughness: 0.32,
    metalness: 0.15,
  });

  // Helper: Register oriented AABB collider & optional support surface
  const registerOrientedBox = (
    id: string,
    x: number,
    baseY: number,
    z: number,
    localW: number,
    height: number,
    localD: number,
    facing: number,
    solid = true,
    registerSupport = false
  ) => {
    const isSide = Math.abs(Math.sin(facing)) > 0.5;
    const hx = (isSide ? localD : localW) * 0.5;
    const hz = (isSide ? localW : localD) * 0.5;
    if (registerSupport) {
      supportSurfaces.push({
        id,
        minX: x - hx,
        maxX: x + hx,
        minZ: z - hz,
        maxZ: z + hz,
        topY: baseY + height,
      });
    }
    if (solid) {
      colliders.push({
        minX: x - hx,
        maxX: x + hx,
        minZ: z - hz,
        maxZ: z + hz,
        minY: baseY,
        maxY: baseY + height,
        kind: 'prop',
        tag: id,
      });
    }
  };

  // ------------------------------------------------------------
  // PROP BUILDER 1: Cold War Security Reception Counter
  // ------------------------------------------------------------
  const addSecurityReceptionCounter = (id: string, x: number, z: number, facing: number, width = 3.4) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    // Lower armored steel counter body
    const base = new THREE.Mesh(new THREE.BoxGeometry(width, 0.96, 0.82), charcoalSteelMat);
    base.position.y = 0.48;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    // Laminate desk top + raised front transaction lip
    const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.06, 0.88), laminateTopMat);
    top.position.y = 0.99;
    g.add(top);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.22, 0.24), charcoalSteelMat);
    lip.position.set(0, 1.13, 0.30);
    g.add(lip);

    // Accent stripe along front face
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.08, 0.03), hazardNosingMat);
    stripe.position.set(0, 0.72, 0.415);
    g.add(stripe);

    // Dual CRT security monitors + desk logbook + intercom (non-blocking detail)
    for (const mx of [-0.75, 0.05]) {
      const crt = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.34), propSteelMat);
      crt.position.set(mx, 1.19, -0.10);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.25), mx < 0 ? screenGreenMat : screenBlueMat);
      scr.position.z = 0.175;
      crt.add(scr);
      g.add(crt);
    }

    // Security logbook & phone
    const logbook = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.26), folderMat);
    logbook.position.set(0.85, 1.035, 0.05);
    logbook.rotation.y = 0.18;
    const phone = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.20), trimMat);
    phone.position.set(1.28, 1.07, -0.10);
    g.add(logbook, phone);

    scene.add(g);
    staticSolidMeshes.push(g);
    registerOrientedBox(id, x, 0, z, width, 1.24, 0.86, facing, true, true);
  };

  // ------------------------------------------------------------
  // PROP BUILDER 2: Secured Armory Weapon Rack
  // ------------------------------------------------------------
  const addArmoryWeaponRack = (id: string, x: number, z: number, facing: number, width = 1.8) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(width, 2.1, 0.56), charcoalSteelMat);
    frame.position.y = 1.05;
    frame.castShadow = true;
    frame.receiveShadow = true;
    g.add(frame);

    // Recessed interior backing + vertical rifle silhouettes
    const back = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 1.38, 0.06), trimMat);
    back.position.set(0, 1.28, 0.24);
    g.add(back);

    const rifleCount = Math.max(3, Math.floor(width / 0.34));
    for (let i = 0; i < rifleCount; i++) {
      const rx = -width * 0.36 + (i / Math.max(1, rifleCount - 1)) * (width * 0.72);
      const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.06), propSteelMat);
      barrel.position.set(rx, 1.24, 0.27);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.10), woodMat);
      stock.position.set(rx, 0.84, 0.28);
      g.add(barrel, stock);
    }

    // Lower ammo crate shelf + red lock indicator
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.06, 0.52), propSteelMat);
    shelf.position.set(0, 0.56, 0.02);
    const ammo1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.36), oliveCabMat);
    ammo1.position.set(-0.36, 0.22, 0.06);
    const ammo2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.36), oliveCabMat);
    ammo2.position.set(0.32, 0.22, 0.06);
    const lockLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.04), redAccentMat);
    lockLed.position.set(width * 0.38, 1.92, 0.29);
    g.add(shelf, ammo1, ammo2, lockLed);

    scene.add(g);
    staticSolidMeshes.push(g);
    registerOrientedBox(id, x, 0, z, width, 2.1, 0.58, facing, true, false);
  };

  // ------------------------------------------------------------
  // PROP BUILDER 3: Cold War Steel Filing Cabinet Row
  // ------------------------------------------------------------
  const addFilingCabinetRow = (id: string, x: number, z: number, facing: number, count = 3, mat = oliveCabMat) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const unitW = 0.54;
    const totalW = count * unitW + (count - 1) * 0.04;
    const h = 1.38;

    for (let i = 0; i < count; i++) {
      const ux = -totalW * 0.5 + unitW * 0.5 + i * (unitW + 0.04);
      const body = new THREE.Mesh(new THREE.BoxGeometry(unitW, h, 0.60), mat);
      body.position.set(ux, h * 0.5, 0);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      for (let d = 0; d < 4; d++) {
        const dy = 0.20 + d * 0.32;
        const seam = new THREE.Mesh(new THREE.BoxGeometry(unitW - 0.06, 0.26, 0.02), charcoalSteelMat);
        seam.position.set(ux, dy, 0.305);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.04), brassMat);
        handle.position.set(ux, dy + 0.03, 0.32);
        const label = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.015), paperMat);
        label.position.set(ux, dy + 0.08, 0.318);
        g.add(seam, handle, label);
      }
    }

    // Manila folders stacked neatly on top (non-blocking)
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.24), folderMat);
    f1.position.set(-totalW * 0.22, h + 0.02, 0.04);
    f1.rotation.y = 0.14;
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.22), paperMat);
    f2.position.set(totalW * 0.24, h + 0.015, -0.04);
    f2.rotation.y = -0.22;
    g.add(f1, f2);

    scene.add(g);
    staticSolidMeshes.push(g);
    registerOrientedBox(id, x, 0, z, totalW, h, 0.62, facing, true, true);
  };

  // ------------------------------------------------------------
  // PROP BUILDER 4: Military Ops Tactical Briefing Table
  // ------------------------------------------------------------
  const addTacticalBriefingTable = (id: string, x: number, z: number, facing: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    // Sturdy angled steel base + table frame
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 1.05), charcoalSteelMat);
    plinth.position.y = 0.36;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    g.add(plinth);

    const rim = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 1.32), trimMat);
    rim.position.y = 0.79;
    rim.castShadow = true;
    rim.receiveShadow = true;
    g.add(rim);

    // Backlit Cold War tactical facility map
    const mapPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 1.08), tacticalMapMat);
    mapPlane.rotation.x = -Math.PI / 2;
    mapPlane.position.y = 0.866;
    g.add(mapPlane);

    // Tabletop tactical storytelling items: radio handset, clipboard, mug (non-blocking)
    const radio = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.18), oliveCabMat);
    radio.position.set(-0.92, 0.93, 0.42);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.32), folderMat);
    clip.position.set(0.88, 0.87, -0.36);
    clip.rotation.y = -0.28;
    g.add(radio, clip);

    // 2 tucked-in non-blocking folding briefing chairs on north/south edges
    for (const cz of [-0.76, 0.76]) {
      for (const cx of [-0.55, 0.55]) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.36), oliveCabMat);
        seat.position.set(cx, 0.46, cz);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.04), oliveCabMat);
        back.position.set(cx, 0.66, cz + (cz > 0 ? 0.16 : -0.16));
        g.add(seat, back);
      }
    }

    scene.add(g);
    staticSolidMeshes.push(g);
    registerOrientedBox(id, x, 0, z, 2.45, 0.92, 1.32, facing, true, true);
  };

  // ------------------------------------------------------------
  // PROP BUILDER 5: Military Communications / Radio Rack
  // ------------------------------------------------------------
  const addCommsRadioRack = (id: string, x: number, z: number, facing: number, width = 1.6) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(width, 2.15, 0.62), oliveCabMat);
    cab.position.y = 1.075;
    cab.castShadow = true;
    cab.receiveShadow = true;
    g.add(cab);

    // Transceiver bays, glowing frequency displays, and speaker grille
    for (let row = 0; row < 3; row++) {
      const ry = 0.58 + row * 0.52;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, 0.40, 0.04), charcoalSteelMat);
      plate.position.set(0, ry, 0.31);
      g.add(plate);

      const disp = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.36, 0.14, 0.03),
        row === 2 ? screenGreenMat : screenAmberMat
      );
      disp.position.set(-width * 0.20, ry + 0.06, 0.33);
      g.add(disp);

      for (let d = 0; d < 3; d++) {
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 8), brassMat);
        dial.rotation.x = Math.PI / 2;
        dial.position.set(width * 0.12 + d * 0.12, ry - 0.02, 0.33);
        g.add(dial);
      }
    }

    scene.add(g);
    staticSolidMeshes.push(g);
    registerOrientedBox(id, x, 0, z, width, 2.15, 0.62, facing, true, false);
  };

  // ------------------------------------------------------------
  // PROP BUILDER 6: Scientific Instrument & Specimen Rack
  // ------------------------------------------------------------
  const addScientificInstrumentRack = (id: string, x: number, z: number, facing: number, width = 1.55) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const cab = new THREE.Mesh(new THREE.BoxGeometry(width, 2.05, 0.56), labCreamMat);
    cab.position.y = 1.025;
    cab.castShadow = true;
    cab.receiveShadow = true;
    g.add(cab);

    // Recessed oscilloscope & spectrometer display
    const bayTop = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, 0.52, 0.05), charcoalSteelMat);
    bayTop.position.set(0, 1.58, 0.27);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.32), screenBlueMat);
    scr.position.set(-0.22, 1.58, 0.305);
    g.add(bayTop, scr);

    // Illuminated specimen vial shelf
    const shelfBay = new THREE.Mesh(new THREE.BoxGeometry(width - 0.18, 0.44, 0.08), trimMat);
    shelfBay.position.set(0, 0.96, 0.26);
    g.add(shelfBay);
    for (let i = 0; i < 5; i++) {
      const vx = -width * 0.32 + i * (width * 0.16);
      const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 8), vialCyanMat);
      vial.position.set(vx, 0.95, 0.29);
      g.add(vial);
    }

    // Glass inspection door overlay
    const glass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.48, 0.02), glassFrontMat);
    glass.position.set(0, 0.96, 0.31);
    g.add(glass);

    scene.add(g);
    staticSolidMeshes.push(g);
    registerOrientedBox(id, x, 0, z, width, 2.05, 0.56, facing, true, false);
  };

  // ------------------------------------------------------------
  // PROP BUILDER 7: Heavy-Duty Industrial Pallet Rack
  // ------------------------------------------------------------
  const addPalletStorageRack = (id: string, x: number, z: number, facing: number, width = 3.2, height = 2.65) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    // Heavy upright frames
    for (const px of [-width * 0.48, 0, width * 0.48]) {
      for (const pz of [-0.42, 0.42]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, height, 0.09), charcoalSteelMat);
        post.position.set(px, height * 0.5, pz);
        post.castShadow = true;
        g.add(post);
      }
    }

    // High-visibility industrial orange cross-beams + loaded wooden pallets
    for (const sy of [0.16, 1.30, 2.38]) {
      for (const pz of [-0.42, 0.42]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(width, 0.10, 0.07), rackOrangeMat);
        beam.position.set(0, sy, pz);
        g.add(beam);
      }
      if (sy < 2.2) {
        for (const bx of [-width * 0.25, width * 0.25]) {
          const pal = new THREE.Mesh(new THREE.BoxGeometry(width * 0.42, 0.10, 0.82), woodMat);
          pal.position.set(bx, sy + 0.08, 0);
          const crateH = sy < 0.5 ? 0.78 : 0.68;
          const crate = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.36, crateH, 0.70),
            (bx > 0) !== (sy > 0.5) ? propSteelMat : woodMat
          );
          crate.position.set(bx, sy + 0.13 + crateH * 0.5, 0);
          crate.castShadow = true;
          crate.receiveShadow = true;
          g.add(pal, crate);
        }
      }
    }

    scene.add(g);
    staticSolidMeshes.push(g);
    registerOrientedBox(id, x, 0, z, width, height, 0.92, facing, true, false);
  };

  // ------------------------------------------------------------
  // PROP BUILDER 8: Maintenance Tool Station + Wall Pegboard
  // ------------------------------------------------------------
  const addToolPegboardStation = (id: string, x: number, z: number, facing: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    // Red steel rolling tool chest / bench
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.88, 0.58), redAccentMat);
    chest.position.y = 0.44;
    chest.castShadow = true;
    chest.receiveShadow = true;
    g.add(chest);

    const top = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.06, 0.62), trimMat);
    top.position.y = 0.91;
    g.add(top);

    // Wall-mounted pegboard & hanging wrench silhouettes (above bench)
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.82, 0.04), charcoalSteelMat);
    board.position.set(0, 1.56, -0.25);
    g.add(board);

    for (let t = 0; t < 6; t++) {
      const tx = -0.50 + t * 0.20;
      const tool = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28 + (t % 2) * 0.10, 0.03), propSteelMat);
      tool.position.set(tx, 1.58, -0.21);
      g.add(tool);
    }

    // Toolbox & oil can on top (non-blocking)
    const tbox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 0.22), charcoalSteelMat);
    tbox.position.set(-0.36, 1.04, 0.04);
    const oilCan = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 8), hazardNosingMat);
    oilCan.position.set(0.38, 1.03, 0.06);
    g.add(tbox, oilCan);

    scene.add(g);
    staticSolidMeshes.push(g);
    registerOrientedBox(id, x, 0, z, 1.50, 0.96, 0.62, facing, true, true);
  };

  // ------------------------------------------------------------
  // PROP BUILDER 9: Industrial Coolant Valve Manifold
  // ------------------------------------------------------------
  const addCoolantManifold = (id: string, x: number, z: number, facing: number, width = 2.2) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = facing;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(width, 1.95, 0.38), charcoalSteelMat);
    frame.position.y = 0.975;
    frame.castShadow = true;
    frame.receiveShadow = true;
    g.add(frame);

    // 3 vertical coolant pipes + red handwheel valves
    for (const px of [-0.68, 0.0, 0.68]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), conduitMat);
      pipe.position.set(px, 1.8, 0.14);
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 12), redAccentMat);
      wheel.position.set(px, 1.25, 0.24);
      const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 10), brassMat);
      gauge.rotation.x = Math.PI / 2;
      gauge.position.set(px, 1.62, 0.22);
      g.add(pipe, wheel, gauge);
    }

    scene.add(g);
    staticSolidMeshes.push(g);
    registerOrientedBox(id, x, 0, z, width, 1.95, 0.44, facing, true, false);
  };

  // ------------------------------------------------------------
  // NON-BLOCKING STORYTELLING HELPERS (ZERO COLLISION)
  // ------------------------------------------------------------
  const addWallMountedCabinet = (
    x: number,
    y: number,
    z: number,
    facing: number,
    width = 1.4,
    height = 0.82,
    mat = labCreamMat
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = facing;
    const box = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.32), mat);
    box.castShadow = true;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, height - 0.14, 0.03), glassFrontMat);
    glass.position.z = 0.165;
    g.add(box, glass);
    scene.add(g);
  };

  const addWallBulletinBoard = (x: number, y: number, z: number, facing: number, title: string, accentHex: string) => {
    const tex = makeBulletinBoardTexture(title, accentHex);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.92, 0.06),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0.08 })
    );
    board.position.set(x, y, z);
    board.rotation.y = facing;
    scene.add(board);
  };

  const addBenchClutter = (x: number, surfaceY: number, z: number, facing: number, kind: 'lab' | 'security' | 'ops') => {
    const g = new THREE.Group();
    g.position.set(x, surfaceY, z);
    g.rotation.y = facing;

    // Clipboard / report papers
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.015, 0.30), paperMat);
    sheet.position.set(-0.42, 0.008, 0.12);
    sheet.rotation.y = 0.24;
    g.add(sheet);

    if (kind === 'lab') {
      // Specimen rack + glowing vials + sample tray
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.22), labCreamMat);
      tray.position.set(0.32, 0.015, 0.08);
      g.add(tray);
      for (const vx of [0.22, 0.32, 0.42]) {
        const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 8), vialCyanMat);
        vial.position.set(vx, 0.10, 0.08);
        g.add(vial);
      }
    } else if (kind === 'security') {
      // Radio handset + mug + binder stack
      const binder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.24), folderMat);
      binder.position.set(0.34, 0.03, -0.05);
      const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.10, 8), labCreamMat);
      mug.position.set(-0.12, 0.05, 0.18);
      g.add(binder, mug);
    } else {
      // Tactical folder + field radio
      const radio = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.16), oliveCabMat);
      radio.position.set(0.38, 0.06, -0.06);
      g.add(radio);
    }

    scene.add(g);
  };

  const addBunkGearDetails = (x: number, z: number) => {
    // Non-blocking bedding on lower & upper bunks + tucked under-bunk footlocker
    for (const by of [0.54, 1.54]) {
      const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 0.94), blanketMat);
      blanket.position.set(x + 0.24, by, z);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.68), pillowMat);
      pillow.position.set(x - 0.78, by + 0.02, z);
      scene.add(blanket, pillow);
    }
    // Compact footlocker tucked strictly within the bunk's existing footprint (no extra collision needed)
    const footlocker = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.30, 0.44), oliveCabMat);
    footlocker.position.set(x, 0.15, z);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.04), brassMat);
    clasp.position.set(x, 0.24, z + 0.23);
    scene.add(footlocker, clasp);
  };

  // ============================================================
  // 1. SECURITY ANNEX (x: -42..-24, z: 7..31)
  // ============================================================
  // Security Reception Counter along East Wall (north of door_exterior_annex at z=18, clear of hs_annex_n at -28.5, 13.5)
  addSecurityReceptionCounter('annex_reception_counter', -25.1, 12.6, -Math.PI / 2, 3.6);
  // Filing cabinet row along North Wall (east of door_service_annex at x=-30.5)
  addFilingCabinetRow('annex_files_n', -27.2, 7.65, 0, 3, oliveCabMat);
  // Secured Armory Weapon Rack in SE armory zone (paired with annex_armory_se1 at -25.1, 26.2)
  addArmoryWeaponRack('annex_weapon_rack_se', -25.1, 29.0, -Math.PI / 2, 1.8);
  // South-west records filing cabinets (west of win_annex_south at x=-33.0)
  addFilingCabinetRow('annex_files_sw', -37.0, 30.35, Math.PI, 3, charcoalSteelMat);
  // Wall-mounted Security Roster & Key/Badge Board (non-blocking)
  addWallBulletinBoard(-24.32, 2.35, 12.6, -Math.PI / 2, 'SECTOR 13 // DUTY ROSTER & ACCESS LOG', '#6cb8ff');
  addWallMountedCabinet(-41.55, 2.25, 22.8, Math.PI / 2, 1.5, 0.84, charcoalSteelMat);
  // Non-blocking desk clutter on guard table (-38.8, 22.8) and surveillance console (-40.2, 1.65, 10.2)
  addBenchClutter(-38.8, 0.82, 22.8, Math.PI / 2, 'security');
  addBenchClutter(-40.2, 2.53, 10.2, Math.PI / 2, 'security');

  // ============================================================
  // 2. AUXILIARY RESEARCH BUILDING (x: -18..18, z: 45..61)
  // ============================================================
  // Organized specimen & scientific instrument racks around perimeter (preserving central cyan tubes & open combat lanes)
  addScientificInstrumentRack('aux_inst_rack_nw', -12.8, 45.65, 0, 1.55);
  addScientificInstrumentRack('aux_inst_rack_ne', 13.8, 45.65, 0, 1.65);
  addScientificInstrumentRack('aux_inst_rack_e', 17.35, 49.4, -Math.PI / 2, 1.55);
  addFilingCabinetRow('aux_specimen_files_s', -4.2, 60.35, Math.PI, 3, labCreamMat);
  // Wall-mounted cleanroom chemical cabinets & research telemetry boards (non-blocking)
  addWallMountedCabinet(-17.55, 2.35, 48.2, Math.PI / 2, 1.6, 0.82, labCreamMat);
  addWallMountedCabinet(-14.8, 2.35, 45.45, 0, 1.6, 0.82, labCreamMat);
  addWallBulletinBoard(17.55, 3.15, 57.5, -Math.PI / 2, 'AUXILIARY LAB // CONTAINMENT TELEMETRY', '#6beeff');
  // Overhead coolant pipes feeding the two distinctive cyan containment pods
  for (const cx of [-1.8, 1.8]) {
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.15, 10), conduitMat);
    feed.position.set(cx, 4.12, 52.5);
    scene.add(feed);
  }
  addBenchClutter(-14.8, 0.90, 45.8, 0, 'lab');
  addBenchClutter(16.0, 2.53, 57.5, -Math.PI / 2, 'lab');

  // ============================================================
  // 3. INDUSTRIAL WAREHOUSE (x: 24..44, z: -13..35)
  // ============================================================
  // Grouped Pallet Storage Bays with wide 4m+ warehouse aisles
  addPalletStorageRack('wh_pallet_rack_w_mid', 24.85, 8.4, Math.PI / 2, 2.8, 2.65);
  addPalletStorageRack('wh_pallet_rack_ne', 43.15, -4.6, -Math.PI / 2, 3.2, 2.65);
  addPalletStorageRack('wh_pallet_rack_se', 43.15, 29.4, -Math.PI / 2, 3.2, 2.65);
  addFilingCabinetRow('wh_manifest_cab_nw', 30.2, -12.35, 0, 3, charcoalSteelMat);
  addToolPegboardStation('wh_tool_station_s', 28.4, 34.3, Math.PI);
  // Overhead crane hook silhouette hanging safely at y=4.3..5.8m (non-blocking)
  const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.72), rackOrangeMat);
  trolley.position.set(34.0, 5.55, 6.0);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), trimMat);
  cable.position.set(34.0, 4.85, 6.0);
  const hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.24), hazardNosingMat);
  hookBlock.position.set(34.0, 4.28, 6.0);
  scene.add(trolley, cable, hookBlock);
  // Catwalk foreman clipboard & manifest clutter
  addBenchClutter(42.2, 2.88, 12.2, -Math.PI / 2, 'ops');

  // ============================================================
  // 4. UNDERGROUND LOADING BAY (x: -24..-7, z: -13..7)
  // ============================================================
  addToolPegboardStation('loading_tool_bench_n', -13.2, -12.35, 0);
  addWallBulletinBoard(-23.68, 2.75, -9.6, Math.PI / 2, 'FREIGHT MANIFEST // BAY 06', '#e6a832');

  // ============================================================
  // 5. STARTING LABORATORY (x: -7..7, z: -7..7)
  // ============================================================
  // Purposeful scientific storage & tabletop details while keeping central floor & all doors open
  addScientificInstrumentRack('lab_specimen_rack_nw', -4.6, -6.35, 0, 1.45);
  addWallBulletinBoard(2.8, 2.15, -6.72, 0, 'SECTOR 01 // BIO-CONTAINMENT PROTOCOL', '#58b8ff');
  addBenchClutter(-4.6, 0.96, -3.8, 0, 'lab');
  // Clutter on west half of lab_bench_east (well clear of part_shield_1 at x=4.35, z=6.15)
  addBenchClutter(3.25, 0.96, 6.15, Math.PI, 'lab');

  // ============================================================
  // 6. MILITARY BARRACKS (x: -10..10, z: -21..-7)
  // ============================================================
  // Lived-in Cold War bedding & under-bunk footlockers on all 4 bunks (zero extra collision!)
  addBunkGearDetails(-5.8, -10.5);
  addBunkGearDetails(-5.8, -14.2);
  addBunkGearDetails(5.8, -10.5);
  addBunkGearDetails(5.8, -14.2);
  // Mirror personnel lockers on south-east wall (clear of door_barracks at x=0 & barracks_mess_se at 7.8, -8.35)
  addFilingCabinetRow('barracks_gear_se', 3.6, -7.55, 0, 3, oliveCabMat);
  addWallBulletinBoard(-3.6, 2.45, -7.28, 0, 'BARRACKS // WATCH SCHEDULE', '#6cb8ff');

  // ============================================================
  // 7. MILITARY OPERATIONS CENTER (x: 7..24, z: -13..7)
  // ============================================================
  // Central Cold War Tactical Briefing Table (replaces generic workstation at 16.5, -7.2)
  addTacticalBriefingTable('ops_tactical_table', 16.5, -7.2, 0);
  // Military Communications & Radio Rack along north wall (between locker_ops_sw and door_ops_research)
  addCommsRadioRack('ops_comms_rack_n', 16.2, -12.35, 0, 1.75);
  // Tactical Status Board on upper overlook east wall (non-blocking)
  addWallBulletinBoard(23.68, 2.85, 3.5, -Math.PI / 2, 'MILITARY OPS // COMMAND BRIEFING', '#68e89a');
  addBenchClutter(22.2, 2.23, 1.8, -Math.PI / 2, 'ops');

  // ============================================================
  // 8. UNDERGROUND POWER STATION (x: -24..-10, z: -31..-13)
  // ============================================================
  // Maintenance tool station tucked against west wall north of win_power_west (-18.0) & clear of wb_sweeper (-21.0, -13.32)
  addToolPegboardStation('power_tool_station_w', -23.35, -15.4, Math.PI / 2);
  // Overhead high-voltage busbar linking the two turbine generators (y=3.1m, non-blocking)
  const busBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 4.6), hazardNosingMat);
  busBar.position.set(-17.0, 3.15, -22.75);
  scene.add(busBar);
  addWallBulletinBoard(-23.68, 2.25, -22.2, Math.PI / 2, 'TURBINE GRID // MAINTENANCE SCHEMATIC', '#ffaa38');

  // ============================================================
  // 9. RESEARCH WING (x: 10..24, z: -31..-13)
  // ============================================================
  // Organized instrument rack along west wall south of door_research (-17.5)
  addScientificInstrumentRack('research_inst_rack_sw', 10.62, -14.8, Math.PI / 2, 1.45);
  // Overhead glass-front chemical cabinet above research_lab_desk_sw (non-blocking)
  addWallMountedCabinet(12.2, 2.35, -13.45, 0, 1.65, 0.78, labCreamMat);
  addBenchClutter(23.2, 0.88, -19.0, -Math.PI / 2, 'lab');

  // ============================================================
  // 10. CENTRAL TESTING CHAMBER (x: -10..10, z: -37..-21)
  // ============================================================
  // Flanking telemetry instrument racks along south wall (clear of rapid_fire at 5.5, ordnance at -5.5, and open center floor)
  addScientificInstrumentRack('testing_inst_rack_sw', -2.4, -21.55, 0, 1.45);
  addScientificInstrumentRack('testing_inst_rack_se', 2.4, -21.55, 0, 1.45);
  // Non-blocking floor cable conduits from Overclock Station (0, -35.8) to Central Reactor Pedestal (0, -28.0)
  for (const cx of [-0.38, 0.38]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.03, 5.4), charcoalSteelMat);
    strip.position.set(cx, 0.015, -32.3);
    scene.add(strip);
  }

  // ============================================================
  // 11. REACTOR COMPLEX (x: -10..10, z: -53..-37)
  // ============================================================
  // Coolant valve manifold flush against south wall (clear of door_reactor_testing at -5.6 and shaft_win_testing_north at 6.2)
  addCoolantManifold('reactor_coolant_manifold_s', 0.4, -37.55, 0, 2.2);
  // Wall-mounted radiation & pressure status boards on elevated control platforms (non-blocking)
  addWallBulletinBoard(-9.68, 3.05, -49.6, Math.PI / 2, 'REACTOR CORE // PRESSURE LOG', '#ff9e38');
  addWallBulletinBoard(9.68, 3.05, -49.6, -Math.PI / 2, 'REACTOR CORE // COOLANT FLOW', '#ff9e38');

  // ============================================================
  // 12. MAINTENANCE TUNNELS & CHECKPOINT INTERIOR DETAILS
  // ============================================================
  addCoolantManifold('tunnels_coolant_manifold_n', -18.8, -46.45, 0, 2.0);
  addBenchClutter(0.0, 2.63, 28.75, Math.PI, 'security');
}
