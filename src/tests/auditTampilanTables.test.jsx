import React from "react";
import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { Badge } from "@/components/ui/badge";
import DataTable from "@/components/ui/DataTable";
import { groupsFromOrderItems } from "@/page/purchase-order/poForm";

// Render audit 2026-12-26: purchases of 2,5 kg and labels drawn as a red cross.

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, o) => (key === "common.showing" ? `${o.start}-${o.end}/${o.total}` : key),
    i18n: { language: "id" }
  })
}));

beforeAll(() => {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

test("opening a purchase of 2,5 kg keeps 2,5, so saving does not turn it into 3", () => {
  const [group] = groupsFromOrderItems([
    { ingredientName: "Daging", quantity: "2.5000", price: 128000, conversionToBase: "1000.0000" }
  ]);
  expect(group.items[0]).toMatchObject({ qty: 2.5, conversionToBase: 1000 });
});

test("a badge with a label shows the label, not a red cross", () => {
  const { container } = render(<Badge variant="secondary">Tempo</Badge>);
  expect(screen.getByText("Tempo")).toBeInTheDocument();
  expect(container.querySelector("svg")).toBeNull();
});

test("a badge without a label still marks yes or no", () => {
  const { container } = render(<Badge isActive />);
  expect(container.querySelector("svg")).not.toBeNull();
});

test("the row counter follows the page, and is zero for an empty table", () => {
  const columns = [{ header: "Nama", render: (r) => r.name }];
  const rows = [{ id: 11, name: "K" }];
  const pagination = {
    page: 2,
    totalPages: 2,
    total: 11,
    pageSize: 10,
    onPageChange: () => {},
    onPageSizeChange: () => {}
  };
  const { rerender } = render(
    <DataTable columns={columns} data={rows} pagination={pagination} rowKey="id" />
  );
  expect(screen.getByText("11-11/11")).toBeInTheDocument();
  rerender(
    <DataTable
      columns={columns}
      data={[]}
      pagination={{ ...pagination, page: 1, total: 0 }}
      rowKey="id"
    />
  );
  expect(screen.getByText("0-0/0")).toBeInTheDocument();
});
