// ENT-4 (DR-34): the checkout offers no control of a module the business does
// not own; the server ignores those discounts anyway.
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import CheckoutModal from "../page/cashier/components/CheckoutModal";
import { getAllCustomer } from "../services/customer";
import { getAllDiscount } from "../services/discount";
import { useModulesStore } from "../state/modules";

jest.mock("@/utils/endpoints", () => ({ ENDPOINT: { BASE_URL: "http://api.test" } }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "cashier" } }]
}));
jest.mock("../services/order", () => ({
  createOrder: jest.fn(() => Promise.resolve({ data: {} }))
}));
jest.mock("../services/customer", () => ({
  getAllCustomer: jest.fn(() => Promise.resolve({ data: [] })),
  addCustomer: jest.fn()
}));
jest.mock("../services/discount", () => ({
  getAllDiscount: jest.fn(() => Promise.resolve({ data: [] })),
  lookupDiscountByCode: jest.fn()
}));
jest.mock("../services/member-tier", () => ({
  getAllMemberTier: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("../services/type-payment", () => ({
  getAllTypePayment: jest.fn(() =>
    Promise.resolve({ data: [{ type: "cash", name: "Cash", status: "active" }] })
  )
}));
jest.mock("../services/member", () => ({
  getMemberById: jest.fn(() => Promise.resolve({ data: {} }))
}));
jest.mock("../services/table", () => ({
  getTableAvailability: jest.fn(() => Promise.resolve({ data: { tables: [] } })),
  getTablesWithActiveOrders: jest.fn(() => Promise.resolve({ data: [] }))
}));

const open = async (modules) => {
  act(() => useModulesStore.setState({ modules }));
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CheckoutModal
        items={[{ id: "p1", nameProduct: "Kopi", price: 10000, count: 1, totalPrice: 10000 }]}
        subtotal={10000}
        taxRate={0}
        store="1"
        cashierName="Kasir"
        cashierId={1}
        onClose={jest.fn()}
        onTableChange={jest.fn()}
        onComplete={jest.fn()}
      />
    </QueryClientProvider>
  );
  await waitFor(() => expect(screen.getByText("page.cashier.payment")).toBeInTheDocument());
  fireEvent.click(screen.getByText("page.cashier.modal.dineIn"));
};
const controls = () => ({
  discount: !!screen.queryByLabelText("page.cashier.discount"),
  code: !!screen.queryByLabelText("page.cashier.promoCode"),
  customer: !!screen.queryByLabelText("page.cashier.customer"),
  table: !!document.querySelector('label[for="checkout-modal-table"]')
});

beforeEach(() => jest.clearAllMocks());

test("tanpa batasan: semua kontrol ada", async () => {
  await open(null);
  expect(controls()).toEqual({ discount: true, code: true, customer: true, table: true });
});

test("Promo, Member, dan Meja mati: kontrolnya hilang dan datanya tidak diminta", async () => {
  await open([]);
  expect(controls()).toEqual({ discount: false, code: false, customer: false, table: false });
  expect(getAllDiscount).not.toHaveBeenCalled();
  expect(getAllCustomer).not.toHaveBeenCalled();
});
