import React from "react";
import { isZeroStat } from "@/lib/is-zero-stat";
import { cn } from "@/lib/utils";

/**
 * The number cards above a list. A card that counts nothing is left out, so
 * the table people came for is on the first screen (audit 2026-12-28, U-4).
 * `wide`: one card per row on a phone, for money that needs the room.
 */
const StatGrid = ({ children, wide = false, className }) => {
  const cards = React.Children.toArray(children).filter(
    ({ props }) => props?.isLoading || !isZeroStat(props?.value)
  );
  if (cards.length === 0) return null;
  return (
    <div
      className={cn(
        "flex flex-wrap gap-3 [&>*]:min-w-0 [&>*]:grow sm:[&>*]:max-w-xs sm:[&>*]:basis-48",
        wide ? "[&>*]:basis-full" : "[&>*]:basis-[calc(50%-0.375rem)]",
        className
      )}>
      {cards}
    </div>
  );
};

export default StatGrid;
