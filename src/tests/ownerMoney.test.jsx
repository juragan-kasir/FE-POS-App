import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import fs from "fs";
import { QueryClient, QueryClientProvider } from "react-query";
import { toast } from "sonner";
import OwnerMoneyTab from "../page/accounting/OwnerMoneyTab";
import { moneyProblem, monthRange, shiftMonth } from "../page/accounting/ownerMoney";
import { cancelOwnerMoney, getOwnerMoney, recordOwnerMoney } from "@/services/accounting";
import { decideCashMovement, decideCashVariance } from "@/services/cash-register";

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
jest.mock("../page/accounting/OpeningBalance", () => () => null);
jest.mock("@/services/accounting", () => ({
  getOwnerMoney: jest.fn(),
  recordOwnerMoney: jest.fn(),
  cancelOwnerMoney: jest.fn()
}));
jest.mock("@/services/cash-register", () => ({
  decideCashMovement: jest.fn(),
  decideCashVariance: jest.fn()
}));
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const page = (over = {}) => ({
  data: {
    today: "2026-12-30",
    drawer: { id: 3 },
    opening: { date: "2026-12-01", entryNumber: "JV-1" },
    balances: { cash: 300000, bank: 2000000 },
    rows: [],
    waiting: { movements: [], variances: [] },
    ...over
  }
});
const show = (props = { storeId: 7 }) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OwnerMoneyTab {...props} />
    </QueryClientProvider>
  );
const openForm = async (name) => {
  fireEvent.click(await screen.findByRole("button", { name }));
  return within(screen.getByRole("dialog"));
};
const amount = (form, value) =>
  fireEvent.change(form.getByLabelText("Nominal"), { target: { value } });
const save = (form) => fireEvent.click(form.getByRole("button", { name: "Simpan" }));

beforeEach(() => {
  jest.clearAllMocks();
  getOwnerMoney.mockResolvedValue(page());
  recordOwnerMoney.mockResolvedValue({ data: { status: "active" } });
  cancelOwnerMoney.mockResolvedValue({});
  decideCashMovement.mockResolvedValue({});
  decideCashVariance.mockResolvedValue({});
});

test("money taken from the open drawer is recorded today", async () => {
  show();
  const form = await openForm(/^Ambil uang pribadi/);
  amount(form, "50.000");
  save(form);
  await waitFor(() => expect(toast.success).toHaveBeenCalled());
  expect(recordOwnerMoney).toHaveBeenCalledWith({
    store: 7,
    kind: "draw",
    amount: 50000,
    from: "drawer",
    date: "2026-12-30",
    notes: "",
    idempotencyKey: expect.any(String)
  });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("other income needs a source; a lost answer is sent again with the same key", async () => {
  show();
  const form = await openForm(/^Pemasukan lain/);
  amount(form, "15000");
  save(form);
  expect(await form.findByRole("alert")).toHaveTextContent("Tulis dari mana uangnya.");
  expect(recordOwnerMoney).not.toHaveBeenCalled();

  fireEvent.change(form.getByLabelText("Dari mana uangnya?"), { target: { value: "Kardus" } });
  recordOwnerMoney.mockRejectedValueOnce(new Error("Network Error"));
  save(form);
  await waitFor(() => expect(toast.error.mock.calls[0]?.[0]).toMatch(/tidak akan tercatat dua/));
  await waitFor(() => expect(form.getByRole("button", { name: "Simpan" })).toBeEnabled());
  save(form);
  await waitFor(() => expect(toast.success).toHaveBeenCalled());
  const keys = recordOwnerMoney.mock.calls.map(([body]) => body.idempotencyKey);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
});

test("a closed drawer cannot be picked", async () => {
  getOwnerMoney.mockResolvedValue(page({ drawer: null }));
  show();
  const form = await openForm(/^Setor modal/);
  expect(form.queryByRole("button", { name: "Laci kasir" })).toBeNull();
  expect(form.getByLabelText("Tanggal")).toHaveValue("2026-12-30");
});

test("a withdrawal above the limit says it waits", async () => {
  recordOwnerMoney.mockResolvedValue({ data: { status: "pending_approval" } });
  show();
  const form = await openForm(/^Ambil uang pribadi/);
  amount(form, "900000");
  save(form);
  await waitFor(() => expect(toast.warning.mock.calls[0]?.[0]).toBe("Menunggu persetujuan"));
  expect(toast.success).not.toHaveBeenCalled();
});

test("the owner decides withdrawals and drawer differences", async () => {
  getOwnerMoney.mockResolvedValue(
    page({
      waiting: {
        movements: [{ id: 5, type: "cash_out", amount: 900000, at: "2026-12-30T03:00:00Z" }],
        variances: [
          {
            id: 9,
            variance: -60000,
            expectedCash: 65000,
            closingBalance: 5000,
            closedAt: "2026-12-30T04:00:00Z"
          }
        ]
      }
    })
  );
  show();
  const out = within(await screen.findByRole("group", { name: /^Ambil Rp\s?900\.000 dari laci/ }));
  fireEvent.click(out.getByRole("button", { name: "Tolak" }));
  await waitFor(() => expect(decideCashMovement).toHaveBeenCalledWith(5, "reject"));
  const short = within(screen.getByRole("group", { name: /^Uang laci kurang Rp\s?60\.000/ }));
  await waitFor(() => expect(short.getByRole("button", { name: "Setujui" })).toBeEnabled());
  fireEvent.click(short.getByRole("button", { name: "Setujui" }));
  await waitFor(() => expect(decideCashVariance).toHaveBeenCalledWith(9, "approve"));
});

test("an entry is cancelled only after confirming", async () => {
  const row = { kind: "capital", from: null, to: "bank", amount: 1000000, date: "2026-12-30" };
  getOwnerMoney.mockResolvedValue(
    page({
      rows: [
        { ...row, id: "books-4", status: "active", notes: "Setor modal", canCancel: true },
        { ...row, id: "books-3", status: "reversed", notes: "", canCancel: false }
      ]
    })
  );
  show();
  const undo = await screen.findAllByRole("button", { name: /^Batalkan Setor modal/ });
  expect(undo).toHaveLength(1);
  fireEvent.click(undo[0]);
  expect(cancelOwnerMoney).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Ya, batalkan" }));
  await waitFor(() => expect(cancelOwnerMoney).toHaveBeenCalledWith(7, "books-4"));
});

test("balances stay hidden until there is an opening balance", async () => {
  getOwnerMoney.mockResolvedValue(page({ opening: null }));
  show();
  await screen.findByText("Riwayat");
  expect(screen.queryByText("Laci dan simpanan")).toBeNull();
});

test("with all outlets shown it asks to pick one", () => {
  show({ storeId: null, isAll: true });
  expect(screen.getByText(/Pilih satu toko/)).toBeInTheDocument();
  expect(getOwnerMoney).not.toHaveBeenCalled();
});

test("months and refusals", () => {
  expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  expect(monthRange("2028-02")).toEqual({ startDate: "2028-02-01", endDate: "2028-02-29" });
  const draft = { kind: "transfer", amount: 1, from: "bank", to: "bank", date: "", notes: "" };
  expect(moneyProblem(draft, "2026-12-30")).toBe("samePlace");
  const early = { ...draft, kind: "capital", date: "2026-11-30" };
  expect(moneyProblem(early, "2026-12-30", "2026-12-01")).toBe("beforeOpening");
});

test("every text exists in both languages and both copies", () => {
  const keysOf = (file) =>
    Object.keys(JSON.parse(fs.readFileSync(file, "utf8"))).filter((k) =>
      k.startsWith("page.accounting.money.")
    );
  const all = keysOf("public/locales/id/translation.json");
  expect(all.length).toBeGreaterThan(60);
  for (const f of ["public/locales/en/translation.json", "src/i18n/id.json", "src/i18n/en.json"])
    expect(keysOf(f)).toEqual(all);
});
