import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import AddIngredientProcessing from "../page/ingredient-processing/AddIngredientProcessing";
import { createIngredientProcessing } from "@/services/ingredient-processing";
import {
  baseUnitCost,
  findUsualYield,
  previewProcessing,
  toBaseQty,
  yieldDifference
} from "@/utils/ingredientProcessing";

const mockBeef = {
  id: 1,
  name: "Daging sapi",
  unit: "kg",
  baseUnit: "gram",
  conversionFactor: 1000,
  stock: "22000.0000",
  costPrice: 120000
};
const mockGinger = {
  id: 3,
  name: "Wedang jahe",
  unit: "ml",
  baseUnit: "ml",
  conversionFactor: 1,
  stock: "500.0000",
  costPrice: 0
};
const mockBall = {
  id: 2,
  name: "Butir bakso",
  unit: "butir",
  baseUnit: "butir",
  conversionFactor: 1,
  stock: "0.0000",
  costPrice: 0
};

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, values) => (values ? `${key} ${JSON.stringify(values)}` : key)
  })
}));
jest.mock("react-cookie", () => ({ useCookies: () => [{ user: { roleType: "admin" } }] }));
jest.mock("@/components/ui/PageHeader", () => {
  const Header = ({ children }) => <div>{children}</div>;
  return Header;
});
jest.mock("@/components/ui/LoadErrorBanner", () => () => null);
jest.mock("@/hooks/useDomDirtyTracking", () => ({ useDomDirtyTracking: () => () => {} }));
jest.mock("@/hooks/useSingleStore", () => ({ useSingleStore: () => null }));
jest.mock("@/queries/useLocations", () => ({ useLocations: () => ({ data: undefined }) }));
jest.mock("@/services/ingredient", () => ({
  addIngredient: jest.fn(),
  getAllIngredients: jest.fn(() => Promise.resolve({ data: [mockBeef, mockBall, mockGinger] }))
}));
jest.mock("@/services/ingredient-processing", () => ({
  createIngredientProcessing: jest.fn(() => Promise.resolve({ data: { id: 9 } })),
  getIngredientProcessings: jest.fn(() =>
    Promise.resolve({
      data: [
        {
          inputs: [{ ingredientId: 1, qty: 12000 }],
          outputs: [{ ingredientId: 2, qty: 125, weight: 1 }],
          extraCosts: [{ name: "Giling", amount: 50000 }]
        }
      ],
      summary: [
        {
          mainIngredientId: 1,
          mainUnit: "kg",
          outputUnit: "butir",
          runs: 2,
          avgYield: 14,
          outputs: [{ ingredientId: 2 }]
        }
      ]
    })
  )
}));
jest.mock("@/components/ui/combobox", () => ({
  Combobox: ({ id, options, value, onChange }) => (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" />
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}));

const key = (name) => `page.ingredientProcessing.${name}`;
const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(key(label)), { target: { value } });
const save = () => fireEvent.click(screen.getByRole("button", { name: "common.save" }));

const open = async () => {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AddIngredientProcessing />
      </QueryClientProvider>
    </MemoryRouter>
  );
  await screen.findAllByRole("option", { name: "Daging sapi" });
};

beforeEach(() => createIngredientProcessing.mockClear());

describe("the form", () => {
  test("10,5 kg of beef into 140 meatballs", async () => {
    await open();
    type("mainMaterial", "1");
    type("qty", "10,5");
    type("result", "2");
    type("good", "140");
    // 10,5 × Rp120.000 ÷ 140
    expect(screen.getByText("Rp 9.000")).toBeInTheDocument();
    save();
    await waitFor(() => expect(createIngredientProcessing).toHaveBeenCalledTimes(1));
    expect(createIngredientProcessing.mock.calls[0][0]).toMatchObject({
      inputs: [{ ingredientId: 1, qty: 10500 }],
      outputs: [{ ingredientId: 2, qty: 140, rejectQty: 0, weight: 1 }],
      allowMissingCost: false
    });
  });

  test("the last batch is copied without its result, and an odd count is questioned", async () => {
    await open();
    fireEvent.click(await screen.findByRole("button", { name: key("copyLast") }));
    expect(screen.getByLabelText(key("qty"))).toHaveValue("12");
    expect(screen.getByLabelText(key("good"))).toHaveValue("");
    expect(screen.getByLabelText(key("extraName"))).toHaveValue("Giling");
    expect(screen.queryByRole("alert")).toBeNull();
    type("good", "1250");
    expect(screen.getByRole("alert")).toHaveTextContent("oddMore");
  });

  test("more beef than there is, or half a meatball, is not sent", async () => {
    await open();
    type("mainMaterial", "1");
    type("result", "2");
    type("good", "10,5");
    type("qty", "23");
    expect(screen.getByText(new RegExp(key("error.short")))).toHaveTextContent("22 kg");
    save();
    expect(screen.getByText(key("error.whole"))).toBeInTheDocument();
    expect(createIngredientProcessing).not.toHaveBeenCalled();
  });

  test("the result shows its unit, what failed and the stock it leaves", async () => {
    await open();
    type("mainMaterial", "1");
    type("qty", "10");
    expect(screen.getByText(/stockLeft/)).toHaveTextContent("12 kg");
    type("result", "2");
    type("good", "140");
    expect(screen.getAllByText("butir").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText(`${key("reject")} (butir)`), {
      target: { value: "10" }
    });
    const detail = screen.getByText(/stockBecomes/);
    expect(detail).toHaveTextContent("140 butir");
    expect(detail).toHaveTextContent("Rp 1.200.000");
    expect(detail).toHaveTextContent("6,7");
  });

  test("10 liter of a drink kept in ml is saved as 10.000 ml", async () => {
    await open();
    type("mainMaterial", "1");
    type("qty", "1");
    type("result", "3");
    fireEvent.change(document.querySelector('[id^="output-unit-"]'), {
      target: { value: "liter" }
    });
    type("good", "10");
    fireEvent.change(screen.getByLabelText(`${key("reject")} (liter)`), {
      target: { value: "0,5" }
    });
    // Rp120.000 ÷ 10.000 ml
    expect(screen.getByText(/Rp 12\.000 \/ liter/)).toBeInTheDocument();
    save();
    await waitFor(() => expect(createIngredientProcessing).toHaveBeenCalledTimes(1));
    expect(createIngredientProcessing.mock.calls[0][0].outputs).toEqual([
      { ingredientId: 3, qty: 10000, rejectQty: 500, weight: 1 }
    ]);
  });

  test("a material without a price is only free after a yes", async () => {
    createIngredientProcessing.mockRejectedValueOnce({
      response: {
        data: { code: "INGREDIENT_COST_MISSING", ingredients: [{ id: 1, name: "Air" }] }
      }
    });
    await open();
    type("mainMaterial", "1");
    type("qty", "1");
    type("result", "2");
    type("good", "10");
    save();
    fireEvent.click(await screen.findByRole("button", { name: key("freeConfirm") }));
    await waitFor(() => expect(createIngredientProcessing).toHaveBeenCalledTimes(2));
    expect(createIngredientProcessing.mock.calls[1][0].allowMissingCost).toBe(true);
  });
});

describe("the preview", () => {
  test("the exact cost counts until the price is changed by hand", () => {
    const ball = { costPrice: 9079, conversionFactor: 1, exactBaseCost: "9078.57142857" };
    expect(baseUnitCost(ball)).toBe(9078.57142857);
    expect(baseUnitCost({ ...ball, costPrice: 10000 })).toBe(10000);
  });

  test("quantities typed in kg or gram", () => {
    expect(toBaseQty({ qty: "1,25", unit: "kg" }, mockBeef)).toBe(1250);
    expect(toBaseQty({ qty: "1250", unit: "gram" }, mockBeef)).toBe(1250);
    expect(toBaseQty({ qty: "1,5", unit: "liter" }, mockGinger)).toBe(1500);
    expect(toBaseQty({ qty: "abc", unit: "kg" }, mockBeef)).toBeNull();
  });

  test("two sizes share the cost by weight, and mix with the stock", () => {
    const result = previewProcessing({
      inputs: [{ ingredient: mockBeef, qty: "10", unit: "kg" }],
      outputs: [
        { ingredient: { ...mockBall, stock: 50, costPrice: 8000 }, qty: "50", weight: "100" },
        { ingredient: mockBall, qty: "200", weight: "25" }
      ],
      extraCosts: [{ amount: 300000 }]
    });
    expect(result.totalCost).toBe(1500000);
    expect(result.outputs.map((o) => o.unitCost)).toEqual([15000, 3750]);
    expect(result.outputs[0].averageCost).toBe(11500);
    expect(result.yieldPerUnit).toBe(25);
  });

  test("today against the usual yield", () => {
    const group = { mainIngredientId: 1, outputs: [{ ingredientId: 3 }, { ingredientId: 2 }] };
    expect(findUsualYield([group], 1, [2, 3])).toBe(group);
    expect(findUsualYield([group], 1, [2])).toBeNull();
    expect(yieldDifference(10, 12.5)).toBe(-20);
    expect(yieldDifference(10, undefined)).toBeNull();
  });
});
