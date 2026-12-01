import { Alert, Badge } from "@retexia/ui";
import { PageHeader } from "@retexia/ui/admin";
import type { ReactNode } from "react";
import { AutoCommentNav } from "@/components/feeder/auto-comment/nav";
import { StatusBar } from "@/components/feeder/auto-comment/status-bar";
import { getCommentStatus, requireAutoCommentPage } from "@/lib/feeder/auto-comment/data";
import { aiCommentAllowance } from "@/lib/feeder/auto-comment/runner";

/** feeder.retexia.com/auto-comment: answers, messages and hides comments on the seller's ads and Page posts (1,200 AI answers a month; 500 during a trial). */
export default async function AutoCommentLayout({ children }: { children: ReactNode }) {
  const { user } = await requireAutoCommentPage("/auto-comment");
  const [status, ai] = await Promise.all([getCommentStatus(user.id), aiCommentAllowance(user.id)]);
  const n = (x: number) => x.toLocaleString("en-US");
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Auto comment"
        chips={
          <Badge tone={ai.left > 0 ? "neutral" : "warning"}>
            AI answers {n(ai.used)} / {n(ai.limit)} this month{ai.plan === "trial" ? " (trial)" : ""}
          </Badge>
        }
        description="Every comment on your Facebook ads and Page posts gets an answer within a minute: a reply under it, a private message with the details, and phone numbers, links and bad comments hidden."
      />
      {ai.plan && ai.left === 0 ? (
        <Alert tone="warning" title="This month's AI answers are used">
          Your backup replies answer comments until the 1st{ai.plan === "trial" ? ", or until you continue on All tools (1,200 a month)" : ""}.
        </Alert>
      ) : null}
      <StatusBar status={status} />
      <AutoCommentNav problems={status.settings.enabled && status.problem ? 1 : 0} />
      {children}
    </div>
  );
}
