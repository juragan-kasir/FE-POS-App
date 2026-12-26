// The outlet category is stored in English ("Main Branch"); show its label.
const LABEL_KEYS = Object.freeze({
  "Main Branch": "page.location.category.mainBranch",
  Branch: "page.location.category.branch",
  Warehouse: "page.location.category.warehouse",
  Office: "page.location.category.office"
});

export const storeCategoryLabel = (t, location) => {
  const category = location?.category || (location?.mainBranch ? "Main Branch" : "Branch");
  return Object.hasOwn(LABEL_KEYS, category) ? t(LABEL_KEYS[category]) : category;
};
