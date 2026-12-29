import { storefrontCatalog } from "@/server/storefront-catalog";
export const dynamic = "force-dynamic";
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
      initialProducts={await storefrontCatalog()}
      view="collection"
      slug={slug}
    />
  );
}
