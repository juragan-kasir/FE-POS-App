import React, { useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { format } from "date-fns";
import { toast } from "sonner";
import { Plus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import CashPurchaseButton from "@/components/purchase/CashPurchaseButton";
import CurrencyInput from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useStore } from "@/contexts/StoreContext";
import { useUserSession } from "@/hooks/useUserSession";
import { buildSingleExpensePayload, newExpenseStatus } from "@/lib/expense-payload";
import { formatRupiah } from "@/lib/format";
import { formatDateShort } from "@/lib/locale";
import { isSalaryCategoryName } from "@/lib/salary-category";
import { useLocations } from "@/queries/useLocations";
import {
  addExpense,
  addExpenseCategory,
  getAllExpenses,
  getStoreExpenseCategories
} from "@/services/expense";
import { useModuleOn } from "@/state/modules";
import { canAccess } from "@/utils/permission";

// POST /expense/add only accepts these account types.
const EXPENSE_ROLES = ["super_admin", "admin", "kasir"];
// Offered while the outlet has few categories; each is created on first use.
const STARTERS = ["ingredients", "gas", "utilities", "transport", "other"];

const normalizeName = (name) =>
  String(name || "")
    .trim()
    .toLowerCase();
const isoDay = (date) => format(date, "yyyy-MM-dd");
const today = () => isoDay(new Date());
const afterToday = (day) => isoDay(day) > today();
const errorText = (err) => err?.response?.data?.message || err?.message;

const Chip = ({ selected, onClick, children }) => (
  <button
    type="button"
    aria-pressed={selected}
    onClick={onClick}
    className={`min-h-11 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
      selected
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border bg-background text-foreground hover:border-primary/50"
    }`}>
    {children}
  </button>
);

const QuickExpenseForm = ({ user, stores, initialStore, period, onDone, onFullForm }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [store, setStore] = useState(initialStore);
  const [amount, setAmount] = useState("");
  const [choice, setChoice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [from, setFrom] = useState(() => period?.from || new Date());
  const [to, setTo] = useState(() => period?.to || new Date());
  // An end before the start moves the other date along.
  const pickFrom = (day) => {
    if (!day) return;
    setFrom(day);
    if (isoDay(day) > isoDay(to)) setTo(day);
  };
  const pickTo = (day) => {
    if (!day) return;
    setTo(day);
    if (isoDay(day) < isoDay(from)) setFrom(day);
  };
  const manyDays = !!period && isoDay(from) !== isoDay(to);

  const categoriesQuery = useQuery(
    ["expense-categories", "quick", store],
    () => getStoreExpenseCategories(store),
    { enabled: !!store }
  );
  // Salaries need the employee, so they stay in the full form.
  const existing = categoriesQuery.data?.data || [];
  const categories = existing.filter((c) => c.status === "active" && !isSalaryCategoryName(c.name));
  const canAddCategory =
    ["super_admin", "admin"].includes(user?.roleType) &&
    canAccess(user, "/expense-category", "add");
  const taken = new Set(existing.map((c) => normalizeName(c.name)));
  const starters =
    categories.length < STARTERS.length && canAddCategory
      ? STARTERS.map((key) => ({
          key: `new:${key}`,
          name: t(`page.expense.quick.starter.${key}`)
        })).filter((s) => !taken.has(normalizeName(s.name)))
      : [];
  const options = [...categories.map((c) => ({ key: String(c.id), name: c.name })), ...starters];

  const save = async (event) => {
    event.preventDefault();
    const picked = options.find((o) => o.key === choice);
    if (!store) return setError(t("page.expense.quick.needStore"));
    if (!Number(amount)) return setError(t("page.expense.quick.needAmount"));
    if (!picked) return setError(t("page.expense.quick.needCategory"));
    setError("");
    setSaving(true);
    const description = manyDays
      ? `${picked.name} (${formatDateShort(from)} – ${formatDateShort(to)})`
      : picked.name;
    try {
      let categoryId = picked.key;
      if (picked.key.startsWith("new:")) {
        const res = await addExpenseCategory({
          name: picked.name,
          status: "active",
          store: Number(store)
        });
        categoryId = String(res.data.id);
        // A retry after a failed expense must reuse this category.
        await queryClient.invalidateQueries(["expense-categories"]);
        setChoice(categoryId);
      }
      const res = await addExpense(
        buildSingleExpensePayload({
          base: {
            store: Number(store),
            // One expense, on the last day of its period.
            date: period ? isoDay(to) : today(),
            status: newExpenseStatus(user),
            frequency: "once",
            paymentMethod: "cash"
          },
          values: { categoryId, description, amount: Number(amount) }
        })
      );
      queryClient.invalidateQueries(["expenses"]);
      queryClient.invalidateQueries(["dashboard-super-admin"]);
      toast.success(t("page.expense.quick.saved"), {
        description:
          res?.data?.status === "pending"
            ? t("page.expense.quick.waiting")
            : `${picked.name} · ${formatRupiah(amount)}`
      });
      onDone();
    } catch (err) {
      setError(errorText(err) || t("page.expense.add.toast.errorDescription"));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      {stores.length > 1 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{t("page.expense.quick.store")}</legend>
          <div className="flex flex-wrap gap-2">
            {stores.map((s) => (
              <Chip
                key={s.id}
                selected={String(s.id) === store}
                onClick={() => {
                  setStore(String(s.id));
                  setChoice("");
                }}>
                {s.name}
              </Chip>
            ))}
          </div>
        </fieldset>
      )}
      {period ? (
        <div className="space-y-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="quick-expense-from" className="mb-2 block text-sm font-semibold">
                {t("page.expense.quick.from")}
              </label>
              <DatePicker
                id="quick-expense-from"
                date={from}
                setDate={pickFrom}
                disabledDates={afterToday}
                clearable={false}
              />
            </div>
            <div>
              <label htmlFor="quick-expense-to" className="mb-2 block text-sm font-semibold">
                {t("page.expense.quick.to")}
              </label>
              <DatePicker
                id="quick-expense-to"
                date={to}
                setDate={pickTo}
                disabledDates={afterToday}
                clearable={false}
              />
            </div>
          </div>
          {manyDays && (
            <p className="text-xs text-muted-foreground">
              {t("page.expense.quick.periodHint", { date: formatDateShort(to) })}
            </p>
          )}
        </div>
      ) : (
        <div>
          <label htmlFor="quick-expense-date" className="mb-2 block text-sm font-semibold">
            {t("page.expense.quick.date")}
          </label>
          <DatePicker id="quick-expense-date" date={from} setDate={() => {}} disabled />
        </div>
      )}
      <div>
        <label htmlFor="quick-expense-amount" className="mb-2 block text-sm font-semibold">
          {t("page.expense.quick.amount")}
        </label>
        <CurrencyInput
          id="quick-expense-amount"
          autoFocus
          autoComplete="off"
          className="h-14 text-2xl font-bold"
          value={amount}
          onChange={setAmount}
        />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t("page.expense.quick.category")}</legend>
        {categoriesQuery.isLoading ? (
          <Skeleton className="h-11 w-full" />
        ) : categoriesQuery.isError ? (
          <Button type="button" variant="outline" onClick={() => categoriesQuery.refetch()}>
            {t("page.expense.quick.retry")}
          </Button>
        ) : !store ? (
          <p className="text-sm text-muted-foreground">{t("page.expense.quick.needStore")}</p>
        ) : options.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("page.expense.quick.noCategory")}</p>
        ) : (
          <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
            {options.map((o) => (
              <Chip key={o.key} selected={choice === o.key} onClick={() => setChoice(o.key)}>
                {o.name}
              </Chip>
            ))}
          </div>
        )}
      </fieldset>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="h-12 w-full text-base" disabled={saving}>
        {saving ? t("page.expense.quick.saving") : t("page.expense.quick.save")}
      </Button>
      <button
        type="button"
        onClick={onFullForm}
        className="mx-auto block text-sm font-medium text-primary hover:underline">
        {t("page.expense.quick.full")}
      </button>
    </form>
  );
};

const QuickExpenseBar = ({ user, period }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeStoreId } = useStore();
  const [open, setOpen] = useState(false);
  const isOwner = user.roleType === "super_admin";
  const { data: locationsData } = useLocations("active", { enabled: isOwner });
  const active = activeStoreId ? String(activeStoreId) : "";
  // The outlet is only asked when the header is on "all outlets".
  const stores = isOwner && !active ? locationsData?.data || [] : [];
  const initialStore = active || (stores.length === 1 ? String(stores[0].id) : "");

  const day = today();
  const { data, isLoading, isError } = useQuery(["expenses", "today", active, day], () =>
    getAllExpenses({ location: active, startDate: day, endDate: day, page: 1, limit: 500 })
  );
  // Waiting for approval counts too: the money is already out.
  const total = (data?.data || [])
    .filter((e) => ["pending", "approved"].includes(e.status))
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Wallet size={20} aria-hidden="true" />
        </span>
        <div>
          <p className="text-sm text-muted-foreground">{t("page.expense.quick.today")}</p>
          {isLoading ? (
            <Skeleton className="h-7 w-28" />
          ) : (
            <p className="text-xl font-bold tabular-nums text-foreground">
              {isError ? "-" : formatRupiah(total)}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <CashPurchaseButton className="h-12 gap-2 text-base" />
        <Button
          type="button"
          className="h-12 gap-2 text-base"
          disabled={!initialStore && stores.length === 0}
          onClick={() => setOpen(true)}>
          <Plus size={18} aria-hidden="true" />
          {t("page.expense.quick.button")}
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("page.expense.quick.button")}</DialogTitle>
            <DialogDescription>{t("page.expense.quick.desc")}</DialogDescription>
          </DialogHeader>
          <QuickExpenseForm
            user={user}
            stores={stores}
            initialStore={initialStore}
            period={period}
            onDone={() => setOpen(false)}
            onFullForm={() => navigate("/add-expense")}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
};

// Dashboard shortcut: amount, category, save. Payment is cash; anything else
// goes through the full form. `period` = { from, to } of the dashboard: the
// form then asks which days the money was for. Without it the date is today.
const QuickExpense = ({ period }) => {
  const user = useUserSession();
  const financeOn = useModuleOn("finance");
  const allowed =
    financeOn && EXPENSE_ROLES.includes(user?.roleType) && canAccess(user, "/expense", "add");
  return allowed ? <QuickExpenseBar user={user} period={period} /> : null;
};

export default QuickExpense;
