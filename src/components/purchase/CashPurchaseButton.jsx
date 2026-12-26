import React, { Suspense, lazy, useState } from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { ShoppingBasket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/contexts/StoreContext";
import { useUserSession } from "@/hooks/useUserSession";
import { useLocations } from "@/queries/useLocations";
import { useModuleOn } from "@/state/modules";
import { canAccess } from "@/utils/permission";

const CashPurchaseModal = lazy(() => import("./CashPurchaseModal"));

// Hidden unless the account may order, receive and pay: the one save does
// all three.
const CashPurchaseButton = ({ className = "gap-2" }) => {
  const { t } = useTranslation();
  const user = useUserSession();
  const { activeStoreId } = useStore();
  const purchasingOn = useModuleOn("purchasing");
  const inventoryOn = useModuleOn("inventory");
  const [open, setOpen] = useState(false);
  const allowed =
    purchasingOn &&
    inventoryOn &&
    ["super_admin", "admin"].includes(user?.roleType) &&
    ["/purchase-order", "/goods-receipt", "/supplier"].every((menu) =>
      canAccess(user, menu, "add")
    );
  const { data } = useLocations("active", { enabled: allowed });
  const stores = data?.data || [];
  const active = activeStoreId || (user?.roleType === "admin" ? user?.store : "");

  if (!allowed) return null;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={className}
        disabled={stores.length === 0}
        onClick={() => setOpen(true)}>
        <ShoppingBasket size={18} aria-hidden="true" />
        {t("page.purchaseOrder.cash.title")}
      </Button>
      {open && (
        <Suspense fallback={null}>
          <CashPurchaseModal
            stores={stores}
            initialStore={stores.some((s) => String(s.id) === String(active)) ? String(active) : ""}
            onClose={() => setOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
};

CashPurchaseButton.propTypes = { className: PropTypes.string };

export default CashPurchaseButton;
