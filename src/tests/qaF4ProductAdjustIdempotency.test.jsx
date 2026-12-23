import React from "react";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import StockAdjustment from "../page/stock-adjustment/StockAdjustment";
import { adjustStock } from "@/services/stock";
import { getAllProduct } from "@/services/product";
import { toast } from "sonner";

// QA F-4: a product stock adjustment must carry an idempotency key that is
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
  useCookies: () => [{ store: "1", user: { id: 1, roleType: "admin", store: "1" } }]
}));
jest.mock("@/services/stock", () => ({ adjustStock: jest.fn() }));
jest.mock("@/services/product", () => ({ getAllProduct: jest.fn() }));
jest.mock("@/hooks/useSingleStore", () => ({ useSingleStore: () => null }));
jest.mock("@/queries/useLocations", () => ({ useLocations: () => ({ data: undefined }) }));
jest.mock(
  "@/components/ui/PageHeader",
  () =>
    function PageHeaderStub() {
      return <div data-testid="page-header" />;
    }
);
jest.mock("@/components/organism/UserGuide", () => () => null);
jest.mock("@/components/ui/LoadErrorBanner", () => () => null);
// Render the product picker inline instead of driving Radix's portal/pointer
// events; the assertable behaviour is the payload key, not the widget.
jest.mock("@/components/ui/popover", () => ({
  Popover: ({ children }) => <div>{children}</div>,
  PopoverTrigger: ({ children }) => <div>{children}</div>,
  PopoverContent: ({ children }) => <div>{children}</div>
}));
jest.mock("@/components/ui/command", () => ({
  Command: ({ children }) => <div>{children}</div>,
  CommandInput: () => null,
  CommandList: ({ children }) => <div>{children}</div>,
  CommandEmpty: () => null,
  CommandItem: ({ value, onSelect, children }) => (
    <button type="button" onClick={() => onSelect?.(value)}>
      {children}
    </button>
  )
}));

const wrap = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <StockAdjustment />
      </QueryClientProvider>
    </MemoryRouter>
  );
};

const submit = () => fireEvent.click(screen.getByText("page.stockAdjustment.form.submit"));

beforeEach(() => {
  jest.clearAllMocks();
  getAllProduct.mockResolvedValue({
    data: [{ id: 5, nameProduct: "Kopi Susu", stock: 100 }]
  });
});

describe("QA F-4 — product stock adjustment idempotency", () => {
  test("retrying the same adjustment reuses the key; changing qty mints a new one", async () => {
    adjustStock
      .mockRejectedValueOnce(new Error("Jaringan terputus"))
      .mockRejectedValueOnce(new Error("Jaringan terputus"))
      .mockResolvedValueOnce({ data: { success: true } });

    wrap();

    fireEvent.click(await screen.findByText(/Kopi Susu/));
    fireEvent.change(screen.getByLabelText(/page.stockAdjustment.form.qty/), {
      target: { value: "3" }
    });

    submit();
    await waitFor(() => expect(adjustStock).toHaveBeenCalledTimes(1));
    const firstKey = adjustStock.mock.calls[0][0].idempotencyKey;
    expect(firstKey).toBeTruthy();

    submit();
    await waitFor(() => expect(adjustStock).toHaveBeenCalledTimes(2));
    const secondKey = adjustStock.mock.calls[1][0].idempotencyKey;
    expect(secondKey).toBe(firstKey);

    fireEvent.change(screen.getByLabelText(/page.stockAdjustment.form.qty/), {
      target: { value: "5" }
    });
    submit();
    await waitFor(() => expect(adjustStock).toHaveBeenCalledTimes(3));
    const thirdKey = adjustStock.mock.calls[2][0].idempotencyKey;
    expect(thirdKey).not.toBe(firstKey);
  });

  test("a 409 idempotency conflict shows the Indonesian conflict message", async () => {
    adjustStock.mockRejectedValueOnce({ response: { status: 409, data: {} } });

    wrap();
    fireEvent.click(await screen.findByText(/Kopi Susu/));
    fireEvent.change(screen.getByLabelText(/page.stockAdjustment.form.qty/), {
      target: { value: "3" }
    });
    submit();

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("page.stockAdjustment.toast.idempotencyConflict")
    );
  });
});

describe("UI-08 (E-7) — a saved adjustment leaves a clean form", () => {
  test("no field is red after success, and the next empty submit still validates", async () => {
    adjustStock.mockResolvedValueOnce({ data: { success: true } });
    wrap();
    fireEvent.click(await screen.findByText(/Kopi Susu/));
    const qty = screen.getByLabelText(/page.stockAdjustment.form.qty/);
    fireEvent.change(qty, { target: { value: "3" } });
    submit();

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    await waitFor(() => expect(qty).toHaveValue(""));
    await act(async () => {});
    expect(screen.queryByText(/page.stockAdjustment.validation/)).toBeNull();

    submit();
    expect((await screen.findAllByText(/page.stockAdjustment.validation/)).length).toBeGreaterThan(
      0
    );
    expect(adjustStock).toHaveBeenCalledTimes(1);
  });
});
