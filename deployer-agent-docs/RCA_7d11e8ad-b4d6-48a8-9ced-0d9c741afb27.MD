# Read-Only Env/Secret Report — crewconnect-20 (https://crewingconnect.com)

**Scope:** Read-only inspection. No changes, no redeploy.
**Active run inspected:** `7d11e8ad-b4d6-48a8-9ced-0d9c741afb27` (status=success, currently serving live traffic). Both custom domains (crewingconnect.com, www.crewingconnect.com) verified and attached.
**Method:** `list_secrets` with expected-value comparison. Secret VALUES are never returned; findings are from `is_empty` + `matches_expected` metadata (`metadata_available: true`, so readings are reliable).

## Findings

### APP_ENV
- present, non-empty
- `matches_expected: true` vs `"production"`
- **Confirmed = "production".** server.py's production branch is active: mock payment/boost/unlock shortcuts are blocked and the test OTP `123456` is disabled.

### OTP_TEST_MODE
- present, non-empty
- `matches_expected: false` vs `"true"` **and** `matches_expected: false` vs `"false"`
- The stored value is a non-empty string that is **neither literally `"true"` nor literally `"false"`** (comparison is exact/case-sensitive — could be `"False"`, `"FALSE"`, `"0"`, `"no"`, or trailing whitespace). Raw value cannot be read.
- Interpretation: if server.py only treats an exact lowercase `"true"` as enabled, test OTP is effectively OFF — but the literal value does not cleanly match either expected string and should be corrected to an exact `"false"` for clarity.

### RAZORPAY_KEY_ID
- `is_empty: true` — blank/unset in production.
- No value present, therefore **no `rzp_test_`/`rzp_live_` prefix exists to report.**

### RAZORPAY_KEY_SECRET
- `is_empty: true` — blank/unset in production.
- Razorpay is effectively unconfigured in production.

## Suggested actions (user-owned, via Deployment Panel → Secrets)
- APP_ENV: no action — correct.
- OTP_TEST_MODE: set to the exact string `"false"` (or `"true"` if test OTP is intended) to remove ambiguity.
- RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET: if live payments are expected on production, set the live `rzp_live_` keypair; currently both blank.
