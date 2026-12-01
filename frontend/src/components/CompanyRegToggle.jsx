import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Switch } from "@/components/ui/switch";

export const CompanyRegToggle = () => {
  const [enabled, setEnabled] = useState(null);

  useEffect(() => {
    api.get("/config").then((r) => setEnabled(r.data.company_registration_enabled !== false)).catch(() => {});
  }, []);

  const toggle = async (value) => {
    const prev = enabled;
    setEnabled(value);
    try {
      await api.put("/admin/company-registration", { enabled: value });
      toast.success(value ? "Company registration is now shown" : "Company registration is now hidden");
    } catch (e) {
      setEnabled(prev);
      toast.error(e?.response?.data?.detail || "Could not update the setting");
    }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0A0B12] p-6 max-w-lg flex items-center justify-between gap-4" data-testid="company-reg-toggle-card">
      <div>
        <div className="font-semibold">Show Company Registration</div>
        <div className="text-xs text-[#8A8F9E]">When off, the "I'm Hiring Crew" option is hidden on the homepage for everyone.</div>
      </div>
      <Switch
        checked={!!enabled}
        disabled={enabled === null}
        onCheckedChange={toggle}
        data-testid="company-reg-toggle"
      />
    </div>
  );
};
