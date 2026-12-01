import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PHRASE = "DELETE ALL DATA";

export const DataWipe = () => {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const wipe = async () => {
    if (!window.confirm("This permanently deletes ALL users, profiles, CVs, postings, payments and OTP records. It cannot be undone. Continue?")) return;
    setBusy(true);
    try {
      const r = await api.post("/admin/wipe-data", { confirm: text });
      setResult(r.data);
      setText("");
      toast.success(`Deleted ${r.data.total} records`);
    } catch (e) {
      toast.error(e?.response?.data?.detail || "Wipe failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-red-500/40 bg-[#0A0B12] p-6 max-w-2xl space-y-4" data-testid="data-wipe">
      <div className="font-heading font-bold text-red-400">Delete all data</div>
      <p className="text-sm text-[#8A8F9E]">
        Removes every record in this environment. Collections and indexes stay, and the admin number setting is kept. You will be logged out afterwards.
      </p>
      <div className="flex gap-3">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`Type ${PHRASE}`}
          className="bg-[#05050A] border-white/10"
          data-testid="data-wipe-confirm-input"
        />
        <Button
          onClick={wipe}
          disabled={busy || text !== PHRASE}
          className="bg-red-600 hover:bg-red-700 rounded-full"
          data-testid="data-wipe-btn"
        >
          {busy ? "Deleting…" : "Delete everything"}
        </Button>
      </div>
      {result && (
        <div className="text-sm font-data space-y-1" data-testid="data-wipe-result">
          {Object.entries(result.deleted).map(([k, v]) => <div key={k}>{k}: {v}</div>)}
          <div>Gemini usage log lines: {result.gemini_log_lines_removed}</div>
          <div className="font-bold">Total: {result.total}</div>
        </div>
      )}
    </div>
  );
};
