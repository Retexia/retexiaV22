import { BackupForm } from "@/components/feeder/auto-comment/backup-form";
import { getCommentStatus, requireAutoCommentPage } from "@/lib/feeder/auto-comment/data";

export const metadata = { title: "Backup replies · Auto comment" };

export default async function AutoCommentBackupPage() {
  const { user } = await requireAutoCommentPage("/auto-comment/backup");
  const { settings } = await getCommentStatus(user.id);
  return <BackupForm initial={settings} />;
}
