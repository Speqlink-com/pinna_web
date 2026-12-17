"use client";
import { useEffect, useState } from "react";
import type { User } from "@/lib/types";
import { api } from "@/lib/api";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { ActionFeedback } from "./action-feedback";
import { OwnershipRequests } from "./provider-management";

type Row = Record<string, string | number | boolean | null>;
type Dataset = {
  rows?: Row[];
  events?: Row[];
  organizations?: Row[];
  reports?: Row[];
  themes?: Row[];
  definition?: string;
  description?: string;
  scope?: string;
  generatedAt?: string;
  startsAt?: string;
  endsAt?: string;
  nextOffset?: number | null;
  nextBefore?: number | null;
};
const sources: Record<string, string> = {
  performance: "reports",
  reports: "reports",
  audit: "admin/audit",
  entities: "admin/organizations",
  surveillance: "admin/surveillance",
  intelligence: "concerns?view=review",
  insights: "community/insights",
};
const headings: Record<string, string> = {
  performance: "Request performance",
  reports: "Platform reports",
  audit: "Platform audit trail",
  entities: "Organizations & branches",
  surveillance: "Surveillance & coverage",
  intelligence: "Report center",
  insights: "Community themes",
};
const columns: Record<string, [string, string][]> = {
  performance: [
    ["state", "Request state"],
    ["total", "Requests"],
  ],
  reports: [
    ["state", "Request state"],
    ["total", "Requests"],
  ],
  audit: [
    ["created_at", "Recorded · EAT"],
    ["actor_name", "Actor"],
    ["action", "Event"],
    ["entity_id", "Entity reference"],
  ],
  entities: [
    ["name", "Root business"],
    ["owner_name", "Registered owner"],
    ["category", "Category"],
    ["branches", "Branches"],
    ["status", "Review status"],
  ],
  surveillance: [
    ["countyCode", "County reference"],
    ["category", "Category"],
    ["reports", "Reports"],
    ["suppressed", "Small group suppressed"],
  ],
  intelligence: [
    ["observed_on", "Observed"],
    ["category", "Category"],
    ["county", "County"],
    ["status", "Review status"],
  ],
  insights: [
    ["area", "Community"],
    ["topic", "Topic"],
    ["posts", "Posts"],
    ["contributors", "Contributors"],
  ],
};
function show(value: Row[string], key: string) {
  if (value == null) return key === "reports" ? "Suppressed" : "Not recorded";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (key === "created_at")
    return new Date(String(value)).toLocaleString("en-KE", {
      timeZone: "Africa/Nairobi",
    });
  return String(value).replaceAll("_", " ");
}

export function OversightWorkspace({
  user,
  section,
  portfolioId,
}: {
  user: User;
  section: string;
  portfolioId?: string;
}) {
  const [query, setQuery] = useState(""),
    [offset, setOffset] = useState(0),
    [before, setBefore] = useState<number | null>(null),
    [jobId, setJobId] = useState<string | null>(null),
    [report, setReport] = useState<{
      report: Row & {
        observation: string;
        revision: number;
        details?: {
          subject?: string;
          affectedCount?: number | null;
          subcounty?: string;
          constituencyCode?: string;
          wardCode?: string;
        };
      };
      history: Row[];
    } | null>(null);
  const params = new URLSearchParams(query);
  if (portfolioId) params.set("portfolioId", portfolioId);
  if (offset) params.set("offset", String(offset));
  if (before) params.set("before", String(before));
  const source = sources[section],
    path = source
      ? source + (source.includes("?") ? "&" : "?") + params.toString()
      : null;
  const resource = useWorkspaceResource<Dataset>(path),
    job = useWorkspaceResource<{
      status: string;
      truncated: boolean;
      expiresAt: string;
    }>(jobId ? `report-exports/${jobId}` : null);
  useEffect(() => {
    if (job.data?.status !== "PENDING") return;
    const timer = setInterval(job.refresh, 2500);
    return () => clearInterval(timer);
  }, [job.data?.status, job.refresh]);
  const rows =
    resource.data?.rows ??
    resource.data?.events ??
    resource.data?.organizations ??
    resource.data?.reports ??
    resource.data?.themes ??
    [];
  async function open(id: string) {
    try {
      const result = await api<{
        report: Row & {
          observation: string;
          revision: number;
          details?: {
            subject?: string;
            affectedCount?: number | null;
            subcounty?: string;
            constituencyCode?: string;
            wardCode?: string;
          };
        };
        history: Row[];
      }>(`concerns/${id}`);
      setReport(result);
    } catch (e) {
      resource.setError((e as Error).message);
    }
  }
  async function exportReport() {
    const end = resource.data?.endsAt ?? new Date().toISOString(),
      start =
        resource.data?.startsAt ??
        new Date(Date.now() - 30 * 86400000).toISOString();
    const result = await resource.run<{ id: string; message: string }>(
      "report-exports",
      {
        startsAt: start,
        endsAt: end,
        portfolioId: portfolioId ?? null,
        kind: section === "audit" ? "AUDIT" : "SERVICE",
      },
    );
    if (result) setJobId(result.id);
  }
  return (
    <section className="pw-support-page">
      <header>
        <span className="pw-eyebrow">
          {user.role === "BUSINESS"
            ? "BUSINESS INSIGHTS"
            : "OVERSIGHT & INSIGHTS"}
        </span>
        <h1>{headings[section]}</h1>
        <p>
          {resource.data?.definition ??
            resource.data?.description ??
            resource.data?.scope ??
            (section === "intelligence"
              ? "Private livestock, crop and human health reports. Assign a report to yourself to review it and record an outcome."
              : "Current server records, with access checked for this workspace.")}
        </p>
        {resource.data?.generatedAt && (
          <small>
            Generated{" "}
            {new Date(resource.data.generatedAt).toLocaleString("en-KE", {
              timeZone: "Africa/Nairobi",
            })}{" "}
            EAT
          </small>
        )}
      </header>
      <ActionFeedback
        busy={resource.busy}
        error={resource.error || job.error}
        message={resource.message}
        onDismiss={() => {
          resource.dismiss();
          job.dismiss();
        }}
        onRetry={resource.refresh}
      />
      {["performance", "reports", "surveillance"].includes(section) && (
        <form
          className="pw-panel pw-record-form"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const f = new FormData(e.currentTarget),
                q = new URLSearchParams();
              if (f.get("start"))
                q.set(
                  "startsAt",
                  new Date(String(f.get("start"))).toISOString(),
                );
              if (f.get("end"))
                q.set("endsAt", new Date(String(f.get("end"))).toISOString());
              setOffset(0);
              setQuery(q.toString());
            } catch {
              resource.setError(
                "Choose valid dates and times for the report period.",
              );
            }
          }}
        >
          <div className="pw-field-grid">
            <label>
              From · your local time
              <input name="start" type="datetime-local" />
            </label>
            <label>
              To · your local time
              <input name="end" type="datetime-local" />
            </label>
          </div>
          <button className="pw-button quiet">Apply period</button>
          <p className="pw-muted">
            Up to 91 days. Blank dates use the latest 30 days.
          </p>
        </form>
      )}
      {section === "intelligence" && (
        <form
          className="pw-record-form pw-panel"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              q = new URLSearchParams();
            if (f.get("category")) q.set("category", String(f.get("category")));
            if (f.get("status")) q.set("status", String(f.get("status")));
            setOffset(0);
            setReport(null);
            setQuery(q.toString());
          }}
        >
          <div className="pw-field-grid">
            <label>
              Report category
              <select name="category">
                <option value="">All categories</option>
                <option value="LIVESTOCK">Livestock health</option>
                <option value="HUMAN">Human health</option>
                <option value="CROP">Crop health</option>
              </select>
            </label>
            <label>
              Status
              <select name="status">
                <option value="">All statuses</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="UNDER_REVIEW">Under review</option>
                <option value="RESOLVED">Reviewed</option>
                <option value="WITHDRAWN">Withdrawn</option>
              </select>
            </label>
          </div>
          <button className="pw-button quiet">Filter reports</button>
        </form>
      )}
      {section === "audit" && (
        <label>
          Event type
          <select
            onChange={(e) => {
              setBefore(null);
              setQuery(
                e.target.value
                  ? new URLSearchParams({ action: e.target.value }).toString()
                  : "",
              );
            }}
          >
            <option value="">All events</option>
            {[...new Set(rows.map((r) => String(r.action)))].sort().map((a) => (
              <option key={a} value={a}>
                {a.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
      )}
      <section className="pw-panel">
        <div className="pw-panel-heading">
          <h2>
            {section === "intelligence"
              ? "Submitted observations"
              : "Recorded results"}
          </h2>
          {["performance", "reports", "audit"].includes(section) && (
            <button
              className="pw-button primary"
              disabled={resource.busy || resource.loading}
              onClick={exportReport}
            >
              Prepare CSV export
            </button>
          )}
        </div>
        {resource.loading && <p role="status">Loading records…</p>}
        <div className="pw-table-wrap">
          <table>
            <thead>
              <tr>
                {columns[section]?.map(([key, label]) => (
                  <th key={key}>{label}</th>
                ))}
                {["entities", "intelligence"].includes(section) && (
                  <th>Review</th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={String(row.id ?? index)}>
                  {columns[section]?.map(([key]) => (
                    <td key={key}>{show(row[key], key)}</td>
                  ))}
                  {section === "entities" && (
                    <td>
                      <a
                        className="pw-inline-link"
                        href={`/dashboard/applications?portfolio=${row.id}`}
                      >
                        Open registration
                      </a>
                    </td>
                  )}
                  {section === "intelligence" && (
                    <td>
                      {row.assigned_to === user.id ? (
                        <button
                          className="pw-inline-link"
                          onClick={() => open(String(row.id))}
                        >
                          Open assigned observation
                        </button>
                      ) : !["WITHDRAWN", "RESOLVED"].includes(
                          String(row.status),
                        ) ? (
                        <button
                          className="pw-inline-link"
                          disabled={resource.busy}
                          onClick={() =>
                            resource.run(`concerns/${row.id}`, {
                              revision: row.revision,
                              action: "assign",
                              reviewerId: user.id,
                              note: "Assigned for independent observation review.",
                            })
                          }
                        >
                          Assign to me
                        </button>
                      ) : (
                        "Closed"
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!resource.loading && !rows.length && (
          <p className="pw-inline-note">
            {section === "intelligence"
              ? "No reports match these filters. New reports will appear here."
              : "No records match this scope. Small Community groups may be suppressed."}
          </p>
        )}
        <div className="pw-pagination">
          {offset > 0 && (
            <button
              className="pw-button quiet"
              onClick={() => setOffset(Math.max(0, offset - 30))}
            >
              Previous
            </button>
          )}
          {resource.data?.nextOffset != null && (
            <button
              className="pw-button quiet"
              onClick={() => setOffset(resource.data!.nextOffset!)}
            >
              Next
            </button>
          )}
          {resource.data?.nextBefore != null && (
            <button
              className="pw-button quiet"
              onClick={() => setBefore(resource.data!.nextBefore!)}
            >
              Older events
            </button>
          )}
          {before && (
            <button className="pw-button quiet" onClick={() => setBefore(null)}>
              Latest events
            </button>
          )}
        </div>
      </section>
      {jobId && (
        <section className="pw-panel">
          <h3>Export snapshot</h3>
          <p>
            {job.loading
              ? "Checking export…"
              : job.data?.status.replaceAll("_", " ")}
          </p>
          {job.data?.status === "READY" && (
            <>
              <a
                className="pw-button primary"
                href={`/api/v1/report-exports/${jobId}/download`}
                download
              >
                Download CSV
              </a>
              <p>
                Available until {new Date(job.data.expiresAt).toLocaleString()}.
              </p>
              {job.data.truncated && (
                <p className="pw-warning">
                  This bounded export omits older rows. Choose a narrower date
                  period for a complete snapshot.
                </p>
              )}
            </>
          )}
          {job.data?.status === "FAILED" && (
            <p>
              The export could not be prepared. Check your current access and
              request a new snapshot.
            </p>
          )}
        </section>
      )}
      {report && (
        <section className="pw-panel">
          <header className="pw-panel-heading">
            <h2>Assigned observation</h2>
            <button className="pw-button quiet" onClick={() => setReport(null)}>
              Close
            </button>
          </header>
          <p>{report.report.observation || "Report text was erased."}</p>
          {report.report.details && (
            <dl>
              {Object.entries(report.report.details)
                .filter(([, v]) => v !== "" && v != null)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt>
                      {(
                        {
                          subject: "Subject",
                          affectedCount: "Number affected",
                          subcounty: "Subcounty",
                          constituencyCode: "Constituency reference",
                          wardCode: "Ward reference",
                        } as Record<string, string>
                      )[k] ?? k}
                    </dt>
                    <dd>{String(v)}</dd>
                  </div>
                ))}
            </dl>
          )}
          <p>
            {report.report.category} · {report.report.observed_on} ·{" "}
            {report.report.status}
          </p>
          {report.report.status === "UNDER_REVIEW" && (
            <form
              className="pw-record-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget),
                  result = await resource.run(`concerns/${report.report.id}`, {
                    revision: report.report.revision,
                    action: "resolve",
                    classification: f.get("classification"),
                    note: f.get("note"),
                  });
                if (result) setReport(null);
              }}
            >
              <label>
                Review outcome
                <select name="classification">
                  <option value="SERVICE_FOLLOWUP">Service follow-up</option>
                  <option value="MORE_INFORMATION">
                    More information needed
                  </option>
                  <option value="NO_ACTION">No further action</option>
                </select>
              </label>
              <label>
                Recorded reason
                <textarea
                  name="note"
                  minLength={10}
                  maxLength={1000}
                  required
                />
              </label>
              <button className="pw-button primary" disabled={resource.busy}>
                Record review outcome
              </button>
            </form>
          )}
          <h3>Recorded history</h3>
          {report.history.map((e) => (
            <p key={String(e.id)}>
              {String(e.action)} · {String(e.created_at)} ·{" "}
              {String(e.note ?? "")}
            </p>
          ))}
        </section>
      )}
      {section === "entities" && <OwnershipRequests user={user} />}
    </section>
  );
}
