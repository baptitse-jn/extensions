import {
  Action,
  ActionPanel,
  Alert,
  confirmAlert,
  Icon,
  Keyboard,
  openExtensionPreferences,
  showToast,
  Toast,
} from "@raycast/api";
import { AddBotForm } from "./add-bot";
import { RecentMessages } from "./recent-messages";
import { SendMessageForm } from "./send-message";
import { SetupWebhookForm } from "./setup-webhook";
import { GROK_BOT_DOWNLOAD_URL } from "../lib/constants";
import { buildChatDeepLink } from "../lib/deep-link";
import { openExternal, openGrokBot } from "../lib/perform";
import { removeManualBot } from "../lib/storage";
import type { Bot, Message, SendMethod } from "../lib/types";

export function BotActionPanel(props: {
  bot?: Bot;
  messages?: Message[];
  draft?: string;
  defaultMethod: SendMethod;
  onReload: () => void;
  showDownload?: boolean;
}) {
  const { bot, messages = [], draft, defaultMethod, onReload, showDownload = false } = props;

  return (
    <ActionPanel>
      <ActionPanel.Section>
        {bot ? (
          <>
            <Action.Push
              title="Send Message"
              icon={Icon.Envelope}
              target={<SendMessageForm bot={bot} initialMessage={draft} defaultMethod={defaultMethod} />}
            />
            <Action.Push
              title="Show Recent Messages"
              icon={Icon.SpeechBubble}
              target={<RecentMessages bot={bot} messages={messages} />}
            />
            <Action
              title="Open Chat in Grok Bot"
              icon={Icon.AppWindow}
              onAction={() => void openExternal(buildChatDeepLink(bot.id))}
            />
          </>
        ) : null}
      </ActionPanel.Section>
      <ActionPanel.Section>
        {bot ? (
          <Action.Push
            title="Set up Webhook"
            icon={Icon.Link}
            target={<SetupWebhookForm bot={bot} onSaved={onReload} />}
          />
        ) : null}
        <Action.Push title="Add Bot" icon={Icon.Plus} target={<AddBotForm onAdded={onReload} />} />
        {bot?.source === "manual" ? (
          <Action
            title="Remove Bot"
            icon={Icon.Minus}
            style={Action.Style.Destructive}
            onAction={() => void removeBot(bot, onReload)}
          />
        ) : null}
      </ActionPanel.Section>
      <ActionPanel.Section>
        <Action
          title="Reload Bots"
          icon={Icon.ArrowClockwise}
          shortcut={Keyboard.Shortcut.Common.Refresh}
          onAction={onReload}
        />
        {bot ? <Action.CopyToClipboard title="Copy Bot ID" content={bot.id} /> : null}
        <Action title="Open Grok Bot" icon={Icon.Window} onAction={() => void openGrokBot()} />
        {showDownload ? (
          <Action.OpenInBrowser title="Download Grok Bot" url={GROK_BOT_DOWNLOAD_URL} icon={Icon.Download} />
        ) : null}
        <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={() => void openExtensionPreferences()} />
      </ActionPanel.Section>
    </ActionPanel>
  );
}

async function removeBot(bot: Bot, onReload: () => void) {
  const confirmed = await confirmAlert({
    title: "Remove Bot?",
    message: `Remove "${bot.name}" from the bots you added. This does not change anything in Grok Bot.`,
    primaryAction: { title: "Remove Bot", style: Alert.ActionStyle.Destructive },
  });
  if (!confirmed) return;
  await removeManualBot(bot.id);
  await showToast({ style: Toast.Style.Success, title: "Bot removed", message: bot.name });
  onReload();
}
