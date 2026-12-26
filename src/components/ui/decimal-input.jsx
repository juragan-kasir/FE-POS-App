import React, { useState } from "react";
import PropTypes from "prop-types";
import { Input } from "@/components/ui/input";

// Digits with one decimal separator; a comma and a point both count as it.
const clean = (text) =>
  text
    .replace(/[^0-9.,]/g, "")
    .replace(/[.,]/, "#")
    .replace(/[.,]/g, "")
    .replace("#", ",");
const toNumber = (text) => Number(text.replace(",", ".")) || 0;

// A quantity such as "2,5". The typed text is kept while it still means the
// same number: writing the number straight back dropped the separator, so
// typing 2 , 5 ended up as 25.
const DecimalInput = React.forwardRef(({ value, onChange, ...props }, ref) => {
  const [draft, setDraft] = useState("");
  const number = Number(value) || 0;
  const shown = toNumber(draft) === number ? draft : String(number).replace(".", ",");
  return (
    <Input
      {...props}
      ref={ref}
      type="text"
      inputMode="decimal"
      value={shown}
      onChange={(e) => {
        const text = clean(e.target.value);
        setDraft(text);
        onChange(toNumber(text));
      }}
    />
  );
});
DecimalInput.displayName = "DecimalInput";
DecimalInput.propTypes = {
  value: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  onChange: PropTypes.func.isRequired
};

export { DecimalInput };
