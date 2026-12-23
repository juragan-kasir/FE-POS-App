import {
  formatDateTime,
  formatQty,
  formatRupiah,
  formatRupiahShort,
  formatUnitCost
} from "@/lib/format";
import { formatCurrencyRupiah } from "@/utils/formatter-currency";

describe("UI-D4 format", () => {
  test("rupiah: ordinary space, dot thousands, no decimals", () => {
    expect(formatRupiah(15000)).toBe("Rp 15.000");
    expect(formatRupiah(-5500)).toBe("-Rp 5.500");
    expect(formatRupiah(null)).toBe("Rp 0");
    expect(formatCurrencyRupiah(15000)).toBe("Rp 15.000");
  });

  test("a unit cost below one rupiah is not rounded away", () => {
    expect(formatUnitCost(0.5)).toBe("Rp 0,5");
    expect(formatUnitCost("1234.567")).toBe("Rp 1.234,57");
    expect(formatUnitCost("1500.0000")).toBe("Rp 1.500");
    expect(formatUnitCost(-0.25)).toBe("-Rp 0,25");
  });

  test("quantities drop trailing zeros (E-6: 48.0000)", () => {
    expect(formatQty("48.0000", "pcs")).toBe("48 pcs");
    expect(formatQty(1.25, "kg")).toBe("1,25 kg");
  });

  test("chart labels stay on one line", () => {
    const units = { million: "Jt", thousand: "K" };
    expect(formatRupiahShort(1500000, units)).toBe("Rp\u00a01,5\u00a0Jt");
    expect(formatRupiahShort(15000, units)).toBe("Rp\u00a015\u00a0K");
    expect(formatRupiahShort(0, units)).toBe("Rp 0");
  });

  test("date and time in the store zone", () => {
    expect(formatDateTime("2026-12-11T20:40:00Z", "Asia/Makassar")).toBe("12 Des 2026, 04.40");
  });
});
