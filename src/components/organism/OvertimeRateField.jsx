import React from "react";
import { useTranslation } from "react-i18next";
import { FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/format";

// Rupiah per overtime hour. Left empty, the server pays the daily salary ÷ 8,
// so that amount is shown instead of a blank the owner has to guess about.
const OvertimeRateField = ({ control, dailySalary }) => {
  const { t } = useTranslation();
  const automatic = dailySalary ? Math.round(Number(dailySalary) / 8) : 0;
  return (
    <FormField
      control={control}
      name="overtimeRate"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t("page.employee.form.overtimeRate")}
          </FormLabel>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
              Rp
            </span>
            <Input
              type="text"
              inputMode="numeric"
              className="pl-10"
              aria-label={t("page.employee.form.overtimeRate")}
              placeholder={
                automatic
                  ? automatic.toLocaleString("id-ID")
                  : t("page.employee.form.overtimeRatePlaceholder")
              }
              value={field.value ? Number(field.value).toLocaleString("id-ID") : ""}
              onChange={(e) => field.onChange(e.target.value.replace(/\D/g, "").slice(0, 9))}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {automatic
              ? t("page.employee.form.overtimeRateAuto", {
                  amount: formatRupiah(automatic)
                })
              : t("page.employee.form.overtimeRateHint")}
          </p>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

export default OvertimeRateField;
