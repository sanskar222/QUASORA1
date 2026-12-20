import { db } from "@/db";
import { menu } from "@/db/schema";
import { eq } from "drizzle-orm";
import Diner from "./diner";
export const dynamic = "force-dynamic";
export default async function Page() {
  return (
    <Diner
      initial={await db
        .select()
        .from(menu)
        .where(eq(menu.available, true))
        .orderBy(menu.id)}
    />
  );
}
