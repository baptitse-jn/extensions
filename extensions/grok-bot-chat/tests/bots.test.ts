import assert from "node:assert/strict";
import { test } from "node:test";
import { extractBotId, validateManualBot } from "../src/lib/bot-id";
import { planChatSend } from "../src/lib/chat-plan";
import { COPY, PROMPT_CHARACTER_LIMIT } from "../src/lib/constants";
import { resolveBotQuery, type KnownBot } from "../src/lib/match-bot";
import { presentBots, type LocalReadResult } from "../src/lib/present-bots";
import { planQuickMessage } from "../src/lib/quick-plan";
import type { WebhookTarget } from "../src/lib/types";

const webhook: WebhookTarget = { url: "https://example.com/hook", key: "test-key" };
const ada: KnownBot = { id: "ada-id", name: "🤖 Ada", webhook };
const bob: KnownBot = { id: "bob-id", name: "Bob" };

test("matches a bot by id, full name, or name without a leading symbol", () => {
  assert.equal(resolveBotQuery("", [ada], true).type, "primary");
  assert.deepEqual(resolveBotQuery("ada-id", [ada, bob], true), { type: "bot", bot: ada });
  assert.deepEqual(resolveBotQuery("ADA-ID", [ada], true), { type: "bot", bot: ada });
  assert.deepEqual(resolveBotQuery("Ada", [ada, bob], true), { type: "bot", bot: ada });
  assert.equal(resolveBotQuery("Nope", [ada, bob], true).type, "not-found");
});

test("treats a single token as an id only when the list is unavailable", () => {
  assert.deepEqual(resolveBotQuery("bot_123456", [], false), { type: "unlisted-id", id: "bot_123456" });
  assert.equal(resolveBotQuery("My Bot", [], false).type, "not-found");
  assert.equal(resolveBotQuery("bot_123456", [ada], true).type, "not-found");
});

test("reports an ambiguous name and does not pick one", () => {
  const twins: KnownBot[] = [
    { id: "1", name: "Ada" },
    { id: "2", name: "ada" },
  ];
  assert.equal(resolveBotQuery("Ada", twins, true).type, "ambiguous");
});

test("quick message uses the primary webhook, a bot webhook, or a full prompt link", () => {
  const sent = planQuickMessage({
    message: "  Ship the notes  ",
    botQuery: " ",
    bots: [],
    listAvailable: false,
    primaryWebhook: webhook,
  });
  assert.deepEqual(sent, { action: "webhook", message: "Ship the notes", target: webhook });

  const named = planQuickMessage({
    message: "Hello",
    botQuery: "Bob",
    bots: [ada, bob],
    listAvailable: true,
    primaryWebhook: webhook,
  });
  assert.equal(named.action, "deep-link");
  if (named.action !== "deep-link") return;
  assert.equal(named.url, "grokbot://app/v1/prompt?id=bob-id&text=Hello");

  const adaWebhook = planQuickMessage({
    message: "Hello",
    botQuery: "ada",
    bots: [ada, bob],
    listAvailable: true,
    primaryWebhook: null,
  });
  assert.equal(adaWebhook.action, "webhook");
  if (adaWebhook.action === "webhook") assert.equal(adaWebhook.target, webhook);
});

test("quick message copies an overlong prompt and does not build a link", () => {
  const message = "b".repeat(PROMPT_CHARACTER_LIMIT + 1);
  const plan = planQuickMessage({
    message,
    botQuery: "",
    bots: [],
    listAvailable: false,
    primaryWebhook: null,
  });
  assert.deepEqual(plan, { action: "copy-too-long", message });
  assert.equal("url" in plan, false);
});

test("an unknown bot sends nothing", () => {
  const plan = planQuickMessage({
    message: "Hello",
    botQuery: "Missing",
    bots: [bob],
    listAvailable: true,
    primaryWebhook: webhook,
  });
  assert.deepEqual(plan, { action: "not-found" });
});

test("chat send falls back to a prompt link and refuses a shortened link", () => {
  const fallback = planChatSend({ message: "Hello", method: "webhook", botId: "bob-id", webhook: null });
  assert.equal(fallback.action, "deep-link");
  if (fallback.action === "deep-link") assert.match(fallback.url, /id=bob-id/);

  const longMessage = "c".repeat(PROMPT_CHARACTER_LIMIT + 5);
  const copied = planChatSend({ message: longMessage, method: "prompt-link", botId: "bob-id", webhook });
  assert.equal(copied.action, "copy-too-long");
  if (copied.action !== "copy-too-long") return;
  assert.equal(copied.message, longMessage);
  assert.equal(copied.chatUrl.includes("text="), false);
  assert.equal(copied.chatUrl.includes(longMessage), false);

  const background = planChatSend({ message: longMessage, method: "webhook", botId: "ada-id", webhook });
  assert.equal(background.action, "webhook");
});

test("shows the three empty screens and never invents a bot", () => {
  const missing: LocalReadResult = { status: "missing" };
  const unreadable: LocalReadResult = { status: "unreadable" };
  assert.equal(
    presentBots({ appInstalled: false, local: missing, manualBots: [], webhookIds: new Set() }).screen,
    "not-installed"
  );
  assert.equal(
    presentBots({ appInstalled: true, local: missing, manualBots: [], webhookIds: new Set() }).screen,
    "unreadable"
  );
  assert.equal(
    presentBots({ appInstalled: true, local: unreadable, manualBots: [], webhookIds: new Set() }).screen,
    "unreadable"
  );
  assert.equal(
    presentBots({ appInstalled: true, local: { status: "ok", bots: [] }, manualBots: [], webhookIds: new Set() })
      .screen,
    "add-bot"
  );

  const fallback = presentBots({
    appInstalled: true,
    local: unreadable,
    manualBots: [{ id: "manual-1", name: "Notes" }],
    webhookIds: new Set(["manual-1"]),
  });
  assert.equal(fallback.screen, "list");
  if (fallback.screen !== "list") return;
  assert.deepEqual(
    fallback.bots.map((bot) => bot.name),
    ["Notes"]
  );
  assert.equal(fallback.bots[0]?.hasWebhook, true);
  assert.equal(fallback.notice, "local-unreadable");
  assert.equal(JSON.stringify(fallback).includes("test-key"), false);
});

test("keeps real local bots and does not replace them with manual copies of the same id", () => {
  const listed = presentBots({
    appInstalled: true,
    local: {
      status: "ok",
      bots: [
        {
          id: "ada-id",
          name: "Ada",
          unreadCount: 2,
          pinned: true,
          lastMessagePreview: "Ready",
          messages: [{ role: "bot", text: "Ready" }],
        },
      ],
    },
    manualBots: [
      { id: "ada-id", name: "Wrong name" },
      { id: "extra-id", name: "Extra" },
    ],
    webhookIds: new Set(),
  });
  assert.equal(listed.screen, "list");
  if (listed.screen !== "list") return;
  assert.deepEqual(
    listed.bots.map((bot) => bot.name),
    ["Ada", "Extra"]
  );
  assert.equal(listed.bots[0]?.source, "local");
  assert.equal(listed.messagesById["ada-id"]?.[0]?.text, "Ready");
  assert.equal(listed.messagesById["extra-id"], undefined);
});

test("reads a bot id from a share link", () => {
  assert.equal(extractBotId("https://x.ai/bot/abc-123"), "abc-123");
  assert.equal(extractBotId("grokbot://app/v1/prompt?id=bot%2Fada&text=Hi"), "bot/ada");
  assert.equal(extractBotId("  plain-id  "), "plain-id");
  assert.equal(extractBotId("not an id"), null);
  assert.deepEqual(validateManualBot(" Ada ", "https://x.ai/bot/abc-123"), { name: "Ada", id: "abc-123" });
});

test("uses the spec's visible strings", () => {
  assert.equal(COPY.quickSent, "Message sent to Grok Bot");
  assert.equal(COPY.webhookAccepted, "Request accepted. Check the bot's chat for the reply.");
  assert.equal(COPY.botNotFound, "Bot not found");
  assert.equal(COPY.notInstalled, "Grok Bot is not installed");
  assert.equal(COPY.unreadable, "Couldn't load your Grok Bots");
  assert.equal(COPY.addBot, "Add Bot");
});
