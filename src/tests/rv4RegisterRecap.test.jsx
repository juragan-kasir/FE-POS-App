import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import CloseRegisterRecap from "../page/cash-register/components/CloseRegisterRecap";

import mockI18next from "i18next";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, opts) => mockI18next.t(key, opts) })
}));

const renderRecap = (props = {}) =>
  render(
    <CloseRegisterRecap
      open
      onOpenChange={() => {}}
      expected={130000}
      counted={130000}
      variance={0}
      {...props}
    />
  );

describe("E-41 rekap setelah tutup shift", () => {
  test("menampilkan kas seharusnya, dihitung, dan selisih pas", () => {
    renderRecap();
    expect(screen.getByText("Kas seharusnya")).toBeInTheDocument();
    expect(screen.getByText("Dihitung")).toBeInTheDocument();
    expect(screen.getAllByText("Rp 130.000")).toHaveLength(2);
    expect(screen.getByText("Pas")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Cetak Z-Report/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Selesai" })).toBeInTheDocument();
  });

  test("selisih lebih dan kurang memakai nominal rupiah", () => {
    const { rerender } = renderRecap({ counted: 150000, variance: 20000 });
    expect(screen.getByText("Lebih Rp 20.000")).toBeInTheDocument();
    rerender(
      <CloseRegisterRecap
        open
        onOpenChange={() => {}}
        expected={130000}
        counted={110000}
        variance={-20000}
      />
    );
    expect(screen.getByText("Kurang Rp 20.000")).toBeInTheDocument();
  });
});
