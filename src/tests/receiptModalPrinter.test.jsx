import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import ReceiptModal from "../page/cashier/components/ReceiptModal";
import { getSplitBillByOrder } from "../services/split-bill";
import { printReceipt, printViaBrowser } from "@/utils/thermalPrint";
import { disconnectPrinter, savePrinter } from "@/lib/printer";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k, opts) => (opts?.count != null ? `${k}:${opts.count}` : k) })
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));

jest.mock("@/utils/thermalPrint", () => ({
  ...jest.requireActual("@/utils/thermalPrint"),
  printReceipt: jest.fn(),
  printViaBrowser: jest.fn()
}));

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
  getAllTypePayment: jest.fn(() =>
    Promise.resolve({
      data: [
        { id: 1, type: "cash", name: "Cash", status: "active" },
        { id: 2, type: "qris", name: "QRIS", status: "active" }
      ]
    })
  )
}));

jest.mock("@/services/order", () => ({ getOrderById: jest.fn(() => Promise.resolve({})) }));
jest.mock("../services/split-bill", () => ({
  createSplitBill: jest.fn(() => Promise.resolve({ data: [] })),
  getSplitBillByOrder: jest.fn(),
  paySplitBill: jest.fn(),
  cancelSplitBill: jest.fn(),
  mergeSplitBills: jest.fn()
}));

let mockCookieUser = { id: 1, roleType: "admin", store: 7 };
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: mockCookieUser, activeStore: 7 }]
}));

const usbPrinter = () => {
  const got = [];
  const device = {
    productName: "RPP02N",
    configuration: {
      interfaces: [
        {
          interfaceNumber: 0,
          alternate: { endpoints: [{ direction: "out", type: "bulk", endpointNumber: 2 }] }
        }
      ]
    },
    open: async () => {},
    close: async () => {},
    claimInterface: async () => {},
    transferOut: async (_n, part) => {
      got.push(...part);
      return { status: "ok" };
    }
  };
  Object.defineProperty(navigator, "usb", {
    value: { getDevices: async () => [device] },
    configurable: true
  });
  return () => String.fromCharCode(...got);
};

const openModal = () => {
  getSplitBillByOrder.mockResolvedValue({ data: [] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReceiptModal
        data={{
          id: 9,
          orderNumber: "ORD-9",
          items: [{ nameProduct: "Kopi Susu", count: 2, price: 15000, totalPrice: 30000 }],
          grandTotal: 30000,
          paymentMethod: "cash",
          storeName: "Warung Demo"
        }}
        onClose={jest.fn()}
        onNewTransaction={jest.fn()}
      />
    </QueryClientProvider>
  );
};
const thermalButton = () => screen.getByRole("button", { name: /thermal/i });

beforeEach(async () => {
  jest.clearAllMocks();
  await disconnectPrinter();
  localStorage.clear();
});

test("saved printer: the receipt goes straight to it", async () => {
  const text = usbPrinter();
  savePrinter({ mode: "usb", paper: "58mm", name: "RPP02N" });
  openModal();
  fireEvent.click(thermalButton());
  await waitFor(() => expect(text()).toContain("Kopi Susu"));
  expect(printReceipt).not.toHaveBeenCalled();
  expect(printViaBrowser).not.toHaveBeenCalled();
});

test("no printer set up: printing works as before", async () => {
  openModal();
  fireEvent.click(thermalButton());
  await waitFor(() => expect(printReceipt).toHaveBeenCalled());
});

test("the cashier can open the printer settings from the receipt", () => {
  openModal();
  fireEvent.click(screen.getByRole("button", { name: "printer.open" }));
  expect(screen.getByRole("radio", { name: /printer\.mode\.bluetooth/ })).toBeInTheDocument();
});
