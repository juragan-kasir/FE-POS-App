import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AddLocation from "../page/location/AddLocation";
import { addLocation } from "@/services/location";
import { outletCoords } from "@/lib/outlet-coords";

// A new outlet needs three answers; everything else can wait.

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

const fill = (placeholder, value) =>
  fireEvent.change(screen.getByPlaceholderText(`page.location.form.${placeholder}`), {
    target: { value }
  });

const sentBody = () => {
  const payload = addLocation.mock.calls[0][0];
  return payload instanceof FormData ? JSON.parse(payload.get("data")) : payload;
};

beforeEach(() => addLocation.mockClear());

test("name, phone and address on one screen are enough to save an active outlet", async () => {
  mockUser = { roleType: "super_admin", store: 1 };
  renderPage();
  fill("namePlaceholder", "Bakso Cabang 2");
  fill("phonePlaceholder", "62821000000");
  fill("addressPlaceholder", "Jl. Merdeka 1");
  fireEvent.click(screen.getByText("page.location.form.saveLocation"));
  fireEvent.click(await screen.findByText("common.yesSave"));

  await waitFor(() => expect(addLocation).toHaveBeenCalled());
  expect(sentBody()).toMatchObject({
    name: "Bakso Cabang 2",
    phoneNumber: "62821000000",
    address: "Jl. Merdeka 1",
    status: "active",
    // Nobody placed the pin: not stored as the middle of Jakarta.
    latitude: null,
    longitude: null
  });
});

test("a missing address still stops the save, and so does a wrong email", async () => {
  mockUser = { roleType: "super_admin", store: 1 };
  renderPage();
  fill("namePlaceholder", "Bakso Cabang 2");
  fill("phonePlaceholder", "62821000000");
  fireEvent.click(screen.getByText("page.location.form.saveLocation"));
  await waitFor(() => expect(screen.getByText("Alamat Lengkap harus diisi")).toBeInTheDocument());
  fill("addressPlaceholder", "Jl. Merdeka 1");
  fill("emailPlaceholder", "bukan-email");
  fireEvent.click(screen.getByText("page.location.form.saveLocation"));
  // type="email": the browser itself refuses to submit the form.
  expect(screen.getByPlaceholderText("page.location.form.emailPlaceholder")).toBeInvalid();
  expect(screen.queryByText("common.yesSave")).toBeNull();
  expect(addLocation).not.toHaveBeenCalled();
});

test("a placed pin is kept", () => {
  expect(outletCoords(-7.56, 110.82)).toEqual({ latitude: "-7.56", longitude: "110.82" });
  expect(outletCoords(null, null)).toEqual({ latitude: null, longitude: null });
});
