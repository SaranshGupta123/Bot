import * as THREE from "three";
import {
  createConcreteTexture,
  createContainerTexture,
  createCrateTexture,
  createWallTexture,
  createBarrelTexture,
} from "./textures";

export const ARENA_HALF = 36; // 72m x 72m tactical compound

export function buildTacticalArena(scene) {
  const colliders = []; // { minX, maxX, minY, maxY, minZ, maxZ, mesh }
  const shootableMeshes = [];
  const explosiveBarrels = [];

  // Sky & Atmospheric Tactical Dusk Fog
  scene.background = new THREE.Color(0x161c28);
  scene.fog = new THREE.FogExp2(0x161c28, 0.0145);

  // Optimized 2-Light Tactical Setup (fast Lambert shading + crisp directional shadows)
  const hemi = new THREE.HemisphereLight(0x9bb8e8, 0x2c2824, 1.05);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe2be, 1.85);
  sun.position.set(28, 42, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 4;
  sun.shadow.camera.far = 115;
  const d = 42;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0008;
  sun.shadow.autoUpdate = false; // Static shadow map baked once (HUGE FPS boost!)
  sun.shadow.needsUpdate = true;
  scene.add(sun);

  // Fast MeshLambertMaterial (3x-4x faster fragment shaders than PBR MeshStandardMaterial)
  const floorMat = new THREE.MeshLambertMaterial({ map: createConcreteTexture(16, 16) });
  const wallMat = new THREE.MeshLambertMaterial({ map: createWallTexture(8, 1) });
  const lowWallMat = new THREE.MeshLambertMaterial({ map: createWallTexture(2, 1) });
  const oliveContMat = new THREE.MeshLambertMaterial({ map: createContainerTexture("#3f5642", "#223024") });
  const slateContMat = new THREE.MeshLambertMaterial({ map: createContainerTexture("#334961", "#1b2634") });
  const rustContMat = new THREE.MeshLambertMaterial({ map: createContainerTexture("#78372e", "#451d17") });
  const crateMat = new THREE.MeshLambertMaterial({ map: createCrateTexture() });
  const metalMat = new THREE.MeshLambertMaterial({ color: 0x455064 });
  const barrelMat = new THREE.MeshLambertMaterial({ map: createBarrelTexture() });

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

  // Perimeter Fortress Walls
  const wallH = 6.5;
  addBox(ARENA_HALF * 2 + 2, wallH, 1.5, 0, wallH / 2, -ARENA_HALF, wallMat);
  addBox(ARENA_HALF * 2 + 2, wallH, 1.5, 0, wallH / 2, ARENA_HALF, wallMat);
  addBox(1.5, wallH, ARENA_HALF * 2 + 2, -ARENA_HALF, wallH / 2, 0, wallMat);
  addBox(1.5, wallH, ARENA_HALF * 2 + 2, ARENA_HALF, wallH / 2, 0, wallMat);

  // Corner Floodlight Towers (visual emissive glow without expensive per-pixel PointLights)
  const towerPositions = [
    [-31, -31],
    [31, -31],
    [-31, 31],
    [31, 31],
  ];
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe8b6 });
  const lampGeo = new THREE.BoxGeometry(2.4, 0.8, 1.2);
  for (const [tx, tz] of towerPositions) {
    addBox(0.8, 12, 0.8, tx, 6, tz, metalMat, "metal", true);
    const head = new THREE.Mesh(lampGeo, lampGlowMat);
    head.position.set(tx, 12.2, tz);
    head.matrixAutoUpdate = false;
    head.updateMatrix();
    scene.add(head);
  }

  // Shipping Containers (Major Cover Lanes)
  addBox(8.5, 3.2, 3.0, -14, 1.6, -12, oliveContMat, "metal");
  addBox(3.0, 3.2, 8.5, 16, 1.6, -10, slateContMat, "metal");
  addBox(8.5, 3.2, 3.0, 12, 1.6, 14, rustContMat, "metal");
  addBox(3.0, 3.2, 8.5, -18, 1.6, 12, slateContMat, "metal");
  addBox(7.0, 3.2, 3.0, -4, 1.6, -24, rustContMat, "metal");
  addBox(7.0, 3.2, 3.0, 6, 1.6, 25, oliveContMat, "metal");
  addBox(7.5, 3.2, 2.8, -14, 4.8, -12, slateContMat, "metal");

  // Central Concrete Tactical Hub (Low Cover Walls + Pillars)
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
    addBox(1.5, 4.8, 1.5, px, 2.4, pz, metalMat, "concrete");
  }

  // Elevated Mid-East Tactical Sniper Deck
  addBox(6.5, 1.8, 6.5, 24, 0.9, 4, lowWallMat, "concrete");
  addBox(2.4, 0.45, 2.2, 24, 0.225, 8.2, metalMat, "metal");
  addBox(2.4, 0.9, 2.0, 24, 0.45, 7.2, metalMat, "metal");
  addBox(2.4, 1.35, 1.6, 24, 0.675, 6.5, metalMat, "metal");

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

  // Destructible Explosive Red Barrels (shared geometry & shared material)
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

  const barrelGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.25, 10);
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

  return {
    sun,
    colliders,
    shootableMeshes,
    explosiveBarrels,
    spawnPoints,
  };
}
