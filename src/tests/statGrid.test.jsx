/* eslint-disable no-undef */
import fs from "fs";
import path from "path";
import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

import StatCard from "@/components/ui/StatCard";
import StatGrid from "@/components/ui/StatGrid";

test("cards that count nothing are left out", () => {
  render(
    <StatGrid>
      <StatCard label="Total" value={3} />
      <StatCard label="Draft" value={0} />
      <StatCard label="Nonaktif" value="0" />
      <StatCard label="Hari ini" value="Rp 0" />
      <StatCard label="Bulan ini" value="Rp 10.000" />
    </StatGrid>
  );
  expect(screen.getByText("Total")).toBeInTheDocument();
  expect(screen.getByText("Bulan ini")).toBeInTheDocument();
  ["Draft", "Nonaktif", "Hari ini"].forEach((label) =>
    expect(screen.queryByText(label)).not.toBeInTheDocument()
  );
});

test("a card still loading keeps its place; no card means no empty row", () => {
  const { container, rerender } = render(
    <StatGrid>
      <StatCard label="Total" value={0} isLoading />
    </StatGrid>
  );
  expect(screen.getByText("Total")).toBeInTheDocument();
  rerender(
    <StatGrid>
      <StatCard label="Total" value={0} />
    </StatGrid>
  );
  expect(container).toBeEmptyDOMElement();
});

test("list pages put their cards in StatGrid", () => {
  const root = path.resolve(__dirname, "../page");
  // Order status there is folded away by default.
  const except = new Set(["PurchaseOrderList.jsx", "PriceStoreList.jsx"]);
  const missing = fs
    .readdirSync(root, { recursive: true })
    .filter((file) => file.endsWith("List.jsx") && !except.has(path.basename(file)))
    .filter((file) => {
      const source = fs.readFileSync(path.join(root, file), "utf8");
      return source.includes("<StatCard") && !source.includes("<StatGrid");
    });
  expect(missing).toEqual([]);
});
