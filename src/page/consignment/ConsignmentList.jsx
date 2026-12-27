import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { HandCoins, Plus } from "lucide-react";
import AbortController from "@/components/organism/abort-controller";
import Modal from "@/components/organism/modal";
import PurchaseTabs from "@/components/purchase/PurchaseTabs";
import { Button } from "@/components/ui/button";
import DataTable from "@/components/ui/DataTable";
import PageHeader from "@/components/ui/PageHeader";
import { useStore } from "@/contexts/StoreContext";
import { usePageParam } from "@/hooks/usePageParam";
import { useUserSession } from "@/hooks/useUserSession";
import { formatDate, formatQty, formatRupiah } from "@/lib/format";
import { useLocations } from "@/queries/useLocations";
import { cancelConsignment, getConsignments } from "@/services/consignment";
import { canAccess } from "@/utils/permission";
import ReceiveConsignmentModal from "./ReceiveConsignmentModal";
import SettleConsignmentModal from "./SettleConsignmentModal";

const P = "page.consignment";
const MENU_KEY = "/purchase-order";

const ConsignmentList = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useUserSession();
  const { activeStoreId } = useStore();
  const [page, setPage] = usePageParam();
  const [limit, setLimit] = useState(10);
  const [dialog, setDialog] = useState(null);
  const manages = ["super_admin", "admin"].includes(user?.roleType);
  const canAdd = manages && canAccess(user, MENU_KEY, "add");
  const store = activeStoreId || "";

  const openQuery = useQuery(["consignment", "open", store], () =>
    getConsignments({ store, status: "open", limit: 100 })
  );
  const historyQuery = useQuery(
    ["consignment", "history", store, page, limit],
    () => getConsignments({ store, status: "settled", page, limit }),
    { keepPreviousData: true }
  );
  const { data: locations } = useLocations("active", { enabled: canAdd });
  const stores = locations?.data || [];
  const active = String(activeStoreId || (user?.roleType === "admin" ? user?.store : "") || "");
  const open = openQuery.data?.data || [];

  const done = () => {
    setDialog(null);
    ["consignment", "products", "product", "dashboard-super-admin"].forEach((key) =>
      queryClient.invalidateQueries([key])
    );
  };
  const cancel = useMutation(cancelConsignment, {
    onSuccess: () => {
      toast.success(t(`${P}.cancelled`));
      done();
    },
    onError: (err) => toast.error(err?.response?.data?.message || err.message)
  });

  const columns = [
    {
      header: t(`${P}.settledOn`),
      render: (row) => (
        <div>
          <p className="font-medium">{formatDate(row.settledAt)}</p>
          <p className="text-xs text-muted-foreground">{row.consignNo}</p>
        </div>
      )
    },
    {
      header: t(`${P}.consignor`),
      render: (row) => (
        <div>
          <p>{row.consignorName}</p>
          {stores.length > 1 && <p className="text-xs text-muted-foreground">{row.storeName}</p>}
        </div>
      )
    },
    {
      header: t(`${P}.items`),
      render: (row) =>
        row.items.map((item) => (
          <p key={item.productId}>
            {item.name} ·{" "}
            {t(`${P}.result`, {
              in: formatQty(item.qtyIn),
              gone: formatQty(item.qtyIn - item.qtyLeft),
              left: formatQty(item.qtyLeft)
            })}
            {item.qtyMissing > 0 && (
              <span className="text-amber-700 dark:text-amber-400">
                {" "}
                ({t(`${P}.unrecorded`, { qty: formatQty(item.qtyMissing) })})
              </span>
            )}
          </p>
        ))
    },
    {
      header: t(`${P}.paid`),
      align: "right",
      render: (row) => (
        <div>
          <p className="font-semibold">{formatRupiah(row.paidAmount)}</p>
          {row.paymentMethod && (
            <p className="text-xs text-muted-foreground">
              {t(`${P}.methods.${row.paymentMethod}`)}
            </p>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: t("breadcrumb.home"), href: "/dashboard-super-admin" },
          { label: t(`${P}.title`) }
        ]}
        title={t(`${P}.title`)}
        description={t(`${P}.description`)}>
        {canAdd && (
          <Button
            variant="success"
            className="shrink-0 gap-2"
            disabled={stores.length === 0}
            onClick={() => setDialog({ type: "receive" })}>
            <Plus size={16} /> {t(`${P}.receive`)}
          </Button>
        )}
      </PageHeader>
      <PurchaseTabs />

      {openQuery.isError || historyQuery.isError ? (
        <AbortController
          refetch={() => {
            openQuery.refetch();
            historyQuery.refetch();
          }}
        />
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="font-semibold">{t(`${P}.openTitle`)}</h2>
            {!openQuery.isLoading && open.length === 0 && (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                {t(`${P}.openEmpty`)}
              </p>
            )}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {open.map((row) => (
                <article
                  key={row.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                  <div>
                    <h3 className="font-semibold">{row.consignorName}</h3>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(row.receivedDate)}
                      {stores.length > 1 && ` · ${row.storeName}`}
                    </p>
                  </div>
                  <ul className="flex-1 space-y-2">
                    {row.items.map((item) => (
                      <li key={item.productId} className="text-sm">
                        <p className="flex justify-between gap-3">
                          <span className="min-w-0 truncate font-medium">{item.name}</span>
                          <span className="shrink-0">{formatRupiah(item.unitCost)}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t(`${P}.counts`, {
                            in: formatQty(item.qtyIn),
                            sold: formatQty(item.qtySold),
                            remaining: formatQty(item.qtyRemaining)
                          })}
                        </p>
                      </li>
                    ))}
                  </ul>
                  {canAdd && (
                    <div className="flex gap-2">
                      <Button
                        className="flex-1"
                        onClick={() => setDialog({ type: "settle", consignment: row })}>
                        {t(`${P}.settle`)}
                      </Button>
                      {row.items.every((item) => item.qtySold === 0) && (
                        <Button
                          variant="outline"
                          onClick={() => setDialog({ type: "cancel", consignment: row })}>
                          {t(`${P}.cancel`)}
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
          <section className="space-y-3">
            <h2 className="font-semibold">{t(`${P}.history`)}</h2>
            <DataTable
              columns={columns}
              data={historyQuery.data?.data || []}
              isLoading={historyQuery.isLoading}
              emptyIcon={HandCoins}
              emptyMessage={t(`${P}.historyEmpty`)}
              pagination={{
                page,
                totalPages: historyQuery.data?.pagination?.totalPages || 1,
                total: historyQuery.data?.pagination?.total || 0,
                onPageChange: setPage,
                pageSize: limit,
                onPageSizeChange: (value) => {
                  setLimit(value);
                  setPage(1);
                }
              }}
            />
          </section>
        </>
      )}

      {dialog?.type === "receive" && (
        <ReceiveConsignmentModal
          stores={stores}
          initialStore={stores.some((s) => String(s.id) === active) ? active : ""}
          consignors={openQuery.data?.consignors || []}
          onClose={() => setDialog(null)}
          onSaved={done}
        />
      )}
      {dialog?.type === "settle" && (
        <SettleConsignmentModal
          consignment={dialog.consignment}
          onClose={() => setDialog(null)}
          onSaved={done}
        />
      )}
      <Modal
        type="confirm"
        open={dialog?.type === "cancel"}
        onOpenChange={(next) => !next && setDialog(null)}
        title={t(`${P}.cancelTitle`)}
        description={t(`${P}.cancelDescription`)}
        confirmText={t(`${P}.cancel`)}
        confirmVariant="destructive"
        loading={cancel.isLoading}
        onConfirm={() => {
          cancel.mutate(dialog.consignment.id);
          return false;
        }}
      />
    </div>
  );
};

export default ConsignmentList;
