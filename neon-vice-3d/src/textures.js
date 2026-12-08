import * as THREE from "three";

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext("2d") };
}

function configureTex(canvas, repeatX = 1, repeatY = 1, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRoadTextures() {
  const { canvas, ctx } = makeCanvas(512, 512);
  // Base dark asphalt
  ctx.fillStyle = "#1f232b";
  ctx.fillRect(0, 0, 512, 512);

  // Asphalt aggregate speckle
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 24 + Math.floor(Math.random() * 26);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear tracks
  ctx.fillStyle = "rgba(10,12,16,0.28)";
  ctx.fillRect(110, 0, 56, 512);
  ctx.fillRect(346, 0, 56, 512);

  // Crisp edge lines
  ctx.fillStyle = "rgba(235, 240, 250, 0.78)";
  ctx.fillRect(22, 0, 8, 512);
  ctx.fillRect(482, 0, 8, 512);

  // Double yellow center line
  ctx.fillStyle = "#eab308";
  ctx.fillRect(247, 0, 6, 512);
  ctx.fillRect(259, 0, 6, 512);

  // Dashed lane lines
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  for (let y = 16; y < 512; y += 96) {
    ctx.fillRect(134, y, 5, 48);
    ctx.fillRect(373, y, 5, 48);
  }

  const map = configureTex(canvas, 1, 1, true);

  // Intersection texture (clean asphalt + crosswalks)
  const inter = makeCanvas(512, 512);
  inter.ctx.fillStyle = "#1d2129";
  inter.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const s = 22 + Math.floor(Math.random() * 24);
    inter.ctx.fillStyle = `rgb(${s},${s + 2},${s + 5})`;
    inter.ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  inter.ctx.fillStyle = "rgba(241,245,249,0.75)";
  for (let p = 56; p < 456; p += 38) {
    inter.ctx.fillRect(p, 14, 20, 48);
    inter.ctx.fillRect(p, 450, 20, 48);
    inter.ctx.fillRect(14, p, 48, 20);
    inter.ctx.fillRect(450, p, 48, 20);
  }
  const intersectionMap = configureTex(inter.canvas, 1, 1, true);

  return { roadMap: map, intersectionMap };
}

export function createGroundTextures() {
  // Sidewalk concrete tiles
  const sw = makeCanvas(256, 256);
  sw.ctx.fillStyle = "#4b5262";
  sw.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const v = 64 + Math.floor(Math.random() * 28);
    sw.ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    sw.ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  sw.ctx.strokeStyle = "rgba(20,24,32,0.45)";
  sw.ctx.lineWidth = 2;
  for (let g = 0; g <= 256; g += 64) {
    sw.ctx.beginPath(); sw.ctx.moveTo(g, 0); sw.ctx.lineTo(g, 256); sw.ctx.stroke();
    sw.ctx.beginPath(); sw.ctx.moveTo(0, g); sw.ctx.lineTo(256, g); sw.ctx.stroke();
  }

  // Lush park grass
  const gr = makeCanvas(256, 256);
  gr.ctx.fillStyle = "#265934";
  gr.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const r = 24 + Math.floor(Math.random() * 32);
    const g = 74 + Math.floor(Math.random() * 52);
    const b = 34 + Math.floor(Math.random() * 24);
    gr.ctx.fillStyle = `rgb(${r},${g},${b})`;
    gr.ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 3);
  }

  // Beach sand
  const sd = makeCanvas(256, 256);
  sd.ctx.fillStyle = "#d9bf8c";
  sd.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8000; i++) {
    const v = 195 + Math.floor(Math.random() * 35);
    sd.ctx.fillStyle = `rgb(${v},${v - 22},${v - 62})`;
    sd.ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }

  return {
    sidewalkMap: configureTex(sw.canvas, 8, 8, true),
    grassMap: configureTex(gr.canvas, 14, 14, true),
    sandMap: configureTex(sd.canvas, 18, 6, true),
  };
}

export function createBuildingPalette() {
  const styles = [
    { wall: "#273043", trim: "#1b2230", winGlow: ["#fde68a", "#38bdf8", "#fef3c7"], litProb: 0.48 },
    { wall: "#312e3d", trim: "#1f1d28", winGlow: ["#f472b6", "#fbbf24", "#e2e8f0"], litProb: 0.42 },
    { wall: "#21323b", trim: "#132027", winGlow: ["#67e8f9", "#fde047", "#ffffff"], litProb: 0.55 },
    { wall: "#3b3532", trim: "#25211f", winGlow: ["#fed7aa", "#fef08a", "#f8fafc"], litProb: 0.36 },
    { wall: "#1e293b", trim: "#0f172a", winGlow: ["#38bdf8", "#c084fc", "#fde68a"], litProb: 0.52 },
  ];

  return styles.map((st) => {
    const diff = makeCanvas(512, 512);
    const emis = makeCanvas(512, 512);

    diff.ctx.fillStyle = st.wall;
    diff.ctx.fillRect(0, 0, 512, 512);
    emis.ctx.fillStyle = "#000000";
    emis.ctx.fillRect(0, 0, 512, 512);

    // Structural columns & floor ledges
    diff.ctx.fillStyle = st.trim;
    for (let y = 0; y < 512; y += 32) {
      diff.ctx.fillRect(0, y, 512, 5);
    }
    for (let x = 0; x < 512; x += 64) {
      diff.ctx.fillRect(x, 0, 6, 512);
    }

    // Windows grid
    const cols = 16;
    const rows = 16;
    const cw = 512 / cols;
    const rh = 512 / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 5;
        const wy = r * rh + 7;
        const ww = cw - 10;
        const wh = rh - 11;
        const lit = Math.random() < st.litProb;

        if (lit) {
          const col = st.winGlow[Math.floor(Math.random() * st.winGlow.length)];
          diff.ctx.fillStyle = col;
          diff.ctx.fillRect(wx, wy, ww, wh);
          emis.ctx.fillStyle = col;
          emis.ctx.fillRect(wx, wy, ww, wh);
        } else {
          diff.ctx.fillStyle = "#111827";
          diff.ctx.fillRect(wx, wy, ww, wh);
          // Subtle glass sky reflection
          diff.ctx.fillStyle = "rgba(125,211,252,0.14)";
          diff.ctx.fillRect(wx, wy, ww, wh * 0.45);
        }
      }
    }

    const map = configureTex(diff.canvas, 1, 1, true);
    const emissiveMap = configureTex(emis.canvas, 1, 1, true);
    return new THREE.MeshStandardMaterial({
      map,
      emissiveMap,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: 0.72,
      roughness: 0.38,
      metalness: 0.35,
    });
  });
}

export function createBillboardMaterial(text, subtext, neonColor = "#ff2e93") {
  const { canvas, ctx } = makeCanvas(512, 192);
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, 512, 192);

  // Neon outer frame
  ctx.strokeStyle = neonColor;
  ctx.lineWidth = 10;
  ctx.shadowColor = neonColor;
  ctx.shadowBlur = 24;
  ctx.strokeRect(12, 12, 488, 168);

  // Main title
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 56px 'Segoe UI', Impact, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 82);

  // Subtitle
  ctx.fillStyle = neonColor;
  ctx.font = "700 24px 'Segoe UI', sans-serif";
  ctx.fillText(subtext, 256, 138);

  const tex = configureTex(canvas, 1, 1, true);
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color("#ffffff"),
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.1,
  });
}
