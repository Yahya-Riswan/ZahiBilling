import { useEffect, useMemo, useState } from "react";
import { Settings, ShieldCheck, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";

import api, { getServerIp } from "../api";
import { closeCurrentWindow, openDashboardWindow } from "../desktop/windows";

export default function Login() {
  const navigate = useNavigate();
  const [credentials, setCredentials] = useState({ username: "", password: "" });
  const [serverIp, setServerIp] = useState(getServerIp());
  const [showConfig, setShowConfig] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const serverUrl = useMemo(() => `http://${serverIp}:8000`, [serverIp]);

  useEffect(() => {
    const testServer = async () => {
      try {
        const response = await api.get("/ping");
        setIsOnline(response.status === 200);
      } catch {
        setIsOnline(false);
      }
    };

    testServer();
    const timer = setInterval(testServer, 4000);
    return () => clearInterval(timer);
  }, [serverIp]);

  const saveServerIp = () => {
    localStorage.setItem("server_ip", serverIp.trim());
    setShowConfig(false);
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/users/login", {
        username: credentials.username,
        password: credentials.password,
      });

      const user = response.data?.user;
      localStorage.setItem("username", user?.username || credentials.username);
      localStorage.setItem("user_role", user?.role || "STAFF");

      const openedNative = await openDashboardWindow();
      if (openedNative) {
        try {
          await closeCurrentWindow();
        } catch (closeError) {
          console.warn("Unable to close login window from frontend:", closeError);
        }
      } else {
        navigate("/dashboard");
      }
    } catch (requestError) {
      if (requestError?.response?.status === 401) {
        setError("Invalid username or password.");
      } else {
        setError("Unable to connect to server. Check IP and FastAPI service.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-3">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-300 bg-white shadow-xl">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-700 px-7 py-8 text-white">
          <div className="mb-3 flex items-center justify-between">
            <h1 className="text-2xl font-black tracking-tight">Zahi Billing</h1>
            <button
              type="button"
              onClick={() => setShowConfig((prev) => !prev)}
              className="rounded-lg bg-white/20 p-2 hover:bg-white/30"
              title="Server settings"
            >
              <Settings size={16} />
            </button>
          </div>
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-blue-100">Wholesale Billing Terminal</p>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
            <span className={`h-2.5 w-2.5 rounded-full ${isOnline ? "bg-emerald-400" : "bg-rose-400"}`} />
            {isOnline ? "Server Online" : "Server Offline"}
          </div>
        </div>

        <div className="space-y-5 p-7">
          {showConfig ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Server Configuration</p>
              <input
                type="text"
                value={serverIp}
                onChange={(event) => setServerIp(event.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
                placeholder="127.0.0.1"
              />
              <p className="mt-2 text-xs text-slate-500">Current: {serverUrl}</p>
              <button
                type="button"
                onClick={saveServerIp}
                className="mt-3 w-full rounded-xl bg-slate-900 px-3 py-2 text-sm font-bold text-white hover:bg-slate-800"
              >
                Save Server IP
              </button>
            </div>
          ) : null}

          <form className="space-y-4" onSubmit={handleLogin}>
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Username</span>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-2.5 text-slate-400" size={16} />
                <input
                  type="text"
                  autoFocus
                  value={credentials.username}
                  onChange={(event) => setCredentials((prev) => ({ ...prev, username: event.target.value }))}
                  className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none ring-slate-500 focus:ring-2"
                  placeholder="ADMIN"
                  required
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.14em] text-slate-500">Password</span>
              <div className="relative">
                <ShieldCheck className="pointer-events-none absolute left-3 top-2.5 text-slate-400" size={16} />
                <input
                  type="password"
                  value={credentials.password}
                  onChange={(event) => setCredentials((prev) => ({ ...prev, password: event.target.value }))}
                  className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none ring-slate-500 focus:ring-2"
                  placeholder="Enter password"
                  required
                />
              </div>
            </label>

            {error ? <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-slate-900 px-3 py-2.5 text-sm font-black text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
