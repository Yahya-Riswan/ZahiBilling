import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Printer, Receipt, Trash2 } from "lucide-react";

import api from "../api";
import Modal from "../components/Modal";
import ModuleShell from "../components/ModuleShell";
import { printReceipt } from "../desktop/windows";
import { formatCurrency, formatDate } from "../utils/format";

const newInvoiceNo = () => `S-${Date.now()}`;

const emptyForm = () => ({
  inv_no: newInvoiceNo(),
  cusid: "",
  discount: "",
  cash_paid: "",
  bank_paid: "",
  bank_id: "",
  is_credit_sale: false,
});

const emptyEntry = () => ({ query: "", qty: 1, rate: "" });

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalize = (value) => String(value || "").trim().toUpperCase();

const pickSaleRate = (item) => {
  const retail = toNumber(item?.retial_prcie);
  const net = toNumber(item?.net_price);
  const base = toNumber(item?.price);
  if (retail > 0) {
    return retail;
  }
  if (net > 0) {
    return net;
  }
  return base;
};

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

export default function SalesModule({ popupOnly = false }) {
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [banks, setBanks] = useState([]);
  const [bills, setBills] = useState([]);
  const [pendingBills, setPendingBills] = useState([]);
  const [company, setCompany] = useState(null);

  const [openCreate, setOpenCreate] = useState(popupOnly);
  const [form, setForm] = useState(emptyForm);
  const [entry, setEntry] = useState(emptyEntry);
  const [lines, setLines] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  const searchInputRef = useRef(null);

  const loadData = async () => {
    const errors = [];

    const customersRes = await api.get("/sales/customer").catch((error) => {
      errors.push(error);
      return { data: [] };
    });

    const itemsRes = await api.get("/inventory", { params: { limit: 1000 } }).catch((error) => {
      errors.push(error);
      return { data: [] };
    });

    const banksRes = await api.get("/setup/banks").catch((error) => {
      errors.push(error);
      return { data: [] };
    });

    const billsRes = await api.get("/sales/bill").catch((error) => {
      errors.push(error);
      return { data: [] };
    });

    const pendingRes = await api.get("/sales/cash-counter/pending").catch((error) => {
      errors.push(error);
      return { data: [] };
    });

    const companyRes = await api.get("/setup/company").catch(() => ({ data: null }));

    setCustomers(customersRes.data || []);
    setItems(itemsRes.data || []);
    setBanks(banksRes.data || []);
    setBills(billsRes.data || []);
    setPendingBills(pendingRes.data || []);
    setCompany(companyRes.data || null);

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
      alert(`Failed to load sales module data: ${error?.message || "unknown error"}`);
    });
  }, []);

  useEffect(() => {
    if (openCreate) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [openCreate]);

  const customerById = useMemo(
    () => new Map(customers.map((customer) => [String(customer.cusid), customer])),
    [customers],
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

  const selectedCustomer = customerById.get(String(form.cusid || ""));

  const saleTotals = useMemo(() => {
    const subtotal = lines.reduce((sum, line) => sum + toNumber(line.qty) * toNumber(line.unit_rate), 0);
    const discount = Math.max(0, toNumber(form.discount));
    const invoiceTotal = Math.max(0, subtotal - discount);
    const cashPaid = Math.max(0, toNumber(form.cash_paid));
    const bankPaid = Math.max(0, toNumber(form.bank_paid));
    const paidTotal = cashPaid + bankPaid;
    const creditBalance = Math.max(0, invoiceTotal - paidTotal);
    const openingBalance = toNumber(selectedCustomer?.balance);
    const closingBalance = openingBalance + (form.is_credit_sale ? creditBalance : 0);

    return {
      subtotal,
      discount,
      invoiceTotal,
      cashPaid,
      bankPaid,
      paidTotal,
      creditBalance,
      openingBalance,
      closingBalance,
    };
  }, [lines, form, selectedCustomer]);

  const addLineFromItem = (item) => {
    const qty = Math.max(1, toNumber(entry.qty || parsedEntry.qty || 1));
    const enteredRate = toNumber(entry.rate);
    const unitRate = enteredRate > 0 ? enteredRate : pickSaleRate(item);

    setLines((prev) => [
      ...prev,
      {
        item_code: item.item_code,
        item_name: item.item_name,
        qty,
        unit_rate: unitRate,
        stock: toNumber(item.stock),
        unit: item.unit || "PCS",
        tax: toNumber(item.tax),
        brand: item.brand || "",
        batch: item.batch || "",
        exp_date: item.exp_date || "",
        mrp: toNumber(item.retial_prcie),
        wholesale_price: toNumber(item.wholsale_price),
        case_price: toNumber(item.case_price),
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
    () => lines.filter((line) => line.item_code && toNumber(line.qty) > 0 && toNumber(line.unit_rate) >= 0),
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

    if (!form.inv_no.trim()) {
      alert("Invoice number is required.");
      return;
    }

    if (validLines.length === 0) {
      alert("Add at least one item.");
      return;
    }

    if (saleTotals.paidTotal > saleTotals.invoiceTotal + 0.001) {
      alert("Paid amount cannot exceed invoice total.");
      return;
    }

    if (saleTotals.bankPaid > 0 && !form.bank_id) {
      alert("Select bank when bank payment is entered.");
      return;
    }

    if (form.is_credit_sale && !form.cusid) {
      alert("Select a customer for credit sale.");
      return;
    }

    const payload = {
      inv_no: form.inv_no.trim(),
      cusid: form.cusid || null,
      staff_name: localStorage.getItem("username") || "SYSTEM",
      total_amount: Number(saleTotals.invoiceTotal.toFixed(2)),
      cash_paid: Number(saleTotals.cashPaid.toFixed(2)),
      bank_paid: Number(saleTotals.bankPaid.toFixed(2)),
      bank_id: form.bank_id ? Number(form.bank_id) : null,
      is_credit_sale: Boolean(form.is_credit_sale),
      items: validLines.map((line) => ({
        item_code: line.item_code,
        item_name: line.item_name,
        qty: Number(toNumber(line.qty).toFixed(3)),
        unit_rate: Number(toNumber(line.unit_rate).toFixed(2)),
        total: Number((toNumber(line.qty) * toNumber(line.unit_rate)).toFixed(2)),
      })),
    };

    try {
      setIsSaving(true);
      const created = await api.post("/sales/bill", payload);

      await printReceipt({
        type: "SALE",
        company,
        bill: {
          id: created?.data?.bill_id,
          inv_no: payload.inv_no,
          date: new Date().toISOString(),
          token: created?.data?.token,
          customer: selectedCustomer?.custome || "WALK-IN",
          customer_id: selectedCustomer?.cusid || "",
        },
        totals: {
          subtotal: saleTotals.subtotal,
          discount: saleTotals.discount,
          grand_total: saleTotals.invoiceTotal,
          cash_paid: saleTotals.cashPaid,
          bank_paid: saleTotals.bankPaid,
          credit_balance: saleTotals.creditBalance,
        },
        lines: payload.items,
      }).catch(() => false);

      resetEntryForm();
      setOpenCreate(false);
      await loadData();
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to save sale bill.");
    } finally {
      setIsSaving(false);
    }
  };

  const deleteBill = async (billId) => {
    if (!confirm(`Delete sale bill #${billId}?`)) {
      return;
    }

    try {
      await api.delete(`/sales/bill/${billId}`);
      await loadData();
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete sale bill.");
    }
  };

  const printExistingBill = async (billId) => {
    try {
      const response = await api.get(`/sales/bill/${billId}`);
      const bill = response?.data?.bill;
      const detailItems = response?.data?.items || [];
      const customer = bill?.cusid ? customerById.get(String(bill.cusid)) : null;

      await printReceipt({
        type: "SALE",
        company,
        bill: {
          id: bill?.id,
          inv_no: bill?.inv_no,
          date: bill?.date,
          token: bill?.token_code,
          customer: customer?.custome || "WALK-IN",
          customer_id: customer?.cusid || "",
        },
        totals: {
          grand_total: toNumber(bill?.total_amount),
          cash_paid: toNumber(bill?.cash_paid),
          bank_paid: toNumber(bill?.bank_paid),
          credit_balance: toNumber(bill?.credit_balance),
        },
        lines: detailItems,
      });
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to print receipt.");
    }
  };

  return (
    <ModuleShell moduleKey="sales" title="Sales Terminal" onRefresh={() => loadData().catch(console.error)}>
      <section className="mb-4 rounded-xl border-2 border-dashed border-amber-200 bg-amber-50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black uppercase tracking-wide text-amber-800">Cash Counter Pending Tokens</h3>
            <p className="text-xs text-amber-700">Bills with pending amount and no customer assignment.</p>
          </div>
          <p className="rounded-lg bg-amber-200 px-3 py-1 text-xs font-black text-amber-900">{pendingBills.length} Pending</p>
        </div>

        {pendingBills.length > 0 ? (
          <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
            {pendingBills.slice(0, 6).map((bill) => (
              <div key={bill.id} className="rounded-lg border border-amber-200 bg-white p-3">
                <p className="text-sm font-black text-slate-900">{bill.inv_no}</p>
                <p className="text-xs text-slate-500">Token {bill.token_code || "-"}</p>
                <p className="mt-1 text-xs font-semibold text-amber-800">
                  Due {formatCurrency(toNumber(bill.credit_balance))}
                </p>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <div className="xl:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wide text-slate-600">Recent Sales Invoices</h2>
            <button
              type="button"
              onClick={() => setOpenCreate(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-black"
            >
              <Plus size={16} /> Create New Sale
            </button>
          </div>

          <div className="overflow-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-slate-100">
                <tr className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2">Invoice</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2">Total</th>
                  <th className="px-3 py-2">Due</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bills.map((bill) => {
                  const customer = bill.cusid ? customerById.get(String(bill.cusid)) : null;
                  return (
                    <tr key={bill.id} className="border-t border-slate-200">
                      <td className="px-3 py-2">
                        <p className="font-semibold">{bill.inv_no}</p>
                        <p className="text-xs text-slate-500">Token {bill.token_code || "-"}</p>
                      </td>
                      <td className="px-3 py-2">{formatDate(bill.date)}</td>
                      <td className="px-3 py-2">
                        {customer ? (
                          <>
                            <p className="font-semibold">{customer.custome}</p>
                            <p className="text-xs text-slate-500">{customer.cusid}</p>
                          </>
                        ) : (
                          <span className="text-slate-500">Walk-in</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-semibold">{formatCurrency(bill.total_amount)}</td>
                      <td className="px-3 py-2">{formatCurrency(bill.credit_balance)}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => printExistingBill(bill.id)}
                            className="rounded bg-sky-600 px-2 py-1 text-xs font-bold text-white"
                          >
                            <Printer size={12} className="inline" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBill(bill.id)}
                            className="rounded bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                          >
                            <Trash2 size={12} className="inline" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {bills.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-10 text-center text-slate-400">
                      No sales invoices yet.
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
                <span>Total Invoices</span>
                <span className="font-black text-slate-900">{bills.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Credit Pending</span>
                <span className="font-black text-amber-700">{summary.pendingCredits}</span>
              </div>
              <div className="flex justify-between">
                <span>Cash Counter Queue</span>
                <span className="font-black text-amber-700">{pendingBills.length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal open={openCreate} title="New Sale Entry" onClose={() => setOpenCreate(false)} wide fullscreen={popupOnly}>
        <form onSubmit={saveBill} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-xl border bg-slate-50 p-4 md:grid-cols-3 xl:grid-cols-6">
            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Invoice No
              <input
                value={form.inv_no}
                onChange={(event) => setForm((prev) => ({ ...prev, inv_no: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
              />
            </label>

            <label className="text-xs font-bold uppercase tracking-wide text-slate-500 md:col-span-2 xl:col-span-2">
              Customer
              <select
                value={form.cusid}
                onChange={(event) => setForm((prev) => ({ ...prev, cusid: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
              >
                <option value="">Walk-in Customer</option>
                {customers.map((customer) => (
                  <option key={customer.cusid} value={customer.cusid}>
                    {customer.custome} ({customer.cusid})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-bold uppercase tracking-wide text-slate-500">
              Discount
              <input
                type="number"
                min="0"
                value={form.discount}
                onChange={(event) => setForm((prev) => ({ ...prev, discount: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-slate-500 focus:ring-2"
              />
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
                        {item.item_code} | Stock {toNumber(item.stock)} {item.unit || "PCS"} | MRP {" "}
                        {formatCurrency(item.retial_prcie)}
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
                        value={line.unit_rate}
                        onChange={(event) => updateLine(index, { unit_rate: toNumber(event.target.value) })}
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
                        MRP: {formatCurrency(line.mrp)} | WSP: {formatCurrency(line.wholesale_price)}
                      </p>
                    </td>
                    <td className="px-3 py-2 font-semibold">{formatCurrency(toNumber(line.qty) * toNumber(line.unit_rate))}</td>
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
                      Add items to create sale.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="rounded-2xl bg-slate-900 p-4 text-white shadow-xl">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="border-r border-slate-700 pr-3">
                <p className="text-[10px] uppercase text-slate-400">Subtotal</p>
                <p className="text-lg font-bold">{formatCurrency(saleTotals.subtotal)}</p>
              </div>
              <div className="border-r border-slate-700 pr-3">
                <p className="text-[10px] uppercase text-slate-400">Invoice Total</p>
                <p className="text-lg font-bold">{formatCurrency(saleTotals.invoiceTotal)}</p>
              </div>
              <div className="border-r border-slate-700 pr-3">
                <p className="text-[10px] uppercase text-slate-400">Paid Total</p>
                <p className="text-lg font-bold">{formatCurrency(saleTotals.paidTotal)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-slate-400">Credit Balance</p>
                <p className="text-2xl font-black text-amber-400">{formatCurrency(saleTotals.creditBalance)}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(form.is_credit_sale)}
                  onChange={(event) => setForm((prev) => ({ ...prev, is_credit_sale: event.target.checked }))}
                />
                Mark as customer credit sale
              </label>
              <p>
                Opening: {formatCurrency(saleTotals.openingBalance)} | Closing: {formatCurrency(saleTotals.closingBalance)}
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-xl bg-slate-900 py-4 text-lg font-black text-white transition-all hover:bg-black disabled:cursor-not-allowed disabled:opacity-70"
          >
            <span className="inline-flex items-center gap-2">
              <Receipt size={18} /> {isSaving ? "Saving..." : "Save & Print Thermal Receipt"}
            </span>
          </button>
        </form>
      </Modal>
    </ModuleShell>
  );
}

