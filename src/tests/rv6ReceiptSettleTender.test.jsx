import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import ReceiptModal from "../page/cashier/components/ReceiptModal";
import { getSplitBillByOrder } from "../services/split-bill";
import { getOrderById } from "@/services/order";
import { printViaBrowser } from "@/utils/thermalPrint";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));
jest.mock("@/utils/thermalPrint", () => ({ printReceipt: jest.fn(), printViaBrowser: jest.fn() }));
jest.mock("@/services/order", () => ({ getOrderById: jest.fn() }));
jest.mock("@/services/invoice", () => ({
  getInvoiceSetting: jest.fn(() => Promise.resolve({ data: {} }))
}));
jest.mock("@/services/location", () => ({
  getLocationById: jest.fn(() => Promise.resolve({ data: {} }))
}));
jest.mock("@/services/general", () => ({
  getProvinces: jest.fn(() => Promise.resolve([])),
  getCities: jest.fn(() => Promise.resolve([])),
  getDistricts: jest.fn(() => Promise.resolve([])),
  getVillages: jest.fn(() => Promise.resolve([])),
  getPostalCode: jest.fn(() => Promise.resolve([]))
}));
jest.mock("@/services/type-payment", () => ({
  getAllTypePayment: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("../services/split-bill", () => ({ getSplitBillByOrder: jest.fn() }));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "kasir", store: 7 }, activeStore: 7 }]
}));

// E-58 (UAT ORD-1-261217-0001): two paid splits plus a "Bayar Penuh" of the
// remainder printed only the two split tenders; the settlement was missing.
const TENDERS = "Tunai Rp11.100 + Tunai Rp11.100 + GoPay Rp11.100";

const paidSplits = {
  data: {
    splits: [
      { id: 1, splitNumber: "SPL001", amount: 11100, status: "paid", paymentMethod: "CASH" },
      { id: 2, splitNumber: "SPL002", amount: 11100, status: "paid", paymentMethod: "CASH" },
      { id: 3, splitNumber: "SPL003", amount: 11100, status: "cancelled" }
    ],
    summary: { totalSplits: 2, totalPaid: 22200, totalPending: 0, outstanding: 0 }
  }
};
const ledger = [
  { id: 13, typePayment: "E_WALLET", paymentMethodName: "GoPay", amount: "11100.00" },
  { id: 11, typePayment: "CASH", paymentMethodName: "Cash", amount: "11100.00" },
  { id: 12, typePayment: "CASH", paymentMethodName: "Cash", amount: "11100.00" },
  { id: 14, typePayment: "CASH", amount: "-5000.00", salesReturnId: 4 }
];

const openReceipt = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ReceiptModal
        data={{
          id: 601,
          orderNumber: "ORD-601",
          total: 33300,
          items: [],
          paymentMethod: "E_WALLET",
          paymentStatus: "paid"
        }}
        onClose={jest.fn()}
        onNewTransaction={jest.fn()}
      />
    </QueryClientProvider>
  );

beforeEach(() => {
  jest.clearAllMocks();
  getSplitBillByOrder.mockResolvedValue(paidSplits);
});

test("the receipt lists every payment, also the settlement after the splits, without refunds", async () => {
  getOrderById.mockResolvedValue({ data: { id: 601, transactions: ledger } });
  openReceipt();
  // Once in the summary, once on the receipt itself.
  expect(await screen.findAllByText(TENDERS)).toHaveLength(2);

  fireEvent.click(screen.getByRole("button", { name: /pdf/i }));
  await waitFor(() => expect(printViaBrowser).toHaveBeenCalled());
  expect(printViaBrowser.mock.calls[0][0].paymentMethodLabel).toBe(TENDERS);
});

test("the ledger cannot be read: the split tenders are still shown", async () => {
  getOrderById.mockRejectedValue(new Error("offline"));
  openReceipt();
  expect(await screen.findAllByText("Tunai Rp11.100 + Tunai Rp11.100")).toHaveLength(2);
});

test("an order without splits asks for no ledger and keeps its method name", async () => {
  getSplitBillByOrder.mockResolvedValue({ data: { splits: [], summary: {} } });
  openReceipt();
  expect(await screen.findAllByText("E-Wallet")).toHaveLength(2);
  await waitFor(() => expect(getSplitBillByOrder).toHaveBeenCalled());
  expect(getOrderById).not.toHaveBeenCalled();
});
