import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "react-query";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useCookies } from "react-cookie";
import { Save, X, Plus, Trash2, Package, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { transferStock } from "@/services/stock-transfer";
import { getAllProduct } from "@/services/product";
import { getAllIngredients } from "@/services/ingredient";
import { useStore } from "@/contexts/StoreContext";
import { Combobox } from "@/components/ui/combobox";
import { DatePicker } from "@/components/ui/date-picker";
import { Button } from "@/components/ui/button";
import { DecimalInput } from "@/components/ui/decimal-input";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from "@/components/ui/command";
import Modal from "@/components/organism/modal";
import { Loading } from "@/components/ui/loading";
import PageHeader from "@/components/ui/PageHeader";
import UserGuide from "@/components/organism/UserGuide";
import HorizontalScrollArea from "@/components/ui/HorizontalScrollArea";
import { useLocations } from "@/queries/useLocations";
import { FIELD_LIMITS } from "@/constants/fieldLimits";
import { useFormExit } from "@/hooks/useLeaveGuard";
import LoadErrorBanner from "@/components/ui/LoadErrorBanner";
import { useSingleStore } from "@/hooks/useSingleStore";
import { markSaved } from "@/lib/unsaved-changes-store";
import { formatQty } from "@/lib/format";
import { toQuantity } from "@/utils/quantity";
import { formatDateOnly } from "@/utils/dateOnly";

const PRODUCT_UNITS = ["pcs", "kg", "liter", "box"];
const EMPTY_ITEM = { itemKey: "", qty: 0, unit: "pcs", notes: "" };

// One list for the picker: what is cooked or bought (ingredients) next to
// ready-made products. A key says which of the two a line is.
const toChoices = (ingredients, products) => ({
  ingredients: ingredients.map((i) => {
    const baseUnit = i.baseUnit || i.unit || "pcs";
    return {
      key: `i${i.id}`,
      ingredientId: i.id,
      name: i.name,
      stock: toQuantity(i.stock),
      stockUnit: baseUnit,
      units: [...new Set([i.unit || baseUnit, baseUnit])],
      perUnit: { [i.unit]: Number(i.conversionFactor) || 1, [baseUnit]: 1 }
    };
  }),
  products: products.map((p) => ({
    key: `p${p.id}`,
    productId: p.id,
    name: p.nameProduct,
    barcode: p.barcode,
    stock: toQuantity(p.stock),
    stockUnit: "",
    units: PRODUCT_UNITS,
    perUnit: {}
  }))
});

// Quantity in the unit the stock is counted in (2 kg = 2.000 gram).
const inStockUnit = (choice, item) => Number(item.qty) * (choice.perUnit[item.unit] || 1);

const AddStockTransfer = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [cookie] = useCookies();
  const user = cookie?.user;

  const isSuperAdmin = user?.roleType === "super_admin";
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorModal, setErrorModal] = useState(false);
  const [modalMessage, setModalMessage] = useState("");
  const [cancelModal, setCancelModal] = useState(false);

  const transferSchema = z
    .object({
      fromStore: z.string().min(1, t("page.stockTransfer.add.validation.fromStoreRequired")),
      toStore: z.string().min(1, t("page.stockTransfer.add.validation.toStoreRequired")),
      transferredBy: z.string().optional(),
      reason: z.string().optional(),
      expectedArrival: z.date().nullable().optional(),
      notes: z.string().optional(),
      items: z
        .array(
          z.object({
            itemKey: z.string().min(1, t("page.stockTransfer.add.validation.productRequired")),
            qty: z.number().positive(t("page.stockTransfer.add.validation.qtyRequired")),
            unit: z.string().min(1),
            notes: z.string().optional()
          })
        )
        .min(1, t("page.stockTransfer.add.validation.minOneProduct"))
    })
    .superRefine((data, ctx) => {
      if (data.fromStore && data.toStore && data.fromStore === data.toStore) {
        ctx.addIssue({
          code: "custom",
          path: ["toStore"],
          message: t("page.stockTransfer.add.validation.differentStore")
        });
      }
    });

  const { activeStoreId } = useStore();
  const form = useForm({
    resolver: zodResolver(transferSchema),
    mode: "onChange",
    defaultValues: {
      fromStore: String((isSuperAdmin ? activeStoreId : user?.store) || ""),
      toStore: "",
      transferredBy: user?.name || "",
      reason: "",
      expectedArrival: null,
      notes: "",
      items: [EMPTY_ITEM]
    }
  });
  const { request: requestLeave, leave } = useFormExit(
    "/stock-transfer",
    () => setCancelModal(true),
    form
  );

  const {
    control,
    formState: { errors },
    handleSubmit,
    setValue,
    watch
  } = form;

  const { fields, append, remove } = useFieldArray({
    control,
    name: "items"
  });

  const watchedItems = watch("items");
  const fromStore = watch("fromStore");

  // One store: preselect it instead of asking for a choice with one answer.
  const singleStore = useSingleStore();
  useEffect(() => {
    if (singleStore && !fromStore) form.setValue("fromStore", String(singleStore.id));
  }, [singleStore, fromStore]);

  const { data: locData } = useLocations();
  const locations = locData?.data || locData?.locations || locData || [];
  const storeOptions = locations.map((l) => ({ value: String(l.id), label: l.name }));
  // A transfer moves stock between two stores; with one store there is no
  // destination, so the form says so instead of offering an empty choice.
  const singleStoreOnly = Array.isArray(locations) && locations.length === 1;

  const { data: prodData } = useQuery(
    ["products-for-transfer", fromStore],
    () => getAllProduct({ location: fromStore, status: "active" }),
    { enabled: !!fromStore }
  );
  const { data: ingredientData } = useQuery(
    ["ingredients-for-transfer", fromStore],
    () => getAllIngredients({ store: fromStore, limit: 1000, status: "active" }),
    { enabled: !!fromStore }
  );
  const choices = useMemo(
    () => toChoices(ingredientData?.data || [], prodData?.data || []),
    [ingredientData, prodData]
  );
  const choiceOf = (key) =>
    [...choices.ingredients, ...choices.products].find((choice) => choice.key === key);

  // The lists are scoped to `fromStore` (query keys above), so an
  // item already picked from the previous store no longer exists in the
  // new one's options — without this, the field silently kept holding an
  // id from the wrong store's inventory instead of forcing a fresh pick.
  useEffect(() => {
    fields.forEach((_, idx) => setValue(`items.${idx}.itemKey`, ""));
  }, [fromStore]);

  const addItem = () => append(EMPTY_ITEM);
  const removeItem = (idx) => {
    if (fields.length > 1) remove(idx);
  };

  // The same delivery sent again after a lost answer must not leave twice.
  const attempt = useRef({ body: "", key: "" });

  const onSubmit = async (data) => {
    const short = data.items.findIndex((item) => {
      const choice = choiceOf(item.itemKey);
      return choice && inStockUnit(choice, item) > choice.stock;
    });
    if (short >= 0) {
      form.setError(`items.${short}.qty`, {
        message: t("page.stockTransfer.add.validation.notEnough")
      });
      return;
    }
    const keys = data.items.map((item) => item.itemKey);
    const twice = keys.findIndex((key, i) => keys.indexOf(key) !== i);
    if (twice >= 0) {
      form.setError(`items.${twice}.itemKey`, {
        message: t("page.stockTransfer.add.validation.twice")
      });
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        fromStore: parseInt(data.fromStore),
        toStore: parseInt(data.toStore),
        notes: data.notes,
        reason: data.reason,
        expectedArrival: data.expectedArrival ? formatDateOnly(data.expectedArrival) : null,
        transferredBy: data.transferredBy,
        items: data.items.map((item) => {
          const { ingredientId, productId } = choiceOf(item.itemKey);
          return {
            ...(ingredientId ? { ingredientId } : { productId }),
            qty: item.qty,
            unit: item.unit,
            notes: item.notes
          };
        })
      };
      const body = JSON.stringify(payload);
      if (attempt.current.body !== body) attempt.current = { body, key: crypto.randomUUID() };
      await transferStock({ ...payload, idempotencyKey: attempt.current.key });
      // Saved: the way back to the list must not ask "Batalkan Perubahan?".
      markSaved();
      toast.success(t("page.stockTransfer.add.toast.success"), {
        description: t("page.stockTransfer.add.toast.successDesc")
      });
      queryClient.invalidateQueries(["stock-transfers"]);
      navigate("/stock-transfer");
    } catch (err) {
      setModalMessage(err?.response?.data?.message || err.message);
      setErrorModal(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
        <PageHeader
          breadcrumbs={[
            {
              label: t("page.stockTransfer.add.breadcrumb.dashboard"),
              href: "/dashboard-super-admin",
              i18nKey: "page.stockTransfer.add.breadcrumb.dashboard"
            },
            {
              label: t("page.stockTransfer.add.breadcrumb.list"),
              href: "/stock-transfer",
              i18nKey: "page.stockTransfer.add.breadcrumb.list"
            },
            { label: t("page.stockTransfer.add.breadcrumb.add") }
          ]}
          title={t("page.stockTransfer.add.title")}
          description={t("page.stockTransfer.add.subtitle")}
          onBack={requestLeave}
          dynamicInfo={false}>
          <UserGuide guideKey="add-stock-transfer" />
        </PageHeader>
        <LoadErrorBanner />
        {singleStoreOnly && (
          <div
            role="status"
            className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40 px-4 py-3">
            <p className="flex-1 text-sm text-amber-900 dark:text-amber-200">
              {t("page.stockTransfer.add.singleStore")}
            </p>
            {isSuperAdmin && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate("/add-location")}>
                {t("header.addStore")}
              </Button>
            )}
          </div>
        )}

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="bg-card p-6 rounded-xl border border-border space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {isSuperAdmin && (
              <div className="space-y-2">
                <Label htmlFor="stock-transfer-from">
                  {t("page.stockTransfer.add.form.fromStore")}{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <Controller
                  control={control}
                  name="fromStore"
                  render={({ field }) => (
                    <Combobox
                      id="stock-transfer-from"
                      options={storeOptions}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder={t("page.stockTransfer.add.form.selectStore")}
                      searchPlaceholder={t("common.search")}
                    />
                  )}
                />
                {errors.fromStore && (
                  <p className="text-xs text-destructive">{errors.fromStore.message}</p>
                )}
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="stock-transfer-to">
                {t("page.stockTransfer.add.form.toStore")}{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Controller
                control={control}
                name="toStore"
                render={({ field }) => (
                  <Combobox
                    id="stock-transfer-to"
                    options={storeOptions}
                    value={field.value}
                    onChange={field.onChange}
                    placeholder={t("page.stockTransfer.add.form.selectStore")}
                    searchPlaceholder={t("common.search")}
                  />
                )}
              />
              {errors.toStore && (
                <p className="text-xs text-destructive">{errors.toStore.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="add-stock-transfer-transferred-by">
              {t("page.stockTransfer.add.form.transferredBy")}
            </Label>
            <Input
              id="add-stock-transfer-transferred-by"
              {...form.register("transferredBy")}
              placeholder={t("page.stockTransfer.add.form.transferredByPlaceholder")}
              maxLength={FIELD_LIMITS.PERSON_NAME}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="add-stock-transfer-reason">
                {t("page.stockTransfer.add.form.reason")}
              </Label>
              <Input
                id="add-stock-transfer-reason"
                {...form.register("reason")}
                placeholder={t("page.stockTransfer.add.form.reasonPlaceholder")}
                maxLength={FIELD_LIMITS.SHORT_NOTE}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stock-transfer-arrival">
                {t("page.stockTransfer.add.form.expectedArrival")}
              </Label>
              <Controller
                control={control}
                name="expectedArrival"
                render={({ field }) => (
                  <DatePicker
                    id="stock-transfer-arrival"
                    date={field.value}
                    setDate={field.onChange}
                  />
                )}
              />
            </div>
          </div>

          <div className="space-y-3">
            <p className="leading-none text-base font-semibold">
              {t("page.stockTransfer.add.form.items")}
            </p>
            <HorizontalScrollArea className="border rounded-xl shadow-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50 border-b">
                    <th className="px-4 py-3 text-left font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                      {t("page.stockTransfer.add.table.product")}
                    </th>
                    <th className="px-4 py-3 text-right font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                      {t("page.stockTransfer.add.table.qty")}
                    </th>
                    <th className="px-4 py-3 text-center font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                      {t("page.stockTransfer.add.table.unit")}
                    </th>
                    <th className="px-4 py-3 text-left font-semibold text-muted-foreground text-xs uppercase tracking-wider">
                      {t("page.stockTransfer.add.table.notes")}
                    </th>
                    <th className="w-12 px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map((field, idx) => {
                    const item = (watchedItems || []).at(idx) || {};
                    const selected = choiceOf(item.itemKey);
                    const error = (errors?.items || []).at(idx);
                    return (
                      <tr
                        key={field.id}
                        className="border-b border-muted/10 last:border-b-0 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 min-w-[220px]">
                          <div className="flex items-center gap-2">
                            <Popover>
                              <PopoverTrigger asChild>
                                <button
                                  type="button"
                                  className="flex-1 flex items-center gap-2 h-9 px-3 rounded-lg border border-input bg-background text-xs hover:border-primary/50 transition-colors text-left">
                                  <Package
                                    size={14}
                                    className="shrink-0 text-muted-foreground/40"
                                  />
                                  {selected ? (
                                    <span className="flex-1 truncate font-medium">
                                      {selected.name}
                                    </span>
                                  ) : (
                                    <span className="flex-1 text-muted-foreground">
                                      {t("page.stockTransfer.add.table.selectProduct")}
                                    </span>
                                  )}
                                  <Search size={12} className="shrink-0 text-muted-foreground/30" />
                                </button>
                              </PopoverTrigger>
                              <PopoverContent align="start" side="bottom" className="p-0 w-[300px]">
                                <Command>
                                  <CommandInput placeholder={t("common.search")} />
                                  <CommandList>
                                    <CommandEmpty>
                                      {t(
                                        fromStore
                                          ? "page.stockTransfer.add.table.productNotFound"
                                          : "page.stockTransfer.add.table.pickStoreFirst"
                                      )}
                                    </CommandEmpty>
                                    {[
                                      ["ingredients", choices.ingredients],
                                      ["products", choices.products]
                                    ].map(
                                      ([group, list]) =>
                                        list.length > 0 && (
                                          <CommandGroup
                                            key={group}
                                            heading={t(`page.stockTransfer.add.table.${group}`)}>
                                            {list.map((choice) => (
                                              <CommandItem
                                                key={choice.key}
                                                value={`${choice.name} ${choice.key}`}
                                                onSelect={() => {
                                                  setValue(`items.${idx}.itemKey`, choice.key, {
                                                    shouldValidate: true
                                                  });
                                                  setValue(`items.${idx}.unit`, choice.units[0]);
                                                }}>
                                                <div className="flex items-center justify-between w-full gap-3">
                                                  <div className="flex flex-col min-w-0">
                                                    <span className="text-sm font-medium truncate">
                                                      {choice.name}
                                                    </span>
                                                    {choice.barcode && (
                                                      <span className="text-xs text-muted-foreground truncate">
                                                        {choice.barcode}
                                                      </span>
                                                    )}
                                                  </div>
                                                  <span className="shrink-0 text-xs text-muted-foreground bg-muted/50 px-2 py-0.5 rounded">
                                                    {t("page.stockTransfer.add.table.stock")}:{" "}
                                                    {formatQty(choice.stock)} {choice.stockUnit}
                                                  </span>
                                                </div>
                                              </CommandItem>
                                            ))}
                                          </CommandGroup>
                                        )
                                    )}
                                  </CommandList>
                                </Command>
                              </PopoverContent>
                            </Popover>
                            {selected && (
                              <span className="shrink-0 text-xs font-mono text-muted-foreground bg-muted/40 px-2 py-1 rounded-md border border-border/50">
                                {t("page.stockTransfer.add.table.stock")}:{" "}
                                {formatQty(selected.stock)} {selected.stockUnit}
                              </span>
                            )}
                          </div>
                          {error?.itemKey && (
                            <p className="text-xs text-destructive mt-1">{error.itemKey.message}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 w-[100px]">
                          <Controller
                            control={control}
                            name={`items.${idx}.qty`}
                            render={({ field: qtyField }) => (
                              <DecimalInput
                                aria-label={t("page.stockTransfer.add.table.qty")}
                                value={qtyField.value}
                                onChange={qtyField.onChange}
                                className="h-9 text-xs text-right"
                              />
                            )}
                          />
                          {error?.qty && (
                            <p className="text-xs text-destructive mt-1">{error.qty.message}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 w-[100px]">
                          <Controller
                            control={control}
                            name={`items.${idx}.unit`}
                            render={({ field: unitField }) => (
                              <Combobox
                                options={(selected?.units || PRODUCT_UNITS).map((unit) => ({
                                  value: unit,
                                  label: unit
                                }))}
                                value={unitField.value}
                                onChange={unitField.onChange}
                                placeholder="pcs"
                                searchPlaceholder={t("common.search")}
                              />
                            )}
                          />
                        </td>
                        <td className="px-4 py-3 min-w-[140px]">
                          <Input
                            {...form.register(`items.${idx}.notes`)}
                            aria-label={`${t("page.stockTransfer.add.table.notes")} ${idx + 1}`}
                            className="h-9 text-xs"
                            placeholder={t("page.stockTransfer.add.table.notesPlaceholder")}
                          />
                        </td>
                        <td className="px-4 py-3 text-center w-12">
                          <button
                            aria-label={t("common.delete")}
                            type="button"
                            disabled={fields.length <= 1}
                            onClick={() => removeItem(idx)}
                            className="p-1.5 rounded-lg text-muted-foreground/30 hover:text-destructive hover:bg-destructive/10 disabled:opacity-20 transition-colors">
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </HorizontalScrollArea>
            {errors.items?.root && (
              <p className="text-xs text-destructive">{errors.items.root.message}</p>
            )}
            {errors.items?.message && (
              <p className="text-xs text-destructive">{errors.items.message}</p>
            )}
            <Button type="button" variant="success" size="sm" onClick={addItem} className="gap-1.5">
              <Plus size={14} /> {t("page.stockTransfer.add.table.addItem")}
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="add-stock-transfer-notes">
              {t("page.stockTransfer.add.form.notes")}
            </Label>
            <Textarea
              id="add-stock-transfer-notes"
              rows={2}
              {...form.register("notes")}
              placeholder={t("page.stockTransfer.add.form.notesPlaceholder")}
              maxLength={FIELD_LIMITS.DESCRIPTION}
            />
          </div>

          <div className="form-actions">
            <Button
              type="button"
              variant="outline"
              onClick={requestLeave}
              className="w-full sm:w-auto justify-center">
              <X size={16} className="mr-1" /> {t("page.stockTransfer.add.cancel")}
            </Button>
            <Button
              variant="success"
              type="submit"
              disabled={isSubmitting || singleStoreOnly}
              disabledReason={isSubmitting ? undefined : t("page.stockTransfer.add.singleStore")}
              className="w-full sm:w-auto justify-center">
              <Save size={16} className="mr-1" />{" "}
              {isSubmitting ? t("page.stockTransfer.add.saving") : t("page.stockTransfer.add.save")}
            </Button>
          </div>
        </form>
        {isSubmitting && (
          <Loading fullscreen size="lg" label={t("page.stockTransfer.add.saving")} />
        )}
        <Modal
          type="confirm"
          open={cancelModal}
          onOpenChange={(o) => !o && setCancelModal(false)}
          title={t("modal.cancelTitle")}
          description={t("modal.cancelDescription")}
          confirmText={t("modal.yesCancel")}
          onConfirm={() => {
            setCancelModal(false);
            setTimeout(leave, 150);
          }}
        />
        <Modal
          type="error"
          open={errorModal}
          onOpenChange={setErrorModal}
          title={t("common.error")}
          description={modalMessage}
          onConfirm={() => setErrorModal(false)}
        />
      </div>
    </>
  );
};

export default AddStockTransfer;
