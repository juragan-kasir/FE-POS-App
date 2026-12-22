import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { toast } from "sonner";
import AddPromoCampaign from "../page/promo/AddPromoCampaign";
import { createCampaign } from "../services/promo";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = () => {};

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  useSearchParams: () => [new URLSearchParams(""), jest.fn()]
}));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn(), info: jest.fn() }
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "admin", store: 4 }, activeStore: 4 }]
}));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: undefined, isLoading: false })
}));
jest.mock("@/services/promo", () => ({
  createCampaign: jest.fn(),
  updateCampaign: jest.fn(),
  getCampaignById: jest.fn(),
  getCampaigns: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/product", () => ({
  getAllProduct: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/category", () => ({
  getAllCategoryActive: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/member-tier", () => ({
  getAllMemberTier: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/components/ui/combobox", () => ({
  Combobox: function ComboboxStub({ id, options = [], value, onChange, disabled }) {
    return (
      <select
        id={id}
        value={value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    );
  }
}));
jest.mock("@/components/ui/tabs", () => ({
  Tabs: ({ children }) => <div>{children}</div>,
  TabsList: ({ children }) => <div>{children}</div>,
  TabsTrigger: ({ children }) => <div>{children}</div>,
  TabsContent: ({ children }) => <div>{children}</div>
}));
jest.mock("@/components/ui/date-picker", () => ({
  DatePicker: function DatePickerStub({ id, date, setDate }) {
    const pad = (n) => String(n).padStart(2, "0");
    return (
      <input
        data-testid={`date-${id}`}
        value={
          date instanceof Date
            ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
            : ""
        }
        onChange={(e) =>
          setDate(e.target.value ? new Date(`${e.target.value}T00:00:00`) : undefined)
        }
      />
    );
  }
}));
jest.mock(
  "@/components/organism/MissingFieldsModal",
  () =>
    function MissingFieldsModalStub({ open, fields }) {
      return open ? <div data-testid="missing-fields">{fields.join(",")}</div> : null;
    }
);
jest.mock(
  "@/components/organism/UserGuide",
  () =>
    function UserGuideStub() {
      return <div />;
    }
);

const renderPage = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AddPromoCampaign />
    </QueryClientProvider>
  );
};

const fillRequired = () => {
  fireEvent.change(document.getElementById("add-promo-campaign-name"), {
    target: { value: "Promo Uji" }
  });
  fireEvent.change(screen.getByTestId("date-add-promo-campaign-start-date"), {
    target: { value: "2026-11-01" }
  });
  fireEvent.change(screen.getByTestId("date-add-promo-campaign-end-date"), {
    target: { value: "2026-11-30" }
  });
};

const changeType = (value) => {
  fireEvent.change(document.getElementById("add-promo-campaign-type"), {
    target: { value }
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  createCampaign.mockResolvedValue({ data: { id: 22 } });
});

describe("AddPromoCampaign — keep input while editing", () => {
  test("a reward survives changing happy_hour to automatic", () => {
    renderPage();
    fillRequired();
    fireEvent.click(screen.getByText("page.promo.form.addReward"));
    fireEvent.change(document.getElementById("promo-reward-0-value"), {
      target: { value: "10" }
    });
    expect(document.getElementById("promo-reward-0-value")).toHaveValue(10);

    changeType("automatic");

    expect(document.getElementById("promo-reward-0-value")).toHaveValue(10);
  });

  test("a removed rule can be restored from the toast undo action", async () => {
    renderPage();
    fillRequired();
    fireEvent.click(screen.getByText("page.promo.form.addRule"));
    expect(screen.queryByText("page.promo.form.noRules")).not.toBeInTheDocument();
    expect(document.querySelectorAll("#promo-rule-0-qty-x")).toHaveLength(0);

    changeType("birthday");

    expect(toast.warning).toHaveBeenCalledTimes(1);
    const [, options] = toast.warning.mock.calls[0];
    expect(options.action.label).toBe("page.promo.toast.undo");
    expect(screen.getByText("page.promo.form.noRules")).toBeInTheDocument();

    options.action.onClick();

    await waitFor(() =>
      expect(screen.queryByText("page.promo.form.noRules")).not.toBeInTheDocument()
    );
  });

  test("saving as active without any discount shows the missing-fields dialog and sends nothing", async () => {
    renderPage();
    fillRequired();

    fireEvent.click(screen.getByText("button.save"));

    expect(await screen.findByTestId("missing-fields")).toHaveTextContent("Hadiah atau Diskon");
    expect(screen.queryByText("common.yesSave")).not.toBeInTheDocument();
    expect(createCampaign).not.toHaveBeenCalled();
  });

  test("saving as draft without any discount still works", async () => {
    renderPage();
    fillRequired();

    fireEvent.click(screen.getByText("page.discount.add.saveAsDraft"));
    fireEvent.click((await screen.findAllByText(/^common\.(save|yesSave|yes)$/))[0]);

    await waitFor(() => expect(createCampaign).toHaveBeenCalledTimes(1));
    expect(createCampaign.mock.calls[0][0].status).toBe("draft");
  });
});
