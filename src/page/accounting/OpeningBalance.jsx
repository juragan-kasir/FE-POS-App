import React, { useState } from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "sonner";
import { Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Modal from "@/components/organism/modal";
import { formatRupiah } from "@/lib/format";
import { formatDateShort } from "@/lib/locale";
import { todayDateOnly } from "@/utils/dateOnly";
import {
  cancelOpeningBalance,
  createOpeningBalance,
  getOpeningBalance
} from "@/services/accounting";

const FIELDS = ["cash", "bank", "stock", "fixedAssets", "debts"];
const KNOWN_ERRORS = [
  "OPENING_BALANCE_EXISTS",
  "NOTHING_TO_BOOK",
  "DATE_IN_FUTURE",
  "OPENING_BALANCE_HAS_ASSETS"
];
const MAX_DIGITS = 12;
const KEY = "page.accounting.opening";

const emptyForm = () => ({
  date: todayDateOnly(),
  ...Object.fromEntries(FIELDS.map((f) => [f, ""]))
});

// BR-FIN-014: what the outlet owned and owed on the morning of a day. An empty
// field is "not given"; 0 is an answer, so the two must stay different.
const OpeningBalance = ({ storeId, isAll }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  const { data } = useQuery(
    ["accounting-opening", storeId, open ? form.date : ""],
    () => getOpeningBalance({ store: storeId, date: open ? form.date : undefined }),
    { enabled: !!storeId && !isAll, keepPreviousData: true }
  );
  const entry = data?.data?.entry;
  const booked = data?.data?.booked || {};

  const refresh = () =>
    queryClient.invalidateQueries({
      predicate: ({ queryKey }) => String(queryKey[0]).startsWith("accounting-")
    });

  const failed = (err) => {
    const code = err?.response?.data?.code;
    if (code === "OPENING_BALANCE_EXISTS") refresh();
    toast.error(t(KNOWN_ERRORS.includes(code) ? `${KEY}.error.${code}` : `${KEY}.error.other`));
  };

  const saveMut = useMutation(
    () =>
      createOpeningBalance({
        store: storeId,
        date: form.date,
        ...Object.fromEntries(FIELDS.filter((f) => form[f] !== "").map((f) => [f, Number(form[f])]))
      }),
    {
      onSuccess: () => {
        toast.success(t(`${KEY}.saved`));
        setOpen(false);
        refresh();
      },
      onError: failed
    }
  );
  const cancelMut = useMutation(() => cancelOpeningBalance(storeId), {
    onSuccess: () => {
      toast.success(t(`${KEY}.cancelled`));
      setCancelling(false);
      refresh();
    },
    onError: failed
  });

  if (isAll) return <p className="text-sm text-muted-foreground">{t(`${KEY}.pickStore`)}</p>;
  if (!data) return null;

  const change = (field, value) => {
    setError("");
    setForm((f) => ({ ...f, [field]: value }));
  };
  // `false` keeps the modal open: it closes once the server has said yes.
  const save = () => {
    if (!form.date) setError(t(`${KEY}.needDate`));
    else if (FIELDS.every((f) => form[f] === "")) setError(t(`${KEY}.needAmount`));
    else saveMut.mutate();
    return false;
  };
  const cancel = () => {
    cancelMut.mutate();
    return false;
  };
  const worth = FIELDS.reduce((sum, f) => sum + (f === "debts" ? -1 : 1) * Number(form[f] || 0), 0);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <Flag size={18} className="mt-0.5 shrink-0 text-primary" />
        <div>
          <p className="text-sm font-semibold">{t(`${KEY}.title`)}</p>
          <p className="text-sm text-muted-foreground">
            {entry
              ? t(`${KEY}.done`, {
                  date: formatDateShort(new Date(`${entry.date}T00:00:00`)),
                  number: entry.entryNumber
                })
              : t(`${KEY}.why`)}
          </p>
        </div>
      </div>
      {entry ? (
        <Button variant="outline" size="sm" onClick={() => setCancelling(true)}>
          {t(`${KEY}.cancel`)}
        </Button>
      ) : (
        <Button
          size="sm"
          onClick={() => {
            setForm(emptyForm());
            setError("");
            setOpen(true);
          }}>
          {t(`${KEY}.fill`)}
        </Button>
      )}

      <Modal
        open={open}
        onOpenChange={setOpen}
        type="form"
        title={t(`${KEY}.title`)}
        description={t(`${KEY}.how`)}
        confirmText={t("common.save")}
        loading={saveMut.isLoading}
        onConfirm={save}>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="opening-date" className="text-sm font-medium">
              {t(`${KEY}.date`)}
            </label>
            <Input
              id="opening-date"
              type="date"
              max={todayDateOnly()}
              value={form.date}
              onChange={(e) => change("date", e.target.value)}
            />
          </div>
          {FIELDS.map((field) => (
            <div key={field} className="space-y-1.5">
              <label htmlFor={`opening-${field}`} className="text-sm font-medium">
                {t(`${KEY}.field.${field}`)}
              </label>
              <Input
                id={`opening-${field}`}
                inputMode="numeric"
                placeholder={t(`${KEY}.empty`)}
                value={form[field] === "" ? "" : formatRupiah(Number(form[field]))}
                onChange={(e) =>
                  change(field, e.target.value.replace(/\D/g, "").slice(0, MAX_DIGITS))
                }
              />
              {!!booked[field] && (
                <p className="text-xs text-muted-foreground">
                  {t(`${KEY}.booked`, { amount: formatRupiah(booked[field]) })}
                </p>
              )}
            </div>
          ))}
          <p className="flex justify-between border-t border-dashed border-border pt-3 text-sm font-semibold">
            <span>{t(`${KEY}.worth`)}</span>
            <span className="tabular-nums">{formatRupiah(worth)}</span>
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </Modal>

      <Modal
        open={cancelling}
        onOpenChange={setCancelling}
        type="confirm"
        confirmVariant="destructive"
        title={t(`${KEY}.cancelTitle`)}
        description={t(`${KEY}.cancelBody`)}
        confirmText={t(`${KEY}.cancelYes`)}
        loading={cancelMut.isLoading}
        onConfirm={cancel}
      />
    </div>
  );
};

OpeningBalance.propTypes = {
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  isAll: PropTypes.bool
};

export default OpeningBalance;
