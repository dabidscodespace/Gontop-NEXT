import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson } from "@/lib/api";
import { assertSameOrigin } from "@/lib/auth";
import { AppError } from "@/lib/money";
import { rateLimit } from "@/lib/rate-limit";
import { verifyGameAccount } from "@/lib/services/game-verification";

const bodySchema = z.object({
  gameId: z.number().int().positive(),
  playerFields: z.record(z.string(), z.string().max(300)),
});

export async function POST(request: Request) {
  try {
    await assertSameOrigin(request);

    // Public lookup (no login needed), so rate-limit per client IP.
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    const limited = rateLimit(`verify:${ip}`, 30, 60 * 1000);
    if (!limited.ok) {
      return NextResponse.json(
        { ok: false, error: "Too many checks. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(limited.retryAfter) } },
      );
    }

    const { gameId, playerFields } = bodySchema.parse(await readJson(request));
    const account = await verifyGameAccount(gameId, playerFields);
    if (!account) throw new AppError("Account check is not available for this game.", 404);

    return NextResponse.json({
      ok: true,
      username: account.username,
      region: account.region,
      claimedPacks: account.claimedPacks,
    });
  } catch (error) {
    return jsonError(error);
  }
}
