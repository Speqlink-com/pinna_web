"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  lazy,
  Suspense,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bookmark,
  Heart,
  MessageCircle,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";
import { ActionFeedback } from "./action-feedback";
import { KenyaLocationFields, type Area } from "./kenya-location-fields";
import { OversightWorkspace } from "./oversight-workspace";
import { PreviewModule } from "./provider-workbench";
const ProfessionalCommunity = lazy(() =>
  import("./professional-community").then((m) => ({
    default: m.ProfessionalCommunity,
  })),
);
const CommunityResources = lazy(() =>
  import("./community-resources").then((m) => ({
    default: m.CommunityResources,
  })),
);
type Topic = { id: string; area: string; label: string };
type Group = {
  id: string;
  name: string;
  description: string;
  area: string;
  county: string;
  status: string;
  joined: boolean;
  owner_id: string;
  revision: number;
};
type Post = {
  id: string;
  title: string;
  body: string;
  kind: string;
  area: string;
  topic: string;
  author_id: string;
  author_name: string;
  status: string;
  revision: number;
  saved: boolean;
  liked: boolean;
  likes: number;
  comments: number;
  created_at: string;
  group_id: string | null;
  review_note: string;
  reports?: { id: string; reason: string }[];
};
type Comment = {
  id: string;
  body: string;
  author_id: string;
  author_name: string;
  status: string;
  revision: number;
};
type Draft = { title: string; body: string; topic: string; kind: string };
const blank: Draft = {
  title: "",
  body: "",
  topic: "general",
  kind: "QUESTION",
};
const tabs = [
  ["feed", "Community feed"],
  ["mine", "My posts"],
  ["saved", "Saved posts"],
  ["groups", "Local groups"],
  ["professionals", "Professional community"],
  ["events", "Learn & events"],
  ["exchange", "Give & exchange"],
  ["blocked", "Blocked members"],
  ["help", "Get help"],
  ["guidelines", "Guidelines"],
] as const;
export function CommunityWorkspace({
  user,
  preview = false,
}: {
  user: User;
  preview?: boolean;
}) {
  const searchParams = useSearchParams();
  const requestedPost = searchParams.get("post");
  const [blocked, setBlocked] = useState<{ id: string; name: string }[]>([]);
  const admin = ["ADMIN", "SUPER_ADMIN"].includes(user.role);
  const [topics, setTopics] = useState<Topic[]>([]),
    [groups, setGroups] = useState<Group[]>([]),
    [posts, setPosts] = useState<Post[]>([]),
    [view, setView] = useState(
      searchParams.get("resource")
        ? searchParams.get("resourceKind") === "DONATION"
          ? "exchange"
          : "events"
        : searchParams.get("professional") ||
            searchParams.get("professionalPost") ||
            searchParams.get("application")
          ? "professionals"
          : admin
            ? "moderation"
            : "feed",
    ),
    [area, setArea] = useState(""),
    [topic, setTopic] = useState(""),
    [query, setQuery] = useState(""),
    [group, setGroup] = useState(""),
    [page, setPage] = useState(0),
    [more, setMore] = useState(false),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [composer, setComposer] = useState(false),
    [draft, setDraft] = useState<Draft>(blank),
    [edit, setEdit] = useState<Post | null>(null),
    [thread, setThread] = useState<Post | null>(null),
    [comments, setComments] = useState<Comment[]>([]),
    [comment, setComment] = useState(""),
    [review, setReview] = useState<{
      kind: "post" | "comment" | "group";
      id: string;
      revision: number;
      action: string;
    } | null>(null),
    [reason, setReason] = useState(""),
    [groupDraft, setGroupDraft] = useState({
      name: "",
      description: "",
      area: "HEALTHCARE",
      county: "",
    }),
    [location, setLocation] = useState<Area>({});
  const submissionKey = useRef(crypto.randomUUID()),
    replyKey = useRef(crypto.randomUUID());
  const resourceDirty = useRef(false);
  const resourceDirtyChange = useCallback((dirty: boolean) => {
    resourceDirty.current = dirty;
  }, []);
  const flight = useRef(false),
    sequence = useRef(0),
    dialog = useRef<HTMLDialogElement>(null);
  const load = useCallback(async () => {
    if (preview || ["professionals", "events", "exchange", "insights"].includes(view)) {
      setLoading(false);
      return;
    }
    const seq = ++sequence.current;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        view,
        area,
        topic,
        q: query,
        groupId: group,
        offset: String(page * 20),
      });
      const r = await api<{ posts: Post[]; nextOffset: number | null }>(
        `community/posts?${params}`,
      );
      if (seq === sequence.current) {
        setPosts(r.posts);
        setMore(r.nextOffset !== null);
        setError("");
      }
    } catch (e) {
      if (seq === sequence.current)
        setError(e instanceof Error ? e.message : "Community is unavailable.");
    } finally {
      if (seq === sequence.current) setLoading(false);
    }
  }, [preview, view, area, topic, query, group, page]);
  const loadGroups = useCallback(async () => {
    if (!preview)
      setGroups((await api<{ groups: Group[] }>("community/groups")).groups);
  }, [preview]);
  useEffect(() => {
    if (preview) return;
    let active = true;
    api<{ topics: Topic[] }>("community/config")
      .then((r) => {
        if (active) setTopics(r.topics);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [preview]);
  useEffect(() => {
    if (preview || view !== "blocked") return;
    let active = true;
    api<{ members: { id: string; name: string }[] }>("community/blocks")
      .then((r) => {
        if (active) setBlocked(r.members);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [view, preview]);
  useEffect(() => {
    if (preview || !requestedPost) return;
    let active = true;
    Promise.all([
      api<{ post: Post }>(
        `community/posts/${encodeURIComponent(requestedPost)}`,
      ),
      api<{ comments: Comment[] }>(
        `community/posts/${encodeURIComponent(requestedPost)}/comments`,
      ),
    ])
      .then(([p, c]) => {
        if (active) {
          setThread(p.post);
          setComments(c.comments);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [requestedPost, preview]);
  const invalidate = useCallback(() => {
    sequence.current++;
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => {
      clearTimeout(timer);
      invalidate();
    };
  }, [load, invalidate]);
  useEffect(() => {
    void Promise.resolve()
      .then(loadGroups)
      .catch((e) => setError(e.message));
  }, [loadGroups]);
  useEffect(() => {
    if (composer || thread || review) {
      dialog.current?.showModal();
    } else dialog.current?.close();
  }, [composer, thread, review]);
  async function run(work: () => Promise<string>) {
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setMessage(await work());
      await Promise.all([load(), loadGroups()]);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not save this change. Your entries are retained.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  function navigate(next: string) {
    if (
      resourceDirty.current &&
      !window.confirm("Discard the unsaved Community changes?")
    )
      return;
    resourceDirty.current = false;
    setView(next);
    setPage(0);
    setThread(null);
    setError("");
  }
  function start(p?: Post) {
    submissionKey.current = crypto.randomUUID();
    setEdit(p ?? null);
    setDraft(
      p
        ? { title: p.title, body: p.body, topic: p.topic, kind: p.kind }
        : {
            ...blank,
            topic:
              topic ||
              topics.find((t) => !area || t.area === area)?.id ||
              "general",
          },
    );
    setComposer(true);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    await run(async () => {
      await api(edit ? `community/posts/${edit.id}/edit` : "community/posts", {
        ...draft,
        ...(edit
          ? { revision: edit.revision }
          : { requestKey: submissionKey.current, groupId: group || null }),
      });
      setComposer(false);
      setDraft(blank);
      return "Submitted for moderation. You can follow its progress in My posts.";
    });
  }
  async function open(p: Post) {
    setComment("");
    replyKey.current = crypto.randomUUID();
    setError("");
    setThread(p);
    setComments([]);
    try {
      setComments(
        (await api<{ comments: Comment[] }>(`community/posts/${p.id}/comments`))
          .comments,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load replies.");
    }
  }
  function close() {
    if (busy) return;
    if (
      ((composer && (draft.title.trim() || draft.body.trim())) ||
        (thread && comment.trim())) &&
      !window.confirm("Discard the unsaved draft?")
    )
      return;
    setComposer(false);
    setThread(null);
    setReview(null);
    setReason("");
  }
  const label = (id: string) => topics.find((t) => t.id === id)?.label ?? id;
  return (
    <div className="community-workspace">
      <header className="community-heading">
        <div>
          <span className="desk-eyebrow">CONNECT & SHARE</span>
          <h1>
            Community<span>.</span>
          </h1>
          <p>
            Discover ideas, share experiences and connect around what matters to
            you.
          </p>
        </div>
        {!["professionals", "events", "exchange"].includes(view) && (
          <button
            className="button primary"
            disabled={preview}
            onClick={() => start()}
          >
            <Plus size={18} /> Start a conversation
          </button>
        )}
      </header>
      <ActionFeedback
        busy={busy}
        pending="Saving your change…"
        error={error}
        message={message}
        onDismiss={() => {
          setError("");
          setMessage("");
        }}
      />
      {!["professionals", "events", "exchange"].includes(view) && (
        <div className="community-entry-cards">
          {[
            ["HEALTHCARE", "Healthcare", "Care, wellbeing and access"],
            [
              "AGRICULTURE",
              "Agriculture",
              "Farming, livestock and the environment",
            ],
            [
              "PARENTS",
              "Parents & caregivers",
              "Questions and shared experiences",
            ],
          ].map(([id, name, detail]) => (
            <button
              key={id}
              aria-pressed={
                id === "PARENTS"
                  ? topic === "parenting"
                  : area === id && topic !== "parenting"
              }
              onClick={() => {
                setArea(id === "PARENTS" ? "HEALTHCARE" : id);
                setTopic(id === "PARENTS" ? "parenting" : "");
                setGroup("");
                navigate("feed");
              }}
            >
              <span>
                {id === "AGRICULTURE" ? "02" : id === "PARENTS" ? "03" : "01"}
              </span>
              <strong>{name}</strong>
              <small>{detail}</small>
            </button>
          ))}
        </div>
      )}
      <nav className="community-tabs" aria-label="Community sections">
        {[
          ...tabs,
          ...(admin ? ([["moderation", "Moderation"],["insights","Community themes"]] as const) : []),
        ].map(([id, name]) => (
          <button
            key={id}
            aria-pressed={view === id}
            onClick={() => navigate(id)}
          >
            {name}
          </button>
        ))}
      </nav>
      {view==="insights"&&admin?(preview?<PreviewModule title="Community themes" description="Public themes require at least five distinct contributors; private groups, rooms and cases are excluded." columns={["Community","Topic","Posts","Contributors"]} />:<OversightWorkspace user={user} section="insights" />):["events", "exchange"].includes(view) ? (
        <Suspense fallback={<p role="status">Loading community resources…</p>}>
          <CommunityResources
            key={view}
            user={user}
            kind={view === "events" ? "EVENT" : "DONATION"}
            preview={preview}
            onDirtyChange={resourceDirtyChange}
          />
        </Suspense>
      ) : view === "professionals" ? (
        <Suspense
          fallback={<p role="status">Loading professional community…</p>}
        >
          <ProfessionalCommunity user={user} preview={preview} />
        </Suspense>
      ) : view === "help" ? (
        <section className="panel community-help">
          <h2>Find the right connection</h2>
          <div>
            {[
              ["", "Find services"],
              ["requests", "Requests & appointments"],
              ["messages", "Messages"],
              ["reminders", "Reminders"],
            ].map(([path, name]) => (
              <Link key={path} href={`/dashboard/${path}`}>
                {name} →
              </Link>
            ))}
          </div>
        </section>
      ) : view === "guidelines" ? (
        <section className="panel community-guidelines">
          <h2>A helpful, respectful community</h2>
          <p>
            Share practical questions and experiences. Protect your own and
            other people’s privacy. Keep medical records, identification
            documents and private contact details out of public posts.
          </p>
          <p>
            Posts and replies are reviewed before publication. Report harmful
            content and block members you do not want to interact with. Source
            links support discussion; they do not establish professional
            credentials.
          </p>
          <p>
            For an individual service enquiry, use the provider’s private
            Messages or Request service action.
          </p>
        </section>
      ) : view === "blocked" ? (
        <section className="panel community-guidelines">
          <h2>Blocked members</h2>
          {blocked.length ? (
            blocked.map((member) => (
              <article className="community-group" key={member.id}>
                <strong>{member.name}</strong>
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api("community/blocks", {
                        userId: member.id,
                        blocked: false,
                      });
                      setBlocked((old) =>
                        old.filter((m) => m.id !== member.id),
                      );
                      return "Member unblocked.";
                    })
                  }
                >
                  Unblock
                </button>
              </article>
            ))
          ) : (
            <p>You have not blocked any members.</p>
          )}
        </section>
      ) : view === "groups" ? (
        <div className="community-group-layout">
          <section className="panel">
            <h2>Local groups</h2>
            {groups.length ? (
              groups.map((g) => (
                <article key={g.id} className="community-group">
                  <h3>{g.name}</h3>
                  <p>{g.description}</p>
                  <small>
                    {g.county || "Across Kenya"} · {g.status.toLowerCase()}
                  </small>
                  <div>
                    {g.status === "PUBLISHED" ? (
                      <>
                        <button
                          className="button secondary"
                          disabled={busy || preview}
                          onClick={() =>
                            void run(async () => {
                              await api(`community/groups/${g.id}/membership`, {
                                join: !g.joined,
                              });
                              return g.joined
                                ? "Left the group."
                                : "Joined the group.";
                            })
                          }
                        >
                          {g.joined ? "Leave" : "Join"}
                        </button>
                        {g.joined && (
                          <button
                            className="button primary"
                            onClick={() => {
                              setGroup(g.id);
                              setArea(g.area);
                              setTopic("");
                              navigate("feed");
                            }}
                          >
                            Open group
                          </button>
                        )}
                      </>
                    ) : admin && g.owner_id !== user.id ? (
                      <button
                        className="button secondary"
                        onClick={() =>
                          setReview({
                            kind: "group",
                            id: g.id,
                            revision: g.revision,
                            action: "publish",
                          })
                        }
                      >
                        Review group
                      </button>
                    ) : null}
                  </div>
                </article>
              ))
            ) : (
              <p>No groups yet. Propose one for your community.</p>
            )}
          </section>
          <form
            className="panel community-form"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await api("community/groups", groupDraft);
                setGroupDraft({
                  name: "",
                  description: "",
                  area: "HEALTHCARE",
                  county: "",
                });
                return "Group submitted for moderation.";
              });
            }}
          >
            <h2>Propose a group</h2>
            <label>
              Name
              <input
                required
                minLength={3}
                maxLength={100}
                value={groupDraft.name}
                onChange={(e) =>
                  setGroupDraft({ ...groupDraft, name: e.target.value })
                }
              />
            </label>
            <label>
              About this group
              <textarea
                required
                minLength={10}
                maxLength={1000}
                value={groupDraft.description}
                onChange={(e) =>
                  setGroupDraft({ ...groupDraft, description: e.target.value })
                }
              />
            </label>
            <label>
              Community
              <select
                value={groupDraft.area}
                onChange={(e) =>
                  setGroupDraft({ ...groupDraft, area: e.target.value })
                }
              >
                <option value="HEALTHCARE">Healthcare</option>
                <option value="AGRICULTURE">Agriculture</option>
              </select>
            </label>
            <KenyaLocationFields
              countyOnly
              search
              value={location}
              onChange={(v, county) => {
                setLocation(v);
                setGroupDraft({ ...groupDraft, county });
              }}
            />
            <button className="button primary" disabled={busy || preview}>
              Submit group
            </button>
          </form>
        </div>
      ) : (
        <section className="community-feed">
          <div className="community-search">
            <label>
              <Search size={18} />
              <input
                type="search"
                aria-label="Search community posts"
                placeholder="Search conversations…"
                maxLength={150}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </label>
            <select
              aria-label="Community topic"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All topics</option>
              {topics
                .filter((t) => !area || t.area === area)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
            </select>
            {(area || group || topic) && (
              <button
                className="text-link"
                onClick={() => {
                  setGroup("");
                  setArea("");
                  setTopic("");
                  setPage(0);
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          {group && (
            <p className="notice">
              <Users size={16} /> {groups.find((g) => g.id === group)?.name} ·
              Members only
            </p>
          )}
          {loading ? (
            <p role="status">Loading conversations…</p>
          ) : !posts.length ? (
            <div className="empty-state">
              <MessageCircle size={32} />
              <h2>
                {view === "moderation"
                  ? "No posts awaiting review"
                  : "Make the first connection"}
              </h2>
              <p>
                {view === "mine"
                  ? "Your drafts and review progress will appear here."
                  : "Choose a topic or start a conversation."}
              </p>
            </div>
          ) : (
            posts.map((p) => (
              <article key={p.id} className="community-post">
                <header>
                  <span className="avatar">{p.author_name.slice(0, 1)}</span>
                  <div>
                    <strong>{p.author_name}</strong>
                    <small>
                      {label(p.topic)} ·{" "}
                      {new Date(p.created_at).toLocaleDateString("en-KE")}
                    </small>
                  </div>
                  <span className="community-state">
                    {p.status !== "PUBLISHED"
                      ? p.status.toLowerCase()
                      : p.kind.toLowerCase().replaceAll("_", " ")}
                  </span>
                </header>
                <h2>{p.title}</h2>
                <p className="community-body">{p.body}</p>
                {admin &&
                  p.reports?.map((r) => (
                    <p className="notice" key={r.id}>
                      Reported: {r.reason}
                    </p>
                  ))}
                {p.review_note && p.author_id === user.id && (
                  <p className="notice">Review note: {p.review_note}</p>
                )}
                <footer>
                  <button
                    className="text-link"
                    disabled={busy || p.status !== "PUBLISHED"}
                    onClick={() =>
                      void run(async () => {
                        await api(`community/posts/${p.id}/actions`, {
                          action: p.liked ? "unlike" : "like",
                          revision: p.revision,
                        });
                        return "Reaction updated.";
                      })
                    }
                  >
                    <Heart size={17} fill={p.liked ? "currentColor" : "none"} />
                    {p.likes}
                  </button>
                  <button className="text-link" onClick={() => void open(p)}>
                    <MessageCircle size={17} />
                    {p.comments} replies
                  </button>
                  <button
                    className="text-link"
                    disabled={busy || p.status !== "PUBLISHED"}
                    onClick={() =>
                      void run(async () => {
                        await api(`community/posts/${p.id}/actions`, {
                          action: p.saved ? "unsave" : "save",
                          revision: p.revision,
                        });
                        return p.saved
                          ? "Post removed from saved."
                          : "Post saved.";
                      })
                    }
                  >
                    <Bookmark
                      size={17}
                      fill={p.saved ? "currentColor" : "none"}
                    />
                    {p.saved ? "Saved" : "Save"}
                  </button>
                  {p.author_id === user.id ? (
                    <>
                      <button className="text-link" onClick={() => start(p)}>
                        Edit
                      </button>
                      <button
                        className="text-link"
                        disabled={busy}
                        onClick={() =>
                          setReview({
                            kind: "post",
                            id: p.id,
                            revision: p.revision,
                            action: "withdraw",
                          })
                        }
                      >
                        Withdraw
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="text-link"
                        onClick={() =>
                          setReview({
                            kind: "post",
                            id: p.id,
                            revision: p.revision,
                            action: "report",
                          })
                        }
                      >
                        Report
                      </button>
                      <button
                        className="text-link"
                        onClick={() =>
                          setReview({
                            kind: "post",
                            id: p.author_id,
                            revision: 1,
                            action: "block",
                          })
                        }
                      >
                        Block member
                      </button>
                    </>
                  )}
                  {admin && p.author_id !== user.id && (
                    <button
                      className="text-link"
                      onClick={() =>
                        setReview({
                          kind: "post",
                          id: p.id,
                          revision: p.revision,
                          action: p.status === "PENDING" ? "publish" : "hide",
                        })
                      }
                    >
                      {p.status === "PENDING" ? "Review" : "Hide"}
                    </button>
                  )}
                </footer>
              </article>
            ))
          )}
          <div className="community-pagination">
            <button
              className="button secondary"
              disabled={!page || loading}
              onClick={() => setPage((n) => n - 1)}
            >
              Previous
            </button>
            <span>Page {page + 1}</span>
            <button
              className="button secondary"
              disabled={!more || loading}
              onClick={() => setPage((n) => n + 1)}
            >
              Next
            </button>
          </div>
        </section>
      )}
      <dialog
        ref={dialog}
        className="community-dialog"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <header>
          <h2>
            {review
              ? "Review action"
              : thread
                ? thread.title
                : edit
                  ? "Edit conversation"
                  : "Start a conversation"}
          </h2>
          <button
            className="icon-button"
            aria-label="Close community dialog"
            disabled={busy}
            onClick={close}
          >
            <X size={20} />
          </button>
        </header>
        <ActionFeedback
          busy={busy}
          pending="Saving…"
          error={error}
          message=""
          onDismiss={() => setError("")}
        />
        {composer ? (
          <form className="community-form" onSubmit={(e) => void save(e)}>
            <label>
              Topic
              <select
                value={draft.topic}
                onChange={(e) => setDraft({ ...draft, topic: e.target.value })}
              >
                {topics
                  .filter((t) => !area || t.area === area)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Post type
              <select
                value={draft.kind}
                onChange={(e) => setDraft({ ...draft, kind: e.target.value })}
              >
                {["QUESTION", "EXPERIENCE", "RESEARCH", "MYTH_BUSTING"].map(
                  (k) => (
                    <option key={k} value={k}>
                      {k.toLowerCase().replaceAll("_", " ")}
                    </option>
                  ),
                )}
              </select>
            </label>
            <label>
              Title
              <input
                required
                minLength={5}
                maxLength={180}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </label>
            <label>
              Your post
              <textarea
                required
                minLength={10}
                maxLength={4000}
                rows={7}
                value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              />
            </label>
            <button className="button primary" disabled={busy || preview}>
              Submit for review
            </button>
          </form>
        ) : review ? (
          <form
            className="community-form"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                if (review.action === "block")
                  await api("community/blocks", {
                    userId: review.id,
                    blocked: true,
                    reason,
                  });
                else if (review.action === "report")
                  await api("community/reports", { postId: review.id, reason });
                else
                  await api(
                    `community/${review.kind === "group" ? "groups" : review.kind === "comment" ? "comments" : "posts"}/${review.id}/actions`,
                    {
                      action: review.action,
                      revision: review.revision,
                      reason,
                    },
                  );
                setReview(null);
                setReason("");
                return "Action recorded.";
              });
            }}
          >
            <p>
              {review.action === "publish"
                ? "Publish this content only after reviewing it for the community guidelines. Your own submissions require another moderator."
                : `Confirm ${review.action.replaceAll("_", " ")}.`}
            </p>
            <label>
              Reason
              <textarea
                required
                minLength={10}
                maxLength={1000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            {["publish", "reject"].includes(review.action) && (
              <label>
                Decision
                <select
                  value={review.action}
                  onChange={(e) =>
                    setReview({ ...review, action: e.target.value })
                  }
                >
                  <option value="publish">Publish</option>
                  <option value="reject">Return with feedback</option>
                </select>
              </label>
            )}
            <button className="button primary" disabled={busy}>
              Confirm action
            </button>
          </form>
        ) : thread ? (
          <div>
            <p className="community-body">{thread.body}</p>
            <h3>Replies</h3>
            {comments.map((c) => (
              <article key={c.id} className="community-comment">
                <strong>{c.author_name}</strong>
                <p>{c.body}</p>
                {c.status !== "PUBLISHED" && (
                  <small>{c.status.toLowerCase()}</small>
                )}
                {admin && c.author_id !== user.id && c.status === "PENDING" && (
                  <button
                    className="text-link"
                    onClick={() => {
                      setThread(null);
                      setReview({
                        kind: "comment",
                        id: c.id,
                        revision: c.revision,
                        action: "publish",
                      });
                    }}
                  >
                    Review reply
                  </button>
                )}
              </article>
            ))}
            {thread.status === "PUBLISHED" && (
              <form
                className="community-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(async () => {
                    await api(`community/posts/${thread.id}/comments`, {
                      body: comment,
                      requestKey: replyKey.current,
                    });
                    setComment("");
                    replyKey.current = crypto.randomUUID();
                    setComments(
                      (
                        await api<{ comments: Comment[] }>(
                          `community/posts/${thread.id}/comments`,
                        )
                      ).comments,
                    );
                    return "Reply submitted for review.";
                  });
                }}
              >
                <label>
                  Add a reply
                  <textarea
                    required
                    minLength={2}
                    maxLength={2000}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                </label>
                <button className="button primary" disabled={busy}>
                  Submit reply
                </button>
              </form>
            )}
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
