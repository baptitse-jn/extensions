import { Action, ActionPanel, Color, Icon, Keyboard, LaunchProps, List, useNavigation } from "@raycast/api";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PendingRequests } from "./components/pending-requests";
import { SendMessage } from "./components/send-message";
import { SentMessages } from "./components/sent-messages";
import { Unavailable } from "./components/unavailable";
import type { OpenBotClient } from "./lib/client";
import { COPY } from "./lib/messages";
import { openInOpenBot, openReadme } from "./lib/open-target";
import { needsYou } from "./lib/parsers";
import { routineSubtitle } from "./lib/routines";
import { createProductionClient, readExtensionPreferences } from "./lib/runtime";
import { selectAgent } from "./lib/select-agent";
import type { Agent, PendingSnapshot, UserIssue } from "./lib/types";

type AgentRow = {
  agent: Agent;
  pending: PendingSnapshot | null;
};

type LoadState =
  { phase: "loading" } | { phase: "unavailable"; issue: UserIssue } | { phase: "ready"; rows: AgentRow[] };

type ChatArguments = {
  message?: string;
};

function AgentActions(props: {
  agent: Agent;
  client: OpenBotClient;
  waitForReply: boolean;
  draft: string;
  onReload: () => void;
}) {
  const { push } = useNavigation();

  return (
    <ActionPanel>
      <Action
        title="Send Message"
        icon={Icon.Message}
        onAction={() =>
          push(
            <SendMessage
              agent={props.agent}
              draft={props.draft}
              client={props.client}
              waitForReply={props.waitForReply}
            />
          )
        }
      />
      <Action
        title="Show Sent Messages"
        icon={Icon.List}
        onAction={() => push(<SentMessages agentId={props.agent.id} client={props.client} />)}
      />
      <Action
        title="Show Pending Requests"
        icon={Icon.ExclamationMark}
        onAction={() => push(<PendingRequests agent={props.agent} client={props.client} />)}
      />
      <Action title="Open in OpenBot" icon={Icon.Window} onAction={() => void openInOpenBot()} />
      <Action
        title="Reload Agents"
        icon={Icon.ArrowClockwise}
        shortcut={Keyboard.Shortcut.Common.Refresh}
        onAction={props.onReload}
      />
      <Action.CopyToClipboard title="Copy Agent ID" content={props.agent.id} />
    </ActionPanel>
  );
}

export default function Command(props: LaunchProps<{ arguments: ChatArguments }>) {
  const draft = props.arguments?.message?.trim() ?? "";
  const preferences = useMemo(() => readExtensionPreferences(), []);
  const client = useMemo(() => createProductionClient(preferences.automationFolder), [preferences.automationFolder]);
  const { push } = useNavigation();
  const [state, setState] = useState<LoadState>({ phase: "loading" });
  const openedDraft = useRef(false);

  const load = useCallback(async () => {
    setState({ phase: "loading" });
    try {
      const agentsResult = await client.listAgents();
      if (!agentsResult.ok) {
        setState({ phase: "unavailable", issue: agentsResult.issue });
        return;
      }

      const rows = await Promise.all(
        agentsResult.value.map(async (agent) => {
          const pendingResult = await client.pending(agent.id);
          return { agent, pending: pendingResult.ok ? pendingResult.value : null };
        })
      );
      setState({ phase: "ready", rows });
    } catch {
      setState({ phase: "unavailable", issue: "invalid-response" });
    }
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (openedDraft.current || !draft || state.phase !== "ready" || state.rows.length === 0) return;
    const selection = selectAgent(
      state.rows.map((row) => row.agent),
      { preference: preferences.defaultAgent }
    );
    if (!selection.ok) return;
    openedDraft.current = true;
    push(<SendMessage agent={selection.agent} draft={draft} client={client} waitForReply={preferences.waitForReply} />);
  }, [client, draft, preferences.defaultAgent, preferences.waitForReply, push, state]);

  if (state.phase === "unavailable") {
    return <Unavailable issue={state.issue} onReload={() => void load()} />;
  }

  const rows = state.phase === "ready" ? state.rows : [];

  return (
    <List isLoading={state.phase === "loading"} searchBarPlaceholder="Search agents">
      {state.phase === "ready" && rows.length === 0 ? (
        <List.EmptyView
          icon={Icon.Person}
          title="No agent allows Local scripts"
          description="Turn on Local scripts for at least one agent. Open the agent's settings, select Permissions, and turn on Local scripts."
          actions={
            <ActionPanel>
              <Action title="Open README" icon={Icon.Document} onAction={() => void openReadme()} />
              <Action
                title="Reload Agents"
                icon={Icon.ArrowClockwise}
                shortcut={Keyboard.Shortcut.Common.Refresh}
                onAction={() => void load()}
              />
            </ActionPanel>
          }
        />
      ) : (
        <List.Section title="Agents" subtitle={`${rows.length}`}>
          {rows.map((row) => (
            <List.Item
              key={row.agent.id}
              title={row.agent.name}
              subtitle={routineSubtitle(row.agent)}
              icon={Icon.Person}
              keywords={[row.agent.id]}
              accessories={
                row.pending && needsYou(row.pending)
                  ? [
                      {
                        tag: { value: COPY.needsYou, color: Color.Orange },
                        tooltip: "A question, approval, or browser takeover is waiting in OpenBot",
                      },
                    ]
                  : undefined
              }
              actions={
                <AgentActions
                  agent={row.agent}
                  client={client}
                  waitForReply={preferences.waitForReply}
                  draft={draft}
                  onReload={() => void load()}
                />
              }
            />
          ))}
        </List.Section>
      )}
    </List>
  );
}
