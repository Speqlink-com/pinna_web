"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Portfolio } from "@/lib/types";
import { ActionFeedback } from "./action-feedback";
export function BusinessAvailability({
  portfolios,
}: {
  portfolios: Portfolio[];
}) {
  const [updates, setUpdates] = useState<
    Record<string, { confirmedAt: string; acceptingCustomers: boolean }>
  >({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const locations = portfolios.filter(
    (p) => p.publicly_visible ?? p.status === "APPROVED",
  );
  async function confirm(id: string, acceptingCustomers: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(id);
    setError("");
    setMessage("");
    try {
      const current = await api<{ revision: number }>(
        `portfolios/${id}/operations`,
      );
      const result = await api<{
        confirmedAt: string;
        acceptingCustomers: boolean;
        message: string;
      }>(`portfolios/${id}/availability`, {
        revision: current.revision,
        acceptingCustomers,
      });
      setUpdates((old) => ({ ...old, [id]: result }));
      setMessage(
        result.message + " Customers will see this update in discovery.",
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not update availability.",
      );
    } finally {
      setBusy("");
      lock.current = false;
    }
  }
  if (!locations.length) return null;
  return (
    <section
      className="availability-management panel"
      aria-label="Published business availability"
    >
      <h2>Let customers know you’re available</h2>
      <p>
        Registration is approved. Confirm live availability during your saved
        hours, or pause customer requests when you cannot serve them.
      </p>
      <ActionFeedback
        busy={Boolean(busy)}
        pending="Publishing availability…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
      />
      {locations.map((p) => {
        const update = updates[p.id];
        const at = update?.confirmedAt ?? p.availability_confirmed_at;
        const accepting = update?.acceptingCustomers ?? p.accepting_customers;
        return (
          <div className="availability-location" key={p.id}>
            <div>
              <h3>{p.name}</h3>
              <p>
                {accepting === false
                  ? "Customer requests paused"
                  : at
                    ? update || p.availability_fresh
                      ? "Provider confirmation saved"
                      : "Please reconfirm current availability"
                    : "Ready for your first availability confirmation"}
                {at
                  ? ` · ${new Date(at).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })} EAT`
                  : ""}
              </p>
            </div>
            <div className="client-inline-actions">
              <button
                className="button primary"
                disabled={Boolean(busy) || p.opening_hours?.length !== 7}
                onClick={() => void confirm(p.id, true)}
              >
                {busy === p.id ? "Updating…" : "Confirm accepting customers"}
              </button>
              <button
                className="button secondary"
                disabled={Boolean(busy) || accepting === false}
                onClick={() => void confirm(p.id, false)}
              >
                Pause availability
              </button>
              <Link
                className="text-link"
                href={`/dashboard/portfolios?portfolio=${encodeURIComponent(p.id)}&tab=operations`}
              >
                {p.opening_hours?.length === 7
                  ? "Manage hours & stock"
                  : "Set opening hours first"}
              </Link>
            </div>
          </div>
        );
      })}
    </section>
  );
}
