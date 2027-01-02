import React, { useState, useMemo, useEffect, useRef, useId } from "react";
import { isReturnable } from "@/utils/paymentStatus";
import PropTypes from "prop-types";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Plus,
  Minus,
  Trash2,
  SearchX,
  Ban,
  Search,
  ShoppingBag,
  AlertTriangle,
  User
} from "lucide-react";
import { useCookies } from "react-cookie";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { defaultRestock } from "@/lib/return-restock";
import RestockChoice from "./RestockChoice";
import { Skeleton } from "@/components/ui/skeleton";
import EmptyState from "@/components/ui/EmptyState";
import { getOrderById, getOrdersByStore } from "@/services/order";
import { getAllSalesReturn, returnOrder } from "@/services/sales-return";
import { getAllTypePayment } from "@/services/type-payment";
import { getBatches } from "@/services/inventory";
import Modal from "@/components/organism/modal";
import PageHeader from "@/components/ui/PageHeader";
import { FieldError } from "@/components/ui/field-error";
import { useDomDirtyTracking } from "@/hooks/useDomDirtyTracking";
import { useUnsavedChangesGuard } from "@/contexts/UnsavedChangesContext";
import UserGuide from "@/components/organism/UserGuide";
import VoidOrderDialog from "@/components/organism/VoidOrderDialog";
import { isAdminRole } from "@/utils/role";
import { todayDateOnly } from "@/utils/dateOnly";
import { FIELD_LIMITS } from "@/constants/fieldLimits";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createdId } from "@/utils/createdRecord";
import LoadErrorBanner from "@/components/ui/LoadErrorBanner";
import { dateLocale } from "@/lib/locale";
import {
  earlierReturns,
  estimateRefund,
  normalizeRefundMethod,
  refundMethodLabel,
  ORIGINAL_REFUND_METHOD
} from "@/utils/salesReturnRefund";
import { formatRupiah, formatQty } from "@/lib/format";
import { cartItemCount, formatQuantity, parseQuantityInput, roundQty } from "@/utils/quantityPrice";

const reasonKeys = [
  "damaged",
  "defective",
  "expired",
  "notAsDescribed",
  "customerRequest",
  "qualityIssue",
  "wrongItem",
  "other"
];

// A typed quantity: 250 ml is one entry, not 250 clicks on +.
const ReturnQtyInput = ({ item, onCommit }) => {
  const { t } = useTranslation();
  const [text, setText] = useState(formatQuantity(item.qty));
  useEffect(() => setText(formatQuantity(item.qty)), [item.qty]);
  const commit = () => {
    // Whole quantities may be typed with a thousands dot ("1.250").
    const weighed = !Number.isInteger(item.maxQty);
    const parsed = parseQuantityInput(weighed ? text : text.replace(/\./g, ""), weighed);
    if (parsed === null || parsed <= 0 || parsed > item.maxQty) setText(formatQuantity(item.qty));
    if (parsed !== null && parsed > 0 && parsed !== item.qty) onCommit(parsed);
  };
  return (
    <Input
      value={text}
      inputMode="decimal"
      aria-label={t("page.salesReturn.create.qtyInput", { name: item.productName })}
      className="h-9 w-20 text-center font-semibold"
      onFocus={(e) => e.target.select()}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && commit()}
    />
  );
};

ReturnQtyInput.propTypes = {
  item: PropTypes.object.isRequired,
  onCommit: PropTypes.func.isRequired
};

const CreateSalesReturn = () => {
  const dirtyRef = useDomDirtyTracking();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [cookie] = useCookies();

  const orderId = searchParams.get("orderId");
  const userId = cookie?.user?.id;

  const [items, setItems] = useState([]);
  const [reason, setReason] = useState("");
  const [restockOverride, setRestockOverride] = useState(null);
  const [notes, setNotes] = useState("");
  const [refundMethod, setRefundMethod] = useState(ORIGINAL_REFUND_METHOD);
  const [confirmModal, setConfirmModal] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);

  // Items are picked with +/- buttons, which the DOM tracker (input/change
  // events) never sees, so leaving after picking items lost them without a
  // word. Report the selection itself as unsaved work: the router guard then
  // asks before Kembali, the breadcrumb, the sidebar or closing the tab.
  // A successful return clears it (every mutation success marks all clean).
  const { registerDirty } = useUnsavedChangesGuard();
  const selectionId = useId();
  const hasSelection = items.length > 0 || reason !== "" || notes.trim() !== "";
  const reasonKey =
    reasonKeys.find((key) => t(`page.salesReturn.create.reason.${key}`) === reason) || null;
  const restock = restockOverride ?? defaultRestock(reasonKey, items);
  useEffect(() => {
    registerDirty(selectionId, hasSelection);
    return () => registerDirty(selectionId, false);
  }, [registerDirty, selectionId, hasSelection]);

  const {
    data: orderData,
    isLoading: orderLoading,
    isError
  } = useQuery(["order-detail", orderId], () => getOrderById(orderId), {
    enabled: !!orderId,
    retry: false
  });

  const order = orderData?.data;
  const { data: returnsData } = useQuery(
    ["sales-returns", "order", orderId],
    () => getAllSalesReturn({ orderId, limit: 100 }),
    { enabled: !!orderId, retry: false }
  );
  const earlier = useMemo(() => earlierReturns(order, returnsData?.data), [order, returnsData]);
  const returnableQty = (orderItem) =>
    Math.max(
      0,
      roundQty(Number(orderItem.quantity) - (earlier.returnedQty.get(orderItem.id) || 0))
    );
  // DR-23 §G: a whole paid order is reversed by an elevated void (immediate
  // refund + full reversal), not by returning every line. order.void is an
  // admin capability (§J) — UX gate only; the server decides.
  const canVoidOrder =
    isAdminRole(cookie?.user) &&
    order?.paymentStatus === "paid" &&
    !["cancelled", "void"].includes(order?.status);

  const { data: batchData } = useQuery(
    ["sales-return-batches", order?.store],
    () => getBatches({ store: order?.store, status: "active" }),
    { enabled: !!order?.store }
  );

  const { data: paymentMethodsData } = useQuery(
    ["sales-return-payment-methods", order?.store],
    () => getAllTypePayment({ store: order?.store, status: "active", limit: 100 }),
    { enabled: !!order?.store, retry: false }
  );

  const paymentMethodOptions = useMemo(() => {
    const raw = paymentMethodsData?.data || paymentMethodsData || [];
    const list = Array.isArray(raw) ? raw : [];
    const fallback = [
      { value: "cash", label: t("page.salesReturn.method.cash") },
      { value: "debit", label: t("page.salesReturn.method.debit") },
      { value: "credit", label: t("page.salesReturn.method.credit") },
      { value: "e-wallet", label: t("page.salesReturn.method.ewallet") },
      { value: "other", label: t("page.salesReturn.method.other") }
    ];
    const storeOptions = list.map((pm) => ({
      value: normalizeRefundMethod(pm.type),
      label: pm.name
    }));
    const opts = storeOptions.length > 0 ? storeOptions : fallback;
    // G-02/G-01: the default refunds each part in the tender it was paid
    // with (BE splits it LIFO over the order's settlements). The header
    // method is NOT offered as a default any more: for a QR order it is only
    // the diner's declared intent ("Postpaid", "Split Bill").
    return [
      { value: ORIGINAL_REFUND_METHOD, label: refundMethodLabel(ORIGINAL_REFUND_METHOD, t) },
      ...opts
    ];
  }, [paymentMethodsData, order?.paymentMethod, t]);

  useEffect(() => {
    setRefundMethod(ORIGINAL_REFUND_METHOD);
  }, [order?.paymentMethod]);

  const todayStr = todayDateOnly();

  const productExpiry = useMemo(() => {
    // ponytail: Map — bebas object injection
    const map = new Map();
    (batchData?.data || []).forEach((b) => {
      const id = Number(b.product);
      const date = b.expiryDate;
      if (!id || !date) return;
      const existing = map.get(id);
      if (!existing || date < existing.expiryDate) {
        map.set(id, { expiryDate: date, expired: date < todayStr });
      }
    });
    return map;
  }, [batchData, todayStr]);

  const hasExpiredSelected = items.some((i) => productExpiry.get(Number(i.productId))?.expired);

  const { data: ordersData, isLoading: ordersLoading } = useQuery(
    ["paid-orders-picker"],
    () => getOrdersByStore({ paymentStatus: "paid", limit: 50 }),
    { enabled: !orderId, retry: false }
  );

  // Reused across retries of the SAME submission (e.g. a network drop
  // after the request already reached the server), so the server-side
  // idempotency check can recognize a resubmit instead of creating a
  // duplicate pending return. Cleared whenever the actual return content
  // changes, so a genuinely different draft never gets silently rejected
  // as a "payload mismatch" against a stale key from an earlier edit.
  const idempotencyKeyRef = useRef(null);
  useEffect(() => {
    idempotencyKeyRef.current = null;
  }, [items, reason, refundMethod, restock]);

  const mutation = useMutation(
    () => {
      if (!idempotencyKeyRef.current) {
        idempotencyKeyRef.current =
          (typeof crypto !== "undefined" && crypto.randomUUID?.()) ||
          `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }
      return returnOrder(orderId, {
        items,
        reason,
        returnedBy: userId,
        refundMethod,
        notes,
        restock,
        idempotencyKey: idempotencyKeyRef.current
      });
    },
    {
      onSuccess: (res) => {
        const id = createdId(res);
        toast.success(t("page.salesReturn.create.toast.success"), {
          action: id
            ? {
                label: t("common.viewDetail"),
                onClick: () => navigate(`/sales-return/detail?id=${id}`)
              }
            : undefined
        });
        queryClient.invalidateQueries(["sales-returns"]);
        idempotencyKeyRef.current = null;
        navigate("/sales-return");
      },
      onError: (err) => {
        const status = err?.response?.status;
        const message = err?.response?.data?.message;
        if (status === 409) {
          toast.error(message || t("page.salesReturn.create.toast.conflict"));
        } else {
          toast.error(message || t("page.salesReturn.create.toast.error"));
        }
      }
    }
  );

  const addItem = (orderItem) => {
    const existing = items.find((i) => i.orderItemId === orderItem.id);
    if (existing) {
      updateQty(orderItem.id, existing.qty + 1);
    } else {
      setItems([
        ...items,
        {
          orderItemId: orderItem.id,
          productId: orderItem.product,
          productName: orderItem.productName,
          maxQty: returnableQty(orderItem),
          qty: Math.min(1, returnableQty(orderItem)),
          price: orderItem.price,
          unitAmount: orderItem.totalPrice
            ? orderItem.totalPrice / orderItem.quantity
            : Number(orderItem.price) || 0,
          unit: orderItem.unit || "pcs",
          inventoryMode: orderItem.inventoryMode || null
        }
      ]);
    }
  };

  const updateQty = (orderItemId, newQty) => {
    if (newQty <= 0) {
      removeItem(orderItemId);
      return;
    }
    const item = items.find((i) => i.orderItemId === orderItemId);
    if (newQty > item.maxQty) {
      toast.error(t("page.salesReturn.create.maxQty", { max: formatQty(item.maxQty) }));
      return;
    }
    setItems(items.map((i) => (i.orderItemId === orderItemId ? { ...i, qty: newQty } : i)));
  };

  const removeItem = (orderItemId) => {
    setItems(items.filter((i) => i.orderItemId !== orderItemId));
  };

  const totalRefund = estimateRefund(items, order, earlier);

  // Submit stays clickable: a click with missing input names what is missing
  // under the field instead of leaving a silently disabled button.
  const [showErrors, setShowErrors] = useState(false);
  const formErrors = showErrors
    ? {
        items: items.length === 0 ? t("page.salesReturn.create.errors.itemsRequired") : undefined,
        reason:
          reason.trim() === "" ? t("page.salesReturn.create.errors.reasonRequired") : undefined
      }
    : {};
  const handleSubmitClick = () => {
    if (items.length > 0 && reason.trim() !== "") {
      setConfirmModal(true);
      return;
    }
    setShowErrors(true);
    const first =
      items.length === 0 ? "create-sales-return-items" : "create-sales-return-reason-label";
    const field = document.getElementById(first);
    field?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (field?.matches("select")) field.focus({ preventScroll: true });
  };

  if (!orderId) {
    return (
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            {
              label: t("breadcrumb.home"),
              href: "/dashboard-super-admin",
              i18nKey: "breadcrumb.home"
            },
            {
              label: t("page.salesReturn.list.title"),
              href: "/sales-return",
              i18nKey: "page.salesReturn.list.title"
            },
            { label: t("page.salesReturn.create.title") }
          ]}
          title={t("page.salesReturn.create.title")}
          description={t("page.salesReturn.create.subtitle")}
          backLink="/sales-return"
          dynamicInfo={false}>
          <UserGuide guideKey="create-sales-return" />
        </PageHeader>
        <LoadErrorBanner />

        <Card className="p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <ShoppingBag size={22} />
            </div>
            <div>
              <h2 className="text-lg font-semibold">
                {t("page.salesReturn.create.selectOrder.title")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("page.salesReturn.create.selectOrder.subtitle")}
              </p>
            </div>
          </div>

          <OrderPicker
            isLoading={ordersLoading}
            orders={ordersData?.data || []}
            onSelect={(o) => navigate(`/sales-return/create?orderId=${o.id}`)}
          />
        </Card>
      </div>
    );
  }

  if (isError || (!orderLoading && !order)) {
    return (
      <EmptyState
        icon={SearchX}
        title={t("page.salesReturn.create.orderNotFound.title")}
        description={t("page.salesReturn.create.orderNotFound.desc")}>
        <Button variant="outline" onClick={() => navigate("/sales-return")}>
          <ArrowLeft size={16} className="mr-2" /> {t("page.salesReturn.create.back")}
        </Button>
      </EmptyState>
    );
  }

  if (orderLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!isReturnable(order?.paymentStatus)) {
    return (
      <EmptyState
        icon={Ban}
        title={t("page.salesReturn.create.orderNotPaid.title")}
        description={t("page.salesReturn.create.orderNotPaid.desc")}>
        <Button variant="outline" onClick={() => navigate("/sales-return")}>
          <ArrowLeft size={16} className="mr-2" /> {t("page.salesReturn.create.back")}
        </Button>
      </EmptyState>
    );
  }

  return (
    <div ref={dirtyRef} className="space-y-6">
      <PageHeader
        breadcrumbs={[
          {
            label: t("breadcrumb.home"),
            href: "/dashboard-super-admin",
            i18nKey: "breadcrumb.home"
          },
          {
            label: t("page.salesReturn.list.title"),
            href: "/sales-return",
            i18nKey: "page.salesReturn.list.title"
          },
          { label: t("page.salesReturn.create.title") }
        ]}
        title={t("page.salesReturn.create.title")}
        description={`${t("page.salesReturn.create.orderLabel")}: ${order?.orderNumber} | ${t("page.salesReturn.create.customerLabel")}: ${order?.customerName || t("page.salesReturn.create.guest")}${order?.customerPhone ? ` · ${order.customerPhone}` : ""}`}
        backLink="/sales-return"
        dynamicInfo={false}>
        <UserGuide guideKey="create-sales-return" />
        {canVoidOrder && (
          <Button variant="danger" onClick={() => setVoidOpen(true)}>
            {t("page.voidOrder.action")}
          </Button>
        )}
      </PageHeader>

      {order && (
        <VoidOrderDialog
          open={voidOpen}
          onOpenChange={setVoidOpen}
          order={order}
          store={order.store}
          onVoided={() => {
            queryClient.invalidateQueries(["order-detail", orderId]);
            navigate("/sales-return/create");
          }}
        />
      )}

      {hasExpiredSelected && (
        <div className="bg-destructive/10 border border-destructive/30 text-destructive rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">{t("page.salesReturn.create.expiry.bannerTitle")}</p>
            <p className="text-sm">{t("page.salesReturn.create.expiry.banner")}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Available Items */}
          <Card id="create-sales-return-items" className="p-6">
            <h2 className="text-lg font-semibold mb-4">
              {t("page.salesReturn.create.section.selectItems")}
            </h2>
            <FieldError message={formErrors.items} className="-mt-2 mb-3" />
            <div className="space-y-3">
              {order?.items?.length > 0 ? (
                order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium">{item.productName}</p>
                      <p className="text-sm text-muted-foreground">
                        {t("page.salesReturn.create.available")}:{" "}
                        {formatQty(returnableQty(item), item.unit || "pcs")}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="success"
                      disabled={returnableQty(item) <= 0}
                      onClick={() => addItem(item)}>
                      <Plus size={16} className="mr-1" /> {t("page.salesReturn.create.add")}
                    </Button>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground">{t("page.salesReturn.create.noItems")}</p>
              )}
            </div>
          </Card>

          {/* Selected Items */}
          {items.length > 0 && (
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">
                {t("page.salesReturn.create.section.returnItems")}
              </h2>
              <div className="space-y-3">
                {items.map((item) => {
                  const itemTotal = Math.round(item.unitAmount * item.qty);
                  return (
                    <div
                      key={item.orderItemId}
                      className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium">{item.productName}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatRupiah(item.price)} × {formatQty(item.qty, item.unit)} ={" "}
                          {formatRupiah(itemTotal)}
                        </p>
                        {(() => {
                          const exp = productExpiry.get(Number(item.productId));
                          if (!exp) return null;
                          if (exp.expired) {
                            return (
                              <span className="inline-flex items-center gap-1 mt-1 text-xs font-medium text-destructive">
                                <AlertTriangle size={12} />
                                {t("page.salesReturn.create.expiry.expired")}
                              </span>
                            );
                          }
                          return (
                            <span className="block mt-1 text-xs text-muted-foreground">
                              {t("page.salesReturn.create.expiry.date", {
                                date: exp.expiryDate
                              })}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateQty(item.orderItemId, item.qty - 1)}>
                          <Minus size={14} />
                        </Button>
                        <ReturnQtyInput
                          item={item}
                          onCommit={(qty) => updateQty(item.orderItemId, qty)}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateQty(item.orderItemId, item.qty + 1)}
                          disabled={item.qty >= item.maxQty}>
                          <Plus size={14} />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateQty(item.orderItemId, item.maxQty)}
                          disabled={item.qty >= item.maxQty}>
                          {t("page.salesReturn.create.returnAll")}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="text-red-500"
                          onClick={() => removeItem(item.orderItemId)}>
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Summary */}
          <Card className="p-6">
            <h3 className="font-semibold mb-4">{t("page.salesReturn.create.summary.title")}</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {t("page.salesReturn.create.summary.items")}:
                </span>
                <span className="font-medium">{items.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {t("page.salesReturn.create.summary.totalQty")}:
                </span>
                <span className="font-medium">
                  {formatQty(cartItemCount(items.map((i) => ({ ...i, count: i.qty }))))}
                </span>
              </div>
              <div className="border-t pt-2 mt-2 flex justify-between">
                <span className="font-semibold">
                  {t("page.salesReturn.create.summary.refund")}:
                </span>
                <span className="font-semibold text-green-600">{formatRupiah(totalRefund)}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("page.salesReturn.create.summary.refundNote")}
              </p>
            </div>
          </Card>

          {/* Reason */}
          <Card className="p-6 space-y-3">
            <label htmlFor="create-sales-return-reason-label" className="text-sm font-semibold">
              {t("page.salesReturn.create.reasonLabel")} <span className="text-destructive">*</span>
            </label>
            <select
              id="create-sales-return-reason-label"
              aria-invalid={!!formErrors.reason}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm bg-background">
              <option value="">{t("page.salesReturn.create.reasonPlaceholder")}</option>
              {reasonKeys.map((k) => (
                <option key={k} value={t(`page.salesReturn.create.reason.${k}`)}>
                  {t(`page.salesReturn.create.reason.${k}`)}
                </option>
              ))}
            </select>
            <FieldError message={formErrors.reason} />
          </Card>

          <RestockChoice checked={restock} onChange={setRestockOverride} />

          {/* Refund Method */}
          <Card className="p-6 space-y-3">
            <label
              htmlFor="create-sales-return-refund-method-label"
              className="text-sm font-semibold">
              {t("page.salesReturn.create.refundMethodLabel")}{" "}
              <span className="text-destructive">*</span>
            </label>
            <select
              id="create-sales-return-refund-method-label"
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg text-sm bg-background">
              {paymentMethodOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              {t("page.salesReturn.create.refundMethodHint")}:{" "}
              {order?.paymentMethod
                ? paymentMethodOptions.find((o) => o.value === order.paymentMethod)?.label ||
                  order.paymentMethod
                : t("page.salesReturn.method.cash")}
            </p>
          </Card>

          {/* Notes */}
          <Card className="p-6 space-y-3">
            <label htmlFor="create-sales-return-notes-label" className="text-sm font-semibold">
              {t("page.salesReturn.create.notesLabel")}
            </label>
            <Textarea
              id="create-sales-return-notes-label"
              unstyled
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("page.salesReturn.create.notesPlaceholder")}
              className="w-full px-3 py-2 border rounded-lg text-sm min-h-24 resize-none bg-background"
              maxLength={FIELD_LIMITS.DESCRIPTION}
            />
          </Card>

          {/* Submit */}
          <div className="form-actions">
            <Button
              variant="success"
              onClick={handleSubmitClick}
              disabled={mutation.isLoading}
              className="flex-1"
              size="lg">
              {t("page.salesReturn.create.submit")}
            </Button>
          </div>
        </div>
      </div>

      <Modal
        type="confirm"
        open={confirmModal}
        onOpenChange={setConfirmModal}
        title={t("page.salesReturn.create.confirmTitle")}
        description={t("page.salesReturn.create.confirmDesc", {
          count: items.length,
          amount: totalRefund.toLocaleString("id-ID")
        })}
        confirmText={t("page.salesReturn.create.confirmButton")}
        onConfirm={() => {
          mutation.mutate();
          setConfirmModal(false);
        }}
        loading={mutation.isLoading}
      />
    </div>
  );
};

const OrderPicker = ({ isLoading, orders, onSelect }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) =>
      String(o.orderNumber || "")
        .toLowerCase()
        .includes(q)
    );
  }, [orders, query]);

  return (
    <div>
      <div className="group relative mb-4">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-emerald-600"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t("page.salesReturn.create.selectOrder.searchPlaceholder")}
          placeholder={t("page.salesReturn.create.selectOrder.searchPlaceholder")}
          className="w-full h-10 pl-9 pr-3 border rounded-lg text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-10">
          <p className="text-sm font-medium text-muted-foreground">
            {query
              ? t("page.salesReturn.create.selectOrder.empty")
              : t("page.salesReturn.create.selectOrder.noOrders")}
          </p>
          {!query && (
            <p className="text-xs text-muted-foreground mt-1">
              {t("page.salesReturn.create.selectOrder.noOrdersDesc")}
            </p>
          )}
        </div>
      ) : (
        <div className="divide-y divide-border border rounded-lg overflow-hidden">
          {filtered.map((o) => (
            <div
              key={o.id}
              className="flex items-center justify-between gap-3 p-3 hover:bg-muted/40 transition-colors">
              <div className="min-w-0">
                <p className="font-mono text-sm font-semibold text-primary">{o.orderNumber}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground truncate">
                  <User size={11} className="shrink-0 text-primary" />
                  <span className="truncate">
                    {o.customerName || t("page.salesReturn.create.guest")}
                    {o.customerPhone ? ` · ${o.customerPhone}` : ""}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {o.createdAt
                    ? new Date(o.createdAt).toLocaleDateString(dateLocale(), {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit"
                      })
                    : "-"}{" "}
                  · {o.items?.length || 0} {t("page.salesReturn.create.selectOrder.items")} ·{" "}
                  {formatRupiah(o.totalPrice)}
                </p>
              </div>
              <Button variant="success" size="sm" onClick={() => onSelect(o)}>
                {t("page.salesReturn.create.selectOrder.select")}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default CreateSalesReturn;
