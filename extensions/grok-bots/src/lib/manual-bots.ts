import { LocalStorage } from "@raycast/api";
import { cleanName, type Bot } from "./roster";

/** A Bot saved by hand when it is missing from Grok Bot's local list. */
export interface ManualBot {
  id: string;
  name: string;
}

const STORAGE_KEY = "manual-bots";
/** Manual Bots sort after every Bot from Grok Bot's sidebar. */
const MANUAL_SIDEBAR_ORDER = 1_000_000;

export async function loadManualBots(): Promise<ManualBot[]> {
  const raw = await LocalStorage.getItem<string>(STORAGE_KEY);
  if (!raw) return [];
  try {
    return parseManualBots(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

export async function saveManualBot(bot: ManualBot): Promise<void> {
  const existing = await loadManualBots();
  const next = existing.filter((item) => item.id !== bot.id);
  next.push(bot);
  await LocalStorage.setItem(STORAGE_KEY, JSON.stringify(next));
}

export async function removeManualBot(botId: string): Promise<void> {
  const existing = await loadManualBots();
  await LocalStorage.setItem(STORAGE_KEY, JSON.stringify(existing.filter((item) => item.id !== botId)));
}

/** Pulls a Bot ID out of a share link, or returns a bare ID. Names with spaces are rejected. */
export function extractBotId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (trimmed.includes("://")) {
    try {
      const url = new URL(trimmed);
      const fromQuery = url.searchParams.get("id")?.trim();
      if (fromQuery && !/\s/u.test(fromQuery)) return decodeURIComponent(fromQuery);
      const parts = url.pathname.split("/").filter(Boolean);
      const last = parts[parts.length - 1];
      if (last && !/\s/u.test(last)) return decodeURIComponent(last);
    } catch {
      return null;
    }
    return null;
  }

  if (/\s/u.test(trimmed)) return null;
  return trimmed;
}

export function validateManualBot(name: string, idInput: string): ManualBot | null {
  const trimmedName = name.trim();
  const id = extractBotId(idInput);
  if (!trimmedName || !id) return null;
  if (trimmedName.includes("\n")) return null;
  return { name: trimmedName, id };
}

/** Local Bots win when the same ID was also added by hand. */
export function mergeManualBots(localBots: Bot[], manuals: ManualBot[]): Bot[] {
  const localIds = new Set(localBots.map((bot) => bot.id));
  const extras = manuals.filter((bot) => !localIds.has(bot.id)).map((bot, index) => botFromManual(bot, index));
  return [...localBots, ...extras];
}

export function botFromManual(manual: ManualBot, index = 0): Bot {
  const displayName = cleanName(manual.name);
  return {
    id: manual.id,
    name: manual.name,
    displayName,
    firstName: displayName.split(/[\s·•|:–—-]+/u)[0] || displayName,
    avatarShape: "",
    avatarColor: "",
    lastActivityAt: 0,
    unreadCount: 0,
    isHidden: false,
    isGroup: false,
    isPinned: false,
    sidebarOrder: MANUAL_SIDEBAR_ORDER + index,
    isManual: true,
  };
}

function parseManualBots(value: unknown): ManualBot[] {
  if (!Array.isArray(value)) return [];
  const bots: ManualBot[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const record = item as { id?: unknown; name?: unknown };
    if (typeof record.id !== "string" || typeof record.name !== "string") continue;
    const id = record.id.trim();
    const name = record.name.trim();
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    bots.push({ id, name });
  }
  return bots;
}
