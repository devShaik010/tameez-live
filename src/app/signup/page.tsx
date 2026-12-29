import { Suspense } from "react";
import AuthForm from "@/components/account/AuthForm";
import "@/components/account/account.css";
export default function Page() {
  return (
    <Suspense fallback={<p className="account-loading">Loading…</p>}>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
