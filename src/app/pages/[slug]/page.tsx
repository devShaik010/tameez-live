import { products } from "@/lib/catalog";
import Storefront from "@/components/storefront/Storefront";
import { notFound } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (
    ![
      "our-story",
      "shipping-returns",
      "size-guide",
      "care-guide",
      "contact",
      "privacy",
      "terms",
      "faq",
    ].includes(slug)
  )
    notFound();
  return (
    <Storefront
      initialProducts={products}
      view="info"
      slug={slug}
    />
  );
}
