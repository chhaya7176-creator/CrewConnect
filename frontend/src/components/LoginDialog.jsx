import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { requestOtp, verifyOtp, otpError } from "@/lib/otp";
import { useAuth } from "@/context/AuthContext";
import { PhoneField } from "@/components/PhoneField";
import { getRef } from "@/lib/referral";
import { ShieldCheck, Home } from "lucide-react";

import { OtpHelp } from "@/components/OtpHelp";
export const LoginDialog = ({ open, onOpenChange, onSuccess, initialMobile }) => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [stage, setStage] = useState("mobile");
  const [mobile, setMobile] = useState("");
  useEffect(() => {
    if (!open || !initialMobile) return;
    setStage("mobile");
    setMobile(initialMobile);
    const t = setTimeout(() => sendOtp(initialMobile), 0); // auto-send for "Log in instead"
    return () => clearTimeout(t);
  }, [open, initialMobile]); // eslint-disable-line react-hooks/exhaustive-deps
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [otpFailed, setOtpFailed] = useState(false);

  const sendOtp = async (num = mobile) => {
    setLoading(true);
    try {
      const data = await requestOtp(num);
      toast.success(data.demo_otp ? `OTP sent (demo): ${data.demo_otp}` : (data.message || "OTP sent"));
      setStage("otp");
    } catch (e) {
      toast.error(otpError(e, "Failed to send OTP"));
    } finally {
      setLoading(false);
    }
  };

  const goHome = () => {
    onOpenChange(false);
    setStage("mobile"); setMobile(""); setOtp(""); setOtpFailed(false);
    navigate("/");
  };
  const changeNumber = () => { setStage("mobile"); setOtp(""); setOtpFailed(false); };

  const reset = () => { setStage("mobile"); setMobile(""); setOtp(""); setOtpFailed(false); };

  const verify = async () => {
    setLoading(true);
    try {
      const data = await verifyOtp(mobile, otp, { ref: getRef() });
      login(data.token, data.user);
      toast.success("Logged in successfully");
      if (data.user?.is_admin) {
        onOpenChange(false);
        reset();
        onSuccess?.();
        navigate("/admin");
        return;
      }
      if (data.has_company_profile) {
        setStage("choice");
        return;
      }
      onOpenChange(false);
      reset();
      onSuccess?.();
      navigate("/dashboard");
    } catch (e) {
      setOtpFailed(true);
      toast.error(otpError(e, "Invalid OTP"));
    } finally {
      setLoading(false);
    }
  };

  const chooseNext = (path) => {
    onOpenChange(false);
    reset();
    onSuccess?.();
    navigate(path);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#12131A] border-white/10 text-[#F3F4F6]" data-testid="login-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading font-extrabold text-2xl">Welcome aboard</DialogTitle>
          <DialogDescription className="text-[#8A8F9E]">
            Log in with your mobile number to access your private dashboard.
          </DialogDescription>
        </DialogHeader>

        {stage === "choice" ? (
          <div className="space-y-3 pt-2" data-testid="login-company-choice">
            <p className="text-sm text-[#8A8F9E]">What would you like to do next?</p>
            <Button
              className="w-full bg-[#FF5A00] hover:bg-[#E04F00] rounded-full"
              onClick={() => chooseNext("/dashboard?view=provider")}
              data-testid="login-choice-dashboard-btn"
            >
              Go to Dashboard
            </Button>
            <Button
              variant="outline"
              className="w-full rounded-full border-white/20 bg-transparent text-white hover:bg-white/10"
              onClick={() => chooseNext("/?post=opening")}
              data-testid="login-choice-post-opening-btn"
            >
              Post a New Opening
            </Button>
          </div>
        ) : stage === "mobile" ? (
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label className="text-sm">Mobile number</Label>
              <PhoneField
                value={mobile}
                onChange={setMobile}
                onEnter={() => { if (mobile && mobile.length >= 8) sendOtp(); }}
                testId="login-phone"
              />
            </div>
            <Button
              className="w-full bg-[#FF5A00] hover:bg-[#E04F00] rounded-full"
              disabled={loading || mobile.length < 8}
              onClick={() => sendOtp()}
              data-testid="login-send-otp-btn"
            >
              {loading ? "Sending..." : "Send OTP"}
            </Button>
            <div id="msg91-captcha" data-testid="msg91-captcha" />
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label className="text-sm">Enter 6-digit OTP</Label>
              <div className="relative">
                <ShieldCheck className="w-4 h-4 absolute left-3 top-3 text-[#8A8F9E]" />
                <Input
                  className="bg-black/30 border-white/10 pl-9 font-data tracking-[0.5em] focus:ring-2 focus:ring-[#FF5A00]"
                  placeholder="123456"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  data-testid="login-otp-input"
                />
              </div>
            </div>
            <Button
              className="w-full bg-[#FF5A00] hover:bg-[#E04F00] rounded-full"
              disabled={loading || otp.length !== 6}
              onClick={verify}
              data-testid="login-verify-btn"
            >
              {loading ? "Verifying..." : "Verify & Login"}
            </Button>
            <div className="text-center">
              <OtpHelp mobile={mobile} failed={otpFailed} onSent={() => { setOtpFailed(false); setOtp(""); }} onChangeNumber={changeNumber} testId="login-otp-help" />
            </div>
          </div>
        )}
        <Button variant="outline" onClick={goHome} className="w-full rounded-full border-[#FF7A2E] text-[#FF7A2E] bg-transparent hover:bg-[#FF5A00] hover:text-white gap-2" data-testid="login-home-btn">
          <Home className="w-4 h-4" /> Back to Home
        </Button>
      </DialogContent>
    </Dialog>
  );
};
