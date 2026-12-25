import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import EditReservation from "../page/reservation/EditReservation";
import { getAvailableTables } from "@/services/reservation";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("@/components/ui/PageHeader", () => () => null);
jest.mock("@/components/organism/UserGuide", () => () => null);
jest.mock("@/hooks/useLeaveGuard", () => ({
  useFormExit: () => ({ request: jest.fn(), leave: jest.fn() })
}));
jest.mock("@/services/reservation", () => ({
  getReservations: jest.fn(() =>
    Promise.resolve({
      data: [
        {
          id: 7,
          store: 15,
          tableId: 3,
          customerName: "Budi",
          guestCount: 2,
          reservationDate: "2027-03-05",
          startTime: "23:00:00",
          endTime: "01:00:00",
          status: "pending"
        }
      ]
    })
  ),
  updateReservation: jest.fn(),
  getAvailableTables: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/table", () => ({
  getTablesByStore: jest.fn(() => Promise.resolve({ data: [{ id: 3, name: "M3", capacity: 4 }] }))
}));
// The store detail's id is the store code, not the number the API filters on.
jest.mock("@/services/location", () => ({
  getLocationDetail: jest.fn(() => Promise.resolve({ data: { id: "loc-015", openingHours: [] } }))
}));

test("shows the reserved table, and searches free tables for the store, date and times", async () => {
  render(
    <MemoryRouter initialEntries={["/edit-reservation?id=7"]}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <EditReservation />
      </QueryClientProvider>
    </MemoryRouter>
  );
  expect((await screen.findAllByText(/M3/)).length).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole("button", { name: "page.reservation.edit.form.searchTable" }));
  await waitFor(() =>
    expect(getAvailableTables).toHaveBeenCalledWith({
      date: "2027-03-05",
      startTime: "23:00",
      endTime: "01:00",
      store: 15
    })
  );
});
