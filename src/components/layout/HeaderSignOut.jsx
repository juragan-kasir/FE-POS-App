import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { LogOut } from "lucide-react";
import Modal from "@/components/organism/modal";
import { endSession, SESSION_END_REASON } from "@/services/session";
import { Loading } from "@/components/ui/loading";

export default function HeaderSignOut() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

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
        className="p-1.5 sm:p-2 rounded-lg border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
        <LogOut size={16} className="sm:size-[18px]" />
      </button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        type="confirm"
        title={t("header.logoutConfirmTitle")}
        description={t("header.logoutConfirmDesc")}
        confirmText={t("header.logoutYes")}
        onConfirm={confirm}
      />
    </>
  );
}
