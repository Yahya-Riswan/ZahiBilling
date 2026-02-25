import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Receipt, Trash2 } from "lucide-react";

import api from "../api";
import Modal from "../components/Modal";
import ModuleShell from "../components/ModuleShell";
import { formatCurrency, formatDate } from "../utils/format";

const newBillNo = () => `P-${Date.now()}`;

const emptyForm = () => ({
  bill_no: newBillNo(),
  supid: "",
  cash_paid: "",
  bank_paid: "",
  bank_id: "",
});

const emptyEntry = () => ({ query: "", qty: 1, rate: "" });

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalize = (value) => String(value || "").trim().toUpperCase();

function parseQuickQuery(query) {
  const raw = String(query || "").trim();
  if (!raw) {
    return { term: "", qty: 1 };
  }

  const starParts = raw.split("*");
  if (starParts.length === 2) {
    return { term: starParts[0].trim(), qty: Math.max(1, toNumber(starParts[1]) || 1) };
  }

  const spaceParts = raw.split(" ");
  if (spaceParts.length > 1) {
    const qty = toNumber(spaceParts[spaceParts.length - 1]);
    if (qty > 0) {
      return { term: spaceParts.slice(0, -1).join(" ").trim(), qty };
    }
  }

  return { term: raw, qty: 1 };
}

export default function PurchaseModule() {
  const [suppliers, setSuppliers] = useState([]);
  const [items, setItems] = useState([]);
  const [banks, setBanks] = useState([]);
  const [bills, setBills] = useState([]);

  const [openCreate, setOpenCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [entry, setEntry] = useState(emptyEntry);
  const [lines, setLines] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  const searchInputRef = useRef(null);

  const loadData = async () => {
    const errors = [];

    const suppliersRes = await api.get("/purchases/supplier").catch((error) => {
      errors.push(error);
      return { data: [] };
    });

    const itemsRes = await api.get("/inventory", { params: { limit: 1000 } }).catch((error) => {
      errors.push(error);
      return { data: [] };
    });

    const banksRes = await api.get("/setup/banks").catch(async (error) => {
      if (error?.response?.status === 404) {
        return api.get("/banks");
      }
      errors.push(error);
      return { data: [] };
    });

    const billsRes = await api.get("/purchases/inward").catch((error) => {
      errors.push(error);
      return { data: [] };
    });

    setSuppliers(suppliersRes.data || []);
    setItems(itemsRes.data || []);
    setBanks(banksRes.data || []);
    setBills(billsRes.data || []);

    if (errors.length > 0) {
      const message = errors
        .map((error) => {
          const status = error?.response?.status || "NO_STATUS";
          const url = error?.config?.url || "unknown-url";
          const detail = error?.response?.data?.detail || error?.message || "request failed";
          return `${status} ${url} (${detail})`;
        })
        .join(" | ");
      throw new Error(message);
    }
  };

  useEffect(() => {
    loadData().catch((error) => {
      console.error(error);
      alert(`Failed to load purchase module data: ${error?.message || "unknown error"}`);
    });
  }, []);

  useEffect(() => {
    if (openCreate) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [openCreate]);

  const supplierById = useMemo(
    () => new Map(suppliers.map((supplier) => [String(supplier.supid), supplier])),
    [suppliers],
  );

  const summary = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    let todaysTotal = 0;
    let pendingCredits = 0;

    for (const bill of bills) {
      const dateKey = bill?.date ? new Date(bill.date).toISOString().slice(0, 10) : "";
      if (dateKey === todayKey) {
        todaysTotal += toNumber(bill.total_amount);
      }
      if (toNumber(bill.credit_balance) > 0) {
        pendingCredits += 1;
      }
    }

    return { todaysTotal, pendingCredits };
  }, [bills]);

  const parsedEntry = useMemo(() => parseQuickQuery(entry.query), [entry.query]);

  const quickSuggestions = useMemo(() => {
    const key = normalize(parsedEntry.term);
    if (!key) {
      return [];
    }

    return items
      .map((item) => {
        const code = normalize(item.item_code);
        const name = normalize(item.item_name);

        if (code === key) {
          return { score: 100, item };
        }
        if (code.startsWith(key)) {
          return { score: 90, item };
        }
        if (name.startsWith(key)) {
          return { score: 80, item };
        }
        return null;
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score || normalize(a.item.item_name).localeCompare(normalize(b.item.item_name)))
      .slice(0, 8)
      .map((row) => row.item);
  }, [items, parsedEntry.term]);

  const selectedSupplier = supplierById.get(String(form.supid || ""));

  const totals = useMemo(() => {
    const subtotal = lines.reduce((sum, line) => sum + toNumber(line.qty) * toNumber(line.rate), 0);
    const cashPaid = Math.max(0, toNumber(form.cash_paid));
    const bankPaid = Math.max(0, toNumber(form.bank_paid));
    const paidTotal = cashPaid + bankPaid;
    const creditBalance = Math.max(0, subtotal - paidTotal);
    const openingBalance = toNumber(selectedSupplier?.balance);
    const closingBalance = openingBalance + creditBalance;

    return {
      subtotal,
      cashPaid,
      bankPaid,
      paidTotal,
      creditBalance,
      openingBalance,
      closingBalance,
    };
  }, [lines, form, selectedSupplier]);

  const addLineFromItem = (item) => {
    const qty = Math.max(1, toNumber(entry.qty || parsedEntry.qty || 1));
    const enteredRate = toNumber(entry.rate);
    const rate = enteredRate > 0 ? enteredRate : toNumber(item.price);

    setLines((prev) => [
      ...prev,
      {
        item_code: item.item_code,
        item_name: item.item_name,
        qty,
        rate,
        stock: toNumber(item.stock),
        unit: item.unit || "PCS",
        tax: toNumber(item.tax),
        brand: item.brand || "",
        batch: item.batch || "",
        exp_date: item.exp_date || "",
        last_purchase: toNumber(item.price),
        mrp: toNumber(item.retial_prcie),
      },
    ]);

    setEntry(emptyEntry());
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  const addFromQuickEntry = () => {
    if (!parsedEntry.term) {
      return;
    }

    const normalizedTerm = normalize(parsedEntry.term);
    const exact = items.find(
      (item) => normalize(item.item_code) === normalizedTerm || normalize(item.item_name) === normalizedTerm,
    );

    if (exact) {
      addLineFromItem(exact);
      return;
    }

    const first = quickSuggestions[0];
    if (first) {
      addLineFromItem(first);
      return;
    }

    alert("No item found. Start typing the correct item code or item name.");
  };

  const updateLine = (index, patch) => {
    setLines((prev) => prev.map((line, current) => (current === index ? { ...line, ...patch } : line)));
  };

  const removeLine = (index) => {
    setLines((prev) => prev.filter((_, current) => current !== index));
  };

  const validLines = useMemo(
    () => lines.filter((line) => line.item_code && toNumber(line.qty) > 0 && toNumber(line.rate) >= 0),
    [lines],
  );

  const resetEntryForm = () => {
    setForm(emptyForm());
    setEntry(emptyEntry());
    setLines([]);
  };

  const saveBill = async (event) => {
    if (event) {
      event.preventDefault();
    }

    if (!form.bill_no.trim()) {
      alert("Bill number is required.");
      return;
    }

    if (!form.supid) {
      alert("Supplier is required.");
      return;
    }

    if (validLines.length === 0) {
      alert("Add at least one item.");
      return;
    }

    if (totals.paidTotal > totals.subtotal + 0.001) {
      alert("Paid amount cannot exceed bill total.");
      return;
    }

    if (totals.bankPaid > 0 && !form.bank_id) {
      alert("Select bank when bank payment is entered.");
      return;
    }

    const payload = {
      bill_no: form.bill_no.trim(),
      supid: form.supid,
      cash_paid: Number(totals.cashPaid.toFixed(2)),
      bank_paid: Number(totals.bankPaid.toFixed(2)),
      bank_id: form.bank_id ? Number(form.bank_id) : null,
      staff_name: localStorage.getItem("username") || "SYSTEM",
      total_amount: Number(totals.subtotal.toFixed(2)),
      items: validLines.map((line) => ({
        item_code: line.item_code,
        qty: Number(toNumber(line.qty).toFixed(3)),
        rate: Number(toNumber(line.rate).toFixed(2)),
        total: Number((toNumber(line.qty) * toNumber(line.rate)).toFixed(2)),
      })),
    };

    try {
      setIsSaving(true);
      await api.post("/purchases/inward", payload);
      resetEntryForm();
      setOpenCreate(false);
      await loadData();
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to save purchase bill.");
    } finally {
      setIsSaving(false);
    }
  };

  const deleteBill = async (billId) => {
    if (!confirm(`Delete purchase bill #${billId}?`)) {
      return;
    }

    try {
      await api.delete(`/purchases/inward/${billId}`);
      await loadData();
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete purchase bill.");
    }
  };

  return (
    <ModuleShell moduleKey="purchase" title="Purchase Terminal" onRefresh={() => loadData().catch(console.error)}>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <div className="xl:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wide text-slate-600">Recent Purchase Bills</h2>
            <button
              type="button"
              onClick={() => setOpenCreate(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-black"
            >
              <Plus size={16} /> Create New Purchase
            </button>
          </div>

          <div className="overflow-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-slate-100">
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2">Bill</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Supplier</th>
                  <th className="px-3 py-2">Total</th>
                  <th className="px-3 py-2">Due</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => {
                  const supplier = bill.supid ? supplierById.get(String(bill.supid)) : null;
                  return (
                    <tr key={bill.id} className="border-t border-slate-200">
                      <td className="px-3 py-2">
                        <p className="font-semibold">{bill.bill_no}</p>
                        <p className="text-xs text-slate-500">Token {bill.token_code || "-"}</p>
                      </td>
                      <td className="px-3 py-2">{formatDate(bill.date)}</td>
                      <td className="px-3 py-2">
                        {supplier ? (
                          <>
                            <p className="font-semibold">{supplier.suplier}</p>
                            <p className="text-xs text-slate-500">{supplier.supid}</p>
                          </>
                        ) : (
                          <span className="text-slate-500">-</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-semibold">{formatCurrency(bill.total_amount)}</td>
                      <td className="px-3 py-2">{formatCurrency(bill.credit_balance)}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => deleteBill(bill.id)}
                          className="rounded bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                        >
                          <Trash2 size={12} className="inline" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {bills.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-10 text-center text-slate-400">
                      No purchase bills yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="mb-3 text-xs font-black uppercase tracking-wide text-slate-500">Quick Summary</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Today Total</span>
                <span className="font-black text-slate-900">{formatCurrency(summary.todaysTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Bills</span>
                <span className="font-black text-slate-900">{bills.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Credit Pending</span>
                <span className="font-black text-amber-700">{summary.pendingCredits}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal open={openCreate} title="New Purchase Entry" onClose={() => setOpenCreate(false)} wide>
        <form onSubmit={saveBill} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-xl border bg-slate-50 p-4 md:grid-cols-3 xl:grid-cols-5">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Bill No
              <input
                value={form.bill_no}
                onChange={(event) => setForm((prev) => ({ ...prev, bill_no: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
              />
            </label>

            <label className="text-xs font-bold uppercase tracking-wide text-slate-500 md:col-span-2 xl:col-span-2">
              Supplier
              <select
                value={form.supid}
                onChange={(event) => setForm((prev) => ({ ...prev, supid: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
              >
                <option value="">Select supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.supid} value={supplier.supid}>
                    {supplier.suplier} ({supplier.supid})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Cash Paid
              <input
                type="number"
                min="0"
                value={form.cash_paid}
                onChange={(event) => setForm((prev) => ({ ...prev, cash_paid: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
              />
            </label>

            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Bank Paid
              <input
                type="number"
                min="0"
                value={form.bank_paid}
                onChange={(event) => setForm((prev) => ({ ...prev, bank_paid: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
              />
            </label>

            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Bank
              <select
                value={form.bank_id}
                onChange={(event) => setForm((prev) => ({ ...prev, bank_id: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
              >
                <option value="">Select bank</option>
                {banks.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.bank_name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="rounded-xl border p-4">
            <h2 className="mb-3 text-xs font-black uppercase tracking-wide text-slate-600">Fast Item Entry</h2>
            <p className="mb-3 text-xs text-slate-500">
              Item appears only when the typed value matches the start of item ID or item name.
            </p>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-6">
              <input
                ref={searchInputRef}
                value={entry.query}
                onChange={(event) => setEntry((prev) => ({ ...prev, query: event.target.value }))}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addFromQuickEntry();
                  }
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2 md:col-span-3"
                placeholder="Type item code or item name"
              />

              <input
                type="number"
                min="1"
                value={entry.qty}
                onChange={(event) => setEntry((prev) => ({ ...prev, qty: event.target.value }))}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
                placeholder="Qty"
              />

              <input
                type="number"
                min="0"
                value={entry.rate}
                onChange={(event) => setEntry((prev) => ({ ...prev, rate: event.target.value }))}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addFromQuickEntry();
                  }
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
                placeholder="Rate (optional)"
              />

              <button
                type="button"
                onClick={addFromQuickEntry}
                className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-bold text-white hover:bg-black"
              >
                Add Item
              </button>
            </div>

            {parsedEntry.term ? (
              quickSuggestions.length > 0 ? (
                <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                  {quickSuggestions.map((item) => (
                    <button
                      key={item.item_code}
                      type="button"
                      onClick={() => addLineFromItem(item)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left hover:border-slate-400 hover:bg-white"
                    >
                      <p className="text-sm font-semibold text-slate-800">{item.item_name}</p>
                      <p className="text-xs text-slate-500">
                        {item.item_code} | Stock {toNumber(item.stock)} {item.unit || "PCS"} | Last {" "}
                        {formatCurrency(item.price)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Tax {toNumber(item.tax)}% | Brand {item.brand || "-"} | Batch {item.batch || "-"}
                      </p>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs font-semibold text-amber-700">No matching item found for this start text.</p>
              )
            ) : (
              <p className="mt-3 text-xs text-slate-500">Start typing item ID or name to see matching items.</p>
            )}
          </div>

          <div className="max-h-[360px] overflow-auto rounded-xl border">
            <table className="w-full min-w-[980px] text-sm">
              <thead className="sticky top-0 bg-slate-100">
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2">Qty</th>
                  <th className="px-3 py-2">Rate</th>
                  <th className="px-3 py-2">Stock</th>
                  <th className="px-3 py-2">DB Details</th>
                  <th className="px-3 py-2">Total</th>
                  <th className="px-3 py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={`${line.item_code}-${index}`} className="border-t border-slate-200">
                    <td className="px-3 py-2">
                      <p className="font-semibold">{line.item_name}</p>
                      <p className="text-xs text-slate-500">{line.item_code}</p>
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min="0"
                        value={line.qty}
                        onChange={(event) => updateLine(index, { qty: toNumber(event.target.value) })}
                        className="w-20 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min="0"
                        value={line.rate}
                        onChange={(event) => updateLine(index, { rate: toNumber(event.target.value) })}
                        className="w-24 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="px-3 py-2">{line.stock}</td>
                    <td className="px-3 py-2 text-xs text-slate-600">
                      <p>
                        Unit: {line.unit} | Tax: {line.tax}%
                      </p>
                      <p>
                        Brand: {line.brand || "-"} | Batch: {line.batch || "-"}
                      </p>
                      <p>
                        Last: {formatCurrency(line.last_purchase)} | MRP: {formatCurrency(line.mrp)}
                      </p>
                    </td>
                    <td className="px-3 py-2 font-semibold">{formatCurrency(toNumber(line.qty) * toNumber(line.rate))}</td>
                    <td className="px-3 py-2">
                      <button
                        type="button"
                        onClick={() => removeLine(index)}
                        className="rounded bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                      >
                        <Trash2 size={12} className="inline" />
                      </button>
                    </td>
                  </tr>
                ))}
                {lines.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-10 text-center text-slate-400">
                      Add items to create purchase bill.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl bg-slate-900 p-4 text-white shadow-xl">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="border-r border-slate-700 pr-3">
                <p className="text-[10px] uppercase text-slate-400">Bill Total</p>
                <p className="text-lg font-bold">{formatCurrency(totals.subtotal)}</p>
              </div>
              <div className="border-r border-slate-700 pr-3">
                <p className="text-[10px] uppercase text-slate-400">Paid Total</p>
                <p className="text-lg font-bold">{formatCurrency(totals.paidTotal)}</p>
              </div>
              <div className="border-r border-slate-700 pr-3">
                <p className="text-[10px] uppercase text-slate-400">Current Due</p>
                <p className="text-lg font-bold text-amber-400">{formatCurrency(totals.creditBalance)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">Supplier Closing</p>
                <p className="text-2xl font-black text-amber-400">{formatCurrency(totals.closingBalance)}</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-300">
              Opening Supplier Balance: {formatCurrency(totals.openingBalance)}
            </p>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-xl bg-slate-900 py-4 text-lg font-black text-white transition-all hover:bg-black disabled:cursor-not-allowed disabled:opacity-70"
          >
            <span className="inline-flex items-center gap-2">
              <Receipt size={18} /> {isSaving ? "Saving..." : "Save Purchase Bill"}
            </span>
          </button>
        </form>
      </Modal>
    </ModuleShell>
  );
}

