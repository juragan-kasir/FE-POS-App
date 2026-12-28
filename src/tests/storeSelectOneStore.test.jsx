import React, { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import fs from "fs";
import path from "path";
import StoreSelectCard from "@/components/organism/StoreSelectCard";

/* global __dirname:readonly */
const locations = [
  { id: 1, name: "Pusat" },
  { id: 2, name: "Cabang" }
];

const Harness = ({ initial = [], initialAll = false, onPick, ...props }) => {
  const [stores, setStores] = useState(initial);
  const [all, setAll] = useState(initialAll);
  return (
    <StoreSelectCard
      locations={locations}
      selectedStores={stores}
      onChange={(next) => {
        onPick?.(next);
        setStores(next);
      }}
      allStores={all}
      onAllStoresChange={setAll}
      isSuperAdmin
      user={{}}
      t={(k) => k}
      navigate={jest.fn()}
      {...props}
    />
  );
};
const picked = () =>
  locations
    .map((l) => l.name)
    .filter((name) => screen.queryByRole("button", { name, pressed: true }));

test("a record that keeps one outlet never shows two as chosen", () => {
  render(<Harness oneStore />);
  fireEvent.click(screen.getByRole("button", { name: "Pusat" }));
  fireEvent.click(screen.getByRole("button", { name: "Cabang" }));
  expect(picked()).toEqual(["Cabang"]);
  expect(screen.queryByText("common.selectAll")).toBeNull();
  expect(screen.getByText("page.category.form.storeSection.allStores")).toBeInTheDocument();
});

test("the outlet open in the header is picked, and can still be changed", () => {
  render(<Harness oneStore defaultStoreId="2" />);
  expect(picked()).toEqual(["Cabang"]);
  fireEvent.click(screen.getByRole("button", { name: "Pusat" }));
  expect(picked()).toEqual(["Pusat"]);
});

test("the header outlet never overrides a choice, all outlets, or an unknown id", () => {
  const onPick = jest.fn();
  render(<Harness oneStore defaultStoreId="2" initial={[1]} onPick={onPick} />);
  render(<Harness oneStore defaultStoreId="2" initialAll onPick={onPick} />);
  render(<Harness oneStore defaultStoreId="all" onPick={onPick} />);
  expect(onPick).not.toHaveBeenCalled();
});

test("forms that take several outlets are unchanged", () => {
  render(<Harness />);
  fireEvent.click(screen.getByRole("button", { name: "Pusat" }));
  fireEvent.click(screen.getByRole("button", { name: "Cabang" }));
  expect(picked()).toEqual(["Pusat", "Cabang"]);
});

test("every form that saves only the first outlet uses the one-outlet picker", () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, "../page", file), "utf8");
  for (const file of [
    "bundle/AddBundle.jsx",
    "bundle/EditBundle.jsx",
    "discount/AddDiscount.jsx",
    "discount/EditDiscount.jsx",
    "promo/PromoStoreSection.jsx"
  ])
    expect([file, /<StoreSelectCard\s+oneStore/.test(read(file))]).toEqual([file, true]);
});
