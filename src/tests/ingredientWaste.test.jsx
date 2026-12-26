import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AdjustIngredientStockModal from "../page/ingredient/components/AdjustIngredientStockModal";
import {
  adjustIngredientStock,
  cancelIngredientWaste,
  getIngredientWaste
} from "@/services/ingredient";

// Discarded meat used to leave the stock without lowering the profit.

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k, o) => (o?.value ? `${k}:${o.value}` : k) })
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/services/ingredient", () => ({
  adjustIngredientStock: jest.fn(),
  getIngredientWaste: jest.fn(),
  cancelIngredientWaste: jest.fn()
}));

const meat = {
  id: 7,
  name: "Daging",
  stock: "10000.0000",
  unit: "kg",
  baseUnit: "gram",
  conversionFactor: "1000.0000",
  costPrice: 128000,
  openingStockRecorded: true
};
const P = "page.ingredient.adjust";
const rupiah = (text) => text.replace(/\u00a0/g, " ");

const open = (ingredient = meat) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AdjustIngredientStockModal ingredient={ingredient} onClose={jest.fn()} />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByLabelText(`${P}.type`));
  fireEvent.click(screen.getByText(`${P}.typeWaste`));
};

beforeEach(() => {
  jest.clearAllMocks();
  getIngredientWaste.mockResolvedValue({ data: [] });
});

test("discarding 1.500 gram shows the loss and sends it as waste", async () => {
  adjustIngredientStock.mockResolvedValue({ data: { wasteValue: 192000 } });
  open();
  fireEvent.change(screen.getByLabelText(new RegExp(`${P}.quantity`)), {
    target: { value: "1500" }
  });
  expect(rupiah(screen.getByText(new RegExp(`${P}.wasteLoss`)).textContent)).toContain(
    "Rp 192.000"
  );
  fireEvent.click(screen.getByText(`${P}.save`));
  await waitFor(() =>
    expect(adjustIngredientStock).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ type: "waste", quantity: 1500 })
    )
  );
});

test("an ingredient without a price says the loss will be zero", () => {
  open({ ...meat, costPrice: 0 });
  expect(screen.getByText(`${P}.wasteNoPrice`)).toBeInTheDocument();
});

test("undoing a discarded entry asks once more first", async () => {
  getIngredientWaste.mockResolvedValue({
    data: [
      { id: 31, quantity: 1500, unit: "gram", value: 192000, createdAt: "2026-12-26T03:00:00Z" },
      {
        id: 30,
        quantity: 2,
        unit: "gram",
        value: 256,
        createdAt: "2026-12-25T03:00:00Z",
        cancelled: true
      }
    ]
  });
  cancelIngredientWaste.mockResolvedValue({ data: { quantityAfter: 11500 } });
  open();
  fireEvent.click(await screen.findByText("page.ingredient.waste.cancel"));
  expect(cancelIngredientWaste).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("page.ingredient.waste.confirm"));
  await waitFor(() => expect(cancelIngredientWaste.mock.calls[0][0]).toBe(31));
  expect(screen.getByText("page.ingredient.waste.cancelled")).toBeInTheDocument();
  // The dialog follows the stock that came back.
  expect(await screen.findByText("11.500 gram")).toBeInTheDocument();
});
