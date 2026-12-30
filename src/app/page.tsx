import { products } from "@/lib/catalog";
import Storefront from "@/components/storefront/Storefront";
export default async function Home() {
  return <Storefront initialProducts={products} />;
}
