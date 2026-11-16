import { MessageCircle } from "lucide-react";

const WA_LINK = `https://wa.me/917021486270?text=${encodeURIComponent("Hi CrewingConnect, I have a question before signing up.")}`;

export const WhatsAppBubble = () => (
  <a
    href={WA_LINK}
    target="_blank"
    rel="noopener noreferrer"
    aria-label="Ask us on WhatsApp"
    data-testid="home-whatsapp-bubble"
    className="group fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#25D366] text-white shadow-[0_8px_24px_rgba(37,211,102,0.45)] pl-3.5 pr-3.5 sm:pr-5 h-14 hover:-translate-y-0.5 transition-transform"
  >
    <span className="absolute inset-0 rounded-full bg-[#25D366] animate-ping opacity-25 pointer-events-none" />
    <MessageCircle className="w-7 h-7 relative" strokeWidth={2.2} />
    <span className="relative hidden sm:inline font-semibold text-sm">Questions? Ask us</span>
  </a>
);
