import React, { useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import Modal from "@/components/organism/modal";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import CurrencyInput from "@/components/ui/currency-input";
import { DecimalInput } from "@/components/ui/decimal-input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah } from "@/lib/format";
import { getAllIngredients } from "@/services/ingredient";
import { getAllSupplier } from "@/services/supplier";
import { formatQuantity } from "@/utils/quantity";
import { MARKET, newPurchase, purchaseTotal, rowError, savePurchase } from "./cashPurchase";

const P = "page.purchaseOrder.cash";
const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
let nextKey = 0;
const emptyRow = () => ({ key: nextKey++, ingredientId: "", qty: 0, price: 0 });

// Shopping that is already paid and in hand: one save writes the purchase
// order, receives it into stock and records the payment.
const CashPurchaseModal = ({ stores, initialStore, onClose }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [store, setStore] = useState(
    initialStore || (stores.length === 1 ? String(stores[0].id) : "")
  );
  const [supplier, setSupplier] = useState(MARKET);
  const [method, setMethod] = useState("cash");
  const [rows, setRows] = useState(() => [emptyRow()]);
  // What the server already accepted; a retry goes on from there.
  const purchase = useRef(newPurchase());
  const [started, setStarted] = useState(false);

  const ingredientsQuery = useQuery(
    ["cash-purchase", "ingredients", store],
    () => getAllIngredients({ store, limit: 999, status: "active" }),
    { enabled: !!store }
  );
  const suppliersQuery = useQuery(
    ["cash-purchase", "suppliers", store],
    () => getAllSupplier({ store, limit: 999, status: "active" }),
    { enabled: !!store }
  );
  const ingredients = ingredientsQuery.data?.data || [];
  const suppliers = suppliersQuery.data?.data || [];
  const byId = new Map(ingredients.map((item) => [String(item.id), item]));
  const chosen = new Set(rows.map((r) => r.ingredientId).filter(Boolean));
  const lines = rows
    .filter((r) => r.ingredientId)
    .map((r) => ({ ...r, ingredient: byId.get(r.ingredientId) }));
  const total = purchaseTotal(lines);
  const ready = lines.length > 0 && lines.every((line) => !rowError(line));
  const locked = started;

  const edit = (key, change) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const mutation = useMutation(
    () =>
      savePurchase(purchase.current, {
        store: Number(store),
        supplier,
        marketName: t(`${P}.marketSupplier`, {
          store: stores.find((s) => String(s.id) === store)?.name || store
        }),
        method,
        lines
      }),
    {
      onSuccess: ({ total: paid }) => {
        toast.success(t(`${P}.saved`), { description: formatRupiah(paid) });
        onClose();
      },
      onError: (err) => setStarted(Boolean(purchase.current.order) && Boolean(err)),
      onSettled: () =>
        [
          "purchase-orders",
          "goods-receipts",
          "ingredients",
          "ingredients-prefill",
          "processing-ingredients",
          "suppliers",
          "cash-purchase",
          "dashboard-super-admin"
        ].forEach((key) => queryClient.invalidateQueries([key]))
    }
  );
  const error = mutation.error?.response?.data?.message || mutation.error?.message;

  return (
    <Modal
      type="form"
      open
      onOpenChange={(next) => !next && !mutation.isLoading && onClose()}
      title={t(`${P}.title`)}
      description={t(`${P}.description`)}
      confirmText={
        locked
          ? t(`${P}.resume`)
          : total > 0
            ? t(`${P}.save`, { total: formatRupiah(total) })
            : t(`${P}.saveEmpty`)
      }
      confirmDisabled={!ready}
      loading={mutation.isLoading}
      className="sm:max-w-2xl"
      onConfirm={() => {
        mutation.mutate();
        return false;
      }}>
      <fieldset disabled={locked || mutation.isLoading} className="min-w-0 space-y-4 py-2">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {stores.length > 1 && (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="cash-purchase-store" className={labelClass}>
                {t(`${P}.store`)}
              </label>
              <Combobox
                id="cash-purchase-store"
                disabled={locked}
                options={stores.map((s) => ({ value: String(s.id), label: s.name }))}
                value={store}
                onChange={(value) => {
                  if (!value) return;
                  setStore(value);
                  setSupplier(MARKET);
                  setRows([emptyRow()]);
                }}
                placeholder={t(`${P}.storePlaceholder`)}
                searchPlaceholder={t("common.search")}
              />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cash-purchase-supplier" className={labelClass}>
              {t(`${P}.boughtAt`)}
            </label>
            <Combobox
              id="cash-purchase-supplier"
              disabled={locked}
              options={[
                { value: MARKET, label: t(`${P}.market`) },
                ...suppliers.map((s) => ({ value: String(s.id), label: s.name }))
              ]}
              value={supplier}
              onChange={(value) => setSupplier(value || MARKET)}
              placeholder={t(`${P}.market`)}
              searchPlaceholder={t("common.search")}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cash-purchase-method" className={labelClass}>
              {t(`${P}.method`)}
            </label>
            <Combobox
              id="cash-purchase-method"
              disabled={locked}
              options={["cash", "bank"].map((value) => ({
                value,
                label: t(`${P}.methods.${value}`)
              }))}
              value={method}
              onChange={(value) => setMethod(value || "cash")}
              placeholder={t(`${P}.method`)}
              searchPlaceholder={t("common.search")}
            />
          </div>
        </div>

        {!store ? null : ingredientsQuery.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : ingredientsQuery.isError ? (
          <button
            type="button"
            onClick={() => ingredientsQuery.refetch()}
            className="text-sm text-destructive">
            {t(`${P}.loadError`)}
          </button>
        ) : ingredients.length === 0 ? (
          <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            {t(`${P}.noIngredient`)}{" "}
            <Link to="/add-ingredient" className="font-medium text-primary underline">
              {t(`${P}.addIngredient`)}
            </Link>
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map((row, index) => {
              const ingredient = byId.get(row.ingredientId);
              const problem = ingredient && row.qty ? rowError({ ...row, ingredient }) : null;
              const factor = Number(ingredient?.conversionFactor) || 1;
              return (
                <div key={row.key} className="rounded-lg border border-border p-3">
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <label htmlFor={`cash-item-${row.key}`} className={labelClass}>
                        {t(`${P}.item`, { number: index + 1 })}
                      </label>
                      <Combobox
                        id={`cash-item-${row.key}`}
                        disabled={locked}
                        options={ingredients
                          .filter(
                            (i) => String(i.id) === row.ingredientId || !chosen.has(String(i.id))
                          )
                          .map((i) => ({ value: String(i.id), label: i.name }))}
                        value={row.ingredientId}
                        onChange={(value) =>
                          edit(row.key, {
                            ingredientId: value || "",
                            price: Math.round(Number(byId.get(value)?.costPrice) || 0)
                          })
                        }
                        placeholder={t(`${P}.itemPlaceholder`)}
                        searchPlaceholder={t("common.search")}
                      />
                    </div>
                    {rows.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t(`${P}.removeItem`, { number: index + 1 })}
                        onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}>
                        <Trash2 size={16} />
                      </Button>
                    )}
                  </div>
                  {ingredient && (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label htmlFor={`cash-qty-${row.key}`} className={labelClass}>
                          {t(`${P}.qty`, { unit: ingredient.unit })}
                        </label>
                        <DecimalInput
                          id={`cash-qty-${row.key}`}
                          value={row.qty}
                          onChange={(qty) => edit(row.key, { qty })}
                          placeholder="0"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor={`cash-price-${row.key}`} className={labelClass}>
                          {t(`${P}.price`, { unit: ingredient.unit })}
                        </label>
                        <CurrencyInput
                          id={`cash-price-${row.key}`}
                          value={row.price}
                          onChange={(price) => edit(row.key, { price: Number(price) || 0 })}
                        />
                      </div>
                      <p
                        className={`col-span-2 text-xs ${problem ? "text-destructive" : "text-muted-foreground"}`}>
                        {problem
                          ? t(`${P}.error.${problem}`, { unit: ingredient.unit })
                          : t(`${P}.stockAfter`, {
                              qty: formatQuantity(Number(ingredient.stock) + row.qty * factor),
                              unit: ingredient.baseUnit || ingredient.unit,
                              subtotal: formatRupiah(Math.round(row.qty * row.price))
                            })}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => setRows((prev) => [...prev, emptyRow()])}>
              <Plus size={14} />
              {t(`${P}.addItem`)}
            </Button>
          </div>
        )}
        <p className="text-xs text-muted-foreground">{t(`${P}.drawerNote`)}</p>
      </fieldset>
      {error && !mutation.isLoading && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
          {locked && ` ${t(`${P}.resumeHint`)}`}
        </p>
      )}
    </Modal>
  );
};

CashPurchaseModal.propTypes = {
  stores: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.any, name: PropTypes.string }))
    .isRequired,
  initialStore: PropTypes.string,
  onClose: PropTypes.func.isRequired
};

export default CashPurchaseModal;
