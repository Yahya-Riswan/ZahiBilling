const electronRuntime = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const { pathToFileURL } = require("url");

if (typeof electronRuntime === "string") {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;

  if (env.ZAHI_ELECTRON_BOOTSTRAP === "1") {
    throw new Error("Unable to bootstrap Electron runtime. Please clear ELECTRON_RUN_AS_NODE and retry.");
  }

  env.ZAHI_ELECTRON_BOOTSTRAP = "1";

  const child = spawn(
    electronRuntime,
    [path.join(__dirname, "main.cjs"), ...process.argv.slice(2)],
    { stdio: "inherit", env },
  );

  child.on("exit", (code) => {
    process.exit(code ?? 0);
  });
} else {
  const { app, BrowserWindow, ipcMain } = electronRuntime;

  const windows = new Map();
  const moduleInstanceCounters = new Map();
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  const isDev = Boolean(devServerUrl);

  const moduleDefinitions = {
    sales: { title: "Sales Counter", route: "/module/sales" },
    cash: { title: "Cash Counter", route: "/module/cash" },
    purchase: { title: "Purchase Billing", route: "/module/purchase" },
    inventory: { title: "Inventory Master", route: "/module/inventory" },
    customers: { title: "Customer Master", route: "/module/customers" },
    suppliers: { title: "Supplier Master", route: "/module/suppliers" },
    expenses: { title: "Expense Management", route: "/module/expenses" },
    accounts: { title: "Accounts", route: "/module/accounts" },
    gst: { title: "GST Returns", route: "/module/gst" },
    setup: { title: "Setup", route: "/module/setup" },
  };

  function escapeHtml(input) {
    return String(input ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildWindowUrl(route = "/") {
    const safeRoute = route.startsWith("/") ? route : `/${route}`;

    if (isDev) {
      return `${devServerUrl}/#${safeRoute}`;
    }

    const indexPath = path.join(__dirname, "..", "dist", "index.html");
    const base = pathToFileURL(indexPath).toString();
    return `${base}#${safeRoute}`;
  }

  function createWindow({ label, title, route, options = {} }) {
    const window = new BrowserWindow({
      title,
      width: options.width || 1400,
      height: options.height || 900,
      minWidth: options.minWidth || 1100,
      minHeight: options.minHeight || 700,
      show: false,
      autoHideMenuBar: true,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        preload: path.join(__dirname, "preload.cjs"),
      },
    });

    windows.set(label, window);

    window.on("closed", () => {
      windows.delete(label);
    });

    window.loadURL(buildWindowUrl(route));

    window.once("ready-to-show", () => {
      window.show();
      window.focus();
    });

    return window;
  }

  function getExistingWindow(label) {
    const win = windows.get(label);
    if (!win || win.isDestroyed()) {
      return null;
    }
    return win;
  }

  function focusWindow(win) {
    if (win.isMinimized()) {
      win.restore();
    }
    win.show();
    win.focus();
  }

  function closeWindow(label) {
    const win = getExistingWindow(label);
    if (win) {
      win.close();
    }
  }

  function openLoginWindow() {
    const existing = getExistingWindow("login");
    if (existing) {
      focusWindow(existing);
      return existing;
    }

    return createWindow({
      label: "login",
      title: "Zahi Billing - Login",
      route: "/",
      options: {
        width: 460,
        height: 700,
        minWidth: 420,
        minHeight: 640,
      },
    });
  }

  function openDashboardWindow() {
    const existing = getExistingWindow("dashboard");
    if (existing) {
      focusWindow(existing);
      closeWindow("login");
      return existing;
    }

    const dashboard = createWindow({
      label: "dashboard",
      title: "Zahi Billing - Dashboard",
      route: "/dashboard",
    });

    closeWindow("login");
    return dashboard;
  }

  function openModuleWindow(moduleKey) {
    const key = String(moduleKey || "").toLowerCase().trim();
    const details = moduleDefinitions[key];
    if (!details) {
      throw new Error(`Unknown module: ${moduleKey}`);
    }

    const nextCount = (moduleInstanceCounters.get(key) || 0) + 1;
    moduleInstanceCounters.set(key, nextCount);

    const label = `module-${key}-${Date.now()}-${nextCount}`;
    const title = `Zahi Billing - ${details.title} (${nextCount})`;

    return createWindow({
      label,
      title,
      route: details.route,
    });
  }

  function logoutToLogin() {
    for (const [label, win] of windows.entries()) {
      if (label !== "login" && win && !win.isDestroyed()) {
        win.close();
      }
    }

    moduleInstanceCounters.clear();
    openLoginWindow();
  }

  function buildReceiptHtml(payload) {
    const header = payload?.header || {};
    const customer = payload?.customer || {};
    const items = Array.isArray(payload?.items) ? payload.items : [];

    const itemRows = items
      .map((row, index) => {
        const qty = Number(row.qty || 0).toFixed(2).replace(/\.00$/, "");
        const rate = Number(row.rate || row.unit_rate || 0).toFixed(2);
        const total = Number(row.total || 0).toFixed(2);
        return `<tr>
          <td>${index + 1}</td>
          <td>${escapeHtml(row.item_name || row.item_code || "ITEM")}</td>
          <td style="text-align:right;">${qty}</td>
          <td style="text-align:right;">${rate}</td>
          <td style="text-align:right;">${total}</td>
        </tr>`;
      })
      .join("\n");

    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Receipt</title>
<style>
  @page { size: 80mm auto; margin: 4mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11px; color: #111; margin: 0; padding: 0; }
  .center { text-align: center; }
  .muted { color: #444; }
  .strong { font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { padding: 2px 0; border-bottom: 1px dashed #bbb; font-size: 10px; }
  th { text-align: left; }
  .totals td { border-bottom: none; }
  .spacer { height: 6px; }
</style>
</head>
<body>
  <div class="center strong">${escapeHtml(header.business_name || "ZAHI BILLING")}</div>
  <div class="center muted">${escapeHtml(header.address || "")}</div>
  <div class="center muted">GSTIN: ${escapeHtml(header.gstin || "-")}</div>
  <div class="spacer"></div>
  <div>Invoice: <span class="strong">${escapeHtml(header.invoice_no || "-")}</span></div>
  <div>Token: <span class="strong">${escapeHtml(header.token || "-")}</span></div>
  <div>Date: ${escapeHtml(header.date || "-")}</div>
  <div>Staff: ${escapeHtml(header.staff_name || "-")}</div>
  <div>Customer: ${escapeHtml(customer.name || "WALK-IN")}</div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Item</th>
        <th style="text-align:right;">Qty</th>
        <th style="text-align:right;">Rate</th>
        <th style="text-align:right;">Amt</th>
      </tr>
    </thead>
    <tbody>
      ${itemRows}
    </tbody>
  </table>
  <table class="totals">
    <tr><td>Total</td><td style="text-align:right;" class="strong">${Number(header.total || 0).toFixed(2)}</td></tr>
    <tr><td>Paid</td><td style="text-align:right;">${Number(header.paid || 0).toFixed(2)}</td></tr>
    <tr><td>Balance</td><td style="text-align:right;" class="strong">${Number(header.balance || 0).toFixed(2)}</td></tr>
  </table>
  <div class="spacer"></div>
  <div class="center muted">Thank you</div>
</body>
</html>`;
  }

  async function printReceipt(payload) {
    const html = buildReceiptHtml(payload || {});
    const printWindow = new BrowserWindow({
      show: false,
      width: 360,
      height: 900,
      webPreferences: {
        sandbox: true,
      },
    });

    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    return new Promise((resolve, reject) => {
      printWindow.webContents.print(
        {
          silent: false,
          printBackground: true,
          margins: { marginType: "none" },
        },
        (success, failureReason) => {
          if (!printWindow.isDestroyed()) {
            printWindow.close();
          }
          if (!success) {
            reject(new Error(failureReason || "Unable to print receipt"));
            return;
          }
          resolve(true);
        },
      );
    });
  }

  app.whenReady().then(() => {
    openLoginWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        openLoginWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  ipcMain.handle("desktop:open-dashboard", () => {
    openDashboardWindow();
    return true;
  });

  ipcMain.handle("desktop:open-module", (_event, moduleKey) => {
    const win = openModuleWindow(moduleKey);
    return Boolean(win);
  });

  ipcMain.handle("desktop:logout", () => {
    logoutToLogin();
    return true;
  });

  ipcMain.handle("desktop:list-windows", () => {
    return Array.from(windows.entries()).map(([label, win]) => ({
      label,
      title: win && !win.isDestroyed() ? win.getTitle() : label,
    }));
  });

  ipcMain.handle("desktop:close-current-window", (event) => {
    const currentWindow = BrowserWindow.fromWebContents(event.sender);
    if (currentWindow && !currentWindow.isDestroyed()) {
      currentWindow.close();
      return true;
    }
    return false;
  });

  ipcMain.handle("desktop:print-receipt", async (_event, payload) => {
    await printReceipt(payload);
    return true;
  });
}
