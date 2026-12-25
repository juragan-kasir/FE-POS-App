import React, { useState } from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import { useQuery } from "react-query";
import { useTranslation } from "react-i18next";
import { DoorClosed, X } from "lucide-react";
import { getCurrentCashRegister } from "@/services/cash-register";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatStoreDateTime } from "@/utils/storeTimezone";
import CloseRegisterForm from "./CloseRegisterForm";
import CloseRegisterRecap from "./CloseRegisterRecap";
import RegisterTransactionList from "./RegisterTransactionList";

// Close the register without leaving the cashier: the shift's sales on one
// side, counting the drawer on the other.
const CloseRegisterDialog = ({ storeId, user, onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [recap, setRecap] = useState(null);
  const { data, isLoading, isFetching, isError, refetch } = useQuery(
    ["cash-register-current", storeId],
    () => getCurrentCashRegister(storeId),
    // The expected cash must include the sale that was just made.
    { refetchOnMount: "always" }
  );
  const current = data?.data || null;
  const register = current?.register || null;

  if (recap) {
    return (
      <CloseRegisterRecap
        open
        onOpenChange={(open) => !open && onClose()}
        expected={recap.expected}
        counted={recap.counted}
        variance={recap.variance}
        onPrintZ={() =>
          navigate("/cash-register/xz-report", { state: { registerId: recap.registerId } })
        }
      />
    );
  }

  let body;
  if (isLoading || (!register && isFetching)) {
    body = (
      <div className="space-y-3 p-5">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  } else if (!register) {
    body = (
      <div className="p-10 text-center text-sm text-muted-foreground">
        <p>
          {isError
            ? t("page.cashRegister.close.loadFailed")
            : t("page.cashRegister.current.noActiveRegister")}
        </p>
        {isError && (
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            {t("common.retry")}
          </Button>
        )}
      </div>
    );
  } else {
    body = (
      <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[minmax(0,1fr)] lg:content-stretch lg:overflow-hidden">
        <section
          aria-label={t("page.cashRegister.current.closeTitle")}
          className="rounded-xl border border-border bg-card p-4 lg:order-2 lg:overflow-y-auto">
          <CloseRegisterForm
            data={current}
            register={register}
            user={user}
            storeId={storeId}
            onClosed={setRecap}
          />
        </section>
        <RegisterTransactionList storeId={storeId} register={register} />
      </div>
    );
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        withX={false}
        className="flex h-[90dvh] max-h-[90dvh] w-[90vw] max-w-none flex-col gap-0 overflow-hidden p-0">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <DoorClosed size={18} className="shrink-0 text-primary" aria-hidden="true" />
              {t("page.cashRegister.current.closeTitle")}
            </DialogTitle>
            <DialogDescription className="mt-1 text-xs">
              {register
                ? t("page.cashRegister.close.since", {
                    time: formatStoreDateTime(register.openedAt, register.storeData?.timezone),
                    name: register.userData?.fullName || "-"
                  })
                : t("page.cashRegister.close.desc")}
            </DialogDescription>
          </div>
          <DialogClose
            aria-label={t("common.close")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <X size={18} aria-hidden="true" />
          </DialogClose>
        </header>
        {body}
      </DialogContent>
    </Dialog>
  );
};

CloseRegisterDialog.propTypes = {
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  user: PropTypes.object,
  onClose: PropTypes.func.isRequired
};

export default CloseRegisterDialog;
