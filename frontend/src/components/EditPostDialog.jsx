import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { formatDateInput } from "@/lib/formatDate";
import { RankSelect } from "@/components/RankSelect";
import { VesselTypeSelect } from "@/components/VesselTypeSelect";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles } from "lucide-react";

const PRIORITIES = ["Mandatory", "Preferred"];

// Local fallback so the review step always shows a summary, even if the AI call is slow/unavailable.
const localSummary = (role, d = {}) => {
  const coc = Array.isArray(d.coc) ? d.coc.join(", ") : d.coc;
  if (role === "seeker")
    return `${d.rank || "Seafarer"} with ${d.sea_time || ""} of sea time on ${d.vessel_type || ""} vessels. COC: ${coc || "—"}. US Visa: ${d.us_visa || "—"}. Available from ${d.availability || "—"}.`.replace(/\s+/g, " ").trim();
  return `Seeking a ${d.rank || "crew"} for ${d.vessel_type || ""} vessels with ${d.sea_time || ""} experience. Preferred COC: ${coc || "—"}. US Visa: ${d.us_visa || "—"}. Joining: ${d.availability || "—"}.`.replace(/\s+/g, " ").trim();
};

const Fld = ({ label, children }) => (
  <div className="space-y-1.5">
    <Label className="text-xs uppercase tracking-wider text-[#8A8F9E]">{label}</Label>
    {children}
  </div>
);

const Dropdown = ({ value, onChange, options, testId, placeholder }) => (
  <Select value={value || ""} onValueChange={onChange}>
    <SelectTrigger className="bg-black/30 border-white/10" data-testid={testId}>
      <SelectValue placeholder={placeholder || "Select"} />
    </SelectTrigger>
    <SelectContent className="bg-[#12131A] border-white/10 text-[#F3F4F6] max-h-72">
      {(options || []).map((o) => (
        <SelectItem key={o} value={o} data-testid={`${testId}-opt-${o}`}>{o}</SelectItem>
      ))}
    </SelectContent>
  </Select>
);

export const EditPostDialog = ({ open, onOpenChange, post, isCompany, onSaved }) => {
  const [cfg, setCfg] = useState(null);
  const [form, setForm] = useState({});
  const [coc, setCoc] = useState([]);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("edit");
  const [summary, setSummary] = useState("");
  const [loadingSummary, setLoadingSummary] = useState(false);
  const role = isCompany ? "provider" : "seeker";

  useEffect(() => {
    if (open) api.get("/config").then((r) => setCfg(r.data)).catch(() => {});
  }, [open]);

  useEffect(() => {
    if (open && post) {
      setForm(isCompany
        ? { ...post, sea_time_priority: post.sea_time_priority || "Mandatory", coc_priority: post.coc_priority || "Mandatory" }
        : { ...post });
      setCoc(Array.isArray(post.coc) ? post.coc : post.coc ? [post.coc] : []);
      setMode("edit");
      setSummary("");
    }
  }, [open, post]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleCoc = (c) => setCoc((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));

  // After all fields are filled/edited, generate an auto summary for the user to review
  // and confirm. The post/profile goes live only after confirmation (the save() step).
  const goToReview = async () => {
    const data = { ...form, coc: isCompany ? (coc.length ? coc : ["Any"]) : (coc[0] || form.coc) };
    setLoadingSummary(true);
    setMode("review");
    try {
      const res = await api.post("/ai/summary", { role, data });
      setSummary(res.data.summary || localSummary(role, data));
    } catch (e) {
      setSummary(localSummary(role, data));
    } finally {
      setLoadingSummary(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      if (isCompany) {
        const payload = {
          rank: form.rank, vessel_type: form.vessel_type, sea_time: form.sea_time,
          sea_time_priority: form.sea_time_priority || "Mandatory",
          coc: coc.length ? coc : ["Any"], coc_priority: form.coc_priority || "Mandatory",
          us_visa: form.us_visa, us_visa_priority: form.us_visa_priority || "Preferred",
          mobile: form.mobile, consent: true, company_name: form.company_name,
          email: form.email, availability: form.availability,
          summary: summary || form.summary || "",
          vessel_name: form.vessel_name || "",
          port: form.port || "",
          rpsl_number: form.rpsl_number || "",
          is_rpsl: form.is_rpsl !== false,
        };
        await api.put(`/provider/requirement/${post.id}`, payload);
      } else {
        const payload = {
          rank: form.rank, vessel_type: form.vessel_type, sea_time: form.sea_time,
          coc: coc[0] || form.coc, us_visa: form.us_visa, other_visa: form.other_visa || "",
          mobile: form.mobile, consent: true, name: form.name, email: form.email,
          availability: form.availability, summary: summary || form.summary || "",
        };
        await api.put(`/seeker/profile/${post.id}`, payload);
      }
      toast.success("Details updated");
      onOpenChange(false);
      onSaved?.();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Could not save changes");
    } finally {
      setBusy(false);
    }
  };

  // Progressive disclosure: each field appears only once every field before it is filled.
  const order = isCompany
    ? ["identity", "email", "rank", "vessel_type", "sea_time", "us_visa", "availability", "mobile", "coc", "sea_time_priority", "coc_priority", "extras"]
    : ["name", "email", "rank", "vessel_type", "sea_time", "us_visa", "availability", "mobile", "coc"];
  const filled = (k) => {
    if (k === "identity") return String((form.is_rpsl === false ? form.company_name : form.rpsl_number) || "").trim();
    if (k === "coc") return isCompany ? coc.length : coc[0] || form.coc;
    if (k === "mobile" || k === "extras") return true;
    if (k === "availability") return /^immediate/i.test(form.availability || "") || /^\d{2}\/\d{2}\/\d{4}$/.test(form.availability || "");
    return String(form[k] || "").trim();
  };
  const firstGap = order.findIndex((k) => !filled(k));
  const shown = (k) => firstGap === -1 || order.indexOf(k) <= firstGap;

  if (!post) return null;
  const cocOptions = isCompany ? cfg?.coc_provider : cfg?.coc_seeker;
  const visaOptions = isCompany ? cfg?.us_visa_provider : cfg?.us_visa_seeker;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#12131A] border-white/10 text-[#F3F4F6] max-w-lg max-h-[85vh] overflow-y-auto" data-testid="edit-post-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading font-extrabold text-2xl">Correct your details</DialogTitle>
          <DialogDescription className="text-[#8A8F9E]">
            Update the information you submitted, then review the auto-generated summary. Changes go live only after you confirm.
          </DialogDescription>
        </DialogHeader>

        {mode === "edit" && (
        <div className="grid sm:grid-cols-2 gap-4 pt-1">
          {shown(isCompany ? "identity" : "name") && (!isCompany ? (
            <Fld label="Full name">
              <Input className="bg-black/30 border-white/10" value={form.name || ""} onChange={(e) => set("name", e.target.value)} data-testid="edit-name" />
            </Fld>
          ) : form.is_rpsl === false ? (
            <Fld label="Company name">
              <Input className="bg-black/30 border-white/10" value={form.company_name || ""} onChange={(e) => set("company_name", e.target.value)} data-testid="edit-company-name" />
            </Fld>
          ) : (
            <Fld label="RPSL number (re-verified on save)">
              <Input className="bg-black/30 border-white/10 font-data" value={form.rpsl_number || ""} onChange={(e) => set("rpsl_number", e.target.value)} placeholder="e.g. RPSL-MUM-162077" data-testid="edit-rpsl-number" />
            </Fld>
          ))}
          {shown("email") && (
          <Fld label="Email">
            <Input className="bg-black/30 border-white/10" value={form.email || ""} onChange={(e) => set("email", e.target.value)} data-testid="edit-email" />
          </Fld>
          )}
          {isCompany && form.is_rpsl !== false && (
            <div className="sm:col-span-2">
              <Fld label="Company name (verified from RPSL)">
                <Input disabled className="bg-black/20 border-white/10 text-[#8A8F9E]" value={form.company_name || ""} data-testid="edit-company-name-readonly" />
              </Fld>
            </div>
          )}

          {shown("rank") && (
          <Fld label="Rank">
            <RankSelect value={form.rank} onChange={(v) => set("rank", v)} options={cfg?.ranks} testId="edit-rank" />
          </Fld>
          )}
          {shown("vessel_type") && (
          <Fld label="Vessel type">
            <VesselTypeSelect value={form.vessel_type} onChange={(v) => set("vessel_type", v)} groups={cfg?.vessel_type_groups} withAny={isCompany} testId="edit-vessel" optPrefix="edit-vessel-opt-" />
          </Fld>
          )}

          {shown("sea_time") && (
          <Fld label={isCompany ? "Min. sea time" : "Sea time"}>
            <Dropdown value={form.sea_time} onChange={(v) => set("sea_time", v)} options={cfg?.sea_time} testId="edit-sea-time" />
          </Fld>
          )}
          {shown("us_visa") && (
          <Fld label="US Visa">
            <Dropdown value={form.us_visa} onChange={(v) => set("us_visa", v)} options={visaOptions} testId="edit-visa" />
          </Fld>
          )}

          {shown("availability") && (
          <Fld label={isCompany ? "Joining date" : "Available from"}>
            <Input className="bg-black/30 border-white/10 font-data" value={form.availability || ""} onChange={(e) => set("availability", formatDateInput(e.target.value))} placeholder="dd/mm/yyyy" data-testid="edit-availability" />
          </Fld>
          )}
          {shown("mobile") && (
          <Fld label="Mobile (locked)">
            <Input disabled className="bg-black/20 border-white/10 font-data text-[#8A8F9E]" value={form.mobile || ""} data-testid="edit-mobile" />
          </Fld>
          )}

          {shown("coc") && (
          <div className="sm:col-span-2">
            <Fld label={isCompany ? "Acceptable COC (select all that apply)" : "COC"}>
              {isCompany ? (
                <div className="flex flex-wrap gap-2" data-testid="edit-coc-multi">
                  {(cocOptions || []).map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => toggleCoc(c)}
                      data-testid={`edit-coc-${c}`}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${coc.includes(c) ? "bg-[#25D366]/20 border-[#25D366]/60 text-[#25D366]" : "bg-black/30 border-white/10 text-[#C9CFDA] hover:border-white/30"}`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              ) : (
                <Dropdown value={coc[0] || form.coc} onChange={(v) => setCoc([v])} options={cocOptions} testId="edit-coc" />
              )}
            </Fld>
          </div>
          )}

          {isCompany && (
            <>
              {shown("sea_time_priority") && (
          <Fld label="Sea time priority">
                <Dropdown value={form.sea_time_priority} onChange={(v) => set("sea_time_priority", v)} options={PRIORITIES} testId="edit-sea-time-priority" />
              </Fld>
          )}
              {shown("coc_priority") && (
          <Fld label="COC priority">
                <Dropdown value={form.coc_priority} onChange={(v) => set("coc_priority", v)} options={PRIORITIES} testId="edit-coc-priority" />
              </Fld>
          )}
              {shown("extras") && (
          <Fld label="Vessel name">
                <Input className="bg-black/30 border-white/10" value={form.vessel_name || ""} onChange={(e) => set("vessel_name", e.target.value)} data-testid="edit-vessel-name" />
              </Fld>
          )}
              {shown("extras") && (
          <Fld label="Port">
                <Input className="bg-black/30 border-white/10" value={form.port || ""} onChange={(e) => set("port", e.target.value)} data-testid="edit-port" />
              </Fld>
          )}
            </>
          )}
        </div>
        )}

        {mode === "review" && (
          <div className="space-y-3 pt-1" data-testid="edit-review">
            <div className="flex items-center gap-2 text-sm text-[#DFFF00]">
              <Sparkles className="w-4 h-4" /> AI-generated summary — review & confirm
            </div>
            <Textarea
              className="bg-black/30 border-white/10 min-h-[150px]"
              value={loadingSummary ? "Generating your summary..." : summary}
              onChange={(e) => setSummary(e.target.value)}
              disabled={loadingSummary}
              data-testid="edit-summary-textarea"
            />
            <p className="text-xs text-[#8A8F9E]">Please review the summary above. Your changes go live only after you confirm.</p>
          </div>
        )}

        <DialogFooter className="pt-2">
          {mode === "edit" ? (
            <>
              <Button variant="outline" className="rounded-full border-white/15 bg-transparent" onClick={() => onOpenChange(false)} data-testid="edit-cancel-btn">Cancel</Button>
              <Button className="bg-[#FF5A00] hover:bg-[#E04F00] rounded-full" onClick={goToReview} disabled={firstGap !== -1} data-testid="edit-review-btn">
                Review summary
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" className="rounded-full border-white/15 bg-transparent" disabled={busy} onClick={() => setMode("edit")} data-testid="edit-back-btn">Back to edit</Button>
              <Button className="bg-[#FF5A00] hover:bg-[#E04F00] rounded-full" disabled={busy || loadingSummary || !summary} onClick={save} data-testid="edit-confirm-save-btn">
                {busy ? "Saving..." : "Confirm & save"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
