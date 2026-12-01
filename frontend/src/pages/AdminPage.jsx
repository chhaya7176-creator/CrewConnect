import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { LoginDialog } from "@/components/LoginDialog";
import { CVEditor } from "@/components/CVEditor";
import { CrewAvailability } from "@/components/CrewAvailability";
import { AiUsageReport } from "@/components/AiUsageReport";
import { AdminMobileSetting } from "@/components/AdminMobileSetting";
import { DataWipe } from "@/components/DataWipe";
import { CompanyRegToggle, SeafarerRegToggle } from "@/components/CompanyRegToggle";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { Users, Building2, FileText, FileScan, MessageSquare, Ship, ChevronRight, ShieldCheck, ArrowLeft, Trash2 } from "lucide-react";

export default function AdminPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [cvs, setCvs] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [deletion, setDeletion] = useState([]);
  const [view, setView] = useState("cvs");
  const [selected, setSelected] = useState(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [strike, setStrike] = useState(true);

  useEffect(() => { api.get("/config").then((r) => setStrike(r.data?.strike_prices !== false)).catch(() => {}); }, []);

  const toggleStrike = async () => {
    try {
      const r = await api.post("/admin/pricing", { strike_prices: !strike });
      setStrike(r.data.strike_prices);
      toast.success(r.data.strike_prices ? "Strikethrough turned on" : "Strikethrough removed across the app");
    } catch (e) { toast.error(e.response?.data?.detail || "Could not update"); }
  };

  const loadAdmin = () => {
    api.get("/admin/stats").then((r) => setStats(r.data)).catch(() => {});
    api.get("/admin/cvs").then((r) => setCvs(r.data)).catch(() => {});
    api.get("/admin/feedback").then((r) => setFeedback(r.data)).catch(() => {});
    api.get("/admin/deletion-requests").then((r) => setDeletion(r.data.requests || [])).catch(() => {});
  };

  useEffect(() => {
    if (loading) return;
    if (!user) { setLoginOpen(true); return; }
    if (!user.is_admin) { navigate("/"); return; }
    loadAdmin();
  }, [user, loading, navigate]);

  if (!loading && !user) {
    return (
      <div className="min-h-screen bg-[#05050A]">
        <Navbar onLogin={() => setLoginOpen(true)} />
        <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} onSuccess={loadAdmin} />
        <div className="max-w-md mx-auto text-center py-32 px-6">
          <h2 className="font-heading font-extrabold text-3xl mb-3">Admin Console</h2>
          <p className="text-[#8A8F9E] mb-6">Log in with an admin mobile number to continue.</p>
          <Button className="bg-[#FF5A00] hover:bg-[#E04F00] rounded-full" onClick={() => setLoginOpen(true)} data-testid="admin-login-btn">Login</Button>
        </div>
      </div>
    );
  }

  if (!user?.is_admin) return null;

  const STAT_CARDS = stats ? [
    { icon: Users, label: "Users", value: stats.users },
    { icon: Ship, label: "Seekers", value: stats.seekers },
    { icon: Building2, label: "Providers", value: stats.providers },
    { icon: FileText, label: "Documents", value: stats.documents },
    { icon: FileScan, label: "Parsed CVs", value: stats.parsed_cvs },
    { icon: MessageSquare, label: "Feedback", value: stats.feedback },
    { icon: Trash2, label: "Deletion Reqs", value: stats.deletion_requests ?? 0 },
  ] : [];

  return (
    <div className="min-h-screen bg-[#05050A]">
      <Navbar />
      <div className="max-w-[1600px] mx-auto px-5 sm:px-8 py-8">
        <div className="flex items-center gap-2 text-[#DFFF00] text-xs font-data uppercase tracking-widest mb-1">
          <ShieldCheck className="w-4 h-4" /> Admin Console
        </div>
        <h1 className="font-heading font-extrabold text-3xl sm:text-4xl mb-4">CrewingConnect — Team</h1>

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-[#0A0B12] px-4 py-3 mb-6" data-testid="admin-pricing-toggle">
          <div className="flex-1 min-w-[220px] text-sm">
            <div className="font-semibold text-white">Launch prices strikethrough: {strike ? "ON" : "OFF"}</div>
            <div className="text-xs text-[#8A8F9E]">Controls the red line through ₹9,999/month, ₹499 and ₹29 across the app. Review after 30 days.</div>
          </div>
          <Button
            onClick={toggleStrike}
            className={`rounded-full font-semibold ${strike ? "bg-[#FF3B30] hover:bg-[#d93228]" : "bg-[#25D366] hover:bg-[#1da851] text-black"}`}
            data-testid="admin-toggle-strike-btn"
          >
            {strike ? "Remove strikethrough" : "Turn strikethrough back on"}
          </Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-6">
          {STAT_CARDS.map((s) => (
            <div key={s.label} className="p-4 rounded-xl border border-white/10 bg-[#0A0B12]" data-testid={`admin-stat-${s.label}`}>
              <s.icon className="w-4 h-4 text-[#0066FF] mb-2" />
              <div className="font-data font-bold text-2xl">{s.value}</div>
              <div className="text-xs text-[#8A8F9E]">{s.label}</div>
            </div>
          ))}
        </div>

        {!selected && (
          <div className="flex flex-wrap gap-2 mb-6">
            <button
              onClick={() => setView("availability")}
              className={`px-4 py-2 rounded-full text-sm border transition-colors ${view === "availability" ? "bg-[#0066FF] border-[#0066FF] text-white" : "border-white/10 text-[#8A8F9E] hover:text-white"}`}
              data-testid="admin-view-availability"
            >
              Crew Availability
            </button>
            <button
              onClick={() => setView("cvs")}
              className={`px-4 py-2 rounded-full text-sm border transition-colors ${view === "cvs" ? "bg-[#FF5A00] border-[#FF5A00] text-white" : "border-white/10 text-[#8A8F9E] hover:text-white"}`}
              data-testid="admin-view-cvs"
            >
              Parsed CVs ({cvs.length})
            </button>
            <button
              onClick={() => setView("feedback")}
              className={`px-4 py-2 rounded-full text-sm border transition-colors ${view === "feedback" ? "bg-[#FF5A00] border-[#FF5A00] text-white" : "border-white/10 text-[#8A8F9E] hover:text-white"}`}
              data-testid="admin-view-feedback"
            >
              Feedback ({feedback.length})
            </button>
            <button
              onClick={() => setView("deletion")}
              className={`px-4 py-2 rounded-full text-sm border transition-colors ${view === "deletion" ? "bg-[#ef4444] border-[#ef4444] text-white" : "border-white/10 text-[#8A8F9E] hover:text-white"}`}
              data-testid="admin-view-deletion"
            >
              Deletion Requests ({deletion.length})
            </button>
            <button
              onClick={() => setView("ai-usage")}
              className={`px-4 py-2 rounded-full text-sm border transition-colors ${view === "ai-usage" ? "bg-[#0066FF] border-[#0066FF] text-white" : "border-white/10 text-[#8A8F9E] hover:text-white"}`}
              data-testid="admin-view-ai-usage"
            >
              Gemini Usage
            </button>
            <button
              onClick={() => setView("admin-access")}
              className={`px-4 py-2 rounded-full text-sm border transition-colors ${view === "admin-access" ? "bg-[#0066FF] border-[#0066FF] text-white" : "border-white/10 text-[#8A8F9E] hover:text-white"}`}
              data-testid="admin-view-admin-access"
            >
              Admin Access
            </button>
            <button
              onClick={() => setView("danger")}
              className={`px-4 py-2 rounded-full text-sm border transition-colors ${view === "danger" ? "bg-red-600 border-red-600 text-white" : "border-red-500/40 text-red-400 hover:text-white"}`}
              data-testid="admin-view-danger"
            >
              Danger Zone
            </button>
          </div>
        )}

        {selected ? (
          <div>
            <button onClick={() => setSelected(null)} className="flex items-center gap-2 text-sm text-[#8A8F9E] hover:text-white mb-4" data-testid="admin-back-btn">
              <ArrowLeft className="w-4 h-4" /> Back to all CVs
            </button>
            <CVEditor key={selected.id} cv={selected} isAdmin onSaved={(u) => setSelected(u)} />
          </div>
        ) : (
          <>
            {view === "cvs" && (
              <>
                <h3 className="font-heading font-bold text-lg mb-4">All parsed CVs ({cvs.length})</h3>
                {cvs.length === 0 ? (
                  <div className="text-center py-16 text-[#8A8F9E] text-sm border border-dashed border-white/10 rounded-xl">No CVs parsed yet.</div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="admin-cv-list">
                    {cvs.map((cv) => (
                      <button
                        key={cv.id}
                        onClick={() => setSelected(cv)}
                        className="text-left p-4 rounded-xl border border-white/10 bg-[#0A0B12] hover:border-[#FF5A00] hover:-translate-y-0.5 transition-transform flex items-center gap-3"
                        data-testid={`admin-cv-${cv.id}`}
                      >
                        <div className="w-10 h-10 rounded-lg bg-[#12131A] border border-white/10 flex items-center justify-center shrink-0">
                          <FileScan className="w-5 h-5 text-[#FF5A00]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium truncate">{cv.data?.personal?.full_name || cv.source_filename}</div>
                          <div className="text-[11px] text-[#8A8F9E] truncate">{cv.data?.professional?.present_rank || "—"}</div>
                          <div className="flex gap-2 mt-1">
                            {cv.missing_fields?.length > 0 && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#ef4444]/15 text-[#ff6b6b]">{cv.missing_fields.length} missing</span>}
                            {cv.uncertain_fields?.length > 0 && <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#DFFF00]/15 text-[#DFFF00]">{cv.uncertain_fields.length} verify</span>}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#8A8F9E]" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {view === "feedback" && (
              <div data-testid="admin-feedback-list">
                <h3 className="font-heading font-bold text-lg mb-4">Feedback & Support ({feedback.length})</h3>
                {feedback.length === 0 ? (
                  <div className="text-center py-16 text-[#8A8F9E] text-sm border border-dashed border-white/10 rounded-xl">No feedback submitted yet.</div>
                ) : (
                  <div className="space-y-3">
                    {feedback.map((f) => (
                      <div key={f.id} className="rounded-xl border border-white/10 bg-[#0A0B12] p-4" data-testid={`admin-feedback-${f.id}`}>
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#0066FF]/15 text-[#4d94ff] border border-[#0066FF]/30">{f.category}</span>
                            <span className="text-sm font-semibold text-[#F3F4F6] truncate">{f.name || "Unknown"}</span>
                          </div>
                          <span className="text-[11px] font-data text-[#8A8F9E] whitespace-nowrap">{f.mobile} · {f.created_at ? new Date(f.created_at).toLocaleString() : ""}</span>
                        </div>
                        <p className="text-sm text-[#F3F4F6]">{f.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {view === "availability" && <CrewAvailability />}
            {view === "ai-usage" && <AiUsageReport />}
            {view === "admin-access" && (
              <div className="space-y-6">
                <SeafarerRegToggle />
                <CompanyRegToggle />
                <AdminMobileSetting />
              </div>
            )}
            {view === "danger" && <DataWipe />}

            {view === "deletion" && (
              <div data-testid="admin-deletion-list">
                <div className="flex items-center gap-2 mb-1">
                  <Trash2 className="w-4 h-4 text-[#ff6b6b]" />
                  <h3 className="font-heading font-bold text-lg">Requested for deletion under DPDP ({deletion.length})</h3>
                </div>
                <p className="text-xs text-[#8A8F9E] mb-4">These accounts requested erasure. Their data is hidden from all listings and accessible only here, pending removal.</p>
                {deletion.length === 0 ? (
                  <div className="text-center py-16 text-[#8A8F9E] text-sm border border-dashed border-white/10 rounded-xl">No deletion requests.</div>
                ) : (
                  <div className="space-y-3">
                    {deletion.map((d, i) => (
                      <div key={i} className="rounded-xl border border-[#ef4444]/30 bg-[#ef4444]/5 p-4" data-testid="admin-deletion-row">
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <span className="font-data text-sm text-white">{d.mobile}</span>
                          <span className="text-[11px] font-data text-[#8A8F9E]">Requested {d.requested_at ? new Date(d.requested_at).toLocaleString() : ""}</span>
                        </div>
                        <div className="text-xs text-[#8A8F9E]">
                          {(d.profiles?.length ? d.profiles : d.requirements || []).map((p, j) => (
                            <span key={j} className="inline-block mr-2">{p.name || p.company_name} · {p.rank} · {p.vessel_type}</span>
                          ))}
                          <span className="inline-block">· {d.documents_count || 0} document(s)</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
