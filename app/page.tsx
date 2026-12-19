import Link from "next/link";
import { BrainCircuit, Camera, Droplets, Gauge, Map, ShieldCheck } from "lucide-react";
import { getSessionUser, homeFor } from "@/lib/auth/session";

const FEATURES = [
  { icon: Gauge, title: "Live tank & flow monitoring", body: "Overhead tank levels, zone inflow and consumption with colour-coded status (simulated sensors)." },
  { icon: BrainCircuit, title: "AI water intelligence", body: "Shortage, depletion and abnormal-flow analysis with Gemini, plus a rule-based fallback. Admin approves every change." },
  { icon: Camera, title: "Photo complaints from phones", body: "Citizens snap a photo, attach GPS and track their complaint from submission to resolution." },
  { icon: Map, title: "GIS view", body: "Zones, tanks, pipelines, suspected leaks and complaints on an OpenStreetMap base (illustrative)." },
];

export default async function Landing() {
  const user = await getSessionUser();
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <div className="flex items-center gap-2 font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 text-white"><Droplets className="size-4.5" /></span>
          JalRakshak AI
        </div>
        <div className="flex gap-2">
          {user ? (
            <Link href={homeFor(user.role)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Open dashboard</Link>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Log in</Link>
              <Link href="/register" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">Register</Link>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-6 pb-16 pt-12 sm:pt-20">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
          <ShieldCheck className="size-3.5" /> Hackathon prototype · Butibori Nagar Parishad, Maharashtra
        </span>
        <h1 className="mt-5 max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl">
          Smart water distribution, monitoring and complaint management.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">
          JalRakshak AI helps a municipal team see tank levels, spot suspected abnormal flows, anticipate shortages and close the loop on citizen complaints — from a phone photo to a resolved work order.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/login" className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700">Try the demo</Link>
          <Link href="/register" className="rounded-lg border px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">Register as citizen</Link>
        </div>

        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border bg-white p-5 shadow-xs">
              <f.icon className="size-5 text-blue-600" />
              <h3 className="mt-3 text-sm font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{f.body}</p>
            </div>
          ))}
        </div>

        <p className="mt-12 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Disclaimer:</strong> This is a demonstration. Sensor readings, zones, infrastructure locations and records are synthetic and illustrative. They are not official Butibori Nagar Parishad data.
        </p>
      </section>
    </div>
  );
}
