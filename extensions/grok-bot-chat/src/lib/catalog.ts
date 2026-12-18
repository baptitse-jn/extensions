import { getPreferenceValues } from "@raycast/api";
import { homedir } from "node:os";
import { defaultGrokBotDataDir, isGrokBotInstalled, readLocalGrokBots } from "./local-data";
import type { KnownBot } from "./match-bot";
import { presentBots, type Presentation } from "./present-bots";
import { loadManualBots, loadWebhooks } from "./storage";
import { configuredWebhookIds } from "./stored-records";
import type { ExtensionPreferences, WebhookTarget } from "./types";
import { parseWebhookTarget } from "./webhook";

export function readPreferences(): ExtensionPreferences {
  return getPreferenceValues<ExtensionPreferences>();
}

export function primaryWebhookFromPreferences(preferences: ExtensionPreferences): WebhookTarget | null {
  return parseWebhookTarget(preferences.primaryBotWebhookUrl ?? "", preferences.primaryBotWebhookKey ?? "");
}

export async function loadPresentation(preferences = readPreferences()): Promise<Presentation> {
  const folder = preferences.dataFolder?.trim() || defaultGrokBotDataDir(homedir());
  const configured = Boolean(preferences.dataFolder?.trim());
  const [appInstalled, manualBots, webhooks, localRead] = await Promise.all([
    isGrokBotInstalled(),
    loadManualBots(),
    loadWebhooks(),
    readLocalGrokBots(folder),
  ]);
  const local = configured && localRead.status === "missing" ? { status: "unreadable" as const } : localRead;
  return presentBots({
    appInstalled,
    local,
    manualBots,
    webhookIds: configuredWebhookIds(webhooks),
  });
}

export async function loadQuickContext(preferences = readPreferences()): Promise<{
  bots: KnownBot[];
  listAvailable: boolean;
  primaryWebhook: WebhookTarget | null;
}> {
  const [presentation, webhooks] = await Promise.all([loadPresentation(preferences), loadWebhooks()]);
  const listAvailable = presentation.screen === "list" || presentation.screen === "add-bot";
  const bots: KnownBot[] =
    presentation.screen === "list"
      ? presentation.bots.map((bot) => ({
          id: bot.id,
          name: bot.name,
          webhook: webhooks[bot.id],
        }))
      : [];
  return {
    bots,
    listAvailable,
    primaryWebhook: primaryWebhookFromPreferences(preferences),
  };
}
