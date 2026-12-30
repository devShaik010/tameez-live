import Storefront from "@/components/storefront/Storefront";
import { products } from "@/lib/catalog";
import { notFound } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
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
