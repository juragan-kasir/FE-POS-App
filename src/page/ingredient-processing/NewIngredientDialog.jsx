import React, { useState } from "react";
import PropTypes from "prop-types";
import { useMutation } from "react-query";
import { useTranslation } from "react-i18next";
import Modal from "@/components/organism/modal";
import { Combobox } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addIngredient } from "@/services/ingredient";

const UNITS = [
  ["butir", "page.ingredient.form.unitButir"],
  ["potong", "page.ingredient.form.unitPotong"],
  ["pcs", "page.ingredient.form.unitPcs"],
  ["lembar", "page.ingredient.form.unitLembar"],
  ["gram", "page.ingredient.form.unitGram"],
  ["ml", "page.ingredient.form.unitMl"]
];

// The result of a run is an ingredient too ("Butir bakso"). It only needs a
// name and a unit; its stock and cost come from the run.
const NewIngredientDialog = ({ store, onClose, onCreated }) => {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("butir");
  const mutation = useMutation(addIngredient, { onSuccess: (res) => onCreated(res.data) });

  return (
    <Modal
      type="form"
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("page.ingredientProcessing.new.title")}
      description={t("page.ingredientProcessing.new.description")}
      confirmDisabled={!name.trim()}
      loading={mutation.isLoading}
      onConfirm={() => {
        mutation.mutate({
          name: name.trim(),
          unit,
          baseUnit: unit,
          conversionFactor: "1",
          status: "active",
          ...(store ? { store: Number(store) } : {})
        });
        // Stays open until it is saved, so a refusal can be read here.
        return false;
      }}>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="new-ingredient-name">{t("page.ingredient.form.nameLabel")}</Label>
          <Input
            id="new-ingredient-name"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("page.ingredientProcessing.new.namePlaceholder")}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-ingredient-unit">{t("page.ingredientProcessing.new.unit")}</Label>
          <Combobox
            id="new-ingredient-unit"
            options={UNITS.map(([value, label]) => ({ value, label: t(label) }))}
            value={unit}
            onChange={(value) => value && setUnit(value)}
          />
        </div>
        {mutation.isError && (
          <p role="alert" className="text-sm text-destructive">
            {mutation.error?.response?.data?.message || mutation.error.message}
          </p>
        )}
      </div>
    </Modal>
  );
};

NewIngredientDialog.propTypes = {
  store: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onClose: PropTypes.func.isRequired,
  onCreated: PropTypes.func.isRequired
};

export default NewIngredientDialog;
