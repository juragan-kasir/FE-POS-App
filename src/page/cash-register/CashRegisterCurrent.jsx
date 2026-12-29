import React from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "react-query";
import { useCookies } from "react-cookie";
import { useTranslation } from "react-i18next";
import { DollarSign, Wallet, Receipt } from "lucide-react";
import { getCurrentCashRegister } from "@/services/cash-register";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import AbortController from "@/components/organism/abort-controller";
import NoStore from "@/components/ui/NoStore";
import PageHeader from "@/components/ui/PageHeader";
import MenuTabs from "@/components/ui/MenuTabs";
import { formatStoreDate, formatStoreTime } from "@/utils/storeTimezone";
import HorizontalScrollArea from "@/components/ui/HorizontalScrollArea";
import CashMovements from "./components/CashMovements";
import CloseRegisterForm from "./components/CloseRegisterForm";
import CloseRegisterRecap from "./components/CloseRegisterRecap";
import { canOpenPage } from "@/utils/pageAccess";
import { CASH_REGISTER_PATHS } from "@/constants/cashRegister";
import { formatRupiah } from "@/lib/format";

const formatIDR = (num) => {
  if (!num && num !== 0) return "";
  return formatRupiah(num);
};

const CashRegisterCurrent = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [cookie] = useCookies();
  const user = cookie?.user;
  const storeId = cookie?.activeStore || user?.store;

  React.useEffect(() => {
    if (user?.roleType === "super_admin") {
      navigate("/cash-register/history", { replace: true });
    }
  }, [user, navigate]);

  const canOpenRegister = canOpenPage(user, CASH_REGISTER_PATHS.open);
  const [recap, setRecap] = React.useState(null);

  const { data, isLoading, isError, refetch } = useQuery(
    ["cash-register-current", storeId],
    () => getCurrentCashRegister(storeId),
    {
      enabled: !!storeId,

      refetchInterval: storeId ? 30000 : false
    }
  );
  const reg = data?.data?.register || data?.data;
  const currentSales = data?.data?.currentSales || reg?.totalSales || 0;

  if (!storeId) {
    return (
      <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
        <PageHeader
          breadcrumbs={[
            {
              label: t("page.cashRegister.current.breadcrumbDashboard"),
              href: "/dashboard-super-admin",
              i18nKey: "page.cashRegister.current.breadcrumbDashboard"
            },
            { label: t("page.cashRegister.current.breadcrumb") },
            { label: t("page.cashRegister.current.title") }
          ]}
          title={t("page.cashRegister.current.title")}
        />
        <MenuTabs />
        <div className="flex min-h-full w-full">
          <NoStore />
        </div>
      </div>
    );
  }

  if (isError) return <AbortController refetch={refetch} />;
  if (isLoading)
    return (
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
      <PageHeader
        breadcrumbs={[
          {
            label: "Dashboard",
            href: "/dashboard-super-admin",
            i18nKey: "breadcrumb.home"
          },
          { label: t("page.cashRegister.current.breadcrumb") },
          { label: t("page.cashRegister.current.title") }
        ]}
        title={t("page.cashRegister.current.title")}
        description={t("page.cashRegister.current.shiftStatus")}>
        <Button variant="outline" onClick={() => navigate("/cash-register/history")}>
          <Wallet size={16} className="mr-1" /> {t("page.cashRegister.current.historyBtn")}
        </Button>
        {!reg && canOpenRegister && (
          <Button onClick={() => navigate(CASH_REGISTER_PATHS.open)}>
            <DollarSign size={16} className="mr-1" /> {t("page.cashRegister.current.openBtn")}
          </Button>
        )}
      </PageHeader>
      <MenuTabs />

      {!reg ? (
        <div className="bg-card p-6 rounded-xl border border-border text-center">
          <Wallet size={48} className="mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground">{t("page.cashRegister.current.noActiveRegister")}</p>
          {canOpenRegister ? (
            <Button onClick={() => navigate(CASH_REGISTER_PATHS.open)} className="mt-4">
              <DollarSign size={16} className="mr-1" /> {t("page.cashRegister.current.openBtn")}
            </Button>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              {t("page.cashRegister.current.askAdminToOpen")}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-card p-6 rounded-xl border border-border">
              <h2 className="text-lg font-semibold mb-4">
                {t("page.cashRegister.current.infoTitle")}
              </h2>
              <HorizontalScrollArea>
                <table className="w-full text-sm">
                  <tbody>
                    {[
                      [
                        t("page.cashRegister.current.store"),
                        reg.storeData?.name
                          ? {
                              label: reg.storeData.name,
                              sub:
                                [reg.storeData.address, reg.storeData.city]
                                  .filter(Boolean)
                                  .join(", ") || null
                            }
                          : {
                              label:
                                reg.storeName || cookie?.activeStoreName || user?.storeName || "-"
                            }
                      ],
                      [t("page.cashRegister.current.openedBy"), reg.userData?.fullName || "-"],
                      [
                        t("page.cashRegister.current.openDate"),
                        formatStoreDate(reg.openedAt, reg.storeData?.timezone)
                      ],
                      [
                        t("page.cashRegister.current.openTime"),
                        formatStoreTime(reg.openedAt, reg.storeData?.timezone)
                      ],
                      [
                        t("page.cashRegister.current.openingBalance"),
                        formatRupiah(reg.openingBalance)
                      ],
                      [t("page.cashRegister.current.totalSales"), formatRupiah(currentSales)],
                      [
                        t("page.cashRegister.current.status"),
                        reg.status === "open"
                          ? t("page.cashRegister.current.statusOpen")
                          : t("page.cashRegister.current.statusClosed")
                      ],
                      [t("page.cashRegister.current.notes"), reg.notes || "-"]
                    ].map(([l, v]) => (
                      <tr key={l} className="border-b border-muted/30">
                        <td className="py-2 pr-4 text-muted-foreground w-44 align-top">{l}</td>
                        <td className="py-2 font-medium">
                          {typeof v === "object" ? (
                            <div>
                              <div>{v.label}</div>
                              {v.sub && (
                                <div className="text-xs text-muted-foreground font-normal">
                                  {v.sub}
                                </div>
                              )}
                            </div>
                          ) : (
                            v
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </HorizontalScrollArea>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border space-y-4">
              <h2 className="text-lg font-semibold">{t("page.cashRegister.current.closeTitle")}</h2>

              <CloseRegisterForm
                data={data?.data}
                register={reg}
                user={user}
                storeId={storeId}
                onClosed={(result) => {
                  setRecap(result);
                  refetch();
                }}
              />
            </div>
          </div>

          {reg?.status === "open" && (
            <CashMovements
              registerId={reg.id}
              canManage={user?.roleType === "super_admin" || user?.roleType === "admin"}
            />
          )}

          {/* ponytail: expenses breakdown for settlement transparency */}
          {(data?.data?.expenses || []).length > 0 && (
            <div className="bg-card p-6 rounded-xl border border-border">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <Receipt size={16} className="text-muted-foreground" />
                {t("page.cashRegister.current.expensesTitle")} ({data?.data?.expenses.length})
              </h3>
              <div className="space-y-1 text-sm">
                {data?.data?.expenses.map((exp, i) => (
                  <div
                    key={exp.id || i}
                    className="flex justify-between py-1.5 border-b border-muted/20 last:border-0">
                    <div>
                      <span className="font-medium">{exp.description || "-"}</span>
                      <span className="text-xs text-muted-foreground ml-2">
                        {new Date(exp.date).toLocaleDateString("id")}
                      </span>
                    </div>
                    <span className="text-destructive font-medium">-{formatIDR(exp.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <CloseRegisterRecap
        open={!!recap}
        onOpenChange={(o) => !o && setRecap(null)}
        expected={recap?.expected || 0}
        counted={recap?.counted || 0}
        variance={recap?.variance || 0}
        onPrintZ={() => {
          const registerId = recap?.registerId;
          setRecap(null);
          if (registerId) {
            navigate("/cash-register/xz-report", { state: { registerId } });
          }
        }}
      />
    </div>
  );
};

export default CashRegisterCurrent;
