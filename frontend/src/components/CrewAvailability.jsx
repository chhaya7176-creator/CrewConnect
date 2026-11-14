import { useEffect, useRef, useState } from "react";
import { Send, Upload, ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

const fmt = (s) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—");
const STATUS_STYLE = {
  "On Board": "bg-[#0066FF]/15 text-[#4d94ff] border-[#0066FF]/30",
  "At Home": "bg-[#25D366]/15 text-[#25D366] border-[#25D366]/30",
  "No response": "bg-white/5 text-[#8A8F9E] border-white/10",
};
const SELECT = "h-10 rounded-lg bg-[#0A0B12] border border-white/10 px-3 text-sm text-white";

const PosterManager = ({ poster, onUploaded }) => {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const load = () => api.get("/admin/availability/poster", { params: { sample: true }, responseType: "blob" })
    .then((r) => setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(r.data); })).catch(() => {});
  useEffect(() => { load(); }, [poster?.uploaded_at]); // eslint-disable-line react-hooks/exhaustive-deps

  const upload = async (file) => {
    if (!file) return;
    setBusy(true);
    const fd = new FormData();
    fd.append("file", file);
    try { await api.post("/admin/availability/poster", fd); toast.success("Poster replaced for future messages"); onUploaded(); }
    catch (e) { toast.error(e.response?.data?.detail || "Upload failed"); }
    finally { setBusy(false); if (inputRef.current) inputRef.current.value = ""; }
  };

  return (
    <div className="rounded-xl border border-white/10 bg-[#0A0B12] p-4 flex flex-col sm:flex-row gap-4" data-testid="availability-poster-manager">
      <div className="w-32 shrink-0 rounded-lg overflow-hidden border border-white/10 bg-black/40 aspect-[909/2000] flex items-center justify-center">
        {url ? <img src={url} alt="Availability poster" className="w-full h-full object-contain" data-testid="availability-poster-preview" /> : <ImageIcon className="w-6 h-6 text-[#8A8F9E]" />}
      </div>
      <div className="flex-1 text-sm">
        <div className="font-semibold text-white mb-1">SMS &amp; email poster</div>
        <p className="text-xs text-[#8A8F9E] mb-3">
          {poster?.custom ? `Custom poster "${poster.filename}" uploaded ${fmt(poster.uploaded_at)}.` : "Using the default “On ship or on sofa?” poster."}
          {" "}Each seafarer's own QR code is printed in the QR box (keep the QR box in the same place on new versions).
        </p>
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} data-testid="availability-poster-input" />
        <Button onClick={() => inputRef.current?.click()} disabled={busy} variant="outline" className="rounded-full border-white/20" data-testid="availability-poster-upload-btn">
          {busy ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Upload className="w-4 h-4 mr-2" />} Upload / replace poster
        </Button>
      </div>
    </div>
  );
};

export const CrewAvailability = () => {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("");
  const [rank, setRank] = useState("");
  const [picked, setPicked] = useState(new Set());
  const [sending, setSending] = useState(false);

  const load = () => api.get("/admin/availability", { params: { status, rank } }).then((r) => setData(r.data)).catch(() => {});
  useEffect(() => { load(); }, [status, rank]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = data?.rows || [];
  const allPicked = rows.length > 0 && rows.every((r) => picked.has(r.id));
  const toggle = (id) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleAll = () => setPicked(allPicked ? new Set() : new Set(rows.map((r) => r.id)));

  const send = async () => {
    setSending(true);
    try {
      const r = await api.post("/admin/availability/request", { seeker_ids: [...picked] });
      toast.success(`${r.data.queued} request(s) queued — sent 1 every 3 minutes${r.data.skipped ? ` · ${r.data.skipped} already in queue` : ""}`);
      setPicked(new Set());
      load();
    } catch (e) { toast.error(e.response?.data?.detail || "Could not queue requests"); }
    finally { setSending(false); }
  };

  return (
    <div data-testid="admin-availability">
      <div className="flex flex-wrap items-center gap-2 mb-1">
        <h3 className="font-heading font-bold text-lg">Crew Availability ({rows.length})</h3>
        {data?.mode === "simulated" && (
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#DFFF00]/15 text-[#DFFF00] border border-[#DFFF00]/30" data-testid="availability-mode-badge">SMS &amp; email SIMULATED — add MSG91 SMS and email details to send</span>
        )}
        {data?.pending > 0 && <span className="text-[11px] text-[#8A8F9E]" data-testid="availability-pending-count">· {data.pending} in queue</span>}
      </div>
      <p className="text-xs text-[#8A8F9E] mb-4">Every seafarer gets a check every 30 days from registration. Messages go out 1 every 3 minutes; failures retry after 10 minutes (max 3).</p>

      <PosterManager poster={data?.poster} onUploaded={load} />

      <div className="flex flex-wrap gap-2 items-center my-4">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={SELECT} data-testid="availability-filter-status">
          <option value="">All statuses</option>
          <option>On Board</option><option>At Home</option><option>No response</option>
        </select>
        <select value={rank} onChange={(e) => setRank(e.target.value)} className={`${SELECT} max-w-[220px]`} data-testid="availability-filter-rank">
          <option value="">All ranks</option>
          {(data?.ranks || []).map((r) => <option key={r}>{r}</option>)}
        </select>
        <Button onClick={send} disabled={!picked.size || sending} className="bg-[#FF5A00] hover:bg-[#E04F00] rounded-full sm:ml-auto w-full sm:w-auto" data-testid="availability-send-request-btn">
          {sending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />} Send availability request ({picked.size})
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-sm min-w-[760px]" data-testid="availability-table">
          <thead className="bg-[#0A0B12] text-[#8A8F9E] text-xs uppercase tracking-wider">
            <tr>
              <th className="p-3 text-left"><input type="checkbox" checked={allPicked} onChange={toggleAll} className="accent-[#FF5A00] w-4 h-4" data-testid="availability-select-all" /></th>
              <th className="p-3 text-left">Name</th><th className="p-3 text-left">Rank</th><th className="p-3 text-left">Status</th>
              <th className="p-3 text-left">Available To Join By</th><th className="p-3 text-left">Last Updated</th><th className="p-3 text-left">Next Check Date</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-[#8A8F9E]">No crew match these filters.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-white/5 hover:bg-white/[0.02]" data-testid={`availability-row-${r.id}`}>
                <td className="p-3"><input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="accent-[#FF5A00] w-4 h-4" data-testid={`availability-select-${r.id}`} /></td>
                <td className="p-3 font-medium text-white">{r.name || "—"}{r.queue_status === "pending" || r.queue_status === "sending" ? <span className="ml-2 text-[10px] text-[#FF7A2E]">queued</span> : null}{r.queue_status === "failed" ? <span className="ml-2 text-[10px] text-[#ff6b6b]">send failed</span> : null}</td>
                <td className="p-3 text-[#d3dae4]">{r.rank}</td>
                <td className="p-3"><span className={`text-[11px] px-2 py-0.5 rounded-full border ${STATUS_STYLE[r.status]}`}>{r.status}</span></td>
                <td className="p-3 font-data text-[#d3dae4]">{r.join || "—"}</td>
                <td className="p-3 font-data text-[#8A8F9E]">{fmt(r.last_updated)}</td>
                <td className="p-3 font-data text-[#8A8F9E]">{fmt(r.next_check)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
