import * as THREE from "three";

function makeCanvas(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function finalizeTex(canvas, repeatX = 1, repeatY = 1, isSRGB = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

// 512x512 Weathered Tactical Asphalt / Concrete + Matching Bump Map
export function createConcreteMaterialMaps(repeatX = 14, repeatY = 14) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext("2d");

  const b = makeCanvas(512, 512);
  const bctx = b.getContext("2d");

  ctx.fillStyle = "#353941";
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, 512, 512);

  // Fine aggregate gravel & stone grain
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const sz = Math.random() > 0.85 ? 3 : 2;
    const shade = 40 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 5},0.34)`;
    ctx.fillRect(x, y, sz, sz);

    const bval = 95 + Math.floor(Math.random() * 75);
    bctx.fillStyle = `rgb(${bval},${bval},${bval})`;
    bctx.fillRect(x, y, sz, sz);
  }

  // Expansion concrete slab seams
  ctx.strokeStyle = "rgba(15, 17, 22, 0.78)";
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, 509, 509);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  bctx.strokeStyle = "#222222";
  bctx.lineWidth = 4;
  bctx.strokeRect(2, 2, 508, 508);
  bctx.beginPath();
  bctx.moveTo(256, 0);
  bctx.lineTo(256, 512);
  bctx.moveTo(0, 256);
  bctx.lineTo(512, 256);
  bctx.stroke();

  // Subtle surface cracks
  ctx.strokeStyle = "rgba(16, 18, 22, 0.52)";
  ctx.lineWidth = 1.2;
  bctx.strokeStyle = "#353535";
  bctx.lineWidth = 1.5;
  for (let k = 0; k < 6; k++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(cx, cy);
    bctx.moveTo(cx, cy);
    for (let s = 0; s < 9; s++) {
      cx += (Math.random() - 0.5) * 34;
      cy += (Math.random() - 0.5) * 34;
      ctx.lineTo(cx, cy);
      bctx.lineTo(cx, cy);
    }
    ctx.stroke();
    bctx.stroke();
  }

  // Oil stains & weather puddles
  for (let i = 0; i < 8; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const r = 24 + Math.random() * 56;
    const grad = ctx.createRadialGradient(gx, gy, 3, gx, gy, r);
    grad.addColorStop(0, "rgba(12,14,19,0.28)");
    grad.addColorStop(1, "rgba(12,14,19,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
  }

  return {
    map: finalizeTex(c, repeatX, repeatY, true),
    bumpMap: finalizeTex(b, repeatX, repeatY, false),
  };
}

// Realistic Corrugated Steel Shipping Container + Bump Map
export function createContainerMaterialMaps(baseHex = "#394b3b", stripeHex = "#243025", label = "SEC-04 // NATO") {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext("2d");
  const b = makeCanvas(512, 256);
  const bctx = b.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, 512, 256);

  // Corrugated steel vertical ribs with bevel gradients
  for (let x = 0; x < 512; x += 22) {
    const g = ctx.createLinearGradient(x, 0, x + 22, 0);
    g.addColorStop(0, "rgba(0,0,0,0.34)");
    g.addColorStop(0.25, "rgba(255,255,255,0.12)");
    g.addColorStop(0.55, "rgba(0,0,0,0.04)");
    g.addColorStop(0.85, "rgba(0,0,0,0.28)");
    g.addColorStop(1, "rgba(0,0,0,0.34)");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 22, 256);

    const bg = bctx.createLinearGradient(x, 0, x + 22, 0);
    bg.addColorStop(0, "#303030");
    bg.addColorStop(0.3, "#e0e0e0");
    bg.addColorStop(0.7, "#b0b0b0");
    bg.addColorStop(1, "#303030");
    bctx.fillStyle = bg;
    bctx.fillRect(x, 0, 22, 256);
  }

  // Top & bottom welded steel frame rails + rivets
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 0, 512, 20);
  ctx.fillRect(0, 236, 512, 20);
  ctx.fillRect(0, 0, 14, 256);
  ctx.fillRect(498, 0, 14, 256);

  ctx.fillStyle = "rgba(220,225,230,0.22)";
  for (let rx = 18; rx < 500; rx += 28) {
    ctx.fillRect(rx, 8, 3, 3);
    ctx.fillRect(rx, 244, 3, 3);
  }

  // Military stencil lettering
  ctx.fillStyle = "rgba(242, 242, 228, 0.62)";
  ctx.font = "bold 22px monospace";
  ctx.fillText(label, 28, 62);
  ctx.font = "bold 13px monospace";
  ctx.fillStyle = "rgba(235, 210, 110, 0.55)";
  ctx.fillText("MAX GROSS 30,480 KG  //  TACTICAL FREIGHT", 28, 86);

  // Realistic rust drips & scratches
  for (let i = 0; i < 650; i++) {
    const rx = Math.random() * 512;
    const ry = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.45 ? "rgba(130,54,24,0.24)" : "rgba(18,20,24,0.22)";
    ctx.fillRect(rx, ry, 2 + Math.random() * 3, 2 + Math.random() * 7);
  }

  return {
    map: finalizeTex(c, 1, 1, true),
    bumpMap: finalizeTex(b, 1, 1, false),
  };
}

// Detailed Military Ammo Crate
export function createCrateMaterialMaps() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  const b = makeCanvas(256, 256);
  const bctx = b.getContext("2d");

  ctx.fillStyle = "#6c5439";
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = "#888888";
  bctx.fillRect(0, 0, 256, 256);

  // Wood grain streaks
  for (let i = 0; i < 1200; i++) {
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(42,28,15,0.18)" : "rgba(145,112,74,0.14)";
    ctx.fillRect(Math.random() * 256, y, 24 + Math.random() * 48, 1.5);
  }

  // Plank seams
  ctx.strokeStyle = "#382716";
  ctx.lineWidth = 3;
  bctx.strokeStyle = "#222222";
  bctx.lineWidth = 4;
  for (let y = 0; y < 256; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(256, y);
    bctx.stroke();
  }

  // Outer wooden frame + diagonal brace
  ctx.lineWidth = 18;
  ctx.strokeStyle = "#523e28";
  ctx.strokeRect(9, 9, 238, 238);
  ctx.beginPath();
  ctx.moveTo(18, 18);
  ctx.lineTo(238, 238);
  ctx.stroke();

  bctx.lineWidth = 18;
  bctx.strokeStyle = "#d0d0d0";
  bctx.strokeRect(9, 9, 238, 238);

  // Corner metal brackets
  ctx.fillStyle = "#2d323a";
  for (const [bx, by] of [[0, 0], [226, 0], [0, 226], [226, 226]]) {
    ctx.fillRect(bx, by, 30, 30);
  }

  // Stencil
  ctx.fillStyle = "rgba(250, 212, 76, 0.72)";
  ctx.font = "bold 22px monospace";
  ctx.fillText("5.56 NATO", 66, 134);

  return {
    map: finalizeTex(c, 1, 1, true),
    bumpMap: finalizeTex(b, 1, 1, false),
  };
}

// Reinforced Concrete Fortress Wall + Hazard Chevron Stripe + Bump Map
export function createWallMaterialMaps(repeatX = 4, repeatY = 1) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext("2d");
  const b = makeCanvas(512, 256);
  const bctx = b.getContext("2d");

  ctx.fillStyle = "#505660";
  ctx.fillRect(0, 0, 512, 256);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 6500; i++) {
    const v = 56 + Math.floor(Math.random() * 44);
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.34)`;
    ctx.fillRect(x, y, 2, 2);
    bctx.fillStyle = `rgb(${v + 40},${v + 40},${v + 40})`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Concrete slab joints + tie-rod holes
  ctx.strokeStyle = "rgba(18,22,28,0.72)";
  ctx.lineWidth = 3;
  bctx.strokeStyle = "#242424";
  bctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
    bctx.beginPath();
    bctx.moveTo(x, 0);
    bctx.lineTo(x, 256);
    bctx.stroke();
  }
  ctx.fillStyle = "rgba(16,18,24,0.65)";
  for (let x = 32; x < 512; x += 64) {
    ctx.beginPath();
    ctx.arc(x, 54, 4, 0, Math.PI * 2);
    ctx.arc(x, 168, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical rain grime streaks from top edge
  for (let i = 0; i < 42; i++) {
    const gx = Math.random() * 512;
    const gh = 40 + Math.random() * 140;
    const grad = ctx.createLinearGradient(gx, 0, gx, gh);
    grad.addColorStop(0, "rgba(18, 20, 26, 0.38)");
    grad.addColorStop(1, "rgba(18, 20, 26, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(gx, 0, 5 + Math.random() * 8, gh);
  }

  // Hazard stripe along base
  ctx.fillStyle = "#d99b18";
  ctx.fillRect(0, 224, 512, 16);
  ctx.fillStyle = "#171a20";
  for (let x = -24; x < 540; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, 224);
    ctx.lineTo(x + 17, 224);
    ctx.lineTo(x + 5, 240);
    ctx.lineTo(x - 12, 240);
    ctx.closePath();
    ctx.fill();
  }

  return {
    map: finalizeTex(c, repeatX, repeatY, true),
    bumpMap: finalizeTex(b, repeatX, repeatY, false),
  };
}

// Weathered Sandbag Barrier Texture
export function createSandbagTexture() {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#7c7058";
  ctx.fillRect(0, 0, 256, 128);

  for (let row = 0; row < 4; row++) {
    const y = row * 32;
    const offset = (row % 2) * 32;
    for (let x = -32; x < 288; x += 64) {
      const g = ctx.createLinearGradient(x + offset, y, x + offset, y + 32);
      g.addColorStop(0, "#96886c");
      g.addColorStop(0.5, "#7b6e55");
      g.addColorStop(1, "#4e4535");
      ctx.fillStyle = g;
      ctx.fillRect(x + offset + 2, y + 2, 60, 28);
      ctx.strokeStyle = "rgba(32,26,18,0.65)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + offset + 2, y + 2, 60, 28);
    }
  }
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = "rgba(35,30,20,0.16)";
    ctx.fillRect(Math.random() * 256, Math.random() * 128, 2, 1);
  }
  return finalizeTex(c, 2, 1, true);
}

// Realistic Explosive Fuel Barrel
export function createBarrelTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#b31d1d";
  ctx.fillRect(0, 0, 256, 256);

  // Rib shadows & specular highlight
  ctx.fillStyle = "#6e1414";
  ctx.fillRect(0, 74, 256, 12);
  ctx.fillRect(0, 170, 256, 12);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fillRect(0, 72, 256, 3);
  ctx.fillRect(0, 168, 256, 3);

  ctx.fillStyle = "#facc15";
  ctx.fillRect(0, 108, 256, 40);
  ctx.fillStyle = "#111827";
  ctx.font = "bold 22px monospace";
  ctx.fillText("FLAMMABLE", 62, 136);

  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = "rgba(25,18,16,0.22)";
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 4);
  }

  return finalizeTex(c, 1, 1, true);
}

// 360-degree Atmospheric Tactical Sunset / Dusk Sky Dome
export function createSkyDomeTexture() {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, "#0a1020");
  grad.addColorStop(0.28, "#16243d");
  grad.addColorStop(0.46, "#2c3d59");
  grad.addColorStop(0.54, "#6f554c");
  grad.addColorStop(0.59, "#c47d4e");
  grad.addColorStop(0.64, "#252a36");
  grad.addColorStop(1.0, "#10141c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle sun glow on horizon
  const sunGrad = ctx.createRadialGradient(260, 290, 8, 260, 290, 170);
  sunGrad.addColorStop(0, "rgba(255, 224, 168, 0.85)");
  sunGrad.addColorStop(0.25, "rgba(245, 162, 92, 0.38)");
  sunGrad.addColorStop(1, "rgba(245, 162, 92, 0)");
  ctx.fillStyle = sunGrad;
  ctx.fillRect(80, 110, 360, 340);

  // Soft wispy dusk clouds
  for (let i = 0; i < 55; i++) {
    const cx = Math.random() * 1024;
    const cy = 115 + Math.random() * 165;
    const rw = 40 + Math.random() * 110;
    const rh = 7 + Math.random() * 18;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
    cg.addColorStop(0, cy > 220 ? "rgba(225,155,112,0.16)" : "rgba(120,145,185,0.12)");
    cg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = cg;
    ctx.save();
    ctx.scale(1, rh / rw);
    ctx.beginPath();
    ctx.arc(cx, cy * (rw / rh), rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Distant industrial/mountain silhouette along horizon
  ctx.fillStyle = "#151a24";
  ctx.beginPath();
  ctx.moveTo(0, 320);
  for (let x = 0; x <= 1024; x += 24) {
    const h = 14 + Math.sin(x * 0.025) * 10 + Math.cos(x * 0.07) * 8 + (x % 96 === 0 ? 14 : 0);
    ctx.lineTo(x, 315 - h);
  }
  ctx.lineTo(1024, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Realistic Radial Bullet-Hole Crater Decal Texture
export function createBulletHoleTexture() {
  const c = makeCanvas(64, 64);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 64, 64);

  // Outer dust/scorch ring
  const outer = ctx.createRadialGradient(32, 32, 6, 32, 32, 28);
  outer.addColorStop(0, "rgba(18,18,22,0.95)");
  outer.addColorStop(0.45, "rgba(38,38,42,0.65)");
  outer.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();

  // Jagged radial cracks
  ctx.strokeStyle = "rgba(12,12,15,0.85)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.random() * 0.35;
    const len = 14 + Math.random() * 14;
    ctx.beginPath();
    ctx.moveTo(32, 32);
    ctx.lineTo(32 + Math.cos(a) * len, 32 + Math.sin(a) * len);
    ctx.stroke();
  }

  // Deep pitch-black core
  ctx.fillStyle = "#060709";
  ctx.beginPath();
  ctx.arc(32, 32, 7.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Painted Tactical Helipad / Compound Markings on Central Floor
export function createHelipadTexture() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(235, 190, 56, 0.52)";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([16, 12]);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "rgba(235, 190, 56, 0.48)";
  ctx.font = "bold 96px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("H", 128, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
