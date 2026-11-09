import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { ChevronDown, Check } from "lucide-react";

// Type-to-filter rank picker.
export const RankSelect = ({ value, onChange, options, testId, placeholder = "Select rank", optPrefix, placeholderClass = "text-[#8A8F9E]" }) => {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-10 w-full items-center justify-between rounded-md border border-white/10 bg-black/30 px-3 text-sm text-left focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
          data-testid={testId}
        >
          <span className={value ? "text-[#F3F4F6]" : placeholderClass}>{value || placeholder}</span>
          <ChevronDown className="w-4 h-4 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-[--radix-popover-trigger-width] bg-[#12131A] border-white/10 text-[#F3F4F6]" align="start">
        <Command className="bg-transparent text-[#F3F4F6]" filter={(v, s) => (v.toLowerCase().includes(s.trim().toLowerCase()) ? 1 : 0)}>
          <CommandInput placeholder="Type to search rank..." data-testid={`${testId}-search`} />
          <CommandList className="max-h-64">
            <CommandEmpty>No rank found.</CommandEmpty>
            {(options || []).map((o) => (
              <CommandItem
                key={o}
                value={o}
                onSelect={() => { onChange(o); setOpen(false); }}
                className="cursor-pointer data-[selected=true]:bg-white/10 data-[selected=true]:text-white"
                data-testid={`${optPrefix || `${testId}-opt-`}${o}`}
              >
                <Check className={`w-4 h-4 ${value === o ? "opacity-100" : "opacity-0"}`} /> {o}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
