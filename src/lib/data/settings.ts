import "server-only";
import { db } from "@/lib/db";

const SETTINGS_ID = "default";

/** Creates the singleton row with schema-default placeholder values on first read — no seed step required. */
export async function getPlatformSettings() {
  return db.platformSettings.upsert({
    where: { id: SETTINGS_ID },
    update: {},
    create: { id: SETTINGS_ID },
  });
}
