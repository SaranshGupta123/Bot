import * as THREE from "three";
import { ELEMENTS, VALORANT_AGENTS } from "./auth";

// ============================================================================
// MULTI-MODE ENGINE: VALORANT · GENSHIN IMPACT · TDM · FFA · SURVIVAL
// ============================================================================

export const GAME_MODES = [
  {
    id: "survival",
    name: "TACTICAL WAVE",
    badge: "CLASSIC FPS",
    icon: "🎯",
    color: "#00e5ff",
    desc: "Survive escalating hostile waves of troopers, breachers, marksmen & juggernauts.",
  },
  {
    id: "valorant",
    name: "VALORANT SPIKE",
    badge: "5v5 TACTICAL",
    icon: "⚡",
    color: "#ff4655",
    desc: "First to 5 rounds! Plant the Spike [F], Buy Armor/Credits [B], Flash [Q], Smoke [E] & Ult [X].",
  },
  {
    id: "genshin",
    name: "GENSHIN ELEMENTAL",
    badge: "ACTION RPG",
    icon: "✨",
    color: "#c084fc",
    desc: "Elemental Skills [E], Burst [Q], Wind Glider [Hold Space], Melt/Vaporize/Freeze Reactions & Primogem Chests!",
  },
  {
    id: "tdm",
    name: "TEAM DEATHMATCH",
    badge: "BLUE vs RED",
    icon: "🔵",
    color: "#38bdf8",
    desc: "5v5 with live Allied Blue AI teammates! First team to 30 eliminations wins.",
  },
  {
    id: "ffa",
    name: "FREE-FOR-ALL",
    badge: "DEATHMATCH",
    icon: "💀",
    color: "#f97316",
    desc: "Every operator for themselves — AI rivals fight you AND each other! First to 20 kills wins.",
  },
  {
    id: "minecraft",
    name: "MINECRAFT VOXEL",
    badge: "BUILD + MOBS",
    icon: "⛏️",
    color: "#4ade80",
    desc: "Mine [LMB] & Place 3D Voxel Blocks [RMB], detonate TNT, toggle Creative Fly [V], survive Night Creepers & Zombies!",
  },
];

// Elemental Reaction Table (Genshin Impact authentic combos!)
export function resolveElementalReaction(existingElem, incomingElem, baseDamage) {
  if (!existingElem || !incomingElem || existingElem === incomingElem) return null;
  const pair = [existingElem, incomingElem].sort().join("+");

  if (pair === "cryo+pyro") {
    return { name: "🔥❄️ MELT!", mult: 2.0, bonusDmg: Math.round(baseDamage * 0.9), color: "#ff7849", aoe: 0, freeze: 0 };
  }
  if (pair === "hydro+pyro") {
    return { name: "🔥💧 VAPORIZE!", mult: 1.8, bonusDmg: Math.round(baseDamage * 0.75), color: "#38bdf8", aoe: 0, freeze: 0 };
  }
  if (pair === "electro+pyro") {
    return { name: "⚡🔥 OVERLOADED!", mult: 1.45, bonusDmg: 55, color: "#ff3b6b", aoe: 6.5, freeze: 0 };
  }
  if (pair === "cryo+hydro") {
    return { name: "❄️💧 FROZEN!", mult: 1.25, bonusDmg: 25, color: "#7dd3fc", aoe: 0, freeze: 3.4 };
  }
  if (pair === "cryo+electro") {
    return { name: "⚡❄️ SUPERCONDUCT!", mult: 1.35, bonusDmg: 45, color: "#c084fc", aoe: 5.5, shred: 6.0 };
  }
  if (existingElem === "anemo" || incomingElem === "anemo") {
    return { name: "🌪️ SWIRL!", mult: 1.35, bonusDmg: 40, color: "#34d399", aoe: 7.5, freeze: 0 };
  }
  if (pair === "electro+hydro") {
    return { name: "⚡💧 ELECTRO-CHARGED!", mult: 1.4, bonusDmg: 48, color: "#a855f7", aoe: 4.5, freeze: 0 };
  }
  return null;
}

const SHARED_SMOKE_GEO = new THREE.SphereGeometry(4.2, 12, 10);
const SHARED_NOVA_GEO = new THREE.RingGeometry(0.6, 1.25, 22);
const SHARED_SPIKE_GEO = new THREE.OctahedronGeometry(0.45, 0);

export class OmniverseModeController {
  constructor(scene) {
    this.scene = scene;
    this.mode = "survival";
    this.element = ELEMENTS[0];
    this.agent = VALORANT_AGENTS[0];

    // Ability / Ultimate Cooldowns
    this.qCooldown = 0;
    this.qMaxCd = 10;
    this.eCooldown = 0;
    this.eMaxCd = 8;
    this.ultPoints = 0; // Valorant: 0..5 | Genshin Energy: 0..100
    this.ultMax = 5;
    this.overdriveTimer = 0;
    this.isGliding = false;

    // Valorant Round + Spike State
    this.valRound = 1;
    this.valScoreBlue = 0;
    this.valScoreRed = 0;
    this.valCredits = 900;
    this.spikePlanted = false;
    this.spikeSite = null;
    this.spikeTimer = 0;
    this.spikeMesh = null;

    // TDM & FFA Score State
    this.tdmBlue = 0;
    this.tdmRed = 0;
    this.tdmTarget = 30;
    this.ffaKills = 0;
    this.ffaTarget = 20;
    this.respawnTimer = 0;

    // Active 3D Mode Props (Sites, Smokes, Elemental Chests, Elemental Nova Rings)
    this.modeGroup = new THREE.Group();
    this.scene.add(this.modeGroup);
    this.smokeZones = []; // { mesh, x, y, z, radius, life }
    this.chests = []; // { mesh, pos, collected }
    this.novaRings = []; // { mesh, life, maxLife, maxScale }
    this.sitePads = [];
  }

  clearProps() {
    while (this.modeGroup.children.length > 0) {
      this.modeGroup.remove(this.modeGroup.children[0]);
    }
    this.smokeZones.length = 0;
    this.chests.length = 0;
    this.novaRings.length = 0;
    this.sitePads.length = 0;
    this.spikeMesh = null;
  }

  setupMode(modeId, elementId = "pyro", agentId = "jett") {
    this.clearProps();
    this.mode = modeId || "survival";
    this.element = ELEMENTS.find((e) => e.id === elementId) || ELEMENTS[0];
    this.agent = VALORANT_AGENTS.find((a) => a.id === agentId) || VALORANT_AGENTS[0];

    this.qCooldown = 0;
    this.eCooldown = 0;
    this.overdriveTimer = 0;
    this.isGliding = false;
    this.respawnTimer = 0;

    if (this.mode === "valorant") {
      this.qMaxCd = 11;
      this.eMaxCd = 14;
      this.ultMax = 5;
      this.ultPoints = 1;
      this.valRound = 1;
      this.valScoreBlue = 0;
      this.valScoreRed = 0;
      this.valCredits = 900;
      this.spikePlanted = false;
      this.spikeTimer = 0;
      this._spawnValorantSites();
    } else if (this.mode === "genshin") {
      this.eMaxCd = 5.5;
      this.qMaxCd = 12;
      this.ultMax = 100;
      this.ultPoints = 40;
      this._spawnGenshinChests();
    } else if (this.mode === "tdm") {
      this.tdmBlue = 0;
      this.tdmRed = 0;
      this.tdmTarget = 30;
    } else if (this.mode === "ffa") {
      this.ffaKills = 0;
      this.ffaTarget = 20;
    }
  }

  _spawnValorantSites() {
    const sites = [
      { label: "A", pos: new THREE.Vector3(-19, 0.05, -18), color: 0xff4655 },
      { label: "B", pos: new THREE.Vector3(19, 0.05, -18), color: 0x00e5ff },
    ];
    for (const s of sites) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 3.2, 28),
        new THREE.MeshBasicMaterial({
          color: s.color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.72,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.copy(s.pos);
      this.modeGroup.add(ring);

      const beacon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.45, 7, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: s.color,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      beacon.position.set(s.pos.x, 3.5, s.pos.z);
      this.modeGroup.add(beacon);

      this.sitePads.push({ label: s.label, pos: s.pos, radius: 3.6, ring });
    }
  }

  _spawnGenshinChests() {
    const spots = [
      new THREE.Vector3(-16, 0.55, 16),
      new THREE.Vector3(16, 0.55, 16),
      new THREE.Vector3(-22, 0.55, -6),
      new THREE.Vector3(22, 0.55, -6),
      new THREE.Vector3(0, 0.55, -26),
    ];
    const chestGeo = new THREE.BoxGeometry(0.95, 0.65, 0.65);
    const chestMat = new THREE.MeshPhongMaterial({
      color: 0xfacc15,
      emissive: 0x5c3c00,
      specular: 0xfff3c4,
      shininess: 85,
    });
    for (const p of spots) {
      const m = new THREE.Mesh(chestGeo, chestMat);
      m.position.copy(p);
      this.modeGroup.add(m);
      this.chests.push({ mesh: m, pos: p, collected: false });
    }
  }

  spawnSmokeOrb(origin, forward) {
    const pos = origin.clone().addScaledVector(forward, 9);
    pos.y = Math.max(2.1, Math.min(4.2, pos.y));
    const mesh = new THREE.Mesh(
      SHARED_SMOKE_GEO,
      new THREE.MeshLambertMaterial({
        color: 0x6b7c93,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    mesh.position.copy(pos);
    this.modeGroup.add(mesh);
    this.smokeZones.push({ mesh, x: pos.x, y: pos.y, z: pos.z, radius: 4.2, life: 11.0 });
  }

  spawnNovaRing(center, colorHex, maxScale = 12) {
    const mesh = new THREE.Mesh(
      SHARED_NOVA_GEO,
      new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(center.x, Math.max(0.15, center.y), center.z);
    this.modeGroup.add(mesh);
    this.novaRings.push({ mesh, life: 0.55, maxLife: 0.55, maxScale });
  }

  canPlantSpike(playerPos) {
    if (this.mode !== "valorant" || this.spikePlanted) return null;
    for (const site of this.sitePads) {
      if (Math.hypot(playerPos.x - site.pos.x, playerPos.z - site.pos.z) <= site.radius) {
        return site;
      }
    }
    return null;
  }

  plantSpike(playerPos) {
    const site = this.canPlantSpike(playerPos);
    if (!site) return null;
    this.spikePlanted = true;
    this.spikeSite = site.label;
    this.spikeTimer = 18.0;

    const spike = new THREE.Mesh(
      SHARED_SPIKE_GEO,
      new THREE.MeshPhongMaterial({ color: 0xff1e4b, emissive: 0xaa0022, shininess: 90 }),
    );
    spike.position.set(playerPos.x, 0.55, playerPos.z);
    this.modeGroup.add(spike);
    this.spikeMesh = spike;
    this.spawnNovaRing(playerPos, 0xff1e4b, 8);
    return site.label;
  }

  resetValorantRound() {
    this.spikePlanted = false;
    this.spikeSite = null;
    this.spikeTimer = 0;
    if (this.spikeMesh) {
      this.modeGroup.remove(this.spikeMesh);
      this.spikeMesh = null;
    }
    for (const sm of this.smokeZones) this.modeGroup.remove(sm.mesh);
    this.smokeZones.length = 0;
  }

  update(dt, playerPos, onSpikeDetonate, onChestCollect) {
    if (this.qCooldown > 0) this.qCooldown = Math.max(0, this.qCooldown - dt);
    if (this.eCooldown > 0) this.eCooldown = Math.max(0, this.eCooldown - dt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);

    // Smoke spheres fade & expire
    for (let i = this.smokeZones.length - 1; i >= 0; i--) {
      const sm = this.smokeZones[i];
      sm.life -= dt;
      if (sm.life < 2) sm.mesh.material.opacity = Math.max(0, (sm.life / 2) * 0.78);
      if (sm.life <= 0) {
        this.modeGroup.remove(sm.mesh);
        sm.mesh.material.dispose();
        this.smokeZones.splice(i, 1);
      }
    }

    // Expanding elemental/tactical nova rings
    for (let i = this.novaRings.length - 1; i >= 0; i--) {
      const r = this.novaRings[i];
      r.life -= dt;
      const p = 1 - r.life / r.maxLife;
      const sc = 1 + p * r.maxScale;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = Math.max(0, (1 - p) * 0.9);
      if (r.life <= 0) {
        this.modeGroup.remove(r.mesh);
        r.mesh.material.dispose();
        this.novaRings.splice(i, 1);
      }
    }

    // Valorant Spike Countdown
    if (this.mode === "valorant" && this.spikePlanted) {
      this.spikeTimer -= dt;
      if (this.spikeMesh) {
        this.spikeMesh.rotation.y += dt * (this.spikeTimer < 5 ? 9 : 3.5);
        const pulse = 1 + Math.sin(performance.now() * (this.spikeTimer < 5 ? 0.025 : 0.01)) * 0.16;
        this.spikeMesh.scale.setScalar(pulse);
      }
      if (this.spikeTimer <= 0) {
        this.spikePlanted = false;
        const detPos = this.spikeMesh ? this.spikeMesh.position.clone() : playerPos.clone();
        this.spawnNovaRing(detPos, 0xff1e4b, 26);
        if (onSpikeDetonate) onSpikeDetonate(detPos);
      }
    }

    // Genshin Elemental Primogem Chests
    if (this.mode === "genshin") {
      for (const ch of this.chests) {
        if (ch.collected) continue;
        ch.mesh.rotation.y += dt * 1.4;
        ch.mesh.position.y = 0.55 + Math.sin(performance.now() * 0.003 + ch.pos.x) * 0.12;
        if (Math.hypot(playerPos.x - ch.pos.x, playerPos.z - ch.pos.z) < 2.0) {
          ch.collected = true;
          ch.mesh.visible = false;
          this.spawnNovaRing(ch.pos, 0xfacc15, 7);
          if (onChestCollect) onChestCollect(ch.pos);
        }
      }
    }
  }
}
