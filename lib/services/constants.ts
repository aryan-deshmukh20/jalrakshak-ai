import type { AppSettings } from "@/types";

/** Approximate centre of Butibori, used only to centre the map and as a default for new zones. */
export const BUTIBORI_CENTER = { lat: 20.9355, lng: 78.9445 };

export function defaultSettings(): AppSettings {
  return {
    id: "app",
    leakDeviationThresholdPct: 15,
    tankWarningPct: 40,
    tankCriticalPct: 20,
    perCapitaLpcd: 135,
    staleAfterMin: 60,
    updatedAt: new Date().toISOString(),
  };
}

/** The only built-in account. Change its password after first login in production. */
export const DEMO_ADMIN = {
  email: "admin@jalrakshak.demo",
  password: "Admin@123",
  name: "Municipal Admin",
} as const;

export const CATEGORY_LABELS: Record<string, string> = {
  pipeline_leakage: "Pipeline leakage",
  no_supply: "No water supply",
  low_pressure: "Low water pressure",
  dirty_water: "Dirty water",
  water_wastage: "Water wastage",
  damaged_infrastructure: "Damaged water infrastructure",
};

export const CATEGORY_PRIORITY: Record<string, "Low" | "Medium" | "High" | "Urgent"> = {
  pipeline_leakage: "High",
  no_supply: "Urgent",
  low_pressure: "Medium",
  dirty_water: "High",
  water_wastage: "Low",
  damaged_infrastructure: "Medium",
};
