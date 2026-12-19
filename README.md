# JalRakshak AI

AI-assisted smart water distribution, monitoring and complaint management. This is a **hackathon prototype** built for Butibori Nagar Parishad, Maharashtra.

> **No sample data.** A fresh install contains only one admin account and default settings. Every zone, tank, reading, complaint and schedule shown in the app is data that the municipality entered or that a connected sensor posted.

## What works

| Area | Status |
|---|---|
| Role-based login (admin / officer / citizen) with Clerk; roles enforced on the server | ✅ |
| Admin overview: 6 KPIs and 5 Recharts charts from recorded readings, refreshed every 30 s, with a setup checklist | ✅ |
| Water monitoring: tanks with green/yellow/red/grey (no data) status, flows, pressure, stale-reading flags, suspected abnormal-flow alerts | ✅ |
| Readings: manual entry form + `POST /api/sensor-readings` for devices (shared key) | ✅ |
| Users & Roles: promote registered users to field officer (with zones) or admin | ✅ |
| Zone management: create, edit and delete zones, assign tanks, add tanks | ✅ |
| GIS map (Leaflet + OSM): zones, tanks, tank → zone links, suspected leaks, complaints, layer filters | ✅ |
| AI Water Intelligence: 6 analyses, Gemini/Groq/OpenAI or a labelled rule-based fallback, admin approval for schedule proposals | ✅ |
| Citizen complaints: camera capture, gallery, GPS, zone, photo upload, unique ID, tracking | ✅ |
| Admin verification: review, approve, reject, assign/reassign officer, priority | ✅ |
| Officer tasks: accept, start work, upload resolution photo, mark resolved | ✅ |
| Supply scheduling: drafts, publish/unpublish, AI-suggested drafts, announcements | ✅ |
| Weather & drought: OpenWeather (shows “not configured” without a key), drought indicator, El Niño explainer | ✅ |
| Reports: 7-day water balance, zone coverage, complaint KPIs, CSV export, print | ✅ |
| English / हिन्दी / मराठी switcher (navigation and citizen/officer flows) | ✅ (basic) |

## Quick start (zero configuration)

```powershell
cd jalrakshak-ai
npm install
npm run dev
```

Open http://localhost:3000. With no environment variables set:

- **Database:** a local JSON store at `.data/db.json`, created on first request with default settings only.
- **Photos:** stored inline in the record after the browser compresses them.
- **AI:** a rule-based fallback, labelled “Rule-based fallback (no AI used)”.
- **Weather:** not shown until `OPENWEATHER_API_KEY` is set.

To start over, stop the server, delete `.data/`, and start it again. (Upgrading from the earlier demo build removes its sample zones, readings, complaints and demo users automatically on first start.)

### Logging in (Clerk)

Clerk handles sign-up and sign-in (email, password and any methods you enable in the Clerk dashboard). The app needs `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` (see Configuration).

- **Admins:** set `ADMIN_EMAILS` to the municipal staff emails. When someone signs in with one of those (verified) emails, they become an admin. There is no built-in password account.
- **Citizens:** click **Register**, sign up with Clerk, then choose their water zone and mobile number on the onboarding screen.
- **Field officers:** register like a citizen, then an admin sets their role to *Officer* and ticks their zones under **Users & Roles**. They log in on the same page and land on **My Tasks**.

Every account starts as a citizen. The role lives in JalRakshak's own user record, not in Clerk, and the server ignores any role sent by the browser.

### First-time setup
1. **Zone Management:** create your zones (population, daily demand, supply timings, map centre and radius), then add an overhead tank to each.
2. **Users & Roles:** have field staff register, then promote them to *Officer* and tick their zones.
3. **Water Monitoring → Record a reading:** enter tank levels (% full) and zone flow-meter readings (inflow and consumption, KL/h, optional pressure). Or connect devices (below).
4. The overview, charts, alerts, map and AI analyses fill in from those readings. Supplied-today totals need at least two flow readings per zone.

### Sending readings from devices
Set `SENSOR_INGEST_KEY` and post JSON to `/api/sensor-readings` with the header `x-sensor-key: <key>`. Send one reading, or `{ "readings": [...] }` (up to 500):

```json
{ "readings": [
  { "tankId": "tank-abc", "levelPct": 64.5, "recordedAt": "2026-12-19T06:30:00+05:30" },
  { "zoneId": "zone-xyz", "inflowKLh": 42, "consumedKLh": 37.5, "pressureBar": 1.8 }
] }
```

A tank reading needs `levelPct` or `volumeKL` (optional `inflowKLh`, `outflowKLh`). A zone reading needs `inflowKLh` and `consumedKLh`. `recordedAt` defaults to now. To look up tank and zone IDs, open `/api/zones` in a browser while logged in as admin; it returns both lists.

## Project structure

```
app/
  page.tsx                 landing
  login/ register/         Clerk sign-in and sign-up
  go/ onboarding/          post-login role redirect; citizen zone selection
  admin/                   overview, monitoring, zones, map, ai, complaints, schedules, weather, reports, users, settings
  officer/                 mobile task list
  citizen/                 home (schedule, announcements, tips), report, complaints
  api/
    monitoring             snapshot computed from recorded readings (admin/officer)
    sensor-readings        POST ingestion (admin session or x-sensor-key), GET recent (admin)
    users[/id]             list users, change role / officer zones (admin)
    zones, tanks           CRUD (admin)
    complaints[/id]        role-scoped list, create (citizen), workflow actions (PATCH)
    officers, schedules[/id], notifications, settings, weather, me, public/zones
    ai/analyze, ai/reports/[id]   analysis + admin approval of proposals
components/
  dashboard/ charts/ maps/ complaints/ monitoring/ ui/ (shadcn)  i18n.tsx
lib/
  auth/      session.ts – Clerk session → stored user record and role (RBAC helpers)
  db/        store.ts – Firestore store or local JSON fallback
  firebase/  admin.ts – Firebase Admin SDK
  ai/        ai-provider.ts, gemini-provider.ts, groq-provider.ts, openai-provider.ts, analysis.ts (prompt, zod validation, rule-based fallback)
  services/  monitoring.ts, repo.ts, seed.ts, constants.ts, weather.ts, uploads.ts, validation.ts, tips.ts
  utils/     api.ts (fetch hook, image compression, formatting)
types/index.ts
proxy.ts                   optimistic session gate for /admin, /officer, /citizen
firestore.rules, storage.rules
```

### Firestore collections
`users`, `authSessions`, `authAccounts`, `authVerifications`, `zones`, `tanks`, `sensorReadings`, `complaints`, `officers`, `supplySchedules`, `notifications`, `aiReports`, `weatherData`, `settings`, `meta`.

### How monitoring works
`lib/services/monitoring.ts` computes everything from `sensorReadings`:
- **Tank status** comes from the latest reading: normal, warning or critical by the thresholds in Settings; grey “no data” when there is none.
- **Readings older than** *Stale after* (Settings, default 60 min) are flagged stale and ignored by the alert rule.
- **The abnormal-flow rule** raises a *suspected* alert when a zone's latest inflow exceeds its metered consumption by more than the threshold (15% by default).
- **Supplied today** integrates the zone inflow readings since midnight IST, skipping gaps over 3 h. **Demand so far** is the zone's daily demand × the fraction of the day elapsed.
- **Charts** use hourly averages; hours without readings are left blank.

### Security model
- All data access goes through API routes. Each route calls `requireApiRole()`, which reads the role from the **stored user record**, not from the client.
- Only admins can manage zones, tanks, schedules, settings and user roles, record readings, or approve, reject and assign complaints. Devices can only post readings, with a key compared in constant time.
- Only the **assigned** officer can accept, start or resolve a task. Resolving requires a resolution photo.
- Citizens see and edit only their own complaints, and can edit only while the status is *Submitted*.
- `firestore.rules` and `storage.rules` deny all direct client access, because the server uses the Admin SDK.
- AI output is advisory. A proposed schedule becomes a **draft** only after an admin approves it. Citizens see it only after an admin **publishes** it.

## Configuration

Copy `.env.example` to `.env.local` and fill in what you have. Every integration is optional.

### Clerk (authentication)
1. Create an application at https://dashboard.clerk.com and choose the sign-in methods (for example email + password).
2. From **API keys**, copy the publishable key to `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and the secret key to `CLERK_SECRET_KEY`.
3. Set `ADMIN_EMAILS` to the comma-separated emails that should be admins.
4. For production, add your Vercel domain in the Clerk dashboard and use the production keys.
5. Users' roles, zones and phone numbers are stored in Firestore (or the local store) under their Clerk user id. No SQL database is needed.

### Firebase (Firestore + Storage)
1. Create a project at https://console.firebase.google.com.
2. **Build → Firestore Database → Create database** (production mode, region `asia-south1`).
3. **Build → Storage → Get started**.
4. **Project settings → Service accounts → Generate new private key**. From the JSON file, copy:
   - `project_id` → `FIREBASE_PROJECT_ID`
   - `client_email` → `FIREBASE_CLIENT_EMAIL`
   - `private_key` → `FIREBASE_PRIVATE_KEY`. Keep the `\n` sequences and wrap the value in double quotes.
5. Set `FIREBASE_STORAGE_BUCKET` to the bucket name shown in Storage, for example `your-project.firebasestorage.app`.
6. (Optional) Copy the web app config (**Project settings → Your apps**) into the `NEXT_PUBLIC_FIREBASE_*` variables. It is only used for Firebase Analytics in the browser; all data still goes through the server.
7. Publish `firestore.rules` and `storage.rules`. Either paste them into the console, or run `firebase deploy --only firestore:rules,storage`.
8. Restart the app. The admin account and default settings are created in Firestore on the first request. No composite indexes are needed.

### Gemini (AI)
1. Create a key at https://aistudio.google.com/apikey.
2. Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY=...`. You can also set `GEMINI_MODEL`, which defaults to `gemini-3.5-flash-lite` (`gemini-2.5-flash` is no longer offered to new API keys).
3. The AI page header turns green and shows the model name. Results are labelled “Generated by gemini (model)”. If the call fails, times out (20 s) or returns invalid JSON, the app uses the rule-based fallback and shows the reason.
4. To switch provider, set `AI_PROVIDER=groq` with `GROQ_API_KEY`, or `AI_PROVIDER=openai` with `OPENAI_API_KEY`.

### Weather
Set `OPENWEATHER_API_KEY` (free tier from https://openweathermap.org/api). Without it, the weather page says weather is not configured and AI analyses leave weather out.

## Deploy to Vercel
1. Push `jalrakshak-ai/` to a GitHub repository.
2. In Vercel, choose **Add New → Project**, import the repository, and set the **Root Directory** to `jalrakshak-ai` if the repository contains the parent folder.
3. Add these environment variables: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `ADMIN_EMAILS`, the four `FIREBASE_*` variables, and optionally `NEXT_PUBLIC_FIREBASE_*`, `GEMINI_API_KEY`, `OPENWEATHER_API_KEY` and `SENSOR_INGEST_KEY`.
4. Deploy. `npm run build` passes locally.

> **Configure Firebase for any shared deployment.** Without Firebase, Vercel falls back to `/tmp`, which is ephemeral and separate for each serverless instance. Logins and complaints would then appear and disappear between requests.

## Known limitations (prototype)
- Device ingestion uses one shared key for all devices. Per-device keys and rate limits are not implemented.
- Zones are drawn as circles from a centre and radius, not as surveyed ward boundaries. Tank → zone lines are schematic.
- Translations cover navigation and the main citizen and officer actions. Admin content is in English.
- There are no push or SMS notifications. Notifications are shown in the app only.
