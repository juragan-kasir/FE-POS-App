import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useCookies } from "react-cookie";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Plus, Undo2 } from "lucide-react";
import AbortController from "@/components/organism/abort-controller";
import Modal from "@/components/organism/modal";
import { Button } from "@/components/ui/button";
import HorizontalScrollArea from "@/components/ui/HorizontalScrollArea";
import { Loading } from "@/components/ui/loading";
import PageHeader from "@/components/ui/PageHeader";
import { Textarea } from "@/components/ui/textarea";
import {
  cancelIngredientProcessing,
  getIngredientProcessing
} from "@/services/ingredient-processing";
import { formatDate, formatQty, formatRupiah, formatUnitCost } from "@/lib/format";
import { canAccess } from "@/utils/permission";
import LargerUnitCost from "./LargerUnitCost";

const card = "rounded-xl border border-border bg-card p-5 space-y-3";

const Table = ({ head, rows }) => (
  <HorizontalScrollArea>
    <table className="w-full min-w-[420px] text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs text-muted-foreground">
          {head.map((label, i) => (
            <th key={label} className={`py-2 font-medium ${i ? "pl-4 text-right" : ""}`}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, cells }) => (
          <tr key={key} className="border-b border-border last:border-0">
            {cells.map((cell, i) => (
              <td
                key={i}
                className={`py-2 ${i ? "pl-4 text-right whitespace-nowrap" : "font-medium"}`}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </HorizontalScrollArea>
);

const DetailIngredientProcessing = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const id = params.get("id");
  const [cookie] = useCookies();
  const [reason, setReason] = useState(null);

  const { data, isLoading, isError, refetch } = useQuery(
    ["ingredient-processings", "detail", id],
    () => getIngredientProcessing(id),
    { enabled: Boolean(id), retry: false }
  );
  const cancel = useMutation(cancelIngredientProcessing, {
    onSuccess: () => {
      toast.success(t("page.ingredientProcessing.cancelled"));
      setReason(null);
      queryClient.invalidateQueries(["ingredient-processings"]);
      queryClient.invalidateQueries(["processing-ingredients"]);
      queryClient.invalidateQueries(["ingredients-for-link"]);
    },
    onError: (error) => toast.error(error?.response?.data?.message || error.message)
  });

  if (isLoading) return <Loading />;
  const run = data?.data;
  if (isError || !run) return <AbortController refetch={refetch} />;

  const bought = (line) =>
    line.conversionFactor > 1
      ? formatQty(line.qty / line.conversionFactor, line.purchaseUnit)
      : formatQty(line.qty, line.baseUnit);
  const unit = run.outputs[0].baseUnit;
  const perUnit = (cost, line) => (
    <>
      {`${formatUnitCost(cost)} / ${line.baseUnit}`}
      <LargerUnitCost cost={cost} unit={line.baseUnit} />
    </>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: t("breadcrumb.home"), href: "/dashboard-super-admin" },
          { label: t("page.ingredientProcessing.title"), href: "/ingredient-processing" },
          { label: run.processNo }
        ]}
        title={run.processNo}
        description={[formatDate(run.processDate), run.storeData?.name].filter(Boolean).join(" · ")}
        onBack={() => navigate("/ingredient-processing")}
        dynamicInfo={false}>
        {run.status === "completed" && canAccess(cookie?.user, "/production-order", "edit") && (
          <Button variant="outline" className="gap-2" onClick={() => setReason("")}>
            <Undo2 size={16} /> {t("page.ingredientProcessing.cancel")}
          </Button>
        )}
      </PageHeader>

      {run.status === "cancelled" && (
        <p role="status" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {t("page.ingredientProcessing.cancelledBecause", { reason: run.cancelReason })}
        </p>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          [
            t("page.ingredientProcessing.yield"),
            `${formatQty(Math.round(run.yieldPerUnit * 100) / 100, unit)} / ${run.mainUnit}`
          ],
          [
            t("page.ingredientProcessing.good"),
            formatQty(run.goodQty, unit),
            run.rejectQty > 0 &&
              t("page.ingredientProcessing.failed", { qty: formatQty(run.rejectQty, unit) })
          ],
          [t("page.ingredientProcessing.totalCost"), formatRupiah(run.totalCost)],
          [
            // Two sizes in one run: this is only their average.
            run.outputs.length > 1
              ? t("page.ingredientProcessing.averageCost", { unit })
              : t("page.ingredientProcessing.costPer", { name: unit }),
            formatUnitCost(run.costPerPiece),
            null,
            <LargerUnitCost key="larger" cost={run.costPerPiece} unit={unit} />
          ]
        ].map(([label, value, note, extra]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-xl font-bold">{value}</p>
            {extra}
            {note && <p className="text-xs text-destructive">{note}</p>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <section className={card}>
          <h2 className="font-semibold">{t("page.ingredientProcessing.inputs")}</h2>
          <Table
            head={[
              t("page.ingredientProcessing.material"),
              t("page.ingredientProcessing.qty"),
              t("page.ingredientProcessing.cost")
            ]}
            rows={[
              ...run.inputs.map((line) => ({
                key: line.id,
                cells: [line.ingredientName, bought(line), formatRupiah(line.cost)]
              })),
              ...run.extraCosts.map((cost, i) => ({
                key: `extra-${i}`,
                cells: [cost.name, "", formatRupiah(cost.amount)]
              })),
              {
                key: "total",
                cells: [t("page.ingredientProcessing.totalCost"), "", formatRupiah(run.totalCost)]
              }
            ]}
          />
          {run.notes && <p className="text-sm text-muted-foreground">{run.notes}</p>}
        </section>

        <section className={card}>
          <h2 className="font-semibold">{t("page.ingredientProcessing.outputs")}</h2>
          <Table
            head={[
              t("page.ingredientProcessing.result"),
              t("page.ingredientProcessing.good"),
              t("page.ingredientProcessing.cost"),
              "HPP",
              t("page.ingredientProcessing.costAfter")
            ]}
            rows={run.outputs.map((line) => ({
              key: line.id,
              cells: [
                line.ingredientName,
                formatQty(line.qty, line.baseUnit),
                formatRupiah(line.cost),
                perUnit(line.unitCost, line),
                line.costAfter > 0 ? formatUnitCost(line.costAfter) : "-"
              ]
            }))}
          />
          <p className="text-xs text-muted-foreground">
            {t("page.ingredientProcessing.costAfterHint")}
          </p>
        </section>
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{t("page.ingredientProcessing.menus")}</h2>
          {run.status === "completed" && canAccess(cookie?.user, "/product-list", "add") && (
            <div className="flex flex-wrap gap-2">
              {run.outputs.map((line) => (
                <Button
                  key={line.id}
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={() =>
                    navigate(`/add-product?location=${run.store}&ingredient=${line.ingredientId}`)
                  }>
                  <Plus size={14} />{" "}
                  {t("page.ingredientProcessing.makeMenu", { name: line.ingredientName })}
                </Button>
              ))}
            </div>
          )}
        </div>
        {run.menus.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">
              {t("page.ingredientProcessing.noMenus", { name: run.outputs[0].ingredientName })}
            </p>
            <Button variant="outline" size="sm" onClick={() => navigate("/bom/add")}>
              {t("page.ingredientProcessing.makeRecipe")}
            </Button>
          </div>
        ) : (
          <Table
            head={[
              t("page.ingredientProcessing.menu"),
              t("page.ingredientProcessing.price"),
              "HPP",
              t("page.ingredientProcessing.profit"),
              t("page.ingredientProcessing.margin")
            ]}
            rows={run.menus.map((menu) => ({
              key: menu.productId,
              cells: [
                menu.name,
                formatRupiah(menu.price),
                menu.hpp === null ? "-" : formatUnitCost(menu.hpp),
                <span key="profit" className={menu.profit < 0 ? "text-destructive" : undefined}>
                  {menu.profit === null ? "-" : formatUnitCost(menu.profit)}
                </span>,
                menu.marginPercent === null ? "-" : `${formatQty(menu.marginPercent)}%`
              ]
            }))}
          />
        )}
      </section>

      <Modal
        type="form"
        confirmVariant="destructive"
        open={reason !== null}
        onOpenChange={(open) => !open && setReason(null)}
        title={t("page.ingredientProcessing.cancelTitle")}
        description={t("page.ingredientProcessing.cancelDescription")}
        confirmText={t("page.ingredientProcessing.cancel")}
        confirmDisabled={!reason?.trim()}
        loading={cancel.isLoading}
        onConfirm={() => {
          cancel.mutate({ id, reason: reason.trim() });
          return false;
        }}>
        <Textarea
          aria-label={t("page.ingredientProcessing.cancelReason")}
          placeholder={t("page.ingredientProcessing.cancelReason")}
          maxLength={200}
          value={reason || ""}
          onChange={(e) => setReason(e.target.value)}
        />
      </Modal>
    </div>
  );
};

export default DetailIngredientProcessing;
