import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import OrderQueue from "../page/cashier/components/OrderQueue";
import { getOrdersByStore } from "../services/order";
import { PAYMENT_STATUS } from "../utils/paymentStatus";
import runtimeId from "../../public/locales/id/translation.json";
import runtimeEn from "../../public/locales/en/translation.json";
import bundledId from "../i18n/id.json";
import bundledEn from "../i18n/en.json";

// RV6-19 / E-52: the label must come from the RUNTIME locale file.
jest.mock("react-i18next", () => {
  const id = jest.requireActual("../../public/locales/id/translation.json");
  return {
    useTranslation: () => ({
      t: (key, fallback) => id[key] ?? (typeof fallback === "string" ? fallback : key)
    })
  };
});
jest.mock("../services/order", () => ({ getOrdersByStore: jest.fn() }));
jest.mock("../services/cash-register", () => ({
  getCurrentCashRegister: jest.fn(() => Promise.resolve({ data: { register: { id: 999 } } }))
}));
jest.mock("../services/socket", () => ({ useSocket: () => ({ socket: null, connected: false }) }));

const PREFIX = "page.cashier.orderQueue.paymentStatus.";

const renderWith = (paymentStatus) => {
  getOrdersByStore.mockReset().mockImplementation(({ status }) =>
    Promise.resolve({
      data:
        status === "served"
          ? [
              {
                id: 77,
                orderNumber: "CUST-000077",
                status,
                paymentStatus,
                createdAt: new Date().toISOString(),
                cashRegisterId: 999,
                items: []
              }
            ]
          : []
    })
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OrderQueue store={7} onLoadOrder={jest.fn()} onCollectPayment={jest.fn()} />
    </QueryClientProvider>
  );
};

describe("OrderQueue payment status label (RV6-19)", () => {
  test.each([
    ["partially_paid", "Sebagian dibayar"],
    ["partially_refunded", "Dikembalikan sebagian"],
    ["on_hold_xyz", "Status pembayaran tidak dikenal"]
  ])("%s shows a label, never the raw enum", async (paymentStatus, label) => {
    renderWith(paymentStatus);
    expect(await screen.findByText("#00077")).toBeInTheDocument();
    expect(screen.queryByText(paymentStatus)).not.toBeInTheDocument();
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  test("every payment status has the same label in the runtime and bundled locales", () => {
    [...Object.values(PAYMENT_STATUS), "unknown"].forEach((status) => {
      const key = PREFIX + status;
      expect([key, runtimeId[key]]).toEqual([key, expect.any(String)]);
      expect([key, runtimeEn[key]]).toEqual([key, expect.any(String)]);
      expect(bundledId[key]).toBe(runtimeId[key]);
      expect(bundledEn[key]).toBe(runtimeEn[key]);
    });
  });
});
