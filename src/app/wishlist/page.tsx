import { products } from "@/lib/catalog";
import Storefront from "@/components/storefront/Storefront";
export default async function Page() {
  return (
    <Storefront initialProducts={products} view="wishlist" />
  );
}
