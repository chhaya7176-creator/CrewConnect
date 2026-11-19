import { useState } from "react";
import PhoneInput, { getCountryCallingCode } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import "./phone-field.css";

const MAX_DIGITS = 10;

// International phone input. India (+91) is the default; users can pick another country.
// Never accepts more than 10 digits after the country code. Emits E.164 (e.g. +919930867220).
export const PhoneField = ({ value, onChange, onEnter, testId = "phone-input" }) => {
  const [country, setCountry] = useState("IN");

  const handleChange = (v) => {
    if (v) {
      let cc = "";
      try { cc = country ? getCountryCallingCode(country) : ""; } catch { cc = ""; }
      const digits = v.replace(/\D/g, "");
      const national = cc && digits.startsWith(cc) ? digits.slice(cc.length) : digits;
      if (national.length > MAX_DIGITS) return;
    }
    onChange(v || "");
  };

  return (
    <div className="mc-phone" data-testid={testId}>
      <PhoneInput
        international
        countryCallingCodeEditable={false}
        defaultCountry="IN"
        onCountryChange={(c) => setCountry(c || "IN")}
        limitMaxLength
        value={value || undefined}
        onChange={handleChange}
        onKeyDown={(e) => { if (e.key === "Enter" && onEnter) onEnter(); }}
        numberInputProps={{ "data-testid": `${testId}-number`, inputMode: "numeric" }}
      />
    </div>
  );
};
