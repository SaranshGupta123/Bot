import * as THREE from "three";

// ============================================================================
// REAL-TIME WEBSOCKET MULTIPLAYER CLIENT + 3D REMOTE PLAYER AVATARS
// ============================================================================

const REMOTE_GEO = {
  body: new THREE.BoxGeometry(0.56, 0.72, 0.32),
  legs: new THREE.BoxGeometry(0.46, 0.78, 0.28),
  head: new THREE.SphereGeometry(0.22, 10, 8),
  visor: new THREE.BoxGeometry(0.3, 0.09, 0.09),
  rifle: new THREE.BoxGeometry(0.08, 0.12, 0.75),
  shadow: new THREE.CircleGeometry(0.56, 12),
};

const REMOTE_MAT = {
  blueBody: new THREE.MeshPhongMaterial({ color: 0x1d4ed8, specular: 0x60a5fa, shininess: 45 }),
  redBody: new THREE.MeshPhongMaterial({ color: 0xbe123c, specular: 0xfb7185, shininess: 45 }),
  ffaBody: new THREE.MeshPhongMaterial({ color: 0xd97706, specular: 0xfcd34d, shininess: 45 }),
  pants: new THREE.MeshLambertMaterial({ color: 0x1e293b }),
  gun: new THREE.MeshPhongMaterial({ color: 0x111827, specular: 0x94a3b8, shininess: 70 }),
  visorBlue: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
  visorRed: new THREE.MeshBasicMaterial({ color: 0xff2a55 }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }),
};

function makeNameSprite(name, team) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgba(6, 11, 22, 0.78)";
  ctx.fillRect(10, 12, 236, 40);
  ctx.strokeStyle = team === "blue" ? "#38bdf8" : team === "ffa" ? "#facc15" : "#ff4655";
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 12, 236, 40);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(name || "Player").slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.75, 0.44, 1);
  sprite.position.set(0, 2.25, 0);
  return sprite;
}

class RemotePlayerAvatar {
  constructor(data, scene) {
    this.id = data.id;
    this.name = data.name || "Player";
    this.team = data.team || "red";
    this.hp = data.hp ?? 100;
    this.kills = data.kills || 0;
    this.deaths = data.deaths || 0;

    this.targetPos = new THREE.Vector3(data.pos?.x || 0, data.pos?.y || 0, data.pos?.z || 0);
    this.targetYaw = data.yaw || 0;

    this.root = new THREE.Group();
    this.root.position.copy(this.targetPos);
    scene.add(this.root);

    this.hitMeshes = [];
    const bodyMat =
      this.team === "blue" ? REMOTE_MAT.blueBody : this.team === "ffa" ? REMOTE_MAT.ffaBody : REMOTE_MAT.redBody;
    const visorMat = this.team === "blue" ? REMOTE_MAT.visorBlue : REMOTE_MAT.visorRed;

    const reg = (m, hitbox) => {
      m.userData = { type: "remotePlayer", remotePlayer: this, hitbox };
      this.hitMeshes.push(m);
      return m;
    };

    const shadow = new THREE.Mesh(REMOTE_GEO.shadow, REMOTE_MAT.shadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    this.root.add(shadow);

    const legs = reg(new THREE.Mesh(REMOTE_GEO.legs, REMOTE_MAT.pants), "body");
    legs.position.y = 0.39;
    const torso = reg(new THREE.Mesh(REMOTE_GEO.body, bodyMat), "body");
    torso.position.y = 1.14;
    const head = reg(new THREE.Mesh(REMOTE_GEO.head, bodyMat), "head");
    head.position.y = 1.68;
    const visor = reg(new THREE.Mesh(REMOTE_GEO.visor, visorMat), "head");
    visor.position.set(0, 1.68, -0.18);
    const rifle = new THREE.Mesh(REMOTE_GEO.rifle, REMOTE_MAT.gun);
    rifle.position.set(0.3, 1.15, -0.42);
    this.nameSprite = makeNameSprite(this.name, this.team);

    this.root.add(legs, torso, head, visor, rifle, this.nameSprite);
  }

  update(dt) {
    this.root.position.lerp(this.targetPos, Math.min(1, dt * 14));
    let diff = this.targetYaw - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 14);
  }

  dispose(scene) {
    scene.remove(this.root);
    this.nameSprite.material.map?.dispose();
    this.nameSprite.material.dispose();
  }
}

export class MultiplayerClient {
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.cb = callbacks;
    this.ws = null;
    this.connected = false;
    this.inRoom = false;
    this.selfId = null;
    this.roomCode = null;
    this.roomMode = "tdm";
    this.myTeam = "blue";
    this.fillBots = true;
    this.pingMs = 0;
    this.remotePlayers = new Map(); // id -> RemotePlayerAvatar
    this._stateAccum = 0;
    this._pingTimer = null;
  }

  getDefaultServerUrl() {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.hostname || "127.0.0.1";
    const port = window.location.port || "4173";
    // If running on Vite dev (5175) or website (5173/battamizdill.com), default local MP port to 4173
    if (host === "127.0.0.1" || host === "localhost") {
      return `ws://${host}:4173/ws`;
    }
    return `${proto}//${host}${port ? `:${port}` : ""}/ws`;
  }

  connect(serverUrl) {
    return new Promise((resolve, reject) => {
      const url = (serverUrl || this.getDefaultServerUrl()).trim();
      this.disconnect();

      let settled = false;
      const ws = new WebSocket(url);
      this.ws = ws;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch { }
          reject(new Error("Connection timed out. Start the Multiplayer Server (Launch-Shadow-Omniverse-Windows.bat or npm run server)."));
        }
      }, 4500);

      ws.onopen = () => {
        clearTimeout(timer);
        this.connected = true;
        if (!settled) {
          settled = true;
          resolve(true);
        }
        this._pingTimer = setInterval(() => {
          if (this.connected) this.send({ type: "ping", t: performance.now() });
        }, 3000);
      };

      ws.onerror = () => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error(`Could not connect to ${url}. Make sure the Multiplayer Server is running.`));
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.inRoom = false;
        if (this._pingTimer) clearInterval(this._pingTimer);
        this.clearRemoteAvatars();
        this.cb.onDisconnect?.();
      };

      ws.onmessage = (ev) => {
        try {
          this._handleMessage(JSON.parse(ev.data));
        } catch { }
      };
    });
  }

  disconnect() {
    if (this._pingTimer) clearInterval(this._pingTimer);
    if (this.ws) {
      try {
        this.ws.close();
      } catch { }
      this.ws = null;
    }
    this.connected = false;
    this.inRoom = false;
    this.roomCode = null;
    this.clearRemoteAvatars();
  }

  clearRemoteAvatars() {
    for (const av of this.remotePlayers.values()) av.dispose(this.scene);
    this.remotePlayers.clear();
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  createRoom({ mode, name, skin, fillBots = true }) {
    this.send({ type: "create_room", mode, name, skin, fillBots });
  }

  joinRoom({ code, name, skin }) {
    this.send({ type: "join_room", code, name, skin });
  }

  leaveRoom() {
    this.send({ type: "leave_room" });
    this.inRoom = false;
    this.roomCode = null;
    this.clearRemoteAvatars();
  }

  sendChat(text) {
    if (this.inRoom && text.trim()) {
      this.send({ type: "chat", text: text.trim() });
    }
  }

  sendShoot(from, to) {
    if (!this.inRoom) return;
    this.send({
      type: "shoot",
      from: { x: +from.x.toFixed(2), y: +from.y.toFixed(2), z: +from.z.toFixed(2) },
      to: { x: +to.x.toFixed(2), y: +to.y.toFixed(2), z: +to.z.toFixed(2) },
    });
  }

  sendHit(targetId, damage, isHeadshot, weapon) {
    if (!this.inRoom) return;
    this.send({ type: "hit", targetId, damage, isHeadshot, weapon });
  }

  sendVoxel(op, x, y, z, typeId = "") {
    if (!this.inRoom) return;
    this.send({ type: "voxel", op, x, y, z, typeId });
  }

  // Called every frame in playing phase
  update(dt, playerPos, yaw, pitch, weaponIdx, hp, crouch) {
    for (const av of this.remotePlayers.values()) {
      av.update(dt);
    }
    if (!this.inRoom || !this.connected) return;
    this._stateAccum += dt;
    if (this._stateAccum >= 0.05) {
      this._stateAccum = 0;
      this.send({
        type: "state",
        pos: { x: +playerPos.x.toFixed(2), y: +playerPos.y.toFixed(2), z: +playerPos.z.toFixed(2) },
        yaw: +yaw.toFixed(3),
        pitch: +pitch.toFixed(3),
        weapon: weaponIdx,
        hp: Math.ceil(hp),
        crouch,
      });
    }
  }

  collectHitMeshes(outBuf) {
    for (const av of this.remotePlayers.values()) {
      if (this.roomMode !== "ffa" && av.team === this.myTeam) continue;
      for (let i = 0; i < av.hitMeshes.length; i++) outBuf.push(av.hitMeshes[i]);
    }
  }

  _handleMessage(msg) {
    if (msg.type === "pong") {
      this.pingMs = Math.max(1, Math.round(performance.now() - msg.t));
      return;
    }
    if (msg.type === "error") {
      this.cb.onError?.(msg.message);
      return;
    }
    if (msg.type === "rooms_list") {
      this.cb.onRoomsList?.(msg.rooms || []);
      return;
    }
    if (msg.type === "room_joined") {
      this.inRoom = true;
      this.selfId = msg.selfId;
      this.roomCode = msg.code;
      this.roomMode = msg.mode;
      this.myTeam = msg.team;
      this.fillBots = msg.fillBots !== false;
      this.clearRemoteAvatars();
      for (const p of msg.players || []) {
        if (p.id !== this.selfId) {
          this.remotePlayers.set(p.id, new RemotePlayerAvatar(p, this.scene));
        }
      }
      this.cb.onRoomJoined?.(msg);
      return;
    }
    if (msg.type === "player_joined") {
      const p = msg.player;
      if (p && p.id !== this.selfId && !this.remotePlayers.has(p.id)) {
        this.remotePlayers.set(p.id, new RemotePlayerAvatar(p, this.scene));
        this.cb.onPlayerJoined?.(p);
      }
      return;
    }
    if (msg.type === "player_left") {
      const av = this.remotePlayers.get(msg.id);
      if (av) {
        av.dispose(this.scene);
        this.remotePlayers.delete(msg.id);
        this.cb.onPlayerLeft?.(msg);
      }
      return;
    }
    if (msg.type === "player_state") {
      const av = this.remotePlayers.get(msg.id);
      if (av && msg.pos) {
        av.targetPos.set(msg.pos.x, msg.pos.y, msg.pos.z);
        av.targetYaw = msg.yaw || 0;
        av.hp = msg.hp ?? av.hp;
      }
      return;
    }
    if (msg.type === "player_shoot") {
      this.cb.onRemoteShoot?.(msg);
      return;
    }
    if (msg.type === "took_damage") {
      this.cb.onTookDamage?.(msg);
      return;
    }
    if (msg.type === "pvp_kill") {
      for (const p of msg.players || []) {
        const av = this.remotePlayers.get(p.id);
        if (av) {
          av.kills = p.kills;
          av.deaths = p.deaths;
          av.hp = p.hp;
        }
      }
      this.cb.onPvpKill?.(msg);
      return;
    }
    if (msg.type === "voxel_sync") {
      this.cb.onVoxelSync?.(msg);
      return;
    }
    if (msg.type === "chat") {
      this.cb.onChat?.(msg);
    }
  }
}
