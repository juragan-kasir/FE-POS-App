import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import AddStockOpname from "../page/stock-opname/AddStockOpname";
import { changeStockOpnameStatus, getStockOpnameById, updateStockOpname } from "../services/stock";
import publicId from "../../public/locales/id/translation.json";
import publicEn from "../../public/locales/en/translation.json";
import bundledId from "../i18n/id.json";
import bundledEn from "../i18n/en.json";

window.ResizeObserver =
  window.ResizeObserver ||
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));
jest.mock("react-router-dom", () => {
  const params = new URLSearchParams("id=5");
  return {
    ...jest.requireActual("react-router-dom"),
    useNavigate: () => jest.fn(),
    useSearchParams: () => [params]
  };
});
jest.mock("../services/stock", () => ({
  addStockOpname: jest.fn(),
  updateStockOpname: jest.fn(),
  changeStockOpnameStatus: jest.fn(),
  downloadStockOpnameTemplate: jest.fn(),
  getStockOpnameById: jest.fn()
}));
jest.mock("@/services/location", () => ({
  getAllLocation: jest.fn(() => Promise.resolve({ data: [{ id: 3, name: "Outlet A" }] }))
}));
jest.mock("@/services/product", () => ({
  getAllProduct: jest.fn(() => Promise.resolve({ data: [] }))
}));

// A draft for a product without a barcode, as the API returns it: decimals as
// text, no code, no remark, nothing in or out, not counted yet.
const draft = {
  id: 5,
  auditDate: "2026-12-23",
  auditor: "Uji",
  notes: "",
  items: [
    {
      id: 1,
      product: 9,
      kodeBarang: null,
      namaBarang: "Produk A",
      satuan: "pcs",
      lokasiId: 3,
      stokAwalJumlah: "25.0000",
      barangMasukJumlah: null,
      barangKeluarJumlah: null,
      stokFisikJumlah: null,
      keterangan: null
    }
  ]
};

const openDraft = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AddStockOpname />
      </MemoryRouter>
    </QueryClientProvider>
  );
  await screen.findByDisplayValue("Produk A");
  // Column order: opening stock, in, out, physical count.
  return screen.getAllByPlaceholderText("0");
};
const complete = () => fireEvent.click(screen.getByText("page.stockOpname.button.saveComplete"));
const total = () =>
  screen.getByText("page.stockOpname.table.totalDifference").parentElement.textContent;

beforeEach(() => {
  getStockOpnameById.mockResolvedValue({ data: draft });
  updateStockOpname.mockReset().mockResolvedValue({ data: { id: 5 } });
  changeStockOpnameStatus.mockReset().mockResolvedValue({});
});

test("the total difference follows every change while typing", async () => {
  const [, , , counted] = await openDraft();
  fireEvent.change(counted, { target: { value: "22" } });
  await waitFor(() => expect(total()).toContain("-3"));
  fireEvent.change(counted, { target: { value: "27" } });
  await waitFor(() => expect(total()).toContain("+2"));
});

test("a product without code, remark or movements can be completed", async () => {
  const [opening, , , counted] = await openDraft();
  expect(opening.value).toBe("25");
  fireEvent.change(counted, { target: { value: "22" } });
  complete();
  await waitFor(() => expect(changeStockOpnameStatus).toHaveBeenCalled());
  expect(updateStockOpname.mock.calls[0][1].items[0]).toMatchObject({
    productId: "9",
    barangMasukJumlah: 0,
    barangKeluarJumlah: 0,
    stokFisikJumlah: 22,
    selisihJumlah: -3
  });
});

test("a missing count is still refused and says which field", async () => {
  await openDraft();
  complete();
  expect(
    await screen.findByText("page.stockOpname.validation.stokFisikRequired")
  ).toBeInTheDocument();
  expect(updateStockOpname).not.toHaveBeenCalled();
});

test("a movement with an impossible amount shows why", async () => {
  const [, incoming, , counted] = await openDraft();
  fireEvent.change(counted, { target: { value: "22" } });
  fireEvent.change(incoming, { target: { value: "1000000" } });
  expect(
    await screen.findByText("page.stockOpname.validation.quantityTooLarge")
  ).toBeInTheDocument();
});

test("the opname list has no leftover English or key-like text", () => {
  const keys = Object.keys(publicId).filter((k) => /^page\.stockOpname\.(stats|list)\./.test(k));
  expect(keys.length).toBeGreaterThan(20);
  const leftover = /\b(Sub|Trend|All|Actions|Items|Failed|Success|Selected|Title|Date|Id)\b/;
  expect(keys.filter((k) => leftover.test(publicId[k]))).toEqual([]);
  keys.forEach((k) => {
    expect(bundledId[k]).toBe(publicId[k]);
    expect(bundledEn[k]).toBe(publicEn[k]);
  });
});
