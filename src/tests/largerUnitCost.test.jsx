import React from "react";
import { render } from "@testing-library/react";
import "@testing-library/jest-dom";
import LargerUnitCost from "../page/ingredient-processing/LargerUnitCost";

const text = (props) =>
  render(<LargerUnitCost {...props} />).container.textContent.replace(/\u00a0/g, " ");

test("cost per ml or gram is repeated per liter or kg; pieces are left alone", () => {
  expect(text({ cost: 8.3, unit: "ml" })).toBe("= Rp 8.300 / liter");
  expect(text({ cost: 0.5, unit: "gram" })).toBe("= Rp 500 / kg");
  expect(text({ cost: 4377, unit: "butir" })).toBe("");
  expect(text({ cost: 0, unit: "ml" })).toBe("");
});
