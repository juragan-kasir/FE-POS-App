import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import AddExpense from "../page/expense/AddExpense";
import AddProductionOrder from "../page/production-order/AddProductionOrder";
import { addExpense } from "../services/expense";
import { addProductionOrder } from "../services/production-order";
import { getAllProduct } from "../services/product";
import idRuntime from "../../public/locales/id/translation.json";
import enRuntime from "../../public/locales/en/translation.json";

// An owner of several stores: an expense and a production order belong to one
// store. The expense form offered "Semua Toko" and several stores at once but
// booked the first only; the production form never asked.

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  useSearchParams: () => [new URLSearchParams(""), jest.fn()]
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "super_admin", store: 1 } }]
}));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({
    data: {
      data: [
        { id: 1, name: "Dapur" },
        { id: 2, name: "Cabang Utara" }
      ]
    },
    isLoading: false
  })
}));
jest.mock("@/services/expense", () => ({
  addExpense: jest.fn(),
  bulkAddExpenses: jest.fn(),
  editExpense: jest.fn(),
  getExpenseById: jest.fn(),
  getExpenseCategories: jest.fn(() =>
    Promise.resolve({ data: [{ id: 7, name: "Listrik", status: "active" }] })
  )
}));
jest.mock("@/services/employee", () => ({
  getAllEmployee: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/components/ui/select", () => ({
  Select: ({ value, onValueChange, children }) => (
    <select value={value ?? ""} onChange={(e) => onValueChange(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }) => <>{children}</>,
  SelectItem: ({ value, children }) => <option value={value}>{children}</option>
}));
jest.mock("@/components/ui/date-picker", () => ({
  DatePicker: function DatePickerStub({ date, setDate }) {
    return (
      <input
        data-testid="date-picker"
        value={
          date instanceof Date
            ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
                date.getDate()
              ).padStart(2, "0")}`
            : ""
        }
        onChange={(e) =>
          setDate(e.target.value ? new Date(`${e.target.value}T00:00:00`) : undefined)
        }
      />
    );
  }
}));
jest.mock(
  "@/components/organism/MissingFieldsModal",
  () =>
    function MissingFieldsModalStub({ open, fields }) {
      return open ? <div data-testid="missing-fields">{fields.join(",")}</div> : null;
    }
);
jest.mock(
  "@/components/organism/UserGuide",
  () =>
    function UserGuideStub() {
      return <div />;
    }
);

const renderPage = (Page) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  render(
    <QueryClientProvider client={queryClient}>
      <Page />
    </QueryClientProvider>
  );
};

jest.mock("@/services/production-order", () => ({
  addProductionOrder: jest.fn(() => Promise.resolve({ data: { id: 5 } })),
  editProductionOrder: jest.fn(),
  getProductionOrderById: jest.fn()
}));
jest.mock("@/services/product", () => ({
  getAllProduct: jest.fn(() =>
    Promise.resolve({ data: [{ id: 9, nameProduct: "Bakso", sku: "BK" }] })
  )
}));
jest.mock("@/components/ui/combobox", () => ({
  Combobox: function ComboboxStub({ id, options, value, onChange }) {
    return (
      <select data-testid={id} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        <option value="" />
        {options
          .filter((o) => o.value !== "")
          .map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
      </select>
    );
  }
}));

const categorySelect = () =>
  screen.getAllByRole("combobox").find((s) => [...s.options].some((o) => o.text === "Listrik"));

beforeEach(() => jest.clearAllMocks());

const button = (name) => screen.getByRole("button", { name });

describe("expense form of an owner with several stores", () => {
  it("offers one store at a time and no all-stores choice", async () => {
    renderPage(AddExpense);
    await screen.findByText("Dapur");
    expect(screen.queryByText("page.category.form.storeSection.allStores")).toBeNull();
    expect(screen.queryByText("common.selectAll")).toBeNull();
    fireEvent.click(button("Dapur"));
    fireEvent.click(button("Cabang Utara"));
    expect(button("Dapur").getAttribute("aria-pressed")).toBe("false");
    expect(button("Cabang Utara").getAttribute("aria-pressed")).toBe("true");
  });

  it("does not save a draft that names no store", async () => {
    renderPage(AddExpense);
    await waitFor(() => expect(categorySelect()).toBeTruthy());
    fireEvent.change(categorySelect(), { target: { value: "7" } });
    fireEvent.change(screen.getAllByPlaceholderText(/^(0|.*\.amountPlaceholder)$/)[0], {
      target: { value: "250000" }
    });
    fireEvent.click(screen.getByText("page.expense.add.saveAsDraft"));
    fireEvent.click(await screen.findByText("page.expense.add.draftConfirm"));
    expect(await screen.findByText("page.expense.add.validation.storeRequired")).toBeTruthy();
    expect(addExpense).not.toHaveBeenCalled();
  });
});

describe("production order form of an owner with several stores", () => {
  const fill = async () => {
    await screen.findByText("Bakso (BK)");
    fireEvent.change(screen.getByTestId("production-order-product"), { target: { value: "9" } });
    fireEvent.change(screen.getByPlaceholderText("page.productionOrder.add.placeholderJumlah"), {
      target: { value: "3" }
    });
  };
  const save = () => fireEvent.click(screen.getByText("page.productionOrder.add.saveButton"));

  it("asks for the store first", async () => {
    renderPage(AddProductionOrder);
    await fill();
    save();
    expect(
      await screen.findByText("page.productionOrder.add.validation.storeRequired")
    ).toBeTruthy();
    expect(addProductionOrder).not.toHaveBeenCalled();
  });

  it("lists the products of that store and sends it", async () => {
    renderPage(AddProductionOrder);
    fireEvent.change(screen.getByTestId("production-order-store"), { target: { value: "2" } });
    await waitFor(() => expect(getAllProduct).toHaveBeenLastCalledWith({ location: "2" }));
    await fill();
    save();
    await waitFor(() => expect(addProductionOrder).toHaveBeenCalled());
    expect(addProductionOrder.mock.calls[0][0]).toMatchObject({
      store: 2,
      productItemId: 9,
      plannedQty: 3
    });
  });
});

describe("journal sources the server writes", () => {
  it.each([
    "ingredient_waste",
    "ingredient_processing",
    "ingredient_processing_reversal",
    "consignment",
    "stock_transfer_out",
    "stock_transfer_in",
    "stock_transfer_cancel"
  ])("%s has a name in both languages", (source) => {
    const key = `page.accounting.journal.source.${source}`;
    expect(idRuntime[key]).toBeTruthy();
    expect(enRuntime[key]).toBeTruthy();
  });
});
