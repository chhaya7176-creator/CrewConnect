import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Send, Copy, Pencil, Users, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { RankSelect } from "@/components/RankSelect";
import { VesselTypeSelect } from "@/components/VesselTypeSelect";
import { CocMultiSelect } from "@/components/CocMultiSelect";

const uidRow = () => Math.random().toString(36).slice(2);
const GUIDE = "text-[#FF7A2E] font-bold";
const newRow = () => ({ id: uidRow(), rank: "", vessel_type: "", sea_time: "", sea_time_priority: "Mandatory", coc: ["Any"], us_visa: "", joining: "Immediate", date: "" });
const toDMY = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const rowDone = (r) => r.rank && r.vessel_type && r.sea_time && r.coc.length && r.us_visa && (r.joining === "Immediate" || r.date);
const rowMissing = (r) => [
  !r.rank && "Rank", !r.vessel_type && "Vessel type", !r.sea_time && "Minimum sea time",
  !r.coc.length && "Acceptable COC", !r.us_visa && "US Visa requirement",
  r.joining !== "Immediate" && !r.date && "Joining date",
].filter(Boolean);
const rowSummary = (r) => [
  r.rank, r.vessel_type, `${r.sea_time} (${r.sea_time_priority})`, `COC: ${r.coc.join(", ")}`,
  `US visa: ${r.us_visa}`, `Joining: ${r.joining === "Immediate" ? "Immediate" : toDMY(r.date)}`,
].join(" · ");

const STEPS = [
  ["Rank", (r) => r.rank], ["Vessel type", (r) => r.vessel_type], ["Minimum sea time", (r) => r.sea_time],
  ["Mandatory / Preferred", (r) => r.sea_time_priority], ["Acceptable COC", (r) => r.coc.length],
  ["US Visa requirement", (r) => r.us_visa], ["Joining date", (r) => r.joining === "Immediate" || r.date],
];
const firstMissing = (r, upTo) => STEPS.slice(0, upTo).findIndex(([, ok]) => !ok(r));

// Locks a field until every earlier field in the sequence is filled; tapping it shows a gentle hint.
const Step = ({ row, idx, i, onBlocked, children }) => {
  const miss = firstMissing(row, idx);
  const locked = miss !== -1;
  return (
    <div className="relative" data-testid={`req-${i}-step-${idx}`} data-locked={locked}>
      <div className={locked ? "opacity-40 pointer-events-none select-none" : ""} aria-disabled={locked}>{children}</div>
      {locked && (
        <button type="button" aria-label={`Fill ${STEPS[miss][0]} first`} className="absolute inset-0 w-full cursor-not-allowed" onClick={() => onBlocked(STEPS[miss][0])} data-testid={`req-${i}-step-${idx}-locked`} />
      )}
    </div>
  );
};

// Live count of real seafarers matching the fields filled so far (starts once Rank + Vessel are chosen).
const MatchCount = ({ row, i }) => {
  const [count, setCount] = useState(null);
  const [loading, setLoading] = useState(false);
  const ready = row.rank && row.vessel_type;
  const availability = row.joining === "Immediate" ? "Immediate" : toDMY(row.date);
  const key = JSON.stringify([row.rank, row.vessel_type, row.sea_time, row.sea_time_priority, row.coc, row.us_visa, availability]);
  useEffect(() => {
    if (!ready) { setCount(null); return undefined; }
    setLoading(true);
    const t = setTimeout(() => {
      api.post("/provider/match-count", {
        rank: row.rank, vessel_type: row.vessel_type, sea_time: row.sea_time, sea_time_priority: row.sea_time_priority,
        coc: row.coc, us_visa: row.us_visa, availability: row.us_visa ? availability : "",
      }).then((r) => setCount(r.data.count)).catch(() => setCount(null)).finally(() => setLoading(false));
    }, 350);
    return () => clearTimeout(t);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ready) return null;
  return (
    <div className="flex items-center gap-2 rounded-lg border border-[#25D366]/30 bg-[#25D366]/10 px-3 py-2 text-xs text-[#25D366] font-semibold" data-testid={`req-${i}-match-count`}>
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Users className="w-3.5 h-3.5" />}
      {count === null ? "Checking matching seafarers..." : `${count} matching seafarer${count === 1 ? "" : "s"} available right now`}
    </div>
  );
};

const Pills = ({ options, value, onPick, testPrefix }) => (
  <div className="flex flex-wrap gap-1.5">
    {options.map((o) => (
      <button
        key={o}
        type="button"
        onClick={() => onPick(o)}
        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${value === o ? "bg-[#0066FF] border-[#0066FF] text-white" : "border-white/15 text-[#C9CFDA] hover:bg-white/5"}`}
        data-testid={`${testPrefix}-${o}`}
      >
        {o}
      </button>
    ))}
  </div>
);

const JoiningPicker = ({ row, onChange, i }) => (
  <div className="flex flex-wrap items-center gap-2">
    {["Immediate", "Custom date"].map((o) => (
      <button
        key={o}
        type="button"
        onClick={() => onChange({ joining: o, date: o === "Immediate" ? "" : row.date })}
        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${row.joining === o ? "bg-[#0066FF] border-[#0066FF] text-white" : "border-white/15 text-[#C9CFDA] hover:bg-white/5"}`}
        data-testid={`req-${i}-joining-${o === "Immediate" ? "immediate" : "custom"}`}
      >
        {o}
      </button>
    ))}
    {row.joining === "Custom date" && (
      <input
        type="date"
        min={new Date().toISOString().slice(0, 10)}
        value={row.date}
        onChange={(e) => onChange({ date: e.target.value })}
        className="h-9 rounded-md bg-black/30 border border-white/10 px-2 text-sm text-[#F3F4F6] [color-scheme:dark]"
        data-testid={`req-${i}-date`}
      />
    )}
  </div>
);

export const MultiRequirementForm = ({ cfg, onSubmit }) => {
  const [rows, setRows] = useState([newRow()]);
  const [busy, setBusy] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [hints, setHints] = useState({});
  const blocked = (id, name) => setHints((h) => ({ ...h, [id]: name }));
  const update = (id, patch) => {
    setHints((h) => ({ ...h, [id]: "" }));
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };
  const remove = (id) => setRows((rs) => rs.filter((r) => r.id !== id));
  const foldDone = (rs) => rs.map((r) => (rowDone(r) ? { ...r, collapsed: true } : r));
  const duplicate = (id) => setRows((rs) => {
    const i = rs.findIndex((r) => r.id === id);
    const copy = { ...rs[i], id: uidRow(), rank: "", coc: [...rs[i].coc], collapsed: false };
    const folded = foldDone(rs);
    return [...folded.slice(0, i + 1), copy, ...folded.slice(i + 1)];
  });
  const addAnother = () => setRows((rs) => [...foldDone(rs), newRow()]);

  const submit = async () => {
    const bad = rows.map((r, i) => ({ i, m: rowMissing(r) })).filter((x) => x.m.length);
    if (bad.length) {
      setShowErrors(true);
      toast.error(bad.map((b) => `Requirement ${b.i + 1}: please fill ${b.m.join(", ")}`).join(" • "));
      return;
    }
    setBusy(true);
    await onSubmit(rows.map((r) => ({
      rank: r.rank, vessel_type: r.vessel_type, sea_time: r.sea_time, sea_time_priority: r.sea_time_priority, coc: r.coc, us_visa: r.us_visa,
      availability: r.joining === "Immediate" ? "Immediate" : toDMY(r.date),
    })));
    setBusy(false);
  };

  return (
    <div className="space-y-3" data-testid="multi-req-form">
      <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
        {rows.map((r, i) => (
          <div key={r.id} className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-2" data-testid={`req-row-${i}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FF7A2E]">Requirement {i + 1}</span>
              <div className="flex items-center gap-3">
                {r.collapsed && (
                  <button type="button" onClick={() => update(r.id, { collapsed: false })} className="text-[#FF7A2E] font-bold hover:text-white flex items-center gap-1 text-xs" data-testid={`req-${i}-edit-btn`}>
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                )}
                <button type="button" onClick={() => duplicate(r.id)} className="text-[#FF7A2E] font-bold hover:text-white flex items-center gap-1 text-xs" data-testid={`req-${i}-duplicate-btn`}>
                  <Copy className="w-3.5 h-3.5" /> Duplicate
                </button>
                {rows.length > 1 && (
                  <button type="button" onClick={() => remove(r.id)} className="text-[#FF7A2E] font-bold hover:text-[#FF3B30] flex items-center gap-1 text-xs" data-testid={`req-${i}-remove-btn`}>
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
              </div>
            </div>
            {r.collapsed ? (
              <p className="text-sm text-[#F3F4F6] leading-relaxed" data-testid={`req-${i}-summary`}>{rowSummary(r)}</p>
            ) : (
            <>
            <Step row={r} idx={0} i={i} onBlocked={(n) => blocked(r.id, n)}>
              <RankSelect value={r.rank} onChange={(v) => update(r.id, { rank: v })} options={cfg?.ranks} testId={`req-${i}-rank`} placeholder="Select rank (type to search)" placeholderClass={GUIDE} />
            </Step>
            <Step row={r} idx={1} i={i} onBlocked={(n) => blocked(r.id, n)}>
              <VesselTypeSelect value={r.vessel_type} onChange={(v) => update(r.id, { vessel_type: v })} groups={cfg?.vessel_type_groups} testId={`req-${i}-vessel`} optPrefix={`req-${i}-vessel-opt-`} triggerClass="data-[placeholder]:text-[#FF7A2E] data-[placeholder]:font-bold" />
            </Step>
            <MatchCount row={r} i={i} />
            <Step row={r} idx={2} i={i} onBlocked={(n) => blocked(r.id, n)}>
              <div className="text-xs font-bold text-[#FF7A2E] mb-2">Minimum sea time</div>
              <Pills options={cfg?.sea_time || []} value={r.sea_time} onPick={(v) => update(r.id, { sea_time: v })} testPrefix={`req-${i}-seatime`} />
            </Step>
            <Step row={r} idx={3} i={i} onBlocked={(n) => blocked(r.id, n)}>
              <Pills options={["Mandatory", "Preferred"]} value={r.sea_time_priority} onPick={(v) => update(r.id, { sea_time_priority: v })} testPrefix={`req-${i}-seatime-priority`} />
            </Step>
            <Step row={r} idx={4} i={i} onBlocked={(n) => blocked(r.id, n)}>
              <div className="text-xs font-bold text-[#FF7A2E] mb-2">Acceptable COC</div>
              <CocMultiSelect value={r.coc} onChange={(v) => update(r.id, { coc: v })} options={cfg?.coc_provider} testId={`req-${i}-coc`} placeholderClass={GUIDE} />
            </Step>
            <Step row={r} idx={5} i={i} onBlocked={(n) => blocked(r.id, n)}>
              <div className="text-xs font-bold text-[#FF7A2E] mb-2">US Visa requirement</div>
              <Pills options={cfg?.us_visa_provider || []} value={r.us_visa} onPick={(v) => update(r.id, { us_visa: v })} testPrefix={`req-${i}-usvisa`} />
            </Step>
            <Step row={r} idx={6} i={i} onBlocked={(n) => blocked(r.id, n)}>
              <div className="text-xs font-bold text-[#FF7A2E] mb-2">Joining date</div>
              <JoiningPicker row={r} i={i} onChange={(p) => update(r.id, p)} />
            </Step>
            {hints[r.id] && (
              <p className="text-xs font-semibold text-[#FFB020] bg-[#FFB020]/10 border border-[#FFB020]/30 rounded-lg px-3 py-2 animate-fade-up" data-testid={`req-${i}-sequence-hint`}>
                Please fill {hints[r.id]} first, then you can continue.
              </p>
            )}
            {showErrors && rowMissing(r).length > 0 && (
              <p className="text-xs font-bold text-[#FF3B30]" data-testid={`req-${i}-missing`}>Missing: {rowMissing(r).join(", ")}</p>
            )}
            </>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="rounded-full border-[#FF7A2E]/60 bg-transparent hover:bg-white/5 gap-2 text-[#FF7A2E] font-bold" onClick={addAnother} data-testid="req-add-another-btn">
          <Plus className="w-4 h-4" /> Add Another
        </Button>
        <Button type="button" className="flex-1 rounded-full bg-[#FF5A00] hover:bg-[#E04F00] gap-2" disabled={busy} onClick={submit} data-testid="req-submit-all-btn">
          <Send className="w-4 h-4" /> {busy ? "Submitting..." : `Submit ${rows.length} requirement${rows.length === 1 ? "" : "s"}`}
        </Button>
      </div>
    </div>
  );
};
