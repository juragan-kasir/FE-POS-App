import { readRememberedUser } from "@/lib/remembered-session";
import { getTokenExpiryDate } from "@/lib/token-expiry";
import { getCookie, getToken } from "@/utils/cookies";

// The cookie carries the login user without `accessMenu`/`modules` (4KB limit)
// and sessionStorage, where they live, belongs to one tab. A second tab was
// therefore logged in without any menu permission. This is the copy tabs
// share: only what the cookie lacks, never personal data, and usable only
// with the very login that wrote it.
export const TAB_SESSION_KEY = "session-shared-access";
const USER_KEY = "user";

const parse = (raw) => {
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
};

const read = (storage, key) => {
  try {
    return parse(storage.getItem(key));
  } catch {
    return null;
  }
};

const cookieUser = () => {
  try {
    return parse(decodeURIComponent(getCookie(USER_KEY) || ""));
  } catch {
    return null;
  }
};

const sameUser = (a, b) => a?.id != null && b?.id != null && String(a.id) === String(b.id);

// Expiry of the current token: differs per login, so it names the login
// without storing anything of the token itself.
const loginOf = (token) => {
  const expiresAt = getTokenExpiryDate(token)?.getTime();
  return expiresAt > Date.now() ? expiresAt : null;
};

export const shareTabSession = (user, token = getToken()) => {
  const login = loginOf(token);
  if (!login || user?.id == null) return;
  // store/roleType as they were at login: the cookie's follow a store switch.
  const { id, store, roleType, accessMenu, modules } = user;
  try {
    localStorage.setItem(
      TAB_SESSION_KEY,
      JSON.stringify({ login, user: { id, store, roleType, accessMenu, modules } })
    );
  } catch {
    // storage full or blocked: a new tab falls back to the cookie, as before
  }
};

// Runs before the app reads the session; safe to call more than once.
export const restoreTabSession = () => {
  const login = loginOf(getToken());
  const current = cookieUser();
  if (!login || !current) return;

  const stored = read(localStorage, TAB_SESSION_KEY);
  const shared = stored?.login === login && sameUser(stored.user, current) ? stored.user : null;
  const own = read(sessionStorage, USER_KEY);

  if (sameUser(own, current)) {
    // Logged in before this copy existed: share it from the tab that has it.
    if (!shared) shareTabSession(own);
    return;
  }

  const remembered = readRememberedUser();
  const source = shared || (sameUser(remembered, current) ? remembered : null);
  if (!source) return;
  try {
    sessionStorage.setItem(USER_KEY, JSON.stringify({ ...current, ...source }));
  } catch {
    // storage blocked: readers fall back to the cookie, as before
  }
};
