# JalRakshak AI

AI-assisted smart water distribution, monitoring and complaint management. This is a **hackathon prototype** built for Butibori Nagar Parishad, Maharashtra.

> **Demo data disclaimer:** Sensor readings, zones, tank and pipeline locations, complaints and schedules are **synthetic demonstration data**. They are not official Butibori Nagar Parishad records or municipal GIS data. The UI labels this as *DEMO MODE – SIMULATED SENSOR DATA*.

## What works

| Area | Status |
|---|---|
| Role-based login (admin / officer / citizen) with Better Auth | ✅ |
| Admin overview: 6 KPIs and 5 interactive Recharts charts, refreshed every 5 s | ✅ |
| Water monitoring: tanks with green/yellow/red status, flows, pressure, suspected abnormal-flow alerts | ✅ |
| Zone management: create, edit and delete zones, assign tanks, add tanks | ✅ |
| GIS map (Leaflet + OSM): zones, tanks, pipelines, suspected leaks, complaints, layer filters | ✅ |
| AI Water Intelligence: 6 analyses, Gemini/Groq/OpenAI or a labelled rule-based fallback, admin approval for schedule proposals | ✅ |
| Citizen complaints: camera capture, gallery, GPS, zone, photo upload, unique ID, tracking | ✅ |
| Admin verification: review, approve, reject, assign/reassign officer, priority | ✅ |
| Officer tasks: accept, start work, upload resolution photo, mark resolved | ✅ |
| Supply scheduling: drafts, publish/unpublish, AI-suggested drafts, announcements | ✅ |
| Weather & drought: OpenWeather or labelled simulated fallback, drought indicator, El Niño explainer | ✅ |
| Reports: 7-day water balance, zone coverage, complaint KPIs, CSV export, print | ✅ |
| English / हिन्दी / मराठी switcher (navigation and citizen/officer flows) | ✅ (basic) |

## Quick start (zero configuration)

```powershell
cd jalrakshak-ai
npm install
npm run dev
```

Open http://localhost:3000. With no environment variables set, the app runs in demo mode:

- **Database:** a local JSON store at `.data/db.json`. It is seeded automatically on first request.
- **Photos:** stored inline in the record after the browser compresses them.
- **AI:** a rule-based fallback, labelled “Rule-based fallback (no AI used)”.
- **Weather:** simulated, and labelled as simulated.

To reset the demo data, stop the server, delete `.data/`, and start it again.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Municipal Admin | `admin@jalrakshak.demo` | `Admin@123` |
| Field Officer (Zones 2, 5) | `officer1@jalrakshak.demo` | `Officer@123` |
| Field Officer (Zones 1, 3, 4) | `officer2@jalrakshak.demo` | `Officer@123` |
| Citizen (Zone 2) | `citizen@jalrakshak.demo` | `Citizen@123` |
| Citizen (Zone 4) | `citizen2@jalrakshak.demo` | `Citizen@123` |

The login page also has one-click demo buttons. New registrations are always **citizens**. The server ignores any `role` sent by the client.

### Suggested 3-minute demo script
1. **Admin → Overview:** show the live KPIs and charts, and the *suspected abnormal flow* alert for Zone 4.
2. **Admin → AI Water Intelligence:** run *Shortage* for Zone 5, then **Approve as draft**. The draft appears under Supply Scheduling, where you can publish it.
3. **Citizen** (on a phone): **Report Issue → TAKE PHOTO → category → Attach GPS → Submit**, and note the `JRK-XXXXXX` ID.
4. **Admin → Complaints:** open the complaint, **Approve**, then **Assign** it to R. Patil.
5. **Officer:** **Accept Task → Start Work → TAKE PHOTO → Mark Resolved**.
6. **Citizen → My Complaints:** the stepper shows *Resolved*, with the after-photo and the resolution note.

## Project structure

```
app/
  page.tsx                 landing
  login/ register/         auth pages
  admin/                   overview, monitoring, zones, map, ai, complaints, schedules, weather, reports, settings
  officer/                 mobile task list
  citizen/                 home (schedule, announcements, tips), report, complaints
  api/
    auth/[...all]          Better Auth handler
    monitoring             live simulation snapshot (admin/officer)
    zones, tanks           CRUD (admin)
    complaints[/id]        role-scoped list, create (citizen), workflow actions (PATCH)
    officers, schedules[/id], notifications, settings, weather, me, public/zones
    ai/analyze, ai/reports/[id]   analysis + admin approval of proposals
components/
  dashboard/ charts/ maps/ complaints/ monitoring/ ui/ (shadcn)  i18n.tsx
lib/
  auth/      auth.ts (Better Auth), store-adapter.ts (Better Auth ↔ Firestore/local), session.ts (RBAC helpers), client.ts
  db/        store.ts – Firestore store or local JSON fallback
  firebase/  admin.ts – Firebase Admin SDK
  ai/        ai-provider.ts, gemini-provider.ts, groq-provider.ts, openai-provider.ts, analysis.ts (prompt, zod validation, rule-based fallback)
  services/  simulation.ts, seed.ts, demo-data.ts, repo.ts, weather.ts, uploads.ts, validation.ts, tips.ts
  utils/     api.ts (fetch hook, image compression, formatting)
types/index.ts
proxy.ts                   optimistic session gate for /admin, /officer, /citizen
firestore.rules, storage.rules
```

### Firestore collections
`users`, `authSessions`, `authAccounts`, `authVerifications`, `zones`, `tanks`, `sensorReadings`, `complaints`, `officers`, `supplySchedules`, `notifications`, `aiReports`, `weatherData`, `settings`, `meta`.

### How the simulation works
`lib/services/simulation.ts` is deterministic. Each reading is a pure function of the entity id and the current time, so every user, device and serverless instance sees the same values. Tank levels follow a twice-daily fill/draw cycle. Demand follows a diurnal curve with peaks at about 07:00 and 19:00 IST. Two anomalies are injected for the demo: a sustained excess inflow in Zone 4 and an intermittent one in Zone 1. The **abnormal-flow rule** raises an alert when inflow exceeds metered consumption by more than the threshold in Settings (15% by default). Alerts are worded as *suspected*, not confirmed leaks. Snapshots are saved to `sensorReadings` every 10 minutes.

### Security model
- All data access goes through API routes. Each route calls `requireApiRole()`, which reads the role from the **stored user record**, not from the client.
- Only admins can manage zones, tanks, schedules and settings, or approve, reject and assign complaints.
- Only the **assigned** officer can accept, start or resolve a task. Resolving requires a resolution photo.
- Citizens see and edit only their own complaints, and can edit only while the status is *Submitted*.
- `firestore.rules` and `storage.rules` deny all direct client access, because the server uses the Admin SDK.
- AI output is advisory. A proposed schedule becomes a **draft** only after an admin approves it. Citizens see it only after an admin **publishes** it.

## Configuration

Copy `.env.example` to `.env.local` and fill in what you have. Every integration is optional.

### Better Auth
1. Generate a secret by running `npx @better-auth/cli secret` (or use any random string of 32 or more characters).
2. Set `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`: `http://localhost:3000` locally, or your Vercel URL in production.
3. Users are stored by a custom adapter (`lib/auth/store-adapter.ts`) in Firestore, or in the local store. No SQL database is needed.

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
8. Restart the app. Demo data is seeded into Firestore on the first request. No composite indexes are needed.

### Gemini (AI)
1. Create a key at https://aistudio.google.com/apikey.
2. Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY=...`. You can also set `GEMINI_MODEL`, which defaults to `gemini-2.5-flash`.
3. The AI page header turns green and shows the model name. Results are labelled “Generated by gemini (model)”. If the call fails, times out (20 s) or returns invalid JSON, the app uses the rule-based fallback and shows the reason.
4. To switch provider, set `AI_PROVIDER=groq` with `GROQ_API_KEY`, or `AI_PROVIDER=openai` with `OPENAI_API_KEY`.

### Weather
Set `OPENWEATHER_API_KEY` (free tier from https://openweathermap.org/api). Without it, the app shows seasonal simulated weather, labelled as simulated.

## Deploy to Vercel
1. Push `jalrakshak-ai/` to a GitHub repository.
2. In Vercel, choose **Add New → Project**, import the repository, and set the **Root Directory** to `jalrakshak-ai` if the repository contains the parent folder.
3. Add these environment variables: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=https://<your-app>.vercel.app`, the four `FIREBASE_*` variables, and optionally `GEMINI_API_KEY` and `OPENWEATHER_API_KEY`.
4. Deploy. `npm run build` passes locally.

> **Configure Firebase for any shared deployment.** Without Firebase, Vercel falls back to `/tmp`, which is ephemeral and separate for each serverless instance. Logins and complaints would then appear and disappear between requests.

## Known limitations (prototype)
- Sensor data is simulated. A real deployment would ingest SCADA, IoT or flow-meter data into `sensorReadings`.
- Map coordinates are approximate, for illustration only.
- Translations cover navigation and the main citizen and officer actions. Admin content is in English.
- There are no push or SMS notifications. Notifications are shown in the app only.
