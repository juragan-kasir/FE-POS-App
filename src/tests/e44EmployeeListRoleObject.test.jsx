// E-44: GET /employee/get-employee returns `role` as an object since BE #355.
// The Position column fell back to it and crashed the whole page
// ("Terjadi kesalahan") for every employee without a position.
import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";

const mockGetAllEmployee = jest.fn();
// Tabs between merged menus have their own test (menuTabs).
jest.mock("@/components/ui/MenuTabs", () => () => null);
jest.mock("@/services/employee", () => ({
  getAllEmployee: (...a) => mockGetAllEmployee(...a),
  deleteEmployee: jest.fn()
}));
jest.mock("@/services/position", () => ({
  getAllPositionTable: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/department", () => ({
  getAllDepartmentTable: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: { data: [{ id: 1, name: "Pusat" }] } })
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "id", changeLanguage: jest.fn() } })
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "admin", store: 1 } }, jest.fn(), jest.fn()]
}));
jest.mock("@/utils/permission", () => ({ canAccess: () => true, hasMenuAccess: () => true }));

import EmployeeList from "@/page/employee/EmployeeList";

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

const employee = (over) => ({
  id: 1,
  fullName: "Kasir Warung",
  userName: "kasir_warung",
  status: "active",
  role: { id: 7, name: "Kasir Toko", roleType: "kasir" },
  positionData: null,
  ...over
});

const renderList = (rows) => {
  mockGetAllEmployee.mockResolvedValue({
    data: rows,
    total: rows.length,
    stats: { active: rows.length }
  });
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <EmployeeList />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

test("role object without a position: the list renders, kasir label shown", async () => {
  renderList([employee()]);
  expect((await screen.findAllByText("Kasir Warung")).length).toBeGreaterThan(0);
  expect(screen.getAllByText("page.employee.list.kasir").length).toBeGreaterThan(0);
});

test("custom role object: the role name is the position fallback", async () => {
  renderList([
    employee({ id: 2, fullName: "Ani", role: { id: 9, name: "barista", roleType: "user" } })
  ]);
  expect((await screen.findAllByText("Ani")).length).toBeGreaterThan(0);
  expect(screen.getAllByText("Barista").length).toBeGreaterThan(0);
});

test("legacy string role still works", async () => {
  renderList([employee({ id: 3, fullName: "Budi", role: "kasir" })]);
  expect((await screen.findAllByText("Budi")).length).toBeGreaterThan(0);
  expect(screen.getAllByText("page.employee.list.kasir").length).toBeGreaterThan(0);
});
