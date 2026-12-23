import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));
const mockUpload = jest.fn();
jest.mock("@/services/stock", () => ({ uploadStockOpnameExcel: (...a) => mockUpload(...a) }));

import UploadExcelModal from "@/page/stock-opname/components/UploadExcelModal";

const upload = async () => {
  const { container } = render(<UploadExcelModal open onOpenChange={jest.fn()} />);
  const file = new File(["x"], "opname.xlsx", {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
  fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });
  fireEvent.click(await screen.findByRole("button", { name: /uploadExcel\.uploadDirect/ }));
  return screen.findByRole("alert");
};

test("names every refused row", async () => {
  mockUpload.mockRejectedValueOnce({
    response: {
      data: { errors: ["Baris 3: Stok Fisik wajib diisi", "Baris 7: Stok Fisik wajib diisi"] }
    }
  });
  await upload();
  expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    "Baris 3: Stok Fisik wajib diisi",
    "Baris 7: Stok Fisik wajib diisi"
  ]);
});

test("a failure without row details keeps the general message only", async () => {
  mockUpload.mockRejectedValueOnce(new Error("network"));
  expect(await upload()).toHaveTextContent("page.stockOpname.uploadExcel.uploadError");
  expect(screen.queryByRole("listitem")).toBeNull();
});
