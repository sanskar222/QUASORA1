import { db } from "@/db";
import { menu, orders } from "@/db/schema";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { NextRequest } from "next/server";
const json = Response.json.bind(Response);
const fail = (error: string, status = 400) => json({ error }, { status });
const allowed = (r: NextRequest) =>
  !process.env.STAFF_PASSWORD ||
  r.headers.get("x-staff") === process.env.STAFF_PASSWORD;
const fields = {
  id: orders.id,
  status: orders.status,
  items: orders.items,
  created: orders.created,
  note: orders.note,
  total: orders.total,
  seat: orders.seat,
};
export async function GET(r: NextRequest) {
  const p = r.nextUrl.searchParams;
  if (p.has("menu"))
    return json(
      await db
        .select()
        .from(menu)
        .where(eq(menu.available, true))
        .orderBy(menu.id),
    );
  if (p.has("track"))
    return json(
      await db
        .select(fields)
        .from(orders)
        .where(inArray(orders.token, p.getAll("track").slice(0, 30)))
        .orderBy(desc(orders.id)),
    );
  if (!allowed(r)) return fail("Staff password required", 401);
  if (p.has("manage"))
    return json(await db.select().from(menu).orderBy(menu.id));
  if (p.has("sales")) {
    const unit =
      p.get("sales") === "Daily"
        ? "day"
        : p.get("sales") === "Monthly"
          ? "month"
          : "year";
    const bucket = sql<string>`to_char(date_trunc(${unit},${orders.created} at time zone 'Asia/Kathmandu'),'YYYY-MM-DD')`;
    return json(
      await db
        .select({
          period: bucket,
          count: sql<number>`count(*)::int`,
          sales: sql<number>`sum(${orders.total})::float`,
        })
        .from(orders)
        .where(eq(orders.status, "Served"))
        .groupBy(sql`1`)
        .orderBy(sql`1 desc`),
    );
  }
  const active = await db
    .select(fields)
    .from(orders)
    .where(inArray(orders.status, ["New", "Preparing", "Ready"]))
    .orderBy(desc(orders.id));
  const history = p.has("history")
    ? await db
        .select(fields)
        .from(orders)
        .where(inArray(orders.status, ["Served", "Cancelled"]))
        .orderBy(desc(orders.id))
        .limit(100)
    : [];
  return json({ active, history, demo: !process.env.STAFF_PASSWORD });
}
const dish = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(70),
  description: z.string().trim().max(300),
  category: z.string().trim().min(1).max(32),
  price: z.number().int().min(1).max(100000),
  image: z
    .string()
    .max(600000)
    .regex(
      /^(https:\/\/|\/(hero|\d+)\.webp$|data:image\/(webp|jpeg|png);base64,)/,
    ),
  veg: z.boolean(),
  available: z.boolean(),
  featured: z.boolean(),
});
const order = z.object({
  token: z.uuid(),
  seat: z.number().int().min(1).max(100),
  note: z.string().max(400),
  items: z
    .array(
      z.object({
        id: z.number().int().positive(),
        qty: z.number().int().min(1).max(50),
        price: z.number(),
      }),
    )
    .min(1)
    .max(100),
});
export async function POST(r: NextRequest) {
  if (!r.headers.get("content-type")?.startsWith("application/json"))
    return fail("Expected JSON");
  const body = await r.json().catch(() => null);
  if (body?.action === "order") {
    const parsed = order.safeParse(body);
    if (!parsed.success) return fail("Check table and quantities");
    const { items, seat, note, token } = parsed.data;
    const rows = await db
      .select()
      .from(menu)
      .where(
        and(
          eq(menu.available, true),
          inArray(
            menu.id,
            items.map((i) => i.id),
          ),
        ),
      );
    if (
      rows.length !== items.length ||
      items.some((i) => !rows.some((d) => d.id === i.id && d.price === i.price))
    )
      return fail("Menu changed. Please review your cart.", 409);
    const lines = rows.map((d) => ({
      name: d.name,
      price: d.price,
      qty: items.find((i) => i.id === d.id)!.qty,
    }));
    await db
      .insert(orders)
      .values({
        seat,
        token,
        note,
        items: lines,
        total: lines.reduce((s, i) => s + i.price * i.qty, 0),
      })
      .onConflictDoNothing();
    return json({ ok: true });
  }
  if (!allowed(r)) return fail("Staff password required", 401);
  if (body?.action === "save") {
    const check = dish.safeParse(body);
    if (!check.success) return fail("Check dish details and image URL");
    const { id, ...data } = check.data;
    if (id) await db.update(menu).set(data).where(eq(menu.id, id));
    else await db.insert(menu).values(data);
  } else if (body?.action === "status") {
    const status = z.enum(["New", "Preparing", "Ready"]).safeParse(body.status);
    if (!status.success || !Number.isSafeInteger(body.id))
      return fail("Invalid ticket");
    const next = body.cancel
      ? "Cancelled"
      : { New: "Preparing", Preparing: "Ready", Ready: "Served" }[status.data];
    await db
      .update(orders)
      .set({ status: next })
      .where(and(eq(orders.id, body.id), eq(orders.status, status.data)));
  } else return fail("Invalid action");
  return json({ ok: true });
}
