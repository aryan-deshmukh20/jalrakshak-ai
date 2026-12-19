import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { I18nProvider } from "@/components/i18n";
import { FirebaseAnalytics } from "@/components/firebase-analytics";
import { ClerkProvider } from "@clerk/nextjs";
import { shadcn } from "@clerk/ui/themes";

const sans = Inter({ variable: "--font-sans", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "JalRakshak AI – Smart Water Management (Prototype)",
  description:
    "Hackathon prototype: AI-assisted water distribution, monitoring and citizen complaint management for Butibori Nagar Parishad.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2563eb",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} h-full bg-slate-50 antialiased`} style={{ colorScheme: "light" }}>
      <body className="min-h-full bg-slate-50">
        <ClerkProvider
          appearance={{ theme: shadcn }}
          signInUrl="/login"
          signUpUrl="/register"
          signInFallbackRedirectUrl="/go"
          signUpFallbackRedirectUrl="/onboarding"
          afterSignOutUrl="/"
        >
          <I18nProvider>{children}</I18nProvider>
          <Toaster richColors position="top-center" />
          <FirebaseAnalytics />
        </ClerkProvider>
      </body>
    </html>
  );
}
