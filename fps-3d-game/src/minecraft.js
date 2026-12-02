import * as THREE from "three";

// ============================================================================
// MINECRAFT VOXEL SANDBOX + SURVIVAL ENGINE (Mine, Place, TNT, Glowstone, Fly!)
// ============================================================================

export const VOXEL_TYPES = [
  { id: "grass", key: "5", name: "Grass Block", color: 0x4ca64c, topColor: 0x5ec95e, icon: "🟩", startQty: 32 },
  { id: "stone", key: "6", name: "Cobblestone", color: 0x7a828c, topColor: 0x8b94a0, icon: "🪨", startQty: 48 },
  { id: "wood", key: "7", name: "Oak Planks", color: 0x9c6f44, topColor: 0xb08052, icon: "🪵", startQty: 40 },
  { id: "brick", key: "8", name: "Red Bricks", color: 0x9e3b33, topColor: 0xb4483f, icon: "🧱", startQty: 32 },
  { id: "tnt", key: "9", name: "Explosive TNT", color: 0xd92626, topColor: 0xf4f4f5, icon: "🧨", startQty: 12, explosive: true },
  { id: "glow", key: "0", name: "Glowstone", color: 0xffd166, topColor: 0xfff3b0, icon: "💡", startQty: 16, emissive: 0xb8860b },
];

function makeVoxelTexture(baseHex, accentHex, pattern = "noise") {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");

  const hexStr = (n) => `#${n.toString(16).padStart(6, "0")}`;
  ctx.fillStyle = hexStr(baseHex);
  ctx.fillRect(0, 0, 64, 64);

  // Crisp 8x8 pixel-art voxel grid!
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const v = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const shade = v > 0.3 ? "rgba(255,255,255,0.09)" : v < -0.3 ? "rgba(0,0,0,0.12)" : null;
      if (shade) {
        ctx.fillStyle = shade;
        ctx.fillRect(x, y, 8, 8);
      }
    }
  }

  if (pattern === "grass") {
    ctx.fillStyle = hexStr(accentHex);
    ctx.fillRect(0, 0, 64, 18);
    ctx.fillStyle = "#6b4829";
    ctx.fillRect(0, 18, 64, 46);
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = hexStr(accentHex);
      ctx.fillRect(x, 16, 8, x % 16 === 0 ? 10 : 6);
    }
  } else if (pattern === "brick") {
    ctx.fillStyle = "rgba(230,220,210,0.35)";
    for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 64, 2);
    for (let row = 0; row < 4; row++) {
      const off = (row % 2) * 16;
      for (let x = off; x < 64; x += 32) ctx.fillRect(x, row * 16, 2, 16);
    }
  } else if (pattern === "tnt") {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 20, 64, 24);
    ctx.fillStyle = "#111827";
    ctx.font = "bold 18px monospace";
    ctx.textAlign = "center";
    ctx.fillText("TNT", 32, 38);
  } else if (pattern === "wood") {
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    for (let y = 16; y < 64; y += 16) ctx.fillRect(0, y, 64, 2);
  } else if (pattern === "glow") {
    ctx.fillStyle = "rgba(255,255,220,0.5)";
    ctx.fillRect(8, 8, 20, 20);
    ctx.fillRect(36, 32, 18, 22);
  }

  ctx.strokeStyle = "rgba(0,0,0,0.22)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 62, 62);

  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const VOXEL_GEO = new THREE.BoxGeometry(1, 1, 1);
const _mcRayDir = new THREE.Vector3();
const _mcNormal = new THREE.Vector3();

export class MinecraftVoxelSystem {
  constructor(scene, arenaColliders, shootableMeshes) {
    this.scene = scene;
    this.arenaColliders = arenaColliders;
    this.shootableMeshes = shootableMeshes;
    this.active = false;
    this.creativeFly = false;
    this.selectedIndex = 0;
    this.inventory = {};
    this.blocks = new Map(); // "x,y,z" -> { mesh, collider, typeId, x, y, z }
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.materials = {};
    for (const v of VOXEL_TYPES) {
      const tex = makeVoxelTexture(v.color, v.topColor, v.id);
      this.materials[v.id] = new THREE.MeshPhongMaterial({
        map: tex,
        emissive: v.emissive || 0x000000,
        shininess: v.id === "glow" ? 70 : 12,
      });
    }

    // Wireframe block placement preview cursor
    this.previewBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.03, 1.03, 1.03),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        wireframe: true,
        transparent: true,
        opacity: 0.72,
      }),
    );
    this.previewBox.visible = false;
    this.scene.add(this.previewBox);
    this.lastPlacementTarget = null;
  }

  get selectedBlock() {
    return VOXEL_TYPES[this.selectedIndex] || VOXEL_TYPES[0];
  }

  selectBlock(idx) {
    if (idx >= 0 && idx < VOXEL_TYPES.length) {
      this.selectedIndex = idx;
    }
  }

  clearAll() {
    for (const entry of this.blocks.values()) {
      this.group.remove(entry.mesh);
      const cIdx = this.arenaColliders.indexOf(entry.collider);
      if (cIdx >= 0) this.arenaColliders.splice(cIdx, 1);
      const sIdx = this.shootableMeshes.indexOf(entry.mesh);
      if (sIdx >= 0) this.shootableMeshes.splice(sIdx, 1);
    }
    this.blocks.clear();
    this.previewBox.visible = false;
    this.lastPlacementTarget = null;
  }

  startMinecraftMode() {
    this.clearAll();
    this.active = true;
    this.creativeFly = false;
    this.selectedIndex = 0;
    this.inventory = {};
    for (const v of VOXEL_TYPES) {
      this.inventory[v.id] = v.startQty;
    }

    // Build a cool starter Voxel Outpost Fort + Watchtower + TNT Cluster near center!
    for (let x = -4; x <= 4; x++) {
      this.placeBlockAt(x, 0, -6, "stone", true);
      if (Math.abs(x) >= 2) this.placeBlockAt(x, 1, -6, "wood", true);
    }
    for (let z = -6; z <= -2; z++) {
      this.placeBlockAt(-4, 0, z, "stone", true);
      this.placeBlockAt(4, 0, z, "stone", true);
      this.placeBlockAt(-4, 1, z, "brick", true);
      this.placeBlockAt(4, 1, z, "brick", true);
    }
    // Corner glowstone torches
    this.placeBlockAt(-4, 2, -6, "glow", true);
    this.placeBlockAt(4, 2, -6, "glow", true);
    // Starter staircase & jump blocks
    this.placeBlockAt(-2, 0, -3, "wood", true);
    this.placeBlockAt(-2, 1, -4, "wood", true);
    this.placeBlockAt(2, 0, -3, "grass", true);
    // Explosive TNT pile in front of fort for fun!
    this.placeBlockAt(0, 0, -10, "tnt", true);
    this.placeBlockAt(1, 0, -10, "tnt", true);
    this.placeBlockAt(0, 1, -10, "tnt", true);
  }

  stopMinecraftMode() {
    this.active = false;
    this.creativeFly = false;
    this.clearAll();
  }

  placeBlockAt(gx, gy, gz, typeId, free = false) {
    const x = Math.round(gx);
    const y = Math.max(0, Math.min(18, Math.round(gy)));
    const z = Math.round(gz);
    if (Math.abs(x) > 33 || Math.abs(z) > 33) return false;

    const key = `${x},${y},${z}`;
    if (this.blocks.has(key)) return false;

    if (!free && !this.creativeFly) {
      if ((this.inventory[typeId] || 0) <= 0) return false;
      this.inventory[typeId]--;
    }

    const mesh = new THREE.Mesh(VOXEL_GEO, this.materials[typeId] || this.materials.stone);
    mesh.position.set(x, y + 0.5, z);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.userData = { type: "voxel", voxelKey: key, typeId };
    this.group.add(mesh);

    const collider = {
      minX: x - 0.5,
      maxX: x + 0.5,
      minY: y,
      maxY: y + 1,
      minZ: z - 0.5,
      maxZ: z + 0.5,
      mesh,
    };

    this.arenaColliders.push(collider);
    this.shootableMeshes.push(mesh);
    this.blocks.set(key, { mesh, collider, typeId, x, y, z });
    return true;
  }

  breakBlockByKey(key, grantToInventory = true) {
    const entry = this.blocks.get(key);
    if (!entry) return null;
    this.group.remove(entry.mesh);
    const cIdx = this.arenaColliders.indexOf(entry.collider);
    if (cIdx >= 0) this.arenaColliders.splice(cIdx, 1);
    const sIdx = this.shootableMeshes.indexOf(entry.mesh);
    if (sIdx >= 0) this.shootableMeshes.splice(sIdx, 1);
    this.blocks.delete(key);

    if (grantToInventory && entry.typeId) {
      this.inventory[entry.typeId] = (this.inventory[entry.typeId] || 0) + 1;
    }
    return entry;
  }

  destroyBlocksInRadius(center, radius) {
    const removed = [];
    for (const [key, entry] of this.blocks) {
      const dist = Math.hypot(entry.x - center.x, entry.y + 0.5 - center.y, entry.z - center.z);
      if (dist <= radius) {
        removed.push({ key, entry });
      }
    }
    for (const item of removed) {
      this.breakBlockByKey(item.key, false);
    }
    return removed;
  }

  updatePreview(camera, raycaster, playerPos) {
    if (!this.active) {
      this.previewBox.visible = false;
      this.lastPlacementTarget = null;
      return;
    }

    _mcRayDir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    raycaster.set(camera.position, _mcRayDir);
    raycaster.far = 8.5;

    const hits = raycaster.intersectObjects(this.shootableMeshes, false);
    if (hits.length > 0 && hits[0].face) {
      const hit = hits[0];
      _mcNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      const px = Math.round(hit.point.x + _mcNormal.x * 0.5);
      const py = Math.max(0, Math.floor(hit.point.y + _mcNormal.y * 0.5));
      const pz = Math.round(hit.point.z + _mcNormal.z * 0.5);

      // Avoid placing block directly inside player body
      const insidePlayer =
        Math.abs(px - playerPos.x) < 0.85 &&
        Math.abs(pz - playerPos.z) < 0.85 &&
        py >= Math.floor(playerPos.y) &&
        py <= Math.floor(playerPos.y + 1.8);

      if (!insidePlayer && Math.abs(px) <= 33 && Math.abs(pz) <= 33) {
        this.previewBox.position.set(px, py + 0.5, pz);
        this.previewBox.visible = true;
        this.lastPlacementTarget = { x: px, y: py, z: pz };
        return;
      }
    }

    this.previewBox.visible = false;
    this.lastPlacementTarget = null;
  }
}
