import { useEffect } from "react";
import PropTypes from "prop-types";
import { usePageTips } from "@/contexts/PageTipsContext";

// A page's own tips. Renders nothing: they join the "Tips" button of the
// page header (see PageTipsContext).
const TipsCard = ({ tips = [] }) => {
  const addTips = usePageTips()?.addTips;
  const key = JSON.stringify(tips);
  useEffect(() => addTips?.(JSON.parse(key)), [addTips, key]);
  return null;
};

TipsCard.propTypes = { tips: PropTypes.arrayOf(PropTypes.string) };

export { TipsCard };
