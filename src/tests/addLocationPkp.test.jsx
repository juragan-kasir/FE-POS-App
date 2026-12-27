import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AddLocation from "../page/location/AddLocation";
import { addLocation } from "@/services/location";

// FL-04: the outlet form asks whether the business is PKP and sends the answer.

let mockUser = {};
jest.mock("react-cookie", () => ({ useCookies: () => [{ user: mockUser }, jest.fn()] }));
jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  useSearchParams: () => [new URLSearchParams(""), jest.fn()],
  Link: ({ children }) => <span>{children}</span>
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k })
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/hooks/useBusinesses", () => ({
  useBusinesses: () => ({ businesses: [], active: null })
}));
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

const no = () => screen.findByRole("radio", { name: "page.location.form.pkpNo" });
const yes = () => screen.findByRole("radio", { name: "page.location.form.pkpYes" });

test("the first outlet starts at not PKP and sends it", async () => {
  mockUser = { roleType: "admin", store: null };
  renderPage();
  expect(await no()).toBeChecked();
  await saveDraft();
  await waitFor(() => expect(addLocation).toHaveBeenCalled());
  expect(sentBody().isPkp).toBe(false);
});

test("choosing PKP sends true", async () => {
  mockUser = { roleType: "admin", store: null };
  renderPage();
  fireEvent.click(await yes());
  await saveDraft();
  await waitFor(() => expect(addLocation).toHaveBeenCalled());
  expect(sentBody().isPkp).toBe(true);
});

test("a next outlet has no preset answer and sends nothing when unanswered", async () => {
  mockUser = { roleType: "super_admin", store: 1 };
  renderPage();
  expect(await no()).not.toBeChecked();
  expect(await yes()).not.toBeChecked();
  await saveDraft();
  await waitFor(() => expect(addLocation).toHaveBeenCalled());
  expect(sentBody()).not.toHaveProperty("isPkp");
});

// The number shown for a new outlet is only a preview of the next id. Sent as
// `store`, it made the server refuse the owner's next outlet as a store of
// someone else, whenever no photo was attached.
test("a new outlet is sent without naming a store of the caller", async () => {
  mockUser = { roleType: "super_admin", store: 1 };
  renderPage();
  expect(await screen.findByDisplayValue("ST-099")).toBeInTheDocument();
  await saveDraft();
  await waitFor(() => expect(addLocation).toHaveBeenCalled());
  expect(sentBody()).not.toHaveProperty("store");
});
