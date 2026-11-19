import { useMemo, useState } from "react";
import { getCountries, getCountryCallingCode } from "react-phone-number-input";
import en from "react-phone-number-input/locale/en";

const MAX_DIGITS = 10;

// Country code picker (India default) + digits-only number box capped at 10 digits.
// Emits E.164 (e.g. +919930867220); parent resets by passing "".
export const PhoneField = ({ value, onChange, onEnter, testId = "phone-input" }) => {
  const [country, setCountry] = useState("IN");
  const cc = getCountryCallingCode(country);
  const countries = useMemo(
    () => getCountries().map((c) => ({ c, name: en[c] || c, code: getCountryCallingCode(c) })).sort((a, b) => a.name.localeCompare(b.name)),
    [],
  );
  const all = (value || "").replace(/\D/g, "");
  const digits = (all.startsWith(cc) ? all.slice(cc.length) : all).slice(0, MAX_DIGITS);

  const emit = (d, code = cc) => onChange(d ? `+${code}${d}` : "");

  return (
    <div className="flex h-10 rounded-md border border-white/10 bg-black/30 focus-within:ring-2 focus-within:ring-[#FF5A00] overflow-hidden" data-testid={testId}>
      <select
        value={country}
        onChange={(e) => { setCountry(e.target.value); emit(digits, getCountryCallingCode(e.target.value)); }}
        className="bg-[#12131A] text-white text-sm px-2 border-r border-white/10 outline-none max-w-[7.5rem]"
        aria-label="Country code"
        data-testid={`${testId}-country`}
      >
        {countries.map(({ c, name, code }) => (
          <option key={c} value={c}>{c === country ? `+${code}` : `${name} (+${code})`}</option>
        ))}
      </select>
      <input
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        placeholder="10-digit mobile number"
        value={digits}
        onChange={(e) => {
          let d = e.target.value.replace(/\D/g, "");
          if (d.length > MAX_DIGITS && d.startsWith(cc)) d = d.slice(cc.length); // pasted with country code
          emit(d.slice(0, MAX_DIGITS));
        }}
        onKeyDown={(e) => { if (e.key === "Enter" && onEnter) onEnter(); }}
        className="flex-1 min-w-0 bg-transparent px-3 text-sm text-white font-data outline-none placeholder:text-[#8A8F9E]"
        data-testid={`${testId}-number`}
      />
    </div>
  );
};
