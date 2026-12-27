import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import "@testing-library/jest-dom";

// "Ganti usaha": an owner of two businesses opens the other one from the
// header, and nothing of the previous business stays in the browser.

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, o) => (o?.business ? `${k}:${o.business}` : k),
    i18n: { language: "id", changeLanguage: jest.fn() }
  })
}));
const mockError = jest.fn();
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: (...a) => mockError(...a) } }));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: { data: [{ id: 7, name: "Warung Pusat" }] }, isLoading: false })
}));
jest.mock("@/contexts/StoreContext", () => ({
  useStore: () => ({ activeStoreId: "7", activeStoreName: "", setActiveStore: jest.fn() })
}));
jest.mock("@/components/layout/SignOutConfirm", () => {
  const SignOut = () => null;
  return SignOut;
});
jest.mock("@/components/onboarding/SetupProgressButton", () => {
  const Setup = () => null;
  return Setup;
});
jest.mock("@/services/socket", () => ({ useSocket: () => ({}) }));
jest.mock("@/services/notification", () => ({ getUnreadCount: jest.fn() }));
jest.mock("@/services", () => ({ axiosInstance: { get: jest.fn(), post: jest.fn() } }));

import { axiosInstance } from "@/services";
import { StoreSelector } from "@/components/layout/Header";
import { sessionNavigation } from "@/services/session";
import { orderList } from "@/state/order-list";
import { followBusinessSwitch, BUSINESS_SWITCH_KEY } from "@/lib/switch-business";

const bakso = { id: 1, name: "Bakso", businessType: "fnb", isActive: true };
const jahe = { id: 2, name: "Jahe", businessType: "fnb", isActive: false };
const laundry = { id: 3, name: "Cuci", businessType: "laundry", isActive: false };
const user = { id: 9, roleType: "super_admin", store: 7, storeName: "Warung Pusat" };

const openMenu = async (businesses) => {
  axiosInstance.get.mockResolvedValue({ status: 200, data: { data: { context: { businesses } } } });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StoreSelector cookie={{ user }} />
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: /header.selectStore/ }));
  await waitFor(() => expect(axiosInstance.get).toHaveBeenCalledWith("/auth/context"));
  return within(screen.getByRole("menu"));
};
const cookieUser = () =>
  JSON.parse(
    decodeURIComponent(
      document.cookie
        .split("; ")
        .find((c) => c.startsWith("user="))
        .slice(5)
    )
  );

let goTo;
beforeEach(() => {
  jest.clearAllMocks();
  goTo = jest.spyOn(sessionNavigation, "replace").mockImplementation(() => {});
  document.cookie = "token=t; path=/";
  document.cookie = `user=${encodeURIComponent(JSON.stringify(user))}; path=/`;
  sessionStorage.setItem("user", JSON.stringify(user));
  orderList.setState({ order: [{ id: 1, cartKey: "1", count: 2 }] });
});
afterEach(() => goTo.mockRestore());

test("opening the other business resets the sale and moves the login there", async () => {
  axiosInstance.post.mockResolvedValue({
    data: { data: { storeId: 20, storeName: "Jahe Pusat" } }
  });
  const menu = await openMenu([bakso, jahe]);
  fireEvent.click(await menu.findByRole("menuitemradio", { name: "Jahe" }));

  expect(axiosInstance.post).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("header.switchBusiness.cart");
  fireEvent.click(screen.getByText("header.switchBusiness.confirm"));

  await waitFor(() => expect(goTo).toHaveBeenCalledWith("/dashboard-super-admin"));
  expect(axiosInstance.post).toHaveBeenCalledWith(
    "/auth/context/tenant",
    { tenantId: 2 },
    { skipStoreInjection: true }
  );
  expect(orderList.getState().order).toEqual([]);
  expect(cookieUser()).toMatchObject({ id: 9, store: 20, storeName: "Jahe Pusat" });
  expect(document.cookie).toContain("activeStore=20");
  expect(JSON.parse(sessionStorage.getItem("user"))).toMatchObject({ store: 20 });
});

test("a refused switch keeps the current business and the cart", async () => {
  axiosInstance.post.mockRejectedValue({ response: { data: { code: "TENANT_HAS_NO_STORE" } } });
  const menu = await openMenu([bakso, jahe]);
  fireEvent.click(await menu.findByRole("menuitemradio", { name: "Jahe" }));
  fireEvent.click(screen.getByText("header.switchBusiness.confirm"));

  await waitFor(() => expect(mockError).toHaveBeenCalledWith("header.switchBusiness.noStore:Jahe"));
  expect(goTo).not.toHaveBeenCalled();
  expect(orderList.getState().order).toHaveLength(1);
  expect(cookieUser().store).toBe(7);
});

test.each([
  ["one business", [bakso]],
  ["the other business belongs to another app", [bakso, laundry]],
  ["an older server without the list", undefined]
])("no business section with %s", async (_, businesses) => {
  const menu = await openMenu(businesses);
  await waitFor(() => expect(menu.getAllByRole("menuitemradio")).toHaveLength(1));
  expect(menu.queryByText("header.switchBusiness.section")).toBeNull();
});

test("the other tabs follow, so no tab keeps showing the previous business", () => {
  window.history.pushState({}, "", "/cashier");
  const stop = followBusinessSwitch();
  window.dispatchEvent(new StorageEvent("storage", { key: BUSINESS_SWITCH_KEY, newValue: "1" }));
  expect(orderList.getState().order).toEqual([]);
  expect(goTo).toHaveBeenCalledWith("/dashboard-super-admin");
  stop();
});

test("the customer display keeps its page when the business changes", () => {
  window.history.pushState({}, "", "/customer-display");
  const stop = followBusinessSwitch();
  window.dispatchEvent(new StorageEvent("storage", { key: BUSINESS_SWITCH_KEY, newValue: "2" }));
  expect(goTo).not.toHaveBeenCalled();
  stop();
  window.history.pushState({}, "", "/");
});
