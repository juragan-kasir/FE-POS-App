import React from "react";
import { Route } from "react-router-dom";

import { RequireRole } from "@/components/ui/RequireRole";

// Dashboard
const AdminHome = React.lazy(() => import("@/page/dashboard/AdminHome"));
const DashboardSuperAdmin = React.lazy(() => import("@/page/dashboard-super-admin"));
const DashboardUser = React.lazy(() => import("@/page/dashboard-user/DashboardUser"));

// Kitchen Display & QR Order Management
const KitchenDisplay = React.lazy(() => import("@/page/kitchen-display"));
const CustomerOrderManagement = React.lazy(() => import("@/page/customer-order"));

// Invoice
const InvoicePage = React.lazy(() => import("@/page/invoice/InvoicePage"));
const DetailOrder = React.lazy(() => import("@/page/order/DetailOrder"));

// Notification
const NotificationPage = React.lazy(() => import("@/page/notification/NotificationPage"));

// Support & Profile
const Support = React.lazy(() => import("@/page/support"));
const ProfilePage = React.lazy(() => import("@/page/profile/ProfilePage"));

export const miscRoutes = (
  <>
    <Route
      path="/dashboard-super-admin"
      element={
        <RequireRole roles={["super_admin"]}>
          <DashboardSuperAdmin />
        </RequireRole>
      }
    />
    {/* E-46: store revenue, cost and profit are owner/admin figures. */}
    <Route
      path="/dashboard-admin"
      element={
        <RequireRole roles={["super_admin", "admin"]}>
          <AdminHome />
        </RequireRole>
      }
    />
    <Route
      path="/dashboard-user"
      element={
        <RequireRole roles={["kasir", "cashier", "user"]} excludeSuperAdmin>
          <DashboardUser />
        </RequireRole>
      }
    />
    <Route path="/kitchen-display" element={<KitchenDisplay />} />
    <Route path="/qr-order-management" element={<CustomerOrderManagement />} />
    <Route path="/invoice-page" element={<InvoicePage />} />
    <Route path="/order/detail" element={<DetailOrder />} />
    <Route path="/notification" element={<NotificationPage />} />
    <Route path="/support" element={<Support />} />
    <Route path="/profile" element={<ProfilePage />} />
  </>
);
