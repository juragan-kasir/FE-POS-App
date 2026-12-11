import React, { useEffect, useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { useMutation } from "react-query";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { reconcileOrder } from "@/services/order";
import { useStorePaymentOptions } from "@/hooks/useStorePaymentOptions";
import {
  REFERENCE_REQUIRED_METHODS,
  MAX_REFERENCE_LENGTH,
  findPaymentOption,
  paymentTypeIdPayload,
  paymentMethodLabel
} from "@/utils/payment";

export const RECONCILE_ACCEPT_LEDGER = "accept_ledger";
export const RECONCILE_RECORD_SETTLEMENT = "record_settlement";
const RESOLUTIONS = [RECONCILE_ACCEPT_LEDGER, RECONCILE_RECORD_SETTLEMENT];
const REASON_MAX = 255;

const reconcileErrorFor = (error) => {
  const data = error?.response?.data || {};
  switch (data.code) {
    case "REASON_REQUIRED":
      return { field: "reason", key: "page.order.reconcile.reasonRequired" };
    case "PAYMENT_METHOD_REQUIRED":
      return { field: "method", key: "page.order.reconcile.methodRequired" };
    case "REFERENCE_REQUIRED":
      return { field: "reference", key: "page.order.reconcile.referenceRequired" };
    case "ORDER_NOT_UNRECONCILED":
      return { field: null, key: "page.order.reconcile.notUnreconciled" };
    case "NOTHING_TO_SETTLE":
      return { field: null, key: "page.order.reconcile.nothingToSettle" };
    case "FINANCIAL_INVARIANT_VIOLATION":
      return { field: null, key: "page.order.reconcile.invariant" };
    case "FORBIDDEN":
      return { field: null, key: "page.order.reconcile.forbidden" };
    default:
      return {
        field: null,
        key: "page.order.reconcile.failed",
        detail: data.error || data.message
      };
  }
};

const ReconcileOrderDialog = ({ open, onOpenChange, order, store, onReconciled }) => {
  const { t } = useTranslation();
  const ids = useId();
  const reasonId = `${ids}-reason`;
  const resolutionId = `${ids}-resolution`;
  const methodId = `${ids}-method`;
  const referenceId = `${ids}-reference`;
  const [resolution, setResolution] = useState(RECONCILE_ACCEPT_LEDGER);
  const [reason, setReason] = useState("");
  const [methodChoice, setMethodChoice] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState(null);
  const reasonRef = useRef(null);
  const methodRef = useRef(null);
  const referenceRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setResolution(RECONCILE_ACCEPT_LEDGER);
      setReason("");
      setMethodChoice("");
      setReference("");
      setError(null);
    }
  }, [open]);

  const storePaymentOptions = useStorePaymentOptions(store);
  const methodOptions = storePaymentOptions.filter((option) => option.type !== "points");
  const selectedMethod = findPaymentOption(methodOptions, methodChoice);
  const effectiveMethod = selectedMethod?.type || "";
  const isRecordSettlement = resolution === RECONCILE_RECORD_SETTLEMENT;
  const needsReference = REFERENCE_REQUIRED_METHODS.includes(effectiveMethod);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        id: order.id,
        resolution,
        reason: reason.trim()
      };
      if (store !== undefined && store !== null) payload.store = store;
      if (isRecordSettlement) {
        payload.paymentMethod = effectiveMethod;
        Object.assign(payload, paymentTypeIdPayload(selectedMethod));
        if (needsReference) payload.referenceNumber = reference.trim();
      }
      return reconcileOrder(payload);
    },
    onSuccess: (data) => {
      toast.success(
        t("page.order.reconcile.success", { orderNumber: order.orderNumber || order.id })
      );
      onReconciled?.(data);
      onOpenChange(false);
    },
    onError: (err) => {
      const mapped = reconcileErrorFor(err);
      setError(mapped);
      if (mapped.field === "reason") reasonRef.current?.focus();
      if (mapped.field === "method") methodRef.current?.focus();
      if (mapped.field === "reference") referenceRef.current?.focus();
    }
  });

  const submit = (e) => {
    e.preventDefault();
    if (mutation.isLoading) return;
    if (!reason.trim()) {
      setError({ field: "reason", key: "page.order.reconcile.reasonRequired" });
      reasonRef.current?.focus();
      return;
    }
    if (isRecordSettlement && !effectiveMethod) {
      setError({ field: "method", key: "page.order.reconcile.methodRequired" });
      methodRef.current?.focus();
      return;
    }
    if (isRecordSettlement && needsReference && !reference.trim()) {
      setError({ field: "reference", key: "page.order.reconcile.referenceRequired" });
      referenceRef.current?.focus();
      return;
    }
    setError(null);
    mutation.mutate();
  };

  const fieldError = (field) => (error?.field === field ? t(error.key) : null);
  const formError = error && !error.field ? t(error.key) : null;

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isLoading && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle>
              {t("page.order.reconcile.title", { orderNumber: order?.orderNumber || order?.id })}
            </DialogTitle>
            <DialogDescription>{t("page.order.reconcile.description")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  {formError}
                  {error?.detail ? ` (${error.detail})` : ""}
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor={resolutionId}>{t("page.order.reconcile.resolutionLabel")}</Label>
              <select
                id={resolutionId}
                value={resolution}
                onChange={(e) => {
                  setResolution(e.target.value);
                  setError(null);
                }}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
                {RESOLUTIONS.map((value) => (
                  <option key={value} value={value}>
                    {t(`page.order.reconcile.resolution.${value}`)}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                {t(`page.order.reconcile.resolutionHelp.${resolution}`)}
              </p>
            </div>

            {isRecordSettlement && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor={methodId}>{t("page.order.reconcile.methodLabel")}</Label>
                  <select
                    id={methodId}
                    ref={methodRef}
                    value={methodChoice}
                    onChange={(e) => {
                      setMethodChoice(e.target.value);
                      setError(null);
                    }}
                    aria-invalid={Boolean(fieldError("method"))}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">
                    <option value="" disabled>
                      {t("page.order.reconcile.selectMethod")}
                    </option>
                    {methodOptions.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.label || paymentMethodLabel(option.type)}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground">
                    {t("page.order.reconcile.settlementHelp")}
                  </p>
                  {fieldError("method") && (
                    <p role="alert" className="text-xs text-destructive">
                      {fieldError("method")}
                    </p>
                  )}
                </div>

                {needsReference && (
                  <div className="space-y-1.5">
                    <Label htmlFor={referenceId}>{t("page.order.reconcile.referenceLabel")}</Label>
                    <Input
                      id={referenceId}
                      ref={referenceRef}
                      value={reference}
                      maxLength={MAX_REFERENCE_LENGTH}
                      aria-invalid={Boolean(fieldError("reference"))}
                      onChange={(e) => {
                        setReference(e.target.value);
                        setError(null);
                      }}
                    />
                    {fieldError("reference") && (
                      <p role="alert" className="text-xs text-destructive">
                        {fieldError("reference")}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            <div className="space-y-1.5">
              <Label htmlFor={reasonId}>
                {t("page.order.reconcile.reasonLabel")}{" "}
                <span className="text-destructive" aria-hidden="true">
                  *
                </span>
              </Label>
              <Textarea
                id={reasonId}
                ref={reasonRef}
                value={reason}
                maxLength={REASON_MAX}
                required
                aria-required="true"
                aria-invalid={Boolean(fieldError("reason"))}
                onChange={(e) => {
                  setReason(e.target.value);
                  setError(null);
                }}
                rows={3}
              />
              <p className="text-xs text-muted-foreground">
                {t("page.order.reconcile.reasonHelp")}
              </p>
              {fieldError("reason") && (
                <p role="alert" className="text-xs text-destructive">
                  {fieldError("reason")}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isLoading}
              onClick={() => onOpenChange(false)}>
              {t("page.order.reconcile.cancel")}
            </Button>
            <Button type="submit" loading={mutation.isLoading}>
              {mutation.isLoading
                ? t("page.order.reconcile.saving")
                : t("page.order.reconcile.confirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

ReconcileOrderDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onOpenChange: PropTypes.func.isRequired,
  order: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]).isRequired,
    orderNumber: PropTypes.string
  }),
  store: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onReconciled: PropTypes.func
};

export default ReconcileOrderDialog;
