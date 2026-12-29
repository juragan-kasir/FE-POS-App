import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import CashRegisterDetail from "../page/cash-register/CashRegisterDetail";

// "Kas Saat Ini" sends the owner to the history, so the drawer movements
// (drawings, bank deposits, approving large cash-outs) must be reachable from
// the detail of the open register. A closed one no longer accepts movements.
let mockUser = {};
let mockItem = {};

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("react-cookie", () => ({ useCookies: () => [{ activeStore: "1", user: mockUser }] }));
jest.mock("@/services/order", () => ({
  getOrdersByStore: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/cash-register", () => ({
  getZReport: jest.fn(() => Promise.resolve({ data: null })),
  listCashMovements: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useLocation: () => ({ state: { item: mockItem } })
}));

const show = async (roleType, status) => {
  mockUser = { roleType };
  mockItem = { id: 7, store: 1, status, openedAt: "2026-12-29T03:00:00Z" };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <CashRegisterDetail />
      </QueryClientProvider>
    </MemoryRouter>
  );
  await screen.findByText("page.cashRegister.detail.noTransactions");
  return screen.queryByRole("button", { name: /movements\.recordBtn/ });
};

test.each(["super_admin", "admin"])("%s records movements on the open register", async (role) => {
  expect(await show(role, "open")).toBeInTheDocument();
});

test.each([
  ["super_admin", "closed"],
  ["kasir", "open"]
])("%s on a %s register gets no movement form", async (role, status) => {
  expect(await show(role, status)).not.toBeInTheDocument();
});
