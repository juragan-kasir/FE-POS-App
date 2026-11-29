import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useQuery } from "react-query";
import { LogOut } from "lucide-react";
import Modal from "@/components/organism/modal";
import { endSession, SESSION_END_REASON } from "@/services/session";
import { getCurrentCashRegister } from "@/services/cash-register";
import { CASH_REGISTER_PATHS } from "@/constants/cashRegister";
import { useStore } from "@/contexts/StoreContext";
import { Loading } from "@/components/ui/loading";

// sumber: juragan-kasir header spec v1 — keluar selalu lewat konfirmasi; bila kas
// kasir masih terbuka, tawarkan "Tutup shift dulu".
export default function HeaderSignOut() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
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

  const confirm = async () => {
    setIsLoggingOut(true);
    await endSession({ reason: SESSION_END_REASON.LOGOUT, revoke: true });
  };

  const label = t("header.logout");

  return (
    <>
      {isLoggingOut && (
        <Loading fullscreen size="lg" label={t("header.loggingOut") || "Logging out..."} />
      )}
      <button
        type="button"
        data-slot="signout"
        aria-label={label}
        title={label}
        onClick={() => setOpen(true)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
        <LogOut size={16} />
      </button>
      <Modal
        open={open}
        onOpenChange={setOpen}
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
                setOpen(false);
                navigate(CASH_REGISTER_PATHS.current);
              }
            : undefined
        }
        onConfirm={confirm}
      />
    </>
  );
}
