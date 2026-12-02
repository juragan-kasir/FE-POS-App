import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const CheckoutDiscardDialog = ({ open, onClose, qrisPending, onDiscard }) => {
  const { t } = useTranslation();

  if (!open) return null;

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-md p-0" withX={false}>
        <div className="p-5 space-y-2">
          <DialogTitle className="font-semibold">
            {t("page.cashier.checkoutDiscardTitle")}
          </DialogTitle>
          <DialogDescription>{t("page.cashier.checkoutDiscardDesc")}</DialogDescription>
          {qrisPending && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
              {t("page.cashier.checkoutDiscardQris")}
            </p>
          )}
        </div>
        <div className="flex flex-col-reverse gap-2 px-5 pb-5 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose}>
            {t("page.cashier.keepEditing")}
          </Button>
          <Button variant="destructive" onClick={onDiscard}>
            {t("page.cashier.discardCheckout")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

CheckoutDiscardDialog.propTypes = {
  open: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  qrisPending: PropTypes.bool,
  onDiscard: PropTypes.func.isRequired
};

export default CheckoutDiscardDialog;
