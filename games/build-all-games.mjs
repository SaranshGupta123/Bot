import path from "path";
import fs from "fs";
import { fileURLToPath, pathToFileURL } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const FPS_DIR = path.join(ROOT, "fps-3d-game");
const WEB_PUBLIC = path.join(ROOT, "multiwebsite - Copy", "public");
const THREE_DIR = path.join(FPS_DIR, "node_modules", "three");

const vitePath = pathToFileURL(path.join(FPS_DIR, "node_modules", "vite", "dist", "node", "index.js")).href;
const { build } = await import(vitePath);

const STANDALONE_GAMES = [
  { id: "valorant-protocol", title: "VALORANT PROTOCOL", bat: "Play-Valorant-Protocol-Windows.bat", port: 4174 },
  { id: "aetheria-impact", title: "AETHERIA IMPACT", bat: "Play-Aetheria-Impact-Windows.bat", port: 4175 },
  { id: "voxelcraft-3d", title: "VOXELCRAFT 3D", bat: "Play-VoxelCraft-3D-Windows.bat", port: 4176 },
];

for (const g of STANDALONE_GAMES) {
  const gameDir = fs.realpathSync.native(path.join(__dirname, g.id));
  const outDir = path.join(gameDir, "dist");
  console.log(`\n⚡ Building ${g.title} (${g.id})...`);
  await build({
    root: gameDir,
    configFile: false,
    base: "./",
    resolve: {
      alias: {
        three: fs.realpathSync.native(THREE_DIR),
      },
    },
    build: {
      outDir,
      emptyOutDir: true,
      target: "es2020",
      sourcemap: false,
    },
    logLevel: "info",
  });

  // Deploy to website public/games/<id>/
  const webDest = path.join(WEB_PUBLIC, "games", g.id);
  fs.rmSync(webDest, { recursive: true, force: true });
  fs.mkdirSync(webDest, { recursive: true });
  fs.cpSync(outDir, webDest, { recursive: true });
  console.log(`✅ Deployed to ${webDest}`);
}

// Also mirror Game 1 (Shadow Protocol) to public/games/shadow-protocol/ & public/shadow-protocol/
for (const dest of [
  path.join(WEB_PUBLIC, "games", "shadow-protocol"),
  path.join(WEB_PUBLIC, "shadow-protocol"),
]) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(path.join(FPS_DIR, "dist"), dest, { recursive: true });
}
console.log("\n✅ All 4 standalone games built & deployed to website public/games/!");
