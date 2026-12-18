import type { WebhookTarget } from "./types";

export type KnownBot = {
  id: string;
  name: string;
  webhook?: WebhookTarget;
};

export type BotResolution =
  | { type: "primary" }
  | { type: "bot"; bot: KnownBot }
  | { type: "unlisted-id"; id: string }
  | { type: "not-found" }
  | { type: "ambiguous" };

export function comparableName(name: string): string {
  return name
    .replace(/^[^\p{L}\p{N}]+/u, "")
    .trim()
    .toLocaleLowerCase();
}

function isIdentifierQuery(query: string): boolean {
  return query.length > 0 && !/\s/u.test(query);
}

/**
 * Resolves the optional Bot argument.
 * An empty query targets the primary bot.
 * A name matches only when the bot list is available.
 * When the list is unavailable, a single token is treated as an id.
 */
export function resolveBotQuery(query: string, bots: KnownBot[], listAvailable: boolean): BotResolution {
  const trimmed = query.trim();
  if (!trimmed) return { type: "primary" };

  const exactId = bots.find((bot) => bot.id === trimmed);
  if (exactId) return { type: "bot", bot: exactId };

  const idMatches = bots.filter((bot) => bot.id.toLocaleLowerCase() === trimmed.toLocaleLowerCase());
  if (idMatches.length === 1) return { type: "bot", bot: idMatches[0] };
  if (idMatches.length > 1) return { type: "ambiguous" };

  const lowered = trimmed.toLocaleLowerCase();
  const nameMatches = bots.filter((bot) => bot.name.trim().toLocaleLowerCase() === lowered);
  if (nameMatches.length === 1) return { type: "bot", bot: nameMatches[0] };
  if (nameMatches.length > 1) return { type: "ambiguous" };

  const cleaned = comparableName(trimmed);
  if (cleaned) {
    const cleanedMatches = bots.filter((bot) => comparableName(bot.name) === cleaned);
    if (cleanedMatches.length === 1) return { type: "bot", bot: cleanedMatches[0] };
    if (cleanedMatches.length > 1) return { type: "ambiguous" };
  }

  if (!listAvailable && isIdentifierQuery(trimmed)) return { type: "unlisted-id", id: trimmed };
  return { type: "not-found" };
}
