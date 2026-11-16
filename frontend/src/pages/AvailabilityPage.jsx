import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { Anchor, Home, Ship, Sofa, Zap, CalendarDays, CheckCircle2, Loader2, AlertTriangle } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { api, API } from "@/lib/api";

const Choice = ({ active, onClick, icon: Icon, label, testId }) => (
  <button
    type="button"
    onClick={onClick}
    data-testid={testId}
    className={`flex-1 min-h-[88px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1.5 font-heading font-bold text-base transition-[background-color,border-color,transform] active:scale-[0.98] ${
      active ? "bg-[#0066FF] border-[#0066FF] text-white" : "bg-white/5 border-white/15 text-[#d3dae4] hover:border-[#0066FF]/60"}`}
  >
    <Icon className="w-6 h-6" />
    {label}
  </button>
);

const Shell = ({ children }) => (
  <div className="min-h-screen bg-[#05050A] text-white flex flex-col">
    <header className="px-5 py-4 flex items-center gap-2 border-b border-white/10">
      <div className="w-8 h-8 rounded-lg bg-[#FF5A00] flex items-center justify-center"><Anchor className="w-4 h-4" /></div>
      <span className="font-heading font-extrabold">CrewingConnect</span>
      <Link to="/" className="ml-auto flex items-center gap-1.5 text-sm text-[#F3F4F6] hover:text-white px-3 py-1.5 rounded-lg hover:bg-white/5 transition-colors" data-testid="availability-home-btn">
        <Home className="w-4 h-4" /> Home
      </Link>
    </header>
    <main className="flex-1 w-full max-w-md mx-auto px-5 py-6">{children}</main>
  </div>
);

export default function AvailabilityPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [info, setInfo] = useState(null);
  const [error, setError] = useState("");
  const [location, setLocation] = useState("");
  const [join, setJoin] = useState("");
  const [date, setDate] = useState(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    api.get("/availability/form", { params: { token } })
      .then((r) => { setInfo(r.data); setLocation(r.data.location || ""); })
      .catch((e) => setError(e.response?.data?.detail || "This link is not valid."));
  }, [token]);

  const ready = location && (join === "Immediately" || (join === "Custom Date" && date));

  const submit = async () => {
    setSaving(true); setError("");
    try {
      await api.post("/availability/form", { token, location, join, date: date ? format(date, "dd/MM/yyyy") : "" });
      setDone(true);
    } catch (e) { setError(e.response?.data?.detail || "Could not update. Please try again."); }
    finally { setSaving(false); }
  };

  if (done) return (
    <Shell>
      <div className="text-center pt-16 animate-fade-up" data-testid="availability-success">
        <CheckCircle2 className="w-16 h-16 text-[#25D366] mx-auto mb-4" />
        <h1 className="font-heading font-extrabold text-2xl mb-2">Thank you! Status updated.</h1>
        <p className="text-[#8A8F9E]">Best wishes from CrewingConnect.</p>
      </div>
    </Shell>
  );

  if (!info) return (
    <Shell>
      <div className="text-center pt-16" data-testid="availability-loading-or-error">
        {error ? (
          <><AlertTriangle className="w-12 h-12 text-[#FF7A2E] mx-auto mb-3" /><p className="text-[#d3dae4]" data-testid="availability-error">{error}</p></>
        ) : <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#8A8F9E]" />}
      </div>
    </Shell>
  );

  return (
    <Shell>
      <img
        src={`${API}/availability/poster/${encodeURIComponent(token)}.jpg`}
        alt="Are you on ship, or on sofa?"
        className="w-full rounded-2xl border border-white/10 mb-6"
        data-testid="availability-poster"
      />
      <p className="text-xs uppercase tracking-widest text-[#FF7A2E] font-data mb-1">Crew Availability Check</p>
      <h1 className="font-heading font-extrabold text-3xl mb-1" data-testid="availability-name">Hi {info.name || info.first_name}</h1>
      <p className="text-[#8A8F9E] text-sm mb-7">{info.rank ? `${info.rank} · ` : ""}On ship or on sofa? Tell us in 1 click.</p>

      <h2 className="font-heading font-bold text-base mb-3">Where are you?</h2>
      <div className="flex gap-3 mb-7">
        <Choice active={location === "On Board"} onClick={() => setLocation("On Board")} icon={Ship} label="On Board" testId="availability-onboard-btn" />
        <Choice active={location === "At Home"} onClick={() => setLocation("At Home")} icon={Sofa} label="At Home" testId="availability-athome-btn" />
      </div>

      <h2 className="font-heading font-bold text-base mb-3">Available to join?</h2>
      <div className="flex gap-3 mb-4">
        <Choice active={join === "Immediately"} onClick={() => setJoin("Immediately")} icon={Zap} label="Immediately" testId="availability-immediately-btn" />
        <Choice active={join === "Custom Date"} onClick={() => setJoin("Custom Date")} icon={CalendarDays} label="Custom Date" testId="availability-custom-date-btn" />
      </div>
      {join === "Custom Date" && (
        <div className="rounded-2xl border border-white/10 bg-[#0A0B12] flex justify-center mb-4" data-testid="availability-calendar">
          <Calendar mode="single" selected={date} onSelect={setDate} disabled={{ before: new Date() }} />
        </div>
      )}
      {join === "Custom Date" && date && (
        <p className="text-sm text-[#d3dae4] mb-4" data-testid="availability-selected-date">Joining from <b>{format(date, "dd MMM yyyy")}</b></p>
      )}

      {error && <p className="text-sm text-[#ff6b6b] mb-3" data-testid="availability-submit-error">{error}</p>}
      <button
        type="button"
        disabled={!ready || saving}
        onClick={submit}
        data-testid="availability-submit-btn"
        className="w-full h-14 rounded-full bg-[#FF5A00] hover:bg-[#E04F00] disabled:opacity-40 font-heading font-extrabold text-base tracking-wide transition-[background-color,opacity] flex items-center justify-center gap-2"
      >
        {saving && <Loader2 className="w-5 h-5 animate-spin" />} UPDATE MY STATUS
      </button>
    </Shell>
  );
}
