import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import PrinterDialogButton from "@/components/organism/PrinterDialogButton";
import ThermalPrinterSettings from "@/page/thermal-printer/ThermalPrinterSettings";
import { savePrinter } from "@/lib/printer";
import { canOpenPage } from "@/utils/pageAccess";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));
jest.mock("@/hooks/useUserSession", () => ({ useUserSession: () => ({ roleType: "admin" }) }));
jest.mock("@/contexts/StoreContext", () => ({ useStore: () => ({}) }));
jest.mock("@/utils/pageAccess", () => ({ canOpenPage: jest.fn(() => true) }));

beforeEach(() => window.localStorage.clear());

describe("printer shortcut on the dashboard", () => {
  test("opens the printer settings in a dialog", () => {
    render(<PrinterDialogButton />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "printer.connect" }));
    expect(screen.getByRole("dialog", { name: "printer.title" })).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "printer.modeLabel" })).toBeTruthy();
  });

  test("names the printer paired with this device", () => {
    savePrinter({ mode: "serial", paper: "58mm", name: "RPP02N" });
    render(<PrinterDialogButton />);
    expect(screen.getByRole("button", { name: "RPP02N" })).toBeTruthy();
  });
});

describe("back arrow of the printer page", () => {
  const openPage = () =>
    render(
      <MemoryRouter initialEntries={["/thermal-printer"]}>
        <Routes>
          <Route path="/thermal-printer" element={<ThermalPrinterSettings />} />
          <Route path="/invoice-page" element={<p>invoice page</p>} />
        </Routes>
      </MemoryRouter>
    );

  test("goes to the invoice page", () => {
    openPage();
    fireEvent.click(screen.getByRole("button", { name: "common.back" }));
    expect(screen.getByText("invoice page")).toBeTruthy();
  });

  test("never sends someone to an invoice page they may not open", () => {
    canOpenPage.mockReturnValueOnce(false);
    openPage();
    expect(screen.queryByRole("button", { name: "page.invoice.title" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "common.back" }));
    expect(screen.queryByText("invoice page")).toBeNull();
  });
});
