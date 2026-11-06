import { api } from "@/lib/api";

const SCRIPT_URL = "https://verify.msg91.com/otp-provider.js";
let cfgPromise = null;
let widgetPromise = null;

const getCfg = () => {
  if (!cfgPromise) cfgPromise = api.get("/config").then((r) => r.data);
  return cfgPromise;
};

export const msg91Identifier = (m) => {
  const d = (m || "").replace(/\D/g, "");
  return d.length === 10 ? `91${d}` : d;
};

const loadWidget = (widgetId, tokenAuth) => {
  if (widgetPromise) return widgetPromise;
  if (!tokenAuth) return Promise.reject(new Error("Login is being set up. Please try again shortly."));
  widgetPromise = new Promise((resolve, reject) => {
    window.__msg91Config = {
      widgetId,
      tokenAuth,
      exposeMethods: true,
      captchaRenderId: "msg91-captcha",
      success: () => {},
      failure: () => {},
    };
    const s = document.createElement("script");
    s.src = SCRIPT_URL;
    s.async = true;
    s.onload = () => {
      try {
        window.initSendOTP(window.__msg91Config);
      } catch (e) {
        widgetPromise = null;
        return reject(new Error(`OTP service error: ${e?.message || e}`));
      }
      const start = Date.now();
      const wait = () => {
        if (typeof window.sendOtp === "function") return resolve();
        if (Date.now() - start > 8000) { widgetPromise = null; return reject(new Error("OTP service did not load")); }
        setTimeout(wait, 100);
      };
      wait();
    };
    s.onerror = () => { widgetPromise = null; reject(new Error("Could not load OTP service")); };
    document.body.appendChild(s);
  });
  return widgetPromise;
};

const errMsg = (e, fallback) =>
  e?.data?.error || e?.data?.errors || e?.data?.message || e?.message || e?.error || (typeof e === "string" ? e : fallback);

// Returns { message, demo_otp? }
export async function requestOtp(mobile) {
  const cfg = await getCfg();
  if (cfg.otp_mode !== "msg91_widget") {
    const r = await api.post("/auth/request-otp", { mobile });
    return r.data;
  }
  await loadWidget(cfg.msg91_widget_id, cfg.msg91_token_auth);
  await new Promise((resolve, reject) =>
    window.sendOtp(msg91Identifier(mobile), resolve, (e) => reject(new Error(errMsg(e, "Failed to send OTP")))));
  return { message: "OTP sent" };
}

// Returns the /auth/verify-otp response data ({ token, user })
export async function verifyOtp(mobile, otp, extra = {}) {
  const cfg = await getCfg();
  if (cfg.otp_mode !== "msg91_widget") {
    const r = await api.post("/auth/verify-otp", { mobile, otp, ...extra });
    return r.data;
  }
  await loadWidget(cfg.msg91_widget_id, cfg.msg91_token_auth);
  const data = await new Promise((resolve, reject) =>
    window.verifyOtp(otp, resolve, (e) => reject(new Error(errMsg(e, "Invalid OTP")))));
  const r = await api.post("/auth/verify-otp", { mobile, access_token: data?.message, ...extra });
  return r.data;
}

export const otpError = (e, fallback) => e?.response?.data?.detail || e?.message || fallback;
