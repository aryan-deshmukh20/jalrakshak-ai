import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { CATEGORY_LABELS, CATEGORY_PRIORITY } from "@/lib/services/constants";
import { repo } from "@/lib/services/repo";
import { saveImage } from "@/lib/services/uploads";
import type { Complaint, ComplaintCategory } from "@/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return handle(async () => {
    const user = await requireApiRole();
    const all = await repo.complaints();
    if (user.role === "admin") return all;
    if (user.role === "officer") return all.filter((c) => c.assignedOfficerId === user.id);
    return all.filter((c) => c.citizenId === user.id);
  });
}

function newId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (const b of crypto.getRandomValues(new Uint8Array(6))) s += alphabet[b % alphabet.length];
  return `JRK-${s}`;
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireApiRole(["citizen"]);
    const form = await req.formData();
    const category = String(form.get("category") ?? "") as ComplaintCategory;
    if (!CATEGORY_LABELS[category]) throw new HttpError(400, "Choose a complaint category");
    const description = String(form.get("description") ?? "").trim().slice(0, 1000);
    if (description.length < 5) throw new HttpError(400, "Please describe the problem (at least 5 characters)");
    const zoneId = String(form.get("zoneId") ?? "");
    const zone = await repo.zone(zoneId);
    if (!zone) throw new HttpError(400, "Choose your zone");
    const lat = form.get("lat") ? Number(form.get("lat")) : null;
    const lng = form.get("lng") ? Number(form.get("lng")) : null;
    const photo = form.get("photo");
    const photoUrl = photo instanceof File && photo.size > 0 ? await saveImage(photo, "complaints") : null;
    const now = new Date().toISOString();
    const complaint: Complaint = {
      id: newId(),
      category,
      description,
      photoUrl,
      resolutionPhotoUrl: null,
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
      address: String(form.get("address") ?? "").slice(0, 200) || undefined,
      zoneId: zone.id,
      zoneName: zone.name,
      status: "Submitted",
      priority: CATEGORY_PRIORITY[category] ?? "Medium",
      citizenId: user.id,
      citizenName: user.name,
      assignedOfficerId: null,
      assignedOfficerName: null,
      acceptedByOfficer: false,
      history: [{ status: "Submitted", at: now, by: user.name }],
      createdAt: now,
      updatedAt: now,
    };
    await store().set(COLLECTIONS.complaints, complaint as Complaint & Record<string, unknown>);
    await repo.notify({ audience: "role:admin", type: "complaint", title: `New complaint ${complaint.id}`, body: `${CATEGORY_LABELS[category]} in ${zone.name}` });
    return complaint;
  });
}
