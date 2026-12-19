import Link from "next/link";
import { Droplets } from "lucide-react";

export function AuthLayout({ title, subtitle, children }: { title?: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-cyan-500 p-10 text-white lg:flex">
        <Link href="/" className="flex items-center gap-2 font-semibold"><Droplets className="size-5" /> JalRakshak AI</Link>
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight">Every drop monitored. Every complaint answered.</h2>
          <p className="mt-3 max-w-md text-blue-100">A hackathon prototype for AI-assisted water distribution and citizen grievance management for Butibori Nagar Parishad.</p>
        </div>
        <p className="text-xs text-blue-100/80">Prototype for Butibori Nagar Parishad.</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="flex w-full max-w-md flex-col items-center">
          <Link href="/" className="mb-8 flex items-center gap-2 self-start font-semibold text-blue-700 lg:hidden"><Droplets className="size-5" /> JalRakshak AI</Link>
          {title && <h1 className="self-start text-2xl font-semibold tracking-tight">{title}</h1>}
          {subtitle && <p className="mb-6 mt-1 self-start text-sm text-muted-foreground">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}
