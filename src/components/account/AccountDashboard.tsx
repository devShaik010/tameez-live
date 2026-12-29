"use client";
/* Hydrate browser/session and asynchronous API state after server rendering. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  api,
  errorMessage,
  money,
  type Address,
  type Order,
  type PageData,
} from "@/lib/client-api";
import { useSession } from "./SessionProvider";
import AddressForm, { type AddressInput } from "./AddressForm";
import {
  Package,
  MapPin,
  UserRound,
  LogOut,
  ArrowUpRight,
  Plus,
  ShieldCheck,
} from "lucide-react";
export default function AccountDashboard() {
  const { user, loading, refresh, logout } = useSession();
  const router = useRouter();
  const [tab, setTab] = useState("orders"),
    [orders, setOrders] = useState<PageData<Order> | null>(null),
    [addresses, setAddresses] = useState<Address[]>([]),
    [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [edit, setEdit] = useState<Partial<Address> | null>(null),
    [deleting, setDeleting] = useState<string | null>(null);
  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [o, a] = await Promise.all([
        api<PageData<Order>>(`/api/orders?page=${page}`),
        api<Address[]>("/api/addresses"),
      ]);
      setOrders(o);
      setAddresses(a);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [user, page]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!loading && !user) router.replace("/login?next=/account");
  }, [user, loading, router]);
  async function save(address: AddressInput) {
    await api(edit?.id ? `/api/addresses/${edit.id}` : "/api/addresses", {
      method: edit?.id ? "PATCH" : "POST",
      body: JSON.stringify(address),
    });
    setEdit(null);
    setNotice("Address saved.");
    await load();
  }
  async function remove(id: string) {
    setBusy(true);
    try {
      await api(`/api/addresses/${id}`, { method: "DELETE" });
      setDeleting(null);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function profile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          name: new FormData(e.currentTarget).get("name"),
        }),
      });
      await refresh();
      setNotice("Profile updated.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function password(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = e.currentTarget,
      f = new FormData(form);
    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: f.get("currentPassword"),
          newPassword: f.get("newPassword"),
        }),
      });
      setNotice("Password changed. Other sessions have been signed out.");
      form.reset();
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  if (loading || !user)
    return (
      <p className="account-loading" role="status">
        Loading your account…
      </p>
    );
  return (
    <>
      <div className="account-page-heading">
        <div>
          <span className="account-kicker">YOUR ACCOUNT</span>
          <h1>Good to see you, {user.name.split(" ")[0]}.</h1>
          <p className="account-muted">
            Your orders, addresses and account details.
          </p>
        </div>
        <div className="account-actions">
          {user.role === "admin" && (
            <Link className="account-button secondary" href="/admin">
              <ShieldCheck size={17} /> Admin dashboard
            </Link>
          )}
          <button
            className="account-button secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await logout();
                router.replace("/login");
                router.refresh();
              } catch (e) {
                setError(errorMessage(e));
                setBusy(false);
              }
            }}
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </div>
      <nav className="account-tabs" aria-label="Account sections">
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
            {item.label}
          </button>
        ))}
      </nav>
      {error && (
        <p className="account-error" role="alert">
          {error} <button onClick={load}>Try again</button>
        </p>
      )}
      {notice && (
        <p className="account-success" role="status">
          {notice}
        </p>
      )}
      {tab === "orders" && (
        <>
          {!orders ? (
            <p role="status">Loading orders…</p>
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
                      <strong>{order.orderNumber}</strong>
                      <span className="account-muted">
                        {new Date(order.createdAt).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                    <span className={`order-status ${order.status}`}>
                      {order.status}
                    </span>
                    <span>{order.items?.length || "—"} items</span>
                    <strong>{money(order.totalPaise)}</strong>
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
                  Previous
                </button>
                <span>
                  Page {page} of{" "}
                  {Math.max(1, Math.ceil(orders.total / orders.pageSize))}
                </span>
                <button
                  className="account-button secondary"
                  disabled={page * orders.pageSize >= orders.total}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </>
          ) : (
            <section className="account-empty">
              <Package size={36} />
              <h2>Your first round is ahead.</h2>
              <p>You haven’t placed an order yet.</p>
              <Link className="account-button" href="/collections/all">
                Explore the collection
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
                <h2>Delivery addresses</h2>
                <button
                  className="account-button"
                  onClick={() => setEdit({ name: user.name })}
                >
                  <Plus size={16} /> Add address
                </button>
              </div>
              <div className="address-grid">
                {addresses.map((address) => (
                  <article className="account-card" key={address.id}>
                    <div className="address-card-heading">
                      <strong>{address.name}</strong>
                      {address.isDefault && (
                        <span className="order-status delivered">Default</span>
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
                      {address.city}, {address.state}
                      <br />
                      {address.postalCode} · {address.country}
                      <br />
                      {address.phone}
                    </address>
                    <div className="account-actions">
                      <button
                        className="account-button secondary"
                        onClick={() => setEdit(address)}
                      >
                        Edit
                      </button>
                      <button
                        className="account-button secondary"
                        onClick={() => setDeleting(address.id)}
                      >
                        Remove
                      </button>
                    </div>
                    {deleting === address.id && (
                      <div className="account-confirm" role="alert">
                        <p>Remove this saved address?</p>
                        <button
                          className="account-button danger"
                          disabled={busy}
                          onClick={() => remove(address.id)}
                        >
                          Remove address
                        </button>
                        <button
                          className="account-button secondary"
                          onClick={() => setDeleting(null)}
                        >
                          Keep address
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {!addresses.length && (
                <p className="account-muted">
                  Add an address to make checkout quicker.
                </p>
              )}
            </>
          )}
        </>
      )}
      {tab === "profile" && (
        <div className="account-detail-grid">
          <section className="account-card">
            <h2>Your details</h2>
            <form className="account-form" onSubmit={profile}>
              <label>
                Full name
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
                Email address
                <input value={user.email} type="email" readOnly />
              </label>
              <small className="account-muted">
                Email changes are managed by support.
              </small>
              <button className="account-button" disabled={busy}>
                Save details
              </button>
            </form>
          </section>
          <section className="account-card">
            <h2>Change password</h2>
            <form className="account-form" onSubmit={password}>
              <label>
                Current password
                <input
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={72}
                />
              </label>
              <label>
                New password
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
                At least 12 characters. Other sessions will be signed out.
              </small>
              <button className="account-button" disabled={busy}>
                Change password
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
