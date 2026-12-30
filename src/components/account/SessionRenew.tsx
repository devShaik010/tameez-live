"use client";
import { useI18n } from "@/i18n/LocaleProvider";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { refreshSession } from "@/lib/client-api";
import { useSession } from "./SessionProvider";
export default function SessionRenew() {
  const { t } = useI18n();
  const router = useRouter(),
    params = useSearchParams(),
    { refresh } = useSession();
  useEffect(() => {
    let alive = true;
    const raw = params.get("next"),
      next =
        raw?.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")
          ? raw
          : "/account";
    refreshSession().then(async (ok) => {
      if (!alive) return;
      if (ok) {
        await refresh();
        router.replace(next);
        router.refresh();
      } else router.replace(`/login?next=${encodeURIComponent(next)}`);
    });
    return () => {
      alive = false;
    };
  }, [router, params, refresh]);
  return (
    <p className="account-loading" role="status">
      {t("Restoring your session… ")}
    </p>
  );
}
