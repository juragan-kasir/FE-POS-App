import { notificationTypeLabel } from "../utils/notificationType";

import mockI18next from "i18next";

const t = (key, opts) => mockI18next.t(key, opts);

describe("E-37 label tipe notifikasi", () => {
  test("tipe dikenal tampil dalam bahasa Indonesia", () => {
    expect(notificationTypeLabel(t, { type: "payment_received", title: "Payment received" })).toBe(
      "Pembayaran diterima"
    );
    expect(notificationTypeLabel(t, { type: "low_stock", title: "Low stock" })).toBe(
      "Stok menipis"
    );
  });

  test("tipe tak dikenal jatuh ke teks BE, bukan slug", () => {
    expect(notificationTypeLabel(t, { type: "unknown_thing", title: "Pesan dari server" })).toBe(
      "Pesan dari server"
    );
  });
});
