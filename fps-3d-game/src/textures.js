import * as THREE from "three";

function makeCanvas(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function finalizeTex(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export function createConcreteTexture(repeatX = 12, repeatY = 12) {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#3a3e46";
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const shade = 44 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 5},0.36)`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = "rgba(18, 20, 24, 0.7)";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 254, 254);
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  for (let i = 0; i < 4; i++) {
    const gx = Math.random() * 256;
    const gy = Math.random() * 256;
    const r = 16 + Math.random() * 30;
    const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, r);
    grad.addColorStop(0, "rgba(15,17,22,0.22)");
    grad.addColorStop(1, "rgba(15,17,22,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
  }

  return finalizeTex(c, repeatX, repeatY);
}

export function createContainerTexture(baseHex = "#394b3b", stripeHex = "#243025") {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext("2d");
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);

  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(x, 0, 4, 128);
    ctx.fillStyle = "rgba(255,255,255,0.09)";
    ctx.fillRect(x + 4, 0, 2, 128);
  }

  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 0, 256, 10);
  ctx.fillRect(0, 118, 256, 10);

  ctx.fillStyle = "rgba(240, 240, 225, 0.55)";
  ctx.font = "bold 12px monospace";
  ctx.fillText("SEC-04 // NATO", 14, 34);

  for (let i = 0; i < 250; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(120,55,30,0.22)" : "rgba(20,20,20,0.2)";
    ctx.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
  }

  return finalizeTex(c, 1, 1);
}

export function createCrateTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#6c553b";
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = "#3f2e1d";
  ctx.lineWidth = 2;
  for (let y = 0; y < 128; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }

  ctx.lineWidth = 9;
  ctx.strokeStyle = "#544029";
  ctx.strokeRect(5, 5, 118, 118);
  ctx.beginPath();
  ctx.moveTo(10, 10);
  ctx.lineTo(118, 118);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 210, 80, 0.6)";
  ctx.font = "bold 11px monospace";
  ctx.fillText("AMMO", 46, 68);

  return finalizeTex(c, 1, 1);
}

export function createWallTexture(repeatX = 4, repeatY = 1) {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#535862";
  ctx.fillRect(0, 0, 256, 128);

  for (let i = 0; i < 1600; i++) {
    const v = 60 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.35)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
  }

  ctx.strokeStyle = "rgba(20,24,30,0.65)";
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }

  ctx.fillStyle = "#d99b18";
  ctx.fillRect(0, 112, 256, 8);
  ctx.fillStyle = "#191c22";
  for (let x = -16; x < 272; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, 112);
    ctx.lineTo(x + 9, 112);
    ctx.lineTo(x + 3, 120);
    ctx.lineTo(x - 6, 120);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTex(c, repeatX, repeatY);
}

export function createBarrelTexture() {
  const c = makeCanvas(128, 128);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#b91c1c";
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = "#7f1d1d";
  ctx.fillRect(0, 36, 128, 6);
  ctx.fillRect(0, 84, 128, 6);

  ctx.fillStyle = "#facc15";
  ctx.fillRect(0, 54, 128, 20);
  ctx.fillStyle = "#111827";
  ctx.font = "bold 11px monospace";
  ctx.fillText("FLAMMABLE", 30, 68);

  return finalizeTex(c, 1, 1);
}
