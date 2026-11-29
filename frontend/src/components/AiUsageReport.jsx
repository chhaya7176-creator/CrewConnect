import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const COLS = [
  ["date", "Date"], ["total", "CV reads"], ["gemini", "Gemini"],
  ["fallback", "Emergent fallback"], ["failed", "Failed"], ["success_rate", "Success rate"],
];

export const AiUsageReport = () => {
  const [days, setDays] = useState(null);

  useEffect(() => {
    api.get("/admin/ai-usage").then((r) => setDays(r.data.days || [])).catch(() => setDays([]));
  }, []);

  if (days === null) return <div className="text-sm text-[#8A8F9E]" data-testid="ai-usage-loading">Loading…</div>;
  if (!days.length) return <div className="text-sm text-[#8A8F9E]" data-testid="ai-usage-empty">No CV reads in the last 30 days.</div>;

  return (
    <div className="rounded-xl border border-white/10 bg-[#0A0B12] overflow-x-auto" data-testid="ai-usage-report">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-[#8A8F9E] uppercase tracking-wider">
            {COLS.map(([k, label]) => <th key={k} className="px-4 py-3 font-data">{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date} className="border-t border-white/5" data-testid={`ai-usage-row-${d.date}`}>
              {COLS.map(([k]) => (
                <td key={k} className="px-4 py-3 font-data">{k === "success_rate" ? `${d[k]}%` : d[k]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="px-4 py-3 text-xs text-[#8A8F9E] border-t border-white/5">Last 30 days, from server logs (UTC dates).</p>
    </div>
  );
};
