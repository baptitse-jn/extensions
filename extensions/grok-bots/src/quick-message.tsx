import { LaunchProps, showToast, Toast } from "@raycast/api";
import { deliverToPrimaryBot } from "./lib/deliver";

export default async function Command(props: LaunchProps<{ arguments: Arguments.QuickMessage }>) {
  try {
    await deliverToPrimaryBot(props.arguments.message ?? "");
  } catch {
    await showToast({
      style: Toast.Style.Failure,
      title: "Couldn't send the prompt",
      message: "Nothing was sent.",
    });
  }
}
