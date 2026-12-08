import { PageHeader } from "@retexia/ui/admin";
import { MyProducts } from "@/components/feeder/my-products";
import { OwnProducts } from "@/components/feeder/own-products";
import { requireFeederPage } from "@/lib/feeder/access";
import { catalog, mySetup, ownProducts } from "@/lib/feeder/data";

export const metadata = { title: "My products" };

export default async function FeederProductsPage() {
  const { user, brand } = await requireFeederPage("/products");
  if (brand.ownProducts) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="My products" description="What you sell, with your prices, photos, ad texts and the names of your lead forms. Every tool works from this list." />
        <OwnProducts products={await ownProducts(user.id)} lingoName={brand.lingo} />
      </div>
    );
  }
  const [list, setup] = await Promise.all([catalog(), mySetup(user.id)]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="My products" description="The Feeder products you sell, your form names for each, and your own selling price. Bulk import uses these to match every lead." />
      <MyProducts catalog={list} mine={setup.products} />
    </div>
  );
}
