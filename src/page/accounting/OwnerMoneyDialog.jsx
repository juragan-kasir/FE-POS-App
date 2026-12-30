import React, { useState } from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { useMutation } from "react-query";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import CurrencyInput from "@/components/ui/currency-input";
import Modal from "@/components/organism/modal";
import { formatRupiah } from "@/lib/format";
import { recordOwnerMoney } from "@/services/accounting";
import { newIdempotencyKey } from "@/page/cash-register/components/CashMovements";
import {
  moneyErrorKey,
  moneyProblem,
  placesFor,
  putsIn,
  takesOut,
  toMoneyInput,
  usesDrawer
} from "./ownerMoney";

const KEY = "page.accounting.money";

const Places = ({ legend, places, value, onChange }) => {
  const { t } = useTranslation();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {places.map((place) => (
          <button
            key={place}
            type="button"
            aria-pressed={value === place}
            onClick={() => onChange(place)}
            className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
              value === place
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-background text-foreground hover:border-primary/50"
            }`}>
            {t(`${KEY}.place.${place}`)}
          </button>
        ))}
      </div>
    </fieldset>
  );
};

Places.propTypes = {
  legend: PropTypes.string.isRequired,
  places: PropTypes.arrayOf(PropTypes.string).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired
};

const OwnerMoneyDialog = ({
  kind,
  storeId,
  today,
  openedOn = "",
  drawerOpen,
  onSaved,
  onClose
}) => {
  const { t } = useTranslation();
  const near = drawerOpen ? "drawer" : "cash";
  const [draft, setDraft] = useState({
    kind,
    amount: 0,
    from: near,
    to: kind === "transfer" ? "bank" : near,
    date: today,
    notes: ""
  });
  // One key per form: sending it again after a lost connection books it once.
  const [key] = useState(newIdempotencyKey);
  const [problem, setProblem] = useState("");
  const set = (patch) => {
    setProblem("");
    setDraft((d) => ({ ...d, ...patch }));
  };
  const drawer = usesDrawer(draft);
  const places = placesFor(drawerOpen);

  const mutation = useMutation(
    () => recordOwnerMoney({ store: storeId, ...toMoneyInput(draft, today, key) }),
    {
      onSuccess: (res) => {
        const amount = formatRupiah(draft.amount);
        if (res?.data?.status === "pending_approval")
          toast.warning(t(`${KEY}.pending`), { description: t(`${KEY}.pendingWhy`, { amount }) });
        else
          toast.success(t(`${KEY}.saved`, { what: t(`${KEY}.kind.${kind}`) }), {
            description: amount
          });
        onSaved();
        onClose();
      },
      onError: (err) => {
        toast.error(t(moneyErrorKey(err, { resend: true })));
        if (err?.response) onSaved();
      }
    }
  );

  // `false` keeps the form open: it closes once the server has said yes.
  const save = () => {
    const wrong = moneyProblem(draft, today, openedOn);
    setProblem(wrong);
    if (!wrong) mutation.mutate();
    return false;
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      type="form"
      title={t(`${KEY}.kind.${kind}`)}
      description={t(`${KEY}.effect.${kind}`)}
      confirmText={t("common.save")}
      loading={mutation.isLoading}
      onConfirm={save}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="money-amount" className="text-sm font-medium">
            {t(`${KEY}.amount`)}
          </label>
          <CurrencyInput
            id="money-amount"
            autoComplete="off"
            className="h-12 text-lg font-bold"
            value={draft.amount}
            onChange={(amount) => set({ amount: Number(amount) || 0 })}
          />
        </div>
        {takesOut(kind) && (
          <Places
            legend={t(`${KEY}.from`)}
            places={places}
            value={draft.from}
            onChange={(from) => set({ from })}
          />
        )}
        {putsIn(kind) && (
          <Places
            legend={t(`${KEY}.to`)}
            places={places}
            value={draft.to}
            onChange={(to) => set({ to })}
          />
        )}
        {drawer && <p className="text-xs text-muted-foreground">{t(`${KEY}.drawerToday`)}</p>}
        {!drawerOpen && <p className="text-xs text-muted-foreground">{t(`${KEY}.drawerClosed`)}</p>}
        {!drawer && (
          <div className="space-y-1.5">
            <label htmlFor="money-date" className="text-sm font-medium">
              {t(`${KEY}.date`)}
            </label>
            <Input
              id="money-date"
              type="date"
              min={openedOn || undefined}
              max={today}
              value={draft.date}
              onChange={(e) => set({ date: e.target.value })}
            />
          </div>
        )}
        <div className="space-y-1.5">
          <label htmlFor="money-notes" className="text-sm font-medium">
            {t(`${KEY}.${kind === "other_income" ? "source" : "notes"}`)}
          </label>
          <Input
            id="money-notes"
            maxLength={500}
            value={draft.notes}
            placeholder={kind === "other_income" ? t(`${KEY}.sourceExample`) : ""}
            onChange={(e) => set({ notes: e.target.value })}
          />
        </div>
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {t(`${KEY}.problem.${problem}`)}
          </p>
        )}
      </div>
    </Modal>
  );
};

OwnerMoneyDialog.propTypes = {
  kind: PropTypes.string.isRequired,
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  today: PropTypes.string.isRequired,
  openedOn: PropTypes.string,
  drawerOpen: PropTypes.bool.isRequired,
  onSaved: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};

export default OwnerMoneyDialog;
