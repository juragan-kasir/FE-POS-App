import React from "react";
import PropTypes from "prop-types";
import { useMutation, useQueryClient } from "react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { X, Coins, ArrowRightLeft, AlertCircle } from "lucide-react";
import { closeCashRegister } from "@/services/cash-register";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Modal from "@/components/organism/modal";
import {
  getTodayScheduleMinutes,
  formatMinutesAsTime,
  isAfterClosing
} from "@/utils/storeTimezone";
import { isCashierRole } from "@/utils/role";
import {
  MONEY_DECIMAL_ERROR_KEY,
  formatMoneyInput,
  isMoneyInputInvalid,
  resolveMoneyInput
} from "@/utils/moneyInput";
import { formatRupiah } from "@/lib/format";
import ExpectedCashSummary from "./ExpectedCashSummary";
import OtherStaffNotice from "./OtherStaffNotice";

const formatIDR = (num) => (!num && num !== 0 ? "" : formatRupiah(num));
const parseIDR = (str) => Number(String(str || "").replace(/[^0-9]/g, "")) || 0;

// Counting the drawer and closing the register, shared by the register page
// and the cashier's close dialog. `data` is the /cash-register/current
// payload; `onClosed` gets the recap figures.
const CloseRegisterForm = ({ data, register, user, storeId, onClosed }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [rawClosing, setRawClosing] = React.useState("");
  const [closeModal, setCloseModal] = React.useState(false);
  const decimalInvalid = isMoneyInputInvalid(rawClosing);
  const closingBalance = decimalInvalid ? 0 : parseIDR(rawClosing);
  const isCountEntered = rawClosing !== "";
  const isBlindCount = isCashierRole(user);
  const expectedCash = data?.expectedCash || 0;
  const variance = closingBalance - expectedCash;

  // Purely informational: never blocks closing.
  const closeSchedule = getTodayScheduleMinutes(
    register?.storeData?.openingHours,
    register?.storeData?.timezone
  );
  const isOvertimeClosing = isAfterClosing(closeSchedule);
  const scheduledCloseTime = formatMinutesAsTime(closeSchedule?.closeMinutes);
  // The day is listed and says closed; no entry at all stays silent.
  const isClosedToday =
    !!closeSchedule && closeSchedule.openMinutes == null && closeSchedule.closeMinutes == null;

  const closeMut = useMutation(
    () => closeCashRegister(register?.id, { storeId, closedBy: user?.id, closingBalance }),
    {
      onSuccess: (res) => {
        // The server's figure includes sales made after this page was loaded.
        const expected = Number(res?.data?.summary?.expectedCash ?? expectedCash);
        setCloseModal(false);
        queryClient.invalidateQueries(["cash-register"]);
        queryClient.invalidateQueries(["cash-register-current"]);
        onClosed({
          expected,
          counted: closingBalance,
          variance: closingBalance - expected,
          registerId: register?.id
        });
        toast.success(t("page.cashRegister.current.success"), {
          description: t("page.cashRegister.current.closedDesc")
        });
      },
      onError: (err) =>
        toast.error(t("page.cashRegister.current.fail"), {
          description: err?.response?.data?.message || err.message
        })
    }
  );

  return (
    <div className="space-y-4">
      <OtherStaffNotice
        otherStaff={data?.otherStaff}
        formatAmount={formatIDR}
        hideAmounts={isBlindCount}
      />
      {isBlindCount ? (
        <p className="text-xs text-muted-foreground">
          {t("page.cashRegister.history.blindCountHint")}
        </p>
      ) : (
        <ExpectedCashSummary
          openingBalance={register.openingBalance}
          cashSales={data?.cashSalesReceived}
          cashTender={data?.cashTender}
          cashIn={data?.activeCashIn}
          cashOut={data?.activeCashOut}
          totalExpenses={data?.totalExpenses || 0}
          expectedCash={expectedCash}
          variance={isCountEntered ? variance : null}
          formatAmount={formatIDR}
        />
      )}

      <div className="space-y-2">
        <Label htmlFor="cash-register-current-closing-balance" className="text-sm font-medium">
          {t("page.cashRegister.current.closingBalance")}{" "}
          <span className="text-destructive">*</span>
        </Label>
        <div className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-muted-foreground pointer-events-none">
            <Coins size={16} />
          </div>
          <Input
            id="cash-register-current-closing-balance"
            type="text"
            inputMode="numeric"
            value={isCountEntered ? formatMoneyInput(rawClosing) : ""}
            placeholder={t("page.cashRegister.current.placeholder")}
            onChange={(e) => {
              setRawClosing(resolveMoneyInput(rawClosing, e.target.value));
            }}
            className="pl-10 h-12 text-lg font-semibold tabular-nums"
          />
        </div>
        {decimalInvalid && (
          <p className="text-xs font-medium text-destructive" role="alert">
            {t(MONEY_DECIMAL_ERROR_KEY)}
          </p>
        )}
      </div>

      {!isBlindCount && isCountEntered && variance !== 0 && (
        <p
          className={`text-xs flex items-center gap-1 ${variance > 0 ? "text-green-600" : "text-destructive"}`}>
          <ArrowRightLeft size={12} />
          {variance > 0
            ? t("page.cashRegister.current.varianceMore", {
                amount: formatIDR(Math.abs(variance))
              })
            : t("page.cashRegister.current.varianceLess", {
                amount: formatIDR(Math.abs(variance))
              })}
        </p>
      )}

      {isOvertimeClosing && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 px-3 py-2 text-xs text-amber-800 dark:text-amber-400">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span>{t("page.cashRegister.current.overtimeNotice", { time: scheduledCloseTime })}</span>
        </div>
      )}

      {isClosedToday && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 px-3 py-2 text-xs text-amber-800 dark:text-amber-400">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span>{t("page.cashRegister.current.closedTodayNotice")}</span>
        </div>
      )}

      <Button
        onClick={() => setCloseModal(true)}
        variant="destructive"
        className="w-full"
        disabled={!isCountEntered || decimalInvalid}
        disabledReason={
          decimalInvalid ? t(MONEY_DECIMAL_ERROR_KEY) : t("page.cashRegister.current.countRequired")
        }>
        <X size={16} className="mr-1" /> {t("page.cashRegister.current.closeBtn")}
      </Button>
      <Modal
        type="confirm"
        open={closeModal}
        onOpenChange={(o) => !o && setCloseModal(false)}
        title={t("page.cashRegister.current.modalTitle")}
        description={t("page.cashRegister.current.modalDesc", {
          balance: formatIDR(closingBalance)
        })}
        confirmText={t("page.cashRegister.current.modalConfirm")}
        onConfirm={() => closeMut.mutate()}
        loading={closeMut.isLoading}
      />
    </div>
  );
};

CloseRegisterForm.propTypes = {
  data: PropTypes.object,
  register: PropTypes.object.isRequired,
  user: PropTypes.object,
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onClosed: PropTypes.func.isRequired
};

export default CloseRegisterForm;
