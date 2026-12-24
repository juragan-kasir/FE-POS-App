import React from "react";
import { Route } from "react-router-dom";
import { useModules } from "@/hooks/useModules";
import { RequirePasswordChanged } from "@/components/ui/RequirePasswordChanged";

const CashierPage = React.lazy(() => import("@/page/cashier/CashierPage"));
const CustomerDisplay = React.lazy(() => import("@/page/customer-display"));
const CustomerDisplayBoard = React.lazy(() => import("@/page/customer-display-board"));

// The cashier has no DashboardLayout, so it refreshes the modules (DR-34) here.
const CashierRoute = () => {
  useModules();
  return (
    <RequirePasswordChanged>
      <CashierPage />
    </RequirePasswordChanged>
  );
};

export const cashierRoutes = (
  <>
    <Route path="/home" element={<CashierRoute />} />
    <Route path="/customer-display" element={<CustomerDisplay />} />
    <Route path="/customer-display-board" element={<CustomerDisplayBoard />} />
  </>
);
