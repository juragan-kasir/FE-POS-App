import * as React from "react";
import PropTypes from "prop-types";
import { Check, X } from "lucide-react";
import { safeGet } from "@/lib/safe-lookup";
import { cn } from "@/lib/utils";

const VARIANTS = {
  default: "border-primary/20 bg-primary/10 text-primary",
  secondary: "border-border bg-muted text-foreground",
  destructive: "border-destructive/20 bg-destructive/10 text-destructive",
  outline: "border-border text-foreground"
};

// With children: a text label. Without: the yes/no mark of `isActive` (which
// used to be drawn for labels too, as a red cross).
function Badge({ isActive, variant = "default", className, children }) {
  if (children !== undefined && children !== null) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
          safeGet(VARIANTS, variant) || VARIANTS.default,
          className
        )}>
        {children}
      </span>
    );
  }
  return (
    <div className="flex justify-center space-x-2 px-3 py-1 rounded-full text-sm font-semibold">
      {/* Conditional icon */}
      {isActive ? (
        <Check className="text-green-700" />
      ) : (
        <div className="flex justify-center w-fit h-6 bg-red-700 rounded-full">
          <X className="text-white" />
        </div>
      )}
    </div>
  );
}

Badge.propTypes = {
  isActive: PropTypes.bool,
  variant: PropTypes.string,
  className: PropTypes.string,
  children: PropTypes.node
};

export { Badge };
