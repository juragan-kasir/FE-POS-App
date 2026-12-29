import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AccountingPage from "../page/accounting/AccountingPage";
import { getAccounts } from "@/services/accounting";

let mockLocations = [];
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("react-cookie", () => ({ useCookies: () => [{ user: { roleType: "super_admin" } }] }));
jest.mock("@/hooks/useGlobalStoreFilter", () => ({
  useGlobalStoreFilter: () => ["all", jest.fn()]
}));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: { data: mockLocations } })
}));
jest.mock("@/components/ui/StoreFilter", () => () => null);
jest.mock("@/components/ui/PageHeader", () => () => null);
jest.mock("@/services/accounting", () => ({
  getAccounts: jest.fn(() => Promise.resolve({ data: [] })),
  getAccountingOverview: jest.fn(() => Promise.resolve({ data: {} }))
}));
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

test.each([
  [[{ id: 7, nameStore: "Warung" }], 7],
  [[{ id: 7 }, { id: 8 }], null]
])("outlets %j: accounts are asked for outlet %s", async (locations, store) => {
  mockLocations = locations;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AccountingPage />
    </QueryClientProvider>
  );
  await waitFor(() => expect(getAccounts).toHaveBeenLastCalledWith(store));
  expect(screen.getByText("page.accounting.tabs.accounts")).toBeInTheDocument();
});
