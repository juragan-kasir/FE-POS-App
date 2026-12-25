import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

const TABS = [
  ["/production-order", "page.ingredientProcessing.tabProducts"],
  ["/ingredient-processing", "page.ingredientProcessing.tabIngredients"]
];

// Two ways to produce, one menu: a finished product from a fixed recipe, or
// an ingredient whose quantity is only known afterwards.
const ProductionTabs = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <nav className="inline-flex rounded-lg bg-muted p-1" aria-label={t("sidebar.productionOrder")}>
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

export default ProductionTabs;
