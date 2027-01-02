import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  Star,
  Award,
  Medal,
  Diamond,
  Plus,
  CheckCircle,
  Delete,
  Save,
  X,
  Check,
  Info,
  Palette,
  ToggleRight,
  Eye
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Loading } from "@/components/ui/loading";
import { z } from "zod";
import { addMemberTier } from "@/services/member-tier";
import PageHeader from "@/components/ui/PageHeader";
import { useDomDirtyTracking } from "@/hooks/useDomDirtyTracking";
import Modal from "@/components/organism/modal";
import UserGuide from "@/components/organism/UserGuide";
import MissingFieldsModal from "@/components/organism/MissingFieldsModal";
import { getMissingFields } from "@/lib/validation";
import { FIELD_LIMITS } from "@/constants/fieldLimits";
import { Input } from "@/components/ui/input";
import { useFormExit } from "@/hooks/useLeaveGuard";
import { useFieldErrors } from "@/hooks/useFieldErrors";
import { FieldError } from "@/components/ui/field-error";
import { createdId } from "@/utils/createdRecord";
import { formatQty } from "@/lib/format";

const icons = [
  { name: "star", component: Star, fill: true },
  { name: "workspace_premium", component: Award, fill: false },
  { name: "military_tech", component: Medal, fill: false },
  { name: "diamond", component: Diamond, fill: false },
  { name: "plus", component: Plus, fill: false }
];

const colors = [
  { name: "amber", value: "#f59e0b", tailwind: "bg-amber-400" },
  { name: "slate", value: "#64748b", tailwind: "bg-muted-foreground" },
  { name: "indigo", value: "#6366f1", tailwind: "bg-indigo-500" },
  { name: "emerald", value: "#10b981", tailwind: "bg-emerald-500" },
  { name: "rose", value: "#f43f5e", tailwind: "bg-rose-500" }
];

const tierSchema = z.object({
  tierName: z.string().min(1),
  minPoints: z.string(),
  maxPoints: z.string(),
  discountPercent: z.string(),
  isActive: z.boolean(),
  selectedIcon: z.string(),
  selectedColor: z.string(),
  perks: z.array(z.object({ id: z.number(), text: z.string() }))
});

const AddMemberTier = () => {
  const dirtyRef = useDomDirtyTracking();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    tierName: "",
    minPoints: "",
    maxPoints: "",
    discountPercent: "",
    isActive: true,
    selectedIcon: "star",
    selectedColor: "#f59e0b",
    perks: [{ id: 1, text: "" }]
  });

  const [cancelModal, setCancelModal] = useState(false);
  const { request: requestLeave, leave } = useFormExit("/member-tier", () => setCancelModal(true));
  const [draftModal, setDraftModal] = useState(false);
  const [missingFieldsModal, setMissingFieldsModal] = useState(false);
  const [missingFields, setMissingFields] = useState([]);
  const { errors: fieldErrors, showErrors } = useFieldErrors(formData, tierSchema);
  const [errorModal, setErrorModal] = useState(false);
  const [modalMessage, setModalMessage] = useState("");

  const tierFieldLabels = useMemo(
    () => ({
      tierName: t("page.memberTier.add.tierName"),
      minPoints: t("page.memberTier.add.minPoints"),
      maxPoints: t("page.memberTier.add.maxPoints"),
      discountPercent: t("page.memberTier.add.discountPercent"),
      isActive: t("page.memberTier.add.tierStatus"),
      selectedIcon: t("page.memberTier.add.selectIcon"),
      selectedColor: t("page.memberTier.add.badgeColor"),
      perks: t("page.memberTier.add.benefits")
    }),
    [t]
  );

  const formatPoints = (value) => {
    if (!value) return "";
    const num = Number(value);
    return formatQty(num);
  };

  const createMutation = useMutation(addMemberTier, {
    onSuccess: (res) => {
      const id = createdId(res);
      toast.success(t("page.memberTier.add.toastSuccess"), {
        description: t("page.memberTier.add.toastSuccessDesc"),
        action: id
          ? {
              label: t("common.viewDetail"),
              onClick: () => navigate(`/detail-member-tier?id=${id}`)
            }
          : undefined
      });
      queryClient.invalidateQueries(["member-tiers"]);
      navigate("/member-tier");
    },
    onError: (err) => {
      setModalMessage(err?.response?.data?.message || err.message);
      setErrorModal(true);
    }
  });

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handlePerkChange = (id, value) => {
    setFormData((prev) => ({
      ...prev,
      perks: prev.perks.map((perk) => (perk.id === id ? { ...perk, text: value } : perk))
    }));
  };

  const addPerk = () => {
    const newId = Math.max(...formData.perks.map((p) => p.id), 0) + 1;
    setFormData((prev) => ({
      ...prev,
      perks: [...prev.perks, { id: newId, text: "" }]
    }));
  };

  const removePerk = (id) => {
    setFormData((prev) => ({
      ...prev,
      perks: prev.perks.filter((perk) => perk.id !== id)
    }));
  };

  const handleSave = (saveAsDraft = false) => {
    if (!saveAsDraft) {
      const missing = getMissingFields(formData, tierSchema, tierFieldLabels);
      if (missing.length > 0) {
        showErrors();
        setMissingFields(missing);
        setMissingFieldsModal(true);
        return;
      }
    }
    createMutation.mutate({
      name: formData.tierName,
      minPoints: formData.minPoints === "" ? 0 : Number(formData.minPoints),
      maxPoints: formData.maxPoints === "" ? 0 : Number(formData.maxPoints),
      discountPercent: formData.discountPercent === "" ? 0 : Number(formData.discountPercent),
      benefits: formData.perks.map((p) => p.text).filter((t) => t.trim() !== ""),
      status: saveAsDraft ? "draft" : formData.isActive ? "active" : "inactive",
      color: formData.selectedColor
    });
  };

  const IconComponent = icons.find((i) => i.name === formData.selectedIcon)?.component || Star;

  return (
    <div ref={dirtyRef} className="space-y-6">
      <PageHeader
        breadcrumbs={[
          {
            label: t("breadcrumb.home"),
            href: "/dashboard-super-admin",
            i18nKey: "breadcrumb.home"
          },
          { i18nKey: "breadcrumb.management" },
          { i18nKey: "page.memberTier.list.title", href: "/member-tier" },
          { i18nKey: "page.memberTier.add.title" }
        ]}
        title={t("page.memberTier.add.title")}
        description={t("page.memberTier.add.description")}
        backLink="/member-tier"
        onBack={requestLeave}>
        <UserGuide guideKey="add-member-tier" />
      </PageHeader>

      <div className="bg-card p-6 rounded-xl shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] border border-border overflow-hidden">
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">
            <div className="bg-card rounded-xl shadow-sm border border-border p-6">
              <div className="flex items-center gap-2 mb-6 text-primary">
                <Info size={18} />
                <h3 className="text-base font-semibold text-foreground">
                  {t("page.memberTier.add.basicInfo")}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="add-member-tier-tier-name"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("page.memberTier.add.tierName")} <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="add-member-tier-tier-name"
                    unstyled
                    type="text"
                    value={formData.tierName}
                    aria-invalid={!!fieldErrors.tierName}
                    onChange={(e) => handleInputChange("tierName", e.target.value)}
                    disabled={!formData.isActive}
                    className="w-full px-3 py-2 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:ring-offset-1 focus:outline-none transition-all bg-background text-sm disabled:opacity-50"
                    placeholder={t("page.memberTier.add.tierNamePlaceholder")}
                    maxLength={FIELD_LIMITS.SHORT_LABEL}
                  />
                  <FieldError message={fieldErrors.tierName} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="add-member-tier-min-points"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("page.memberTier.add.minPoints")}
                  </label>
                  <div className="relative">
                    <input
                      id="add-member-tier-min-points"
                      type="text"
                      value={formData.minPoints ? formatPoints(formData.minPoints) : ""}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, "");
                        handleInputChange("minPoints", value);
                      }}
                      disabled={!formData.isActive}
                      className="w-full px-3 py-2 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:ring-offset-1 focus:outline-none transition-all bg-background text-sm disabled:opacity-50 pr-12"
                      placeholder={t("page.memberTier.add.minPointsPlaceholder")}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="add-member-tier-max-points"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("page.memberTier.add.maxPoints")}
                  </label>
                  <div className="relative">
                    <input
                      id="add-member-tier-max-points"
                      type="text"
                      value={formData.maxPoints ? formatPoints(formData.maxPoints) : ""}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, "");
                        handleInputChange("maxPoints", value);
                      }}
                      disabled={!formData.isActive}
                      className="w-full px-3 py-2 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:ring-offset-1 focus:outline-none transition-all bg-background text-sm disabled:opacity-50 pr-12"
                      placeholder={t("page.memberTier.add.maxPointsPlaceholder")}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t("page.memberTier.add.maxPointsHint", {
                      min: formData.minPoints ? Number(formData.minPoints) : 0,
                      max: 0
                    })}
                  </p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="add-member-tier-discount-percent"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("page.memberTier.add.discountPercent")}
                  </label>
                  <div className="relative">
                    <input
                      id="add-member-tier-discount-percent"
                      type="text"
                      value={formData.discountPercent}
                      onChange={(e) => {
                        let value = e.target.value.replace(/\D/g, "");
                        if (value === "") {
                          handleInputChange("discountPercent", "");
                        } else {
                          const num = parseInt(value, 10);
                          if (num > 100) {
                            value = "100";
                          }
                          handleInputChange("discountPercent", value);
                        }
                      }}
                      disabled={!formData.isActive}
                      className="w-full px-3 py-2 rounded-lg border border-border focus:ring-2 focus:ring-primary focus:ring-offset-1 focus:outline-none transition-all bg-background text-sm disabled:opacity-50 pr-12"
                      placeholder="0"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                      %
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{t("common.percentageHint")}</p>
                </div>
              </div>
            </div>

            <div className="bg-card rounded-xl shadow-sm border border-border p-6">
              <div className="flex items-center gap-2 mb-6 text-primary">
                <Palette size={18} />
                <h3 className="text-base font-semibold text-foreground">
                  {t("page.memberTier.add.visualIdentity")}
                </h3>
              </div>
              <div className="flex flex-wrap gap-8">
                <div className="flex flex-col gap-1.5">
                  <p
                    id="member-tier-icon"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("page.memberTier.add.selectIcon")}
                  </p>
                  <div role="group" aria-labelledby="member-tier-icon" className="flex gap-2">
                    {icons.map((icon, index) => {
                      const Icon = icon.component;
                      const isSelected = formData.selectedIcon === icon.name;
                      return (
                        <button
                          type="button"
                          key={icon.name}
                          aria-label={`${t("page.memberTier.add.selectIcon")} ${index + 1}`}
                          aria-pressed={isSelected}
                          disabled={!formData.isActive}
                          title={
                            !formData.isActive
                              ? t("page.memberTier.disabledReason.inactive")
                              : undefined
                          }
                          onClick={() => handleInputChange("selectedIcon", icon.name)}
                          className={`w-11 h-11 rounded-lg flex items-center justify-center transition-all disabled:opacity-40 ${
                            isSelected
                              ? "bg-primary/10 border-2 border-primary text-primary"
                              : "bg-background border border-border text-muted-foreground hover:bg-accent"
                          }`}>
                          <Icon size={22} style={icon.fill ? { fill: "currentColor" } : {}} />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <p
                    id="member-tier-color"
                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("page.memberTier.add.badgeColor")}
                  </p>
                  <div role="group" aria-labelledby="member-tier-color" className="flex gap-2">
                    {colors.map((color, index) => {
                      const isSelected = formData.selectedColor === color.value;
                      return (
                        <button
                          type="button"
                          key={color.name}
                          aria-label={`${t("page.memberTier.add.badgeColor")} ${index + 1}`}
                          aria-pressed={isSelected}
                          disabled={!formData.isActive}
                          title={
                            !formData.isActive
                              ? t("page.memberTier.disabledReason.inactive")
                              : undefined
                          }
                          onClick={() => handleInputChange("selectedColor", color.value)}
                          className={`w-8 h-8 rounded-full transition-all disabled:opacity-40 ${
                            color.tailwind
                          } ${isSelected ? "ring-2 ring-primary ring-offset-2 scale-110" : "ring-1 ring-border"}`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-card rounded-xl shadow-sm border border-border p-6">
              <div className="flex items-center gap-2 mb-6 text-primary">
                <Star size={18} />
                <h3 className="text-base font-semibold text-foreground">
                  {t("page.memberTier.add.benefits")}
                </h3>
              </div>
              <div className="space-y-3" id="perks-list">
                {formData.perks.map((perk, index) => (
                  <div key={perk.id} className="flex items-center gap-2 group">
                    <div className="group flex-1 relative">
                      <CheckCircle
                        size={16}
                        className={`absolute left-3 top-1/2 -translate-y-1/2  transition-colors group-focus-within:text-emerald-600${
                          perk.text.trim() ? "text-green-600" : "text-muted-foreground"
                        }`}
                      />
                      <Input
                        unstyled
                        type="text"
                        value={perk.text}
                        onChange={(e) => handlePerkChange(perk.id, e.target.value)}
                        disabled={!formData.isActive}
                        className="w-full bg-background border border-border rounded-lg pl-10 pr-3 py-2.5 focus:ring-2 focus:ring-primary focus:ring-offset-1 focus:outline-none transition-all text-sm disabled:opacity-50"
                        aria-label={`${t("page.memberTier.add.benefits")} ${index + 1}`}
                        placeholder={t("page.memberTier.add.perkPlaceholder")}
                        maxLength={FIELD_LIMITS.SHORT_NOTE}
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={t("common.delete")}
                      onClick={() => removePerk(perk.id)}
                      disabled={!formData.isActive}
                      title={
                        !formData.isActive
                          ? t("page.memberTier.disabledReason.inactive")
                          : undefined
                      }
                      className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-all [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 disabled:opacity-0">
                      <Delete size={18} />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addPerk}
                  disabled={!formData.isActive}
                  title={
                    !formData.isActive ? t("page.memberTier.disabledReason.inactive") : undefined
                  }
                  className="flex items-center gap-2 w-full py-2.5 rounded-lg border-2 border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary transition-all justify-center disabled:opacity-40 text-sm font-semibold">
                  <Plus size={18} />
                  {t("page.memberTier.add.addBenefit")}
                </button>
              </div>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-4 flex flex-col gap-6">
            <div className="bg-card rounded-xl shadow-sm border border-border p-6">
              <div className="flex items-center gap-2 mb-6 text-primary">
                <ToggleRight size={18} />
                <h3 className="text-base font-semibold text-foreground">
                  {t("page.memberTier.add.tierStatus")}
                </h3>
              </div>
              <div
                className={`pt-2 flex items-center justify-between p-4 rounded-lg ${
                  formData.isActive
                    ? "bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-800"
                    : "bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-800"
                }`}>
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      formData.isActive
                        ? "bg-green-600 text-secondary"
                        : "bg-destructive/10 text-destructive"
                    }`}>
                    {formData.isActive ? (
                      <Check size={20} />
                    ) : (
                      <span className="text-lg font-bold">⏻</span>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {formData.isActive ? t("common.active") : t("common.inactive")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formData.isActive
                        ? t("page.memberTier.add.activeDesc")
                        : t("page.memberTier.add.inactiveDesc")}
                    </p>
                  </div>
                </div>
                <Switch
                  aria-label={t("common.status")}
                  checked={formData.isActive}
                  onCheckedChange={(checked) => handleInputChange("isActive", checked)}
                />
              </div>
            </div>

            <div className="bg-card rounded-xl shadow-sm border border-border p-6 overflow-hidden relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16" />
              <div className="flex items-center gap-2 mb-6 text-primary relative">
                <Eye size={18} />
                <h3 className="text-base font-semibold text-foreground">
                  {t("page.memberTier.add.previewBadge")}
                </h3>
              </div>
              <div className="bg-muted/30 rounded-xl p-5 border border-border relative flex items-center gap-4">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg shrink-0"
                  style={{
                    backgroundColor: formData.selectedColor,
                    boxShadow: `0 8px 16px ${formData.selectedColor}20`
                  }}>
                  <IconComponent
                    size={32}
                    className="text-white"
                    style={formData.selectedIcon === "star" ? { fill: "currentColor" } : {}}
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
                    {t("page.memberTier.add.previewBadge")}
                  </p>
                  <h4 className="text-lg font-bold text-foreground">
                    {formData.tierName || t("page.memberTier.add.goldMember")}
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    {t("page.memberTier.add.startFrom")}{" "}
                    {(formData.minPoints === "" ? 0 : Number(formData.minPoints)).toLocaleString(
                      "id-ID"
                    )}{" "}
                    PTS
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-secondary/10 border border-secondary/20 rounded-xl p-4 flex gap-3">
              <Info size={18} className="text-muted-foreground mt-0.5 text-base" />
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t("page.memberTier.add.footerHint")}
              </p>
            </div>
          </div>
        </div>

        <div className="form-actions">
          <Button
            variant="outline"
            onClick={requestLeave}
            className="gap-2 w-full sm:w-auto justify-center">
            <X size={18} />
            {t("common.cancel")}
          </Button>
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
            <Button
              variant="draft"
              onClick={() => setDraftModal(true)}
              disabled={createMutation.isLoading}
              className="w-full sm:w-auto justify-center">
              {t("page.memberTier.add.saveDraft")}
            </Button>
            <Button
              variant="success"
              onClick={() => handleSave(false)}
              disabled={createMutation.isLoading}
              className="gap-2 shadow-lg shadow-primary/20 w-full sm:w-auto justify-center">
              <Save size={18} />
              {t("page.memberTier.add.saveTier")}
            </Button>
          </div>
        </div>
      </div>

      {createMutation.isLoading && <Loading fullscreen size="lg" label={t("common.saving")} />}

      <Modal
        type="confirm"
        open={cancelModal}
        onOpenChange={setCancelModal}
        title={t("modal.cancelTitle")}
        description={t("modal.cancelDescription")}
        confirmText={t("modal.yesCancel")}
        onConfirm={() => setTimeout(leave, 150)}
      />

      <Modal
        type="confirm"
        open={draftModal}
        onOpenChange={setDraftModal}
        title={t("page.memberTier.add.draftModalTitle")}
        description={t("page.memberTier.add.draftModalDesc")}
        confirmText={t("page.memberTier.add.draftModalConfirm")}
        onConfirm={() => {
          setDraftModal(false);
          createMutation.mutate({
            name: formData.tierName,
            minPoints: formData.minPoints === "" ? 0 : Number(formData.minPoints),
            maxPoints: formData.maxPoints === "" ? 0 : Number(formData.maxPoints),
            discountPercent: formData.discountPercent === "" ? 0 : Number(formData.discountPercent),
            benefits: formData.perks.map((p) => p.text).filter((t) => t.trim() !== ""),
            status: "draft",
            color: formData.selectedColor
          });
        }}
      />

      <MissingFieldsModal
        open={missingFieldsModal}
        onOpenChange={setMissingFieldsModal}
        fields={missingFields}
      />
      <Modal
        type="error"
        open={errorModal}
        onOpenChange={setErrorModal}
        title={t("common.error")}
        description={modalMessage}
        onConfirm={() => setErrorModal(false)}
      />
    </div>
  );
};

export default AddMemberTier;
