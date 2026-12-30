"use client";
import { localizedFormMessages } from "@/i18n/validation";

import { useI18n } from "@/i18n/LocaleProvider";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BACKEND_UNAVAILABLE,
  money,
  type Address,
  type Order,
  type PageData,
} from "@/lib/ui";
import { useAccount } from "./AccountContext";
import AddressForm from "./AddressForm";
import {
  Package,
  MapPin,
  UserRound,
  LogOut,
  ArrowUpRight,
  Plus,
} from "lucide-react";
export default function AccountDashboard() {
  const { t, locale } = useI18n();
  const { user, loading } = useAccount();
  const router = useRouter();
  const [tab, setTab] = useState("orders"),
    [orders] = useState<PageData<Order> | null>(null),
    [addresses] = useState<Address[]>([]),
    [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy] = useState(false),
    [edit, setEdit] = useState<Partial<Address> | null>(null),
    [deleting, setDeleting] = useState<string | null>(null);
  const load = () => setError(BACKEND_UNAVAILABLE);
  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/account");
  }, [user, loading, router]);
  async function save() {
    throw new Error(BACKEND_UNAVAILABLE);
  }
  function remove() {
    setError(BACKEND_UNAVAILABLE);
  }
  function profile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(BACKEND_UNAVAILABLE);
  }
  function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(BACKEND_UNAVAILABLE);
  }
  if (loading || !user)
    return (
      <p className="account-loading" role="status">
        {t("Loading your account… ")}
      </p>
    );
  return (
    <>
      <div className="account-page-heading">
        <div>
          <span className="account-kicker">{t("YOUR ACCOUNT")}</span>
          <h1>
            {t("Good to see you, ")}
            <bdi dir="auto">{user.name.split(" ")[0]}</bdi>.
          </h1>
          <p className="account-muted">
            {t("Your orders, addresses and account details. ")}
          </p>
        </div>
        <div className="account-actions">
          <button
            className="account-button secondary"
            disabled={busy}
            onClick={() => setError(BACKEND_UNAVAILABLE)}
          >
            <LogOut size={16} />
            {t(" Sign out ")}
          </button>
        </div>
      </div>
      <nav className="account-tabs" aria-label={t("Account sections")}>
        {[
          { key: "orders", label: "Orders", icon: Package },
          { key: "addresses", label: "Addresses", icon: MapPin },
          { key: "profile", label: "Profile & security", icon: UserRound },
        ].map((item) => (
          <button
            key={item.key}
            className={tab === item.key ? "selected" : ""}
            aria-current={tab === item.key ? "page" : undefined}
            onClick={() => {
              setTab(item.key);
              setError("");
              setNotice("");
            }}
          >
            <item.icon size={17} />
            {t(item.label)}
          </button>
        ))}
      </nav>
      {error && (
        <p className="account-error" role="alert">
          {t(error)} <button onClick={load}>{t("Try again")}</button>
        </p>
      )}
      {notice && (
        <p className="account-success" role="status">
          {t(notice)}
        </p>
      )}
      {tab === "orders" && (
        <>
          {!orders ? (
            <p role="status">{t("Loading orders…")}</p>
          ) : orders.items.length ? (
            <>
              <div className="account-order-list">
                {orders.items.map((order) => (
                  <Link
                    href={`/account/orders/${order.id}`}
                    key={order.id}
                    className="account-card order-summary-card"
                  >
                    <div>
                      <strong>
                        <bdi dir="ltr">{order.orderNumber}</bdi>
                      </strong>
                      <span className="account-muted">
                        {t(
                          new Date(order.createdAt).toLocaleDateString(
                            locale === "ar" ? "ar-IN" : "en-IN",
                          ),
                        )}
                      </span>
                    </div>
                    <span className={`order-status ${order.status}`}>
                      {t(order.status)}
                    </span>
                    <span>
                      {order.items?.length || "—"}
                      {t(" items")}
                    </span>
                    <strong>{t(money(order.totalPaise))}</strong>
                    <ArrowUpRight size={18} />
                  </Link>
                ))}
              </div>
              <div className="account-pagination">
                <button
                  className="account-button secondary"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  {t("Previous ")}
                </button>
                <span>
                  {t("Page ")}
                  {page}
                  {t(" of")}
                  {t(" ")}
                  {Math.max(1, Math.ceil(orders.total / orders.pageSize))}
                </span>
                <button
                  className="account-button secondary"
                  disabled={page * orders.pageSize >= orders.total}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t("Next ")}
                </button>
              </div>
            </>
          ) : (
            <section className="account-empty">
              <Package size={36} />
              <h2>{t("Your first round is ahead.")}</h2>
              <p>{t("You haven’t placed an order yet.")}</p>
              <Link className="account-button" href="/collections/all">
                {t("Explore the collection ")}
              </Link>
            </section>
          )}
        </>
      )}
      {tab === "addresses" && (
        <>
          {edit ? (
            <section className="account-card">
              <h2>{edit.id ? "Edit address" : "Add an address"}</h2>
              <AddressForm
                key={edit.id || "new"}
                initial={edit}
                onSave={save}
                onCancel={() => setEdit(null)}
                defaultAddress={addresses.length === 0}
              />
            </section>
          ) : (
            <>
              <div className="account-section-heading">
                <h2>{t("Delivery addresses")}</h2>
                <button
                  className="account-button"
                  onClick={() => setEdit({ name: user.name })}
                >
                  <Plus size={16} />
                  {t(" Add address ")}
                </button>
              </div>
              <div className="address-grid">
                {addresses.map((address) => (
                  <article className="account-card" key={address.id}>
                    <div className="address-card-heading">
                      <strong>
                        <bdi dir="auto">{address.name}</bdi>
                      </strong>
                      {address.isDefault && (
                        <span className="order-status delivered">
                          {t("Default")}
                        </span>
                      )}
                    </div>
                    <address>
                      {address.line1}
                      <br />
                      {address.line2 && (
                        <>
                          {address.line2}
                          <br />
                        </>
                      )}
                      <bdi dir="auto">{address.city}</bdi>,{" "}
                      <bdi dir="auto">{address.state}</bdi>
                      <br />
                      {t(address.postalCode)} · {t(address.country)}
                      <br />
                      <bdi dir="ltr">{address.phone}</bdi>
                    </address>
                    <div className="account-actions">
                      <button
                        className="account-button secondary"
                        onClick={() => setEdit(address)}
                      >
                        {t("Edit ")}
                      </button>
                      <button
                        className="account-button secondary"
                        onClick={() => setDeleting(address.id)}
                      >
                        {t("Remove ")}
                      </button>
                    </div>
                    {deleting === address.id && (
                      <div className="account-confirm" role="alert">
                        <p>{t("Remove this saved address?")}</p>
                        <button
                          className="account-button danger"
                          disabled={busy}
                          onClick={() => remove()}
                        >
                          {t("Remove address ")}
                        </button>
                        <button
                          className="account-button secondary"
                          onClick={() => setDeleting(null)}
                        >
                          {t("Keep address ")}
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {!addresses.length && (
                <p className="account-muted">
                  {t("Add an address to make checkout quicker. ")}
                </p>
              )}
            </>
          )}
        </>
      )}
      {tab === "profile" && (
        <div className="account-detail-grid">
          <section className="account-card">
            <h2>{t("Your details")}</h2>
            <form
              {...localizedFormMessages(locale, t)}
              className="account-form"
              onSubmit={profile}
            >
              <label>
                {t("Full name ")}
                <input
                  name="name"
                  defaultValue={user.name}
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                />
              </label>
              <label>
                {t("Email address ")}
                <input value={user.email} type="email" readOnly />
              </label>
              <small className="account-muted">
                {t("Email changes are managed by support. ")}
              </small>
              <button className="account-button" disabled={busy}>
                {t("Save details ")}
              </button>
            </form>
          </section>
          <section className="account-card">
            <h2>{t("Change password")}</h2>
            <form
              {...localizedFormMessages(locale, t)}
              className="account-form"
              onSubmit={password}
            >
              <label>
                {t("Current password ")}
                <input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={72}
                />
              </label>
              <label>
                {t("New password ")}
                <input
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={72}
                  required
                />
              </label>
              <small className="account-muted">
                {t(
                  "At least 12 characters. Other sessions will be signed out. ",
                )}
              </small>
              <button className="account-button" disabled={busy}>
                {t("Change password ")}
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
