import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
export const menu = pgTable("menu", {
  id: serial().primaryKey(),
  name: text().notNull(),
  description: text().notNull(),
  category: text().notNull(),
  image: text().notNull(),
  price: integer().notNull(),
  veg: boolean().notNull(),
  available: boolean().notNull(),
  featured: boolean().notNull(),
});
export const orders = pgTable(
  "orders",
  {
    id: serial().primaryKey(),
    token: text().notNull().unique(),
    seat: integer().notNull(),
    note: text().notNull(),
    status: text().notNull().default("New"),
    created: timestamp({ withTimezone: true }).defaultNow().notNull(),
    total: integer().notNull(),
    items: jsonb()
      .$type<{ name: string; qty: number; price: number }[]>()
      .notNull(),
  },
  (t) => [index("order_state").on(t.status, t.created)],
);
export type Dish = typeof menu.$inferSelect;
export type Ticket = Omit<typeof orders.$inferSelect, "created" | "token"> & {
  created: string;
};
