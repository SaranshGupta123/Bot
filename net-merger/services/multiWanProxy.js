// Multi-WAN HTTP/HTTPS CONNECT Proxy (:8080) + SOCKS5 TCP & UDP Proxy (:1080)
// Supports per-domain sticky sessions (stable web surfing/logins), custom domain rules,
// low-jitter Gaming routing, UDP ASSOCIATE for UDP apps/games, and instant automatic failover.

const http = require("http");
const net = require("net");
const dgram = require("dgram");
const { URL } = require("url");

function connectWithFailover(netMgr, host, port, onConnected, onFailed) {
  const first = netMgr.pickInterface(null, host);
  if (!first) {
    onFailed(new Error("No active network interface available."));
    return;
  }

  const attempt = (iface, allowRetry) => {
    iface.activeConns++;
    iface.totalConns++;
    let settled = false;
    let decremented = false;
    const dec = () => {
      if (!decremented) {
        decremented = true;
        iface.activeConns = Math.max(0, iface.activeConns - 1);
      }
    };

    const remote = net.connect({ host, port, localAddress: iface.ip });
    remote.setNoDelay(true);

    remote.once("connect", () => {
      settled = true;
      onConnected(remote, iface, dec);
    });

    remote.on("data", (chunk) => {
      iface.bytesDown += chunk.length;
    });

    remote.once("close", dec);
    remote.once("error", (err) => {
      iface.errors++;
      dec();
      if (!settled) {
        remote.destroy();
        if (allowRetry) {
          const backup = netMgr.pickInterface(iface.ip, host);
          if (backup) {
            attempt(backup, false);
            return;
          }
        }
        onFailed(err);
      }
    });
  };

  attempt(first, true);
}

// ============================================================
// 1. HTTP / HTTPS (CONNECT) MULTI-WAN PROXY
// ============================================================
function createHttpProxy(netMgr, port = 8080) {
  const server = http.createServer((clientReq, clientRes) => {
    let targetUrl;
    try {
      targetUrl = new URL(clientReq.url);
    } catch {
      clientRes.writeHead(400, { "Content-Type": "text/plain" });
      clientRes.end("NetMerge Pro HTTP Proxy — configure proxy to 127.0.0.1:8080.");
      return;
    }

    const iface = netMgr.pickInterface(null, targetUrl.hostname);
    if (!iface) {
      clientRes.writeHead(502, { "Content-Type": "text/plain" });
      clientRes.end("No active network interface available.");
      return;
    }

    iface.activeConns++;
    iface.totalConns++;
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        iface.activeConns = Math.max(0, iface.activeConns - 1);
      }
    };

    const headers = { ...clientReq.headers };
    delete headers["proxy-connection"];

    const proxyReq = http.request(
      {
        hostname: targetUrl.hostname,
        port: targetUrl.port || 80,
        path: targetUrl.pathname + targetUrl.search,
        method: clientReq.method,
        headers,
        localAddress: iface.ip,
      },
      (proxyRes) => {
        clientRes.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.on("data", (chunk) => {
          iface.bytesDown += chunk.length;
        });
        proxyRes.pipe(clientRes);
        proxyRes.once("end", finish);
      },
    );

    clientReq.on("data", (chunk) => {
      iface.bytesUp += chunk.length;
    });
    proxyReq.once("error", () => {
      iface.errors++;
      finish();
      if (!clientRes.headersSent) {
        clientRes.writeHead(502);
        clientRes.end("Upstream connection failed.");
      }
    });
    clientReq.pipe(proxyReq);
  });

  // HTTPS Tunneling (CONNECT host:443)
  server.on("connect", (req, clientSocket, head) => {
    const [host, rawPort] = String(req.url || "").split(":");
    const portNum = Number(rawPort) || 443;

    connectWithFailover(
      netMgr,
      host,
      portNum,
      (remote, iface) => {
        clientSocket.write("HTTP/1.1 200 Connection Established\r\nProxy-Agent: NetMerge-Pro\r\n\r\n");
        if (head && head.length > 0) {
          iface.bytesUp += head.length;
          remote.write(head);
        }
        clientSocket.on("data", (chunk) => {
          iface.bytesUp += chunk.length;
        });
        remote.pipe(clientSocket);
        clientSocket.pipe(remote);

        clientSocket.once("error", () => remote.destroy());
        remote.once("error", () => clientSocket.destroy());
      },
      () => {
        try {
          clientSocket.write("HTTP/1.1 502 Bad Gateway\r\n\r\n");
          clientSocket.destroy();
        } catch {}
      },
    );
  });

  server.listen(port, "127.0.0.1");
  return server;
}

// ============================================================
// 2. SOCKS5 MULTI-WAN PROXY (TCP CONNECT + UDP ASSOCIATE FOR GAMING!)
// ============================================================
function createUdpRelay(netMgr, clientTcp) {
  const iface = netMgr.pickInterface(null, "udp.game");
  if (!iface) {
    clientTcp.end(Buffer.from([0x05, 0x04, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
    return;
  }

  const localRelay = dgram.createSocket("udp4");
  const outSock = dgram.createSocket("udp4");
  let clientPeer = null;

  outSock.bind({ address: iface.ip, port: 0 });
  localRelay.bind({ address: "127.0.0.1", port: 0 }, () => {
    const addr = localRelay.address();
    const reply = Buffer.alloc(10);
    reply[0] = 0x05;
    reply[1] = 0x00;
    reply[2] = 0x00;
    reply[3] = 0x01;
    reply[4] = 127;
    reply[5] = 0;
    reply[6] = 0;
    reply[7] = 1;
    reply.writeUInt16BE(addr.port, 8);
    clientTcp.write(reply);
  });

  localRelay.on("message", (msg, rinfo) => {
    if (msg.length < 10 || msg[2] !== 0x00) return; // Ignore fragmented UDP
    clientPeer = { address: rinfo.address, port: rinfo.port };
    const atyp = msg[3];
    let dstHost = "";
    let dstPort = 0;
    let payloadOffset = 0;

    if (atyp === 0x01) {
      dstHost = `${msg[4]}.${msg[5]}.${msg[6]}.${msg[7]}`;
      dstPort = msg.readUInt16BE(8);
      payloadOffset = 10;
    } else if (atyp === 0x03) {
      const len = msg[4];
      dstHost = msg.slice(5, 5 + len).toString("utf8");
      dstPort = msg.readUInt16BE(5 + len);
      payloadOffset = 7 + len;
    } else {
      return;
    }

    const payload = msg.slice(payloadOffset);
    iface.bytesUp += payload.length;
    outSock.send(payload, dstPort, dstHost);
  });

  outSock.on("message", (msg, rinfo) => {
    if (!clientPeer) return;
    iface.bytesDown += msg.length;
    const parts = rinfo.address.split(".").map(Number);
    if (parts.length !== 4) return;
    const header = Buffer.alloc(10);
    header[3] = 0x01;
    header[4] = parts[0];
    header[5] = parts[1];
    header[6] = parts[2];
    header[7] = parts[3];
    header.writeUInt16BE(rinfo.port, 8);
    localRelay.send(Buffer.concat([header, msg]), clientPeer.port, clientPeer.address);
  });

  const cleanup = () => {
    try { localRelay.close(); } catch {}
    try { outSock.close(); } catch {}
  };
  clientTcp.once("close", cleanup);
  clientTcp.once("error", cleanup);
  localRelay.once("error", cleanup);
  outSock.once("error", cleanup);
}

function createSocks5Proxy(netMgr, port = 1080) {
  const server = net.createServer((client) => {
    client.setNoDelay(true);
    let stage = 0;

    const onData = (buf) => {
      if (stage === 0) {
        if (buf.length < 2 || buf[0] !== 0x05) {
          client.destroy();
          return;
        }
        stage = 1;
        client.write(Buffer.from([0x05, 0x00]));
        return;
      }

      if (stage === 1) {
        if (buf.length < 7 || buf[0] !== 0x05) {
          client.destroy();
          return;
        }
        const cmd = buf[1];

        // UDP ASSOCIATE (0x03) — used by UDP games, voice chat & Proxifier
        if (cmd === 0x03) {
          stage = 2;
          client.removeListener("data", onData);
          createUdpRelay(netMgr, client);
          return;
        }

        // TCP CONNECT (0x01)
        if (cmd !== 0x01) {
          client.end(Buffer.from([0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
          return;
        }

        const atyp = buf[3];
        let host = "";
        let offset = 4;
        if (atyp === 0x01) {
          host = `${buf[4]}.${buf[5]}.${buf[6]}.${buf[7]}`;
          offset = 8;
        } else if (atyp === 0x03) {
          const len = buf[4];
          host = buf.slice(5, 5 + len).toString("utf8");
          offset = 5 + len;
        } else {
          client.end(Buffer.from([0x05, 0x08, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
          return;
        }
        const targetPort = buf.readUInt16BE(offset);
        stage = 2;
        client.removeListener("data", onData);

        connectWithFailover(
          netMgr,
          host,
          targetPort,
          (remote, iface) => {
            client.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
            client.on("data", (chunk) => {
              iface.bytesUp += chunk.length;
            });
            remote.pipe(client);
            client.pipe(remote);
            client.once("error", () => remote.destroy());
            remote.once("error", () => client.destroy());
          },
          () => {
            try {
              client.end(Buffer.from([0x05, 0x04, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
            } catch {}
          },
        );
      }
    };

    client.on("data", onData);
    client.once("error", () => {});
  });

  server.listen(port, "127.0.0.1");
  return server;
}

module.exports = {
  createHttpProxy,
  createSocks5Proxy,
};
