import "server-only";
import { createAdapterFactory, type CleanedWhere } from "better-auth/adapters";
import { COLLECTIONS, store, type Doc } from "@/lib/db/store";

/**
 * Better Auth adapter backed by our DataStore (Firestore or local JSON).
 * Collections are small for this application, so filtering happens in memory
 * after an equality pre-filter where possible.
 */
const MODEL_TO_COLLECTION: Record<string, string> = {
  user: COLLECTIONS.users,
  session: COLLECTIONS.sessions,
  account: COLLECTIONS.accounts,
  verification: COLLECTIONS.verifications,
};

function colFor(model: string) {
  return MODEL_TO_COLLECTION[model] ?? `auth_${model}`;
}

function matches(record: Doc, clause: CleanedWhere): boolean {
  const v = record[clause.field] as unknown;
  const val = clause.value as unknown;
  const ci = clause.mode === "insensitive";
  const eq = (a: unknown, b: unknown) =>
    ci && typeof a === "string" && typeof b === "string"
      ? a.toLowerCase() === b.toLowerCase()
      : a === b;
  switch (clause.operator) {
    case "in":
      return Array.isArray(val) && val.some((x) => eq(v, x));
    case "not_in":
      return Array.isArray(val) && !val.some((x) => eq(v, x));
    case "ne":
      return val === null ? v != null : !eq(v, val);
    case "contains":
      return typeof v === "string" && typeof val === "string" && v.includes(val);
    case "starts_with":
      return typeof v === "string" && typeof val === "string" && v.startsWith(val);
    case "ends_with":
      return typeof v === "string" && typeof val === "string" && v.endsWith(val);
    case "gt":
      return val != null && (v as number) > (val as number);
    case "gte":
      return val != null && (v as number) >= (val as number);
    case "lt":
      return val != null && (v as number) < (val as number);
    case "lte":
      return val != null && (v as number) <= (val as number);
    default:
      return val === null ? v == null : eq(v, val);
  }
}

async function query(model: string, where: CleanedWhere[] = []): Promise<Doc[]> {
  const col = colFor(model);
  const eqClause = where.find(
    (w) => (!w.operator || w.operator === "eq") && w.mode !== "insensitive" && w.value !== null && w.connector !== "OR",
  );
  const rows = eqClause
    ? await store().where(col, eqClause.field, eqClause.value)
    : await store().list(col);
  if (!where.length) return rows;
  const and = where.filter((w) => w.connector !== "OR");
  const or = where.filter((w) => w.connector === "OR");
  return rows.filter(
    (r) => and.every((c) => matches(r, c)) && (or.length === 0 || or.some((c) => matches(r, c))),
  );
}

function pick(row: Doc, select?: string[]) {
  if (!select?.length) return row;
  return Object.fromEntries(Object.entries(row).filter(([k]) => select.includes(k) || k === "id"));
}

export const storeAdapter = () =>
  createAdapterFactory({
    config: {
      adapterId: "jalrakshak-store",
      adapterName: "JalRakshak Store Adapter",
      usePlural: false,
      supportsDates: false,
      supportsBooleans: true,
      supportsJSON: false,
      supportsArrays: false,
    },
    adapter: () => ({
      create: async ({ model, data }) => {
        const doc = { ...(data as Record<string, unknown>) } as Doc;
        if (!doc.id) doc.id = crypto.randomUUID();
        await store().set(colFor(model), doc);
        return doc as never;
      },
      findOne: async ({ model, where, select }) => {
        const rows = await query(model, where);
        return (rows[0] ? pick(rows[0], select) : null) as never;
      },
      findMany: async ({ model, where, limit, offset, sortBy }) => {
        let rows = await query(model, where);
        if (sortBy) {
          rows = rows.sort((a, b) => {
            const av = a[sortBy.field] as string | number;
            const bv = b[sortBy.field] as string | number;
            const c = av < bv ? -1 : av > bv ? 1 : 0;
            return sortBy.direction === "asc" ? c : -c;
          });
        }
        if (offset) rows = rows.slice(offset);
        if (limit !== undefined) rows = rows.slice(0, limit);
        return rows as never;
      },
      count: async ({ model, where }) => (await query(model, where)).length,
      update: async ({ model, where, update }) => {
        const rows = await query(model, where);
        if (!rows[0]) return null;
        return (await store().update(colFor(model), rows[0].id, update as Partial<Doc>)) as never;
      },
      updateMany: async ({ model, where, update }) => {
        const rows = await query(model, where);
        for (const r of rows) await store().update(colFor(model), r.id, update as Partial<Doc>);
        return rows.length;
      },
      delete: async ({ model, where }) => {
        const rows = await query(model, where);
        for (const r of rows) await store().remove(colFor(model), r.id);
      },
      deleteMany: async ({ model, where }) => {
        const rows = await query(model, where);
        for (const r of rows) await store().remove(colFor(model), r.id);
        return rows.length;
      },
    }),
  });
