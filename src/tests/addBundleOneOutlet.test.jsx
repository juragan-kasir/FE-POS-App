import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import AddBundle from "@/page/bundle/AddBundle";
import { Calendar } from "@/components/ui/calendar";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "super_admin" } }, jest.fn()]
}));
jest.mock("@/services/productBundle", () => ({ createBundle: jest.fn() }));
jest.mock("@/components/organism/UserGuide", () => () => null);
jest.mock("@/queries/useLocations", () => ({
  __esModule: true,
  useLocations: () => ({ data: { data: [{ id: 32, name: "Warung Pusat" }] } })
}));
jest.mock("@/services/product", () => ({
  getAllProduct: jest.fn(() =>
    Promise.resolve({ data: [{ id: 5, nameProduct: "Es Teh", price: 5000 }] })
  )
}));

beforeAll(() => {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

test("an owner with one outlet is not asked for an outlet they cannot pick", async () => {
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AddBundle />
      </MemoryRouter>
    </QueryClientProvider>
  );
  expect(await screen.findByText("Warung Pusat")).toBeInTheDocument();
  await user.click(screen.getAllByRole("button", { name: /save|simpan/i }).at(-1));
  const missing = await screen.findByRole("dialog").catch(() => screen.findByRole("alertdialog"));
  await waitFor(() => expect(missing).toHaveTextContent("Nama Bundle"));
  expect(missing).not.toHaveTextContent("Toko");
});

test("the calendar names months and days in the UI language", () => {
  render(<Calendar mode="single" month={new Date(2026, 11, 1)} onMonthChange={jest.fn()} />);
  expect(screen.getByText("Desember 2026")).toBeInTheDocument();
  expect(screen.getByText("Min")).toBeInTheDocument();
});
