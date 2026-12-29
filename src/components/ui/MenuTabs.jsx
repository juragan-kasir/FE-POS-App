import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useRoleMenu } from "@/hooks/useRoleMenu";
import { tabHrefOf, tabsForPage } from "@/lib/menu-tabs";
import { cn } from "@/lib/utils";

/** Tabs between the pages that share one menu; nothing on any other page. */
const MenuTabs = () => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const tabs = tabsForPage(pathname, useRoleMenu());
  if (tabs.length === 0) return null;
  const current = tabHrefOf(pathname);
  return (
    <nav
      aria-label={t("common.relatedPages")}
      className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg bg-muted p-1">
      {tabs.map(({ href, i18nKey }) => (
        <Link
          key={href}
          to={href}
          aria-current={current === href ? "page" : undefined}
          className={cn(
            "rounded-md px-4 py-2 text-sm font-medium text-muted-foreground",
            current === href && "bg-background text-foreground shadow-sm"
          )}>
          {t(i18nKey)}
        </Link>
      ))}
    </nav>
  );
};

export default MenuTabs;
