// Grouping buckets created by the product import. They are not games, so they are hidden from admin game lists.
const GROUP_GAME_NAMES = new Set(["game top-ups", "other games & apps"]);

export function isGroupGame(name: string) {
  return GROUP_GAME_NAMES.has(name.trim().toLowerCase());
}
