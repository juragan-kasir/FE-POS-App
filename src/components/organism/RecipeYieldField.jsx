import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { formatQuantity, parseDecimalQuantity } from "@/utils/quantity";
import {
  MAX_YIELD,
  isPortionUnit,
  recipeUnitLabel,
  yieldEntry,
  yieldEntryUnits
} from "@/lib/recipe-unit";

// What the ingredients of a recipe make, stored in the unit the product is
// sold in (`value`, a whole number). A product sold per ml takes liters too:
// "10 liter" is stored as 10000. `onChange` gets the stored number, or ""
// while the field is empty or unusable.
const RecipeYieldField = ({ id = "recipe-yield", unit = null, value, onChange }) => {
  const { t } = useTranslation();
  const units = yieldEntryUnits(unit);
  const [entry, setEntry] = useState(() => yieldEntry(value, unit));
  const factor = units.find((u) => u.value === entry.entryUnit)?.factor || 1;
  const stored = (amount, by) => {
    const n = parseDecimalQuantity(amount);
    return n == null ? "" : Math.round(n * by);
  };

  // A recipe that finished loading, or a product sold in another unit.
  useEffect(() => {
    const known = units.some((u) => u.value === entry.entryUnit);
    if (known && (value === "" || Number(stored(entry.amount, factor)) === Number(value))) return;
    setEntry(yieldEntry(value, unit));
  }, [value, unit]);

  const change = (next) => {
    setEntry(next);
    onChange(stored(next.amount, units.find((u) => u.value === next.entryUnit)?.factor || 1));
  };

  const count = Number(value) || 0;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t("page.bom.add.form.yield")}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          type="text"
          inputMode={units.length > 1 ? "decimal" : "numeric"}
          value={String(entry.amount).replace(".", ",")}
          onChange={(e) =>
            change({
              ...entry,
              amount: e.target.value.replace(units.length > 1 ? /[^0-9.,]/g : /[^0-9]/g, "")
            })
          }
          onBlur={() => {
            if (!(count >= 1)) change({ ...entry, amount: "1" });
          }}
        />
        {units.length > 1 ? (
          <select
            aria-label={t("page.bom.add.form.yieldUnit")}
            value={entry.entryUnit}
            onChange={(e) => change({ ...entry, entryUnit: e.target.value })}
            className="h-10 shrink-0 rounded-md border border-input bg-background px-3 text-sm">
            {units.map((u) => (
              <option key={u.value} value={u.value}>
                {u.value}
              </option>
            ))}
          </select>
        ) : (
          <span className="flex h-10 shrink-0 items-center rounded-md border border-border bg-muted/40 px-3 text-sm">
            {recipeUnitLabel(unit, t, { many: true })}
          </span>
        )}
      </div>
      <FieldError message={count > MAX_YIELD ? t("page.bom.add.validation.yieldMax") : undefined} />
      <p className="text-xs text-muted-foreground">
        {isPortionUnit(unit)
          ? t("page.bom.add.form.yieldHint")
          : count > 1
            ? t("page.bom.add.form.yieldHintUnit", { unit, count: formatQuantity(count) })
            : t("page.bom.add.form.yieldHintStart")}
      </p>
    </div>
  );
};

RecipeYieldField.propTypes = {
  id: PropTypes.string,
  unit: PropTypes.string,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired
};

export default RecipeYieldField;
