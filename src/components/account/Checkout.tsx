/* eslint-disable @next/next/no-img-element */
"use client";
import { useI18n } from "@/i18n/LocaleProvider";

import Link from "next/link";
import { products as catalog } from "@/lib/catalog";
import { useEffect, useState } from "react";
import {
  BACKEND_UNAVAILABLE,
  money,
  type Address,
} from "@/lib/ui";
import { useAccount } from "./AccountContext";
import AddressForm from "./AddressForm";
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
  const { user, loading } = useAccount();
  const shopping = { ready: true, error: "" };
  const [items, setItems] = useState<Item[] | null>(null),
    [products] = useState<Product[]>(catalog.map((p) => ({ ...p, pricePaise: p.price * 100, variants: p.variants || [] }))),
    [addresses] = useState<Address[]>([]),
    [addressId, setAddressId] = useState(""),
    [newAddress, setNewAddress] = useState(false),
    [quote] = useState<Quote | null>(null),
    [error, setError] = useState(""),
    [busy] = useState(false),
    [note, setNote] = useState(""),
    [agreed, setAgreed] = useState(false);
  useEffect(() => {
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
    window.addEventListener("tameez-cart-change", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("tameez-cart-change", update);
      window.removeEventListener("storage", update);
    };
  }, []);
  const makeQuote = () => setError(BACKEND_UNAVAILABLE);
  async function saveAddress() {
    throw new Error(BACKEND_UNAVAILABLE);
  }
  function placeOrder() {
    setError(BACKEND_UNAVAILABLE);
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
