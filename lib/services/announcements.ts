import "server-only";

import { eq } from "drizzle-orm";

import { settings } from "@/db/schema";
import { parseAnnouncements, type Announcement } from "@/lib/announcements";
import { getDb } from "@/lib/db";

const ANNOUNCEMENTS_KEY = "announcements";

export async function getAnnouncements(): Promise<Announcement[]> {
  const db = await getDb();
  const rows = await db
    .select({ value: settings.value })
    .from(settings)
    .where(eq(settings.key, ANNOUNCEMENTS_KEY))
    .limit(1);
  return parseAnnouncements(rows[0]?.value);
}

export async function saveAnnouncements(items: Announcement[]) {
  const db = await getDb();
  await db
    .insert(settings)
    .values({ key: ANNOUNCEMENTS_KEY, value: items })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: items, updatedAt: new Date() },
    });
}

/** The first enabled homepage announcement, in list order. */
export async function getHomeAnnouncement() {
  const items = await getAnnouncements();
  return items.find((item) => item.enabled && item.target === "homepage") ?? null;
}

/** A product-specific announcement wins over one set for every product. */
export async function getProductAnnouncement(productId: number) {
  const enabled = (await getAnnouncements()).filter((item) => item.enabled);
  return (
    enabled.find(
      (item) => item.target === "selected_products" && item.productIds.includes(productId),
    ) ??
    enabled.find((item) => item.target === "all_products") ??
    null
  );
}
