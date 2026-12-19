import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { isFirebaseConfigured, isStorageConfigured } from "@/lib/firebase/admin";
import { getProvider } from "@/lib/ai/ai-provider";
import { repo } from "@/lib/services/repo";
import { settingsInput } from "@/lib/services/validation";

export async function GET() {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const p = getProvider();
    return {
      settings: await repo.settings(),
      integrations: {
        database: isFirebaseConfigured() ? "Firebase Firestore" : "Local JSON file store (Firebase not configured)",
        storage: isStorageConfigured() ? "Firebase Storage" : "Inline in database records (Firebase Storage not configured)",
        ai: `${p.name} (${p.model}) – ${p.isConfigured() ? "configured" : "no API key: rule-based fallback active"}`,
        weather: process.env.OPENWEATHER_API_KEY ? "OpenWeather" : "Not configured (set OPENWEATHER_API_KEY)",
        sensors: process.env.SENSOR_INGEST_KEY ? "Device ingestion enabled (POST /api/sensor-readings with x-sensor-key)" : "Manual entry only (set SENSOR_INGEST_KEY to let devices post readings)",
      },
    };
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const parsed = settingsInput.safeParse(await req.json());
    if (!parsed.success) throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid settings");
    if (parsed.data.tankCriticalPct >= parsed.data.tankWarningPct) throw new HttpError(400, "Critical level must be below warning level");
    const s = { ...parsed.data, id: "app", updatedAt: new Date().toISOString() };
    await store().set(COLLECTIONS.settings, s);
    return s;
  });
}
