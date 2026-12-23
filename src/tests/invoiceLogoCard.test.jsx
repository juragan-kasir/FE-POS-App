import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { toast } from "sonner";
import InvoiceLogoCard from "@/page/invoice/InvoiceLogoCard";

jest.mock("sonner", () => ({ toast: { error: jest.fn() } }));
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

const setup = (props) => {
  const handlers = { onSelect: jest.fn(), onRemove: jest.fn(), onShownChange: jest.fn() };
  render(<InvoiceLogoCard shown preview={null} {...handlers} {...props} />);
  return handlers;
};
const png = new File(["x"], "logo.png", { type: "image/png" });

describe("receipt logo card", () => {
  test("without a logo there is one upload target and nothing to delete", () => {
    const { onSelect } = setup();
    expect(screen.queryByRole("button", { name: "page.invoice.deleteLogo" })).toBeNull();
    fireEvent.change(screen.getByLabelText("page.invoice.selectLogo"), {
      target: { files: [png] }
    });
    expect(onSelect).toHaveBeenCalledWith(png);
  });

  test("a dropped image is used, any other file is refused with a message", () => {
    const { onSelect } = setup();
    const target = screen.getByRole("button", { name: /logoCard.upload/ });
    const pdf = new File(["x"], "menu.pdf", { type: "application/pdf" });
    fireEvent.drop(target, { dataTransfer: { files: [pdf] } });
    const big = new File(["x"], "big.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    fireEvent.drop(target, { dataTransfer: { files: [big] } });
    expect(onSelect).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(2);
    fireEvent.drop(target, { dataTransfer: { files: [png] } });
    expect(onSelect).toHaveBeenCalledWith(png);
  });

  test("with a logo: preview, change and delete", () => {
    const { onRemove } = setup({ preview: "blob:logo" });
    expect(screen.getByAltText("page.invoice.ui.logoPreview").getAttribute("src")).toBe(
      "blob:logo"
    );
    expect(screen.getByRole("button", { name: "page.invoice.changeLogo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "page.invoice.deleteLogo" }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
