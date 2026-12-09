"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  LockKeyhole,
  MessageCircle,
  Plus,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { User } from "@/lib/types";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import {
  professionalLabel as label,
  type ProfessionalDraft,
  type ProfessionalProfile,
  type ProfessionalWorkspace,
  type ProfessionalPost,
  type ProfessionalThread,
} from "@/lib/professional-community";
import { ActionFeedback } from "./action-feedback";

const blank = (room: string): ProfessionalDraft => ({
  room,
  profession: "",
  specialty: "",
  affiliation: "",
  languages: "",
  bio: "",
  issuer: "",
  credentialNumber: "",
  credentialExpiresOn: "",
  evidenceReference: "",
  directoryConsent: false,
  consent: false,
  revision: 0,
});
const empty: ProfessionalWorkspace = {
  rooms: [],
  profiles: [],
  directory: [],
  applications: [],
  moderators: [],
  nextOffset: null,
};
const day = (v: string | null) =>
  v
    ? new Date(v + "T12:00:00+03:00").toLocaleDateString("en-KE", {
        dateStyle: "medium",
      })
    : "Not set";
const stamp = (v: string) =>
  new Date(v).toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    timeStyle: "short",
  });

export function ProfessionalCommunity({
  user,
  preview = false,
}: {
  user: User;
  preview?: boolean;
}) {
  const params = useSearchParams();
  const [room, setRoom] = useState(params.get("room") ?? "HEALTH");
  const [view, setView] = useState(
    params.get("professionalPost")
      ? "rooms"
      : params.get("application")
        ? "applications"
        : params.get("professionalView") === "my-profile"
          ? "my-profile"
          : params.get("professionalView") === "rooms"
            ? "rooms"
            : "directory",
  );
  const [data, setData] = useState<ProfessionalWorkspace>(empty);
  const [posts, setPosts] = useState<ProfessionalPost[]>([]),
    [postView, setPostView] = useState("feed");
  const [offset, setOffset] = useState(0),
    [nextPosts, setNextPosts] = useState<number | null>(null);
  const [loading, setLoading] = useState(!preview),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [form, setForm] = useState<ProfessionalDraft | null>(null);
  const [review, setReview] = useState<
    | (ProfessionalProfile & {
        details: ProfessionalDraft;
        history: {
          action: string;
          created_at: string;
          details: Record<string, string | number>;
        }[];
      })
    | null
  >(null);
  const [decision, setDecision] = useState("approve"),
    [reason, setReason] = useState(""),
    [verification, setVerification] = useState("");
  const [method, setMethod] = useState("REGISTRY"),
    [until, setUntil] = useState(""),
    [checked, setChecked] = useState(false);
  const [compose, setCompose] = useState(false),
    [postDraft, setPostDraft] = useState({
      title: "",
      body: "",
      kind: "WORKFLOW",
      acknowledgement: false,
    });
  const [commentOffset, setCommentOffset] = useState(0);
  const emptyCase = () => ({
    context: "",
    presentation: "",
    question: "",
    learning: "",
    deidentified: false,
    authorizedToDiscuss: false,
  });
  const [caseDraft, setCaseDraft] = useState(emptyCase);
  const [thread, setThread] = useState<ProfessionalThread | null>(null),
    [reply, setReply] = useState("");
  const [moderationReason, setModerationReason] = useState(""),
    [contentChecked, setContentChecked] = useState(false);
  const [reporting, setReporting] = useState(false),
    [report, setReport] = useState("");
  const [member, setMember] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    threadDialog = useRef<HTMLDialogElement>(null);
  const profileKey = useRef(crypto.randomUUID()),
    postKey = useRef(crypto.randomUUID()),
    replyKey = useRef(crypto.randomUUID());
  const flight = useRef(false),
    seq = useRef(0);
  const admin = ["ADMIN", "SUPER_ADMIN"].includes(user.role),
    superAdmin = user.role === "SUPER_ADMIN";
  const activeRoom = data.rooms.find((r) => r.id === room);
  const threadId = thread?.post.id;
  const ownProfile = data.profiles.find((p) => p.room === room);
  useUnsavedChanges(
    Boolean(
      form ||
      postDraft.title ||
      postDraft.body ||
      Object.values(caseDraft).some(Boolean) ||
      reply.trim() ||
      (review && (reason.trim() || verification.trim())),
    ),
  );
  const load = useCallback(async () => {
    if (preview) return;
    const current = ++seq.current;
    setLoading(true);
    try {
      const result = await api<ProfessionalWorkspace>(
        `community/professional/workspace?${new URLSearchParams({ room, view, offset: String(offset) })}`,
      );
      if (current === seq.current) {
        setData(result);
        if (!result.rooms.find((r) => r.id === room)?.joined) {
          setThread(null);
          setReply("");
        }
      }
      if (view === "rooms" && result.rooms.find((r) => r.id === room)?.joined) {
        const feed = await api<{
          posts: ProfessionalPost[];
          nextOffset: number | null;
        }>(
          `community/professional/posts?${new URLSearchParams({ room, view: postView, offset: String(offset) })}`,
        );
        if (current === seq.current) {
          setPosts(feed.posts);
          setNextPosts(feed.nextOffset);
        }
      } else if (current === seq.current) {
        setPosts([]);
        setNextPosts(null);
      }
    } catch (e) {
      if (current === seq.current)
        setError(
          e instanceof Error
            ? e.message
            : "Professional community could not be loaded.",
        );
    } finally {
      if (current === seq.current) setLoading(false);
    }
  }, [preview, room, view, offset, postView]);
  useEffect(() => {
    const counter = seq,
      timer = setTimeout(() => void load(), 0);
    return () => {
      clearTimeout(timer);
      counter.current++;
    };
  }, [load]);
  useEffect(() => {
    if (preview) return;
    const refresh = () => {
      if (document.visibilityState === "visible" && !flight.current)
        void load();
    };
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [load, preview]);
  useEffect(() => {
    if (form || review || compose) dialog.current?.showModal();
    else dialog.current?.close();
  }, [form, review, compose]);
  useEffect(() => {
    if (thread) threadDialog.current?.showModal();
    else threadDialog.current?.close();
  }, [thread]);
  useEffect(() => {
    const id = params.get("professionalPost");
    if (!id || preview) return;
    let active = true;
    api<ProfessionalThread>(
      `community/professional/posts/${encodeURIComponent(id)}`,
    )
      .then((r) => {
        if (active) setThread(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [params, preview]);
  const applicationId = params.get("application");
  useEffect(() => {
    if (!applicationId || !admin || preview) return;
    let active = true;
    api<{
      profile: ProfessionalProfile;
      details: ProfessionalDraft;
      history: {
        action: string;
        created_at: string;
        details: Record<string, string | number>;
      }[];
    }>(
      `community/professional/applications/${encodeURIComponent(applicationId)}`,
    )
      .then((result) => {
        if (!active) return;
        if (result.profile.user_id === user.id) {
          setView("my-profile");
          setError(
            "Another administrator must review your professional application.",
          );
          return;
        }
        setReview({
          ...result.profile,
          details: result.details,
          history: result.history,
        });
        setReason("");
        setVerification("");
        setMethod("REGISTRY");
        setChecked(false);
        setUntil("");
        setDecision(
          result.profile.status === "APPROVED"
            ? "suspend"
            : result.profile.status === "PENDING"
              ? "approve"
              : "",
        );
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [applicationId, admin, preview, user.id]);
  useEffect(() => {
    if (!threadId || preview) return;
    let active = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible" || flight.current) return;
      try {
        const result = await api<ProfessionalThread>(
          `community/professional/posts/${threadId}?commentsOffset=${commentOffset}`,
        );
        if (active) setThread(result);
      } catch (e) {
        if (!active) return;
        if (e instanceof ApiError && [403, 404].includes(e.status)) {
          setThread(null);
          setReply("");
        }
        setError(
          e instanceof Error ? e.message : "Could not refresh room access.",
        );
      }
    };
    const timer = setInterval(() => void refresh(), 15000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [threadId, preview, commentOffset]);
  async function run(work: () => Promise<void>) {
    if (flight.current || preview) return;
    flight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await work();
    } catch (e) {
      setError(
        e instanceof ApiError && e.issues.length
          ? e.issues.map((i) => `${i.label}: ${i.message}`).join(" · ")
          : e instanceof Error
            ? e.message
            : "This action could not be completed.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  async function profileDetails(profile: ProfessionalProfile, edit: boolean) {
    await run(async () => {
      const result = await api<{
        profile: ProfessionalProfile;
        details: ProfessionalDraft;
        history: {
          action: string;
          created_at: string;
          details: Record<string, string | number>;
        }[];
      }>(`community/professional/applications/${profile.id}`);
      if (edit) {
        profileKey.current = crypto.randomUUID();
        setForm({
          ...result.details,
          room: result.profile.room,
          revision: result.profile.revision,
          consent: false,
        });
      } else {
        setReview({
          ...result.profile,
          details: result.details,
          history: result.history,
        });
        setReason("");
        setVerification("");
        setMethod("REGISTRY");
        setChecked(false);
        setUntil("");
        setDecision(
          result.profile.status === "APPROVED"
            ? "suspend"
            : result.profile.status === "PENDING"
              ? "approve"
              : "",
        );
      }
    });
  }
  async function openThread(id: string) {
    setCommentOffset(0);
    await run(async () => {
      setThread(
        await api<ProfessionalThread>(`community/professional/posts/${id}`),
      );
      setReply("");
      replyKey.current = crypto.randomUUID();
      setReport("");
      setReporting(false);
      setContentChecked(false);
      setModerationReason("");
    });
  }
  async function postAction(
    action: string,
    comment?: ProfessionalThread["comments"][number],
  ) {
    if (!thread) return;
    await run(async () => {
      await api(
        `community/professional/${comment ? "comments" : "posts"}/${comment?.id ?? thread.post.id}/actions`,
        {
          action,
          revision: comment?.revision ?? thread.post.revision,
          reason: moderationReason,
          checked: contentChecked,
          ...(thread.post.kind === "CASE" || thread.post.case
            ? { deidentificationChecked: contentChecked }
            : {}),
        },
      );
      if (action === "withdraw") setThread(null);
      else
        setThread(
          await api<ProfessionalThread>(
            `community/professional/posts/${thread.post.id}?commentsOffset=${commentOffset}`,
          ),
        );
      if (["publish", "reject", "hide"].includes(action)) {
        setContentChecked(false);
        setModerationReason("");
      }
      await load();
      setMessage("Discussion updated.");
    });
  }
  const feedback = (
    <ActionFeedback
      busy={busy}
      pending="Saving your action…"
      error={error}
      message={message}
      onDismiss={() => {
        setError("");
        setMessage("");
      }}
      onRetry={() => void load()}
    />
  );
  const switchView = (v: string) => {
    setView(v);
    setOffset(0);
    setError("");
  };
  const reviewDecisions =
    review?.status === "PENDING"
      ? ["approve", "request_changes", "reject"]
      : review?.status === "APPROVED"
        ? ["suspend", "request_changes"]
        : [];
  const closeForm = () => {
    if (busy) return;
    if (
      (form ||
        postDraft.title ||
        postDraft.body ||
        Object.values(caseDraft).some(Boolean) ||
        (review && (reason.trim() || verification.trim()))) &&
      !window.confirm("Discard this unsaved draft?")
    )
      return;
    setForm(null);
    setReview(null);
    setCompose(false);
    setCaseDraft(emptyCase());
    setPostDraft({
      title: "",
      body: "",
      kind: "WORKFLOW",
      acknowledgement: false,
    });
  };
  return (
    <section className="professional-community">
      <header className="professional-heading">
        <div className="professional-mark">
          <GraduationCap size={28} />
        </div>
        <div>
          <span className="eyebrow">PROFESSIONAL CONNECTIONS</span>
          <h2>Professional community</h2>
          <p>
            Individually reviewed profiles and discussions for healthcare,
            animal health and One Health research.
          </p>
        </div>
      </header>
      {feedback}
      <nav
        className="professional-nav"
        aria-label="Professional community sections"
      >
        {[
          ["directory", "Contributors"],
          ["my-profile", "My professional access"],
          ["rooms", "Professional rooms"],
          ...(admin ? [["applications", "Credential reviews"]] : []),
          ...(superAdmin ? [["moderators", "Room moderators"]] : []),
        ].map(([key, title]) => (
          <button
            key={key}
            aria-pressed={view === key}
            onClick={() => switchView(key)}
          >
            {title}
          </button>
        ))}
      </nav>
      <div className="professional-toolbar">
        <label>
          Professional area
          <select
            value={room}
            disabled={busy}
            onChange={(e) => {
              setRoom(e.target.value);
              setOffset(0);
              setThread(null);
              setMember(false);
              setPostView("feed");
              setPosts([]);
              setNextPosts(null);
            }}
          >
            <option value="HEALTH">Healthcare</option>
            <option value="VET">Veterinary & animal health</option>
            <option value="RESEARCH">Research & One Health</option>
          </select>
        </label>
        <button
          className="button secondary"
          disabled={loading || busy || preview}
          onClick={() => void load()}
        >
          Refresh
        </button>
      </div>
      {loading && <p role="status">Loading professional community…</p>}
      {preview ? (
        <div className="professional-empty">
          <LockKeyhole />
          <h3>Reviewed access for every contributor</h3>
          <p>
            Sign in to apply, review credentials or enter a professional room.
          </p>
        </div>
      ) : view === "my-profile" ? (
        <section className="professional-panel">
          <div className="professional-section-title">
            <div>
              <h3>Your access · {activeRoom?.label ?? room}</h3>
              <p>
                Submit your own professional credentials. An administrator
                records an independent issuer or registry check before granting
                access.
              </p>
            </div>
            <button
              className="button primary"
              disabled={busy}
              onClick={() =>
                void (ownProfile
                  ? profileDetails(ownProfile, true)
                  : (() => {
                      profileKey.current = crypto.randomUUID();
                      setForm(blank(room));
                    })())
              }
            >
              <Plus size={17} />
              {ownProfile ? "Update / renew application" : "Apply for access"}
            </button>
          </div>
          {ownProfile ? (
            <>
              <span className="professional-status">
                {ownProfile.current
                  ? "Access approved"
                  : label(ownProfile.status)}
              </span>
              <h3>{ownProfile.profession}</h3>
              <p>
                {ownProfile.specialty} · {ownProfile.affiliation}
              </p>
              <p>
                Approved through {day(ownProfile.approved_until)}. Declared
                credential expiry: {day(ownProfile.credential_expires_on)}.
              </p>
              {ownProfile.review_note && (
                <p className="professional-note">
                  Review: {ownProfile.review_note}
                </p>
              )}
              <p>
                Directory visibility:{" "}
                {ownProfile.directory_consent && ownProfile.current
                  ? "Visible to signed-in members"
                  : "Not published"}
                .
              </p>
              {ownProfile.status !== "WITHDRAWN" && (
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api(
                        `community/professional/applications/${ownProfile.id}/actions`,
                        { action: "withdraw", revision: ownProfile.revision },
                      );
                      await load();
                      setMessage(
                        "Application withdrawn. Professional room access and directory visibility have ended.",
                      );
                    })
                  }
                >
                  Withdraw professional access
                </button>
              )}
            </>
          ) : (
            <div className="professional-empty">
              <ShieldCheck />
              <h3>A profile that belongs to you</h3>
              <p>
                Facility approval and staff membership do not verify an
                individual&apos;s qualifications.
              </p>
            </div>
          )}
        </section>
      ) : view === "directory" ? (
        <section className="professional-panel">
          <h3>Reviewed contributors</h3>
          <p>
            Profiles are shown only with the contributor&apos;s permission and
            current room-access approval. Contact a service provider through
            Discovery for service requests.
          </p>
          <div className="professional-cards">
            {data.directory.map((p) => (
              <article key={p.id}>
                <span className="professional-avatar">
                  {p.name
                    .split(" ")
                    .map((v) => v[0])
                    .slice(0, 2)
                    .join("")}
                </span>
                <h3>{p.name}</h3>
                <strong>{p.profession}</strong>
                <p>{p.specialty}</p>
                <p>{p.affiliation}</p>
                <p>{p.bio}</p>
                <small>{p.languages}</small>
                <span className="professional-status">
                  <CheckCircle2 size={14} /> Room access reviewed · until{" "}
                  {day(p.approved_until)}
                </span>
              </article>
            ))}
          </div>
          {!loading && !data.directory.length && (
            <div className="professional-empty">
              <Users />
              <h3>No published profiles in this area yet</h3>
              <p>
                Professionals can apply and choose whether their profile appears
                here.
              </p>
            </div>
          )}
        </section>
      ) : view === "applications" && admin ? (
        <section className="professional-panel">
          <h3>Credential review queue</h3>
          <p>
            Check the individual against the relevant issuer or register. Do not
            approve an application using business approval alone.
          </p>
          <div className="professional-review-list">
            {data.applications.map((p) => (
              <article key={p.id}>
                <div>
                  <strong>{p.name}</strong>
                  <p>
                    {p.profession} · {p.specialty}
                  </p>
                  <span className="professional-status">
                    {p.current ? "Current approval" : label(p.status)}
                  </span>
                </div>
                <button
                  className="button secondary"
                  disabled={busy || p.user_id === user.id}
                  onClick={() => void profileDetails(p, false)}
                >
                  Review credentials <ArrowRight size={15} />
                </button>
              </article>
            ))}
          </div>
          {!loading && !data.applications.length && (
            <p>No applications to review in this area.</p>
          )}
        </section>
      ) : view === "moderators" && superAdmin ? (
        <section className="professional-panel">
          <h3>Qualified room moderators</h3>
          <p>
            Assign another MFA-protected business or Admin contributor with
            current personal approval for this room. This grants room moderation
            only. Moderators must also join it; expired or changed credentials
            end their authority immediately.
          </p>
          <div className="professional-review-list">
            {data.moderators.map((p) => (
              <article key={p.id}>
                <div>
                  <strong>{p.name}</strong>
                  <p>
                    {p.profession} · {p.role} · approval through{" "}
                    {day(p.approved_until)}
                  </p>
                  <span className="professional-status">
                    {p.moderator ? "Moderator assigned" : "Not assigned"}
                  </span>
                </div>
                <button
                  className="button secondary"
                  disabled={busy || (!p.moderator && p.user_id === user.id)}
                  onClick={() =>
                    void run(async () => {
                      await api("community/professional/moderators", {
                        profileId: p.id,
                        revision: p.revision,
                        grant: !p.moderator,
                      });
                      await load();
                      setMessage(
                        p.moderator
                          ? "Moderator assignment revoked."
                          : "Moderator assigned. They must explicitly join the room before reviewing discussions.",
                      );
                    })
                  }
                >
                  {p.moderator ? "Revoke assignment" : "Assign moderator"}
                </button>
              </article>
            ))}
          </div>
          {!loading && !data.moderators.length && (
            <p>
              No MFA-protected approved contributor is eligible in this area
              yet.
            </p>
          )}
        </section>
      ) : view === "rooms" ? (
        <section className="professional-panel">
          <div className="professional-room-banner">
            <LockKeyhole size={24} />
            <div>
              <h3>{activeRoom?.label ?? room}</h3>
              <p>{activeRoom?.description}</p>
            </div>
            <span className="professional-status">
              {activeRoom?.joined ? "Joined" : "Private room"}
            </span>
          </div>
          {!activeRoom?.approved ? (
            <div className="professional-empty">
              <ShieldCheck />
              <h3>Individual approval required</h3>
              <p>
                Apply for personal professional access. Platform Admin and
                business accounts do not receive automatic room access.
              </p>
              <button
                className="button primary"
                onClick={() => switchView("my-profile")}
              >
                My professional access
              </button>
            </div>
          ) : !activeRoom.joined ? (
            <div className="professional-consent">
              <h3>Choose to join this room</h3>
              <p>
                Your name and professional identity accompany your
                contributions. This room is for workflows, research and
                professional learning. Identifiable patient or farm cases,
                documents and clinical advice requests are not supported.
              </p>
              <label className="professional-check">
                <input
                  type="checkbox"
                  checked={member}
                  onChange={(e) => setMember(e.target.checked)}
                />{" "}
                I agree to the professional discussion rules and choose to join.
              </label>
              <button
                className="button primary"
                disabled={!member || busy}
                onClick={() =>
                  void run(async () => {
                    await api(
                      `community/professional/rooms/${room}/membership`,
                      { join: true, consent: member },
                    );
                    setMember(false);
                    await load();
                    setMessage("You joined the room.");
                  })
                }
              >
                Join room
              </button>
            </div>
          ) : (
            <>
              <div className="professional-toolbar">
                <nav
                  className="professional-nav"
                  aria-label="Room feed sections"
                >
                  {[
                    ["feed", "Discussions"],
                    ["mine", "My discussions"],
                    ["saved", "Saved"],
                    ...(activeRoom.canModerate
                      ? [["moderation", "Review queue"]]
                      : []),
                  ].map(([key, name]) => (
                    <button
                      key={key}
                      aria-pressed={postView === key}
                      onClick={() => {
                        setPostView(key);
                        setOffset(0);
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </nav>
                <button
                  className="button primary"
                  disabled={busy || !activeRoom.moderationAvailable}
                  onClick={() => {
                    postKey.current = crypto.randomUUID();
                    setCompose(true);
                  }}
                >
                  <Plus size={16} /> Start a discussion
                </button>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api(
                        `community/professional/rooms/${room}/membership`,
                        { join: false, consent: false },
                      );
                      setThread(null);
                      await load();
                      setMessage(
                        "You left the room. Private room content is no longer accessible.",
                      );
                    })
                  }
                >
                  Leave room
                </button>
              </div>
              {!activeRoom.moderationAvailable && (
                <p className="notice">
                  New discussions are paused until another qualified room
                  moderator is available.
                </p>
              )}
              <div className="professional-post-list">
                {posts.map((p) => (
                  <button
                    className="professional-post-card"
                    key={p.id}
                    onClick={() => void openThread(p.id)}
                  >
                    <span className="professional-status">
                      {label(p.kind)} · {label(p.status)}
                    </span>
                    <h3>{p.title}</h3>
                    <p>
                      {p.body.slice(0, 180)}
                      {p.body.length > 180 ? "…" : ""}
                    </p>
                    <small>
                      {p.author_name} · {stamp(p.created_at)} EAT · {p.comments}{" "}
                      replies
                    </small>
                  </button>
                ))}
              </div>
              {!loading && !posts.length && (
                <div className="professional-empty">
                  <MessageCircle />
                  <h3>No discussions in this view</h3>
                  <p>
                    Contributions are reviewed before room members can see them.
                  </p>
                </div>
              )}
            </>
          )}
        </section>
      ) : null}
      {!preview && ["directory", "applications", "rooms"].includes(view) && (
        <div className="button-row">
          <button
            className="button secondary"
            disabled={busy || loading || offset === 0}
            onClick={() => setOffset((v) => Math.max(0, v - 20))}
          >
            Previous
          </button>
          <button
            className="button secondary"
            disabled={
              busy ||
              loading ||
              (view === "rooms" ? nextPosts : data.nextOffset) === null
            }
            onClick={() =>
              setOffset((view === "rooms" ? nextPosts : data.nextOffset)!)
            }
          >
            Next
          </button>
        </div>
      )}
      <dialog
        ref={dialog}
        className="professional-dialog"
        onCancel={(e) => {
          e.preventDefault();
          closeForm();
        }}
      >
        <button
          className="professional-close icon-button"
          aria-label="Close professional form"
          disabled={busy}
          onClick={closeForm}
        >
          <X size={19} />
        </button>
        {feedback}
        {form ? (
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void run(async () => {
                await api("community/professional/applications", {
                  ...form,
                  requestKey: profileKey.current,
                });
                profileKey.current = crypto.randomUUID();
                setForm(null);
                await load();
                setMessage(
                  "Application submitted. Follow its review under My professional access.",
                );
              });
            }}
          >
            <h2>Personal professional access</h2>
            <p>
              Share a current credential or institutional reference that a
              reviewer can independently verify. Do not upload identity
              documents or medical records.
            </p>

            <fieldset disabled={busy}>
              <div className="professional-form-grid">
                {(
                  [
                    ["profession", "Profession", 100],
                    ["specialty", "Specialty / field", 150],
                    ["affiliation", "Affiliation / institution", 150],
                    ["languages", "Languages", 150],
                    ["issuer", "Credential issuer / institution", 150],
                    [
                      "credentialNumber",
                      "Registration / professional reference",
                      150,
                    ],
                  ] as const
                ).map(([key, title, max]) => (
                  <label key={key}>
                    {title}
                    <input
                      required
                      maxLength={max}
                      minLength={2}
                      value={form[key]}
                      onChange={(e) =>
                        setForm({ ...form, [key]: e.target.value })
                      }
                    />
                  </label>
                ))}
                <label>
                  Credential / reference valid through
                  <input
                    required
                    type="date"
                    value={form.credentialExpiresOn}
                    onChange={(e) =>
                      setForm({ ...form, credentialExpiresOn: e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Verification reference
                <textarea
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={3}
                  value={form.evidenceReference}
                  onChange={(e) =>
                    setForm({ ...form, evidenceReference: e.target.value })
                  }
                  placeholder="Official register reference or issuer confirmation details. Visible only to you and credential reviewers."
                />
              </label>
              <label>
                Professional introduction
                <textarea
                  required
                  minLength={10}
                  maxLength={600}
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                />
              </label>
              <label className="professional-check">
                <input
                  type="checkbox"
                  checked={form.directoryConsent}
                  onChange={(e) =>
                    setForm({ ...form, directoryConsent: e.target.checked })
                  }
                />{" "}
                Show my name, profession, field, affiliation, languages and
                introduction to signed-in members while approved.
              </label>
              <label className="professional-check">
                <input
                  type="checkbox"
                  required
                  checked={form.consent}
                  onChange={(e) =>
                    setForm({ ...form, consent: e.target.checked })
                  }
                />{" "}
                These are my credentials. I authorize their verification for
                professional community access and understand the room rules.
              </label>
              <p className="small-muted">
                Changes replace current access with a new review. Existing room
                membership and moderator authority must be renewed after
                approval.
              </p>
              <button className="button primary">Submit for review</button>
            </fieldset>
          </form>
        ) : review ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await api(
                  `community/professional/applications/${review.id}/actions`,
                  {
                    action: decision,
                    revision: review.revision,
                    reason,
                    verificationMethod: method,
                    verificationReference: verification,
                    approvedUntil: until || null,
                    checked,
                  },
                );
                setReview(null);
                await load();
                setMessage("Professional credential review recorded.");
              });
            }}
          >
            <h2>Review · {review.name}</h2>
            <p>
              {review.profession} · {review.specialty} · {review.affiliation}
            </p>
            <dl className="professional-evidence">
              <dt>Professional room</dt>
              <dd>
                {data.rooms.find((r) => r.id === review.room)?.label ??
                  review.room}
              </dd>
              <dt>Languages</dt>
              <dd>{review.languages}</dd>
              <dt>Public introduction</dt>
              <dd className="professional-note">{review.bio}</dd>
              <dt>Directory preference</dt>
              <dd>
                {review.directory_consent
                  ? "Publish while approved"
                  : "Keep profile out of the directory"}
              </dd>
              <dt>Private credential issuer</dt>
              <dd>{review.details.issuer}</dd>
              <dt>Credential reference</dt>
              <dd>{review.details.credentialNumber}</dd>
              <dt>Declared valid through</dt>
              <dd>{day(review.details.credentialExpiresOn)}</dd>
              <dt>Applicant&apos;s verification reference</dt>
              <dd className="professional-note">
                {review.details.evidenceReference}
              </dd>
            </dl>
            <p className="small-muted">
              Reviewers must check the relevant authority&apos;s current record.
              Applicant text is not an independent verification.
            </p>
            <p>
              <a
                href="https://registers.kmpdc.go.ke/"
                target="_blank"
                rel="noopener noreferrer"
              >
                KMPDC registers
              </a>{" "}
              ·{" "}
              <a
                href="https://www.kenyavetboard.or.ke/verify"
                target="_blank"
                rel="noopener noreferrer"
              >
                KVB verification
              </a>
            </p>
            <details>
              <summary>Application and review history</summary>
              {review.history?.map((h, index) => (
                <article className="professional-comment" key={index}>
                  <strong>{label(h.action)}</strong>
                  <small> · {stamp(h.created_at)} EAT</small>
                  {h.details.reason && <p>{h.details.reason}</p>}
                  {h.details.reference && (
                    <p>Check reference: {h.details.reference}</p>
                  )}
                </article>
              ))}
            </details>
            <fieldset disabled={busy}>
              <label>
                Decision
                <select
                  value={decision}
                  onChange={(e) => setDecision(e.target.value)}
                >
                  {reviewDecisions.length === 0 && (
                    <option value="">A new application is required</option>
                  )}
                  {reviewDecisions.map((s) => (
                    <option value={s} key={s}>
                      {label(s)}
                    </option>
                  ))}
                </select>
              </label>
              {decision === "approve" && (
                <>
                  <label>
                    Independent verification method
                    <select
                      value={method}
                      onChange={(e) => setMethod(e.target.value)}
                    >
                      <option value="REGISTRY">Official register</option>
                      <option value="ISSUER">Issuer confirmation</option>
                      {review.room === "RESEARCH" && (
                        <option value="INSTITUTION">
                          Institutional confirmation (research)
                        </option>
                      )}
                    </select>
                  </label>
                  <label>
                    Verification evidence / check reference
                    <textarea
                      required
                      minLength={10}
                      maxLength={1000}
                      rows={3}
                      value={verification}
                      onChange={(e) => setVerification(e.target.value)}
                    />
                  </label>
                  <label>
                    Approve access through
                    <input
                      required
                      type="date"
                      max={review.details.credentialExpiresOn}
                      value={until}
                      onChange={(e) => setUntil(e.target.value)}
                    />
                  </label>
                  <label className="professional-check">
                    <input
                      type="checkbox"
                      required
                      checked={checked}
                      onChange={(e) => setChecked(e.target.checked)}
                    />{" "}
                    I independently checked the identity, credential status,
                    room scope and the profile details shown above.
                  </label>
                </>
              )}
              <label>
                Reason for applicant
                <textarea
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <button
                className="button primary"
                disabled={!reviewDecisions.length}
              >
                Record decision
              </button>
            </fieldset>
          </form>
        ) : compose ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await api("community/professional/posts", {
                  ...postDraft,
                  ...(postDraft.kind === "CASE" ? { case: caseDraft } : {}),
                  room,
                  requestKey: postKey.current,
                });
                postKey.current = crypto.randomUUID();
                setCaseDraft(emptyCase());
                setPostDraft({
                  title: "",
                  body: "",
                  kind: "WORKFLOW",
                  acknowledgement: false,
                });
                setCompose(false);
                setPostView("mine");
                await load();
                setMessage(
                  "Discussion submitted for qualified room moderation.",
                );
              });
            }}
          >
            <h2>Start a professional discussion</h2>
            <p>
              Share a workflow, research question or learning resource. This
              room does not accept identifiable patient/farm cases or private
              records.
            </p>
            <fieldset disabled={busy}>
              <label>
                Discussion type
                <select
                  value={postDraft.kind}
                  onChange={(e) =>
                    setPostDraft({ ...postDraft, kind: e.target.value })
                  }
                >
                  <option value="WORKFLOW">Professional workflow</option>
                  <option value="RESEARCH">Research & evidence</option>
                  <option value="LEARNING">Professional learning</option>
                  {data.features?.peerCases &&
                    ["HEALTH", "VET"].includes(room) &&
                    user.role !== "USER" && (
                      <option value="CASE">
                        Deidentified peer-learning case
                      </option>
                    )}
                </select>
              </label>
              <label>
                Title
                <input
                  required
                  minLength={5}
                  maxLength={160}
                  value={postDraft.title}
                  onChange={(e) =>
                    setPostDraft({ ...postDraft, title: e.target.value })
                  }
                />
              </label>
              {postDraft.kind === "CASE" && (
                <section className="pw-panel">
                  <h3>Structured peer-learning case</h3>
                  <p>
                    Use generalized learning material without names, contact
                    details, exact dates, record identifiers or attachments. A
                    qualified independent moderator must check the scope before
                    publication.
                  </p>
                  {(
                    ["context", "presentation", "question", "learning"] as const
                  ).map((field) => (
                    <label key={field}>
                      {field[0].toUpperCase() + field.slice(1)}
                      <textarea
                        rows={3}
                        required={field !== "learning"}
                        minLength={field !== "learning" ? 10 : undefined}
                        maxLength={field === "presentation" ? 1500 : 1000}
                        value={caseDraft[field]}
                        onChange={(e) =>
                          setCaseDraft({
                            ...caseDraft,
                            [field]: e.target.value,
                          })
                        }
                      />
                    </label>
                  ))}
                  <label className="professional-check">
                    <input
                      type="checkbox"
                      required
                      checked={caseDraft.deidentified}
                      onChange={(e) =>
                        setCaseDraft({
                          ...caseDraft,
                          deidentified: e.target.checked,
                        })
                      }
                    />
                    I removed identifying information from every field and the
                    summary.
                  </label>
                  <label className="professional-check">
                    <input
                      type="checkbox"
                      required
                      checked={caseDraft.authorizedToDiscuss}
                      onChange={(e) =>
                        setCaseDraft({
                          ...caseDraft,
                          authorizedToDiscuss: e.target.checked,
                        })
                      }
                    />
                    I am authorized to discuss this deidentified material for
                    professional learning.
                  </label>
                </section>
              )}
              <label>
                Discussion
                <textarea
                  required
                  minLength={10}
                  maxLength={3000}
                  rows={7}
                  value={postDraft.body}
                  onChange={(e) =>
                    setPostDraft({ ...postDraft, body: e.target.value })
                  }
                />
              </label>
              <label className="professional-check">
                <input
                  type="checkbox"
                  required
                  checked={postDraft.acknowledgement}
                  onChange={(e) =>
                    setPostDraft({
                      ...postDraft,
                      acknowledgement: e.target.checked,
                    })
                  }
                />{" "}
                This contains no identifying patient/farm details, private
                records or requests for clinical treatment advice.
              </label>
              <button className="button primary">Submit for review</button>
            </fieldset>
          </form>
        ) : null}
      </dialog>
      <dialog
        ref={threadDialog}
        className="professional-dialog professional-thread"
        onCancel={(e) => {
          if (
            busy ||
            (reply.trim() && !window.confirm("Discard your unsent reply?"))
          )
            e.preventDefault();
          else {
            setThread(null);
            setReply("");
          }
        }}
      >
        <button
          className="professional-close icon-button"
          aria-label="Close professional discussion"
          disabled={busy}
          onClick={() => {
            if (!reply.trim() || window.confirm("Discard your unsent reply?")) {
              setThread(null);
              setReply("");
            }
          }}
        >
          <X size={19} />
        </button>
        {feedback}
        {thread && (
          <>
            <span className="professional-status">
              {label(thread.post.status)} · {label(thread.post.kind)}
            </span>
            <h2>{thread.post.title}</h2>
            <small>
              {thread.post.author_name} · {stamp(thread.post.created_at)} EAT
            </small>
            <p className="professional-note">{thread.post.body}</p>
            {thread.post.case && (
              <section className="pw-panel">
                {(
                  ["context", "presentation", "question", "learning"] as const
                ).map((field) =>
                  thread.post.case?.[field] ? (
                    <article key={field}>
                      <h3>{field[0].toUpperCase() + field.slice(1)}</h3>
                      <p>{thread.post.case[field]}</p>
                    </article>
                  ) : null,
                )}
              </section>
            )}
            {thread.post.review_note && (
              <p className="notice">Review: {thread.post.review_note}</p>
            )}
            <div className="button-row">
              {thread.post.status === "PUBLISHED" && (
                <>
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() =>
                      void postAction(thread.post.saved ? "unsave" : "save")
                    }
                  >
                    {thread.post.saved ? "Unsave" : "Save discussion"}
                  </button>
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() =>
                      void postAction(thread.post.liked ? "unlike" : "like")
                    }
                  >
                    {thread.post.liked ? "Remove reaction" : "Appreciate"} ·{" "}
                    {thread.post.likes}
                  </button>
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => setReporting(!reporting)}
                  >
                    Report
                  </button>
                </>
              )}
              {thread.post.author_id === user.id && (
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => void postAction("withdraw")}
                >
                  Withdraw discussion
                </button>
              )}
            </div>
            {reporting && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    await api(
                      `community/professional/posts/${thread.post.id}/reports`,
                      { reason: report },
                    );
                    setReport("");
                    setReporting(false);
                    setMessage("Report sent to qualified room moderators.");
                  });
                }}
              >
                <label>
                  Reason for reporting
                  <textarea
                    required
                    minLength={10}
                    maxLength={1000}
                    value={report}
                    onChange={(e) => setReport(e.target.value)}
                  />
                </label>
                <button className="button primary" disabled={busy}>
                  Submit report
                </button>
              </form>
            )}
            {activeRoom?.canModerate && (
              <section className="professional-consent">
                <h3>Room moderation</h3>
                {thread.reports.map((r) => (
                  <p className="professional-note" key={r.id}>
                    Report: {r.reason}
                  </p>
                ))}
                <label>
                  Review reason
                  <textarea
                    minLength={10}
                    maxLength={1000}
                    value={moderationReason}
                    onChange={(e) => setModerationReason(e.target.value)}
                  />
                </label>
                <label className="professional-check">
                  <input
                    type="checkbox"
                    checked={contentChecked}
                    onChange={(e) => setContentChecked(e.target.checked)}
                  />{" "}
                  I checked that the contribution follows the room scope and
                  contains no identifying case details.
                </label>
                {thread.post.author_id !== user.id && (
                  <div className="button-row">
                    {["publish", "reject", "hide"].map((s) => (
                      <button
                        key={s}
                        className={`button ${s === "publish" ? "primary" : "secondary"}`}
                        disabled={
                          busy ||
                          moderationReason.trim().length < 10 ||
                          (s === "publish" && !contentChecked)
                        }
                        onClick={() => void postAction(s)}
                      >
                        {label(s)}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}
            <h3>Replies</h3>
            {thread.comments.map((c) => (
              <article className="professional-comment" key={c.id}>
                <strong>{c.author_name}</strong>
                <span className="professional-status">{label(c.status)}</span>
                <p className="professional-note">{c.body}</p>
                {activeRoom?.canModerate && c.author_id !== user.id && (
                  <div className="button-row">
                    {["publish", "reject", "hide"].map((s) => (
                      <button
                        key={s}
                        className="button secondary"
                        disabled={
                          busy ||
                          moderationReason.trim().length < 10 ||
                          (s === "publish" && !contentChecked)
                        }
                        onClick={() => void postAction(s, c)}
                      >
                        {label(s)} reply
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}
            <div className="button-row">
              <button
                className="button secondary"
                disabled={busy || commentOffset === 0}
                onClick={() =>
                  void run(async () => {
                    const offset = Math.max(0, commentOffset - 20);
                    const page = await api<
                      Pick<ProfessionalThread, "comments" | "nextCommentOffset">
                    >(
                      `community/professional/posts/${thread.post.id}/comments?offset=${offset}`,
                    );
                    setCommentOffset(offset);
                    setThread({ ...thread, ...page });
                  })
                }
              >
                Previous replies
              </button>
              <button
                className="button secondary"
                disabled={busy || thread.nextCommentOffset == null}
                onClick={() =>
                  void run(async () => {
                    const offset = thread.nextCommentOffset!;
                    const page = await api<
                      Pick<ProfessionalThread, "comments" | "nextCommentOffset">
                    >(
                      `community/professional/posts/${thread.post.id}/comments?offset=${offset}`,
                    );
                    setCommentOffset(offset);
                    setThread({ ...thread, ...page });
                  })
                }
              >
                Next replies
              </button>
            </div>
            {thread.post.status === "PUBLISHED" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    await api(
                      `community/professional/posts/${thread.post.id}/comments`,
                      {
                        body: reply,
                        requestKey: replyKey.current,
                        acknowledgement: true,
                      },
                    );
                    replyKey.current = crypto.randomUUID();
                    setReply("");
                    setThread(
                      await api<ProfessionalThread>(
                        `community/professional/posts/${thread.post.id}?commentsOffset=${commentOffset}`,
                      ),
                    );
                    setMessage("Reply submitted for room review.");
                  });
                }}
              >
                <label>
                  Your reply
                  <textarea
                    required
                    minLength={2}
                    maxLength={1500}
                    rows={3}
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                  />
                </label>
                <p className="small-muted">
                  The same professional room rules apply. Replies are reviewed
                  before publication.
                </p>
                <button className="button primary" disabled={busy}>
                  Submit reply
                </button>
              </form>
            )}
          </>
        )}
      </dialog>
    </section>
  );
}
