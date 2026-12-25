import { restoreTabSession, shareTabSession, TAB_SESSION_KEY } from "@/lib/tab-session";
import { SESSION_LOCAL_STORAGE_KEYS } from "@/services/session";
import { canAccess } from "@/utils/permission";
import { isGlobalSuperAdmin } from "@/utils/role";

// A second tab shares cookies and localStorage with the login tab but starts
// with an empty sessionStorage. It must have the same menu permissions.

const HOUR = 3600;
const now = () => Math.floor(Date.now() / 1000);
const tokenFor = (exp) => `h.${btoa(JSON.stringify({ exp }))}.s`;
const setCookie = (name, value) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/`;
};

const OWNER = {
  id: 7,
  roleType: "admin",
  store: 1,
  fullName: "Owner",
  monthlySalary: 9000000,
  accessMenu: [{ menu: "bom", read: true, create: true }],
  modules: ["production"]
};

const loginAs = (user, token) => {
  const { accessMenu, modules, ...slim } = user;
  setCookie("token", token);
  setCookie("user", JSON.stringify(slim));
  sessionStorage.setItem("user", JSON.stringify({ ...slim, accessMenu, modules }));
  shareTabSession(user, token);
  return slim;
};
const openNewTab = () => {
  sessionStorage.clear();
  restoreTabSession();
};
const tabUser = () => JSON.parse(sessionStorage.getItem("user"));

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  setCookie("token", "");
  setCookie("user", "");
});

test("a new tab has the same menu permissions as the login tab", () => {
  const slim = loginAs(OWNER, tokenFor(now() + HOUR));
  openNewTab();
  expect(canAccess(slim, "/bom", "add")).toBe(true);
  expect(canAccess(slim, "/bom", "delete")).toBe(false);
  expect(tabUser()).toMatchObject({ id: 7, fullName: "Owner", modules: ["production"] });
});

test("the shared copy holds no personal data", () => {
  loginAs(OWNER, tokenFor(now() + HOUR));
  const raw = localStorage.getItem(TAB_SESSION_KEY);
  expect(raw).not.toContain("monthlySalary");
  expect(raw).not.toContain("fullName");
});

test("another account never gets the permissions left behind", () => {
  const exp = now() + HOUR;
  loginAs(OWNER, tokenFor(exp));
  setCookie("user", JSON.stringify({ id: 8, roleType: "user", store: 1 }));
  openNewTab();
  expect(sessionStorage.getItem("user")).toBeNull();
});

test("a copy from an earlier login of the same account is not used", () => {
  loginAs(OWNER, tokenFor(now() + HOUR));
  setCookie("token", tokenFor(now() + 2 * HOUR));
  openNewTab();
  expect(sessionStorage.getItem("user")).toBeNull();
});

test("an expired login restores nothing", () => {
  loginAs(OWNER, tokenFor(now() - 1));
  openNewTab();
  expect(sessionStorage.getItem("user")).toBeNull();
});

test("a tab logged in before the update shares its permissions on reload", () => {
  const slim = loginAs(OWNER, tokenFor(now() + HOUR));
  localStorage.clear();
  restoreTabSession();
  openNewTab();
  expect(canAccess(slim, "/bom", "add")).toBe(true);
});

test("a tab still holding another account takes over the current login", () => {
  const slim = loginAs(OWNER, tokenFor(now() + HOUR));
  sessionStorage.setItem("user", JSON.stringify({ id: 3, accessMenu: [] }));
  restoreTabSession();
  expect(tabUser().id).toBe(7);
  expect(canAccess(slim, "/bom", "add")).toBe(true);
});

test("a global super admin who picked a store stays global in a new tab", () => {
  const admin = { id: 1, roleType: "super_admin", store: null, accessMenu: [], modules: null };
  loginAs(admin, tokenFor(now() + HOUR));
  const switched = { id: 1, roleType: "super_admin", store: 5 };
  setCookie("user", JSON.stringify(switched));
  openNewTab();
  expect(isGlobalSuperAdmin(switched)).toBe(true);
});

test("logging out removes the shared copy", () => {
  expect(SESSION_LOCAL_STORAGE_KEYS).toContain(TAB_SESSION_KEY);
});
