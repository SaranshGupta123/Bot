import * as THREE from "three";
import {
  createConcreteMaterialMaps,
  createContainerMaterialMaps,
  createCrateMaterialMaps,
  createWallMaterialMaps,
  createSandbagTexture,
  createBarrelTexture,
  createSkyDomeTexture,
  createHelipadTexture,
} from "./textures";

export const ARENA_HALF = 36; // 72m x 72m tactical military compound

export const ARENA_MAPS = {
  compound: {
    id: "compound",
    name: "🌆 Dusk Compound",
    bg: 0x1b2333,
    fog: 0x1f2737,
    hemiSky: 0x88acd8,
    hemiGround: 0x332c26,
    sunCol: 0xffd2a6,
    sunInt: 2.05,
    rimCol: 0x6b93c8,
    floorTint: 0xffffff,
    wallTint: 0xffffff,
    dustCol: 0xffd7a8,
    skyStops: ["#0c1324", "#1d2d4a", "#4a435a", "#d97b59", "#3b2c32"],
  },
  desert: {
    id: "desert",
    name: "🏜️ Desert Outpost",
    bg: 0xdcb982,
    fog: 0xd9b98b,
    hemiSky: 0xfff0d4,
    hemiGround: 0x8c6d46,
    sunCol: 0xffe4b3,
    sunInt: 2.25,
    rimCol: 0xe6b47a,
    floorTint: 0xe8c996,
    wallTint: 0xe3c291,
    dustCol: 0xf4d59a,
    skyStops: ["#2e6fb8", "#70b0e6", "#d7d8c5", "#f2cf94", "#c99f67"],
  },
  arctic: {
    id: "arctic",
    name: "❄️ Arctic Hangar",
    bg: 0x8ab3cf,
    fog: 0xa5c8de,
    hemiSky: 0xe6f4ff,
    hemiGround: 0x60788c,
    sunCol: 0xdcf0ff,
    sunInt: 1.9,
    rimCol: 0x8ec5f0,
    floorTint: 0xdbeeff,
    wallTint: 0xc2d8eb,
    dustCol: 0xeaf6ff,
    skyStops: ["#1a3552", "#47759e", "#8fb8d6", "#d2e8f7", "#7e9bb3"],
  },
};

function makeThemedSkyTex(stops) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, stops[0]);
  grad.addColorStop(0.32, stops[1]);
  grad.addColorStop(0.56, stops[2]);
  grad.addColorStop(0.74, stops[3]);
  grad.addColorStop(1.0, stops[4]);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);
  // Subtle sun disc + wisps
  const sg = g.createRadialGradient(340, 118, 4, 340, 118, 62);
  sg.addColorStop(0, "rgba(255,250,235,0.92)");
  sg.addColorStop(0.35, "rgba(255,235,200,0.42)");
  sg.addColorStop(1, "rgba(255,220,180,0)");
  g.fillStyle = sg;
  g.fillRect(275, 55, 130, 130);
  g.fillStyle = "rgba(255,255,255,0.16)";
  for (let i = 0; i < 24; i++) {
    g.beginPath();
    g.ellipse((i * 53) % 512, 72 + ((i * 23) % 54), 28 + (i % 4) * 10, 5 + (i % 3) * 2, 0, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTacticalArena(scene) {
  const colliders = []; // { minX, maxX, minY, maxY, minZ, maxZ, mesh }
  const shootableMeshes = [];
  const explosiveBarrels = [];

  // Atmospheric Dusk Sky Dome + Horizon Fog
  scene.background = new THREE.Color(0x1b2333);
  scene.fog = new THREE.FogExp2(0x1f2737, 0.0118);

  const skyGeo = new THREE.SphereGeometry(145, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSkyDomeTexture(),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.matrixAutoUpdate = false;
  skyDome.updateMatrix();
  scene.add(skyDome);

  // Realistic 3-Point Outdoor Tactical Lighting (Sky/Ground Hemi + Warm Sunset Sun + Cool Rim Fill)
  const hemi = new THREE.HemisphereLight(0x88acd8, 0x332c26, 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffd2a6, 2.05);
  sun.position.set(34, 38, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 4;
  sun.shadow.camera.far = 120;
  const d = 44;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0006;
  sun.shadow.autoUpdate = false; // Baked once for high FPS
  sun.shadow.needsUpdate = true;
  scene.add(sun);

  const rimFill = new THREE.DirectionalLight(0x6b93c8, 0.52);
  rimFill.position.set(-28, 20, -26);
  scene.add(rimFill);

  // Bump-mapped MeshPhongMaterial (crisp specular highlights & surface relief at high FPS)
  const concreteMaps = createConcreteMaterialMaps(14, 14);
  const floorMat = new THREE.MeshPhongMaterial({
    map: concreteMaps.map,
    bumpMap: concreteMaps.bumpMap,
    bumpScale: 0.055,
    specular: 0x303642,
    shininess: 18,
  });

  const wallMaps = createWallMaterialMaps(8, 1);
  const wallMat = new THREE.MeshPhongMaterial({
    map: wallMaps.map,
    bumpMap: wallMaps.bumpMap,
    bumpScale: 0.06,
    specular: 0x262b33,
    shininess: 12,
  });

  const lowWallMaps = createWallMaterialMaps(2, 1);
  const lowWallMat = new THREE.MeshPhongMaterial({
    map: lowWallMaps.map,
    bumpMap: lowWallMaps.bumpMap,
    bumpScale: 0.055,
    specular: 0x262b33,
    shininess: 12,
  });

  const oliveMaps = createContainerMaterialMaps("#3d5440", "#202e22", "SEC-04 // NATO");
  const oliveContMat = new THREE.MeshPhongMaterial({
    map: oliveMaps.map,
    bumpMap: oliveMaps.bumpMap,
    bumpScale: 0.09,
    specular: 0x526155,
    shininess: 32,
  });

  const slateMaps = createContainerMaterialMaps("#314860", "#192634", "UNIT-09 // OPS");
  const slateContMat = new THREE.MeshPhongMaterial({
    map: slateMaps.map,
    bumpMap: slateMaps.bumpMap,
    bumpScale: 0.09,
    specular: 0x54687d,
    shininess: 34,
  });

  const rustMaps = createContainerMaterialMaps("#78362d", "#451c16", "HAZMAT // 77-B");
  const rustContMat = new THREE.MeshPhongMaterial({
    map: rustMaps.map,
    bumpMap: rustMaps.bumpMap,
    bumpScale: 0.09,
    specular: 0x5e423d,
    shininess: 22,
  });

  const crateMaps = createCrateMaterialMaps();
  const crateMat = new THREE.MeshPhongMaterial({
    map: crateMaps.map,
    bumpMap: crateMaps.bumpMap,
    bumpScale: 0.065,
    specular: 0x2a241c,
    shininess: 10,
  });

  const sandbagMat = new THREE.MeshLambertMaterial({ map: createSandbagTexture() });
  const metalMat = new THREE.MeshPhongMaterial({
    color: 0x455064,
    specular: 0x778899,
    shininess: 46,
  });
  const darkSteelMat = new THREE.MeshPhongMaterial({
    color: 0x272e3a,
    specular: 0x627082,
    shininess: 55,
  });
  const barrelMat = new THREE.MeshPhongMaterial({
    map: createBarrelTexture(),
    specular: 0x886666,
    shininess: 48,
  });

  // Ground Plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2),
    floorMat,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.matrixAutoUpdate = false;
  ground.updateMatrix();
  ground.userData.surface = "concrete";
  scene.add(ground);
  shootableMeshes.push(ground);

  // Painted Central Helipad Decal
  const helipad = new THREE.Mesh(
    new THREE.PlaneGeometry(10.5, 10.5),
    new THREE.MeshBasicMaterial({
      map: createHelipadTexture(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  helipad.rotation.x = -Math.PI / 2;
  helipad.position.y = 0.012;
  helipad.matrixAutoUpdate = false;
  helipad.updateMatrix();
  scene.add(helipad);

  const addBox = (w, h, dLen, x, y, z, mat, surface = "concrete", addCollider = true) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, dLen), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.userData.surface = surface;
    scene.add(mesh);
    shootableMeshes.push(mesh);
    if (addCollider) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - dLen / 2,
        maxZ: z + dLen / 2,
        mesh,
      });
    }
    return mesh;
  };

  // Perimeter Fortress Walls + Concrete Coping Caps
  const wallH = 6.5;
  addBox(ARENA_HALF * 2 + 2, wallH, 1.5, 0, wallH / 2, -ARENA_HALF, wallMat);
  addBox(ARENA_HALF * 2 + 2, wallH, 1.5, 0, wallH / 2, ARENA_HALF, wallMat);
  addBox(1.5, wallH, ARENA_HALF * 2 + 2, -ARENA_HALF, wallH / 2, 0, wallMat);
  addBox(1.5, wallH, ARENA_HALF * 2 + 2, ARENA_HALF, wallH / 2, 0, wallMat);

  // Corner Floodlight Towers + Soft Volumetric Light Cones
  const towerPositions = [
    [-31, -31],
    [31, -31],
    [-31, 31],
    [31, 31],
  ];
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8 });
  const lampGeo = new THREE.BoxGeometry(2.6, 0.85, 1.2);
  const coneGeo = new THREE.ConeGeometry(8.5, 13.5, 16, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffe4b0,
    transparent: true,
    opacity: 0.055,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  for (const [tx, tz] of towerPositions) {
    addBox(0.85, 12.5, 0.85, tx, 6.25, tz, darkSteelMat, "metal", true);
    addBox(2.2, 0.4, 2.2, tx, 0.2, tz, metalMat, "concrete", false);
    const head = new THREE.Mesh(lampGeo, lampGlowMat);
    head.position.set(tx, 12.6, tz);
    head.lookAt(0, 0, 0);
    head.matrixAutoUpdate = false;
    head.updateMatrix();
    scene.add(head);

    // Subtle volumetric floodlight beam angled toward center
    const beam = new THREE.Mesh(coneGeo, coneMat);
    const dirX = tx > 0 ? -1 : 1;
    const dirZ = tz > 0 ? -1 : 1;
    beam.position.set(tx + dirX * 3.8, 6.2, tz + dirZ * 3.8);
    beam.rotation.z = dirX * 0.42;
    beam.rotation.x = -dirZ * 0.42;
    beam.matrixAutoUpdate = false;
    beam.updateMatrix();
    scene.add(beam);
  }

  // Shipping Containers (Major Cover Lanes)
  addBox(8.5, 3.2, 3.0, -14, 1.6, -12, oliveContMat, "metal");
  addBox(3.0, 3.2, 8.5, 16, 1.6, -10, slateContMat, "metal");
  addBox(8.5, 3.2, 3.0, 12, 1.6, 14, rustContMat, "metal");
  addBox(3.0, 3.2, 8.5, -18, 1.6, 12, slateContMat, "metal");
  addBox(7.0, 3.2, 3.0, -4, 1.6, -24, rustContMat, "metal");
  addBox(7.0, 3.2, 3.0, 6, 1.6, 25, oliveContMat, "metal");
  addBox(7.5, 3.2, 2.8, -14, 4.8, -12, slateContMat, "metal");

  // Central Tactical Concrete Hub (Low Cover Walls + Reinforced Steel Pillars + Overhead Beams)
  addBox(6.0, 1.45, 0.7, 0, 0.725, -6.5, lowWallMat);
  addBox(6.0, 1.45, 0.7, 0, 0.725, 6.5, lowWallMat);
  addBox(0.7, 1.45, 5.0, -7.5, 0.725, 0, lowWallMat);
  addBox(0.7, 1.45, 5.0, 7.5, 0.725, 0, lowWallMat);

  for (const [px, pz] of [
    [-7.5, -6.5],
    [7.5, -6.5],
    [-7.5, 6.5],
    [7.5, 6.5],
  ]) {
    addBox(1.5, 5.0, 1.5, px, 2.5, pz, darkSteelMat, "metal");
  }
  // Overhead steel gantry girders spanning central hub
  addBox(16.5, 0.45, 0.45, 0, 5.0, -6.5, darkSteelMat, "metal", false);
  addBox(16.5, 0.45, 0.45, 0, 5.0, 6.5, darkSteelMat, "metal", false);

  // Tactical Sandbag Bunkers (extra realistic mid-lane cover)
  addBox(4.2, 1.15, 0.9, -15, 0.575, 0, sandbagMat, "concrete");
  addBox(4.2, 1.15, 0.9, 15, 0.575, 1.5, sandbagMat, "concrete");
  addBox(0.9, 1.15, 4.0, 0, 0.575, 17.5, sandbagMat, "concrete");

  // Elevated Mid-East Tactical Sniper Deck + Railings
  addBox(6.5, 1.8, 6.5, 24, 0.9, 4, lowWallMat, "concrete");
  addBox(2.4, 0.45, 2.2, 24, 0.225, 8.2, darkSteelMat, "metal");
  addBox(2.4, 0.9, 2.0, 24, 0.45, 7.2, darkSteelMat, "metal");
  addBox(2.4, 1.35, 1.6, 24, 0.675, 6.5, darkSteelMat, "metal");
  // Low protective chest-wall on west face of sniper deck
  addBox(0.45, 1.05, 6.5, 20.95, 2.32, 4, sandbagMat, "concrete", true);

  // Military Supply Crate Clusters
  const crateSpots = [
    [-4, 0.8, 14, 1.6],
    [-2.2, 0.8, 14.3, 1.5],
    [-3.1, 2.3, 14.1, 1.4],
    [10, 0.8, -19, 1.6],
    [11.8, 0.8, -18.5, 1.6],
    [-25, 0.8, -2, 1.8],
    [-25, 0.8, 0.2, 1.6],
    [22, 0.8, -20, 1.7],
    [-22, 0.8, 24, 1.7],
    [3, 0.8, -15, 1.5],
  ];
  for (const [cx, cy, cz, sz] of crateSpots) {
    addBox(sz, sz, sz, cx, cy, cz, crateMat, "wood");
  }

  // Destructible Explosive Red Barrels
  const barrelCoords = [
    [-8.5, -12],
    [11.5, -10],
    [8.2, 11.5],
    [-12.5, 9.5],
    [0, -18],
    [18, 16],
    [-22, -16],
    [22, -12],
  ];

  const barrelGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.25, 14);
  for (const [bx, bz] of barrelCoords) {
    const mesh = new THREE.Mesh(barrelGeo, barrelMat);
    mesh.position.set(bx, 0.625, bz);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    const barrelObj = {
      mesh,
      hp: 45,
      alive: true,
      position: mesh.position,
      collider: {
        minX: bx - 0.5,
        maxX: bx + 0.5,
        minY: 0,
        maxY: 1.3,
        minZ: bz - 0.5,
        maxZ: bz + 0.5,
        mesh,
      },
    };
    mesh.userData = { type: "barrel", barrel: barrelObj, surface: "metal" };
    scene.add(mesh);
    colliders.push(barrelObj.collider);
    shootableMeshes.push(mesh);
    explosiveBarrels.push(barrelObj);
  }

  // Atmospheric Drifting Dust / Ember Motes (Single GPU Points draw call!)
  const dustCount = 160;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 64;
    dustPositions[i * 3 + 1] = 0.5 + Math.random() * 11;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 64;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffd7a8,
    size: 0.14,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  const spawnPoints = [
    new THREE.Vector3(-28, 0, -26),
    new THREE.Vector3(0, 0, -30),
    new THREE.Vector3(28, 0, -26),
    new THREE.Vector3(30, 0, 0),
    new THREE.Vector3(28, 0, 26),
    new THREE.Vector3(0, 0, 30),
    new THREE.Vector3(-28, 0, 26),
    new THREE.Vector3(-30, 0, 0),
    new THREE.Vector3(-18, 0, -22),
    new THREE.Vector3(18, 0, 22),
  ];

  const skyTexCache = { compound: skyMat.map };
  let activeMapId = "compound";

  function setMapTheme(mapId) {
    const cfg = ARENA_MAPS[mapId] || ARENA_MAPS.compound;
    activeMapId = cfg.id;
    scene.background.setHex(cfg.bg);
    scene.fog.color.setHex(cfg.fog);
    hemi.color.setHex(cfg.hemiSky);
    hemi.groundColor.setHex(cfg.hemiGround);
    sun.color.setHex(cfg.sunCol);
    sun.intensity = cfg.sunInt;
    rimFill.color.setHex(cfg.rimCol);
    floorMat.color.setHex(cfg.floorTint);
    wallMat.color.setHex(cfg.wallTint);
    lowWallMat.color.setHex(cfg.wallTint);
    dustMat.color.setHex(cfg.dustCol);
    if (!skyTexCache[cfg.id]) skyTexCache[cfg.id] = makeThemedSkyTex(cfg.skyStops);
    skyMat.map = skyTexCache[cfg.id];
    skyMat.needsUpdate = true;
    return cfg;
  }

  return {
    sun,
    dustPoints,
    colliders,
    shootableMeshes,
    explosiveBarrels,
    spawnPoints,
    setMapTheme,
    getMapId: () => activeMapId,
  };
}
