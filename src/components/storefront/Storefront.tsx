"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useSession } from "@/components/account/SessionProvider";
import { api } from "@/lib/client-api";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { formatPrice, type Product } from "@/lib/catalog";
import { GloveStage, StudioMotion } from "./StudioMotion";

type CartLine = { id: string; size: string; color: string; quantity: number };
type Panel = "cart" | "search" | "menu" | null;
const nav = [
  "Shop all",
  "Boxing gloves",
  "Accessories",
  "Size guide",
  "Our story",
];
const navHref = [
  "/collections/all",
  "/collections/gloves",
  "/collections/accessories",
  "/pages/size-guide",
  "/pages/our-story",
];
function Icon({ name, ...props }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    account: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 22v-3a8 8 0 0 1 16 0v3" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    heart: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
    ),
    bag: (
      <>
        <path d="M5 7h14l1 14H4L5 7Z" />
        <path d="M8 8V6a4 4 0 0 1 8 0v2" />
      </>
    ),
    menu: (
      <>
        <path d="M3 6h18M3 12h18M3 18h18" />
      </>
    ),
    close: <path d="m5 5 14 14M19 5 5 19" />,
    plus: <path d="M12 3v18M3 12h18" />,
    arrow: <path d="M3 12h17m-6-6 6 6-6 6" />,
    chevron: <path d="m7 10 5 5 5-5" />,
    truck: (
      <>
        <path d="M2 5h12v12H2zM14 9h4l4 5v3h-8" />
        <circle cx="6" cy="18" r="2" />
        <circle cx="18" cy="18" r="2" />
      </>
    ),
    shield: (
      <>
        <path d="m12 2 8 3v6c0 5-8 11-8 11S4 16 4 11V5l8-3Z" />
        <path d="m8 11 3 3 5-5" />
      </>
    ),
    return: (
      <>
        <path d="M4 9h10a6 6 0 1 1 0 12M8 4 3 9l5 5" />
      </>
    ),
  };
  return (
    <svg
      width={props.size || 22}
      height={props.size || 22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.arrow}
    </svg>
  );
}
function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Tameez Live home">
      <img src="/logo.svg" alt="" width={74} height={74} />
    </Link>
  );
}
function Dialog({
  title,
  onClose,
  children,
  className = "",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const node = ref.current;
    const input = node?.querySelector<HTMLInputElement>('input[type="search"]');
    (input || node)?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab" && node) {
        const focusables = node.querySelectorAll<HTMLElement>(
          'button:not([disabled]),a[href],input,select,textarea,[tabindex="0"]',
        );
        const first = focusables[0],
          last = focusables[focusables.length - 1];
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === node)
        ) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = before;
      document.removeEventListener("keydown", key);
      previous?.focus();
    };
  }, []);
  return (
    <div
      className={`modal-backdrop ${className}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
      >
        {children}
      </div>
    </div>
  );
}

export default function Storefront({
  view = "home",
  slug = "all",
  initialProducts = [],
}: {
  view?: string;
  slug?: string;
  initialProducts?: Product[];
}) {
  const products = initialProducts;
  const categories = [...new Set(products.map((p) => p.category))];
  const { user } = useSession();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [quick, setQuick] = useState<Product | null>(null);
  const [size, setSize] = useState("");
  const [sizeError, setSizeError] = useState(false);
  const [guideProduct, setGuideProduct] = useState<Product | null>(null);
  const [color, setColor] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("featured");
  const [toast, setToast] = useState("");
  const [cookie, setCookie] = useState(false);
  const [newsletter, setNewsletter] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [guide, setGuide] = useState(false);
  const [checkoutStage, setCheckoutStage] = useState(false);
  const product = products.find((p) => p.slug === slug);
  /* Hydrate saved browser state after SSR, preserving identical initial server/client markup. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const storedCart: unknown = JSON.parse(
        localStorage.getItem("tameez-cart") || "[]",
      );
      if (Array.isArray(storedCart))
        setCart(
          storedCart.filter(
            (x): x is CartLine =>
              !!x &&
              typeof x === "object" &&
              typeof x.id === "string" &&
              products.some((p) => p.id === x.id) &&
              typeof x.size === "string" &&
              typeof x.color === "string" &&
              Number.isInteger(x.quantity) &&
              x.quantity > 0 &&
              x.quantity <= 20,
          ),
        );
      const storedWishlist: unknown = JSON.parse(
        localStorage.getItem("tameez-wishlist") || "[]",
      );
      if (Array.isArray(storedWishlist))
        setWishlist(
          storedWishlist.filter(
            (x): x is string =>
              typeof x === "string" && products.some((p) => p.id === x),
          ),
        );
    } catch {
      /* Start with an empty bag when storage is unavailable. */
    }
    setReady(true);
  }, [products]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (ready) {
      try {
        localStorage.setItem("tameez-cart", JSON.stringify(cart));
        window.dispatchEvent(new Event("tameez-cart-change"));
        localStorage.setItem("tameez-wishlist", JSON.stringify(wishlist));
        window.dispatchEvent(new Event("tameez-wishlist-change"));
      } catch {
        /* Session state remains usable. */
      }
    }
  }, [cart, wishlist, ready]);
  useEffect(() => {
    const update = () => {
      try {
        setCart(JSON.parse(localStorage.getItem("tameez-cart") || "[]"));
        setWishlist(
          JSON.parse(localStorage.getItem("tameez-wishlist") || "[]"),
        );
      } catch {}
    };
    window.addEventListener("tameez-server-state", update);
    window.addEventListener("tameez-session-change", update);
    return () => {
      window.removeEventListener("tameez-server-state", update);
      window.removeEventListener("tameez-session-change", update);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  const count = cart.reduce((n, l) => n + l.quantity, 0);
  const subtotal = cart.reduce(
    (n, l) =>
      n + (products.find((p) => p.id === l.id)?.price || 0) * l.quantity,
    0,
  );
  const toggleWish = (id: string) =>
    setWishlist((w) =>
      w.includes(id) ? w.filter((x) => x !== id) : [...w, id],
    );
  const openQuick = (p: Product) => {
    setQuick(p);
    setSize("");
    setSizeError(false);
    setColor(p.colors[0]?.name || "Default");
  };
  const available = (p: Product, selectedSize: string, selectedColor: string) =>
    p.variants?.find(
      (v) => v.size === selectedSize && v.color === selectedColor,
    )?.stock ?? (p.variants ? 0 : 20);
  const add = (p: Product) => {
    if (!size) {
      setSizeError(true);
      document
        .querySelector<HTMLButtonElement>(".size-options button")
        ?.focus();
      return;
    }
    setSizeError(false);
    const chosenColor = color || p.colors[0]?.name || "Default";
    const stock = available(p, size, chosenColor);
    if (stock < 1) {
      setToast("This size is out of stock. Choose another size.");
      return;
    }
    const current = cart.find(
      (l) => l.id === p.id && l.size === size && l.color === chosenColor,
    );
    if (current && current.quantity >= Math.min(20, stock)) {
      setToast(
        "Your bag already contains the available quantity for this size.",
      );
      return;
    }
    setCart((items) => {
      const exists = items.find(
        (l) => l.id === p.id && l.size === size && l.color === chosenColor,
      );
      return exists
        ? items.map((l) =>
            l === exists
              ? { ...l, quantity: Math.min(20, stock, l.quantity + 1) }
              : l,
          )
        : [...items, { id: p.id, size, color: chosenColor, quantity: 1 }];
    });
    setQuick(null);
    setPanel("cart");
    setToast("Added to your bag.");
  };
  const updateQty = (index: number, delta: number) =>
    setCart((items) =>
      items
        .map((l, i) =>
          i === index
            ? { ...l, quantity: Math.min(20, l.quantity + delta) }
            : l,
        )
        .filter((l) => l.quantity > 0),
    );
  const card = (p: Product) => (
    <article className="product-card" key={p.id}>
      <div className="product-image">
        <Link href={`/products/${p.slug}`}>
          <img
            src={p.image}
            alt={p.name}
            loading="lazy"
            width={1280}
            height={1280}
          />
        </Link>

        <button
          className={`favorite-button ${wishlist.includes(p.id) ? "is-saved" : ""}`}
          aria-label={`${wishlist.includes(p.id) ? "Remove" : "Save"} ${p.name}`}
          aria-pressed={wishlist.includes(p.id)}
          onClick={() => toggleWish(p.id)}
        >
          <Icon name="heart" size={19} />
        </button>
        <button
          className="quick-add"
          aria-label={`Quick add ${p.name}`}
          onClick={() => openQuick(p)}
        >
          <Icon name="plus" size={28} />
        </button>
      </div>
      <div className="product-info">
        <span className="product-card-label">{p.badge || "\u00a0"}</span>
        <Link href={`/products/${p.slug}`}>
          <h3>{p.name}</h3>
        </Link>
        <p className="product-card-description">{p.category} · {p.colors.map((c) => c.name).join(" / ")}</p>
        <div className="product-price">
          {formatPrice(p.price)}{" "}
          {p.originalPrice && <del>{formatPrice(p.originalPrice)}</del>}
        </div>
        <div className="color-dots">
          {p.colors.map((c) => (
            <span key={c.name} title={c.name} style={{ background: c.hex }} />
          ))}

        </div>
      </div>
    </article>
  );
  const options = (p: Product) => (
    <>
      <div className="option-heading">
        <span>Colour — {color || p.colors[0]?.name || "Default"}</span>
      </div>
      <div className="color-options">
        {p.colors.map((c) => (
          <button
            key={c.name}
            aria-label={c.name}
            aria-pressed={(color || p.colors[0]?.name || "Default") === c.name}
            className={
              (color || p.colors[0]?.name || "Default") === c.name
                ? "selected"
                : ""
            }
            onClick={() => setColor(c.name)}
            style={{ background: c.hex }}
          />
        ))}
      </div>
      <div className="option-heading">
        <span id="size-label">Choose your size {size && `— ${size}`}</span>
        <button
          className="text-button"
          onClick={() => {
            setGuideProduct(quick);
            setQuick(null);
            setGuide(true);
          }}
        >
          Size guide ↗
        </button>
      </div>
      <div
        className="size-options"
        id="product-size"
        role="group"
        aria-labelledby="size-label"
        aria-describedby={sizeError ? "size-error" : undefined}
      >
        {p.sizes.map((s) => (
          <button
            className={size === s ? "selected" : ""}
            key={s}
            onClick={() => {
              setSize(s);
              setSizeError(false);
            }}
            disabled={
              available(p, s, color || p.colors[0]?.name || "Default") < 1
            }
            aria-pressed={size === s}
          >
            {s}
          </button>
        ))}
      </div>
      {sizeError && (
        <p className="field-error" id="size-error" role="alert">
          Choose a size before adding this item to your bag.
        </p>
      )}
      <p className="stock-note">
        {size
          ? `${available(p, size, color || p.colors[0]?.name || "Default")} available in this size`
          : "Select a size to check availability"}
      </p>
      <button className="button button-red add-to-bag" onClick={() => add(p)}>
        {size && available(p, size, color || p.colors[0]?.name || "Default") < 1
          ? "Out of stock"
          : "Add to bag"}{" "}
        <Icon name="bag" size={18} />
      </button>
    </>
  );
  const bagLines = (
    <>
      {cart.map((line, index) => {
        const p = products.find((x) => x.id === line.id)!;
        return (
          <div
            className="cart-line"
            key={`${line.id}-${line.size}-${line.color}`}
          >
            <Link href={`/products/${p.slug}`}>
              <img src={p.image} alt={p.name} />
            </Link>
            <div>
              <Link href={`/products/${p.slug}`}>
                <h3>{p.name}</h3>
              </Link>
              <p>
                {line.color} / {line.size}
              </p>
              <strong>{formatPrice(p.price)}</strong>
              <div className="cart-line-bottom">
                <div className="quantity-control">
                  <button
                    aria-label={`Decrease ${p.name} quantity`}
                    title={`${p.name} · ${line.size} · ${line.color}`}
                    onClick={() => updateQty(index, -1)}
                  >
                    −
                  </button>
                  <span>{line.quantity}</span>
                  <button
                    aria-label={`Increase ${p.name} quantity`}
                    title={`${p.name} · ${line.size} · ${line.color}`}
                    disabled={line.quantity >= 20}
                    onClick={() => updateQty(index, 1)}
                  >
                    +
                  </button>
                </div>
                <button
                  className="text-button"
                  onClick={() =>
                    setCart((lines) => lines.filter((_, i) => i !== index))
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
  let listing = products.filter((p) => {
    const matchSlug =
      slug === "all" ||
      slug === "training" ||
      (slug === "new" && p.badge === "New") ||
      (slug === "gloves" && p.category === "Gloves") ||
      (slug === "accessories" && p.category === "Accessories") ||
      (slug === "boxing" && p.sport === "Boxing") ||
      (slug === "muay-thai" && p.sport === "Muay Thai");
    return (
      (view === "wishlist" ? wishlist.includes(p.id) : matchSlug) &&
      (filter === "All" || p.category === filter)
    );
  });
  if (sort === "price-low")
    listing = [...listing].sort((a, b) => a.price - b.price);
  if (sort === "price-high")
    listing = [...listing].sort((a, b) => b.price - a.price);
  if (sort === "name")
    listing = [...listing].sort((a, b) => a.name.localeCompare(b.name));
  const collectionTitle =
    view === "wishlist"
      ? "Your wishlist"
      : {
          all: "All fight gear",
          new: "New arrivals",
          gloves: "Boxing gloves",
          training: "Training essentials",
          boxing: "Boxing",
          "muay-thai": "Muay Thai",
          accessories: "Wraps & accessories",
        }[slug] || "Find your fight.";
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="announcement">
        <span>TAMEEZ LIVE · BOXING GLOVES & TRAINING ESSENTIALS</span>
        <span className="announcement-right">Your account · Your orders</span>
      </div>
      <header className="site-header">
        <div className="header-inner">
          <button
            className="icon-button mobile-toggle"
            aria-label="Open navigation"
            onClick={() => setPanel("menu")}
          >
            <Icon name="menu" />
          </button>
          <Brand />
          <nav className="main-nav" aria-label="Main navigation">
            {nav.map((label, i) => (
              <Link key={label} href={navHref[i]}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <Link
              className="icon-button account-link"
              href={user ? "/account" : "/login"}
              aria-label={user ? "My account" : "Sign in"}
            >
              <Icon name="account" />
            </Link>
            <button
              className="icon-button"
              aria-label="Search products"
              onClick={() => setPanel("search")}
            >
              <Icon name="search" />
            </button>
            <Link
              className="icon-button wishlist-link"
              href="/wishlist"
              aria-label="Wishlist"
            >
              <Icon name="heart" />
              {wishlist.length > 0 && (
                <span className="item-count">{wishlist.length}</span>
              )}
            </Link>
            <button
              className="icon-button bag-button"
              aria-label={`Shopping bag, ${count} items`}
              onClick={() => setPanel("cart")}
            >
              <Icon name="bag" />
              <span className="bag-count">{count}</span>
            </button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {view === "home" && (
          <>
            <StudioMotion />
            <section className="hero studio-hero">
              <div className="hero-image">
                <img
                  src="/images/studio/model-strike-wide.webp"
                  alt="Tameez studio athlete wearing the original red and blue Strike boxing gloves"
                  width={1922}
                  height={818}
                  fetchPriority="high"
                />
              </div>
              <div className="hero-content">
                <span className="eyebrow">
                  <i /> THE NEXT ROUND STARTS HERE
                </span>
                <h1 className="hero-title">
                  BRING YOUR
                  <br />
                  <em>OWN FIGHT.</em>
                </h1>
                <p>
                  Your gloves. Your colour. Your next round.
                </p>
                <Link
                  className="button button-light"
                  href="/collections/gloves"
                >
                  Shop boxing gloves <Icon name="arrow" size={19} />
                </Link>
              </div>
              <span className="hero-side-label">
                DISCIPLINE OVER EVERYTHING.
              </span>
            </section>
            <div className="category-strip">
              <Link href="/collections/gloves">
                BOXING GLOVES <Icon name="arrow" size={18} />
              </Link>
              <Link href="/collections/training">
                TRAINING ESSENTIALS <Icon name="arrow" size={18} />
              </Link>
              <Link href="/collections/new">
                THE LATEST DROP <Icon name="arrow" size={18} />
              </Link>
            </div>
            <section className="strike-feature" aria-labelledby="strike-feature-title" data-reveal>
              <div className="strike-feature-copy">
                <span className="studio-caption">Strike boxing gloves</span>
                <h2 id="strike-feature-title">Colour with<br />character.</h2>
                <p>Original artwork. A signature Tameez finish. Meet the red-and-blue pair that brings your personality into the ring.</p>
                <Link className="button button-dark" href="/products/strike-boxing-gloves">Meet Strike <Icon name="arrow" size={18} /></Link>
              </div>
              <GloveStage />
            </section>
            <section className="section bestsellers" data-reveal>
              <div className="section-heading">
                <div>
                  <span className="eyebrow">EXPLORE THE COLLECTION</span>
                  <h2>Find your next pair.</h2>
                </div>
                <Link className="underlined-link" href="/collections/all">
                  Shop all gear <Icon name="arrow" size={18} />
                </Link>
              </div>
              <div className="product-grid arrivals-rail" role="region" aria-label="Featured Tameez products" tabIndex={0}>
                {products
                  .filter((p) => p.featured || p.category === "Accessories")
                  .slice(0, 4)
                  .map(card)}
              </div>
            </section>
            <section className="campaign-grid studio-editorial" aria-label="Train with Tameez" data-reveal>
              <Link className="campaign-card" href="/collections/gloves">
                <img src="/images/studio/model-hero-portrait.webp" alt="Tameez studio athlete in a boxing stance wearing illustrated gloves" loading="lazy" width={1024} height={1280} />
                <div>
                  <h2>Make it your round.</h2>
                  <span className="campaign-link">Explore boxing gloves <Icon name="arrow" /></span>
                </div>
              </Link>
              <Link className="campaign-card" href="/products/everyday-hand-wraps">
                <img src="/images/studio/model-wraps.webp" alt="The same Tameez athlete preparing his hands with cobalt boxing wraps" loading="lazy" width={1024} height={1280} />
                <div>
                  <h2>Before the first bell.</h2>
                  <span className="campaign-link">Discover hand wraps <Icon name="arrow" /></span>
                </div>
              </Link>
            </section>
            <section className="section disciplines" data-reveal>
              <div className="section-heading">
                <div>
                  <span className="eyebrow">WHATEVER YOUR ARENA</span>
                  <h2>Find your training partner.</h2>
                </div>
                <p>A pair for every personality.</p>
              </div>
              <div className="discipline-grid">
                {[
                  {
                    title: "ILLUSTRATED GLOVES",
                    href: "gloves",
                    image: "/images/studio/hero-pair.webp",
                    subtitle: "Wear your character.",
                  },
                  {
                    title: "COBALT COLLECTION",
                    href: "gloves",
                    image: "/images/studio/cobalt-pair.webp",
                    subtitle: "A brighter kind of blue.",
                  },
                  {
                    title: "HAND WRAPS",
                    href: "accessories",
                    image: "/images/studio/wraps-pair.webp",
                    subtitle: "Start with the essentials.",
                  },
                ].map((d) => (
                  <Link
                    className="discipline-card"
                    key={d.title}
                    href={`/collections/${d.href}`}
                  >
                    <img
                      src={d.image}
                      alt={`${d.title} training with Tameez equipment`}
                      width={1254}
                      height={1254}
                      loading="lazy"
                    />
                    <div>
                      <span>{d.subtitle}</span>
                      <h3>
                        {d.title}
                        <Icon name="arrow" />
                      </h3>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
            <section
              className="fit-section section"
              data-reveal
              aria-labelledby="fit-title"
            >
              <div className="fit-intro">
                <span className="eyebrow">Find your fit</span>
                <h2 id="fit-title">
                  The right weight.
                  <br />
                  For your next round.
                </h2>
                <p>
                  Glove sizes are measured in ounces. Start with your training
                  type, then check the fit with your coach.
                </p>
                <Link href="/pages/size-guide" className="button button-dark">
                  Read the size guide
                </Link>
              </div>
              <div className="fit-table">
                <div>
                  <strong>8–10 oz</strong>
                  <span>Bag & pad work</span>
                </div>
                <div>
                  <strong>12–14 oz</strong>
                  <span>Everyday training</span>
                </div>
                <div>
                  <strong>16–18 oz</strong>
                  <span>Sparring, with your coach’s guidance</span>
                </div>
                <p>
                  Use these as a starting point. Your body weight, wraps and gym
                  requirements also matter.
                </p>
              </div>
            </section>
            <section className="brand-story" data-reveal>
              <div className="story-image">
                <img
                  src="/images/studio/model-hero-portrait.webp"
                  alt="Tameez studio athlete wearing illustrated boxing gloves"
                  width={1122}
                  height={1402}
                  loading="lazy"
                />
              </div>
              <div className="story-content">
                <span className="studio-caption">The Tameez mindset</span>
                <h2>
                  RESPECT THE CRAFT.
                  <br />
                  BRING THE <em>FIGHT.</em>
                </h2>
                <p>
                  Tameez means respect. For your discipline. For your opponent.
                  For the work nobody sees. We make fight gear for the people
                  who keep showing up.
                </p>
                <Link className="button button-light" href="/pages/our-story">
                  This is Tameez <Icon name="arrow" size={18} />
                </Link>
              </div>
            </section>
            <section className="care-section section"
              data-reveal>
              <div>
                <span className="eyebrow">Make it a habit</span>
                <h2>After the final bell.</h2>
                <p>A few simple steps to keep your gear ready.</p>
                <Link href="/pages/care-guide" className="underlined-link">
                  Read the care guide
                </Link>
              </div>
              <ol>
                <li>
                  <strong>Air it out.</strong>
                  <span>
                    Open the wrist straps and let your gloves dry after every
                    session.
                  </span>
                </li>
                <li>
                  <strong>Keep it clean.</strong>
                  <span>
                    Use fresh wraps and wipe the outside with a lightly damp
                    cloth.
                  </span>
                </li>
                <li>
                  <strong>Skip the heat.</strong>
                  <span>
                    Keep gloves away from radiators, dryers and direct sunlight.
                  </span>
                </li>
              </ol>
            </section>
          </>
        )}
        {(view === "collection" || view === "wishlist") && (
          <>
            <section className="collection-header">
              <div className="breadcrumbs">
                <Link href="/">Home</Link>
                <span>/</span>
                <span>
                  {view === "wishlist" ? "Wishlist" : slug.replaceAll("-", " ")}
                </span>
              </div>
              <span className="eyebrow">
                {view === "wishlist"
                  ? "SAVED FOR YOUR NEXT ROUND"
                  : "TAMEEZ LIVE / FIGHT GEAR"}
              </span>
              <h1>{collectionTitle}</h1>
              <p>
                {view === "wishlist"
                  ? "The gear you’ve got your eye on. Saved on this device."
                  : "Purpose-built gear. A fighting spirit. Find what moves you."}
              </p>
            </section>
            <section className="section collection-section">
              <div className="collection-toolbar">
                <div className="filter-chips">
                  {["All", ...categories].map((c) => (
                    <button
                      className={filter === c ? "active" : ""}
                      aria-pressed={filter === c}
                      onClick={() => setFilter(c)}
                      key={c}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <div className="sort-control">
                  <span role="status" aria-live="polite">
                    {listing.length}{" "}
                    {listing.length === 1 ? "product" : "products"}
                  </span>
                  <label className="sr-only" htmlFor="sort">
                    Sort products
                  </label>
                  <select
                    id="sort"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="featured">Featured</option>
                    <option value="price-low">Price: low to high</option>
                    <option value="price-high">Price: high to low</option>
                    <option value="name">Name: A to Z</option>
                  </select>
                </div>
              </div>
              {listing.length ? (
                <div className="product-grid collection-grid">
                  {listing.map(card)}
                </div>
              ) : (
                <div className="empty-state">
                  <Icon name="heart" size={40} />
                  <h2>
                    {view === "wishlist"
                      ? "Your next favourites are out there."
                      : "No gear in this selection."}
                  </h2>
                  <p>
                    {view === "wishlist"
                      ? "Tap the heart on any product to save it here."
                      : "Try another category to find your next training partner."}
                  </p>
                  <Link className="button button-dark" href="/collections/all">
                    Explore all gear <Icon name="arrow" />
                  </Link>
                </div>
              )}
            </section>
          </>
        )}
        {view === "product" && product && (
          <>
            <div className="breadcrumbs section">
              <Link href="/">Home</Link>
              <span>/</span>
              <Link
                href={
                  product.category === "Accessories"
                    ? "/collections/accessories"
                    : "/collections/gloves"
                }
              >
                {product.category}
              </Link>
              <span>/</span>
              <span>{product.name}</span>
            </div>
            <section className="product-detail section">
              <div className="detail-gallery">
                <img
                  className="main-product-image"
                  width={1280}
                  height={1280}
                  src={product.images[activeImage] || product.image}
                  alt={product.name}
                />
                {product.images.length > 1 && (
                  <div className="image-thumbnails">
                    {product.images.map((im, i) => (
                      <button
                        key={im}
                        onClick={() => setActiveImage(i)}
                        aria-label={`View product image ${i + 1}`}
                        aria-pressed={activeImage === i}
                      >
                        <img src={im} alt="" width={80} height={80} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="detail-copy">
                <span className="eyebrow">{product.sport} / Tameez</span>
                <h1>{product.name}</h1>
                <div className="detail-price">
                  {formatPrice(product.price)}{" "}
                  {product.originalPrice && (
                    <del>{formatPrice(product.originalPrice)}</del>
                  )}
                  <small>Inclusive of all taxes</small>
                </div>
                <p>{product.description}</p>
                {options(product)}
                <button
                  className="save-product text-button"
                  onClick={() => toggleWish(product.id)}
                >
                  <Icon name="heart" size={18} />
                  {wishlist.includes(product.id)
                    ? "Saved to wishlist"
                    : "Save to wishlist"}
                </button>
                <div className="detail-accordions">
                  <details open>
                    <summary>The details</summary>
                    <ul>
                      {product.features.map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                    </ul>
                  </details>
                  <details>
                    <summary>Delivery & returns</summary>
                    <p>
                      Shipping availability and delivery estimates will be
                      confirmed when ordering opens. For hygiene, try gloves
                      with clean wraps and retain the original packaging.
                    </p>
                    <Link href="/pages/shipping-returns">
                      Read delivery & returns information ↗
                    </Link>
                  </details>
                  <details>
                    <summary>Care for your gear</summary>
                    <p>
                      Air dry after each session. Wipe clean with a damp cloth.
                      Avoid direct heat and machine washing. Use clean hand
                      wraps for every workout.
                    </p>
                  </details>
                </div>
              </div>
            </section>
            <section className="section">
              <div className="section-heading">
                <h2>KEEP YOUR CORNER STRONG.</h2>
                <Link href="/collections/all" className="underlined-link">
                  Explore all gear <Icon name="arrow" />
                </Link>
              </div>
              <div className="product-grid">
                {products
                  .filter((p) => p.id !== product.id)
                  .slice(0, 4)
                  .map(card)}
              </div>
            </section>
          </>
        )}
        {view === "product" && !product && (
          <section className="empty-state">
            <h1>That gear isn’t in our corner.</h1>
            <Link className="button button-dark" href="/collections/all">
              Explore all gear
            </Link>
          </section>
        )}
        {view === "info" && <InfoPage slug={slug} />}
        {view === "checkout" && (
          <section className="section checkout-section">
            <span className="eyebrow">YOUR NEXT ROUND</span>
            <h1>Review your bag.</h1>
            <p className="checkout-notice">
              Storefront preview. Ordering and payments will be available when
              the store launches.
            </p>
            {cart.length ? (
              <div className="checkout-grid">
                <div>
                  {bagLines}
                  <Link className="underlined-link" href="/collections/all">
                    ← Continue shopping
                  </Link>
                </div>
                <div className="order-summary">
                  <h2>Order summary</h2>
                  <div>
                    <span>Subtotal · {count} items</span>
                    <strong>{formatPrice(subtotal)}</strong>
                  </div>
                  <div>
                    <span>Shipping</span>
                    <span>Calculated at launch</span>
                  </div>
                  <div className="summary-total">
                    <strong>Subtotal</strong>
                    <strong>{formatPrice(subtotal)}</strong>
                  </div>
                  <p>
                    Prices include taxes. This preview does not take payment or
                    place an order.
                  </p>
                  <button
                    className="button button-dark"
                    onClick={() => setCheckoutStage(true)}
                  >
                    Check launch availability <Icon name="arrow" />
                  </button>
                  {checkoutStage && (
                    <div className="availability-message" role="status">
                      You’re early. Checkout isn’t open yet. Your bag is saved
                      on this device so you can keep exploring.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <h2>Your bag is ready for a fresh start.</h2>
                <Link className="button button-dark" href="/collections/all">
                  Find your gear <Icon name="arrow" />
                </Link>
              </div>
            )}
          </section>
        )}
      </main>
      <div className="service-strip">
        <div>
          <Icon name="shield" />
          <span>
            GEAR WITH PURPOSE<small>Designed for your daily discipline</small>
          </span>
        </div>
        <div>
          <Icon name="truck" />
          <span>
            READY FOR YOUR JOURNEY
            <small>India’s next generation of fight gear</small>
          </span>
        </div>
        <div>
          <Icon name="return" />
          <span>
            IN YOUR CORNER<small>Care guidance for every round</small>
          </span>
        </div>
      </div>
      <section className="newsletter">
        <div>
          <span className="eyebrow">GET IN OUR CORNER</span>
          <h2>
            GET READY FOR
            <br />
            YOUR NEXT ROUND.
          </h2>
        </div>
        <div>
          <p>Get news about Tameez gear and collections.</p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const data = new FormData(e.currentTarget);
                localStorage.setItem(
                  "tameez-launch-email",
                  String(data.get("email")),
                );
                await api("/api/newsletter", {
                  method: "POST",
                  body: JSON.stringify({ email: String(data.get("email")) }),
                });
                setNewsletter(true);
              } catch {
                setToast("We could not save your email. Please try again.");
              }
            }}
          >
            <label className="sr-only" htmlFor="newsletter-email">
              Email address
            </label>
            <input
              id="newsletter-email"
              name="email"
              type="email"
              spellCheck={false}
              required
              placeholder="Your email address"
              autoComplete="email"
            />
            <button aria-label="Save email for launch" type="submit">
              <Icon name="arrow" />
            </button>
          </form>
          <small>
            {newsletter
              ? "Your email has been saved. Thanks for joining the Tameez list."
              : "Join the list for store updates. You can request removal through support."}
          </small>
        </div>
      </section>
      <footer className="site-footer">
        <div className="footer-grid">
          <div className="footer-brand">
            <Brand />
            <p>
              Respect the craft.
              <br />
              Bring the fight.
            </p>
          </div>
          <div>
            <h3>Explore</h3>
            <Link href="/collections/new">New arrivals</Link>
            <Link href="/collections/gloves">Boxing gloves</Link>
            <Link href="/collections/training">Training essentials</Link>
            <Link href="/collections/all">All gear</Link>
          </div>
          <div>
            <h3>In your corner</h3>
            <Link href="/pages/shipping-returns">Shipping & returns</Link>
            <Link href="/pages/size-guide">Size guide</Link>
            <Link href="/pages/faq">FAQs</Link>
            <Link href="/pages/contact">Contact</Link>
          </div>
          <div>
            <h3>The brand</h3>
            <Link href="/pages/our-story">Our story</Link>
            <Link href="/pages/care-guide">Gear care</Link>
            <Link href="/wishlist">Your wishlist</Link>
            <span className="footer-country">India / INR ₹</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} Tameez Live. All rights reserved.
          </span>
          <div>
            <Link href="/pages/privacy">Privacy policy</Link>
            <Link href="/pages/terms">Terms of use</Link>
            <button className="text-button" onClick={() => setCookie(true)}>
              Browser storage
            </button>
          </div>
          <span className="footer-wordmark">TAMEEZ LIVE</span>
        </div>
      </footer>
      {panel && (
        <Dialog
          title={
            panel === "cart"
              ? "Your shopping bag"
              : panel === "search"
                ? "Search products"
                : "Navigation"
          }
          onClose={() => setPanel(null)}
          className={panel === "search" ? "search-backdrop" : "drawer-backdrop"}
        >
          <div className={`drawer ${panel === "search" ? "search-panel" : ""}`}>
            <div className="drawer-header">
              <h2>
                {panel === "cart"
                  ? `YOUR BAG (${count})`
                  : panel === "search"
                    ? "FIND YOUR FIGHT GEAR."
                    : "TAMEEZ LIVE"}
              </h2>
              <button
                className="icon-button"
                aria-label="Close panel"
                onClick={() => setPanel(null)}
              >
                <Icon name="close" />
              </button>
            </div>
            {panel === "cart" && (
              <>
                {cart.length ? (
                  <>
                    <div className="drawer-body">{bagLines}</div>
                    <div className="drawer-footer">
                      <div className="bag-subtotal">
                        <span>Subtotal</span>
                        <strong>{formatPrice(subtotal)}</strong>
                      </div>
                      <p>Taxes included. Shipping confirmed at launch.</p>
                      <Link
                        className="button button-red"
                        href="/checkout"
                        onClick={() => setPanel(null)}
                      >
                        Review your bag <Icon name="arrow" />
                      </Link>
                      <button
                        className="text-button"
                        onClick={() => setPanel(null)}
                      >
                        Continue shopping
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="empty-state">
                    <Icon name="bag" size={44} />
                    <h3>Every fight starts somewhere.</h3>
                    <p>Your bag is empty. Find the gear for your next round.</p>
                    <Link
                      className="button button-dark"
                      href="/collections/all"
                      onClick={() => setPanel(null)}
                    >
                      Explore the collection <Icon name="arrow" />
                    </Link>
                  </div>
                )}
              </>
            )}
            {panel === "search" && (
              <div className="drawer-body">
                <div className="search-input">
                  <Icon name="search" />
                  <input
                    type="search"
                    name="q"
                    autoComplete="off"
                    spellCheck={false}
                    aria-label="Search products"
                    placeholder="Try boxing gloves, blue, wraps…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <p className="search-label">
                  {query
                    ? `Results for “${query}”`
                    : "YOUR NEXT TRAINING PARTNER"}
                </p>
                <div className="search-results">
                  {products
                    .filter(
                      (p) =>
                        !query ||
                        `${p.name} ${p.category} ${p.sport} ${p.description} ${p.colors.map((c) => c.name).join(" ")}`
                          .toLowerCase()
                          .includes(query.toLowerCase()),
                    )
                    .map((p) => (
                      <Link
                        key={p.id}
                        href={`/products/${p.slug}`}
                        onClick={() => setPanel(null)}
                      >
                        <img src={p.image} alt="" width={80} height={80} />
                        <div>
                          <h3>{p.name}</h3>
                          <span>{formatPrice(p.price)}</span>
                        </div>
                        <Icon name="arrow" size={18} />
                      </Link>
                    ))}
                </div>
                {query &&
                  !products.some((p) =>
                    `${p.name} ${p.category} ${p.sport} ${p.description} ${p.colors.map((c) => c.name).join(" ")}`
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  ) && (
                    <div className="empty-state">
                      <h3>No matches this round.</h3>
                      <p>Try a product name, colour or “gloves”.</p>
                      <button
                        className="text-button"
                        onClick={() => setQuery("")}
                      >
                        Clear search
                      </button>
                    </div>
                  )}
              </div>
            )}
            {panel === "menu" && (
              <nav className="mobile-menu" aria-label="Mobile navigation">
                {nav.map((label, i) => (
                  <Link
                    key={label}
                    href={navHref[i]}
                    onClick={() => setPanel(null)}
                  >
                    {label}
                    <Icon name="arrow" />
                  </Link>
                ))}
                <Link href="/wishlist" onClick={() => setPanel(null)}>
                  Wishlist ({wishlist.length})<Icon name="heart" />
                </Link>
                <Link href="/pages/contact" onClick={() => setPanel(null)}>
                  Help & contact
                </Link>
                <span>INDIA / INR ₹</span>
              </nav>
            )}
          </div>
        </Dialog>
      )}
      {quick && (
        <Dialog
          title={`Choose ${quick.name}`}
          onClose={() => setQuick(null)}
          className="quick-backdrop"
        >
          <div className="quick-modal">
            <button
              className="modal-close icon-button"
              onClick={() => setQuick(null)}
              aria-label="Close quick add"
            >
              <Icon name="close" />
            </button>
            <img src={quick.image} alt={quick.name} width={1254} height={1254} />
            <div className="quick-copy">
              <span className="eyebrow">{quick.category}</span>
              <h2>{quick.name}</h2>
              <strong>{formatPrice(quick.price)}</strong>
              {options(quick)}
              <Link
                href={`/products/${quick.slug}`}
                className="underlined-link"
              >
                View full details <Icon name="arrow" size={16} />
              </Link>
            </div>
          </div>
        </Dialog>
      )}
      {guide && (
        <Dialog
          title="Glove size guide"
          onClose={() => {
            setGuide(false);
            if (guideProduct) setQuick(guideProduct);
            setGuideProduct(null);
          }}
        >
          <div className="size-guide-modal">
            <button
              className="modal-close icon-button"
              onClick={() => {
                setGuide(false);
                if (guideProduct) setQuick(guideProduct);
                setGuideProduct(null);
              }}
              aria-label="Close size guide"
            >
              <Icon name="close" />
            </button>
            <span className="eyebrow">FIND YOUR FIT</span>
            <h2>Glove size guide</h2>
            <p>
              Ounces describe glove weight. Choose for your training, body
              weight and coach’s guidance.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Weight</th>
                  <th>Recommended use</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>8–10 oz</td>
                  <td>Light bag and pad work</td>
                </tr>
                <tr>
                  <td>12 oz</td>
                  <td>General training</td>
                </tr>
                <tr>
                  <td>14 oz</td>
                  <td>Training and light sparring</td>
                </tr>
                <tr>
                  <td>16–18 oz</td>
                  <td>Sparring, as advised by your coach</td>
                </tr>
              </tbody>
            </table>
            <p>
              Always try gloves with hand wraps. Children should train under a
              qualified coach’s supervision.
            </p>
          </div>
        </Dialog>
      )}
      {cookie && (
        <div
          className="cookie-banner"
          role="region"
          aria-label="Browser storage"
        >
          <div>
            <strong>Your bag stays with you.</strong>
            <p>
              Your guest bag stays in this browser. Sign in to keep your bag and
              wishlist across devices.{" "}
              <Link href="/pages/privacy">Privacy policy</Link>
            </p>
          </div>
          <button
            className="button button-dark"
            onClick={() => {
              try {
                localStorage.setItem("tameez-cookie", "essential");
              } catch {}
              setCookie(false);
            }}
          >
            Got it <Icon name="arrow" size={16} />
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}

function InfoPage({ slug }: { slug: string }) {
  const content: Record<
    string,
    { title: string; subtitle: string; sections: [string, string][] }
  > = {
    "our-story": {
      title: "RESPECT THE CRAFT.",
      subtitle: "Tameez means respect. Live it.",
      sections: [
        [
          "A name. A mindset.",
          "Respect for the hours you put in. For the person across the ring. For the coaches, training partners and quiet discipline that shape a fighter. That is the spirit behind Tameez Live.",
        ],
        [
          "Made for showing up.",
          "Our collection brings expressive design to everyday fight gear. From the first warm-up to the final round, this is equipment for people who believe progress is earned.",
        ],
        [
          "A fighting spirit. Rooted in India.",
          "We are building a brand for the next generation of fighters. Every product, collection and story starts with the same belief: bring intent to your training and respect to your craft.",
        ],
      ],
    },
    "shipping-returns": {
      title: "IN YOUR CORNER.",
      subtitle: "Delivery & returns",
      sections: [
        [
          "Launch availability",
          "You can place an order after signing in. Delivery charges are shown at checkout. Online payment and automatic courier booking are not connected yet; the store manages payment and dispatch separately.",
        ],
        [
          "Returns",
          "You can cancel a pending or confirmed order from your account. For an order already in processing or transit, contact the store before sending any items back. A final commercial returns policy must be supplied by the store.",
        ],
        [
          "Keep your gear in its corner",
          "Keep packaging and labels, and always try boxing gloves with clean hand wraps. Product care guidance is available on every product page.",
        ],
      ],
    },
    "size-guide": {
      title: "FIND YOUR FIT.",
      subtitle: "A practical guide to glove sizing",
      sections: [
        [
          "8–10 oz · Bag & pad work",
          "Lighter gloves can suit technical bag and pad rounds. Product availability varies; check the sizes on the product page.",
        ],
        [
          "12–14 oz · Everyday training",
          "A common range for general training. Your ideal weight depends on your body weight, fit and the demands of your session.",
        ],
        [
          "16–18 oz · Sparring",
          "Use the glove weight required by your coach and gym. More padding does not replace controlled technique. Try gloves with your usual wraps.",
        ],
        [
          "Junior sizes",
          "Junior gear must fit comfortably with a secure wrist. A qualified coach should advise on size and supervise training.",
        ],
      ],
    },
    "care-guide": {
      title: "READY FOR ANOTHER ROUND.",
      subtitle: "Look after your gear. It looks after your training.",
      sections: [
        [
          "After every session",
          "Open the wrist straps and let gloves air dry in a ventilated space. Wipe the outer surface with a clean, lightly damp cloth.",
        ],
        [
          "Keep it fresh",
          "Wear clean hand wraps, dry your equipment before storing and keep your training bag ventilated. Never leave damp gloves sealed overnight.",
        ],
        [
          "Avoid the shortcuts",
          "Do not machine wash, tumble dry or place gloves on a radiator. Avoid direct sunlight, harsh cleaners and submerging equipment in water.",
        ],
      ],
    },
    contact: {
      title: "LET’S TALK FIGHT GEAR.",
      subtitle: "Contact Tameez Live",
      sections: [
        [
          "We’re getting ready",
          "Sign in to your account to view your orders, delivery address and tracking history. Customer support contact details and opening hours have not yet been configured by the store.",
        ],
        [
          "Need product guidance?",
          "Explore the size guide, gear care advice and individual product details. They cover fit, product features and looking after your equipment.",
        ],
      ],
    },
    privacy: {
      title: "YOUR PRIVACY.",
      subtitle: "Your account and shopping data",
      sections: [
        [
          "What is saved",
          "Account details, saved addresses, orders, signed-in bags and wishlists are stored on the store server. Passwords are hashed. Guest shopping preferences stay in your browser. Email-list signups are stored by the store.",
        ],
        [
          "Your control",
          "Remove items through your bag and wishlist, edit saved addresses in your account and sign out to revoke your current session. Clearing browser data removes local preferences; it does not delete your account or order history.",
        ],
        [
          "Before launch",
          "The store owner must publish its legal privacy policy, retention rules and contact details before public launch. This page describes how the current application works.",
        ],
      ],
    },
    terms: {
      title: "THE GROUND RULES.",
      subtitle: "Store information",
      sections: [
        [
          "Preview experience",
          "Tameez Live supports customer accounts, orders and fulfilment tracking. The initial product catalog is sample merchandising content and must be approved by the store owner before public sale.",
        ],
        [
          "Ordering",
          "Placing an order reserves stock and records the prices and delivery address shown at checkout. Online payments are not collected. Payment confirmation and courier details are managed separately by the store.",
        ],
        [
          "Training responsibly",
          "Combat sports carry inherent risks. Train with qualified supervision, use appropriate protective equipment and follow your gym’s safety requirements.",
        ],
      ],
    },
    faq: {
      title: "BEFORE THE BELL.",
      subtitle: "Your questions, answered.",
      sections: [
        [
          "Can I place an order?",
          "Yes. Create an account, choose a delivery address and place your order at checkout. Your order starts with payment pending; online payment is not connected yet.",
        ],
        [
          "How do I choose glove weight?",
          "Start with your coach’s advice and the type of training you do. Visit the size guide for an overview of ounce weights and typical uses.",
        ],
        [
          "Is my wishlist saved?",
          "Guest favourites stay in your browser. Sign in to save your wishlist and shopping bag to your account and use them on another device.",
        ],
        [
          "What happens when I join the email list?",
          "Submitting the email form saves your address to the store’s updates list. Email delivery requires the store’s configured mail service.",
        ],
        [
          "How should I care for my gloves?",
          "Air dry after each session, wear clean wraps and wipe the outside with a damp cloth. Avoid machine washing and direct heat.",
        ],
      ],
    },
  };
  const page = content[slug] || content.faq;
  return (
    <section className="info-page section">
      <div className="breadcrumbs">
        <Link href="/">Home</Link>
        <span>/</span>
        <span>{page.subtitle}</span>
      </div>
      <span className="eyebrow">TAMEEZ LIVE / IN YOUR CORNER</span>
      <h1>{page.title}</h1>
      <p className="info-subtitle">{page.subtitle}</p>
      <div className="info-sections">
        {page.sections.map(([title, text]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
          </section>
        ))}
      </div>
      <Link href="/collections/all" className="button button-dark">
        Explore the collection <Icon name="arrow" />
      </Link>
    </section>
  );
}
