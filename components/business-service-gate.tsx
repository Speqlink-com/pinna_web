"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Building2, ArrowRight } from "lucide-react";
import { AmbulanceWorkspace } from "./ambulance-workspace";
import type { DashboardData, User } from "@/lib/types";
export function AmbulanceRoute({
  user,
  access,
}: {
  user: User;
  access: DashboardData["serviceAccess"];
}) {
  const request = useSearchParams().get("view") === "request";
  if (user.role !== "BUSINESS" || request)
    return (
      <AmbulanceWorkspace user={user} mode={request ? "customer" : undefined} />
    );
  if (access?.ambulanceRegistration || access?.ambulanceOperations)
    return <AmbulanceWorkspace user={user} mode="operator" />;
  return (
    <section className="business-service-gate">
      <Building2 size={32} />
      <h1>Choose the services your business offers</h1>
      <p>
        Ambulance operations are optional. To offer this service, register an
        ambulance business in My businesses, add a vehicle, and submit it for
        Admin approval. Your other businesses can continue operating
        independently.
      </p>
      <Link href="/dashboard/portfolios" className="button primary">
        Open My businesses <ArrowRight size={16} />
      </Link>
    </section>
  );
}
