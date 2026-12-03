const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("offlineStore", {
  installPackages: (packages) => ipcRenderer.invoke("store:install", packages),
  getInstalledPackages: () => ipcRenderer.invoke("store:get-installed"),
  getArchitecture: () => ipcRenderer.invoke("store:get-architecture"),
  onInstallStage(callback) {
    const listener = (_event, stage) => callback(stage);
    ipcRenderer.on("store:install-stage", listener);
    return () => ipcRenderer.removeListener("store:install-stage", listener);
  },
  minimize: () => ipcRenderer.send("store:minimize"),
  close: () => ipcRenderer.send("store:close"),
  toggleMaximize: () => ipcRenderer.invoke("store:toggle-maximize"),
  getWindowState: () => ipcRenderer.invoke("store:get-window-state"),
  onWindowState(callback) {
    const listener = (_event, maximized) => callback(maximized);
    ipcRenderer.on("store:window-state", listener);
    return () => ipcRenderer.removeListener("store:window-state", listener);
  },
});
