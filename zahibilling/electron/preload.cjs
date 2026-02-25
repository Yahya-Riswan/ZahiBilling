const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  openDashboardWindow: () => ipcRenderer.invoke("desktop:open-dashboard"),
  openOrFocusModuleWindow: (moduleKey) => ipcRenderer.invoke("desktop:open-module", moduleKey),
  logoutToLogin: () => ipcRenderer.invoke("desktop:logout"),
  listOpenWindows: () => ipcRenderer.invoke("desktop:list-windows"),
  closeCurrentWindow: () => ipcRenderer.invoke("desktop:close-current-window"),
  printReceipt: (payload) => ipcRenderer.invoke("desktop:print-receipt", payload),
});
