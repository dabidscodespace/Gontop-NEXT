"use client";

import { useState, type ReactNode } from "react";
import { Gamepad2, Plus, Trash2, TriangleAlert } from "lucide-react";

import { btnSecondary, Card, Field, inputCls, selectCls, textareaCls } from "@/components/admin/ui";
import {
  formatServerOptions,
  QUICK_SETUPS,
  parseList,
  parseServerOptions,
  SOURCE_LABELS,
  VERIFICATION_SOURCES,
  newGameVerificationRule,
  type GameVerificationConfig,
  type GameVerificationRule,
  type VerificationSource,
} from "@/lib/game-verification";

export type GameOption = { id: number; name: string; slug: string };
export type ProductOption = { id: number; name: string; gameId: number };
export type FieldOption = { id: string; label: string };

type EditableRule = Omit<
  GameVerificationRule,
  "serverOptions" | "allowedRegions" | "blockedRegions" | "eliteServerFallbacks"
> & {
  serverOptionsText: string;
  allowedRegionsText: string;
  blockedRegionsText: string;
  eliteServerFallbacksText: string;
};

// An empty server is written as "none" in the fallback list (PHP used '').
const NONE = "none";

function toEditable({
  serverOptions,
  allowedRegions,
  blockedRegions,
  eliteServerFallbacks,
  ...rest
}: GameVerificationRule): EditableRule {
  return {
    ...rest,
    serverOptionsText: formatServerOptions(serverOptions),
    allowedRegionsText: allowedRegions.join(", "),
    blockedRegionsText: blockedRegions.join(", "),
    eliteServerFallbacksText: eliteServerFallbacks.map((s) => s || NONE).join(", "),
  };
}

function fromEditable({
  serverOptionsText,
  allowedRegionsText,
  blockedRegionsText,
  eliteServerFallbacksText,
  ...rest
}: EditableRule): GameVerificationRule {
  return {
    ...rest,
    serverOptions: parseServerOptions(serverOptionsText),
    allowedRegions: parseList(allowedRegionsText).map((s) => s.toLowerCase()),
    blockedRegions: parseList(blockedRegionsText).map((s) => s.toLowerCase()),
    eliteServerFallbacks: parseList(eliteServerFallbacksText).map((s) => (s.toLowerCase() === NONE ? "" : s)),
  };
}

const SOURCE_HINTS: Record<VerificationSource, string> = {
  lerha: "The game code Lerha uses, e.g. mobile-legends-mgph, genshin-impact.",
  elitedias: "The game code EliteDias uses, e.g. racing_master_sea.",
};

const UID_PATTERN = /player|uid|user|account|game.?id/i;
const ZONE_PATTERN = /zone|server/i;

/** Guess the Player ID and Zone fields from a game's product form fields. */
function detectFields(fields: FieldOption[]) {
  const isZone = (f: FieldOption) => ZONE_PATTERN.test(`${f.id} ${f.label}`);
  const zone = fields.find(isZone);
  const uid = fields.find((f) => !isZone(f) && UID_PATTERN.test(`${f.id} ${f.label}`));
  return { uidFieldId: uid?.id ?? "", serverFieldId: zone?.id ?? "" };
}

export function GameVerificationEditor({
  initial,
  games,
  products,
  gameFields,
}: {
  initial: GameVerificationConfig;
  games: GameOption[];
  products: ProductOption[];
  gameFields: Record<number, FieldOption[]>;
}) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [sources, setSources] = useState(initial.sources);
  const [rules, setRules] = useState<EditableRule[]>(() => initial.rules.map(toEditable));
  const [pickedProductId, setPickedProductId] = useState("");

  const gameName = (id: number) => games.find((g) => g.id === id)?.name ?? `Game #${id}`;
  const fieldsFor = (gameId: number) => gameFields[gameId] ?? [];
  const fieldLabel = (gameId: number, fieldId: string) =>
    fieldsFor(gameId).find((f) => f.id === fieldId)?.label ?? fieldId;

  const updateRule = (gameId: number, patch: Partial<EditableRule>) =>
    setRules((prev) => prev.map((r) => (r.gameId === gameId ? { ...r, ...patch } : r)));

  const pickedProduct = products.find((p) => p.id === Number(pickedProductId));
  const pickedGame = pickedProduct ? games.find((g) => g.id === pickedProduct.gameId) : undefined;
  const pickedDetected = pickedProduct ? detectFields(fieldsFor(pickedProduct.gameId)) : null;
  const pickedPreset = QUICK_SETUPS.find((s) => s.slug === pickedGame?.slug);

  const addRule = () => {
    if (!pickedProduct || rules.some((r) => r.gameId === pickedProduct.gameId)) return;
    const detected = detectFields(fieldsFor(pickedProduct.gameId));
    const rule: GameVerificationRule = {
      ...newGameVerificationRule(pickedProduct.gameId),
      ...pickedPreset?.rule,
      uidFieldId: detected.uidFieldId,
      serverFieldId: detected.serverFieldId,
      sendZone: pickedPreset?.rule.sendZone ?? !!detected.serverFieldId,
    };
    setRules((prev) => [...prev, toEditable(rule)]);
    setEnabled(true);
    setPickedProductId("");
  };

  const removeRule = (gameId: number) => setRules((prev) => prev.filter((r) => r.gameId !== gameId));

  const config: GameVerificationConfig = {
    enabled,
    sources,
    rules: rules.map(fromEditable),
  };

  return (
    <>
      <input type="hidden" name="config" value={JSON.stringify(config)} />

      <Card title="How it works" icon={Gamepad2}>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-gray-600">
          <li>Add a game below. Its Player ID and Zone fields are filled in from the product form.</li>
          <li>At checkout, the customer&apos;s ID is checked with the provider, and the account name is shown.</li>
          <li>Orders are rejected if the check fails. Games without a rule are not checked.</li>
        </ol>
      </Card>

      <Card
        title="Verification switch"
        icon={Gamepad2}
        description="When on, checkout confirms the customer's game ID with the provider before placing the order."
      >
        <Toggle checked={enabled} onChange={setEnabled} label="Verify game IDs at checkout" />
      </Card>

      <Card
        title="Verified games"
        icon={Gamepad2}
        description="Only games listed here are verified. Each game has one rule."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={pickedProductId}
              onChange={(event) => setPickedProductId(event.target.value)}
              className={`${selectCls} h-9 w-72`}
              aria-label="Product to add"
            >
              <option value="">Choose a product</option>
              {games.map((game) => {
                const items = products.filter((p) => p.gameId === game.id);
                if (items.length === 0) return null;
                const added = rules.some((r) => r.gameId === game.id);
                return (
                  <optgroup key={game.id} label={added ? `${game.name} (added)` : game.name}>
                    {items.map((p) => (
                      <option key={p.id} value={p.id} disabled={added}>
                        {p.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <button
              type="button"
              onClick={addRule}
              disabled={!pickedProductId}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gray-900 px-3 text-xs font-bold text-white disabled:opacity-40"
            >
              <Plus className="size-3.5" /> Add game
            </button>
          </div>
        }
      >
        {pickedProduct && pickedDetected ? (
          <p className="mb-4 rounded-xl bg-gray-50 p-3 text-xs text-gray-600">
            {pickedPreset ? `Preset found for ${gameName(pickedProduct.gameId)}. ` : ""}
            Player ID field: <strong>{pickedDetected.uidFieldId ? fieldLabel(pickedProduct.gameId, pickedDetected.uidFieldId) : "not found"}</strong>
            {" · "}Zone field:{" "}
            <strong>{pickedDetected.serverFieldId ? fieldLabel(pickedProduct.gameId, pickedDetected.serverFieldId) : "none"}</strong>
          </p>
        ) : null}

        {rules.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
            No games are verified yet. Choose a product above and press Add game.
          </p>
        ) : (
          <div className="grid gap-4">
            {rules.map((rule) => {
              const fields = fieldsFor(rule.gameId);
              const uidMissing = !rule.uidFieldId || !fields.some((f) => f.id === rule.uidFieldId);
              const allowed = rule.allowedRegionsText.trim();
              return (
                <div key={rule.gameId} className="space-y-4 rounded-xl border border-gray-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="text-sm font-bold text-gray-900">{gameName(rule.gameId)}</p>
                        <p className="text-xs text-gray-500">
                          Products: {products.filter((p) => p.gameId === rule.gameId).map((p) => p.name).join(", ") || "none"}
                        </p>
                      </div>
                      <Toggle checked={rule.enabled} onChange={(value) => updateRule(rule.gameId, { enabled: value })} label="Active" />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeRule(rule.gameId)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700"
                    >
                      <Trash2 className="size-3.5" /> Remove
                    </button>
                  </div>

                  <p className="text-xs text-gray-600">
                    Checks the Player ID
                    {rule.serverFieldId ? " and Zone" : ""} with {SOURCE_LABELS[rule.source]}.{" "}
                    {allowed ? `Only customers from: ${allowed}.` : "Customers from any region are accepted."}
                  </p>

                  {uidMissing ? (
                    <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                      No Player ID field is set for this game. Pick one below, or add a Player ID field to the product form.
                    </p>
                  ) : null}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Player ID field" hint="The product form field that holds the player ID.">
                      <FieldSelect
                        value={rule.uidFieldId}
                        fields={fields}
                        onChange={(value) => updateRule(rule.gameId, { uidFieldId: value })}
                        allowNone={false}
                      />
                    </Field>
                    <Field label="Zone / server field" hint="Only for games that need a zone or server. Leave as None otherwise.">
                      <FieldSelect
                        value={rule.serverFieldId}
                        fields={fields}
                        onChange={(value) => updateRule(rule.gameId, { serverFieldId: value })}
                        allowNone
                      />
                    </Field>
                    <Field label="Provider" hint="Which service checks the account.">
                      <select
                        value={rule.source}
                        onChange={(event) => updateRule(rule.gameId, { source: event.target.value as VerificationSource })}
                        className={selectCls}
                      >
                        {VERIFICATION_SOURCES.map((key) => (
                          <option key={key} value={key}>
                            {SOURCE_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Game code at provider" hint={SOURCE_HINTS[rule.source]}>
                      <input
                        value={rule.providerGameCode}
                        onChange={(event) => updateRule(rule.gameId, { providerGameCode: event.target.value })}
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Only allow these regions" hint="Region codes, comma separated, e.g. bd. Leave empty to allow all.">
                      <input
                        value={rule.allowedRegionsText}
                        onChange={(event) => updateRule(rule.gameId, { allowedRegionsText: event.target.value })}
                        placeholder="e.g. bd"
                        className={inputCls}
                      />
                    </Field>
                    <Field label="Region name shown to customers" hint="Shown when a customer is outside the allowed regions.">
                      <input
                        value={rule.productRegionLabel}
                        onChange={(event) => updateRule(rule.gameId, { productRegionLabel: event.target.value })}
                        placeholder="Bangladesh"
                        className={inputCls}
                      />
                    </Field>
                  </div>

                  <details className="rounded-xl border border-gray-200 p-4">
                    <summary className="cursor-pointer text-xs font-bold text-gray-600">Advanced settings</summary>
                    <div className="mt-4 space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Default region" hint="Used when the provider does not return a region.">
                          <input
                            value={rule.defaultRegion}
                            onChange={(event) => updateRule(rule.gameId, { defaultRegion: event.target.value })}
                            className={inputCls}
                          />
                        </Field>
                        <Field label="Blocked regions" hint="Region codes, comma separated.">
                          <input
                            value={rule.blockedRegionsText}
                            onChange={(event) => updateRule(rule.gameId, { blockedRegionsText: event.target.value })}
                            placeholder="ru, tr"
                            className={inputCls}
                          />
                        </Field>
                      </div>
                      {rule.source === "lerha" ? (
                        <Toggle
                          checked={rule.sendZone}
                          onChange={(value) => updateRule(rule.gameId, { sendZone: value })}
                          label="Send the zone to the provider"
                        />
                      ) : null}
                      <Field label="Server mapping" hint="One per line: customer value | provider code | name (name optional). Unmapped values are sent as typed.">
                        <textarea
                          value={rule.serverOptionsText}
                          onChange={(event) => updateRule(rule.gameId, { serverOptionsText: event.target.value })}
                          rows={3}
                          placeholder={"fnrye | os_asia | Asia\nk8es8 | os_usa | America"}
                          className={`${textareaCls} font-mono text-xs`}
                        />
                      </Field>
                      {rule.source === "elitedias" ? (
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Attempts per server" hint="Retries on temporary provider errors (1-5).">
                            <input
                              type="number"
                              min={1}
                              max={5}
                              value={rule.eliteRetries}
                              onChange={(event) => updateRule(rule.gameId, { eliteRetries: Number(event.target.value) })}
                              className={inputCls}
                            />
                          </Field>
                          <Field label="Fallback servers" hint="Tried after the mapped server, comma separated. Use none for an empty server.">
                            <input
                              value={rule.eliteServerFallbacksText}
                              onChange={(event) => updateRule(rule.gameId, { eliteServerFallbacksText: event.target.value })}
                              placeholder="ASIA Server, none"
                              className={inputCls}
                            />
                          </Field>
                        </div>
                      ) : null}
                    </div>
                  </details>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card title="Verification sources" icon={Gamepad2} description="Provider endpoints. Turn a provider off to skip checks that use it.">
        <div className="grid gap-4">
          {VERIFICATION_SOURCES.map((key) => (
            <div key={key} className="grid gap-3 rounded-xl border border-gray-200 p-4 sm:grid-cols-[200px_minmax(0,1fr)]">
              <Toggle
                checked={sources[key].enabled}
                onChange={(value) => setSources((prev) => ({ ...prev, [key]: { ...prev[key], enabled: value } }))}
                label={SOURCE_LABELS[key]}
              />
              <Field label="Base URL">
                <input
                  value={sources[key].baseUrl}
                  onChange={(event) =>
                    setSources((prev) => ({ ...prev, [key]: { ...prev[key], baseUrl: event.target.value } }))
                  }
                  className={inputCls}
                />
              </Field>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: ReactNode }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-gray-800">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 rounded border-gray-300 accent-accent-orange"
      />
      {label}
    </label>
  );
}

function FieldSelect({
  value,
  fields,
  onChange,
  allowNone,
}: {
  value: string;
  fields: FieldOption[];
  onChange: (value: string) => void;
  allowNone: boolean;
}) {
  const options = value && !fields.some((f) => f.id === value) ? [...fields, { id: value, label: value }] : fields;
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)} className={selectCls}>
      {allowNone ? <option value="">None</option> : <option value="">Choose a field</option>}
      {options.map((field) => (
        <option key={field.id} value={field.id}>
          {field.label} ({field.id})
        </option>
      ))}
    </select>
  );
}
