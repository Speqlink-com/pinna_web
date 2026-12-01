"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  LoaderCircle,
  MessagesSquare,
  Send,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import type { Conversation, DashboardData, Message, User } from "@/lib/types";

type Thread = {
  conversation: Conversation & { can_message: boolean };
  messages: Message[];
  nextBefore: string | null;
};
type Draft = { text: string; key: string };
export function mergeMessages(
  previous: Message[],
  incoming: Message[],
): Message[] {
  return [
    ...new Map([...previous, ...incoming].map((m) => [m.id, m])).values(),
  ].sort(
    (a, b) =>
      a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
  );
}
type MessagesProps = {
  user: User;
  data: DashboardData;
  preview: boolean;
  notify: (s: string) => void;
  onChanged?: () => Promise<void>;
};
export function Messages(props: MessagesProps) {
  const requested = useSearchParams().get("conversation");
  return (
    <MessagesInbox
      key={requested ?? "inbox"}
      {...props}
      requested={requested}
    />
  );
}
function MessagesInbox({
  user,
  data,
  preview,
  notify,
  onChanged,
  requested,
}: MessagesProps & { requested: string | null }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [conversations, setConversations] = useState(data.conversations);
  const [next, setNext] = useState<number | null>(
    data.conversations.length === 50 ? 50 : null,
  );
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [sending, setSending] = useState(false);
  const [picker, setPicker] = useState(false);
  const [more, setMore] = useState(false);
  const active = selected ?? requested ?? conversations[0]?.id ?? "";
  const dirty = Object.values(drafts).some((d) => d.text.trim());
  useUnsavedChanges(dirty);
  useEffect(() => {
    if (preview) return;
    let alive = true,
      pending = false;
    async function load() {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      try {
        const result = await api<{
          conversations: Conversation[];
          nextOffset: number | null;
        }>("conversations");
        if (alive) {
          setConversations((old) =>
            result.nextOffset === null
              ? result.conversations
              : [
                  ...result.conversations,
                  ...old.filter(
                    (c) => !result.conversations.some((n) => n.id === c.id),
                  ),
                ],
          );
          setNext(result.nextOffset);
          setError("");
        }
      } catch (e) {
        if (alive)
          setError(
            e instanceof Error ? e.message : "Could not load conversations.",
          );
      } finally {
        pending = false;
      }
    }
    void load();
    const timer = setInterval(load, 5000);
    window.addEventListener("online", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("online", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [preview]);
  function updateConversation(c: Conversation) {
    setConversations((old) =>
      old.some((x) => x.id === c.id)
        ? old.map((x) => (x.id === c.id ? { ...x, ...c } : x))
        : [c, ...old],
    );
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">CUSTOMER & PROVIDER MESSAGING</span>
          <h1>Your conversations.</h1>
          <p>
            Contact the right business location, ask about availability and keep
            replies together.
          </p>
        </div>
      </div>
      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      <div className="messages-panel panel">
        <div className="mobile-conversation-toolbar">
          <button
            className="text-link"
            aria-expanded={picker}
            aria-controls="conversation-list"
            onClick={() => setPicker(!picker)}
          >
            <ArrowLeft size={16} />{" "}
            {picker ? "Back to conversation" : "Choose a conversation"}
          </button>
        </div>
        <aside
          className={`conversation-list ${picker ? "conversation-list-open" : ""}`}
          id="conversation-list"
          aria-label="Conversations"
        >
          <div className="conversation-heading">
            Messages <span>{conversations.length}</span>
          </div>
          {conversations.map((c) => (
            <button
              key={c.id}
              className={`conversation-item ${active === c.id ? "active" : ""}`}
              aria-current={active === c.id ? "true" : undefined}
              disabled={sending}
              onClick={() => {
                setSelected(c.id);
                setPicker(false);
              }}
            >
              <span className="avatar">
                {(user.role === "BUSINESS" && c.customer_id !== user.id
                  ? c.customer_name
                  : c.provider_name
                ).slice(0, 1)}
              </span>
              <span>
                <strong>
                  {user.role === "BUSINESS" && c.customer_id !== user.id
                    ? `${c.customer_name} · ${c.provider_name}`
                    : c.provider_name}
                </strong>
                <span className="conversation-preview">
                  {c.last_message || "Start a conversation"}
                </span>
                {Boolean(c.unread_count) && (
                  <span className="client-status">{c.unread_count} unread</span>
                )}
              </span>
            </button>
          ))}
          {!conversations.length && (
            <p className="subtle-empty">
              No conversations yet. Customers can choose Message provider from
              discovery.
            </p>
          )}
          {next !== null && (
            <button
              disabled={more}
              className="text-link"
              onClick={async () => {
                setMore(true);
                try {
                  const r = await api<{
                    conversations: Conversation[];
                    nextOffset: number | null;
                  }>(`conversations?offset=${next}`);
                  setConversations((old) => [
                    ...old,
                    ...r.conversations.filter(
                      (c) => !old.some((x) => x.id === c.id),
                    ),
                  ]);
                  setNext(r.nextOffset);
                } catch (e) {
                  setError(
                    e instanceof Error ? e.message : "Could not load more.",
                  );
                } finally {
                  setMore(false);
                }
              }}
            >
              {more ? "Loading…" : "More conversations"}
            </button>
          )}
        </aside>
        {active ? (
          <ConversationThread
            key={active}
            id={active}
            user={user}
            preview={preview}
            conversation={conversations.find((c) => c.id === active)}
            draft={drafts[active] ?? { text: "", key: "" }}
            onDraft={(d) => setDrafts((old) => ({ ...old, [active]: d }))}
            onSending={setSending}
            onConversation={updateConversation}
            onSent={() => {
              if (preview) notify("Preview message only. Nothing was sent.");
              else void onChanged?.().catch(() => {});
            }}
          />
        ) : (
          <section className="chat-area messaging-empty">
            <MessagesSquare size={32} />
            <h2>Start with a provider.</h2>
            <p>
              Open a verified business and choose Message provider. Its replies
              will appear here.
            </p>
            {user.role === "USER" && (
              <Link className="button primary" href="/dashboard">
                Find a provider
              </Link>
            )}
          </section>
        )}
      </div>
    </>
  );
}
function ConversationThread({
  id,
  user,
  preview,
  conversation,
  draft,
  onDraft,
  onSending,
  onConversation,
  onSent,
}: {
  id: string;
  user: User;
  preview: boolean;
  conversation?: Conversation;
  draft: Draft;
  onDraft: (d: Draft) => void;
  onSending: (v: boolean) => void;
  onConversation: (c: Conversation) => void;
  onSent: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [meta, setMeta] = useState<Thread["conversation"] | null>(null);
  const [loading, setLoading] = useState(!preview);
  const [error, setError] = useState("");
  const [sendError, setSendError] = useState("");
  const [busy, setBusy] = useState(false);
  const [before, setBefore] = useState<string | null>(null);
  const [older, setOlder] = useState(false);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState("");
  const flight = useRef(false);
  const chat = useRef<HTMLDivElement>(null);
  const followBottom = useRef(true);
  const callbacks = useRef({ onConversation, onSent, onDraft, onSending });
  useEffect(() => {
    callbacks.current = { onConversation, onSent, onDraft, onSending };
  });
  useEffect(() => {
    if (preview) return;
    let alive = true,
      pending = false,
      first = true;
    let read = "";
    async function load() {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      try {
        const r = await api<Thread>(`conversations/${id}?limit=50`);
        if (!alive) return;
        setMessages((old) => mergeMessages(old, r.messages));
        setMeta(r.conversation);
        if (first) {
          setBefore(r.nextBefore);
          first = false;
        }
        callbacks.current.onConversation({
          ...r.conversation,
          unread_count: 0,
        });
        setError("");
        setStatus("Up to date · checks for replies every 5 seconds");
        const received = r.messages
          .filter((m) => m.sender_id !== user.id)
          .at(-1);
        if (received && read !== received.id) {
          try {
            await api(`conversations/${id}/read`, {
              lastMessageId: received.id,
            });
            read = received.id;
          } catch {
            /* Reading a message is retried on the next successful poll. */
          }
        }
      } catch (e) {
        if (alive) {
          if (e instanceof ApiError && [401, 403, 404].includes(e.status)) {
            setMessages([]);
            setMeta(null);
            setBefore(null);
          }
          setError(e instanceof Error ? e.message : "Could not load messages.");
          setStatus("Reconnecting… Your draft is kept.");
        }
      } finally {
        pending = false;
        if (alive) setLoading(false);
      }
    }
    void load();
    const timer = setInterval(load, 5000);
    window.addEventListener("online", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("online", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [id, preview, retry, user.id]);
  useEffect(() => {
    if (followBottom.current && chat.current)
      chat.current.scrollTop = chat.current.scrollHeight;
  }, [messages]);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!draft.text.trim() || flight.current || (!preview && !meta)) return;
    flight.current = true;
    setBusy(true);
    onSending(true);
    setSendError("");
    const delivery = {
      text: draft.text.trim(),
      key: draft.key || crypto.randomUUID(),
    };
    onDraft(delivery);
    try {
      const sent = preview
        ? {
            id: crypto.randomUUID(),
            sender_id: user.id,
            body: delivery.text,
            created_at: new Date().toISOString(),
          }
        : (
            await api<{ sent: Message }>(`conversations/${id}`, {
              message: delivery.text,
              clientMessageId: delivery.key,
            })
          ).sent;
      followBottom.current = true;
      setMessages((old) => mergeMessages(old, [sent]));
      onDraft({ text: "", key: "" });
      if (conversation)
        onConversation({
          ...conversation,
          last_message: sent.body,
          updated_at: sent.created_at,
          unread_count: 0,
        });
      setStatus("Message sent");
      onSent();
    } catch (e) {
      setSendError(
        e instanceof Error
          ? e.message
          : "Message could not be sent. Your draft is kept.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
      onSending(false);
    }
  }
  return (
    <section className="chat-area">
      <div className="chat-header">
        <span className="avatar">
          <MessagesSquare size={18} />
        </span>
        <div>
          <strong>
            {user.role === "BUSINESS"
              ? (meta?.customer_name ?? conversation?.customer_name)
              : (meta?.provider_name ?? conversation?.provider_name)}
          </strong>
          <span>
            {meta?.provider_name ?? conversation?.provider_name} · Private
            conversation
          </span>
        </div>
        <button
          className="text-link"
          disabled={loading}
          onClick={() => {
            setLoading(true);
            setRetry((x) => x + 1);
          }}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>
      <div className="chat-notice">
        Share only information needed for your enquiry. Messages are visible to
        the customer and authorised staff of this location.
      </div>
      <div
        className="chat-messages"
        ref={chat}
        role="log"
        aria-label="Conversation messages"
        aria-busy={loading}
        onScroll={() => {
          const el = chat.current;
          if (el)
            followBottom.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {loading && !messages.length ? (
          <p role="status">
            <LoaderCircle className="spin" size={18} /> Loading messages…
          </p>
        ) : (
          <>
            {before && (
              <button
                className="text-link"
                disabled={older}
                onClick={async () => {
                  setOlder(true);
                  followBottom.current = false;
                  const height = chat.current?.scrollHeight ?? 0;
                  try {
                    const r = await api<Thread>(
                      `conversations/${id}?limit=50&before=${before}`,
                    );
                    setMessages((old) => mergeMessages(old, r.messages));
                    setBefore(r.nextBefore);
                    requestAnimationFrame(() => {
                      if (chat.current)
                        chat.current.scrollTop +=
                          chat.current.scrollHeight - height;
                    });
                  } catch (e) {
                    setError(
                      e instanceof Error
                        ? e.message
                        : "Could not load older messages.",
                    );
                  } finally {
                    setOlder(false);
                  }
                }}
              >
                {older ? "Loading…" : "Load earlier messages"}
              </button>
            )}
            {!messages.length && !error && (
              <p className="subtle-empty">
                No messages yet. Ask about insurance, a service, a product or a
                quote.
              </p>
            )}
            {messages.map((m) => (
              <article
                key={m.id}
                className={`message ${m.sender_id === user.id ? "outgoing" : "incoming"}`}
              >
                <p>{m.body}</p>
                <time dateTime={m.created_at}>
                  {new Date(m.created_at).toLocaleString("en-KE", {
                    timeZone: "Africa/Nairobi",
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                  {m.sender_id === user.id ? " · Sent" : ""}
                </time>
              </article>
            ))}
          </>
        )}
      </div>
      <p className="messaging-status" role="status">
        {busy ? "Sending message…" : status}
      </p>
      {(error || sendError) && (
        <div className="notice error" role="alert">
          {sendError || error}{" "}
          <button
            type="button"
            className="text-link"
            onClick={() => setRetry((x) => x + 1)}
          >
            Refresh conversation
          </button>
        </div>
      )}
      {meta?.can_message === false ? (
        <p className="notice">
          This location has been archived. Conversation history is available to
          read.
        </p>
      ) : (
        <form className="chat-composer" onSubmit={send}>
          <label htmlFor="message" className="sr-only">
            Your message
          </label>
          <textarea
            id="message"
            value={draft.text}
            rows={2}
            disabled={busy}
            onChange={(e) =>
              onDraft({ text: e.target.value, key: crypto.randomUUID() })
            }
            placeholder="Write a message…"
            required
            maxLength={3000}
          />
          <button
            className="button primary"
            disabled={
              busy || loading || (!preview && !meta) || !draft.text.trim()
            }
            aria-label={sendError ? "Retry message" : "Send message"}
          >
            {busy ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <Send size={17} />
            )}{" "}
            {busy ? "Sending…" : sendError ? "Retry" : "Send"}
          </button>
        </form>
      )}
    </section>
  );
}
