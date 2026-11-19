import { Clock, Mail, MessageCircle } from "lucide-react";

const EMAIL = "support@crewingconnect.com";

const IconLink = ({ href, icon: Icon, label, color, testId }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    aria-label={label}
    title={label}
    data-testid={testId}
    className="w-14 h-14 rounded-full flex items-center justify-center border border-white/10 hover:scale-105 transition-transform"
    style={{ backgroundColor: `${color}26`, color }}
  >
    <Icon className="w-6 h-6" />
  </a>
);

export const ContactSupport = () => (
  <div className="rounded-2xl border border-white/10 bg-[#12131A] p-5" data-testid="contact-support-card">
    <h3 className="font-heading font-bold text-lg mb-1">Contact Support</h3>
    <p className="text-sm text-[#8A8F9E] mb-4">Questions or need help? Reach the CrewingConnect team directly.</p>
    <div className="flex items-center gap-4">
      <IconLink href="https://wa.me/917021486270" icon={MessageCircle} label="WhatsApp support" color="#25D366" testId="contact-support-whatsapp" />
      <IconLink href={`mailto:${EMAIL}`} icon={Mail} label="Email support" color="#3B9AC4" testId="contact-support-email" />
    </div>
    <p className="flex items-center gap-1.5 text-xs text-[#8A8F9E] mt-3" data-testid="contact-support-hours">
      <Clock className="w-3.5 h-3.5" /> We typically reply within 24 hours
    </p>
  </div>
);
