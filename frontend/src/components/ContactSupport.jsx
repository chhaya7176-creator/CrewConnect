import { Clock, Mail, MessageCircle } from "lucide-react";

const EMAIL = "support@crewingconnect.com";
const WHATSAPP = "+91 7021486270";

const Option = ({ href, icon: Icon, title, value, color, testId }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    data-testid={testId}
    className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0A0B12] p-4 hover:border-white/30 transition-colors flex-1 min-w-0"
  >
    <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}26`, color }}>
      <Icon className="w-5 h-5" />
    </div>
    <div className="min-w-0">
      <div className="text-xs text-[#8A8F9E]">{title}</div>
      <div className="font-semibold text-white truncate">{value}</div>
    </div>
  </a>
);

export const ContactSupport = () => (
  <div className="rounded-2xl border border-white/10 bg-[#12131A] p-5" data-testid="contact-support-card">
    <h3 className="font-heading font-bold text-lg mb-1">Contact Support</h3>
    <p className="text-sm text-[#8A8F9E] mb-4">Questions or need help? Reach the CrewingConnect team directly.</p>
    <div className="flex flex-col sm:flex-row gap-3">
      <Option href={`mailto:${EMAIL}`} icon={Mail} title="Email us" value={EMAIL} color="#3B9AC4" testId="contact-support-email" />
      <Option href="https://wa.me/917021486270" icon={MessageCircle} title="WhatsApp us" value={WHATSAPP} color="#25D366" testId="contact-support-whatsapp" />
    </div>
    <p className="flex items-center gap-1.5 text-xs text-[#8A8F9E] mt-3" data-testid="contact-support-hours">
      <Clock className="w-3.5 h-3.5" /> We typically reply within 24 hours
    </p>
  </div>
);
