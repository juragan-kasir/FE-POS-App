import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { AlertCircle, Users } from "lucide-react";
import { Combobox } from "@/components/ui/combobox";

const CheckoutOrderTypeSection = ({
  orderType,
  setOrderType,
  setSelectedTable,
  selectedTable,
  partySize,
  setPartySize,
  allTables,
  tableIdsWithActiveOrders,
  canResolveTableSafety,
  occupancyError,
  availableTables,
  partySizeNum,
  showTables = true
}) => {
  const { t } = useTranslation();

  return (
    <div>
      <p id="checkout-order-type" className="block text-sm font-medium mb-2 text-muted-foreground">
        {t("page.cashier.modal.orderType")}
      </p>
      <div role="group" aria-labelledby="checkout-order-type" className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            setOrderType("dine-in");
            setSelectedTable(null);
          }}
          className={`flex-1 p-3 rounded-xl border text-sm font-medium transition-all ${
            orderType === "dine-in"
              ? "border-primary bg-primary/10 shadow-sm"
              : "border-border/50 bg-card/50 hover:border-border"
          }`}>
          {t("page.cashier.modal.dineIn")}
        </button>
        <button
          type="button"
          onClick={() => {
            setOrderType("take-away");
            setSelectedTable(null);
          }}
          className={`flex-1 p-3 rounded-xl border text-sm font-medium transition-all ${
            orderType === "take-away"
              ? "border-primary bg-primary/10 shadow-sm"
              : "border-border/50 bg-card/50 hover:border-border"
          }`}>
          {t("page.cashier.modal.takeAway")}
        </button>
      </div>
      {orderType === "dine-in" && (
        <div className="mt-2 space-y-2">
          <div className="flex items-start gap-2">
            <div className="w-[38%] shrink-0">
              <label
                htmlFor="checkout-modal-guests"
                className="block text-xs font-medium text-muted-foreground mb-1">
                {t("page.cashier.guests", "Jumlah orang")}
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-2.5 focus-within:border-primary">
                <Users size={14} className="text-muted-foreground shrink-0" />
                <input
                  id="checkout-modal-guests"
                  type="number"
                  min="1"
                  value={partySize}
                  onChange={(e) => setPartySize(e.target.value)}
                  placeholder="0"
                  className="w-full py-2 text-sm outline-none bg-transparent"
                />
              </div>
            </div>
            {showTables && (
              <div className="flex-1">
                <label
                  htmlFor="checkout-modal-table"
                  className="block text-xs font-medium text-muted-foreground mb-1">
                  {t("page.cashier.modal.table", "Pilih Meja")}{" "}
                  <span className="font-normal">({t("common.optional")})</span>
                </label>
                <Combobox
                  id="checkout-modal-table"
                  options={[
                    { value: "", label: t("page.cashier.noTable") },
                    ...allTables.map((tbl) => {
                      const hasActiveOrder = tableIdsWithActiveOrders.has(tbl.id);
                      const isAvailable = tbl.status === "available" && !hasActiveOrder;
                      const statusKey = hasActiveOrder ? "occupied" : tbl.status || "available";
                      const statusLabel = t(`page.table.status.${statusKey}`, statusKey);
                      return {
                        value: String(tbl.id),
                        label: `${tbl.name} (${t("page.cashier.capacity", "Kapasitas")}: ${tbl.capacity}) — ${statusLabel}`,
                        disabled: !isAvailable || !canResolveTableSafety
                      };
                    })
                  ]}
                  value={String(selectedTable?.id || "")}
                  loading={!canResolveTableSafety}
                  onChange={(v) => {
                    const tbl = allTables.find(
                      (tb) =>
                        String(tb.id) === v &&
                        tb.status === "available" &&
                        !tableIdsWithActiveOrders.has(tb.id)
                    );
                    setSelectedTable(tbl || null);
                  }}
                  placeholder={t("page.cashier.selectTable", "Pilih Meja")}
                  searchPlaceholder={t("common.search.table")}
                />
                {occupancyError && (
                  <p className="mt-1 text-xs text-destructive flex items-center gap-1">
                    <AlertCircle size={12} />
                    {t(
                      "page.cashier.tableOccupancyError",
                      "Gagal memuat status meja, mohon coba lagi"
                    )}
                  </p>
                )}
              </div>
            )}
          </div>
          {showTables &&
            partySizeNum > 0 &&
            canResolveTableSafety &&
            availableTables.length === 0 && (
              <p className="text-xs text-muted-foreground">
                {t(
                  "page.cashier.guestsNoTable",
                  "Tidak ada meja kosong untuk jumlah orang tersebut"
                )}
              </p>
            )}
        </div>
      )}
    </div>
  );
};

CheckoutOrderTypeSection.propTypes = {
  orderType: PropTypes.string.isRequired,
  setOrderType: PropTypes.func.isRequired,
  showTables: PropTypes.bool,
  setSelectedTable: PropTypes.func.isRequired,
  selectedTable: PropTypes.object,
  partySize: PropTypes.string,
  setPartySize: PropTypes.func.isRequired,
  allTables: PropTypes.array.isRequired,
  tableIdsWithActiveOrders: PropTypes.instanceOf(Set).isRequired,
  canResolveTableSafety: PropTypes.bool,
  occupancyError: PropTypes.any,
  availableTables: PropTypes.array.isRequired,
  partySizeNum: PropTypes.number
};

export default CheckoutOrderTypeSection;
