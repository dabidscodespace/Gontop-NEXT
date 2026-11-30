import { z } from "zod";

/** Where an announcement appears. Admins pick one target per announcement. */
export const ANNOUNCEMENT_TARGETS = {
  homepage: "Homepage",
  all_products: "Every product page",
  selected_products: "Selected product pages",
} as const;

export type AnnouncementTarget = keyof typeof ANNOUNCEMENT_TARGETS;

export type Announcement = {
  id: string;
  /** Internal label shown only in admin. */
  name: string;
  enabled: boolean;
  target: AnnouncementTarget;
  /** Used only when target is "selected_products". */
  productIds: number[];
  title: string;
  body: string;
  /** Empty label hides the button; the close (X) control always stays. */
  buttonLabel: string;
  /** Relative path or http(s) URL. Empty means the button only closes the dialog. */
  buttonUrl: string;
};

export function isSafeLink(value: string) {
  return value === "" || /^(\/(?!\/)|https?:\/\/)/.test(value);
}

export function hasAnnouncementContent(item: Pick<Announcement, "title" | "body">) {
  return item.title.trim() !== "" || item.body.trim() !== "";
}

export const announcementSchema = z
  .object({
    name: z.string().trim().max(80),
    enabled: z.boolean(),
    target: z.enum(["homepage", "all_products", "selected_products"]),
    productIds: z.array(z.number().int().positive()),
    title: z.string().trim().max(120),
    body: z.string().trim().max(1000),
    buttonLabel: z.string().trim().max(40),
    buttonUrl: z
      .string()
      .trim()
      .max(300)
      .refine(isSafeLink, "Button link must start with / or https://."),
  })
  .superRefine((item, ctx) => {
    if (item.enabled && !hasAnnouncementContent(item)) {
      ctx.addIssue({
        code: "custom",
        path: ["title"],
        message: "Add a title or message before turning the announcement on.",
      });
    }
    if (item.target === "selected_products" && item.productIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["productIds"],
        message: "Pick at least one product.",
      });
    }
  });

/** Reads the stored JSON, dropping anything malformed. */
export function parseAnnouncements(raw: unknown): Announcement[] {
  if (!Array.isArray(raw)) return [];
  const items: Announcement[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Partial<Announcement>;
    if (typeof item.id !== "string" || !item.id) continue;
    items.push({
      id: item.id,
      name: typeof item.name === "string" ? item.name : "",
      enabled: item.enabled === true,
      target: item.target && item.target in ANNOUNCEMENT_TARGETS ? item.target : "homepage",
      productIds: Array.isArray(item.productIds)
        ? item.productIds.filter((id): id is number => Number.isInteger(id) && id > 0)
        : [],
      title: typeof item.title === "string" ? item.title : "",
      body: typeof item.body === "string" ? item.body : "",
      buttonLabel: typeof item.buttonLabel === "string" ? item.buttonLabel : "",
      buttonUrl: typeof item.buttonUrl === "string" ? item.buttonUrl : "",
    });
  }
  return items;
}
