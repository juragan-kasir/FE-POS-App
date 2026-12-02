import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { Check, Loader2, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FIELD_LIMITS } from "@/constants/fieldLimits";

const CheckoutAddCustomerDialog = ({
  open,
  onClose,
  name,
  setName,
  phone,
  setPhone,
  memberTiers,
  selectedTier,
  setSelectedTier,
  onSave,
  saving
}) => {
  const { t } = useTranslation();

  if (!open) return null;

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-md p-0 overflow-y-auto" withX={false}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
          <div className="flex items-center gap-2">
            <UserPlus size={18} className="text-primary" />
            <DialogTitle className="font-semibold">
              {t("page.cashier.addCustomerTitle")}
            </DialogTitle>
          </div>
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-accent transition-colors">
            <X size={16} />
          </button>
        </div>
        <div className="p-5">
          <div className="mb-3">
            <label
              htmlFor="checkout-modal-add-customer-name"
              className="block text-sm font-medium mb-1.5 text-muted-foreground">
              {t("page.cashier.addCustomerName")}
            </label>
            <Input
              id="checkout-modal-add-customer-name"
              unstyled
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("page.cashier.addCustomerName")}
              className="w-full h-10 px-4 text-sm rounded-xl bg-accent/50 border border-border/60 outline-none focus:border-primary/50 transition-colors"
              autoFocus
              maxLength={FIELD_LIMITS.PERSON_NAME}
            />
          </div>
          <div className="mb-3">
            <label
              htmlFor="checkout-modal-add-customer-phone"
              className="block text-sm font-medium mb-1.5 text-muted-foreground">
              {t("page.cashier.addCustomerPhone")}
            </label>
            <Input
              id="checkout-modal-add-customer-phone"
              unstyled
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 14))}
              placeholder={t("page.cashier.addCustomerPhone")}
              className="w-full h-10 px-4 text-sm rounded-xl bg-accent/50 border border-border/60 outline-none focus:border-primary/50 transition-colors"
              inputMode="numeric"
              maxLength={FIELD_LIMITS.PHONE}
            />
            <p className="text-xs text-muted-foreground mt-1">{t("common.phoneHint")}</p>
          </div>
          <div>
            <p
              id="checkout-new-customer-tier"
              className="block text-sm font-medium mb-1.5 text-muted-foreground">
              {t("page.cashier.addCustomerMemberTier")}
            </p>
            <div
              role="group"
              aria-labelledby="checkout-new-customer-tier"
              className="grid grid-cols-2 gap-2">
              {memberTiers.length === 0 ? (
                <div className="col-span-2 text-sm text-muted-foreground bg-accent/30 rounded-xl px-3 py-2">
                  {t("page.cashier.addCustomerNoTier")}
                </div>
              ) : (
                memberTiers.map((tier) => {
                  const isSelected = selectedTier?.id === tier.id;
                  return (
                    <button
                      type="button"
                      key={tier.id}
                      onClick={() => setSelectedTier(isSelected ? null : tier)}
                      className={`text-left p-3 rounded-xl border transition-all ${
                        isSelected
                          ? "border-primary bg-primary/10 shadow-sm"
                          : "border-border/50 bg-accent/30 hover:border-border hover:bg-accent/50"
                      }`}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: tier.color || "#f59e0b" }}
                        />
                        <span className="text-sm font-semibold">{tier.name}</span>
                      </div>
                      <span className="text-xs text-muted-foreground mt-1 block">
                        {tier.discountPercent > 0
                          ? `${tier.discountPercent}% ${t("page.cashier.discount")}`
                          : "-"}
                      </span>
                      {isSelected &&
                        (Array.isArray(tier.benefits)
                          ? tier.benefits
                          : (tier.benefits || "").split("\n").filter(Boolean)
                        ).length > 0 && (
                          <div className="mt-2 pt-2 border-t border-border/40 space-y-1">
                            {(Array.isArray(tier.benefits)
                              ? tier.benefits
                              : (tier.benefits || "").split("\n").filter(Boolean)
                            ).map((b, i) => (
                              <div key={i} className="flex items-start gap-1.5">
                                <Check size={10} className="text-emerald-500 mt-0.5 shrink-0" />
                                <span className="text-xs text-muted-foreground">{b}</span>
                              </div>
                            ))}
                          </div>
                        )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2 px-5 py-4 border-t border-border/50 bg-muted/20">
          <Button variant="outline" onClick={onClose} className="flex-1">
            {t("page.cashier.addCustomerCancel")}
          </Button>
          <Button
            variant="success"
            onClick={onSave}
            disabled={!name.trim() || saving}
            disabledReason={saving ? undefined : t("page.cashier.disabledReason.enterCustomerName")}
            className="flex-1">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
            {t("page.cashier.addCustomerSave")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

CheckoutAddCustomerDialog.propTypes = {
  open: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  name: PropTypes.string,
  setName: PropTypes.func.isRequired,
  phone: PropTypes.string,
  setPhone: PropTypes.func.isRequired,
  memberTiers: PropTypes.array.isRequired,
  selectedTier: PropTypes.object,
  setSelectedTier: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  saving: PropTypes.bool
};

export default CheckoutAddCustomerDialog;
