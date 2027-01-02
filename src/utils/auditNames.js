// The API sends codes ("purchase_order", "memberTier"). Words come from
// page.auditLog.{action,entity}.*; a code without a translation is still shown
// as plain words.
export const auditName = (t, group, code) => {
  if (!code) return "-";
  const key = code.replace(/([a-z])([A-Z])/g, "$1_$2").toLowerCase();
  return t(`page.auditLog.${group}.${key}`, { defaultValue: key.replaceAll("_", " ") });
};
