"use client";
import { useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api, useApi } from "@/lib/utils/api";
import { ErrorNote, Loading, PageHeader, Panel, inputCls } from "@/components/dashboard/common";
import type { AppSettings } from "@/types";

export default function SettingsPage() {
  const { data, error, reload } = useApi<{ settings: AppSettings; integrations: Record<string, string> }>("/api/settings");
  const [draft, setForm] = useState<AppSettings | null>(null);
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorNote message={error} />;
  const form = draft ?? data?.settings;
  if (!data || !form) return <Loading />;

  const field = (k: keyof AppSettings, label: string, hint: string) => (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <input type="number" className={`${inputCls} mt-1`} value={form[k] as number} onChange={(e) => setForm({ ...form, [k]: +e.target.value })} />
      <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>
    </label>
  );

  return (
    <>
      <PageHeader title="Settings" subtitle="Detection rules, thresholds and integration status" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Monitoring rules">
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try { await api("/api/settings", { method: "PUT", json: form }); toast.success("Settings saved"); reload(); }
            catch (err) { toast.error((err as Error).message); }
            finally { setBusy(false); }
          }}>
            {field("leakDeviationThresholdPct", "Abnormal-flow threshold (%)", "Raise a suspected-leak alert when inflow exceeds metered consumption by more than this.")}
            {field("tankWarningPct", "Tank warning level (%)", "Tanks at or below this level show yellow.")}
            {field("tankCriticalPct", "Tank critical level (%)", "Tanks at or below this level show red.")}
            {field("staleAfterMin", "Stale reading after (minutes)", "Readings older than this are flagged stale and ignored by the abnormal-flow rule.")}
            {field("perCapitaLpcd", "Per-capita benchmark (lpcd)", "Used by demand analysis (CPHEEO norm for towns with piped sewerage: 135 lpcd).")}
            <Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Save />} Save</Button>
          </form>
        </Panel>
        <Panel title="Integrations" subtitle="Configured through environment variables">
          <dl className="space-y-3 text-sm">
            {Object.entries(data.integrations).map(([k, v]) => (
              <div key={k}><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </Panel>
      </div>
    </>
  );
}
