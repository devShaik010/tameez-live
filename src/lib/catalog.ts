export type Category = "Gloves" | "Accessories";

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  sport: string;
  variants?: {
    id: string;
    sku: string;
    size: string;
    color: string;
    colorHex: string;
    stock: number;
    active: boolean;
  }[];
  price: number;
  originalPrice?: number;
  image: string;
  images: string[];
  colors: { name: string; hex: string }[];
  sizes: string[];
  badge?: "New" | "Bestseller" | "Limited edition";
  description: string;
  features: string[];
  featured: boolean;
};

export const categories: Category[] = ["Gloves", "Accessories"];

export const products: Product[] = [
  {
    id: "tmz-001",
    slug: "apex-boxing-gloves",
    name: "Apex Boxing Gloves",
    category: "Gloves",
    sport: "Boxing",
    price: 4499,
    image: "/images/studio/green-pair.webp",
    images: ["/images/studio/green-pair.webp", "/images/catalog/intro-01.webp"],
    colors: [
      {
        name: "Forest",
        hex: "#244b39",
      },
    ],
    sizes: ["10 oz", "12 oz", "14 oz", "16 oz"],
    description:
      "Built for the work you put in. A balanced training glove with a secure wrist fit and a signature Tameez finish. From your first round to your last, show up with intent.",
    features: [
      "Layered foam padding",
      "Adjustable wrist closure",
      "Attached thumb construction",
      "Ventilated palm",
      "Sold as a pair",
    ],
    featured: true,
    badge: "Bestseller",
  },
  {
    id: "tmz-002",
    slug: "strike-boxing-gloves",
    name: "Strike Boxing Gloves",
    category: "Gloves",
    sport: "Boxing",
    price: 3999,
    image: "/images/studio/strike-pair.webp",
    images: ["/images/studio/strike-pair.webp", "/images/studio/model-strike-wide.webp", "/images/studio/strike-white.webp", "/images/catalog/intro-02.webp"],
    colors: [
      {
        name: "Red / Blue",
        hex: "#a82129",
      },
    ],
    sizes: ["10 oz", "12 oz", "14 oz", "16 oz"],
    description:
      "Built for the work you put in. A balanced training glove with a secure wrist fit and a signature Tameez finish. From your first round to your last, show up with intent.",
    features: [
      "Layered foam padding",
      "Adjustable wrist closure",
      "Attached thumb construction",
      "Ventilated palm",
      "Sold as a pair",
    ],
    featured: true,
    originalPrice: 4999,
    badge: "New",
  },
  {
    id: "tmz-003",
    slug: "everyday-hand-wraps",
    name: "Everyday Hand Wraps",
    category: "Accessories",
    sport: "Boxing",
    price: 599,
    image: "/images/studio/wraps-pair.webp",
    images: ["/images/studio/wraps-pair.webp", "/images/studio/model-wraps.webp", "/images/catalog/intro-03.webp"],
    colors: [
      {
        name: "Cobalt",
        hex: "#224b9a",
      },
    ],
    sizes: ["4.5 m"],
    description:
      "Your first layer before the gloves go on. Light stretch, a secure thumb loop and enough length to wrap your way.",
    features: [
      "4.5-metre length",
      "Cotton blend with light stretch",
      "Secure thumb loop",
      "Sold as a pair",
    ],
    featured: false,
  },
  {
    id: "tmz-004",
    slug: "hero-boxing-gloves",
    name: "Hero Boxing Gloves",
    category: "Gloves",
    sport: "Boxing",
    price: 4999,
    image: "/images/studio/hero-pair.webp",
    images: ["/images/studio/hero-pair.webp", "/images/studio/model-hero-portrait.webp", "/images/catalog/intro-04.webp"],
    colors: [
      {
        name: "Multicolour",
        hex: "#d4ae32",
      },
    ],
    sizes: ["10 oz", "12 oz", "14 oz", "16 oz"],
    description:
      "Built for the work you put in. A balanced training glove with a secure wrist fit and a signature Tameez finish. From your first round to your last, show up with intent.",
    features: [
      "Layered foam padding",
      "Adjustable wrist closure",
      "Attached thumb construction",
      "Ventilated palm",
      "Sold as a pair",
    ],
    featured: true,
    badge: "Limited edition",
  },
  {
    id: "tmz-005",
    slug: "elite-sparring-gloves",
    name: "Elite Sparring Gloves",
    category: "Gloves",
    sport: "Boxing",
    price: 6499,
    image: "/images/studio/hero-pair.webp",
    images: ["/images/studio/hero-pair.webp", "/images/studio/model-hero-portrait.webp", "/images/catalog/intro-05.webp"],
    colors: [
      {
        name: "Onyx",
        hex: "#171717",
      },
    ],
    sizes: ["10 oz", "12 oz", "14 oz", "16 oz"],
    description:
      "Built for the work you put in. A balanced training glove with a secure wrist fit and a signature Tameez finish. From your first round to your last, show up with intent.",
    features: [
      "Layered foam padding",
      "Adjustable wrist closure",
      "Attached thumb construction",
      "Ventilated palm",
      "Sold as a pair",
    ],
    featured: true,
    badge: "Bestseller",
  },
  {
    id: "tmz-006",
    slug: "junior-boxing-gloves",
    name: "Junior Boxing Gloves",
    category: "Gloves",
    sport: "Boxing",
    price: 2499,
    image: "/images/studio/cobalt-pair.webp",
    images: ["/images/studio/cobalt-pair.webp", "/images/catalog/intro-06.webp"],
    colors: [
      {
        name: "Blue",
        hex: "#224b9a",
      },
    ],
    sizes: ["4 oz", "6 oz", "8 oz"],
    description:
      "Built for the work you put in. A balanced training glove with a secure wrist fit and a signature Tameez finish. From your first round to your last, show up with intent.",
    features: [
      "Layered foam padding",
      "Adjustable wrist closure",
      "Attached thumb construction",
      "Ventilated palm",
      "Sold as a pair",
    ],
    featured: false,
    badge: "New",
  },
  {
    id: "tmz-007",
    slug: "cobalt-training-gloves",
    name: "Cobalt Training Gloves",
    category: "Gloves",
    sport: "Boxing",
    price: 3999,
    image: "/images/studio/cobalt-pair.webp",
    images: ["/images/studio/cobalt-pair.webp", "/images/catalog/intro-07.webp"],
    colors: [
      {
        name: "Cobalt",
        hex: "#224b9a",
      },
    ],
    sizes: ["10 oz", "12 oz", "14 oz", "16 oz"],
    description:
      "Built for the work you put in. A balanced training glove with a secure wrist fit and a signature Tameez finish. From your first round to your last, show up with intent.",
    features: [
      "Layered foam padding",
      "Adjustable wrist closure",
      "Attached thumb construction",
      "Ventilated palm",
      "Sold as a pair",
    ],
    featured: false,
  },
  {
    id: "tmz-008",
    slug: "legacy-boxing-gloves",
    name: "Legacy Boxing Gloves",
    category: "Gloves",
    sport: "Boxing",
    price: 5499,
    image: "/images/studio/hero-pair.webp",
    images: ["/images/studio/hero-pair.webp", "/images/studio/model-hero-portrait.webp", "/images/catalog/intro-08.webp"],
    colors: [
      {
        name: "Black",
        hex: "#171717",
      },
    ],
    sizes: ["10 oz", "12 oz", "14 oz", "16 oz"],
    description:
      "Built for the work you put in. A balanced training glove with a secure wrist fit and a signature Tameez finish. From your first round to your last, show up with intent.",
    features: [
      "Layered foam padding",
      "Adjustable wrist closure",
      "Attached thumb construction",
      "Ventilated palm",
      "Sold as a pair",
    ],
    featured: false,
    originalPrice: 6499,
  },
  {
    id: "tmz-009",
    slug: "apex-pro-boxing-gloves",
    name: "Apex Pro Boxing Gloves",
    category: "Gloves",
    sport: "Boxing",
    price: 5999,
    image: "/images/studio/green-pair.webp",
    images: ["/images/studio/green-pair.webp", "/images/catalog/intro-09.webp"],
    colors: [
      {
        name: "Forest",
        hex: "#244b39",
      },
    ],
    sizes: ["10 oz", "12 oz", "14 oz", "16 oz"],
    description:
      "Built for the work you put in. A balanced training glove with a secure wrist fit and a signature Tameez finish. From your first round to your last, show up with intent.",
    features: [
      "Layered foam padding",
      "Adjustable wrist closure",
      "Attached thumb construction",
      "Ventilated palm",
      "Sold as a pair",
    ],
    featured: false,
    badge: "New",
  },
];

export const formatPrice = (price: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(price);

export const getProduct = (slug: string) =>
  products.find((product) => product.slug === slug);
