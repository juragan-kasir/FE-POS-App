import React, { useState } from "react";
import PropTypes from "prop-types";
import { useMutation } from "react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import Modal from "@/components/organism/modal";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { formatQty, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { settleConsignment } from "@/services/consignment";

const P = "page.consignment";
const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";

// Night: count what is left. The field stays empty on purpose; a prefilled
// number would hide goods that are gone without being rung up.
const SettleConsignmentModal = ({ consignment, onClose, onSaved }) => {
  const { t } = useTranslation();
  const [left, setLeft] = useState({});
  const [paymentMethod, setPaymentMethod] = useState("drawer");
  const [keepLeftovers, setKeepLeftovers] = useState(false);

  const lines = consignment.items.map((item) => {
    const text = left[item.productId] ?? "";
    const qtyLeft = text === "" ? null : Number(text);
    const tooMany = qtyLeft !== null && qtyLeft > item.qtyRemaining;
    const done = qtyLeft !== null && !tooMany;
    return {
      ...item,
      text,
      tooMany,
      done,
      qtyLeft,
      toPay: done ? (item.qtyIn - qtyLeft) * item.unitCost : 0,
      missing: done ? item.qtyRemaining - qtyLeft : 0
    };
  });
  const ready = lines.every((line) => line.done);
  const total = lines.reduce((sum, line) => sum + line.toPay, 0);
  const anyLeft = lines.some((line) => line.done && line.qtyLeft > 0);

  const mutation = useMutation(settleConsignment, {
    onSuccess: (res) => {
      toast.success(t(`${P}.settled`), { description: formatRupiah(res?.data?.paidAmount || 0) });
      onSaved();
    }
  });
  const error = mutation.error?.response?.data?.message || mutation.error?.message;

  return (
    <Modal
      type="form"
      open
      onOpenChange={(next) => !next && !mutation.isLoading && onClose()}
      title={t(`${P}.settleTitle`, { name: consignment.consignorName })}
      description={t(`${P}.settleDescription`)}
      confirmText={t(`${P}.pay`, { total: formatRupiah(total) })}
      confirmDisabled={!ready}
      loading={mutation.isLoading}
      onConfirm={() => {
        mutation.mutate({
          id: consignment.id,
          items: lines.map((line) => ({ productId: line.productId, qtyLeft: line.qtyLeft })),
          paymentMethod,
          keepLeftovers: anyLeft && keepLeftovers
        });
        return false;
      }}>
      <fieldset disabled={mutation.isLoading} className="min-w-0 space-y-4 py-2">
        <ul className="divide-y divide-border rounded-lg border border-border">
          {lines.map((line) => (
            <li key={line.productId} className="space-y-1.5 p-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{line.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t(`${P}.counts`, {
                      in: formatQty(line.qtyIn),
                      sold: formatQty(line.qtySold),
                      remaining: formatQty(line.qtyRemaining)
                    })}
                  </p>
                </div>
                <div className="w-24">
                  <label htmlFor={`left-${line.productId}`} className="sr-only">
                    {t(`${P}.leftOf`, { name: line.name })}
                  </label>
                  <Input
                    id={`left-${line.productId}`}
                    inputMode="numeric"
                    className="text-right"
                    value={line.text}
                    aria-invalid={line.tooMany}
                    placeholder={t(`${P}.left`)}
                    onChange={(e) =>
                      setLeft((prev) => ({
                        ...prev,
                        [line.productId]: e.target.value.replace(/\D/g, "").slice(0, 6)
                      }))
                    }
                  />
                </div>
              </div>
              {line.tooMany && (
                <p className="text-xs text-destructive">
                  {t(`${P}.tooMany`, { max: formatQty(line.qtyRemaining) })}
                </p>
              )}
              {line.done && (
                <p className="text-xs">
                  {t(`${P}.toPay`, {
                    qty: formatQty(line.qtyIn - line.qtyLeft),
                    price: formatRupiah(line.unitCost),
                    total: formatRupiah(line.toPay)
                  })}
                </p>
              )}
              {line.missing > 0 && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  {t(`${P}.missing`, {
                    qty: formatQty(line.missing),
                    value: formatRupiah(line.missing * line.unitCost)
                  })}
                </p>
              )}
            </li>
          ))}
        </ul>

        {anyLeft && (
          <div
            role="radiogroup"
            aria-label={t(`${P}.leftovers`)}
            className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {[false, true].map((value) => (
              <button
                key={String(value)}
                type="button"
                role="radio"
                aria-checked={keepLeftovers === value}
                onClick={() => setKeepLeftovers(value)}
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium",
                  keepLeftovers === value ? "bg-background shadow-sm" : "text-muted-foreground"
                )}>
                {t(value ? `${P}.keep` : `${P}.takeBack`)}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="consign-method" className={labelClass}>
            {t(`${P}.method`)}
          </label>
          <Combobox
            id="consign-method"
            options={["drawer", "cash", "bank"].map((value) => ({
              value,
              label: t(`${P}.methods.${value}`)
            }))}
            value={paymentMethod}
            onChange={(value) => setPaymentMethod(value || "drawer")}
            searchPlaceholder={t("common.search")}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </fieldset>
    </Modal>
  );
};

SettleConsignmentModal.propTypes = {
  consignment: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired
};

export default SettleConsignmentModal;
