// E-46: a cashier typing /dashboard-admin saw store revenue and net profit.
import React, { Suspense } from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, Routes } from "react-router-dom";

let mockUser = { id: 1, roleType: "kasir", store: 1 };
jest.mock("react-cookie", () => ({ useCookies: () => [{ user: mockUser }, jest.fn(), jest.fn()] }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "id", changeLanguage: jest.fn() } })
}));
jest.mock("@/services/session", () => ({
  endSession: jest.fn(),
  SESSION_END_REASON: { LOGOUT: "logout" }
}));
jest.mock("@/page/dashboard", () => ({
  __esModule: true,
  default: () => <div>ADMIN DASHBOARD</div>
}));

import { miscRoutes } from "@/routes/misc.routes";

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Suspense fallback={<div>loading</div>}>
        <Routes>{miscRoutes}</Routes>
      </Suspense>
    </MemoryRouter>
  );

test("cashier on /dashboard-admin → access denied, no admin dashboard", async () => {
  mockUser = { id: 1, roleType: "kasir", store: 1 };
  renderAt("/dashboard-admin");
  expect(await screen.findByText("error.forbiddenTitle")).toBeInTheDocument();
  expect(screen.queryByText("ADMIN DASHBOARD")).not.toBeInTheDocument();
});

test.each(["admin", "super_admin"])("%s still opens /dashboard-admin", async (roleType) => {
  mockUser = { id: 2, roleType, store: 1 };
  renderAt("/dashboard-admin");
  expect(await screen.findByText("ADMIN DASHBOARD")).toBeInTheDocument();
});
