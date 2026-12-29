import React, { useState } from "react";
import PropTypes from "prop-types";
import { useCookies } from "react-cookie";
import { useQueryClient } from "react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FIELD_LIMITS } from "@/constants/fieldLimits";
import { addCategory } from "@/services/category";
import { canAccess } from "@/utils/permission";

// Shown instead of an empty category picker, so the first category can be made
// without leaving a half-filled product form.
const QuickCategory = ({ stores = [], onCreated }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [{ user }] = useCookies(["user"]);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  // POST /category/add-new-category accepts these account types only.
  const canAdd =
    ["super_admin", "admin"].includes(user?.roleType) && canAccess(user, "/category-list", "add");

  const add = async () => {
    const clean = name.trim();
    if (!clean || saving) return;
    setSaving(true);
    try {
      const payload = new FormData();
      payload.append("name", clean);
      payload.append("status", "active");
      payload.append("store", JSON.stringify(stores));
      const res = await addCategory(payload);
      await Promise.all([
        queryClient.invalidateQueries("categories-for-product"),
        queryClient.invalidateQueries("categories-for-edit")
      ]);
      onCreated(String(res.data.id));
      toast.success(t("page.product.form.categoryAdded", { name: clean }));
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message);
      setSaving(false);
    }
  };

  if (!canAdd)
    return (
      <p className="rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
        {t("page.product.form.categoryEmptyAsk")}
      </p>
    );

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          aria-label={t("page.product.form.categoryNewName")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            add();
          }}
          placeholder={t("page.product.form.categoryNewPlaceholder")}
          maxLength={FIELD_LIMITS.SHORT_LABEL}
        />
        <Button type="button" variant="outline" disabled={!name.trim() || saving} onClick={add}>
          {t("page.product.form.categoryAdd")}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t("page.product.form.categoryEmpty")}</p>
    </div>
  );
};

QuickCategory.propTypes = {
  stores: PropTypes.array,
  onCreated: PropTypes.func.isRequired
};

export default QuickCategory;
