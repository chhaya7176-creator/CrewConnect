import { useEffect, useState } from "react";
import { toast } from "sonner";
import { RotateCw } from "lucide-react";
import { resendOtp, otpError } from "@/lib/otp";

const WAIT = 30;

// "Resend OTP" link: available right away after a failed attempt, otherwise after 30s.
export const ResendOtp = ({ mobile, failed, onSent, testId = "resend-otp-btn" }) => {
  const [left, setLeft] = useState(WAIT);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const canSend = (failed || left <= 0) && !busy;

  const resend = async () => {
    setBusy(true);
    try {
      const data = await resendOtp(mobile);
      toast.success(data.demo_otp ? `OTP sent (demo): ${data.demo_otp}` : (data.message || "New OTP sent"));
      setLeft(WAIT);
      onSent?.();
    } catch (e) {
      toast.error(otpError(e, "Could not resend OTP"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={resend}
      disabled={!canSend}
      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF7A2E] hover:text-white disabled:text-[#8A8F9E] disabled:font-normal transition-colors"
      data-testid={testId}
    >
      <RotateCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
      {busy ? "Sending..." : canSend ? "Resend OTP" : `Resend OTP in ${left}s`}
    </button>
  );
};
