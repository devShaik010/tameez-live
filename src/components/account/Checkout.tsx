/* eslint-disable @next/next/no-img-element */
"use client";
import { useI18n } from "@/i18n/LocaleProvider";

/* Hydrate browser/session and asynchronous API state after server rendering. */
/* eslint-disable react-hooks/set-state-in-effect */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  api,
  errorMessage,
  money,
  type Address,
  type Order,
  type PageData,
} from "@/lib/client-api";
import { useCommerce } from "./CommerceSync";
import { useSession } from "./SessionProvider";
import AddressForm, { type AddressInput } from "./AddressForm";
import {
  ArrowLeft,
  ArrowRight,
  LockKeyhole,
  MapPin,
  PackageCheck,
} from "lucide-react";
type Item = { id: string; size: string; color: string; quantity: number };
type Product = {
  id: string;
  name: string;
  image: string;
  pricePaise: number;
  variants: { size: string; color: string; stock: number }[];
};
type Quote = {
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
};
export default function Checkout() {
  const { t } = useI18n();
  const router = useRouter();
  const { user, loading } = useSession();
  const shopping = useCommerce();
  const [items, setItems] = useState<Item[] | null>(null),
    [products, setProducts] = useState<Product[]>([]),
    [addresses, setAddresses] = useState<Address[]>([]),
    [addressId, setAddressId] = useState(""),
    [newAddress, setNewAddress] = useState(false),
    [quote, setQuote] = useState<Quote | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [agreed, setAgreed] = useState(false);
  const submitting = useRef(false);
  const quoteSequence = useRef(0);
  useEffect(() => {
    if (!shopping.ready) return;
    const update = () => {
      try {
        const raw: unknown = JSON.parse(
          localStorage.getItem("tameez-cart") || "[]",
        );
        setItems(
          Array.isArray(raw)
            ? raw.filter(
                (x): x is Item =>
                  !!x &&
                  typeof x.id === "string" &&
                  typeof x.size === "string" &&
                  typeof x.color === "string" &&
                  Number.isInteger(x.quantity) &&
                  x.quantity > 0 &&
                  x.quantity <= 20,
              )
            : [],
        );
      } catch {
        setItems([]);
      }
    };
    update();
    window.addEventListener("tameez-server-state", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("tameez-server-state", update);
      window.removeEventListener("storage", update);
    };
  }, [shopping.ready]);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    api<Address[]>("/api/addresses")
      .then((a) => {
        if (alive) {
          setAddresses(a);
          setAddressId(a.find((x) => x.isDefault)?.id || a[0]?.id || "");
          setNewAddress(!a.length);
        }
      })
      .catch((e) => setError(errorMessage(e)));
    return () => {
      alive = false;
    };
  }, [user]);
  useEffect(() => {
    if (!items?.length) return;
    api<PageData<Product>>(
      `/api/products?pageSize=100&ids=${encodeURIComponent([...new Set(items.map((x) => x.id))].join(","))}`,
    )
      .then((p) => setProducts(p.items))
      .catch((e) => setError(errorMessage(e)));
  }, [items]);
  const makeQuote = useCallback(async () => {
    if (!user || !addressId || !items?.length) {
      setQuote(null);
      return;
    }
    const sequence = ++quoteSequence.current;
    setQuote(null);
    setError("");
    try {
      const result = await api<Quote>("/api/orders/quote", {
        method: "POST",
        body: JSON.stringify({
          items: items.map((x) => ({
            productId: x.id,
            size: x.size,
            color: x.color,
            quantity: x.quantity,
          })),
          addressId,
        }),
      });
      if (sequence === quoteSequence.current) setQuote(result);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [items, addressId, user]);
  useEffect(() => {
    void makeQuote();
  }, [makeQuote]);
  async function saveAddress(address: AddressInput) {
    const result = await api<Address>("/api/addresses", {
      method: "POST",
      body: JSON.stringify(address),
    });
    setAddresses((a) => [...a, result]);
    setAddressId(result.id);
    setNewAddress(false);
  }
  async function placeOrder() {
    if (submitting.current || !quote || !addressId || !agreed || !items?.length)
      return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await shopping.flush();
      const payload = {
        items: items.map((x) => ({
          productId: x.id,
          size: x.size,
          color: x.color,
          quantity: x.quantity,
        })),
        addressId,
        note,
      };
      const fingerprint = JSON.stringify(payload);
      let key = crypto.randomUUID();
      try {
        const prior = JSON.parse(
          sessionStorage.getItem("tameez-order-request") || "null",
        );
        if (prior?.fingerprint === fingerprint && typeof prior.key === "string")
          key = prior.key;
        sessionStorage.setItem(
          "tameez-order-request",
          JSON.stringify({ fingerprint, key }),
        );
      } catch {}
      const order = await api<Order>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          expectedTotalPaise: quote.totalPaise,
          idempotencyKey: key,
        }),
      });
      const remaining = await api<{ items: Item[] }>("/api/cart");
      localStorage.setItem("tameez-cart", JSON.stringify(remaining.items));
      sessionStorage.removeItem("tameez-order-request");
      window.dispatchEvent(new Event("tameez-server-state"));
      router.replace(`/account/orders/${order.id}`);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
      setQuote(null);
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }
  if (loading || !shopping.ready || items === null)
    return (
      <p className="account-loading" role="status">
        {t("Loading checkout… ")}
      </p>
    );
  if (shopping.error)
    return (
      <div className="account-error" role="alert">
        {t(shopping.error)}
        <button onClick={() => window.location.reload()}>
          {t("Reload checkout ")}
        </button>
      </div>
    );
  if (!items.length)
    return (
      <section className="account-empty">
        <PackageCheck size={40} />
        <h1>{t("Your bag is empty.")}</h1>
        <p>{t("Add your next pair before checking out.")}</p>
        <Link href="/collections/all" className="account-button">
          {t("Shop all gear ")}
        </Link>
      </section>
    );
  if (!user)
    return (
      <section className="checkout-signin account-card">
        <LockKeyhole size={32} />
        <h1>{t("Sign in to checkout.")}</h1>
        <p>
          {t("Your bag stays saved while you sign in or create an account.")}
        </p>
        <div className="account-actions">
          <Link className="account-button" href="/login?next=/checkout">
            {t("Sign in ")}
          </Link>
          <Link
            className="account-button secondary"
            href="/signup?next=/checkout"
          >
            {t("Create account ")}
          </Link>
        </div>
        <Link className="account-text-link" href="/collections/all">
          {t("Continue shopping ")}
        </Link>
      </section>
    );
  return (
    <>
      <Link href="/collections/all" className="account-back-link">
        <ArrowLeft size={16} />
        {t(" Continue shopping ")}
      </Link>
      <div className="account-page-heading">
        <div>
          <span className="account-kicker">{t("YOUR NEXT ROUND")}</span>
          <h1>{t("Checkout.")}</h1>
          <p className="account-muted">
            {t("Confirm your address and review your order. ")}
          </p>
        </div>
        <span className="account-muted">
          {t("Signed in as ")}
          <bdi dir="ltr">{user.email}</bdi>
        </span>
      </div>
      <div className="account-notice">
        <strong>{t("Payment arranged separately.")}</strong>
        {t(
          " Online payment and courier booking are not connected yet. Your order will be created with payment pending. ",
        )}
      </div>
      {error && (
        <div className="account-error" role="alert">
          {t(error)}
          <button className="account-text-link" onClick={makeQuote}>
            {t("Recheck prices & stock ")}
          </button>
        </div>
      )}
      <div className="checkout-content-grid">
        <section>
          <div className="account-card">
            <div className="account-section-heading">
              <h2>
                <MapPin size={20} />
                {t(" Delivery address ")}
              </h2>
              {addresses.length > 0 && !newAddress && (
                <button
                  className="account-button secondary"
                  onClick={() => setNewAddress(true)}
                >
                  {t("Add address ")}
                </button>
              )}
            </div>
            {addresses.length > 0 && !newAddress && (
              <div className="checkout-address-list">
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`checkout-address ${addressId === a.id ? "selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="shipping-address"
                      checked={addressId === a.id}
                      onChange={() => setAddressId(a.id)}
                    />
                    <span>
                      <strong>{t(a.name)}</strong>
                      <br />
                      {t(a.line1)}
                      {t(a.line2 && `, ${a.line2}`)}
                      <br />
                      {t(a.city)}, {t(a.state)} {t(a.postalCode)}
                      <br />
                      {t(a.phone)}
                    </span>
                    {a.isDefault && <small>{t("Default")}</small>}
                  </label>
                ))}
              </div>
            )}
            {newAddress && (
              <AddressForm
                initial={{ name: user.name }}
                onSave={saveAddress}
                defaultAddress={!addresses.length}
                onCancel={
                  addresses.length ? () => setNewAddress(false) : undefined
                }
                submitLabel="Save delivery address"
              />
            )}
          </div>
          <div className="account-card">
            <h2>
              {t("Order note ")}
              <small className="account-muted">{t("(optional)")}</small>
            </h2>
            <label className="account-form">
              {t("Delivery instructions ")}
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                placeholder={t("Anything the store should know?")}
                rows={3}
              />
            </label>
          </div>
        </section>
        <aside className="checkout-order-card account-card">
          <h2>{t("Your order")}</h2>
          {items.map((item, index) => {
            const p = products.find((p) => p.id === item.id);
            return (
              <div
                className="account-order-item"
                key={`${item.id}-${item.size}-${item.color}-${index}`}
              >
                <img
                  src={p?.image || "/logo.svg"}
                  alt={t(p?.name || "Item")}
                  width={64}
                  height={75}
                />
                <div>
                  <strong>{t(p?.name || "Checking item…")}</strong>
                  <p>
                    {t(item.size)} · {t(item.color)}
                  </p>
                  <small>
                    {t("Qty ")}
                    {item.quantity}
                  </small>
                </div>
                <strong>
                  {t(p ? money(p.pricePaise * item.quantity) : "—")}
                </strong>
              </div>
            );
          })}
          <dl className="account-totals">
            <div>
              <dt>{t("Subtotal")}</dt>
              <dd>{t(quote ? money(quote.subtotalPaise) : "—")}</dd>
            </div>
            <div>
              <dt>{t("Delivery")}</dt>
              <dd>
                {t(
                  quote
                    ? quote.shippingPaise === 0
                      ? "Free"
                      : money(quote.shippingPaise)
                    : "Select address",
                )}
              </dd>
            </div>
            <div className="total">
              <dt>{t("Total")}</dt>
              <dd>{t(quote ? money(quote.totalPaise) : "—")}</dd>
            </div>
          </dl>
          <label className="check-label checkout-consent">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            {t(" ")}
            {t(
              "I understand payment will be arranged separately by the store. ",
            )}
          </label>
          <button
            className="account-button"
            disabled={busy || !quote || !agreed || newAddress}
            onClick={placeOrder}
          >
            {busy ? (
              "Creating your order…"
            ) : (
              <>
                {t("Place order ")}
                <ArrowRight size={17} />
              </>
            )}
          </button>
          <p className="account-muted checkout-footnote">
            {t(
              "Prices and stock are checked by the server. No payment is taken here. ",
            )}
          </p>
        </aside>
      </div>
    </>
  );
}
