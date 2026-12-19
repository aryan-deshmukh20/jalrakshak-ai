import { HttpError, handle, requireApiRole } from "@/lib/auth/session";
import { COLLECTIONS, store } from "@/lib/db/store";
import { repo } from "@/lib/services/repo";
import { saveImage } from "@/lib/services/uploads";
import type { Complaint, ComplaintEvent, ComplaintStatus, Priority } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/complaints/[id]">) {
  return handle(async () => {
    const user = await requireApiRole();
    const { id } = await ctx.params;
    const c = await repo.complaint(id);
    if (!c) throw new HttpError(404, "Complaint not found");
    if (user.role === "citizen" && c.citizenId !== user.id) throw new HttpError(404, "Complaint not found");
    if (user.role === "officer" && c.assignedOfficerId !== user.id) throw new HttpError(403, "Not assigned to you");
    return c;
  });
}

const ADMIN_ACTIONS = ["review", "approve", "reject", "assign", "priority"] as const;
const OFFICER_ACTIONS = ["accept", "start", "resolve", "photo"] as const;
const CITIZEN_ACTIONS = ["edit"] as const;

export async function PATCH(req: Request, ctx: RouteContext<"/api/complaints/[id]">) {
  return handle(async () => {
    const user = await requireApiRole();
    const { id } = await ctx.params;
    const c = await repo.complaint(id);
    if (!c) throw new HttpError(404, "Complaint not found");

    const isForm = req.headers.get("content-type")?.includes("multipart/form-data");
    const body: Record<string, FormDataEntryValue | string | undefined> = isForm
      ? Object.fromEntries((await req.formData()).entries())
      : await req.json();
    const action = String(body.action ?? "");
    const note = body.note ? String(body.note).slice(0, 500) : undefined;
    const now = new Date().toISOString();
    const patch: Partial<Complaint> = { updatedAt: now };
    const event = (status: ComplaintEvent["status"], n?: string): ComplaintEvent => ({ status, at: now, by: user.name, note: n });
    const transition = (from: ComplaintStatus[], to: ComplaintStatus) => {
      if (!from.includes(c.status)) throw new HttpError(409, `Cannot move from "${c.status}" to "${to}"`);
      patch.status = to;
      patch.history = [...c.history, event(to, note)];
    };

    if ((ADMIN_ACTIONS as readonly string[]).includes(action)) {
      if (user.role !== "admin") throw new HttpError(403, "Only administrators can do this");
      switch (action) {
        case "review": transition(["Submitted"], "Under Review"); break;
        case "approve": transition(["Submitted", "Under Review"], "Approved"); break;
        case "reject":
          transition(["Submitted", "Under Review", "Approved"], "Rejected");
          patch.adminNote = note ?? "Rejected after verification";
          break;
        case "priority": {
          const p = String(body.priority) as Priority;
          if (!["Low", "Medium", "High", "Urgent"].includes(p)) throw new HttpError(400, "Invalid priority");
          patch.priority = p;
          break;
        }
        case "assign": {
          const officers = await repo.officers();
          const officer = officers.find((o) => o.id === String(body.officerId));
          if (!officer) throw new HttpError(400, "Choose a field officer");
          transition(["Approved", "Assigned"], "Assigned");
          patch.history = [...c.history, event("Assigned", `Assigned to ${officer.name}${note ? ` – ${note}` : ""}`)];
          patch.assignedOfficerId = officer.id;
          patch.assignedOfficerName = officer.name;
          patch.acceptedByOfficer = false;
          await repo.notify({ audience: `user:${officer.id}`, type: "complaint", title: `New task ${c.id}`, body: `${c.zoneName}: ${c.description.slice(0, 80)}` });
          break;
        }
      }
    } else if ((OFFICER_ACTIONS as readonly string[]).includes(action)) {
      if (user.role !== "officer" || c.assignedOfficerId !== user.id) throw new HttpError(403, "Only the assigned officer can update this task");
      switch (action) {
        case "accept":
          if (c.status !== "Assigned") throw new HttpError(409, "Task is not awaiting acceptance");
          patch.acceptedByOfficer = true;
          patch.history = [...c.history, event("Accepted", note)];
          break;
        case "start": transition(["Assigned"], "In Progress"); patch.acceptedByOfficer = true; break;
        case "photo":
        case "resolve": {
          const photo = body.photo;
          if (photo instanceof File && photo.size > 0) patch.resolutionPhotoUrl = await saveImage(photo, "resolutions");
          if (action === "resolve") {
            if (!patch.resolutionPhotoUrl && !c.resolutionPhotoUrl && !c.isSample) throw new HttpError(400, "Upload a resolution photo first");
            transition(["In Progress"], "Resolved");
            patch.resolutionNote = note ?? "Resolved";
          } else if (!patch.resolutionPhotoUrl) throw new HttpError(400, "Choose a photo");
          break;
        }
      }
    } else if ((CITIZEN_ACTIONS as readonly string[]).includes(action)) {
      if (user.role !== "citizen" || c.citizenId !== user.id) throw new HttpError(403, "You can only edit your own complaint");
      if (c.status !== "Submitted") throw new HttpError(409, "Complaint can no longer be edited");
      const d = String(body.description ?? "").trim();
      if (d.length < 5) throw new HttpError(400, "Description too short");
      patch.description = d.slice(0, 1000);
    } else {
      throw new HttpError(400, "Unknown action");
    }

    const updated = await store().update(COLLECTIONS.complaints, id, patch);
    if (patch.status && patch.status !== c.status) {
      await repo.notify({ audience: `user:${c.citizenId}`, type: "complaint", title: `Complaint ${c.id}: ${patch.status}`, body: note ?? `Status changed to ${patch.status}` });
    }
    return updated;
  });
}
