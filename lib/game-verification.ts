import { z } from "zod";

// Shared (client-safe) types, defaults and validation for game UID verification.
// Ported from the WordPress RMT_Game_Validation class. Network calls live in
// lib/services/game-verification.ts.

export const VERIFICATION_SOURCES = ["lerha", "elitedias"] as const;
export type VerificationSource = (typeof VERIFICATION_SOURCES)[number];

export const SOURCE_LABELS: Record<VerificationSource, string> = {
  lerha: "Lerha (Akustore)",
  elitedias: "EliteDias",
};

export const SOURCE_DEFAULT_URLS: Record<VerificationSource, string> = {
  lerha: "https://lerha-terimaki-bosrike.akustorebd.com/api/game",
  elitedias: "https://api.elitedias.com/checkid",
};

export type ServerOption = { value: string; code: string; name: string };

export type GameVerificationRule = {
  gameId: number;
  enabled: boolean;
  source: VerificationSource;
  /** Lerha: endpoint path (e.g. mobile-legends-mgph). EliteDias: game code (e.g. genshin_us). */
  providerGameCode: string;
  /** Checkout field id holding the player/UID value. */
  uidFieldId: string;
  /** Checkout field id holding the server/zone value. Empty when the game has no server. */
  serverFieldId: string;
  /** Lerha only: send the server as the `zone` query parameter. */
  sendZone: boolean;
  /** Maps the customer's server choice to the provider's zone/server code. */
  serverOptions: ServerOption[];
  /** Region assumed when the provider does not return one. */
  defaultRegion: string;
  /** Lowercase region codes. Empty = no restriction. */
  allowedRegions: string[];
  /** Lowercase region codes that are refused. */
  blockedRegions: string[];
  /** Shown to the customer when their region is not allowed, e.g. "Indonesia". */
  productRegionLabel: string;
  /** EliteDias only: attempts per server before giving up on temporary errors. */
  eliteRetries: number;
  /** EliteDias only: extra server codes tried after the mapped one. */
  eliteServerFallbacks: string[];
};

export type GameVerificationConfig = {
  enabled: boolean;
  sources: Record<VerificationSource, { enabled: boolean; baseUrl: string }>;
  rules: GameVerificationRule[];
};

export const DEFAULT_GAME_VERIFICATION: GameVerificationConfig = {
  enabled: false,
  sources: {
    lerha: { enabled: true, baseUrl: SOURCE_DEFAULT_URLS.lerha },
    elitedias: { enabled: true, baseUrl: SOURCE_DEFAULT_URLS.elitedias },
  },
  rules: [],
};

export function newGameVerificationRule(gameId: number): GameVerificationRule {
  return {
    gameId,
    enabled: true,
    source: "lerha",
    providerGameCode: "",
    uidFieldId: "player_id",
    serverFieldId: "",
    sendZone: false,
    serverOptions: [],
    defaultRegion: "",
    allowedRegions: [],
    blockedRegions: [],
    productRegionLabel: "",
    eliteRetries: 2,
    eliteServerFallbacks: [],
  };
}

/** Ready-made rules for supported games. The owner adds one with a click. */
export const QUICK_SETUPS: { slug: string; label: string; rule: Partial<GameVerificationRule> }[] = [
  {
    slug: "mobile-legends",
    label: "Mobile Legends Bangladesh",
    rule: {
      source: "lerha",
      providerGameCode: "mobile-legends-mgph",
      sendZone: true,
      defaultRegion: "BD",
      allowedRegions: ["bd"],
      productRegionLabel: "Bangladesh",
    },
  },
];

// ── Text helpers for the admin editor ───────────────────────────────────────

/** One option per line: `value | code | name` (name optional). */
export function formatServerOptions(options: ServerOption[]) {
  return options.map((o) => [o.value, o.code, o.name].filter(Boolean).join(" | ")).join("\n");
}

export function parseServerOptions(text: string): ServerOption[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [value = "", code = "", name = ""] = line.split("|").map((part) => part.trim());
      return { value, code, name };
    });
}

/** Comma or newline separated list. */
export function parseList(text: string) {
  return text
    .split(/[,\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

// ── Validation ──────────────────────────────────────────────────────────────

const regionCode = z
  .string()
  .trim()
  .min(1)
  .max(10)
  .transform((value) => value.toLowerCase());

const sourceSchema = z.object({
  enabled: z.boolean(),
  baseUrl: z.url().max(300),
});

const ruleSchema = z
  .object({
    gameId: z.number().int().positive(),
    enabled: z.boolean(),
    source: z.enum(VERIFICATION_SOURCES),
    providerGameCode: z.string().trim().min(1, "Provider game code is required.").max(120),
    uidFieldId: z.string().trim().min(1, "Choose the UID field.").max(80),
    serverFieldId: z.string().trim().max(80),
    sendZone: z.boolean(),
    serverOptions: z
      .array(
        z.object({
          value: z.string().trim().min(1).max(80),
          code: z.string().trim().min(1).max(160),
          name: z.string().trim().max(80),
        }),
      )
      .max(60),
    defaultRegion: z.string().trim().max(40),
    allowedRegions: z.array(regionCode).max(20),
    blockedRegions: z.array(regionCode).max(20),
    productRegionLabel: z.string().trim().max(80),
    eliteRetries: z.number().int().min(1).max(5),
    eliteServerFallbacks: z.array(z.string().trim().max(80)).max(10),
  })
  .superRefine((rule, ctx) => {
    if (rule.source === "elitedias" && !rule.providerGameCode) {
      ctx.addIssue({ code: "custom", message: "EliteDias needs a game code.", path: ["providerGameCode"] });
    }
  });

export const gameVerificationConfigSchema = z
  .object({
    enabled: z.boolean(),
    sources: z.object({ lerha: sourceSchema, elitedias: sourceSchema }),
    rules: z.array(ruleSchema).max(200),
  })
  .superRefine((config, ctx) => {
    const seen = new Set<number>();
    config.rules.forEach((rule, index) => {
      if (seen.has(rule.gameId)) {
        ctx.addIssue({
          code: "custom",
          message: "Each game can only have one verification rule.",
          path: ["rules", index, "gameId"],
        });
      }
      seen.add(rule.gameId);
    });
  });

/**
 * Key for a first-purchase bonus pack, e.g. "50 + 50 Bonus" or "100 Diamonds - 50 + 50 Bonus" → "50+50".
 * Returns "" when the name has no such pack.
 */
export function packKeyFromName(name: string) {
  return name.match(/\d+\s*\+\s*\d+/)?.[0].replace(/\s+/g, "") ?? "";
}
