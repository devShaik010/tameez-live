"use client";
/* Hydrate asynchronous account shopping state after SSR and account changes. */
/* eslint-disable react-hooks/set-state-in-effect */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/client-api";
import { useSession } from "./SessionProvider";
export type CartItem = {
  id: string;
  size: string;
  color: string;
  quantity: number;
};
function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
const Context = createContext({
  ready: false,
  error: "",
  flush: async () => {},
});
export const useCommerce = () => useContext(Context);
export default function CommerceProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { user, loading } = useSession();
  const userId = user?.id;
  const [ready, setReady] = useState(false),
    [error, setError] = useState("");
  const generation = useRef(0),
    flushRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    if (loading) return;
    if (!userId) {
      setReady(true);
      setError("");
      flushRef.current = async () => {};
      return;
    }
    setReady(false);
    setError("");
    const current = ++generation.current;
    let reading = true,
      disposed = false,
      timer: ReturnType<typeof setTimeout> | undefined;
    let wishlist: string[] = [];
    let chain = Promise.resolve();
    const live = () => !disposed && generation.current === current;
    const persist = () => {
      if (reading || !live()) return chain;
      const items = read<CartItem[]>("tameez-cart", []),
        next = read<string[]>("tameez-wishlist", []);
      chain = chain
        .catch(() => {})
        .then(async () => {
          if (!live()) return;
          await api("/api/cart", {
            method: "PUT",
            body: JSON.stringify({ items }),
          });
          const additions = next.filter((x) => !wishlist.includes(x)),
            removals = wishlist.filter((x) => !next.includes(x));
          for (const productId of additions)
            await api("/api/wishlist", {
              method: "POST",
              body: JSON.stringify({ productId }),
            });
          for (const productId of removals)
            await api("/api/wishlist", {
              method: "DELETE",
              body: JSON.stringify({ productId }),
            });
          wishlist = next;
          if (live()) setError("");
        });
      return chain;
    };
    const flush = async () => {
      clearTimeout(timer);
      await persist();
    };
    flushRef.current = flush;
    const hydrate = async () => {
      try {
        const owner = localStorage.getItem("tameez-cart-owner");
        if (!owner) {
          const items = read<CartItem[]>("tameez-cart", []);
          if (items.length)
            await api("/api/cart/merge", {
              method: "POST",
              body: JSON.stringify({
                items,
                idempotencyKey: (() => {
                  const prior = localStorage.getItem("tameez-guest-merge-key");
                  if (prior) return prior;
                  const key = crypto.randomUUID();
                  localStorage.setItem("tameez-guest-merge-key", key);
                  return key;
                })(),
              }),
            });
          const guest = read<string[]>("tameez-wishlist", []);
          await Promise.all(
            guest.slice(0, 100).map((productId) =>
              api("/api/wishlist", {
                method: "POST",
                body: JSON.stringify({ productId }),
              }).catch(() => null),
            ),
          );
        }
        const [cart, wishes] = await Promise.all([
          api<{ items: CartItem[] }>("/api/cart"),
          api<{ id: string }[]>("/api/wishlist"),
        ]);
        if (!live()) return;
        wishlist = wishes.map((x) => x.id);
        localStorage.setItem("tameez-cart", JSON.stringify(cart.items));
        localStorage.setItem("tameez-wishlist", JSON.stringify(wishlist));
        localStorage.setItem("tameez-cart-owner", userId);
        window.dispatchEvent(new Event("tameez-server-state"));
      } catch {
        if (live())
          setError(
            "Account shopping state could not be synchronized. Please reload before checkout.",
          );
      } finally {
        if (live()) {
          reading = false;
          setReady(true);
        }
      }
    };
    void hydrate();
    const save = () => {
      if (reading || !live()) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        void persist().catch(() => {
          if (live())
            setError(
              "Changes are saved on this device. Reload to retry account sync.",
            );
        });
      }, 300);
    };
    window.addEventListener("tameez-cart-change", save);
    window.addEventListener("tameez-wishlist-change", save);
    return () => {
      disposed = true;
      clearTimeout(timer);
      window.removeEventListener("tameez-cart-change", save);
      window.removeEventListener("tameez-wishlist-change", save);
    };
  }, [userId, loading]);
  return (
    <Context.Provider value={{ ready, error, flush: () => flushRef.current() }}>
      {children}
    </Context.Provider>
  );
}
