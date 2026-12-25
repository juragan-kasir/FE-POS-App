import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import AddReservation from "../page/reservation/AddReservation";
import { getAvailableTables } from "@/services/reservation";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("@/components/ui/PageHeader", () => () => null);
jest.mock("@/components/organism/UserGuide", () => () => null);
jest.mock("@/components/ui/LoadErrorBanner", () => () => null);
jest.mock("@/hooks/useLeaveGuard", () => ({
  useFormExit: () => ({ request: jest.fn(), leave: jest.fn() })
}));
jest.mock("@/hooks/useSingleStore", () => ({ useSingleStore: () => ({ id: 15 }) }));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: { data: [{ id: 15, name: "Toko" }] } })
}));
jest.mock("@/services/location", () => ({
  getLocationDetail: jest.fn(() => Promise.resolve({ data: { id: "loc-015", openingHours: [] } }))
}));
jest.mock("@/services/table", () => ({
  getTablesByStore: jest.fn(() =>
    Promise.resolve({
      data: [
        { id: 1, name: "M1", capacity: 4, status: "available" },
        // Confirmed for another evening: marked reserved, free at this time.
        { id: 2, name: "M2", capacity: 4, status: "reserved" }
      ]
    })
  )
}));
jest.mock("@/services/reservation", () => ({
  createReservation: jest.fn(),
  getAvailableTables: jest.fn(() => Promise.resolve({ data: [{ id: 2 }] }))
}));
jest.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({ setDate }) => (
    <button type="button" onClick={() => setDate(new Date(2027, 2, 5))}>
      pick date
    </button>
  )
}));
jest.mock("@/components/ui/time-picker", () => ({
  TimePicker: ({ onChange, placeholder }) => (
    <button type="button" onClick={() => onChange("18:00")}>
      {placeholder}
    </button>
  )
}));
jest.mock("@/components/ui/select", () => {
  const { createContext, useContext } = jest.requireActual("react");
  const Pick = createContext(() => {});
  const Plain = ({ children }) => <div>{children}</div>;
  return {
    Select: ({ onValueChange, children }) => (
      <Pick.Provider value={onValueChange}>{children}</Pick.Provider>
    ),
    SelectTrigger: Plain,
    SelectContent: Plain,
    SelectValue: () => null,
    SelectItem: ({ value, disabled, children }) => {
      const pick = useContext(Pick);
      return (
        <button type="button" disabled={disabled} onClick={() => pick(value)}>
          {children}
        </button>
      );
    }
  };
});

test("a table taken at the chosen time cannot be picked or saved", async () => {
  render(
    <MemoryRouter>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AddReservation />
      </QueryClientProvider>
    </MemoryRouter>
  );
  fireEvent.click(await screen.findByRole("button", { name: /^M1/ }));
  expect(screen.getByRole("button", { name: /^M2/ })).toBeEnabled();

  fireEvent.click(screen.getByRole("button", { name: "pick date" }));
  fireEvent.click(screen.getByRole("button", { name: "page.discount.form.placeholder.startTime" }));

  expect(await screen.findByText("page.reservation.tableTaken")).toBeInTheDocument();
  expect(getAvailableTables).toHaveBeenLastCalledWith(
    expect.objectContaining({ store: "15", date: "2027-03-05", startTime: "18:00" })
  );
  expect(screen.getByRole("button", { name: /^M1/ })).toBeDisabled();
  expect(screen.getByRole("button", { name: "common.save" })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: /^M2/ }));
  await waitFor(() => expect(screen.queryByText("page.reservation.tableTaken")).toBeNull());
  expect(screen.getByRole("button", { name: "common.save" })).toBeEnabled();
});
