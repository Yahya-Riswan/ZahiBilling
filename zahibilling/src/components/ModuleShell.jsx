import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut, RefreshCw } from "lucide-react";

import { MODULES } from "../constants/modules";
import { openModuleWindow, logoutToLogin } from "../desktop/windows";

const quickSlotByKey = MODULES.reduce((acc, module) => {
  acc[module.hotkey] = module.key;
  return acc;
}, {});

export default function ModuleShell({ moduleKey, title, onRefresh, children }) {
  const navigate = useNavigate();
  const username = localStorage.getItem("username");

  const openModule = async (key) => {
    try {
      const openedNative = await openModuleWindow(key);
      if (!openedNative) {
        navigate(`/module/${key}`);
      }
    } catch (error) {
      console.error(error);
      navigate(`/module/${key}`);
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem("username");
    localStorage.removeItem("user_role");
    try {
      const handledByDesktop = await logoutToLogin();
      if (!handledByDesktop) {
        navigate("/");
      }
    } catch {
      navigate("/");
    }
  };

  useEffect(() => {
    if (!username) {
      navigate("/");
    }
  }, [username, navigate]);

  useEffect(() => {
    const listener = (event) => {
      const key = event.key.toLowerCase();
      if (event.altKey && !event.ctrlKey && !event.shiftKey) {
        if (/^[0-9]$/.test(key)) {
          event.preventDefault();
          const target = quickSlotByKey[key];
          if (target) {
            openModule(target);
          }
        }
        if (key === "l") {
          event.preventDefault();
          handleLogout();
        }
      }
    };

    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <div className="min-h-screen w-full bg-slate-100 p-4 text-slate-800">
      <header className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">Zahi Billing Suite</p>
            <h1 className="text-2xl font-black text-slate-900">{title}</h1>
          </div>
          <div className="flex items-center gap-2">
            {onRefresh ? (
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw size={14} />
                Refresh
              </button>
            ) : null}
            <div className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white">{username || "STAFF"}</div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-700"
              title="Logout (Alt+L)"
            >
              <LogOut size={14} />
              Logout
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-10">
          {MODULES.map((module) => {
            const isActive = module.key === moduleKey;
            return (
              <button
                key={module.key}
                type="button"
                onClick={() => openModule(module.key)}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  isActive
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <p className="text-[10px] font-black uppercase tracking-wide">{module.shortcut}</p>
                <p className="text-sm font-bold">{module.title}</p>
              </button>
            );
          })}
        </div>
      </header>

      <main className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">{children}</main>
    </div>
  );
}
