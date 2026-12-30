import { listProducts } from "./commerce";
import { products as previewProducts, type Product } from "@/lib/catalog";
type RecordProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  sport: string;
  pricePaise: number;
  compareAtPaise: number | null;
  image: string;
  images: string[];
  features: string[];
  featured: boolean;
  variants: {
    id: string;
    sku: string;
    size: string;
    color: string;
    colorHex: string;
    stock: number;
    active: boolean;
  }[];
};
export async function storefrontCatalog(): Promise<Product[]> {
  if (process.env.DESIGN_PREVIEW === "true") return previewProducts;
  const all: RecordProduct[] = [];
  let page = 1;
  while (true) {
    const batch = await listProducts(
      new URL(`http://internal/products?pageSize=100&page=${page}`),
    );
    all.push(...(batch.items as RecordProduct[]));
    if (all.length >= batch.total || page >= 100) break;
    page++;
  }
  return all.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    category: p.category,
    sport: p.sport,
    price: p.pricePaise / 100,
    originalPrice: p.compareAtPaise ? p.compareAtPaise / 100 : undefined,
    ...studioMedia(p),
    features: p.features,
    featured: p.featured,
    colors: [
      ...new Map(
        p.variants
          .filter((v) => v.active)
          .map((v) => [v.color, { name: v.color, hex: v.colorHex }]),
      ).values(),
    ],
    sizes: [...new Set(p.variants.filter((v) => v.active).map((v) => v.size))],
    variants: p.variants.filter((v) => v.active),
  }));
}

// Only replace the original bundled catalogue media. Custom product images retain priority.
function studioMedia(p: RecordProduct): Pick<Product, "image" | "images"> {
  const studio = previewProducts.find((entry) =>
    entry.slug === p.slug && entry.image.startsWith("/images/studio/") && entry.images.includes(p.image),
  );
  if (!studio) return { image: p.image, images: p.images };
  return {
    image: studio.image,
    images: [...new Set([...studio.images, ...p.images])],
  };
}
