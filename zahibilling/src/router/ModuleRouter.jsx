import { Navigate, useParams } from "react-router-dom";

import AccountsModule from "./Accounts";
import CashCounterModule from "./CashCounter";
import CustomersModule from "./Customers";
import ExpensesModule from "./Expenses";
import GstReportsModule from "./GstReports";
import InventoryModule from "./Inventory";
import PurchaseModule from "./Purchase";
import SalesModule from "./Sales";
import SetupModule from "./Setup";
import SuppliersModule from "./Suppliers";

const moduleMap = {
  sales: SalesModule,
  cash: CashCounterModule,
  purchase: PurchaseModule,
  inventory: InventoryModule,
  customers: CustomersModule,
  suppliers: SuppliersModule,
  expenses: ExpensesModule,
  accounts: AccountsModule,
  gst: GstReportsModule,
  setup: SetupModule,
};

export default function ModuleRouter() {
  const { moduleKey } = useParams();
  const normalized = (moduleKey || "").toLowerCase();
  const Component = moduleMap[normalized];

  if (!Component) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Component />;
}
