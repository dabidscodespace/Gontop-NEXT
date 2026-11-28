import { z } from "zod";

import { AppError } from "@/lib/money";

/**
 * Product descriptions are stored as a JSON document of typed blocks. Rendering
 * uses React elements only, so no raw HTML reaches the storefront. Descriptions
 * saved before the block editor existed are plain HTML and are kept as "legacy".
 */

const blockId = z.string().trim().min(1).max(40);
const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => value === "" || (value.startsWith("/") && !value.startsWith("//")) || value.startsWith("https://"),
    "Use an uploaded image or an https link.",
  );

export const descriptionBlockSchema = z.discriminatedUnion("type", [
  z.object({ id: blockId, type: z.literal("heading"), text: z.string().trim().max(200) }),
  z.object({ id: blockId, type: z.literal("text"), text: z.string().trim().max(5000) }),
  z.object({
    id: blockId,
    type: z.literal("list"),
    items: z.array(z.string().trim().max(300)).max(50),
  }),
  z.object({
    id: blockId,
    type: z.literal("image"),
    url: imageUrl,
    alt: z.string().trim().max(200),
    caption: z.string().trim().max(300),
  }),
  z.object({
    id: blockId,
    type: z.literal("note"),
    tone: z.enum(["info", "warning"]),
    text: z.string().trim().max(1000),
  }),
]);

export type DescriptionBlock = z.infer<typeof descriptionBlockSchema>;
export type DescriptionBlockType = DescriptionBlock["type"];

const documentSchema = z.object({
  version: z.literal(1),
  blocks: z.array(descriptionBlockSchema).max(100),
});

export type ParsedDescription =
  | { kind: "empty" }
  | { kind: "blocks"; blocks: DescriptionBlock[] }
  | { kind: "legacy"; html: string };

export function parseDescription(raw: string): ParsedDescription {
  const value = raw.trim();
  if (!value) return { kind: "empty" };
  try {
    const parsed = documentSchema.safeParse(JSON.parse(value));
    if (parsed.success) return { kind: "blocks", blocks: parsed.data.blocks };
  } catch {
    // Not JSON: treat as a legacy HTML description.
  }
  return { kind: "legacy", html: raw };
}

export function serializeDescription(blocks: DescriptionBlock[]): string {
  if (blocks.length === 0) return "";
  return JSON.stringify({ version: 1, blocks });
}

/**
 * Server-side guard for saves. Block documents are re-validated and normalized;
 * an untouched legacy HTML value is passed through unchanged.
 */
export function normalizeProductDescription(raw: string): string {
  const parsed = parseDescription(raw);
  if (parsed.kind === "empty") return "";
  if (parsed.kind === "legacy") {
    if (raw.trim().startsWith("{")) throw new AppError("The product description format is invalid.", 422);
    return raw;
  }
  return serializeDescription(parsed.blocks);
}

/** Converts a legacy HTML description into paragraph blocks so it can be edited. */
export function legacyHtmlToBlocks(html: string, makeId: () => string): DescriptionBlock[] {
  const text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6])>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

  return text
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map<DescriptionBlock>((chunk) => {
      const lines = chunk.split("\n").map((line) => line.trim()).filter(Boolean);
      if (lines.length > 1 && lines.every((line) => /^[-•*]\s+/.test(line))) {
        return { id: makeId(), type: "list", items: lines.map((line) => line.replace(/^[-•*]\s+/, "")) };
      }
      return { id: makeId(), type: "text", text: lines.join("\n") };
    });
}
