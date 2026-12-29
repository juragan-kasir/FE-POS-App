import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import fs from "fs";
import { QueryClient, QueryClientProvider } from "react-query";
import { toast } from "sonner";
import OpeningBalance from "../page/accounting/OpeningBalance";
import {
  cancelOpeningBalance,
  createOpeningBalance,
  getOpeningBalance
} from "@/services/accounting";

const mockLocale = JSON.parse(fs.readFileSync("public/locales/id/translation.json", "utf8"));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, opts) =>
      (mockLocale[k] ?? k).replace(/{{\s*(\w+)\s*}}/g, (m, name) => String(opts?.[name] ?? m))
  })
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/services/accounting", () => ({
  getOpeningBalance: jest.fn(),
  createOpeningBalance: jest.fn(),
  cancelOpeningBalance: jest.fn()
}));

const show = (props = { storeId: 7 }) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OpeningBalance {...props} />
    </QueryClientProvider>
  );
const type = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const openForm = async () =>
  fireEvent.click(await screen.findByRole("button", { name: "Isi Saldo Awal" }));

beforeEach(() => {
  jest.clearAllMocks();
  getOpeningBalance.mockResolvedValue({ data: { entry: null, booked: null } });
  createOpeningBalance.mockResolvedValue({ data: {} });
  cancelOpeningBalance.mockResolvedValue({ data: {} });
});

test("sends only what was filled in; 0 is an answer, blank is not", async () => {
  show();
  await openForm();
  type("Tanggal", "2026-12-01");
  type(/^Uang tunai/, "500000");
  type(/^Saldo bank/, "0");
  type(/^Utang/, "Rp 150.000");
  expect(screen.getByText(/Modal kamu/).parentElement.textContent).toMatch(/350\.000/);
  expect(screen.getByLabelText(/^Saldo bank/).value).toMatch(/0$/);
  fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
  await waitFor(() =>
    expect(createOpeningBalance).toHaveBeenCalledWith({
      store: 7,
      date: "2026-12-01",
      cash: 500000,
      bank: 0,
      debts: 150000
    })
  );
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saldo awal tercatat"));
});

test("nothing filled in: says so and sends nothing", async () => {
  show();
  await openForm();
  fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Isi minimal satu jumlah.");
  expect(createOpeningBalance).not.toHaveBeenCalled();
  await act(async () => {});
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("shows what the books already say before that date", async () => {
  getOpeningBalance.mockResolvedValue({
    data: { entry: null, booked: { cash: -1391620, bank: 0 } }
  });
  show();
  await openForm();
  expect(
    await screen.findByText(/Di catatan sebelum tanggal ini: .*1\.391\.620/)
  ).toBeInTheDocument();
  expect(screen.getAllByText(/Di catatan sebelum/)).toHaveLength(1);
});

test("a known refusal is told in plain words", async () => {
  createOpeningBalance.mockRejectedValue({ response: { data: { code: "NOTHING_TO_BOOK" } } });
  show();
  await openForm();
  type(/^Uang tunai/, "1000");
  fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
  await waitFor(() => expect(toast.error.mock.calls[0][0]).toMatch(/Catatan sudah sama/));
  // what was typed is still there to correct
  expect(screen.getByLabelText(/^Uang tunai/).value).toMatch(/1\.000/);
});

test("once recorded it shows the date and can only be cancelled", async () => {
  getOpeningBalance.mockResolvedValue({
    data: { entry: { date: "2026-12-01", entryNumber: "JV-0007-000001" }, booked: null }
  });
  show();
  expect(await screen.findByText(/JV-0007-000001/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Isi Saldo Awal" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Batalkan & Isi Ulang" }));
  expect(cancelOpeningBalance).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Ya, batalkan" }));
  await waitFor(() => expect(cancelOpeningBalance).toHaveBeenCalledWith(7));
});

test("with all outlets shown it asks to pick one", () => {
  show({ storeId: null, isAll: true });
  expect(screen.getByText(/Pilih satu toko/)).toBeInTheDocument();
  expect(getOpeningBalance).not.toHaveBeenCalled();
});
