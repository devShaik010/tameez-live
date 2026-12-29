import Storefront from "@/components/storefront/Storefront";
import { storefrontCatalog } from "@/server/storefront-catalog";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const products = await storefrontCatalog();
  if (!products.some((p) => p.slug === slug)) notFound();
  return (
    <Storefront
      key={slug}
      view="product"
      slug={slug}
      initialProducts={products}
    />
  );
}
