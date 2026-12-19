import { z } from "zod";

export const zoneInput = z.object({
  code: z.string().trim().min(1).max(10),
  name: z.string().trim().min(2).max(80),
  type: z.string().trim().min(2).max(40),
  localities: z.array(z.string().trim().min(1)).max(30),
  population: z.coerce.number().int().min(0).max(1_000_000),
  dailyDemandKL: z.coerce.number().min(0).max(1_000_000),
  tankIds: z.array(z.string()).max(20),
  supplyTimings: z.string().trim().max(120),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusM: z.coerce.number().min(50).max(10000).default(800),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0ea5e9"),
});

export const tankInput = z.object({
  name: z.string().trim().min(2).max(80),
  zoneId: z.string().min(1),
  capacityKL: z.coerce.number().min(10).max(100000),
  lat: z.coerce.number(),
  lng: z.coerce.number(),
});

export const scheduleInput = z.object({
  zoneId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  quantityKL: z.coerce.number().min(0).max(1_000_000),
  announcement: z.string().trim().max(500).default(""),
  status: z.enum(["draft", "published"]).default("draft"),
});

export const settingsInput = z.object({
  leakDeviationThresholdPct: z.coerce.number().min(1).max(200),
  tankWarningPct: z.coerce.number().min(1).max(99),
  tankCriticalPct: z.coerce.number().min(1).max(99),
  perCapitaLpcd: z.coerce.number().min(10).max(500),
  staleAfterMin: z.coerce.number().int().min(5).max(1440),
});

const recordedAt = z
  .string()
  .datetime({ offset: true })
  .optional()
  .refine((v) => !v || new Date(v).getTime() <= Date.now() + 5 * 60000, "recordedAt cannot be in the future");

/** A tank level reading: give levelPct or volumeKL (or both). */
export const tankReadingInput = z
  .object({
    tankId: z.string().min(1),
    levelPct: z.coerce.number().min(0).max(100).optional(),
    volumeKL: z.coerce.number().min(0).optional(),
    inflowKLh: z.coerce.number().min(0).optional(),
    outflowKLh: z.coerce.number().min(0).optional(),
    recordedAt,
  })
  .refine((r) => r.levelPct !== undefined || r.volumeKL !== undefined, "Provide levelPct or volumeKL");

/** A zone flow-meter reading: water entering the zone vs metered consumption. */
export const flowReadingInput = z.object({
  zoneId: z.string().min(1),
  inflowKLh: z.coerce.number().min(0),
  consumedKLh: z.coerce.number().min(0),
  pressureBar: z.coerce.number().min(0).max(20).optional(),
  recordedAt,
});
