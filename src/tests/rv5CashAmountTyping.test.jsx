import React from "react";
import "@testing-library/jest-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import CashRegisterOpenClose from "@/page/cash-register/CashRegisterOpenClose";
import CashRegisterCurrent from "@/page/cash-register/CashRegisterCurrent";
import CashRegisterHistory from "@/page/cash-register/CashRegisterHistory";
import CashMovements from "@/page/cash-register/components/CashMovements";

const mockNavigate = jest.fn();
const DECIMAL_MESSAGE = "page.cashRegister.invalidDecimalAmount";

jest.mock("react-router-dom", () => {
  const actual = jest.requireActual("react-router-dom");
  return { ...actual, useNavigate: () => mockNavigate };
});

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key, opts) =>
      opts && Object.keys(opts).length ? `${key}:${Object.values(opts).join("/")}` : key
  })
}));

jest.mock("react-cookie", () => ({
  useCookies: () => [
    { user: { id: 9, fullName: "Admin", roleType: "admin", store: 1 }, activeStore: "1" }
  ]
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), warning: jest.fn(), error: jest.fn() }
}));

jest.mock("@/hooks/useGlobalStoreFilter", () => ({
  useGlobalStoreFilter: (defaultValue = "all") => [defaultValue, jest.fn()]
}));

jest.mock("@/services/location", () => ({
  getAllLocation: jest.fn(() => Promise.resolve({ data: [] })),
  getLocationDetail: jest.fn(() =>
    Promise.resolve({
      data: { id: 1, name: "Toko A", openingHours: null, timezone: "Asia/Jakarta" }
    })
  )
}));

jest.mock("@/services/cash-register", () => ({
  getOpenRegisters: jest.fn(() => Promise.resolve({ data: [] })),
  getTableResetPreview: jest.fn(() => Promise.resolve({ data: { count: 0 } })),
  openCashRegister: jest.fn(() => Promise.resolve({ data: {} })),
  getCurrentCashRegister: jest.fn(() =>
    Promise.resolve({
      data: {
        register: {
          id: 1,
          status: "open",
          storeName: "Toko A",
          storeData: { name: "Toko A", timezone: "Asia/Jakarta", openingHours: null },
          userData: { fullName: "Admin" },
          openedAt: "2026-12-14T01:00:00.000Z",
          openingBalance: 100000,
          notes: ""
        },
        currentSales: 0,
        totalExpenses: 0,
        expectedCash: 100000
      }
    })
  ),
  closeCashRegister: jest.fn(() => Promise.resolve({ data: {} })),
  getCashRegisterHistory: jest.fn(() =>
    Promise.resolve({
      data: [
        {
          id: 1,
          status: "open",
          store: 1,
          storeData: { storeName: "Toko A", timezone: "Asia/Jakarta", openingHours: null },
          createdByUser: { fullName: "Admin" },
          openedAt: "2026-12-14T01:00:00.000Z",
          openingBalance: 100000,
          totalSales: 0,
          totalExpenses: 0,
          expectedCash: 100000,
          variance: 0
        }
      ],
      pagination: { total: 1, totalPages: 1 }
    })
  ),
  listCashMovements: jest.fn(() => Promise.resolve({ data: [] })),
  createCashMovement: jest.fn(() => Promise.resolve({ data: {} })),
  decideCashMovement: jest.fn(() => Promise.resolve({ data: {} })),
  reverseCashMovement: jest.fn(() => Promise.resolve({ data: {} }))
}));

const renderScreen = (ui) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/cash-register/history"]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
};

const amountInput = async (id) =>
  waitFor(() => {
    const el = document.getElementById(id);
    if (!el) throw new Error(`input ${id} not ready`);
    return el;
  });

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

beforeEach(() => {
  jest.clearAllMocks();
});

it("E-39 + E-43: ketikan nominal kas buka shift mengikuti tabel (100000, 100000,, 100000,5, backspace, paste)", async () => {
  const user = userEvent.setup();
  renderScreen(<CashRegisterOpenClose />);

  const input = await amountInput("cash-register-open-close-amount-label");
  const message = () => screen.queryByText(DECIMAL_MESSAGE);
  const openButton = () =>
    screen.getByRole("button", { name: /page\.cashRegister\.openClose\.openWithAmount/ });

  await user.type(input, "100000");
  expect(input).toHaveValue("Rp 100.000");
  expect(message()).toBeNull();
  expect(openButton()).toBeEnabled();
  expect(openButton()).toHaveTextContent("Rp 100.000");
  await user.clear(input);
  expect(input).toHaveValue("");

  await user.type(input, "100000,");
  expect(input).toHaveValue("100000,");
  expect(message()).toBeInTheDocument();
  expect(openButton()).toBeDisabled();
  await user.clear(input);

  await user.type(input, "100000,5");
  expect(input).toHaveValue("100000,5");
  expect(message()).toBeInTheDocument();
  expect(openButton()).toBeDisabled();
  await user.clear(input);

  await user.type(input, "100000.5");
  expect(input).toHaveValue("100000.5");
  expect(message()).toBeInTheDocument();
  expect(openButton()).toBeDisabled();
  await user.clear(input);

  await user.type(input, "1000000");
  expect(input).toHaveValue("Rp 1.000.000");
  await user.type(input, "{Backspace}");
  expect(input).toHaveValue("Rp 100.000");
  expect(message()).toBeNull();
  expect(openButton()).toBeEnabled();
  await user.clear(input);

  await user.type(input, "150000");
  await user.type(input, "{Backspace}{Backspace}");
  expect(input).toHaveValue("Rp 1.500");
  expect(message()).toBeNull();
  expect(openButton()).toHaveTextContent("Rp 1.500");
  await user.clear(input);

  await user.type(input, "100000,5");
  await user.type(input, "{Backspace}{Backspace}");
  expect(input).toHaveValue("Rp 100.000");
  expect(message()).toBeNull();
  expect(openButton()).toBeEnabled();
  await user.clear(input);

  await user.click(input);
  await user.paste("100.000");
  expect(input).toHaveValue("Rp 100.000");
  expect(message()).toBeNull();
  expect(openButton()).toBeEnabled();
  await user.clear(input);

  await user.click(input);
  await user.paste("100.50");
  expect(input).toHaveValue("100.50");
  expect(message()).toBeInTheDocument();
  expect(openButton()).toBeDisabled();
});

it("E-39 + E-43: tutup shift (Current) menolak desimal dan Backspace mengembalikan angka bulat", async () => {
  const user = userEvent.setup();
  renderScreen(<CashRegisterCurrent />);

  const input = await amountInput("cash-register-current-closing-balance");
  const closeButton = () =>
    screen.getByRole("button", { name: /page\.cashRegister\.current\.closeBtn/ });

  await user.type(input, "100000,5");
  expect(input).toHaveValue("100000,5");
  expect(screen.getByText(DECIMAL_MESSAGE)).toBeInTheDocument();
  expect(closeButton()).toBeDisabled();

  await user.type(input, "{Backspace}{Backspace}");
  expect(input).toHaveValue("Rp 100.000");
  expect(screen.queryByText(DECIMAL_MESSAGE)).toBeNull();
  expect(closeButton()).toBeEnabled();
});

it("E-39 + E-43: tutup shift dari riwayat (History) memakai aturan nominal yang sama", async () => {
  const user = userEvent.setup();
  renderScreen(<CashRegisterHistory />);

  const openRowButton = await screen.findByRole("button", {
    name: "page.cashRegister.history.closeRegister"
  });
  await user.click(openRowButton);

  const input = await amountInput("cash-register-history-closing-balance");
  const confirmButton = () =>
    screen.getByRole("button", { name: "page.cashRegister.history.closeConfirm" });

  expect(confirmButton()).toBeDisabled();

  await user.type(input, "100000,5");
  expect(input).toHaveValue("100000,5");
  expect(screen.getByText(DECIMAL_MESSAGE)).toBeInTheDocument();
  expect(confirmButton()).toBeDisabled();

  await user.type(input, "{Backspace}{Backspace}");
  expect(input).toHaveValue("Rp 100.000");
  expect(screen.queryByText(DECIMAL_MESSAGE)).toBeNull();
  expect(confirmButton()).toBeEnabled();
});

it("E-39 + E-43: mutasi kas (Movements) menolak desimal dan Backspace memulihkan angka bulat", async () => {
  const user = userEvent.setup();
  renderScreen(<CashMovements registerId={1} canManage />);

  const openMovement = await screen.findByRole("button", {
    name: /page\.cashRegister\.movements\.recordBtn/
  });
  await user.click(openMovement);

  const input = await screen.findByPlaceholderText("50000");
  const saveButton = () => screen.getByRole("button", { name: "common.save" });

  await user.type(input, "15000,5");
  expect(input).toHaveValue("15000,5");
  expect(screen.getByText(DECIMAL_MESSAGE)).toBeInTheDocument();
  expect(saveButton()).toBeDisabled();

  await user.type(input, "{Backspace}{Backspace}");
  expect(input).toHaveValue("Rp 15.000");
  expect(screen.queryByText(DECIMAL_MESSAGE)).toBeNull();
  expect(saveButton()).toBeEnabled();

  await user.type(input, "{Backspace}");
  expect(input).toHaveValue("Rp 1.500");
  expect(saveButton()).toBeEnabled();
});

it("E-45: edit nominal di tengah, hapus di tengah, dan pilih semua tetap memformat angka bulat", async () => {
  const user = userEvent.setup();
  renderScreen(<CashRegisterOpenClose />);

  const input = await amountInput("cash-register-open-close-amount-label");
  const openButton = () =>
    screen.getByRole("button", { name: /page\.cashRegister\.openClose\.openWithAmount/ });

  await user.type(input, "100000");
  expect(input).toHaveValue("Rp 100.000");

  input.setSelectionRange(4, 4);
  await user.keyboard("5");
  expect(input).toHaveValue("Rp 1.500.000");
  expect(screen.queryByText(DECIMAL_MESSAGE)).toBeNull();
  expect(openButton()).toBeEnabled();

  await user.clear(input);
  await user.type(input, "1000000");
  expect(input).toHaveValue("Rp 1.000.000");

  input.setSelectionRange(5, 6);
  await user.keyboard("{Backspace}");
  expect(input).toHaveValue("Rp 100.000");
  expect(screen.queryByText(DECIMAL_MESSAGE)).toBeNull();
  expect(openButton()).toBeEnabled();

  input.focus();
  input.setSelectionRange(0, input.value.length);
  await user.keyboard("5");
  expect(input).toHaveValue("Rp 5");
  expect(screen.queryByText(DECIMAL_MESSAGE)).toBeNull();
  expect(openButton()).toBeEnabled();
});
