/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { ReactNode } from "react";
import "./account.css";
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="account-surface">
      <header className="account-header">
        <Link href="/" aria-label="Tameez Live home">
          <img src="/logo.svg" alt="Tameez" width={66} height={66} />
        </Link>
        <nav aria-label="Customer navigation">
          <Link href="/collections/all">Shop</Link>
          <Link href="/account">My account</Link>
          <Link href="/track-order">Track order</Link>
          <Link href="/checkout">Checkout</Link>
        </nav>
      </header>
      <main className="account-main">{children}</main>
      <footer className="account-footer">
        <span>© {new Date().getFullYear()} Tameez Live</span>
        <div>
          <Link href="/pages/privacy">Privacy</Link>
          <Link href="/pages/shipping-returns">Delivery & returns</Link>
          <Link href="/pages/contact">Help</Link>
        </div>
      </footer>
    </div>
  );
}
