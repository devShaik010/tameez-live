import { Suspense } from "react";
import SessionRenew from "@/components/account/SessionRenew";
import "@/components/account/account.css";
export default function Page() {
  return (
    <Suspense fallback={<p>Restoring your session…</p>}>
      <SessionRenew />
    </Suspense>
  );
}
