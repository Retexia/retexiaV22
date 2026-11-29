import { Badge } from "@retexia/ui";
import { PageHeader } from "@retexia/ui/admin";
import type { ReactNode } from "react";
import { AutoCommentNav } from "@/components/feeder/auto-comment/nav";
import { StatusBar } from "@/components/feeder/auto-comment/status-bar";
import { getCommentStatus, requireAutoCommentPage } from "@/lib/feeder/auto-comment/data";

/** feeder.retexia.com/auto-comment: answers, messages and hides comments on the seller's ads and Page posts (free). */
export default async function AutoCommentLayout({ children }: { children: ReactNode }) {
  const { user } = await requireAutoCommentPage("/auto-comment");
  const status = await getCommentStatus(user.id);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Auto comment"
        chips={<Badge tone="success">Free</Badge>}
        description="Every comment on your Facebook ads and Page posts gets an answer within a minute: a reply under it, a private message with the details, and phone numbers, links and bad comments hidden."
      />
      <StatusBar status={status} />
      <AutoCommentNav problems={status.settings.enabled && status.problem ? 1 : 0} />
      {children}
    </div>
  );
}
