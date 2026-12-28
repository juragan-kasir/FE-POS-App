import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, o) => (o?.destination ? `${key} ${JSON.stringify(o)}` : key) })
}));

jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({
    data: {
      data: [
        { id: 5, name: "Pusat" },
        { id: 7, name: "Cabang" }
      ]
    },
    isLoading: false
  })
}));

jest.mock("@/services/employee", () => ({
  getAllEmployee: jest.fn(() => Promise.resolve({ data: [{ id: 31, fullName: "Ani" }] }))
}));

jest.mock("@/services/business-trip", () => ({
  addBusinessTrip: jest.fn(() => Promise.resolve({})),
  editBusinessTrip: jest.fn(),
  getBusinessTripById: jest.fn(() =>
    Promise.resolve({
      data: {
        id: 9,
        store: 1,
        employees: [],
        budgetItems: [],
        destination: "Bandung",
        tripPurpose: "",
        departureDate: "2026-10-20",
        returnDate: "2026-10-21",
        budget: 0,
        notes: ""
      }
    })
  )
}));

jest.mock("@/contexts/StoreContext", () => ({
  useOptionalStore: () => ({ activeStoreId: 7 })
}));
// Radix menus do not open in jsdom: every option is a plain button here.
jest.mock("@/components/ui/select", () => {
  const React = jest.requireActual("react");
  const Ctx = React.createContext(() => {});
  const Pass = ({ children }) => <div>{children}</div>;
  return {
    Select: ({ onValueChange, children }) => (
      <Ctx.Provider value={onValueChange}>{children}</Ctx.Provider>
    ),
    SelectTrigger: Pass,
    SelectContent: Pass,
    SelectValue: () => null,
    SelectItem: function Item({ value, children }) {
      const pick = React.useContext(Ctx);
      return (
        <button type="button" onClick={() => pick(value)}>
          {children}
        </button>
      );
    }
  };
});

const mockNavigate = jest.fn();
jest.mock("react-router-dom", () => ({
  ...jest.requireActual("react-router-dom"),
  useNavigate: () => mockNavigate
}));

import AddBusinessTrip from "../page/business-trip/AddBusinessTrip";
import { addBusinessTrip } from "@/services/business-trip";
import { getAllEmployee } from "@/services/employee";

test("starts at the header outlet, one click adds a person, and the popup says what is saved", async () => {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AddBusinessTrip />
    </QueryClientProvider>
  );
  await waitFor(() =>
    expect(getAllEmployee).toHaveBeenCalledWith(expect.objectContaining({ location: "7" }))
  );
  fireEvent.change(screen.getByPlaceholderText("page.businessTrip.add.form.destination"), {
    target: { value: "Solo" }
  });
  fireEvent.click(await screen.findByRole("button", { name: "Ani" }));
  fireEvent.click(screen.getByRole("button", { name: /page.businessTrip.add.form.save/ }));

  const text = await screen.findByText(/page.businessTrip.add.confirmDesc/);
  expect(text).toHaveTextContent('"count":1');
  expect(text).toHaveTextContent('"destination":"Solo"');
  fireEvent.click(screen.getByRole("button", { name: "common.confirm" }));

  await waitFor(() => expect(addBusinessTrip).toHaveBeenCalled());
  const sent = addBusinessTrip.mock.calls[0][0];
  expect(sent).toMatchObject({ store: 7, employees: [{ employeeId: 31, employeeName: "Ani" }] });
  expect(sent.returnDate).toBe(sent.departureDate);
});
