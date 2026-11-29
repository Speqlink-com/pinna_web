"use client";
import Link from "next/link";
import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
type Notice = {
  id: number;
  title: string;
  body: string;
  href: string;
  created_at: string;
  read_at: string | null;
};
type Task = { id: string; title: string; body: string; href: string };
export function WorkspaceActivity({
  compact = false,
  tasks = true,
}: {
  compact?: boolean;
  tasks?: boolean;
}) {
  const [notices, setNotices] = useState<Notice[]>([]),
    [work, setWork] = useState<Task[]>([]),
    [unread, setUnread] = useState(0),
    [next, setNext] = useState<number | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    const n = await api<{
      notifications: Notice[];
      unread: number;
      nextBefore: number | null;
    }>("notifications");
    setNotices(n.notifications);
    setUnread(n.unread);
    setNext(n.nextBefore);
    if (tasks) {
      const t = await api<{ tasks: Task[] }>("operations/tasks");
      setWork(t.tasks);
    }
    setError("");
    setLoading(false);
  }, [tasks]);
  useEffect(() => {
    let active = true;
    async function update() {
      try {
        const n = await api<{
          notifications: Notice[];
          unread: number;
          nextBefore: number | null;
        }>("notifications");
        if (active) {
          setNotices(n.notifications);
          setUnread(n.unread);
          setNext(n.nextBefore);
        }
        if (tasks) {
          const t = await api<{ tasks: Task[] }>("operations/tasks");
          if (active) setWork(t.tasks);
        }
        if (active) {
          setLoading(false);
          setError("");
        }
      } catch (e) {
        if (active) {
          setError(e instanceof Error ? e.message : "Could not load updates.");
          setLoading(false);
        }
      }
    }
    void update();
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden") void update();
    }, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [tasks]);
  async function read(id: number) {
    try {
      await api(`notifications/${id}/read`, {});
      setNotices((rows) =>
        rows.map((n) =>
          n.id === id ? { ...n, read_at: new Date().toISOString() } : n,
        ),
      );
      setUnread((n) => Math.max(0, n - 1));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not mark update as read.",
      );
    }
  }
  async function older() {
    try {
      const r = await api<{
        notifications: Notice[];
        nextBefore: number | null;
      }>("notifications?before=" + next);
      setNotices((n) => [...n, ...r.notifications]);
      setNext(r.nextBefore);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not load older updates.",
      );
    }
  }
  return (
    <section
      className={
        compact
          ? "workspace-activity compact"
          : "workspace-activity panel provider-module-panel"
      }
      aria-label="Operational updates"
    >
      <div className="request-heading">
        <h2>{compact ? "Recent updates" : "Your operational desk"}</h2>
        {!loading && !error && (
          <span className="client-status">{unread} unread</span>
        )}
      </div>
      {loading && <p role="status">Loading updates…</p>}
      {error && (
        <p role="alert">
          {error}
          <button
            className="text-link"
            onClick={() => void load().catch((e) => setError(e.message))}
          >
            Retry
          </button>
        </p>
      )}
      {tasks && (
        <>
          <h3>Needs attention</h3>
          {work.slice(0, compact ? 3 : 100).map((t) => (
            <a className="activity-item" href={t.href} key={t.id}>
              <strong>{t.title}</strong>
              <span>{t.body}</span>
            </a>
          ))}
          {!loading && !work.length && (
            <p className="small-muted">
              Your locations have no outstanding availability, renewal or stock
              tasks.
            </p>
          )}
        </>
      )}
      <h3>Notifications</h3>
      {notices.slice(0, compact ? 5 : undefined).map((n) => (
        <div
          className={`activity-item ${n.read_at ? "" : "unread"}`}
          key={n.id}
        >
          <a href={n.href}>
            <strong>{n.title}</strong>
            <span>{n.body}</span>
          </a>
          <small>
            {new Date(n.created_at).toLocaleString("en-KE", {
              timeZone: "Africa/Nairobi",
            })}{" "}
            EAT
          </small>
          {!n.read_at && (
            <button className="text-link" onClick={() => void read(n.id)}>
              Mark as read
            </button>
          )}
        </div>
      ))}
      {!loading && !notices.length && (
        <p className="small-muted">
          New request, review and stock updates will appear here.
        </p>
      )}
      {compact ? (
        <Link className="text-link" href="/dashboard/updates">
          View all updates →
        </Link>
      ) : (
        next && (
          <button className="button secondary" onClick={() => void older()}>
            Load older updates
          </button>
        )
      )}
    </section>
  );
}
