import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Boxes, CircleAlert, IndianRupee, ReceiptText, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";

import api from "../api";
import { MODULES } from "../constants/modules";
import { openModuleWindow, logoutToLogin } from "../desktop/windows";
import { formatCurrency } from "../utils/format";

const moduleHotkeyMap = MODULES.reduce((acc, module) => {
  acc[module.hotkey] = module.key;
  return acc;
}, {});

function KpiCard({ label, value, icon: Icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between text-slate-500">
        <p className="text-xs font-bold uppercase tracking-[0.14em]">{label}</p>
        <Icon size={16} />
      </div>
      <p className="text-2xl font-black text-slate-900">{value}</p>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const username = localStorage.getItem("username");

  const loadSummary = async () => {
    try {
      const response = await api.get("/dashboard/summary");
      setSummary(response.data);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    if (!username) {
      navigate("/");
      return;
    }
    loadSummary();
    const interval = setInterval(loadSummary, 15000);
    return () => clearInterval(interval);
  }, [username]);

  useEffect(() => {
    const listener = (event) => {
      const key = event.key.toLowerCase();
      if (event.altKey && /^[0-9]$/.test(key)) {
        event.preventDefault();
        const moduleKey = moduleHotkeyMap[key];
        if (moduleKey) {
          openModule(moduleKey);
        }
      }
    };

    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const openModule = async (moduleKey) => {
    try {
      const openedNative = await openModuleWindow(moduleKey);
      if (!openedNative) {
        navigate(`/module/${moduleKey}`);
      }
    } catch {
      navigate(`/module/${moduleKey}`);
    }
  };

  const handleLogout = async () => {
    localStorage.removeItem("username");
    localStorage.removeItem("user_role");
    const desktopHandled = await logoutToLogin().catch(() => false);
    if (!desktopHandled) {
      navigate("/");
    }
  };

  const topSelling = useMemo(() => summary?.top_selling || [], [summary]);
  const lowStock = useMemo(() => summary?.low_stock || [], [summary]);

  return (
    <div className="min-h-screen p-4 text-slate-800">
      <header className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700">Zahi Billing Dashboard</p>
            <h1 className="text-2xl font-black">Welcome, {username}</h1>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700"
          >
            Logout
          </button>
        </div>
      </header>

      <section className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Today Sales" value={formatCurrency(summary?.today_sales)} icon={IndianRupee} />
        <KpiCard label="Today Purchase" value={formatCurrency(summary?.today_purchase)} icon={Wallet} />
        <KpiCard label="Sales Bills" value={String(summary?.today_sale_bills || 0)} icon={ReceiptText} />
        <KpiCard label="Purchase Bills" value={String(summary?.today_purchase_bills || 0)} icon={Boxes} />
        <KpiCard
          label="Cash Counter Pending"
          value={String(summary?.pending_cash_counter_bills || 0)}
          icon={ReceiptText}
        />
        <KpiCard
          label="Pending Cash Amount"
          value={formatCurrency(summary?.pending_cash_counter_amount)}
          icon={IndianRupee}
        />
      </section>

      <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-black">Modules (Alt+1 ... Alt+0)</h2>
          <button
            type="button"
            onClick={loadSummary}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {MODULES.map((module) => (
            <button
              key={module.key}
              type="button"
              onClick={() => openModule(module.key)}
              className="group overflow-hidden rounded-2xl border border-slate-200 text-left"
            >
              <div className={`bg-gradient-to-r ${module.accent} p-3 text-white`}>
                <p className="text-xs font-black uppercase tracking-[0.14em]">{module.shortcut}</p>
                <p className="text-lg font-black">{module.title}</p>
              </div>
              <div className="flex items-center justify-between bg-white px-3 py-3">
                <p className="text-xs font-medium text-slate-600">{module.subtitle}</p>
                <ArrowRight size={14} className="text-slate-400 transition group-hover:translate-x-1" />
              </div>
            </button>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-base font-black">Top Selling (Today)</h3>
          <div className="overflow-auto">
            <table className="w-full min-w-[460px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="pb-2">Item</th>
                  <th className="pb-2">Qty</th>
                  <th className="pb-2">Amount</th>
                </tr>
              </thead>
              <tbody>
                {topSelling.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400">
                      No sales for today.
                    </td>
                  </tr>
                ) : (
                  topSelling.map((item) => (
                    <tr key={item.item_code} className="border-t border-slate-100">
                      <td className="py-2 font-medium">{item.item_name}</td>
                      <td className="py-2">{item.qty}</td>
                      <td className="py-2 font-semibold text-slate-700">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <CircleAlert size={16} className="text-amber-600" />
            <h3 className="text-base font-black">Low Stock</h3>
          </div>
          <div className="overflow-auto">
            <table className="w-full min-w-[460px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="pb-2">Code</th>
                  <th className="pb-2">Name</th>
                  <th className="pb-2">Stock</th>
                  <th className="pb-2">Min</th>
                </tr>
              </thead>
              <tbody>
                {lowStock.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      All stock levels are healthy.
                    </td>
                  </tr>
                ) : (
                  lowStock.map((item) => (
                    <tr key={item.item_code} className="border-t border-slate-100">
                      <td className="py-2 font-semibold">{item.item_code}</td>
                      <td className="py-2">{item.item_name}</td>
                      <td className="py-2 text-rose-700">{item.stock}</td>
                      <td className="py-2">{item.min_stock_alert}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
