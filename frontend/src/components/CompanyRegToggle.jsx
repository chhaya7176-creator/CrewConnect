import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Switch } from "@/components/ui/switch";

export const RegToggle = ({ title, hint, configKey, endpoint, testId }) => {
  const [enabled, setEnabled] = useState(null);

  useEffect(() => {
    api.get("/config").then((r) => setEnabled(r.data[configKey] !== false)).catch(() => {});
  }, [configKey]);

  const toggle = async (value) => {
    const prev = enabled;
    setEnabled(value);
    try {
      await api.put(endpoint, { enabled: value });
      toast.success(`${title}: ${value ? "ON" : "OFF"}`);
    } catch (e) {
      setEnabled(prev);
      toast.error(e?.response?.data?.detail || "Could not update the setting");
    }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0A0B12] p-6 max-w-lg flex items-center justify-between gap-4" data-testid={`${testId}-card`}>
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-xs text-[#8A8F9E]">{hint}</div>
      </div>
      <Switch checked={!!enabled} disabled={enabled === null} onCheckedChange={toggle} data-testid={testId} />
    </div>
  );
};

export const CompanyRegToggle = () => (
  <RegToggle
    title="Show Company Registration"
    hint={'When off, the "I\'m Hiring Crew" option is hidden on the homepage for everyone.'}
    configKey="company_registration_enabled"
    endpoint="/admin/company-registration"
    testId="company-reg-toggle"
  />
);

export const SeafarerRegToggle = () => (
  <RegToggle
    title="Show Seafarer Registration"
    hint={'When off, the "I\'m a Seafarer" option is hidden on the homepage for everyone.'}
    configKey="seafarer_registration_enabled"
    endpoint="/admin/seafarer-registration"
    testId="seafarer-reg-toggle"
  />
);
