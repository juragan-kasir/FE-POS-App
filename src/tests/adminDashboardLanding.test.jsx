// An admin with the default role was thrown from the dashboard to Daftar
// Member, and the Dashboard menu opened the super admin page (access denied).
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, useLocation } from "react-router-dom";
import { AlertTriangle, DollarSign, Users } from "lucide-react";
import DashboardStats from "@/components/dashboard/DashboardStats";
import { filterMenuByPermission } from "@/utils/permission";
import { sidebarMenuSuperAdmin } from "@/utils/sidebar-menu";

const Path = () => <span data-testid="path">{useLocation().pathname}</span>;
const renderCards = (summaryCards) =>
  render(
    <MemoryRouter initialEntries={["/dashboard-admin"]}>
      <DashboardStats summaryCards={summaryCards} />
      <Path />
    </MemoryRouter>
  );
const path = () => screen.getByTestId("path").textContent;

describe("dashboard cards", () => {
  test("showing the cards does not leave the dashboard; clicking one does", () => {
    const onClick = jest.fn();
    renderCards([
      { label: "Sales", icon: DollarSign, value: 1, onClick },
      { label: "Low", icon: AlertTriangle, value: 2 },
      { label: "Members", icon: Users, value: 3 }
    ]);
    expect(path()).toBe("/dashboard-admin");
    expect(onClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Sales"));
    expect(onClick).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("Low"));
    expect(path()).toBe("/low-stock-all");
    fireEvent.click(screen.getByText("Members"));
    expect(path()).toBe("/member-list");
  });
});

describe("Dashboard menu of a menu-controlled account", () => {
  const accessMenu = [{ menu: "dashboard", read: true }];
  const dashboards = (user) =>
    filterMenuByPermission(sidebarMenuSuperAdmin, user)
      .map((item) => item.href)
      .filter((href) => href?.startsWith("/dashboard"));

  test.each([
    ["admin", "/dashboard-admin"],
    ["kasir", "/dashboard-user"],
    ["user", "/dashboard-user"],
    ["super_admin", "/dashboard-super-admin"]
  ])("%s → %s", (roleType, href) => {
    expect(dashboards({ id: 1, roleType, store: 1, accessMenu })).toEqual([href]);
  });

  test("no dashboard permission, no Dashboard menu", () => {
    const user = { id: 1, roleType: "admin", store: 1, accessMenu: [{ menu: "bom", read: true }] };
    expect(dashboards(user)).toEqual([]);
  });
});
