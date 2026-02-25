import { useEffect, useMemo, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";

import api from "../api";
import ModuleShell from "../components/ModuleShell";
import { formatCurrency, todayIso } from "../utils/format";

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function ExpensesModule() {
  const [categories, setCategories] = useState([]);
  const [banks, setBanks] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [newCategory, setNewCategory] = useState("");

  const [form, setForm] = useState({
    date: todayIso(),
    category_id: "",
    amount: 0,
    description: "",
    payment_mode: "CASH",
    bank_id: "",
  });

  const loadData = async () => {
    const [categoriesRes, banksRes, expensesRes] = await Promise.all([
      api.get("/expenses/category"),
      api.get("/setup/banks"),
      api.get("/expenses"),
    ]);

    setCategories(categoriesRes.data);
    setBanks(banksRes.data);
    setExpenses(expensesRes.data);
  };

  useEffect(() => {
    loadData().catch((error) => {
      console.error(error);
      alert("Failed to load expense module data.");
    });
  }, []);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories],
  );

  const addCategory = async () => {
    if (!newCategory.trim()) {
      return;
    }
    try {
      await api.post("/expenses/category", { name: newCategory.trim() });
      setNewCategory("");
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to create category.");
    }
  };

  const saveExpense = async () => {
    if (!form.category_id || toNumber(form.amount) <= 0) {
      alert("Category and amount are required.");
      return;
    }

    const payload = {
      date: form.date,
      category_id: Number(form.category_id),
      amount: toNumber(form.amount),
      description: form.description,
      payment_mode: form.payment_mode,
      bank_id: form.payment_mode === "BANK" ? Number(form.bank_id || 0) || null : null,
      staff_name: localStorage.getItem("username") || "SYSTEM",
    };

    try {
      await api.post("/expenses", payload);
      setForm({ date: todayIso(), category_id: "", amount: 0, description: "", payment_mode: "CASH", bank_id: "" });
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to save expense.");
    }
  };

  const deleteExpense = async (expenseId) => {
    if (!confirm(`Delete expense #${expenseId}?`)) {
      return;
    }
    try {
      await api.delete(`/expenses/${expenseId}`);
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete expense.");
    }
  };

  return (
    <ModuleShell moduleKey="expenses" title="Expense Management" onRefresh={() => loadData().catch(console.error)}>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-1">
          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Expense Category</h2>
            <div className="flex gap-2">
              <input
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                placeholder="Category name"
              />
              <button
                type="button"
                onClick={addCategory}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">New Expense</h2>
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-500">
                Date
                <input
                  type="date"
                  value={form.date}
                  onChange={(event) => setForm((prev) => ({ ...prev, date: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-500">
                Category
                <select
                  value={form.category_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, category_id: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                >
                  <option value="">Select Category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-500">
                Amount
                <input
                  type="number"
                  value={form.amount}
                  onChange={(event) => setForm((prev) => ({ ...prev, amount: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-500">
                Payment Mode
                <select
                  value={form.payment_mode}
                  onChange={(event) => setForm((prev) => ({ ...prev, payment_mode: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                >
                  <option value="CASH">Cash</option>
                  <option value="BANK">Bank</option>
                </select>
              </label>

              {form.payment_mode === "BANK" ? (
                <label className="block text-xs font-semibold text-slate-500">
                  Bank
                  <select
                    value={form.bank_id}
                    onChange={(event) => setForm((prev) => ({ ...prev, bank_id: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                  >
                    <option value="">Select Bank</option>
                    {banks.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.bank_name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <label className="block text-xs font-semibold text-slate-500">
                Description
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>

              <button
                type="button"
                onClick={saveExpense}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 py-2 text-sm font-bold text-white hover:bg-blue-800"
              >
                <Save size={15} /> Save Expense
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3 xl:col-span-2">
          <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Expense Register</h2>
          <div className="overflow-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="pb-2">Date</th>
                  <th className="pb-2">Category</th>
                  <th className="pb-2">Description</th>
                  <th className="pb-2">Mode</th>
                  <th className="pb-2">Amount</th>
                  <th className="pb-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense) => (
                  <tr key={expense.id} className="border-b border-slate-100">
                    <td className="py-2">{expense.date}</td>
                    <td className="py-2">{categoryMap[expense.category_id] || expense.category_id}</td>
                    <td className="py-2">{expense.description || "-"}</td>
                    <td className="py-2">{expense.payment_mode}</td>
                    <td className="py-2 font-semibold">{formatCurrency(expense.amount)}</td>
                    <td className="py-2">
                      <button
                        type="button"
                        onClick={() => deleteExpense(expense.id)}
                        className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                      >
                        <Trash2 size={12} className="inline" /> Delete
                      </button>
                    </td>
                  </tr>
                ))}

                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      No expense entries found.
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
