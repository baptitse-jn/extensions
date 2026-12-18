import { buildPromptDeepLink } from "./deep-link";
import { resolveBotQuery, type KnownBot } from "./match-bot";
import type { WebhookTarget } from "./types";

export type QuickPlan =
  | { action: "empty" }
  | { action: "not-found" }
  | { action: "ambiguous" }
  | { action: "webhook"; message: string; target: WebhookTarget }
  | { action: "deep-link"; message: string; url: string }
  | { action: "copy-too-long"; message: string };

export function planQuickMessage(input: {
  message: string;
  botQuery: string;
  bots: KnownBot[];
  listAvailable: boolean;
  primaryWebhook: WebhookTarget | null;
}): QuickPlan {
  const message = input.message.trim();
  if (!message) return { action: "empty" };

  const resolution = resolveBotQuery(input.botQuery, input.bots, input.listAvailable);
  if (resolution.type === "not-found") return { action: "not-found" };
  if (resolution.type === "ambiguous") return { action: "ambiguous" };

  if (resolution.type === "primary") {
    if (input.primaryWebhook) return { action: "webhook", message, target: input.primaryWebhook };
    return linkOrCopy(message);
  }

  if (resolution.type === "bot") {
    if (resolution.bot.webhook) return { action: "webhook", message, target: resolution.bot.webhook };
    return linkOrCopy(message, resolution.bot.id);
  }

  return linkOrCopy(message, resolution.id);
}

function linkOrCopy(message: string, botId?: string): QuickPlan {
  const link = buildPromptDeepLink(message, botId);
  if (link.ok) return { action: "deep-link", message, url: link.url };
  if (link.reason === "too-long") return { action: "copy-too-long", message };
  return { action: "empty" };
}
