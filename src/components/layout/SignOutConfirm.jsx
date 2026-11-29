import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useQuery } from "react-query";
import Modal from "@/components/organism/modal";
import { endSession, SESSION_END_REASON } from "@/services/session";
import { getCurrentCashRegister } from "@/services/cash-register";
import { CASH_REGISTER_PATHS } from "@/constants/cashRegister";
import { useStore } from "@/contexts/StoreContext";
import { Loading } from "@/components/ui/loading";

// sumber: juragan-kasir header spec v2 — tombol keluar tidak ada di header; keluar
// lewat menu user (header) atau sidebar bawah, keduanya memakai konfirmasi ini.
// Bila kas kasir masih terbuka, tawarkan "Tutup shift dulu".
export default function SignOutConfirm({ open, onOpenChange }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const { activeStoreId, activeStoreName } = useStore() || {};

  // Kunci query sama dengan useCurrentCashRegister kasir, jadi cache dibagi.
  const { data } = useQuery(
    ["cash-register-current", activeStoreId],
    () => getCurrentCashRegister(activeStoreId),
    { enabled: open && !!activeStoreId, staleTime: 30000, retry: false }
  );
  const register = data?.data?.register || null;
  const shiftOpen = !!register && !register.closedAt && register.status !== "closed";

  // The session boundary revokes, clears (cart included — a shared POS
  // terminal must not hand the next cashier an unpaid cart) and reloads to
  // the login page, which shows the logout confirmation.
  const confirm = async () => {
    setIsLoggingOut(true);
    await endSession({ reason: SESSION_END_REASON.LOGOUT, revoke: true });
  };

  return (
    <>
      {isLoggingOut && (
        <Loading fullscreen size="lg" label={t("header.loggingOut") || "Logging out..."} />
      )}
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        type="confirm"
        title={t("header.logoutConfirmTitle")}
        description={
          shiftOpen
            ? t("header.shiftOpenSignOut", {
                outlet: activeStoreName || "-",
                defaultValue:
                  "Shift kasir di {{outlet}} masih terbuka. Tutup shift dulu supaya kas dan selisihnya tercatat."
              })
            : t("header.logoutConfirmDesc")
        }
        confirmText={
          shiftOpen
            ? t("header.signOutAnyway", { defaultValue: "Keluar saja" })
            : t("header.logoutYes")
        }
        secondaryText={
          shiftOpen ? t("header.closeShiftFirst", { defaultValue: "Tutup shift dulu" }) : undefined
        }
        onSecondary={
          shiftOpen
            ? () => {
                onOpenChange(false);
                navigate(CASH_REGISTER_PATHS.current);
              }
            : undefined
        }
        onConfirm={confirm}
      />
    </>
  );
}
