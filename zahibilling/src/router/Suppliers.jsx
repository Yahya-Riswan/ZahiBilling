import { useEffect, useState } from "react";
import { Save, Trash2 } from "lucide-react";

import api from "../api";
import ModuleShell from "../components/ModuleShell";
import { formatCurrency } from "../utils/format";

const blankSupplier = {
  supid: "",
  suplier: "",
  company: "",
  phone: "",
  gst: "",
  address1: "",
  balance: 0,
  credit_limit: 0,
};

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function SuppliersModule() {
  const [suppliers, setSuppliers] = useState([]);
  const [form, setForm] = useState(blankSupplier);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");

  const loadSuppliers = async (query = "") => {
    const response = await api.get("/purchases/supplier", { params: query ? { q: query } : {} });
    setSuppliers(response.data);
  };

  useEffect(() => {
    loadSuppliers().catch(console.error);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSuppliers(search).catch(console.error);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const saveSupplier = async () => {
    if (!form.supid || !form.suplier) {
      alert("Supplier ID and Name are required.");
      return;
    }

    const payload = {
      ...form,
      supid: form.supid.trim().toUpperCase(),
      balance: toNumber(form.balance),
      credit_limit: toNumber(form.credit_limit),
    };

    try {
      if (editingId) {
        await api.put(`/purchases/supplier/${editingId}`, payload);
      } else {
        await api.post("/purchases/supplier", payload);
      }
      setForm(blankSupplier);
      setEditingId(null);
      loadSuppliers(search).catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to save supplier.");
    }
  };

  const editSupplier = (supplier) => {
    setForm({
      supid: supplier.supid,
      suplier: supplier.suplier,
      company: supplier.company || "",
      phone: supplier.phone || "",
      gst: supplier.gst || "",
      address1: supplier.address1 || "",
      balance: supplier.balance || 0,
      credit_limit: supplier.credit_limit || 0,
    });
    setEditingId(supplier.supid);
  };

  const deleteSupplier = async (supplierId) => {
    if (!confirm(`Delete supplier ${supplierId}?`)) {
      return;
    }
    try {
      await api.delete(`/purchases/supplier/${supplierId}`);
      if (editingId === supplierId) {
        setForm(blankSupplier);
        setEditingId(null);
      }
      loadSuppliers(search).catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete supplier.");
    }
  };

  return (
    <ModuleShell moduleKey="suppliers" title="Supplier Master" onRefresh={() => loadSuppliers(search).catch(console.error)}>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-3 xl:col-span-1">
          <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Supplier Form</h2>
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-500">
              Supplier ID
              <input
                value={form.supid}
                onChange={(event) => setForm((prev) => ({ ...prev, supid: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-500">
              Name
              <input
                value={form.suplier}
                onChange={(event) => setForm((prev) => ({ ...prev, suplier: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-500">
              Company
              <input
                value={form.company}
                onChange={(event) => setForm((prev) => ({ ...prev, company: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-500">
              Phone
              <input
                value={form.phone}
                onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-500">
              GSTIN
              <input
                value={form.gst}
                onChange={(event) => setForm((prev) => ({ ...prev, gst: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-500">
              Address
              <textarea
                rows={2}
                value={form.address1}
                onChange={(event) => setForm((prev) => ({ ...prev, address1: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold text-slate-500">
                Opening Balance
                <input
                  type="number"
                  value={form.balance}
                  onChange={(event) => setForm((prev) => ({ ...prev, balance: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-500">
                Credit Limit
                <input
                  type="number"
                  value={form.credit_limit}
                  onChange={(event) => setForm((prev) => ({ ...prev, credit_limit: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={saveSupplier}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 py-2 text-sm font-bold text-white hover:bg-blue-800"
            >
              <Save size={15} /> {editingId ? "Update Supplier" : "Save Supplier"}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3 xl:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wide text-slate-600">Suppliers</h2>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              placeholder="Search supplier"
            />
          </div>

          <div className="overflow-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="pb-2">ID</th>
                  <th className="pb-2">Name</th>
                  <th className="pb-2">Company</th>
                  <th className="pb-2">Phone</th>
                  <th className="pb-2">Balance</th>
                  <th className="pb-2">Credit Limit</th>
                  <th className="pb-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((supplier) => (
                  <tr key={supplier.supid} className="border-b border-slate-100">
                    <td className="py-2 font-semibold">{supplier.supid}</td>
                    <td className="py-2">{supplier.suplier}</td>
                    <td className="py-2">{supplier.company || "-"}</td>
                    <td className="py-2">{supplier.phone || "-"}</td>
                    <td className="py-2">{formatCurrency(supplier.balance)}</td>
                    <td className="py-2">{formatCurrency(supplier.credit_limit)}</td>
                    <td className="py-2">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => editSupplier(supplier)}
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-slate-700"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSupplier(supplier.supid)}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                        >
                          <Trash2 size={12} className="inline" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      No suppliers found.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ModuleShell>
  );
}
