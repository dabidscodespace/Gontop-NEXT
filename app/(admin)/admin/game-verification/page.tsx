import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { FlaskConical, ShieldCheck, TriangleAlert } from "lucide-react";

import { ActionForm } from "@/components/action-form";
import { Card, Field, inputCls, PageIdentity, selectCls } from "@/components/admin/ui";
import { GameVerificationEditor, type FieldOption } from "@/components/admin/game-verification-editor";
import { NoAccess } from "@/components/admin/no-access";
import { games, products, topupMethods, type ProductField } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { DEFAULT_GAME_VERIFICATION, type GameVerificationConfig } from "@/lib/game-verification";
import { hasPermission } from "@/lib/permissions";
import { isGroupGame } from "@/lib/game-groups";
import { getGameVerificationConfig } from "@/lib/services/game-verification";
import { saveGameVerificationAction, testGameVerificationAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminGameVerificationPage() {
  const { admin } = await getSession();
  if (!admin) redirect("/admin/login");
  if (!hasPermission(admin, "settings.manage")) return <NoAccess />;

  const db = await getDb();
  const [storedConfig, gameRows, productRows, fieldRows] = await Promise.all([
    getGameVerificationConfig().catch(() => null),
    db.select({ id: games.id, name: games.name, slug: games.slug }).from(games).orderBy(asc(games.name)),
    db.select({ id: products.id, name: products.name, gameId: products.gameId }).from(products).orderBy(asc(products.name)),
    db
      .select({ gameId: products.gameId, fields: products.fields, methodFields: topupMethods.fields })
      .from(products)
      .leftJoin(topupMethods, eq(products.topupMethodId, topupMethods.id)),
  ]);

  const config: GameVerificationConfig = storedConfig ?? DEFAULT_GAME_VERIFICATION;

  // Form fields come from each game's products, so the rule can only point at real customer fields.
  const fieldsByGame = new Map<number, Map<string, string>>();
  for (const row of fieldRows) {
    const fieldMap = fieldsByGame.get(row.gameId) ?? new Map<string, string>();
    for (const field of [...(row.fields as ProductField[]), ...((row.methodFields ?? []) as ProductField[])]) {
      if (!fieldMap.has(field.id)) fieldMap.set(field.id, field.label);
    }
    fieldsByGame.set(row.gameId, fieldMap);
  }
  const gameFields: Record<number, FieldOption[]> = Object.fromEntries(
    [...fieldsByGame].map(([gameId, fieldMap]) => [gameId, [...fieldMap].map(([id, label]) => ({ id, label }))]),
  );
  const gameOptions = gameRows
    .filter((g) => !isGroupGame(g.name))
    .map((g) => ({ id: g.id, name: g.name, slug: g.slug }));
  const gameIds = new Set(gameOptions.map((g) => g.id));
  const productOptions = productRows.filter((p) => gameIds.has(p.gameId));
  const gameName = (id: number) => gameOptions.find((g) => g.id === id)?.name ?? `Game #${id}`;

  return (
    <div className="space-y-5">
      <PageIdentity
        eyebrow="Checkout safety"
        title="Game verification"
        description="Confirm customers' game IDs with the provider before an order is placed. Configure the sources and the games to verify."
        icon={ShieldCheck}
        tone="slate"
        signal={config.enabled ? "Verification on" : "Verification off"}
      />

      {storedConfig === null ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          The saved verification settings could not be read, so defaults are shown. Checkout will fail until you save
          this page again.
        </div>
      ) : null}

      <ActionForm action={saveGameVerificationAction} submitLabel="Save verification">
        <GameVerificationEditor initial={config} games={gameOptions} products={productOptions} gameFields={gameFields} />
      </ActionForm>

      <Card
        title="Test a rule"
        icon={FlaskConical}
        description="Runs the saved rule against the provider using the same code as checkout. Works even when verification is off."
      >
        {config.rules.length === 0 ? (
          <p className="text-sm text-gray-500">Save at least one game rule first.</p>
        ) : (
          <ActionForm action={testGameVerificationAction} submitLabel="Run test">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Game">
                <select name="gameId" className={selectCls} defaultValue={config.rules[0]?.gameId}>
                  {config.rules.map((rule) => (
                    <option key={rule.gameId} value={rule.gameId}>
                      {gameName(rule.gameId)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Player ID">
                <input name="uid" className={inputCls} required />
              </Field>
              <Field label="Server value" hint="As the customer would enter it. Leave blank for games without servers.">
                <input name="server" className={inputCls} />
              </Field>
            </div>
          </ActionForm>
        )}
      </Card>
    </div>
  );
}
