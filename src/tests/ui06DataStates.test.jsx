import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import ProfitPerProduct from "@/page/report/ProfitPerProduct";
import ExtendShiftModal from "@/page/shift/ExtendShiftModal";
import { getReportData } from "@/services/reportData";
import { getAllEmployee } from "@/services/employee";

// UI-06: a failed load is never shown as an empty or zero result.
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "id" } })
}));
jest.mock("@/services/reportData", () => ({ getReportData: jest.fn() }));
jest.mock("@/services/employee", () => ({ getAllEmployee: jest.fn() }));
jest.mock("@/components/organism/ReportTable", () => () => null);
jest.mock("@/components/organism/ExportButtons", () => () => null);
jest.mock("@/components/ui/PageHeader", () => () => null);

const show = (ui) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {ui}
    </QueryClientProvider>
  );

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("Laba per Produk", () => {
  test("a failed report shows no amount", async () => {
    getReportData.mockRejectedValue(new Error("500"));
    show(<ProfitPerProduct />);
    expect(await screen.findAllByText("—")).toHaveLength(3);
    expect(screen.queryByText(/Rp/)).toBeNull();
  });

  test("an empty report is a real Rp 0", async () => {
    getReportData.mockResolvedValue({ rows: [] });
    show(<ProfitPerProduct />);
    expect(await screen.findAllByText(/Rp\s?0/)).toHaveLength(3);
  });
});

describe("Perpanjang shift", () => {
  const shift = {
    id: 1,
    tipe_shift: "harian",
    tanggal_mulai: "2026-12-20",
    tanggal_selesai: "2026-12-21",
    karyawan: [7]
  };

  test("a failed employee list offers a retry instead of 'no employees'", async () => {
    getAllEmployee.mockRejectedValue(new Error("500"));
    show(<ExtendShiftModal open onOpenChange={jest.fn()} shift={shift} onSave={jest.fn()} />);
    fireEvent.click(await screen.findByRole("button", { name: "common.retry" }));
    expect(screen.queryByText("page.shift.ui.noEmployeesInThisShift")).toBeNull();
    await waitFor(() => expect(getAllEmployee).toHaveBeenCalledTimes(2));
  });
});
