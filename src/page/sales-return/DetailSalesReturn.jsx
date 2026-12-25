import React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "react-query";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getSalesReturnById } from "@/services/sales-return";
import { getOrderById } from "@/services/order";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import AbortController from "@/components/organism/abort-controller";
import PageHeader from "@/components/ui/PageHeader";
import HorizontalScrollArea from "@/components/ui/HorizontalScrollArea";
import i18next from "i18next";
import { refundLines, refundMethodLabel as methodLabel } from "@/utils/salesReturnRefund";
import { formatRupiah, formatQty } from "@/lib/format";

const statusDetail = {
  pending: {
    get label() {
      return i18next.t("page.expense.list.pending");
    },
    class: "bg-yellow-100 text-yellow-800"
  },
  approved: {
    get label() {
      return i18next.t("page.expense.list.approved");
    },
    class: "bg-green-100 text-green-800"
  },
  rejected: {
    get label() {
      return i18next.t("page.expense.list.rejected");
    },
    class: "bg-red-100 text-red-800"
  }
};

// The sold unit of the order line; a return made without one is stored "pcs".
const orderLineUnit = (order, item) =>
  (order?.items || []).find((line) => line.id === item.orderItem)?.unit || item.unit || "-";

const DetailSalesReturn = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const id = searchParams.get("id");

  const { data, isLoading, isError, refetch } = useQuery(
    ["sales-return-detail", id],
    () => getSalesReturnById(id),
    {
      enabled: !!id
    }
  );
  const ret = data?.data;
  // The return names its order only by id; fetch it so the page says which
  // sale was returned.
  const orderId = ret?.order;
  const { data: orderData } = useQuery(["order-detail", orderId], () => getOrderById(orderId), {
    enabled: !!orderId,
    retry: false
  });
  const order = orderData?.data;

  if (isError) return <AbortController refetch={refetch} />;
  if (isLoading)
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <Skeleton className="h-12 w-12 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-5 col-span-1 md:col-span-2 space-y-4">
            <Skeleton className="h-4 w-32" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-32" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
              <div className="col-span-2 space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-48" />
              </div>
            </div>
          </Card>
          <div className="space-y-4">
            <Card className="p-5 space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </Card>
          </div>
        </div>
      </div>
    );
  if (!ret)
    return (
      <div className="p-6">
        <p className="text-muted-foreground">{t("page.salesReturn.detail.notFound")}</p>
        <Button variant="outline" onClick={() => navigate("/sales-return")} className="mt-4">
          <ArrowLeft size={16} className="mr-1" /> {t("page.salesReturn.detail.back")}
        </Button>
      </div>
    );

  const st = statusDetail[ret.status] || statusDetail.pending;
  const refundMethodLabel = (m) => methodLabel(m, t);

  return (
    <>
      <div className="space-y-6 animate-in fade-in slide-in-from-top-2 duration-300">
        <PageHeader
          breadcrumbs={[
            {
              label: t("breadcrumb.home"),
              href: "/dashboard-super-admin",
              i18nKey: "breadcrumb.home"
            },
            {
              label: t("page.salesReturn.detail.breadcrumb.list"),
              href: "/sales-return",
              i18nKey: "page.salesReturn.detail.breadcrumb.list"
            },
            { label: t("breadcrumb.detail") }
          ]}
          title={t("page.salesReturn.detail.title")}
          description={ret.returnNumber}
          backLink="/sales-return"
          dynamicInfo={false}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-card p-6 rounded-xl border border-border">
              <h2 className="text-lg font-semibold mb-4">
                {t("page.salesReturn.detail.section.informasiRetur")}
              </h2>
              <HorizontalScrollArea>
                <table className="w-full text-sm">
                  <tbody>
                    {[
                      [t("page.salesReturn.detail.field.returnNo"), ret.returnNumber],
                      [
                        t("page.salesReturn.create.orderLabel"),
                        ret.order ? (
                          <Link
                            key="order-link"
                            to={`/order/detail?id=${ret.order}`}
                            className="text-primary hover:underline">
                            {order?.orderNumber || `#${ret.order}`}
                          </Link>
                        ) : (
                          "-"
                        )
                      ],
                      [
                        t("page.salesReturn.create.customerLabel"),
                        order ? order.customerName || t("page.salesReturn.create.guest") : "-"
                      ],
                      [t("page.salesReturn.detail.field.store"), ret.storeData?.name || "-"],
                      [
                        t("page.salesReturn.detail.field.refundAmount"),
                        <span
                          key="refund-amount"
                          className="font-mono font-semibold text-green-600 dark:text-green-400">
                          {formatRupiah(ret.refundAmount)}
                        </span>
                      ],
                      [
                        t("page.salesReturn.detail.field.refundMethod"),
                        refundMethodLabel(ret.refundMethod)
                      ],
                      [t("page.salesReturn.detail.field.reason"), ret.reason || "-"],
                      [
                        t("page.salesReturn.detail.field.restock"),
                        t(
                          ret.restock === false
                            ? "page.salesReturn.detail.restockNo"
                            : "page.salesReturn.detail.restockYes"
                        )
                      ],
                      [
                        t("page.salesReturn.detail.field.returnedBy"),
                        ret.returnedByData?.name ||
                          ret.returnedByData?.userName ||
                          ret.returnedBy ||
                          "-"
                      ],
                      [
                        t("page.salesReturn.detail.field.date"),
                        new Date(ret.createdAt).toLocaleDateString("id")
                      ]
                    ].map(([l, v]) => (
                      <tr key={l} className="border-b border-muted/30">
                        <td className="py-2 pr-4 text-muted-foreground w-40">{l}</td>
                        <td className="py-2 font-medium">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </HorizontalScrollArea>
            </div>

            <div className="bg-card p-6 rounded-xl border border-border">
              <h2 className="text-lg font-semibold mb-4">
                {t("page.salesReturn.detail.section.items")}
              </h2>
              <HorizontalScrollArea>
                <table className="w-full text-sm min-w-[640px]">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="pb-2">{t("page.salesReturn.detail.table.product")}</th>
                      <th className="pb-2 text-right">{t("document.price")}</th>
                      <th className="pb-2 text-right">{t("page.salesReturn.detail.table.qty")}</th>
                      <th className="pb-2 text-center">
                        {t("page.salesReturn.detail.table.unit")}
                      </th>
                      <th className="pb-2 text-right">{t("page.salesReturn.ui.totalRefund")}</th>
                      <th className="pb-2 pl-4">{t("page.salesReturn.detail.table.notes")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ret.items?.length > 0 ? (
                      refundLines(ret).map((item, i) => (
                        <tr key={i} className="border-b border-muted/20">
                          <td className="py-2">{item.productData?.nameProduct || "-"}</td>
                          <td className="py-2 text-right font-mono">
                            {formatRupiah(item.amount / (item.qty || 1))}
                          </td>
                          <td className="py-2 text-right font-mono">{formatQty(item.qty)}</td>
                          <td className="py-2 text-center">{orderLineUnit(order, item)}</td>
                          <td className="py-2 text-right font-mono font-semibold">
                            {formatRupiah(item.amount)}
                          </td>
                          <td className="py-2 pl-4">{item.notes || "-"}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-4 text-center text-muted-foreground">
                          {t("page.salesReturn.detail.table.noItems")}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </HorizontalScrollArea>
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-card p-6 rounded-xl border border-border">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                {t("page.salesReturn.detail.section.status")}
              </h2>
              <div
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${st.class}`}>
                <ShoppingBag size={14} /> {st.label}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default DetailSalesReturn;
