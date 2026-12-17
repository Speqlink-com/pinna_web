import { notFound, redirect } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { getSession, nextPath } from "@/lib/server/security";
export const dynamic = "force-dynamic";
export default async function DashboardPage({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  const user = await getSession();
  if (!user) redirect("/sign-in");
  if (nextPath(user) !== "/dashboard") redirect(nextPath(user));
  const parts = (await params).section ?? [];
  if (parts.length > 1) notFound();
  const section = parts[0] ?? "overview";
  const allowed =
    user.role === "USER"
      ? [
          "overview",
          "discover",
          "saved",
          "bookmarks",
          "reminders",
          "records",
          "ambulances",
          "requests",
          "referrals",
          "updates",
          "messages",
          "settings",
        ]
      : user.role === "BUSINESS"
        ? [
            "overview",
            "portfolios",
            "prescriptions",
            "incoming",
            "performance",
            "billing",
            "delivery",
            "provider-help",
            "concerns",
            "preferences",
            "discover",
            "inventory",
            "bookmarks",
            "reminders",
            "records",
            "ambulances",
            "locations",
            "staff",
            "requests",
            "network",
            "updates",
            "messages",
            "settings",
          ]
        : user.role === "SUPER_ADMIN"
          ? [
              "overview",
              "applications",
              "clients",
              "insurance",
              "ambulances",
              "team",
              "settings",
            ]
          : [
              "overview",
              "applications",
              "clients",
              "insurance",
              "ambulances",
              "settings",
            ];
  allowed.push("community", "updates");
  allowed.push("concerns");
  if (["USER", "BUSINESS"].includes(user.role)) allowed.push("other-services");
  if (user.role === "USER") allowed.push("prescriptions");
  if (["ADMIN", "SUPER_ADMIN"].includes(user.role))
    allowed.push(
      "intelligence",
      "surveillance",
      "reports",
      "billing",
      "prescription-review",
    );
  if (user.role === "SUPER_ADMIN") allowed.push("audit", "entities");
  if (!allowed.includes(section)) notFound();
  return (
    <Dashboard key={`${user.id}:${section}`} user={user} section={section} />
  );
}
