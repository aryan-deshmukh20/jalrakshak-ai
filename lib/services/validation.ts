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
  baseLevelPct: z.coerce.number().min(5).max(95).default(60),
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
});
