import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { LoginDialog } from "@/components/LoginDialog";
import { Matches } from "@/components/Matches";
import { Documents } from "@/components/Documents";
import { StandardCV } from "@/components/StandardCV";
import { Movement } from "@/components/Movement";
import { SavedSearches } from "@/components/SavedSearches";
import { FeedbackCard } from "@/components/FeedbackCard";
import { ContactSupport } from "@/components/ContactSupport";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { FreeLaunchCountdown } from "@/components/FreeLaunchCountdown";
import { useStrikePrices, strikeCls } from "@/lib/pricing";
import { useAuth } from "@/context/AuthContext";
import { Users, FileText, Navigation, History, Rocket, IndianRupee, MessageSquareWarning, FileScan, Globe, ClipboardList, Bookmark, Pencil, Ship } from "lucide-react";
import { EditPostDialog } from "@/components/EditPostDialog";
import { DataRights } from "@/components/DataRights";
import { CompanyPlan } from "@/components/CompanyPlan";
import { CrewPlanner } from "@/components/CrewPlanner";
import { SHOW_BOOST } from "@/components/GetNoticedFaster";
import { CampaignBanner, ImportantInfo } from "@/components/CampaignBanner";

export default function Dashboard() {
  const { user, loading } = useAuth();
  const strike = useStrikePrices();
  const navigate = useNavigate();
  const [loginOpen, setLoginOpen] = useState(false);
  const [data, setData] = useState(null);
  const [view, setView] = useState(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    return v === "seeker" || v === "provider" ? v : "";
  });

  const loadDashboard = async () => {
    try {
      const res = await api.get("/dashboard");
      setData(res.data);
    } catch {
      /* not logged in */
    }
  };

  useEffect(() => {
    if (user?.is_admin) { navigate("/admin", { replace: true }); return; }
    if (!loading && !user) setLoginOpen(true);
    if (user) loadDashboard();
    // eslint-disable-next-line
  }, [user, loading]);

  const boost = () => {
    document.querySelector('[data-testid="gnf-share-section"]')?.scrollIntoView({ behavior: "smooth", block: "center" });
    toast.success("Boost is FREE during launch — share your link to unlock it!");
  };

  if (!loading && !user) {
    return (
      <div className="min-h-screen bg-[#05050A]">
        <Navbar onLogin={() => setLoginOpen(true)} />
        <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} onSuccess={loadDashboard} />
        <div className="max-w-md mx-auto text-center py-32 px-6">
          <h2 className="font-heading font-extrabold text-3xl mb-3">Your private dashboard</h2>
          <p className="text-[#8A8F9E] mb-6">Log in with your mobile number to view your history, documents and matches.</p>
          <Button className="bg-[#FF5A00] hover:bg-[#E04F00] rounded-full" onClick={() => setLoginOpen(true)} data-testid="dash-login-btn">Login</Button>
        </div>
      </div>
    );
  }

  const lastSeeker = data?.seeker_profiles?.[data.seeker_profiles.length - 1];
  const lastProvider = data?.provider_requirements?.[data.provider_requirements.length - 1];
  const dual = !!lastSeeker && !!lastProvider;
  // Seafarer and company views are fully separate; dual accounts switch between them.
  const viewOk = (view === "seeker" && lastSeeker) || (view === "provider" && lastProvider);
  const activeView = viewOk ? view : (dual ? (user?.role === "seeker" ? "seeker" : "provider") : lastProvider ? "provider" : "seeker");
  const providerReq = activeView === "provider" ? lastProvider : null;
  const seekerProfile = activeView === "seeker" ? lastSeeker : null;
  const viewParam = dual ? activeView : "";
  const companyParam = new URLSearchParams(window.location.search).get("company");

  return (
    <div className="min-h-screen bg-[#05050A]">
      <Navbar onLogin={() => setLoginOpen(true)} />
      <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} onSuccess={loadDashboard} />

      <div className="max-w-[1600px] mx-auto px-5 sm:px-8 py-8">
        <div
          className="font-heading font-extrabold text-2xl sm:text-3xl text-[#FF5A00] mb-6 pb-3 border-b border-white/10"
          data-testid="dashboard-title"
        >
          {activeView === "provider" ? "Company Dashboard" : "Seafarer Dashboard"}
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <div className="text-xs font-data text-[#8A8F9E] uppercase tracking-widest mb-1">My Space</div>
            <h1 className="font-heading font-extrabold text-3xl sm:text-4xl">
              {providerReq ? providerReq.company_name : seekerProfile?.name || "Welcome"}
            </h1>
            <div className="text-sm text-[#8A8F9E] font-data mt-1">{user?.mobile}</div>
          </div>
          {seekerProfile && SHOW_BOOST && (
            <Button
              onClick={boost}
              className="bg-[#DFFF00] hover:bg-[#c8e600] text-black font-semibold rounded-full gap-2 hover:-translate-y-0.5 transition-transform"
              data-testid="boost-btn"
            >
              <Rocket className="w-4 h-4" />
              {seekerProfile.boosted ? "Promoted ✓" : (
                <>Get Noticed Faster · <span className={`${strikeCls(strike, "decoration-2")} font-extrabold`}>₹499</span> <span className="font-extrabold">FREE</span></>
              )}
            </Button>
          )}
        </div>

        {seekerProfile && <CampaignBanner />}
        {seekerProfile && <ImportantInfo />}

        {dual && <ViewSwitch view={activeView} onChange={setView} />}

        {providerReq && <FreeLaunchCountdown />}

        {/* Overview stat cards */}
        {providerReq ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <StatCard icon={Users} label="Requirements" value={data?.provider_requirements?.length || 0} />
            <StatCard icon={FileText} label="Documents" value={data?.documents_count ?? "—"} accent />
            <StatCard icon={IndianRupee} label="CVs Unlocked" value={data?.unlocks?.length || 0} />
            <StatCard icon={History} label="Payments" value={data?.payments?.length || 0} />
          </div>
        ) : (
          <SeekerStats profile={seekerProfile} data={data} />
        )}

        {providerReq && <CompanyPlan />}

        <Tabs key={activeView} defaultValue={companyParam ? "browse" : "matches"} className="w-full">
          <TabsList className="bg-[#0A0B12] border border-white/10 flex-wrap h-auto p-1">
            <TabTrig value="matches" icon={Users}>Matches</TabTrig>
            <TabTrig value="browse" icon={Globe}>{providerReq ? "All Crew" : "All Vacancies"}</TabTrig>
            {providerReq && <TabTrig value="crew-planner" icon={Ship} highlight>Crew Planner</TabTrig>}
            {providerReq && <TabTrig value="saved" icon={Bookmark}>Saved Searches</TabTrig>}
            <TabTrig value="posts" icon={ClipboardList}>My Posts</TabTrig>
            <TabTrig value="documents" icon={FileText}>Documents</TabTrig>
            <TabTrig value="cv" icon={FileScan}>Standard CV</TabTrig>
            <TabTrig value="movement" icon={Navigation}>Availability</TabTrig>
            <TabTrig value="history" icon={History}>History</TabTrig>
            <TabTrig value="support" icon={MessageSquareWarning}><span className="support-blink">Contact Support</span></TabTrig>
          </TabsList>

          <TabsContent value="matches" className="mt-6">
            <Matches view={viewParam} onChange={loadDashboard} />
          </TabsContent>
          <TabsContent value="browse" className="mt-6">
            <Matches browse companyId={companyParam} view={viewParam} onChange={loadDashboard} />
          </TabsContent>
          {providerReq && (
            <TabsContent value="crew-planner" className="mt-6">
              <CrewPlanner />
            </TabsContent>
          )}
          {providerReq && (
            <TabsContent value="saved" className="mt-6">
              <SavedSearches onChange={loadDashboard} />
            </TabsContent>
          )}
          <TabsContent value="posts" className="mt-6">
            <MyPosts data={data} isCompany={!!providerReq} onChange={loadDashboard} />
          </TabsContent>
          <TabsContent value="documents" className="mt-6">
            <Documents onChange={loadDashboard} />
          </TabsContent>
          <TabsContent value="cv" className="mt-6">
            <StandardCV />
          </TabsContent>
          <TabsContent value="movement" className="mt-6">
            <Movement />
          </TabsContent>
          <TabsContent value="history" className="mt-6">
            <HistoryView data={data} isCompany={!!providerReq} />
          </TabsContent>
          <TabsContent value="support" className="mt-6 space-y-6">
            <ContactSupport />
            <FeedbackCard />
            <DataRights />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

const ViewSwitch = ({ view, onChange }) => (
  <div className="inline-flex rounded-full border border-white/10 bg-[#0A0B12] p-1 mb-6" data-testid="dashboard-view-switch">
    {[["seeker", "Seafarer view"], ["provider", "Company view"]].map(([v, label]) => (
      <button
        key={v}
        type="button"
        onClick={() => onChange(v)}
        className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${view === v ? "bg-[#FF5A00] text-white" : "text-[#8A8F9E] hover:text-white"}`}
        data-testid={`dashboard-view-${v}`}
      >
        {label}
      </button>
    ))}
  </div>
);

const PROFILE_FIELDS = ["name", "email", "rank", "vessel_type", "sea_time", "coc", "us_visa", "availability"];

const SeekerStats = ({ profile, data }) => {
  const filled = PROFILE_FIELDS.filter((k) => String(profile?.[k] || "").trim()).length + ((data?.documents_count || 0) > 0 ? 1 : 0);
  const pct = profile ? Math.round((100 * filled) / (PROFILE_FIELDS.length + 1)) : 0;
  const where = profile?.avail_location || "";
  const join = profile?.avail_join || profile?.availability || "";
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8" data-testid="seeker-stats">
      <StatCard icon={Users} label="Profile completion" value={`${pct}%`} />
      <StatCard icon={FileText} label="Documents" value={data?.documents_count ?? "—"} accent />
      <StatCard icon={Navigation} label="Availability status" value={where || "Not set"} small />
      <StatCard icon={Rocket} label="Available to join" value={join || "—"} small />
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, accent, small }) => (
  <div className={`p-5 rounded-xl border bg-[#0A0B12] ${accent ? "border-[#FF5A00]/40" : "border-white/10"}`} data-testid={`stat-${label}`}>
    <Icon className={`w-5 h-5 mb-3 ${accent ? "text-[#FF5A00]" : "text-[#0066FF]"}`} />
    <div className={`font-heading font-extrabold font-data ${small ? "text-xl leading-tight" : "text-3xl"}`}>{value}</div>
    <div className="text-xs text-[#8A8F9E] mt-1">{label}</div>
  </div>
);

const TabTrig = ({ value, icon: Icon, children, highlight }) => (
  <TabsTrigger
    value={value}
    className={`data-[state=active]:bg-[#FF5A00] data-[state=active]:text-white gap-2 rounded-lg ${highlight ? "bg-[#FF5A00] text-white crew-add-pulse" : "text-[#8A8F9E]"}`}
    data-testid={`tab-${value}`}
  >
    <Icon className="w-4 h-4" /> {children}
  </TabsTrigger>
);

const SEEKER_PAYMENTS = ["boost", "get_noticed_faster", "registration"];

const HistoryView = ({ data, isCompany }) => {
  const dual = (data?.seeker_profiles?.length || 0) > 0 && (data?.provider_requirements?.length || 0) > 0;
  const items = isCompany ? [
    ...(dual ? [] : (data?.seeker_profiles || []).map((s) => ({ type: "Seeker profile", label: `${s.rank} · ${s.vessel_type}`, at: s.created_at }))),
    ...(data?.provider_requirements || []).map((p) => ({ type: "Requirement", label: `${p.rank} · ${p.vessel_type}`, at: p.created_at })),
    ...(data?.unlocks || []).map((u) => ({ type: "CV Unlocked (₹49)", label: `Candidate ${u.seeker_id.slice(0, 6)}`, at: u.at })),
    ...(data?.payments || []).filter((p) => !dual || !SEEKER_PAYMENTS.includes(p.type)).map((p) => ({ type: `Payment (₹${p.amount})`, label: p.type, at: p.at })),
  ] : [
    ...(data?.seeker_profiles || []).map((s) => ({ type: "Seafarer profile", label: `${s.rank} · ${s.vessel_type}`, at: s.created_at })),
    ...(data?.payments || []).filter((p) => SEEKER_PAYMENTS.includes(p.type)).map((p) => ({ type: `Payment (₹${p.amount})`, label: p.type === "registration" ? "Company contacts access" : "Profile boost", at: p.at })),
  ].sort((a, b) => (b.at || "").localeCompare(a.at || ""));

  if (!items.length) return <Empty text="No history yet. Complete a profile to get started." />;
  return (
    <div className="rounded-xl border border-white/10 overflow-hidden" data-testid="history-list">
      {items.map((it, i) => (
        <div key={i} className="flex items-center justify-between px-5 py-3.5 border-b border-white/5 hover:bg-white/5 transition-colors">
          <div>
            <div className="text-sm font-medium">{it.type}</div>
            <div className="text-xs text-[#8A8F9E]">{it.label}</div>
          </div>
          <div className="text-xs font-data text-[#8A8F9E]">{it.at ? new Date(it.at).toLocaleString() : ""}</div>
        </div>
      ))}
    </div>
  );
};

const MyPosts = ({ data, isCompany, onChange }) => {
  const reqs = data?.provider_requirements || [];
  const profs = data?.seeker_profiles || [];
  const items = isCompany ? reqs : profs;
  const [editing, setEditing] = useState(null);
  if (!items.length) return <Empty text="You haven't posted anything yet. Start in the chat on the home page." />;
  return (
    <>
    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4" data-testid="my-posts">
      {items.map((p) => (
        <div key={p.id} className="rounded-xl border border-white/10 bg-[#0A0B12] p-5" data-testid={`post-${p.id}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-heading font-bold">{isCompany ? p.company_name : p.name}</div>
              <div className="text-xs text-[#8A8F9E] mb-3">{p.rank} · {p.vessel_type}</div>
            </div>
            <Button size="sm" variant="outline" className="rounded-full border-white/15 bg-transparent hover:bg-white/5 gap-1.5 h-8 px-3 text-xs shrink-0" onClick={() => setEditing(p)} data-testid={`edit-post-btn-${p.id}`}>
              <Pencil className="w-3.5 h-3.5" /> Edit
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div><span className="text-[#8A8F9E] text-[10px] uppercase">Sea time</span><div className="font-data">{p.sea_time}</div></div>
            <div><span className="text-[#8A8F9E] text-[10px] uppercase">COC</span><div className="font-data">{Array.isArray(p.coc) ? p.coc.join(", ") : p.coc}</div></div>
            <div><span className="text-[#8A8F9E] text-[10px] uppercase">US Visa</span><div className="font-data">{p.us_visa}</div></div>
            <div><span className="text-[#8A8F9E] text-[10px] uppercase">Availability</span><div className="font-data">{p.availability}</div></div>
          </div>
          {isCompany && (p.vessel_name || p.port) && (
            <div className="mt-3 text-xs" data-testid={`post-vessel-${p.id}`}>
              <div className="text-[#8A8F9E]">Vessel: {p.vessel_name || "—"} · Port: {p.port || "—"}</div>
            </div>
          )}
          {p.boosted && <span className="inline-block mt-3 text-[10px] px-2 py-0.5 rounded-full bg-[#DFFF00] text-black font-bold">BOOSTED</span>}
          <div className="text-[10px] text-[#8A8F9E] mt-3 font-data">Posted {p.created_at ? new Date(p.created_at).toLocaleDateString() : ""}</div>
        </div>
      ))}
    </div>
    <EditPostDialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} post={editing} isCompany={isCompany} onSaved={onChange} />
    </>
  );
};

export const Empty = ({ text }) => (
  <div className="text-center py-16 text-[#8A8F9E] text-sm border border-dashed border-white/10 rounded-xl">{text}</div>
);
