import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ChevronDown, Check } from "lucide-react";

const OTHER = "Others";
const MAX_CUSTOM = 15;

// Type-to-filter rank picker. Choosing "Others" reveals a free-text rank (max 15 chars).
// confirmCustom: custom rank is only sent when the user taps OK (used by the chat, which advances on change).
export const RankSelect = ({ value, onChange, options, testId, placeholder = "Select rank", optPrefix, placeholderClass = "text-[#8A8F9E]", confirmCustom = false }) => {
  const [open, setOpen] = useState(false);
  const isCustomValue = !!value && !(options || []).includes(value);
  const [custom, setCustom] = useState(isCustomValue || value === OTHER);
  const [text, setText] = useState(isCustomValue ? value : "");
  const shown = custom ? OTHER : value;

  const pick = (o) => {
    setOpen(false);
    if (o === OTHER) {
      setCustom(true);
      if (!confirmCustom) onChange(text.trim());
      return;
    }
    setCustom(false);
    onChange(o);
  };

  const type = (v) => {
    const t = v.slice(0, MAX_CUSTOM);
    setText(t);
    if (!confirmCustom) onChange(t.trim());
  };

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-10 w-full items-center justify-between rounded-md border border-white/10 bg-black/30 px-3 text-sm text-left focus:outline-none focus:ring-2 focus:ring-[#FF5A00]"
            data-testid={testId}
          >
            <span className={shown ? "text-[#F3F4F6]" : placeholderClass}>{shown || placeholder}</span>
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
                  onSelect={() => pick(o)}
                  className="cursor-pointer data-[selected=true]:bg-white/10 data-[selected=true]:text-white"
                  data-testid={`${optPrefix || `${testId}-opt-`}${o}`}
                >
                  <Check className={`w-4 h-4 ${shown === o ? "opacity-100" : "opacity-0"}`} /> {o}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {custom && (
        <div className="flex gap-2 items-center">
          <Input
            value={text}
            onChange={(e) => type(e.target.value)}
            maxLength={MAX_CUSTOM}
            placeholder="Type your rank (max 15 characters)"
            className="bg-black/30 border-white/10"
            data-testid={`${testId}-custom-input`}
            autoFocus
          />
          <span className="text-xs text-[#8A8F9E] shrink-0" data-testid={`${testId}-custom-count`}>{text.length}/{MAX_CUSTOM}</span>
          {confirmCustom && (
            <Button
              type="button"
              className="bg-[#FF5A00] hover:bg-[#E04F00] shrink-0"
              disabled={!text.trim()}
              onClick={() => onChange(text.trim())}
              data-testid={`${testId}-custom-ok`}
            >
              OK
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
