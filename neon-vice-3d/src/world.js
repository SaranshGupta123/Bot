import * as THREE from "three";
import {
  createRoadTextures,
  createGroundTextures,
  createBuildingPalette,
  createBillboardMaterial,
} from "./textures.js";

export const CITY_EXTENT = 240;
export const BLOCK_STEP = 84;
export const ROAD_W = 16;
export const ROAD_CENTERS = [-168, -84, 0, 84, 168];

const BILLBOARDS = [
  { t: "RAINFALL", s: "TOWER PLAZA", c: "#38bdf8" },
  { t: "VICE BANK", s: "HIGH SECURITY VAULT", c: "#facc15" },
  { t: "AMMU-NATION", s: "WEAPONS & AMMO", c: "#ef4444" },
  { t: "NEON CLUB", s: "OPEN 24/7 NIGHTLIFE", c: "#ec4899" },
  { t: "LS CUSTOMS", s: "RESPRAY & NITRO", c: "#22c55e" },
  { t: "STARLIGHT", s: "LUXURY BEACH HOTEL", c: "#a855f7" },
];

export function buildOpenWorld(scene) {
  const colliders = []; // { minX, maxX, minZ, maxZ, height }
  const ramps = []; // { x, z, dirX, dirZ, length, width, height }
  const pickups = []; // { mesh, type, x, z, active, respawnAt }
  const buildingMaterials = createBuildingPalette();
  const { roadMap, intersectionMap } = createRoadTextures();
  const { sidewalkMap, grassMap, sandMap } = createGroundTextures();

  // Base terrain plane
  const baseGeo = new THREE.PlaneGeometry(1100, 1100);
  const baseMat = new THREE.MeshStandardMaterial({
    map: sidewalkMap,
    roughness: 0.9,
    metalness: 0.05,
  });
  const baseGround = new THREE.Mesh(baseGeo, baseMat);
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.receiveShadow = true;
  scene.add(baseGround);

  // Eastern Beachfront + Shimmering Ocean
  const sandMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 820),
    new THREE.MeshStandardMaterial({ map: sandMap, roughness: 0.92, metalness: 0.02 }),
  );
  sandMesh.rotation.x = -Math.PI / 2;
  sandMesh.position.set(270, 0.04, 0);
  sandMesh.receiveShadow = true;
  scene.add(sandMesh);

  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0369a1,
    emissiveIntensity: 0.22,
    roughness: 0.14,
    metalness: 0.65,
  });
  const oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(520, 1100, 24, 24), oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(540, -0.35, 0);
  scene.add(oceanMesh);

  // Roads (North-South & East-West)
  const roadLen = 380;
  const nsTex = roadMap.clone();
  nsTex.needsUpdate = true;
  nsTex.repeat.set(1, 20);
  const nsMat = new THREE.MeshStandardMaterial({ map: nsTex, roughness: 0.78, metalness: 0.08 });

  const ewTex = roadMap.clone();
  ewTex.needsUpdate = true;
  ewTex.repeat.set(1, 20);
  const ewMat = new THREE.MeshStandardMaterial({ map: ewTex, roughness: 0.78, metalness: 0.08 });

  const interMat = new THREE.MeshStandardMaterial({ map: intersectionMap, roughness: 0.76, metalness: 0.08 });

  for (const rc of ROAD_CENTERS) {
    // N-S strip
    const rNS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, roadLen), nsMat);
    rNS.rotation.x = -Math.PI / 2;
    rNS.position.set(rc, 0.05, 0);
    rNS.receiveShadow = true;
    scene.add(rNS);

    // E-W strip
    const rEW = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, roadLen), ewMat);
    rEW.rotation.x = -Math.PI / 2;
    rEW.rotation.z = Math.PI / 2;
    rEW.position.set(0, 0.055, rc);
    rEW.receiveShadow = true;
    scene.add(rEW);
  }

  for (const rx of ROAD_CENTERS) {
    for (const rz of ROAD_CENTERS) {
      const sq = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W + 0.5, ROAD_W + 0.5), interMat);
      sq.rotation.x = -Math.PI / 2;
      sq.position.set(rx, 0.065, rz);
      sq.receiveShadow = true;
      scene.add(sq);
    }
  }

  // Streetlamp helper
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 2.2,
  });
  const poleGeo = new THREE.CylinderGeometry(0.14, 0.2, 8.5, 6);
  const armGeo = new THREE.BoxGeometry(2.2, 0.16, 0.16);
  const bulbGeo = new THREE.BoxGeometry(0.8, 0.18, 0.35);

  function addStreetLamp(x, z, rotY = 0) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 4.25;
    g.add(pole);
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(1.0, 8.4, 0);
    g.add(arm);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(1.75, 8.28, 0);
    g.add(bulb);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
  }

  // Palm tree helper
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72, side: THREE.DoubleSide });
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.42, 9.5, 6);
  const frondGeo = new THREE.ConeGeometry(1.15, 4.4, 4);

  function addPalmTree(x, z, scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 4.7;
    trunk.rotation.z = 0.08;
    trunk.castShadow = true;
    g.add(trunk);

    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(frondGeo, frondMat);
      const ang = (i / 6) * Math.PI * 2;
      frond.position.set(Math.cos(ang) * 1.5 + 0.4, 9.2, Math.sin(ang) * 1.5);
      frond.rotation.z = -Math.PI / 2.6;
      frond.rotation.y = -ang;
      frond.castShadow = true;
      g.add(frond);
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    scene.add(g);
  }

  // Seeded deterministic city generator so layout is rich & consistent
  let seed = 133742;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.2 });
  const neonTrimColors = [0xec4899, 0x38bdf8, 0xfacc15, 0xa855f7, 0x22c55e];
  let billboardIdx = 0;

  // Build 4x4 city blocks between the 5 road lines
  const blockCenters = [-126, -42, 42, 126];
  const blockSize = BLOCK_STEP - ROAD_W - 4; // 64m usable block width

  for (let bx = 0; bx < blockCenters.length; bx++) {
    for (let bz = 0; bz < blockCenters.length; bz++) {
      const cx = blockCenters[bx];
      const cz = blockCenters[bz];

      // Raised sidewalk slab
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(blockSize + 3.2, 0.32, blockSize + 3.2),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 }),
      );
      slab.position.set(cx, 0.16, cz);
      slab.receiveShadow = true;
      scene.add(slab);

      // Corner streetlamps
      addStreetLamp(cx - blockSize / 2, cz - blockSize / 2, -Math.PI / 4);
      addStreetLamp(cx + blockSize / 2, cz + blockSize / 2, (3 * Math.PI) / 4);

      // Block (1, 1) -> Central Vice Plaza Park (spawn area!)
      if (bx === 1 && bz === 1) {
        const park = new THREE.Mesh(
          new THREE.PlaneGeometry(blockSize - 4, blockSize - 4),
          new THREE.MeshStandardMaterial({ map: grassMap, roughness: 0.9 }),
        );
        park.rotation.x = -Math.PI / 2;
        park.position.set(cx, 0.34, cz);
        park.receiveShadow = true;
        scene.add(park);

        // Glowing central fountain
        const basin = new THREE.Mesh(
          new THREE.CylinderGeometry(7.5, 8.2, 1.3, 18),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.3 }),
        );
        basin.position.set(cx, 0.9, cz);
        basin.castShadow = true;
        basin.receiveShadow = true;
        scene.add(basin);

        const water = new THREE.Mesh(
          new THREE.CylinderGeometry(6.8, 6.8, 0.25, 18),
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.9,
            roughness: 0.1,
          }),
        );
        water.position.set(cx, 1.45, cz);
        scene.add(water);

        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.6, 1.8, 12, 8),
          new THREE.MeshStandardMaterial({
            color: 0xe2e8f0,
            emissive: 0x38bdf8,
            emissiveIntensity: 0.35,
            metalness: 0.7,
            roughness: 0.2,
          }),
        );
        spire.position.set(cx, 6.5, cz);
        spire.castShadow = true;
        scene.add(spire);

        colliders.push({ minX: cx - 7.8, maxX: cx + 7.8, minZ: cz - 7.8, maxZ: cz + 7.8, height: 12 });

        // Park palm trees
        addPalmTree(cx - 22, cz - 22, 1.05);
        addPalmTree(cx + 22, cz - 22, 1.15);
        addPalmTree(cx - 22, cz + 22, 1.1);
        addPalmTree(cx + 22, cz + 22, 1.0);
        continue;
      }

      // Block (2, 1) -> LS Customs / Respray Garage + Open Courtyard
      if (bx === 2 && bz === 1) {
        const pad = new THREE.Mesh(
          new THREE.PlaneGeometry(blockSize - 2, blockSize - 2),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
        );
        pad.rotation.x = -Math.PI / 2;
        pad.position.set(cx, 0.34, cz);
        pad.receiveShadow = true;
        scene.add(pad);

        // Glowing green Respray Bay Arch
        const archMat = new THREE.MeshStandardMaterial({
          color: 0x16a34a,
          emissive: 0x22c55e,
          emissiveIntensity: 1.4,
          roughness: 0.3,
        });
        const leftP = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7, 1.4), archMat);
        leftP.position.set(cx - 8, 3.5, cz);
        const rightP = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7, 1.4), archMat);
        rightP.position.set(cx + 8, 3.5, cz);
        const topB = new THREE.Mesh(new THREE.BoxGeometry(18, 1.8, 2.2), archMat);
        topB.position.set(cx, 7.2, cz);
        scene.add(leftP, rightP, topB);

        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(14, 3.4, 0.5),
          createBillboardMaterial("LS CUSTOMS", "DRIVE THROUGH • REPAIR & CLEAR STARS", "#22c55e"),
        );
        sign.position.set(cx, 10.2, cz);
        scene.add(sign);

        // Glowing floor ring
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(5.5, 6.8, 32),
          new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(cx, 0.4, cz);
        scene.add(ring);
        continue;
      }

      // Standard Downtown / Midtown Skyscraper Block (2x2 buildings per block)
      const subOffsets = [
        [-15, -15],
        [15, -15],
        [-15, 15],
        [15, 15],
      ];

      const isDowntown = bx <= 2 && bz <= 2;
      for (const [ox, oz] of subOffsets) {
        const w = 18 + rand() * 8;
        const d = 18 + rand() * 8;
        const h = (isDowntown ? 34 : 18) + rand() * (isDowntown ? 62 : 34);
        const bMat = buildingMaterials[Math.floor(rand() * buildingMaterials.length)];
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [
          bMat, bMat, roofMat, roofMat, bMat, bMat,
        ]);
        const px = cx + ox;
        const pz = cz + oz;
        bldg.position.set(px, h / 2 + 0.32, pz);
        bldg.castShadow = true;
        bldg.receiveShadow = true;
        scene.add(bldg);

        colliders.push({
          minX: px - w / 2,
          maxX: px + w / 2,
          minZ: pz - d / 2,
          maxZ: pz + d / 2,
          height: h,
        });

        // Neon roof crown strip on tall skyscrapers
        if (h > 46) {
          const trimCol = neonTrimColors[Math.floor(rand() * neonTrimColors.length)];
          const crown = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.4, 0.7, d + 0.4),
            new THREE.MeshStandardMaterial({
              color: trimCol,
              emissive: trimCol,
              emissiveIntensity: 2.0,
            }),
          );
          crown.position.set(px, h + 0.55, pz);
          scene.add(crown);

          // Rooftop neon billboard on featured towers
          if (rand() > 0.62) {
            const bb = BILLBOARDS[billboardIdx % BILLBOARDS.length];
            billboardIdx++;
            const board = new THREE.Mesh(
              new THREE.BoxGeometry(16, 6, 0.6),
              createBillboardMaterial(bb.t, bb.s, bb.c),
            );
            board.position.set(px, h + 4.2, pz);
            board.rotation.y = rand() > 0.5 ? 0 : Math.PI / 2;
            scene.add(board);
          }
        }
      }
    }
  }

  // Coastal Palm Tree Promenade along the beach
  for (let z = -190; z <= 190; z += 24) {
    addPalmTree(224, z, 1.2 + (Math.abs(z) % 3) * 0.12);
    addPalmTree(248, z + 10, 1.1);
  }

  // 4 Neon Stunt Ramps for crazy GTA vehicle launches
  const rampDefs = [
    { x: 0, z: -42, rotY: 0 },
    { x: 84, z: 42, rotY: Math.PI },
    { x: -84, z: 0, rotY: Math.PI / 2 },
    { x: 168, z: -42, rotY: 0 },
  ];
  const rampMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
    roughness: 0.4,
    metalness: 0.5,
  });
  for (const r of rampDefs) {
    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(8, 0.6, 15), rampMat);
    rampMesh.position.set(r.x, 1.5, r.z);
    rampMesh.rotation.y = r.rotY;
    rampMesh.rotation.x = -0.22;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    scene.add(rampMesh);
    ramps.push({
      x: r.x,
      z: r.z,
      radius: 8,
      boostY: 14.5,
    });
  }

  // Open-World Pickups (Medkits, Armor, Ammo, Cash)
  const pickupDefs = [
    { type: "health", x: -42, z: -60, color: 0x22c55e },
    { type: "armor", x: -24, z: -42, color: 0x38bdf8 },
    { type: "ammo", x: -60, z: -42, color: 0xf97316 },
    { type: "cash", x: 0, z: -84, color: 0x4ade80 },
    { type: "cash", x: 84, z: -84, color: 0x4ade80 },
    { type: "health", x: 84, z: 0, color: 0x22c55e },
    { type: "armor", x: 168, z: 0, color: 0x38bdf8 },
    { type: "ammo", x: -84, z: 84, color: 0xf97316 },
    { type: "cash", x: 168, z: 84, color: 0x4ade80 },
    { type: "cash", x: -168, z: -84, color: 0x4ade80 },
    { type: "health", x: 0, z: 168, color: 0x22c55e },
    { type: "ammo", x: 42, z: -42, color: 0xf97316 },
  ];

  for (const p of pickupDefs) {
    const geo = p.type === "cash" ? new THREE.BoxGeometry(1.1, 0.55, 0.6) : new THREE.OctahedronGeometry(0.75, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: p.color,
      emissive: p.color,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.4,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(p.x, 1.35, p.z);
    scene.add(mesh);
    pickups.push({ ...p, mesh, active: true, respawnAt: 0 });
  }

  // Respray Garage center coordinates (Block 2,1 = x:42, z:-42)
  const resprayZone = { x: 42, z: -42, radius: 10 };

  return {
    colliders,
    ramps,
    pickups,
    resprayZone,
    oceanMesh,
    buildingMaterials,
    bulbMat,
  };
}

export function resolveCircleAABBs(x, z, radius, colliders) {
  let nx = x;
  let nz = z;
  let hit = false;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const closestX = Math.max(c.minX, Math.min(nx, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(nz, c.maxZ));
    const dx = nx - closestX;
    const dz = nz - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(distSq) || 0.001;
      const push = radius - dist;
      nx += (dx / dist) * push;
      nz += (dz / dist) * push;
    }
  }
  // Keep inside city + beach bounds
  nx = Math.max(-218, Math.min(255, nx));
  nz = Math.max(-218, Math.min(218, nz));
  return { x: nx, z: nz, hit };
}

export function rayHitsBuildings(origin, dir, maxDist, colliders) {
  let closest = maxDist;
  for (let i = 0; i < colliders.length; i++) {
    const b = colliders[i];
    const invX = dir.x !== 0 ? 1 / dir.x : 1e9;
    const invY = dir.y !== 0 ? 1 / dir.y : 1e9;
    const invZ = dir.z !== 0 ? 1 / dir.z : 1e9;

    const t1 = (b.minX - origin.x) * invX;
    const t2 = (b.maxX - origin.x) * invX;
    const t3 = (0 - origin.y) * invY;
    const t4 = (b.height - origin.y) * invY;
    const t5 = (b.minZ - origin.z) * invZ;
    const t6 = (b.maxZ - origin.z) * invZ;

    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
    if (tmax >= 0 && tmin <= tmax && tmin > 0.1 && tmin < closest) {
      closest = tmin;
    }
  }
  return closest;
}
