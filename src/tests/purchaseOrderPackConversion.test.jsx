import React from "react";
import { act, render, renderHook, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { usePoItemGroups } from "../page/purchase-order/usePoItemGroups";
import { buildItemsPayload } from "../page/purchase-order/poForm";
import PoConversionHint from "../page/purchase-order/PoConversionHint";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k, o) => (o ? `${k} ${JSON.stringify(o)}` : k) })
}));

const bread = {
  id: 9,
  name: "Roti Tawar",
  unit: "pack",
  baseUnit: "lembar",
  conversionFactor: "10.0000"
};
const suppliers = [
  {
    id: 5,
    name: "Toko Roti",
    products: [
      { id: 1, productId: null, name: "roti tawar ", unit: "pack", price: 15000 },
      { id: 2, productId: null, name: "Selai", unit: "pack", price: 9000 },
      { id: 3, productId: 90, name: "Roti Tawar", unit: "pack", price: 20000 }
    ]
  }
];
const setup = (ingredients = [bread]) =>
  renderHook(() =>
    usePoItemGroups({
      initialGroups: [{ supplier: 5, items: [{ name: "", qty: 5, unit: "pcs", price: 0 }] }],
      suppliers,
      ingredients
    })
  );
const line = (result) => buildItemsPayload(result.current.groups, false)[0];

describe("a purchase line takes the pack size from the ingredient", () => {
  test("5 packs of bread are ordered as 10 slices each", () => {
    const { result } = setup();
    act(() => result.current.pickItemOption(0, 0, "sp-1"));
    expect(line(result)).toMatchObject({ quantity: 5, unit: "pack", conversionToBase: 10 });
  });

  test("switching the unit to slices and back keeps the conversion right", () => {
    const { result } = setup();
    act(() => result.current.pickItemOption(0, 0, "sp-1"));
    act(() => result.current.updateItemUnit(0, 0, "lembar"));
    expect(line(result).conversionToBase).toBe(1);
    act(() => result.current.updateItemUnit(0, 0, "pack"));
    expect(line(result).conversionToBase).toBe(10);
  });

  test("an item without a matching ingredient, or linked to a product, stays 1", () => {
    const { result } = setup();
    act(() => result.current.pickItemOption(0, 0, "sp-2"));
    expect(line(result).conversionToBase).toBe(1);
    act(() => result.current.pickItemOption(0, 0, "sp-3"));
    expect(line(result).conversionToBase).toBe(1);
  });

  test("the hint says what goes into stock, or asks for an unknown unit", () => {
    const { rerender } = render(
      <PoConversionHint item={{ qty: 5, unit: "pack", conversionToBase: 10 }} ingredient={bread} />
    );
    expect(screen.getByText(/conversionResult.*"total":"50","base":"lembar"/)).toBeInTheDocument();
    rerender(
      <PoConversionHint item={{ qty: 5, unit: "box", conversionToBase: 1 }} ingredient={bread} />
    );
    expect(screen.getByText(/conversionAsk/)).toBeInTheDocument();
  });
});
