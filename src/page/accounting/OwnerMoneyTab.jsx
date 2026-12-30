import React, { useState } from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { toast } from "sonner";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Landmark,
  Undo2,
  Wallet
} from "lucide-react";
import { Button } from "@/components/ui/button";
import EmptyState from "@/components/ui/EmptyState";
import HorizontalScrollArea from "@/components/ui/HorizontalScrollArea";
import { Skeleton } from "@/components/ui/skeleton";
import StatCard from "@/components/ui/StatCard";
import Modal from "@/components/organism/modal";
import { formatRupiah } from "@/lib/format";
import { dateLocale, formatDateShort } from "@/lib/locale";
import { todayDateOnly } from "@/utils/dateOnly";
import { cancelOwnerMoney, getOwnerMoney } from "@/services/accounting";
import { decideCashMovement, decideCashVariance } from "@/services/cash-register";
import OpeningBalance from "./OpeningBalance";
import OwnerMoneyDialog from "./OwnerMoneyDialog";
import { MONEY_KINDS, moneyErrorKey, moneySign, monthRange, shiftMonth } from "./ownerMoney";

const KEY = "page.accounting.money";
const ICONS = {
  draw: ArrowUpFromLine,
  capital: ArrowDownToLine,
  transfer: ArrowLeftRight,
  other_income: CirclePlus
};
const SIGN = { "-1": "−", 0: "", 1: "+" };
// What the server writes when no note was given: the kind already says it.
const DEFAULT_NOTES = ["Ambil uang pribadi", "Setor modal", "Pindah uang", "Pemasukan lain"];

const localDay = (date) => new Date(`${date}T00:00:00`);
const when = (at) =>
  new Date(at).toLocaleString(dateLocale(), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });

/** Large withdrawals and large drawer differences wait here for the owner. */
const Waiting = ({ waiting, onDecided }) => {
  const { t } = useTranslation();
  const decide = useMutation(({ item, decision }) => item.send(decision), {
    onSuccess: () => toast.success(t(`${KEY}.decided`)),
    onError: (err) => toast.error(t(moneyErrorKey(err))),
    onSettled: onDecided
  });
  const items = [
    ...waiting.movements.map((m) => ({
      key: `movement-${m.id}`,
      title: t(`${KEY}.wait.${m.type}`, { amount: formatRupiah(m.amount) }),
      detail: [m.notes, m.by, when(m.at)].filter(Boolean).join(" · "),
      send: (decision) => decideCashMovement(m.id, decision)
    })),
    ...waiting.variances.map((v) => ({
      key: `variance-${v.id}`,
      title: t(`${KEY}.wait.${v.variance < 0 ? "short" : "over"}`, {
        amount: formatRupiah(Math.abs(v.variance))
      }),
      detail: `${t(`${KEY}.wait.counted`, {
        expected: formatRupiah(v.expectedCash),
        counted: formatRupiah(v.closingBalance)
      })} ${[v.by, when(v.closedAt), v.notes].filter(Boolean).join(" · ")}`,
      send: (decision) => decideCashVariance(v.id, decision)
    }))
  ];
  if (items.length === 0) return null;
  return (
    <section className="rounded-xl border border-amber-300 bg-card p-4 dark:border-amber-900/50">
      <h2 className="font-semibold">{t(`${KEY}.wait.title`)}</h2>
      {waiting.variances.length > 0 && (
        <p className="text-sm text-muted-foreground">{t(`${KEY}.wait.meaning`)}</p>
      )}
      <div className="mt-2 divide-y divide-border">
        {items.map((item) => (
          <div
            key={item.key}
            role="group"
            aria-label={item.title}
            className="flex flex-wrap items-center justify-between gap-3 py-3 last:pb-0">
            <div className="min-w-0 flex-1 basis-60">
              <p className="font-medium">{item.title}</p>
              <p className="text-xs text-muted-foreground">{item.detail}</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="h-11"
                disabled={decide.isLoading}
                onClick={() => decide.mutate({ item, decision: "reject" })}>
                {t(`${KEY}.wait.reject`)}
              </Button>
              <Button
                className="h-11"
                disabled={decide.isLoading}
                onClick={() => decide.mutate({ item, decision: "approve" })}>
                {t(`${KEY}.wait.approve`)}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

Waiting.propTypes = {
  waiting: PropTypes.shape({ movements: PropTypes.array, variances: PropTypes.array }).isRequired,
  onDecided: PropTypes.func.isRequired
};

const OwnerMoneyTab = ({ storeId, isAll }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const thisMonth = todayDateOnly().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [adding, setAdding] = useState(null);
  // The row outlives the open flag so the dialog keeps its text while it fades.
  const [undo, setUndo] = useState({ open: false, row: null });

  const { data, isLoading, refetch } = useQuery(
    ["accounting-owner-money", storeId, month],
    () => getOwnerMoney({ store: storeId, ...monthRange(month) }),
    { enabled: !!storeId && !isAll, keepPreviousData: true }
  );
  const refresh = () =>
    queryClient.invalidateQueries({
      predicate: ({ queryKey }) => /^(accounting-|cash-)/.test(String(queryKey[0]))
    });
  const cancelMut = useMutation((id) => cancelOwnerMoney(storeId, id), {
    onSuccess: () => toast.success(t(`${KEY}.cancelled`)),
    onError: (err) => toast.error(t(moneyErrorKey(err))),
    onSettled: () => {
      setUndo((u) => ({ ...u, open: false }));
      refresh();
    }
  });

  if (isAll) return <p className="text-sm text-muted-foreground">{t(`${KEY}.pickStore`)}</p>;
  if (isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  const page = data?.data;
  if (!page)
    return (
      <EmptyState title={t(`${KEY}.loadFailed`)}>
        <Button onClick={() => refetch()}>{t(`${KEY}.retry`)}</Button>
      </EmptyState>
    );

  const flow = (row) =>
    [row.from, row.to]
      .filter(Boolean)
      .map((place) => t(`${KEY}.place.${place}`))
      .join(" → ");
  const label = (row) => ({ what: t(`${KEY}.kind.${row.kind}`), amount: formatRupiah(row.amount) });
  const monthLabel = localDay(`${month}-01`).toLocaleDateString(dateLocale(), {
    month: "long",
    year: "numeric"
  });

  return (
    <div className="space-y-4">
      <Waiting waiting={page.waiting} onDecided={refresh} />
      {page.opening && (
        <div className="grid gap-3 sm:grid-cols-2">
          <StatCard
            label={t(`${KEY}.cash`)}
            value={formatRupiah(page.balances.cash)}
            subtitle={t(`${KEY}.cashWhere`)}
            icon={Wallet}
          />
          <StatCard
            label={t(`${KEY}.bank`)}
            value={formatRupiah(page.balances.bank)}
            icon={Landmark}
          />
        </div>
      )}
      <OpeningBalance storeId={storeId} isAll={isAll} />
      <div className="grid gap-3 sm:grid-cols-2">
        {MONEY_KINDS.map((kind) => {
          const Icon = ICONS[kind];
          return (
            <button
              key={kind}
              type="button"
              onClick={() => setAdding(kind)}
              className="flex min-h-16 items-center gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icon size={20} aria-hidden="true" />
              </span>
              <span>
                <span className="block font-semibold">{t(`${KEY}.kind.${kind}`)}</span>
                <span className="block text-xs text-muted-foreground">
                  {t(`${KEY}.hint.${kind}`)}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">{t(`${KEY}.history`)}</h2>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              aria-label={t(`${KEY}.prevMonth`)}
              onClick={() => setMonth(shiftMonth(month, -1))}>
              <ChevronLeft size={16} />
            </Button>
            <p className="min-w-36 text-center text-sm font-semibold" aria-live="polite">
              {monthLabel}
            </p>
            <Button
              variant="outline"
              size="icon"
              aria-label={t(`${KEY}.nextMonth`)}
              disabled={month >= thisMonth}
              onClick={() => setMonth(shiftMonth(month, 1))}>
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
        {page.rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t(`${KEY}.empty`, { month: monthLabel })}
          </p>
        ) : (
          <HorizontalScrollArea>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="hidden py-2 pr-3 font-semibold sm:table-cell">
                    {t(`${KEY}.date`)}
                  </th>
                  <th className="py-2 pr-3 font-semibold">{t(`${KEY}.what`)}</th>
                  <th className="hidden py-2 pr-3 font-semibold sm:table-cell">
                    {t(`${KEY}.where`)}
                  </th>
                  <th className="py-2 pr-3 text-right font-semibold">{t(`${KEY}.amount`)}</th>
                  <th className="py-2 text-right font-semibold">{t(`${KEY}.action`)}</th>
                </tr>
              </thead>
              <tbody>
                {page.rows.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-0">
                    <td className="hidden whitespace-nowrap py-3 pr-3 sm:table-cell">
                      {formatDateShort(localDay(row.date))}
                    </td>
                    <td className="py-3 pr-3 font-medium">
                      {t(`${KEY}.kind.${row.kind}`)}
                      <span className="block text-xs font-normal text-muted-foreground sm:hidden">
                        {formatDateShort(localDay(row.date))} · {flow(row)}
                      </span>
                      {row.notes && !DEFAULT_NOTES.includes(row.notes) && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {row.notes}
                        </span>
                      )}
                      {row.status !== "active" && (
                        <span className="block text-xs font-normal text-amber-700 dark:text-amber-400">
                          {t(`${KEY}.status.${row.status}`)}
                        </span>
                      )}
                    </td>
                    <td className="hidden py-3 pr-3 sm:table-cell">{flow(row)}</td>
                    <td
                      className={`whitespace-nowrap py-3 pr-3 text-right tabular-nums ${
                        row.status === "active" ? "" : "text-muted-foreground line-through"
                      }`}>
                      {SIGN[moneySign(row.kind)]}
                      {formatRupiah(row.amount)}
                    </td>
                    <td className="py-3 text-right">
                      {row.canCancel && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t(`${KEY}.cancelRow`, label(row))}
                          onClick={() => setUndo({ open: true, row })}>
                          <Undo2 size={16} />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </HorizontalScrollArea>
        )}
      </section>

      {adding && (
        <OwnerMoneyDialog
          kind={adding}
          storeId={storeId}
          today={page.today}
          openedOn={page.opening?.date}
          drawerOpen={!!page.drawer}
          onSaved={refresh}
          onClose={() => setAdding(null)}
        />
      )}
      <Modal
        open={undo.open}
        onOpenChange={(open) => !open && setUndo((u) => ({ ...u, open: false }))}
        type="confirm"
        confirmVariant="destructive"
        title={t(`${KEY}.cancelTitle`)}
        description={undo.row ? t(`${KEY}.cancelBody`, label(undo.row)) : ""}
        confirmText={t(`${KEY}.cancelYes`)}
        loading={cancelMut.isLoading}
        onConfirm={() => {
          cancelMut.mutate(undo.row.id);
          return false;
        }}
      />
    </div>
  );
};

OwnerMoneyTab.propTypes = {
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  isAll: PropTypes.bool
};

export default OwnerMoneyTab;
