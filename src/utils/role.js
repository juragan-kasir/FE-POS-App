import { readRememberedUser } from "@/lib/remembered-session";

export const ROLE_TYPES = ["super_admin", "admin", "kasir", "user"];

export const isSuperAdminRole = (user) => user?.roleType === "super_admin";

const readOriginalLoginUser = () => {
  let original = null;
  try {
    const raw = globalThis.sessionStorage?.getItem("user");
    if (raw) original = JSON.parse(raw);
  } catch {
    original = null;
  }
  if (original) return original;
  try {
    return readRememberedUser();
  } catch {
    return null;
  }
};

const isBlankStore = (store) => store == null || store === "";

export const isGlobalSuperAdmin = (user) => {
  if (!isSuperAdminRole(user)) return false;
  if (isBlankStore(user.store)) return true;
  const original = readOriginalLoginUser();
  const sameAccount =
    original?.id != null && user?.id != null && String(original.id) === String(user.id);
  return sameAccount && isSuperAdminRole(original) && isBlankStore(original.store);
};

// A super_admin account carrying its own accessMenu logs in with
// accessMenuScoped: true (BE auth login) — it sees only those menus, like any
// menu-controlled account. Every other super_admin bypasses menu permissions.
export const isMenuScopedSuperAdmin = (user) =>
  isSuperAdminRole(user) && user?.accessMenuScoped === true;

export const bypassesMenuPermissions = (user) =>
  isSuperAdminRole(user) && user?.accessMenuScoped !== true;

export const isAdminRole = (user) => user?.roleType === "admin" || user?.roleType === "super_admin";

// An owner before their first outlet signs in as this (BE utils/ownerAccounts).
export const isAdminWithoutStore = (user) => user?.roleType === "admin" && isBlankStore(user.store);

export const isCashierRole = (user) => user?.roleType === "kasir" || user?.roleType === "cashier";

export const getRoleDashboard = (roleType) => {
  if (roleType === "super_admin") return "/dashboard-super-admin";
  if (roleType === "admin") return "/dashboard-admin";
  // ponytail: kasir/user mendarat di dashboard karyawan ringan (bukan langsung POS)
  return "/dashboard-user";
};

// ponytail: "Beranda" breadcrumb/menu — super_admin ke dashboard global,
// admin ke dashboard per-toko, kasir/user ke dashboard karyawan ringan.
export const getDashboardHref = (user) => {
  if (isSuperAdminRole(user)) return "/dashboard-super-admin";
  if (isAdminRole(user)) return "/dashboard-admin";
  return "/dashboard-user";
};
