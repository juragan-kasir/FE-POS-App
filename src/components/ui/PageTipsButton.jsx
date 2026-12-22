import React from "react";
import { useTranslation } from "react-i18next";
import { Lightbulb } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePageTips } from "@/contexts/PageTipsContext";

const PageTipsButton = () => {
  const { t } = useTranslation();
  const tips = usePageTips()?.tips || [];
  if (tips.length === 0) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
          <Lightbulb size={14} className="text-primary" aria-hidden="true" />
          {t("common.tips")}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)]">
        <ul className="list-disc space-y-2 pl-4 text-sm text-foreground marker:text-primary">
          {tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
};

export default PageTipsButton;
