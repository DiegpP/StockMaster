import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ReportsView } from "@/components/views/reports-view";

export default async function ReportsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  return <ReportsView />;
}
