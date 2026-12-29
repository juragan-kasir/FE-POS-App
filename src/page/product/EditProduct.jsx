import React, { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Save, X, Layers, Info, Store, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { useCookies } from "react-cookie";
import PageHeader from "@/components/ui/PageHeader";

import { Form, FormField, FormItem, FormMessage, FormControl } from "@/components/ui/form";
import { Input } from "@/components/ui/input";

import { Button } from "@/components/ui/button";
import { Loading } from "@/components/ui/loading";
import { Skeleton } from "@/components/ui/skeleton";
import Modal from "@/components/organism/modal";
import { getProductById, editProduct } from "@/services/product";
import { normalizePayload } from "@/lib/payload-normalizer";
import { getAllCategoryActive } from "@/services/category";
import { getAllTaxConfig } from "@/services/tax-config";
import { getBomByProduct, getBomCosting } from "@/services/bom";
import { useModuleOn } from "@/state/modules";

import { getProductPriceByStore, updateProductPriceByStore } from "@/services/price-store";
import { checkStockOpnameExists } from "@/services/stock";
import {
  getUnsavedStorePriceRows,
  buildSavedStorePriceMap,
  mergeStorePriceRows
} from "@/lib/store-price-guard";
import { useConfirmSubmit } from "@/hooks/useConfirmSubmit";
import UserGuide from "@/components/organism/UserGuide";
import StoreSelectCard from "@/components/organism/StoreSelectCard";
import AbortController from "@/components/organism/abort-controller";
import ProductPreview from "./ProductPreview";

import ProductExtrasStep from "@/page/product/ProductExtrasStep";
import ProductPricingStep from "@/page/product/ProductPricingStep";
import ProductInfoStep from "@/page/product/ProductInfoStep";
import ProductRecipeCard from "@/page/product/ProductRecipeCard";
import ProductRecipeCosting from "@/page/product/ProductRecipeCosting";
import RecipeDraftEditor from "@/page/product/RecipeDraftEditor";
import { useProductRecipeDraft } from "@/page/product/useProductRecipeDraft";
import { pickRecipeCosting } from "@/lib/recipe-costing";
import { canAccess } from "@/utils/permission";
import { isSkuTaken, showSkuTaken } from "@/page/product/skuTaken";
import { useProductExtras } from "@/page/product/useProductExtras";
import { INVENTORY_MODES, isInventoryItemMode, usesRecipeMode } from "@/lib/inventory-mode";
import { useLinkItems } from "@/page/product/InventoryLinkField";
import {
  linkUnitCost,
  linksFromProduct,
  linksPayload,
  missingLinkStores
} from "@/lib/inventory-link";
import { useLocations } from "@/queries/useLocations";

import { useFormExit } from "@/hooks/useLeaveGuard";
import { storesForSave } from "@/lib/product-stores";
import { formatQty } from "@/lib/format";
import { toQuantity } from "@/utils/quantity";

const isDraftPayload = (payload) =>
  (payload instanceof FormData ? payload.get("status") : payload?.status) === "draft";

const EditProduct = () => {
  const { t } = useTranslation();
  // const productFieldLabels = {
  //   nameProduct: "Nama Produk",
  //   category: "Kategori",
  //   price: "Harga",
  //   store: "Toko",
  //   estimationTime: "Estimasi Waktu"
  // };

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [cookies] = useCookies();
  const user = cookies?.user;
  const role = user?.roleType || "";
  const productId = searchParams.get("id");

  const [draftModal, setDraftModal] = useState(false);
  const [cancelModal, setCancelModal] = useState(false);
  const [successModal, setSuccessModal] = useState(false);
  const [errorModal, setErrorModal] = useState(false);
  const [modalMessage, setModalMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // APP-3: without the Produksi module the BOM pages are closed.
  const productionOn = useModuleOn("production");
  const [currentStep, setCurrentStep] = useState(1);
  const [storePrices, setStorePrices] = useState([]);
  const [savedStorePriceMap, setSavedStorePriceMap] = useState({});
  const [savingStoreId, setSavingStoreId] = useState(null);
  const [selectedStores, setSelectedStores] = useState([]);
  const [allStores, setAllStores] = useState(false);
  const [noStockOpname, setNoStockOpname] = useState(false);
  // BA finding #3: read-only recipe snapshot written by the BOM.
  const [composition, setComposition] = useState([]);
  const [optionalOpen, setOptionalOpen] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  // BRD BR-02: the inventory item per outlet of an "inventory_item" product.
  const [inventoryLinks, setInventoryLinks] = useState([]);
  const [linkError, setLinkError] = useState("");

  const {
    data: productData,
    isLoading: loadingProduct,
    isError,
    refetch
  } = useQuery(["product-edit", productId], () => getProductById(productId), {
    enabled: !!productId,
    refetchOnMount: true
  });
  const product = productData?.data || {};

  // F21 Batch 3 (P2): lets the "Komposisi" section point the merchant at
  // the actual mechanism that drives ingredient stock deduction (BOM) —
  // Komposisi itself stays a display/reference-only field, unchanged.
  const { data: bomData, isSuccess: bomLoaded } = useQuery(
    ["bom-for-product", product.id],
    () => getBomByProduct(product.id),
    { enabled: !!product.id && productionOn }
  );
  const existingBom = bomData?.data || null;
  const showRecipe = composition.length > 0 && (existingBom || !productionOn);

  // Live recipe HPP per outlet (BRD Harga Modal/HPP): the margin and food
  // cost on this form use the same HPP the sale snapshots.
  const { data: bomCosting, isSuccess: costingLoaded } = useQuery(
    ["bom-costing", product.id],
    () => getBomCosting(product.id),
    { enabled: !!product.id }
  );

  const productStore = selectedStores[0] || "";
  // One assigned outlet → that outlet's recipe; otherwise every outlet's
  // recipe is listed (a store-bound user only ever gets its own).
  const costingStore = selectedStores.length === 1 ? selectedStores[0] : null;
  const { data: categoriesData, isSuccess: categoriesLoaded } = useQuery(
    ["categories-for-edit", productStore],
    () => getAllCategoryActive({ location: productStore }),
    { enabled: true, refetchOnWindowFocus: "always" }
  );
  const categories = categoriesData?.data || categoriesData?.categories || [];

  const isSuperAdmin = role === "super_admin";

  const { data: taxData } = useQuery(
    ["tax-configs-for-edit"],
    () => getAllTaxConfig({ limit: 100 }),
    { enabled: isSuperAdmin }
  );
  const taxOptions = (taxData?.data || []).filter((t) => t.status === "active");

  const {
    data: locationsData,
    isLoading: locsLoading,
    isFetching: locsFetching
  } = useLocations("active", {
    enabled: isSuperAdmin
  });
  const locations = locationsData?.data || locationsData?.locations || [];

  const storeIds = locations.map((l) => l.id);
  const {
    data: storePricesData,
    isLoading: storePricesLoading,
    isError: storePricesError,
    refetch: refetchStorePrices
  } = useQuery(
    ["product-store-prices", productId],
    () => getProductPriceByStore({ productId, storeIds }),
    { enabled: isSuperAdmin && !!productId && storeIds.length > 0 }
  );

  // Keyed on the query data, not `locations` (a fresh [] each render while
  // locations load).
  useEffect(() => {
    if (storePricesData?.data) {
      const prices = storePricesData.data.storePrices || storePricesData.data;
      const list = Array.isArray(prices) ? prices : [];
      setStorePrices(mergeStorePriceRows(locations, list));
      setSavedStorePriceMap(buildSavedStorePriceMap(list));
    }
  }, [storePricesData, locationsData]);

  const formSchema = useMemo(() => {
    return z.object({
      nameProduct: z.string().min(1, t("page.product.form.requiredName")),
      barcode: z.string().optional().or(z.literal("")),
      brand: z.string().optional().or(z.literal("")),
      sku: z.string().optional().or(z.literal("")),
      category: z.string().min(1, t("page.product.form.requiredCategory")),
      tipeProduk: z.string().default("menu"),
      tax: z.string().optional().or(z.literal("")),
      description: z.string().optional().or(z.literal("")),
      price: z.coerce.number().min(1, t("page.product.form.requiredPrice")),
      costPrice: z.coerce.number().min(0).optional().or(z.literal("")),
      stock: z.coerce.number().min(0).optional().or(z.literal("")),
      minStock: z.coerce.number().min(0).optional().or(z.literal("")),
      inventoryMode: z.enum(INVENTORY_MODES).default("stocked"),
      unit: z.string().default("pcs"),
      baseUnit: z.string().default("pcs"),
      allowDecimalQty: z.boolean().default(false),
      conversionFactor: z.coerce.number().min(1).default(1),
      point: z.coerce.number().min(0).optional().or(z.literal("")),
      redeemPoints: z.coerce.number().min(0).optional().or(z.literal("")),
      estimationTime: z.coerce.number().min(0).optional().or(z.literal("")),
      status: z.boolean().default(true),
      isAvailable: z.boolean().default(true),
      isOption: z.boolean().default(false),
      hasModifiers: z.boolean().default(false),
      store: z.string().optional()
    });
  }, []);

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      nameProduct: "",
      barcode: "",
      brand: "",
      sku: "",
      category: "",
      tipeProduk: "menu",
      tax: "",
      description: "",
      price: "",
      costPrice: "",
      stock: "",
      minStock: "",
      inventoryMode: "stocked",
      unit: "pcs",
      baseUnit: "pcs",
      allowDecimalQty: false,
      conversionFactor: 1,
      point: "",
      redeemPoints: "",
      estimationTime: "",
      status: true,
      isAvailable: true,
      isOption: false,
      hasModifiers: false,
      store: ""
    }
  });
  const extras = useProductExtras(form, setConfirmAction);
  const {
    variantGroups,
    setVariantGroups,
    modifierItems,
    setModifierItems,
    priceTiers,
    setPriceTiers,
    productImages,
    setProductImages
  } = extras;
  const { request: requestLeave, leave } = useFormExit(
    "/product-list",
    () => setCancelModal(true),
    form
  );

  const linksItem = isInventoryItemMode(form.watch("inventoryMode"));
  const usesRecipe = usesRecipeMode(form.watch("inventoryMode"));
  const hasCosting = costingStore
    ? !!pickRecipeCosting(bomCosting, costingStore)
    : (bomCosting?.recipes || []).length > 0;
  // Only once the server said there is no recipe: a failed load must not
  // invite a second one.
  const recipeDraft = useProductRecipeDraft({
    form,
    store: costingStore,
    enabled:
      productionOn &&
      usesRecipe &&
      bomLoaded &&
      costingLoaded &&
      !existingBom &&
      !hasCosting &&
      canAccess(user, "/bom", "add"),
    userId: user?.id
  });
  const storeNames = new Map(
    (Array.isArray(product.store) ? product.store : []).map((s) => [String(s?.id), s?.name])
  );
  const firstLink = inventoryLinks.find((l) => String(l.store) === String(productStore));
  const { items: firstStoreItems } = useLinkItems(linksItem ? productStore : "");
  const linkedCost = linkUnitCost(
    firstStoreItems.find((i) => String(i.id) === String(firstLink?.ingredientId)),
    firstLink?.qty
  );

  const parseJsonOrId = (val) => {
    if (!val) return "";
    const t =
      typeof val === "string"
        ? (() => {
            try {
              return JSON.parse(val);
            } catch {
              return val;
            }
          })()
        : val;
    return String(t?.id ?? t);
  };

  // Where a category made from this form belongs: the outlets of the product.
  const categoryStores = storesForSave({
    allStores,
    selectedStores,
    locations,
    userStore: user?.store
  });
  const noCategories = categoriesLoaded && categories.length === 0 && categoryStores.length > 0;

  // `categories` are refetched per-store (keyed on `productStore`), but the
  // already-loaded `category` field value was never cleared when the store
  // changes on an existing product — so a category id valid only for the old
  // store could silently survive a store switch and get submitted against
  // the new store (the same class of bug fixed in AddProduct via
  // prevFirstStoreRef). Track the store this product hydrated with, and only
  // reset on a genuine post-hydration change, not on the initial load.
  const hydratedRef = useRef(false);
  // Stores are sent only when the user changed them on this form: an omitted
  // `stores` keeps the product's assignment as it is (renaming a product
  // must not reassign it — or fail on a legacy product with no store rows).
  const storesTouchedRef = useRef(false);
  const markStoresTouched = () => {
    if (hydratedRef.current) storesTouchedRef.current = true;
  };
  const prevStoreRef = useRef("");
  // Set while the store of the loaded product is not in state yet: that
  // change is the load, not the user picking another store.
  const storeHydratingRef = useRef(false);
  const appliedInitialCategoryRef = useRef(false);

  useEffect(() => {
    if (product.id) {
      form.reset({
        nameProduct: product.nameProduct || "",
        barcode: product.barcode || "",
        brand: product.brand || "",
        sku: product.sku || "",
        category: parseJsonOrId(product.category),
        tipeProduk: product.tipeProduk || "menu",
        tax: parseJsonOrId(product.tax),
        description: product.description || "",
        price: product.price || "",
        costPrice: product.costPrice || "",
        stock: product.stock == null ? "" : toQuantity(product.stock),
        minStock: product.minStock ?? "",
        inventoryMode: INVENTORY_MODES.includes(product.inventoryMode)
          ? product.inventoryMode
          : "stocked",
        unit: product.unit || "pcs",
        baseUnit: product.baseUnit || product.unit || "pcs",
        allowDecimalQty: product.allowDecimalQty === true,
        conversionFactor: product.conversionFactor ?? 1,
        point: product.point ?? "",
        redeemPoints: product.redeemPoints ?? "",
        estimationTime: product.estimationTime ?? "",
        status: product.status === "active" || product.status === true,
        isAvailable: product.isAvailable ?? true,
        isOption: !!product.isOption,
        hasModifiers: !!product.hasModifiers
      });
      if (product.isOption && product.options) {
        const parsed =
          typeof product.options === "string" ? JSON.parse(product.options) : product.options;
        setVariantGroups(Array.isArray(parsed) ? parsed : []);
      }
      if (product.hasModifiers && product.modifiers) {
        const parsed =
          typeof product.modifiers === "string" ? JSON.parse(product.modifiers) : product.modifiers;
        setModifierItems(Array.isArray(parsed) ? parsed : []);
      }
      if (product.priceTiers) {
        const parsed =
          typeof product.priceTiers === "string"
            ? JSON.parse(product.priceTiers)
            : product.priceTiers;
        setPriceTiers(Array.isArray(parsed) ? parsed : []);
      }
      const existingGallery =
        Array.isArray(product.images) && product.images.length > 0
          ? product.images
          : product.image
            ? [product.image]
            : [];
      setProductImages(existingGallery.map((url) => ({ url, isNew: false })));
      setInventoryLinks(linksFromProduct(product));
      let hydratedFirstStore = "";
      if (product.store !== undefined) {
        const storeArr = Array.isArray(product.store) ? product.store : [];
        if (storeArr.length === 0) {
          setAllStores(true);
          setSelectedStores([]);
        } else {
          const ids = storeArr.map((s) => (typeof s === "object" ? s.id : s));
          setAllStores(false);
          setSelectedStores(ids);
          hydratedFirstStore = ids[0] || "";
        }
      }
      prevStoreRef.current = String(hydratedFirstStore);
      storeHydratingRef.current = String(productStore) !== String(hydratedFirstStore);
      hydratedRef.current = true;
      appliedInitialCategoryRef.current = false;
    }
  }, [product, form]);

  // Only reapplies the product's originally-loaded category once, right
  // after it hydrates (categories for its store may still be loading at
  // that point). Without the guard this effect re-fires on every store
  // switch too (since `categories` is refetched per-store), stomping the
  // reset below with the stale category id.
  useEffect(() => {
    if (
      product.id &&
      categories.length > 0 &&
      product.category &&
      !appliedInitialCategoryRef.current
    ) {
      // A category just made from the form wins over the loaded one.
      if (!form.getValues("category")) form.setValue("category", parseJsonOrId(product.category));
      appliedInitialCategoryRef.current = true;
    }
  }, [categories, product.id, product.category, form]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    const current = String(productStore);
    if (prevStoreRef.current === current) {
      storeHydratingRef.current = false;
      return;
    }
    if (storeHydratingRef.current) return;
    form.setValue("category", "");
    prevStoreRef.current = current;
  }, [productStore, form]);

  useEffect(() => {
    if (product.id && taxOptions.length > 0 && product.tax) {
      const t =
        typeof product.tax === "string"
          ? (() => {
              try {
                return JSON.parse(product.tax);
              } catch {
                return product.tax;
              }
            })()
          : product.tax;
      const id = String(t?.id ?? t);
      form.setValue("tax", id);
    }
  }, [taxOptions, product.id, product.tax, form]);

  const isOption = form.watch("isOption");
  const hasModifiers = form.watch("hasModifiers");
  const tipeProduk = form.watch("tipeProduk");

  useEffect(() => {
    if (tipeProduk === "bahan_baku") {
      const storeId = selectedStores[0] || null;
      if (storeId) {
        checkStockOpnameExists(storeId)
          .then((res) => setNoStockOpname(!res?.data?.exists))
          .catch(() => setNoStockOpname(false));
      }
    } else {
      setNoStockOpname(false);
    }
  }, [tipeProduk, selectedStores]);

  useEffect(() => {
    if (product.id && product.composition) {
      const parsed =
        typeof product.composition === "string"
          ? JSON.parse(product.composition)
          : product.composition;
      setComposition(Array.isArray(parsed) ? parsed : []);
    }
  }, [product]);

  const editMutation = useMutation(editProduct, {
    onSuccess: async (_res, payload) => {
      await recipeDraft.save(product.id, isDraftPayload(payload) ? "draft" : "active");
      queryClient.invalidateQueries(["products"]);
      queryClient.invalidateQueries(["product-detail"]);
      queryClient.invalidateQueries(["product-edit", productId]);
      setIsSubmitting(false);
      setSuccessModal(true);
    },
    onError: (err) => {
      if (isSkuTaken(err)) {
        showSkuTaken({ err, form, setCurrentStep, fallback: t("apiError.code.SKU_TAKEN") });
        setIsSubmitting(false);
        return;
      }
      setModalMessage(
        err?.response?.data?.message || err.message || t("page.product.form.failedEditProduct")
      );
      setErrorModal(true);
      setIsSubmitting(false);
    }
  });

  const updateStorePriceMutation = useMutation(updateProductPriceByStore, {
    onSuccess: (res, variables) => {
      toast.success(t("page.product.form.success"), {
        description: t("page.product.form.storePriceUpdated")
      });
      const storeId = variables?.storePrices?.[0]?.storeId;
      const price = variables?.storePrices?.[0]?.price;
      if (storeId != null) {
        setSavedStorePriceMap((prev) => ({ ...prev, [storeId]: price }));
      }
      queryClient.invalidateQueries(["product-store-prices"]);
      setSavingStoreId(null);
    },
    onError: (err) => {
      setModalMessage(
        err?.response?.data?.message || t("page.product.form.storePriceUpdateFailed")
      );
      setErrorModal(true);
      setSavingStoreId(null);
    }
  });

  const handleSaveStorePrice = (storeId, price) => {
    setSavingStoreId(storeId);
    const payload = {
      productId,
      storePrices: [{ storeId, price: String(price) }]
    };
    updateStorePriceMutation.mutate(payload);
  };

  const canGoNext = () => {
    if (currentStep === 1) {
      const values = form.getValues();
      return !!values.nameProduct && !!values.category;
    }
    if (currentStep === 2) {
      const values = form.getValues();
      return !!values.price;
    }
    return true;
  };

  const handleNext = () => {
    if (!canGoNext()) {
      let msg =
        currentStep === 1
          ? t("page.product.form.requiredStep1Edit")
          : t("page.product.form.requiredStep2Edit");
      toast.error(t("page.product.form.completeData"), { description: msg });
      return;
    }
    setCurrentStep((prev) => Math.min(prev + 1, 3));
  };

  const handlePrev = () => setCurrentStep((prev) => Math.max(prev - 1, 1));

  const handleSave = async (values, saveAsDraft = false) => {
    // F9-25: per-store prices are only persisted via each row's own Save
    // button; the main product save must not silently discard pending edits.
    if (!saveAsDraft && isSuperAdmin) {
      const dirtyStorePrices = getUnsavedStorePriceRows(storePrices, savedStorePriceMap);
      if (dirtyStorePrices.length > 0) {
        setModalMessage(
          `${t(
            "page.product.form.unsavedStorePrices",
            "Simpan harga per toko terlebih dahulu"
          )}: ${dirtyStorePrices.map((sp) => sp.storeName || sp.storeId).join(", ")}`
        );
        setErrorModal(true);
        return;
      }
    }
    if (!allStores && selectedStores.length === 0 && !saveAsDraft) {
      form.setError("store", { message: t("page.product.form.selectStoreError") });
      return;
    }
    form.clearErrors("store");
    // FR-06: a finished good from an inventory item needs specific outlets,
    // each with its item; it has no stock or minimum of its own.
    const linksItemOnSave = isInventoryItemMode(values.inventoryMode);
    if (linksItemOnSave && !saveAsDraft) {
      const message =
        allStores || selectedStores.length === 0
          ? t("page.product.form.inventoryLink.needsStore")
          : missingLinkStores(inventoryLinks, selectedStores).length > 0
            ? t("page.product.form.inventoryLink.required")
            : "";
      if (message) {
        setLinkError(message);
        setCurrentStep(2);
        toast.error(message);
        return;
      }
    }
    setLinkError("");
    if (recipeDraft.invalid) {
      setCurrentStep(2);
      toast.error(t("page.product.form.recipeDraft.invalid"));
      return;
    }
    if (values.tipeProduk === "bahan_baku" && !saveAsDraft) {
      try {
        const storeId = selectedStores[0] || null;
        if (storeId) {
          const res = await checkStockOpnameExists(storeId);
          if (!res?.data?.exists) {
            toast.warning(t("page.product.form.noStockOpname"), {
              description: t("page.product.form.noStockOpnameDesc")
            });
          }
        }
      } catch {
        // silent - non-blocking check
      }
    }

    setIsSubmitting(true);
    const data = {
      id: productId,
      nameProduct: values.nameProduct,
      barcode: values.barcode,
      brand: values.brand,
      sku: values.sku,
      category: values.category,
      tax: values.tax,
      price: values.price,
      costPrice: values.costPrice,
      priceTiers: priceTiers.length > 0 ? priceTiers : [],
      ...(linksItemOnSave
        ? { inventoryLinks: linksPayload(inventoryLinks, selectedStores) }
        : { stock: values.stock, minStock: values.minStock }),
      inventoryMode: values.inventoryMode || "stocked",
      unit: values.unit,
      baseUnit: values.baseUnit,
      allowDecimalQty: values.allowDecimalQty === true,
      conversionFactor: values.conversionFactor || 1,
      point: values.point,
      redeemPoints: values.redeemPoints,
      estimationTime: values.estimationTime,
      description: values.description,
      status: saveAsDraft ? "draft" : values.status ? "active" : "inactive",
      isAvailable: values.isAvailable,
      tipeProduk: values.tipeProduk,
      isOption: !!isOption,
      hasModifiers: !!hasModifiers,
      options:
        isOption && variantGroups.length > 0
          ? variantGroups
              .map((g) => ({
                ...g,
                options: (g.options || [])
                  .filter((o) => o.name && o.name.trim())
                  .map((o) => ({ ...o, name: o.name.trim() }))
              }))
              .filter((g) => g.name && g.name.trim() && g.options.length > 0)
          : [],
      modifiers:
        hasModifiers && modifierItems.length > 0
          ? modifierItems
              .filter((m) => m.name && m.name.trim())
              .map((m) => ({ ...m, name: m.name.trim(), price: Number(m.price) || 0 }))
          : [],
      ...(storesTouchedRef.current
        ? {
            stores: storesForSave({
              allStores,
              selectedStores,
              locations,
              userStore: user?.store
            })
          }
        : {}),
      createdBy: user?.id,
      modifiedBy: user?.id
    };

    if (productImages.length > 0) {
      const manifest = [];
      let newIdx = 0;
      productImages.forEach((img) => {
        if (img.isNew) {
          manifest.push(`file:${newIdx}`);
          newIdx += 1;
        } else {
          manifest.push(img.url);
        }
      });
      data.imageOrder = JSON.stringify(manifest);
      const newFiles = productImages.filter((img) => img.isNew).map((img) => img.file);
      if (newFiles.length > 0) data.images = newFiles;
    }

    const payload = normalizePayload(data, {
      isFormData: true,
      jsonFields: ["stores", "options", "modifiers", "priceTiers", "inventoryLinks"],
      clearableFields: ["barcode", "brand", "description", "tax"]
    });

    editMutation.mutate(payload);
  };

  const onSubmit = (values) => handleSave(values, false);
  const { handleSubmit, confirmModal } = useConfirmSubmit(form, onSubmit);

  if (isError) return <AbortController refetch={refetch} />;

  if (loadingProduct) {
    return (
      <div className="space-y-6">
        <div>
          <PageHeader
            breadcrumbs={[
              {
                label: t("breadcrumb.home"),
                href: "/dashboard-super-admin",
                i18nKey: "breadcrumb.home"
              },
              { label: t("page.product.form.productList"), href: "/product-list" },
              { label: t("page.product.form.editTitle") }
            ]}
            title={t("page.product.form.editTitle")}
            description={t("common.loading")}
            backLink="/product-list"
            onBack={requestLeave}
          />
        </div>
        <div className="bg-card p-6 rounded-xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-border overflow-hidden space-y-6">
          <Skeleton className="h-10 w-full" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <Skeleton className="h-10 w-full" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!productId || (!loadingProduct && !product.id)) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground gap-3">
        <Info size={48} className="opacity-30" />
        <p>{t("page.product.detail.notFound")}</p>
        <Button variant="outline" onClick={() => navigate("/product-list")}>
          {t("page.product.form.back")}
        </Button>
      </div>
    );
  }

  const editRecipeButton =
    productionOn && existingBom ? (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        onClick={() => navigate(`/bom/add?id=${existingBom.id}`)}>
        <Layers size={14} /> {t("page.recipeHpp.editRecipe")}
      </Button>
    ) : null;

  const previewValues = form.getValues();
  const selectedCategory = categories.find((c) => String(c.id) === String(previewValues.category));
  const storeName =
    locations.find((l) => String(l.id) === String(productStore))?.name ||
    productStore ||
    "Nama Toko";
  const previewData = {
    name: previewValues.nameProduct || "",
    description: previewValues.description || "",
    price: previewValues.price || 0,
    image: productImages[0]?.url || null,
    category:
      selectedCategory?.nameCategory || selectedCategory?.name || previewValues.category || "",
    categoryIcon: selectedCategory?.image || selectedCategory?.icon || "fastfood",
    storeName,
    stock: previewValues.stock ?? 0,
    minStock: previewValues.minStock ?? 0,
    estimatedTime: previewValues.estimationTime || 15,
    isOption: !!isOption,
    hasModifiers: !!hasModifiers,
    isAvailable: previewValues.isAvailable !== false,
    isPromo: false,
    ingredients: composition
      .map((c) => (typeof c.name === "string" && c.name.trim() ? c.name.trim() : ""))
      .filter(Boolean),
    variantGroups,
    modifierItems
  };

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          {
            label: t("breadcrumb.home"),
            href: "/dashboard-super-admin",
            i18nKey: "breadcrumb.home"
          },
          { label: t("breadcrumb.product"), href: "/product-list" },
          { label: product.nameProduct || t("page.product.edit.title") }
        ]}
        title={`${t("page.product.edit.editLabel")} ${product.nameProduct || t("page.product.edit.title")}`}
        description={t("page.product.edit.description")}
        backLink="/product-list"
        onBack={requestLeave}>
        <UserGuide guideKey="add-product" />
      </PageHeader>

      <Form {...form}>
        <form onSubmit={handleSubmit}>
          <div className="bg-muted p-1 rounded-md mb-6">
            <div className="grid grid-cols-3 gap-1">
              {[
                {
                  num: 1,
                  title: t("page.product.step.info")
                },
                {
                  num: 2,
                  title: t("page.product.step.price")
                },
                {
                  num: 3,
                  title: t("page.product.step.media")
                }
              ].map((s) => {
                const isActive = s.num === currentStep;
                // Simplify: using a mock validation state for now as edit view
                // doesn't have the same mandatory field tracking in EditProduct
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => setCurrentStep(s.num)}
                    className={`flex items-center justify-center gap-2 py-2 px-4 rounded-sm text-sm font-medium transition-all ${
                      isActive
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}>
                    <div className={`w-2 h-2 rounded-full bg-muted-foreground/40`} />
                    {s.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <div className="lg:col-span-2 space-y-6">
              <FormField
                control={form.control}
                name="store"
                render={() => (
                  <FormItem>
                    <FormControl>
                      <StoreSelectCard
                        locations={locations}
                        selectedStores={selectedStores}
                        onChange={(stores) => {
                          markStoresTouched();
                          setSelectedStores(stores);
                          form.clearErrors("store");
                        }}
                        isSuperAdmin={isSuperAdmin}
                        user={user}
                        t={t}
                        title={t("page.product.add.storeSection.title")}
                        description={t("page.product.add.storeSection.desc")}
                        noStoreLabel={t("page.product.add.storeSection.noStore")}
                        addStoreLabel={t("page.product.add.storeSection.addStore")}
                        storeInfoLabel={t("page.product.add.storeInfo")}
                        allStoresDescription={t("page.product.add.storeSection.allStoresDesc")}
                        allStores={allStores}
                        onAllStoresChange={(val) => {
                          markStoresTouched();
                          setAllStores(val);
                          form.clearErrors("store");
                        }}
                        navigate={navigate}
                        mandatory={true}
                        locationsLoading={locsLoading || locsFetching}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {currentStep === 1 && (
                <ProductInfoStep
                  form={form}
                  categories={categories}
                  noCategories={noCategories}
                  categoryStores={categoryStores}
                  taxOptions={taxOptions}
                  isSuperAdmin={isSuperAdmin}
                  noStockOpname={noStockOpname}
                  optionalOpen={optionalOpen}
                  onOptionalOpenChange={setOptionalOpen}
                />
              )}
              {currentStep === 2 && (
                <ProductPricingStep
                  form={form}
                  linksItem={linksItem}
                  linkStores={(allStores ? [] : selectedStores).map((id) => ({
                    id,
                    name:
                      storeNames.get(String(id)) ||
                      locations.find((l) => String(l.id) === String(id))?.name ||
                      ""
                  }))}
                  inventoryLinks={inventoryLinks}
                  onInventoryLinksChange={(links) => {
                    setInventoryLinks(links);
                    setLinkError("");
                  }}
                  linkError={linkError}
                  linkedCost={linkedCost}
                  productId={product.id}
                  savedMode={product.inventoryMode}
                  inventoryLinkNote={
                    Number(product.stock) > 0 && (
                      <p className="mt-2 text-xs text-amber-700 dark:text-amber-400" role="note">
                        {t("page.product.form.inventoryLink.oldStockUnused", {
                          stock: Number(product.stock).toLocaleString("id-ID")
                        })}
                      </p>
                    )
                  }
                  costing={bomCosting}
                  costingStore={costingStore}
                  draftCosting={recipeDraft.costing}
                  recipeCard={
                    (usesRecipe || (!productionOn && showRecipe)) && (
                      <ProductRecipeCard
                        action={
                          editRecipeButton ||
                          (productionOn && !recipeDraft.active && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="gap-1.5 shrink-0"
                              onClick={() => navigate(`/bom/add?productId=${product.id}`)}>
                              <Layers size={14} />
                              {t("page.product.form.createBom")}
                            </Button>
                          ))
                        }>
                        {/* BA finding #3: a saved recipe is owned by the BOM (single
                        source), read-only here and changed on the BOM page. The
                        first one can be typed here, like on Tambah Produk. */}
                        {recipeDraft.active ? (
                          <RecipeDraftEditor {...recipeDraft.editorProps} />
                        ) : hasCosting || showRecipe ? (
                          <div className="space-y-4">
                            {productionOn && (
                              <p className="text-xs text-muted-foreground -mt-2">
                                {t("page.product.form.recipeFromBom")}
                              </p>
                            )}
                            {hasCosting ? (
                              <ProductRecipeCosting
                                form={form}
                                costing={bomCosting}
                                storeId={costingStore}
                              />
                            ) : (
                              <ul className="divide-y divide-border rounded-lg border border-border">
                                {composition.map((c, i) => (
                                  <li
                                    key={c.ingredientId ?? c.id ?? i}
                                    className="flex items-center justify-between px-4 py-2.5 text-sm">
                                    <span className="text-foreground">{c.name}</span>
                                    <span className="font-mono text-muted-foreground">
                                      {formatQty(c.qty, c.unit)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            {t("page.product.form.noBomYet")}
                          </p>
                        )}
                      </ProductRecipeCard>
                    )
                  }
                  editRecipe={editRecipeButton}>
                  {/* Harga per Toko */}
                  {isSuperAdmin && (
                    <div className="bg-card rounded-xl shadow-sm border border-border p-6">
                      <div className="flex items-center gap-2 pb-4 border-b border-border mb-5">
                        <Store size={18} className="text-primary" />
                        <h3 className="text-base font-semibold text-foreground">
                          {t("page.product.form.storePriceSection")}
                        </h3>
                      </div>
                      {locations.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          {t("page.product.form.loadingStores")}
                        </p>
                      ) : storePricesLoading ? (
                        <p className="text-sm text-muted-foreground">
                          {t("page.product.form.loadingStorePrices")}
                        </p>
                      ) : storePricesError ? (
                        <div className="flex flex-wrap items-center gap-3 text-sm text-destructive">
                          <span>{t("page.product.form.storePricesLoadFailed")}</span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => refetchStorePrices()}>
                            {t("common.retry")}
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {storePrices.map((sp) => (
                            <div key={sp.storeId} className="bg-muted/30 rounded-lg p-4">
                              <div className="flex items-center gap-2">
                                <div className="flex-1">
                                  <p className="text-sm font-medium text-foreground">
                                    {sp.storeName}
                                  </p>
                                  {!(sp.storeId in savedStorePriceMap) && (
                                    <p className="text-xs text-muted-foreground">
                                      {t("page.product.form.storePriceUsesBase")}
                                    </p>
                                  )}
                                </div>
                                <div className="relative w-40 shrink-0">
                                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                                    Rp
                                  </span>
                                  <Input
                                    type="number"
                                    aria-label={`${t("page.product.form.storePriceSection")} ${sp.storeName}`}
                                    placeholder={Number(form.watch("price") || 0).toLocaleString(
                                      "id-ID"
                                    )}
                                    value={sp.price ?? ""}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setStorePrices((prev) =>
                                        prev.map((p) =>
                                          p.storeId === sp.storeId ? { ...p, price: val } : p
                                        )
                                      );
                                    }}
                                    className="h-9 text-sm pl-8"
                                  />
                                </div>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="success"
                                  loading={savingStoreId === sp.storeId}
                                  disabled={String(sp.price ?? "") === ""}
                                  disabledReason={t("page.product.form.storePriceEmptyReason")}
                                  onClick={() => handleSaveStorePrice(sp.storeId, sp.price)}
                                  className="h-9 shrink-0">
                                  {t("page.product.form.saveStorePrice")}
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </ProductPricingStep>
              )}
              {currentStep === 3 && <ProductExtrasStep form={form} extras={extras} />}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="form-actions">
            <Button
              type="button"
              variant="outline"
              onClick={requestLeave}
              className="gap-2 w-full sm:w-auto">
              <X size={18} /> {t("page.product.form.cancel")}
            </Button>
            <div className="flex items-center gap-3">
              {currentStep > 1 && (
                <Button type="button" variant="outline" onClick={handlePrev} className="gap-2">
                  <ChevronLeft size={18} /> {t("page.product.form.prev")}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowPreview(true)}
                className="gap-2">
                <Eye size={18} /> {t("page.product.form.preview")}
              </Button>
              {currentStep < 3 ? (
                <Button type="button" onClick={handleNext} className="gap-2 shadow-md">
                  {t("page.product.form.next")} <ChevronRight size={18} />
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="draft"
                    onClick={() => setDraftModal(true)}
                    disabled={isSubmitting}
                    className="gap-2 shadow-md">
                    <Save size={18} />
                    {t("page.product.form.saveDraft")}
                  </Button>
                  <Button
                    variant="success"
                    type="button"
                    onClick={() => {
                      if (!allStores && selectedStores.length === 0) {
                        form.setError("store", {
                          message: t("page.product.form.selectStoreError")
                        });
                        return;
                      }
                      form.clearErrors("store");
                      handleSubmit();
                    }}
                    disabled={isSubmitting}
                    className="gap-2 shadow-md">
                    <Save size={18} />
                    {t("page.product.form.saveEdit")}
                  </Button>
                </>
              )}
            </div>
          </div>
        </form>
      </Form>

      {isSubmitting && <Loading fullscreen size="lg" label={t("page.product.form.savingEdit")} />}
      {savingStoreId && <Loading fullscreen size="lg" label={t("common.saving")} />}

      <Modal type="confirm" {...confirmModal()} />

      <Modal
        type="error"
        open={errorModal}
        onOpenChange={setErrorModal}
        title={t("common.error")}
        description={modalMessage}
        onConfirm={() => setErrorModal(false)}
      />

      <Modal
        type="success"
        open={successModal}
        onOpenChange={setSuccessModal}
        title={t("page.product.form.successEditTitle")}
        description={t("page.product.form.successEditDesc")}
        onConfirm={() => setTimeout(() => navigate("/product-list"), 150)}
      />

      <Modal
        type="confirm"
        open={cancelModal}
        onOpenChange={setCancelModal}
        title={t("modal.cancelTitle")}
        description={t("modal.cancelDescription")}
        confirmText={t("modal.yesCancel")}
        onConfirm={() => setTimeout(leave, 150)}
      />

      <Modal
        type="confirm"
        open={draftModal}
        onOpenChange={setDraftModal}
        title={t("page.product.form.saveDraftTitle")}
        description={t("page.product.form.saveDraftDesc")}
        confirmText={t("page.product.form.saveDraftConfirm")}
        onConfirm={() => {
          setDraftModal(false);
          const values = form.getValues();
          if (!values.nameProduct?.trim()) {
            form.setError("nameProduct", { message: t("page.product.form.requiredName") });
            setCurrentStep(1);
            toast.error(t("page.product.form.requiredName"));
            return;
          }
          handleSave(values, true);
        }}
      />

      <ProductPreview open={showPreview} onOpenChange={setShowPreview} product={previewData} />
      <Modal
        type="confirm"
        open={!!confirmAction}
        onOpenChange={(o) => !o && setConfirmAction(null)}
        title={confirmAction?.title}
        description={confirmAction?.description}
        confirmText={t("page.product.form.confirmDelete")}
        onConfirm={() => {
          confirmAction?.onConfirm?.();
          setConfirmAction(null);
        }}
      />
    </div>
  );
};

export default EditProduct;
