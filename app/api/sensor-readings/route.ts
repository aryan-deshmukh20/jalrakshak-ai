import { timingSafeEqual } from "node:crypto";
import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { ensureSeeded } from "@/lib/services/seed";
import { repo } from "@/lib/services/repo";
import { flowReadingInput, tankReadingInput } from "@/lib/services/validation";
import type { SensorReading } from "@/types";

export const dynamic = "force-dynamic";

/**
 * Ingest real readings.
 *  - Devices / SCADA bridges: header `x-sensor-key: <SENSOR_INGEST_KEY>`
 *  - Admins: their session (manual entry from the Monitoring page)
 * Body: one reading or { readings: [...] } (max 500). A reading with `tankId` is a
 * tank level reading; one with `zoneId` + inflow/consumed is a zone flow reading.
 */
export async function POST(req: Request) {
  return handle(async () => {
    await ensureSeeded();
    const recordedBy = await authorise(req);
    const body = await req.json().catch(() => null);
    if (!body) throw new HttpError(400, "Send a JSON body");
    const items: unknown[] = Array.isArray(body.readings) ? body.readings : [body];
    if (items.length === 0 || items.length > 500) throw new HttpError(400, "Send between 1 and 500 readings");

    const [tanks, zones] = await Promise.all([repo.tanks(), repo.zones()]);
    const out: SensorReading[] = [];
    items.forEach((raw, i) => {
      const r = raw as Record<string, unknown>;
      const source = recordedBy === "device" ? "device" : "manual";
      const recordedByName = recordedBy === "device" ? "sensor-device" : recordedBy;
      const id = () => `rd-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 7)}`;
      if (r.tankId !== undefined) {
        const p = tankReadingInput.safeParse(r);
        if (!p.success) throw new HttpError(400, `Reading ${i + 1}: ${p.error.issues[0]?.message}`);
        const tank = tanks.find((t) => t.id === p.data.tankId);
        if (!tank) throw new HttpError(400, `Reading ${i + 1}: unknown tankId "${p.data.tankId}"`);
        const levelPct = p.data.levelPct ?? Math.min(100, (p.data.volumeKL! / tank.capacityKL) * 100);
        out.push({
          id: id(), kind: "tank", tankId: tank.id, zoneId: tank.zoneId,
          levelPct: Math.round(levelPct * 10) / 10,
          volumeKL: p.data.volumeKL ?? Math.round((levelPct / 100) * tank.capacityKL),
          inflowKLh: p.data.inflowKLh ?? null, outflowKLh: p.data.outflowKLh ?? null,
          source, recordedBy: recordedByName, recordedAt: p.data.recordedAt ? new Date(p.data.recordedAt).toISOString() : new Date().toISOString(),
        });
      } else {
        const p = flowReadingInput.safeParse(r);
        if (!p.success) throw new HttpError(400, `Reading ${i + 1}: ${p.error.issues[0]?.message} (send tankId for a tank reading, or zoneId + inflowKLh + consumedKLh for a flow reading)`);
        if (!zones.some((z) => z.id === p.data.zoneId)) throw new HttpError(400, `Reading ${i + 1}: unknown zoneId "${p.data.zoneId}"`);
        out.push({
          id: id(), kind: "zoneFlow", zoneId: p.data.zoneId, inflowKLh: p.data.inflowKLh, consumedKLh: p.data.consumedKLh,
          pressureBar: p.data.pressureBar ?? null,
          source, recordedBy: recordedByName, recordedAt: p.data.recordedAt ? new Date(p.data.recordedAt).toISOString() : new Date().toISOString(),
        });
      }
    });
    for (const r of out) await store().set(COLLECTIONS.sensorReadings, r as SensorReading & Record<string, unknown>);
    return { ok: true, stored: out.length };
  });
}

/** Recent readings (admin). */
export async function GET(req: Request) {
  return handle(async () => {
    await requireApiRole(["admin"]);
    const limit = Math.min(200, Number(new URL(req.url).searchParams.get("limit") ?? 50) || 50);
    const rs = await repo.readingsSince(new Date(Date.now() - 7 * 86400000).toISOString());
    return rs.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)).slice(0, limit);
  });
}

async function authorise(req: Request): Promise<string> {
  const key = req.headers.get("x-sensor-key");
  if (key) {
    const expected = process.env.SENSOR_INGEST_KEY;
    if (!expected) throw new HttpError(401, "Device ingestion is disabled: SENSOR_INGEST_KEY is not configured");
    const a = Buffer.from(key);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(401, "Invalid sensor key");
    return "device";
  }
  const user = await requireApiRole(["admin"]);
  return user.name;
}
