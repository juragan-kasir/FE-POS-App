import * as React from "react";

export const FormItemContext = React.createContext({});

/**
 * Connects a control to the <FormLabel> of the <FormItem> it sits in, also when the
 * form does not wrap it in <FormControl>. An explicit `id` always wins.
 * `labelledBy` is for a plain button that shows its value (DatePicker): a <label>
 * alone would replace that value, this way a screen reader says both.
 */
export const useFormItemField = (id) => {
  const item = React.useContext(FormItemContext);
  if (id || !item.id) return { id, labelledBy: undefined };
  const fieldId = `${item.id}-form-item`;
  return { id: fieldId, labelledBy: `${fieldId}-label ${fieldId}` };
};
