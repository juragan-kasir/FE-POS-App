import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import OvertimeRateField from "./OvertimeRateField";

const labelClass = "text-xs font-semibold text-muted-foreground uppercase tracking-wider";
const rupiah = (value) => (value ? Number(value).toLocaleString("id-ID") : "");

// A daily-paid employee has no monthly salary: that is how the server tells
// who is on the wage list and who is on the monthly run.
export const salaryTypeOf = (employee) =>
  !(Number(employee?.monthlySalary) > 0) && Number(employee?.dailySalary) > 0 ? "daily" : "monthly";

const daysThisMonth = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
};

export const salaryPayload = ({ salaryType, salaryAmount }) => {
  const amount = Number(salaryAmount) || 0;
  if (!amount) return {};
  return salaryType === "daily"
    ? { monthlySalary: 0, dailySalary: amount }
    : { monthlySalary: amount, dailySalary: Math.round((amount / daysThisMonth()) * 100) / 100 };
};

// How someone is paid (by the day, collected daily or weekly; or by the
// month), the amount, and the overtime rate. Used by the add and edit forms.
const SalaryFields = ({ form }) => {
  const { t } = useTranslation();
  const type = form.watch("salaryType");
  const salaryAmount = form.watch("salaryAmount");
  const { dailySalary = 0 } = salaryPayload({ salaryType: type, salaryAmount });
  const daily = type === "daily";

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <fieldset className="md:col-span-2">
        <legend className={cn(labelClass, "mb-2")}>{t("page.employee.form.salaryType")}</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {["daily", "monthly"].map((value) => (
            <label
              key={value}
              className={cn(
                "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3",
                type === value ? "border-primary bg-primary/5" : "border-border"
              )}>
              <input
                type="radio"
                name="salaryType"
                value={value}
                checked={type === value}
                onChange={() => {
                  form.setValue("salaryType", value, { shouldDirty: true });
                  // A monthly amount is never a daily one.
                  form.setValue("salaryAmount", "", { shouldDirty: true });
                }}
                className="mt-1 accent-primary"
              />
              <span>
                <span className="block text-sm font-medium">
                  {t(`page.employee.form.salaryTypes.${value}`)}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {t(`page.employee.form.salaryTypes.${value}Hint`)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <FormField
        control={form.control}
        name="salaryAmount"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={labelClass}>
              {t(daily ? "page.employee.form.dailyWage" : "page.employee.form.monthlySalary")}{" "}
              <span className="text-destructive">*</span>
            </FormLabel>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                Rp
              </span>
              <Input
                type="text"
                inputMode="numeric"
                className="pl-10"
                aria-label={t(
                  daily ? "page.employee.form.dailyWage" : "page.employee.form.monthlySalary"
                )}
                placeholder="0"
                value={rupiah(field.value)}
                onChange={(e) => {
                  const raw = e.target.value.replace(/\D/g, "").slice(0, 12);
                  field.onChange(raw ? parseInt(raw, 10) : "");
                }}
              />
            </div>
            {!daily && dailySalary > 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                {t("page.employee.form.salaryPerDay", { amount: rupiah(Math.round(dailySalary)) })}
              </p>
            )}
            <FormMessage />
          </FormItem>
        )}
      />
      <OvertimeRateField control={form.control} dailySalary={dailySalary} />
    </div>
  );
};

SalaryFields.propTypes = { form: PropTypes.object.isRequired };

export default SalaryFields;
