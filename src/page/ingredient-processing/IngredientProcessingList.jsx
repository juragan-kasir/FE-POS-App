import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "react-query";
import { useCookies } from "react-cookie";
import { useTranslation } from "react-i18next";
import { Eye, Plus, Soup } from "lucide-react";
import AbortController from "@/components/organism/abort-controller";
import { Button } from "@/components/ui/button";
import DataTable from "@/components/ui/DataTable";
import PageHeader from "@/components/ui/PageHeader";
import TableActions from "@/components/ui/TableActions";
import { usePageParam } from "@/hooks/usePageParam";
import { getIngredientProcessings } from "@/services/ingredient-processing";
import { formatDate, formatQty, formatUnitCost } from "@/lib/format";
import { canAccess } from "@/utils/permission";
import LargerUnitCost from "./LargerUnitCost";
import ProductionTabs from "./ProductionTabs";

const MENU_KEY = "/production-order";
const short = (value) => Math.round(value * 100) / 100;

const IngredientProcessingList = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [cookie] = useCookies();
  const canAdd = canAccess(cookie?.user, MENU_KEY, "add");
  const [page, setPage] = usePageParam();
  const [limit, setLimit] = useState(10);
  const { data, isLoading, isFetching, isError, refetch } = useQuery(
    ["ingredient-processings", page, limit],
    () => getIngredientProcessings({ page, limit }),
    { keepPreviousData: true }
  );
  const add = () => navigate("/add-ingredient-processing");
  const open = (item) => navigate(`/ingredient-processing/detail?id=${item.id}`);

  const columns = [
    {
      header: t("page.ingredientProcessing.date"),
      render: (item) => (
        <div>
          <p className="font-medium">{formatDate(item.processDate)}</p>
          <p className="text-xs text-muted-foreground">{item.processNo}</p>
        </div>
      )
    },
    {
      header: t("page.ingredientProcessing.mainMaterial"),
      render: (item) => {
        const main = item.inputs.find((line) => line.isMain);
        return `${main?.ingredientName || "-"} · ${formatQty(item.mainQty, item.mainUnit)}`;
      }
    },
    {
      header: t("page.ingredientProcessing.outputs"),
      render: (item) => (
        <div>
          {item.outputs.map((line) => (
            <p key={line.id}>
              {line.ingredientName} · {formatQty(line.qty, line.baseUnit)}
              {line.rejectQty > 0 && (
                <span className="text-destructive">
                  {" "}
                  ({t("page.ingredientProcessing.failed", { qty: formatQty(line.rejectQty) })})
                </span>
              )}
            </p>
          ))}
        </div>
      )
    },
    {
      header: t("page.ingredientProcessing.yield"),
      align: "right",
      render: (item) =>
        `${formatQty(short(item.yieldPerUnit), item.outputs[0]?.baseUnit)} / ${item.mainUnit}`
    },
    {
      header: t("page.ingredientProcessing.unitCost"),
      align: "right",
      render: (item) => (
        <span className="font-semibold">
          {`${formatUnitCost(item.costPerPiece)} / ${item.outputs[0]?.baseUnit}`}
          <LargerUnitCost cost={item.costPerPiece} unit={item.outputs[0]?.baseUnit} />
        </span>
      )
    },
    {
      header: t("page.ingredientProcessing.status"),
      align: "center",
      render: (item) => (
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ${
            item.status === "completed"
              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
              : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
          }`}>
          {t(`page.ingredientProcessing.statuses.${item.status}`)}
        </span>
      )
    },
    {
      header: t("common.action"),
      align: "right",
      render: (item) => (
        <TableActions
          align="right"
          items={[{ label: t("common.view"), icon: Eye, onClick: () => open(item) }]}
        />
      )
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: t("breadcrumb.home"), href: "/dashboard-super-admin" },
          { label: t("page.ingredientProcessing.title") }
        ]}
        title={t("page.ingredientProcessing.title")}
        description={t("page.ingredientProcessing.description")}>
        {canAdd && (
          <Button variant="success" onClick={add} className="shrink-0 gap-2">
            <Plus size={16} /> {t("page.ingredientProcessing.add")}
          </Button>
        )}
      </PageHeader>
      <ProductionTabs />

      {isError ? (
        <AbortController refetch={refetch} />
      ) : (
        <>
          {(data?.summary || []).length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {data.summary.map((group) => (
                <section
                  key={group.key}
                  className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div>
                    <h2 className="font-semibold">
                      {group.mainName} → {group.outputs.map((output) => output.name).join(" + ")}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {t("page.ingredientProcessing.runs", {
                        runs: group.runs,
                        qty: formatQty(group.mainQty, group.mainUnit),
                        pieces: formatQty(group.goodQty, group.outputUnit)
                      })}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("page.ingredientProcessing.averageYield")}
                      </p>
                      <p className="text-lg font-bold">
                        {formatQty(short(group.avgYield), group.outputUnit)} / {group.mainUnit}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("page.ingredientProcessing.range", {
                          min: formatQty(short(group.minYield)),
                          max: formatQty(short(group.maxYield))
                        })}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {t("page.ingredientProcessing.averageCost", { unit: group.outputUnit })}
                      </p>
                      <p className="text-lg font-bold">{formatUnitCost(group.costPerPiece)}</p>
                      <LargerUnitCost cost={group.costPerPiece} unit={group.outputUnit} />
                      {group.rejectQty > 0 && (
                        <p className="text-xs text-destructive">
                          {t("page.ingredientProcessing.failed", {
                            qty: formatQty(group.rejectQty, group.outputUnit)
                          })}
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              ))}
            </div>
          )}
          <DataTable
            columns={columns}
            data={data?.data || []}
            isLoading={isLoading || isFetching}
            emptyIcon={Soup}
            emptyMessage={t("page.ingredientProcessing.empty")}
            emptyAction={
              canAdd ? { label: t("page.ingredientProcessing.add"), onClick: add } : undefined
            }
            pagination={{
              page,
              totalPages: data?.pagination?.totalPages || 1,
              total: data?.pagination?.total || 0,
              onPageChange: setPage,
              pageSize: limit,
              onPageSizeChange: (value) => {
                setLimit(value);
                setPage(1);
              }
            }}
          />
        </>
      )}
    </div>
  );
};

export default IngredientProcessingList;
