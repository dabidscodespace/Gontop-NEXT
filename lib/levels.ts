/** Customer spending levels. A level is unlocked once lifetime paid spend reaches `min` (BDT). */
export const SPEND_LEVELS = [
  { name: "Bronze", min: 0, color: "#cd7f32" },
  { name: "Silver", min: 5_000, color: "#cbd5e1" },
  { name: "Gold", min: 15_000, color: "#facc15" },
  { name: "Platinum", min: 40_000, color: "#67e8f9" },
  { name: "Diamond", min: 100_000, color: "#c084fc" },
] as const;

export type SpendLevel = (typeof SPEND_LEVELS)[number];

export function getSpendLevel(spent: number) {
  const index = SPEND_LEVELS.reduce((current, level, i) => (spent >= level.min ? i : current), 0);
  const current = SPEND_LEVELS[index];
  const next = SPEND_LEVELS[index + 1] ?? null;
  const progress = next ? Math.min(100, ((spent - current.min) / (next.min - current.min)) * 100) : 100;
  return {
    current,
    next,
    progress,
    remaining: next ? Math.max(0, next.min - spent) : 0,
  };
}
