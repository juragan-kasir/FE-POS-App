import React, { useState } from "react";
import { useCookies } from "react-cookie";
import { useQuery } from "react-query";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Circle, Rocket } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { useStore } from "@/contexts/StoreContext";
import { useLocations } from "@/queries/useLocations";
import { getAllProductTable } from "@/services/product";
import { getEffectiveTax } from "@/services/tax-config";
import { getAllTypePayment } from "@/services/type-payment";
import { getAllUsers } from "@/services/user";
import { getOrdersByStore } from "@/services/order";
import {
  buildSetupProgress,
  countOf,
  dismissSetup,
  isSetupDismissed,
  taxReady
} from "@/lib/setup-progress";

const QUIET = { staleTime: 60000, retry: false, refetchOnWindowFocus: false };

// sumber: juragan-kasir header spec v1 — slot "setup" (pil "Mulai di sini n/6").
// Hanya untuk owner (super_admin). Hilang saat semua langkah selesai atau disembunyikan.
export default function SetupProgressButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [cookie] = useCookies();
  const user = cookie?.user;
  const userKey = user?.id ?? user?.userName ?? "anon";
  const isOwner = user?.roleType === "super_admin";
  const { activeStoreId } = useStore() || {};
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(() => isSetupDismissed(userKey));
  const enabled = isOwner && !hidden;
  const store = activeStoreId || user?.store || "";

  const locations = useLocations("active", { enabled });
  const products = useQuery(
    ["setup", "products", store],
    () => getAllProductTable({ location: store, limit: 1, page: 1, statusProduct: "active" }),
    { ...QUIET, enabled: enabled && !!store }
  );
  const tax = useQuery(["setup", "tax", store], () => getEffectiveTax({ store }), {
    ...QUIET,
    enabled: enabled && !!store
  });
  const payments = useQuery(
    ["setup", "payments", store],
    () => getAllTypePayment({ store, status: "active", page: 1, limit: 1 }),
    { ...QUIET, enabled: enabled && !!store }
  );
  const users = useQuery(["setup", "users"], () => getAllUsers({ page: 1, limit: 2 }), {
    ...QUIET,
    enabled
  });
  const sales = useQuery(
    ["setup", "sales", store],
    () => getOrdersByStore({ location: store, page: 1, limit: 1, paymentStatus: "paid" }),
    { ...QUIET, enabled: enabled && !!store }
  );

  if (!enabled) return null;
  const loading = [locations, products, tax, payments, users, sales].some((q) => q.isLoading);
  if (loading) return null;

  const progress = buildSetupProgress({
    locations: countOf(locations.data),
    products: countOf(products.data),
    tax: taxReady(tax.data),
    payments: countOf(payments.data),
    users: countOf(users.data),
    sales: countOf(sales.data)
  });
  if (progress.done === progress.total) return null;

  const go = (to) => {
    setOpen(false);
    navigate(to);
  };

  return (
    <>
      <button
        type="button"
        data-slot="setup"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2 text-xs font-semibold text-primary transition-colors hover:bg-primary/15 sm:px-3">
        <Rocket size={14} />
        <span className="hidden sm:inline">
          {t("header.startHere", { defaultValue: "Mulai di sini" })}
        </span>
        <span className="tabular-nums">
          {progress.done}/{progress.total}
        </span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {t("header.startHereTitle", { defaultValue: "Siap jualan dalam 6 langkah" })}
            </DialogTitle>
            <DialogDescription>
              {t("header.startHereDesc", {
                done: progress.done,
                total: progress.total,
                defaultValue:
                  "{{done}} dari {{total}} selesai. Status dihitung otomatis dari data tokomu."
              })}
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-1.5">
            {progress.steps.map((step) => (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => go(step.to)}
                  className="flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-accent">
                  {step.done ? (
                    <CheckCircle2
                      size={18}
                      className="mt-0.5 shrink-0 text-emerald-600"
                      aria-label="Selesai"
                    />
                  ) : (
                    <Circle
                      size={18}
                      className="mt-0.5 shrink-0 text-muted-foreground"
                      aria-label="Belum"
                    />
                  )}
                  <span className="min-w-0">
                    <span
                      className={`block text-sm font-medium ${step.done ? "text-muted-foreground line-through" : ""}`}>
                      {t(`header.setup.${step.id}.title`, { defaultValue: step.title })}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {t(`header.setup.${step.id}.hint`, { defaultValue: step.hint })}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            onClick={() => {
              dismissSetup(userKey);
              setHidden(true);
              setOpen(false);
            }}
            className="self-start text-xs text-muted-foreground underline-offset-2 hover:underline">
            {t("header.startHereHide", { defaultValue: "Sembunyikan, saya sudah paham" })}
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
