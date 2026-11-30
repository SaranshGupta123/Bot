// 100% SELF-MADE PROCEDURAL PNG IMAGE RENDERER (Zero External APIs, Zero Native Addons!)
// Pure JavaScript RGBA framebuffer + Simplex/Value FBM Fractal Noise + Scene Compositor + zlib PNG Encoder.

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const crypto = require("crypto");

// Fast deterministic PRNG (Mulberry32) seeded from prompt
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast 2D Value Noise + FBM for clouds, mountains, nebulae, water
function createNoise2D(seed) {
  const perm = new Uint8Array(512);
  const rng = makeRng(seed);
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    perm[i] = i;
    vals[i] = rng();
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];

  function noise(x, y) {
    const xi = Math.floor(x) & 255;
    const yi = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const aa = vals[perm[perm[xi] + yi]];
    const ab = vals[perm[perm[xi] + yi + 1]];
    const ba = vals[perm[perm[xi + 1] + yi]];
    const bb = vals[perm[perm[xi + 1] + yi + 1]];
    const x1 = aa + u * (ba - aa);
    const x2 = ab + u * (bb - ab);
    return x1 + v * (x2 - x1);
  }

  function fbm(x, y, octaves = 4) {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    for (let o = 0; o < octaves; o++) {
      val += amp * noise(x * freq, y * freq);
      freq *= 2.02;
      amp *= 0.5;
    }
    return val;
  }

  return { noise, fbm };
}

// Pure-JS PNG Encoder using built-in Node zlib
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = (c >>> 8) ^ CRC_TABLE[(c ^ buf[i]) & 0xff];
  return (c ^ -1) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePNG(width, height, rgbBuf) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOut = y * (stride + 1);
    raw[rowOut] = 0; // filter None
    rgbBuf.copy(raw, rowOut + 1, y * stride, y * stride + stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 4 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function clamp255(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRGB(c1, c2, t) {
  const k = Math.max(0, Math.min(1, t));
  return [lerp(c1[0], c2[0], k), lerp(c1[1], c2[1], k), lerp(c1[2], c2[2], k)];
}

// Detect theme & palette from prompt text
function analyzePromptTheme(prompt, style) {
  const p = `${prompt} ${style}`.toLowerCase();
  let theme = "abstract";
  if (/cyber|city|tokyo|neon|street|building|skyscraper|urban|rain|futuristic|metropolis/.test(p)) {
    theme = "cybercity";
  } else if (/space|galaxy|planet|astronaut|cosmos|nebula|star|moon|universe|alien|cavern|crystal/.test(p)) {
    theme = "space";
  } else if (/anime|sakura|hinata|midnight|cherry|blossom|torii|shrine|samurai|ninja|japan/.test(p)) {
    theme = "sakura";
  } else if (/sunset|ocean|sea|beach|mountain|forest|nature|landscape|sunrise|lake|valley|desert|fire|volcano/.test(p)) {
    theme = "landscape";
  } else if (/3d|sphere|orb|crystal|glass|minimal|geometric|gradient|wallpaper|wave|tech|ai/.test(p)) {
    theme = "3d";
  }

  // Palette customization based on color keywords
  let top = [12, 16, 38];
  let mid = [46, 20, 72];
  let glow = [0, 224, 255];
  let accent = [255, 42, 112];

  if (/fire|lava|volcano|crimson|red|hell/.test(p)) {
    top = [22, 6, 12];
    mid = [110, 20, 28];
    glow = [255, 130, 30];
    accent = [255, 40, 75];
  } else if (/sunset|golden|warm|desert|sunrise|autumn/.test(p)) {
    top = [28, 18, 56];
    mid = [175, 68, 72];
    glow = [255, 198, 92];
    accent = [255, 95, 122];
  } else if (/forest|green|emerald|jungle|matrix|nature/.test(p)) {
    top = [8, 24, 24];
    mid = [18, 68, 58];
    glow = [62, 245, 168];
    accent = [0, 196, 255];
  } else if (/ice|snow|winter|arctic|frost|ocean|water|blue/.test(p)) {
    top = [7, 18, 42];
    mid = [18, 62, 108];
    glow = [115, 228, 255];
    accent = [128, 155, 255];
  } else if (/sakura|pink|hinata|anime|blossom/.test(p)) {
    top = [14, 7, 32];
    mid = [62, 18, 78];
    glow = [255, 120, 185];
    accent = [0, 229, 255];
  }

  return { theme, top, mid, glow, accent };
}

function drawCircleGlow(buf, W, H, cx, cy, radius, color, strength = 1.0) {
  const r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(cx - radius));
  const x1 = Math.min(W - 1, Math.ceil(cx + radius));
  const y0 = Math.max(0, Math.floor(cy - radius));
  const y1 = Math.min(H - 1, Math.ceil(cy + radius));
  for (let y = y0; y <= y1; y++) {
    const dy = y - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r2) continue;
      const falloff = Math.pow(1 - Math.sqrt(d2) / radius, 2.2) * strength;
      const idx = (y * W + x) * 3;
      buf[idx] = clamp255(buf[idx] + color[0] * falloff);
      buf[idx + 1] = clamp255(buf[idx + 1] + color[1] * falloff);
      buf[idx + 2] = clamp255(buf[idx + 2] + color[2] * falloff);
    }
  }
}

function renderProceduralImage({ prompt, aspect = "16:9", style = "cinematic", outputDir, seedOffset = 0 }) {
  fs.mkdirSync(outputDir, { recursive: true });
  const dims =
    aspect === "9:16"
      ? { w: 540, h: 960 }
      : aspect === "1:1"
        ? { w: 768, h: 768 }
        : aspect === "4:3"
          ? { w: 800, h: 600 }
          : aspect === "3:4"
            ? { w: 600, h: 800 }
            : { w: 960, h: 540 };

  const W = dims.w;
  const H = dims.h;
  const buf = Buffer.alloc(W * H * 3);
  const seed = hashString(`${prompt}|${style}|${seedOffset}`);
  const rng = makeRng(seed);
  const { fbm } = createNoise2D(seed + 1337);
  const { theme, top, mid, glow, accent } = analyzePromptTheme(prompt, style);

  // 1. Atmospheric Sky / Nebula / Gradient Base
  for (let y = 0; y < H; y++) {
    const ny = y / H;
    for (let x = 0; x < W; x++) {
      const nx = x / W;
      const idx = (y * W + x) * 3;
      const n = fbm(nx * 4.2 + seedOffset * 0.7, ny * 4.2, 4);
      let c = mixRGB(top, mid, Math.pow(ny, 0.85));

      if (theme === "space") {
        const neb = Math.max(0, n - 0.36) * 2.2;
        const neb2 = Math.max(0, fbm(nx * 2.6 + 5.1, ny * 2.6 + 1.9, 3) - 0.42) * 2.1;
        c[0] += glow[0] * neb * 0.55 + accent[0] * neb2 * 0.65;
        c[1] += glow[1] * neb * 0.48 + accent[1] * neb2 * 0.32;
        c[2] += glow[2] * neb * 0.72 + accent[2] * neb2 * 0.68;
      } else if (theme === "3d" || theme === "abstract") {
        const wave = Math.sin(nx * 8 + n * 5 + seedOffset) * 0.5 + 0.5;
        const wave2 = Math.cos(ny * 6 - n * 4) * 0.5 + 0.5;
        c = mixRGB(c, glow, wave * 0.42);
        c = mixRGB(c, accent, wave2 * 0.35);
      } else {
        // Subtle cloud/aurora bands in sky
        if (ny < 0.72) {
          const cloud = Math.max(0, n - 0.46) * 1.45 * (1 - ny * 0.9);
          c[0] += glow[0] * cloud * 0.25 + accent[0] * cloud * 0.2;
          c[1] += glow[1] * cloud * 0.22 + accent[1] * cloud * 0.14;
          c[2] += glow[2] * cloud * 0.32 + accent[2] * cloud * 0.24;
        }
      }

      buf[idx] = clamp255(c[0]);
      buf[idx + 1] = clamp255(c[1]);
      buf[idx + 2] = clamp255(c[2]);
    }
  }

  // 2. Crisp Starfield (for space, sakura, cybercity, midnight scenes)
  if (theme !== "3d") {
    const starCount = theme === "space" ? 420 : 160;
    for (let i = 0; i < starCount; i++) {
      const sx = Math.floor(rng() * W);
      const sy = Math.floor(rng() * (theme === "space" ? H : H * 0.62));
      const b = 150 + Math.floor(rng() * 105);
      const size = rng() > 0.92 ? 2 : 1;
      for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) {
          const px = sx + dx;
          const py = sy + dy;
          if (px < W && py < H) {
            const idx = (py * W + px) * 3;
            buf[idx] = clamp255(buf[idx] + b);
            buf[idx + 1] = clamp255(buf[idx + 1] + b);
            buf[idx + 2] = clamp255(buf[idx + 2] + Math.min(255, b + 20));
          }
        }
      }
    }
  }

  // 3. Theme-Specific Foreground Composition
  if (theme === "cybercity") {
    const horizon = Math.floor(H * 0.68);
    // Giant neon sun/moon behind skyline
    const sunX = Math.floor(W * (0.35 + rng() * 0.3));
    const sunY = Math.floor(H * 0.34);
    const sunR = Math.floor(Math.min(W, H) * 0.17);
    drawCircleGlow(buf, W, H, sunX, sunY, sunR * 2.4, accent, 0.55);
    drawCircleGlow(buf, W, H, sunX, sunY, sunR, glow, 0.85);

    // 2 layers of procedural skyscrapers with glowing neon windows
    for (let layer = 0; layer < 2; layer++) {
      let bx = 0;
      const shade = layer === 0 ? [20, 22, 42] : [9, 10, 22];
      while (bx < W) {
        const bw = Math.floor((layer === 0 ? 34 : 46) + rng() * 58);
        const bh = Math.floor(H * (layer === 0 ? 0.22 + rng() * 0.34 : 0.14 + rng() * 0.28));
        const topY = horizon - bh;
        const winColor = rng() > 0.45 ? glow : accent;

        for (let y = Math.max(0, topY); y < horizon; y++) {
          for (let x = bx; x < Math.min(W, bx + bw - 3); x++) {
            const idx = (y * W + x) * 3;
            buf[idx] = shade[0];
            buf[idx + 1] = shade[1];
            buf[idx + 2] = shade[2];
          }
        }
        // Lit windows grid
        for (let wy = topY + 10; wy < horizon - 10; wy += 12) {
          for (let wx = bx + 6; wx < Math.min(W - 6, bx + bw - 10); wx += 10) {
            if (rng() > 0.42) continue;
            const br = 0.55 + rng() * 0.45;
            for (let dy = 0; dy < 6; dy++) {
              for (let dx = 0; dx < 5; dx++) {
                const idx = ((wy + dy) * W + (wx + dx)) * 3;
                buf[idx] = clamp255(winColor[0] * br);
                buf[idx + 1] = clamp255(winColor[1] * br);
                buf[idx + 2] = clamp255(winColor[2] * br);
              }
            }
          }
        }
        bx += bw;
      }
    }

    // Wet neon street reflection below horizon
    for (let y = horizon; y < H; y++) {
      const refY = Math.max(0, horizon - Math.floor((y - horizon) * 1.15));
      const fade = 1 - (y - horizon) / (H - horizon);
      for (let x = 0; x < W; x++) {
        const ripple = Math.floor(Math.sin(y * 0.45 + x * 0.04) * 3);
        const sx = Math.max(0, Math.min(W - 1, x + ripple));
        const src = (refY * W + sx) * 3;
        const dst = (y * W + x) * 3;
        buf[dst] = clamp255(buf[src] * 0.55 * fade + 10);
        buf[dst + 1] = clamp255(buf[src + 1] * 0.55 * fade + 12);
        buf[dst + 2] = clamp255(buf[src + 2] * 0.65 * fade + 22);
      }
    }
  } else if (theme === "space") {
    // Shaded ringed planet with directional starlight + atmospheric rim
    const cx = Math.floor(W * (0.42 + rng() * 0.18));
    const cy = Math.floor(H * (0.44 + rng() * 0.12));
    const R = Math.floor(Math.min(W, H) * 0.25);
    drawCircleGlow(buf, W, H, cx, cy, R * 1.9, glow, 0.48);

    const lx = -0.58;
    const ly = -0.52;
    const lz = 0.62;
    for (let y = Math.max(0, cy - R); y < Math.min(H, cy + R); y++) {
      for (let x = Math.max(0, cx - R); x < Math.min(W, cx + R); x++) {
        const dx = (x - cx) / R;
        const dy = (y - cy) / R;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1) continue;
        const dz = Math.sqrt(1 - d2);
        const diff = Math.max(0.05, dx * lx + dy * ly + dz * lz);
        const rim = Math.pow(1 - dz, 2.8);
        const band = fbm(dx * 3.5 + 2, dy * 6.0, 4);
        const surf = mixRGB(mid, glow, band * 0.85);
        const idx = (y * W + x) * 3;
        buf[idx] = clamp255(surf[0] * diff + glow[0] * rim * 0.85);
        buf[idx + 1] = clamp255(surf[1] * diff + glow[1] * rim * 0.85);
        buf[idx + 2] = clamp255(surf[2] * diff + glow[2] * rim * 0.95);
      }
    }

    // Tilted planetary ring
    for (let a = 0; a < 1400; a++) {
      const ang = (a / 1400) * Math.PI * 2;
      for (let rad = R * 1.28; rad <= R * 1.72; rad += 2.2) {
        const rx = cx + Math.cos(ang) * rad;
        const ry = cy + Math.sin(ang) * rad * 0.26 + Math.cos(ang) * rad * 0.14;
        if (Math.sin(ang) < 0 && Math.hypot(rx - cx, ry - cy) < R) continue;
        const px = Math.floor(rx);
        const py = Math.floor(ry);
        if (px >= 0 && px < W && py >= 0 && py < H) {
          const idx = (py * W + px) * 3;
          buf[idx] = clamp255(lerp(buf[idx], accent[0], 0.55));
          buf[idx + 1] = clamp255(lerp(buf[idx + 1], glow[1], 0.45));
          buf[idx + 2] = clamp255(lerp(buf[idx + 2], glow[2], 0.65));
        }
      }
    }
  } else if (theme === "sakura" || theme === "landscape") {
    const horizon = Math.floor(H * 0.66);
    const moonX = Math.floor(W * (0.45 + rng() * 0.14));
    const moonY = Math.floor(H * 0.3);
    const moonR = Math.floor(Math.min(W, H) * 0.14);

    drawCircleGlow(buf, W, H, moonX, moonY, moonR * 3.0, glow, 0.55);
    drawCircleGlow(buf, W, H, moonX, moonY, moonR, [255, 245, 235], 0.95);

    // 3 parallax mountain ridges
    for (let layer = 0; layer < 3; layer++) {
      const baseH = horizon - (2 - layer) * Math.floor(H * 0.08);
      const amp = H * (0.14 - layer * 0.025);
      const freq = 2.4 + layer * 1.4;
      const col = mixRGB(mid, [8, 10, 20], 0.45 + layer * 0.24);
      for (let x = 0; x < W; x++) {
        const ridge = baseH - Math.floor(fbm((x / W) * freq + layer * 4.3, layer * 1.7, 4) * amp);
        for (let y = Math.max(0, ridge); y < horizon; y++) {
          const idx = (y * W + x) * 3;
          buf[idx] = clamp255(col[0]);
          buf[idx + 1] = clamp255(col[1]);
          buf[idx + 2] = clamp255(col[2]);
        }
      }
    }

    // Water reflection below horizon
    for (let y = horizon; y < H; y++) {
      const refY = Math.max(0, horizon - Math.floor((y - horizon) * 1.1));
      const t = (y - horizon) / (H - horizon);
      for (let x = 0; x < W; x++) {
        const waveShift = Math.floor(Math.sin(y * 0.5 + x * 0.03) * (2 + t * 8));
        const sx = Math.max(0, Math.min(W - 1, x + waveShift));
        const src = (refY * W + sx) * 3;
        const dst = (y * W + x) * 3;
        buf[dst] = clamp255(buf[src] * 0.72);
        buf[dst + 1] = clamp255(buf[src + 1] * 0.72);
        buf[dst + 2] = clamp255(buf[src + 2] * 0.8 + 14);
      }
    }

    // Floating luminous sakura petals / fireflies
    const particleCount = theme === "sakura" ? 85 : 35;
    for (let i = 0; i < particleCount; i++) {
      const px = rng() * W;
      const py = rng() * H;
      const pr = 4 + rng() * 10;
      drawCircleGlow(buf, W, H, px, py, pr, i % 2 === 0 ? glow : accent, 0.85);
    }
  } else {
    // 3D / Abstract Glossy Orbs + Volumetric Energy Rings
    const orbCount = 5;
    for (let o = 0; o < orbCount; o++) {
      const cx = Math.floor(W * (0.18 + rng() * 0.64));
      const cy = Math.floor(H * (0.2 + rng() * 0.6));
      const R = Math.floor(Math.min(W, H) * (0.09 + rng() * 0.14));
      const col = o % 2 === 0 ? glow : accent;
      drawCircleGlow(buf, W, H, cx, cy, R * 2.1, col, 0.42);
      for (let y = Math.max(0, cy - R); y < Math.min(H, cy + R); y++) {
        for (let x = Math.max(0, cx - R); x < Math.min(W, cx + R); x++) {
          const dx = (x - cx) / R;
          const dy = (y - cy) / R;
          const d2 = dx * dx + dy * dy;
          if (d2 > 1) continue;
          const dz = Math.sqrt(1 - d2);
          const diff = Math.max(0.08, dx * -0.5 + dy * -0.5 + dz * 0.7);
          const spec = Math.pow(Math.max(0, dx * -0.4 + dy * -0.4 + dz * 0.82), 18);
          const idx = (y * W + x) * 3;
          buf[idx] = clamp255(col[0] * diff + 255 * spec);
          buf[idx + 1] = clamp255(col[1] * diff + 255 * spec);
          buf[idx + 2] = clamp255(col[2] * diff + 255 * spec);
        }
      }
    }
  }

  // Subtle cinematic vignette
  const cx = W / 2;
  const cy = H / 2;
  const maxD = Math.hypot(cx, cy);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - cx, y - cy) / maxD;
      const vig = 1 - Math.max(0, d - 0.55) * 0.68;
      const idx = (y * W + x) * 3;
      buf[idx] = clamp255(buf[idx] * vig);
      buf[idx + 1] = clamp255(buf[idx + 1] * vig);
      buf[idx + 2] = clamp255(buf[idx + 2] * vig);
    }
  }

  const pngBytes = encodePNG(W, H, buf);
  const id = crypto.randomBytes(5).toString("hex");
  const filename = `self_img_${Date.now()}_${id}.png`;
  const filePath = path.join(outputDir, filename);
  fs.writeFileSync(filePath, pngBytes);

  return {
    filename,
    filePath,
    url: `/outputs/images/${filename}`,
    width: W,
    height: H,
    aspect,
    style,
    theme,
    engine: "Nexus Self-Made Procedural Renderer (Offline)",
    prompt: prompt.trim(),
  };
}

module.exports = { renderProceduralImage };
