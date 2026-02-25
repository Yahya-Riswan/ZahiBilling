import { useEffect, useMemo, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";

import api from "../api";
import ModuleShell from "../components/ModuleShell";

const blankForm = {
  item_code: "",
  item_name: "",
  category_id: "",
  subcategory_id: "",
  brand: "",
  unit: "PCS",
  tax: 0,
  price: 0,
  retial_prcie: 0,
  wholsale_price: 0,
  stock: 0,
  min_stock_alert: 0,
};

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export default function InventoryModule() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState(blankForm);
  const [editingCode, setEditingCode] = useState(null);

  const loadItems = async (search = "") => {
    const response = await api.get("/inventory", { params: search ? { q: search } : {} });
    setItems(response.data);
  };

  const loadCategories = async () => {
    const response = await api.get("/setup/category");
    setCategories(response.data);
  };

  useEffect(() => {
    loadItems().catch(console.error);
    loadCategories().catch(console.error);
  }, []);

  useEffect(() => {
    if (!form.category_id) {
      setSubcategories([]);
      return;
    }

    api
      .get(`/setup/subcategory/${form.category_id}`)
      .then((response) => setSubcategories(response.data))
      .catch((error) => {
        console.error(error);
        setSubcategories([]);
      });
  }, [form.category_id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadItems(query).catch(console.error);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const payload = useMemo(
    () => ({
      item_code: form.item_code.trim().toUpperCase(),
      item_name: form.item_name,
      category_id: form.category_id ? Number(form.category_id) : null,
      subcategory_id: form.subcategory_id ? Number(form.subcategory_id) : null,
      brand: form.brand,
      unit: form.unit,
      tax: toNumber(form.tax),
      price: toNumber(form.price),
      net_price: 0,
      retial_prcie: toNumber(form.retial_prcie),
      wholsale_price: toNumber(form.wholsale_price),
      case_price: toNumber(form.wholsale_price),
      wholsale_pcs: 1,
      case_pcs: 1,
      stock: toNumber(form.stock),
      stock_nos: 0,
      min_stock_alert: toNumber(form.min_stock_alert),
      batch: "",
      exp_date: "",
      unit2: "",
      unit2_value: null,
      unit2_price: null,
      unit3: "",
      unit3_value: null,
      unit3_price: null,
      unit4: "",
      unit4_value: null,
      unit4_price: null,
    }),
    [form],
  );

  const saveItem = async () => {
    if (!payload.item_code || !payload.item_name) {
      alert("Item code and name are required.");
      return;
    }

    try {
      if (editingCode) {
        await api.put(`/inventory/${editingCode}`, payload);
      } else {
        await api.post("/inventory", payload);
      }
      setForm(blankForm);
      setEditingCode(null);
      loadItems(query).catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to save item.");
    }
  };

  const editItem = (item) => {
    setForm({
      item_code: item.item_code,
      item_name: item.item_name,
      category_id: item.category_id || "",
      subcategory_id: item.subcategory_id || "",
      brand: item.brand || "",
      unit: item.unit || "PCS",
      tax: item.tax || 0,
      price: item.price || 0,
      retial_prcie: item.retial_prcie || 0,
      wholsale_price: item.wholsale_price || 0,
      stock: item.stock || 0,
      min_stock_alert: item.min_stock_alert || 0,
    });
    setEditingCode(item.item_code);
  };

  const deleteItem = async (itemCode) => {
    if (!confirm(`Delete item ${itemCode}?`)) {
      return;
    }
    try {
      await api.delete(`/inventory/${itemCode}`);
      if (editingCode === itemCode) {
        setForm(blankForm);
        setEditingCode(null);
      }
      loadItems(query).catch(console.error);
    } catch (error) {
      alert(error?.response?.data?.detail || "Failed to delete item.");
    }
  };

  return (
    <ModuleShell moduleKey="inventory" title="Inventory Master" onRefresh={() => loadItems(query).catch(console.error)}>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-3 xl:col-span-1">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wide text-slate-600">Item Editor</h2>
            <button
              type="button"
              onClick={() => {
                setForm(blankForm);
                setEditingCode(null);
              }}
              className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-slate-600"
            >
              <Plus size={13} className="inline" /> New
            </button>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-500">
              Item Code
              <input
                value={form.item_code}
                onChange={(event) => setForm((prev) => ({ ...prev, item_code: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-500">
              Item Name
              <input
                value={form.item_name}
                onChange={(event) => setForm((prev) => ({ ...prev, item_name: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold text-slate-500">
                Category
                <select
                  value={form.category_id}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, category_id: event.target.value, subcategory_id: "" }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                >
                  <option value="">Select</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-500">
                Subcategory
                <select
                  value={form.subcategory_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, subcategory_id: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                >
                  <option value="">Select</option>
                  {subcategories.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold text-slate-500">
                Unit
                <input
                  value={form.unit}
                  onChange={(event) => setForm((prev) => ({ ...prev, unit: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-500">
                GST %
                <input
                  type="number"
                  value={form.tax}
                  onChange={(event) => setForm((prev) => ({ ...prev, tax: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold text-slate-500">
                Purchase Rate
                <input
                  type="number"
                  value={form.price}
                  onChange={(event) => setForm((prev) => ({ ...prev, price: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-500">
                Retail Rate
                <input
                  type="number"
                  value={form.retial_prcie}
                  onChange={(event) => setForm((prev) => ({ ...prev, retial_prcie: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold text-slate-500">
                Wholesale Rate
                <input
                  type="number"
                  value={form.wholsale_price}
                  onChange={(event) => setForm((prev) => ({ ...prev, wholsale_price: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-500">
                Stock
                <input
                  type="number"
                  value={form.stock}
                  onChange={(event) => setForm((prev) => ({ ...prev, stock: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
                />
              </label>
            </div>

            <label className="block text-xs font-semibold text-slate-500">
              Min Stock Alert
              <input
                type="number"
                value={form.min_stock_alert}
                onChange={(event) => setForm((prev) => ({ ...prev, min_stock_alert: event.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              />
            </label>

            <button
              type="button"
              onClick={saveItem}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-3 py-2 text-sm font-bold text-white hover:bg-blue-800"
            >
              <Save size={15} />
              {editingCode ? "Update Item" : "Save Item"}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3 xl:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase tracking-wide text-slate-600">Inventory List</h2>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none ring-blue-500 focus:ring-2"
              placeholder="Search by code, name or brand"
            />
          </div>

          <div className="overflow-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="pb-2">Code</th>
                  <th className="pb-2">Name</th>
                  <th className="pb-2">GST %</th>
                  <th className="pb-2">Purchase</th>
                  <th className="pb-2">Retail</th>
                  <th className="pb-2">Stock</th>
                  <th className="pb-2">Min</th>
                  <th className="pb-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.item_code} className="border-b border-slate-100">
                    <td className="py-2 font-semibold">{item.item_code}</td>
                    <td className="py-2">{item.item_name}</td>
                    <td className="py-2">{item.tax}</td>
                    <td className="py-2">{item.price}</td>
                    <td className="py-2">{item.retial_prcie}</td>
                    <td className="py-2">{item.stock}</td>
                    <td className="py-2">{item.min_stock_alert}</td>
                    <td className="py-2">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => editItem(item)}
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold text-slate-700"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteItem(item.item_code)}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-bold text-white"
                        >
                          <Trash2 size={12} className="inline" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-400">
                      No items found.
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
