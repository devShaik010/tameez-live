"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, errorMessage, type Order } from "@/lib/client-api";
import { useSession } from "./SessionProvider";
export default function Tracking() {
  const { user, loading } = useSession(),
    router = useRouter();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const number = new FormData(e.currentTarget).get("number");
    try {
      const order = await api<Order>(
        `/api/track?number=${encodeURIComponent(String(number).trim())}`,
      );
      router.push(`/account/orders/${order.id}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="tracking-card account-card">
      <span className="account-kicker">IN YOUR CORNER</span>
      <h1>Track your order.</h1>
      <p className="account-muted">
        Use the order number from your account. You must be signed in to the
        account that placed the order.
      </p>
      {loading ? (
        <p>Checking your account…</p>
      ) : !user ? (
        <Link className="account-button" href="/login?next=/track-order">
          Sign in to track your order
        </Link>
      ) : (
        <form onSubmit={submit} className="account-form">
          <label>
            Order number
            <input
              name="number"
              required
              maxLength={64}
              placeholder="TMZ-…"
              autoComplete="off"
            />
          </label>
          {error && (
            <p className="account-error" role="alert">
              {error}
            </p>
          )}
          <button className="account-button" disabled={busy}>
            {busy ? "Looking up order…" : "Track order"}
          </button>
          <Link className="account-text-link" href="/account">
            View all my orders
          </Link>
        </form>
      )}
    </section>
  );
}
