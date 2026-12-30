import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import fs from "fs";
import { QueryClient, QueryClientProvider } from "react-query";
import { BalanceSheetTab, JournalTab } from "../page/accounting/AccountingPage";
import { getBalanceSheet, getJournals } from "@/services/accounting";

// DR-36: Owner Drawings is an equity account with a debit balance. It lowers
// equity, so its row must be a minus; drawer journals have their own label.
const RUNTIME_EN = JSON.parse(fs.readFileSync("public/locales/en/translation.json", "utf8"));
const mockLocale = new Map(Object.entries(RUNTIME_EN));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, opts) => {
      const v = mockLocale.get(k);
      if (typeof v !== "string") return k;
      return v.replace(/{{\s*(\w+)\s*}}/g, (m, name) =>
        opts && opts[name] != null ? String(opts[name]) : m
      );
    },
    i18n: { language: "en", changeLanguage: jest.fn() }
  })
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() }
}));

jest.mock("@/services/cash-register", () => ({}));
jest.mock("@/services/accounting", () => ({
  getAccounts: jest.fn(() => Promise.resolve({ data: [] })),
  createAccount: jest.fn(),
  updateAccount: jest.fn(),
  deleteAccount: jest.fn(),
  getJournals: jest.fn(),
  createManualJournal: jest.fn(),
  deleteJournal: jest.fn(),
  getTrialBalance: jest.fn(),
  getIncomeStatement: jest.fn(),
  getBalanceSheet: jest.fn(),
  getAccountingOverview: jest.fn(),
  getOpeningBalance: jest.fn(() => Promise.resolve({ data: { entry: null, booked: null } })),
  createOpeningBalance: jest.fn(),
  cancelOpeningBalance: jest.fn()
}));

jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: [] })
}));

jest.mock("@/components/ui/StoreFilter", () => () => null);

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const renderTab = (tab) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{tab}</QueryClientProvider>);
};

const row = (label) => screen.getByText(label).parentElement.textContent.replace(/\s/g, "");

test("the rows of each group add up to its total, drawings as a minus", async () => {
  getBalanceSheet.mockResolvedValue({
    data: {
      assets: [
        { code: "1000", name: "Cash", normalBalance: "debit", net: 60000 },
        { code: "1390", name: "Depreciation", normalBalance: "credit", net: -5000 }
      ],
      liabilities: [{ code: "2000", name: "Payable", normalBalance: "credit", net: -15000 }],
      equity: [
        { code: "3000", name: "Capital", normalBalance: "credit", net: -80000 },
        { code: "3200", name: "Drawings", normalBalance: "debit", net: 40000 }
      ],
      totalAssets: 55000,
      totalLiabilities: 15000,
      totalEquity: 40000,
      totalLiabilitiesEquity: 55000,
      balanced: true
    }
  });
  renderTab(<BalanceSheetTab storeId={1} />);
  await screen.findByText("1000 · Cash");
  expect(row("1000 · Cash")).toMatch(/Cash-?Rp60\.000$/);
  expect(row("1000 · Cash")).not.toContain("-");
  expect(row("1390 · Depreciation")).toContain("-");
  expect(row("2000 · Payable")).not.toContain("-");
  expect(row("3000 · Capital")).not.toContain("-");
  expect(row("3200 · Drawings")).toContain("-");
  // the footer read the wrong level of the answer and always said "unbalanced, Rp 0"
  expect(screen.getByText(/Balance sheet balanced|balanced/i).textContent).toMatch(/55\.000/);
  expect(screen.queryByText(/unbalanced|not balanced/i)).toBeNull();
});

test("a drawer journal is labelled in words", async () => {
  getJournals.mockResolvedValue({
    data: [
      {
        id: 1,
        store: 1,
        entryNumber: "JV-1",
        date: "2026-12-29",
        description: "Cash movement #1",
        sourceType: "cash_movement",
        status: "posted",
        totalDebit: "5000.00",
        totalCredit: "5000.00",
        lines: []
      }
    ],
    pagination: { total: 1, totalPages: 1 }
  });
  renderTab(<JournalTab storeId={1} />);
  await screen.findByText("JV-1");
  expect(screen.getAllByText("Cash Drawer").length).toBeGreaterThan(0);
});
