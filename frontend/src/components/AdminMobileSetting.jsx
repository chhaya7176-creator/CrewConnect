import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const AdminMobileSetting = () => {
  const [current, setCurrent] = useState([]);
  const [mobile, setMobile] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/admin/admin-mobile").then((r) => setCurrent(r.data.mobiles || [])).catch(() => {});
  }, []);

  const save = async () => {
    if (!/^\d{10}$/.test(mobile)) return toast.error("Enter a valid 10-digit mobile number");
    if (!window.confirm(`Make ${mobile} the admin number? Your current number will lose admin access immediately if it is different.`)) return;
    setSaving(true);
    try {
      const r = await api.put("/admin/admin-mobile", { mobile });
      setCurrent(r.data.mobiles);
      setMobile("");
      toast.success("Admin mobile number updated");
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Could not update the admin number");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0A0B12] p-6 max-w-lg space-y-4" data-testid="admin-mobile-setting">
      <div>
        <div className="text-xs font-data text-[#8A8F9E] uppercase tracking-widest mb-1">Current admin number</div>
        <div className="font-data text-lg" data-testid="admin-mobile-current">{current.join(", ") || "—"}</div>
      </div>
      <div className="flex gap-3">
        <Input
          value={mobile}
          onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
          placeholder="New 10-digit mobile number"
          inputMode="numeric"
          className="bg-[#05050A] border-white/10"
          data-testid="admin-mobile-input"
        />
        <Button onClick={save} disabled={saving} className="bg-[#FF5A00] hover:bg-[#E04F00] rounded-full" data-testid="admin-mobile-save-btn">
          {saving ? "Saving…" : "Update"}
        </Button>
      </div>
      <p className="text-xs text-[#8A8F9E]">Takes effect immediately. The new number gets admin access on its next login.</p>
    </div>
  );
};
