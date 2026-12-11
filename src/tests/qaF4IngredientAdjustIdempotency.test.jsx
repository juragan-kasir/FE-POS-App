import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import AdjustIngredientStockModal from "../page/ingredient/components/AdjustIngredientStockModal";
import { adjustIngredientStock } from "@/services/ingredient";

// QA F-4: an ingredient stock adjustment must carry an idempotency key that is
// reused when the same payload is retried, and regenerated when the payload
// changes. BE #423 replays a repeated key instead of moving stock twice.

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => jest.fn()
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k, opts) => (opts?.name ? `${k}:${opts.name}` : k) })
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "admin", store: "1" } }]
}));
jest.mock("@/services/ingredient", () => ({ adjustIngredientStock: jest.fn() }));

const wrap = (ui) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </MemoryRouter>
  );
};

beforeEach(() => jest.clearAllMocks());

describe("QA F-4 — ingredient stock adjustment idempotency", () => {
  const ingredient = {
    id: 11,
    name: "Bakso Halus",
    stock: "5.0000",
    unit: "pcs",
    baseUnit: "pcs",
    openingStockRecorded: true
  };

  test("retrying the same adjustment reuses the key; changing qty mints a new one", async () => {
    adjustIngredientStock
      .mockRejectedValueOnce(new Error("Jaringan terputus"))
      .mockRejectedValueOnce(new Error("Jaringan terputus"))
      .mockResolvedValueOnce({ data: { quantityBefore: 5, quantityAfter: 12 } });

    wrap(<AdjustIngredientStockModal ingredient={ingredient} onClose={jest.fn()} />);

    fireEvent.change(screen.getByLabelText(/page.ingredient.adjust.quantity/), {
      target: { value: "2" }
    });

    fireEvent.click(screen.getByText("page.ingredient.adjust.save"));
    await waitFor(() => expect(adjustIngredientStock).toHaveBeenCalledTimes(1));
    const firstKey = adjustIngredientStock.mock.calls[0][1].idempotencyKey;
    expect(firstKey).toBeTruthy();

    fireEvent.click(screen.getByText("page.ingredient.adjust.save"));
    await waitFor(() => expect(adjustIngredientStock).toHaveBeenCalledTimes(2));
    const secondKey = adjustIngredientStock.mock.calls[1][1].idempotencyKey;
    expect(secondKey).toBe(firstKey);

    fireEvent.change(screen.getByLabelText(/page.ingredient.adjust.quantity/), {
      target: { value: "7" }
    });
    fireEvent.click(screen.getByText("page.ingredient.adjust.save"));
    await waitFor(() => expect(adjustIngredientStock).toHaveBeenCalledTimes(3));
    const thirdKey = adjustIngredientStock.mock.calls[2][1].idempotencyKey;
    expect(thirdKey).not.toBe(firstKey);
  });

  test("a 409 idempotency conflict keeps the modal open with the Indonesian message", async () => {
    adjustIngredientStock.mockRejectedValueOnce({
      response: { status: 409, data: { message: "raw" } }
    });
    const onClose = jest.fn();
    wrap(<AdjustIngredientStockModal ingredient={ingredient} onClose={onClose} />);

    fireEvent.change(screen.getByLabelText(/page.ingredient.adjust.quantity/), {
      target: { value: "2" }
    });
    fireEvent.click(screen.getByText("page.ingredient.adjust.save"));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "page.ingredient.adjust.errorIdempotencyConflict"
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
