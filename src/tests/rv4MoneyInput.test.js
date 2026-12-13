import {
  MONEY_DECIMAL_ERROR_KEY,
  formatMoneyInput,
  hasDecimalTail,
  parseMoneyInput,
  sanitizeMoneyInput
} from "../utils/moneyInput";

describe("E-39 nominal kas harus bulat rupiah", () => {
  test("koma/titik + 1-2 digit di akhir dianggap desimal", () => {
    expect(hasDecimalTail("1,25")).toBe(true);
    expect(hasDecimalTail("1.5")).toBe(true);
    expect(hasDecimalTail("100.50")).toBe(true);
    expect(hasDecimalTail("100.000")).toBe(false);
    expect(hasDecimalTail("100000")).toBe(false);
  });

  test("desimal tidak diam-diam diubah menjadi angka lain", () => {
    expect(parseMoneyInput("1,25")).toBe(0);
    expect(parseMoneyInput("100.000")).toBe(100000);
    expect(sanitizeMoneyInput("12,5")).toBe("12,5");
    expect(formatMoneyInput("12,5")).toBe("12,5");
    expect(formatMoneyInput("100000")).toBe("Rp 100.000");
  });

  test("key pesan error tersedia", () => {
    expect(MONEY_DECIMAL_ERROR_KEY).toBe("page.cashRegister.invalidDecimalAmount");
  });
});
