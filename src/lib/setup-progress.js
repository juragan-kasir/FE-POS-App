// Langkah "Mulai di sini" untuk owner baru FE-POS (audit fitur 11-29: onboarding
// owner baru). Status tiap langkah dihitung dari data asli di server, bukan
// centang manual, jadi checklist hilang sendiri setelah toko siap jualan.

/** Jumlah baris dari berbagai bentuk respons list BE. */
export const countOf = (res) => {
  if (!res) return 0;
  const p = res.pagination || res.meta || {};
  const total = p.total ?? p.totalItems ?? p.totalData ?? res.total ?? res.count;
  if (Number.isFinite(Number(total)) && total !== null && total !== undefined) return Number(total);
  const data = res.data?.rows ?? res.data?.data ?? res.data ?? res.rows;
  return Array.isArray(data) ? data.length : 0;
};

export const taxReady = (res) => {
  const payload = res?.data ?? res ?? {};
  const ppn = payload.ppn || {};
  return Boolean(ppn.status) && ppn.status !== "missing";
};

export const SETUP_STEPS = [
  { id: "outlet", to: "/add-location", title: "Buat outlet", hint: "Nama, alamat, jam buka" },
  {
    id: "product",
    to: "/add-product",
    title: "Tambah menu/produk",
    hint: "Minimal satu produk aktif dengan harga"
  },
  {
    id: "tax",
    to: "/tax-list",
    title: "Atur pajak (PPN)",
    hint: "Pilih PPN atau 0% kalau belum PKP. Tanpa ini transaksi ditolak"
  },
  {
    id: "payment",
    to: "/type-payment-list",
    title: "Pilih metode bayar",
    hint: "Tunai, QRIS, transfer"
  },
  {
    id: "team",
    to: "/add-user",
    title: "Tambah kasir",
    hint: "Akun login untuk karyawan (opsional untuk usaha sendiri)"
  },
  {
    id: "sale",
    to: "/cashier",
    title: "Transaksi pertama",
    hint: "Buka kas, lalu jual satu pesanan"
  }
];

/** Gabungkan hasil query menjadi daftar langkah + jumlah selesai. */
export const buildSetupProgress = ({
  locations = 0,
  products = 0,
  tax = false,
  payments = 0,
  users = 0,
  sales = 0
}) => {
  const done = {
    outlet: locations > 0,
    product: products > 0,
    tax,
    payment: payments > 0,
    team: users > 1,
    sale: sales > 0
  };
  const steps = SETUP_STEPS.map((step) => ({ ...step, done: done[step.id] }));
  return { steps, done: steps.filter((s) => s.done).length, total: steps.length };
};

const DISMISS_KEY = "pos-setup-dismissed";
export const isSetupDismissed = (userKey) => {
  try {
    return (JSON.parse(localStorage.getItem(DISMISS_KEY) || "[]") || []).includes(String(userKey));
  } catch {
    return false;
  }
};
export const dismissSetup = (userKey) => {
  try {
    const list = JSON.parse(localStorage.getItem(DISMISS_KEY) || "[]") || [];
    if (!list.includes(String(userKey)))
      localStorage.setItem(DISMISS_KEY, JSON.stringify([...list, String(userKey)]));
  } catch {
    // mode privat: checklist muncul lagi di sesi berikutnya
  }
};
