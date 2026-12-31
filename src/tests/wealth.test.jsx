import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import fs from "fs";
import { QueryClient, QueryClientProvider } from "react-query";
import { toast } from "sonner";
import WealthTab from "../page/accounting/WealthTab";
import { cancelWealth, getWealth, saveWealth } from "@/services/accounting";

const mockLocale = JSON.parse(fs.readFileSync("public/locales/id/translation.json", "utf8"));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, opts) =>
      (mockLocale[k] ?? k).replace(/{{\s*(\w+)\s*}}/g, (m, name) => String(opts?.[name] ?? m))
  })
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));
jest.mock("@/services/accounting", () => ({
  getWealth: jest.fn(),
  saveWealth: jest.fn(),
  cancelWealth: jest.fn()
}));
// The key helper lives next to the drawer screen, which imports this service.
jest.mock("@/services/cash-register", () => ({}));
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const FRIDGE = {
  id: 4,
  name: "Kulkas",
  date: "2026-12-05",
  price: 4800000,
  lifeMonths: 48,
  monthsBooked: 2,
  monthly: 100000,
  value: 4600000,
  status: "active",
  disposedDate: null,
  proceeds: null
};
const LOAN = {
  id: 9,
  lender: "Koperasi",
  date: "2026-12-10",
  amount: 5000000,
  dueDate: null,
  outstanding: 4000000,
  interestPaid: 50000,
  payments: [{ id: 21, date: "2026-12-20", principal: 1000000, interest: 50000 }]
};
const page = (over = {}) => ({
  data: {
    today: "2026-12-30",
    opening: { date: "2026-12-01" },
    has: [
      { code: "1000", name: "Cash", amount: 300000 },
      { code: "1999", name: "Titipan", amount: 700000 }
    ],
    owes: [{ code: "2300", name: "Loans", amount: 4000000 }],
    totalHas: 1000000,
    totalOwes: 4000000,
    net: -3000000,
    assets: [],
    loans: [],
    ...over
  }
});
const show = (props = { storeId: 7 }) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WealthTab {...props} />
    </QueryClientProvider>
  );
const openForm = async (name) => {
  fireEvent.click(await screen.findByRole("button", { name }));
  return within(screen.getByRole("dialog"));
};
const fill = (form, label, value) =>
  fireEvent.change(form.getByLabelText(label), { target: { value } });
const pick = (form, name) => fireEvent.click(form.getByRole("button", { name }));
// The form locks its button for a moment after each try.
const save = async (form) => {
  await waitFor(() => expect(form.getByRole("button", { name: "Simpan" })).toBeEnabled());
  pick(form, "Simpan");
};

beforeEach(() => {
  jest.clearAllMocks();
  getWealth.mockResolvedValue(page());
  saveWealth.mockResolvedValue({ data: {} });
  cancelWealth.mockResolvedValue({});
});

test("shows what the outlet has and owes in plain words", async () => {
  show();
  expect(await screen.findByText("Uang tunai")).toBeInTheDocument();
  expect(screen.getByText("Titipan")).toBeInTheDocument();
  expect(screen.getByText("Pinjaman", { selector: "dt" })).toBeInTheDocument();
  expect(screen.getByText(/3\.000\.000/)).toHaveTextContent(/-/);
});

test("an asset is bought over the chosen years; the monthly cost is shown first", async () => {
  show();
  const form = await openForm("Tambah aset");
  await save(form);
  await waitFor(() => expect(form.getByRole("alert")).toHaveTextContent("Isi namanya dulu."));
  fill(form, "Nama aset", "Kulkas");
  fill(form, "Harga beli", "4800000");
  expect(form.getByText(/^Jadi biaya Rp\s?100\.000 per bulan/)).toBeInTheDocument();
  fill(form, "Tanggal", "2026-11-30");
  await save(form);
  await waitFor(() => expect(form.getByRole("alert")).toHaveTextContent(/saldo awal/));
  fill(form, "Tanggal", "2026-12-05");
  await save(form);
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Aset tercatat"));
  expect(saveWealth).toHaveBeenCalledWith("assets", {
    store: 7,
    name: "Kulkas",
    price: 4800000,
    lifeMonths: 48,
    paidFrom: "bank",
    date: "2026-12-05",
    idempotencyKey: expect.any(String)
  });
});

test("an asset of the opening balance takes its date; land has no life", async () => {
  show();
  const form = await openForm("Tambah aset");
  fill(form, "Nama aset", "Tanah");
  fill(form, "Harga beli", "3000000");
  pick(form, "Tanah (tidak menyusut)");
  pick(form, "Sudah di saldo awal");
  expect(form.queryByLabelText("Tanggal")).toBeNull();
  saveWealth.mockRejectedValueOnce({
    response: { data: { code: "MORE_THAN_OPENING_BALANCE" } }
  });
  await save(form);
  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      "Harganya lebih besar dari sisa nilai peralatan di saldo awal."
    )
  );
  expect(saveWealth.mock.calls[0][1]).toMatchObject({
    lifeMonths: null,
    paidFrom: "opening",
    date: "2026-12-01"
  });
});

test("selling and cancelling an asset", async () => {
  getWealth.mockResolvedValue(page({ assets: [FRIDGE] }));
  show();
  expect(await screen.findByText(/^Rp\s?100\.000 per bulan, 2 dari 48 bulan$/)).toBeInTheDocument();
  const form = await openForm("Jual atau buang Kulkas");
  fill(form, "Laku berapa?", "4000000");
  await save(form);
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Kulkas sudah dilepas"));
  expect(saveWealth).toHaveBeenCalledWith(
    "assets/4/dispose",
    expect.objectContaining({ proceeds: 4000000, proceedsTo: "cash", date: "2026-12-30" })
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Batalkan aset Kulkas" }));
  expect(cancelWealth).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Ya, batalkan" }));
  await waitFor(() => expect(cancelWealth).toHaveBeenCalledWith(7, "assets/4"));
});

test("paying a loan: never more than owed, and a lost answer is sent again with the same key", async () => {
  getWealth.mockResolvedValue(page({ loans: [LOAN] }));
  show();
  const form = await openForm("Bayar pinjaman Koperasi");
  await save(form);
  await waitFor(() =>
    expect(form.getByRole("alert")).toHaveTextContent("Isi pokok atau bunganya.")
  );
  fill(form, "Pokok", "4000001");
  await save(form);
  await waitFor(() =>
    expect(form.getByRole("alert")).toHaveTextContent(/lebih besar dari sisa utang/)
  );
  expect(saveWealth).not.toHaveBeenCalled();
  fill(form, "Pokok", "4000000");
  saveWealth.mockRejectedValueOnce(new Error("Network Error"));
  await save(form);
  await waitFor(() => expect(toast.error.mock.calls[0]?.[0]).toMatch(/tidak akan tercatat dua/));
  await waitFor(() => expect(form.getByRole("button", { name: "Simpan" })).toBeEnabled());
  await save(form);
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Pembayaran tercatat"));
  const [first, second] = saveWealth.mock.calls;
  expect(first[0]).toBe("loans/9/payments");
  expect(first[1]).toEqual(second[1]);
});

test("a paid loan is cancelled payment by payment", async () => {
  getWealth.mockResolvedValue(page({ loans: [LOAN] }));
  show();
  const undo = await screen.findByRole("button", { name: /^Batalkan pembayaran/ });
  expect(screen.queryByRole("button", { name: "Batalkan pinjaman Koperasi" })).toBeNull();
  fireEvent.click(undo);
  fireEvent.click(screen.getByRole("button", { name: "Ya, batalkan" }));
  await waitFor(() => expect(cancelWealth).toHaveBeenCalledWith(7, "loan-payments/21"));
});

test("with all outlets shown it asks to pick one", () => {
  show({ storeId: null, isAll: true });
  expect(screen.getByText(/Pilih satu toko/)).toBeInTheDocument();
  expect(getWealth).not.toHaveBeenCalled();
});

test("every text the tab uses exists, in both languages and both copies", () => {
  const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
  const keysOf = (file) =>
    Object.keys(read(file)).filter((k) => k.startsWith("page.accounting.wealth."));
  const all = keysOf("public/locales/id/translation.json");
  for (const f of ["public/locales/en/translation.json", "src/i18n/id.json", "src/i18n/en.json"])
    expect(keysOf(f)).toEqual(all);
  const source = ["WealthTab.jsx", "WealthDialogs.jsx"]
    .map((f) => fs.readFileSync(`src/page/accounting/${f}`, "utf8"))
    .join("");
  const used = [...source.matchAll(/`\$\{KEY\}\.([\w.]+)`/g)].map((m) => m[1]);
  expect(used.length).toBeGreaterThan(50);
  expect(used.filter((k) => !all.includes(`page.accounting.wealth.${k}`))).toEqual([]);
});
