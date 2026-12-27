import React, { useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import Modal from "@/components/organism/modal";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import CurrencyInput from "@/components/ui/currency-input";
import { DecimalInput } from "@/components/ui/decimal-input";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/format";
import { receiveConsignment } from "@/services/consignment";
import { getFullProductCatalog } from "@/services/product";

const P = "page.consignment";
const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
let nextKey = 0;
const emptyRow = () => ({ key: nextKey++, productId: "", qty: 0, unitCost: 0 });

// Morning: who left what, how many, and what they get per piece sold.
const ReceiveConsignmentModal = ({ stores, initialStore, consignors, onClose, onSaved }) => {
  const { t } = useTranslation();
  const [store, setStore] = useState(
    initialStore || (stores.length === 1 ? String(stores[0].id) : "")
  );
  const [consignorName, setConsignorName] = useState("");
  const [rows, setRows] = useState(() => [emptyRow()]);
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const { data, isLoading } = useQuery(
    ["consignment", "products", store],
    () => getFullProductCatalog({ location: store }),
    { enabled: !!store }
  );
  const products = (data?.data || []).filter((p) => (p.inventoryMode || "stocked") === "stocked");
  const byId = new Map(products.map((p) => [String(p.id), p]));
  const lines = rows.filter((r) => r.productId);
  const ready =
    !!store &&
    consignorName.trim() !== "" &&
    lines.length > 0 &&
    lines.every((r) => Number.isInteger(r.qty) && r.qty > 0 && Number(r.unitCost) > 0);

  const edit = (key, change) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...change } : r)));

  const mutation = useMutation(receiveConsignment, {
    onSuccess: () => {
      toast.success(t(`${P}.received`));
      onSaved();
    }
  });
  const error = mutation.error?.response?.data?.message || mutation.error?.message;

  return (
    <Modal
      type="form"
      open
      onOpenChange={(next) => !next && !mutation.isLoading && onClose()}
      title={t(`${P}.receive`)}
      description={t(`${P}.receiveDescription`)}
      confirmDisabled={!ready}
      loading={mutation.isLoading}
      className="sm:max-w-2xl"
      onConfirm={() => {
        mutation.mutate({
          store: Number(store),
          consignorName: consignorName.trim(),
          idempotencyKey,
          items: lines.map((r) => ({
            productId: Number(r.productId),
            qty: r.qty,
            unitCost: Number(r.unitCost)
          }))
        });
        return false;
      }}>
      <fieldset disabled={mutation.isLoading} className="min-w-0 space-y-4 py-2">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {stores.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="consign-store" className={labelClass}>
                {t(`${P}.outlet`)}
              </label>
              <Combobox
                id="consign-store"
                options={stores.map((s) => ({ value: String(s.id), label: s.name }))}
                value={store}
                onChange={(value) => {
                  if (!value) return;
                  setStore(value);
                  setRows([emptyRow()]);
                }}
                placeholder={t(`${P}.outletPlaceholder`)}
                searchPlaceholder={t("common.search")}
              />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="consign-name" className={labelClass}>
              {t(`${P}.consignor`)}
            </label>
            <Input
              id="consign-name"
              list="consign-names"
              maxLength={100}
              value={consignorName}
              onChange={(e) => setConsignorName(e.target.value)}
              placeholder={t(`${P}.consignorPlaceholder`)}
            />
            <datalist id="consign-names">
              {consignors.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>
        </div>

        {store && !isLoading && products.length === 0 ? (
          <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            {t(`${P}.noProducts`)}{" "}
            <Link to="/add-product" className="font-medium text-primary underline">
              {t(`${P}.addProduct`)}
            </Link>
          </p>
        ) : (
          <ul className="space-y-3">
            {rows.map((row, index) => {
              const product = byId.get(row.productId);
              const margin = product ? Number(product.price) - Number(row.unitCost) : 0;
              const taken = rows.filter((r) => r.key !== row.key).map((r) => r.productId);
              return (
                <li key={row.key} className="rounded-lg border border-border p-3">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_6rem_9rem_2.5rem] sm:items-end">
                    <div className="col-span-2 flex min-w-0 flex-col gap-1.5 sm:col-span-1">
                      <label htmlFor={`consign-product-${row.key}`} className={labelClass}>
                        {t(`${P}.item`)}
                      </label>
                      <Combobox
                        id={`consign-product-${row.key}`}
                        disabled={!store}
                        loading={!!store && isLoading}
                        options={products
                          .filter((p) => !taken.includes(String(p.id)))
                          .map((p) => ({ value: String(p.id), label: p.nameProduct }))}
                        value={row.productId}
                        onChange={(value) => {
                          const cost = Number(byId.get(value)?.costPrice) || 0;
                          edit(row.key, { productId: value || "", unitCost: row.unitCost || cost });
                        }}
                        placeholder={t(`${P}.itemPlaceholder`)}
                        searchPlaceholder={t("common.search")}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`consign-qty-${row.key}`} className={labelClass}>
                        {t(`${P}.qtyIn`)}
                      </label>
                      <DecimalInput
                        id={`consign-qty-${row.key}`}
                        value={row.qty}
                        onChange={(qty) => edit(row.key, { qty: Number(qty) || 0 })}
                        placeholder="50"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`consign-cost-${row.key}`} className={labelClass}>
                        {t(`${P}.unitCost`)}
                      </label>
                      <CurrencyInput
                        id={`consign-cost-${row.key}`}
                        value={row.unitCost}
                        onChange={(unitCost) => edit(row.key, { unitCost })}
                        placeholder="1.500"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={rows.length === 1}
                      aria-label={t(`${P}.removeItem`, { number: index + 1 })}
                      onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}>
                      <Trash2 size={16} />
                    </Button>
                  </div>
                  {product && Number(row.unitCost) > 0 && (
                    <p
                      className={`mt-2 text-xs ${margin > 0 ? "text-muted-foreground" : "text-destructive"}`}>
                      {t(`${P}.margin`, {
                        price: formatRupiah(product.price),
                        margin: formatRupiah(margin)
                      })}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => setRows((prev) => [...prev, emptyRow()])}>
          <Plus size={14} /> {t(`${P}.addItem`)}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </fieldset>
    </Modal>
  );
};

ReceiveConsignmentModal.propTypes = {
  stores: PropTypes.arrayOf(PropTypes.object).isRequired,
  initialStore: PropTypes.string,
  consignors: PropTypes.arrayOf(PropTypes.string).isRequired,
  onClose: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired
};

export default ReceiveConsignmentModal;
