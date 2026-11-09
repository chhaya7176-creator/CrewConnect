import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";

// Vessel type dropdown grouped by category (groups from /api/config).
export const VesselTypeSelect = ({ value, onChange, groups, withAny, testId, optPrefix, placeholder = "Select vessel type", triggerClass = "" }) => (
  <Select value={value || undefined} onValueChange={onChange}>
    <SelectTrigger className={`bg-black/30 border-white/10 focus:ring-2 focus:ring-[#FF5A00] ${triggerClass}`} data-testid={testId}>
      <SelectValue placeholder={placeholder} />
    </SelectTrigger>
    <SelectContent className="bg-[#12131A] border-white/10 text-[#F3F4F6] max-h-72">
      {withAny && <SelectItem value="Any" data-testid={`${optPrefix}Any`}>Any</SelectItem>}
      {(groups || []).map((g) => (
        <SelectGroup key={g.group}>
          <SelectLabel className="text-[#FF7A2E] text-xs uppercase tracking-wider">{g.group}</SelectLabel>
          {g.types.map((t) => (
            <SelectItem key={t} value={t} data-testid={`${optPrefix}${t}`}>{t}</SelectItem>
          ))}
        </SelectGroup>
      ))}
    </SelectContent>
  </Select>
);
