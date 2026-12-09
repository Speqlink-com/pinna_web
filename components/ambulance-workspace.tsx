"use client";
import { FacilityWorkspace } from "./facility-workspace";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { LocationMap, type Point } from "./location-map";
import { ActionFeedback } from "./action-feedback";
import type { Provider, User } from "@/lib/types";
type Vehicle = {
  id: string;
  portfolio_id: string;
  label: string;
  registration?: string;
  capability: string;
  review_state?: string;
  review_note?: string;
  state?: string;
  revision: number;
  name?: string;
  provider_name?: string;
  provider_published?: boolean;
  phone?: string;
  latitude: number;
  longitude: number;
  position_at: string;
  sharing?: boolean;
  sharing_session?: string;
  distance?: number;
};
type Trip = {
  id: string;
  state: string;
  revision: number;
  name: string;
  label: string;
  phone: string;
  expires_at: string;
  latitude?: number | null;
  longitude?: number | null;
  position_at?: string;
  pickup?: { lat: number; lng: number; label: string };
  customer_id?: string;
};
const activeStates = ["REQUESTED", "ACCEPTED", "EN_ROUTE", "ARRIVED"];
export function AmbulanceWorkspace({
  user,
  mode,
  portfolioId,
}: {
  user: User;
  mode?: "operator" | "customer";
  portfolioId?: string;
}) {
  const admin = user.role === "ADMIN" || user.role === "SUPER_ADMIN",
    business = user.role === "BUSINESS" && mode !== "customer";
  const [requestVehicle, setRequestVehicle] = useState(""),
    [pickupLabel, setPickupLabel] = useState("");
  const [point, setPoint] = useState<Point | null>(null),
    [radius, setRadius] = useState("10"),
    [vehicles, setVehicles] = useState<Vehicle[]>([]),
    [nearby, setNearby] = useState<Vehicle[]>([]),
    [trips, setTrips] = useState<Trip[]>([]),
    [selected, setSelected] = useState(""),
    [tracking, setTracking] = useState<Trip | null>(null),
    [sharing, setSharing] = useState(""),
    [locations, setLocations] = useState<{ id: string; name: string }[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const inFlight = useRef(false),
    requestKey = useRef(""),
    sharingSession = useRef("");
  const load = useCallback(async () => {
    if (admin || business)
      setVehicles(
        (
          await api<{ vehicles: Vehicle[] }>(
            `fleet/vehicles${portfolioId ? `?portfolioId=${portfolioId}` : ""}`,
          )
        ).vehicles,
      );
    if (!admin)
      setTrips(
        (
          await api<{ requests: Trip[] }>(
            `ambulances/requests?perspective=${business ? "operator" : "customer"}${portfolioId ? `&portfolioId=${portfolioId}` : ""}`,
          )
        ).requests,
      );
  }, [admin, business, portfolioId]);
  useEffect(() => {
    let alive = true;
    void Promise.resolve()
      .then(load)
      .catch((e) => {
        if (alive) setError(e.message);
      });
    if (business)
      void api<{
        portfolios: { id: string; name: string; category: string }[];
      }>("dashboard")
        .then((r) => {
          if (alive)
            setLocations(
              r.portfolios.filter(
                (p) =>
                  p.category === "Ambulance service" &&
                  (!portfolioId || p.id === portfolioId),
              ),
            );
        })
        .catch((e) => {
          if (alive) setError(e.message);
        });
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden")
        void Promise.resolve()
          .then(load)
          .catch((e) => {
            if (alive) setError(e.message);
          });
    }, 10000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [business, load, portfolioId]);
  useEffect(() => {
    if (!point || admin || business) return;
    let alive = true,
      pending = false;
    async function poll() {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      try {
        const r = await api<{ vehicles: Vehicle[] }>(
          `ambulances/nearby?lat=${point!.lat}&lng=${point!.lng}&radius=${radius}`,
        );
        if (alive) setNearby(r.vehicles);
      } catch (e) {
        if (alive)
          setError(
            e instanceof Error ? e.message : "Nearby vehicles could not load.",
          );
      } finally {
        pending = false;
      }
    }
    void poll();
    const timer = setInterval(poll, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [point, admin, business, radius]);
  useEffect(() => {
    if (!selected) return;
    let alive = true,
      pending = false;
    async function poll() {
      if (pending) return;
      pending = true;
      try {
        const r = await api<{ request: Trip }>(
          `ambulances/requests/${selected}`,
        );
        if (alive) setTracking(r.request);
      } catch (e) {
        if (alive)
          setError(e instanceof Error ? e.message : "Tracking is unavailable.");
      } finally {
        pending = false;
      }
    }
    void poll();
    const timer = setInterval(poll, 5000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [selected]);
  useEffect(() => {
    if (!sharing) return;
    const session = sharingSession.current;
    let alive = true,
      pending = false;
    async function stop() {
      if (!alive) return;
      setSharing("");
    }
    function locate() {
      if (!alive || pending) return;
      if (document.visibilityState === "hidden") {
        void stop();
        return;
      }
      pending = true;
      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (!alive) {
            pending = false;
            return;
          }
          void api(`fleet/vehicles/${sharing}/position`, {
            sharingSession: session,
            sharing: true,
            consent: true,
            latitude: p.coords.latitude,
            longitude: p.coords.longitude,
            accuracy: p.coords.accuracy,
          })
            .catch((e) => {
              if (alive) {
                setError(e.message);
                setSharing("");
              }
            })
            .finally(() => {
              pending = false;
            });
        },
        () => {
          pending = false;
          if (alive) {
            setError(
              "Live sharing stopped because this device could not provide a fresh location.",
            );
            setSharing("");
          }
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
      );
    }
    locate();
    const timer = setInterval(locate, 15000);
    document.addEventListener("visibilitychange", locate);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", locate);
      void fetch(`/api/v1/fleet/vehicles/${sharing}/position`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sharing: false, sharingSession: session }),
        keepalive: true,
      }).catch(() => {});
    };
  }, [sharing]);
  async function run(work: () => Promise<string>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await work());
      try {
        await load();
      } catch {
        setError("Change saved. Reload the fleet view to refresh it.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "The fleet action failed.");
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }
  const markers = nearby.map(
    (v) =>
      ({
        id: v.id,
        name: `${v.label} · ${v.name}`,
        category: "Ambulance service",
        address: "Approximate, provider-shared live position",
        county: "",
        phone: v.phone ?? "",
        status: "APPROVED",
        created_at: v.position_at,
        insurance: [],
        services: [],
        distance: v.distance ?? null,
        latitude: v.latitude,
        longitude: v.longitude,
      }) as Provider,
  );
  if (tracking?.latitude != null && tracking.longitude != null)
    markers.push({
      id: "tracked",
      name: tracking.label,
      category: "Ambulance service",
      address: "Latest operator-shared position",
      county: "",
      phone: tracking.phone,
      status: "APPROVED",
      created_at: tracking.position_at ?? new Date().toISOString(),
      insurance: [],
      services: [],
      distance: null,
      latitude: tracking.latitude,
      longitude: tracking.longitude,
    } as Provider);
  return (
    <div className="ambulance-workspace">
      <header>
        <span className="eyebrow">AMBULANCE NETWORK</span>
        <h1>
          {admin
            ? "Review listed vehicles"
            : business
              ? "Vehicles & ambulance operations"
              : "Nearby ambulances & requests"}
        </h1>
        <p>
          {business
            ? "Register vehicles for this ambulance business. After an Admin approves the business and vehicle, you can share its location and respond to customers. Other business services are managed separately."
            : "Choose an ambulance provider and request a response. A request becomes an accepted trip only when its operator accepts. For an immediate emergency, contact local emergency services directly."}
        </p>
      </header>
      <ActionFeedback
        busy={busy}
        pending="Updating ambulance request…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
      />
      {!admin && !business && (
        <>
          <section className="panel workspace-module-form">
            <h2>Your pickup / search area</h2>
            <button
              className="button primary"
              disabled={busy}
              onClick={() => {
                if (!navigator.geolocation) {
                  setError(
                    "This browser does not support location. Enter coordinates manually.",
                  );
                  return;
                }
                navigator.geolocation.getCurrentPosition(
                  (p) => {
                    setPoint({
                      lat: p.coords.latitude,
                      lng: p.coords.longitude,
                    });
                    requestKey.current = crypto.randomUUID();
                  },
                  () =>
                    setError(
                      "Location permission was not granted. You can choose a search point on the map.",
                    ),
                  { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
                );
              }}
            >
              Use my current location
            </button>
            <LocationMap
              preserveViewport
              disabled={busy}
              picking
              point={point}
              providers={markers}
              onPick={(p) => {
                setPoint(p);
                requestKey.current = crypto.randomUUID();
              }}
            />
            <label>
              Search distance
              <select
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
              >
                {[0.5, 1, 2, 5, 10, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    {n < 1 ? `${n * 1000} m` : `${n} km`}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Nearby vehicle positions are approximate and refreshed every five
              seconds. Exact tracking becomes available only to the requesting
              customer and operator after acceptance.
            </p>
          </section>
          {point && nearby.length === 0 && (
            <p className="notice">
              No available reviewed ambulance has a fresh location in this area.
              Expand the distance or contact an ambulance provider by phone.
              Pinnaa cannot guarantee emergency availability.
            </p>
          )}
          {nearby.map((v) => (
            <article className="panel workspace-module-row" key={v.id}>
              <h3>
                {v.label} · {v.name}
              </h3>
              <p>
                {v.capability} · {v.distance?.toFixed(1)} km · Updated{" "}
                {new Date(v.position_at).toLocaleTimeString()}
              </p>
              <a className="button secondary" href={`tel:${v.phone}`}>
                Call operator
              </a>
              <button
                className="button primary"
                disabled={
                  busy ||
                  !point ||
                  trips.some((t) => activeStates.includes(t.state))
                }
                onClick={() => {
                  setRequestVehicle(v.id);
                  setPickupLabel("");
                  requestKey.current = crypto.randomUUID();
                }}
              >
                Request this ambulance
              </button>
              {requestVehicle === v.id && (
                <form
                  className="workspace-module-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!point) return;
                    const d = new FormData(e.currentTarget);
                    void run(async () => {
                      const r = await api<{ id: string; message: string }>(
                        "ambulances/requests",
                        {
                          requestKey: requestKey.current,
                          vehicleId: v.id,
                          latitude: point.lat,
                          longitude: point.lng,
                          pickupLabel,
                          consent: d.get("consent") === "on",
                        },
                      );
                      setSelected(r.id);
                      setRequestVehicle("");
                      return r.message;
                    });
                  }}
                >
                  <label>
                    Pickup instructions
                    <input
                      required
                      minLength={2}
                      maxLength={200}
                      value={pickupLabel}
                      onChange={(e) => {
                        setPickupLabel(e.target.value);
                        requestKey.current = crypto.randomUUID();
                      }}
                      placeholder="Entrance, building or nearby landmark"
                    />
                  </label>
                  <label className="consent">
                    <input type="checkbox" name="consent" required />
                    Share this pickup point with this operator. I understand
                    that dispatch requires operator acceptance.
                  </label>
                  <button className="button primary" disabled={busy || !point}>
                    {busy ? "Sending request…" : "Send request to operator"}
                  </button>
                  <button
                    type="button"
                    className="text-link"
                    disabled={busy}
                    onClick={() => setRequestVehicle("")}
                  >
                    Cancel
                  </button>
                </form>
              )}
            </article>
          ))}
          <section className="panel workspace-module-form">
            <h2>Your ambulance requests</h2>
            {trips.map((t) => (
              <button
                className="workspace-module-row text-link"
                key={t.id}
                onClick={() => setSelected(t.id)}
              >
                {t.name} · {t.label} · {t.state}
              </button>
            ))}
            {!trips.length && <p>No ambulance requests yet.</p>}
          </section>
          {tracking && (
            <section className="panel workspace-module-form">
              <h2>
                {tracking.label} · {tracking.state.replaceAll("_", " ")}
              </h2>
              <a className="button secondary" href={`tel:${tracking.phone}`}>
                Call provider
              </a>
              {tracking.pickup && <p>Pickup: {tracking.pickup.label}</p>}
              <FacilityWorkspace
                key={tracking.id}
                tripId={tracking.id}
                tripState={tracking.state}
                canRequest={tracking.customer_id === user.id}
              />
              {tracking.position_at && (
                <p>
                  Last operator location:{" "}
                  {new Date(tracking.position_at).toLocaleString()}. A stale
                  position is not current movement.
                </p>
              )}
              <div className="client-inline-actions">
                {(tracking.customer_id === user.id
                  ? ["cancel"]
                  : [
                      "accept",
                      "reject",
                      "en_route",
                      "arrive",
                      "complete",
                      "cancel",
                    ]
                )
                  .filter((action) =>
                    action === "cancel"
                      ? activeStates.includes(tracking.state)
                      : (
                          {
                            accept: "REQUESTED",
                            reject: "REQUESTED",
                            en_route: "ACCEPTED",
                            arrive: "EN_ROUTE",
                            complete: "ARRIVED",
                          } as Record<string, string>
                        )[action] === tracking.state,
                  )
                  .map((action) => (
                    <button
                      className="button secondary"
                      disabled={busy || !activeStates.includes(tracking.state)}
                      key={action}
                      onClick={() =>
                        void run(async () => {
                          const r = await api<{ message: string }>(
                            `ambulances/requests/${tracking.id}`,
                            { revision: tracking.revision, action },
                          );
                          setTracking(
                            (
                              await api<{ request: Trip }>(
                                `ambulances/requests/${tracking.id}`,
                              )
                            ).request,
                          );
                          return r.message;
                        })
                      }
                    >
                      {action.replaceAll("_", " ")}
                    </button>
                  ))}
              </div>
            </section>
          )}
        </>
      )}
      {business && (
        <section className="ambulance-operator-desk">
          {" "}
          <section className="panel workspace-module-form">
            <h2>Incoming requests</h2>
            {trips.map((t) => (
              <button
                className="workspace-module-row text-link"
                key={t.id}
                onClick={() => setSelected(t.id)}
              >
                {t.name} · {t.label} · {t.state}
              </button>
            ))}
            {!trips.length && (
              <p>
                Customer requests appear here after an approved vehicle starts
                sharing its availability.
              </p>
            )}
          </section>
          {tracking && (
            <section className="panel workspace-module-form">
              <h2>
                {tracking.label} · {tracking.state.replaceAll("_", " ")}
              </h2>
              <a className="button secondary" href={`tel:${tracking.phone}`}>
                Call provider
              </a>
              {tracking.pickup && <p>Pickup: {tracking.pickup.label}</p>}
              <FacilityWorkspace
                key={tracking.id}
                tripId={tracking.id}
                tripState={tracking.state}
                canRequest={tracking.customer_id === user.id}
              />
              {tracking.position_at && (
                <p>
                  Last operator location:{" "}
                  {new Date(tracking.position_at).toLocaleString()}. A stale
                  position is not current movement.
                </p>
              )}
              <div className="client-inline-actions">
                {(tracking.customer_id === user.id
                  ? ["cancel"]
                  : [
                      "accept",
                      "reject",
                      "en_route",
                      "arrive",
                      "complete",
                      "cancel",
                    ]
                )
                  .filter((action) =>
                    action === "cancel"
                      ? activeStates.includes(tracking.state)
                      : (
                          {
                            accept: "REQUESTED",
                            reject: "REQUESTED",
                            en_route: "ACCEPTED",
                            arrive: "EN_ROUTE",
                            complete: "ARRIVED",
                          } as Record<string, string>
                        )[action] === tracking.state,
                  )
                  .map((action) => (
                    <button
                      className="button secondary"
                      disabled={busy || !activeStates.includes(tracking.state)}
                      key={action}
                      onClick={() =>
                        void run(async () => {
                          const r = await api<{ message: string }>(
                            `ambulances/requests/${tracking.id}`,
                            { revision: tracking.revision, action },
                          );
                          setTracking(
                            (
                              await api<{ request: Trip }>(
                                `ambulances/requests/${tracking.id}`,
                              )
                            ).request,
                          );
                          return r.message;
                        })
                      }
                    >
                      {action.replaceAll("_", " ")}
                    </button>
                  ))}
              </div>
            </section>
          )}
        </section>
      )}
      {business && locations.length > 0 && (
        <form
          className="panel workspace-module-form"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              d = new FormData(form);
            void run(async () => {
              const r = await api<{ message: string }>("fleet/vehicles", {
                portfolioId: d.get("location"),
                label: d.get("label"),
                registration: d.get("registration"),
                capability: d.get("capability"),
              });
              form.reset();
              return r.message;
            });
          }}
        >
          <h2>Register a vehicle for fleet review</h2>
          <label>
            Ambulance business location
            <select
              name="location"
              required
              defaultValue={portfolioId ?? ""}
              key={locations.map((l) => l.id).join(":")}
            >
              <option value="">Choose location</option>
              {locations.map((l) => (
                <option value={l.id} key={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Vehicle label
            <input name="label" required minLength={2} maxLength={100} />
          </label>
          <label>
            Registration / identifier
            <input name="registration" required minLength={3} maxLength={50} />
          </label>
          <label>
            Provider-declared capability
            <input
              name="capability"
              required
              minLength={2}
              maxLength={150}
              placeholder="Describe the actual vehicle capability"
            />
          </label>
          <button
            disabled={busy || !locations.length}
            className="button primary"
          >
            Submit vehicle for review
          </button>
          {!locations.length && (
            <Link href="/dashboard/portfolios?create=1">
              Register your ambulance business first
            </Link>
          )}
        </form>
      )}
      {(admin || business) &&
        vehicles.map((v) => (
          <article className="panel workspace-module-row" key={v.id}>
            <h3>
              {v.label} · {v.provider_name}
            </h3>
            <p>
              {v.registration} · {v.capability} · {v.review_state} · {v.state}
            </p>
            {v.review_note && <p>{v.review_note}</p>}
            {admin ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = new FormData(e.currentTarget);
                  void run(async () => {
                    const r = await api<{ message: string }>(
                      `fleet/vehicles/${v.id}/review`,
                      {
                        revision: v.revision,
                        approve: d.get("decision") === "approve",
                        note: d.get("note"),
                      },
                    );
                    return r.message;
                  });
                }}
              >
                <Link
                  className="text-link"
                  href={`/dashboard/applications?portfolio=${v.portfolio_id}`}
                >
                  Review this business registration
                </Link>
                {!v.provider_published && (
                  <p>
                    Approve the business registration before approving its
                    vehicle.
                  </p>
                )}
                <label>
                  Review rationale
                  <textarea
                    name="note"
                    required
                    minLength={10}
                    maxLength={1000}
                  />
                </label>
                <label>
                  Decision
                  <select name="decision">
                    <option value="reject">Return / reject</option>
                    <option value="approve" disabled={!v.provider_published}>
                      Approve after checking vehicle and operational evidence
                    </option>
                  </select>
                </label>
                <button disabled={busy} className="button primary">
                  Save fleet review
                </button>
              </form>
            ) : (
              <>
                {(v.review_state !== "APPROVED" || !v.provider_published) && (
                  <p className="vehicle-awaiting-review">
                    {!v.provider_published
                      ? "The business must be published before this vehicle can serve customers."
                      : "Vehicle submitted. Location sharing and customer service unlock after Admin approval."}
                  </p>
                )}
                <p>
                  Sharing sends this device’s location while this screen is
                  visible. Customers nearby see an approximate point; an
                  accepted customer sees exact tracking. Sharing stops when you
                  leave or choose Stop.
                </p>
                <button
                  className="button primary"
                  disabled={
                    busy ||
                    v.review_state !== "APPROVED" ||
                    !v.provider_published
                  }
                  onClick={() => {
                    if (sharing === v.id) setSharing("");
                    else if (
                      navigator.geolocation &&
                      window.confirm(
                        `Share this device’s live location for ${v.label}? Confirm you are operating this vehicle.`,
                      )
                    ) {
                      sharingSession.current = crypto.randomUUID();
                      setSharing(v.id);
                    }
                  }}
                >
                  {sharing === v.id
                    ? "Stop location sharing"
                    : "Share this vehicle’s live location"}
                </button>
                {v.sharing && v.sharing_session && sharing !== v.id && (
                  <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        await api(`fleet/vehicles/${v.id}/position`, {
                          sharing: false,
                          sharingSession: v.sharing_session,
                        });
                        return "The other device’s sharing session has stopped.";
                      })
                    }
                  >
                    Stop the other device’s location sharing
                  </button>
                )}
              </>
            )}
          </article>
        ))}
    </div>
  );
}
