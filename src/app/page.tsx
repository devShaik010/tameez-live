import { storefrontCatalog } from "@/server/storefront-catalog";
export const dynamic = "force-dynamic";
import Storefront from "@/components/storefront/Storefront";
export default async function Home() {
  return <Storefront initialProducts={await storefrontCatalog()} />;
}
