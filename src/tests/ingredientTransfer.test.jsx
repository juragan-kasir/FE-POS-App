import React from "react";
import fs from "fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AddStockTransfer from "@/page/stock-transfer/AddStockTransfer";
import { transferStock } from "@/services/stock-transfer";

// The kitchen sends ginger tea and beef to a branch: decimals, the unit that
// is bought in, and never more than there is.

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
globalThis.HTMLElement.prototype.scrollIntoView = () => {};

const mockTexts = new Map(
  Object.entries(JSON.parse(fs.readFileSync("public/locales/id/translation.json", "utf8")))
);
const mockT = (key) => mockTexts.get(key) ?? key;
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => mockT(key), i18n: { language: "id" } })
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { roleType: "super_admin", name: "Pak Rudi" } }]
}));
jest.mock("@/contexts/StoreContext", () => ({ useStore: () => ({ activeStoreId: 1 }) }));
jest.mock("@/hooks/useSingleStore", () => ({ useSingleStore: () => null }));
jest.mock("@/hooks/useLeaveGuard", () => ({
  useFormExit: () => ({ request: jest.fn(), leave: jest.fn() })
}));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({
    data: {
      data: [
        { id: 1, name: "Dapur" },
        { id: 2, name: "Cabang" }
      ]
    }
  })
}));
jest.mock("@/components/ui/PageHeader", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/ui/LoadErrorBanner", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/ui/combobox", () => ({
  Combobox: ({ id, options, value, onChange }) => (
    <select
      id={id}
      aria-label={id || "Satuan"}
      value={value}
      onChange={(e) => onChange(e.target.value)}>
      <option value="" />
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}));
jest.mock("@/services/stock-transfer", () => ({ transferStock: jest.fn() }));
jest.mock("@/services/product", () => ({
  getAllProduct: jest.fn(() =>
    Promise.resolve({ data: [{ id: 5, nameProduct: "Kerupuk", stock: "20.0000" }] })
  )
}));
jest.mock("@/services/ingredient", () => ({
  getAllIngredients: jest.fn(() =>
    Promise.resolve({
      data: [
        {
          id: 5,
          name: "Wedang Jahe",
          unit: "liter",
          baseUnit: "ml",
          conversionFactor: 1000,
          stock: "3000.0000"
        }
      ]
    })
  )
}));

const open = async () => {
  transferStock.mockReset();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AddStockTransfer />
      </MemoryRouter>
    </QueryClientProvider>
  );
  fireEvent.change(screen.getByLabelText("stock-transfer-to"), { target: { value: "2" } });
  fireEvent.click(screen.getByText("Pilih bahan atau produk"));
  fireEvent.click(await screen.findByText("Wedang Jahe"));
};
const type = (value) => fireEvent.change(screen.getByLabelText("Jumlah"), { target: { value } });
const save = () => fireEvent.click(screen.getByRole("button", { name: /Simpan/ }));

const closeError = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Ok" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Ok" })).toBeNull());
};

test("2,5 liter of an ingredient leaves the active store", async () => {
  await open();
  transferStock.mockResolvedValue({});
  expect(screen.getAllByText(/3\.000 ml/).length).toBeGreaterThan(0);
  type("2,5");
  save();
  await waitFor(() => expect(transferStock).toHaveBeenCalledTimes(1));
  expect(transferStock.mock.calls[0][0]).toMatchObject({
    fromStore: 1,
    toStore: 2,
    items: [{ ingredientId: 5, qty: 2.5, unit: "liter" }],
    idempotencyKey: expect.any(String)
  });
  expect(transferStock.mock.calls[0][0].items[0].productId).toBeUndefined();
});

test("4 liter out of 3.000 ml is stopped here; 3.000 ml goes through", async () => {
  await open();
  transferStock.mockResolvedValue({});
  type("4");
  save();
  expect(await screen.findByText("Stok di toko asal tidak cukup")).toBeTruthy();
  expect(transferStock).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Satuan"), { target: { value: "ml" } });
  type("3000");
  save();
  await waitFor(() => expect(transferStock).toHaveBeenCalledTimes(1));
  expect(transferStock.mock.calls[0][0].items[0]).toMatchObject({ qty: 3000, unit: "ml" });
});

test("sending again after a failure keeps the key, a changed quantity gets a new one", async () => {
  await open();
  transferStock.mockRejectedValue(new Error("Network Error"));
  type("1");
  save();
  await closeError();
  save();
  await closeError();
  type("2");
  save();
  await waitFor(() => expect(transferStock).toHaveBeenCalledTimes(3));
  const keys = transferStock.mock.calls.map(([payload]) => payload.idempotencyKey);
  expect(keys[1]).toBe(keys[0]);
  expect(keys[2]).not.toBe(keys[0]);
});
