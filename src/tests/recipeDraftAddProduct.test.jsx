import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { toast } from "sonner";
import AddProduct from "../page/product/AddProduct";
import RecipeYieldField from "../components/organism/RecipeYieldField";
import RecipeHppSummary from "../components/organism/RecipeHppSummary";
import { addProduct } from "../services/product";
import { addBom } from "../services/bom";
import { getAllIngredients } from "../services/ingredient";
import { getAllLocation } from "../services/location";
import { yieldEntry } from "../lib/recipe-unit";

// Client note 2026-12-25 (Jahe Merah Keraton): ginger is bought per kg,
// cooked into 10 liters and sold per ml. Tambah Produk lists the ingredients
// and shows the HPP from them, before the product is saved.

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;

const mockNavigate = jest.fn();
let mockSearch = "";
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [new URLSearchParams(mockSearch), jest.fn()],
  Link: function LinkStub({ to, children }) {
    return <a href={to}>{children}</a>;
  }
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k, o) => (o?.unit ? `${k}:${o.unit}` : k) })
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn(), info: jest.fn() }
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 42, roleType: "super_admin", store: null } }]
}));
jest.mock("@/services/ingredient", () => ({
  getAllIngredients: jest.fn(),
  addIngredient: jest.fn()
}));
jest.mock("@/services/bom", () => ({ addBom: jest.fn() }));
jest.mock("@/services/product", () => ({ addProduct: jest.fn() }));
jest.mock("@/services/stock", () => ({
  checkStockOpnameExists: jest.fn(() => Promise.resolve({ data: { exists: true } }))
}));
jest.mock("@/services/location", () => ({ getAllLocation: jest.fn() }));
jest.mock("@/services/tax-config", () => ({
  getAllTaxConfig: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/category", () => ({
  getAllCategoryActive: jest.fn(() => Promise.resolve({ data: [{ id: 5, name: "Minuman" }] }))
}));
jest.mock("@/hooks/useUnsavedChanges", () => ({ useUnsavedChanges: jest.fn() }));
jest.mock("@/components/organism/UserGuide", () => () => null);
jest.mock("@/components/organism/MissingFieldsModal", () => () => null);
jest.mock("../page/product/ProductPreview", () => () => null);
jest.mock("@/components/organism/ProductImageGallery", () => () => null);
jest.mock(
  "@/components/organism/StoreSelectCard",
  () =>
    function StoreSelectCardStub({ onChange, onAllStoresChange }) {
      return (
        <button
          type="button"
          onClick={() => {
            onAllStoresChange?.(false);
            onChange([7]);
          }}>
          pick-store-7
        </button>
      );
    }
);
jest.mock("@/components/ui/combobox", () => ({
  Combobox: function ComboboxStub({ options, value, onChange, placeholder }) {
    return (
      <div data-testid={placeholder} data-field-value={value ?? ""}>
        {options.map((o) => (
          <button key={o.value} type="button" onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    );
  }
}));

const D = "page.product.form.recipeDraft";
const ginger = {
  id: 21,
  name: "Jahe",
  unit: "kg",
  baseUnit: "gram",
  conversionFactor: "1000.0000",
  costPrice: 25000,
  status: "active"
};

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AddProduct />
    </QueryClientProvider>
  );
};
const pick = (testId, label) =>
  fireEvent.click(within(screen.getByTestId(testId)).getByText(label));

// Step 2, "Dibuat sesuai pesanan (resep)": the recipe card opens under it.
const openRecipe = async () => {
  await fillProduct();
  fireEvent.click(screen.getByText("page.product.form.next"));
  fireEvent.click(await screen.findByRole("radio", { name: /inventoryMode\.make_to_order/ }));
};
const fillRecipe = async ({ qty = "1000", liters = "10" } = {}) => {
  await openRecipe();
  await screen.findByTestId("recipe-draft");
  pick(`${D}.soldPer`, "page.product.form.unit.ml");
  await waitFor(() =>
    expect(
      within(screen.getByTestId("page.bom.add.form.selectIngredient")).getByText("Jahe")
    ).toBeInTheDocument()
  );
  pick("page.bom.add.form.selectIngredient", "Jahe");
  fireEvent.change(screen.getByLabelText("page.bom.add.table.qty"), { target: { value: qty } });
  fireEvent.change(screen.getByLabelText("page.bom.add.form.yield"), { target: { value: liters } });
  // Choosing ml starts the batch at 1 liter.
  expect(screen.getByLabelText("page.bom.add.form.yieldUnit")).toHaveValue("liter");
};
const fillProduct = async () => {
  fireEvent.change(screen.getByPlaceholderText("page.product.form.namePlaceholder"), {
    target: { value: "Jahe Merah" }
  });
  fireEvent.click(await screen.findByText("Minuman"));
};
const saveFromStep2 = async () => {
  const label = await screen.findByText(/^page\.product\.form\.price/, { selector: "label" });
  fireEvent.change(label.parentElement.querySelector("input"), { target: { value: "50" } });
  fireEvent.click(screen.getByText("page.product.form.next"));
};

describe("Tambah Produk with its recipe", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearch = "";
    getAllLocation.mockResolvedValue({ data: [{ id: 7, name: "Toko A" }] });
    getAllIngredients.mockResolvedValue({ data: [ginger] });
    addProduct.mockResolvedValue({ data: { id: 88 } });
    addBom.mockResolvedValue({ success: true });
  });

  test("1 kg of ginger for 10 liters: Rp 2,5 per ml, shown per liter too", async () => {
    renderPage();
    await fillRecipe();
    const draft = screen.getByTestId("recipe-draft");
    expect(within(draft).getByTestId("recipe-hpp-hppPerPortion")).toHaveTextContent(/2,5/);
    expect(within(draft).getByText("page.recipeHpp.hppPerPortion:ml")).toBeInTheDocument();
    expect(within(draft).getByTestId("recipe-hpp-larger-unit")).toHaveTextContent("liter");
    expect(within(draft).getByText("= 1 kg")).toBeInTheDocument();
  });

  test("the recipe card appears only after choosing to sell by recipe", async () => {
    renderPage();
    await fillProduct();
    expect(screen.queryByTestId("product-recipe-card")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("page.product.form.next"));
    const byRecipe = await screen.findByRole("radio", { name: /inventoryMode\.make_to_order/ });
    expect(screen.queryByTestId("product-recipe-card")).not.toBeInTheDocument();
    fireEvent.click(byRecipe);
    const card = screen.getByTestId("product-recipe-card");
    // Under the choice, above the price.
    expect(byRecipe.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      card.compareDocumentPosition(screen.getByText("page.product.form.priceSection")) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    // Its own stock is not asked for.
    expect(screen.queryByText("page.product.form.stock")).not.toBeInTheDocument();
  });

  test("the HPP fills in by itself from the recipe, no estimate is asked", async () => {
    renderPage();
    await openRecipe();
    expect(screen.getByTestId("recipe-auto-hpp")).toHaveValue("");
    expect(screen.getByText("page.recipeHpp.waitingRecipe")).toBeInTheDocument();
    pick(`${D}.soldPer`, "page.product.form.unit.ml");
    await waitFor(() =>
      expect(
        within(screen.getByTestId("page.bom.add.form.selectIngredient")).getByText("Jahe")
      ).toBeInTheDocument()
    );
    pick("page.bom.add.form.selectIngredient", "Jahe");
    // Amount still empty: the recipe is unfinished, not without a price.
    expect(screen.queryByText("page.recipeHpp.estimateLabel")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("page.bom.add.table.qty"), {
      target: { value: "1000" }
    });
    fireEvent.change(screen.getByLabelText("page.bom.add.form.yield"), { target: { value: "10" } });
    expect(screen.getByTestId("recipe-auto-hpp")).toHaveValue("2,5");
    expect(screen.getByTestId("recipe-auto-hpp")).toHaveAttribute("readonly");
    expect(screen.queryByText("page.recipeHpp.estimateLabel")).not.toBeInTheDocument();
  });

  test("a processed ingredient counts at its exact cost, not the rounded price", async () => {
    // Rp 8,3 per ml is stored as Rp 8.
    const tea = { ...ginger, name: "Jahe", unit: "ml", baseUnit: "ml", conversionFactor: "1.0000" };
    getAllIngredients.mockResolvedValue({
      data: [{ ...tea, costPrice: 8, exactBaseCost: "8.30000000" }]
    });
    renderPage();
    await fillRecipe({ qty: "220", liters: "1" });
    pick(`${D}.soldPer`, "page.product.form.unit.pcs");
    fireEvent.change(screen.getByLabelText("page.bom.add.form.yield"), { target: { value: "1" } });
    expect(screen.getByTestId("recipe-auto-hpp")).toHaveValue("1.826");
  });

  test("opened from a processed batch: by recipe, with the result already in it", async () => {
    mockSearch = "location=7&ingredient=21";
    renderPage();
    await fillProduct();
    fireEvent.click(screen.getByText("page.product.form.next"));
    expect(
      await screen.findByRole("radio", { name: /inventoryMode\.make_to_order/ })
    ).toBeChecked();
    expect(await screen.findByTestId("page.bom.add.form.selectIngredient")).toHaveAttribute(
      "data-field-value",
      "21"
    );
    fireEvent.change(await screen.findByLabelText("page.bom.add.table.qty"), {
      target: { value: "100" }
    });
    // 100 gram of Rp 25 each.
    await waitFor(() => expect(screen.getByTestId("recipe-auto-hpp")).toHaveValue("2.500"));
  });

  test("a typed cost offers to be calculated from a recipe", async () => {
    renderPage();
    await fillProduct();
    fireEvent.click(screen.getByText("page.product.form.next"));
    fireEvent.click(await screen.findByText("page.recipeHpp.useRecipe"));
    expect(screen.getByTestId("product-recipe-card")).toBeInTheDocument();
    expect(screen.getByTestId("recipe-auto-hpp")).toBeInTheDocument();
  });

  test("an ingredient without a purchase price asks for an estimate", async () => {
    getAllIngredients.mockResolvedValue({ data: [{ ...ginger, costPrice: 0 }] });
    renderPage();
    await fillRecipe();
    expect(screen.getByText("page.recipeHpp.estimateLabel")).toBeInTheDocument();
    expect(screen.queryByTestId("recipe-auto-hpp")).not.toBeInTheDocument();
  });

  test("going back to own stock does not save the recipe typed before", async () => {
    renderPage();
    await fillRecipe();
    fireEvent.click(screen.getByRole("radio", { name: /inventoryMode\.stocked/ }));
    await saveAll();
    await waitFor(() => expect(addProduct).toHaveBeenCalledTimes(1));
    expect(addProduct.mock.calls[0][0].get("inventoryMode")).toBe("stocked");
    expect(addBom).not.toHaveBeenCalled();
  });

  const saveAll = async () => {
    await saveFromStep2();
    fireEvent.click(await screen.findByText("page.product.form.save"));
    fireEvent.click(await screen.findByText("page.product.form.saveConfirm"));
  };

  test("saving creates the product, then its BOM with 10.000 ml", async () => {
    renderPage();
    await fillRecipe();
    await saveAll();
    await waitFor(() => expect(addBom).toHaveBeenCalledTimes(1));
    expect(addProduct.mock.calls[0][0].get("inventoryMode")).toBe("make_to_order");
    expect(addProduct.mock.calls[0][0].get("unit")).toBe("ml");
    expect(addBom.mock.calls[0][0]).toEqual({
      store: 7,
      productId: 88,
      totalQty: 10000,
      status: "active",
      createdBy: 42,
      lines: [{ ingredientId: 21, qty: 1000, unit: "gram" }]
    });
  });

  test("a refused recipe says the product is saved and links to its BOM", async () => {
    addBom.mockRejectedValue(new Error("nope"));
    renderPage();
    await fillRecipe();
    await saveAll();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(`${D}.failed`, expect.anything()));
    toast.error.mock.calls[0][1].action.onClick();
    expect(mockNavigate).toHaveBeenCalledWith("/bom/add?productId=88");
  });

  test("an ingredient without an amount stops the save", async () => {
    renderPage();
    await fillRecipe({ qty: "" });
    await saveAll();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(`${D}.invalid`));
    expect(addProduct).not.toHaveBeenCalled();
  });

  test("an amount without an ingredient stops the save too", async () => {
    renderPage();
    await openRecipe();
    await screen.findByTestId("recipe-draft");
    fireEvent.change(screen.getByLabelText("page.bom.add.table.qty"), { target: { value: "5" } });
    await saveAll();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(`${D}.invalid`));
    expect(addProduct).not.toHaveBeenCalled();
  });

  test("several stores: asks for one store instead of showing one store's ingredients", async () => {
    getAllLocation.mockResolvedValue({
      data: [
        { id: 7, name: "Toko A" },
        { id: 8, name: "Toko B" }
      ]
    });
    renderPage();
    await openRecipe();
    expect(await screen.findByText(`${D}.pickOneStore`)).toBeInTheDocument();
    fireEvent.click(screen.getByText("pick-store-7"));
    expect(await screen.findByTestId("recipe-draft")).toBeInTheDocument();
  });

  test("no recipe typed: warns it cannot be sold yet, and saves only the product", async () => {
    renderPage();
    await openRecipe();
    await saveFromStep2();
    fireEvent.click(await screen.findByText("page.product.form.save"));
    expect(await screen.findByText("page.product.form.saveNoRecipe")).toBeInTheDocument();
    fireEvent.click(screen.getByText("page.product.form.saveConfirm"));
    await waitFor(() => expect(addProduct).toHaveBeenCalledTimes(1));
    expect(addBom).not.toHaveBeenCalled();
  });
});

describe("RecipeYieldField", () => {
  const Harness = ({ unit, initial }) => {
    const [value, setValue] = React.useState(initial);
    return (
      <>
        <RecipeYieldField unit={unit} value={value} onChange={setValue} />
        <output data-testid="stored">{String(value)}</output>
      </>
    );
  };
  const amount = () => screen.getByLabelText("page.bom.add.form.yield");

  test("a stored 10.000 ml reads as 10 liter; 2,5 liter stores 2500", () => {
    render(<Harness unit="ml" initial={10000} />);
    expect(amount()).toHaveValue("10");
    expect(screen.getByLabelText("page.bom.add.form.yieldUnit")).toHaveValue("liter");
    fireEvent.change(amount(), { target: { value: "2,5" } });
    expect(screen.getByTestId("stored")).toHaveTextContent("2500");
    expect(amount()).toHaveValue("2,5");
  });

  test("portions stay whole numbers, and an emptied field goes back to 1", () => {
    render(<Harness unit="pcs" initial={10} />);
    fireEvent.change(amount(), { target: { value: "" } });
    fireEvent.blur(amount());
    expect(screen.getByTestId("stored")).toHaveTextContent("1");
  });

  test("more than 1.000.000 is flagged", () => {
    render(<Harness unit="ml" initial={1000} />);
    fireEvent.change(amount(), { target: { value: "1001" } });
    expect(screen.getByText("page.bom.add.validation.yieldMax")).toBeInTheDocument();
  });

  test("yieldEntry keeps small amounts in the sold unit", () => {
    expect(yieldEntry(250, "ml")).toEqual({ amount: 250, entryUnit: "ml" });
    expect(yieldEntry(5000, "gram")).toEqual({ amount: 5, entryUnit: "kg" });
    expect(yieldEntry(0, "porsi")).toEqual({ amount: 1, entryUnit: "porsi" });
  });
});

test("RecipeHppSummary flags an ingredient without a purchase price", () => {
  render(
    <RecipeHppSummary
      showLines
      unit="ml"
      costing={{
        status: "unavailable",
        lines: [{ ingredientId: 3, name: "Air", qty: 500, unit: "ml", unitCost: null, cost: null }]
      }}
    />
  );
  expect(screen.getByTestId("recipe-cost-lines")).toHaveTextContent("page.recipeHpp.noPrice");
});
