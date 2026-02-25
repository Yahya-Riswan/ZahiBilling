import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";

import api from "../api";
import ModuleShell from "../components/ModuleShell";
import { formatCurrency } from "../utils/format";

const blankCompany = {
  business_name: "",
  legal_name: "",
  gstin: "",
  pan: "",
  address1: "",
  address2: "",
  city: "",
  state: "",
  pincode: "",
  phone: "",
  email: "",
};

const blankBank = {
  bank_name: "",
  account_no: "",
  ifsc: "",
  current_balance: 0,
};

const blankTax = {
  tx_des: "",
  tx: 0,
};

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function SetupModule() {
  const [company, setCompany] = useState(blankCompany);
  const [bankForm, setBankForm] = useState(blankBank);
  const [taxForm, setTaxForm] = useState(blankTax);
  const [categoryName, setCategoryName] = useState("");
  const [subcategoryForm, setSubcategoryForm] = useState({ name: "", category_id: "" });

  const [banks, setBanks] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategorySubs, setSelectedCategorySubs] = useState([]);

  const loadData = async () => {
    const [companyRes, banksRes, taxesRes, categoriesRes] = await Promise.all([
      api.get("/setup/company"),
      api.get("/setup/banks"),
      api.get("/setup/taxes"),
      api.get("/setup/category"),
    ]);

    setCompany({ ...blankCompany, ...companyRes.data });
    setBanks(banksRes.data);
    setTaxes(taxesRes.data);
    setCategories(categoriesRes.data);
  };

  useEffect(() => {
    loadData().catch((error) => {
      console.error(error);
      alert("Failed to load setup module data.");
    });
  }, []);

  useEffect(() => {
    if (!subcategoryForm.category_id) {
      setSelectedCategorySubs([]);
      return;
    }
    api
      .get(`/setup/subcategory/${subcategoryForm.category_id}`)
      .then((response) => setSelectedCategorySubs(response.data))
      .catch((error) => {
        console.error(error);
        setSelectedCategorySubs([]);
      });
  }, [subcategoryForm.category_id]);

  const saveCompany = async () => {
    if (!company.business_name.trim()) {
      alert("Business name is required.");
      return;
    }

    try {
      await api.put("/setup/company", company);
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to save company profile.");
    }
  };

  const addBank = async () => {
    if (!bankForm.bank_name.trim()) {
      return;
    }

    try {
      await api.post("/setup/banks", {
        ...bankForm,
        current_balance: toNumber(bankForm.current_balance),
      });
      setBankForm(blankBank);
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to add bank.");
    }
  };

  const deleteBank = async (bankId) => {
    if (!confirm(`Delete bank #${bankId}?`)) {
      return;
    }
    try {
      await api.delete(`/setup/banks/${bankId}`);
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete bank.");
    }
  };

  const addTax = async () => {
    if (!taxForm.tx_des.trim()) {
      return;
    }

    try {
      await api.post("/setup/taxes", { ...taxForm, tx: toNumber(taxForm.tx) });
      setTaxForm(blankTax);
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to add tax.");
    }
  };

  const deleteTax = async (taxId) => {
    if (!confirm(`Delete tax #${taxId}?`)) {
      return;
    }
    try {
      await api.delete(`/setup/taxes/${taxId}`);
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete tax.");
    }
  };

  const addCategory = async () => {
    if (!categoryName.trim()) {
      return;
    }
    try {
      await api.post("/setup/category", { name: categoryName.trim() });
      setCategoryName("");
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to add category.");
    }
  };

  const deleteCategory = async (categoryId) => {
    if (!confirm(`Delete category #${categoryId}?`)) {
      return;
    }
    try {
      await api.delete(`/setup/category/${categoryId}`);
      loadData().catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete category.");
    }
  };

  const addSubcategory = async () => {
    if (!subcategoryForm.name.trim() || !subcategoryForm.category_id) {
      return;
    }
    try {
      await api.post("/setup/subcategory", {
        name: subcategoryForm.name,
        category_id: Number(subcategoryForm.category_id),
      });
      setSubcategoryForm((prev) => ({ ...prev, name: "" }));
      if (subcategoryForm.category_id) {
        const response = await api.get(`/setup/subcategory/${subcategoryForm.category_id}`);
        setSelectedCategorySubs(response.data);
      }
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to add subcategory.");
    }
  };

  const deleteSubcategory = async (subId) => {
    if (!confirm(`Delete subcategory #${subId}?`)) {
      return;
    }
    try {
      await api.delete(`/setup/subcategory/${subId}`);
      if (subcategoryForm.category_id) {
        const response = await api.get(`/setup/subcategory/${subcategoryForm.category_id}`);
        setSelectedCategorySubs(response.data);
      }
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete subcategory.");
    }
  };

  return (
    <ModuleShell moduleKey="setup" title="Setup & Master Data" onRefresh={() => loadData().catch(console.error)}>
      <div className="space-y-4">
        <section className="rounded-xl border border-slate-200 p-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wide text-slate-600">Company Profile</h2>
            <button
              type="button"
              onClick={saveCompany}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-sm font-bold text-white hover:bg-blue-800"
            >
              <Save size={14} /> Save
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-semibold text-slate-500 xl:col-span-2">
              Business Name
              <input
                value={company.business_name}
                onChange={(event) => setCompany((prev) => ({ ...prev, business_name: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              Legal Name
              <input
                value={company.legal_name}
                onChange={(event) => setCompany((prev) => ({ ...prev, legal_name: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              GSTIN
              <input
                value={company.gstin}
                onChange={(event) => setCompany((prev) => ({ ...prev, gstin: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              PAN
              <input
                value={company.pan}
                onChange={(event) => setCompany((prev) => ({ ...prev, pan: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500 xl:col-span-2">
              Address
              <input
                value={company.address1}
                onChange={(event) => setCompany((prev) => ({ ...prev, address1: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              City
              <input
                value={company.city}
                onChange={(event) => setCompany((prev) => ({ ...prev, city: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              State
              <input
                value={company.state}
                onChange={(event) => setCompany((prev) => ({ ...prev, state: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              Pincode
              <input
                value={company.pincode}
                onChange={(event) => setCompany((prev) => ({ ...prev, pincode: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              Phone
              <input
                value={company.phone}
                onChange={(event) => setCompany((prev) => ({ ...prev, phone: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              Email
              <input
                value={company.email}
                onChange={(event) => setCompany((prev) => ({ ...prev, email: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Banks</h2>
            <div className="mb-3 space-y-2">
              <input
                value={bankForm.bank_name}
                onChange={(event) => setBankForm((prev) => ({ ...prev, bank_name: event.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                placeholder="Bank name"
              />
              <input
                value={bankForm.account_no}
                onChange={(event) => setBankForm((prev) => ({ ...prev, account_no: event.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                placeholder="Account number"
              />
              <input
                value={bankForm.ifsc}
                onChange={(event) => setBankForm((prev) => ({ ...prev, ifsc: event.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                placeholder="IFSC"
              />
              <input
                type="number"
                value={bankForm.current_balance}
                onChange={(event) => setBankForm((prev) => ({ ...prev, current_balance: event.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                placeholder="Opening balance"
              />
              <button
                type="button"
                onClick={addBank}
                className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Plus size={14} /> Add Bank
              </button>
            </div>

            <div className="max-h-56 overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2">Bank</th>
                    <th className="pb-2">Balance</th>
                    <th className="pb-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {banks.map((bank) => (
                    <tr key={bank.id} className="border-b border-slate-100">
                      <td className="py-2">{bank.bank_name}</td>
                      <td className="py-2">{formatCurrency(bank.current_balance)}</td>
                      <td className="py-2">
                        <button
                          type="button"
                          onClick={() => deleteBank(bank.id)}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                        >
                          <Trash2 size={12} className="inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">GST Tax Slabs</h2>
            <div className="mb-3 flex gap-2">
              <input
                value={taxForm.tx_des}
                onChange={(event) => setTaxForm((prev) => ({ ...prev, tx_des: event.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                placeholder="Description"
              />
              <input
                type="number"
                value={taxForm.tx}
                onChange={(event) => setTaxForm((prev) => ({ ...prev, tx: event.target.value }))}
                className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                placeholder="%"
              />
              <button
                type="button"
                onClick={addTax}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Plus size={14} />
              </button>
            </div>

            <div className="max-h-56 overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="pb-2">Description</th>
                    <th className="pb-2">Rate</th>
                    <th className="pb-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {taxes.map((tax) => (
                    <tr key={tax.txid} className="border-b border-slate-100">
                      <td className="py-2">{tax.tx_des}</td>
                      <td className="py-2">{tax.tx}%</td>
                      <td className="py-2">
                        <button
                          type="button"
                          onClick={() => deleteTax(tax.txid)}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                        >
                          <Trash2 size={12} className="inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h2 className="mb-3 text-sm font-black uppercase tracking-wide text-slate-600">Categories</h2>
            <div className="mb-3 space-y-2">
              <div className="flex gap-2">
                <input
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                  placeholder="Category name"
                />
                <button
                  type="button"
                  onClick={addCategory}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  <Plus size={14} />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <select
                  value={subcategoryForm.category_id}
                  onChange={(event) =>
                    setSubcategoryForm((prev) => ({ ...prev, category_id: event.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                >
                  <option value="">Select category for subcategory</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    value={subcategoryForm.name}
                    onChange={(event) =>
                      setSubcategoryForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                    placeholder="Subcategory name"
                  />
                  <button
                    type="button"
                    onClick={addSubcategory}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            </div>

            <div className="max-h-56 overflow-auto">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Categories</p>
              <table className="mb-3 w-full text-sm">
                <tbody>
                  {categories.map((category) => (
                    <tr key={category.id} className="border-b border-slate-100">
                      <td className="py-2">{category.name}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => deleteCategory(category.id)}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                        >
                          <Trash2 size={12} className="inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Subcategories</p>
              <table className="w-full text-sm">
                <tbody>
                  {selectedCategorySubs.map((sub) => (
                    <tr key={sub.id} className="border-b border-slate-100">
                      <td className="py-2">{sub.name}</td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => deleteSubcategory(sub.id)}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                        >
                          <Trash2 size={12} className="inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {selectedCategorySubs.length === 0 ? (
                    <tr>
                      <td className="py-4 text-center text-sm text-slate-400">No subcategories.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </ModuleShell>
  );
}
