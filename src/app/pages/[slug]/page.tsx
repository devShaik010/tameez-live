import { storefrontCatalog } from "@/server/storefront-catalog";
export const dynamic = "force-dynamic";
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
      initialProducts={await storefrontCatalog()}
      view="info"
      slug={slug}
    />
  );
}
