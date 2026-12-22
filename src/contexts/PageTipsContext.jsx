import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import PropTypes from "prop-types";

// Tips of the open page. The layout provides the ones listed per route, a page
// may add its own through <TipsCard>, and PageHeader shows them all behind one
// small button instead of a tall card under every page.
const PageTipsContext = createContext(null);

export const usePageTips = () => useContext(PageTipsContext);

export const PageTipsProvider = ({ tips, children }) => {
  const [added, setAdded] = useState([]);
  const addTips = useCallback((list) => {
    setAdded((prev) => [...prev, list]);
    return () => setAdded((prev) => prev.filter((entry) => entry !== list));
  }, []);
  const value = useMemo(
    () => ({ tips: [...new Set([...added.flat(), ...(tips || [])])].filter(Boolean), addTips }),
    [added, tips, addTips]
  );
  return <PageTipsContext.Provider value={value}>{children}</PageTipsContext.Provider>;
};

PageTipsProvider.propTypes = {
  tips: PropTypes.arrayOf(PropTypes.string),
  children: PropTypes.node
};
