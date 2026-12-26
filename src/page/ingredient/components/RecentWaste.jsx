import React, { useState } from "react";
import PropTypes from "prop-types";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelIngredientWaste, getIngredientWaste } from "@/services/ingredient";
import { formatRupiah } from "@/lib/format";
import { formatDateTimeShort } from "@/lib/locale";
import { formatQuantity } from "@/utils/quantity";

const P = "page.ingredient.waste";

// The last discarded quantities of one ingredient, each with an undo that
// asks once more inside the row.
const RecentWaste = ({ ingredientId, onStockChange }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(null);
  const { data } = useQuery(["ingredient-waste", ingredientId], () =>
    getIngredientWaste({ ingredient: ingredientId, limit: 5 })
  );
  const cancel = useMutation(cancelIngredientWaste, {
    onSuccess: (res) => {
      onStockChange(res?.data?.quantityAfter);
      toast.success(t(`${P}.toastCancelled`));
      queryClient.invalidateQueries(["ingredients"]);
      queryClient.invalidateQueries(["ingredient-stock-summary"]);
    },
    onError: (err) => toast.error(err?.response?.data?.message || err.message),
    onSettled: () => {
      setConfirming(null);
      queryClient.invalidateQueries(["ingredient-waste", ingredientId]);
    }
  });
  const rows = data?.data || [];
  if (rows.length === 0) return null;

  return (
    <section aria-label={t(`${P}.recent`)} className="space-y-2">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {t(`${P}.recent`)}
      </h4>
      <ul className="divide-y divide-border rounded-lg border border-border text-sm">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <div className="min-w-0">
              <p className={row.cancelled ? "text-muted-foreground line-through" : "font-medium"}>
                {formatQuantity(row.quantity)} {row.unit} · {formatRupiah(row.value)}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDateTimeShort(row.createdAt)}
                {row.notes ? ` · ${row.notes}` : ""}
              </p>
            </div>
            {row.cancelled ? (
              <span className="text-xs text-muted-foreground">{t(`${P}.cancelled`)}</span>
            ) : (
              <Button
                type="button"
                size="sm"
                variant={confirming === row.id ? "destructive" : "outline"}
                disabled={cancel.isLoading}
                onClick={() =>
                  confirming === row.id ? cancel.mutate(row.id) : setConfirming(row.id)
                }>
                {confirming === row.id ? t(`${P}.confirm`) : t(`${P}.cancel`)}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

RecentWaste.propTypes = {
  ingredientId: PropTypes.number.isRequired,
  onStockChange: PropTypes.func.isRequired
};

export default RecentWaste;
