import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;

jest.mock("@/components/dashboard/QuickExpense", () => () => null);
jest.mock("react-i18next", () => {
  const i18n = jest.requireActual("i18next");
  return {
    useTranslation: () => ({ t: (key, opts) => i18n.t(key, opts), i18n }),
    initReactI18next: { type: "3rdParty", init: () => {} }
  };
});
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() }
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [
    { activeStore: 1, user: { id: 1, store: 1, roleType: "cashier", accessMenu: [] } }
  ]
}));
jest.mock("@/hooks/useUserSession", () => ({
  useUserSession: () => ({ id: 1, store: 1, roleType: "cashier", accessMenu: [] })
}));
jest.mock("@/services/socket", () => ({
  useSocket: () => ({ newNotification: null, setNewNotification: jest.fn() })
}));
jest.mock("@/services/notification", () => ({
  getAllNotifications: jest.fn(),
  markAsRead: jest.fn(),
  markAllAsRead: jest.fn(),
  getUnreadCount: jest.fn()
}));
jest.mock("@/services/shift", () => ({ getAllShift: jest.fn() }));
jest.mock("@/services/cash-register", () => ({ getCurrentCashRegister: jest.fn() }));
jest.mock("@/services/dashboard", () => ({ getDashboardSummary: jest.fn() }));
jest.mock("@/services/attendance", () => ({ getMyAttendance: jest.fn() }));
jest.mock("@/services/shiftSwap", () => ({ getShiftSwaps: jest.fn() }));
jest.mock("@/components/organism/AttendanceModal", () => ({
  __esModule: true,
  default: () => null
}));
jest.mock("@/page/shift/SwapShiftModal", () => ({ __esModule: true, default: () => null }));
jest.mock("@/page/shift/CancelSwapDialog", () => ({ __esModule: true, default: () => null }));

import {
  getAllNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead
} from "@/services/notification";
import { getAllShift } from "@/services/shift";
import { getCurrentCashRegister } from "@/services/cash-register";
import { getDashboardSummary } from "@/services/dashboard";
import { getMyAttendance } from "@/services/attendance";
import { getShiftSwaps } from "@/services/shiftSwap";
import NotificationPage from "../page/notification/NotificationPage";
import DashboardUser from "../page/dashboard-user/DashboardUser";

const knownEnglish = {
  id: 1,
  type: "product_created",
  title: "New Product Added",
  description: 'Product "Kopi" has been added.',
  isRead: false,
  createdAt: new Date("2026-12-14T03:00:00Z").toISOString()
};
const unknownType = {
  id: 2,
  type: "unknown_thing",
  title: "Pesan dari server",
  description: "deskripsi dari BE",
  isRead: true,
  createdAt: new Date("2026-12-14T03:00:00Z").toISOString()
};

const renderWithClient = (ui) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  getAllNotifications.mockResolvedValue({ data: [knownEnglish], pagination: {} });
  getUnreadCount.mockResolvedValue({ data: { count: 1 } });
  markAsRead.mockResolvedValue({ data: {} });
  markAllAsRead.mockResolvedValue({ data: {} });
  getAllShift.mockResolvedValue({ data: [] });
  getCurrentCashRegister.mockResolvedValue({ data: null });
  getDashboardSummary.mockResolvedValue({ data: {} });
  getMyAttendance.mockResolvedValue({ data: [] });
  getShiftSwaps.mockResolvedValue({ data: [] });
});

test("NotificationPage list shows the Indonesian label, not the stored English title", async () => {
  renderWithClient(<NotificationPage />);

  expect(await screen.findByText("Produk dibuat")).toBeInTheDocument();
  expect(screen.queryByText("New Product Added")).toBeNull();
});

test("NotificationPage detail dialog uses the Indonesian title in the dialog title and heading", async () => {
  renderWithClient(<NotificationPage />);

  const row = await screen.findByText("Produk dibuat");
  fireEvent.click(row);

  await waitFor(() => {
    expect(screen.getAllByText("Produk dibuat").length).toBeGreaterThanOrEqual(2);
  });
  expect(screen.queryByText("New Product Added")).toBeNull();
});

test("NotificationPage keeps the BE text for an unknown type", async () => {
  getAllNotifications.mockResolvedValue({ data: [unknownType], pagination: {} });
  renderWithClient(<NotificationPage />);

  expect(await screen.findByText("Pesan dari server")).toBeInTheDocument();
});

test("DashboardUser notification widget shows the Indonesian label", async () => {
  renderWithClient(<DashboardUser />);

  expect(await screen.findByText("Produk dibuat")).toBeInTheDocument();
  expect(screen.queryByText("New Product Added")).toBeNull();
});
