import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth/auth";
import { ensureSeeded } from "@/lib/services/seed";

const handler = toNextJsHandler(auth);

export async function GET(req: Request) {
  await ensureSeeded();
  return handler.GET(req);
}
export async function POST(req: Request) {
  await ensureSeeded();
  return handler.POST(req);
}
