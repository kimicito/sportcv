import "dotenv/config";
import { getDb } from "../api/queries/connection";
import { players } from "./schema";
import { eq } from "drizzle-orm";
async function main() {
  const db = getDb();
  await db.update(players).set({ slug: "daniel-a" }).where(eq(players.id, 1));
  console.log("done");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
