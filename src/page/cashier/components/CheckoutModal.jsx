import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import PropTypes from "prop-types";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useCookies } from "react-cookie";
import {
  X,
  CreditCard,
  Banknote,
  Check,
  Receipt,
  Percent,
  Ticket,
  Users,
  Smartphone,
  Loader2,
  Wallet,
  Search,
  Plus
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { quoteOrder, createOrder, getOrderById } from "@/services/order";
import {
  checkoutAttempts,
  ATTEMPT_STATUS,
  classifyCreateError,
  beginLiveRequest,
  endLiveRequest,
  isRequestLive
} from "@/state/checkout-attempt";
import { getAllCustomer, addCustomer } from "@/services/customer";
import { getAllDiscount, lookupDiscountByCode } from "@/services/discount";
import { getAllMemberTier } from "@/services/member-tier";
import { useStorePaymentOptions } from "@/hooks/useStorePaymentOptions";
import { getMemberById } from "@/services/member";
import { useModuleOn } from "@/state/modules";
import { getTableAvailability, getTablesWithActiveOrders } from "@/services/table";
import {
  findPaymentOption,
  paymentTypeIdPayload,
  REFERENCE_REQUIRED_METHODS
} from "@/utils/payment";
import { safeGet } from "@/lib/safe-lookup";
import { buildOrderItemsPayload, parsePriceChangedError } from "@/utils/orderPayload";
import { useDebounce } from "@/hooks/useDebounce";
import MemberSearchModal from "@/components/MemberSearchModal";
import MemberEarnedPoints from "./MemberEarnedPoints";
import { toast } from "sonner";
import { dispatchDisplayEvent, DISPLAY_EVENT_TYPES } from "@/utils/customerDisplayBoard";
import { isRegisterRequiredError } from "@/state/registerRequired";
import { FIELD_LIMITS } from "@/constants/fieldLimits";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { quickCashAmounts } from "../quickCash";
import CheckoutOrderSummary from "./CheckoutOrderSummary";
import CheckoutOrderTypeSection from "./CheckoutOrderTypeSection";
import CheckoutPaymentMethods from "./CheckoutPaymentMethods";
import CheckoutCashSection from "./CheckoutCashSection";
import CheckoutDiscardDialog from "./CheckoutDiscardDialog";
import CheckoutAddCustomerDialog from "./CheckoutAddCustomerDialog";
import CheckoutFooter from "./CheckoutFooter";
import CheckoutQuoteStatus from "./CheckoutQuoteStatus";
import CheckoutReferenceField from "./CheckoutReferenceField";

// The customer/discount dropdowns render in a fixed-position portal anchored
// to their input's rect — always below it, with no bounds check. On a
// shorter viewport (tablet, small laptop) with the field scrolled down near
// the bottom of the screen, that pushes the list off-screen entirely. Flip
// it above the input whenever there isn't enough room below; 200px covers
// the list's own max-h-40 (160px) plus its border/padding.
const DROPDOWN_MAX_HEIGHT = 200;

const PAYMENT_KIND_ICONS = Object.freeze({
  cash: Banknote,
  ewallet: Smartphone,
  card: CreditCard,
  other: Wallet
});

const computeDropdownPos = (rect) => {
  if (!rect) return null;
  const spaceBelow = window.innerHeight - rect.bottom;
  const openUpward = spaceBelow < DROPDOWN_MAX_HEIGHT && rect.top > spaceBelow;
  return openUpward
    ? { bottom: window.innerHeight - rect.top + 4, left: rect.left, width: rect.width }
    : { top: rect.bottom + 4, left: rect.left, width: rect.width };
};

const CHECKOUT_TAB_CLASS =
  "mt-0 min-h-0 flex-1 space-y-5 overflow-y-auto p-4 data-[state=inactive]:hidden sm:px-6";

const CheckoutModal = ({
  items: propItems,
  store,
  cashierName,
  cashierId,
  onClose,
  onTableChange,
  onComplete,
  onApplyServerPrices,
  onBillSaved
}) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [cookie] = useCookies();
  // DR-23 §K: the counter-sale attempt — its idempotency key and the exact
  // payload it sent — lives in state/checkout-attempt.js, not in this
  // modal, so closing/reopening the modal (or reloading the tab) never
  // mints a new key while an earlier attempt's outcome is unknown. A new
  // key exists only after the previous attempt was resolved.
  const attempt = checkoutAttempts((s) => s.attempts[String(store ?? "")]) || null;
  useEffect(() => {
    if (store && !attempt) checkoutAttempts.getState().ensureAttempt(store);
  }, [store, attempt]);
  const idempotencyKey = attempt?.key;
  // An `in_flight` attempt with no request running in this page (e.g. the
  // tab was reloaded mid-request) has an unknown outcome — offer the
  // same-payload retry instead of an endless "still processing". A request
  // that IS running keeps `in_flight`, so no concurrent duplicate is sent.
  const attemptStatus =
    attempt?.status === ATTEMPT_STATUS.IN_FLIGHT && !isRequestLive(attempt.key)
      ? ATTEMPT_STATUS.UNKNOWN
      : attempt?.status || ATTEMPT_STATUS.DRAFT;
  const recordedOrder = attempt?.existingOrder || null;
  const [selectedPaymentKey, setSelectedPaymentKey] = useState("");
  // DR-23 §D (BA gap G-02): the reference of a non-cash payment (EDC
  // approval code, QRIS/e-wallet confirmation, transfer reference) or the
  // description of an "other" payment, as typed. Kept across a refusal and a
  // method change so the cashier corrects it instead of retyping.
  const [referenceInput, setReferenceInput] = useState("");
  // Set when the server refuses the sale for a missing (422
  // REFERENCE_REQUIRED) or reused (409 DUPLICATE_REFERENCE) reference.
  const [referenceRefused, setReferenceRefused] = useState(false);
  const [referenceDuplicate, setReferenceDuplicate] = useState(false);
  const [cashAmount, setCashAmount] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  // Phase 31 Batch 2 (PERF-1): debounce the dropdown text into the
  // server-side nameMember/search filters so typing narrows remotely
  // instead of pulling the whole list on every open.
  const debouncedCustomerSearch = useDebounce(customerSearch, 300);
  // DR-34: modul yang mati tidak menawarkan kontrolnya di pembayaran.
  const promoOn = useModuleOn("promo");
  const membershipOn = useModuleOn("membership");
  const tablesOn = useModuleOn("fnb.table");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [selectedDiscount, setSelectedDiscount] = useState(null);
  const [showDiscountDropdown, setShowDiscountDropdown] = useState(false);
  const [discountSearch, setDiscountSearch] = useState("");
  const debouncedDiscountSearch = useDebounce(discountSearch, 300);
  const [fullPayment, setFullPayment] = useState(false);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [selectedTier, setSelectedTier] = useState(null);
  const [promoCode, setPromoCode] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [redeemPoints, setRedeemPoints] = useState("");
  const [memberPoints, setMemberPoints] = useState(0);
  const [isMemberSearchOpen, setIsMemberSearchOpen] = useState(false);
  const [orderType, setOrderType] = useState("take-away");
  const [selectedTable, setSelectedTable] = useState(null);
  const [partySize, setPartySize] = useState("");
  const [qrisPending, setQrisPending] = useState(false);
  const [closeConfirmOpen, setCloseConfirmOpen] = useState(false);
  const [checkoutTab, setCheckoutTab] = useState("pay");
  const [pendingPayload, setPendingPayload] = useState(null);
  // D2: the checkout (quoted inputs + tender + table) a pending QRIS was
  // issued for. Confirmation is only valid while the checkout is unchanged.
  const [pendingCheckoutKey, setPendingCheckoutKey] = useState(null);
  // D2: a pending QRIS was invalidated by a checkout change; its QR may still
  // be on the customer display (no clear event exists) and is not payable.
  const [qrisInvalidated, setQrisInvalidated] = useState(false);
  const clearPendingQris = useCallback(() => {
    setQrisPending(false);
    setPendingPayload(null);
    setPendingCheckoutKey(null);
  }, []);
  // The customer-display protocol has no "cancel QRIS" event, so the old QR
  // stays visible there until replaced or auto-dismissed: tell the cashier
  // it is void and that a new QRIS must be started.
  const invalidatePendingQris = useCallback(() => {
    clearPendingQris();
    setQrisInvalidated(true);
    toast.error(
      t(
        "page.cashier.qris.invalidated",
        "QRIS dibatalkan karena checkout berubah. QR di layar pelanggan tidak berlaku — mulai QRIS lagi."
      )
    );
  }, [clearPendingQris, t]);
  // W3-4 (W3-2 contract): a 409 PRICE_CHANGED rejection blocks payment until
  // the cashier explicitly applies the server prices and reviews the total.
  const [priceChange, setPriceChange] = useState(null);
  // Checkout lines in the exact order they were last sent — the server's
  // mismatch `index` addresses this order.
  const submittedLinesRef = useRef([]);
  // P1 quote-stage PRICE_CHANGED: signature of the quote mismatch already
  // surfaced, so an identical 409 is never toasted or re-applied in a loop.
  const surfacedQuoteMismatchRef = useRef(null);
  // F-SMOKE-02: mutation.isLoading flips a tick after mutate() runs, too
  // late to stop several fireEvent-speed clicks in the same turn — mirrors
  // CollectPaymentModal's synchronous guard (set on the click that starts
  // the submission, cleared in onSettled regardless of outcome).
  const isSubmittingRef = useRef(false);
  // Set once the order is created; a finished checkout never voids its QRIS.
  const orderCompletedRef = useRef(false);
  const cashInputRef = useRef(null);
  const searchContainerRef = useRef(null);
  const discountSearchRef = useRef(null);
  const customerPortalRef = useRef(null);
  const discountPortalRef = useRef(null);
  const [customerDropdownPos, setCustomerDropdownPos] = useState({ top: 0, left: 0, width: 0 });
  const [discountDropdownPos, setDiscountDropdownPos] = useState({ top: 0, left: 0, width: 0 });

  const updateDropdownPos = useCallback(() => {
    const custPos = computeDropdownPos(searchContainerRef.current?.getBoundingClientRect());
    if (custPos) setCustomerDropdownPos(custPos);
    const discPos = computeDropdownPos(discountSearchRef.current?.getBoundingClientRect());
    if (discPos) setDiscountDropdownPos(discPos);
  }, []);

  const items = useMemo(() => {
    if (propItems && propItems.length > 0) {
      return propItems.map((item) => ({
        idProduct: item.id || item.ID || item.idProduct || item._id,
        nameProduct: item.nameProduct || item.name || "",
        price: Number(item.price) || 0,
        variantName: item.variantName || null,
        count: item.count || item.qty || 0,
        image: item.image || item.imageProduct || null,
        discount: Number(item.discountItem) || 0,
        totalPrice: Number(item.totalPrice) || 0,
        // W3-4 (K1/K3): carried through so the payload keeps overrides,
        // bundles, separate options/modifiers and the authoritative flag.
        cartKey: item.cartKey,
        priceOverridden: item.priceOverridden === true,
        priceAuthoritative: item.priceAuthoritative === true,
        isBundle: item.isBundle === true,
        bundleId: item.bundleId,
        selectedOptions: item.selectedOptions,
        selectedModifiers: item.selectedModifiers
      }));
    }
    return [];
  }, [propItems]);

  const { data: customersData } = useQuery(
    ["customers", store, debouncedCustomerSearch],
    () =>
      getAllCustomer({
        page: 1,
        limit: 50,
        store,
        ...(debouncedCustomerSearch ? { nameMember: debouncedCustomerSearch } : {})
      }),
    { enabled: !!store && membershipOn }
  );
  const { data: discountsData } = useQuery(
    ["discounts-active", store, debouncedDiscountSearch],
    () =>
      getAllDiscount({
        page: 1,
        limit: 50,
        location: store,
        status: "active",
        ...(debouncedDiscountSearch ? { search: debouncedDiscountSearch } : {})
      }),
    { enabled: !!store && promoOn }
  );
  const { data: tiersData } = useQuery(
    ["member-tiers-active"],
    () => getAllMemberTier({ status: "active" }),
    { enabled: membershipOn }
  );
  const storePaymentOptions = useStorePaymentOptions(store);
  const paymentMethods = useMemo(
    () =>
      storePaymentOptions.map((option) => ({
        ...option,
        icon: safeGet(PAYMENT_KIND_ICONS, option.kind, Wallet),
        color: "from-primary to-primary/70"
      })),
    [storePaymentOptions]
  );
  const selectedPaymentOption = findPaymentOption(paymentMethods, selectedPaymentKey);
  const paymentMethod = selectedPaymentOption?.type || "";
  const { data: tablesData, isLoading: tablesLoading } = useQuery(
    ["table-availability", store],
    () => getTableAvailability({ location: store }),
    { enabled: !!store, staleTime: 0, refetchOnMount: true }
  );
  // table.status (above) is the source of truth for physical occupancy: both
  // POS dine-in and QR orders mark their table "occupied" when created, and a
  // POS visit stays occupied until staff "Set Available" it. On top of that,
  // a table with an active (pending..served) QR order is still treated as
  // occupied even if its status says available (e.g. it was released by hand
  // while that QR order was still open). POS orders are deliberately ignored
  // here — their kitchen status says nothing about whether the diners left.
  const {
    data: activeOrdersData,
    isLoading: activeOrdersLoading,
    isFetching: activeOrdersFetching,
    isError: activeOrdersError
  } = useQuery(
    ["table-active-orders", store],
    () => getTablesWithActiveOrders({ location: store }),
    { enabled: !!store, staleTime: 0, refetchOnMount: true }
  );
  const tableIdsWithActiveOrders = useMemo(() => {
    const list = Array.isArray(activeOrdersData?.data) ? activeOrdersData.data : [];
    return new Set(
      list
        .filter((t) => Array.isArray(t.orders) && t.orders.some((o) => o?.source === "qr"))
        .map((t) => t.id)
    );
  }, [activeOrdersData]);
  const allTables = useMemo(() => tablesData?.data?.tables || [], [tablesData]);
  const partySizeNum = Number(partySize) || 0;
  const occupancyLoading = tablesLoading || activeOrdersLoading || activeOrdersFetching;
  const occupancyError = !!activeOrdersError;
  // Fail closed: until occupancy is known (and unless it errored) no table is
  // offered as safely available for a new order.
  const canResolveTableSafety = !occupancyLoading && !occupancyError;
  const availableTables = useMemo(
    () =>
      allTables.filter(
        (t) =>
          t.status === "available" &&
          !tableIdsWithActiveOrders.has(t.id) &&
          (partySizeNum === 0 || Number(t.capacity) >= partySizeNum)
      ),
    [allTables, tableIdsWithActiveOrders, partySizeNum]
  );

  const isQrisPayment = paymentMethod === "e-wallet" || paymentMethod === "qris";
  const hasOrderDiscount =
    Boolean(selectedDiscount) || promoCode.trim() !== "" || Number(redeemPoints) > 0;
  const canSaveOpenBill =
    typeof onBillSaved === "function" &&
    orderType === "dine-in" &&
    Boolean(selectedTable) &&
    !qrisPending;

  useEffect(() => {
    onTableChange?.(selectedTable);
  }, [selectedTable, onTableChange]);

  useEffect(() => {
    if (partySize && !selectedTable) {
      setSelectedTable(null);
    }
  }, [partySize, selectedTable]);
  const selectedTableStillFits =
    !selectedTable ||
    !partySizeNum ||
    !selectedTable.capacity ||
    Number(selectedTable.capacity) >= partySizeNum;

  useEffect(() => {
    if (selectedTable && !selectedTableStillFits) setSelectedTable(null);
  }, [selectedTableStillFits, selectedTable]);

  const customerId = selectedCustomer?.id || selectedCustomer?._id;
  const { data: memberData } = useQuery(
    ["member-points", customerId],
    () => getMemberById({ id: customerId }),
    { enabled: !!customerId, retry: false }
  );

  const customers = useMemo(() => {
    const data = customersData?.data || customersData || [];
    const list = Array.isArray(data) ? data : [];
    // ponytail: filter active only client-side; BE doesn't support status filter
    return list.filter((c) => {
      const s = (c.status || "").toString().toLowerCase();
      return !s || s === "active" || s === "true";
    });
  }, [customersData]);

  const discounts = useMemo(() => {
    const data = discountsData?.data || discountsData || [];
    return Array.isArray(data) ? data : [];
  }, [discountsData]);

  const memberTiers = useMemo(() => {
    const data = tiersData?.data || tiersData?.tiers || [];
    return Array.isArray(data) ? data : [];
  }, [tiersData]);

  // Cash selected (preselected or clicked) → the amount field is next.
  useEffect(() => {
    if (paymentMethod === "cash") cashInputRef.current?.focus();
  }, [paymentMethod]);

  const matchedTier = useMemo(() => {
    if (!memberPoints || memberTiers.length === 0) return null;
    const active = memberTiers.filter((t) => t.status === "active");
    const exact = active.find((t) => memberPoints >= t.minPoints && memberPoints <= t.maxPoints);
    if (exact) return exact;
    // ponytail: no exact range match; pick highest tier whose minPoints we meet
    return (
      active
        .filter((t) => t.minPoints <= memberPoints)
        .sort((a, b) => b.minPoints - a.minPoints)[0] || null
    );
  }, [memberPoints, memberTiers]);
  // DR-11 / DR-17 (one backend resolver; displayed = charged): every total
  // on this screen is the server's quote for the exact pricing inputs that
  // /order/create will receive — discounts, tier, campaign, points and tax
  // are never re-derived here. Payment is offered only against a quote for
  // the CURRENT inputs, so cash change is reconciled with what is charged.
  const quoteInputs = useMemo(
    () => ({
      store,
      customerId: selectedCustomer?.id || selectedCustomer?._id || null,
      discountId: selectedDiscount?.id || selectedDiscount?._id || null,
      promoCode: promoCode.trim() || undefined,
      redeemedPoints: Number(redeemPoints) || 0,
      items: buildOrderItemsPayload(items)
    }),
    [store, selectedCustomer, selectedDiscount, promoCode, redeemPoints, items]
  );
  const quoteKey = JSON.stringify(quoteInputs);
  // D2: everything a QRIS confirmation commits to besides the cashier — the
  // quoted pricing inputs (tax, discount, promo, member, points, lines and
  // prices) plus tender and table. Same fields handleSubmit puts in the order.
  const checkoutKey = JSON.stringify({
    quote: quoteKey,
    paymentMethod: paymentMethod || null,
    tableId: orderType === "dine-in" ? selectedTable?.id || null : null,
    totalCovers: orderType === "dine-in" ? partySizeNum : 0
  });
  // D2: a pending QRIS is void as soon as its checkout changes — the stored
  // payload must never be confirmed against a different quote.
  // Not after the sale went through: the parent resets the cart (zustand,
  // flushed synchronously) before its batched close unmounts this modal, so
  // one render sees an empty cart with the QRIS still pending — that is the
  // completed sale, not a checkout change.
  useEffect(() => {
    if (orderCompletedRef.current) return;
    if (qrisPending && pendingCheckoutKey !== checkoutKey) invalidatePendingQris();
  }, [qrisPending, pendingCheckoutKey, checkoutKey, invalidatePendingQris]);
  const debouncedQuoteKey = useDebounce(quoteKey, 300);
  const {
    data: quoteData,
    isFetching: quoteFetching,
    isError: quoteFailed,
    error: quoteError,
    refetch: refetchQuote
  } = useQuery(
    ["checkout-quote", debouncedQuoteKey],
    () => quoteOrder(JSON.parse(debouncedQuoteKey)),
    {
      enabled: items.length > 0 && !!store,
      keepPreviousData: true,
      retry: false,
      refetchOnWindowFocus: false
    }
  );
  const quote = quoteFailed ? null : quoteData?.data || null;
  const quoteCurrent = Boolean(quote) && !quoteFetching && debouncedQuoteKey === quoteKey;
  const quoteErrorMessage =
    quoteError?.response?.data?.error ||
    quoteError?.response?.data?.message ||
    t("page.cashier.quote.failed");
  // P1 (quote-stage PRICE_CHANGED): POST /order/quote enforces the same
  // W3-2 contract as create — a 409 PRICE_CHANGED carries the fresh catalog
  // prices for the exact lines the quote sent. A generic retry would resend
  // the same stale expectedPrice lines and fail again, so a strict-contract
  // match is routed into the existing apply-prices flow (same state, panel
  // and toast as the create stage). Anything else — network failure, other
  // 409s, other quote errors — keeps the generic fail-closed alert below.
  // D1: the mismatch identity comes from the 409 contract only (line index,
  // expected and current price) — not from the cart — so the same error seen
  // again across re-renders is never re-surfaced, while a NEW mismatch (e.g.
  // the price moved again after an applied change) always is.
  useEffect(() => {
    if (!quoteFailed || !quoteError) return;
    const parsed = parsePriceChangedError(quoteError, items);
    if (!parsed) return;
    const signature = JSON.stringify(
      parsed.items.map(({ index, expectedPrice, currentPrice }) => [
        index,
        expectedPrice,
        currentPrice
      ])
    );
    if (surfacedQuoteMismatchRef.current === signature) return;
    surfacedQuoteMismatchRef.current = signature;
    setPriceChange({ ...parsed, applied: false });
    // A pending QR/e-wallet confirmation was built from stale prices; drop
    // it so the old expectedPrice can never be re-sent.
    // D2: its QR may still be on the customer display — flag it as void,
    // as the create-stage PRICE_CHANGED does (one "Prices changed" toast).
    if (qrisPending) setQrisInvalidated(true);
    clearPendingQris();
    // Refresh the catalog so items added afterwards use the new prices.
    queryClient.invalidateQueries(["products-outlet", store]);
    queryClient.invalidateQueries(["recipe-availability", store]);
    toast.error(t("page.cashier.priceChanged.title", "Prices changed"));
  }, [quoteFailed, quoteError, items, qrisPending, clearPendingQris, queryClient, store, t]);
  // A fresh valid quote means the current inputs are priced — a later,
  // different mismatch may surface again.
  useEffect(() => {
    if (quote && !quoteFetching) surfacedQuoteMismatchRef.current = null;
  }, [quote, quoteFetching]);
  const quotedSubtotal = quote ? Number(quote.subTotal) || 0 : 0;
  const pointsDiscount = quote ? Number(quote.pointDiscountAmount) || 0 : 0;
  const orderDiscount = quote
    ? Math.max(0, (Number(quote.discountAmount) || 0) - pointsDiscount)
    : 0;
  const taxAmount = quote ? Number(quote.taxAmount) || 0 : 0;
  // Final payable after every discount and redeemed point (server total).
  const total = quote ? Number(quote.totalPrice) || 0 : 0;
  const remainingTotal = total;
  // A sale fully covered by points takes no tender, so no reference.
  const needsReference = remainingTotal > 0 && REFERENCE_REQUIRED_METHODS.includes(paymentMethod);
  const isOtherMethod = paymentMethod === "other";
  const referenceTrimmed = referenceInput.trim();
  // UX only — the server re-checks (422 REFERENCE_REQUIRED).
  const referenceReady = !needsReference || referenceTrimmed !== "";
  // The server clamps the order discount to the subtotal; points beyond
  // what is left after the order discount buy nothing.
  const redeemCeiling = Math.max(0, quotedSubtotal - orderDiscount);
  const cashAmountNum = parseFloat(cashAmount) || 0;
  const change = Math.max(0, cashAmountNum - remainingTotal);

  const applyFullPayment = useCallback(() => {
    setFullPayment(true);
    setCashAmount(String(Math.ceil(total / 1000) * 1000));
  }, [total]);

  const handleDiscountSelect = useCallback((disc) => {
    setSelectedDiscount(disc);
    setDiscountSearch(disc.nameDiscount || disc.name || disc.discountName || "");
    setShowDiscountDropdown(false);
  }, []);

  const clearDiscount = useCallback(() => {
    setSelectedDiscount(null);
    setPromoCode("");
    setDiscountSearch("");
  }, []);

  const handleApplyPromoCode = useCallback(async () => {
    if (!promoCode.trim()) return;
    setPromoLoading(true);
    try {
      const res = await lookupDiscountByCode(promoCode.trim().toUpperCase(), store);
      const disc = res?.data || res;
      if (disc?.id || disc?._id) {
        setSelectedDiscount(disc);
        toast.success(t("page.cashier.promoApplied"));
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || t("page.cashier.promoInvalid"));
    } finally {
      setPromoLoading(false);
    }
  }, [promoCode, store, t]);

  const filteredCustomers = useMemo(() => {
    if (!customerSearch) return customers;
    const q = customerSearch.toLowerCase();
    return customers.filter(
      (c) =>
        (c.name || c.Name || "").toLowerCase().includes(q) ||
        (c.phone || c.Phone || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const filteredDiscounts = useMemo(() => {
    if (!discountSearch) return discounts;
    const q = discountSearch.toLowerCase();
    return discounts.filter((d) =>
      (d.nameDiscount || d.name || d.discountName || "").toLowerCase().includes(q)
    );
  }, [discounts, discountSearch]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target) &&
        !customerPortalRef.current?.contains(e.target)
      ) {
        setShowCustomerDropdown(false);
      }
      if (
        discountSearchRef.current &&
        !discountSearchRef.current.contains(e.target) &&
        !discountPortalRef.current?.contains(e.target)
      ) {
        setShowDiscountDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!showCustomerDropdown && !showDiscountDropdown) return;
    const updatePos = () => {
      const custPos = computeDropdownPos(searchContainerRef.current?.getBoundingClientRect());
      if (custPos) setCustomerDropdownPos(custPos);
      const discPos = computeDropdownPos(discountSearchRef.current?.getBoundingClientRect());
      if (discPos) setDiscountDropdownPos(discPos);
    };
    window.addEventListener("scroll", updatePos, true);
    window.addEventListener("resize", updatePos);
    return () => {
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [showCustomerDropdown, showDiscountDropdown]);

  useEffect(() => {
    if (customerId) {
      const pts = memberData?.data?.totalPoints || memberData?.totalPoints || 0;
      setMemberPoints(Number(pts));
      setRedeemPoints("");
    } else {
      setMemberPoints(0);
      setRedeemPoints("");
    }
  }, [customerId, memberData]);

  // The attempt's lifecycle is recorded here, around the request itself, so
  // it is correct even when this modal unmounts before the response lands.
  const sendAttempt = useCallback(
    async (payload) => {
      const attempts = checkoutAttempts.getState();
      const before = attempts.attempts[String(store ?? "")]?.status;
      attempts.markInFlight(store, payload);
      beginLiveRequest(payload.idempotencyKey);
      try {
        const res = await createOrder(payload);
        const order = res?.data || res;
        attempts.markRecorded(store, {
          id: order?.id,
          orderNumber: order?.orderNumber || null,
          totalPrice: Number(order?.totalPrice),
          paymentStatus: order?.paymentStatus || null
        });
        return res;
      } catch (err) {
        const outcome = classifyCreateError(err);
        if (outcome.kind === "unknown") attempts.markUnknown(store);
        else if (outcome.kind === "unconfirmed") {
          attempts.markUnknown(store, {
            reason: "unconfirmed",
            serverMessage: outcome.serverMessage
          });
        } else if (outcome.kind === "conflict") attempts.markConflict(store, outcome.existingOrder);
        else if (
          outcome.kind === "auth" &&
          [ATTEMPT_STATUS.UNKNOWN, ATTEMPT_STATUS.CONFLICT].includes(before)
        ) {
          // 401/403 says nothing about the earlier request — keep it open.
          attempts.update(store, { status: before });
        } else attempts.markRefused(store);
        err.attemptOutcome = outcome;
        throw err;
      } finally {
        endLiveRequest(payload.idempotencyKey);
      }
    },
    [store]
  );

  const mutation = useMutation({
    mutationFn: sendAttempt,
    onSuccess: (res, variables) => {
      orderCompletedRef.current = true;
      clearPendingQris();
      toast.success(t("page.cashier.transactionSuccess"));
      const order = res?.data || res;
      checkoutAttempts.getState().resolve(store);
      queryClient.invalidateQueries(["products-outlet", store]);
      queryClient.invalidateQueries(["recipe-availability", store]);
      queryClient.invalidateQueries(["categories-cashier", store]);
      queryClient.invalidateQueries(["products"]);
      onComplete({
        ...order,
        subtotal: order.subTotal,
        total: order.totalPrice,
        grandTotal: order.totalPrice,
        // F9-01: the backend recomputes prices/total server-side and
        // ignores whatever the client submitted — reconciling changeAmount
        // against the client's pre-submit `variables.changeAmount` (computed
        // against the client's own, possibly stale, total) could show cash
        // change that doesn't match what was actually charged. Always
        // derive it from the server-authoritative `order.totalPrice`.
        cashAmount: variables.paymentMethod === "cash" ? variables.cashAmount : order.totalPrice,
        changeAmount:
          variables.paymentMethod === "cash"
            ? Math.max(0, Number(variables.cashAmount || 0) - Number(order.totalPrice || 0))
            : 0,
        items: (order.items || []).map((item) => ({
          ...item,
          nameProduct: item.productName,
          count: item.quantity
        })),
        customer: selectedCustomer
          ? {
              name: selectedCustomer.name || selectedCustomer.Name,
              memberTier: matchedTier?.name || "",
              memberPoints: Number(
                selectedCustomer.totalPoints ||
                  selectedCustomer.TotalPoints ||
                  memberData?.data?.totalPoints ||
                  0
              )
            }
          : null
      });
    },
    onError: (err, variables) => {
      const outcome = err?.attemptOutcome || classifyCreateError(err);
      // No open register: refused before anything was written; the app-wide
      // RegisterRequiredDialog explains it and links to opening one. A
      // pending QRIS confirmation is kept — the customer may already have paid.
      if (isRegisterRequiredError(err)) return;
      // DR-23 §K: the sale may already be recorded — never invite a fresh
      // sale here; the attempt panel offers the same-payload retry.
      if (outcome.kind === "unknown") {
        clearPendingQris();
        toast.error(t("page.cashier.attempt.unknownToast"));
        return;
      }
      if (outcome.kind === "conflict") {
        clearPendingQris();
        toast.error(t("page.cashier.attempt.conflictToast"));
        return;
      }
      // A 409 that neither proves a recorded sale nor guarantees no write:
      // neutral wording, attempt kept (see classifyCreateError).
      if (outcome.kind === "unconfirmed") {
        clearPendingQris();
        toast.error(t("page.cashier.attempt.unconfirmedToast"));
        return;
      }
      // DR-23 §D: refused for a missing or reused reference before anything
      // was written. Keep the typed values (and a pending QRIS: the customer
      // has paid, only the reference needs correcting) and point at the field.
      if (outcome.code === "DUPLICATE_REFERENCE" || outcome.code === "REFERENCE_REQUIRED") {
        const duplicate = outcome.code === "DUPLICATE_REFERENCE";
        setReferenceRefused(true);
        setReferenceDuplicate(duplicate);
        toast.error(
          t(
            duplicate
              ? "page.cashier.collectPayment.reference.duplicate"
              : variables?.paymentMethod === "other"
                ? "page.cashier.collectPayment.reference.otherRequired"
                : "page.cashier.collectPayment.reference.required"
          )
        );
        return;
      }
      // DR-23 §M TOTAL_CHANGED: nothing was written — the payable moved
      // (e.g. a promo stopped applying). Re-quote and show the new total
      // before the cashier pays again; never a sign of an existing sale.
      if (outcome.code === "TOTAL_CHANGED") {
        clearPendingQris();
        if (["qris", "e-wallet"].includes(variables?.paymentMethod)) setQrisInvalidated(true);
        queryClient.invalidateQueries(["checkout-quote"]);
        toast.error(t("page.cashier.attempt.totalChanged"));
        return;
      }
      // W3-4 (W3-2 contract): the server refused the order because prices
      // changed. Nothing was written. Block payment until the cashier applies
      // the server prices; never retry or touch the cart automatically.
      const priceChanged = parsePriceChangedError(err, submittedLinesRef.current);
      if (priceChanged) {
        setPriceChange({ ...priceChanged, applied: false });
        // A pending QR/e-wallet confirmation was built from the stale prices;
        // drop it so the old expectedPrice can never be re-sent.
        clearPendingQris();
        // D2: a refused QRIS confirmation leaves its QR on the customer
        // display — flag it as void until a new QRIS is started.
        if (["qris", "e-wallet"].includes(variables?.paymentMethod)) setQrisInvalidated(true);
        // Refresh the catalog so items added afterwards use the new prices.
        queryClient.invalidateQueries(["products-outlet", store]);
        queryClient.invalidateQueries(["recipe-availability", store]);
        toast.error(t("page.cashier.priceChanged.title", "Prices changed"));
        return;
      }
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          t("page.cashier.transactionError")
      );
    },
    onSettled: () => {
      isSubmittingRef.current = false;
    }
  });

  const priceChangePending = Boolean(priceChange) && !priceChange.applied;

  // DR-23 §K: while the previous attempt's outcome is not settled, no new
  // sale may be submitted — only the same payload may be resent (same key),
  // or the recorded order recovered.
  const attemptBlocking =
    attemptStatus === ATTEMPT_STATUS.UNKNOWN ||
    attemptStatus === ATTEMPT_STATUS.CONFLICT ||
    (attemptStatus === ATTEMPT_STATUS.RECORDED && !mutation.isLoading && !mutation.isSuccess) ||
    (attemptStatus === ATTEMPT_STATUS.IN_FLIGHT && !mutation.isLoading);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [recovering, setRecovering] = useState(false);

  // Resend exactly what the unresolved attempt sent, under the same key:
  // the server replays it if it was recorded, or records it once.
  const handleRetryAttempt = useCallback(() => {
    if (!attempt?.payload || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    mutation.mutate(attempt.payload);
  }, [attempt, mutation]);

  // Hand the already-recorded order to the receipt (as a completed sale).
  // GET /order/get-order does not carry the ledger's cash received/change,
  // so the receipt shows no tender detail rather than inventing it.
  const handleOpenRecordedOrder = useCallback(async () => {
    if (!recordedOrder?.id || recovering) return;
    setRecovering(true);
    try {
      const res = await getOrderById(recordedOrder.id);
      const order = res?.data || res;
      checkoutAttempts.getState().resolve(store);
      onComplete({
        ...order,
        subtotal: order.subTotal,
        total: order.totalPrice,
        grandTotal: order.totalPrice,
        tenderDetailUnknown: true,
        cashAmount: null,
        changeAmount: null,
        items: (order.items || []).map((item) => ({
          ...item,
          nameProduct: item.productName,
          count: item.quantity
        })),
        customer: null
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || t("page.cashier.attempt.recoverFailed"));
    } finally {
      setRecovering(false);
    }
  }, [recordedOrder, recovering, store, onComplete, t]);

  // Explicit cashier decision after checking the order queue/history: the
  // unresolved attempt is dropped and the next sale gets a new key.
  // Two steps, never offered when the recorded order is identified.
  const handleDiscardAttempt = useCallback(() => {
    if (!confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    checkoutAttempts.getState().resolve(store);
    setConfirmDiscard(false);
    toast.info(t("page.cashier.attempt.discarded"));
  }, [confirmDiscard, store, t]);

  const handleApplyServerPrices = useCallback(() => {
    if (!priceChange || priceChange.applied) return;
    onApplyServerPrices?.(
      priceChange.items
        .filter((entry) => entry.cartKey)
        .map((entry) => ({ cartKey: entry.cartKey, price: entry.currentPrice }))
    );
    setPriceChange((prev) => (prev ? { ...prev, applied: true } : prev));
  }, [priceChange, onApplyServerPrices]);

  const addCustomerMutation = useMutation({
    mutationFn: (payload) => addCustomer(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries(["customers"]);
      const newCust = res?.data || res;
      if (newCust?.id || newCust?._id) {
        setSelectedCustomer(newCust);
        setCustomerSearch(newCust.name || newCust.Name || newCustomerName);
      }
      setAddCustomerOpen(false);
      setNewCustomerName("");
      setNewCustomerPhone("");
      setSelectedTier(null);
      toast.success(t("page.cashier.customerAdded"));
    },
    onError: (err) => {
      toast.error(
        err?.response?.data?.message || err?.message || t("page.cashier.customerAddError")
      );
    }
  });

  const handleAddCustomer = useCallback(() => {
    if (!newCustomerName.trim()) return;
    addCustomerMutation.mutate({
      nameMember: newCustomerName.trim(),
      phoneNumber: newCustomerPhone.trim(),
      tier: selectedTier?.id || null
    });
  }, [newCustomerName, newCustomerPhone, selectedTier, addCustomerMutation]);

  const handleQrisConfirm = useCallback(() => {
    if (!pendingPayload) return;
    if (isSubmittingRef.current || attemptBlocking) return;
    // D2: confirm only the checkout the QR was issued for, and only while
    // the server quote for it is current — never a stale stored payload.
    if (pendingCheckoutKey !== checkoutKey || !quoteCurrent || priceChangePending) {
      invalidatePendingQris();
      return;
    }
    // DR-23 §D: the QRIS/e-wallet reference exists only once the customer
    // has paid, so it joins the stored payload at confirmation.
    if (referenceTrimmed === "") {
      setReferenceRefused(true);
      setReferenceDuplicate(false);
      return;
    }
    isSubmittingRef.current = true;
    mutation.mutate({ ...pendingPayload, referenceNumber: referenceTrimmed });
  }, [
    pendingPayload,
    referenceTrimmed,
    pendingCheckoutKey,
    checkoutKey,
    quoteCurrent,
    priceChangePending,
    invalidatePendingQris,
    attemptBlocking,
    mutation
  ]);

  const startQrisPayment = useCallback(
    (payload, method) => {
      setPendingPayload(payload);
      setPendingCheckoutKey(checkoutKey);
      setQrisInvalidated(false);
      setQrisPending(true);
      dispatchDisplayEvent({
        type: DISPLAY_EVENT_TYPES.QRIS_PAYMENT_REQUEST,
        store,
        total: remainingTotal,
        tableName: selectedTable?.name || "",
        paymentMethod: method
      });
    },
    [store, remainingTotal, selectedTable, checkoutKey]
  );

  const handleSubmit = useCallback(() => {
    // DR-23 §K: an unresolved earlier attempt blocks a new sale.
    if (attemptBlocking) return;
    // W3-4: never resubmit while a price change is unresolved.
    if (priceChangePending) return;
    // DR-11 / DR-17: never pay against a total the server has not quoted
    // for the current inputs.
    if (!quoteCurrent) {
      toast.error(t("page.cashier.quote.notReady"));
      return;
    }
    // F9-23: an empty cart must never reach the payment/order creation path.
    if (items.length === 0) {
      toast.error(t("page.cashier.emptyCart", "Keranjang kosong"));
      return;
    }
    // A table is optional for dine-in (not every warung uses tables); a
    // picked table must still pass every occupancy guard.
    if (orderType === "dine-in" && selectedTable) {
      if (!canResolveTableSafety) {
        toast.error(
          occupancyError
            ? t("page.cashier.tableOccupancyError", "Gagal memuat status meja")
            : t("page.cashier.tableOccupancyLoading", "Memeriksa ketersediaan meja...")
        );
        return;
      }
      // Defense in depth: the UI blocks occupied tables, but a QR order can
      // land after the table was picked — re-check at submit time so a second
      // order is never created on a table with an active customer order.
      if (tableIdsWithActiveOrders.has(selectedTable.id)) {
        toast.error(t("page.cashier.tableOccupied", "Meja sedang digunakan"));
        return;
      }
    }
    if (remainingTotal > 0 && !paymentMethod) {
      toast.error(t("page.cashier.selectPayment"));
      return;
    }
    if (remainingTotal > 0 && paymentMethod === "cash" && cashAmountNum < remainingTotal) {
      toast.error(t("page.cashier.insufficientCash"));
      return;
    }
    if (!isQrisPayment && !referenceReady) {
      setReferenceRefused(true);
      setReferenceDuplicate(false);
      return;
    }

    const method = paymentMethod || "points";
    const payload = {
      store: store,
      idempotencyKey: idempotencyKey || checkoutAttempts.getState().ensureAttempt(store).key,
      cashierId: cashierId || cookie?.user?.id || cookie?.user?.ID,
      cashierName: cashierName || cookie?.user?.userName || cookie?.user?.name,
      customerId: selectedCustomer?.id || selectedCustomer?._id || null,
      customerName: selectedCustomer?.name || selectedCustomer?.Name || null,
      discountId: selectedDiscount?.id || selectedDiscount?._id || null,
      promoCode: promoCode.trim() || undefined,
      redeemedPoints: Number(redeemPoints) || 0,
      paymentMethod: method,
      ...paymentTypeIdPayload(selectedPaymentOption),
      source: "pos",
      tableId: orderType === "dine-in" ? selectedTable?.id || null : null,
      totalCovers: orderType === "dine-in" ? partySizeNum : 0,
      // F-SMOKE-01: the backend's cash-tender validation (validateCashTender)
      // rejects any non-cash order that carries cashAmount/changeAmount at
      // all, even a "harmless" placeholder like the total/0 sent here
      // before — so these keys must be entirely absent for non-cash
      // methods, not merely zeroed.
      ...(method === "cash" ? { cashAmount: cashAmountNum, changeAmount: change } : {}),
      // DR-23 §D: card, transfer and "other" carry their reference or
      // description now; QRIS/e-wallet add it at confirmation (above).
      ...(needsReference && !isQrisPayment ? { referenceNumber: referenceTrimmed } : {}),
      // DR-23 §M TOTAL_CHANGED: the payable the cashier was shown — the
      // server quote for these exact inputs (quoteCurrent is required
      // above). A differing server payable is refused before any write.
      ...(Number.isInteger(total) ? { expectedTotal: total } : {}),
      // W3-4: expectedPrice / bundleId / separate options & modifiers /
      // priceOverride — see utils/orderPayload.js.
      items: buildOrderItemsPayload(items)
    };
    submittedLinesRef.current = items;
    // A resolved (applied) price change is cleared once the cashier retries.
    if (priceChange) setPriceChange(null);
    surfacedQuoteMismatchRef.current = null;

    if (method === "e-wallet" || method === "qris") {
      startQrisPayment(payload, method);
      return;
    }

    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    mutation.mutate(payload);
  }, [
    paymentMethod,
    selectedPaymentOption,
    cashAmountNum,
    total,
    remainingTotal,
    items,
    cashierId,
    cashierName,
    store,
    idempotencyKey,
    selectedCustomer,
    selectedDiscount,
    promoCode,
    redeemPoints,
    change,
    orderType,
    selectedTable,
    canResolveTableSafety,
    occupancyError,
    tableIdsWithActiveOrders,
    mutation,
    cookie,
    t,
    startQrisPayment,
    priceChange,
    priceChangePending,
    quoteCurrent,
    attemptBlocking,
    needsReference,
    isQrisPayment,
    isOtherMethod,
    referenceReady,
    referenceTrimmed
  ]);

  // DR-23 §D: reference (or "other" description) input — shown in the form
  // for card/transfer/other and on the QRIS confirmation step for QRIS and
  // e-wallet, whose reference exists only once the customer has paid.
  const renderReferenceField = () => (
    <CheckoutReferenceField
      isOtherMethod={isOtherMethod}
      value={referenceInput}
      onChange={(v) => {
        setReferenceInput(v);
        setReferenceRefused(false);
        setReferenceDuplicate(false);
      }}
      refused={referenceRefused}
      duplicate={referenceDuplicate}
    />
  );

  const formatPrice = (value) => {
    if (value == null || isNaN(value)) return "0";
    return Number(value).toLocaleString("id-ID");
  };

  const quickAmounts = useMemo(() => quickCashAmounts(total), [total]);

  const canSubmit =
    items.length > 0 &&
    !attemptBlocking &&
    !priceChangePending &&
    quoteCurrent &&
    (remainingTotal === 0 ||
      (paymentMethod &&
        (paymentMethod !== "cash" || cashAmountNum >= remainingTotal) &&
        (isQrisPayment || referenceReady)));

  // First unmet condition of canSubmit, shown on the disabled pay button.
  let submitBlockedReason;
  if (!canSubmit) {
    if (items.length === 0) submitBlockedReason = t("page.cashier.emptyCartDesc");
    else if (attemptBlocking) submitBlockedReason = t("page.cashier.disabledReason.attemptPending");
    else if (priceChangePending) submitBlockedReason = t("page.cashier.priceChanged.title");
    else if (!quoteCurrent) submitBlockedReason = t("page.cashier.quote.notReady");
    else if (!paymentMethod) submitBlockedReason = t("page.cashier.selectPayment");
    else if (paymentMethod === "cash") submitBlockedReason = t("page.cashier.insufficientCash");
    else submitBlockedReason = t("page.cashier.collectPayment.reference.required");
  }

  const hasUnsavedCheckout =
    qrisPending ||
    Boolean(selectedPaymentKey) ||
    referenceInput.trim() !== "" ||
    cashAmount.trim() !== "" ||
    Boolean(selectedCustomer) ||
    Boolean(selectedDiscount) ||
    promoCode.trim() !== "" ||
    Number(redeemPoints) > 0 ||
    orderType !== "take-away" ||
    Boolean(selectedTable) ||
    partySize.trim() !== "";

  const hasExtras = membershipOn || promoOn;
  const extrasApplied =
    Boolean(selectedCustomer) || Boolean(selectedDiscount) || Number(redeemPoints) > 0;

  const requestClose = useCallback(() => {
    if (hasUnsavedCheckout) {
      setCloseConfirmOpen(true);
      return;
    }
    onClose();
  }, [hasUnsavedCheckout, onClose]);

  const discardCheckout = useCallback(() => {
    setCloseConfirmOpen(false);
    onClose();
  }, [onClose]);

  return (
    // F9-04: migrated onto the project's accessible Dialog primitive —
    // the manual window-keydown Escape handler (removed) is superseded by
    // Radix's own per-dialog Escape handling, which already closes only
    // the topmost of two stacked dialogs (this modal + the nested
    // add-customer dialog below), matching the prior "closes whichever
    // layer is on top" behavior without extra code.
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent
        className="flex h-[min(90dvh,46rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0"
        withX={false}
        onOpenAutoFocus={(e) => {
          // Cash already selected → open on the amount field.
          if (!cashInputRef.current) return;
          e.preventDefault();
          cashInputRef.current.focus();
        }}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/50 shrink-0">
          <div className="flex items-center gap-2">
            <Receipt size={20} className="text-primary" />
            <DialogTitle className="text-lg font-bold">{t("page.cashier.payment")}</DialogTitle>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label={t("common.close")}
            className="p-1.5 rounded-lg hover:bg-accent transition-colors">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <Tabs
          value={checkoutTab}
          onValueChange={setCheckoutTab}
          className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 px-4 pt-4 sm:px-6">
            <TabsList
              className={`grid h-12 w-full rounded-xl ${
                hasExtras ? "grid-cols-[1fr_auto_1fr] sm:grid-cols-3" : "grid-cols-2"
              }`}>
              <TabsTrigger value="pay" className="h-10 gap-1.5 rounded-lg px-2">
                {t("page.cashier.checkoutTab.pay")}
              </TabsTrigger>
              {hasExtras && (
                <TabsTrigger value="extras" className="h-10 gap-1.5 rounded-lg px-2">
                  {t("page.cashier.checkoutTab.extras")}
                  {extrasApplied && (
                    <Check
                      size={14}
                      className="shrink-0 text-primary"
                      aria-label={t("page.cashier.checkoutTab.applied")}
                    />
                  )}
                </TabsTrigger>
              )}
              <TabsTrigger value="items" className="h-10 gap-1.5 rounded-lg px-2">
                {t("page.cashier.checkoutTab.items")}
                <span className="rounded-full bg-primary/10 px-1.5 text-xs tabular-nums text-primary">
                  {items.length}
                </span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* forceMount keeps typed input and focus targets of the other tabs. */}
          <TabsContent value="pay" forceMount className={CHECKOUT_TAB_CLASS}>
            <CheckoutOrderTypeSection
              orderType={orderType}
              setOrderType={setOrderType}
              setSelectedTable={setSelectedTable}
              selectedTable={selectedTable}
              partySize={partySize}
              setPartySize={setPartySize}
              allTables={allTables}
              tableIdsWithActiveOrders={tableIdsWithActiveOrders}
              canResolveTableSafety={canResolveTableSafety}
              occupancyError={occupancyError}
              availableTables={availableTables}
              partySizeNum={partySizeNum}
              showTables={tablesOn}
            />

            <CheckoutPaymentMethods
              paymentMethods={paymentMethods}
              selectedPaymentKey={selectedPaymentKey}
              onSelect={(key) => {
                setSelectedPaymentKey(key);
                setReferenceRefused(false);
                setReferenceDuplicate(false);
                clearPendingQris();
              }}
            />

            {needsReference && !isQrisPayment && renderReferenceField()}

            {paymentMethod === "cash" && (
              <CheckoutCashSection
                cashInputRef={cashInputRef}
                cashAmount={cashAmount}
                setCashAmount={setCashAmount}
                setFullPayment={setFullPayment}
                applyFullPayment={applyFullPayment}
                paymentMethod={paymentMethod}
                canSubmit={canSubmit}
                mutationLoading={mutation.isLoading}
                isSubmittingRef={isSubmittingRef}
                handleSubmit={handleSubmit}
                cashAmountNum={cashAmountNum}
                remainingTotal={remainingTotal}
                change={change}
                fullPayment={fullPayment}
                total={total}
                quickAmounts={quickAmounts}
                formatPrice={formatPrice}
              />
            )}
          </TabsContent>

          {hasExtras && (
            <TabsContent value="extras" forceMount className={CHECKOUT_TAB_CLASS}>
              {membershipOn && (
                <div ref={searchContainerRef} className="relative">
                  <label
                    htmlFor="checkout-modal-customer"
                    className="block text-sm font-medium mb-1.5 text-muted-foreground">
                    {t("page.cashier.customer")}
                  </label>
                  <div className="relative flex gap-2">
                    <div className="group relative flex-1">
                      <Search
                        size={18}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-emerald-600"
                      />
                      <input
                        id="checkout-modal-customer"
                        type="text"
                        value={customerSearch}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomerSearch(val);
                          setShowCustomerDropdown(true);
                          updateDropdownPos();
                          // Editing the text after a customer was picked must drop
                          // that selection — otherwise the field can show one name
                          // while a *different*, stale customer is still the one
                          // actually attached to the order (points/tier included).
                          if (
                            selectedCustomer &&
                            val !== (selectedCustomer.name || selectedCustomer.Name)
                          ) {
                            setSelectedCustomer(null);
                          }
                        }}
                        onFocus={() => {
                          setShowCustomerDropdown(true);
                          updateDropdownPos();
                        }}
                        placeholder={t("page.cashier.searchCustomer")}
                        className="w-full h-10 pl-9 pr-9 text-sm rounded-xl bg-accent/50 border border-border/60 outline-none focus:border-primary/50 transition-colors"
                      />
                      {selectedCustomer && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCustomer(null);
                            setCustomerSearch("");
                          }}
                          aria-label={t("common.clear", "Clear")}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-muted-foreground hover:text-foreground">
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsMemberSearchOpen(true)}
                      aria-label=<span className="hidden sm:inline">
                        {t("page.cashier.ui.searchCustomer")}
                      </span>
                      className="h-10 shrink-0 px-3 sm:px-4">
                      <Search size={16} className="sm:mr-2" />
                      <span className="hidden sm:inline">
                        {t("page.cashier.ui.searchCustomer")}
                      </span>
                    </Button>
                    <button
                      type="button"
                      onClick={() => setAddCustomerOpen(true)}
                      className="shrink-0 w-10 h-10 rounded-xl bg-primary/10 border border-border/60 flex items-center justify-center text-primary hover:bg-primary/20 transition-all"
                      title={t("page.cashier.addCustomer")}>
                      <Plus size={18} />
                    </button>
                  </div>
                  {showCustomerDropdown &&
                    createPortal(
                      <div
                        ref={customerPortalRef}
                        style={{ position: "fixed", ...customerDropdownPos, zIndex: 70 }}
                        className="bg-card border border-border/60 rounded-xl shadow-xl overflow-hidden">
                        {filteredCustomers.length > 0 ? (
                          <div className="max-h-40 overflow-y-auto">
                            {filteredCustomers.map((c, idx) => (
                              <button
                                type="button"
                                key={c.id || c._id || idx}
                                onClick={() => {
                                  setSelectedCustomer(c);
                                  setShowCustomerDropdown(false);
                                  setCustomerSearch(c.name || c.Name || "");
                                }}
                                className="w-full px-4 py-2.5 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2">
                                <Users size={14} className="text-muted-foreground" />
                                <span className="font-medium">{c.name || c.Name || "-"}</span>
                                <span className="text-muted-foreground text-xs ml-auto">
                                  {c.phone || c.Phone || ""}
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="px-4 py-3 text-sm text-muted-foreground">
                            {t("page.cashier.noCustomer")}
                          </div>
                        )}
                      </div>,
                      document.body
                    )}
                </div>
              )}

              {selectedCustomer && (
                <div className="bg-card border border-border/60 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-sm">
                        {selectedCustomer.name || selectedCustomer.Name || "-"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t("page.cashier.ui.member")}{" "}
                        {selectedCustomer.phone ||
                          selectedCustomer.Phone ||
                          selectedCustomer.phoneNumber ||
                          "-"}
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setIsMemberSearchOpen(true)}>
                      {t("page.cashier.ui.changeCustomer")}
                    </Button>
                  </div>
                  {matchedTier && (
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: matchedTier.color || "#f59e0b" }}
                      />
                      <span className="text-xs font-semibold">{matchedTier.name}</span>
                      {matchedTier.discountPercent > 0 && (
                        <span className="text-xs text-emerald-500 font-medium">
                          {matchedTier.discountPercent}% {t("page.cashier.discount")}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">{t("page.cashier.ui.points")}</span>
                    <span className="font-medium">
                      {t("page.cashier.pointsValue", {
                        value: memberPoints.toLocaleString("id-ID")
                      })}
                    </span>
                    <span className="text-muted-foreground">
                      {t("page.cashier.ui.status")} {selectedCustomer.status || t("common.active")}
                    </span>
                  </div>
                  <MemberEarnedPoints items={propItems || []} />
                </div>
              )}

              {promoOn && (
                <>
                  <div ref={discountSearchRef} className="relative">
                    <label
                      htmlFor="checkout-modal-discount"
                      className="block text-sm font-medium mb-1.5 text-muted-foreground">
                      {t("page.cashier.discount")}
                    </label>
                    <div className="group relative">
                      <Ticket
                        size={18}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-emerald-600"
                      />
                      <input
                        id="checkout-modal-discount"
                        type="text"
                        value={discountSearch}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDiscountSearch(val);
                          setShowDiscountDropdown(true);
                          updateDropdownPos();
                          // Same stale-selection risk as the customer field: don't
                          // let an edited search term keep a no-longer-matching
                          // discount silently applied to the total.
                          if (
                            selectedDiscount &&
                            val !==
                              (selectedDiscount.nameDiscount ||
                                selectedDiscount.name ||
                                selectedDiscount.discountName)
                          ) {
                            setSelectedDiscount(null);
                          }
                        }}
                        onFocus={() => {
                          setShowDiscountDropdown(true);
                          updateDropdownPos();
                        }}
                        placeholder={t("page.cashier.searchDiscount")}
                        className="w-full h-10 pl-9 pr-9 text-sm rounded-xl bg-accent/50 border border-border/60 outline-none focus:border-primary/50 transition-colors"
                      />
                      {selectedDiscount && (
                        <button
                          type="button"
                          onClick={clearDiscount}
                          aria-label={t("common.clear", "Clear")}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-muted-foreground hover:text-foreground">
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    {showDiscountDropdown &&
                      createPortal(
                        <div
                          ref={discountPortalRef}
                          style={{ position: "fixed", ...discountDropdownPos, zIndex: 70 }}
                          className="bg-card border border-border/60 rounded-xl shadow-xl overflow-hidden">
                          {filteredDiscounts.length > 0 ? (
                            <div className="max-h-40 overflow-y-auto">
                              {filteredDiscounts.map((d, idx) => (
                                <button
                                  type="button"
                                  key={d.id || d._id || idx}
                                  onClick={() => handleDiscountSelect(d)}
                                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-accent transition-colors flex items-center gap-2">
                                  <Percent size={14} className="text-emerald-500" />
                                  <span className="font-medium">
                                    {d.nameDiscount || d.name || d.discountName || "-"}
                                  </span>
                                  <span className="text-muted-foreground text-xs ml-auto">
                                    {d.type === "percent"
                                      ? `${d.value}%`
                                      : `Rp ${formatPrice(d.value)}`}
                                  </span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <div className="px-4 py-3 text-sm text-muted-foreground">
                              {t("page.cashier.noDiscount")}
                            </div>
                          )}
                        </div>,
                        document.body
                      )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-modal-promo-code"
                      className="block text-sm font-medium text-muted-foreground">
                      {t("page.cashier.promoCode")}
                    </label>
                    <div className="flex gap-2">
                      <Input
                        id="checkout-modal-promo-code"
                        unstyled
                        type="text"
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value)}
                        placeholder={t("page.cashier.promoCodePlaceholder")}
                        // unstyled drops the base w-full: without it the input was only
                        // as wide as its text while the 0/50 counter spanned the row.
                        containerClassName="flex-1 min-w-0"
                        className="w-full h-10 px-4 text-sm rounded-xl bg-accent/50 border border-border/60 outline-none focus:border-primary/50 transition-colors"
                        disabled={promoLoading || !!selectedDiscount}
                        maxLength={FIELD_LIMITS.CODE}
                      />
                      <Button
                        size="sm"
                        onClick={handleApplyPromoCode}
                        disabled={!promoCode.trim() || promoLoading || !!selectedDiscount}
                        disabledReason={
                          promoLoading
                            ? undefined
                            : selectedDiscount
                              ? t("page.cashier.disabledReason.discountApplied")
                              : t("page.cashier.disabledReason.enterPromoCode")
                        }
                        className="h-10 px-4 rounded-xl shrink-0">
                        {promoLoading ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          t("page.cashier.apply")
                        )}
                      </Button>
                    </div>
                    {selectedDiscount && promoCode && (
                      <p className="text-xs text-emerald-500 flex items-center gap-1 mt-1">
                        <Check size={10} />
                        {t("page.cashier.promoApplied")}
                      </p>
                    )}
                  </div>
                </>
              )}

              {memberPoints > 0 && (
                <div className="bg-violet-500/5 rounded-xl p-4 border border-violet-500/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="checkout-redeem-points"
                      className="text-sm font-medium text-muted-foreground">
                      {t("page.memberLoyalty.tabs.redeem")}
                    </label>
                    <span className="text-xs text-violet-500 font-medium">
                      {t("common.available", "Tersedia")}:{" "}
                      {t("page.cashier.pointsValue", {
                        value: memberPoints.toLocaleString("id-ID")
                      })}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      id="checkout-redeem-points"
                      type="text"
                      value={redeemPoints ? Number(redeemPoints).toLocaleString("id-ID") : ""}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9]/g, "");
                        const max = Math.min(memberPoints, redeemCeiling);
                        setRedeemPoints(val ? String(Math.min(Number(val), max)) : "");
                      }}
                      placeholder="0"
                      className="flex-1 h-12 px-4 text-lg font-bold rounded-xl bg-accent/50 border border-border/60 outline-none focus:border-primary/50 transition-colors text-right tabular-nums"
                      inputMode="numeric"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setRedeemPoints(String(Math.min(memberPoints, redeemCeiling)));
                      }}
                      className="shrink-0 h-12 px-4 rounded-xl bg-violet-500/10 border border-violet-500/30 text-sm font-semibold text-violet-600 hover:bg-violet-500/20 transition-all">
                      {t("page.cashier.ui.max")}
                    </button>
                  </div>
                  {redeemPoints > 0 && (
                    <p className="text-xs text-emerald-500 flex items-center gap-1">
                      {t("page.cashier.ui.discountRp")}{" "}
                      {Number(redeemPoints).toLocaleString("id-ID")}
                    </p>
                  )}
                </div>
              )}
            </TabsContent>
          )}

          <TabsContent value="items" forceMount className={CHECKOUT_TAB_CLASS}>
            <CheckoutOrderSummary
              items={items}
              formatPrice={formatPrice}
              quote={quote}
              quotedSubtotal={quotedSubtotal}
              taxAmount={taxAmount}
              orderDiscount={orderDiscount}
              pointsDiscount={pointsDiscount}
              matchedTier={matchedTier}
              selectedDiscount={selectedDiscount}
              total={total}
            />
          </TabsContent>
          <div className="shrink-0 px-4 pb-2 sm:px-6">
            <CheckoutQuoteStatus
              hasItems={items.length > 0}
              quoteFailed={quoteFailed}
              priceChangePending={priceChangePending}
              quoteErrorMessage={quoteErrorMessage}
              refetchQuote={refetchQuote}
              quoteCurrent={quoteCurrent}
            />
          </div>
        </Tabs>

        <CheckoutDiscardDialog
          open={closeConfirmOpen}
          onClose={() => setCloseConfirmOpen(false)}
          qrisPending={qrisPending}
          onDiscard={discardCheckout}
        />

        {/* F9-04: a second, independent Dialog for the add-customer
            sub-flow — Radix supports these stacked, and closes only the
            topmost one on Escape, matching the prior "closes whichever
            layer is on top" behavior of the manual handler this replaced. */}
        <CheckoutAddCustomerDialog
          open={addCustomerOpen}
          onClose={() => setAddCustomerOpen(false)}
          name={newCustomerName}
          setName={setNewCustomerName}
          phone={newCustomerPhone}
          setPhone={setNewCustomerPhone}
          memberTiers={memberTiers}
          selectedTier={selectedTier}
          setSelectedTier={setSelectedTier}
          onSave={handleAddCustomer}
          saving={addCustomerMutation.isLoading}
        />

        <CheckoutFooter
          total={total}
          quote={quote}
          formatPrice={formatPrice}
          priceChange={priceChange}
          onApplyServerPrices={handleApplyServerPrices}
          attemptBlocking={attemptBlocking}
          attemptStatus={attemptStatus}
          attempt={attempt}
          recordedOrder={recordedOrder}
          mutationLoading={mutation.isLoading}
          onRetryAttempt={handleRetryAttempt}
          onOpenRecordedOrder={handleOpenRecordedOrder}
          recovering={recovering}
          onDiscardAttempt={handleDiscardAttempt}
          confirmDiscard={confirmDiscard}
          qrisInvalidated={qrisInvalidated}
          qrisPending={qrisPending}
          isQrisPayment={isQrisPayment}
          renderReferenceField={renderReferenceField}
          onClearPendingQris={clearPendingQris}
          onQrisConfirm={handleQrisConfirm}
          referenceTrimmed={referenceTrimmed}
          canSubmit={canSubmit}
          submitBlockedReason={submitBlockedReason}
          onSubmit={handleSubmit}
          canSaveOpenBill={canSaveOpenBill}
          store={store}
          items={items}
          selectedTable={selectedTable}
          cashierId={cashierId}
          cashierName={cashierName}
          hasOrderDiscount={hasOrderDiscount}
          onBillSaved={onBillSaved}
        />
      </DialogContent>
      <MemberSearchModal
        open={isMemberSearchOpen}
        onClose={() => setIsMemberSearchOpen(false)}
        onSelect={(member) => {
          setSelectedCustomer(member);
          setCustomerSearch(member.name || member.Name || "");
          setIsMemberSearchOpen(false);
        }}
      />
    </Dialog>
  );
};

CheckoutModal.propTypes = {
  items: PropTypes.array,
  store: PropTypes.any,
  cashierName: PropTypes.string,
  cashierId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onClose: PropTypes.func,
  onTableChange: PropTypes.func,
  onComplete: PropTypes.func,
  onApplyServerPrices: PropTypes.func,
  onBillSaved: PropTypes.func
};

export default CheckoutModal;
