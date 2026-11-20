import { useEffect, useState } from "react";
import { HelpCircle, Pencil } from "lucide-react";
import { ResendOtp } from "@/components/ResendOtp";

const WAIT = 30;

// "Didn't receive OTP?" — appears after 30s (or right away after a failed attempt),
// then offers Resend OTP (same number) or Change mobile number.
export const OtpHelp = ({ mobile, failed, onSent, onChangeNumber, testId = "otp-help" }) => {
  const [left, setLeft] = useState(WAIT);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  const sent = () => { setOpen(false); setLeft(WAIT); onSent?.(); };

  if (!open) {
    if (left > 0 && !failed) return null;
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#FF7A2E] hover:text-white transition-colors"
        data-testid={`${testId}-toggle`}
      >
        <HelpCircle className="w-4 h-4" /> Didn't receive OTP?
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-[#FF7A2E]/40 bg-black/40 px-3 py-2" data-testid={`${testId}-options`}>
      <ResendOtp mobile={mobile} failed onSent={sent} testId={`${testId}-resend`} />
      <button
        type="button"
        onClick={onChangeNumber}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2E] hover:text-white transition-colors"
        data-testid={`${testId}-change-number`}
      >
        <Pencil className="w-3.5 h-3.5" /> Change mobile number
      </button>
    </div>
  );
};
