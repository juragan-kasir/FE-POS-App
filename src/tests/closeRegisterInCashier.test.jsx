import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import mockI18next from "i18next";
import CloseRegisterDialog from "../page/cash-register/components/CloseRegisterDialog";
import { closeCashRegister, getCurrentCashRegister } from "@/services/cash-register";
import { getOrdersByStore } from "@/services/order";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, opts) => mockI18next.t(key, opts) })
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/services/cash-register", () => ({
  getCurrentCashRegister: jest.fn(),
  closeCashRegister: jest.fn(() => Promise.resolve({}))
}));
jest.mock("@/services/order", () => ({ getOrdersByStore: jest.fn() }));

const ADMIN = { id: 1, roleType: "admin" };
const CASHIER = { id: 2, roleType: "kasir" };
const sale = (id, over) => ({
  id,
  orderNumber: `ORD-${id}`,
  createdAt: "2026-12-25T10:10:00Z",
  totalPrice: 15000,
  paymentMethod: "CASH",
  paymentStatus: "paid",
  status: "paid",
  items: [{ productName: "Jahe", quantity: 2 }],
  ...over
});

const renderDialog = (user = ADMIN, onClose = jest.fn()) => {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CloseRegisterDialog storeId={1} user={user} onClose={onClose} />
      </QueryClientProvider>
    </MemoryRouter>
  );
  return onClose;
};
const row = async (id) => (await screen.findByText(`ORD-${id}`)).closest("li");
const countInput = () => document.getElementById("cash-register-current-closing-balance");

beforeEach(() => {
  jest.clearAllMocks();
  getCurrentCashRegister.mockResolvedValue({
    data: {
      register: {
        id: 9,
        status: "open",
        openingBalance: 100000,
        openedAt: "2026-12-25T01:00:00Z",
        storeData: { timezone: "Asia/Jakarta" },
        userData: { fullName: "Budi" }
      },
      expectedCash: 125000,
      totalExpenses: 5000,
      cashTender: {
        received: 35000,
        change: 5000,
        changeCount: 1,
        exactCount: 1,
        refunds: 0,
        net: 30000
      }
    }
  });
  getOrdersByStore.mockResolvedValue({
    data: [
      sale(1, { cashTender: { received: 20000, change: 5000 } }),
      sale(2, {
        paymentMethod: null,
        paymentMethods: ["CASH", "QRIS"],
        cashTender: { received: 15000, change: 0 }
      }),
      sale(3, { paymentMethod: "E_WALLET", cashTender: null }),
      sale(4, { paymentStatus: "unpaid", status: "pending", cashTender: null })
    ],
    pagination: { total: 4, totalPages: 1 }
  });
});

test("the shift's sales are listed with the cash received and the change", async () => {
  renderDialog();
  const change = await row(1);
  expect(within(change).getByText("Rp 20.000")).toBeInTheDocument();
  expect(within(change).getByText("Rp 5.000")).toBeInTheDocument();
  expect(within(change).getByText("17:10")).toBeInTheDocument();
  expect(within(await row(2)).getByText("Uang Pas")).toBeInTheDocument();
  expect(within(await row(2)).getByText("Tunai + QRIS")).toBeInTheDocument();
  expect(within(await row(3)).getByText("E-Wallet")).toBeInTheDocument();
  expect(within(await row(3)).queryByText("Uang Pas")).toBeNull();
  expect(within(await row(4)).getByText("Belum dibayar")).toBeInTheDocument();
  expect(screen.getByText("4 transaksi")).toBeInTheDocument();
  expect(getOrdersByStore).toHaveBeenCalledWith(
    expect.objectContaining({ location: 1, cashRegisterId: 9 })
  );
});

test("an admin sees cash rows that add up to the expected cash", async () => {
  renderDialog();
  expect(await screen.findByText("Uang tunai dari pelanggan")).toBeInTheDocument();
  expect(screen.getByText("Rp 35.000")).toBeInTheDocument();
  expect(screen.getByText("Kembalian diberikan (1x, uang pas 1x)")).toBeInTheDocument();
  expect(screen.getAllByText("-Rp 5.000")).toHaveLength(2);
  expect(screen.getByText("Rp 125.000")).toBeInTheDocument();
});

test("a cashier counts blind: the expected cash is not shown", async () => {
  renderDialog(CASHIER);
  await row(1);
  expect(screen.queryByText("Rp 125.000")).toBeNull();
  expect(screen.queryByText("Uang tunai dari pelanggan")).toBeNull();
});

test("closing sends the counted cash and shows the recap", async () => {
  const onClose = renderDialog();
  await row(1);
  fireEvent.change(countInput(), { target: { value: "125000" } });
  fireEvent.click(screen.getByRole("button", { name: "Tutup Register" }));
  const buttons = await screen.findAllByRole("button", { name: /Tutup Register|Konfirmasi|Ya/ });
  fireEvent.click(buttons[buttons.length - 1]);
  await waitFor(() =>
    expect(closeCashRegister).toHaveBeenCalledWith(9, {
      storeId: 1,
      closedBy: 1,
      closingBalance: 125000
    })
  );
  fireEvent.click(await screen.findByRole("button", { name: "Selesai" }));
  expect(onClose).toHaveBeenCalled();
});
