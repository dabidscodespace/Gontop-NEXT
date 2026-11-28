import "server-only";

import { eq } from "drizzle-orm";

import { settings } from "@/db/schema";
import { getDb } from "@/lib/db";
import {
  DEFAULT_GAME_VERIFICATION,
  packKeyFromName,
  gameVerificationConfigSchema,
  type GameVerificationConfig,
  type GameVerificationRule,
} from "@/lib/game-verification";
import { AppError } from "@/lib/money";

const SETTINGS_KEY = "game_verification";
const NOT_FOUND = "User ID / Player ID not found.";
const BUSY = "Validation service is busy. Please try again.";
const CONNECTION_ERROR = "Connection error. Please try again.";
const FETCH_TIMEOUT_MS = 30_000;
const RETRY_DELAY_MS = 400;

const REGION_NAMES: Record<string, string> = {
  bd: "Bangladesh",
  bangladesh: "Bangladesh",
  id: "Indonesia",
  ph: "Philippines",
  my: "Malaysia",
  sg: "Singapore",
  ru: "Russia",
  tr: "Turkey",
};

/** claimedPacks: first-purchase bonus packs (e.g. "50+50") the account has already used. */
export type VerifiedGameAccount = { username: string; region: string; claimedPacks: string[] };

type ProviderResult =
  | { ok: true; username: string; region: string; claimedPacks: string[] }
  | { ok: false; error: string };
type HttpResult = { status: number; body: unknown } | { error: string };
type Json = Record<string, unknown>;

export async function getGameVerificationConfig(): Promise<GameVerificationConfig> {
  const db = await getDb();
  const rows = await db.select().from(settings).where(eq(settings.key, SETTINGS_KEY)).limit(1);
  const stored = rows[0]?.value;
  if (stored === undefined || stored === null) return DEFAULT_GAME_VERIFICATION;

  // A corrupt stored config must not silently disable checks at checkout.
  const parsed = gameVerificationConfigSchema.safeParse(stored);
  if (!parsed.success) {
    throw new AppError("Game verification settings are invalid. Save them again in the admin panel.", 500);
  }
  return parsed.data;
}

export async function saveGameVerificationConfig(config: GameVerificationConfig) {
  const db = await getDb();
  await db
    .insert(settings)
    .values({ key: SETTINGS_KEY, value: config })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: config, updatedAt: new Date() },
    });
}

/**
 * Called at checkout. Returns null when verification does not apply to this game,
 * otherwise the verified account, or throws an AppError (fail closed).
 */
/** Public part of an active rule, for the storefront. Null when verification does not apply. */
export async function getStorefrontVerification(gameId: number) {
  try {
    const config = await getGameVerificationConfig();
    if (!config.enabled) return null;
    const rule = config.rules.find((r) => r.gameId === gameId && r.enabled);
    if (!rule || !config.sources[rule.source].enabled) return null;
    return { gameId, uidFieldId: rule.uidFieldId, serverFieldId: rule.serverFieldId };
  } catch (error) {
    console.error("[game-verification] storefront lookup failed:", error);
    return null;
  }
}

export async function verifyGameAccount(
  gameId: number,
  values: Record<string, string>,
): Promise<VerifiedGameAccount | null> {
  const config = await getGameVerificationConfig();
  if (!config.enabled) return null;

  const rule = config.rules.find((r) => r.gameId === gameId && r.enabled);
  if (!rule || !config.sources[rule.source].enabled) return null;

  const uid = (values[rule.uidFieldId] ?? "").trim();
  const serverInput = rule.serverFieldId ? (values[rule.serverFieldId] ?? "").trim() : "";
  return runVerification(config, rule, uid, serverInput);
}

/** Admin "test" action. Runs the saved rule regardless of the enabled switches. */
export async function testGameVerification(gameId: number, uid: string, serverInput: string) {
  const config = await getGameVerificationConfig();
  const rule = config.rules.find((r) => r.gameId === gameId);
  if (!rule) throw new AppError("Save a verification rule for this game first.", 404);
  return runVerification(config, rule, uid.trim(), serverInput.trim());
}

async function runVerification(
  config: GameVerificationConfig,
  rule: GameVerificationRule,
  uid: string,
  serverInput: string,
): Promise<VerifiedGameAccount> {
  if (!uid) throw new AppError("Player ID is required.", 422);
  if (rule.serverFieldId && !serverInput) throw new AppError("Server ID is required.", 422);

  const option = rule.serverOptions.find((o) => o.value === serverInput);
  const serverCode = option ? option.code : serverInput;
  const baseUrl = config.sources[rule.source].baseUrl;

  const result =
    rule.source === "elitedias"
      ? await checkEliteDias(baseUrl, rule, uid, serverCode)
      : await checkLerha(baseUrl, rule, uid, serverCode);

  if (!result.ok) throw new AppError(result.error, 422);

  const region = result.region.toLowerCase();
  if (rule.blockedRegions.includes(region)) {
    throw new AppError(
      `Your account is from ${regionName(region)}. This region is not eligible for this product.`,
      422,
    );
  }
  if (rule.allowedRegions.length && !rule.allowedRegions.includes(region)) {
    throw new AppError(
      `Your account is from ${regionName(region)}. This product is for ${rule.productRegionLabel || "this region"} only.`,
      422,
    );
  }

  return { username: result.username, region: result.region.toUpperCase(), claimedPacks: result.claimedPacks };
}

// ── Lerha ───────────────────────────────────────────────────────────────────

async function checkLerha(baseUrl: string, rule: GameVerificationRule, uid: string, zone: string): Promise<ProviderResult> {
  const url = new URL(`${baseUrl.replace(/\/+$/, "")}/${encodeURIComponent(rule.providerGameCode)}`);
  url.searchParams.set("id", uid);
  if (rule.sendZone && zone) url.searchParams.set("zone", zone);

  const response = await request(url.toString(), { headers: { Accept: "application/json" } });
  if ("error" in response) return fail(response.error);

  const body = isRecord(response.body) ? response.body : null;
  const data = body && isRecord(body.data) ? body.data : {};
  const username = text(data.username) || text(data.nickname);

  // Same success test as the legacy checker: the provider signals success with code 200 and a name.
  if (body && body.code === 200 && username) {
    // Provider lists first-purchase bonus packs with status false once they are used.
    const items = Array.isArray(data.item) ? data.item : [];
    const claimedPacks = items
      .filter((item) => isRecord(item) && item.status === false)
      .map((item) => packKeyFromName(text(isRecord(item) ? item.name : "")))
      .filter(Boolean);
    return {
      ok: true,
      username,
      region: text(data.region) || text(data.zone) || rule.defaultRegion,
      claimedPacks,
    };
  }
  return fail(NOT_FOUND);
}

// ── EliteDias ───────────────────────────────────────────────────────────────

async function checkEliteDias(baseUrl: string, rule: GameVerificationRule, uid: string, serverCode: string): Promise<ProviderResult> {
  // Try the mapped server first, then the configured fallbacks (PHP behaviour).
  const candidates = serverCode ? [serverCode, ...rule.eliteServerFallbacks] : [...rule.eliteServerFallbacks];
  const servers = candidates.length ? [...new Set(candidates)] : [""];

  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36",
    ...(site ? { Origin: site, Referer: `${site}/` } : {}),
  };

  let lastBody: Json | null = null;
  let lastError = "";

  outer: for (const server of servers) {
    for (let attempt = 1; attempt <= Math.max(1, rule.eliteRetries); attempt++) {
      const response = await request(baseUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ game: rule.providerGameCode, userid: uid, serverid: server }),
      });

      if ("error" in response) {
        lastError = response.error;
        await sleep(RETRY_DELAY_MS);
        continue;
      }

      const body = isRecord(response.body) ? response.body : null;
      lastBody = body;
      if (!body) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }

      const parsed = parseEliteDias(body, rule);
      if (parsed.ok) return parsed;

      const valid = text(body.valid).toLowerCase();
      const status = text(body.status).toLowerCase();
      const message = text(body.message || body.error).toLowerCase();
      const temporary =
        response.status === 429 ||
        response.status === 403 ||
        valid === "error" ||
        status === "error" ||
        message.includes("unable to get a valid response") ||
        message.includes("maintenance") ||
        message.includes("rate");

      if (temporary) {
        await sleep(500);
        continue;
      }
      if (valid === "invalid") break outer;
    }
  }

  if (lastBody && text(lastBody.message || lastBody.error).toLowerCase().includes("unable to get a valid response")) {
    return fail(BUSY);
  }
  if (lastError) return fail(lastError);
  return fail(NOT_FOUND);
}

function parseEliteDias(body: Json, rule: GameVerificationRule): ProviderResult {
  let username = "";
  for (const key of ["name", "username", "nickname"]) {
    const value = text(body[key]);
    if (value && value.toLowerCase() !== "na") {
      username = value;
      break;
    }
  }

  if (text(body.valid).toLowerCase() === "valid" && username) {
    return { ok: true, username, region: text(body.region) || rule.defaultRegion || "GLOBAL", claimedPacks: [] };
  }
  return fail(NOT_FOUND);
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

async function request(url: string, init: RequestInit): Promise<HttpResult> {
  try {
    const response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    const raw = await response.text();
    let body: unknown = null;
    try {
      body = JSON.parse(raw);
    } catch {
      body = null;
    }
    return { status: response.status, body };
  } catch {
    return { error: CONNECTION_ERROR };
  }
}

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

function regionName(code: string) {
  if (!code) return "an unknown region";
  return REGION_NAMES[code.toLowerCase()] ?? code.toUpperCase();
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
