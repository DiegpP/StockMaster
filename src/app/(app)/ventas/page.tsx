import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { SalesView } from "@/components/views/sales-view";

export default async function SalesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  return <SalesView />;
}
