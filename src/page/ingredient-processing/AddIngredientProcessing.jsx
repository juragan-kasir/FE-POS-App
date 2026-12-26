import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useCookies } from "react-cookie";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Copy, Plus, Save, Trash2, TriangleAlert, X } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import LoadErrorBanner from "@/components/ui/LoadErrorBanner";
import Modal from "@/components/organism/modal";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import CurrencyInput from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDomDirtyTracking } from "@/hooks/useDomDirtyTracking";
import { useSingleStore } from "@/hooks/useSingleStore";
import { useLocations } from "@/queries/useLocations";
import { getAllIngredients } from "@/services/ingredient";
import {
  createIngredientProcessing,
  getIngredientProcessings
} from "@/services/ingredient-processing";
import { formatQty, formatRupiah, formatUnitCost } from "@/lib/format";
import { markSaved } from "@/lib/unsaved-changes-store";
import { formatDateOnly } from "@/utils/dateOnly";
import { largerUnit } from "@/lib/recipe-unit";
import {
  entryUnits,
  factorOf,
  findUsualYield,
  hasTwoUnits,
  previewProcessing,
  toBaseQty,
  yieldDifference
} from "@/utils/ingredientProcessing";
import NewIngredientDialog from "./NewIngredientDialog";

let rowKey = 0;
const row = (values = {}) => ({ key: (rowKey += 1), id: "", qty: "", unit: "", ...values });
const typed = (qty) => String(qty).replace(".", ",");
// Beyond this the count is more often a typing mistake than a good day.
const ODD_YIELD = 40;

const AddIngredientProcessing = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const formRef = useDomDirtyTracking();
  const [cookie] = useCookies();
  const isSuperAdmin = cookie?.user?.roleType === "super_admin";
  const singleStore = useSingleStore();
  const { data: locations } = useLocations("active", { enabled: isSuperAdmin });
  const [pickedStore, setPickedStore] = useState("");
  const store = pickedStore || (singleStore ? String(singleStore.id) : "");
  const ready = !isSuperAdmin || Boolean(store);

  const [date, setDate] = useState(new Date());
  const [inputs, setInputs] = useState(() => [row()]);
  const [outputs, setOutputs] = useState(() => [row({ rejectQty: "", weight: "" })]);
  const [extraCosts, setExtraCosts] = useState([]);
  const [notes, setNotes] = useState("");
  const [creatingFor, setCreatingFor] = useState(null);
  const [freeNames, setFreeNames] = useState(null);
  const [showErrors, setShowErrors] = useState(false);
  const idempotencyKey = useRef(
    globalThis.crypto?.randomUUID?.() || `olah-${Date.now()}-${Math.random()}`
  );

  const ingredientsKey = ["processing-ingredients", store];
  const { data: ingredientData, isLoading: loadingIngredients } = useQuery(
    ingredientsKey,
    () => getAllIngredients({ store: store || undefined, limit: 999, status: "active" }),
    { enabled: ready }
  );
  const ingredients = ingredientData?.data || [];
  const byId = new Map(ingredients.map((item) => [String(item.id), item]));
  const { data: history } = useQuery(
    ["ingredient-processings", "history", store],
    () => getIngredientProcessings({ store, limit: 1, status: "completed" }),
    { enabled: ready }
  );
  const last = history?.data?.[0];

  // Another outlet has its own ingredients.
  useEffect(() => {
    setInputs([row()]);
    setOutputs([row({ rejectQty: "", weight: "" })]);
  }, [store]);

  const inputRows = inputs.map((item) => ({ ...item, ingredient: byId.get(item.id) }));
  const outputRows = outputs.map((item) => ({ ...item, ingredient: byId.get(item.id) }));
  const preview = previewProcessing({ inputs: inputRows, outputs: outputRows, extraCosts });
  const usual = findUsualYield(
    history?.summary,
    inputRows[0].ingredient?.id,
    outputRows.map((item) => item.ingredient?.id)
  );
  const difference = yieldDifference(preview.yieldPerUnit, usual?.avgYield);

  const edit = (setRows) => (key, values) =>
    setRows((rows) => rows.map((item) => (item.key === key ? { ...item, ...values } : item)));
  const editInput = edit(setInputs);
  const editOutput = edit(setOutputs);
  const editCost = edit(setExtraCosts);
  const remove = (setRows, key) => setRows((rows) => rows.filter((item) => item.key !== key));

  const chosen = new Set([...inputs, ...outputs].map((item) => item.id).filter(Boolean));
  const optionsFor = (id) =>
    ingredients
      .filter((item) => String(item.id) === id || !chosen.has(String(item.id)))
      .map((item) => ({ value: String(item.id), label: item.name }));

  // Cost of one base unit, and of the larger unit people sell in.
  const unitCostText = (cost, unit) => `${formatUnitCost(cost)} / ${unit}`;
  const unitPicker = (kind, item, editRow) => {
    const id = `${kind}-unit-${item.key}`;
    const units = entryUnits(item.ingredient);
    const many = units.length > 1;
    return (
      <>
        <Label htmlFor={many ? id : undefined} className="text-xs">
          {t("page.ingredientProcessing.unit")}
        </Label>
        {many ? (
          <Combobox
            id={id}
            options={units.map(({ unit }) => ({ value: unit, label: unit }))}
            value={item.unit}
            onChange={(unit) => unit && editRow(item.key, { unit })}
          />
        ) : (
          <span className="flex h-10 items-center text-sm font-medium">
            {item.ingredient?.baseUnit || "-"}
          </span>
        )}
      </>
    );
  };

  const inBuyingUnit = (ingredient, qty) =>
    hasTwoUnits(ingredient)
      ? formatQty(Number(qty) / factorOf(ingredient), ingredient.unit)
      : formatQty(qty, ingredient.baseUnit);

  // Same materials as last time; what came out has to be counted again.
  const copyLast = () => {
    setInputs(
      last.inputs
        .filter((line) => byId.has(String(line.ingredientId)))
        .map((line) => {
          const ingredient = byId.get(String(line.ingredientId));
          const two = hasTwoUnits(ingredient);
          return row({
            id: String(line.ingredientId),
            unit: two ? ingredient.unit : ingredient.baseUnit,
            qty: typed(two ? line.qty / factorOf(ingredient) : line.qty)
          });
        })
        .concat(last.inputs.some((line) => byId.has(String(line.ingredientId))) ? [] : [row()])
    );
    setOutputs(
      last.outputs.map((line) =>
        row({
          id: byId.has(String(line.ingredientId)) ? String(line.ingredientId) : "",
          unit: byId.get(String(line.ingredientId))?.unit || "",
          rejectQty: "",
          weight: last.outputs.length > 1 ? typed(line.weight) : ""
        })
      )
    );
    setExtraCosts(last.extraCosts.map((cost) => row({ name: cost.name, amount: cost.amount })));
  };

  const inputError = (item, i) => {
    if (!item.ingredient) return t("page.ingredientProcessing.error.pick");
    if (preview.inputs[i].baseQty === null) return t("page.ingredientProcessing.error.qty");
    if (preview.inputs[i].short) {
      return t("page.ingredientProcessing.error.short", {
        stock: inBuyingUnit(item.ingredient, item.ingredient.stock)
      });
    }
    return "";
  };
  const countsWhole = (ingredient) => !["gram", "ml", "cm"].includes(ingredient?.baseUnit);
  const outputError = (item, i) => {
    if (!item.ingredient) return t("page.ingredientProcessing.error.pick");
    const { qty } = preview.outputs[i];
    if (!qty) return t("page.ingredientProcessing.error.qty");
    if (countsWhole(item.ingredient) && !Number.isInteger(qty)) {
      return t("page.ingredientProcessing.error.whole");
    }
    return "";
  };
  const costError = (item) =>
    item.name.trim() && Number(item.amount) > 0 ? "" : t("page.ingredientProcessing.error.cost");
  const invalid =
    inputRows.some(inputError) || outputRows.some(outputError) || extraCosts.some(costError);

  const mutation = useMutation(createIngredientProcessing, {
    onSuccess: (res) => {
      markSaved();
      toast.success(t("page.ingredientProcessing.saved"));
      queryClient.invalidateQueries(["ingredient-processings"]);
      queryClient.invalidateQueries(["processing-ingredients"]);
      queryClient.invalidateQueries(["ingredients-for-link"]);
      navigate(`/ingredient-processing/detail?id=${res.data.id}`);
    },
    onError: (error) => {
      const body = error?.response?.data;
      if (body?.code === "INGREDIENT_COST_MISSING") {
        setFreeNames(body.ingredients.map((item) => item.name).join(", "));
        return;
      }
      toast.error(body?.message || error.message);
      queryClient.invalidateQueries(["processing-ingredients"]);
    }
  });

  const submit = (allowMissingCost = false) =>
    mutation.mutate({
      ...(store ? { store: Number(store) } : {}),
      processDate: formatDateOnly(date),
      inputs: inputRows.map((item) => ({
        ingredientId: item.ingredient.id,
        qty: toBaseQty(item, item.ingredient)
      })),
      outputs: outputRows.map((item, i) => ({
        ingredientId: item.ingredient.id,
        qty: preview.outputs[i].qty,
        rejectQty: preview.outputs[i].rejectQty,
        weight: (outputs.length > 1 && Number(typed(item.weight).replace(",", "."))) || 1
      })),
      extraCosts: extraCosts.map(({ name, amount }) => ({ name: name.trim(), amount })),
      notes: notes.trim() || null,
      allowMissingCost,
      idempotencyKey: idempotencyKey.current
    });

  const onSubmit = (e) => {
    e.preventDefault();
    setShowErrors(true);
    if (!invalid && ready) submit();
  };

  const section = "bg-card p-5 rounded-xl border border-border space-y-4";
  const problem = (text) => text && <p className="text-xs text-destructive">{text}</p>;
  const removeButton = (setRows, key) => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("common.delete")}
      onClick={() => remove(setRows, key)}>
      <Trash2 size={16} />
    </Button>
  );
  const withUnit = (label, unit) => (unit ? `${label} (${unit})` : label);
  const qtyField = (item, field, label) => (
    <div className="space-y-1">
      <Label htmlFor={`output-${field}-${item.key}`} className="text-xs">
        {label}
      </Label>
      <Input
        id={`output-${field}-${item.key}`}
        inputMode="decimal"
        placeholder={field === "weight" ? "1" : "0"}
        value={item[field]}
        onChange={(e) => editOutput(item.key, { [field]: e.target.value.replace(/[^\d.,]/g, "") })}
      />
    </div>
  );
  const outputUnit = outputRows[0].ingredient?.baseUnit || t("page.ingredientProcessing.piece");

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: t("breadcrumb.home"), href: "/dashboard-super-admin" },
          { label: t("page.ingredientProcessing.title"), href: "/ingredient-processing" },
          { label: t("page.ingredientProcessing.add") }
        ]}
        title={t("page.ingredientProcessing.add")}
        description={t("page.ingredientProcessing.addDescription")}
        backLink="/ingredient-processing"
        dynamicInfo={false}>
        {last && ingredients.length > 0 && (
          <Button type="button" variant="outline" className="gap-2" onClick={copyLast}>
            <Copy size={16} /> {t("page.ingredientProcessing.copyLast")}
          </Button>
        )}
      </PageHeader>
      <LoadErrorBanner />

      <form ref={formRef} onSubmit={onSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-4">
            <div className={`${section} grid grid-cols-1 sm:grid-cols-2 gap-4 space-y-0`}>
              <div className="space-y-2">
                <Label htmlFor="processing-date">{t("page.ingredientProcessing.date")}</Label>
                <DatePicker
                  id="processing-date"
                  date={date}
                  setDate={(value) => setDate(value || new Date())}
                  disabledDates={(day) => day > new Date()}
                />
              </div>
              {isSuperAdmin && !singleStore && (
                <div className="space-y-2">
                  <Label htmlFor="processing-store">{t("page.ingredientProcessing.store")}</Label>
                  <Combobox
                    id="processing-store"
                    options={(locations?.data || []).map((item) => ({
                      value: String(item.id),
                      label: item.name
                    }))}
                    value={store}
                    onChange={(value) => setPickedStore(value || "")}
                    placeholder={t("page.ingredientProcessing.pickStore")}
                  />
                </div>
              )}
            </div>

            <section className={section}>
              <div>
                <h2 className="font-semibold">{t("page.ingredientProcessing.inputs")}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("page.ingredientProcessing.inputsHint")}
                </p>
              </div>
              {inputRows.map((item, i) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex flex-wrap sm:flex-nowrap items-end gap-2">
                    <div className="w-full sm:flex-1 min-w-0 space-y-1">
                      <Label htmlFor={`input-${item.key}`} className="text-xs">
                        {i === 0
                          ? t("page.ingredientProcessing.mainMaterial")
                          : t("page.ingredientProcessing.material")}
                      </Label>
                      <Combobox
                        id={`input-${item.key}`}
                        options={optionsFor(item.id)}
                        value={item.id}
                        loading={loadingIngredients}
                        disabled={!ready}
                        onChange={(id) =>
                          editInput(item.key, { id: id || "", unit: byId.get(id)?.unit || "" })
                        }
                        placeholder={t("page.ingredientProcessing.pick")}
                      />
                    </div>
                    <div className="w-28 space-y-1">
                      <Label htmlFor={`input-qty-${item.key}`} className="text-xs">
                        {t("page.ingredientProcessing.qty")}
                      </Label>
                      <Input
                        id={`input-qty-${item.key}`}
                        inputMode="decimal"
                        placeholder="0"
                        value={item.qty}
                        onChange={(e) => editInput(item.key, { qty: e.target.value })}
                      />
                    </div>
                    <div className="w-28 space-y-1">{unitPicker("input", item, editInput)}</div>
                    {inputs.length > 1 && removeButton(setInputs, item.key)}
                  </div>
                  {item.ingredient && (
                    <p className="text-xs text-muted-foreground">
                      {t("page.ingredientProcessing.stock", {
                        stock: inBuyingUnit(item.ingredient, item.ingredient.stock)
                      })}
                      {preview.inputs[i].unpriced
                        ? ` · ${t("page.ingredientProcessing.noPrice")}`
                        : preview.inputs[i].cost > 0 &&
                          ` · ${formatRupiah(preview.inputs[i].cost)}`}
                      {preview.inputs[i].stockAfter >= 0 &&
                        preview.inputs[i].baseQty > 0 &&
                        ` · ${t("page.ingredientProcessing.stockLeft", {
                          stock: inBuyingUnit(item.ingredient, preview.inputs[i].stockAfter)
                        })}`}
                    </p>
                  )}
                  {problem((showErrors || preview.inputs[i].short) && inputError(item, i))}
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                disabled={!ready}
                onClick={() => setInputs((rows) => [...rows, row()])}>
                <Plus size={14} /> {t("page.ingredientProcessing.addMaterial")}
              </Button>
            </section>

            <section className={section}>
              <div>
                <h2 className="font-semibold">{t("page.ingredientProcessing.outputs")}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("page.ingredientProcessing.outputsHint")}
                </p>
              </div>
              {outputRows.map((item, i) => (
                <div
                  key={item.key}
                  className={
                    outputs.length > 1
                      ? "space-y-2 rounded-lg border border-border p-3"
                      : "space-y-2"
                  }>
                  <div className="flex items-end gap-2">
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between">
                        <Label htmlFor={`output-${item.key}`} className="text-xs">
                          {t("page.ingredientProcessing.result")}
                        </Label>
                        <button
                          type="button"
                          className="text-xs font-medium text-primary hover:underline disabled:opacity-50"
                          disabled={!ready}
                          onClick={() => setCreatingFor(item.key)}>
                          + {t("page.ingredientProcessing.new.title")}
                        </button>
                      </div>
                      <Combobox
                        id={`output-${item.key}`}
                        options={optionsFor(item.id)}
                        value={item.id}
                        loading={loadingIngredients}
                        disabled={!ready}
                        onChange={(id) =>
                          editOutput(item.key, { id: id || "", unit: byId.get(id)?.unit || "" })
                        }
                        placeholder={t("page.ingredientProcessing.pick")}
                      />
                    </div>
                    {outputs.length > 1 && removeButton(setOutputs, item.key)}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 items-end gap-2">
                    {qtyField(item, "qty", t("page.ingredientProcessing.good"))}
                    <div className="space-y-1">{unitPicker("output", item, editOutput)}</div>
                    {qtyField(
                      item,
                      "rejectQty",
                      withUnit(t("page.ingredientProcessing.reject"), item.unit)
                    )}
                    {outputs.length > 1 &&
                      qtyField(
                        item,
                        "weight",
                        t("page.ingredientProcessing.weight", {
                          unit: item.ingredient?.baseUnit || t("page.ingredientProcessing.piece")
                        })
                      )}
                  </div>
                  {preview.outputs[i].qty > 0 && item.ingredient && (
                    <p className="text-xs text-muted-foreground">
                      {[
                        t("page.ingredientProcessing.stockBecomes", {
                          before: formatQty(item.ingredient.stock, item.ingredient.baseUnit),
                          after: formatQty(preview.outputs[i].stockAfter, item.ingredient.baseUnit)
                        }),
                        preview.outputs[i].cost > 0 &&
                          t("page.ingredientProcessing.carries", {
                            cost: formatRupiah(preview.outputs[i].cost)
                          }),
                        preview.outputs[i].rejectQty > 0 &&
                          t("page.ingredientProcessing.rejectShare", {
                            percent: formatQty(
                              Math.round(
                                (preview.outputs[i].rejectQty /
                                  (preview.outputs[i].qty + preview.outputs[i].rejectQty)) *
                                  1000
                              ) / 10
                            )
                          })
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  {problem(showErrors && outputError(item, i))}
                </div>
              ))}
              {outputs.length > 1 && (
                <p className="text-xs text-muted-foreground">
                  {t("page.ingredientProcessing.weightHint")}
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                disabled={!ready}
                onClick={() => setOutputs((rows) => [...rows, row({ rejectQty: "", weight: "" })])}>
                <Plus size={14} /> {t("page.ingredientProcessing.addResult")}
              </Button>
            </section>

            <section className={section}>
              <div>
                <h2 className="font-semibold">{t("page.ingredientProcessing.extra")}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("page.ingredientProcessing.extraHint")}
                </p>
              </div>
              {extraCosts.map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-start gap-2">
                    <div className="flex-1">
                      <Input
                        aria-label={t("page.ingredientProcessing.extraName")}
                        placeholder={t("page.ingredientProcessing.extraName")}
                        maxLength={50}
                        value={item.name}
                        onChange={(e) => editCost(item.key, { name: e.target.value })}
                      />
                    </div>
                    <div className="w-40 shrink-0">
                      <CurrencyInput
                        aria-label={t("page.ingredientProcessing.extraAmount")}
                        value={item.amount}
                        onChange={(amount) => editCost(item.key, { amount })}
                      />
                    </div>
                    {removeButton(setExtraCosts, item.key)}
                  </div>
                  {problem(showErrors && costError(item))}
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => setExtraCosts((rows) => [...rows, row({ name: "", amount: "" })])}>
                <Plus size={14} /> {t("page.ingredientProcessing.addExtra")}
              </Button>
              <div className="space-y-2">
                <Label htmlFor="processing-notes">{t("page.ingredientProcessing.notes")}</Label>
                <Textarea
                  id="processing-notes"
                  rows={2}
                  maxLength={500}
                  value={notes}
                  placeholder={t("page.ingredientProcessing.notesPlaceholder")}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </section>
          </div>

          <aside
            className={`${section} lg:sticky lg:top-20`}
            aria-label={t("page.ingredientProcessing.summary")}>
            <h2 className="font-semibold">{t("page.ingredientProcessing.summary")}</h2>
            <dl className="space-y-2 text-sm">
              {[
                [t("page.ingredientProcessing.materialCost"), formatRupiah(preview.materialCost)],
                [t("page.ingredientProcessing.extra"), formatRupiah(preview.extraCost)],
                [t("page.ingredientProcessing.totalCost"), formatRupiah(preview.totalCost)],
                [
                  t("page.ingredientProcessing.yield"),
                  preview.yieldPerUnit
                    ? `${formatQty(Math.round(preview.yieldPerUnit * 100) / 100, outputUnit)} / ${preview.mainUnit}`
                    : "-"
                ]
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium text-right">{value}</dd>
                </div>
              ))}
            </dl>
            {usual && (
              <p className="text-xs text-muted-foreground">
                {t("page.ingredientProcessing.usual", {
                  yield: formatQty(Math.round(usual.avgYield * 100) / 100, usual.outputUnit),
                  unit: usual.mainUnit,
                  runs: usual.runs
                })}
              </p>
            )}
            {difference !== null && Math.abs(difference) >= ODD_YIELD && (
              <p
                role="alert"
                className="flex gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
                <TriangleAlert size={16} className="shrink-0" />
                {t(
                  difference > 0
                    ? "page.ingredientProcessing.oddMore"
                    : "page.ingredientProcessing.oddLess",
                  { percent: Math.abs(difference) }
                )}
              </p>
            )}
            {outputRows.map((item, i) => (
              <div key={item.key} className="rounded-lg bg-primary/5 p-3">
                <p className="text-xs text-muted-foreground">
                  {t("page.ingredientProcessing.costPer", {
                    name: item.ingredient?.name || item.ingredient?.baseUnit || outputUnit
                  })}
                </p>
                <p className="text-2xl font-bold">
                  {preview.outputs[i].unitCost ? formatUnitCost(preview.outputs[i].unitCost) : "-"}
                  {preview.outputs[i].unitCost > 0 && (
                    <span className="text-sm font-medium text-muted-foreground">
                      {" "}
                      / {item.ingredient.baseUnit}
                    </span>
                  )}
                </p>
                {preview.outputs[i].unitCost > 0 && largerUnit(item.ingredient.baseUnit) && (
                  <p className="text-xs text-muted-foreground">
                    ={" "}
                    {unitCostText(
                      preview.outputs[i].unitCost * largerUnit(item.ingredient.baseUnit).factor,
                      largerUnit(item.ingredient.baseUnit).unit
                    )}
                  </p>
                )}
                {preview.outputs[i].averageCost !== preview.outputs[i].unitCost && (
                  <p className="text-xs text-muted-foreground">
                    {t("page.ingredientProcessing.mixed", {
                      stock: formatQty(item.ingredient.stock, item.ingredient.baseUnit),
                      cost: formatUnitCost(preview.outputs[i].averageCost)
                    })}
                  </p>
                )}
              </div>
            ))}
          </aside>
        </div>
        <div className="form-actions">
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            onClick={() => navigate("/ingredient-processing")}>
            <X size={16} /> {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            variant="success"
            className="gap-2"
            disabled={!ready || mutation.isLoading}>
            <Save size={16} />{" "}
            {mutation.isLoading ? t("common.ui.savingEllipsis") : t("common.save")}
          </Button>
        </div>
      </form>

      {creatingFor && (
        <NewIngredientDialog
          store={store}
          onClose={() => setCreatingFor(null)}
          onCreated={async (created) => {
            await queryClient.invalidateQueries(ingredientsKey);
            editOutput(creatingFor, { id: String(created.id), unit: created.unit || "" });
            setCreatingFor(null);
          }}
        />
      )}
      <Modal
        type="confirm"
        open={Boolean(freeNames)}
        onOpenChange={(open) => !open && setFreeNames(null)}
        title={t("page.ingredientProcessing.freeTitle")}
        description={t("page.ingredientProcessing.freeDescription", { names: freeNames })}
        confirmText={t("page.ingredientProcessing.freeConfirm")}
        onConfirm={() => {
          setFreeNames(null);
          submit(true);
        }}
      />
    </div>
  );
};

export default AddIngredientProcessing;
