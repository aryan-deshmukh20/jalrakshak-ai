import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { storeAdapter } from "./store-adapter";

export const auth = betterAuth({
  appName: "JalRakshak AI",
  secret:
    process.env.BETTER_AUTH_SECRET ??
    // Dev-only fallback so the demo boots. Always set BETTER_AUTH_SECRET in production.
    "jalrakshak-dev-secret-change-me-0123456789abcdef",
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: process.env.BETTER_AUTH_TRUSTED_ORIGINS?.split(",").filter(Boolean),
  database: storeAdapter(),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  user: {
    additionalFields: {
      // input:false => a client can never set its own role at sign-up.
      role: { type: "string", required: false, defaultValue: "citizen", input: false },
      zoneId: { type: "string", required: false, input: true },
      phone: { type: "string", required: false, input: true },
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
