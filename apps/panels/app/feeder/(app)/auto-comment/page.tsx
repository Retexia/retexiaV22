import { CommentsTab } from "@/components/feeder/auto-comment/comments";
import { commentStats, listCommentLog, requireAutoCommentPage } from "@/lib/feeder/auto-comment/data";

export const metadata = { title: "Auto comment" };
/** Its buttons talk to Facebook (and the AI) several times: give them time. */
export const maxDuration = 60;

/** Comments: the last 24 hours and every comment with what the Page said. */
export default async function AutoCommentPage() {
  const { user } = await requireAutoCommentPage("/auto-comment");
  const [log, stats] = await Promise.all([listCommentLog(user.id, 50).catch(() => []), commentStats(user.id).catch(() => null)]);
  return <CommentsTab log={log} stats={stats ?? { replied: 0, private: 0, hidden: 0, first: 0 }} />;
}
