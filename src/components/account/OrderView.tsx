/* eslint-disable @next/next/no-img-element */
"use client";
/* Hydrate browser/session and asynchronous API state after server rendering. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, money, errorMessage, type Order } from "@/lib/client-api";
import { ArrowLeft, PackageCheck, Truck, MapPin } from "lucide-react";
export default function OrderView({ id }: { id: string }) {
  const [order, setOrder] = useState<Order | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false);
  const load = useCallback(async () => {
    try {
      setOrder(await api<Order>(`/api/orders/${encodeURIComponent(id)}`));
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  async function cancel() {
    setBusy(true);
    try {
      await api(`/api/orders/${id}/cancel`, { method: "POST" });
      setConfirm(false);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Link className="account-back-link" href="/account">
        <ArrowLeft size={16} /> All orders
      </Link>
      {error && (
        <div className="account-error" role="alert">
          {error} <button onClick={load}>Try again</button>
        </div>
      )}
      {!order && !error ? (
        <p role="status">Loading your order…</p>
      ) : (
        order && (
          <>
            <div className="account-page-heading">
              <div>
                <span className="account-kicker">ORDER DETAILS</span>
                <h1>{order.orderNumber}</h1>
                <p className="account-muted">
                  Placed{" "}
                  {new Date(order.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>
              <span className={`order-status ${order.status}`}>
                {order.status}
              </span>
            </div>
            {order.paymentStatus === "unpaid" && (
              <div className="account-notice">
                Payment pending. Online payments are not connected yet. This
                order has not been charged.
              </div>
            )}
            {order.paymentStatus === "refunded" && (
              <div className="account-notice">
                A refund has been recorded by the store. Contact the store about
                the payment settlement.
              </div>
            )}
            <div className="account-detail-grid">
              <div>
                <section className="account-card">
                  <h2>
                    <PackageCheck size={20} /> Items in your order
                  </h2>
                  {order.items.map((item) => (
                    <div className="account-order-item" key={item.id}>
                      <img
                        src={item.image}
                        alt={item.name}
                        width={80}
                        height={90}
                      />
                      <div>
                        <strong>{item.name}</strong>
                        <p>
                          {item.size} · {item.color} · Qty {item.quantity}
                        </p>
                        <small>{money(item.unitPricePaise)} each</small>
                      </div>
                      <strong>{money(item.totalPaise)}</strong>
                    </div>
                  ))}
                  <dl className="account-totals">
                    <div>
                      <dt>Subtotal</dt>
                      <dd>{money(order.subtotalPaise)}</dd>
                    </div>
                    <div>
                      <dt>Delivery</dt>
                      <dd>
                        {order.shippingPaise === 0
                          ? "Free"
                          : money(order.shippingPaise)}
                      </dd>
                    </div>
                    <div className="total">
                      <dt>Total</dt>
                      <dd>{money(order.totalPaise)}</dd>
                    </div>
                    <div>
                      <dt>Payment</dt>
                      <dd>{order.paymentStatus}</dd>
                    </div>
                  </dl>
                </section>
                <section className="account-card">
                  <h2>
                    <Truck size={20} /> Order tracking
                  </h2>
                  {order.trackingNumber ? (
                    <p>
                      <strong>{order.carrier || "Carrier"}</strong> · Tracking
                      number: <code>{order.trackingNumber}</code>
                    </p>
                  ) : (
                    <p className="account-muted">
                      Tracking details will appear here when your order is
                      dispatched.
                    </p>
                  )}
                  <ol className="order-timeline">
                    {order.events.map((event, i) => (
                      <li
                        key={event.id}
                        className={
                          i === order.events.length - 1 ? "current" : ""
                        }
                      >
                        <strong>{event.status}</strong>
                        <time>
                          {new Date(event.createdAt).toLocaleString("en-IN")}
                        </time>
                        {event.note && <p>{event.note}</p>}
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
              <aside>
                <section className="account-card">
                  <h2>
                    <MapPin size={20} /> Delivery address
                  </h2>
                  <address>
                    <strong>{order.shippingAddress.name}</strong>
                    <br />
                    {order.shippingAddress.line1}
                    <br />
                    {order.shippingAddress.line2 && (
                      <>
                        {order.shippingAddress.line2}
                        <br />
                      </>
                    )}
                    {order.shippingAddress.city}, {order.shippingAddress.state}
                    <br />
                    {order.shippingAddress.postalCode} ·{" "}
                    {order.shippingAddress.country}
                    <br />
                    {order.shippingAddress.phone}
                  </address>
                  {order.customerNote && (
                    <p>Order note: {order.customerNote}</p>
                  )}
                </section>
                {["pending", "confirmed"].includes(order.status) && (
                  <section className="account-card">
                    <h2>Need to cancel?</h2>
                    <p className="account-muted">
                      Cancellation releases the reserved stock. Payment
                      settlement, if applicable, is handled separately.
                    </p>
                    {confirm ? (
                      <div className="account-confirm" role="alert">
                        <p>Cancel this order? This cannot be undone.</p>
                        <div className="account-actions">
                          <button
                            className="account-button danger"
                            disabled={busy}
                            onClick={cancel}
                          >
                            {busy ? "Cancelling…" : "Cancel order"}
                          </button>
                          <button
                            className="account-button secondary"
                            disabled={busy}
                            onClick={() => setConfirm(false)}
                          >
                            Keep order
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        className="account-button secondary"
                        onClick={() => setConfirm(true)}
                      >
                        Request cancellation
                      </button>
                    )}
                  </section>
                )}
              </aside>
            </div>
          </>
        )
      )}
    </>
  );
}
