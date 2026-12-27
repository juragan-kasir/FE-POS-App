import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AddLocation from "../page/location/AddLocation";
import EditLocation from "../page/location/EditLocation";
import { getLocationById } from "@/services/location";

let mockSearch = "";
jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  useSearchParams: () => [new URLSearchParams(mockSearch), jest.fn()]
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k })
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { roleType: "super_admin" } }, jest.fn()]
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
// Platform tenant field (TenantSelectField): not exercised here — a non-platform actor.
jest.mock("@/hooks/useBusinesses", () => ({
  useBusinesses: () => ({ businesses: [], active: null })
}));
jest.mock("@/hooks/useTenantManagePermission", () => ({
  useTenantManagePermission: () => ({ canManageTenants: false, isLoading: false, isError: false })
}));
jest.mock("@/services/tenant", () => ({ getTenants: jest.fn() }));

jest.mock("@/services/location", () => ({
  getLocationById: jest.fn(),
  addLocation: jest.fn(),
  generateLocationId: jest.fn(() =>
    Promise.resolve({ data: { storeId: "ST-041", locationId: "loc-041" } })
  ),
  editLocation: jest.fn(() => Promise.resolve({ data: {} }))
}));

jest.mock("@/services/employee", () => ({
  getAllEmployee: jest.fn(() => Promise.resolve({ data: [] }))
}));

jest.mock("@/services/geocoding", () => ({
  reverseGeocode: jest.fn(),
  forwardGeocode: jest.fn()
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
    function MissingFieldsModalStub({ open, fields }) {
      return open ? <p data-testid="missing">{fields.join(",")}</p> : null;
    }
);
jest.mock("@/components/ui/combobox", () => ({
  Combobox: function ComboboxStub({ options, value, onChange, placeholder }) {
    return (
      <select
        data-testid={placeholder}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}>
        <option value="" />
        {(options || []).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }
}));

jest.mock("@/services/general", () => ({
  getProvinces: jest.fn(() => Promise.resolve([])),
  getCities: jest.fn(() => Promise.resolve([])),
  getDistricts: jest.fn(() => Promise.resolve([])),
  getVillages: jest.fn(() => Promise.resolve([])),
  getPostalCode: jest.fn(() => Promise.resolve([]))
}));

// The server never required a photo; the form did, and it stopped new owners at
// their very first outlet.
const show = (page) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {page}
    </QueryClientProvider>
  );

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const COMPLETE = {
  id: "loc1",
  storeId: "ST-041",
  name: "Outlet 1",
  phoneNumber: "620000000000",
  email: "tes@example.com",
  address: "Jl. Contoh 1",
  province: "11",
  city: "1105",
  district: "110501",
  village: "1105012001",
  postalCode: "23652",
  status: "active",
  image: null
};

test("a new store without a photo is only asked for the other fields", async () => {
  show(<AddLocation />);
  fireEvent.click(await screen.findByText("page.location.form.saveLocation"));
  const missing = (await screen.findByTestId("missing")).textContent;
  expect(missing).not.toContain("page.location.form.storePhoto");
  expect(missing.length).toBeGreaterThan(0);
  expect(screen.getByText("page.location.form.photoOptional")).toBeInTheDocument();
});

test("a store without a photo can still be edited", async () => {
  mockSearch = "id=loc1";
  getLocationById.mockResolvedValue({ data: COMPLETE });
  show(<EditLocation />);
  await screen.findByDisplayValue("Outlet 1");
  fireEvent.click(screen.getByText("page.location.form.saveChanges"));
  expect(await screen.findByText("common.confirmSave")).toBeInTheDocument();
  expect(screen.queryByTestId("missing")).toBeNull();
});
