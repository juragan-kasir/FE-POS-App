import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { authRoutes } from "@/routes/auth.routes";
import { useModulesStore } from "@/state/modules";
import idTexts from "../../public/locales/id/translation.json";

Element.prototype.scrollIntoView = jest.fn();

const mockGetAuthContext = jest.fn();
const mockChangePassword = jest.fn();
jest.mock("@/services/auth", () => ({
  getAuthContext: (...args) => mockGetAuthContext(...args),
  changePassword: (...args) => mockChangePassword(...args)
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key) => mockTexts()[key] ?? key,
    i18n: { language: "id", changeLanguage: jest.fn() }
  })
}));
const mockTexts = () => idTexts;

let mockUser = { id: 1, userName: "ani", roleType: "super_admin", store: 5 };
const mockSetCookie = jest.fn((name, value) => {
  if (name === "user") mockUser = value;
});
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: mockUser, token: "token-1" }, mockSetCookie]
}));
jest.mock("@/hooks/useUserSession", () => ({ useUserSession: () => mockUser }));
jest.mock("@/contexts/StoreContext", () => ({
  useStore: () => ({ activeStoreId: 5, setActiveStore: jest.fn() })
}));
jest.mock("@/queries/useLocations", () => ({ useLocations: () => ({ data: { data: [] } }) }));
jest.mock("@/assets/logo-sidebar.png", () => "logo.png");
jest.mock("@/components/layout/Header", () => () => null);
jest.mock("@/components/layout/SignOutConfirm", () => () => null);
jest.mock("@/components/ui/OfflineIndicator", () => ({ OfflineBanner: () => null }));

const mockEndSession = jest.fn();
jest.mock("@/services/session", () => ({
  ...jest.requireActual("@/services/session"),
  endSession: (...args) => mockEndSession(...args)
}));

import DashboardLayout from "@/components/layout/DashboardLayout";

const context = (mustChangePassword) => ({
  data: { context: { permissions: [], modules: [], mustChangePassword } }
});

const renderApp = (path = "/product-list") => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <React.Suspense fallback={null}>
          <Routes>
            {authRoutes}
            <Route element={<DashboardLayout />}>
              <Route path="*" element={<div>isi halaman</div>} />
            </Route>
          </Routes>
        </React.Suspense>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

const fillForm = async ({ current = "lama12345", next = "baru12345", confirm = next } = {}) => {
  fireEvent.change(await screen.findByLabelText(idTexts["page.changePassword.current"]), {
    target: { value: current }
  });
  fireEvent.change(screen.getByLabelText(idTexts["page.changePassword.new"]), {
    target: { value: next }
  });
  fireEvent.change(screen.getByLabelText(idTexts["page.changePassword.confirm"]), {
    target: { value: confirm }
  });
  fireEvent.click(screen.getByRole("button", { name: idTexts["page.changePassword.submit"] }));
};

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  mockUser = { id: 1, userName: "ani", roleType: "super_admin", store: 5 };
  mockGetAuthContext.mockReset();
  mockChangePassword.mockReset();
  act(() => useModulesStore.setState({ modules: null }));
});

test("context mustChangePassword true hanya menampilkan layar ganti password", async () => {
  mockGetAuthContext.mockResolvedValue(context(true));

  renderApp("/product-list");

  expect(
    await screen.findByRole("heading", { name: idTexts["page.changePassword.title"] })
  ).toBeInTheDocument();
  expect(screen.queryByText("isi halaman")).toBeNull();
});

test("password baru valid mengirim payload dan setelah sukses membuka app", async () => {
  let mustChangePassword = true;
  mockGetAuthContext.mockImplementation(() => Promise.resolve(context(mustChangePassword)));
  mockChangePassword.mockImplementation(async () => {
    mustChangePassword = false;
    return { success: true };
  });

  renderApp("/product-list");
  await fillForm();

  await waitFor(() =>
    expect(mockChangePassword).toHaveBeenCalledWith({
      currentPassword: "lama12345",
      newPassword: "baru12345"
    })
  );
  expect(await screen.findByText("isi halaman")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: idTexts["page.changePassword.title"] })).toBeNull();
  expect(mockSetCookie).toHaveBeenCalledWith(
    "user",
    expect.objectContaining({ mustChangePassword: false }),
    expect.objectContaining({ path: "/" })
  );
});

test("INVALID_PASSWORD menampilkan pesan di form", async () => {
  mockGetAuthContext.mockResolvedValue(context(true));
  mockChangePassword.mockRejectedValue({
    response: {
      status: 400,
      data: { code: "INVALID_PASSWORD", message: "Password saat ini salah" }
    }
  });

  renderApp("/product-list");
  await fillForm();

  expect(
    await screen.findByText(idTexts["page.changePassword.invalidCurrent"])
  ).toBeInTheDocument();
  expect(screen.queryByText("isi halaman")).toBeNull();
});

test("validasi password baru minimal 8 dan konfirmasi cocok tidak mengirim request", async () => {
  mockGetAuthContext.mockResolvedValue(context(true));

  renderApp("/product-list");
  await fillForm({ current: "lama12345", next: "pendek", confirm: "beda" });

  expect(await screen.findByText(idTexts["page.changePassword.length"])).toBeInTheDocument();
  expect(screen.getByText(idTexts["page.changePassword.mismatch"])).toBeInTheDocument();
  expect(mockChangePassword).not.toHaveBeenCalled();
});

test("Keluar mengakhiri sesi di server", async () => {
  mockGetAuthContext.mockResolvedValue(context(true));

  renderApp("/product-list");
  await screen.findByRole("heading", { name: idTexts["page.changePassword.title"] });
  fireEvent.click(screen.getByRole("button", { name: idTexts["header.logout"] }));

  expect(mockEndSession).toHaveBeenCalledWith(expect.objectContaining({ revoke: true }));
});

test("flag false tetap menampilkan app seperti perilaku lama", async () => {
  mockGetAuthContext.mockResolvedValue(context(false));

  renderApp("/product-list");

  expect(await screen.findByText("isi halaman")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: idTexts["page.changePassword.title"] })).toBeNull();
});

describe("temuan QA FIND0010 dan FIND0011", () => {
  const field = (key) => screen.getByLabelText(idTexts[`page.changePassword.${key}`]);
  const type = (key, value) => fireEvent.change(field(key), { target: { value } });
  const open = async () => {
    mockGetAuthContext.mockResolvedValue(context(true));
    renderApp("/product-list");
    await screen.findByLabelText(idTexts["page.changePassword.confirm"]);
  };

  test("konfirmasi yang berbeda langsung diberi tahu saat pindah kolom, hilang saat sama", async () => {
    await open();
    type("new", "baru12345");
    type("confirm", "baru123");
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.blur(field("confirm"));
    expect(screen.getByRole("alert")).toHaveTextContent(idTexts["page.changePassword.mismatch"]);
    type("confirm", "baru12345");
    expect(screen.queryByRole("alert")).toBeNull();
    type("new", "baru123456");
    expect(screen.getByRole("alert")).toHaveTextContent(idTexts["page.changePassword.mismatch"]);
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  test("konfirmasi kosong punya pesan sendiri", async () => {
    await open();
    type("current", "lama12345");
    type("new", "baru12345");
    fireEvent.click(screen.getByRole("button", { name: idTexts["page.changePassword.submit"] }));
    expect(screen.getByRole("alert")).toHaveTextContent("Konfirmasi kata sandi wajib diisi.");
    expect(mockChangePassword).not.toHaveBeenCalled();
  });

  test("teks Indonesia memakai kata sandi, bukan password", () => {
    const bundled = jest.requireActual("../i18n/id.json");
    for (const texts of [idTexts, bundled]) {
      const mixed = Object.entries(texts).filter(([, text]) => /password/i.test(String(text)));
      expect(mixed).toEqual([]);
    }
  });
});
