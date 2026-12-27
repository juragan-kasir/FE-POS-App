import React from "react";
import PropTypes from "prop-types";
import { formatUnitCost } from "@/lib/format";
import { largerUnit } from "@/lib/recipe-unit";

// Rp 8,3 per ml reads as a mistake; Rp 8.300 per liter does not.
const LargerUnitCost = ({ cost, unit }) => {
  const larger = cost > 0 ? largerUnit(unit) : null;
  if (!larger) return null;
  return (
    <span className="block text-xs font-normal text-muted-foreground">
      {`= ${formatUnitCost(cost * larger.factor)} / ${larger.unit}`}
    </span>
  );
};

LargerUnitCost.propTypes = { cost: PropTypes.number, unit: PropTypes.string };

export default LargerUnitCost;
