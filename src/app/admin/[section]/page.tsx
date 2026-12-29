import { notFound } from "next/navigation";
import AdminApp from "@/components/admin/AdminApp";
export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (
    ![
      "products",
      "inventory",
      "orders",
      "customers",
      "finance",
      "audit",
    ].includes(section)
  )
    notFound();
  return <AdminApp section={section} />;
}
