import {
  buildSetupProgress,
  countOf,
  dismissSetup,
  isSetupDismissed,
  taxReady
} from "@/lib/setup-progress";

describe("Mulai di sini (FE-POS)", () => {
  test("jumlah baris dibaca dari berbagai bentuk respons list", () => {
    expect(countOf({ pagination: { total: 7 } })).toBe(7);
    expect(countOf({ data: [1, 2] })).toBe(2);
    expect(countOf({ data: { rows: [1] } })).toBe(1);
    expect(countOf(null)).toBe(0);
  });

  test("pajak siap kecuali PPN masih missing", () => {
    expect(taxReady({ data: { ppn: { status: "missing" } } })).toBe(false);
    expect(taxReady({ data: { ppn: { status: "configured", rate: 11 } } })).toBe(true);
    expect(taxReady(undefined)).toBe(false);
  });

  test("toko baru: hanya outlet selesai; tim butuh akun selain owner", () => {
    const p = buildSetupProgress({
      locations: 1,
      products: 0,
      tax: false,
      payments: 0,
      users: 1,
      sales: 0
    });
    expect(p.done).toBe(1);
    expect(p.total).toBe(6);
    expect(p.steps.find((s) => s.id === "team").done).toBe(false);
    const ready = buildSetupProgress({
      locations: 1,
      products: 3,
      tax: true,
      payments: 2,
      users: 2,
      sales: 1
    });
    expect(ready.done).toBe(6);
  });

  test("disembunyikan per user", () => {
    localStorage.clear();
    expect(isSetupDismissed("u1")).toBe(false);
    dismissSetup("u1");
    expect(isSetupDismissed("u1")).toBe(true);
    expect(isSetupDismissed("u2")).toBe(false);
  });
});
