# Changelog

All notable changes to Verifind are recorded here.
Format: `[Date] — Change description (Author)`

Lead: rraammsseeyy (Zitopy Tech)
Junior Dev: zimaofficial-web

---

## 2026-12-28 — Patch Critical Security Alerts (`vite`, `proxy-addr`, `cross-spawn`)

### Security
- **Upgraded `vite` (`^6.4.2` → `^6.4.6`)** (`frontend/package.json`, `frontend/package-lock.json`) to patch `GHSA-p4f5-76q4-ffq7` / `CVE-2026-140097` (Dependabot #73 — network-exposed dev server RCE).
- **Updated `proxy-addr` (`2.0.7` → `2.0.8`)** (`backend/package-lock.json`) to patch `GHSA-jqcg-44mw-7w3h` / `CVE-2026-90711` (Dependabot #53 — IP spoofing via malformed IPv4-mapped IPv6 trust subnets).
- **Updated `cross-spawn` (`7.0.6` → `7.1.2`)** (`backend/package-lock.json`) to patch `GHSA-ghv9-86vm-4v8m` (critical) and `GHSA-m6qr-m48x-3xhh` (high) — Windows batch/argument injection.
- **Verified**: `frontend` `tsc --noEmit && vite build` passed (`vite v6.4.6`); `backend` Jest suite passed (`4/4` suites, `31/31` tests); `0` critical advisories remaining in `npm audit`.

(rraammsseeyy / Antigravity)

---

## 2026-12-14 — Property Request Portal & Approval Workflow

### Added
- **Admin approval workflow for tenant property requests** (`backend/server.js`, `backend/prisma/schema.prisma`, `backend/prisma/schema.postgresql.prisma`):
  - New `TenantRequest` submissions now default to `status: 'pending'` (with `adminNote`, `reviewedBy`, and `reviewedAt` fields via migration `20261214000000_tenant_request_approval_workflow`).
  - Added admin endpoints `GET /api/admin/requests` and `PUT /api/admin/requests/:id/review` (`approve` / `reject`).
  - `GET /api/requests` now restricts agent access to KYC-verified agents (`isKycVerified: true`), returns only `approved` requests, and strips `tenantEmail` before returning to agents.
- **Shared Property Requests Portal UI** (`frontend/components/PropertyRequestsPanel.tsx`, `frontend/pages/PropertyRequests.tsx`, `frontend/App.tsx`):
  - Added dedicated `/requests` route (`admin` & `agent`) plus **Property Requests** tabs and header links in both `AdminDashboard.tsx` (with Pending Requests stat card & badge) and `AgentDashboard.tsx`.
  - Updated tenant submission confirmation copy in `Dashboard.tsx` to reflect pending admin review.
- **Tests**: Expanded `backend/__tests__/requests.test.js` covering pending routing, unverified-agent `403` gating, `tenantEmail` redaction, and admin approve/reject flows (`4/4` suites, `31/31` tests passing; `frontend` `tsc --noEmit && vite build` passing).

(rraammsseeyy / Antigravity)

---

## 2026-04-28 — V2 REBUILD

### Architecture
- **V1 archived as `v1` git tag** — preserved forever.
- **V2 branch created** — all development now happens on `v2`. main = V1.
- Change Render deploy branch to `v2` after this push.

### Backend (backend/server.js — complete rewrite)
- **No legacy cruft** — clean Express server, ~500 lines
- Auth: send-otp, verify-email, login (verified users only), me, update-me, forgot-password, verify-otp, reset-password (all 8 routes fully implemented)
- Properties: CRUD + mandatory video validation (400 if no videoUrl)
- Bookings: tenant requests, agent accept/reschedule/cancel
- Payments: Paystack escrow + tenant move-in confirmation before fund release
- Banks: list, verify-account, setup (Paystack recipient), my
- Admin: agents KYC approve/revoke, property verify/unverify

### Prisma schema (backend/prisma/schema.prisma — updated)
- **PropertyType enum** updated to match original brief:
  `Self_contain | One_bedroom | Two_bedroom | Three_bedroom | Detached_duplex`
- **User model**: added `businessName`, `isPhoneVerified`, `driverLicenseUrl`, `cacDocUrl`, `currentAddress`, `ninUrl`
- **PendingReg model**: added `phone`, `nin`
- **Property model**: `videoUrl` now required (NOT NULL); added `listingMode`, `isFeatured`
- **Payment model**: added `tenantConfirmedMoveIn`, `moveInConfirmedAt` (escrow release trigger)
- **Booking model**: new — `propertyId`, `tenantId`, `agentId`, `requestedDate`, `status`, `agentNote`

> ⚠️ DB MIGRATION: Schema changes require `prisma migrate reset` against a fresh DB.
> On Render: reset the PostgreSQL database, then redeploy — `prisma migrate deploy` runs automatically.

### Frontend (complete rewrite — no mock engine)
- `frontend/services/api.ts` — thin fetch wrapper, no offline fallback
- `frontend/contexts/AuthContext.tsx` — clean, JWT-based
- `frontend/contexts/ThemeContext.tsx` — clean dark/light toggle
- `frontend/App.tsx` — route guards (PrivateRoute, PublicRoute)
- **Pages**: Home, Login, Register (role-split), ForgotPassword (3-step), Dashboard, AgentDashboard, AdminDashboard
- **Components**: PropertyCard, PropertyDetail (video embed + Total Package), PaymentModal, BookingCalendar, AgentBankSetup
- Removed: IndexedDB mock engine (idb), Gemini AI service, react-markdown
- `frontend/package.json` — removed `@google/genai`, `idb`, `react-markdown`

### Key correctness fixes vs V1
- Property types now match the original brief (Self-contain, 1-Bed, 2-Bed, 3-Bed, Detached Duplex)
- Video walkthrough is now **mandatory** — agents can't list without it
- Escrow releases on **tenant move-in confirmation**, not 48h timer
- Forgot password is fully implemented (was a stub in V1)
- Admin dashboard fully implemented (was an empty div in V1)

(rraammsseeyy / Claude)

---

## 2026-05-01 (session 2)

### Deployment
- **Fresh DB + clean migration** — deleted old Render PostgreSQL, created new DB, applied V2 migration cleanly. `prisma migrate deploy` now runs automatically on every Render build.
- **Admin seeder** (`backend/seed-admin.js`) — run once after DB reset to create `admin@getverifind.com`. (rraammsseeyy / Claude)
- **ALLOWED_ORIGINS env var** set on Render — fixes CORS errors for `getverifind.com`, `www.getverifind.com`, and Render URL. (rraammsseeyy / Claude)

### Fixed
- **Post-login redirect by role** (`frontend/pages/Login.tsx`, `frontend/App.tsx`)
  Admin now lands on `/admin`, agents on `/agent`, tenants on `/dashboard` after login.
  Removed manual `navigate()` call — `PublicRoute` in App.tsx handles role-based redirect. (rraammsseeyy / Claude)

- **Cloudflare Worker `Host` header leak** (`cloudflare-worker.js`)
  Worker was forwarding `Host: getverifind.com` to Render, causing Render to serve V1 (which had that custom domain registered). Fixed by deleting the `host` header before proxying so Render resolves by URL hostname. (rraammsseeyy / Claude)

- **`getverifind.com` → V2 redirect** (Cloudflare)
  Root domain apex was not matching Worker route. Added Cloudflare Redirect Rule: `getverifind.com` → `https://www.getverifind.com` (301). (rraammsseeyy)

### KYC
- **Simplified KYC for MVP** — deferred document uploads (NIN slip, Driver's Licence, CAC certificate) until Prembly integration. Agent registration collects: full name, business name, phone, NIN number. Admin sees the actual NIN value (not just a badge) for manual review. (rraammsseeyy / Claude)

---

## 2026-05-01

### Fixed
- **CRITICAL — `under-offer` Prisma enum mismatch** (`backend/server.js`)
  DB stores `under_obj` but server was writing `'under-offer'` (hyphen) to Prisma, causing
  silent validation errors on the payment webhook and payment verify routes — property status
  never updated after payment. Fixed: added `fmtProp`/`fmtProps`/`toDbStatus` helpers.
  All property reads normalise `under_obj` → `under-offer` for the frontend. All writes use
  `under_obj`. (rraammsseeyy / Claude)

- **SECURITY — Login allowed unverified users** (`backend/server.js`)
  Login route never checked `isEmailVerified`, so a user who bypassed OTP (e.g. via mock
  engine) could log in with a real DB account. Added `isEmailVerified` check — returns 403
  with clear message if not verified. (rraammsseeyy / Claude)

### Added
- **CodeRabbit config** (`.coderabbit.yaml`) — AI code review on all PRs from junior dev.
  Focused on logic/security issues, not style. Auto-reviews on PR open. (rraammsseeyy / Claude)

- **Cloudflare Worker** (`cloudflare-worker.js`) — proxies `getverifind.com` →
  `verfind-production.onrender.com`. Includes full deploy instructions in file header.
  (rraammsseeyy / Claude)

---

## 2026-04-28

### Fixed
- **CRITICAL — BACKEND_URL double-prefix bug** (`frontend/services/api.ts`)
  Production was building URLs like `/api/api/auth/send-otp` instead of `/api/auth/send-otp`.
  Every API call in production silently 404'd — this is why OTP emails never fired and no Render
  logs appeared. Fixed: production BACKEND_URL is now `''` (empty string), localhost stays
  `http://localhost:5000`. (rraammsseeyy / Claude)

- **OTP error silently swallowed** (`frontend/contexts/AuthContext.tsx`)
  `sendOtp()` always returned `sent: true` regardless of backend response. Now correctly
  surfaces delivery failures to the user. (rraammsseeyy / Claude)

- **Backend errors fell back to mock engine** (`frontend/services/api.ts`)
  `bridgeRequest` was falling back to the offline mock engine when the real backend returned
  any error (4xx/5xx). Now only falls back on network failure (backend unreachable). Backend
  errors are surfaced correctly. (rraammsseeyy / Claude)

- **`id` vs `_id` mismatch** (`frontend/services/api.ts`)
  Prisma returns `id` (UUID string) but all frontend code expected `_id` (MongoDB convention).
  Added `normalizeId()` in `bridgeRequest` to map `id → _id` on all backend responses.
  Fixes: property card ownership checks, agent listing filter, favorites, user profile matching.
  (rraammsseeyy / Claude)

- **AgentDashboard wrong API endpoints** (`frontend/components/AgentDashboard.tsx`)
  Was calling `/properties` and `/properties/:id/verify` — missing `/api/` prefix.
  Fixed to `/api/properties` and `/api/properties/:id/verify`. (rraammsseeyy / Claude)

### Infrastructure
- **Branch protection enabled on `main`**
  Only `rraammsseeyy` can push directly to main. `zimaofficial-web` must open a PR for review
  before any changes merge. (rraammsseeyy)

- **README rewritten** — removed stale references to MongoDB, Supabase, Resend, Vercel.
  Now accurately reflects: PostgreSQL/Prisma, Brevo, Render monorepo deployment. (rraammsseeyy / Claude)

---

## Pre-2026-04-28 (Junior Dev — zimaofficial-web)

### Implemented
- Express backend with Prisma + PostgreSQL schema
- JWT auth with OTP-based email verification (2-step registration)
- Property CRUD with district/type/status/price filtering
- Paystack escrow: initialize, webhook handler, auto-release scheduler
- Agent bank setup with Paystack recipient creation
- Brevo transactional email (OTP + payment confirmation templates)
- React frontend: Home, Dashboard, AuthFlow, Register, Login pages
- Role-based access: tenant / agent / admin
- Glass-morphism dark UI with Tailwind + Framer Motion
- Offline mock engine fallback (IndexedDB + in-memory store)
- Helmet security headers, CORS restriction, rate limiting

### Known remaining gaps (as of 2026-04-28)
- Forgot password flow is a placeholder stub (backend endpoints exist, frontend not wired)
- Admin dashboard is an empty div
- Inspections tab is an empty placeholder
- Find Agent tab shows "coming shortly"
- KYC flow: NIN collected in Register but never sent to backend
- Property images stored as base64 in DB (no Cloudinary/S3)
- Password reset OTP stored in-memory only (lost on server restart)
- Favorites endpoints not implemented on backend
