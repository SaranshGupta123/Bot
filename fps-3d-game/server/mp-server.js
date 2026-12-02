import http from "http";
import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, "..", "dist");
const PORT = Number(process.env.MP_PORT || process.env.PORT || 4173);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

// ============================================================================
// MINIMAL ZERO-DEPENDENCY RFC 6455 WEBSOCKET ENGINE
// ============================================================================
const WS_MAGIC = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

function encodeWsFrame(str, opcode = 0x1) {
  const payload = Buffer.from(str, "utf8");
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x80 | opcode;
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function attachWsClient(socket, onMessage, onClose) {
  let recvBuf = Buffer.alloc(0);
  let closed = false;

  const client = {
    id: `p_${crypto.randomBytes(4).toString("hex")}`,
    socket,
    roomCode: null,
    name: "Operative",
    team: "blue",
    hp: 100,
    kills: 0,
    deaths: 0,
    pos: { x: 0, y: 0, z: 10 },
    yaw: 0,
    pitch: 0,
    weapon: 0,
    skin: "tactical",
    send(obj) {
      if (closed || socket.destroyed) return;
      try {
        socket.write(encodeWsFrame(JSON.stringify(obj), 0x1));
      } catch { }
    },
    close() {
      if (closed) return;
      closed = true;
      try {
        socket.write(Buffer.from([0x88, 0x00]));
        socket.end();
      } catch { }
    },
  };

  socket.on("data", (chunk) => {
    recvBuf = Buffer.concat([recvBuf, chunk]);
    while (recvBuf.length >= 2) {
      const b0 = recvBuf[0];
      const b1 = recvBuf[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (recvBuf.length < 4) return;
        payloadLen = recvBuf.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (recvBuf.length < 10) return;
        payloadLen = Number(recvBuf.readBigUInt64BE(2));
        offset = 10;
      }

      if (payloadLen > 256 * 1024) {
        client.close();
        return;
      }

      const maskLen = masked ? 4 : 0;
      const totalLen = offset + maskLen + payloadLen;
      if (recvBuf.length < totalLen) return;

      let payload = recvBuf.subarray(offset + maskLen, totalLen);
      if (masked) {
        const mask = recvBuf.subarray(offset, offset + 4);
        const unmasked = Buffer.allocUnsafe(payloadLen);
        for (let i = 0; i < payloadLen; i++) {
          unmasked[i] = payload[i] ^ mask[i & 3];
        }
        payload = unmasked;
      }
      recvBuf = recvBuf.subarray(totalLen);

      if (opcode === 0x8) {
        closed = true;
        onClose(client);
        socket.end();
        return;
      }
      if (opcode === 0x9) {
        // Ping -> Pong
        try {
          socket.write(encodeWsFrame(payload.toString("utf8"), 0xA));
        } catch { }
        continue;
      }
      if (opcode === 0x1) {
        try {
          const msg = JSON.parse(payload.toString("utf8"));
          onMessage(client, msg);
        } catch { }
      }
    }
  });

  const handleDrop = () => {
    if (closed) return;
    closed = true;
    onClose(client);
  };
  socket.on("close", handleDrop);
  socket.on("error", handleDrop);
  return client;
}

// ============================================================================
// MULTIPLAYER ROOM & MATCH STATE MANAGER
// ============================================================================
const rooms = new Map(); // code -> { code, mode, hostId, fillBots, blueScore, redScore, clients: Map, voxels: Map }

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[crypto.randomInt(chars.length)];
  return code;
}

function broadcastRoom(room, payload, excludeId = null) {
  for (const [id, c] of room.clients) {
    if (id !== excludeId) c.send(payload);
  }
}

function serializeRoomPlayers(room) {
  return [...room.clients.values()].map((c) => ({
    id: c.id,
    name: c.name,
    team: c.team,
    hp: c.hp,
    kills: c.kills,
    deaths: c.deaths,
    pos: c.pos,
    yaw: c.yaw,
    pitch: c.pitch,
    weapon: c.weapon,
    skin: c.skin,
  }));
}

function leaveCurrentRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;
  room.clients.delete(client.id);
  broadcastRoom(room, {
    type: "player_left",
    id: client.id,
    name: client.name,
    players: serializeRoomPlayers(room),
  });
  if (room.clients.size === 0) {
    rooms.delete(room.code);
  } else if (room.hostId === client.id) {
    room.hostId = room.clients.keys().next().value;
  }
}

function handleClientMessage(client, msg) {
  if (!msg || typeof msg.type !== "string") return;

  if (msg.type === "ping") {
    client.send({ type: "pong", t: msg.t });
    return;
  }

  if (msg.type === "list_rooms") {
    const list = [...rooms.values()].map((r) => ({
      code: r.code,
      mode: r.mode,
      players: r.clients.size,
      fillBots: r.fillBots,
    }));
    client.send({ type: "rooms_list", rooms: list });
    return;
  }

  if (msg.type === "create_room") {
    leaveCurrentRoom(client);
    const code = generateRoomCode();
    client.name = String(msg.name || "Operative").slice(0, 20);
    client.skin = String(msg.skin || "tactical");
    client.team = msg.mode === "ffa" ? "ffa" : "blue";
    client.hp = 100;
    client.kills = 0;
    client.deaths = 0;

    const room = {
      code,
      mode: String(msg.mode || "tdm"),
      hostId: client.id,
      fillBots: msg.fillBots !== false,
      blueScore: 0,
      redScore: 0,
      clients: new Map([[client.id, client]]),
      voxels: new Map(), // "x,y,z" -> { x, y, z, typeId }
    };
    rooms.set(code, room);
    client.roomCode = code;

    client.send({
      type: "room_joined",
      selfId: client.id,
      team: client.team,
      code: room.code,
      mode: room.mode,
      fillBots: room.fillBots,
      isHost: true,
      blueScore: room.blueScore,
      redScore: room.redScore,
      players: serializeRoomPlayers(room),
      voxels: [],
    });
    return;
  }

  if (msg.type === "join_room") {
    const code = String(msg.code || "").trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      client.send({ type: "error", message: `Room '${code}' not found.` });
      return;
    }
    leaveCurrentRoom(client);
    client.name = String(msg.name || "Operative").slice(0, 20);
    client.skin = String(msg.skin || "tactical");
    client.hp = 100;
    client.kills = 0;
    client.deaths = 0;

    if (room.mode === "tdm" || room.mode === "valorant") {
      let blue = 0;
      let red = 0;
      for (const c of room.clients.values()) {
        if (c.team === "blue") blue++;
        else red++;
      }
      client.team = blue <= red ? "blue" : "red";
    } else if (room.mode === "ffa") {
      client.team = "ffa";
    } else {
      client.team = "blue"; // Co-op!
    }

    room.clients.set(client.id, client);
    client.roomCode = code;

    client.send({
      type: "room_joined",
      selfId: client.id,
      team: client.team,
      code: room.code,
      mode: room.mode,
      fillBots: room.fillBots,
      isHost: room.hostId === client.id,
      blueScore: room.blueScore,
      redScore: room.redScore,
      players: serializeRoomPlayers(room),
      voxels: [...room.voxels.values()],
    });

    broadcastRoom(
      room,
      {
        type: "player_joined",
        player: {
          id: client.id,
          name: client.name,
          team: client.team,
          hp: client.hp,
          kills: 0,
          deaths: 0,
          pos: client.pos,
          yaw: client.yaw,
          pitch: client.pitch,
          weapon: client.weapon,
          skin: client.skin,
        },
      },
      client.id,
    );
    return;
  }

  if (msg.type === "leave_room") {
    leaveCurrentRoom(client);
    return;
  }

  const room = client.roomCode ? rooms.get(client.roomCode) : null;
  if (!room) return;

  if (msg.type === "state") {
    if (msg.pos) client.pos = msg.pos;
    if (typeof msg.yaw === "number") client.yaw = msg.yaw;
    if (typeof msg.pitch === "number") client.pitch = msg.pitch;
    if (typeof msg.weapon === "number") client.weapon = msg.weapon;
    if (typeof msg.hp === "number") client.hp = msg.hp;
    broadcastRoom(
      room,
      {
        type: "player_state",
        id: client.id,
        pos: client.pos,
        yaw: client.yaw,
        pitch: client.pitch,
        weapon: client.weapon,
        hp: client.hp,
        crouch: Boolean(msg.crouch),
      },
      client.id,
    );
  } else if (msg.type === "shoot") {
    broadcastRoom(
      room,
      {
        type: "player_shoot",
        id: client.id,
        from: msg.from,
        to: msg.to,
        team: client.team,
      },
      client.id,
    );
  } else if (msg.type === "hit") {
    const target = room.clients.get(msg.targetId);
    if (!target) return;
    // Prevent friendly fire in team/co-op modes
    if (room.mode !== "ffa" && target.team === client.team) return;
    const dmg = Math.max(1, Math.min(250, Number(msg.damage) || 25));
    target.hp = Math.max(0, target.hp - dmg);
    target.send({
      type: "took_damage",
      fromId: client.id,
      fromName: client.name,
      fromPos: client.pos,
      damage: dmg,
      hp: target.hp,
      isHeadshot: Boolean(msg.isHeadshot),
    });

    if (target.hp <= 0) {
      client.kills++;
      target.deaths++;
      target.hp = 100;
      if (room.mode === "tdm" || room.mode === "valorant") {
        if (client.team === "blue") room.blueScore++;
        else room.redScore++;
      }
      broadcastRoom(room, {
        type: "pvp_kill",
        killerId: client.id,
        killerName: client.name,
        killerTeam: client.team,
        victimId: target.id,
        victimName: target.name,
        weapon: String(msg.weapon || "RIFLE"),
        isHeadshot: Boolean(msg.isHeadshot),
        blueScore: room.blueScore,
        redScore: room.redScore,
        players: serializeRoomPlayers(room),
      });
    }
  } else if (msg.type === "voxel") {
    const key = `${msg.x},${msg.y},${msg.z}`;
    if (msg.op === "place") {
      room.voxels.set(key, { x: msg.x, y: msg.y, z: msg.z, typeId: msg.typeId });
    } else if (msg.op === "break") {
      room.voxels.delete(key);
    }
    broadcastRoom(room, { ...msg, type: "voxel_sync", by: client.name }, client.id);
  } else if (msg.type === "chat") {
    const text = String(msg.text || "").trim().slice(0, 180);
    if (!text) return;
    broadcastRoom(room, {
      type: "chat",
      from: client.name,
      team: client.team,
      text,
    });
  }
}

// ============================================================================
// HTTP STATIC SERVER (SERVES DIST/) + WEBSOCKET UPGRADE (/ws)
// ============================================================================
function getLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const iface of list || []) {
      if (iface.family === "IPv4" && !iface.internal) ips.push(iface.address);
    }
  }
  return ips;
}

export function startOmniverseServer(port = PORT) {
  const server = http.createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];

    if (urlPath === "/api/mp/status") {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      });
      return res.end(
        JSON.stringify({
          ok: true,
          rooms: rooms.size,
          players: [...rooms.values()].reduce((acc, r) => acc + r.clients.size, 0),
          lanIps: getLanIps(),
          port,
        }),
      );
    }

    const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
    const safePath = path.normalize(path.join(DIST_DIR, rel));
    if (!safePath.startsWith(DIST_DIR) || !fs.existsSync(safePath) || fs.statSync(safePath).isDirectory()) {
      const fallback = path.join(DIST_DIR, "index.html");
      if (fs.existsSync(fallback)) {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        return fs.createReadStream(fallback).pipe(res);
      }
      res.writeHead(404);
      return res.end("Build dist/ first with npm run build");
    }

    const ext = path.extname(safePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    fs.createReadStream(safePath).pipe(res);
  });

  server.on("upgrade", (req, socket) => {
    const key = req.headers["sec-websocket-key"];
    if (!key) {
      socket.destroy();
      return;
    }
    const accept = crypto.createHash("sha1").update(key + WS_MAGIC).digest("base64");
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\n" +
        "Upgrade: websocket\r\n" +
        "Connection: Upgrade\r\n" +
        `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );

    const client = attachWsClient(socket, handleClientMessage, leaveCurrentRoom);
    client.send({ type: "welcome", id: client.id });
  });

  server.listen(port, "0.0.0.0", () => {
    const lans = getLanIps();
    console.log(`⚡ SHADOW OMNIVERSE 3D Desktop & Multiplayer Server running!`);
    console.log(`   Local App URL : http://127.0.0.1:${port}`);
    for (const ip of lans) {
      console.log(`   LAN Friends   : http://${ip}:${port}  (WS: ws://${ip}:${port}/ws)`);
    }
  });

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startOmniverseServer(PORT);
}
