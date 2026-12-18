import { LaunchProps, showToast, Toast } from "@raycast/api";
import { loadQuickContext } from "./lib/catalog";
import { COPY } from "./lib/constants";
import { performQuickPlan } from "./lib/perform";
import { planQuickMessage } from "./lib/quick-plan";

type QuickMessageArguments = {
  message: string;
  bot?: string;
};

export default async function Command(props: LaunchProps<{ arguments: QuickMessageArguments }>) {
  try {
    const context = await loadQuickContext();
    const plan = planQuickMessage({
      message: props.arguments.message ?? "",
      botQuery: props.arguments.bot ?? "",
      bots: context.bots,
      listAvailable: context.listAvailable,
      primaryWebhook: context.primaryWebhook,
    });
    await performQuickPlan(plan);
  } catch {
    await showToast({
      style: Toast.Style.Failure,
      title: COPY.unreadable,
      message: "Nothing was sent.",
    });
  }
}
