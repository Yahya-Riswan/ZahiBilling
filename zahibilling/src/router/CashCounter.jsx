import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Search } from "lucide-react";

import api from "../api";
import ModuleShell from "../components/ModuleShell";
import { formatCurrency, formatDate } from "../utils/format";

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function CashCounterModule() {
  const [pendingBills, setPendingBills] = useState([]);
  const [tokenSearch, setTokenSearch] = useState("");
  const [selectedBillId, setSelectedBillId] = useState(null);
  const [selectedBillDetail, setSelectedBillDetail] = useState(null);

  const [payment, setPayment] = useState({
    payment_mode: "CASH",
    amount: "",
    bank_id: "",
    cusid: "",
    customer_name: "",
    customer_phone: "",
    customer_gst: "",
  });

  const [banks, setBanks] = useState([]);
  const [customers, setCustomers] = useState([]);

  const loadMasterData = async () => {
    const [banksRes, customersRes] = await Promise.all([api.get("/setup/banks"), api.get("/sales/customer")]);
    setBanks(banksRes.data);
    setCustomers(customersRes.data);
  };

  const loadPending = async (token = "") => {
    const response = await api.get("/sales/cash-counter/pending", {
      params: token ? { token } : {},
    });
    setPendingBills(response.data);
    return response.data;
  };

  useEffect(() => {
    loadMasterData().catch(console.error);
    loadPending().catch(console.error);
  }, []);

  useEffect(() => {
    if (!selectedBillId) {
      setSelectedBillDetail(null);
      return;
    }

    api
      .get(`/sales/bill/${selectedBillId}`)
      .then((response) => setSelectedBillDetail(response.data))
      .catch((error) => {
        console.error(error);
        setSelectedBillDetail(null);
      });
  }, [selectedBillId]);

  const filteredPending = useMemo(() => {
    const key = tokenSearch.trim();
    if (!key) {
      return pendingBills;
    }
    return pendingBills.filter((bill) => {
      const token = String(bill.token_code || "");
      const invoice = String(bill.inv_no || "");
      return token.includes(key) || invoice.toLowerCase().includes(key.toLowerCase());
    });
  }, [pendingBills, tokenSearch]);

  const selectedBill = useMemo(
    () => pendingBills.find((bill) => bill.id === selectedBillId) || null,
    [pendingBills, selectedBillId],
  );

  const defaultPaymentAmount = useMemo(() => {
    if (!selectedBill) {
      return "";
    }
    return String(selectedBill.credit_balance || "");
  }, [selectedBill]);

  useEffect(() => {
    setPayment((prev) => ({ ...prev, amount: defaultPaymentAmount }));
  }, [defaultPaymentAmount]);

  const selectByToken = () => {
    const key = tokenSearch.trim();
    if (!key) {
      return;
    }

    const found = filteredPending.find((bill) => String(bill.token_code) === key) || filteredPending[0];
    if (found) {
      setSelectedBillId(found.id);
    }
  };

  const settlePayment = async () => {
    if (!selectedBill) {
      alert("Select a pending invoice token first.");
      return;
    }

    const payload = {
      payment_mode: payment.payment_mode,
      amount: toNumber(payment.amount),
      bank_id: payment.bank_id ? Number(payment.bank_id) : null,
      cusid: payment.cusid || null,
      customer_name: payment.customer_name || null,
      customer_phone: payment.customer_phone || null,
      customer_gst: payment.customer_gst || null,
      staff_name: localStorage.getItem("username") || "SYSTEM",
    };

    try {
      await api.post(`/sales/cash-counter/settle/${selectedBill.id}`, payload);
      const refreshed = await loadPending(tokenSearch);
      const stillExists = refreshed.find((bill) => bill.id === selectedBill.id);
      if (!stillExists) {
        setSelectedBillId(null);
        setSelectedBillDetail(null);
      }
      setPayment((prev) => ({
        ...prev,
        amount: "",
        cusid: "",
        customer_name: "",
        customer_phone: "",
        customer_gst: "",
      }));
    } catch (error) {
      alert(error?.response?.data?.detail || "Unable to settle payment.");
    }
  };

  const paymentMode = payment.payment_mode;

  return (
    <ModuleShell moduleKey="cash" title="Cash Counter" onRefresh={() => loadPending(tokenSearch).catch(console.error)}>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-3 xl:col-span-1">
          <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Pending Token Queue</h2>

          <div className="mb-3 flex gap-2">
            <div className="relative flex-1">
              <Search size={14} className="pointer-events-none absolute left-2 top-2.5 text-slate-400" />
              <input
                value={tokenSearch}
                onChange={(event) => setTokenSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    selectByToken();
                  }
                }}
                className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-sm outline-none ring-blue-500 focus:ring-2"
                placeholder="Enter token or invoice"
              />
            </div>
            <button
              type="button"
              onClick={selectByToken}
              className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-900"
            >
              Select
            </button>
          </div>

          <div className="max-h-[520px] space-y-2 overflow-auto">
            {filteredPending.map((bill) => {
              const selected = bill.id === selectedBillId;
              return (
                <button
                  key={bill.id}
                  type="button"
                  onClick={() => setSelectedBillId(bill.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    selected
                      ? "border-blue-600 bg-blue-50"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Token</p>
                    <p className="text-lg font-black text-slate-900">{bill.token_code || "----"}</p>
                  </div>
                  <p className="text-sm font-semibold text-slate-800">Invoice: {bill.inv_no}</p>
                  <p className="text-xs text-slate-500">{formatDate(bill.date)}</p>
                  <p className="mt-1 text-sm font-black text-rose-700">Due: {formatCurrency(bill.credit_balance)}</p>
                </button>
              );
            })}

            {filteredPending.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-sm text-slate-400">
                No pending tokens.
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-4 xl:col-span-2">
          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Selected Invoice</h2>

            {selectedBill ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Token</p>
                  <p className="text-2xl font-black text-slate-900">{selectedBill.token_code}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Invoice No</p>
                  <p className="text-lg font-semibold text-slate-900">{selectedBill.inv_no}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Bill Amount</p>
                  <p className="text-lg font-semibold text-slate-900">{formatCurrency(selectedBill.total_amount)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Due Amount</p>
                  <p className="text-lg font-black text-rose-700">{formatCurrency(selectedBill.credit_balance)}</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-400">Select a token from the queue.</p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Settle Payment</h2>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="text-xs font-semibold text-slate-500">
                Payment Mode
                <select
                  value={payment.payment_mode}
                  onChange={(event) => setPayment((prev) => ({ ...prev, payment_mode: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK">Bank Transfer</option>
                  <option value="CREDIT">Move to Credit</option>
                </select>
              </label>

              {paymentMode !== "CREDIT" ? (
                <label className="text-xs font-semibold text-slate-500">
                  Amount
                  <input
                    type="number"
                    value={payment.amount}
                    onChange={(event) => setPayment((prev) => ({ ...prev, amount: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                    placeholder="Amount to settle"
                  />
                </label>
              ) : (
                <label className="text-xs font-semibold text-slate-500">
                  Existing Credit Customer
                  <select
                    value={payment.cusid}
                    onChange={(event) => setPayment((prev) => ({ ...prev, cusid: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                  >
                    <option value="">Create New Credit Customer</option>
                    {customers.map((customer) => (
                      <option key={customer.cusid} value={customer.cusid}>
                        {customer.custome} ({customer.cusid})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {paymentMode === "BANK" || paymentMode === "UPI" ? (
                <label className="text-xs font-semibold text-slate-500 md:col-span-2">
                  Bank / UPI Account
                  <select
                    value={payment.bank_id}
                    onChange={(event) => setPayment((prev) => ({ ...prev, bank_id: event.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                  >
                    <option value="">Select</option>
                    {banks.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.bank_name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {paymentMode === "CREDIT" && !payment.cusid ? (
                <>
                  <label className="text-xs font-semibold text-slate-500">
                    New Customer Name
                    <input
                      value={payment.customer_name}
                      onChange={(event) => setPayment((prev) => ({ ...prev, customer_name: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                    />
                  </label>

                  <label className="text-xs font-semibold text-slate-500">
                    Phone
                    <input
                      value={payment.customer_phone}
                      onChange={(event) => setPayment((prev) => ({ ...prev, customer_phone: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                    />
                  </label>

                  <label className="text-xs font-semibold text-slate-500 md:col-span-2">
                    GSTIN
                    <input
                      value={payment.customer_gst}
                      onChange={(event) => setPayment((prev) => ({ ...prev, customer_gst: event.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                    />
                  </label>
                </>
              ) : null}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <p className="text-sm text-slate-500">
                Staff: <span className="font-semibold text-slate-800">{localStorage.getItem("username") || "SYSTEM"}</span>
              </p>
              <button
                type="button"
                onClick={settlePayment}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <CheckCircle2 size={15} />
                Complete Settlement
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Invoice Items</h2>
            <div className="overflow-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2">Item</th>
                    <th className="pb-2">Qty</th>
                    <th className="pb-2">Rate</th>
                    <th className="pb-2">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedBillDetail?.items || []).map((item, index) => (
                    <tr key={`${item.item_code}-${index}`} className="border-b border-slate-100">
                      <td className="py-2">{item.item_name || item.item_code}</td>
                      <td className="py-2">{item.qty}</td>
                      <td className="py-2">{formatCurrency(item.unit_rate)}</td>
                      <td className="py-2 font-semibold">{formatCurrency(item.total)}</td>
                    </tr>
                  ))}
                  {(selectedBillDetail?.items || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        No invoice selected.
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
