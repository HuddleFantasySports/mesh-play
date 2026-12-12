import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Neon's HTTP driver: no connection pool to manage, works in serverless functions.
const url = process.env.DATABASE_URL;
if (!url && process.env.NODE_ENV === "production") {
  throw new Error("DATABASE_URL is not set");
}

export const db = drizzle(neon(url ?? "postgresql://user:pass@localhost/placeholder"), { schema });
export { schema };
