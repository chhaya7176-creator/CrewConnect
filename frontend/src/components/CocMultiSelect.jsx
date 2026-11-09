import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ChevronDown, Check } from "lucide-react";

// Searchable multi-select for acceptable COC countries/authorities.
export const CocMultiSelect = ({ value = [], onChange, options, testId, placeholderClass = "text-[#8A8F9E]" }) => {
  const [open, setOpen] = useState(false);
  const toggle = (o) => {
    if (o === "Any") return onChange(value.includes("Any") ? [] : ["Any"]);
    const base = value.filter((v) => v !== "Any");
    onChange(base.includes(o) ? base.filter((v) => v !== o) : [...base, o]);
  };
  const label = value.length === 0 ? "Acceptable COC (select all that apply)" : value.length <= 2 ? value.join(", ") : `${value.slice(0, 2).join(", ")} +${value.length - 2}`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-10 w-full items-center justify-between rounded-md border border-white/10 bg-black/30 px-3 text-sm text-left focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
          data-testid={testId}
        >
          <span className={`truncate ${value.length ? "text-[#F3F4F6]" : placeholderClass}`}>{label}</span>
          <ChevronDown className="w-4 h-4 opacity-60 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-[--radix-popover-trigger-width] bg-[#12131A] border-white/10 text-[#F3F4F6]" align="start">
        <Command className="bg-transparent text-[#F3F4F6]" filter={(v, s) => (v.toLowerCase().includes(s.trim().toLowerCase()) ? 1 : 0)}>
          <CommandInput placeholder="Type to search COC..." data-testid={`${testId}-search`} />
          <CommandList className="max-h-64">
            <CommandEmpty>No match found.</CommandEmpty>
            {(options || []).map((o) => (
              <CommandItem
                key={o}
                value={o}
                onSelect={() => toggle(o)}
                className="cursor-pointer data-[selected=true]:bg-white/10 data-[selected=true]:text-white"
                data-testid={`${testId}-opt-${o}`}
              >
                <Check className={`w-4 h-4 ${value.includes(o) ? "opacity-100 text-[#FF7A2E]" : "opacity-0"}`} /> {o}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
