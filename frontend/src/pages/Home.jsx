import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { LoginDialog } from "@/components/LoginDialog";
import { ChatFlow } from "@/components/ChatFlow";
import { HomeBanners } from "@/components/HomeBanners";
import { WhatsAppBubble } from "@/components/WhatsAppBubble";
import { ShieldCheck, Zap, IndianRupee, Users, TrendingUp, FileCheck2 } from "lucide-react";

const SEA_BG = "https://static.prod-images.emergentagent.com/jobs/73dfd5f5-2c66-45fa-b175-89ba7a0303b2/images/07a6b47f6021204a8f54a17e0c6c17007f53b73bc1e2e2a5f074a57c776d0174.jpeg";

const STATS = [
  { label: "Active Seafarers", value: "12,400+", icon: Users },
  { label: "Verified Companies", value: "860+", icon: ShieldCheck },
  { label: "Matches / week", value: "3,200", icon: TrendingUp },
];

const STEPS = [
  { icon: Zap, title: "Chat & fill", text: "Answer a few quick questions on our WhatsApp-style bot." },
  { icon: ShieldCheck, title: "Verify by OTP", text: "Secure your profile with mobile OTP verification." },
  { icon: FileCheck2, title: "AI profile", text: "Get an instant AI-written profile — edit and submit." },
  { icon: IndianRupee, title: "Match & unlock", text: "Companies get 5 crew contacts free, then ₹29 each — or ₹1,99,000/yr for unlimited unlocks, 20 CV downloads/day & a home banner." },
];

export default function Home() {
  const [loginOpen, setLoginOpen] = useState(false);
  const [registering, setRegistering] = useState(false);

  return (
    <div className="min-h-screen relative">
      <div className="fixed inset-0 z-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url(${SEA_BG})` }} />
      <div className="fixed inset-0 z-0" style={{ background: "linear-gradient(180deg, rgba(8,12,22,0.06) 0%, rgba(6,11,20,0.26) 52%, rgba(3,8,16,0.72) 100%)" }} />
      <Navbar onLogin={() => setLoginOpen(true)} loginDisabled={registering} hideHome={registering} />
      <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} />
      <div className="relative z-10 max-w-[1600px] mx-auto px-5 sm:px-8 pt-3" data-testid="home-promo-banner">
        <div className="rounded-xl border border-[#FF5A00]/50 bg-black/45 backdrop-blur-sm px-5 py-3 space-y-1 text-center">
          <p className="font-bold text-[#4DA3FF] text-sm sm:text-base" data-testid="home-promo-line-1">Your boat to connect to shipping companies directly.</p>
          <p className="font-bold text-[#4DA3FF] text-sm sm:text-base" data-testid="home-promo-line-2">Store your documents, safely and ready to share.</p>
          <p className="font-bold text-[#4DA3FF] text-sm sm:text-base" data-testid="home-promo-line-3">No additional fees, no service charges.</p>
        </div>
      </div>
      <HomeBanners />

      <div className="relative z-10 max-w-[1600px] mx-auto px-5 sm:px-8 py-6 lg:py-10 grid lg:grid-cols-[minmax(0,1fr)_420px] gap-8">
        {/* Left: branding */}
        <div className="order-2 lg:order-1">
          <div className="relative rounded-2xl overflow-hidden border border-white/10 mb-6 p-6 sm:p-10 bg-gradient-to-r from-black/45 to-transparent backdrop-blur-[2px]">
            <div className="mb-4 inline-flex flex-col items-center text-center">
              <div className="font-heading font-extrabold text-3xl sm:text-4xl text-white" data-testid="home-brand-name">CrewingConnect</div>
              <div className="text-base sm:text-lg font-semibold text-[#3B9AC4]" data-testid="home-brand-tagline">Smart Crewing</div>
              <div className="mt-2 px-4 py-1 rounded-full bg-[#3AAFA9] text-white text-xs font-bold uppercase tracking-widest">
                Crew · Match · Sail
              </div>
            </div>
            <h1 className="font-heading font-extrabold text-4xl sm:text-5xl lg:text-6xl leading-[0.95] max-w-2xl drop-shadow-[0_2px_14px_rgba(0,0,0,0.7)]">
              The fastest way to crew your vessel.
            </h1>
            <p className="text-[#d3dae4] mt-3 max-w-xl text-base drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)]">
              Seafarers and shipping companies matched in minutes — right from a chat.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-8">
            {STATS.map((s, i) => (
              <div key={s.label} className="p-4 sm:p-6 rounded-xl border border-white/10 bg-[#0a1a2b]/45 backdrop-blur-md" data-testid={`stat-${s.label}`}>
                <s.icon className="w-5 h-5 text-[#FF5A00] mb-3" />
                <div
                  className="font-heading font-extrabold text-2xl sm:text-3xl font-data blur-md select-none pointer-events-none"
                  aria-hidden="true"
                  data-testid={`home-stat-value-${i}`}
                >
                  {s.value.replace(/\d/g, "8")}
                </div>
                <div className="inline-flex items-center text-xs font-light text-[#FF7A2E] bg-[#FF5A00]/20 border border-[#FF5A00]/40 rounded-full px-2.5 py-0.5 mt-2">{s.label}</div>
              </div>
            ))}
          </div>

          <h2 className="inline-flex items-center font-heading font-light text-sm text-[#FF7A2E] bg-[#FF5A00]/20 border border-[#FF5A00]/40 rounded-full px-3 py-1 uppercase tracking-wider mb-4">How it works</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            {STEPS.map((s, i) => (
              <div key={s.title} className="flex gap-4 p-5 rounded-xl border border-white/10 bg-[#0a1a2b]/45 backdrop-blur-md hover:border-white/20 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-[#12131A] border border-white/10 flex items-center justify-center shrink-0">
                  <s.icon className="w-5 h-5 text-[#0066FF]" />
                </div>
                <div>
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <span className="font-data text-[#FF5A00]">0{i + 1}</span> {s.title}
                  </div>
                  <div className="text-xs text-[#8A8F9E] mt-1">{s.text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: chat */}
        <div className="order-1 lg:order-2 lg:sticky lg:top-24">
          <div className="flex items-center justify-between gap-2 mb-2 px-1">
            <span className="inline-flex items-center text-xs font-light text-white bg-[#FF5A00] border border-[#FF5A00] rounded-full px-3 py-1 shadow-md">New here? Chat below to get started.</span>
            <button
              onClick={() => setLoginOpen(true)}
              className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-light text-white bg-[#FF5A00] hover:bg-[#E04F00] border border-[#FF5A00] rounded-full px-3 py-1 shadow-md transition-colors"
              data-testid="home-returning-login"
            >
              Already registered? Log in
            </button>
          </div>
          <div className="h-[540px] lg:h-[calc(100vh-172px)]">
            <ChatFlow onActiveChange={setRegistering} />
          </div>
        </div>
      </div>
      <WhatsAppBubble />
    </div>
  );
}
