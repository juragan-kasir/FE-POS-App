import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";

// Businesses are registered from the Console without an outlet. The owner
// signs in as an admin without a store, adds the first outlet, and the app
// must carry on as that outlet's owner without a new login.

const mockSetCookie = jest.fn();
let mockUser;
jest.mock("react-cookie", () => ({ useCookies: () => [{ user: mockUser }, mockSetCookie] }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("@/services/session", () => ({
  endSession: jest.fn(),
  SESSION_END_REASON: { LOGOUT: "logout" },
  sessionNavigation: { replace: jest.fn() }
}));
jest.mock("@/services/auth", () => ({ getAuthContext: jest.fn() }));
jest.mock("@/page/dashboard", () => ({
  __esModule: true,
  default: function DashboardStub() {
    return <p>dashboard</p>;
  }
}));
jest.mock("@/hooks/useTenantManagePermission", () => ({
  useTenantManagePermission: () => ({ canManageTenants: false })
}));
jest.mock("@/services/tenant", () => ({ getTenants: jest.fn() }));
jest.mock("@/services/location", () => ({
  addLocation: jest.fn(),
  editLocation: jest.fn(),
  generateLocationId: jest.fn(() =>
    Promise.resolve({ data: { storeId: "ST-041", locationId: "loc-041" } })
  )
}));
jest.mock("@/services/employee", () => ({ getAllEmployee: jest.fn() }));
jest.mock("@/services/geocoding", () => ({ reverseGeocode: jest.fn(), forwardGeocode: jest.fn() }));
jest.mock("@/services/general", () => ({
  getProvinces: jest.fn(() => Promise.resolve([])),
  getCities: jest.fn(() => Promise.resolve([])),
  getDistricts: jest.fn(() => Promise.resolve([])),
  getVillages: jest.fn(() => Promise.resolve([])),
  getPostalCode: jest.fn(() => Promise.resolve([]))
}));
jest.mock("@/components/ui/location-map-picker", () => () => null);
jest.mock("@/components/organism/UserGuide", () => () => null);
jest.mock("@/components/organism/MissingFieldsModal", () => () => null);

import AddLocation from "@/page/location/AddLocation";
import AdminHome from "@/page/dashboard/AdminHome";
import { RequireRole } from "@/components/ui/RequireRole";
import { getAuthContext } from "@/services/auth";
import { addLocation } from "@/services/location";
import { sessionNavigation } from "@/services/session";
import { isAdminWithoutStore } from "@/utils/role";

const OWNER = { id: 9, userName: "owner", roleType: "admin", store: null };
const show = (ui) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <React.Suspense fallback={null}>{ui}</React.Suspense>
      </MemoryRouter>
    </QueryClientProvider>
  );
const context = (activeRole) =>
  getAuthContext.mockResolvedValue({ data: { context: { activeRole } } });

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  mockUser = OWNER;
});

test("an owner without an outlet is invited to add one instead of an error", async () => {
  context("tenant_admin");
  show(<AdminHome />);
  expect(await screen.findByText("page.noStore.action")).toBeInTheDocument();
  expect(screen.queryByText("dashboard")).toBeNull();
});

test("other admins without a store, and admins with one, keep the dashboard", async () => {
  context("staff");
  const { unmount } = show(<AdminHome />);
  expect(await screen.findByText("dashboard")).toBeInTheDocument();
  unmount();

  getAuthContext.mockClear();
  mockUser = { ...OWNER, store: 3 };
  show(<AdminHome />);
  expect(screen.getByText("dashboard")).toBeInTheDocument();
  expect(getAuthContext).not.toHaveBeenCalled();
});

test("the add-outlet page opens for an admin without a store only", () => {
  const page = (
    <RequireRole roles={["super_admin"]} allow={isAdminWithoutStore}>
      <p>form</p>
    </RequireRole>
  );
  const { unmount } = show(page);
  expect(screen.getByText("form")).toBeInTheDocument();
  unmount();
  mockUser = { ...OWNER, store: 3 };
  show(page);
  expect(screen.queryByText("form")).toBeNull();
});

const saveDraft = async () => {
  fireEvent.click(await screen.findByText("page.location.form.saveDraft"));
  fireEvent.click(await screen.findByText("page.location.form.draftModalConfirm"));
};

test("after the first outlet the session becomes its owner and the app reloads", async () => {
  sessionStorage.setItem("user", JSON.stringify({ ...OWNER, accessMenu: [{ id: 1 }] }));
  addLocation.mockResolvedValue({ data: { id: 41, ownerBound: true } });
  show(<AddLocation />);
  await saveDraft();

  expect(await screen.findByText("page.location.add.successAddTitle")).toBeInTheDocument();
  const written = Object.fromEntries(mockSetCookie.mock.calls.map(([k, v]) => [k, v]));
  expect(written.user).toMatchObject({ id: 9, roleType: "super_admin", store: 41 });
  expect(written.activeStore).toBe(41);
  expect(JSON.parse(sessionStorage.getItem("user"))).toMatchObject({
    roleType: "super_admin",
    store: 41,
    accessMenu: [{ id: 1 }]
  });
  expect(screen.queryByText("common.viewDetail")).toBeNull();

  const buttons = screen.getAllByRole("button");
  fireEvent.click(buttons[buttons.length - 1]);
  await waitFor(() =>
    expect(sessionNavigation.replace).toHaveBeenCalledWith("/dashboard-super-admin")
  );
});

test("a further outlet leaves the session alone", async () => {
  mockUser = { ...OWNER, roleType: "super_admin", store: 3 };
  addLocation.mockResolvedValue({ data: { id: 42 } });
  show(<AddLocation />);
  await saveDraft();
  expect(await screen.findByText("page.location.add.successAddTitle")).toBeInTheDocument();
  expect(mockSetCookie).not.toHaveBeenCalled();
});
