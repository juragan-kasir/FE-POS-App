import { getToken } from "@/utils/cookies";
import { isRememberMeEnabled, readRememberedUser, rememberSession } from "@/lib/remembered-session";
import { sessionCookieOptions } from "@/lib/session-cookie";
import { shareTabSession } from "@/lib/tab-session";

const readSessionUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem("user"));
  } catch {
    return null;
  }
};

// The backend turned the owner into the store-bound super_admin of the outlet
// they just made. Every copy of the login user must say the same, or the app
// keeps showing "no store" until the next login.
export const adoptFirstOutlet = ({ user, store, storeName, setCookie }) => {
  const patch = { roleType: "super_admin", store, storeName };
  const options = sessionCookieOptions(getToken(), isRememberMeEnabled());
  setCookie("user", { ...user, ...patch }, options);
  setCookie("activeStore", store, options);
  setCookie("activeStoreName", storeName, options);

  const session = readSessionUser();
  if (session) {
    sessionStorage.setItem("user", JSON.stringify({ ...session, ...patch }));
    shareTabSession({ ...session, ...patch });
  }
  const remembered = readRememberedUser();
  if (remembered) rememberSession({ ...remembered, ...patch });
};
