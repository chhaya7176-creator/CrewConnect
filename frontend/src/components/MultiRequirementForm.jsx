import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Send } from "lucide-react";
import { RankSelect } from "@/components/RankSelect";
import { VesselTypeSelect } from "@/components/VesselTypeSelect";

const newRow = () => ({ id: Math.random().toString(36).slice(2), rank: "", vessel_type: "", joining: "Immediate", date: "" });
const toDMY = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
const rowDone = (r) => r.rank && r.vessel_type && (r.joining === "Immediate" || r.date);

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
  const update = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id) => setRows((rs) => rs.filter((r) => r.id !== id));
  const ready = rows.length > 0 && rows.every(rowDone);

  const submit = async () => {
    setBusy(true);
    await onSubmit(rows.map((r) => ({ rank: r.rank, vessel_type: r.vessel_type, availability: r.joining === "Immediate" ? "Immediate" : toDMY(r.date) })));
    setBusy(false);
  };

  return (
    <div className="space-y-3" data-testid="multi-req-form">
      <div className="space-y-3 max-h-[22rem] overflow-y-auto pr-1">
        {rows.map((r, i) => (
          <div key={r.id} className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-2" data-testid={`req-row-${i}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#FF7A2E]">Requirement {i + 1}</span>
              {rows.length > 1 && (
                <button type="button" onClick={() => remove(r.id)} className="text-[#8A8F9E] hover:text-[#FF3B30] flex items-center gap-1 text-xs" data-testid={`req-${i}-remove-btn`}>
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              )}
            </div>
            <RankSelect value={r.rank} onChange={(v) => update(r.id, { rank: v })} options={cfg?.ranks} testId={`req-${i}-rank`} />
            <VesselTypeSelect value={r.vessel_type} onChange={(v) => update(r.id, { vessel_type: v })} groups={cfg?.vessel_type_groups} testId={`req-${i}-vessel`} optPrefix={`req-${i}-vessel-opt-`} />
            <div className="text-xs text-[#8A8F9E]">Joining date</div>
            <JoiningPicker row={r} i={i} onChange={(p) => update(r.id, p)} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="rounded-full border-white/15 bg-transparent hover:bg-white/5 gap-2" onClick={() => setRows((rs) => [...rs, newRow()])} data-testid="req-add-another-btn">
          <Plus className="w-4 h-4" /> Add Another
        </Button>
        <Button type="button" className="flex-1 rounded-full bg-[#FF5A00] hover:bg-[#E04F00] gap-2" disabled={!ready || busy} onClick={submit} data-testid="req-submit-all-btn">
          <Send className="w-4 h-4" /> {busy ? "Submitting..." : `Submit ${rows.length} requirement${rows.length === 1 ? "" : "s"}`}
        </Button>
      </div>
    </div>
  );
};
