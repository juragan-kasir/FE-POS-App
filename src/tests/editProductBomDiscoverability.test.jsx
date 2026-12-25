import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import EditProduct from "../page/product/EditProduct";
import { getProductById } from "../services/product";
import { getBomByProduct } from "../services/bom";
import { useModulesStore } from "../state/modules";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [new URLSearchParams("id=1"), jest.fn()]
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k })
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "super_admin", store: "1" } }]
}));

const seededProduct = {
  id: 1,
  nameProduct: "Kopi",
  category: 5,
  tipeProduk: "menu",
  price: 20000,
  costPrice: 10000,
  stock: 10,
  minStock: 0,
  unit: "pcs",
  baseUnit: "pcs",
  conversionFactor: 1,
  status: "active",
  isAvailable: true,
  isOption: false,
  hasModifiers: false,
  store: ["1"],
  images: [],
  image: null,
  composition: [],
  options: [],
  modifiers: [],
  priceTiers: []
};

// The product form's inventory-item picker (BRD phase 3) loads ingredients.
jest.mock("@/services/ingredient", () => ({
  getAllIngredients: jest.fn(() => Promise.resolve({ data: [] })),
  addIngredient: jest.fn()
}));
jest.mock("@/services/product", () => ({
  getProductById: jest.fn(),
  editProduct: jest.fn(),
  getIngredients: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/bom", () => ({
  getBomByProduct: jest.fn(),
  getBomCosting: jest.fn(() => Promise.resolve({ recipes: [] })),
  addBom: jest.fn(() => Promise.resolve({ success: true }))
}));
jest.mock("@/services/category", () => ({
  getAllCategoryActive: jest.fn(() => Promise.resolve({ data: [{ id: 5, name: "Drinks" }] }))
}));
jest.mock("@/services/tax-config", () => ({
  getAllTaxConfig: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/location", () => ({
  getAllLocation: jest.fn(() =>
    Promise.resolve({
      data: [
        { id: 1, name: "Toko A" },
        { id: 2, name: "Toko B" }
      ]
    })
  )
}));
jest.mock("@/services/price-store", () => ({
  getProductPriceByStore: jest.fn(() => Promise.resolve({ data: { storePrices: [] } })),
  updateProductPriceByStore: jest.fn()
}));
jest.mock("@/services/stock", () => ({
  checkStockOpnameExists: jest.fn(() => Promise.resolve({ data: { exists: true } }))
}));
jest.mock(
  "@/components/organism/UserGuide",
  () =>
    function UserGuideStub() {
      return <div />;
    }
);
jest.mock(
  "@/components/organism/abort-controller",
  () =>
    function AbortControllerStub() {
      return <div />;
    }
);
jest.mock(
  "@/components/organism/StoreSelectCard",
  () =>
    function StoreSelectCardStub() {
      return <div />;
    }
);
jest.mock(
  "../page/product/ProductPreview",
  () =>
    function ProductPreviewStub() {
      return null;
    }
);
jest.mock(
  "@/components/organism/ProductImageGallery",
  () =>
    function ProductImageGalleryStub() {
      return <div />;
    }
);

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  render(
    <QueryClientProvider client={queryClient}>
      <EditProduct />
    </QueryClientProvider>
  );
  return queryClient;
};

// Phase 21 Batch 3 — P2: the "Komposisi" section on EditProduct now surfaces
// a discoverability affordance pointing at BOM, the system that actually
// drives ingredient stock deduction — Komposisi itself is unchanged and
// stays display/reference-only.
const openPriceStep = async () => {
  await screen.findByDisplayValue("Kopi");
  fireEvent.click(screen.getByText("page.product.step.price"));
};
const byRecipe = { ...seededProduct, inventoryMode: "make_to_order" };

describe("EditProduct — BOM discoverability from the Komposisi section", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getProductById.mockResolvedValue({ data: byRecipe });
  });

  test("sold from own stock: no recipe card until selling by recipe is chosen", async () => {
    getProductById.mockResolvedValue({ data: seededProduct });
    getBomByProduct.mockResolvedValue(null);
    renderPage();
    await openPriceStep();
    expect(screen.queryByTestId("product-recipe-card")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /inventoryMode\.make_to_order/ }));
    expect(screen.getByTestId("product-recipe-card")).toBeInTheDocument();
  });

  test("no BOM and several stores: a create-BOM action that preselects this product", async () => {
    getProductById.mockResolvedValue({ data: { ...byRecipe, store: ["1", "2"] } });
    getBomByProduct.mockResolvedValue(null);
    renderPage();

    await openPriceStep();
    expect(await screen.findByText("page.product.form.noBomYet")).toBeInTheDocument();
    fireEvent.click(await screen.findByText("page.product.form.createBom"));
    expect(mockNavigate).toHaveBeenCalledWith("/bom/add?productId=1");
  });

  test("no BOM yet, one store: the first recipe is typed right here", async () => {
    getBomByProduct.mockResolvedValue(null);
    renderPage();
    await openPriceStep();
    expect(
      await screen.findByText("page.product.form.recipeDraft.noIngredients")
    ).toBeInTheDocument();
  });

  test("the recipe could not be loaded: no second recipe is offered", async () => {
    getBomByProduct.mockRejectedValue(new Error("offline"));
    renderPage();
    await openPriceStep();
    await waitFor(() => expect(getBomByProduct).toHaveBeenCalled());
    expect(
      screen.queryByText("page.product.form.recipeDraft.noIngredients")
    ).not.toBeInTheDocument();
  });

  test("existing BOM: one edit-recipe action that opens that BOM", async () => {
    getBomByProduct.mockResolvedValue({ data: { id: 42, productId: 1 } });
    renderPage();

    await openPriceStep();
    const editButton = await screen.findByText("page.recipeHpp.editRecipe");

    fireEvent.click(editButton);
    expect(mockNavigate).toHaveBeenCalledWith("/bom/add?id=42");
  });

  test("existing BOM: shows the BOM recipe read-only, in base units", async () => {
    getProductById.mockResolvedValue({
      data: {
        ...byRecipe,
        composition: [
          { ingredientId: 7, name: "Bakso Halus", qty: 5, unit: "butir" },
          { ingredientId: 8, name: "Mie Kuning", qty: 1, unit: "porsi" }
        ]
      }
    });
    getBomByProduct.mockResolvedValue({ data: { id: 42, productId: 1 } });
    renderPage();

    await openPriceStep();
    expect(await screen.findByText("Bakso Halus")).toBeInTheDocument();
    expect(screen.getByText("5 butir")).toBeInTheDocument();
    expect(screen.getByText("1 porsi")).toBeInTheDocument();
    expect(screen.getByText("page.product.form.recipeFromBom")).toBeInTheDocument();
  });
});

// APP-3: the BOM page is closed while the Produksi module is off.
describe("EditProduct — Produksi module off", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useModulesStore.setState({ modules: ["inventory"] });
    getBomByProduct.mockResolvedValue(null);
  });
  afterEach(() => useModulesStore.setState({ modules: null }));

  test("no recipe: no recipe card and no BOM button", async () => {
    getProductById.mockResolvedValue({ data: seededProduct });
    renderPage();

    await openPriceStep();
    expect(getBomByProduct).not.toHaveBeenCalled();
    expect(screen.queryByText("page.product.form.composition")).not.toBeInTheDocument();
    expect(screen.queryByText("page.product.form.createBom")).not.toBeInTheDocument();
  });

  test("a saved recipe stays readable, without the BOM button", async () => {
    getProductById.mockResolvedValue({
      data: {
        ...seededProduct,
        composition: [{ ingredientId: 7, name: "Bakso Halus", qty: 5, unit: "butir" }]
      }
    });
    renderPage();
    await openPriceStep();

    expect(await screen.findByText("Bakso Halus")).toBeInTheDocument();
    expect(screen.queryByText("page.recipeHpp.editRecipe")).not.toBeInTheDocument();
    expect(screen.queryByText("page.product.form.createBom")).not.toBeInTheDocument();
    expect(screen.queryByText("page.product.form.recipeFromBom")).not.toBeInTheDocument();
  });
});
