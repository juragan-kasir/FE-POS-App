import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";

// Moving to one outlet changes the data of every page, so it asks first.
// "Semua Toko" only widens the view and switches right away.

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, o) => (o?.store ? `${k}:${o.store}` : k),
    i18n: { language: "id", changeLanguage: jest.fn() }
  })
}));
const mockToast = jest.fn();
jest.mock("sonner", () => ({ toast: { success: (...a) => mockToast(...a) } }));
const mockLocations = { list: [] };
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: { data: mockLocations.list }, isLoading: false })
}));
const mockSetActiveStore = jest.fn();
const mockStore = { id: "" };
jest.mock("@/contexts/StoreContext", () => ({
  useStore: () => ({
    activeStoreId: mockStore.id,
    activeStoreName: "",
    setActiveStore: mockSetActiveStore
  })
}));
jest.mock("@/services/session", () => ({ endSession: jest.fn(), SESSION_END_REASON: {} }));
jest.mock("@/components/layout/SignOutConfirm", () => () => null);

jest.mock("@/services/socket", () => ({ useSocket: () => ({}) }));
jest.mock("@/services", () => ({ axiosInstance: {} }));
jest.mock("@/services/notification", () => ({ getUnreadCount: jest.fn() }));
jest.mock("@/components/onboarding/SetupProgressButton", () => () => null);
// The business list has its own test (switchBusiness.test.jsx).
jest.mock("@/hooks/useBusinesses", () => ({
  useBusinesses: () => ({ businesses: [], active: null })
}));

import { StoreSelector } from "@/components/layout/Header";

const renderSelector = () =>
  render(<StoreSelector cookie={{ user: { roleType: "super_admin" } }} />);
const trigger = () => screen.getByRole("button", { name: /header.selectStore/ });
const pick = (name) => {
  fireEvent.click(trigger());
  fireEvent.click(within(screen.getByRole("menu")).getByRole("menuitemradio", { name }));
};

beforeEach(() => {
  mockSetActiveStore.mockClear();
  mockStore.id = "";
  mockLocations.list = [
    { id: 7, name: "Warung Pusat" },
    { id: 8, name: "Cabang Timur" }
  ];
});

test("choosing an outlet asks first and only then switches", () => {
  renderSelector();
  pick("Cabang Timur");
  expect(mockSetActiveStore).not.toHaveBeenCalled();
  expect(screen.getByText("header.switchStore.title:Cabang Timur")).toBeInTheDocument();
  fireEvent.click(screen.getByText("header.switchStore.confirm"));
  expect(mockSetActiveStore).toHaveBeenCalledWith(8, "Cabang Timur");
});

test("cancelling keeps the current outlet", () => {
  renderSelector();
  pick("Cabang Timur");
  fireEvent.click(screen.getByText("common.cancel"));
  expect(mockSetActiveStore).not.toHaveBeenCalled();
  expect(screen.queryByText("header.switchStore.title:Cabang Timur")).toBeNull();
});

test("Semua Toko switches without a confirmation", () => {
  mockStore.id = "7";
  renderSelector();
  pick("header.allStore");
  expect(mockSetActiveStore).toHaveBeenCalledWith("", "");
  expect(screen.queryByText("header.switchStore.confirm")).toBeNull();
});

test("the active outlet is named and checked even when its id is text", () => {
  mockStore.id = "7";
  renderSelector();
  expect(trigger()).toHaveTextContent("Warung Pusat");
  pick("Warung Pusat");
  expect(screen.queryByText("header.switchStore.confirm")).toBeNull();
  expect(mockSetActiveStore).not.toHaveBeenCalled();
});

test("one outlet still gets the dropdown, without Semua Toko", () => {
  mockLocations.list = [{ id: 7, name: "Warung Pusat" }];
  mockStore.id = "7";
  renderSelector();
  fireEvent.click(trigger());
  expect(screen.getAllByRole("menuitemradio")).toHaveLength(1);
});
