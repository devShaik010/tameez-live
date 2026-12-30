/* eslint-disable @next/next/no-img-element */
"use client";
import { useI18n } from "@/i18n/LocaleProvider";

/* Hydrate browser/session and asynchronous API state after server rendering. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, money, errorMessage, type Order } from "@/lib/client-api";
import { ArrowLeft, PackageCheck, Truck, MapPin } from "lucide-react";
export default function OrderView({ id }: { id: string }) {
  const { t, locale } = useI18n();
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
        <ArrowLeft size={16} />
        {t(" All orders ")}
      </Link>
      {error && (
        <div className="account-error" role="alert">
          {t(error)} <button onClick={load}>{t("Try again")}</button>
        </div>
      )}
      {!order && !error ? (
        <p role="status">{t("Loading your order…")}</p>
      ) : (
        order && (
          <>
            <div className="account-page-heading">
              <div>
                <span className="account-kicker">{t("ORDER DETAILS")}</span>
                <h1>
                  <bdi dir="ltr">{order.orderNumber}</bdi>
                </h1>
                <p className="account-muted">
                  {t("Placed")}
                  {t(" ")}
                  {t(
                    new Date(order.createdAt).toLocaleDateString(
                      locale === "ar" ? "ar-IN" : "en-IN",
                      {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      },
                    ),
                  )}
                </p>
              </div>
              <span className={`order-status ${order.status}`}>
                {t(order.status)}
              </span>
            </div>
            {order.paymentStatus === "unpaid" && (
              <div className="account-notice">
                {t(
                  "Payment pending. Online payments are not connected yet. This order has not been charged. ",
                )}
              </div>
            )}
            {order.paymentStatus === "refunded" && (
              <div className="account-notice">
                {t(
                  "A refund has been recorded by the store. Contact the store about the payment settlement. ",
                )}
              </div>
            )}
            <div className="account-detail-grid">
              <div>
                <section className="account-card">
                  <h2>
                    <PackageCheck size={20} />
                    {t(" Items in your order ")}
                  </h2>
                  {order.items.map((item) => (
                    <div className="account-order-item" key={item.id}>
                      <img
                        src={item.image}
                        alt={t(item.name)}
                        width={80}
                        height={90}
                      />
                      <div>
                        <strong>{t(item.name)}</strong>
                        <p>
                          {t(item.size)} · {t(item.color)}
                          {t(" · Qty ")}
                          {item.quantity}
                        </p>
                        <small>
                          {t(money(item.unitPricePaise))}
                          {t(" each")}
                        </small>
                      </div>
                      <strong>{t(money(item.totalPaise))}</strong>
                    </div>
                  ))}
                  <dl className="account-totals">
                    <div>
                      <dt>{t("Subtotal")}</dt>
                      <dd>{t(money(order.subtotalPaise))}</dd>
                    </div>
                    <div>
                      <dt>{t("Delivery")}</dt>
                      <dd>
                        {t(
                          order.shippingPaise === 0
                            ? "Free"
                            : money(order.shippingPaise),
                        )}
                      </dd>
                    </div>
                    <div className="total">
                      <dt>{t("Total")}</dt>
                      <dd>{t(money(order.totalPaise))}</dd>
                    </div>
                    <div>
                      <dt>{t("Payment")}</dt>
                      <dd>{t(order.paymentStatus)}</dd>
                    </div>
                  </dl>
                </section>
                <section className="account-card">
                  <h2>
                    <Truck size={20} />
                    {t(" Order tracking ")}
                  </h2>
                  {order.trackingNumber ? (
                    <p>
                      <strong>{t(order.carrier || "Carrier")}</strong>
                      {t(" · Tracking number: ")}
                      <code>
                        <bdi dir="ltr">{order.trackingNumber}</bdi>
                      </code>
                    </p>
                  ) : (
                    <p className="account-muted">
                      {t(
                        "Tracking details will appear here when your order is dispatched. ",
                      )}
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
                        <strong>{t(event.status)}</strong>
                        <time>
                          {t(
                            new Date(event.createdAt).toLocaleString(
                              locale === "ar" ? "ar-IN" : "en-IN",
                            ),
                          )}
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
                    <MapPin size={20} />
                    {t(" Delivery address ")}
                  </h2>
                  <address>
                    <strong>
                      <bdi dir="auto">{order.shippingAddress.name}</bdi>
                    </strong>
                    <br />
                    {order.shippingAddress.line1}
                    <br />
                    {order.shippingAddress.line2 && (
                      <>
                        {order.shippingAddress.line2}
                        <br />
                      </>
                    )}
                    <bdi dir="auto">{order.shippingAddress.city}</bdi>,{" "}
                    <bdi dir="auto">{order.shippingAddress.state}</bdi>
                    <br />
                    {t(order.shippingAddress.postalCode)} ·{t(" ")}
                    {t(order.shippingAddress.country)}
                    <br />
                    <bdi dir="ltr">{order.shippingAddress.phone}</bdi>
                  </address>
                  {order.customerNote && (
                    <p>
                      {t("Order note: ")}
                      {order.customerNote}
                    </p>
                  )}
                </section>
                {["pending", "confirmed"].includes(order.status) && (
                  <section className="account-card">
                    <h2>{t("Need to cancel?")}</h2>
                    <p className="account-muted">
                      {t(
                        "Cancellation releases the reserved stock. Payment settlement, if applicable, is handled separately. ",
                      )}
                    </p>
                    {confirm ? (
                      <div className="account-confirm" role="alert">
                        <p>{t("Cancel this order? This cannot be undone.")}</p>
                        <div className="account-actions">
                          <button
                            className="account-button danger"
                            disabled={busy}
                            onClick={cancel}
                          >
                            {t(busy ? "Cancelling…" : "Cancel order")}
                          </button>
                          <button
                            className="account-button secondary"
                            disabled={busy}
                            onClick={() => setConfirm(false)}
                          >
                            {t("Keep order ")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        className="account-button secondary"
                        onClick={() => setConfirm(true)}
                      >
                        {t("Request cancellation ")}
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
