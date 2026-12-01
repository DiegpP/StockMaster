import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { MovementsView } from "@/components/views/movements-view";

export default async function MovementsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/dashboard");

  return <MovementsView />;
}
