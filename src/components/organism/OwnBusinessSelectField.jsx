import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { Combobox } from "@/components/ui/combobox";
import { useBusinesses } from "@/hooks/useBusinesses";

// "Toko ini untuk usaha mana?" — hanya untuk owner dengan lebih dari satu
// usaha. Bawaannya usaha yang sedang dibuka; `value` diisi hanya kalau owner
// memilih usaha lain (usaha tanpa toko belum bisa dibuka).
const OwnBusinessSelectField = ({ value, onChange }) => {
  const { t } = useTranslation();
  const { businesses, active } = useBusinesses();
  if (businesses.length < 2) return null;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor="location-business"
        className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        {t("page.location.business.label")}
      </label>
      <Combobox
        id="location-business"
        options={businesses.map((b) => ({ value: String(b.id), label: b.name }))}
        value={value || String(active.id)}
        onChange={(next) => onChange(!next || next === String(active.id) ? "" : next)}
        placeholder={active.name}
        searchPlaceholder={t("common.search")}
      />
      <p className="text-xs text-muted-foreground">
        {t(value ? "page.location.business.hintOther" : "page.location.business.hint")}
      </p>
    </div>
  );
};

OwnBusinessSelectField.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired
};

export default OwnBusinessSelectField;
