const path = require("path");
const { pathToFileURL } = require("url");
const { app, BrowserWindow } = require("electron");

// Force dedicated High-Performance GPU + uncapped FPS + zero-copy rasterization
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("enable-zero-copy");
app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.commandLine.appendSwitch("disable-frame-rate-limit");
app.commandLine.appendSwitch("force_high_performance_gpu");

const MP_PORT = Number(process.env.MP_PORT || 4173);
let mpServer = null;
let mainWin = null;

async function startEmbeddedServer() {
  const modPath = pathToFileURL(path.join(__dirname, "..", "server", "mp-server.js")).href;
  const mod = await import(modPath);
  mpServer = mod.startOmniverseServer(MP_PORT);
}

async function createWindow() {
  await startEmbeddedServer();

  mainWin = new BrowserWindow({
    width: 1440,
    height: 860,
    minWidth: 1024,
    minHeight: 640,
    title: "SHADOW OMNIVERSE 3D — Native Windows Edition",
    backgroundColor: "#060912",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  mainWin.setMenuBarVisibility(false);
  await mainWin.loadURL(`http://127.0.0.1:${MP_PORT}`);
  mainWin.maximize();

  mainWin.on("closed", () => {
    mainWin = null;
  });
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (mpServer) {
    try {
      mpServer.close();
    } catch { }
  }
  app.quit();
});
