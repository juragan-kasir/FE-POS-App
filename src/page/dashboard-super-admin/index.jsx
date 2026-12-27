import React, { useState, useMemo, useEffect } from "react";
import { useQuery } from "react-query";
import { useNavigate } from "react-router-dom";
import { useStore } from "@/contexts/StoreContext";
import { RefreshCw, BellRing, Calendar } from "lucide-react";
import { getSuperAdminDashboard } from "@/services/dashboard";
import { getUpcomingPayments } from "@/services/expense";
import { getAllProductTable } from "@/services/product";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import AbortController from "@/components/organism/abort-controller";
import { isGlobalSuperAdmin } from "@/utils/role";
import KpiCards from "@/components/dashboard-super-admin/KpiCards";
import SalesTrendChart from "@/components/dashboard-super-admin/SalesTrendChart";
import PaymentBreakdown from "@/components/dashboard-super-admin/PaymentBreakdown";
import StorePerformance from "@/components/dashboard-super-admin/StorePerformance";
import FinanceSection from "@/components/dashboard-super-admin/FinanceSection";
import OperationsSection from "@/components/dashboard-super-admin/OperationsSection";
import CustomersSection from "@/components/dashboard-super-admin/CustomersSection";
import ActivitySection from "@/components/dashboard-super-admin/ActivitySection";
import { formatCurrencyRupiah } from "@/utils/formatter-currency";
import { buildDashboardQueryParams } from "@/lib/dashboard-query";
import { useLocations } from "@/queries/useLocations";
import PageHeader from "@/components/ui/PageHeader";
import QuickExpense from "@/components/dashboard/QuickExpense";
import PrinterDialogButton from "@/components/organism/PrinterDialogButton";
import PosWelcomeModal from "@/components/organism/PosWelcomeModal";
import { usePosWelcome } from "@/hooks/usePosWelcome";
import BackupStatusCard from "@/components/dashboard/BackupStatusCard";
import { useUserSession } from "@/hooks/useUserSession";
import { useModuleOn } from "@/state/modules";
import { hasMenuAccess } from "@/utils/permission";

const SHORT_DATE = { day: "numeric", month: "short", year: "numeric" };
const PRESETS = ["today", "7d", "30d", "thisMonth", "lastMonth", "all", "custom"];
// The server falls back to the current month when no range is sent, so "all"
// sends a start before the first possible sale.
const FIRST_DAY = new Date(2000, 0, 1).toISOString();

const customRange = (from, to) => ({
  startDate: new Date(from.getFullYear(), from.getMonth(), from.getDate()).toISOString(),
  endDate: new Date(to.getFullYear(), to.getMonth(), to.getDate(), 23, 59, 59, 999).toISOString()
});

const getRange = (key) => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // The whole of today: an expense dated today is stored at 07:00 WIB, so a
  // range ending "now" left it out of the profit in the early morning.
  const todayEnd = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  ).toISOString();
  if (key === "today") {
    return { startDate: todayStart.toISOString(), endDate: todayEnd };
  }
  if (key === "7d") {
    return {
      startDate: new Date(todayStart.getTime() - 6 * 86400000).toISOString(),
      endDate: todayEnd
    };
  }
  if (key === "30d") {
    return {
      startDate: new Date(todayStart.getTime() - 29 * 86400000).toISOString(),
      endDate: todayEnd
    };
  }
  if (key === "thisMonth") {
    return {
      startDate: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
      endDate: todayEnd
    };
  }
  if (key === "lastMonth") {
    return {
      startDate: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(),
      endDate: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999).toISOString()
    };
  }
  return { startDate: FIRST_DAY, endDate: todayEnd };
};

const DashboardSuperAdmin = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "en" ? "en-US" : "id-ID";
  const { activeStoreId, activeStoreName } = useStore();
  const navigate = useNavigate();
  // Owner/super admin lands here (getDashboardHref), not on /dashboard-admin.
  const user = useUserSession();
  const canBackup = isGlobalSuperAdmin(user) && hasMenuAccess(user, "/backup", ["view"]);
  const [preset, setPreset] = useState("thisMonth");
  const [dateRange, setDateRange] = useState(() => getRange("thisMonth"));

  const storeFilter = activeStoreId ? String(activeStoreId) : null;

  const { data: locationsData } = useLocations("active", { staleTime: 5 * 60 * 1000 });
  const locations = locationsData?.data || [];

  // DR-34: bagian milik modul yang mati tidak ditampilkan.
  const expenseOn = useModuleOn("finance");
  const membershipOn = useModuleOn("membership");
  const { data: upcomingData } = useQuery(
    ["expense-upcoming", storeFilter],
    () => getUpcomingPayments({ location: storeFilter || undefined, days: 7 }),
    { staleTime: 60000, enabled: expenseOn }
  );
  const upcoming = (expenseOn && upcomingData?.data) || [];
  const upcomingCount = upcoming.length;

  const queryParams = useMemo(
    () => buildDashboardQueryParams({ storeFilter, dateRange }),
    [storeFilter, dateRange]
  );

  const {
    data: dashData,
    isLoading,
    isError,
    error,
    refetch,
    isFetching
  } = useQuery(["dashboard-super-admin", queryParams], () => getSuperAdminDashboard(queryParams), {
    enabled: true,
    staleTime: 0
  });

  const d = dashData?.data || {};
  const summary = d.summary || {};

  // A brand-new account (no store, orders, members or products anywhere) gets the
  // POS welcome once per browser. The summary's activeProducts is not
  // computed by the server, so products are counted from the catalog.
  const { data: productCountData, isSuccess: productCountLoaded } = useQuery(
    ["dashboard-super-admin-product-count"],
    () => getAllProductTable({ location: "", page: 1, limit: 1, statusProduct: "all" }),
    { staleTime: 5 * 60 * 1000, retry: 1 }
  );
  // get-product-all reports the catalog size as stats.total (whatever the
  // status filter) and the filtered count as pagination.totalItems.
  const productTotal = Number(
    productCountData?.stats?.total ?? productCountData?.pagination?.totalItems ?? 0
  );
  const { data: anyStoreData, isSuccess: anyStoreLoaded } = useLocations("all", {
    staleTime: 5 * 60 * 1000
  });
  const storeCount = (anyStoreData?.data || []).length;
  const welcome = usePosWelcome(
    !isLoading &&
      !isError &&
      productCountLoaded &&
      anyStoreLoaded &&
      storeCount === 0 &&
      Number(summary.orders || 0) === 0 &&
      Number(summary.revenue || 0) === 0 &&
      Number(summary.totalMembers || 0) === 0 &&
      productTotal === 0
  );
  const selectedStoreName = locations.find((l) => String(l.id) === String(storeFilter))?.name;

  const startText = new Date(dateRange.startDate).toLocaleDateString(locale, SHORT_DATE);
  const endText = new Date(dateRange.endDate).toLocaleDateString(locale, SHORT_DATE);
  const datesLabel = startText === endText ? startText : `${startText} – ${endText}`;
  const periodLabel = preset === "all" ? t("page.dashboardSuperAdmin.meta.allTime") : datesLabel;
  // The period label follows the active language, so it is derived here
  // instead of being stored with the range.
  const rangeLabel = t(`page.dashboardSuperAdmin.range.${preset}`, {
    month: new Date().toLocaleDateString(locale, { month: "long", year: "numeric" }),
    dates: datesLabel
  });

  // The outlet is chosen in the app header; the page only says which one.
  const scopeLabel = storeFilter
    ? selectedStoreName ||
      activeStoreName ||
      t("page.dashboardSuperAdmin.meta.storeFallback", { id: storeFilter })
    : t("page.dashboardSuperAdmin.allStores");

  useEffect(() => {
    document.title = t("page.dashboardSuperAdmin.documentTitle");
  }, [t]);

  const handlePreset = (key) => {
    setPreset(key);
    // "Pilih Tanggal" starts from the dates on screen, so nothing jumps.
    if (key === "custom") {
      if (preset === "all") setDateRange(getRange("thisMonth"));
      return;
    }
    setDateRange(getRange(key));
  };

  const fromDate = new Date(dateRange.startDate);
  const toDate = new Date(dateRange.endDate);
  const pickFrom = (day) => day && setDateRange(customRange(day, day > toDate ? day : toDate));
  const pickTo = (day) => day && setDateRange(customRange(day < fromDate ? day : fromDate, day));
  const afterToday = (day) => day > new Date();

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("page.dashboardSuperAdmin.title")}
        description={`${scopeLabel} · ${periodLabel}`}
        dynamicInfo={false}>
        <PrinterDialogButton />
        <div className="flex w-full items-center gap-2 lg:w-auto">
          <div
            role="group"
            aria-label={t("page.dashboardSuperAdmin.meta.period")}
            className="flex min-w-0 flex-1 overflow-x-auto rounded-lg bg-muted p-1 lg:flex-none">
            {PRESETS.map((key) => (
              <button
                type="button"
                key={key}
                aria-pressed={preset === key}
                onClick={() => handlePreset(key)}
                className={`h-8 flex-1 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors ${
                  preset === key
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}>
                {t(`page.dashboardSuperAdmin.preset.${key}`)}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 shrink-0"
            aria-label={t("page.dashboardSuperAdmin.reload")}
            title={t("page.dashboardSuperAdmin.reload")}
            onClick={() => refetch()}
            disabled={isFetching}>
            <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} />
          </Button>
        </div>
      </PageHeader>

      {preset === "custom" && (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-end">
          <div className="space-y-1.5 sm:w-52">
            <Label htmlFor="dashboard-from">{t("page.dashboardSuperAdmin.custom.from")}</Label>
            <DatePicker
              id="dashboard-from"
              date={fromDate}
              setDate={pickFrom}
              disabledDates={afterToday}
            />
          </div>
          <div className="space-y-1.5 sm:w-52">
            <Label htmlFor="dashboard-to">{t("page.dashboardSuperAdmin.custom.to")}</Label>
            <DatePicker
              id="dashboard-to"
              date={toDate}
              setDate={pickTo}
              disabledDates={afterToday}
            />
          </div>
        </div>
      )}

      <QuickExpense />

      {upcomingCount > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-start gap-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
          <div className="h-9 w-9 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <BellRing size={18} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              {t("page.expense.upcoming.title")}
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
              {t("page.expense.list.upcomingDesc", { count: upcomingCount })}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {upcoming.slice(0, 5).map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => navigate(`/detail-expense?id=${p.id}`)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white dark:bg-background border border-amber-300 dark:border-amber-700 text-xs font-medium text-amber-800 dark:text-amber-200 hover:border-amber-400 transition-colors">
                  <Calendar size={12} className="shrink-0" />
                  <span className="truncate max-w-[180px]">{p.description || "-"}</span>
                  <span className="text-amber-500 dark:text-amber-400 whitespace-nowrap">
                    · {t("page.expense.upcoming.dueIn")}{" "}
                    {Math.ceil((new Date(p.nextDueDate).getTime() - Date.now()) / 86400000)}{" "}
                    {t("page.expense.upcoming.days")}
                  </span>
                  {p.storeName && (
                    <span className="text-amber-500 dark:text-amber-400 whitespace-nowrap">
                      · {p.storeName}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <AbortController refetch={refetch} error={error} />
      ) : (
        <>
          <KpiCards summary={summary} compare={preset !== "all"} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <SalesTrendChart kpiTrend={d.kpiTrend} filterLabel={rangeLabel} />
            <PaymentBreakdown paymentBreakdown={d.paymentBreakdown} />
          </div>

          <StorePerformance storePerformance={d.storePerformance} totalRevenue={summary.revenue} />

          <FinanceSection finance={d.finance} summary={summary} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className={membershipOn ? "lg:col-span-8" : "lg:col-span-12"}>
              <OperationsSection operations={d.operations} />
            </div>
            {membershipOn && (
              <div className="lg:col-span-4">
                <CustomersSection customers={d.customers} />
              </div>
            )}
          </div>

          <ActivitySection activity={d.activity} />

          {canBackup && <BackupStatusCard />}

          <div className="flex items-center justify-between px-2 text-xs text-muted-foreground">
            <span>
              {t("page.dashboardSuperAdmin.footer.totalRevenue")}{" "}
              <span className="font-semibold text-foreground">
                {formatCurrencyRupiah(summary.revenue)}
              </span>
            </span>
            <span>
              {t("page.dashboardSuperAdmin.footer.summary", {
                orders: summary.orders,
                items: summary.itemsSold,
                members: summary.totalMembers
              })}
            </span>
          </div>
        </>
      )}
      <PosWelcomeModal open={welcome.open} onOpenChange={welcome.onOpenChange} />
    </div>
  );
};

const DashboardSkeleton = () => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[...Array(8)].map((_, i) => (
        <div key={i} className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-start justify-between mb-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-4 rounded" />
          </div>
          <Skeleton className="h-7 w-28 mb-2" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 bg-card rounded-xl border border-border p-5">
        <Skeleton className="h-5 w-40 mb-2" />
        <Skeleton className="h-3 w-56 mb-4" />
        <Skeleton className="h-[280px] w-full rounded-lg" />
      </div>
      <div className="lg:col-span-4 bg-card rounded-xl border border-border p-5">
        <Skeleton className="h-5 w-40 mb-2" />
        <Skeleton className="h-3 w-56 mb-4" />
        <Skeleton className="h-[180px] w-full rounded-lg" />
        <Skeleton className="h-4 w-full mt-4" />
        <Skeleton className="h-4 w-full mt-2" />
      </div>
    </div>
    <div className="bg-card rounded-xl border border-border p-5">
      <Skeleton className="h-5 w-56 mb-4" />
      <Skeleton className="h-[260px] w-full rounded-lg" />
    </div>
    <div className="bg-card rounded-xl border border-border p-5">
      <Skeleton className="h-5 w-40 mb-4" />
      <Skeleton className="h-[280px] w-full rounded-lg" />
    </div>
  </div>
);

export default DashboardSuperAdmin;
