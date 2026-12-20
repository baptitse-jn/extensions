# Grok Bots Changelog

## [Quick Message, Primary Webhook, and Manual Bots] - {PR_MERGE_DATE}

- Add Quick Message Grok Bot: send a prompt from the search bar to your primary Bot.
- Add Primary Bot Webhook URL and Key preferences so Quick Message can send in the background.
- Chat with Grok Bot accepts an optional Bot argument to filter the list, and Enter still sends a drafted prompt.
- Add Bot and Remove Bot for Bots that aren't in Grok Bot's local list. If that list can't be read, Bots you added still appear.

## [Windows Support] - 2026-12-03

- Added Windows support: Bots are read from `%APPDATA%\Grok Bot`.
- Auto-send works on Windows: it brings Grok Bot to the front, checks the message box through UI Automation, and presses Enter (or Ctrl+Enter), with the same "only send your exact prompt" safeguard as on macOS.
- Webhook and Quicklink shortcuts use Ctrl+Shift on Windows.

## [Initial Version] - 2026-11-27

- Chat with Grok Bot: pick one of your Grok Bots from a searchable list and send it a prompt.
- Each Bot shows a preview of its latest message, and ⌘Y opens a panel with the Bot's recent chat.
- Sort Bots by most used, latest activity, Grok Bot's sidebar order (with its sections), or name.
- Sends through Grok Bot's prompt links, and can press Return for you once the prompt is in the message box (auto-send).
- Optional routine webhooks per Bot send prompts in the background without opening Grok Bot.
- Create a Quicklink for any Bot, open its chat, or copy its ID.
