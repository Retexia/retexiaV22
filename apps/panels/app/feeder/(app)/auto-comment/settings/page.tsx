import { SettingsForm } from "@/components/feeder/auto-comment/settings-form";
import { getCommentStatus, requireAutoCommentPage } from "@/lib/feeder/auto-comment/data";

export const metadata = { title: "How it replies · Auto comment" };

export default async function AutoCommentSettingsPage() {
  const { user } = await requireAutoCommentPage("/auto-comment/settings");
  const { settings } = await getCommentStatus(user.id);
  return <SettingsForm initial={settings} />;
}
