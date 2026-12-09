"use client";
import { useRef, useState } from "react";
import type { User } from "@/lib/types";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { ActionFeedback } from "./action-feedback";

type Plan = {
  id: string;
  name: string;
  amount: number | string;
  period_days: number;
  features: string[];
  revision: number;
  active: boolean;
};
type Invoice = {
  id: string;
  portfolio_id: string;
  plan_name: string;
  amount: number | string;
  currency: string;
  period_days: number;
  state: string;
  revision: number;
  payment_pending: boolean;
  created_at: string;
};
type Payment = {
  id: string;
  invoice_id: string;
  portfolio_id: string;
  method: string;
  reference: string;
  amount: number | string;
  currency: string;
  status: string;
  revision: number;
  reviewNote: string;
};
const money = (value: number | string) =>
  new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(
    Number(value),
  );

export function BillingWorkspace({
  user,
  portfolioId,
}: {
  user: User;
  portfolioId?: string;
}) {
  const [offset, setOffset] = useState(0),
    [paymentOffset, setPaymentOffset] = useState(0);
  const admin = ["ADMIN", "SUPER_ADMIN"].includes(user.role),
    plans = useWorkspaceResource<{ plans: Plan[]; gatewayConfigured: boolean }>(
      "billing/plans",
    ),
    invoices = useWorkspaceResource<{
      invoices: Invoice[];
      subscriptions: {
        portfolio_id: string;
        starts_at: string;
        ends_at: string;
        active: boolean;
      }[];
      nextOffset: number | null;
    }>(
      `billing/invoices?offset=${offset}${portfolioId ? `&portfolioId=${portfolioId}` : ""}`,
    ),
    claims = useWorkspaceResource<{
      payments: Payment[];
      nextOffset: number | null;
    }>(
      `billing/payments?offset=${paymentOffset}${portfolioId ? `&portfolioId=${portfolioId}` : ""}`,
    );
  const [editing, setEditing] = useState<Plan | null>(null);
  const key = useRef(crypto.randomUUID());
  return (
    <section className="pw-support-page">
      <header>
        <span className="pw-eyebrow">BUSINESS ACCOUNT</span>
        <h1>Plans, invoices & payments</h1>
        <p>
          Plans are configured by Pinnaa. Invoices and submitted references do
          not confirm payment until an independent administrator verifies the
          external statement.
        </p>
      </header>
      <ActionFeedback
        error={plans.error}
        message={plans.message}
        busy={plans.busy}
        onDismiss={plans.dismiss}
        onRetry={plans.refresh}
      />
      <ActionFeedback
        error={invoices.error}
        message={invoices.message}
        busy={invoices.busy}
        onDismiss={invoices.dismiss}
        onRetry={invoices.refresh}
      />
      <ActionFeedback
        error={claims.error}
        message={claims.message}
        busy={claims.busy}
        onDismiss={claims.dismiss}
        onRetry={claims.refresh}
      />
      <section className="pw-panel">
        <h2>Configured plans</h2>
        {plans.loading && <p role="status">Loading plans…</p>}
        {plans.data?.plans.length === 0 && (
          <p className="pw-inline-note">
            No paid plans are currently available. Existing invoices and paid
            periods remain below.
          </p>
        )}
        <div className="pw-action-cards">
          {plans.data?.plans.map((p) => (
            <article key={p.id} className="pw-panel">
              <h3>{p.name}</h3>
              <strong>
                {money(p.amount)} / {p.period_days} days
              </strong>
              <p>
                {p.active ? "Available" : "Inactive"} · Revision {p.revision}
              </p>
              <ul>
                {p.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              {user.role === "SUPER_ADMIN" && (
                <button
                  className="pw-button quiet"
                  onClick={() => setEditing(p)}
                >
                  Edit plan
                </button>
              )}
            </article>
          ))}
        </div>
        {!admin && portfolioId && Boolean(plans.data?.plans.length) && (
          <form
            className="pw-record-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                p = plans.data?.plans.find((p) => p.id === f.get("plan"));
              if (!p) return;
              const result = await invoices.run(
                `portfolios/${portfolioId}/invoices`,
                {
                  planId: p.id,
                  planRevision: p.revision,
                  expectedAmount: p.amount,
                  requestKey: key.current,
                  accepted: f.get("accepted") === "on",
                },
              );
              if (result) {
                key.current = crypto.randomUUID();
                setOffset(0);
              }
            }}
          >
            <label>
              Plan for this business
              <select name="plan" required defaultValue="">
                <option value="">Choose a plan and review its price</option>
                {plans.data?.plans
                  .filter((p) => p.active)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {money(p.amount)} / {p.period_days} days
                    </option>
                  ))}
              </select>
            </label>
            <label className="pw-check">
              <input type="checkbox" name="accepted" required />I accept this
              plan and displayed amount. This requests an unpaid invoice and
              does not collect money.
            </label>
            <button className="pw-button primary" disabled={invoices.busy}>
              Request invoice
            </button>
          </form>
        )}
      </section>
      {user.role === "SUPER_ADMIN" && (
        <section className="pw-panel">
          <h2>{editing ? "Update plan" : "Configure a paid plan"}</h2>
          <form
            key={editing?.id ?? "new"}
            className="pw-record-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget,
                f = new FormData(form);
              const result = await plans.run(
                `billing/plans${editing ? `/${editing.id}` : ""}`,
                {
                  name: f.get("name"),
                  amount: f.get("amount"),
                  periodDays: Number(f.get("days")),
                  features: String(f.get("features") ?? "")
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean),
                  active: f.get("active") === "on",
                  revision: editing?.revision ?? 0,
                },
              );
              if (result) {
                setEditing(null);
                form.reset();
              }
            }}
          >
            <div className="pw-field-grid">
              <label>
                Plan name
                <input
                  name="name"
                  minLength={2}
                  maxLength={100}
                  required
                  defaultValue={editing?.name}
                />
              </label>
              <label>
                Total amount · KES
                <input
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  max="100000000"
                  required
                  defaultValue={editing?.amount}
                />
              </label>
              <label>
                Period · days
                <input
                  name="days"
                  type="number"
                  min="1"
                  max="366"
                  required
                  defaultValue={editing?.period_days}
                />
              </label>
            </div>
            <label>
              Feature labels · one per line
              <textarea
                name="features"
                rows={4}
                defaultValue={editing?.features.join("\n")}
              />
            </label>
            <label className="pw-check">
              <input
                name="active"
                type="checkbox"
                defaultChecked={editing?.active ?? true}
              />
              Available to business owners
            </label>
            <button className="pw-button primary" disabled={plans.busy}>
              Save plan
            </button>
            {editing && (
              <button
                type="button"
                className="pw-button quiet"
                onClick={() => setEditing(null)}
              >
                Cancel edit
              </button>
            )}
          </form>
        </section>
      )}
      <section className="pw-panel">
        <h2>Invoices & paid periods</h2>
        {invoices.loading && <p role="status">Loading invoices…</p>}
        {invoices.data?.subscriptions.map((s) => (
          <p key={s.portfolio_id}>
            Paid period {new Date(s.starts_at).toLocaleDateString()} –{" "}
            {new Date(s.ends_at).toLocaleDateString()} ·{" "}
            {s.active ? "Current" : "Expired"}
          </p>
        ))}
        {invoices.data?.invoices.map((invoice) => (
          <article key={invoice.id} className="pw-panel">
            <header className="pw-panel-heading">
              <div>
                <h3>{invoice.plan_name}</h3>
                <strong>
                  {money(invoice.amount)} · {invoice.state}
                </strong>
                <p>
                  {invoice.period_days}-day plan · Created{" "}
                  {new Date(invoice.created_at).toLocaleDateString()}
                </p>
              </div>
              {invoice.state === "PAID" && (
                <a
                  className="pw-button quiet"
                  href={`/api/v1/billing/invoices/${invoice.id}/confirmation`}
                  download
                >
                  Download payment confirmation
                </a>
              )}
            </header>
            {!admin && invoice.state === "UNPAID" && (
              <>
                {invoice.payment_pending ? (
                  <p className="pw-inline-note">
                    Your payment reference is awaiting independent verification.
                  </p>
                ) : (
                  <form
                    className="pw-record-form"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const result = await claims.run(
                        `billing/invoices/${invoice.id}/payments`,
                        {
                          revision: invoice.revision,
                          method: f.get("method"),
                          reference: f.get("reference"),
                          amount: invoice.amount,
                        },
                      );
                      if (result) invoices.refresh();
                    }}
                  >
                    <p>
                      Already paid through your agreed payment channel? Submit
                      the actual transaction reference.
                    </p>
                    <div className="pw-field-grid">
                      <label>
                        Payment method
                        <select name="method">
                          <option value="BANK_TRANSFER">Bank transfer</option>
                          <option value="M_PESA">M-Pesa</option>
                          <option value="OTHER">Other agreed method</option>
                        </select>
                      </label>
                      <label>
                        Transaction reference
                        <input
                          name="reference"
                          minLength={4}
                          maxLength={100}
                          required
                        />
                      </label>
                    </div>
                    <button
                      className="pw-button primary"
                      disabled={claims.busy}
                    >
                      Submit payment reference
                    </button>
                  </form>
                )}
                <button
                  className="pw-button quiet"
                  disabled={invoices.busy || invoice.payment_pending}
                  onClick={() =>
                    invoices.run(`billing/invoices/${invoice.id}/void`, {
                      revision: invoice.revision,
                    })
                  }
                >
                  Void unpaid invoice
                </button>
              </>
            )}
          </article>
        ))}
        {invoices.data?.invoices.length === 0 && (
          <p>No invoices recorded in this scope.</p>
        )}
        <div className="pw-pagination">
          <button
            className="pw-button quiet"
            disabled={!offset || invoices.loading}
            onClick={() => setOffset(Math.max(0, offset - 30))}
          >
            Previous invoices
          </button>
          <button
            className="pw-button quiet"
            disabled={invoices.data?.nextOffset == null || invoices.loading}
            onClick={() => setOffset(invoices.data!.nextOffset!)}
          >
            More invoices
          </button>
        </div>
      </section>
      <section className="pw-panel">
        <h2>{admin ? "Independent payment review" : "Payment references"}</h2>
        {claims.loading && <p role="status">Loading payment references…</p>}
        {claims.data?.payments
          .filter((p) => !portfolioId || p.portfolio_id === portfolioId)
          .map((payment) => (
            <article key={payment.id} className="pw-panel">
              <h3>
                {payment.method.replaceAll("_", " ")} · {payment.reference}
              </h3>
              <p>
                {money(payment.amount)} · {payment.status}
              </p>
              {payment.reviewNote && <p>{payment.reviewNote}</p>}
              {admin && payment.status === "PENDING" && (
                <form
                  className="pw-record-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const result = await claims.run(
                      `billing/payments/${payment.id}/review`,
                      {
                        revision: payment.revision,
                        approve: f.get("decision") === "approve",
                        verifiedAgainstExternalStatement:
                          f.get("checked") === "on",
                        note: f.get("note"),
                      },
                    );
                    if (result) invoices.refresh();
                  }}
                >
                  <label>
                    Decision
                    <select name="decision">
                      <option value="reject">
                        Reject unsupported reference
                      </option>
                      <option value="approve">Verify received payment</option>
                    </select>
                  </label>
                  <label>
                    Independent review note
                    <textarea
                      name="note"
                      required
                      minLength={10}
                      maxLength={500}
                    />
                  </label>
                  <label className="pw-check">
                    <input name="checked" type="checkbox" />I checked the actual
                    external payment statement. A reference alone is
                    insufficient.
                  </label>
                  <button className="pw-button primary" disabled={claims.busy}>
                    Record payment review
                  </button>
                </form>
              )}
            </article>
          ))}
        <div className="pw-inline-actions">
          <button
            type="button"
            className="pw-button quiet"
            disabled={paymentOffset === 0 || claims.loading}
            onClick={() => setPaymentOffset(Math.max(0, paymentOffset - 30))}
          >
            Previous references
          </button>
          <button
            type="button"
            className="pw-button quiet"
            disabled={claims.data?.nextOffset == null || claims.loading}
            onClick={() =>
              setPaymentOffset(claims.data?.nextOffset ?? paymentOffset)
            }
          >
            More references
          </button>
        </div>
      </section>
    </section>
  );
}
