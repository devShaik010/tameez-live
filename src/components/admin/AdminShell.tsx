"use client";
import { useI18n } from "@/i18n/LocaleProvider";
import LanguageSwitcher from "@/i18n/LanguageSwitcher";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/account/SessionProvider";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingBag,
  Users,
  Wallet,
  ScrollText,
  Menu,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import { Button, Dialog } from "@/components/ui";
const links = [
  { href: "/admin", name: "Overview", Icon: LayoutDashboard },
  { href: "/admin/products", name: "Products", Icon: Package },
  { href: "/admin/inventory", name: "Inventory", Icon: Boxes },
  { href: "/admin/orders", name: "Orders", Icon: ShoppingBag },
  { href: "/admin/customers", name: "Customers", Icon: Users },
  { href: "/admin/finance", name: "Finance", Icon: Wallet },
  { href: "/admin/audit", name: "Audit log", Icon: ScrollText },
];
export default function AdminShell({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const path = usePathname();
  const router = useRouter();
  const { logout } = useSession();
  const [logoutError, setLogoutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError("Could not sign out. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }
  const [open, setOpen] = useState(false);
  const nav = (
    <nav aria-label={t("Admin navigation")}>
      {links.map(({ href, name: label, Icon }) => (
        <Link
          href={href}
          key={href}
          onClick={() => setOpen(false)}
          aria-current={path === href ? "page" : undefined}
        >
          <Icon size={18} />
          {t(label)}
        </Link>
      ))}
    </nav>
  );
  return (
    <div className="admin-root">
      <aside className="adm-sidebar">
        <Link className="adm-brand" href="/admin">
          <img src="/logo.svg" alt={t("Tameez")} />
          <span>{t("ADMINISTRATION")}</span>
        </Link>
        {nav}
        <LanguageSwitcher />
        <Link className="adm-store-link" href="/">
          <ExternalLink size={16} />
          {t("View storefront ")}
        </Link>
      </aside>
      <div className="adm-workspace">
        <header className="adm-topbar">
          <Button
            className="adm-mobile-menu"
            variant="ghost"
            aria-label={t("Open admin navigation")}
            onClick={() => setOpen(true)}
          >
            <Menu size={20} />
          </Button>
          <span>
            <ShieldCheck size={16} />
            {t("Store administration ")}
          </span>
          <div className="adm-topbar-account">
            <span>
              <bdi dir="auto">{name}</bdi>
            </span>
            <Link href="/account">{t("Account")}</Link>
            <Button variant="secondary" onClick={signOut} disabled={signingOut}>
              {t(signingOut ? "Signing out…" : "Sign out")}
            </Button>
          </div>
        </header>
        <main className="adm-main">
          {logoutError && (
            <p className="adm-error" role="alert">
              {t(logoutError)}
            </p>
          )}
          {children}
        </main>
      </div>
      <Dialog open={open} onOpenChange={setOpen} title={t("Administration")}>
        {nav}
        <LanguageSwitcher />
        <Link href="/">{t("View storefront")}</Link>
      </Dialog>
    </div>
  );
}
