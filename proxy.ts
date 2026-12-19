import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

/**
 * Clerk runs on every page and API route so `auth()` works server-side.
 * Dashboard pages require a signed-in user (signed-out visitors go to /login).
 * Role checks happen server-side in layouts and API routes, from the stored user record.
 */
const isProtected = createRouteMatcher(["/admin(.*)", "/officer(.*)", "/citizen(.*)", "/onboarding(.*)", "/go"]);

export default clerkMiddleware(
  async (auth, req) => {
    if (isProtected(req)) await auth.protect();
  },
  { signInUrl: "/login", signUpUrl: "/register" },
);

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
