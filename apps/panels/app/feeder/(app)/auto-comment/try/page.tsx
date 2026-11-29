import { TryComment } from "@/components/feeder/auto-comment/try-comment";
import { getCommentStatus, requireAutoCommentPage } from "@/lib/feeder/auto-comment/data";

export const metadata = { title: "Try it · Auto comment" };
/** Asks the AI: give it time. */
export const maxDuration = 60;

export default async function AutoCommentTryPage() {
  const { user } = await requireAutoCommentPage("/auto-comment/try");
  const { settings } = await getCommentStatus(user.id);
  return <TryComment settings={settings} />;
}
