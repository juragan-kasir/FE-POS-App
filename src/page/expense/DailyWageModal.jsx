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
import { getDailyWages, payDailyWages } from "@/services/expense";
import { formatRupiah } from "@/lib/format";
import { dateLocale } from "@/lib/locale";

const P = "page.expense.dailyWage";
const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const clock = (value) =>
  new Date(value).toLocaleTimeString(dateLocale(), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });

// One screen for the wages of one day: who clocked in is ticked, the amount
// can be lowered for half a day, one save writes one expense per person.
const DailyWageModal = ({ stores, initialStore, onClose }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [store, setStore] = useState(
    initialStore || (stores.length === 1 ? String(stores[0].id) : "")
  );
  const [day, setDay] = useState(new Date());
  const [method, setMethod] = useState("cash");
  // Only what the user changed; the rest follows the server's list.
  const [edits, setEdits] = useState({});
  const date = format(day, "yyyy-MM-dd");

  const { data, isLoading, isError, refetch } = useQuery(
    ["daily-wages", store, date],
    () => getDailyWages({ store, date }),
    { enabled: !!store }
  );
  const rows = (data?.data?.employees || []).map((employee) => {
    const edit = edits[employee.id] || {};
    return {
      ...employee,
      paid: employee.paidAmount !== null,
      checked: edit.checked ?? !!employee.clockInAt,
      amount: edit.amount ?? employee.dailySalary
    };
  });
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

  const mutation = useMutation(payDailyWages, {
    onSuccess: (res) => {
      ["expenses", "expense-summary", "daily-wages"].forEach((key) =>
        queryClient.invalidateQueries([key])
      );
      toast.success(
        t(`${P}.toastSaved`, {
          count: res?.data?.created || 0,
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
          items: chosen.map((r) => ({ employeeId: r.id, amount: Number(r.amount) }))
        });
        return false;
      }}>
      <div className="space-y-4 py-2">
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
              {t(`${P}.date`)}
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
