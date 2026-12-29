"use client";
/* Hydrate browser/session and asynchronous API state after server rendering. */
/* eslint-disable react-hooks/set-state-in-effect */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, refreshSession, type SessionUser } from "@/lib/client-api";
type Session = {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<SessionUser | null>;
  logout: () => Promise<void>;
};
const Context = createContext<Session>({
  user: null,
  loading: true,
  refresh: async () => null,
  logout: async () => {},
});
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try {
      let current: SessionUser;
      try {
        current = await api<SessionUser>("/api/auth/me");
      } catch {
        if (!(await refreshSession())) throw new Error("Session expired");
        current = await api<SessionUser>("/api/auth/me");
      }
      setUser(current);
      return current;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    const listener = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", listener);
    return () => document.removeEventListener("visibilitychange", listener);
  }, [refresh]);
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    localStorage.removeItem("tameez-wishlist");
    localStorage.removeItem("tameez-cart");
    localStorage.removeItem("tameez-cart-owner");
    localStorage.removeItem("tameez-guest-merge-key");
    window.dispatchEvent(new Event("tameez-session-change"));
  };
  return (
    <Context.Provider value={{ user, loading, refresh, logout }}>
      {children}
    </Context.Provider>
  );
}
export const useSession = () => useContext(Context);
