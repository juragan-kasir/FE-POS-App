import React from "react";
import { Route } from "react-router-dom";
import { useModules } from "@/hooks/useModules";

const CashierPage = React.lazy(() => import("@/page/cashier/CashierPage"));
const CustomerDisplay = React.lazy(() => import("@/page/customer-display"));
const CustomerDisplayBoard = React.lazy(() => import("@/page/customer-display-board"));

// The cashier has no DashboardLayout, so it refreshes the modules (DR-34) here.
const CashierRoute = () => {
  useModules();
  return <CashierPage />;
};

export const cashierRoutes = (
  <>
    <Route path="/home" element={<CashierRoute />} />
    <Route path="/customer-display" element={<CustomerDisplay />} />
    <Route path="/customer-display-board" element={<CustomerDisplayBoard />} />
  </>
);
