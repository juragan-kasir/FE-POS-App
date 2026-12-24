import { AUTH_CONTEXT_QUERY_KEY } from "@/hooks/useStoreManagePermission";
import { sessionCookieOptions } from "@/lib/session-cookie";
import { isRememberMeEnabled } from "@/lib/remembered-session";
import { getToken } from "@/utils/cookies";

const USER_STORAGE_KEY = "user";
const REMEMBERED_USER_KEY = "session-remembered-user";

const parseUser = (raw) => {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : null;
  } catch {
    return null;
  }
};

export const flagFromUser = (user) =>
  typeof user?.mustChangePassword === "boolean" ? user.mustChangePassword : null;

export const readStoredMustChangePassword = () => {
  let sessionFlag = null;
  let rememberedFlag = null;
  try {
    sessionFlag = flagFromUser(parseUser(sessionStorage.getItem(USER_STORAGE_KEY)));
  } catch {
    sessionFlag = null;
  }
  try {
    rememberedFlag = flagFromUser(parseUser(localStorage.getItem(REMEMBERED_USER_KEY)));
  } catch {
    rememberedFlag = null;
  }
  return sessionFlag ?? rememberedFlag;
};

const writeStorageFlag = (storage, key, value) => {
  let user = null;
  try {
    user = parseUser(storage.getItem(key));
  } catch {
    return;
  }
  if (!user) return;
  try {
    storage.setItem(key, JSON.stringify({ ...user, mustChangePassword: value }));
  } catch {
    return;
  }
};

export const clearMustChangePassword = ({ setCookie, cookieUser, queryClient }) => {
  if (cookieUser) {
    setCookie(
      "user",
      { ...cookieUser, mustChangePassword: false },
      sessionCookieOptions(getToken(), isRememberMeEnabled())
    );
  }
  writeStorageFlag(sessionStorage, USER_STORAGE_KEY, false);
  writeStorageFlag(localStorage, REMEMBERED_USER_KEY, false);
  queryClient.setQueryData(AUTH_CONTEXT_QUERY_KEY, (old) => {
    const context = old?.data?.context;
    if (!context || typeof context !== "object") return old;
    return {
      ...old,
      data: { ...old.data, context: { ...context, mustChangePassword: false } }
    };
  });
};
