"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { AccountUser } from "@/lib/ui";

type AccountState = { user: AccountUser | null; loading: boolean };
const Context = createContext<AccountState>({ user: null, loading: false });

export function AccountProvider({
  children,
  user = null,
}: {
  children: ReactNode;
  user?: AccountUser | null;
}) {
  return <Context.Provider value={{ user, loading: false }}>{children}</Context.Provider>;
}
export const useAccount = () => useContext(Context);
