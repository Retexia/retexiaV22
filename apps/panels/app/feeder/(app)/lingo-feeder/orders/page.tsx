import { OrdersView } from "@/components/feeder/lingo-feeder/orders";
import { lingoFeederContext, orders } from "@/lib/feeder/lingo-feeder/data";
import { currentBrand } from "@/lib/feeder/space";

export async function generateMetadata() {
  return { title: `Orders · ${(await currentBrand()).lingo}` };
}

const VIEWS = ["new", "sent", "cancelled", "all"] as const;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { ctx, feeder } = await lingoFeederContext("/lingo-feeder/orders");
  if (!ctx) return null;
  const v = (await searchParams).view;
  const view = (VIEWS as readonly string[]).includes(v ?? "") ? (v as (typeof VIEWS)[number]) : "new";
  const [list, fresh] = await Promise.all([orders(ctx.userId, view), view === "new" ? null : orders(ctx.userId, "new")]);
  return <OrdersView view={view} orders={list} newCount={(fresh ?? list).length} own={feeder.brand.ownProducts} />;
}
