import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { format } from "date-fns";
import QuickExpense from "@/components/dashboard/QuickExpense";
import {
  addExpense,
  addExpenseCategory,
  getAllExpenses,
  getStoreExpenseCategories
} from "@/services/expense";
import { useModulesStore } from "@/state/modules";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "id" } })
}));
jest.mock("@/services/expense", () => ({
  addExpense: jest.fn(),
  addExpenseCategory: jest.fn(),
  getAllExpenses: jest.fn(),
  getStoreExpenseCategories: jest.fn()
}));
let mockActive = "7";
jest.mock("@/contexts/StoreContext", () => ({
  useStore: () => ({ activeStoreId: mockActive })
}));
let mockStores = [];
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: { data: mockStores } })
}));
let mockUser = null;
jest.mock("@/hooks/useUserSession", () => ({ useUserSession: () => mockUser }));

const K = "page.expense.quick";
const TODAY = format(new Date(), "yyyy-MM-dd");
const CATEGORIES = [
  { id: 3, name: "Gas", status: "active" },
  { id: 4, name: "Gaji Karyawan", status: "active" },
  { id: 5, name: "Sewa", status: "inactive" }
];

const renderBar = (props) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <QuickExpense {...props} />
      </MemoryRouter>
    </QueryClientProvider>
  );
const openForm = () => fireEvent.click(screen.getByRole("button", { name: `${K}.button` }));
const typeAmount = (v) =>
  fireEvent.change(screen.getByLabelText(`${K}.amount`), { target: { value: v } });
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  jest.clearAllMocks();
  mockActive = "7";
  mockStores = [];
  mockUser = { roleType: "super_admin" };
  useModulesStore.setState({ modules: null });
  getAllExpenses.mockResolvedValue({ data: [] });
  getStoreExpenseCategories.mockResolvedValue({ data: CATEGORIES });
  addExpense.mockResolvedValue({ data: { id: 1 } });
});

describe("quick expense on the dashboard", () => {
  test("today's total counts pending and approved, not rejected or draft", async () => {
    getAllExpenses.mockResolvedValue({
      data: [
        { status: "pending", amount: "50000.00" },
        { status: "approved", amount: "100000.00" },
        { status: "rejected", amount: "9000.00" },
        { status: "draft", amount: "8000.00" }
      ]
    });
    renderBar();
    expect(await screen.findByText(/150\.000/)).toBeInTheDocument();
    expect(getAllExpenses).toHaveBeenCalledWith(
      expect.objectContaining({ location: "7", startDate: TODAY, endDate: TODAY })
    );
  });

  test("amount + category + save sends today, cash and the category as description", async () => {
    renderBar();
    openForm();
    expect(await screen.findByRole("button", { name: "Gas" })).toBeInTheDocument();
    // Salary needs an employee and inactive ones are not selectable.
    expect(screen.queryByRole("button", { name: "Gaji Karyawan" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sewa" })).toBeNull();
    typeAmount("25.000");
    press("Gas");
    press(`${K}.save`);
    await waitFor(() => expect(addExpense).toHaveBeenCalledTimes(1));
    const body = addExpense.mock.calls[0][0];
    expect(body).toMatchObject({
      store: 7,
      date: TODAY,
      status: "approved",
      paymentMethod: "cash",
      description: "Gas"
    });
    expect(Number(body.amount)).toBe(25000);
    expect(Number(body.categoryId)).toBe(3);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(getAllExpenses).toHaveBeenCalledTimes(2);
  });

  test("on today the date is shown but cannot be changed", () => {
    renderBar();
    openForm();
    expect(screen.getByLabelText(`${K}.date`)).toBeDisabled();
    expect(screen.queryByLabelText(`${K}.from`)).toBeNull();
  });

  test("on a period the dates are filled in and saved as one expense on the last day", async () => {
    renderBar({ period: { from: new Date(2026, 10, 3), to: new Date(2026, 10, 9, 23, 59) } });
    openForm();
    expect(screen.getByLabelText(`${K}.from`)).toHaveTextContent("3 Nov 2026");
    expect(screen.getByLabelText(`${K}.to`)).toHaveTextContent("9 Nov 2026");
    expect(screen.getByLabelText(`${K}.from`)).toBeEnabled();
    typeAmount("70000");
    fireEvent.click(await screen.findByRole("button", { name: "Gas" }));
    press(`${K}.save`);
    await waitFor(() => expect(addExpense).toHaveBeenCalledTimes(1));
    const body = addExpense.mock.calls[0][0];
    expect(body.date).toBe("2026-11-09");
    expect(body.description).toMatch(/^Gas \(0?3 Nov 2026 – 0?9 Nov 2026\)$/);
    expect(Number(body.amount)).toBe(70000);
  });

  test("a period of one day needs no note in the description", async () => {
    const day = new Date(2026, 10, 9);
    renderBar({ period: { from: day, to: day } });
    openForm();
    typeAmount("5000");
    fireEvent.click(await screen.findByRole("button", { name: "Gas" }));
    press(`${K}.save`);
    await waitFor(() => expect(addExpense).toHaveBeenCalledTimes(1));
    expect(addExpense.mock.calls[0][0]).toMatchObject({ date: "2026-11-09", description: "Gas" });
  });

  test("a cashier's expense still waits for the owner", async () => {
    mockUser = {
      roleType: "kasir",
      accessMenuScoped: true,
      accessMenu: [{ menu: "/expense", view: true, add: true, edit: true }]
    };
    renderBar();
    openForm();
    typeAmount("25.000");
    fireEvent.click(await screen.findByRole("button", { name: "Gas" }));
    press(`${K}.save`);
    await waitFor(() => expect(addExpense).toHaveBeenCalledTimes(1));
    expect(addExpense.mock.calls[0][0].status).toBe("pending");
  });

  test("nothing is sent without an amount or a category", async () => {
    renderBar();
    openForm();
    await screen.findByRole("button", { name: "Gas" });
    press(`${K}.save`);
    expect(screen.getByRole("alert")).toHaveTextContent(`${K}.needAmount`);
    typeAmount("1000");
    press(`${K}.save`);
    expect(screen.getByRole("alert")).toHaveTextContent(`${K}.needCategory`);
    expect(addExpense).not.toHaveBeenCalled();
  });

  test("an outlet without categories offers starters; a retry does not create it twice", async () => {
    getStoreExpenseCategories
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValue({ data: [{ id: 11, name: "Gas", status: "active" }] });
    addExpenseCategory.mockResolvedValue({ data: { id: 11 } });
    addExpense.mockRejectedValueOnce(new Error("server down"));
    renderBar();
    openForm();
    typeAmount("20000");
    fireEvent.click(await screen.findByRole("button", { name: `${K}.starter.gas` }));
    press(`${K}.save`);
    expect(await screen.findByRole("alert")).toHaveTextContent("server down");
    press(`${K}.save`);
    await waitFor(() => expect(addExpense).toHaveBeenCalledTimes(2));
    expect(addExpenseCategory).toHaveBeenCalledTimes(1);
    expect(addExpenseCategory).toHaveBeenCalledWith(expect.objectContaining({ store: 7 }));
    expect(Number(addExpense.mock.calls[1][0].categoryId)).toBe(11);
  });

  test("starters stay on offer after the first one is used, without duplicates", async () => {
    getStoreExpenseCategories.mockResolvedValue({
      data: [
        { id: 11, name: `${K}.starter.gas`.toUpperCase(), status: "active" },
        { id: 12, name: `${K}.starter.transport`, status: "inactive" }
      ]
    });
    renderBar();
    openForm();
    expect(
      await screen.findByRole("button", { name: `${K}.starter.ingredients` })
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /starter\.gas/i })).toHaveLength(1);
    // Switched off by the owner: not offered again.
    expect(screen.queryByRole("button", { name: `${K}.starter.transport` })).toBeNull();
  });

  test("an outlet with enough categories of its own gets no starters", async () => {
    getStoreExpenseCategories.mockResolvedValue({
      data: ["A", "B", "C", "D", "E"].map((name, i) => ({ id: i + 1, name, status: "active" }))
    });
    renderBar();
    openForm();
    await screen.findByRole("button", { name: "A" });
    expect(screen.queryByRole("button", { name: /starter/ })).toBeNull();
  });

  test("a cashier without categories is told to ask the admin", async () => {
    mockUser = {
      roleType: "kasir",
      accessMenuScoped: true,
      accessMenu: [{ menu: "/expense", view: true, add: true }]
    };
    getStoreExpenseCategories.mockResolvedValue({ data: [] });
    renderBar();
    openForm();
    expect(await screen.findByText(`${K}.noCategory`)).toBeInTheDocument();
  });

  test("the store is asked only when all outlets are shown and there is more than one", async () => {
    mockActive = null;
    mockStores = [
      { id: 7, name: "Cabang A" },
      { id: 8, name: "Cabang B" }
    ];
    renderBar();
    openForm();
    press("Cabang B");
    await screen.findByRole("button", { name: "Gas" });
    expect(getStoreExpenseCategories).toHaveBeenCalledWith("8");
    typeAmount("5000");
    press("Gas");
    press(`${K}.save`);
    await waitFor(() => expect(addExpense).toHaveBeenCalled());
    expect(addExpense.mock.calls[0][0].store).toBe(8);
  });

  test("the full form stays one tap away", async () => {
    renderBar();
    openForm();
    press(`${K}.full`);
    expect(mockNavigate).toHaveBeenCalledWith("/add-expense");
  });

  test.each([
    ["the finance module is off", { roleType: "super_admin" }, ["pos"]],
    ["the role cannot add expenses", { roleType: "kasir", accessMenu: [] }, null],
    [
      "the API refuses the account type",
      { roleType: "user", accessMenu: [{ menu: "/expense", view: true, add: true }] },
      null
    ]
  ])("hidden when %s", (_name, user, modules) => {
    mockUser = user;
    useModulesStore.setState({ modules });
    renderBar();
    expect(screen.queryByRole("button", { name: `${K}.button` })).toBeNull();
    expect(getAllExpenses).not.toHaveBeenCalled();
  });
});
