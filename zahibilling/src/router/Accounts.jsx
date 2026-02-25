import { useEffect, useMemo, useState } from "react";
import { Receipt, Trash2 } from "lucide-react";

import api from "../api";
import ModuleShell from "../components/ModuleShell";
import { formatCurrency } from "../utils/format";

const newReceiptNo = () => `R-${Date.now()}`;

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function AccountsModule() {
  const [summary, setSummary] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [banks, setBanks] = useState([]);
  const [receipts, setReceipts] = useState([]);

  const [receiptForm, setReceiptForm] = useState({
    receipt_no: newReceiptNo(),
    cusid: "",
    amount_received: 0,
    payment_mode: "CASH",
    bank_id: "",
  });

  const loadData = async () => {
    const [summaryRes, customersRes, suppliersRes, banksRes, receiptsRes] = await Promise.all([
      api.get("/accounts/summary"),
      api.get("/sales/customer"),
      api.get("/purchases/supplier"),
      api.get("/setup/banks"),
      api.get("/accounts/receipt"),
    ]);

    setSummary(summaryRes.data);
    setCustomers(customersRes.data);
    setSuppliers(suppliersRes.data);
    setBanks(banksRes.data);
    setReceipts(receiptsRes.data);
  };

  useEffect(() => {
    loadData().catch((error) => {
      console.error(error);
      alert("Failed to load accounts module data.");
    });
  }, []);

  const customerDueList = useMemo(
    () => [...customers].filter((customer) => customer.balance > 0).sort((a, b) => b.balance - a.balance),
    [customers],
  );

  const supplierDueList = useMemo(
    () => [...suppliers].filter((supplier) => supplier.balance > 0).sort((a, b) => b.balance - a.balance),
    [suppliers],
  );

  const saveReceipt = async () => {
    if (!receiptForm.cusid || toNumber(receiptForm.amount_received) <= 0) {
      alert("Customer and amount are required for receipt.");
      return;
    }

    const payload = {
      receipt_no: receiptForm.receipt_no,
      cusid: receiptForm.cusid,
      amount_received: toNumber(receiptForm.amount_received),
      payment_mode: receiptForm.payment_mode,
      bank_id: receiptForm.payment_mode === "BANK" ? Number(receiptForm.bank_id || 0) || null : null,
      staff_name: localStorage.getItem("username") || "SYSTEM",
    };

    try {
      await api.post("/accounts/receipt", payload);
      setReceiptForm({
        receipt_no: newReceiptNo(),
        cusid: "",
        amount_received: 0,
        payment_mode: "CASH",
        bank_id: "",
      });
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to save receipt.");
    }
  };

  const deleteReceipt = async (receiptId) => {
    if (!confirm(`Delete receipt #${receiptId}?`)) {
      return;
    }
    try {
      await api.delete(`/accounts/receipt/${receiptId}`);
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete receipt.");
    }
  };

  return (
    <ModuleShell moduleKey="accounts" title="Accounts & Ledger" onRefresh={() => loadData().catch(console.error)}>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-1">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Receivable</p>
              <p className="text-xl font-black text-slate-900">{formatCurrency(summary?.accounts_receivable)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Payable</p>
              <p className="text-xl font-black text-slate-900">{formatCurrency(summary?.accounts_payable)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Bank Balance</p>
              <p className="text-xl font-black text-slate-900">{formatCurrency(summary?.total_bank_balance)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Add Receipt</h2>
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-500">
                Receipt No
                <input
                  value={receiptForm.receipt_no}
                  onChange={(event) => setReceiptForm((prev) => ({ ...prev, receipt_no: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-500">
                Customer
                <select
                  value={receiptForm.cusid}
                  onChange={(event) => setReceiptForm((prev) => ({ ...prev, cusid: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                >
                  <option value="">Select Customer</option>
                  {customers.map((customer) => (
                    <option key={customer.cusid} value={customer.cusid}>
                      {customer.custome} ({customer.cusid})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-500">
                Amount
                <input
                  type="number"
                  value={receiptForm.amount_received}
                  onChange={(event) => setReceiptForm((prev) => ({ ...prev, amount_received: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-500">
                Payment Mode
                <select
                  value={receiptForm.payment_mode}
                  onChange={(event) => setReceiptForm((prev) => ({ ...prev, payment_mode: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                >
                  <option value="CASH">Cash</option>
                  <option value="BANK">Bank</option>
                </select>
              </label>

              {receiptForm.payment_mode === "BANK" ? (
                <label className="block text-xs font-semibold text-slate-500">
                  Bank
                  <select
                    value={receiptForm.bank_id}
                    onChange={(event) => setReceiptForm((prev) => ({ ...prev, bank_id: event.target.value }))}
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

              <button
                type="button"
                onClick={saveReceipt}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 py-2 text-sm font-bold text-white hover:bg-blue-800"
              >
                <Receipt size={15} /> Save Receipt
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4 xl:col-span-2">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-3">
              <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Top Customer Dues</h2>
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="pb-2">Customer</th>
                      <th className="pb-2">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customerDueList.slice(0, 20).map((customer) => (
                      <tr key={customer.cusid} className="border-b border-slate-100">
                        <td className="py-2">{customer.custome}</td>
                        <td className="py-2 font-semibold">{formatCurrency(customer.balance)}</td>
                      </tr>
                    ))}
                    {customerDueList.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="py-6 text-center text-slate-400">
                          No outstanding receivables.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3">
              <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Top Supplier Dues</h2>
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                      <th className="pb-2">Supplier</th>
                      <th className="pb-2">Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {supplierDueList.slice(0, 20).map((supplier) => (
                      <tr key={supplier.supid} className="border-b border-slate-100">
                        <td className="py-2">{supplier.suplier}</td>
                        <td className="py-2 font-semibold">{formatCurrency(supplier.balance)}</td>
                      </tr>
                    ))}
                    {supplierDueList.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="py-6 text-center text-slate-400">
                          No outstanding payables.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Receipts Register</h2>
            <div className="overflow-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2">Receipt No</th>
                    <th className="pb-2">Customer</th>
                    <th className="pb-2">Date</th>
                    <th className="pb-2">Mode</th>
                    <th className="pb-2">Amount</th>
                    <th className="pb-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {receipts.map((receipt) => (
                    <tr key={receipt.id} className="border-b border-slate-100">
                      <td className="py-2 font-semibold">{receipt.receipt_no}</td>
                      <td className="py-2">{receipt.cusid}</td>
                      <td className="py-2">{receipt.date}</td>
                      <td className="py-2">{receipt.payment_mode}</td>
                      <td className="py-2 font-semibold">{formatCurrency(receipt.amount_received)}</td>
                      <td className="py-2">
                        <button
                          type="button"
                          onClick={() => deleteReceipt(receipt.id)}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                        >
                          <Trash2 size={12} className="inline" /> Delete
                        </button>
                      </td>
                    </tr>
                  ))}

                  {receipts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        No receipts available.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </ModuleShell>
  );
}
