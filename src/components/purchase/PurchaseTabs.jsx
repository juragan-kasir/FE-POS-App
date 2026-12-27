import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

const TABS = [
  ["/purchase-order", "page.consignment.tabPurchases"],
  ["/consignment", "page.consignment.title"]
];

// Goods bought and goods left here for sale share the purchasing menu.
const PurchaseTabs = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <nav
      className="inline-flex rounded-lg bg-muted p-1"
      aria-label={t("page.consignment.tabPurchases")}>
      {TABS.map(([href, label]) => (
        <Link
          key={href}
          to={href}
          aria-current={pathname === href ? "page" : undefined}
          className={cn(
            "rounded-md px-4 py-2 text-sm font-medium text-muted-foreground",
            pathname === href && "bg-background text-foreground shadow-sm"
          )}>
          {t(label)}
        </Link>
      ))}
    </nav>
  );
};

export default PurchaseTabs;
