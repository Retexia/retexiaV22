import { ProductsView } from "@/components/feeder/lingo-feeder/products";
import { ads, lingoFeederContext, products } from "@/lib/feeder/lingo-feeder/data";
import { currentBrand } from "@/lib/feeder/space";

export async function generateMetadata() {
  return { title: `Products · ${(await currentBrand()).lingo}` };
}

export default async function ProductsPage() {
  const { ctx, feeder } = await lingoFeederContext("/lingo-feeder/products");
  if (!ctx) return null;
  const [list, adList] = await Promise.all([products(ctx.userId), ads(ctx.userId)]);
  return <ProductsView products={list} ads={adList} own={feeder.brand.ownProducts} />;
}
