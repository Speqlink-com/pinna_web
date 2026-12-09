"use client";
import { useEffect, useRef, useState } from "react";
import { useWorkspaceResource } from "@/lib/use-workspace-resource";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { ActionFeedback } from "./action-feedback";

type Handover = {
  id: string;
  trip_id: string;
  facility_id: string;
  facility: string;
  vehicle: string;
  trip_state: string;
  state: string;
  revision: number;
  note: string;
  updated_at: string;
};
export function FacilityWorkspace({
  facilityId,
  tripId,
  canRequest = false,
  tripState,
}: {
  facilityId?: string;
  tripId?: string;
  canRequest?: boolean;
  tripState?: string;
}) {
  const [offset, setOffset] = useState(0),
    [query, setQuery] = useState(""),
    [dirty, setDirty] = useState(false);
  const resource = useWorkspaceResource<{
      handovers: Handover[];
      nextOffset: number | null;
    }>(
      `facility-handovers?offset=${offset}${facilityId ? `&facilityId=${facilityId}` : tripId ? `&tripId=${tripId}` : ""}`,
    ),
    providers = useWorkspaceResource<{
      providers: { id: string; name: string; county: string }[];
    }>(
      canRequest &&
        ["ACCEPTED", "EN_ROUTE", "ARRIVED"].includes(tripState ?? "")
        ? `providers?category=${encodeURIComponent("Hospital / clinic")}&q=${encodeURIComponent(query)}`
        : null,
    ),
    requestKey = useRef(crypto.randomUUID());
  const refresh = resource.refresh;
  useUnsavedChanges(dirty);
  useEffect(() => {
    if (dirty) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 15000);
    return () => clearInterval(timer);
  }, [dirty, refresh]);
  return (
    <section className="pw-support-page">
      <header>
        <span className="pw-eyebrow">
          {facilityId ? "RECEIVING FACILITY" : "DESTINATION & HANDOVER"}
        </span>
        <h1>{facilityId ? "Incoming ambulances" : "Receiving facility"}</h1>
        <p>
          Destination acceptance, participant-reported arrival and completed
          handover are separate. These statuses do not guarantee dispatch or
          clinical capacity.
        </p>
      </header>
      <ActionFeedback
        busy={resource.busy}
        error={resource.error || providers.error}
        message={resource.message}
        onDismiss={() => {
          resource.dismiss();
          providers.dismiss();
        }}
        onRetry={resource.refresh}
      />
      {canRequest &&
        tripId &&
        ["ACCEPTED", "EN_ROUTE", "ARRIVED"].includes(tripState ?? "") &&
        !resource.data?.handovers.some((h) =>
          ["REQUESTED", "ACCEPTED", "ARRIVED", "HANDED_OVER"].includes(h.state),
        ) && (
          <section className="pw-panel">
            <h2>Choose a receiving facility</h2>
            <form
              className="pw-record-form"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(
                  String(new FormData(e.currentTarget).get("query") ?? ""),
                );
              }}
            >
              <label>
                Facility name or area
                <input name="query" maxLength={100} />
              </label>
              <button className="pw-button quiet">Find facilities</button>
            </form>
            <form
              className="pw-record-form"
              onChange={() => setDirty(true)}
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form),
                  result = await resource.run(
                    `ambulances/requests/${tripId}/destination`,
                    {
                      facilityId: f.get("facility"),
                      requestKey: requestKey.current,
                      consent: f.get("consent") === "on",
                      note: f.get("note") ?? "",
                    },
                  );
                if (result) {
                  requestKey.current = crypto.randomUUID();
                  setDirty(false);
                  form.reset();
                }
              }}
            >
              <label>
                Selected receiving facility
                <select name="facility" required defaultValue="">
                  <option value="">
                    Choose a published hospital or clinic
                  </option>
                  {providers.data?.providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.county}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Coordination note · optional
                <textarea
                  name="note"
                  maxLength={500}
                  rows={2}
                  placeholder="Arrival or access arrangements"
                />
              </label>
              <label className="pw-check">
                <input name="consent" type="checkbox" required />I choose this
                facility and consent to sharing this destination request and
                coordination note.
              </label>
              <button className="pw-button primary" disabled={resource.busy}>
                Request destination acceptance
              </button>
            </form>
          </section>
        )}
      <section className="pw-panel">
        <h2>{facilityId ? "Receiving desk" : "Destination progress"}</h2>
        {resource.loading && <p role="status">Refreshing receiving status…</p>}
        {resource.data?.handovers.length === 0 && (
          <p>No receiving-facility requests in this scope.</p>
        )}
        {resource.data?.handovers.map((r) => (
          <article className="pw-panel" key={r.id}>
            <header className="pw-panel-heading">
              <div>
                <h3>{r.facility}</h3>
                <p>
                  {r.vehicle} · {r.state.replaceAll("_", " ")}
                </p>
                <small>Updated {new Date(r.updated_at).toLocaleString()}</small>
              </div>
              <span className="pw-tag">
                Transport {r.trip_state.replaceAll("_", " ")}
              </span>
            </header>
            {r.note && <p>{r.note}</p>}
            {facilityId && ["REQUESTED", "ARRIVED"].includes(r.state) && (
              <form
                className="pw-record-form"
                onChange={() => setDirty(true)}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget),
                    result = await resource.run(`facility-handovers/${r.id}`, {
                      revision: r.revision,
                      action: f.get("action"),
                      checked: f.get("checked") === "on",
                    });
                  if (result) setDirty(false);
                }}
              >
                <label>
                  Receiving action
                  <select
                    name="action"
                    defaultValue={r.state === "ARRIVED" ? "handover" : "accept"}
                  >
                    {r.state === "REQUESTED" ? (
                      <>
                        <option value="accept">
                          Accept after confirming readiness
                        </option>
                        <option value="decline">
                          Decline receiving request
                        </option>
                      </>
                    ) : (
                      <option value="handover">Record actual handover</option>
                    )}
                  </select>
                </label>
                <label className="pw-check">
                  <input type="checkbox" name="checked" />I checked readiness or
                  the actual handover represented by this action.
                </label>
                <button className="pw-button primary" disabled={resource.busy}>
                  Record receiving action
                </button>
              </form>
            )}
            {!facilityId && !canRequest && r.state === "ACCEPTED" && (
              <button
                className="pw-button primary"
                disabled={
                  resource.busy ||
                  !["EN_ROUTE", "ARRIVED"].includes(r.trip_state)
                }
                onClick={() => {
                  if (
                    window.confirm(
                      "Confirm the vehicle has actually arrived at this receiving facility?",
                    )
                  )
                    void resource.run(`facility-handovers/${r.id}`, {
                      revision: r.revision,
                      action: "arrive",
                      checked: true,
                    });
                }}
              >
                Declare arrival at facility
              </button>
            )}
            {canRequest &&
              ["REQUESTED", "ACCEPTED", "ARRIVED"].includes(r.state) && (
                <button
                  className="pw-button quiet"
                  disabled={resource.busy}
                  onClick={() =>
                    resource.run(`facility-handovers/${r.id}`, {
                      revision: r.revision,
                      action: "cancel",
                    })
                  }
                >
                  Cancel destination consent
                </button>
              )}
            <HandoverHistory id={r.id} />
          </article>
        ))}
        <div className="pw-pagination">
          <button
            className="pw-button quiet"
            disabled={!offset || resource.loading}
            onClick={() => setOffset(Math.max(0, offset - 30))}
          >
            Previous
          </button>
          <button
            className="pw-button quiet"
            disabled={resource.data?.nextOffset == null || resource.loading}
            onClick={() => setOffset(resource.data!.nextOffset!)}
          >
            Next
          </button>
        </div>
      </section>
    </section>
  );
}
function HandoverHistory({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const resource = useWorkspaceResource<{
    history: {
      id: number;
      action: string;
      actor_id: string;
      created_at: string;
    }[];
  }>(open ? `facility-handovers/${id}/history` : null);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Recorded handover history</summary>
      <ActionFeedback
        error={resource.error}
        onDismiss={resource.dismiss}
        onRetry={resource.refresh}
      />
      {resource.loading && <p role="status">Loading history…</p>}
      {resource.data?.history.map((e) => (
        <p key={e.id}>
          {e.action.replaceAll("_", " ")} ·{" "}
          {new Date(e.created_at).toLocaleString()}
        </p>
      ))}
    </details>
  );
}
