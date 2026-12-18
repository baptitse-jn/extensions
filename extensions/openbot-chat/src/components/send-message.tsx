import { Action, ActionPanel, Form, showToast, Toast, useNavigation } from "@raycast/api";
import { useEffect, useRef, useState } from "react";
import { Reply } from "./reply";
import { createClientMessageId, type OpenBotClient } from "../lib/client";
import { showIssueToast } from "../lib/feedback";
import { trackReceipt, updateSentMessage } from "../lib/history";
import { sentMessageHud, statusLabel } from "../lib/messages";
import { DELIVERY_POLL_INTERVAL_MS, DELIVERY_POLL_MAX_ATTEMPTS, pollDelivery, sleep } from "../lib/poll-delivery";
import { raycastHistoryStore } from "../lib/runtime";
import { isTerminalDeliveryStatus, type Agent } from "../lib/types";

export function SendMessage(props: { agent: Agent; draft: string; client: OpenBotClient; waitForReply: boolean }) {
  const { pop, push } = useNavigation();
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  const cancelled = useRef(false);

  useEffect(() => {
    return () => {
      cancelled.current = true;
    };
  }, []);

  async function handleSubmit(values: { message: string }) {
    const text = values.message.trim();
    if (!text) {
      setFieldError("Enter a message.");
      return;
    }

    setFieldError(undefined);
    setIsLoading(true);
    try {
      const receipt = await props.client.sendMessage(props.agent.id, text, createClientMessageId());
      if (!receipt.ok) {
        await showIssueToast(receipt.issue);
        return;
      }

      const tracked = await trackReceipt(raycastHistoryStore(), {
        agentId: props.agent.id,
        agentName: props.agent.name,
        text,
        receipt: receipt.value,
        now: new Date().toISOString(),
      });

      if (!props.waitForReply || !tracked) {
        await showToast({
          style: Toast.Style.Success,
          title: sentMessageHud(props.agent.name),
          message: tracked ? undefined : "OpenBot did not return a delivery to track.",
        });
        pop();
        return;
      }

      const toast = await showToast({
        style: Toast.Style.Animated,
        title: "Waiting for a reply",
        message: props.agent.name,
      });
      const store = raycastHistoryStore();
      const poll = await pollDelivery({
        fetchDelivery: () => props.client.delivery(props.agent.id, tracked.deliveryId),
        sleep,
        intervalMs: DELIVERY_POLL_INTERVAL_MS,
        maxAttempts: DELIVERY_POLL_MAX_ATTEMPTS,
        shouldContinue: () => !cancelled.current,
        onUpdate: async (delivery) => {
          await updateSentMessage(store, tracked.deliveryId, delivery);
          if (!cancelled.current) toast.message = statusLabel(delivery.status);
        },
      });

      if (cancelled.current) return;

      if (!poll.ok) {
        await showIssueToast(poll.issue);
        return;
      }

      if (poll.timedOut || !isTerminalDeliveryStatus(poll.delivery.status)) {
        toast.style = Toast.Style.Success;
        toast.title = sentMessageHud(props.agent.name);
        toast.message = `The reply is still ${statusLabel(poll.delivery.status).toLowerCase()}. Open Show Sent Messages to read it.`;
        pop();
        return;
      }

      if (poll.delivery.status === "completed") {
        toast.style = Toast.Style.Success;
        toast.title = `Reply from ${props.agent.name}`;
        toast.message = poll.delivery.answer ?? "The agent finished without an answer.";
      } else {
        toast.style = Toast.Style.Failure;
        toast.title = statusLabel(poll.delivery.status);
        toast.message = poll.delivery.error ?? "OpenBot did not include an error.";
      }

      push(<Reply agentName={props.agent.name} text={text} delivery={poll.delivery} />);
    } catch {
      if (!cancelled.current) await showIssueToast("invalid-response");
    } finally {
      if (!cancelled.current) setIsLoading(false);
    }
  }

  return (
    <Form
      isLoading={isLoading}
      navigationTitle={`Send Message to ${props.agent.name}`}
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Send Message" onSubmit={handleSubmit} />
        </ActionPanel>
      }
    >
      <Form.Description title="Agent" text={props.agent.name} />
      <Form.TextArea
        id="message"
        title="Message"
        placeholder="Message"
        defaultValue={props.draft}
        error={fieldError}
        autoFocus
      />
    </Form>
  );
}
