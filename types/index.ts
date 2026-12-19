export type Role = "admin" | "officer" | "citizen";

export type Status = "normal" | "warning" | "critical" | "unknown";

export interface Zone {
  id: string;
  code: string; // e.g. "Z1"
  name: string;
  type: string; // Industrial, Residential...
  localities: string[];
  population: number;
  dailyDemandKL: number; // kilolitres per day
  tankIds: string[];
  supplyTimings: string; // e.g. "06:00-08:00, 18:00-19:30"
  lat: number;
  lng: number;
  radiusM: number;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface Tank {
  id: string;
  name: string;
  zoneId: string;
  capacityKL: number;
  lat: number;
  lng: number;
  createdAt: string;
}

/** Tank with its latest real sensor/manual reading (null fields = no reading yet). */
export interface LiveTank extends Tank {
  zoneName: string;
  currentKL: number | null;
  levelPct: number | null;
  status: Status;
  inflowKLh: number | null;
  outflowKLh: number | null;
  lastUpdated: string | null;
  stale: boolean;
}

export type SensorReading =
  | {
      id: string; kind: "tank"; tankId: string; zoneId: string;
      levelPct: number; volumeKL: number; inflowKLh?: number | null; outflowKLh?: number | null;
      source: "device" | "manual"; recordedBy: string; recordedAt: string;
    }
  | {
      id: string; kind: "zoneFlow"; zoneId: string;
      inflowKLh: number; consumedKLh: number; pressureBar?: number | null;
      source: "device" | "manual"; recordedBy: string; recordedAt: string;
    };

export interface ZoneFlow {
  zoneId: string;
  zoneName: string;
  inflowKLh: number | null; // water entering distribution section (latest reading)
  expectedKLh: number; // average expected consumption = daily demand / 24
  consumedKLh: number | null; // metered consumption (latest reading)
  deviationPct: number | null;
  pressureBar: number | null;
  suppliedTodayKL: number; // integrated from today's readings
  demandTodayKL: number; // daily demand x fraction of day elapsed
  lastUpdated: string | null;
  stale: boolean;
}

export interface LeakAlert {
  id: string;
  zoneId: string;
  zoneName: string;
  section: string;
  abnormalFlowKLh: number;
  expectedKLh: number;
  deviationPct: number;
  severity: "Low" | "Medium" | "High";
  detectedAt: string;
  recommendation: string;
  lat: number;
  lng: number;
}

export type ComplaintCategory =
  | "pipeline_leakage"
  | "no_supply"
  | "low_pressure"
  | "dirty_water"
  | "water_wastage"
  | "damaged_infrastructure";

export type ComplaintStatus =
  | "Submitted"
  | "Under Review"
  | "Approved"
  | "Assigned"
  | "In Progress"
  | "Resolved"
  | "Rejected";

export type Priority = "Low" | "Medium" | "High" | "Urgent";

export interface ComplaintEvent {
  status: ComplaintStatus | "Accepted";
  at: string;
  by: string;
  note?: string;
}

export interface Complaint {
  id: string; // JRK-XXXXXX
  category: ComplaintCategory;
  description: string;
  photoUrl: string | null;
  resolutionPhotoUrl: string | null;
  lat: number | null;
  lng: number | null;
  address?: string;
  zoneId: string;
  zoneName: string;
  status: ComplaintStatus;
  priority: Priority;
  citizenId: string;
  citizenName: string;
  assignedOfficerId: string | null;
  assignedOfficerName: string | null;
  acceptedByOfficer: boolean;
  adminNote?: string;
  resolutionNote?: string;
  history: ComplaintEvent[];
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Officer {
  id: string; // = user id
  name: string;
  email: string;
  phone: string;
  zoneIds: string[];
  designation: string;
}

export interface SupplySchedule {
  id: string;
  zoneId: string;
  zoneName: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string;
  quantityKL: number;
  announcement: string;
  status: "draft" | "published";
  source: "manual" | "ai-suggested";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  id: string;
  audience: string; // "all" | "role:admin" | "zone:<id>" | "user:<id>"
  title: string;
  body: string;
  type: "announcement" | "complaint" | "alert" | "schedule";
  createdAt: string;
}

export type AnalysisType =
  | "demand"
  | "shortage"
  | "depletion"
  | "leakage"
  | "distribution"
  | "drought";

export interface AIRecommendationResult {
  riskLevel: "Low" | "Moderate" | "High" | "Critical";
  zone: string;
  situation: string;
  analysis: string;
  potentialShortageKL: number;
  recommendations: string[];
  proposedSchedule?: {
    startTime: string;
    endTime: string;
    quantityKL: number;
    reason: string;
  } | null;
}

export interface AIReport {
  id: string;
  type: AnalysisType;
  zoneId: string | null;
  source: "ai" | "rule-based-fallback";
  provider: string;
  model: string | null;
  fallbackReason?: string;
  result: AIRecommendationResult;
  input: Record<string, unknown>;
  createdBy: string;
  createdAt: string;
  approvalStatus?: "pending" | "approved" | "dismissed";
}

export interface WeatherData {
  source: "openweather";
  location: string;
  temperatureC: number;
  feelsLikeC: number;
  humidityPct: number;
  rainfallMm: number; // last 1h / 24h approx
  windKmh: number;
  condition: string;
  icon?: string;
  droughtRisk: "Low" | "Moderate" | "High" | "Severe";
  droughtScore: number; // 0-100
  forecast: { day: string; tempMaxC: number; tempMinC: number; rainMm: number; condition: string }[];
  fetchedAt: string;
}

export interface AppSettings {
  id: "app";
  leakDeviationThresholdPct: number; // inflow above expected consumption
  tankWarningPct: number;
  tankCriticalPct: number;
  perCapitaLpcd: number; // litres per capita per day benchmark
  staleAfterMin: number; // readings older than this are flagged stale
  updatedAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  zoneId?: string | null;
  phone?: string | null;
}
