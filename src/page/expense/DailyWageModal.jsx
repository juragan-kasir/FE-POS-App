import React, { useState } from "react";
import PropTypes from "prop-types";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import Modal from "@/components/organism/modal";
import { Checkbox } from "@/components/ui/checkbox";
import { Combobox } from "@/components/ui/combobox";
import CurrencyInput from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { getDailyWages, getWeeklyWages, payDailyWages, payWeeklyWages } from "@/services/expense";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { dateLocale } from "@/lib/locale";

const P = "page.expense.dailyWage";
const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const clock = (value) =>
  new Date(value).toLocaleTimeString(dateLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });

const weekday = (date) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(dateLocale(), { weekday: "short" });

// The rows of either list in one shape: `dates` are the days this save pays.
const dayRow = (employee, edit) => ({
  ...employee,
  paid: employee.paidAmount !== null,
  checked: edit.checked ?? !!employee.clockInAt,
  amount: edit.amount ?? employee.dailySalary
});
const weekRow = (employee, edit) => {
  const unpaid = employee.days.filter((d) => d.paidAmount === null);
  const dates = edit.dates ?? unpaid.filter((d) => d.clockInAt).map((d) => d.date);
  return {
    ...employee,
    paid: unpaid.length === 0,
    dates,
    checked: dates.length > 0,
    amount: edit.amount ?? employee.dailySalary * dates.length,
    paidAmount: employee.days.reduce((sum, d) => sum + (d.paidAmount || 0), 0)
  };
};

// One screen for wages, by the day or for the seven days up to payday: days
// with a clock-in are ticked, the amount can be changed, one save pays all.
const DailyWageModal = ({ stores, initialStore, onClose }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [store, setStore] = useState(
    initialStore || (stores.length === 1 ? String(stores[0].id) : "")
  );
  const [day, setDay] = useState(new Date());
  const [mode, setMode] = useState("day");
  const [method, setMethod] = useState("cash");
  const weekly = mode === "week";
  // Only what the user changed; the rest follows the server's list.
  const [edits, setEdits] = useState({});
  const date = format(day, "yyyy-MM-dd");

  const { data, isLoading, isError, refetch } = useQuery(
    ["daily-wages", mode, store, date],
    () => (weekly ? getWeeklyWages : getDailyWages)({ store, date }),
    { enabled: !!store }
  );
  const rows = (data?.data?.employees || []).map((employee) =>
    (weekly ? weekRow : dayRow)(employee, edits[employee.id] || {})
  );
  const chosen = rows.filter((r) => !r.paid && r.checked);
  const total = chosen.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const incomplete = chosen.some((r) => !(Number(r.amount) > 0));

  const edit = (id, change) =>
    setEdits((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), ...change } }));
  const restart = (apply) => (value) => {
    if (!value) return;
    apply(value);
    setEdits({});
  };

  const toggleDay = (row, day) => {
    const dates = row.dates.includes(day)
      ? row.dates.filter((d) => d !== day)
      : [...row.dates, day].sort();
    // Another number of days is another amount: drop a typed one.
    edit(row.id, { dates, amount: undefined });
  };

  const mutation = useMutation(weekly ? payWeeklyWages : payDailyWages, {
    onSuccess: (res) => {
      ["expenses", "expense-summary", "daily-wages"].forEach((key) =>
        queryClient.invalidateQueries([key])
      );
      toast.success(
        t(`${P}.toastSaved`, {
          count: weekly ? chosen.length : res?.data?.created || 0,
          total: formatRupiah(res?.data?.total || 0)
        })
      );
      onClose();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.message || err.message);
      refetch();
    }
  });

  return (
    <Modal
      type="form"
      open
      onOpenChange={(next) => !next && !mutation.isLoading && onClose()}
      title={t(`${P}.title`)}
      description={t(`${P}.description`)}
      confirmText={
        chosen.length > 0 ? t(`${P}.save`, { total: formatRupiah(total) }) : t(`${P}.saveEmpty`)
      }
      confirmDisabled={chosen.length === 0 || incomplete}
      loading={mutation.isLoading}
      onConfirm={() => {
        mutation.mutate({
          store: Number(store),
          date,
          paymentMethod: method,
          items: chosen.map((r) => ({
            employeeId: r.id,
            amount: Number(r.amount),
            ...(weekly ? { dates: r.dates } : {})
          }))
        });
        return false;
      }}>
      <div className="space-y-4 py-2">
        <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          {["day", "week"].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mode === value}
              onClick={() => restart(setMode)(value)}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium",
                mode === value ? "bg-background shadow-sm" : "text-muted-foreground"
              )}>
              {t(`${P}.modes.${value}`)}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {stores.length > 1 && (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="wage-store" className={labelClass}>
                {t(`${P}.store`)}
              </label>
              <Combobox
                id="wage-store"
                options={stores.map((s) => ({ value: String(s.id), label: s.name }))}
                value={store}
                onChange={restart(setStore)}
                placeholder={t(`${P}.storePlaceholder`)}
                searchPlaceholder={t("common.search")}
              />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="wage-date" className={labelClass}>
              {t(weekly ? `${P}.payday` : `${P}.date`)}
            </label>
            <DatePicker
              id="wage-date"
              date={day}
              setDate={restart(setDay)}
              disabledDates={(d) => d > new Date()}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="wage-method" className={labelClass}>
              {t(`${P}.method`)}
            </label>
            <Combobox
              id="wage-method"
              options={["cash", "bank", "e-wallet"].map((value) => ({
                value,
                label: t(`${P}.methods.${value}`)
              }))}
              value={method}
              onChange={(v) => setMethod(v || "cash")}
              placeholder={t(`${P}.method`)}
              searchPlaceholder={t("common.search")}
            />
          </div>
        </div>

        {weekly && <p className="text-xs text-muted-foreground">{t(`${P}.weekHint`)}</p>}

        {!store ? null : isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : isError ? (
          <button type="button" onClick={() => refetch()} className="text-sm text-destructive">
            {t(`${P}.loadError`)}
          </button>
        ) : rows.length === 0 ? (
          <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            {t(`${P}.empty`)}{" "}
            <Link to="/employee-list" className="font-medium text-primary underline">
              {t(`${P}.openEmployees`)}
            </Link>
          </p>
        ) : weekly ? (
          <ul className="max-h-80 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {rows.map((row) => (
              <li key={row.id} className="space-y-2 px-3 py-3">
                <div className="flex items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{row.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t(`${P}.daysTimesRate`, {
                        count: row.dates.length,
                        rate: formatRupiah(row.dailySalary)
                      })}
                    </span>
                  </span>
                  {row.paid ? (
                    <span className="text-sm text-emerald-700 dark:text-emerald-400">
                      {t(`${P}.paid`)}
                    </span>
                  ) : (
                    <div className="w-36">
                      <CurrencyInput
                        value={row.amount}
                        disabled={!row.checked}
                        onChange={(amount) => edit(row.id, { amount })}
                        aria-label={t(`${P}.amountOf`, { name: row.name })}
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {row.days.map((day) => {
                    const isPaid = day.paidAmount !== null;
                    const on = row.dates.includes(day.date);
                    return (
                      <button
                        key={day.date}
                        type="button"
                        disabled={isPaid}
                        aria-pressed={on}
                        aria-label={`${row.name} ${day.date}`}
                        title={isPaid ? t(`${P}.paid`) : undefined}
                        onClick={() => toggleDay(row, day.date)}
                        className={cn(
                          "rounded-md border py-1 text-center text-xs leading-tight",
                          isPaid
                            ? "border-transparent bg-muted text-muted-foreground line-through"
                            : on
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border"
                        )}>
                        <span className="block">{weekday(day.date)}</span>
                        <span className="block font-semibold">{Number(day.date.slice(8))}</span>
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="max-h-72 divide-y divide-border overflow-y-auto rounded-lg border border-border">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center gap-3 px-3 py-2.5">
                <Checkbox
                  id={`wage-${row.id}`}
                  checked={row.paid || row.checked}
                  disabled={row.paid}
                  onCheckedChange={(v) => edit(row.id, { checked: v === true })}
                />
                <label htmlFor={`wage-${row.id}`} className="min-w-0 flex-1 cursor-pointer">
                  <span className="block truncate text-sm font-medium">{row.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {row.clockInAt
                      ? t(`${P}.clockedIn`, { time: clock(row.clockInAt) })
                      : t(`${P}.notClockedIn`)}
                  </span>
                </label>
                {row.paid ? (
                  <span className="text-right text-sm">
                    <span className="block font-medium">{formatRupiah(row.paidAmount)}</span>
                    <span className="block text-xs text-emerald-700 dark:text-emerald-400">
                      {t(`${P}.paid`)}
                    </span>
                  </span>
                ) : (
                  <div className="w-36">
                    <CurrencyInput
                      value={row.amount}
                      onChange={(amount) => edit(row.id, { amount, checked: true })}
                      aria-label={t(`${P}.amountOf`, { name: row.name })}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
};

DailyWageModal.propTypes = {
  stores: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.any, name: PropTypes.string }))
    .isRequired,
  initialStore: PropTypes.string,
  onClose: PropTypes.func.isRequired
};

export default DailyWageModal;
