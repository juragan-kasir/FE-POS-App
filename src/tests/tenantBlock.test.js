import {
  isTenantBlockError,
  tenantBlockFromError,
  useTenantBlockStore
} from "@/state/tenant-block";

const res = (status, data) => ({ response: { status, data } });

test("isTenantBlockError mengenali 403 tenant/outlet yang ditangguhkan", () => {
  expect(isTenantBlockError(res(403, { code: "STALE_TENANT_CONTEXT" }))).toBe(true);
  expect(isTenantBlockError(res(403, { code: "STALE_STORE_CONTEXT" }))).toBe(true);
  expect(isTenantBlockError(res(403, { reason: "foreign-or-inactive-tenant" }))).toBe(true);
  expect(isTenantBlockError(res(403, { code: "FORBIDDEN" }))).toBe(false);
  expect(isTenantBlockError(res(401, { code: "STALE_TENANT_CONTEXT" }))).toBe(false);
  expect(isTenantBlockError(null)).toBe(false);
});

test("tenantBlockFromError membawa kode + pesan untuk overlay", () => {
  expect(
    tenantBlockFromError(res(403, { code: "STALE_TENANT_CONTEXT", message: "Tenant tidak aktif" }))
  ).toEqual({
    code: "STALE_TENANT_CONTEXT",
    message: "Tenant tidak aktif"
  });
  expect(tenantBlockFromError(res(403, { reason: "foreign-store" }))).toEqual({
    code: "STALE_TENANT_CONTEXT",
    message: ""
  });
  expect(tenantBlockFromError(res(403, { code: "FORBIDDEN" }))).toBeNull();
});

test("store block bisa diset dan dibersihkan", () => {
  const store = useTenantBlockStore.getState();
  expect(store.block).toBeNull();
  store.setBlock({ code: "STALE_TENANT_CONTEXT", message: "x" });
  expect(useTenantBlockStore.getState().block).toEqual({
    code: "STALE_TENANT_CONTEXT",
    message: "x"
  });
  useTenantBlockStore.getState().clear();
  expect(useTenantBlockStore.getState().block).toBeNull();
});
