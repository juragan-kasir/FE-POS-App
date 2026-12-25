import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import CashRegisterDetail from "../page/cash-register/CashRegisterDetail";
import { getZReport } from "@/services/cash-register";
import { getOrdersByStore } from "@/services/order";

// Batch B: /cash-register/history/detail rendered a frozen snapshot next to
// an unrelated store+date order list with no inclusion rules. It must now
// fetch the Z-report reconciliation, render the live breakdown, and badge
// every history row as included/excluded with the backend reason code.

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, opts) => (opts?.count != null ? `${k}:${opts.count}` : k)
  })
}));

jest.mock("react-cookie", () => ({
  useCookies: () => [{ activeStore: "1" }]
}));

jest.mock("@/services/order", () => ({
  getOrdersByStore: jest.fn()
}));

jest.mock("@/services/cash-register", () => ({
  getZReport: jest.fn()
}));

jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => jest.fn(),
  useLocation: () => ({
    state: {
      item: {
        id: 5001,
        store: 1,
        status: "closed",
        openingBalance: 200000,
        totalSales: 0,
        totalExpenses: 0,
        closingBalance: 200000,
        openedAt: "2026-09-12T10:00:00.000Z",
        closedAt: "2026-09-12T10:05:00.000Z",
        storeData: { name: "Store A" },
        userData: { fullName: "angga" }
      }
    }
  })
}));

const REPORT = {
  register: { id: 5001, openingBalance: 200000, closingBalance: 200000 },
  summary: {
    totalSales: 83250,
    totalExpenses: 15000,
    totalCashPayment: 27750,
    activeCashIn: 5000,
    activeCashOut: 2000,
    expectedCash: 235750,
    variance: -35750
  },
  expenses: [{ category: "Lainnya", amount: 15000, count: 1 }],
  reconciliation: {
    window: { openedAt: "2026-09-12T10:00:00.000Z", endAt: "2026-09-12T10:05:00.000Z" },
    sales: {
      eligible: {
        count: 2,
        total: 83250,
        orderIds: [101, 102],
        byPaymentMethod: [
          { type: "cash", orders: 1, amount: 27750 },
          { type: "qris", orders: 1, amount: 55500 }
        ]
      },
      excluded: [
        { code: "UNPAID", reason: "x", count: 1, total: 27750, orderIds: [103] },
        { code: "CANCELLED_VOID", reason: "x", count: 1, total: 27750, orderIds: [104] }
      ]
    },
    expenses: {
      includedCash: { count: 1, total: 15000, expenseIds: [201] },
      records: [
        {
          id: 201,
          amount: 15000,
          category: "Lainnya",
          createdAt: "2026-09-12T10:02:00.000Z",
          notes: "parkir",
          createdBy: 7
        }
      ],
      excluded: [{ code: "NOT_APPROVED", reason: "x", count: 1, total: 30000 }]
    },
    movements: {
      cashIn: { count: 1, total: 5000 },
      cashOut: { count: 1, total: 2000 },
      pending: { count: 0, total: 0 }
    }
  }
};

const ORDERS = [
  {
    id: 101,
    orderNumber: "ORD-101",
    status: "served",
    paymentMethod: "cash",
    totalPrice: 27750,
    createdAt: "2026-09-12T10:02:00.000Z"
  },
  {
    id: 103,
    orderNumber: "ORD-103",
    status: "preparing",
    paymentMethod: "qris",
    totalPrice: 27750,
    createdAt: "2026-09-12T10:03:00.000Z"
  }
];

// Batch 4: outside-window population behind the OUTSIDE_WINDOW bucket.
const OUTSIDE_ORDERS = [
  {
    id: 201,
    orderNumber: "ORD-201",
    status: "served",
    paymentMethod: "cash",
    totalPrice: 10000,
    createdAt: "2026-09-11T10:00:00.000Z"
  }
];

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        <CashRegisterDetail />
      </QueryClientProvider>
    </MemoryRouter>
  );
};

describe("CashRegisterDetail reconciliation (Batch B)", () => {
  beforeEach(() => {
    getZReport.mockResolvedValue({ data: REPORT });
    // Default: in-window orders for the main table, empty outside history.
    // Batch 4 tests override the outside branch per-test below.
    getOrdersByStore.mockImplementation((payload) =>
      payload?.window === "outside"
        ? Promise.resolve({ data: [], pagination: { total: 0 } })
        : Promise.resolve({ data: ORDERS })
    );
  });

  test("fetches the Z-report for the register and renders the live sales total", async () => {
    renderPage();
    await waitFor(() => expect(getZReport).toHaveBeenCalledWith(5001));
    // Live eligible total (83.250), NOT the frozen snapshot (0).
    expect(await screen.findByText("Rp 83.250")).toBeInTheDocument();
  });

  test("renders the payment-method breakdown and exclusion buckets", async () => {
    renderPage();
    expect(
      await screen.findByText("page.cashRegister.detail.salesBreakdown", { exact: false })
    ).toBeInTheDocument();
    expect(screen.getByText("page.cashRegister.detail.salesExcluded")).toBeInTheDocument();
    expect(screen.getByText("Tunai · 1x")).toBeInTheDocument();
    expect(screen.getByText("QRIS · 1x")).toBeInTheDocument();
    expect(screen.getByText("page.cashRegister.detail.reason.UNPAID · 1x")).toBeInTheDocument();
  });

  test("badges history rows as included or excluded with the backend reason", async () => {
    renderPage();
    expect(await screen.findByText("page.cashRegister.detail.included")).toBeInTheDocument();
    expect(screen.getByText("page.cashRegister.detail.reason.UNPAID")).toBeInTheDocument();
  });

  test("falls back to the stored snapshot when the report is unreachable", async () => {
    getZReport.mockRejectedValue(new Error("network down"));
    renderPage();
    // Snapshot aggregates still render (opening + closing both 200.000);
    // no live breakdown sections.
    const snapshotValues = await screen.findAllByText("Rp 200.000");
    expect(snapshotValues.length).toBeGreaterThanOrEqual(2);
    expect(
      screen.queryByText("page.cashRegister.detail.salesBreakdown", { exact: false })
    ).not.toBeInTheDocument();
  });

  test("requests history by register window id, never by opening calendar date (Batch 4)", async () => {
    renderPage();
    await waitFor(() => expect(getOrdersByStore).toHaveBeenCalled());
    // Register lifecycle window is resolved server-side from the id —
    // the opening calendar date must never be used as the order filter,
    // or multi-day registers silently show the wrong day's orders.
    // Phase 39 Batch 6A: page/limit are now real pagination params (page 1,
    // limit 50) instead of the old hardcoded limit:100 with no page state.
    expect(getOrdersByStore).toHaveBeenCalledWith({
      location: 1,
      cashRegisterId: 5001,
      page: 1,
      limit: 50
    });
    for (const call of getOrdersByStore.mock.calls) {
      expect(call[0]).not.toHaveProperty("date");
    }
  });

  test("fetches the outside-window history by register id (Batch 4)", async () => {
    getOrdersByStore.mockImplementation((payload) =>
      payload?.window === "outside"
        ? Promise.resolve({
            data: OUTSIDE_ORDERS,
            pagination: { total: 1, page: 1, limit: 100, totalPages: 1 }
          })
        : Promise.resolve({ data: ORDERS })
    );
    renderPage();
    await waitFor(() =>
      expect(getOrdersByStore).toHaveBeenCalledWith({
        location: 1,
        cashRegisterId: 5001,
        window: "outside",
        page: 1,
        limit: 50
      })
    );
    expect(await screen.findByText("page.cashRegister.detail.outsideHistory")).toBeInTheDocument();
    expect(screen.getByText("ORD-201")).toBeInTheDocument();
  });

  test("shows transaction dates and period badges (Batch 4)", async () => {
    getOrdersByStore.mockImplementation((payload) =>
      payload?.window === "outside"
        ? Promise.resolve({ data: OUTSIDE_ORDERS, pagination: { total: 1 } })
        : Promise.resolve({ data: ORDERS })
    );
    renderPage();
    const dateHeaders = await screen.findAllByText("page.cashRegister.detail.tableDate");
    expect(dateHeaders.length).toBe(2);
    // Both in-window rows badge "in period"; the outside row badges "outside".
    const inBadges = await screen.findAllByText("page.cashRegister.detail.inPeriod");
    expect(inBadges.length).toBe(2);
    expect(await screen.findByText("page.cashRegister.detail.outsidePeriod")).toBeInTheDocument();
  });

  // Phase 39 Finding #3: "Jumlah Transaksi" previously used orders.length,
  // the fetched page length, so a register with more in-window transactions
  // than the page limit silently under-reported the badge. It must use
  // pagination.total (the distinct in-window count) instead.
  test("shows the authoritative pagination total, not the fetched page length, for Jumlah Transaksi (Finding #3)", async () => {
    const page = Array.from({ length: 100 }, (_, i) => ({
      id: i + 1,
      orderNumber: `ORD-${i + 1}`,
      status: "served",
      paymentMethod: "cash",
      totalPrice: 1000,
      createdAt: "2026-09-12T10:02:00.000Z"
    }));
    getOrdersByStore.mockImplementation((payload) =>
      payload?.window === "outside"
        ? Promise.resolve({ data: [], pagination: { total: 0 } })
        : Promise.resolve({
            data: page,
            pagination: { total: 101, page: 1, limit: 100, totalPages: 2 }
          })
    );
    renderPage();
    expect(
      await screen.findByText("page.cashRegister.detail.transactionCount:101")
    ).toBeInTheDocument();
    expect(
      screen.queryByText("page.cashRegister.detail.transactionCount:100")
    ).not.toBeInTheDocument();
  });

  test("shows 1 for a single-transaction register (Finding #3 normal case)", async () => {
    getOrdersByStore.mockImplementation((payload) =>
      payload?.window === "outside"
        ? Promise.resolve({ data: [], pagination: { total: 0 } })
        : Promise.resolve({
            data: [ORDERS[0]],
            pagination: { total: 1, page: 1, limit: 100, totalPages: 1 }
          })
    );
    renderPage();
    expect(
      await screen.findByText("page.cashRegister.detail.transactionCount:1")
    ).toBeInTheDocument();
  });

  // Phase 39 Batch 6-prereq: register timestamps must render in the
  // store's timezone (report.store.timezone), not the viewer's/test
  // process's local timezone (this suite runs with TZ=Asia/Jakarta).
  test("renders the register window in the store's timezone, not the local/browser timezone (Batch 6-prereq)", async () => {
    getZReport.mockResolvedValue({
      data: {
        ...REPORT,
        store: { id: 1, name: "Store A", timezone: "America/New_York" },
        reconciliation: {
          ...REPORT.reconciliation,
          window: {
            openedAt: "2026-09-12T10:00:00.000Z",
            endAt: "2026-09-12T12:00:00.000Z"
          }
        }
      }
    });
    renderPage();
    // 10:00 UTC in America/New_York (EDT, UTC-4 in September) is 06:00 —
    // in the test process's own Asia/Jakarta (+7) local time it would
    // instead render as 17:00, so this proves the store's timezone wins
    // over the local/browser one.
    expect(await screen.findByText(/06\.00\.00/)).toBeInTheDocument();
    expect(screen.queryByText(/17\.00\.00/)).not.toBeInTheDocument();
  });

  test("falls back to the default timezone when store timezone is missing (Batch 6-prereq normal case)", async () => {
    getZReport.mockResolvedValue({
      data: {
        ...REPORT,
        reconciliation: {
          ...REPORT.reconciliation,
          window: {
            openedAt: "2026-09-12T10:00:00.000Z",
            endAt: "2026-09-12T12:00:00.000Z"
          }
        }
      }
    });
    renderPage();
    // No store.timezone on the payload → falls back to Asia/Jakarta
    // (DEFAULT_TIMEZONE), matching this suite's existing fixtures/behavior.
    expect(await screen.findByText(/17\.00\.00/)).toBeInTheDocument();
  });
});
