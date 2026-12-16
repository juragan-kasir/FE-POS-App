import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import CollectPaymentModal from "../page/cashier/components/CollectPaymentModal";
import { getOrderById, updateOrderStatus } from "../services/order";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k })
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() }
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 9, fullName: "Kasir Uji", roleType: "admin" } }]
}));
jest.mock("../services/type-payment", () =>
  jest.requireActual("./helpers/storePaymentTypes").storePaymentTypesMock()
);
jest.mock("../services/order", () => ({
  getOrderById: jest.fn(),
  updateOrderStatus: jest.fn(),
  createOrder: jest.fn(),
  getOrdersByStore: jest.fn()
}));
jest.mock("../services/member", () => ({
  getMemberById: jest.fn(() => Promise.resolve({ data: null })),
  getAllMember: jest.fn()
}));
jest.mock("../components/MemberSearchModal", () => ({
  __esModule: true,
  default: () => null
}));

// E-51: after split payments the cashier must settle what is still owed
// (BE DR-23 §M refuses anything else). The modal used the gross totalPrice.

const P = "page.cashier.collectPayment";
const base = {
  id: 611,
  orderNumber: "ORD-611",
  source: "pos",
  store: 7,
  tableId: 11,
  customerId: null,
  paymentStatus: "partially_paid",
  status: "pending",
  totalPrice: 16500,
  items: [{ id: 1, productName: "Es Teh", quantity: 3, price: 5000, totalPrice: 15000 }]
};

const open = async (order) => {
  getOrderById.mockResolvedValue({ data: order });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  render(
    <QueryClientProvider client={queryClient}>
      <CollectPaymentModal order={order} store={7} onClose={jest.fn()} onOpenReceipt={jest.fn()} />
    </QueryClientProvider>
  );
  await waitFor(() => screen.getByText(`${P}.payFull`));
};

beforeEach(() => {
  jest.clearAllMocks();
  updateOrderStatus.mockResolvedValue({ data: { id: 611 } });
});

test("shows the total, what was already paid and what is still owed", async () => {
  await open({
    ...base,
    financial: { netPayable: 16500, collected: 11000, refunded: 0, outstanding: 5500 }
  });
  expect(screen.getByText(`${P}.paidSoFar`)).toBeInTheDocument();
  expect(screen.getByText(`${P}.remainingDue`)).toBeInTheDocument();
  expect(screen.getByText(/5\.500/)).toBeInTheDocument();
});

test("settling sends the outstanding amount, and exact cash covers only the remainder", async () => {
  await open({
    ...base,
    financial: { netPayable: 16500, collected: 11000, refunded: 0, outstanding: 5500 }
  });
  fireEvent.click(screen.getByText(`${P}.payFull`));
  await waitFor(() => screen.getByText(`${P}.confirm`));
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "cash" } });
  fireEvent.click(screen.getByText("page.cashier.exactCash"));
  fireEvent.click(screen.getByText(`${P}.confirm`));
  await waitFor(() => expect(updateOrderStatus).toHaveBeenCalledTimes(1));
  expect(updateOrderStatus.mock.calls[0][0]).toMatchObject({
    status: "paid",
    amount: 5500,
    cashAmount: 5500
  });
});

test("an order the BE sends without `financial` behaves as before (total, no amount)", async () => {
  await open({ ...base, paymentStatus: "unpaid" });
  expect(screen.queryByText(`${P}.paidSoFar`)).not.toBeInTheDocument();
  fireEvent.click(screen.getByText(`${P}.payFull`));
  await waitFor(() => screen.getByText(`${P}.confirm`));
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "cash" } });
  fireEvent.click(screen.getByText("page.cashier.exactCash"));
  fireEvent.click(screen.getByText(`${P}.confirm`));
  await waitFor(() => expect(updateOrderStatus).toHaveBeenCalledTimes(1));
  const sent = updateOrderStatus.mock.calls[0][0];
  expect(sent.cashAmount).toBe(16500);
  expect(sent).not.toHaveProperty("amount");
});
