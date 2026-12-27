import { orderList } from "@/state/order-list";
import { checkout } from "@/state/checkout";
import { invoice } from "@/state/invoice";
import { categorySelect } from "@/state/category";
import { isSessionExemptPath, sessionNavigation } from "@/services/session";
import { adoptFirstOutlet } from "@/lib/first-outlet-session";
import { getToken } from "@/utils/cookies";

// "Ganti usaha": the server already moved this login to another business. The
// browser still holds the previous one: cart, chosen outlet, cached lists,
// live socket. Persisted state is reset here; the full page load drops the rest.

export const BUSINESS_SWITCH_KEY = "business-switch";
export const BUSINESS_HOME = "/dashboard-super-admin";

const clearSale = () => {
  orderList.getState().resetOrder();
  checkout.getState().cancelCheckout();
  invoice.getState().resetInvoice();
  categorySelect.getState().updateCategory(0);
};

export const enterBusiness = ({ user, store, storeName, setCookie }) => {
  clearSale();
  adoptFirstOutlet({ user, store, storeName: storeName || "", setCookie });
  localStorage.setItem("globalStoreFilter", String(store));
  localStorage.removeItem("customer-display-cart");
  localStorage.removeItem("customer-display-event");
  // Last: tells the other tabs, which share this login, to follow.
  localStorage.setItem(BUSINESS_SWITCH_KEY, String(Date.now()));
  sessionNavigation.replace(BUSINESS_HOME);
};

// Another tab opened another business. This one would keep showing the previous
// business while the server already answers for the new one, so it follows.
export const followBusinessSwitch = () => {
  const onStorage = (event) => {
    if (event.key !== BUSINESS_SWITCH_KEY || !event.newValue || !getToken()) return;
    if (isSessionExemptPath(window.location.pathname)) return;
    clearSale();
    sessionNavigation.replace(BUSINESS_HOME);
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
};
