import { create } from "zustand";

// Tenant/outlet ditangguhkan bukan sesi berakhir: token masih valid, tetapi
// BE menolak seluruh akses tenant. Simpan sebagai blocker global agar user
// melihat sebabnya dan bisa mencoba lagi setelah admin mengaktifkan kembali.
export const TENANT_BLOCK_CODES = Object.freeze(["STALE_TENANT_CONTEXT", "STALE_STORE_CONTEXT"]);

export const isTenantBlockError = (error) => {
  const res = error?.response;
  if (res?.status !== 403) return false;
  const { code, reason } = res.data || {};
  return (
    TENANT_BLOCK_CODES.includes(code) ||
    reason === "foreign-or-inactive-tenant" ||
    reason === "foreign-store"
  );
};

export const tenantBlockFromError = (error) => {
  if (!isTenantBlockError(error)) return null;
  const data = error.response.data || {};
  return { code: data.code || "STALE_TENANT_CONTEXT", message: data.message || "" };
};

export const useTenantBlockStore = create((set) => ({
  block: null,
  setBlock: (block) => set({ block }),
  clear: () => set({ block: null })
}));
