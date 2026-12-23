import React from "react";
import { useCookies } from "react-cookie";
import { isAdminWithoutStore } from "@/utils/role";
import Dashboard from "@/page/dashboard";

const StorelessHome = React.lazy(() => import("@/page/dashboard/StorelessHome"));

const AdminHome = () => {
  const [cookie] = useCookies(["user"]);
  return isAdminWithoutStore(cookie?.user) ? <StorelessHome /> : <Dashboard />;
};

export default AdminHome;
