# OpenBot Chat

Send a message to an OpenBot agent from Raycast, then read the reply, the agent's routines, and requests that need you.

## Local scripts

OpenBot does not accept local messages until you turn on **Local scripts** for each agent you want to reach. The setting is off by default, and an agent cannot turn it on by itself.

1. Open OpenBot.
2. Open the agent's settings.
3. Select **Permissions**.
4. Turn on **Local scripts**.
5. Repeat for every agent you want to message from Raycast.

When at least one agent allows Local scripts, OpenBot listens on `127.0.0.1` and writes `url` and `token` in `~/Library/Application Support/OpenBot/automation`. The extension reads those files each time it runs. It does not store the token in preferences, logs, or local storage.

If you use another OpenBot profile, set **OpenBot Automation Folder** to that profile's `automation` directory.

## Security

Turning on **Local scripts** lets any program that runs as your macOS user send messages to that agent, read its pending requests, and use the other local script routes OpenBot documents. Turn it on only for agents you want those programs to reach.

This extension talks only to `127.0.0.1`. In this version it only lists agents, reads pending requests, sends a message, and checks delivery status. It does not change settings, instructions, routines, or approvals. It does not send the token anywhere except the `Authorization` header of those local requests.

## Commands

### Quick Message OpenBot

Type the command, enter the message in the **Message** field, and optionally name an agent in the **Agent** field. The command does not open a window or a form.

When **Agent** is empty, the message goes to the agent in the **Default Agent** preference. When that preference is empty, it goes to the first agent returned by OpenBot. Raycast shows "Message sent to <Agent>" after OpenBot accepts the message. The reply shows up in **Chat with OpenBot**.

### Chat with OpenBot

Lists every agent that allows Local scripts, with the number of active routines. **Needs You** appears when a question, an approval, or a browser takeover is waiting. Send a message, review messages sent from Raycast, or open the pending requests. Pending requests are read-only. Answer them in OpenBot.

Turn on **Wait for Reply** to poll the delivery and show the answer in Raycast after the agent finishes. Messages sent from inside OpenBot are not listed, because the local API does not return conversation history.

## Preferences

- **OpenBot Automation Folder.** Folder that contains the `url` and `token` files. The default is `~/Library/Application Support/OpenBot/automation`.
- **Default Agent.** Name or identifier used by Quick Message OpenBot when the Agent argument is empty. When this is empty, the first authorized agent is used.
- **Wait for Reply.** When on, Chat with OpenBot polls the delivery and shows the answer. On by default.

## Troubleshooting

### OpenBot is not installed

Install OpenBot in `/Applications`, open it, and turn on Local scripts for at least one agent.

### OpenBot is not running, or Local scripts is off for all agents

Open OpenBot and turn on Local scripts for at least one agent. If OpenBot quit, open it again. The extension reads the new address and token on the next run, including after a restart.

Quick Message OpenBot shows the same guidance in a notification, with an action that opens this README.

### Agent not found

The name or identifier does not match an agent that allows Local scripts. Check the spelling, or leave **Agent** empty to use the default. Nothing is sent.

### No agent allows Local scripts

OpenBot is reachable, but no agent has Local scripts turned on. Turn the setting on, then try again.

### Hourly limit reached

Messages and routine runs share a limit of 30 accepted requests per agent per hour by default. Reads do not count. Wait until the hour resets, or raise the limit in OpenBot under **Server Settings › Agent defaults › Local scripts**.

### Message too long

OpenBot rejects a message body larger than 32 KiB. Shorten the message and send it again.

## Requirements

- macOS
- Raycast
- OpenBot, with Local scripts on for the agents you want to reach
