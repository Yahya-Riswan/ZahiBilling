export const MODULES = [
  {
    key: "sales",
    title: "Sales",
    subtitle: "Fast counter billing",
    shortcut: "Alt+1",
    hotkey: "1",
    accent: "from-slate-700 to-slate-900",
  },
  {
    key: "cash",
    title: "Cash Counter",
    subtitle: "Token collection and settlement",
    shortcut: "Alt+2",
    hotkey: "2",
    accent: "from-slate-600 to-slate-800",
  },
  {
    key: "purchase",
    title: "Purchase",
    subtitle: "Stock inward and vendor bills",
    shortcut: "Alt+3",
    hotkey: "3",
    accent: "from-blue-700 to-slate-800",
  },
  {
    key: "inventory",
    title: "Inventory",
    subtitle: "Item master and stock control",
    shortcut: "Alt+4",
    hotkey: "4",
    accent: "from-cyan-700 to-slate-800",
  },
  {
    key: "customers",
    title: "Customers",
    subtitle: "Customer master and balances",
    shortcut: "Alt+5",
    hotkey: "5",
    accent: "from-indigo-700 to-slate-800",
  },
  {
    key: "suppliers",
    title: "Suppliers",
    subtitle: "Supplier master and dues",
    shortcut: "Alt+6",
    hotkey: "6",
    accent: "from-slate-600 to-slate-900",
  },
  {
    key: "expenses",
    title: "Expenses",
    subtitle: "Daily expense tracking",
    shortcut: "Alt+7",
    hotkey: "7",
    accent: "from-amber-700 to-slate-900",
  },
  {
    key: "accounts",
    title: "Accounts",
    subtitle: "Receivables, payables, receipts",
    shortcut: "Alt+8",
    hotkey: "8",
    accent: "from-rose-700 to-slate-900",
  },
  {
    key: "gst",
    title: "GST",
    subtitle: "GSTR-1 and GSTR-3B summary",
    shortcut: "Alt+9",
    hotkey: "9",
    accent: "from-emerald-700 to-slate-900",
  },
  {
    key: "setup",
    title: "Setup",
    subtitle: "Company, bank, tax and category",
    shortcut: "Alt+0",
    hotkey: "0",
    accent: "from-slate-500 to-slate-800",
  },
];

export const MODULE_INDEX = MODULES.reduce((acc, module) => {
  acc[module.key] = module.hotkey;
  return acc;
}, {});
