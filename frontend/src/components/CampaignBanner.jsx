import { MessageCircle, Medal, Info, ArrowRight, Check } from "lucide-react";
import { api } from "@/lib/api";

const SHARE_TEXT = "Join me on CrewingConnect — the platform connecting seafarers with the right companies. Sign up free: https://crewingconnect.com";

const PERKS = [
  "Free CV visibility boost when companies search for your rank",
  "Priority notifications when verified manning companies go live — others will need to pay ₹499, you won't",
  "Your profile ready and waiting when employers arrive",
];

const ShareButton = ({ onClick, testId }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1da851] text-black font-bold px-5 h-11 transition-colors shrink-0"
    data-testid={testId}
  >
    <MessageCircle className="w-4 h-4" /> Share on WhatsApp
  </button>
);

export const CampaignBanner = ({ onShared }) => {
  const share = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(SHARE_TEXT)}`, "_blank");
    onShared();
    api.post("/campaign/shared").catch(() => {});
  };
  return (
    <div className="mb-6 rounded-2xl border border-[#25D366]/40 bg-[#25D366]/10 p-4 sm:p-6" data-testid="campaign-banner">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5 pb-5 border-b border-[#25D366]/25">
        <p className="text-sm sm:text-base font-semibold text-white flex-1" data-testid="campaign-top-line">
          Become a founding member simply by adding your friends — just forward to your seafarers group.
        </p>
        <ShareButton onClick={share} testId="campaign-whatsapp-share-top-btn" />
      </div>
      <h2 className="flex items-center gap-2 font-heading font-extrabold text-lg sm:text-xl text-white mb-1">
        <Medal className="w-6 h-6 text-[#FFC233]" /> Become a Founding Crew Member
      </h2>
      <p className="text-sm text-[#d3dae4] mb-4">Be among the first 500 seafarers on CrewingConnect and claim your Founding Crew badge.</p>
      <div className="text-xs font-bold uppercase tracking-wider text-[#25D366] mb-2">What you get</div>
      <ul className="space-y-1.5 mb-4" data-testid="campaign-perks">
        {PERKS.map((t) => (
          <li key={t} className="flex items-start gap-2 text-sm text-white"><Check className="w-4 h-4 text-[#25D366] shrink-0 mt-0.5" />{t}</li>
        ))}
      </ul>
      <p className="text-sm text-[#d3dae4] mb-2">Keep your qualifications, sea experience, and joining availability updated — so when companies join, you are the first they discover.</p>
      <p className="text-sm text-[#d3dae4] mb-4">Upload all your documents — free of cost, ever ready to be forwarded.</p>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-white flex-1">
          <ArrowRight className="w-4 h-4 text-[#25D366] shrink-0" /> Share CrewingConnect with fellow seafarers and help us grow together.
        </p>
        <ShareButton onClick={share} testId="campaign-whatsapp-share-btn" />
      </div>
    </div>
  );
};

const INFO = [
  "Registration is free for seafarers. CrewingConnect never charges for jobs or placements.",
  "Employers are verified before accessing candidate data.",
  "Your contact details are protected.",
  "No job is guaranteed.",
  "Report any suspicious contact through our official support channel.",
];

export const ImportantInfo = () => (
  <div className="mb-6 rounded-2xl border border-[#3B9AC4]/40 bg-[#3B9AC4]/10 p-4 sm:p-5" data-testid="important-info">
    <h3 className="flex items-center gap-2 font-heading font-bold text-base text-white mb-2">
      <Info className="w-5 h-5 text-[#3B9AC4]" /> Important Information
    </h3>
    <ul className="space-y-1 list-disc pl-5 text-sm text-[#d3dae4]">
      {INFO.map((t) => <li key={t}>{t}</li>)}
    </ul>
  </div>
);
