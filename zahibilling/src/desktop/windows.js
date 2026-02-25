const electronApi = typeof window !== "undefined" ? window.electronAPI : undefined;

const hasElectronBridge = () => Boolean(electronApi);

export const openDashboardWindow = async () => {
  if (!hasElectronBridge()) {
    return false;
  }
  await electronApi.openDashboardWindow();
  return true;
};

export const openModuleWindow = async (module) => {
  if (!hasElectronBridge()) {
    return false;
  }
  await electronApi.openOrFocusModuleWindow(module);
  return true;
};

export const logoutToLogin = async () => {
  if (!hasElectronBridge()) {
    return false;
  }
  await electronApi.logoutToLogin();
  return true;
};

export const listOpenWindows = async () => {
  if (!hasElectronBridge()) {
    return [];
  }
  return electronApi.listOpenWindows();
};

export const closeCurrentWindow = async () => {
  if (!hasElectronBridge()) {
    return false;
  }
  return electronApi.closeCurrentWindow();
};

export const printReceipt = async (payload) => {
  if (!hasElectronBridge()) {
    return false;
  }
  await electronApi.printReceipt(payload);
  return true;
};

export { hasElectronBridge };
