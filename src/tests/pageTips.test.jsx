import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PageTipsProvider } from "@/contexts/PageTipsContext";
import { TipsCard } from "@/components/ui/tips-card";
import PageTipsButton from "@/components/ui/PageTipsButton";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

const renderTips = (tips, page) =>
  render(
    <MemoryRouter>
      <PageTipsProvider tips={tips}>
        <PageTipsButton />
        {page}
      </PageTipsProvider>
    </MemoryRouter>
  );

describe("Tips button of the page header", () => {
  test("tips stay out of the page until the button is pressed", () => {
    renderTips(["route tip"], <TipsCard tips={["page tip"]} />);
    expect(screen.queryByText("page tip")).toBeNull();
    expect(screen.queryByText("route tip")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "common.tips" }));
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "page tip",
      "route tip"
    ]);
  });

  test("a tip given by both the route and the page is listed once", () => {
    renderTips(["same tip"], <TipsCard tips={["same tip"]} />);
    fireEvent.click(screen.getByRole("button", { name: "common.tips" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  test("no tips, no button; the page's tips leave with the page", () => {
    const tree = (page) => (
      <PageTipsProvider>
        <PageTipsButton />
        {page}
      </PageTipsProvider>
    );
    const { rerender } = render(tree(<TipsCard tips={["page tip"]} />));
    expect(screen.getByRole("button", { name: "common.tips" })).toBeTruthy();
    rerender(tree(null));
    expect(screen.queryByRole("button")).toBeNull();
  });
});
