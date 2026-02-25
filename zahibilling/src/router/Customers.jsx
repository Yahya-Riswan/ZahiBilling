import { useEffect, useState } from "react";
import { Save, Trash2 } from "lucide-react";

import api from "../api";
import ModuleShell from "../components/ModuleShell";
import { formatCurrency } from "../utils/format";

const blankCustomer = {
  cusid: "",
  custome: "",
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

export default function CustomersModule() {
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(blankCustomer);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");

  const loadCustomers = async (query = "") => {
    const response = await api.get("/sales/customer", { params: query ? { q: query } : {} });
    setCustomers(response.data);
  };

  useEffect(() => {
    loadCustomers().catch(console.error);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCustomers(search).catch(console.error);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const saveCustomer = async () => {
    if (!form.cusid || !form.custome) {
      alert("Customer ID and Name are required.");
      return;
    }

    const payload = {
      ...form,
      cusid: form.cusid.trim().toUpperCase(),
      balance: toNumber(form.balance),
      credit_limit: toNumber(form.credit_limit),
    };

    try {
      if (editingId) {
        await api.put(`/sales/customer/${editingId}`, payload);
      } else {
        await api.post("/sales/customer", payload);
      }
      setForm(blankCustomer);
      setEditingId(null);
      loadCustomers(search).catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to save customer.");
    }
  };

  const editCustomer = (customer) => {
    setForm({
      cusid: customer.cusid,
      custome: customer.custome,
      company: customer.company || "",
      phone: customer.phone || "",
      gst: customer.gst || "",
      address1: customer.address1 || "",
      balance: customer.balance || 0,
      credit_limit: customer.credit_limit || 0,
    });
    setEditingId(customer.cusid);
  };

  const deleteCustomer = async (customerId) => {
    if (!confirm(`Delete customer ${customerId}?`)) {
      return;
    }
    try {
      await api.delete(`/sales/customer/${customerId}`);
      if (editingId === customerId) {
        setForm(blankCustomer);
        setEditingId(null);
      }
      loadCustomers(search).catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete customer.");
    }
  };

  return (
    <ModuleShell moduleKey="customers" title="Customer Master" onRefresh={() => loadCustomers(search).catch(console.error)}>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-3 xl:col-span-1">
          <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Customer Form</h2>
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-500">
              Customer ID
              <input
                value={form.cusid}
                onChange={(event) => setForm((prev) => ({ ...prev, cusid: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-500">
              Name
              <input
                value={form.custome}
                onChange={(event) => setForm((prev) => ({ ...prev, custome: event.target.value }))}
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
              onClick={saveCustomer}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 py-2 text-sm font-bold text-white hover:bg-blue-800"
            >
              <Save size={15} /> {editingId ? "Update Customer" : "Save Customer"}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3 xl:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wide text-slate-600">Customers</h2>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              placeholder="Search customer"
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
                {customers.map((customer) => (
                  <tr key={customer.cusid} className="border-b border-slate-100">
                    <td className="py-2 font-semibold">{customer.cusid}</td>
                    <td className="py-2">{customer.custome}</td>
                    <td className="py-2">{customer.company || "-"}</td>
                    <td className="py-2">{customer.phone || "-"}</td>
                    <td className="py-2">{formatCurrency(customer.balance)}</td>
                    <td className="py-2">{formatCurrency(customer.credit_limit)}</td>
                    <td className="py-2">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => editCustomer(customer)}
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-slate-700"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCustomer(customer.cusid)}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                        >
                          <Trash2 size={12} className="inline" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      No customers found.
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
