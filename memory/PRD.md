# Maritime Connect — PRD

## Original Problem Statement
WhatsApp + web platform connecting seafarer job seekers with shipping companies (job providers). Two conversational flows (seeker & provider) collecting maritime details, OTP verification, AI-generated brief profile for review/edit/submit, referral-based free visibility, monetization (Rs20 CV unlock, Rs100 profile boost, company branding), ongoing support/feedback, and private per-user dashboards with full search/match history.

## User Choices
- Interface: WhatsApp-style conversational chat (web-based simulation)
- OTP: Simulated (always `123456`, shown in toast/bot message)
- Payments: Mocked (Rs20 unlock, Rs100 boost)
- AI summary: Real, via Emergent LLM key
- Auth: Mobile + OTP login

## Architecture
- **Backend**: FastAPI + MongoDB (motor). JWT auth (mobile+OTP). Emergent object storage for documents. Emergent LLM (gpt-5.4) for AI summaries. All routes under `/api`.
- **Frontend**: React (CRA + craco), Tailwind, shadcn/ui, lucide-react, sonner. Dark "Tactical Oceanic" theme (Cabinet Grotesk / IBM Plex Sans / JetBrains Mono).

## User Personas
1. Seafarer job seeker — wants matches, wants to boost visibility, stores CV/COC/certificates, tracks availability.
2. Shipping company / crewing manager — posts requirements, browses matched candidates, unlocks full CVs.

## Core Requirements (static)
- Two-flow conversational onboarding with all mandatory fields + validation
- OTP verification, consent, AI brief profile review/edit/submit
- Referral link (share with 2 groups / 10 contacts) for free visibility
- Matching engine (rank, vessel, sea time, COC, US visa)
- Locked candidate contacts until Rs20 unlock; Rs100 profile boost
- Private dashboard per user: matches, documents, availability/movement, history, support

## Implemented (2026-06)
- Backend: /config, auth (request-otp, verify-otp, me), ai/summary, seeker/profile, provider/requirement, matches (with contact redaction), unlock-cv, boost-profile, documents (upload/list/download/delete), movement (log/history), feedback, dashboard. Auto-seeds 6 seeker CVs + 3 company requirements.
- Frontend: WhatsApp-style ChatFlow (both flows), Home landing, Login dialog, Dashboard with tabs (Matches, Documents, Availability, History, Support), boost, referral/WhatsApp share.
- Object storage document vault; movement timeline; feedback/support.
- Tested: 15/15 backend pass, 100% frontend E2E pass.

## Fixes (2026-06)
- **Merged visibility offer (BOTH screens)**: The seafarer share-or-pay is now ONE stacked box on the Matches gate AND the chat post-submit panel — "One-time Registration for Visibility" on top → "OR" → bold bright-green "Simply Share for Free — Share & Visibility" (RECOMMENDED) with WhatsApp share. Nudges sharing over paying. Verified via testing agent (iteration_9 gate, iteration_10 chat panel).
- **Landing background**: brighter sunlit aerial container-ship image (ship on right, open sea on left) + lightened overlay.
- **WhatsApp link country code**: `waLink` prepends `91` when a bare 10-digit number has no country code (fixed "number not on WhatsApp").
- **Free unlocks + paid tier**: first 10 crew unlocks FREE, then ₹49.
- **WhatsApp contact template**: prefilled Hi/CV-request/Regards message using company's own email + name.
- **Match Alerts**: WhatsApp opt-in toggle + new-match banner (simulated wa.me deep-link, no automated send).
- **Save Filters (companies)**: "Saved Searches" tab — save requirement, view matching crew newest-first with NEW tags + "N new" badge.
- **Smart phone input**: auto country/dial-code detection (ipapi.co, 2s abort → +91), renders immediately, E.164.
- **"Why matched" tags** + de-duplicated empty-match nudge.
- **Mobile normalization** (last-10-digit key) — one phone = one account.

## Fixes (2026-06)
- **Get Noticed Faster (₹499)** — seafarer premium upgrade (chat done-panel, Matches gate, Dashboard button). Unlock via ₹499 MOCK pay (Stripe claimable sandbox NOT available for India → mock now; wire Razorpay/Indian Stripe later) OR share to 2 WhatsApp groups / 20 contacts (prominent pulsing CTA, auto-unlocks at target). When unlocked: profile marked promoted (boosted) + shows "companies your profile was shared with" (matching companies). New confirmation on submit: "Your details are now live...". Endpoints: POST /get-noticed/pay, GET /promoted-companies, POST /referral/claim (2 groups OR 20 contacts). Component: `GetNoticedFaster.jsx`. Verified 100% (iteration_12).
- Removed the old registration fee from all seafarer-facing UI incl. homepage HOW-IT-WORKS copy. cfg-race guard on chat role buttons.
- **Merged visibility offer** (prior), brighter ship background, WhatsApp country-code fix, first-10-free-then-₹49 company unlocks, WhatsApp contact template.

## Fixes (2026-06) — Referral Sign-up Rewards + Progress Ring
- **Real referral tracking**: `?ref=<code>` is now captured on app load (`lib/referral.js` → `localStorage.mc_ref`) and sent with `verify-otp` (LoginDialog + ChatFlow). On a NEW user's first OTP verification, the sign-up is attributed to the referrer (`attribute_referral` matches seeker by `referral_code`). Referrer's `ref_signups` increments; at `SIGNUP_TARGET = 2` real sign-ups the ₹499 boost **auto-unlocks** (`ref_completed=True`, seekers `boosted=True`). Self-referral guarded. Click-based counting removed from the seafarer flow — only genuine sign-ups unlock.
- **Share Progress Ring** (`ShareProgressRing.jsx`): circular SVG ring in the "Get noticed faster" card showing `ref_signups / target` with nudges — "You're 1 sign-up away 🎉" at N-1, glow + "Target reached — boost unlocked! 🎉" at target. Card polls `/eligibility` every 8s + on window focus, so progress/unlock update live as referred users join.
- `/eligibility` now returns `ref_signups` + `signup_target`. Verified via curl (0→1→2 auto-unlock) and screenshots (ring at 1/2, desktop + mobile).

## Fixes (2026-06) — Twilio WhatsApp company alerts + Edit/correct submitted details
- **Real WhatsApp alerts (Twilio, DEMO mode)**: recipient = the COMPANY, message "A new matching {rank} is available on Smart Crewing." Only PAYING/ENGAGED companies get alerts (`company_is_paying`: unlocked ≥1 CV, a paid `cv_unlock`, or `subscribed`). Triggers: (A) a seafarer boosts (`/get-noticed/pay` or 2 referral signups) → alert matching paying companies; (B) a company unlocks a CV / posts/edits a requirement → alert it about matching boosted crew. Deduped per (company, seeker) in `wa_alerts`. Runs in DEMO (no send, no charge, rows stored `status='simulated'`) until `TWILIO_ACCOUNT_SID` + `TWILIO_AUTH_TOKEN` + (`TWILIO_WHATSAPP_FROM` or `TWILIO_MESSAGING_SERVICE_SID`) [+ `TWILIO_CONTENT_SID` for prod template] are set — then sends via Twilio automatically (`twilio==9.11.0`). WhatsApp number uses `to_e164()`; `mobile_key()` remains internal identity only. Company sees a "WhatsApp alerts sent to you" panel (DEMO badge) on the Matches tab. Endpoint: `GET /api/wa-alerts`.
- **Edit / correct submitted details**: `PUT /api/seeker/profile/{id}` and `PUT /api/provider/requirement/{id}` (ownership-enforced, 404 otherwise). Seeker edit preserves `boosted`. UI: "Edit" button on each My Posts card → `EditPostDialog` (pre-filled, role-aware, mobile locked). Verified 10/10 backend + frontend (iteration_14).

## Fixes (2026-06) — In-flow answer correction
- **"Correct last answer" in chat** (`ChatFlow.jsx`): a subtle link above the input lets users step back one question and re-answer if they picked a wrong value while filling. Removes the mistaken answer bubble + re-shows that question. Guarded so OTP/mobile verification is never undone (after OTP it won't re-enter auth steps). Complements the Review-step summary edit and the post-submit My Posts → Edit. Verified via screenshot (seeker rank → mobile → back → rank re-asked, answer cleared).

## Fixes (2026-06) — DPDP (India Digital Personal Data Protection Act) essentials
- **Privacy Policy + Grievance Officer**: `/privacy` page (`PrivacyPolicy.jsx`) with notice, purpose limitation, data-principal rights, retention, 18+ and grievance contact (from `GET /api/grievance` → gyanindramishra@gmail.com). Navbar "Privacy" link.
- **Consent notice**: chat consent step reworded to an itemised DPDP notice (purpose + withdrawal + privacy link); consent stamped on the user (`consent_given/at/version`) at profile/requirement submit.
- **Age 18+**: DOB captured right after OTP in the chat (`/me/dob`, server-side 18+ gate → 403 if under-18).
- **Right to access**: `GET /api/me/export` → downloadable JSON (Dashboard → Support → Privacy & Data → "Download my data").
- **Right to erasure**: `POST /api/me/request-deletion` flags user+seekers+providers+documents `deletion_requested=true`; `ACTIVE_FILTER` excludes them from ALL public listings (matches, browse, saved-search, promoted-companies, WA-alert scans). Records are NOT hard-deleted — visible only to admin under `GET /api/admin/deletion-requests` ("Requested for deletion under DPDP" folder; admin console has a Deletion Requests view + stat).
- Verified via curl (18+ gate, export, deletion hides from browse, admin folder) + screenshots (privacy page desktop/mobile, DataRights, in-chat DOB step). No changes cost data; WhatsApp still demo mode.

## Fixes (2026-06) — Company (job-giver) flow overhaul + Razorpay
- **Unlock pricing:** first **5 matched CVs free**, then **₹29** per profile (removed the old 10-free/₹49 tier). Subscribed companies unlock free. `/unlock-cv` returns `needs_payment` when a ₹29 charge is due; client runs payment then `/pay/verify` completes it.
- **Razorpay/UPI payments** (`lib/pay.js` + `/pay/create-order`, `/pay/verify`) with **mock fallback** when `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` absent (order ids `order_mock_*`, auto-verify). HMAC signature verified in real mode.
- **Annual plan ₹1,99,000/yr** (`CompanyPlan.jsx` + `/company/status`, `/pay/verify subscription`): unlimited free unlocks + 20 Standard-CV PDF downloads/day (`/cv/{id}/download`, `build_seeker_cv_pdf`, reportlab) + home-page banner (`/company/banner`, `/banners`, `HomeBanners.jsx`). `is_subscribed()` checks 365-day expiry.
- **Company requirement fields:** `vessel_name`, `port`, `audits[]` (ISPS/Internal/External/SIRE/RightShip) added to `ProviderRequirement`, captured/edited in `EditPostDialog`, and shown to seekers via `provider_card`.
- Contact (name/mobile/email) stays locked until unlocked. Verified: testing_agent iteration_15 (backend 8/8 after provider_card fix, frontend flows green) + curl.

## Fixes (2026-06) — Audit reminders, GST invoice, visibility, in-flow correction
- **Audit reminders** (`.emergent/crons.yml` daily → `POST /api/cron/audit-reminders`, Bearer `WEBHOOK_CRON_SECRET`): nudges a company **3/2/1 weeks** before each scheduled vessel audit (ISPS/SIRE/RightShip/Internal/External/etc.), deduped in `audit_reminders`, WhatsApp+email **mocked**. Audits are added/edited at **Dashboard → My Posts → Edit → "Upcoming audits"** and now shown on the post card + to matching seekers (provider_card).
- **GST invoice**: on ₹1,99,000 subscription verify, a GST invoice (18% split, base+gst) is generated, stored (`invoices`), mock-emailed, and returned; `GET /api/invoices` lists them.
- **Visibility (#3/#4)**: home "New here?/Already registered?" pills are solid orange + white text; chat quick-option buttons (Yes/No/Must have/Preferred/Mandatory/Immediate/Custom date) are solid blue + white; Skip button is a visible outline.
- **In-flow correction (#5)**: the Review step shows tappable chips for every answer — tap to jump back and fix any field, then return to the summary. Mobile & Email stay locked after OTP. (Plus the existing "↩ Correct last answer" and post-submit My Posts → Edit.)
- Verified: cron auth 401/200 + fires at 21d + dedup; GST invoice split; solid pills screenshot.

## Change (2026-09) — Audits REMOVED, Crew Planner ADDED
- **Audits removed entirely** per user: dropped `audits` from `ProviderRequirement` + `provider_card`, deleted `/api/cron/audit-reminders` + `_days_until`, emptied `.emergent/crons.yml` (`crons: []`), removed audit UI from `EditPostDialog.jsx` and the audit chips in Dashboard `MyPosts`. No audit alerts/reminders anywhere.
- **Crew Planner** (new company-only dashboard tab): plan crew changes. Stored in `crew_needs` collection.
  - API: `POST /api/crew-needs`, `GET /api/crew-needs`, `DELETE /api/crew-needs/{id}` (auth-scoped per company).
  - Fields: vessel_name, ranks[] (multi-select from config ranks), by_date (dd/mm/yyyy), port, note.
  - UI (`CrewPlanner.jsx`): pulsing "Add Crew Requirement" CTA, crew-change **calendar** (due dates highlighted), **vessel-wise timeline**, **color-coded reminder log** — >30d green (steady), 15–30d yellow (slow pulse), 7–14d orange (medium pulse), <7d red (fast pulse). Pulse CSS in `index.css`.
  - Verified: curl CRUD (create×3/list/delete) + screenshots at 1920 (tab, calendar+timeline, no overflow).

## Change (2026-09) — RPSL number field (company posting)
- Company requirement ChatFlow now captures a **mandatory RPSL number** step placed after the mobile step and before OTP; OTP request moved so it fires only after RPSL is entered (`requestOtp` helper). Added `rpsl_number` to `ProviderRequirement` model (persisted). Added to review-recap chips. No verification yet (deferred per user). Verified via playwright: RPSL prompt shows after mobile, OTP only after RPSL.

## Change (2026-09) — Crew Planner gating + billing emphasis
- Crew Planner is now part of the Annual Plan but **free for 30 days from first login** (`user.created_at` + 30d) for every company tier (per-CV ₹29 or annual). Backend: `crew_planner_access(user_id)` helper (`CREW_PLANNER_TRIAL_DAYS=30`), exposed in `GET /api/company/status` as `crew_planner` `{access, via, trial_days_left, trial_ends}`; `POST /api/crew-needs` returns 403 when trial ended & not subscribed.
- Frontend: Crew Planner dashboard tab is orange + pulsing (highlighted). CrewPlanner shows a trial banner (days left), a subscribed banner, or a locked gate with a Subscribe CTA; Add button disabled when locked. Verified: 403 expired / 200 fresh via curl + screenshots.
- CompanyPlan card re-emphasised: bold hero "Just ₹29 per CV / contact" + "first 5 free"; annual plan downplayed to a small orange button "Annual plan · ₹1,99,000/yr"; removed "Unlimited contact unlocks" line.

## Change (2026-10) — RPSL verification + auto-fill (company posting)
- Parsed the 5 DG Shipping PDFs (approved/valid list) into `/app/backend/data/rpsl_registry.json` (**437 entries**: license → company). Parser: pymupdf text + regex on license tokens, name cleanup.
- Backend: loads registry at startup into `RPSL_LOOKUP` (primary + alt keys so users can type with/without the `RPSL` prefix and any `-`/`/` spacing). Endpoint `GET /api/rpsl/verify?number=...` → `{found, company_name, license}`. Normalisation strips non-alphanumerics, uppercases.
- ChatFlow (company): the mandatory RPSL step now **verifies** on entry. Not found → blocked with an error (cannot proceed). Found → auto-fills & locks `company_name`, shows "✅ RPSL verified — <Company>", removes the later company-name question, then requests OTP. `company_name`/`rpsl_number` removed from editable review chips (registry-authoritative).
- NOTE: dataset is the 437-row approved list the user supplied (DataTables showed 538 valid total) — numbers outside this file are rejected. Refresh by re-parsing an updated export into `rpsl_registry.json`.
- Verified: curl (exact/alt/slash/invalid) + full playwright flow (invalid rejected, valid verified + auto-fill, company-name step skipped).

## Change (2026-10) — RPSL-valid gate (Yes/No) + Non-RPSL label
- Company posting flow asks **"Are you an RPSL-valid company?"** (dropdown Yes/No) right after mobile, before the RPSL number step. **Yes** → existing RPSL verify + auto-fill. **No** → RPSL number step removed, proceeds to OTP, company name asked normally; record flagged `is_rpsl=false`.
- Backend: `is_rpsl` (default True) on `ProviderRequirement`; exposed in `provider_card` → seeker matches/near/browse all carry it.
- Frontend: seafarer-facing vacancy cards (Matches + NearMatches) show an amber **"Non-RPSL Company"** badge when `is_rpsl === false`. `requestOtp(curFlow, curIdx, mobile)` refactored to support the inserted gate step.
- Verified: curl (is_rpsl=false stored, no rpsl_number) + playwright (No path note/skip/OTP/company-name; seeker badge visible).

## Change (2026-10) — Hero image refresh + RPSL correction on edit
- Home hero: swapped `SEA_BG` to a crisp high-res aerial container-ship photo (Unsplash, w=2400, q=90) and lightened the overlay gradient (bottom 0.72→0.50, mid 0.26→0.12, top 0.06→0.02) so the ship is much more visible. Verified desktop + mobile (390px, no overflow).
- RPSL correction: `EditPostDialog` now shows an editable **RPSL number** field for RPSL companies (company name shown read-only, verified-from-RPSL); Non-RPSL companies keep an editable company-name field. `PUT /api/provider/requirement/{id}` re-verifies the RPSL on save — valid → refreshes `company_name` + canonical `rpsl_number`; invalid → 400. Verified via curl (valid correction updates company, invalid rejected) .

## Change (2026-10) — Match % ranking (all postings) + clickable banners
- **Match %**: new equal-weight scoring across 6 criteria (Rank, Vessel, Sea time, COC, US visa, Availability) → `match_score()` in server.py. `/matches` and `/browse` now return **ALL** counterparty postings (not just exact), each with `match_pct`, sorted descending. Frontend shows a colour-coded "X% Match" badge (green ≥80, yellow ≥50, grey <50) on every crew & company card. `near_matches` retired (empty).
- **Clickable banners**: `/banners` now returns `company_id` (the provider's user_id). Home banners are buttons → navigate to `/dashboard?company=<id>`. Dashboard reads `?company=` → opens "All Vacancies" tab filtered to that company via `/browse?company=<id>`; seeker view shows a "Showing postings by <name>" banner with a "Show all" clear button.
- Verified via curl: /matches 91 postings sorted desc (100,83…), /browse has match_pct, /browse?company filters to 1 (Neptune Shipping), banners carry company_id; screenshot confirms badges render. (Self-tested; testing_agent skipped per user's cost sensitivity.)

## Change (2026-06) — Twilio WhatsApp ready
- Company match alerts + feedback alert to +919322225926 use Twilio WhatsApp once TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM (+ TWILIO_CONTENT_SID template for company alerts) are set. Sender auto-prefixed with "whatsapp:". Keys NOT added (user skipped) → still DEMO.

## Change (2026-06) — Home promo lines, thicker role boxes, RPSL manual entry
- Home: bold 3-line promo box above sponsored banners (sponsored banners kept). Role boxes border-4 + stronger pulse.
- RPSL: lookup miss → manual entry, format ^[A-Z]{3}-\d+$ (manual only; DG numbers like RPSL-MUM-162077 still auto-verify). Company name step always shown (pre-filled + editable when lookup finds it). Not tested by testing agent (user request). Not deployed.

## Change (2026-06) — "Others" custom rank
- RankSelect: picking "Others" shows a free-text rank input (max 15 chars, live counter); chat uses an OK button (confirmCustom). Bulk endpoint accepts custom ranks ≤15 chars. Self-checked via curl only (user: no testing agent). Not deployed.

## Change (2026-06) — Ranks +2, Resend via widget sendOtp
- RANKS now 44: "First Engineer" after Chief Engineer, "Assistant Electrical Engineer" after ETO.
- resendOtp now calls window.sendOtp (fresh MSG91 request) instead of retryOtp('11'). NOT tested (user said no testing agent).

## Change (2026-06) — Resend OTP + verify retry
- lib/otp.js caches MSG91 access token per mobile (retry never re-submits OTP → fixes "otp already verified"); `resendOtp` uses window.retryOtp("11") (SMS). Backend verifyAccessToken retries 3x on timeout/network errors (root cause seen in logs: ConnectTimeout).
- `ResendOtp.jsx` in chat OTP step + Login popup: enabled immediately after a failed verify, else after 30s.
- Submit always tappable: if a row is incomplete, toast lists missing fields per requirement + red "Missing: …" line under the row (user's live screenshot had COC empty). Not tested (user asked no testing agent). Not deployed.
- Finished rows fold into a one-line summary on Add Another / Duplicate (Edit / Duplicate / Remove kept). iteration_26 PASS.
- Multi-req form guiding text bold orange. iteration_25 PASS. Not deployed.

## Change (2026-06) — Company multi-requirement form
- Provider chat: sea_time, sea_time_priority, COC, US visa → mobile → RPSL → OTP → consent → company → email → `MultiRequirementForm` (rows: RankSelect, VesselTypeSelect, Joining Immediate/Custom date; Add Another / Remove; submit all). No rank/vessel pre-OTP, no review step.
- `POST /api/provider/requirements/bulk` → one providers doc per row (template summary), all rows validated (400 on incomplete / bad date).
- Update: sea time, sea-time priority, COC (CocMultiSelect) and US visa are now PER ROW; company chat starts at mobile. Duplicate row button (copies all but rank). Bulk endpoint validates every option against config lists. iteration_23/24 PASS.
- availability_priority removed everywhere (model, UI, API, $unset in DB). Sea-time priority kept. iteration_22 PASS + fixes (back button hidden on form, strict row validation). Not deployed.

## Change (2026-06) — Grouped vessel types + login routing
- VESSEL_TYPE_GROUPS (4 groups, 26 types) in /config (`vessel_type_groups`, flat `vessel_types`). `VesselTypeSelect.jsx` grouped dropdown in chat + Edit post (company has "Any"); Crew Planner uses optgroups.
- LEGACY_VESSEL_MAP startup migration (seekers, providers, crew_needs, crew_need_alerts, saved_searches.criteria); seed data updated.
- LoginDialog: always → /dashboard after OTP. Chatbot: finish + save submission, then /dashboard + confirmation. iteration_21 PASS. Not deployed.

## Change (2026-06) — Returning users skip onboarding
- /auth/verify-otp returns `has_profile` (any seekers/providers doc for user); role not overwritten if profile exists. ChatFlow + LoginDialog navigate to /dashboard when has_profile. iteration_19 PASS. Not deployed.
- ChatFlow (2026-06 update): returning users are NOT redirected at OTP; flow continues, submission saved, then /dashboard + toast "Your requirement/profile was submitted successfully". LoginDialog still redirects immediately. iteration_20 PASS. user's mobile bubble above the bot's mobile prompt.

## Change (2026-06) — Legacy rank mapping + rank search
- LEGACY_RANK_MAP startup migration: Captain / Master→Master (Captain), Electrical Officer (ETO)→Electro-Technical Officer (ETO), Oiler→Motorman / Oiler across seekers, providers, crew_needs.ranks, crew_need_alerts, parsed_cvs ranks. Seed data updated.
- `RankSelect.jsx` (type-to-filter, substring match) used for chat rank step + Edit post rank; Crew Planner chips get search input. iteration_18 PASS. Not deployed.

## Change (2026-06) — 42-rank list
- RANKS (server.py) replaced with user's 42 ranks in exact order (Master (Captain) … Others); used by crew profile + company job-post dropdowns via /api/config. Crew Planner = RANKS + non-duplicate extras (44). Verified in preview. Not deployed.

## Change (2026-06) — MSG91 OTP Widget only (current)
- SendOTP (/api/v5/otp) + MSG91_OTP_TEMPLATE_ID REMOVED. Frontend `lib/otp.js` loads https://verify.msg91.com/otp-provider.js (initSendOTP, exposeMethods, captchaRenderId msg91-captcha) → window.sendOtp('91XXXXXXXXXX') / window.verifyOtp(otp) → access token → POST /api/auth/verify-otp {mobile, access_token}. Backend verifies via POST /api/v5/widget/verifyAccessToken {authkey, access-token} and checks identifier matches.
- /api/config: otp_mode (test|msg91_widget|server), msg91_widget_id, msg91_token_auth (MSG91_WIDGET_TOKEN).
- iteration_17: widget initializes with token ✅; MSG91 sendOtp → 400 {"error":"Widget Not Found !"}, getWidgetProcess → "Invalid Widget Id". Stored MSG91_WIDGET_ID is 22 hex chars (MSG91 IDs usually 24) → likely truncated/wrong account. Code OK; needs correct widget ID. frontend widget FAILS with "Token is missing!" until MSG91_WIDGET_TOKEN (widget tokenAuth) is set — REQUIRED by MSG91.

## Change (2026-06) — MSG91 OTP API (SMS), test mode
- WhatsApp OTP approach dropped. `OTP_TEST_MODE=true` (backend env) → 123456 always works, no SMS sent.
- Test mode off + `MSG91_AUTH_KEY` set → MSG91 `POST /api/v5/otp` (MSG91 generates OTP; `template_id` sent only if `MSG91_OTP_TEMPLATE_ID` exists) + `GET /api/v5/otp/verify`. Else Twilio Verify (prod) / demo (dev).
- 2026-06: Widget API failed (MSG91 400 "Widget Not Found !"). SWITCHED to SendOTP API: POST /api/v5/otp (mobile=91XXXXXXXXXX, otp_length=6, template_id optional) + GET /api/v5/otp/verify. Verified in preview: MSG91 200 type=success; wrong OTP → "OTP not match". Logs: "Calling MSG91 ..." / "MSG91 Response: ...". Redeploy dispatched.: `POST /api/v5/widget/sendOtp {widgetId, identifier:91XXXXXXXXXX}` → reqId stored in `otps.msg91_req_id`; `POST /api/v5/widget/verifyOtp {widgetId, reqId, otp}`. Header `authkey`. `MSG91_WIDGET_ID=SecureOTPWidgetKVB5` in backend/.env. Not tested per user. (2026-06, loaded by backend). OTP_TEST_MODE secret exists (true). MSG91 may require a template for Indian numbers (DLT) — unverified.

## Change (2026-06) — Brand lockup + WhatsApp share card
- Navbar & Home hero: anchor + centred CrewingConnect / Smart Crewing (blue #3B9AC4) / teal pill "CREW · MATCH · SAIL" (#3AAFA9), per user's image.
- `public/og-card.png` (1200x630, cropped from user's upload) + og:/twitter: meta in index.html using `%REACT_APP_BACKEND_URL%/og-card.png` → WhatsApp link preview for referral links.

## Change (2026-06) — Rebrand to CrewingConnect
- All "Smart Crewing" text → "CrewingConnect" (UI, WhatsApp texts, Razorpay name, CV PDFs, backend messages, page title). Navbar + Home hero: CrewingConnect / Smart Crewing (tagline) / Crew · Match · Sail.

## Change (2026-06) — Free-month countdown + admin strikethrough toggle
- `FreeLaunchCountdown.jsx` on company dashboard + days-left badge on CompanyPlan card ("N days left in your free month"). After expiry: "Your free month has ended" + "Upgrade — contact us" (WhatsApp +919322225926, no payment).
- `/company/status` adds `free_launch_days_left`, `free_launch_ended`.
- Company price now ~~₹9,999/month~~. Admin toggle (AdminPage) → `POST /api/admin/pricing {strike_prices}`; `/config.strike_prices` drives strikethrough on ₹9,999, ₹499, ₹29 via `lib/pricing.js`. Not tested per user.

## Change (2026-06) — Crew-card unlock: Get Started Free
- Matches.jsx: companies that haven't claimed the free month see ~~₹29~~ (large, red strike) + "Get Started Free" on every crew card → claims `/company/free-launch`. Not tested per user.

## Change (2026-06) — Launch pricing (no payments)
- Company card (CompanyPlan.jsx): ~~₹4,999/month~~ + "FREE for 1 month — Limited Launch Offer" + "Get Started Free" → `POST /api/company/free-launch` (one-time; sets subscribed + 30-day expiry + `free_launch`; 10 CV downloads/day, contact unlocks included, no banner). Annual-plan pay buttons removed (CompanyPlan + CrewPlanner).
- Crew: ₹499 boost shows ~~₹499~~ "FREE during launch"; tapping scrolls to the WhatsApp share section (now the hero, top of card). No payment screen. Not tested per user.

## Change (2026-06) — ₹499 Boost via Razorpay + production gates
- ₹499 "Get noticed faster" now uses `payFor("get_noticed")` → `/pay/create-order` + `/pay/verify` (Razorpay; mock in dev only). Boost applied in `_apply_get_noticed()`.
- Legacy mock endpoints `/boost-profile`, `/referral/claim`, `/register/pay`, `/get-noticed/pay` return 403 when APP_ENV=production.
- Card text now says "WhatsApp of companies" (email removed). Not tested per user request.

## Known / Backlog
- ₹499 boost needs RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET to take real payments (mock in preview).
- Real automated WhatsApp/email outbound to companies needs WhatsApp Business API + Resend — currently SIMULATED (shows matching companies).
- Dead `EligibilityGate` code remains in Matches.jsx (not rendered) — safe to delete later.

## Backlog / Remaining
- P1: Real SMS OTP (Twilio) and real payments (Stripe/Razorpay) for production
- P1: Real WhatsApp Business API integration (Meta/Twilio)
- P2: Company branding/advertising paid placements (mentioned in monetization #4)
- P2: Email/push notifications on new match
- P2: Filter out seed data in production; admin console

## 2026-06 update
- Homepage promo lines centred, blue (#4DA3FF); TEST_ sponsored banners hidden on homepage (record kept in DB)
- Requirement form: Acceptable COC defaults to ["Any"] on new rows
- OTP_TEST_MODE (123456) now forced off when APP_ENV=production (server.py)
- RPSL chat input auto-uppercases and inserts hyphen after 3rd char (ChatFlow.jsx)

## 2026-11 Crew Availability Check (MVP built, WhatsApp SIMULATED until MSG91 WhatsApp configured)
- backend/availability.py: 30-day cycle from seeker created_at (existing crew wait for next mark), queue `avail_queue`
  (1 send / 3 min global gate, retry +10 min, max 3 retries), cron `.emergent/crons.yml` every 15 min -> /api/cron/availability
  (runner lease ~14 min sends up to 5), admin manual trigger kicks runner.
- Public /availability?token= page (no login): On Board/At Home + Immediately/Custom Date; updates seeker.availability + user current_status.
- Token 30-day expiry, renewed when queued. Personal poster /api/availability/poster/{token}.jpg overlays seafarer QR on poster.
- Admin "Crew Availability" tab: table, status/rank filters, select + send request, poster upload (object storage).
- Env needed for live sends: MSG91_WA_NUMBER, MSG91_WA_TEMPLATE, MSG91_WA_TEMPLATE_LANG (opt), PUBLIC_APP_URL (opt), WEBHOOK_CRON_SECRET.
- 2026-11: WhatsApp replaced by MSG91 SMS (Flow API, vars first_name/link) + MSG91 Email (template vars first_name/poster_image_url/link,
  HTML in /app/memory/availability_email_template.html). Per-channel retry (only failed channel resent; no email -> skipped).
  /availability page shows personal poster on top. Env for live: MSG91_AVAIL_SMS_TEMPLATE_ID, MSG91_AVAIL_EMAIL_TEMPLATE_ID,
  MSG91_EMAIL_DOMAIN, MSG91_EMAIL_FROM, MSG91_EMAIL_FROM_NAME (opt). Both SIMULATED until set.
- 2026-11: Dashboard "Support" tab renamed "Contact Support" (blinking label), ContactSupport card (support@crewingconnect.com, WhatsApp +91 7021486270) above feedback/privacy; Home button in Navbar + availability page header.
- 2026-11: Feedback form also emails support@crewingconnect.com (Emergent managed email, backend/support_email.py, feedback.email_status). Home WhatsApp bubble (wa.me/917021486270). Contact Support "reply within 24 hours" note. Availability reminder: 1 per check, 7 days after check if no reply, same link extended; reminder send resets cycle anchor (avail_anchor). Reminder env: MSG91_AVAIL_REMINDER_SMS_TEMPLATE_ID / MSG91_AVAIL_REMINDER_EMAIL_TEMPLATE_ID (simulated until set).
- 2026-11: MultiRequirementForm sequential lock: Rank > Vessel > Sea time > Mandatory/Preferred > COC > US Visa > Joining date; locked fields dimmed, tap shows amber hint.
- 2026-11: /api/provider/match-count (real non-seed seekers) + live MatchCount in MultiRequirementForm after Rank+Vessel. EditPostDialog progressive disclosure (seeker & company): fields appear only after previous filled; Review disabled until complete.
- 2026-11: Dashboard role separation: seafarer view shows Profile completion/Documents/Availability status/Available to join stats, no CompanyPlan/FreeLaunch/CV unlocks/company payments/requirements; dual accounts get Seafarer/Company view switch (default user.role or company); /matches & /browse accept ?view=seeker|provider.
- 2026-11: Seafarers ALWAYS see matching company name/contact free (no lock/pay/share gate); removed /register/pay + EligibilityGate; boost mock amount 499. ₹499 boost (GetNoticedFaster, /eligibility) unchanged. Company-side CV unlock untouched.
- 2026-11: Seafarer vacancy WhatsApp prefilled "Hi, I found your vacancy on CrewingConnect. I am [Name], [Rank]. Please connect with me on CrewingConnect: [site]" (no number shown); /browse returns profile. ContactSupport icons only (WhatsApp, email).
- 2026-11: Seafarer dashboard CampaignBanner (WhatsApp share, POST /api/campaign/shared sets users.campaign_shared, hidden permanently after). ₹499 Boost hidden via SHOW_BOOST=false in GetNoticedFaster.jsx (dashboard button, Matches, chat done panel).
- 2026-11: Share banner reworded to "Become a Founding Crew Member" (first 500, perks); permanent ImportantInfo section below it on seafarer dashboard.
- 2026-11: Founding Crew banner top line + second WhatsApp share button (same logic).
- 2026-11: Founding Crew banner always visible; removed /api/campaign/shared + campaign_shared flag.
- 2026-11: Preview-only OTP bypass: _is_preview() (Host *.preview.emergentcf.cloud AND X-Forwarded-Host *.preview.emergentagent.com) -> /config otp_mode=test, any OTP accepted, hint 123456. Chat "Back to Home" button; Login btn disabled during registration; LoginDialog Back to Home + change number; review screen orange text; PhoneField India default, 10-digit cap.
- 2026-11: Navbar Home hidden during chat registration; PhoneField rewritten (country select IN default + digits-only input hard-capped 10); post-registration routes to /dashboard?view=seeker|provider (Dashboard honours ?view).
- 2026-11: OtpHelp ("Didn't receive OTP?" after 30s -> Resend / Change mobile number) in chat (both roles) + LoginDialog.
- 2026-11: Chat order now mobile -> OTP first for both roles (seeker rank moved after OTP; provider RPSL after OTP). Change mobile number re-asks only the number, keeps answers, sends fresh OTP.
- 2026-11: ContactSupport shows WhatsApp icon only (email icon removed).
- 2026-11: AI (profile summary + CV reading) now via llm_send(): user GEMINI_API_KEY with gemini-3.8-flash, fallback Emergent key (openai gpt-5.4) + email alert to SUPPORT_EMAIL (max every 6h, settings.gemini_alert). Emergent key still required for object storage. At setup Gemini 3.8 Flash returned 503 high demand -> fallback worked.

## 2026-11 Security hardening (server.py only, untested per user)
- C1 /pay/verify uses saved order type/seeker_id, rejects replay (atomic status claim)
- C2 _is_preview requires not IS_PRODUCTION
- C3 MSG91 token must return matching >=10 digit number
- C4 OTP limits: 5 requests/10min per number (otp_requests), 5 failed verifies then OTP invalidated (otp_attempts)
- Backlog: M1-M5 from security review (company contacts scraping, unlock abuse, unauth /ai/summary, token in URL, upload allow-list)

## 2026-11 Batch: CV timeout, summary auth, preview mode, Gemini usage report (untested per user)
- llm_send gemini_timeout; CV parse uses 45s Gemini timeout then Emergent fallback
- /api/ai/summary requires login
- Non-production (APP_ENV!=production): fixed OTP 123456, MSG91 never called; Razorpay only with rzp_test_ keys else mock. Removed host-based _is_preview
- GET /api/admin/ai-usage parses CV_PROCESSED lines from /var/log/supervisor/backend*.log (30 days); Admin panel tab "Gemini Usage" (AiUsageReport.jsx)
- NOTE: preview APP_ENV test slot currently = production; must be set to development for preview mode

## 2026-11 Batch: payments counting, doc links, M1, M2, M5 (untested per user)
- _do_unlock no longer inserts duplicate payment; dashboard/export/company_is_paying ignore status=created orders
- /documents/{id}/download: 403 for non-owner (404 if missing); /cv/{id}/pdf owner or admin only
- /browse & /matches: no seafarer profile -> empty + needs_profile
- /unlock-cv and create-order cv_unlock: company (provider profile) only
- /documents upload: allow pdf,jpg,jpeg,png,docx + magic-byte check; content type set by server

## 2026-11 Duplicate seafarer block + company login choice (untested)
- GET /api/seeker/registration-check; POST /seeker/profile 409 if mobile/email on any seeker/provider profile
- ChatFlow: seafarer blocked right after OTP (not logged in) and at email step
- verify-otp returns has_company_profile; LoginDialog shows Go to Dashboard / Post a New Opening; /?post=opening jumps ChatFlow to requirement form prefilled from latest requirement
- One-number-one-role: create_provider also 409s if mobile/email on any seafarer profile or another company's profile (own company profiles allowed for new openings)
- Company duplicate check moved to right after OTP and at email step (registration-check?role=provider); "Log in instead" button under duplicate error in ChatFlow opens LoginDialog
- Chat OTP for existing account = login: seafarer -> /dashboard?view=seeker, company -> in-chat Go to Dashboard / Post a New Opening. Log in instead only for numbers on another account profile or duplicate email
- Company matches (/matches provider view, /browse company view): hard filter rank + vessel (Any vessel accepts all) via passes_hard_filters
- Admin mobiles: db.settings key admin_mobiles overrides ADMIN_MOBILES env (last-10-digit compare); GET/PUT /api/admin/admin-mobile; Admin panel tab "Admin Access" (AdminMobileSetting.jsx). Requested ADMIN_MOBILES secret -> 9594274974
- Admin "Danger Zone" tab (DataWipe.jsx) -> POST /api/admin/wipe-data {confirm:"DELETE ALL DATA"}: deletes all docs in all collections (keeps settings.admin_mobiles) + strips CV_PROCESSED log lines. Kept permanently per user. Preview admin set to 9594274974 via settings override
- Admin number: verify-otp skips profile/role handling; create_seeker/create_provider 403 for admin; LoginDialog/ChatFlow route admin to /admin; Dashboard redirects admin to /admin; Navbar hides Dashboard for admin
- Homepage ?role=seafarer / ?role=company shows only that option (ChatFlow roleBoxes). Admin Access tab toggle "Show Company Registration" -> PUT /api/admin/company-registration, exposed via /config company_registration_enabled (hides company option regardless of URL)
- Admin Access: "Show Seafarer Registration" toggle (PUT /api/admin/seafarer-registration, config seafarer_registration_enabled). Role links never show the other role; if allowed option is off -> "New registrations are paused" + Log in
- CV models: GEMINI_MODEL="gemini-3.8-flash" (2.0/2.5 flash retired, 404), fallback "gpt-4o" via Emergent key (verified with test calls)
