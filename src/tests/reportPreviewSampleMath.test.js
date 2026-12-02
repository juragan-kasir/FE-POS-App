import { sampleValue } from "@/components/report/ReportPreview";

// The report preview's sample rows must add up: revenue − cost = profit, and
// cost < revenue. They used to share one currency sample, so a "Penjualan per
// Produk" preview read Pendapatan = HPP = Laba.
describe("report preview sample numbers", () => {
  const revenue = { key: "revenue", type: "currency" };
  const cost = { key: "cost", type: "currency" };
  const profit = { key: "profit", type: "currency" };

  test.each([0, 1, 2])("row %i: revenue − cost = profit, cost below revenue", (i) => {
    expect(sampleValue(cost, i)).toBeLessThan(sampleValue(revenue, i));
    expect(sampleValue(revenue, i) - sampleValue(cost, i)).toBe(sampleValue(profit, i));
  });

  test("HPP and gross/net profit columns follow the same sample", () => {
    expect(sampleValue({ key: "totalHpp", type: "currency" }, 0)).toBe(sampleValue(cost, 0));
    expect(sampleValue({ key: "grossProfit", type: "currency" }, 1)).toBe(sampleValue(profit, 1));
    expect(sampleValue({ key: "netProfit", type: "currency" }, 2)).toBe(sampleValue(profit, 2));
  });
});
