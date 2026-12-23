import React from "react";
import { render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { NotificationBell } from "@/components/layout/Header";
import { getUnreadCount } from "@/services/notification";

// Notifications belong to an outlet: before the first one exists the server
// refuses the count, which put a red "failed to load" banner on every form.
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "id" } }),
  initReactI18next: { type: "3rdParty", init: () => {} }
}));
jest.mock("@/services/notification", () => ({
  getUnreadCount: jest.fn(() => Promise.resolve({ data: { unreadCount: 2 } }))
}));
jest.mock("@/services", () => ({ axiosInstance: {} }));
jest.mock("@/services/socket", () => ({ useSocket: () => ({}) }));
jest.mock("@/queries/useLocations", () => ({ useLocations: () => ({}) }));
let mockUser = null;
jest.mock("react-cookie", () => ({ useCookies: () => [{ user: mockUser }, jest.fn()] }));

const renderBell = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>
    </QueryClientProvider>
  );

beforeEach(() => jest.clearAllMocks());

test("an owner without an outlet does not ask for notifications", () => {
  mockUser = { roleType: "admin", store: null };
  renderBell();
  expect(getUnreadCount).not.toHaveBeenCalled();
});

test.each([
  { roleType: "admin", store: 7 },
  { roleType: "super_admin", store: null }
])("everyone else still gets the count: %o", async (user) => {
  mockUser = user;
  renderBell();
  await waitFor(() => expect(getUnreadCount).toHaveBeenCalledTimes(1));
});
