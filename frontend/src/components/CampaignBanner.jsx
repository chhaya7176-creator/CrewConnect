import { MessageCircle, Megaphone } from "lucide-react";
import { api } from "@/lib/api";

const SHARE_TEXT = "Join me on CrewingConnect — the platform connecting seafarers with the right companies. Sign up free: https://crewingconnect.com";

export const CampaignBanner = ({ onShared }) => {
  const share = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(SHARE_TEXT)}`, "_blank");
    onShared();
    api.post("/campaign/shared").catch(() => {});
  };
  return (
    <div className="mb-6 rounded-2xl border border-[#25D366]/40 bg-[#25D366]/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4" data-testid="campaign-banner">
      <div className="flex items-start gap-3 flex-1">
        <Megaphone className="w-5 h-5 text-[#25D366] shrink-0 mt-0.5" />
        <p className="text-sm sm:text-base text-white font-semibold">
          We are unlocking company contacts soon. Join us for free — just share CrewingConnect with your network!
        </p>
      </div>
      <button
        type="button"
        onClick={share}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1da851] text-black font-bold px-5 h-11 transition-colors shrink-0"
        data-testid="campaign-whatsapp-share-btn"
      >
        <MessageCircle className="w-4 h-4" /> Share on WhatsApp
      </button>
    </div>
  );
};
