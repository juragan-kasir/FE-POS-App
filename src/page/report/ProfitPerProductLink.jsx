import React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { TrendingUp } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// The page has no menu of its own; the sales and daily reports lead to it.
const ProfitPerProductLink = () => {
  const { t } = useTranslation();
  return (
    <Link
      to="/report/profit-per-product"
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2")}>
      <TrendingUp size={14} aria-hidden="true" />
      {t("page.report.profitPerProduct.title")}
    </Link>
  );
};

export default ProfitPerProductLink;
