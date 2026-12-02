import React from "react";
import { useTranslation } from "react-i18next";
import HorizontalScrollArea from "@/components/ui/HorizontalScrollArea";
import { formatIDR } from "./promoForm";
import { promoPreviewRows } from "./promoPreview";

const PromoPreviewCard = ({ discountType, discountValue, maxDiscount = null, minPurchase = 0 }) => {
  const { t } = useTranslation();
  const numeric = discountType === "percentage" || discountType === "fixed";

  if (!numeric) {
    return (
      <div className="rounded-xl border border-border bg-muted/40 p-4">
        <p className="text-sm font-medium">{t("page.promo.preview.title")}</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("page.promo.preview.noNumeric")}</p>
      </div>
    );
  }

  const rows = promoPreviewRows({ discountType, discountValue, maxDiscount, minPurchase });

  return (
    <div className="rounded-xl border border-border bg-muted/40 p-4">
      <p className="text-sm font-medium">{t("page.promo.preview.title")}</p>
      <HorizontalScrollArea className="mt-2">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="py-1 text-left font-medium">{t("page.promo.preview.price")}</th>
              <th className="py-1 text-right font-medium">{t("page.promo.preview.discount")}</th>
              <th className="py-1 text-right font-medium">{t("page.promo.preview.finalPrice")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.price} className="border-t border-border/60">
                <td className="py-1">{formatIDR(row.price)}</td>
                <td className="py-1 text-right text-muted-foreground">
                  {row.applicable ? `-${formatIDR(row.discount)}` : "-"}
                </td>
                <td className="py-1 text-right font-medium">
                  {row.applicable
                    ? formatIDR(row.finalPrice)
                    : t("page.promo.preview.notApplicable")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </HorizontalScrollArea>
      <p className="mt-2 text-xs text-muted-foreground">{t("page.promo.preview.hint")}</p>
    </div>
  );
};

export default PromoPreviewCard;
