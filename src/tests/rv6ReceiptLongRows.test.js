import { buildReceiptModel, renderReceiptElement } from "@/utils/receiptDocument";
import { generateESCPOS } from "@/utils/thermalPrint";

// RV6-22 / E-53: on 58 mm paper two tenders squeezed "Metode Pembayaran" to
// one letter per line, and a partly paid order did not say what is still owed.

const TENDERS = "Tunai Rp11.100 + QRIS Rp11.100";
const data = {
  labels: { paymentMethod: "Metode Pembayaran", paid: "Dibayar", remaining: "Sisa" },
  orderNumber: "ORD-601",
  paymentMethodLabel: TENDERS,
  items: [{ name: "Bakso", qty: 1, price: 33300 }],
  subtotal: 33300,
  total: 33300,
  paperSize: "58mm"
};

const rowOf = (el, label) =>
  [...el.querySelectorAll("span")].find((node) => node.textContent === label)?.parentElement;
const printable = (out) =>
  out.split("\n").map((line) =>
    line
      // eslint-disable-next-line no-control-regex
      .replace(/\x1B(@|[a!E][\x00-\x7F])/g, "")
  );

describe("long receipt rows (RV6-22)", () => {
  test("a long value moves below its label instead of squeezing it", () => {
    const row = rowOf(renderReceiptElement(data), "Metode Pembayaran");
    expect(row.style.flexWrap).toBe("wrap");
    const value = row.lastElementChild;
    expect(value.textContent).toBe(TENDERS);
    expect(value.style.whiteSpace).not.toBe("nowrap");
    expect(value.style.marginLeft).toBe("auto");
  });

  test("ESC/POS: the label keeps its own line and nothing exceeds 32 columns", () => {
    const lines = printable(generateESCPOS(data));
    const at = lines.indexOf("Metode Pembayaran");
    expect(at).toBeGreaterThan(-1);
    expect(lines[at + 1]).toBe(TENDERS.padStart(32));
    lines.forEach((line) => expect(line.length).toBeLessThanOrEqual(32));
  });

  test("ESC/POS: a value wider than the paper wraps between words", () => {
    const three = `${TENDERS} + Transfer Rp11.100`;
    const lines = printable(generateESCPOS({ ...data, paymentMethodLabel: three }));
    const at = lines.indexOf("Metode Pembayaran");
    const wrapped = lines.slice(at + 1, at + 3);
    expect(wrapped.map((line) => line.trim()).join(" ")).toBe(three);
    lines.forEach((line) => expect(line.length).toBeLessThanOrEqual(32));
  });

  test("short rows stay on one line", () => {
    const lines = printable(generateESCPOS({ ...data, paymentMethodLabel: "Tunai" }));
    expect(lines).toContain(`Metode Pembayaran${"Tunai".padStart(15)}`);
  });
});

describe("paid and remaining amounts (RV6-22)", () => {
  const partial = { ...data, paidAmount: 22200, outstandingAmount: 11100 };

  test("a partly paid order prints what is paid and what is owed", () => {
    const el = renderReceiptElement(partial);
    expect(rowOf(el, "Dibayar").textContent).toBe("DibayarRp22.200");
    expect(rowOf(el, "Sisa").textContent).toBe("SisaRp11.100");
    expect(generateESCPOS(partial)).toMatch(/Dibayar +Rp22\.200\nSisa +Rp11\.100\n/);
  });

  test("an order without a remainder prints neither", () => {
    expect(buildReceiptModel({ ...data, outstandingAmount: 0 }).balance).toEqual([]);
    expect(rowOf(renderReceiptElement(data), "Sisa")).toBeUndefined();
  });
});
