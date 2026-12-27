import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AddLocation from "../page/location/AddLocation";
import { addLocation } from "@/services/location";

let mockBusinesses = [];
jest.mock("@/services/auth", () => ({
  getAuthContext: jest.fn(() =>
    Promise.resolve({ data: { context: { businesses: mockBusinesses } } })
  )
}));
jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  useSearchParams: () => [new URLSearchParams(""), jest.fn()],
  Link: ({ children }) => <span>{children}</span>
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k })
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/hooks/useTenantManagePermission", () => ({
  useTenantManagePermission: () => ({ canManageTenants: false, isLoading: false, isError: false })
}));
jest.mock("@/services/tenant", () => ({
  getTenants: jest.fn(() =>
    Promise.resolve({
      data: [{ id: 3, code: "warung-bakso", name: "Warung Bakso", status: "active" }]
    })
  )
}));
jest.mock("@/components/ui/combobox", () => ({
  Combobox: function ComboboxStub({ id, options, onChange, placeholder }) {
    return (
      <div data-testid={id || placeholder}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    );
  }
}));
jest.mock("@/services/location", () => ({
  addLocation: jest.fn(() => Promise.resolve({ data: {} })),
  editLocation: jest.fn(() => Promise.resolve({ data: {} })),
  getLocationById: jest.fn(() => Promise.resolve({ data: {} })),
  generateLocationId: jest.fn(() => Promise.resolve({ data: { storeId: "ST-099" } }))
}));
jest.mock("@/services/employee", () => ({
  getAllEmployee: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/geocoding", () => ({
  reverseGeocode: jest.fn(),
  forwardGeocode: jest.fn()
}));
jest.mock("@/services/general", () => ({
  getProvinces: jest.fn(() => Promise.resolve([])),
  getCities: jest.fn(() => Promise.resolve([])),
  getDistricts: jest.fn(() => Promise.resolve([])),
  getVillages: jest.fn(() => Promise.resolve([])),
  getPostalCode: jest.fn(() => Promise.resolve([]))
}));
jest.mock(
  "@/components/ui/location-map-picker",
  () =>
    function LocationMapPickerStub() {
      return <div />;
    }
);
jest.mock(
  "@/components/organism/UserGuide",
  () =>
    function UserGuideStub() {
      return <div />;
    }
);
jest.mock(
  "@/components/organism/MissingFieldsModal",
  () =>
    function MissingFieldsModalStub() {
      return null;
    }
);

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AddLocation />
    </QueryClientProvider>
  );
};

const saveDraft = async () => {
  fireEvent.click(await screen.findByText("page.location.form.saveDraft"));
  fireEvent.click(await screen.findByText("page.location.form.draftModalConfirm"));
};

const sentBody = () => {
  const payload = addLocation.mock.calls[0][0];
  return payload instanceof FormData ? JSON.parse(payload.get("data")) : payload;
};

beforeEach(() => addLocation.mockClear());

const two = [
  { id: 1, name: "Bakso", businessType: "fnb", isActive: true, storeId: 5 },
  { id: 9, name: "Jahe", businessType: "fnb", isActive: false, storeId: null }
];

test("an owner of two businesses picks which one the store is for", async () => {
  mockBusinesses = two;
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "Jahe" }));
  expect(screen.getByText("page.location.business.hintOther")).toBeInTheDocument();
  await saveDraft();
  await waitFor(() => expect(addLocation).toHaveBeenCalled());
  expect(sentBody().tenantId).toBe(9);
  expect(await screen.findByText("page.location.business.created")).toBeInTheDocument();
});

test("the open business is the default and is not sent", async () => {
  mockBusinesses = two;
  renderPage();
  expect(await screen.findByText("page.location.business.hint")).toBeInTheDocument();
  await saveDraft();
  await waitFor(() => expect(addLocation).toHaveBeenCalled());
  expect(sentBody()).not.toHaveProperty("tenantId");
});

test("an owner of one business is not asked", async () => {
  mockBusinesses = two.slice(0, 1);
  renderPage();
  await screen.findByText("page.location.form.saveDraft");
  expect(screen.queryByText("page.location.business.label")).toBeNull();
});
