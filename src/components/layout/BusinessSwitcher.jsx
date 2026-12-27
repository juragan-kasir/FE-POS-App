import React, { useState } from "react";
import { useCookies } from "react-cookie";
import { useTranslation } from "react-i18next";
import { Briefcase } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useBusinesses } from "@/hooks/useBusinesses";
import { openBusiness } from "@/services/auth";
import { enterBusiness } from "@/lib/switch-business";
import { orderList } from "@/state/order-list";

// Bagian "Usaha" di atas daftar toko. Hanya muncul kalau pemilik akun ini
// punya lebih dari satu usaha; `option` = baris menu milik pemilih toko.
const BusinessSwitcher = ({ option, onPick }) => {
  const { t } = useTranslation();
  const { businesses, active } = useBusinesses();
  if (businesses.length < 2) return null;
  return (
    <div className="mb-1 border-b border-border pb-1">
      <p className="px-3 py-2 text-xs font-medium text-muted-foreground">
        {t("header.switchBusiness.section")}
      </p>
      {businesses.map((b) =>
        option(
          `business-${b.id}`,
          b.name,
          Briefcase,
          b.id === active.id,
          () => b.id !== active.id && onPick(b)
        )
      )}
    </div>
  );
};

export const SwitchBusinessDialog = ({ business, user, onClose }) => {
  const { t } = useTranslation();
  const [, setCookie] = useCookies();
  const [opening, setOpening] = useState(false);
  const cartCount = orderList((s) => s.order.length);
  const name = business?.name || "";

  const confirm = async () => {
    setOpening(true);
    try {
      const { storeId, storeName } = await openBusiness(business.id);
      // The page reloads from here; the button stays busy until it does.
      enterBusiness({ user, store: storeId, storeName, setCookie });
    } catch (error) {
      const noStore = error?.response?.data?.code === "TENANT_HAS_NO_STORE";
      toast.error(t(`header.switchBusiness.${noStore ? "noStore" : "failed"}`, { business: name }));
      setOpening(false);
    }
  };

  return (
    <Dialog open={!!business} onOpenChange={(next) => !next && !opening && onClose()}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{t("header.switchBusiness.title", { business: name })}</DialogTitle>
          <DialogDescription>
            {t("header.switchBusiness.desc", { business: name })}
          </DialogDescription>
        </DialogHeader>
        {cartCount > 0 && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {t("header.switchBusiness.cart", { count: cartCount })}
          </p>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={opening}>
            {t("common.cancel")}
          </Button>
          <Button onClick={confirm} disabled={opening}>
            {t(opening ? "header.switchBusiness.opening" : "header.switchBusiness.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BusinessSwitcher;
