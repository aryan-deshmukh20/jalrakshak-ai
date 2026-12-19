/**
 * SYNTHETIC DEMONSTRATION DATA.
 * Zone names, populations, coordinates and infrastructure below are
 * illustrative approximations for a hackathon prototype. They are NOT
 * official Butibori Nagar Parishad records or municipal GIS data.
 */
import type { AppSettings, Tank, Zone } from "@/types";

export const BUTIBORI_CENTER = { lat: 20.9355, lng: 78.9445 }; // approximate

// Approximate location of a water source / treatment plant used for illustrative pipelines.
export const SOURCE_PLANT = {
  name: "Water Treatment Plant (illustrative)",
  lat: 20.9488,
  lng: 78.9255,
};

const now = () => new Date().toISOString();

export function demoZones(): Zone[] {
  const t = now();
  return [
    {
      id: "zone-1", code: "Z1", name: "Zone 1 – Industrial Area", type: "Industrial",
      localities: ["Industrial Estate Road", "Workers Colony", "Ward 1"],
      population: 8200, dailyDemandKL: 1650, tankIds: ["tank-1"],
      supplyTimings: "05:30-08:00, 17:00-19:00",
      lat: 20.9205, lng: 78.9268, radiusM: 900, color: "#6366f1", createdAt: t, updatedAt: t,
    },
    {
      id: "zone-2", code: "Z2", name: "Zone 2 – Residential Area", type: "Residential",
      localities: ["Ward 4", "Ward 5", "Teachers Colony", "New Housing Layout"],
      population: 16800, dailyDemandKL: 2270, tankIds: ["tank-2"],
      supplyTimings: "06:00-08:30, 18:00-19:30",
      lat: 20.9418, lng: 78.9532, radiusM: 850, color: "#0ea5e9", createdAt: t, updatedAt: t,
    },
    {
      id: "zone-3", code: "Z3", name: "Zone 3 – MIDC Area", type: "Industrial (MIDC)",
      localities: ["MIDC Sector A", "MIDC Sector B", "Truck Terminal"],
      population: 5400, dailyDemandKL: 2900, tankIds: ["tank-3"],
      supplyTimings: "24x7 metered bulk supply",
      lat: 20.9035, lng: 78.9560, radiusM: 1200, color: "#f59e0b", createdAt: t, updatedAt: t,
    },
    {
      id: "zone-4", code: "Z4", name: "Zone 4 – Market Area", type: "Commercial",
      localities: ["Main Market", "Bus Stand Road", "Ward 2", "Ward 3"],
      population: 11300, dailyDemandKL: 1530, tankIds: ["tank-4"],
      supplyTimings: "06:30-09:00, 19:00-20:00",
      lat: 20.9352, lng: 78.9405, radiusM: 650, color: "#10b981", createdAt: t, updatedAt: t,
    },
    {
      id: "zone-5", code: "Z5", name: "Zone 5 – Peripheral Area", type: "Peri-urban",
      localities: ["Outer Ring Settlement", "Ward 7", "Farm Road Hamlet"],
      population: 9600, dailyDemandKL: 1150, tankIds: ["tank-5"],
      supplyTimings: "07:00-08:30 (alternate days)",
      lat: 20.9568, lng: 78.9660, radiusM: 1000, color: "#ec4899", createdAt: t, updatedAt: t,
    },
  ];
}

export function demoTanks(): Tank[] {
  const t = now();
  return [
    { id: "tank-1", name: "ESR-1 Industrial Estate", zoneId: "zone-1", capacityKL: 1000, baseLevelPct: 64, lat: 20.9222, lng: 78.9240, createdAt: t },
    { id: "tank-2", name: "ESR-2 Residential Colony", zoneId: "zone-2", capacityKL: 1200, baseLevelPct: 38, lat: 20.9430, lng: 78.9510, createdAt: t },
    { id: "tank-3", name: "ESR-3 MIDC Sump", zoneId: "zone-3", capacityKL: 1500, baseLevelPct: 71, lat: 20.9060, lng: 78.9530, createdAt: t },
    { id: "tank-4", name: "ESR-4 Market Square", zoneId: "zone-4", capacityKL: 750, baseLevelPct: 52, lat: 20.9365, lng: 78.9428, createdAt: t },
    { id: "tank-5", name: "ESR-5 Outer Ring", zoneId: "zone-5", capacityKL: 600, baseLevelPct: 26, lat: 20.9550, lng: 78.9635, createdAt: t },
  ];
}

export function defaultSettings(): AppSettings {
  return {
    id: "app",
    leakDeviationThresholdPct: 15,
    tankWarningPct: 40,
    tankCriticalPct: 20,
    perCapitaLpcd: 135,
    updatedAt: now(),
  };
}

export const DEMO_USERS = [
  { email: "admin@jalrakshak.demo", password: "Admin@123", name: "Municipal Admin (Demo)", role: "admin", phone: "9000000001", zoneId: null },
  { email: "officer1@jalrakshak.demo", password: "Officer@123", name: "Field Officer R. Patil (Demo)", role: "officer", phone: "9000000002", zoneId: "zone-2" },
  { email: "officer2@jalrakshak.demo", password: "Officer@123", name: "Field Officer S. Khan (Demo)", role: "officer", phone: "9000000003", zoneId: "zone-4" },
  { email: "citizen@jalrakshak.demo", password: "Citizen@123", name: "Demo Citizen", role: "citizen", phone: "9000000004", zoneId: "zone-2" },
  { email: "citizen2@jalrakshak.demo", password: "Citizen@123", name: "Demo Citizen Two", role: "citizen", phone: "9000000005", zoneId: "zone-4" },
] as const;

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
