import React, { useState } from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "sonner";
import { HandCoins, Package, Plus, Scale, Undo2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import StatCard from "@/components/ui/StatCard";
import Modal from "@/components/organism/modal";
import { formatRupiah } from "@/lib/format";
import { formatDateShort } from "@/lib/locale";
import { cancelWealth, getWealth } from "@/services/accounting";
import { moneyErrorKey } from "./ownerMoney";
import { AssetDialog, LoanDialog, PayLoanDialog, SellAssetDialog } from "./WealthDialogs";

const KEY = "page.accounting.wealth";
const MONEY = "page.accounting.money";
// Accounts with a plain name of their own; any other keeps the name in the books.
const LINES = [
  "1000",
  "1100",
  "1200",
  "1250",
  "1290",
  "1300",
  "1400",
  "2000",
  "2100",
  "2200",
  "2300"
];

const Lines = ({ title, rows }) => {
  const { t } = useTranslation();
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="mb-2 font-semibold">{title}</h2>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">{t(`${KEY}.nothing`)}</p>}
      <dl className="divide-y">
        {rows.map((r) => (
          <div key={r.code} className="flex justify-between gap-3 py-2 text-sm">
            <dt>{LINES.includes(r.code) ? t(`${KEY}.lines.${r.code}`) : r.name}</dt>
            <dd className="whitespace-nowrap font-medium tabular-nums">{formatRupiah(r.amount)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
Lines.propTypes = { title: PropTypes.string.isRequired, rows: PropTypes.array.isRequired };

const Section = ({ title, hint, add, onAdd, children }) => (
  <section className="space-y-3 rounded-xl border border-border bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 basis-60">
        <h2 className="font-semibold">{title}</h2>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <Button onClick={onAdd}>
        <Plus size={16} />
        {add}
      </Button>
    </div>
    {children}
  </section>
);
Section.propTypes = {
  title: PropTypes.string.isRequired,
  hint: PropTypes.string.isRequired,
  add: PropTypes.string.isRequired,
  onAdd: PropTypes.func.isRequired,
  children: PropTypes.node
};

const Row = ({ title, details, amount, amountHint, actions, children }) => (
  <li className="py-3">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 basis-full sm:flex-1 sm:basis-52">
        <p className="break-words font-medium">{title}</p>
        {details.map((d) => (
          <p key={d} className="text-xs text-muted-foreground">
            {d}
          </p>
        ))}
      </div>
      <div className="sm:text-right">
        <p className="font-semibold tabular-nums">{amount}</p>
        {amountHint && <p className="text-xs text-muted-foreground">{amountHint}</p>}
      </div>
      <div className="ml-auto flex gap-1 sm:ml-0">{actions}</div>
    </div>
    {children}
  </li>
);
Row.propTypes = {
  title: PropTypes.string.isRequired,
  details: PropTypes.arrayOf(PropTypes.string).isRequired,
  amount: PropTypes.string.isRequired,
  amountHint: PropTypes.string,
  actions: PropTypes.node,
  children: PropTypes.node
};

/** BR-FIN-021: what one outlet has and owes, straight from the books. */
export default function WealthTab({ storeId, isAll }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(null);
  // The question outlives the open flag so the dialog keeps its text while it fades.
  const [ask, setAsk] = useState({ open: false, title: "", description: "", path: "" });
  const {
    data: res,
    isLoading,
    refetch
  } = useQuery(["accounting-wealth", storeId], () => getWealth(storeId), {
    enabled: !!storeId && !isAll
  });
  const refresh = () =>
    queryClient.invalidateQueries({
      predicate: ({ queryKey }) => /^(accounting-|cash-)/.test(String(queryKey[0]))
    });
  const cancelMut = useMutation((path) => cancelWealth(storeId, path), {
    onSuccess: () => toast.success(t(`${MONEY}.cancelled`)),
    onError: (err) => toast.error(t(moneyErrorKey(err))),
    onSettled: () => {
      setAsk((a) => ({ ...a, open: false }));
      refresh();
    }
  });
  const day = (date) => formatDateShort(new Date(`${date}T00:00:00`));
  const undo = (title, description, path) => setAsk({ open: true, title, description, path });
  const undoButton = (label, action) => (
    <Button size="sm" variant="ghost" aria-label={label} title={label} onClick={() => action()}>
      <Undo2 size={14} />
    </Button>
  );

  const wear = (a) => {
    if (!a.lifeMonths) return t(`${KEY}.noWear`);
    if (a.monthsBooked >= a.lifeMonths) return t(`${KEY}.worn`);
    return t(`${KEY}.wear`, {
      amount: formatRupiah(a.monthly),
      done: a.monthsBooked,
      all: a.lifeMonths
    });
  };
  const assetRow = (a) => {
    const { name } = a;
    const bought = t(`${KEY}.bought`, { date: day(a.date), price: formatRupiah(a.price) });
    if (a.status !== "active") {
      const date = day(a.disposedDate ?? a.date);
      return (
        <Row
          key={a.id}
          title={name}
          details={[
            bought,
            a.proceeds
              ? t(`${KEY}.sold`, { date, amount: formatRupiah(a.proceeds) })
              : t(`${KEY}.gone`, { date })
          ]}
          amount={formatRupiah(0)}
          amountHint={t(`${KEY}.worth`)}
          actions={undoButton(t(`${KEY}.undoSale`, { name }), () =>
            undo(t(`${KEY}.undoSaleTitle`), t(`${KEY}.undoSaleDesc`, { name }), `assets/${a.id}`)
          )}
        />
      );
    }
    return (
      <Row
        key={a.id}
        title={name}
        details={[bought, wear(a)]}
        amount={formatRupiah(a.value)}
        amountHint={t(`${KEY}.worth`)}
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              aria-label={t(`${KEY}.sellAria`, { name })}
              onClick={() => setOpen({ form: "sell", asset: a })}>
              {t(`${KEY}.sell`)}
            </Button>
            {undoButton(t(`${KEY}.undoAsset`, { name }), () =>
              undo(
                t(`${KEY}.undoAssetTitle`),
                t(`${KEY}.undoAssetDesc`, { name }),
                `assets/${a.id}`
              )
            )}
          </>
        }
      />
    );
  };
  const paymentRow = (p) => {
    const date = day(p.date);
    const principal = formatRupiah(p.principal);
    return (
      <li
        key={p.id}
        className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        {t(`${KEY}.payment`, { date, principal, interest: formatRupiah(p.interest) })}
        {undoButton(t(`${KEY}.undoPay`, { date }), () =>
          undo(
            t(`${KEY}.undoPayTitle`),
            t(`${KEY}.undoPayDesc`, { principal }),
            `loan-payments/${p.id}`
          )
        )}
      </li>
    );
  };
  const loanRow = (l) => {
    const name = l.lender;
    const owed = l.outstanding > 0;
    const details = [
      t(`${KEY}.since`, { date: day(l.date) }),
      ...(owed && l.dueDate ? [t(`${KEY}.dueOn`, { date: day(l.dueDate) })] : []),
      ...(l.interestPaid
        ? [t(`${KEY}.interestPaid`, { amount: formatRupiah(l.interestPaid) })]
        : [])
    ].join(" · ");
    return (
      <Row
        key={l.id}
        title={name}
        details={[details]}
        amount={owed ? formatRupiah(l.outstanding) : t(`${KEY}.paidOff`)}
        amountHint={t(`${KEY}.borrowed`, { amount: formatRupiah(l.amount) })}
        actions={
          <>
            {owed && (
              <Button
                size="sm"
                variant="outline"
                aria-label={t(`${KEY}.payAria`, { name })}
                onClick={() => setOpen({ form: "pay", loan: l })}>
                {t(`${KEY}.pay`)}
              </Button>
            )}
            {l.payments.length === 0 &&
              undoButton(t(`${KEY}.undoLoan`, { name }), () =>
                undo(t(`${KEY}.undoLoanTitle`), t(`${KEY}.undoLoanDesc`, { name }), `loans/${l.id}`)
              )}
          </>
        }>
        {l.payments.length > 0 && (
          <ul className="mt-2 border-l-2 pl-3">{l.payments.map(paymentRow)}</ul>
        )}
      </Row>
    );
  };

  if (isAll) return <p className="text-sm text-muted-foreground">{t(`${KEY}.pickStore`)}</p>;
  if (isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  const data = res?.data;
  if (!data)
    return (
      <EmptyState title={t(`${MONEY}.loadFailed`)}>
        <Button onClick={() => refetch()}>{t(`${MONEY}.retry`)}</Button>
      </EmptyState>
    );
  const common = {
    storeId,
    onSaved: refresh,
    today: data.today,
    openedOn: data.opening?.date,
    onClose: () => setOpen(null),
    dayLabel: day
  };
  return (
    <div className="space-y-4">
      {!data.opening && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30 p-3 text-sm">
          {t(`${KEY}.noOpening`)}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label={t(`${KEY}.has`)} value={formatRupiah(data.totalHas)} icon={Wallet} />
        <StatCard label={t(`${KEY}.owes`)} value={formatRupiah(data.totalOwes)} icon={HandCoins} />
        <StatCard
          label={t(`${KEY}.net`)}
          value={formatRupiah(data.net)}
          subtitle={t(`${KEY}.netHint`)}
          icon={Scale}
        />
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        <Lines title={t(`${KEY}.has`)} rows={data.has} />
        <Lines title={t(`${KEY}.owes`)} rows={data.owes} />
      </div>
      <Section
        title={t(`${KEY}.assets`)}
        hint={t(`${KEY}.assetsHint`)}
        add={t(`${KEY}.addAsset`)}
        onAdd={() => setOpen({ form: "asset" })}>
        {data.assets.length ? (
          <ul className="divide-y">{data.assets.map(assetRow)}</ul>
        ) : (
          <EmptyState className="py-8" icon={Package} title={t(`${KEY}.emptyAssets`)} />
        )}
      </Section>
      <Section
        title={t(`${KEY}.loans`)}
        hint={t(`${KEY}.loansHint`)}
        add={t(`${KEY}.addLoan`)}
        onAdd={() => setOpen({ form: "loan" })}>
        {data.loans.length ? (
          <ul className="divide-y">{data.loans.map(loanRow)}</ul>
        ) : (
          <EmptyState className="py-8" icon={HandCoins} title={t(`${KEY}.emptyLoans`)} />
        )}
      </Section>
      {open?.form === "asset" && <AssetDialog {...common} />}
      {open?.form === "sell" && <SellAssetDialog {...common} asset={open.asset} />}
      {open?.form === "loan" && <LoanDialog {...common} />}
      {open?.form === "pay" && <PayLoanDialog {...common} loan={open.loan} />}
      <Modal
        open={ask.open}
        onOpenChange={(o) => !o && setAsk((a) => ({ ...a, open: false }))}
        type="confirm"
        confirmVariant="destructive"
        title={ask.title}
        description={ask.description}
        confirmText={t(`${MONEY}.cancelYes`)}
        loading={cancelMut.isLoading}
        onConfirm={() => {
          cancelMut.mutate(ask.path);
          return false;
        }}
      />
    </div>
  );
}
WealthTab.propTypes = {
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  isAll: PropTypes.bool
};
