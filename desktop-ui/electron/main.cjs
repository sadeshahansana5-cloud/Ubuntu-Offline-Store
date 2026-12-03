const { app, BrowserWindow, dialog, ipcMain } = require("electron");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const APP_NAME = "Ubuntu Offline Store";
let mainWindow;
let isInstalling = false;
let allowedPackages = new Set();

if (typeof process.getuid === "function" && process.getuid() === 0) {
  // Electron's Chromium sandbox cannot start as root in build/test containers.
  app.commandLine.appendSwitch("no-sandbox");
}

function resourceRoot() {
  return process.env.UOS_RESOURCE_DIR || path.join(process.resourcesPath, "offline-store");
}

function projectRoot() {
  return path.resolve(__dirname, "../..");
}

function paths() {
  const root = resourceRoot();
  const packaged = app.isPackaged || process.env.UOS_RESOURCE_DIR;
  return {
    repo: packaged ? path.join(root, "repo") : path.join(projectRoot(), "dist/repo"),
    installer: packaged ? path.join(root, "offline-install.sh") : path.join(projectRoot(), "scripts/offline-install.sh"),
    catalog: packaged ? path.join(root, "catalog.json") : path.join(projectRoot(), "packs/media-pack.json"),
  };
}

function sendStage(stage) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("store:install-stage", stage);
  }
}

function stageFromLine(line) {
  const clean = line.trim();
  if (!clean) return null;
  if (/reading package lists|building dependency tree|reading state information/i.test(clean)) return "Checking the local package repository";
  if (/unpacking /i.test(clean)) return "Unpacking packages from the offline bundle";
  if (/setting up /i.test(clean)) return "Configuring installed applications";
  if (/processing triggers/i.test(clean)) return "Finishing installation";
  if (/done|complete/i.test(clean)) return "Finalizing installation";
  return null;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 900,
    minWidth: 1050,
    minHeight: 700,
    frame: false,
    backgroundColor: "#10111b",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.on("maximize", () => mainWindow.webContents.send("store:window-state", true));
  mainWindow.on("unmaximize", () => mainWindow.webContents.send("store:window-state", false));
  mainWindow.on("close", (event) => {
    if (isInstalling) {
      event.preventDefault();
      dialog.showMessageBox(mainWindow, {
        type: "info",
        title: APP_NAME,
        message: "The offline installation is still running.",
        detail: "Please wait until it finishes before closing the Store.",
        buttons: ["OK"],
        noLink: true,
      });
    }
  });
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) mainWindow.loadURL(devUrl);
  else mainWindow.loadFile(path.join(app.getAppPath(), "dist/index.html"));
}

app.whenReady().then(async () => {
  try {
    const catalog = JSON.parse(await fs.readFile(paths().catalog, "utf8"));
    allowedPackages = new Set((catalog.apps || []).map((item) => item.package));
  } catch (error) {
    dialog.showErrorBox(APP_NAME, `Could not read the bundled app catalog.\n\n${error.message}`);
    app.quit();
    return;
  }
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

ipcMain.handle("store:get-window-state", () => Boolean(mainWindow && mainWindow.isMaximized()));
ipcMain.handle("store:toggle-maximize", () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
  return mainWindow.isMaximized();
});
ipcMain.on("store:minimize", () => mainWindow && mainWindow.minimize());
ipcMain.on("store:close", () => mainWindow && mainWindow.close());

ipcMain.handle("store:get-architecture", () => process.arch === "x64" ? "amd64" : process.arch);

ipcMain.handle("store:get-installed", async () => {
  const installed = [];
  for (const pkg of allowedPackages) {
    const result = spawnSync("dpkg-query", ["-W", "-f=${db:Status-Abbrev}", pkg], {
      encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
    });
    if (result.status === 0 && result.stdout.trim().startsWith("ii")) installed.push(pkg);
  }
  return installed;
});

ipcMain.handle("store:install", async (_event, packages) => {
  if (!Array.isArray(packages) || packages.length === 0 || packages.some((pkg) => !allowedPackages.has(pkg))) {
    return { success: false, error: "The selected package list is invalid." };
  }
  if (isInstalling) return { success: false, error: "An installation is already running." };
  const locations = paths();
  let stageDir;
  isInstalling = true;
  try {
    const repoStat = await fs.stat(path.join(locations.repo, "Packages"));
    if (!repoStat.isFile()) throw new Error("The embedded offline package index is missing.");
    await fs.access(locations.installer);
    if (typeof process.getuid === "function" && process.getuid() !== 0) {
      const check = spawnSync("which", ["pkexec"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      if (check.status !== 0) throw new Error("This Ubuntu desktop does not provide PolicyKit pkexec for the administrator approval prompt.");
    }
    sendStage("Preparing the local package repository");
    stageDir = await fs.mkdtemp(path.join(os.tmpdir(), "ubuntu-offline-store-"));
    await fs.chmod(stageDir, 0o755);
    const stagedRepo = path.join(stageDir, "repo");
    const stagedInstaller = path.join(stageDir, "offline-install.sh");
    await fs.cp(locations.repo, stagedRepo, { recursive: true });
    await fs.copyFile(locations.installer, stagedInstaller);

    async function makeReadable(directory) {
      await fs.chmod(directory, 0o755);
      for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) await makeReadable(full);
        else await fs.chmod(full, 0o644);
      }
    }
    await makeReadable(stagedRepo);
    await fs.chmod(stagedInstaller, 0o755);

    const command = (typeof process.getuid === "function" && process.getuid() === 0) ? "/bin/bash" : "pkexec";
    const args = command === "pkexec"
      ? ["/bin/bash", stagedInstaller, stagedRepo, ...packages]
      : [stagedInstaller, stagedRepo, ...packages];
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let pending = "";
    const forward = (chunk) => {
      pending += chunk.toString("utf8");
      const lines = pending.split(/[\r\n]+/);
      pending = lines.pop() || "";
      for (const line of lines) {
        const stage = stageFromLine(line);
        if (stage) sendStage(stage);
      }
    };
    child.stdout.on("data", forward);
    child.stderr.on("data", forward);
    const exitCode = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("close", resolve);
    });
    if (pending) {
      const stage = stageFromLine(pending);
      if (stage) sendStage(stage);
    }
    if (exitCode !== 0) throw new Error(exitCode === 126 || exitCode === 127
      ? "Administrator approval was cancelled or the installer could not start."
      : `The offline installer exited with code ${exitCode}.`);
    sendStage("Installation completed successfully");
    return { success: true };
  } catch (error) {
    sendStage("Installation needs attention");
    return { success: false, error: error.message || String(error) };
  } finally {
    isInstalling = false;
    if (stageDir) await fs.rm(stageDir, { recursive: true, force: true }).catch(() => {});
  }
});
