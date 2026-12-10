import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AddBom from "../page/bom/AddBom";
import DetailBom from "../page/bom/DetailBom";
import { addBom, getBomById } from "../services/bom";
import { getAllIngredients } from "../services/ingredient";
import { getAllSupplier } from "../services/supplier";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;

let mockSearch = "productId=1";
const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [new URLSearchParams(mockSearch), jest.fn()]
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "id" } })
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn(), info: jest.fn() }
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "admin", store: "1" } }]
}));
jest.mock("@/components/ui/combobox", () => ({
  Combobox: function ComboboxStub({ options, value, onChange, placeholder }) {
    return (
      <div data-testid={placeholder} data-field-value={value ?? ""}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    );
  }
}));
jest.mock("@/services/bom", () => ({
  addBom: jest.fn(),
  editBom: jest.fn(),
  getBomById: jest.fn()
}));
jest.mock("@/services/product", () => ({
  getAllProduct: jest.fn(() =>
    Promise.resolve({ data: [{ id: 1, nameProduct: "Nasi Goreng", sku: "SKU1" }] })
  )
}));
jest.mock("@/services/ingredient", () => ({
  getAllIngredients: jest.fn()
}));
jest.mock("@/services/supplier", () => ({
  getAllSupplier: jest.fn()
}));
jest.mock("@/services/location", () => ({
  getAllLocation: jest.fn(() => Promise.resolve({ data: [] }))
}));

const renderPage = (ui) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
};

const pickIngredient = async (name) => {
  const box = await screen.findByTestId("page.bom.add.form.selectIngredient");
  await waitFor(() => expect(within(box).getByText(name)).toBeInTheDocument());
  fireEvent.click(within(box).getByText(name));
};

const setQty = (value) => {
  fireEvent.change(screen.getByPlaceholderText("page.bom.add.placeholder.qty"), {
    target: { value }
  });
};

const save = () => fireEvent.click(screen.getByText("page.bom.add.form.save"));

beforeEach(() => {
  jest.clearAllMocks();
  mockSearch = "productId=1";
  getAllIngredients.mockResolvedValue({
    data: [{ id: 21, name: "Bakso Halus", unit: "kg", baseUnit: "kg", status: "active" }]
  });
  getAllSupplier.mockResolvedValue({ data: [] });
  addBom.mockResolvedValue({ success: true });
  getBomById.mockResolvedValue({ data: null });
});

describe("AddBom — decimal line quantities reach the BE (QA-F-3)", () => {
  test("a comma decimal 0,5 is sent as 0.5", async () => {
    renderPage(<AddBom />);
    await pickIngredient("Bakso Halus");
    setQty("0,5");
    save();

    await waitFor(() => expect(addBom).toHaveBeenCalledTimes(1));
    expect(addBom.mock.calls[0][0].lines).toEqual([
      { ingredientId: 21, qty: 0.5, unit: "kg", notes: "" }
    ]);
  });

  test("a dot decimal 1.25 is sent as 1.25, not truncated", async () => {
    renderPage(<AddBom />);
    await pickIngredient("Bakso Halus");
    setQty("1.25");
    save();

    await waitFor(() => expect(addBom).toHaveBeenCalledTimes(1));
    expect(addBom.mock.calls[0][0].lines).toEqual([
      { ingredientId: 21, qty: 1.25, unit: "kg", notes: "" }
    ]);
  });

  test("0 stays visible with an inline error and is not sent", async () => {
    renderPage(<AddBom />);
    await pickIngredient("Bakso Halus");
    setQty("0");
    save();

    expect(await screen.findByText("page.bom.add.validation.qtyPositive")).toBeInTheDocument();
    expect(addBom).not.toHaveBeenCalled();
  });
});

describe("DetailBom — decimal quantities are readable (QA-F-3)", () => {
  test("shows 1,25 instead of 1", async () => {
    mockSearch = "id=55";
    getBomById.mockResolvedValue({
      data: {
        id: 55,
        store: 1,
        productId: 1,
        name: "Resep Bakso",
        totalQty: 1,
        status: "active",
        lines: [{ ingredientId: 21, qty: 1.25, unit: "kg", notes: "" }]
      }
    });
    renderPage(<DetailBom />);

    expect(await screen.findByText("1,25")).toBeInTheDocument();
    expect(screen.queryByText("1.25")).not.toBeInTheDocument();
  });
});
