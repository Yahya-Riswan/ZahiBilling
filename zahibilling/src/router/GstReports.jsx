import { useEffect, useState } from "react";

import api from "../api";
import ModuleShell from "../components/ModuleShell";
import { formatCurrency, monthStart, todayIso } from "../utils/format";

export default function GstReportsModule() {
  const [filters, setFilters] = useState({
    from_date: monthStart(),
    to_date: todayIso(),
  });
  const [report, setReport] = useState(null);

  const loadReport = async (nextFilters = filters) => {
    const response = await api.get("/reports/gst/summary", { params: nextFilters });
    setReport(response.data);
  };

  useEffect(() => {
    loadReport().catch((error) => {
      console.error(error);
      alert("Failed to load GST summary.");
    });
  }, []);

  return (
    <ModuleShell moduleKey="gst" title="GST Filing Summary" onRefresh={() => loadReport().catch(console.error)}>
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-200 p-3">
          <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Return Period</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <label className="text-xs font-semibold text-slate-500">
              From Date
              <input
                type="date"
                value={filters.from_date}
                onChange={(event) => setFilters((prev) => ({ ...prev, from_date: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              To Date
              <input
                type="date"
                value={filters.to_date}
                onChange={(event) => setFilters((prev) => ({ ...prev, to_date: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <div className="md:col-span-2 md:flex md:items-end">
              <button
                type="button"
                onClick={() => loadReport(filters).catch(console.error)}
                className="w-full rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800"
              >
                Generate GST Report
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Outward Taxable</p>
            <p className="text-xl font-black text-slate-900">{formatCurrency(report?.outward_supply?.taxable_value)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Output Tax</p>
            <p className="text-xl font-black text-slate-900">{formatCurrency(report?.outward_supply?.tax_amount)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Input Tax Credit</p>
            <p className="text-xl font-black text-slate-900">{formatCurrency(report?.inward_supply?.input_tax_credit)}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Net Tax Payable</p>
            <p className="text-xl font-black text-slate-900">{formatCurrency(report?.net_tax_payable)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="rounded-xl border border-slate-200 p-3">
            <h3 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">GSTR-1 Rate Wise (Sales)</h3>
            <div className="overflow-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2">GST %</th>
                    <th className="pb-2">Taxable Value</th>
                    <th className="pb-2">Tax</th>
                    <th className="pb-2">CGST</th>
                    <th className="pb-2">SGST</th>
                  </tr>
                </thead>
                <tbody>
                  {(report?.gstr1_rates || []).map((row) => (
                    <tr key={`out-${row.tax_rate}`} className="border-b border-slate-100">
                      <td className="py-2 font-semibold">{row.tax_rate}%</td>
                      <td className="py-2">{formatCurrency(row.taxable_value)}</td>
                      <td className="py-2">{formatCurrency(row.tax_amount)}</td>
                      <td className="py-2">{formatCurrency(row.cgst)}</td>
                      <td className="py-2">{formatCurrency(row.sgst)}</td>
                    </tr>
                  ))}
                  {(report?.gstr1_rates || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        No outward GST data for selected period.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h3 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">GSTR-3B ITC (Purchases)</h3>
            <div className="overflow-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2">GST %</th>
                    <th className="pb-2">Taxable Value</th>
                    <th className="pb-2">Input Tax</th>
                    <th className="pb-2">CGST</th>
                    <th className="pb-2">SGST</th>
                  </tr>
                </thead>
                <tbody>
                  {(report?.gstr3b_itc_rates || []).map((row) => (
                    <tr key={`in-${row.tax_rate}`} className="border-b border-slate-100">
                      <td className="py-2 font-semibold">{row.tax_rate}%</td>
                      <td className="py-2">{formatCurrency(row.taxable_value)}</td>
                      <td className="py-2">{formatCurrency(row.tax_amount)}</td>
                      <td className="py-2">{formatCurrency(row.cgst)}</td>
                      <td className="py-2">{formatCurrency(row.sgst)}</td>
                    </tr>
                  ))}
                  {(report?.gstr3b_itc_rates || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        No inward GST data for selected period.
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
