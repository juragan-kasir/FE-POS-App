import React, { useState } from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { useMutation } from "react-query";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import CurrencyInput from "@/components/ui/currency-input";
import Modal from "@/components/organism/modal";
import { formatRupiah } from "@/lib/format";
import { newIdempotencyKey } from "@/page/cash-register/components/CashMovements";
import { saveWealth } from "@/services/accounting";
import { moneyErrorKey } from "./ownerMoney";
import { ASSET_YEARS, amountProblem, dateProblem, perMonth } from "./wealth";

const KEY = "page.accounting.wealth";
const MONEY = "page.accounting.money";

/** `problem` returns the text of what is still wrong, or "" when it can be sent. */
function WealthForm({
  title,
  description,
  path,
  done,
  problem,
  body,
  storeId,
  onSaved,
  onClose,
  children
}) {
  const { t } = useTranslation();
  // One key per form: sending it again after a lost connection books it once.
  const [idempotencyKey] = useState(newIdempotencyKey);
  const [error, setError] = useState("");
  const mutation = useMutation(
    () => saveWealth(path, { store: storeId, ...body(), idempotencyKey }),
    {
      onSuccess: () => {
        toast.success(done);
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
    const wrong = problem();
    setError(wrong);
    if (!wrong) mutation.mutate();
    return false;
  };
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      type="form"
      title={title}
      description={description}
      confirmText={t("common.save")}
      loading={mutation.isLoading}
      onConfirm={save}>
      <div className="space-y-4">
        {children}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
WealthForm.propTypes = {
  title: PropTypes.string.isRequired,
  description: PropTypes.string.isRequired,
  path: PropTypes.string.isRequired,
  done: PropTypes.string.isRequired,
  problem: PropTypes.func.isRequired,
  body: PropTypes.func.isRequired,
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  onSaved: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  children: PropTypes.node
};

const Field = ({ label, htmlFor, children }) => (
  <div className="space-y-1.5">
    <label htmlFor={htmlFor} className="text-sm font-medium">
      {label}
    </label>
    {children}
  </div>
);
Field.propTypes = {
  label: PropTypes.string.isRequired,
  htmlFor: PropTypes.string.isRequired,
  children: PropTypes.node
};

const Chips = ({ legend, options, value, onChange }) => (
  <fieldset>
    <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${value === o.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary/50"}`}>
          {o.label}
        </button>
      ))}
    </div>
  </fieldset>
);
Chips.propTypes = {
  legend: PropTypes.string.isRequired,
  options: PropTypes.array.isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired
};

const Hint = ({ children }) => <p className="text-xs text-muted-foreground">{children}</p>;
Hint.propTypes = { children: PropTypes.node };

const Amount = ({ id, label, value, onChange }) => (
  <Field label={label} htmlFor={id}>
    <CurrencyInput
      id={id}
      autoComplete="off"
      className="h-12 text-xl font-bold"
      value={value}
      onChange={(v) => onChange(Number(v) || 0)}
    />
  </Field>
);

Amount.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired
};

const Day = ({ value, onChange, min, max }) => {
  const { t } = useTranslation();
  return (
    <Field label={t(`${MONEY}.date`)} htmlFor="wealth-date">
      <Input
        id="wealth-date"
        type="date"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
};

Day.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  min: PropTypes.string,
  max: PropTypes.string.isRequired
};

/** No drawer here: that money is moved first, so the drawer count stays right (BR-FIN-020). */
const PLACES = ["cash", "bank"];

export function AssetDialog({ today, openedOn, storeId, onSaved, onClose, dayLabel }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [price, setPrice] = useState(0);
  const [life, setLife] = useState("4");
  const [paidFrom, setPaidFrom] = useState("bank");
  const [picked, setDate] = useState(today);
  const months = life === "land" ? null : Number(life) * 12;
  const opening = paidFrom === "opening";
  const date = opening && openedOn ? openedOn : picked;
  const sources = ["cash", "bank", "owner", ...(openedOn ? ["opening"] : [])];
  return (
    <WealthForm
      title={t(`${KEY}.addAsset`)}
      description={t(`${KEY}.assetEffect`)}
      path="assets"
      done={t(`${KEY}.assetSaved`)}
      storeId={storeId}
      onSaved={onSaved}
      onClose={onClose}
      problem={() =>
        name.trim()
          ? t(amountProblem(price) || dateProblem(date, today, openedOn))
          : t(`${KEY}.needName`)
      }
      body={() => ({ name: name.trim(), price, lifeMonths: months, paidFrom, date })}>
      <Field label={t(`${KEY}.name`)} htmlFor="asset-name">
        <Input
          id="asset-name"
          maxLength={100}
          placeholder={t(`${KEY}.namePlaceholder`)}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Amount id="asset-price" label={t(`${KEY}.price`)} value={price} onChange={setPrice} />
      <Chips
        legend={t(`${KEY}.life`)}
        value={life}
        onChange={setLife}
        options={[
          ...ASSET_YEARS.map((n) => ({ key: String(n), label: t(`${KEY}.years`, { n }) })),
          { key: "land", label: t(`${KEY}.land`) }
        ]}
      />
      {months && price > 0 ? (
        <Hint>{t(`${KEY}.perMonth`, { amount: formatRupiah(perMonth(price, months)) })}</Hint>
      ) : null}
      <Chips
        legend={t(`${KEY}.paidFrom`)}
        value={paidFrom}
        onChange={setPaidFrom}
        options={sources.map((key) => ({ key, label: t(`${KEY}.paid.${key}`) }))}
      />
      <Hint>
        {opening && openedOn
          ? t(`${KEY}.openingHint`, { date: dayLabel(openedOn) })
          : t(`${KEY}.drawerHint`)}
      </Hint>
      {!opening && <Day value={picked} onChange={setDate} min={openedOn} max={today} />}
    </WealthForm>
  );
}

export function SellAssetDialog({ asset, today, storeId, onSaved, onClose, dayLabel }) {
  const { t } = useTranslation();
  const [proceeds, setProceeds] = useState(0);
  const [proceedsTo, setTo] = useState("cash");
  const [date, setDate] = useState(today);
  return (
    <WealthForm
      title={t(`${KEY}.sellAria`, { name: asset.name })}
      description={t(`${KEY}.sellEffect`, { value: formatRupiah(asset.value) })}
      path={`assets/${asset.id}/dispose`}
      done={t(`${KEY}.sellSaved`, { name: asset.name })}
      storeId={storeId}
      onSaved={onSaved}
      onClose={onClose}
      problem={() =>
        date && date < asset.date
          ? t(`${KEY}.tooEarly`, { date: dayLabel(asset.date) })
          : t((proceeds && amountProblem(proceeds)) || dateProblem(date, today))
      }
      body={() => ({ proceeds, ...(proceeds ? { proceedsTo } : {}), date })}>
      <Amount
        id="asset-proceeds"
        label={t(`${KEY}.proceeds`)}
        value={proceeds}
        onChange={setProceeds}
      />
      {proceeds > 0 && (
        <Chips
          legend={t(`${KEY}.received`)}
          value={proceedsTo}
          onChange={setTo}
          options={PLACES.map((key) => ({ key, label: t(`${MONEY}.place.${key}`) }))}
        />
      )}
      <Day value={date} onChange={setDate} min={asset.date} max={today} />
    </WealthForm>
  );
}

export function LoanDialog({ today, openedOn, storeId, onSaved, onClose }) {
  const { t } = useTranslation();
  const [lender, setLender] = useState("");
  const [amount, setAmount] = useState(0);
  const [receivedTo, setTo] = useState("bank");
  const [date, setDate] = useState(today);
  const [dueDate, setDue] = useState("");
  return (
    <WealthForm
      title={t(`${KEY}.addLoan`)}
      description={t(`${KEY}.loanEffect`)}
      path="loans"
      done={t(`${KEY}.loanSaved`)}
      storeId={storeId}
      onSaved={onSaved}
      onClose={onClose}
      problem={() =>
        lender.trim()
          ? t(
              amountProblem(amount) ||
                dateProblem(date, today, openedOn) ||
                (dueDate && dueDate < date ? `${KEY}.badDue` : "")
            )
          : t(`${KEY}.needName`)
      }
      body={() => ({ lender: lender.trim(), amount, receivedTo, date, dueDate: dueDate || null })}>
      <Field label={t(`${KEY}.lender`)} htmlFor="loan-lender">
        <Input
          id="loan-lender"
          maxLength={100}
          placeholder={t(`${KEY}.lenderPlaceholder`)}
          value={lender}
          onChange={(e) => setLender(e.target.value)}
        />
      </Field>
      <Amount id="loan-amount" label={t(`${KEY}.loanAmount`)} value={amount} onChange={setAmount} />
      <Chips
        legend={t(`${KEY}.received`)}
        value={receivedTo}
        onChange={setTo}
        options={["cash", "bank", "before"].map((key) => ({
          key,
          label: t(`${KEY}.receivedTo.${key}`)
        }))}
      />
      {receivedTo === "before" && <Hint>{t(`${KEY}.beforeHint`)}</Hint>}
      <Day value={date} onChange={setDate} min={openedOn} max={today} />
      <Field label={t(`${KEY}.due`)} htmlFor="loan-due">
        <Input
          id="loan-due"
          type="date"
          min={date}
          value={dueDate}
          onChange={(e) => setDue(e.target.value)}
        />
      </Field>
    </WealthForm>
  );
}

export function PayLoanDialog({ loan, today, storeId, onSaved, onClose, dayLabel }) {
  const { t } = useTranslation();
  const [principal, setPrincipal] = useState(0);
  const [interest, setInterest] = useState(0);
  const [paidFrom, setFrom] = useState("bank");
  const [date, setDate] = useState(today);
  const problem = () => {
    if (!principal && !interest) return t(`${KEY}.needPay`);
    if (principal > loan.outstanding)
      return t(`${KEY}.tooMuch`, { left: formatRupiah(loan.outstanding) });
    if (date && date < loan.date) return t(`${KEY}.tooEarly`, { date: dayLabel(loan.date) });
    return t((interest && amountProblem(interest)) || dateProblem(date, today));
  };
  return (
    <WealthForm
      title={t(`${KEY}.payTitle`, { name: loan.lender })}
      description={t(`${KEY}.payEffect`)}
      path={`loans/${loan.id}/payments`}
      done={t(`${KEY}.paySaved`)}
      storeId={storeId}
      onSaved={onSaved}
      onClose={onClose}
      problem={problem}
      body={() => ({ principal, interest, paidFrom, date })}>
      <Amount
        id="loan-principal"
        label={t(`${KEY}.principal`)}
        value={principal}
        onChange={setPrincipal}
      />
      <Hint>
        {t(`${KEY}.left`, {
          left: formatRupiah(loan.outstanding),
          amount: formatRupiah(loan.amount)
        })}
      </Hint>
      <Amount
        id="loan-interest"
        label={t(`${KEY}.interest`)}
        value={interest}
        onChange={setInterest}
      />
      <Chips
        legend={t(`${KEY}.paidFrom`)}
        value={paidFrom}
        onChange={setFrom}
        options={PLACES.map((key) => ({ key, label: t(`${MONEY}.place.${key}`) }))}
      />
      <Hint>{t(`${KEY}.drawerHint`)}</Hint>
      <Day value={date} onChange={setDate} min={loan.date} max={today} />
    </WealthForm>
  );
}

const common = {
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  today: PropTypes.string.isRequired,
  openedOn: PropTypes.string,
  dayLabel: PropTypes.func,
  onSaved: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};
AssetDialog.propTypes = common;
SellAssetDialog.propTypes = { ...common, asset: PropTypes.object.isRequired };
LoanDialog.propTypes = common;
PayLoanDialog.propTypes = { ...common, loan: PropTypes.object.isRequired };
