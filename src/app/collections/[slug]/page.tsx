import { products } from "@/lib/catalog";
import Storefront from "@/components/storefront/Storefront";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <Storefront
      key={slug}
      initialProducts={products}
      view="collection"
      slug={slug}
    />
  );
}
