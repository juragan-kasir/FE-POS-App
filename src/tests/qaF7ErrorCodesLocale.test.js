import i18next from "i18next";
import { localizeServerError } from "../services/errorLocalize";

// QA F-7: BE error codes introduced in the V1 fixes must resolve to Indonesian
// text through localizeServerError (and have an English counterpart), instead
// of falling through to a raw/English server message.

const CASES = [
  [
    "INSUFFICIENT_POINTS",
    "Poin member tidak cukup untuk penukaran ini.",
    "The member's points are not enough for this redemption."
  ],
  [
    "REFUND_EXCEEDS_COLLECTED",
    "Nominal refund melebihi yang sudah dibayar pelanggan.",
    "The refund amount exceeds what the customer has already paid."
  ],
  [
    "REASON_REQUIRED",
    "Alasan wajib diisi untuk tindakan ini.",
    "A reason is required to continue."
  ],
  [
    "ORDER_UNRECONCILED",
    "Pembayaran pesanan ini belum cocok dengan catatan keuangan. Rekonsiliasi manual dulu sebelum membatalkan.",
    "This order's payment does not match the ledger. Reconcile it manually before cancelling."
  ],
  [
    "ORDER_NOT_UNRECONCILED",
    "Pesanan ini tidak perlu direkonsiliasi; catatan pembayarannya sudah sesuai.",
    "This order does not need reconciliation; its payment records already match."
  ],
  [
    "IDEMPOTENCY_KEY_REQUIRED",
    "Permintaan ini tidak membawa kunci idempotensi. Muat ulang halaman lalu coba lagi.",
    "This request has no idempotency key. Reload the page and try again."
  ],
  [
    "CSRF_ORIGIN_REJECTED",
    "Permintaan ditolak karena asal situs tidak dikenal. Muat ulang halaman lalu coba lagi.",
    "The request was rejected because its origin is not allowed. Reload the page and try again."
  ]
];

const translateId = (key) => {
  const value = i18next.t(key);
  return value === key ? null : value;
};

describe("QA F-7 — new BE error codes have Indonesian text", () => {
  test.each(CASES)("%s resolves through localizeServerError", (code, id, en) => {
    expect(i18next.t(`apiError.code.${code}`)).toBe(id);
    expect(i18next.t(`apiError.code.${code}`, { lng: "en" })).toBe(en);
    expect(localizeServerError({ code, message: "raw server message" }, translateId)).toBe(id);
  });

  test("an unknown code still falls through to the server message", () => {
    expect(localizeServerError({ code: "SOMETHING_NEW" }, translateId)).toBeNull();
  });
});
