import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/server/http";
import AdminShell from "@/components/admin/AdminShell";
import "@/components/admin/admin.css";
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let user;
  try {
    user = await requireAdmin(
      new Request("http://localhost/admin", {
        headers: { cookie: (await cookies()).toString() },
      }),
    );
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status === 401) redirect("/session/renew?next=/admin");
    if (status === 403)
      return (
        <main className="adm-forbidden">
          <h1>Admin access required</h1>
          <p>Your account does not have access to store administration.</p>
          <Link href="/">Return to the store</Link>
        </main>
      );
    throw error;
  }
  return <AdminShell name={user.name}>{children}</AdminShell>;
}
