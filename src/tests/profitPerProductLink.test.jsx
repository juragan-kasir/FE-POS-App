import React from "react";
import { render, screen } from "@testing-library/react";
import DailyReport from "../page/report/DailyReport";
import SalesReportPage from "../page/report/SalesReportPage";

// Laba per Produk is in no menu: without these links only someone who knew
// the address could open it.
// Tabs between merged menus have their own test (menuTabs).
jest.mock("@/components/ui/MenuTabs", () => () => null);
jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  Link: ({ to, children, className }) => (
    <a href={to} className={className}>
      {children}
    </a>
  )
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("react-cookie", () => ({ useCookies: () => [{ user: { roleType: "admin" } }] }));
jest.mock("react-query", () => ({ useQuery: () => ({ data: undefined, isLoading: false }) }));
jest.mock("@/queries/useLocations", () => ({ useLocations: () => ({ data: undefined }) }));
jest.mock("@/hooks/useGlobalStoreFilter", () => ({
  useGlobalStoreFilter: () => ["all", jest.fn()]
}));
jest.mock("@/services/report", () => ({ getSalesSummary: jest.fn() }));
jest.mock("@/components/organism/ExportButtons", () => () => null);
jest.mock("@/components/organism/ReportTable", () => () => null);
jest.mock("@/components/organism/abort-controller", () => () => null);
jest.mock("@/components/ui/date-picker", () => ({ DatePicker: () => null }));
jest.mock("../page/report/GlobalSalesTab", () => () => null);

test.each([
  ["daily report", DailyReport],
  ["sales report", SalesReportPage]
])("the %s links to Laba per Produk", (_name, Page) => {
  render(<Page />);
  const link = screen.getByRole("link", { name: "page.report.profitPerProduct.title" });
  expect(link.getAttribute("href")).toBe("/report/profit-per-product");
});
